import React from 'react';
import { collections, includedDetails, money, packagePrice, selectedExtras, type Category, type Package } from './catalog';

export default function BookingPackageSelection({ item, category, ids, onChange }: {
  item: Package; category?: Category; ids: string[]; onChange?: (ids: string[]) => void;
}) {
  const selected = selectedExtras(item, ids);
  const details = includedDetails(item);
  return <section aria-label="Selected website package" className="my-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
    <p className="text-sm font-semibold text-emerald-900">{collections[item.collection]}</p>
    <h2 className="font-bold text-emerald-950">{item.name}</h2>
    <p className="text-sm"> {[category?.name, item.tier, packagePrice(item)].filter(Boolean).join(' · ')}</p>
    {(details.length > 0 || item.features.length > 0) && <details className="mt-3">
      <summary className="cursor-pointer font-semibold">What's Included</summary>
      <ul className="mt-2 list-inside list-disc text-sm">
        {details.map(([label, value]) => <li key={label}>{label} · {value}</li>)}
        {item.features.map((feature, i) => <li key={i} className={feature.highlighted ? 'font-bold' : undefined}>{feature.text}</li>)}
      </ul>
    </details>}
    {item.details.instructions && <p className="mt-2 whitespace-pre-wrap text-sm">{item.details.instructions}</p>}
    {item.extras.length > 0 && <fieldset className="mt-3">
      <legend className="font-semibold">Extra Services</legend>
      {(onChange ? item.extras : selected).map(extra => <label key={extra.id} className="mt-2 flex items-start gap-2 text-sm">
        {onChange && <input type="checkbox" className="mt-1" checked={extra.required || ids.includes(extra.id)} disabled={extra.required}
          onChange={e => onChange(e.target.checked ? [...ids, extra.id] : ids.filter(id => id !== extra.id))} />}
        <span><strong>{extra.name}</strong> · {money(extra.price)}{extra.required && ' · Required'}{extra.description && <span className="block">{extra.description}</span>}</span>
      </label>)}
    </fieldset>}
  </section>;
}
