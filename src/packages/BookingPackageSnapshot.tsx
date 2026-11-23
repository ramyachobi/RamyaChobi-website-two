import React from 'react';
import { collections, includedDetails, money, type PackageSnapshot } from './catalog';

export default function BookingPackageSnapshot({ snapshot }: { snapshot: PackageSnapshot }) {
  const included = includedDetails(snapshot);
  const extras = snapshot.extra_services ?? [];
  return <details className="my-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm">
    <summary className="cursor-pointer font-bold">Saved package · {snapshot.name}</summary>
    <p className="mt-2">{[collections[snapshot.collection], snapshot.category, snapshot.tier].filter(Boolean).join(' · ')}</p>
    <p className="mt-1 font-semibold">{snapshot.price === null ? 'Custom quotation' : (snapshot.price_kind === 'from' ? 'From ' : '') + money(snapshot.price)}</p>
    {(included.length > 0 || snapshot.included_services?.length > 0) && <div className="mt-2">
      <strong>What's Included</strong><ul className="list-inside list-disc">
        {included.map(([label, value]) => <li key={label}>{label} · {value}</li>)}
        {snapshot.included_services?.map((item, index) => <li key={index}>{item.text}</li>)}
      </ul>
    </div>}
    {extras.length > 0 && <div className="mt-2"><strong>Booked Extra Services</strong>
      <ul className="list-inside list-disc">{extras.map(item => <li key={item.id}>{item.name} · {money(item.price)}</li>)}</ul>
    </div>}
  </details>;
}
