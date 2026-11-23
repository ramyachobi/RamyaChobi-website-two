import React, { useEffect, useState } from 'react';
import {
  catalogRpc, collections, money, noteFields, packageAmount, packagePrice, priceFields, serviceFields, tiers,
  type Catalog, type Category, type Collection, type ExtraService, type Feature, type Package,
} from './catalog';

const control = 'min-h-11 w-full min-w-0 rounded-xl border border-stone-300 bg-white px-3 py-2 text-slate-900';
const button = 'min-h-11 rounded-xl border border-stone-300 bg-white px-3 py-2 font-semibold disabled:opacity-50';
const primary = 'min-h-11 rounded-xl bg-emerald-900 px-4 py-2 font-bold text-white disabled:opacity-50';
const box = 'min-w-0 rounded-2xl border border-stone-200 bg-white p-4';
const grid = 'grid min-w-0 gap-3 sm:grid-cols-2';
const emptyCatalog: Catalog = { packages: [], categories: [] };

function emptyCategory(collection: Collection): Category {
  return { id: '', collection, name: '', description: '', position: 0, active: true };
}

function emptyPackage(collection: Collection, category: string): Package {
  return {
    id: '', collection, category_id: category, tier: collection === 'premium' ? 'Signature' : null,
    name: '', short_description: '', description: '', cover: '', gallery: [], price_kind: 'fixed', pricing: {},
    details: {}, photographers: null, photographer_level: '', cinematographers: null, cinematographer_level: '',
    drone: null, features: [], extras: [], position: 0, popular: false, featured: false,
    published: false, active: true, deleted: false, revision: '',
  };
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <label className="inline-flex min-h-10 items-center gap-2">
    <input type="checkbox" className="h-5 w-5 accent-emerald-800" checked={checked} onChange={e => onChange(e.target.checked)} />{label}
  </label>;
}

function TextField({ label, value, onChange, multiline, maxLength, required }: {
  label: string; value: string; onChange: (value: string) => void; multiline?: boolean; maxLength?: number; required?: boolean;
}) {
  return <label className="block min-w-0 space-y-1"><span className="font-semibold">{label}</span>
    {multiline ? <textarea className={control} rows={3} value={value} maxLength={maxLength} required={required} onChange={e => onChange(e.target.value)} />
      : <input className={control} value={value} maxLength={maxLength} required={required} onChange={e => onChange(e.target.value)} />}
  </label>;
}

function NumberField({ label, value, onChange, minor, min = 0, max }: {
  label: string; value?: number | null; onChange: (value: number | undefined) => void; minor?: boolean; min?: number; max?: number;
}) {
  return <label className="block min-w-0 space-y-1"><span className="font-semibold">{label}</span>
    <input type="number" className={control} min={min} max={max} step={minor ? '0.01' : '1'} value={value ?? ''} onChange={e => onChange(e.target.value === '' ? undefined : e.target.valueAsNumber)} />
  </label>;
}

function moveFeature(list: Feature[], from: number, to: number) {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function FeatureEditor({ features, onChange }: { features: Feature[]; onChange: (list: Feature[]) => void }) {
  const setFeature = (index: number, patch: Partial<Feature>) => onChange(features.map((item, i) => i === index ? { ...item, ...patch } : item));
  return <section className={box}><h3 className="mb-3 text-lg font-bold">What's Included · Custom features</h3>
    <div className="space-y-3">{features.map((item, i) => <div key={i} className="rounded-xl border border-stone-200 p-3">
      <TextField label={'Feature ' + (i + 1)} value={item.text} maxLength={500} required onChange={text => setFeature(i, { text })} />
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        <Toggle label="Show" checked={item.visible} onChange={visible => setFeature(i, { visible })} />
        <Toggle label="Highlight" checked={item.highlighted} onChange={highlighted => setFeature(i, { highlighted })} />
        <button className={button} type="button" disabled={i === 0} onClick={() => onChange(moveFeature(features, i, i - 1))}>Move Up</button>
        <button className={button} type="button" disabled={i === features.length - 1} onClick={() => onChange(moveFeature(features, i, i + 1))}>Move Down</button>
        <button className={button} type="button" onClick={() => onChange(features.filter((_, index) => index !== i))}>Remove</button>
      </div>
    </div>)}</div>
    <button className={button + ' mt-3'} type="button" disabled={features.length >= 60} onClick={() => onChange([...features, { text: '', visible: true, highlighted: false }])}>Add Feature</button>
  </section>;
}

function ExtraEditor({ extras, onChange }: { extras: ExtraService[]; onChange: (list: ExtraService[]) => void }) {
  const changeExtra = (id: string, patch: Partial<ExtraService>) => onChange(extras.map(item => item.id === id ? { ...item, ...patch } : item));
  return <section className={box}><h3 className="mb-3 text-lg font-bold">Extra Services</h3>
    <div className="space-y-3">{extras.map(item => <div key={item.id} className="space-y-3 rounded-xl border border-stone-200 p-3">
      <div className={grid}>
        <TextField label="Service name" value={item.name} maxLength={160} required onChange={name => changeExtra(item.id, { name })} />
        <NumberField label="Additional price (৳)" value={item.price} max={1000000} minor onChange={price => changeExtra(item.id, { price: price ?? 0 })} />
      </div>
      <TextField label="Service description" multiline value={item.description} maxLength={1000} onChange={description => changeExtra(item.id, { description })} />
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        <Toggle label="Enabled" checked={item.enabled} onChange={enabled => changeExtra(item.id, { enabled })} />
        <Toggle label="Required" checked={item.required} onChange={required => changeExtra(item.id, { required })} />
        <button className={button} type="button" onClick={() => onChange(extras.filter(extra => extra.id !== item.id))}>Remove</button>
      </div>
    </div>)}</div>
    <button className={button + ' mt-3'} type="button" disabled={extras.length >= 30} onClick={() => onChange([
      ...extras, { id: crypto.randomUUID(), name: '', description: '', price: 0, enabled: true, required: false },
    ])}>Add Extra Service</button>
  </section>;
}

async function encodePhoto(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024) {
    throw new Error('Choose a JPEG, PNG or WebP image under 20 MB.');
  }
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1000 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image processing is unavailable.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.83, 0.68, 0.52, 0.37]) {
      const result = canvas.toDataURL('image/webp', quality);
      if (result.length <= 215000) return result;
    }
    throw new Error('This image could not be resized. Try a smaller photo.');
  } finally {
    image.close();
  }
}

function ImagesEditor({ item, onChange }: { item: Package; onChange: (patch: Partial<Package>) => void }) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  async function upload(files: FileList | null, cover: boolean) {
    if (!files?.length) return;
    setError('');
    setWorking(true);
    try {
      if (!cover && item.gallery.length + files.length > 8) throw new Error('A package can contain up to eight gallery photos.');
      const urls: string[] = [];
      for (const file of Array.from(files)) urls.push(await encodePhoto(file));
      onChange(cover ? { cover: urls[0] } : { gallery: [...item.gallery, ...urls] });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Image could not be processed.');
    } finally { setWorking(false); }
  }
  const accept = 'image/jpeg,image/png,image/webp';
  return <fieldset className={box} disabled={working}>
    <legend className="px-1 text-lg font-bold">Package Images</legend>
    <label className="block font-semibold">Upload / replace cover<input className="mt-1 block w-full" type="file" accept={accept} onChange={e => { void upload(e.target.files, true); e.currentTarget.value = ''; }} /></label>
    <div className="mt-3">
      <TextField label="Cover image URL" value={item.cover.startsWith('data:') ? '' : item.cover} onChange={cover => onChange({ cover })} />
    </div>
    {item.cover && <div className="my-3 flex items-center gap-3"><img src={item.cover} alt="Cover preview" className="h-20 w-28 rounded-lg object-cover" />
      <button className={button} type="button" onClick={() => onChange({ cover: '' })}>Remove cover</button></div>}
    <label className="mt-3 block font-semibold">Upload gallery images<input className="mt-1 block w-full" type="file" multiple accept={accept} onChange={e => { void upload(e.target.files, false); e.currentTarget.value = ''; }} /></label>
    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{item.gallery.map((src, i) => <div key={i}>
      <img src={src} alt={'Gallery image ' + (i + 1)} className="aspect-[3/2] w-full rounded-lg object-cover" />
      <button className={button + ' mt-1 w-full'} type="button" onClick={() => onChange({ gallery: item.gallery.filter((_, index) => index !== i) })}>Remove photo {i + 1}</button>
    </div>)}</div>
    {working && <p role="status" className="mt-2">Preparing photos…</p>}
    {error && <p role="alert" className="mt-2 text-red-800">{error}</p>}
  </fieldset>;
}

function PackageForm({ item, categories, busy, onChange, onSave, onCancel }: {
  item: Package; categories: Category[]; busy: boolean; onChange: (patch: Partial<Package>) => void; onSave: () => void; onCancel: () => void;
}) {
  const patch = onChange;
  const applicable = categories.filter(category => category.collection === item.collection);
  return <form className="mt-4 space-y-3" onSubmit={e => { e.preventDefault(); onSave(); }}>
    <fieldset disabled={busy} className="space-y-3">
      <section className={box}>
        <h3 className="mb-3 text-lg font-bold">{item.id ? 'Edit Package' : 'New Package'}</h3>
        <div className={grid}>
          <TextField label="Package name" value={item.name} maxLength={160} required onChange={name => patch({ name })} />
          <label className="space-y-1"><span className="font-semibold">Collection</span>
            <select className={control} value={item.collection} onChange={e => {
              const collection = e.target.value as Collection;
              patch({ collection, category_id: categories.find(category => category.collection === collection)?.id ?? '',
                tier: collection === 'premium' ? 'Signature' : null, published: false });
            }}>
              {Object.entries(collections).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="space-y-1"><span className="font-semibold">Category</span>
            <select className={control} required value={item.category_id} onChange={e => patch({ category_id: e.target.value })}>
              <option value="" disabled>Select a category</option>
              {applicable.map(category => <option key={category.id} value={category.id}>{category.name}{!category.active && ' (hidden)'}</option>)}
            </select>
          </label>
          {item.collection === 'premium' && <label className="space-y-1"><span className="font-semibold">Tier</span>
            <select className={control} value={item.tier ?? ''} onChange={e => patch({ tier: e.target.value as Package['tier'] })}>
              {tiers.map(tier => <option key={tier}>{tier}</option>)}
            </select></label>}
          <NumberField label="Display order" value={item.position} min={-10000} max={10000} onChange={position => patch({ position: position ?? 0 })} />
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4">
          <Toggle label="Published / visible" checked={item.published} onChange={published => patch({ published })} />
          <Toggle label="Active / bookable" checked={item.active} onChange={active => patch({ active })} />
          <Toggle label="Popular badge" checked={item.popular} onChange={popular => patch({ popular })} />
          <Toggle label="Featured" checked={item.featured} onChange={featured => patch({ featured })} />
        </div>
        <div className="mt-3 grid gap-3">
          <TextField label="Short description" multiline maxLength={500} value={item.short_description} onChange={short_description => patch({ short_description })} />
          <TextField label="Full description" multiline maxLength={8000} value={item.description} onChange={description => patch({ description })} />
        </div>
      </section>
      <section className={box}>
        <h3 className="mb-3 text-lg font-bold">Pricing</h3>
        <label className="block max-w-sm space-y-1"><span className="font-semibold">Pricing format</span>
          <select className={control} value={item.price_kind} onChange={e => patch({ price_kind: e.target.value as Package['price_kind'] })}>
            <option value="fixed">Fixed price</option><option value="from">Starting price · request a quote</option><option value="quote">Custom quotation</option>
          </select></label>
        <p className="my-3 text-sm text-stone-700">Displayed price {packagePrice(item)}. Offer price takes priority, followed by discounted price, percentage discount, and base price. Booking deposit takes priority over the advance amount.</p>
        <div className={grid}>{priceFields.map(([key, label]) =>
          <NumberField key={key} label={label + (key === 'discount_percent' ? ' (%)' : ' (৳)')} value={item.pricing[key]}
            max={key === 'discount_percent' ? 99.99 : 10000000} minor onChange={value => {
              const pricing = { ...item.pricing };
              if (value === undefined) delete pricing[key]; else pricing[key] = value;
              patch({ pricing });
            }} />
        )}</div>
      </section>
      <ImagesEditor item={item} onChange={patch} />
      <section className={box}>
        <h3 className="mb-3 text-lg font-bold">What's Included · Coverage & deliverables</h3>
        <div className={grid}>
          <NumberField label="Photographer quantity" value={item.photographers} max={100} onChange={n => patch({ photographers: n ?? null })} />
          <TextField label="Photographer level" value={item.photographer_level} maxLength={100} onChange={photographer_level => patch({ photographer_level })} />
          <NumberField label="Cinematographer quantity" value={item.cinematographers} max={100} onChange={n => patch({ cinematographers: n ?? null })} />
          <TextField label="Cinematographer level" value={item.cinematographer_level} maxLength={100} onChange={cinematographer_level => patch({ cinematographer_level })} />
          <label className="space-y-1"><span className="font-semibold">Drone availability</span>
            <select className={control} value={item.drone === null ? '' : String(item.drone)} onChange={e => patch({ drone: e.target.value ? e.target.value === 'true' : null })}>
              <option value="">Unspecified</option><option value="true">Available</option><option value="false">Not included</option>
            </select>
          </label>
          {serviceFields.map(([key, label]) => <TextField key={key} label={label} multiline value={item.details[key] ?? ''}
            maxLength={3000} onChange={value => patch({ details: { ...item.details, [key]: value } })} />)}
        </div>
      </section>
      <FeatureEditor features={item.features} onChange={features => patch({ features })} />
      <section className={box}>
        <h3 className="mb-3 text-lg font-bold">Extra Notes</h3>
        <div className="grid gap-3">{noteFields.map(([key, label]) => <TextField key={key} label={label} multiline value={item.details[key] ?? ''}
          maxLength={3000} onChange={value => patch({ details: { ...item.details, [key]: value } })} />)}</div>
      </section>
      <ExtraEditor extras={item.extras} onChange={extras => patch({ extras })} />
    </fieldset>
    <div className="sticky bottom-0 flex flex-wrap gap-3 border-t border-stone-200 bg-[#f8f6ef] py-3">
      <button type="submit" disabled={busy} className={primary}>{busy ? 'Saving…' : 'Save Package'}</button>
      <button type="button" disabled={busy} className={button} onClick={onCancel}>Close Editor</button>
    </div>
  </form>;
}

export default function PackageManagement({ token, collection }: { token: string; collection: Collection }) {
  const [catalog, setCatalog] = useState<Catalog>(emptyCatalog);
  const [category, setCategory] = useState<Category>(emptyCategory(collection));
  const [editing, setEditing] = useState<Package | null>(null);
  const [filter, setFilter] = useState('');
  const [archived, setArchived] = useState(false);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const categories = catalog.categories.filter(item => item.collection === collection);
  const packages = catalog.packages.filter(pkg => pkg.collection === collection && pkg.deleted === archived && (!filter || pkg.category_id === filter));
  const load = () => catalogRpc<Catalog>('website_package_admin_catalog', { p_token: token });

  useEffect(() => {
    let current = true;
    load().then(data => { if (current) setCatalog(data); }).catch(e => {
      if (current) setError(e.message);
    }).finally(() => { if (current) setBusy(false); });
    return () => { current = false; };
  }, [token]);

  async function run(action: () => Promise<void>, success: string) {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      await action();
      setMessage(success);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save the changes.'); }
    finally { setBusy(false); }
  }

  function savePackage(pkg: Package, status: string, close = false) {
    return run(async () => {
      if (pkg.price_kind !== 'quote' && packageAmount(pkg) <= 0) throw new Error('Enter a valid base price.');
      const saved = await catalogRpc<Package>('website_package_admin_save', { p_token: token, p_package: pkg });
      setCatalog(data => ({ ...data, packages: [...data.packages.filter(item => item.id !== saved.id), saved]
        .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)) }));
      if (close) setEditing(null);
    }, status);
  }

  function duplicate(pkg: Package) {
    setEditing({ ...structuredClone(pkg), id: '', revision: '', name: (pkg.name + ' (copy)').slice(0, 160), published: false,
      deleted: false, extras: pkg.extras.map(extra => ({ ...extra, id: crypto.randomUUID() })) });
  }

  function saveCategory() {
    return run(async () => {
      const saved = await catalogRpc<Category>('website_package_admin_category', { p_token: token, p_category: category });
      setCatalog(data => ({ ...data, categories: [...data.categories.filter(item => item.id !== saved.id), saved]
        .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)) }));
      setCategory(emptyCategory(collection));
    }, 'Category saved.');
  }

  return <section className="mx-auto max-w-6xl px-4 py-5" aria-label={collections[collection]}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-2xl font-black">{collections[collection]}</h2>
      <button className={primary} type="button" disabled={busy || !categories.length || !!editing} onClick={() => setEditing(emptyPackage(collection, filter || categories[0].id))}>Add New Package</button>
    </div>
    {message && <p className="mt-3 rounded-xl bg-emerald-50 p-3" role="status">{message}</p>}
    {error && <p className="mt-3 rounded-xl bg-red-50 p-3 text-red-900" role="alert">{error}</p>}
    {busy && <p className="mt-3" role="status">Working…</p>}
    {editing ? <PackageForm item={editing} categories={catalog.categories} busy={busy} onChange={patch => setEditing(current => current && ({ ...current, ...patch }))}
      onSave={() => { void savePackage(editing, 'Package saved.', true); }} onCancel={() => setEditing(null)} /> : <>
      <details className={box + ' mt-4'}>
        <summary className="cursor-pointer font-bold">Manage Categories</summary>
        <div className="my-3 flex flex-wrap gap-2">
          {categories.map(item => <button key={item.id} type="button" className={button} disabled={busy} onClick={() => setCategory(item)}>
            {item.name}{!item.active && ' (hidden)'}
          </button>)}
          <button type="button" className={button} disabled={busy} onClick={() => setCategory(emptyCategory(collection))}>New Category</button>
        </div>
        <form className="space-y-3" onSubmit={e => { e.preventDefault(); void saveCategory(); }}>
          <fieldset disabled={busy} className="space-y-3">
            <div className={grid}>
              <TextField label="Category name" value={category.name} maxLength={100} required onChange={name => setCategory({ ...category, name })} />
              <NumberField label="Category display order" value={category.position} min={-10000} max={10000} onChange={position => setCategory({ ...category, position: position ?? 0 })} />
            </div>
            <TextField label="Category description" multiline value={category.description} maxLength={1000} onChange={description => setCategory({ ...category, description })} />
            <Toggle label="Show category" checked={category.active} onChange={active => setCategory({ ...category, active })} />
            <button className={primary + ' block'} type="submit">Save Category</button>
          </fieldset>
        </form>
      </details>
      <div className="my-4 flex flex-wrap items-end gap-3">
        <label className="w-full max-w-xs space-y-1"><span className="font-semibold">Filter by category</span>
          <select className={control} value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="">All categories</option>{categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <button className={button} type="button" aria-pressed={archived} onClick={() => setArchived(x => !x)}>{archived ? 'Show current packages' : 'Show deleted packages'}</button>
        <button className={button} type="button" disabled={busy} onClick={() => void run(async () => setCatalog(await load()), 'Package list refreshed.')}>Refresh</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{packages.map(pkg => <article className={box} key={pkg.id}>
        <p className="text-sm text-stone-700">{categories.find(item => item.id === pkg.category_id)?.name}{pkg.tier ? ' · ' + pkg.tier : ''}</p>
        <h3 className="mt-1 break-words text-lg font-bold">{pkg.name}</h3>
        <p>{packagePrice(pkg)} {pkg.pricing.base && pkg.pricing.base !== packageAmount(pkg) && pkg.price_kind !== 'quote' ? <del>{money(pkg.pricing.base)}</del> : null}</p>
        <p className="mt-1 text-sm text-stone-700">{pkg.published ? 'Published' : 'Unpublished'} · {pkg.active ? 'Active' : 'Inactive'}{pkg.featured ? ' · Featured' : ''}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {archived ? <button type="button" className={button} disabled={busy} onClick={() => void savePackage({ ...pkg, deleted: false }, 'Package restored as unpublished.')}>Restore</button> : <>
            <button type="button" className={button} disabled={busy} onClick={() => setEditing(pkg)}>Edit</button>
            <button type="button" className={button} disabled={busy} onClick={() => duplicate(pkg)}>Duplicate</button>
            <button type="button" className={button} disabled={busy} onClick={() => void savePackage({ ...pkg, published: !pkg.published }, pkg.published ? 'Package unpublished.' : 'Package published.')}>{pkg.published ? 'Unpublish' : 'Publish'}</button>
            <button type="button" className={button} disabled={busy} onClick={() => void savePackage({ ...pkg, active: !pkg.active }, pkg.active ? 'Package deactivated.' : 'Package activated.')}>{pkg.active ? 'Deactivate' : 'Activate'}</button>
            <button type="button" className={button + ' text-red-800'} disabled={busy} onClick={() => void savePackage({ ...pkg, published: false, deleted: true }, 'Package moved to deleted packages.')}>Delete</button>
          </>}
        </div>
      </article>)}</div>
      {!busy && packages.length === 0 && <p>No packages in this view.</p>}
    </>}
  </section>;
}
