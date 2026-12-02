import React, { useEffect, useState } from 'react';
import { Clock3 } from 'lucide-react';
import { countdownParts } from './countdown';

export default function DeliveryCountdown({ expiresAt, serverOffset = 0 }: { expiresAt?: string | null; serverOffset?: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const update = () => setNow(Date.now());
    const timer = window.setInterval(update, 1000);
    window.addEventListener('focus', update);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', update); };
  }, []);
  const valid = Boolean(expiresAt && Number.isFinite(Date.parse(expiresAt)));
  const ended = valid && Date.parse(expiresAt!) <= now + serverOffset;
  const parts = countdownParts(expiresAt, now + serverOffset);
  return <section aria-label="Access countdown" className="overflow-hidden rounded-2xl border border-emerald-900/10 bg-[#193e32] p-3.5 text-white shadow-sm sm:p-5">
    <h2 className="flex items-center gap-2 text-sm font-bold text-emerald-100"><Clock3 className="h-4 w-4 shrink-0" />{!valid ? 'মেয়াদ নির্ধারিত হয়নি' : ended ? 'ডাউনলোডের মেয়াদ শেষ' : 'ডাউনলোডের বাকি সময়'}</h2>
    {valid && <div role="timer" aria-live="off" aria-label="Days hours minutes seconds remaining" className="mt-2 grid max-w-xl grid-cols-4 gap-1.5 sm:gap-3">{parts.map((value, index) => <div key={index} className="rounded-xl border border-white/15 bg-white/10 px-1 py-1.5 text-center"><span className="block font-mono text-xl font-bold tabular-nums sm:text-2xl">{String(value).padStart(2, '0')}</span><span className="block text-xs text-emerald-100">{['দিন', 'ঘণ্টা', 'মিনিট', 'সেকেন্ড'][index]}</span></div>)}</div>}
    {valid && <p className="mt-2 text-xs leading-5 text-emerald-100">শেষ সময়: {new Intl.DateTimeFormat('bn-BD', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' }).format(new Date(expiresAt!))} (বাংলাদেশ সময়)। {ended && 'সহায়তার জন্য File Recovery দেখুন।'}</p>}
  </section>;
}
