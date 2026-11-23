begin;

create table public.website_package_categories (
  id uuid primary key default gen_random_uuid(),
  collection text not null check (collection in ('budget','premium')),
  name text not null check (length(trim(name)) between 1 and 100),
  description text not null default '' check (length(description) <= 1000),
  position integer not null default 0,
  active boolean not null default true,
  unique (id, collection)
);
create unique index website_package_category_name on public.website_package_categories(collection, lower(name));

create table public.website_packages (
  id uuid primary key default gen_random_uuid(),
  collection text not null,
  category_id uuid not null,
  tier text,
  name text not null check (length(trim(name)) between 1 and 160),
  position integer not null default 0,
  popular boolean not null default false,
  featured boolean not null default false,
  published boolean not null default false,
  active boolean not null default true,
  deleted boolean not null default false,
  revision uuid not null default gen_random_uuid(),
  details jsonb not null,
  foreign key (category_id, collection) references public.website_package_categories(id, collection),
  check ((collection = 'budget' and tier is null) or
         (collection = 'premium' and tier is not null and tier in ('Signature','Prestige','Storytelling')))
);
create unique index website_public_premium_tier on public.website_packages(category_id, tier)
  where collection = 'premium' and published and active and not deleted;
alter table public.website_packages enable row level security;
alter table public.website_package_categories enable row level security;
revoke all on public.website_packages, public.website_package_categories from public, anon, authenticated;

-- The stored quote is independent of later catalog or category edits.
alter table public.booking_discussions add column website_package_snapshot jsonb;
alter table public.booking_clients add column website_package_snapshot jsonb;

create function public._website_package_price(p_details jsonb)
returns numeric language sql immutable set search_path = '' as $$
  select case when p_details->>'price_kind' = 'quote' then null
    else coalesce((p_details#>>'{pricing,offer}')::numeric, (p_details#>>'{pricing,discounted}')::numeric,
      round((p_details#>>'{pricing,base}')::numeric * (100 - coalesce((p_details#>>'{pricing,discount_percent}')::numeric, 0)) / 100, 2)) end
$$;

create function public._website_package_json(p_row public.website_packages)
returns jsonb language sql stable set search_path = '' as $$
  select p_row.details || (to_jsonb(p_row) - 'details')
$$;

create function public.website_package_catalog(p_collection text default null, p_include_cover boolean default true)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'categories', coalesce((select jsonb_agg(to_jsonb(c) order by c.position, c.name)
      from public.website_package_categories c where c.active and (p_collection is null or c.collection = p_collection)), '[]'),
    'packages', coalesce((select jsonb_agg(
      (public._website_package_json(p) - 'gallery' - 'cover') || jsonb_build_object('gallery','[]'::jsonb,
        'cover',case when p_include_cover then p.details->>'cover' else '' end,
        'features',coalesce((select jsonb_agg(f.value order by f.ordinality)
          from jsonb_array_elements(p.details->'features') with ordinality f where (f.value->>'visible')::boolean), '[]'),
        'extras',coalesce((select jsonb_agg(e.value order by e.ordinality)
          from jsonb_array_elements(p.details->'extras') with ordinality e where (e.value->>'enabled')::boolean), '[]'))
      order by p.featured desc, p.position, p.name)
      from public.website_packages p join public.website_package_categories c on c.id = p.category_id
      where p.published and p.active and not p.deleted and c.active
        and (p_collection is null or p.collection = p_collection)), '[]')
  )
$$;

create function public.website_package_gallery(p_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((select p.details->'gallery' from public.website_packages p
    join public.website_package_categories c on c.id = p.category_id
    where p.id = p_id and p.published and p.active and not p.deleted and c.active), '[]')
$$;

create function public.website_package_admin_catalog(p_token text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(public._booking_admin_valid(p_token), false) then raise exception 'Admin session expired'; end if;
  return jsonb_build_object(
    'categories', coalesce((select jsonb_agg(to_jsonb(c) order by c.position,c.name) from public.website_package_categories c), '[]'),
    'packages', coalesce((select jsonb_agg(public._website_package_json(p) order by p.position,p.name) from public.website_packages p), '[]'));
end;
$$;

create function public.website_package_admin_category(p_token text, p_category jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare saved public.website_package_categories;
begin
  if not coalesce(public._booking_admin_valid(p_token), false) then raise exception 'Admin session expired'; end if;
  if nullif(p_category->>'id','') is null then
    insert into public.website_package_categories(collection,name,description,position,active)
    values(p_category->>'collection',trim(p_category->>'name'),coalesce(p_category->>'description',''),
           coalesce((p_category->>'position')::integer,0),coalesce((p_category->>'active')::boolean,true))
    returning * into saved;
  else
    update public.website_package_categories set name=trim(p_category->>'name'),description=coalesce(p_category->>'description',''),
      position=(p_category->>'position')::integer, active=(p_category->>'active')::boolean
    where id=(p_category->>'id')::uuid returning * into saved;
    if not found then raise exception 'Category was not found'; end if;
    update public.website_packages set revision=gen_random_uuid() where category_id=saved.id;
  end if;
  return to_jsonb(saved);
end;
$$;

create function public.website_package_admin_save(p_token text, p_package jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare saved public.website_packages;
declare attrs jsonb;
declare price jsonb;
declare item jsonb;
declare amount numeric;
declare k text;
declare kind text;
begin
  if not coalesce(public._booking_admin_valid(p_token), false) then raise exception 'Admin session expired'; end if;
  if jsonb_typeof(p_package) is distinct from 'object' or octet_length(p_package::text)>2000000 then
    raise exception 'Package information is invalid or images are too large';
  end if;
  kind := p_package->>'price_kind';
  price := p_package->'pricing';
  if kind is null or kind not in ('fixed','from','quote') or jsonb_typeof(price) is distinct from 'object' then
    raise exception 'Choose a valid pricing method';
  end if;
  for k,item in select * from jsonb_each(price) loop
    if k not in ('base','discounted','discount_percent','offer','advance','deposit','hour','team')
       or jsonb_typeof(item) <> 'number' then raise exception 'Invalid pricing field'; end if;
    amount := item::text::numeric;
    if amount < 0 or amount > 10000000 or amount <> round(amount,2)
       or (k='discount_percent' and amount>=100) then raise exception 'Check the pricing amounts'; end if;
  end loop;
  if kind <> 'quote' and (coalesce((price->>'base')::numeric,0)<=0
      or coalesce(public._website_package_price(p_package),0)<=0
      or (price->>'offer')::numeric > (price->>'base')::numeric
      or (price->>'discounted')::numeric > (price->>'base')::numeric) then
    raise exception 'Enter a valid base price and offer or discount';
  end if;
  if length(coalesce(p_package->>'short_description','')) > 500
     or length(coalesce(p_package->>'description','')) > 8000
     or jsonb_typeof(p_package->'details') is distinct from 'object'
     or jsonb_typeof(p_package->'features') is distinct from 'array'
     or jsonb_typeof(p_package->'extras') is distinct from 'array'
     or jsonb_typeof(p_package->'gallery') is distinct from 'array' then raise exception 'Check package descriptions and lists'; end if;
  if jsonb_array_length(p_package->'features') > 60 or jsonb_array_length(p_package->'extras') > 30
     or jsonb_array_length(p_package->'gallery') > 8 then raise exception 'Use up to 60 features, 30 extra services and 8 gallery images'; end if;
  for item in select value from jsonb_array_elements(p_package->'features') loop
    if jsonb_typeof(item) <> 'object' or length(trim(coalesce(item->>'text',''))) not between 1 and 500
       or jsonb_typeof(item->'visible') is distinct from 'boolean'
       or jsonb_typeof(item->'highlighted') is distinct from 'boolean' then raise exception 'Check the feature list'; end if;
  end loop;
  for item in select value from jsonb_array_elements(p_package->'extras') loop
    if jsonb_typeof(item) <> 'object' or coalesce(item->>'id','') !~ '^[0-9a-f-]{36}$'
       or length(trim(coalesce(item->>'name',''))) not between 1 and 160
       or length(coalesce(item->>'description','')) > 1000
       or jsonb_typeof(item->'price') is distinct from 'number'
       or (item->>'price')::numeric not between 0 and 1000000
       or (item->>'price')::numeric <> round((item->>'price')::numeric,2)
       or jsonb_typeof(item->'enabled') is distinct from 'boolean'
       or jsonb_typeof(item->'required') is distinct from 'boolean' then raise exception 'Check extra service names and prices'; end if;
  end loop;
  if (select count(distinct x->>'id') from jsonb_array_elements(p_package->'extras') x) <> jsonb_array_length(p_package->'extras') then
    raise exception 'Extra service IDs must be unique';
  end if;
  for item in select jsonb_build_array(coalesce(p_package->>'cover','')) -> 0
              union all select value from jsonb_array_elements(p_package->'gallery') loop
    if length(item #>> '{}') > 220000 or (item #>> '{}') !~ '^(https://[^[:space:]]+|/[^/][^[:space:]]*|data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)?$' then
      raise exception 'Use a JPEG, PNG, WebP or HTTPS image URL';
    end if;
  end loop;
  for k in select unnest(array['photographers','cinematographers']) loop
    if nullif(p_package->>k,'')::integer not between 0 and 100 then raise exception 'Check team quantities'; end if;
  end loop;
  attrs := jsonb_build_object(
    'short_description',coalesce(p_package->>'short_description',''), 'description',coalesce(p_package->>'description',''),
    'cover',coalesce(p_package->>'cover',''), 'gallery',p_package->'gallery', 'price_kind',kind,'pricing',price,
    'details',p_package->'details','photographers',nullif(p_package->>'photographers','')::integer,
    'photographer_level',left(coalesce(p_package->>'photographer_level',''),100),
    'cinematographers',nullif(p_package->>'cinematographers','')::integer,
    'cinematographer_level',left(coalesce(p_package->>'cinematographer_level',''),100),
    'drone',(p_package->>'drone')::boolean,'features',p_package->'features','extras',p_package->'extras');
  if nullif(p_package->>'id','') is null then
    insert into public.website_packages(collection,category_id,tier,name,position,popular,featured,published,active,details)
    values (p_package->>'collection',(p_package->>'category_id')::uuid,nullif(p_package->>'tier',''),trim(p_package->>'name'),
      coalesce((p_package->>'position')::integer,0),coalesce((p_package->>'popular')::boolean,false),
      coalesce((p_package->>'featured')::boolean,false),coalesce((p_package->>'published')::boolean,false),
      coalesce((p_package->>'active')::boolean,true),attrs) returning * into saved;
  else
    update public.website_packages set collection=p_package->>'collection',category_id=(p_package->>'category_id')::uuid,
      tier = nullif(p_package->>'tier',''),name=trim(p_package->>'name'),position=(p_package->>'position')::integer,
      popular=(p_package->>'popular')::boolean,featured=(p_package->>'featured')::boolean,published=(p_package->>'published')::boolean,
      active=(p_package->>'active')::boolean,deleted=coalesce((p_package->>'deleted')::boolean,false),
      details=attrs,revision=gen_random_uuid()
    where id=(p_package->>'id')::uuid and revision=(p_package->>'revision')::uuid returning * into saved;
    if not found then raise exception 'This package changed. Refresh the list before saving.'; end if;
  end if;
  return public._website_package_json(saved);
end;
$$;

create function public._website_package_snapshot(p_id text, p_extras jsonb, p_revision text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare pkg public.website_packages;
declare category_name text;
declare checked_extras jsonb;
declare included jsonb;
begin
  if p_id is null or p_id !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return null; end if;
  select p.* into pkg from public.website_packages p join public.website_package_categories c on c.id=p.category_id
    where p.id=p_id::uuid and p.active and p.published and not p.deleted and c.active for share of p;
  if not found then raise exception 'Select an available package'; end if;
  select name into category_name from public.website_package_categories where id=pkg.category_id;
  if pkg.revision::text is distinct from p_revision then raise exception 'Package changed. Reload and review the current price and services.'; end if;
  if jsonb_typeof(p_extras) is distinct from 'array' or jsonb_array_length(p_extras)>30 then raise exception 'Check selected extra services'; end if;
  if exists(select 1 from jsonb_array_elements_text(p_extras) requested(id)
      where not exists(select 1 from jsonb_array_elements(pkg.details->'extras') e
        where e->>'id'=requested.id and (e->>'enabled')::boolean)) then raise exception 'An extra service is unavailable'; end if;
  select coalesce(jsonb_agg(e.value order by e.ordinality),'[]') into checked_extras
    from jsonb_array_elements(pkg.details->'extras') with ordinality e
    where (e.value->>'enabled')::boolean and ((e.value->>'required')::boolean or p_extras ? (e.value->>'id'));
  select coalesce(jsonb_agg(f.value order by f.ordinality),'[]') into included
    from jsonb_array_elements(pkg.details->'features') with ordinality f where (f.value->>'visible')::boolean;
  return (public._website_package_json(pkg) - 'gallery' - 'cover' - 'extras' - 'features') ||
    jsonb_build_object('category',category_name,'included_services',included,'extra_services',checked_extras,
      'price',public._website_package_price(pkg.details),
      'extras_total',(select coalesce(sum((e->>'price')::numeric),0) from jsonb_array_elements(checked_extras) e));
end;
$$;

revoke execute on function public._website_package_price(jsonb), public._website_package_json(public.website_packages),
  public._website_package_snapshot(text,jsonb,text) from public, anon, authenticated;
revoke execute on function public.website_package_catalog(text,boolean), public.website_package_gallery(uuid),
  public.website_package_admin_catalog(text), public.website_package_admin_category(text,jsonb),
  public.website_package_admin_save(text,jsonb) from public;
grant execute on function public.website_package_catalog(text,boolean), public.website_package_gallery(uuid),
  public.website_package_admin_catalog(text), public.website_package_admin_category(text,jsonb),
  public.website_package_admin_save(text,jsonb) to anon, authenticated;

insert into public.website_package_categories (collection,name,position) values
  ('budget','Outdoor',1),('budget','Muslim Wedding',2),('budget','Hindu Wedding',3),
  ('budget','Team Level',4),('budget','Custom',5),
  ('premium','Both Side',1),('premium','Bride Side',2),('premium','Groom Side',3),
  ('premium','Wedding Day',4),('premium','Outdoor',5),('premium','Regular',6);

with budget(category,name,price,kind,position,summary,hours,crew,level,drone,editing,film,benefits,cover) as (
  values
    ('Outdoor','Outdoor',8900,'fixed',1,'An outdoor photography and film session.','2–4 hours',1,null,false,null,null,null,'outdoor'),
    ('Muslim Wedding','Muslim Wedding – Bride Side',19999,'fixed',2,'Photography and cinematography for the bride’s side.',null,1,null,null,null,null,null,'bride'),
    ('Muslim Wedding','Muslim Wedding – Groom Side',24999,'fixed',3,'Photography and cinematography for the groom’s side.',null,1,null,null,null,null,null,'groom'),
    ('Hindu Wedding','Hindu Wedding – Bride Side',24999,'fixed',4,'Photography and cinematography for the bride’s side.',null,1,null,null,null,null,null,'traditional'),
    ('Hindu Wedding','Hindu Wedding – Groom Side',32999,'fixed',5,'Photography and cinematography for the groom’s side.',null,1,null,null,null,null,null,'groom'),
    ('Team Level','Core Photographer Package',18000,'from',6,'Coverage with the Core photography and cinematography team.',null,1,'Core',null,'Standard editing and delivery',null,null,'camera'),
    ('Team Level','Senior Photographer Package',24999,'from',7,'Coverage with the Senior photography and cinematography team.',null,1,'Senior',null,'Advanced editing and color grading',null,null,'camera'),
    ('Team Level','Chief Photographer Package',39999,'from',8,'Coverage with the Chief photography and cinematography team.',null,1,'Chief',null,'Cinematic editing','Highlight film','Priority support and delivery','camera'),
    ('Custom','Custom Package',null,'quote',9,'Share your event plans for a custom quotation.',null,null,null,null,null,null,null,'ceremony')
)
insert into public.website_packages(collection,category_id,name,position,popular,featured,published,details)
select 'budget',c.id,b.name,b.position,b.position=1,false,true,
  jsonb_build_object('short_description',b.summary,'description','','cover','/package-covers/'||b.cover||'.webp','gallery','[]'::jsonb,
    'price_kind',b.kind,'pricing',jsonb_strip_nulls(jsonb_build_object('base',b.price)),
    'details',jsonb_strip_nulls(jsonb_build_object('duration',b.hours,'editing',b.editing,'highlight_film',b.film,'benefits',b.benefits)),
    'photographers',b.crew,'cinematographers',b.crew,'photographer_level',coalesce(b.level,''),
    'cinematographer_level',coalesce(b.level,''),'drone',b.drone,'features','[]'::jsonb,'extras','[]'::jsonb)
from budget b join public.website_package_categories c on c.collection='budget' and c.name=b.category;

with rates(category,signature,prestige,storytelling) as (
  values ('Both Side',124000,184000,339000),('Bride Side',44000,89000,219000),
         ('Groom Side',63000,134000,209000),('Wedding Day',34000,55000,109000),
         ('Outdoor',13000,23000,47000),('Regular',15000,23000,55000)
)
insert into public.website_packages(collection,category_id,tier,name,position,popular,published,details)
select 'premium',c.id,t.tier,t.tier,t.position,t.position=2,true,
  jsonb_build_object('short_description','','description','','cover','/package-covers/'||t.cover||'.webp',
    'gallery','[]'::jsonb,'price_kind','fixed','pricing',jsonb_build_object('base',t.price),
    'details','{}'::jsonb,'photographers',null,'photographer_level','','cinematographers',null,
    'cinematographer_level','','drone',null,'features','[]'::jsonb,'extras','[]'::jsonb)
from rates r join public.website_package_categories c on c.collection='premium' and c.name=r.category
cross join lateral (values ('Signature',r.signature,1,'traditional'),('Prestige',r.prestige,2,'ceremony'),
                           ('Storytelling',r.storytelling,3,'outdoor')) t(tier,price,position,cover);

-- Extend the existing discussion and checkout RPCs while retaining legacy behavior.
CREATE OR REPLACE FUNCTION public.submit_booking_discussion(p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.booking_discussions; snapshot jsonb;
begin
 if not coalesce((p_payload->>'consent')::boolean,false) then raise exception 'Consent to be contacted is required'; end if;
 snapshot:=public._website_package_snapshot(p_payload->>'package_id',coalesce(p_payload->'extra_ids','[]'),p_payload->>'website_package_revision');
 insert into public.booking_discussions(client_name,phone,package_id,preferred_date,notes,website_package_snapshot) values(trim(p_payload->>'client_name'),trim(p_payload->>'phone'),case when snapshot is null then nullif(p_payload->>'package_id','') end,
   nullif(p_payload->>'preferred_date','')::date,left(coalesce(p_payload->>'notes',''),4000),snapshot) returning * into r;
 return jsonb_build_object('reference_no',r.reference_no,'id',r.id);
end; $function$;

CREATE OR REPLACE FUNCTION public.submit_package_booking(p_payload jsonb, p_options jsonb, p_expected_total numeric, p_revision integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s public.booking_custom_settings;q jsonb;pkg jsonb;payload jsonb;result jsonb;total numeric;fee numeric;first_date date;due_date date;initial numeric;half numeric;proof jsonb;discount_amount numeric:=0;discount_percent numeric:=0;reported_team_paid numeric:=0;required_now numeric:=0;payment_calculation_mode text;pricing_mode text;custom_total numeric:=0; website_package jsonb;
begin
 select * into strict s from public.booking_custom_settings where id=true;
 if p_revision<>s.revision then raise exception 'Settings changed. Reload and review before submitting.'; end if;
 if p_options->>'mode'='mini' then
  if not coalesce((p_options->>'city_deposit_terms')::boolean,false) then raise exception 'Accept the city deposit and event-day balance terms'; end if;
 elsif not coalesce((p_options->>'terms_advance')::boolean,false) or not coalesce((p_options->>'terms_half')::boolean,false) or not coalesce((p_options->>'terms_final')::boolean,false) then raise exception 'Accept all payment terms'; end if;
 pricing_mode:=coalesce(p_options->>'pricing_mode','automatic');
 if pricing_mode not in ('automatic','office_custom') then raise exception 'Invalid pricing mode'; end if;
 if pricing_mode='automatic' and p_options->>'mode'='fixed' then
  website_package:=public._website_package_snapshot(p_options->>'package_id',
    coalesce(p_options->'extra_ids','[]'),p_options->>'website_package_revision');
 end if;
 if pricing_mode='office_custom' then
  if p_options->>'mode'='mini' then raise exception 'Custom budget is not available for city shoots'; end if;
  custom_total:=nullif(p_options->>'agreed_total','')::numeric;
  if custom_total is null or custom_total<=0 or custom_total>10000000 then raise exception 'Enter a valid office-agreed total'; end if;
  q:=jsonb_build_object('total',custom_total,'pricing_basis','office_agreed','revision',s.revision);
 elsif p_options->>'mode'='mini' then
  if jsonb_array_length(p_payload->'events')<>1 then raise exception 'City shoots cover one session'; end if;
  q:=public.booking_mini_quote(p_payload->'events'->0,p_options);
 elsif p_options->>'mode'='custom' then
  q:=public.booking_custom_quote(p_payload->'events',p_options);
 elsif website_package is not null then
  if website_package->>'price_kind'<>'fixed' then raise exception 'Request a quotation for this package'; end if;
  pkg:=website_package;
  q:=jsonb_build_object('total',(pkg->>'price')::numeric+(pkg->>'extras_total')::numeric,
    'package',pkg,'revision',s.revision);
 else
  select details into pkg from public.booking_package_catalog where id=p_options->>'package_id' and active;
  if pkg is null then raise exception 'Select an available package'; end if;
  if coalesce((p_options->>'pricing_version')::integer,1)>=2 and p_options->>'package_id' in ('outdoor-essentials','regular-basic','regular-standard','outdoor-cinematic') then
   if jsonb_typeof(p_payload->'events') is distinct from 'array' then raise exception 'Provide event details'; end if;
   if jsonb_array_length(p_payload->'events') not between 1 and 20 then raise exception 'Select between 1 and 20 events'; end if;
   q:=jsonb_build_object('total',(pkg->>'price')::numeric*jsonb_array_length(p_payload->'events'),'unit_price',(pkg->>'price')::numeric,'event_count',jsonb_array_length(p_payload->'events'),'pricing_basis','per_event','package',pkg,'revision',s.revision);
  else
   q:=jsonb_build_object('total',(pkg->>'price')::numeric,'package',pkg,'revision',s.revision);
  end if;
 end if;
 fee:=case when p_options->>'mode'='mini' then 0 when coalesce((p_options->>'allow_publish')::boolean,true) then 0 else 10000 end;
 if pkg is not null and website_package is null and coalesce((p_options->>'discount_version')::integer,0)>=1 then
  discount_percent:=s.fixed_discount_percent;
  discount_amount:=round((q->>'total')::numeric*discount_percent/100,2);
 end if;
 q:=q||jsonb_build_object('discount_percent',discount_percent,'discount_amount',discount_amount,'net_total',(q->>'total')::numeric-discount_amount);
 total:=(q->>'total')::numeric-discount_amount+fee;
 if (website_package is not null and p_expected_total is null) or abs(total-p_expected_total)>0.001 then raise exception 'Price changed. Review the updated total.'; end if;
 select min((v->>'event_date')::date) into first_date from jsonb_array_elements(p_payload->'events') v;
 if first_date is null or first_date<(now() at time zone 'Asia/Dhaka')::date then raise exception 'Select a valid upcoming event date'; end if;
 due_date:=first_date-s.half_due_days;half:=round(total/2,2);
 initial:=least(total,coalesce((website_package#>>'{pricing,deposit}')::numeric,
   (website_package#>>'{pricing,advance}')::numeric,s.prebook_amount));
 if p_options->>'mode'='mini' then initial:=(q->>'initial')::numeric;half:=initial;due_date:=first_date; end if;
 payment_calculation_mode:=coalesce(p_options->>'payment_calculation_mode','standard');
 if p_options->>'mode'='mini' then payment_calculation_mode:='standard'; end if;
 if payment_calculation_mode not in ('standard','team') then raise exception 'Invalid payment calculation mode'; end if;
 if payment_calculation_mode='team' then reported_team_paid:=least(total,greatest(0,coalesce((p_options->>'prior_team_paid')::numeric,0))); end if;
 required_now:=case when payment_calculation_mode='team' then greatest(0,half-reported_team_paid) else initial end;
 payload:=p_payload||jsonb_build_object('package_name',case when p_options->>'mode'='mini' then 'City hourly photoshoot' when pricing_mode='office_custom' then 'Office-agreed custom budget - office verification required' when pkg is null then 'Custom package - office verification required' else pkg->>'name' end,'package_amount',(q->>'total')::numeric,'client_extra_charge',fee,'discount',discount_amount,'advance_paid',0,'custom_quote',case when pkg is null then q else null end,'package_selection',case when pkg is null then null else pkg||jsonb_build_object('discount_percent',discount_percent,'discount_amount',discount_amount,'gross_total',(q->>'total')::numeric,'net_total',(q->>'net_total')::numeric) end,'booking_options',(p_options-'payment_proof')||jsonb_build_object('booking_intent','confirm','receiving_account',s.payment_accounts->>(p_options->>'payment_method')),'payment_plan',jsonb_build_object('city_deposit',p_options->>'mode'='mini','full_advance',false,'initial',initial,'half_total',half,'half_due_date',due_date,'event_date',first_date,'total',total,'policy_revision',s.revision),'client_notes',coalesce(p_payload->>'client_notes','')||case when p_options->>'mode'='mini' then E'\nCity hourly photoshoot: city-specific pre-booking deposit due now; remaining shoot, editing and travel balance due on shoot day. Publication permission must be obtained separately. Office verifies payment and availability.' else E'\nPayment terms accepted: pre-booking advance counts toward 50%; 50% due '||due_date::text||'; balance due on event day. All payments require office verification.'  end||case when reported_team_paid>0 then E'\nClient-reported prior payment to team (unverified): ৳'||reported_team_paid::text else '' end);
 if website_package is not null then
  payload:=payload||jsonb_build_object(
    'photography_details',coalesce(pkg#>>'{details,photography}',''),
    'cinematography_details',concat_ws(E'\n',pkg#>>'{details,cinematography}',pkg#>>'{details,video}'),
    'album_details',concat_ws(E'\n',pkg#>>'{details,album}',pkg#>>'{details,photobook}',pkg#>>'{details,pendrive}'));
 end if;
 if p_options->>'payment_method'='CASH' and not s.cash_enabled then raise exception 'Cash payments are disabled'; end if;
 result:=public.submit_client_booking(payload);
 if website_package is not null then
  update public.booking_clients set website_package_snapshot=payload->'package_selection'
    where id=(result->>'id')::uuid;
 end if;
 proof:=p_options->'payment_proof';
 if (proof is null or proof='null'::jsonb) and (website_package is null or required_now>0) then raise exception 'An advance payment and reference are required for confirmed booking requests'; end if;
 if proof is not null and proof<>'null'::jsonb then
  if length(trim(coalesce(proof->>'transaction_id','')))<4 then raise exception 'Enter a transaction ID or cash office receipt number'; end if;
  if coalesce(p_options->>'payment_method',proof->>'method') is distinct from proof->>'method' then raise exception 'Payment method does not match the receipt'; end if;
 end if;
 if p_options->>'mode'='mini' and (proof->>'amount')::numeric<>initial then raise exception 'Pay exactly the displayed city pre-booking deposit'; end if;
 if proof is not null and proof<>'null'::jsonb then
  if proof->>'method'='CASH' then
   if not s.cash_enabled then raise exception 'Cash payments are disabled'; end if;
  elsif nullif(trim(s.payment_accounts->>(proof->>'method')),'') is null then raise exception 'Payment method is not configured'; end if;
  if coalesce((proof->>'amount')::numeric,0)<=0 or (proof->>'amount')::numeric>total then raise exception 'Check the payment amount against the payment plan'; end if;
  if website_package is not null and (proof->>'amount')::numeric<required_now then
   raise exception 'Check the payment amount against the payment plan';
  end if;
  insert into public.booking_payment_requests(booking_id,amount,method,transaction_id,payer_phone) values((result->>'id')::uuid,(proof->>'amount')::numeric,proof->>'method',upper(trim(proof->>'transaction_id')),left(coalesce(proof->>'payer_phone',''),30));
 end if;
 return result||jsonb_build_object('payment_plan',payload->'payment_plan','quote',q);
end; $function$;

commit;
