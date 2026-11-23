import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Camera, Check, ChevronLeft, ChevronRight, Crown, X } from 'lucide-react';
import ClientPageShell, { clientFocus } from '../home/ClientPageShell';
import { useCustomConfig } from '../booking/CustomPackages';
import {
  catalogRpc, collections, includedDetails, money, noteFields, packageBookingLink, packagePrice,
  tiers, usePackageCatalog, type Package,
} from './catalog';
import './package-collections.css';

const budgetButton = 'rc-budget-action ' + clientFocus;
const premiumButton = 'rc-premium-action ' + clientFocus;

function Cover({ pkg }: { pkg: Package }) {
  const [failed, setFailed] = useState(false);
  return <div className="rc-package-cover">
    {pkg.cover && !failed ? <img src={pkg.cover} alt="" width="480" height="240" loading="lazy" onError={() => setFailed(true)} /> : <Camera aria-hidden="true" />}
    {pkg.popular && <span className="rc-package-badge"><Crown size={14} aria-hidden="true" />{pkg.collection === 'premium' ? 'Most Popular' : 'Popular'}</span>}
  </div>;
}

function CardFeatures({ pkg, compact = false }: { pkg: Package; compact?: boolean }) {
  const items = [
    ...includedDetails(pkg).map(([label, value]) => ({ text: label + ' · ' + value, highlighted: false })),
    ...pkg.features,
  ];
  if (!items.length) return null;
  return <ul className="rc-package-features">{(compact ? items.slice(0, 4) : items).map((item, i) =>
    <li key={i} className={item.highlighted ? 'font-bold' : undefined}><Check size={15} aria-hidden="true" />{item.text}</li>
  )}</ul>;
}

function BookingLink({ pkg, className }: { pkg: Package; className: string }) {
  const label = pkg.price_kind === 'quote' ? 'Get Quote' : pkg.collection === 'budget' ? pkg.price_kind === 'from' ? 'Select Plan' : 'Book Now' : 'Choose Package';
  return <a className={className} href={packageBookingLink(pkg)}>{label}<ArrowRight size={16} aria-hidden="true" /></a>;
}

function PackageDetails({ pkg, onClose }: { pkg: Package; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [gallery, setGallery] = useState<string[]>([]);
  const [galleryError, setGalleryError] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
    let current = true;
    catalogRpc<string[]>('website_package_gallery', { p_id: pkg.id }).then(images => {
      if (current) setGallery(images);
    }).catch(() => { if (current) setGalleryError(true); });
    return () => { current = false; };
  }, [pkg.id]);
  const notes = noteFields.filter(([key]) => pkg.details[key]);
  const charges = [['hour', 'Additional hour'], ['team', 'Additional team member']] as const;
  const shownCharges = charges.filter(([key]) => pkg.pricing[key] !== undefined);
  return <dialog ref={dialog} onClose={onClose} aria-labelledby="rc-package-details-title" className="rc-package-dialog">
    <div className="flex items-start justify-between gap-3">
      <div><p className="text-sm">{collections[pkg.collection]}</p><h2 id="rc-package-details-title">{pkg.name}</h2><strong>{packagePrice(pkg)}</strong></div>
      <button type="button" className={'rc-package-icon ' + clientFocus} aria-label="Close package details" onClick={() => dialog.current?.close()}><X size={22} /></button>
    </div>
    {(pkg.description || pkg.short_description) && <p className="mt-4 whitespace-pre-wrap">{pkg.description || pkg.short_description}</p>}
    {galleryError && <p role="status" className="mt-3 text-sm">Gallery images could not be loaded.</p>}
    {gallery.length > 0 && <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">{gallery.map((src, index) =>
      <img key={index} src={src} alt={pkg.name + ' gallery photo ' + (index + 1)} loading="lazy" className="aspect-[3/2] w-full rounded-lg object-cover" />
    )}</div>}
    <section className="mt-5"><h3 className="text-lg font-bold">What's Included</h3>
      {includedDetails(pkg).length || pkg.features.length ? <CardFeatures pkg={pkg} /> : <p className="mt-2">Ask the studio for coverage and deliverables.</p>}
    </section>
    <section className="mt-5"><h3 className="text-lg font-bold">Extra Notes</h3>
      {notes.map(([key, label]) => <div key={key} className="mt-2 whitespace-pre-wrap">{key !== 'extra_notes' && <strong className="block">{label}</strong>}{pkg.details[key]}</div>)}
      {shownCharges.map(([key, label]) => <p key={key} className="mt-2">{label} · {money(pkg.pricing[key]!)}</p>)}
      {!notes.length && !shownCharges.length && <p className="mt-2">No additional notes have been listed.</p>}
    </section>
    {pkg.extras.length > 0 && <section className="mt-5"><h3 className="text-lg font-bold">Extra Services</h3><ul className="mt-2 space-y-2">
      {pkg.extras.map(extra => <li key={extra.id}><strong>{extra.name}</strong> · {money(extra.price)} · {extra.required ? 'Required' : 'Optional'}{extra.description && <p>{extra.description}</p>}</li>)}
    </ul></section>}
    <div className="mt-6"><BookingLink pkg={pkg} className={premiumButton} /></div>
  </dialog>;
}

export function BudgetPackages() {
  const { catalog, error } = usePackageCatalog('budget');
  const teamCategory = catalog?.categories.find(category => category.name.trim().toLowerCase() === 'team level');
  const packages = (catalog?.packages ?? []).filter(pkg => pkg.category_id !== teamCategory?.id);
  const teamPackages = (catalog?.packages ?? []).filter(pkg => pkg.category_id === teamCategory?.id);
  const rail = useRef<HTMLDivElement>(null);
  const [paging, setPaging] = useState({ count: 1, page: 0, distance: 0 });
  const [selected, setSelected] = useState<Package | null>(null);

  useEffect(() => {
    const row = rail.current;
    if (!row) return;
    function measure() {
      if (!row) return;
      const first = row.children[0] as HTMLElement | undefined;
      const second = row.children[1] as HTMLElement | undefined;
      const maximum = row.scrollWidth - row.clientWidth;
      const step = second && first ? second.offsetLeft - first.offsetLeft : row.clientWidth;
      const distance = Math.max(step, Math.floor((row.clientWidth + 1) / (step || 1)) * step);
      const count = maximum > 2 ? Math.ceil((maximum - 2) / distance) + 1 : 1;
      const page = maximum > 2 && maximum - row.scrollLeft < 3 ? count - 1 : Math.min(count - 1, Math.round(row.scrollLeft / (distance || 1)));
      setPaging({ count, page, distance });
    }
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    row.addEventListener('scroll', measure, { passive: true });
    measure();
    return () => { observer.disconnect(); row.removeEventListener('scroll', measure); };
  }, [packages.length]);

  function go(page: number) {
    const row = rail.current;
    if (!row) return;
    row.scrollTo({ left: Math.min(row.scrollWidth - row.clientWidth, page * paging.distance),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }

  return <section id="friendly-budget-packages" aria-labelledby="rc-budget-title" className="rc-budget" lang="en">
    <div className="rc-budget-shell">
      <header className="text-center"><h2 id="rc-budget-title">Explore Our Photography <span>Packages</span></h2></header>
      {error ? <p role="status" className="mt-5 text-center">{error}</p> : !catalog ? <p role="status" className="mt-5 text-center">Loading packages…</p> : !packages.length && !teamPackages.length ?
        <p className="mt-5 text-center">No packages are available right now.</p> :
        <>
          {packages.length > 0 && <><div className="rc-budget-carousel">
            <button type="button" className="rc-package-icon rc-budget-arrow" aria-label="Previous packages" disabled={paging.page === 0} onClick={() => go(paging.page - 1)}><ChevronLeft /></button>
            <div className="rc-budget-rail" ref={rail} tabIndex={0} aria-label="Friendly Budget package cards">
              {packages.map(pkg => <article key={pkg.id} className={'rc-budget-card' + (pkg.featured ? ' is-featured' : '')}>
                <Cover key={pkg.cover} pkg={pkg} />
                <div className="rc-budget-content">
                  <h3>{pkg.name}</h3>
                  {pkg.short_description && <p className="rc-budget-description">{pkg.short_description}</p>}
                  <CardFeatures pkg={pkg} compact />
                  <p className="rc-budget-price">{packagePrice(pkg)}</p>
                  <BookingLink pkg={pkg} className={budgetButton} />
                  <button type="button" className="rc-budget-details" onClick={() => setSelected(pkg)}>View details</button>
                </div>
              </article>)}
            </div>
            <button type="button" className="rc-package-icon rc-budget-arrow" aria-label="Next packages" disabled={paging.page >= paging.count - 1} onClick={() => go(paging.page + 1)}><ChevronRight /></button>
          </div>
          {paging.count > 1 && <div className="rc-budget-dots" aria-label="Package carousel pages">
            {Array.from({ length: paging.count }, (_, page) =>
              <button key={page} type="button" aria-label={'Go to package group ' + (page + 1)} aria-current={page === paging.page ? 'true' : undefined} onClick={() => go(page)} />)}
          </div>}</>}
          {teamPackages.length > 0 && <section className="rc-budget-team" aria-labelledby="rc-budget-team-title">
            <h3 id="rc-budget-team-title">Team &amp; Photographer Level Packages</h3>
            <div className="rc-budget-team-grid">
              {teamPackages.map(pkg => <article key={pkg.id} className="rc-budget-card rc-budget-team-card">
                <Cover key={pkg.cover} pkg={pkg} />
                <div className="rc-budget-content">
                  <h4>{pkg.name}</h4>
                  {pkg.short_description && <p className="rc-budget-description">{pkg.short_description}</p>}
                  <CardFeatures pkg={pkg} compact />
                  <p className="rc-budget-price">{packagePrice(pkg)}</p>
                  <BookingLink pkg={pkg} className={budgetButton} />
                  <button type="button" className="rc-budget-details" onClick={() => setSelected(pkg)}>View details</button>
                </div>
              </article>)}
            </div>
          </section>}
        </>}
    </div>
    {selected && <PackageDetails pkg={selected} onClose={() => setSelected(null)} />}
  </section>;
}

function ComparePackages({ packages }: { packages: Package[] }) {
  const details = packages.map(pkg => new Map(includedDetails(pkg)));
  const rows = [...new Set(details.flatMap(items => [...items.keys()]))];
  return <div className="rc-compare-table"><table>
    <thead><tr><th scope="col">Package</th>{packages.map(pkg => <th key={pkg.id} scope="col">{pkg.tier}</th>)}</tr></thead>
    <tbody>
      <tr><th scope="row">Price</th>{packages.map(pkg => <td key={pkg.id}>{packagePrice(pkg)}</td>)}</tr>
      {rows.map(label => <tr key={label}><th scope="row">{label}</th>{details.map((items, i) => <td key={packages[i].id}>{items.get(label) || '—'}</td>)}</tr>)}
      {packages.some(pkg => pkg.features.length > 0) && <tr><th scope="row">Other included features</th>{packages.map(pkg =>
        <td key={pkg.id}>{pkg.features.length ? <ul>{pkg.features.map((feature, i) => <li key={i}>{feature.text}</li>)}</ul> : '—'}</td>
      )}</tr>}
    </tbody>
  </table></div>;
}

export function PremiumPackages() {
  const { catalog, error } = usePackageCatalog('premium');
  const { config } = useCustomConfig();
  const [categoryId, setCategoryId] = useState('');
  const [selected, setSelected] = useState<Package | null>(null);
  const [compare, setCompare] = useState(false);
  const category = catalog?.categories.find(item => item.id === categoryId) ?? catalog?.categories[0];
  const packages = (catalog?.packages ?? []).filter(pkg => pkg.category_id === category?.id)
    .sort((a, b) => Number(b.featured) - Number(a.featured) || a.position - b.position || tiers.indexOf(a.tier!) - tiers.indexOf(b.tier!));

  return <ClientPageShell current="packages"><main id="page-content" className="rc-premium" lang="en">
    <header className="rc-premium-heading"><h1>Premium Storytelling Packages</h1><p>Choose your event category and compare wedding photography and cinematography packages.</p></header>
    {error ? <p role="status" className="text-center">{error}</p> : !catalog ? <p role="status" className="text-center">Loading packages…</p> : <>
      <nav aria-label="Premium package categories" className="rc-premium-categories">{catalog.categories.map(item =>
        <button key={item.id} type="button" aria-pressed={item.id === category?.id} onClick={() => setCategoryId(item.id)}>{item.name}</button>
      )}</nav>
      {category && <div className="rc-selected-category"><h2>{category.name}</h2>{category.description && <p>{category.description}</p>}</div>}
      <div className="rc-premium-grid">{packages.map(pkg =>
        <article className={'rc-premium-card' + (pkg.popular || pkg.featured ? ' is-featured' : '')} key={pkg.id}>
          <Cover key={pkg.cover} pkg={pkg} />
          <div className="rc-premium-content">
            <h3>{pkg.name}</h3>{pkg.name !== pkg.tier && <p className="mt-1">{pkg.tier}</p>}
            <p className="rc-premium-price">{packagePrice(pkg)}</p>
            {pkg.short_description && <p className="rc-premium-summary">{pkg.short_description}</p>}
            <CardFeatures pkg={pkg} />
            <div className="rc-premium-card-actions">
              <button type="button" className="rc-premium-outline" aria-label={'View details for ' + pkg.name} onClick={() => setSelected(pkg)}>View Details</button>
              <BookingLink pkg={pkg} className={premiumButton} />
            </div>
          </div>
        </article>
      )}</div>
      {!packages.length && <p className="mt-5 text-center">No packages are available in this category right now.</p>}
      {packages.length > 1 && <section className="rc-compare">
        <button type="button" className="rc-premium-outline" aria-expanded={compare} aria-controls="rc-package-comparison" onClick={() => setCompare(x => !x)}>Compare Packages</button>
        <div id="rc-package-comparison" hidden={!compare}>{compare && <ComparePackages packages={packages} />}</div>
      </section>}
    </>}
    <div className="rc-package-footer-links">
      <a href="/?intro=done#friendly-budget-packages">Friendly Budget Packages</a>
      <a href="/wedding-membership">Wedding Membership</a>
      {config?.mini_enabled && <a href="/booking/city">City Hourly Photoshoot</a>}
      <a href="/booking">Customize a Booking</a>
    </div>
    {selected && <PackageDetails pkg={selected} onClose={() => setSelected(null)} />}
  </main></ClientPageShell>;
}
