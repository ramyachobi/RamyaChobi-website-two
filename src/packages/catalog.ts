import { useEffect, useState } from 'react';
import { supabase } from '../services/supabase';

export const collections = {
  budget: 'Friendly Budget Packages',
  premium: 'Premium Storytelling Packages',
} as const;
export type Collection = keyof typeof collections;
export const tiers = ['Signature', 'Prestige', 'Storytelling'] as const;
export type Tier = typeof tiers[number];

export const serviceFields = [
  ['duration', 'Duration'],
  ['event_coverage', 'Event coverage'],
  ['photography', 'Photography services & deliverables'],
  ['cinematography', 'Cinematography services'],
  ['editing', 'Editing & color grading'],
  ['album', 'Album'],
  ['photobook', 'Photobook'],
  ['pendrive', 'Pendrive'],
  ['highlight_film', 'Highlight film'],
  ['video', 'Video deliverables'],
  ['benefits', 'Additional benefits'],
] as const;
export const noteFields = [
  ['extra_notes', 'Extra notes'],
  ['terms', 'Terms & conditions'],
  ['instructions', 'Booking instructions'],
] as const;
export type DetailKey = (typeof serviceFields | typeof noteFields)[number][0];
export const priceFields = [
  ['base', 'Regular / base price'],
  ['discounted', 'Discounted price'],
  ['discount_percent', 'Discount percentage'],
  ['offer', 'Special offer price'],
  ['advance', 'Advance booking amount'],
  ['deposit', 'Booking deposit'],
  ['hour', 'Additional hour charge'],
  ['team', 'Additional team member charge'],
] as const;
export type PriceKey = typeof priceFields[number][0];

export interface Category {
  id: string;
  collection: Collection;
  name: string;
  description: string;
  position: number;
  active: boolean;
}
export interface Feature {
  text: string;
  highlighted: boolean;
  visible: boolean;
}
export interface ExtraService {
  id: string;
  name: string;
  description: string;
  price: number;
  enabled: boolean;
  required: boolean;
}
export interface Package {
  id: string;
  collection: Collection;
  category_id: string;
  tier: Tier | null;
  name: string;
  short_description: string;
  description: string;
  cover: string;
  gallery: string[];
  price_kind: 'fixed' | 'from' | 'quote';
  pricing: Partial<Record<PriceKey, number>>;
  details: Partial<Record<DetailKey, string>>;
  photographers: number | null;
  photographer_level: string;
  cinematographers: number | null;
  cinematographer_level: string;
  drone: boolean | null;
  features: Feature[];
  extras: ExtraService[];
  position: number;
  popular: boolean;
  featured: boolean;
  published: boolean;
  active: boolean;
  deleted: boolean;
  revision: string;
}
export interface Catalog {
  categories: Category[];
  packages: Package[];
}

export async function catalogRpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await (supabase as any).rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export function usePackageCatalog(collection: Collection | null) {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    catalogRpc<Catalog>('website_package_catalog', { p_collection: collection }).then(data => {
      if (current) setCatalog(data);
    }).catch(() => {
      if (current) setError('Packages could not be loaded. Please refresh and try again.');
    });
    return () => { current = false; };
  }, [collection]);
  return { catalog, error };
}

export function packageAmount(pkg: Package): number {
  const { base = 0, offer, discounted, discount_percent } = pkg.pricing;
  if (pkg.price_kind === 'quote') return 0;
  return offer ?? discounted ?? (discount_percent !== undefined ? Math.round(base * (100 - discount_percent)) / 100 : base);
}

export const money = (amount: number) => '৳' + amount.toLocaleString('en-US', { maximumFractionDigits: 2 });

export function packagePrice(pkg: Package) {
  if (pkg.price_kind === 'quote') return 'Get Quote';
  return (pkg.price_kind === 'from' ? 'From ' : '') + money(packageAmount(pkg));
}

export function packageBookingLink(pkg: Package) {
  const query = new URLSearchParams({ package: pkg.id });
  if (pkg.price_kind !== 'fixed') query.set('intent', 'discussion');
  return '/booking?' + query;
}

export function includedDetails(pkg: Pick<Package, 'photographers' | 'photographer_level' | 'cinematographers' | 'cinematographer_level' | 'details' | 'drone'>): [string, string][] {
  const items: [string, string][] = [];
  if (pkg.photographers !== null || pkg.photographer_level) {
    items.push(['Photography team', [pkg.photographers, pkg.photographer_level].filter(x => x !== null && x !== '').join(' · ')]);
  }
  if (pkg.cinematographers !== null || pkg.cinematographer_level) {
    items.push(['Cinematography team', [pkg.cinematographers, pkg.cinematographer_level].filter(x => x !== null && x !== '').join(' · ')]);
  }
  for (const [key, label] of serviceFields) {
    const value = pkg.details[key];
    if (value) items.push([label, value]);
  }
  if (pkg.drone !== null) items.push(['Drone', pkg.drone ? 'Available' : 'Not included']);
  return items;
}

export function selectedExtras(pkg: Package, ids: string[]) {
  return pkg.extras.filter(extra => extra.enabled && (extra.required || ids.includes(extra.id)));
}

export function packageDeposit(pkg: Package | undefined, fallback: number) {
  return pkg?.pricing.deposit ?? pkg?.pricing.advance ?? fallback;
}

export type PackageSnapshot = Pick<Package, 'id' | 'collection' | 'tier' | 'name' | 'details' | 'price_kind' |
  'photographers' | 'photographer_level' | 'cinematographers' | 'cinematographer_level' | 'drone'> & {
  category: string;
  price: number | null;
  included_services: Feature[];
  extra_services: ExtraService[];
};
