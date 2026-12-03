import React, { useCallback, useEffect, useMemo, useState } from 'react';
import DeliveryBulkDownloads from './DeliveryBulkDownloads';
import DeliveryCountdown from './DeliveryCountdown';
import DeliveryPreviewGallery from './DeliveryPreviewGallery';
import { deliveryView, deliveryPath, deliveryPreviews, deliveryFileAllowed, effectiveDeliveryExpiry, needsNativeBulkDownload, type DeliveryPreview } from './deliveryView';
import { getRecoveryPolicy, emptyRecoveryPolicy } from '../services/deliveryRecoveryPolicy';
import FacebookPageActions from '../home/FacebookPageActions';
import DeliveryRecoveryNotice from './DeliveryRecoveryNotice';
import { Archive, BadgeCheck, CalendarDays, Check, Copy, Download, Image as ImageIcon, LockKeyhole, MessageCircle, PlayCircle, ShieldCheck, Smartphone, WalletCards } from 'lucide-react';
import { DeliveryFinalFile, DeliveryPortalData, getDeliveryPortal, getDeliveryPreviewPortal, submitDeliveryPayment } from '../services/deliveryPortalService';

const fallbackHero = 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1800&q=85';


function money(value: number | string | undefined | null) {
  return new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT', maximumFractionDigits: 0 }).format(Number(value || 0));
}
function date(value?: string | null) {
  if (!value) return 'Not set';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? 'Not set' : new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', day: '2-digit', month: 'long', year: 'numeric' }).format(parsed);
}
function mediaUrl(token: string, fileId: string, mode: 'PREVIEW' | 'ORIGINAL') { return `/api/delivery-media?token=${encodeURIComponent(token)}&fileId=${encodeURIComponent(fileId)}&mode=${mode}`; }
function phoneHref(value?: string | null) {
  const digits = String(value || '').replace(/\D/g, '');
  const normalized = digits.startsWith('880') ? digits : digits.startsWith('0') ? `88${digits}` : `880${digits}`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent('আসসালামু আলাইকুম। RamyaChobi Final Delivery সম্পর্কে সহায়তা চাই।')}`;
}
function deliveryLabel(status?: string) {
  if (status === 'FINAL_DELIVERED') return 'Delivered';
  if (status === 'READY') return 'Ready';
  return 'Editing';
}

export default function RamyaChobiDelivery({ token, view: viewSegment }: { token: string; view?: string }) {
  const view = deliveryView(viewSegment);
  const [serverOffset, setServerOffset] = useState(0);
  const [supportPhone, setSupportPhone] = useState(emptyRecoveryPolicy.whatsapp_number);
  const [clock, setClock] = useState(Date.now());
  useEffect(() => { const timer = window.setInterval(() => setClock(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
  const [data, setData] = useState<DeliveryPortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');

  const [paymentMessage, setPaymentMessage] = useState('');
  const [paymentWhatsApp, setPaymentWhatsApp] = useState('');
  const [paymentSubmitted, setPaymentSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [payerPhone, setPayerPhone] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'BKASH' | 'NAGAD' | 'DBBL' | 'ROCKET'>('BKASH');
  const [paymentScreenshot, setPaymentScreenshot] = useState<File | null>(null);
  const [amount, setAmount] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [bulkFiles, setBulkFiles] = useState<DeliveryFinalFile[]>([]);
  const [downloadError, setDownloadError] = useState('');
  const [adminPreviewToken, setAdminPreviewToken] = useState('');
  const [adminPreviewSources, setAdminPreviewSources] = useState<Record<string, string>>({});
  const [selectedDays, setSelectedDays] = useState(1);

  const previewMode = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('preview') === 'admin';
  useEffect(() => {
    let adminToken = '';
    try { adminToken = previewMode ? localStorage.getItem('ramya_booking_admin_token_v1') || '' : ''; } catch {}
    setAdminPreviewToken(adminToken);
  }, [previewMode]);

  async function load() {
    setLoading(true); setPageError('');
    try {
      const result = previewMode && adminPreviewToken
        ? await getDeliveryPreviewPortal(token, adminPreviewToken)
        : await getDeliveryPortal(token);
      if (!result) { setData(null); setPageError('This private delivery link is invalid, unpublished, or no longer available.'); }
      else setData(result);
    } catch (error: any) { setPageError(error?.message || 'Unable to load this delivery page.'); }
    finally { setLoading(false); }
  }
  useEffect(() => {
    if (previewMode && !adminPreviewToken) {
      setData(null);
      setPageError('Sign in to Delivery Admin before opening a client preview.');
      setLoading(false);
      return;
    }
    void load();
  }, [token, previewMode, adminPreviewToken]);

  const galleryStatus = data?.gallery_status || 'PREVIEW';
  const locked = galleryStatus === 'LOCKED';
  const unavailable = galleryStatus === 'UNAVAILABLE';
  const accessExpiry = data ? effectiveDeliveryExpiry(data) : null;
  const canDownload = data?.download_status === 'ENABLED' && !unavailable && data?.is_published !== false && (!accessExpiry || Date.parse(accessExpiry) > clock + serverOffset);
  const fullyPaid = data?.payment_status === 'FULLY_PAID';
  const remaining = Number(data?.remaining_due || 0);
  const isAccessPayment = locked && fullyPaid && Number(data?.late_fee_balance || 0) > 0;
  const dailyFee = Number(data?.daily_late_fee ?? data?.access_fee_per_day ?? 20);
  const paymentOptions = [
    { id: 'BKASH' as const, label: 'bKash', account: data?.bkash_number || '', mark: 'b', color: 'bg-[#e2136e]' },
    { id: 'NAGAD' as const, label: 'Nagad', account: data?.nagad_number || '', mark: 'N', color: 'bg-[#f58220]' },
    { id: 'DBBL' as const, label: 'Dutch-Bangla', account: data?.dbbl_number || '', mark: 'DB', color: 'bg-[#126b54]' },
    { id: 'ROCKET' as const, label: 'Rocket', account: data?.rocket_number || '', mark: 'R', color: 'bg-[#8f1b76]' },
  ].filter((item) => Boolean(item.account));
  const currentMethod = paymentOptions.find((item) => item.id === paymentMethod) || paymentOptions[0];
  const finalFiles = data?.delivery_files || [];
  const photos = finalFiles.filter(file => file.file_type === 'PHOTO' && !file.is_raw);
  const videos = finalFiles.filter(file => file.file_type === 'VIDEO' && !file.is_raw);
  const rawPhotoFiles = finalFiles.filter(file => file.file_type === 'PHOTO' && file.is_raw);
  const rawVideoFiles = finalFiles.filter(file => file.file_type === 'VIDEO' && file.is_raw);
  const documentFiles = finalFiles.filter(file => file.file_type === 'DOCUMENT');
  const rawArchives = documentFiles.filter(file => /\.zip$/i.test(String(file.file_name || file.title || '')) || /zip/i.test(String(file.mime_type || '')));
  const rawPhotoArchives = rawArchives.filter(file => /raw\s*photos?\s*zip/i.test(String(file.title || '')));
  const rawVideoArchives = rawArchives.filter(file => /raw\s*videos?\s*zip/i.test(String(file.title || '')));
  const categorizedRawIds = new Set([...rawPhotoArchives, ...rawVideoArchives].map(file => file.id));
  const rawArchiveGroups = [
    { key: 'photos', heading: 'RAW Photos', description: 'ক্যামেরার RAW ছবি ZIP ফাইল ডাউনলোড করুন।', button: 'Download RAW Photos ZIP', files: rawPhotoArchives },
    { key: 'videos', heading: 'RAW Videos', description: 'মূল ভিডিও ফাইলের ZIP ডাউনলোড করুন।', button: 'Download RAW Videos ZIP', files: rawVideoArchives },
    { key: 'other', heading: 'RAW Photos & Videos', description: 'RAW ছবি ও মূল ভিডিওসহ ZIP ফাইল ডাউনলোড করুন।', button: 'Download RAW ZIP', files: rawArchives.filter(file => !categorizedRawIds.has(file.id)) },
  ].filter(group => group.files.length > 0);
  const documents = documentFiles.filter(file => !rawArchives.some(raw => raw.id === file.id));
  const photoItems = useMemo(() => data ? deliveryPreviews(data, 'PHOTO') : [], [data]);
  const videoItems = useMemo(() => data ? deliveryPreviews(data, 'VIDEO') : [], [data]);
  const rawPhotoItems = useMemo(() => data ? deliveryPreviews(data, 'PHOTO', true) : [], [data]);
  const rawVideoItems = useMemo(() => data ? deliveryPreviews(data, 'VIDEO', true) : [], [data]);
  const photoFolders = useMemo(() => {
    const folders = new Map<string, typeof photoItems>();
    const itemsForView = view === 'raw-photos' ? rawPhotoItems : view === 'raw-videos' ? rawVideoItems : photoItems;
    for (const item of itemsForView) {
      const name = item.file?.photo_event || '';
      const items = folders.get(name) || [];
      items.push(item);
      folders.set(name, items);
    }
    return folders;
  }, [view, photoItems, rawPhotoItems, rawVideoItems]);
  const selectedFolder = new URLSearchParams(window.location.search).get('photoEvent');
  const groupedView = view === 'photos' || (['raw-photos', 'raw-videos'].includes(view) && Array.from(photoFolders.keys()).some(Boolean));
  const showPhotoFolders = groupedView && selectedFolder === null;
  const activeItems = groupedView ? photoFolders.get(selectedFolder ?? '') || [] : view === 'videos' ? videoItems : view === 'raw-photos' ? rawPhotoItems : view === 'raw-videos' ? rawVideoItems : [];

  useEffect(() => {
    if (!data?.id) return;
    let alive = true;
    const sync = async () => {
      try {
        const policy = await getRecoveryPolicy(data.id, token, previewMode ? adminPreviewToken : undefined);
        if (alive && policy?.server_now && Number.isFinite(Date.parse(policy.server_now))) setServerOffset(Date.parse(policy.server_now) - Date.now());
        if (alive && policy?.whatsapp_number) setSupportPhone(policy.whatsapp_number);
      } catch { /* The media API remains authoritative if clock sync is unavailable. */ }
    };
    void sync();
    const refresh = async () => {
      if (document.hidden) return;
      void sync();
      try {
        const latest = previewMode && adminPreviewToken ? await getDeliveryPreviewPortal(token, adminPreviewToken) : await getDeliveryPortal(token);
        if (alive) setData(latest);
      } catch { /* Keep the last view; every download is authorized again on the server. */ }
    };
    const timer = window.setInterval(() => void refresh(), 60000);
    window.addEventListener('focus', refresh);
    return () => { alive = false; window.clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, [data?.id, token, previewMode, adminPreviewToken]);

  useEffect(() => {
    if (!data) return;
    setAmount(isAccessPayment ? String(selectedDays * dailyFee) : remaining > 0 ? String(remaining) : '');
    if (!paymentOptions.some((item) => item.id === paymentMethod) && paymentOptions[0]) setPaymentMethod(paymentOptions[0].id);
  }, [data, remaining, paymentOptions.length, isAccessPayment, selectedDays, dailyFee]);

  useEffect(() => {
    if (!previewMode || !adminPreviewToken || (view !== 'photos' && view !== 'raw-photos') || data?.is_published !== false) { setAdminPreviewSources({}); return; }
    let cancelled = false;
    const urls: string[] = [];
    const sources: Record<string, string> = {};
    const previewItems = view === 'raw-photos' ? rawPhotoItems : photoItems;
    const files = previewItems.flatMap(item => item.file ? [item.file] : []);
    const run = async () => {
      let cursor = 0;
      await Promise.all(Array.from({ length: Math.min(6, files.length) }, async () => {
        while (!cancelled && cursor < files.length) {
          const file = files[cursor++];
          try {
            const response = await fetch(mediaUrl(token, file.id, 'PREVIEW'), { headers: { 'x-admin-token': adminPreviewToken } });
            if (!response.ok) continue;
            const url = URL.createObjectURL(await response.blob());
            if (cancelled) { URL.revokeObjectURL(url); return; }
            urls.push(url); sources[file.id] = url;
            setAdminPreviewSources({ ...sources });
          } catch { /* An unavailable thumbnail does not hide the rest of the gallery. */ }
        }
      }));
    };
    void run();
    return () => { cancelled = true; urls.forEach(URL.revokeObjectURL); };
  }, [previewMode, adminPreviewToken, token, view, photoItems, rawPhotoItems, data?.is_published]);

  function fileCanDownload(file: DeliveryFinalFile) {
    return Boolean(data && deliveryFileAllowed(file, data, clock + serverOffset));
  }
  function previewSource(item: DeliveryPreview) {
    return item.file ? previewMode && data?.is_published === false ? adminPreviewSources[item.file.id] || '' : mediaUrl(token, item.file.id, 'PREVIEW') : item.source || '';
  }
  const resolvePreview = useCallback(async (item: DeliveryPreview) => {
    if (!item.file) return item.source || "";
    if (!previewMode || data?.is_published !== false) return mediaUrl(token, item.file.id, "PREVIEW");
    if (item.file.file_type === 'VIDEO' && Number(item.file.file_size_bytes) > 100 * 1024 * 1024) throw new Error('এই বড় ভিডিওর প্রিভিউ দেখতে private delivery লিংক প্রকাশ করে খুলুন। ফাইল সবার তালিকায় প্রকাশ করার প্রয়োজন নেই।');
    const response = await fetch(mediaUrl(token, item.file.id, 'PREVIEW'), { headers: { 'x-admin-token': adminPreviewToken } });
    if (!response.ok) throw new Error('প্রিভিউ খোলা যায়নি। ফাইল ও অনুমতি পরীক্ষা করুন।');
    return URL.createObjectURL(await response.blob());
  }, [previewMode, token, adminPreviewToken, data?.is_published]);
  async function downloadZip(files: DeliveryFinalFile[], fileName: string) {
    if (!canDownload || !files.length || downloading) return;
    if (needsNativeBulkDownload(files)) { setBulkFiles(files); setDownloadError(''); window.requestAnimationFrame(() => document.querySelector('[aria-label="Download all original files"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })); return; }
    setDownloading(true); setDownloadError('');
    try {
      const response = await fetch('/api/delivery-zip', { method: 'POST', headers: { 'content-type': 'application/json', ...(previewMode && adminPreviewToken ? { 'x-admin-token': adminPreviewToken } : {}) }, body: JSON.stringify({ token, files: files.map((file) => file.id) }) });
      if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body?.error || 'ZIP download failed.'); }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a'); link.href = url; link.download = fileName; document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 3000);
    } catch (error: any) { setDownloadError(error?.message || 'Download failed.'); }
    finally { setDownloading(false); }
  }
  function downloadOne(file: DeliveryFinalFile) {
    if (!fileCanDownload(file)) return;
    const link = document.createElement('a');
    link.href = mediaUrl(token, file.id, 'ORIGINAL');
    link.download = file.file_name || file.title || 'ramyachobi-file'; link.referrerPolicy = 'no-referrer';
    document.body.appendChild(link); link.click(); link.remove();
  }
  async function submitPayment(event: React.FormEvent) {
    event.preventDefault();
    if (!data || !currentMethod || !payerPhone.trim() || !transactionId.trim() || !amount || !paymentScreenshot) {
      setPaymentMessage('Enter the payer number, transaction ID, amount and payment screenshot.'); return;
    }
    setSubmitting(true); setPaymentMessage('');
    try {
      setPaymentWhatsApp('');
      const receipt = await submitDeliveryPayment({ token, paymentType: isAccessPayment ? 'ACCESS' : 'PACKAGE', paymentMethod: currentMethod.id, screenshot: paymentScreenshot, payerPhone: payerPhone.trim(), transactionId: transactionId.trim(), amount: Number(amount), selectedDays: isAccessPayment ? selectedDays : null });
      setPaymentSubmitted(true);
      if (!receipt?.whatsapp_notified && receipt?.id && supportPhone) {
        const link = new URL(phoneHref(supportPhone));
        link.searchParams.set('text', 'RamyaChobi · বকেয়া পেমেন্টের প্রমাণ জমা দিয়েছি।\nরেফারেন্স: ' + receipt.id + '\nপরিমাণ: ' + money(amount) + '\nঅ্যাডমিন প্যানেল থেকে যাচাই করুন।');
        setPaymentWhatsApp(link.toString());
      }
      setPaymentMessage(receipt?.whatsapp_notified ? 'প্রমাণ জমা হয়েছে এবং WhatsApp-এ অ্যাডমিনকে জানানো হয়েছে।' : 'প্রমাণ জমা হয়েছে। অ্যাডমিন পেমেন্ট যাচাই করবেন।');
      setTransactionId(''); setPaymentScreenshot(null); await load();
    } catch (error: any) { setPaymentMessage(error?.message || 'Payment submission failed.'); }
    finally { setSubmitting(false); }
  }
  if (loading) return <div className="grid min-h-screen place-items-center bg-[#f6f2ea] px-6 text-stone-600"><div className="text-center"><div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-stone-300 border-t-amber-600" /><p className="mt-4 text-sm">Opening your private delivery…</p></div></div>;
  if (!data) return <div className="grid min-h-screen place-items-center bg-[#f6f2ea] p-6"><div className="max-w-md rounded-3xl border border-stone-200 bg-white p-8 text-center"><LockKeyhole className="mx-auto h-9 w-9 text-amber-700" /><h1 className="mt-4 text-2xl font-semibold">Delivery unavailable</h1><p className="mt-2 text-sm leading-6 text-stone-600">{pageError || 'This delivery could not be loaded.'}</p></div></div>;

  const deliveryStatus = deliveryLabel(data.delivery_status);
  const freeDays = accessExpiry ? Math.max(0, Math.ceil((Date.parse(accessExpiry) - clock - serverOffset) / 86400000)) : null;
  const allowedFiles = finalFiles.filter(fileCanDownload);
  const downloadAllFiles = allowedFiles.filter(file => !file.is_raw && !rawArchives.some(raw => raw.id === file.id));
  const statusColor = unavailable || locked ? 'bg-stone-200 text-stone-700' : canDownload ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800';
  const directoryParams = new URLSearchParams(window.location.search);
  const fromDirectory = directoryParams.get('from') === 'list';
  const directorySearch = new URLSearchParams();
  if (directoryParams.get('q')) directorySearch.set('q', directoryParams.get('q')!);
  if (directoryParams.get('date')) directorySearch.set('date', directoryParams.get('date')!);
  const directoryReturnHref = fromDirectory ? `/delivery${directorySearch.toString() ? `?${directorySearch.toString()}` : ''}` : null;
  const preserveDirectoryContext = (path: string) => { if (!fromDirectory) return path; const next = new URL(path, window.location.origin); next.searchParams.set('from', 'list'); for (const key of ['q', 'date']) { const value = directoryParams.get(key); if (value) next.searchParams.set(key, value); } return `${next.pathname}${next.search}`; };
  const href = (page: 'main' | 'photos' | 'videos' | 'raw-photos' | 'raw-videos' | 'recovery') => preserveDirectoryContext(deliveryPath(token, page, previewMode));
  function photoFolderHref(name: string) {
    const path = href(view);
    return path + (path.includes('?') ? '&' : '?') + new URLSearchParams({ photoEvent: name }).toString();
  }

  if (view !== 'main') return <main className="min-h-screen bg-[#f6f2ea] text-stone-900"><header className="border-b border-stone-200 bg-white px-5 py-6"><div className="mx-auto max-w-6xl">{directoryReturnHref && <a href={directoryReturnHref} className="mb-3 inline-flex min-h-9 items-center rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-bold text-emerald-900">← সব ডেলিভারি</a>}<p className="text-xs font-bold tracking-widest text-emerald-800">RAMYACHOBI · PRIVATE DELIVERY</p><h1 className="mt-2 text-2xl font-bold">{data.client_name}</h1><p className="mt-2 text-sm text-stone-500">{data.event_name || 'Final Delivery'} · {date(data.event_date)}</p>{previewMode && <p className="mt-2 text-sm text-amber-800">Admin preview</p>}</div></header><div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-8">
    {view === 'recovery' ? <><a href={href('main')} className="inline-block rounded-xl border bg-white px-4 py-3 font-bold">← মূল ডেলিভারি পেজে ফিরুন</a><h2 className="text-2xl font-bold">File Recovery / অ্যাক্সেসের সাহায্য</h2><DeliveryRecoveryNotice portalId={data.id} clientToken={token} expiresAt={accessExpiry} title={data.event_name || data.client_name} /></> : <>
      <DeliveryCountdown expiresAt={accessExpiry} serverOffset={serverOffset} />
      {bulkFiles.length > 0 && <DeliveryBulkDownloads files={bulkFiles} allowed={fileCanDownload} onDownload={downloadOne} onClose={() => setBulkFiles([])} />}
      {showPhotoFolders ? <section aria-label="ছবির ফোল্ডার" className="rounded-3xl border border-stone-200 bg-white p-5">
        <a href={href('main')} className="inline-block rounded-xl border px-4 py-3 font-bold">← মূল ডেলিভারি পেজ</a>
        <h2 className="my-4 text-2xl font-bold">{view === 'photos' ? 'ছবির ফোল্ডার' : 'RAW প্রোগ্রামের ফোল্ডার'}</h2>
        {!unavailable && data.preview_enabled !== false && photoFolders.size ? <div className="grid gap-3 sm:grid-cols-2">
          {Array.from(photoFolders, ([name, items]) => {
            const label = name || (view === 'photos' ? 'সাধারণ ছবি' : 'সাধারণ RAW ফাইল');
            const files = items.flatMap(({ file }) => file && fileCanDownload(file) ? [file] : []);
            return <div key={name} className="flex flex-wrap items-center gap-x-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-950">
              <a href={photoFolderHref(name)} className="min-w-0 flex-1 break-words py-3 font-bold">
                {label} <span className="text-sm font-normal">· {items.length}টি</span>
              </a>
              <button type="button" disabled={!files.length || downloading} aria-label={label + ' ডাউনলোড'} className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-bold underline disabled:cursor-not-allowed disabled:opacity-50" onClick={() => {
                if (files.length === 1) downloadOne(files[0]);
                else void downloadZip(files, 'ramyachobi-' + view + '.zip');
              }}><Download size={16} aria-hidden="true" /> ডাউনলোড</button>
            </div>;
          })}
        </div> : <p>দেখার জন্য কোনো ছবি নেই।</p>}
        {downloadError && <p role="alert" className="mt-3 text-sm text-red-800">{downloadError}</p>}
      </section> : <DeliveryPreviewGallery kind={view === 'photos' || view === 'raw-photos' ? 'PHOTO' : 'VIDEO'} raw={view === 'raw-photos' || view === 'raw-videos'} items={unavailable ? [] : activeItems} backHref={groupedView ? href(view) : href('main')} source={previewSource} resolveSource={resolvePreview} allowed={fileCanDownload} onDownload={file => void downloadOne(file)} onDownloadSelected={view === 'photos' || view === 'videos' ? files => {
        const selected = files.filter(fileCanDownload);
        if (selected.length === 1) downloadOne(selected[0]);
        else if (selected.length > 1) void downloadZip(selected, 'ramyachobi-selected-' + view + '.zip');
      } : undefined} onDownloadAll={() => { const files = view === 'photos' ? photos.filter(file => (file.photo_event || '') === selectedFolder) : view === 'videos' ? videos : view === 'raw-photos' ? rawPhotoFiles : rawVideoFiles; void downloadZip(files.filter(file => (!groupedView || (file.photo_event || '') === selectedFolder) && fileCanDownload(file)), `ramyachobi-${view}.zip`); }} busy={downloading} error={downloadError} previewEnabled={!unavailable && data.preview_enabled !== false} />}
    </>}
  </div></main>;

  return (
    <main className="min-h-screen bg-[#f6f2ea] text-[#292820]">
      {previewMode && <div className="bg-amber-200 px-4 py-2 text-center text-xs font-bold text-amber-950">Admin preview · unpublished delivery</div>}
      <header className="relative isolate overflow-hidden bg-[#292820] text-white">
        <img src={data.hero_image_url || fallbackHero} alt="Event cover" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-cover opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/45 to-black/30" />
        <div className="relative mx-auto max-w-6xl px-4 py-4 sm:px-8 sm:py-7">
          <div className="flex items-center justify-between gap-4"><div><div className="text-sm font-semibold tracking-[.14em] sm:text-lg">RAMYACHOBI</div></div><span className="rounded-full border border-white/20 bg-white/10 px-2 py-1 text-xs">Private delivery</span></div>
          <div className="mt-3 max-w-2xl sm:mt-5">
            <h1 className="break-words text-2xl font-semibold leading-tight sm:text-4xl">{data.client_name || 'Your event memories'}</h1>
            <p className="mt-1 break-words text-sm text-white/75">{data.event_name || 'Photography & Videography'}{data.event_date ? ` · ${date(data.event_date)}` : ''}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusColor}`}>{deliveryStatus}</span>
              <span className="rounded-full border border-white/20 bg-black/20 px-2.5 py-1 text-xs">{canDownload ? `${freeDays ?? 0} days access left` : unavailable ? 'Retention ended' : locked ? 'Download access expired' : fullyPaid ? 'Preparing delivery' : 'Payment pending'}</span>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-3 px-3 py-3 sm:space-y-5 sm:px-8 sm:py-6">
        {directoryReturnHref && <a href={directoryReturnHref} className="inline-flex min-h-10 items-center rounded-full border border-[#d9d2c2] bg-white/80 px-4 py-2 text-sm font-bold text-emerald-900">← সব Final Delivery</a>}
        <DeliveryCountdown expiresAt={accessExpiry} serverOffset={serverOffset} />
        {data.client_message && <div className="rounded-2xl border border-[#e8dfcf] bg-white p-4 text-sm leading-6"><strong>Message from RamyaChobi</strong><p className="mt-1 whitespace-pre-line text-stone-600">{data.client_message}</p></div>}
        {bulkFiles.length > 0 && <DeliveryBulkDownloads files={bulkFiles} allowed={fileCanDownload} onDownload={downloadOne} onClose={() => setBulkFiles([])} />}
        <section aria-label="Your delivery files" className="rounded-2xl border border-stone-200 bg-white p-3 shadow-sm sm:p-5">
          <h2 className="text-base font-bold">এডিটেড ছবি ও ভিডিও</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {photoItems.length > 0 && <a href={href('photos')} className="inline-flex min-h-11 flex-1 items-center gap-2 rounded-lg bg-emerald-50 px-2.5 text-sm font-bold text-emerald-950"><ImageIcon className="h-4 w-4 shrink-0" /><span>ছবি দেখুন · {photoItems.length}</span></a>}
            {videoItems.length > 0 && <a href={href('videos')} className="inline-flex min-h-11 flex-1 items-center gap-2 rounded-lg bg-stone-50 px-2.5 text-sm font-bold"><PlayCircle className="h-4 w-4 shrink-0" /><span>ভিডিও দেখুন · {videoItems.length}</span></a>}
            {!photoItems.length && !videoItems.length && <p className="py-1 text-xs text-stone-600">প্রিভিউয়ের জন্য এডিটেড ছবি বা ভিডিও নেই।</p>}
            <button type="button" onClick={() => void downloadZip(downloadAllFiles, 'ramyachobi-all-files.zip')} disabled={!downloadAllFiles.length || downloading} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-emerald-800 px-2.5 text-sm font-bold text-white disabled:opacity-40"><Download className="h-4 w-4 shrink-0" />{downloading ? 'প্রস্তুত হচ্ছে…' : 'সব ফাইল'}</button>
          </div>
          {!allowedFiles.length && <p className="mt-1 text-xs text-stone-600">ডাউনলোডের জন্য পেমেন্ট যাচাই ও অনুমতি প্রয়োজন।</p>}
          {downloadError && <p role="alert" className="mt-2 rounded-xl bg-red-50 p-3 text-sm text-red-800">{downloadError}</p>}
        {(rawPhotoFiles.length > 0 || rawVideoFiles.length > 0) && <section aria-label="RAW photos and videos" className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5">
          <h3 className="flex items-center gap-1.5 px-1 pb-1 text-sm font-bold text-emerald-950"><Archive className="h-4 w-4" /> RAW ফাইল</h3>
          {([
            { key: 'photos', label: 'RAW ছবি', files: rawPhotoFiles, view: 'raw-photos' as const },
            { key: 'videos', label: 'RAW ভিডিও', files: rawVideoFiles, view: 'raw-videos' as const },
          ]).filter(group => group.files.length > 0).map(group => {
            const permitted = group.files.filter(fileCanDownload);
            return <div key={group.key} className="flex min-h-11 flex-wrap items-center gap-x-2 rounded-lg bg-white/70 px-2 first:mt-0 [&+div]:mt-1">
              <span className="mr-auto py-1 text-sm font-semibold">{group.label} · {group.files.length}</span>
              <a href={href(group.view)} aria-label={group.label + ' দেখুন'} className="inline-flex min-h-11 items-center px-2 text-xs font-bold text-emerald-900 underline">দেখুন</a>
              <button type="button" aria-label={'সব ' + group.label + ' ডাউনলোড'} onClick={() => void downloadZip(permitted, 'ramyachobi-' + group.key + '-raw.zip')} disabled={!permitted.length || downloading} className="inline-flex min-h-11 items-center gap-1 px-2 text-xs font-bold text-emerald-900 disabled:opacity-45"><Download className="h-3.5 w-3.5" />ডাউনলোড</button>
            </div>;
          })}
        </section>}
        {rawArchiveGroups.map(group => <section key={group.key} aria-label={group.heading} className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5"><div className="flex items-start gap-3"><Archive className="mt-0.5 h-6 w-6 shrink-0 text-emerald-800" /><div><h3 className="font-bold text-emerald-950">{group.heading}</h3><p className="mt-1 text-sm text-stone-600">{group.description}</p></div></div><div className="mt-3 space-y-2">{group.files.map(file => <div key={file.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-white p-3"><span className="min-w-0 break-all text-sm font-semibold">{file.photo_event && `${file.photo_event} · `}{file.file_name || file.title || group.heading}</span><button type="button" disabled={!fileCanDownload(file) || downloading} onClick={() => downloadOne(file)} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"><Download className="h-4 w-4" />{group.button}</button></div>)}</div>{group.files.some(file => !fileCanDownload(file)) && <p className="mt-3 text-xs text-stone-600">পেমেন্ট, ফাইলের মেয়াদ এবং Document / RAW ZIP download অনুমতি চালু হলে ডাউনলোড করা যাবে।</p>}</section>)}
        {documents.length > 0 && <details className="mt-5 rounded-xl border border-stone-200 p-4"><summary className="cursor-pointer font-bold">কাগজপত্র / Documents ({documents.length})</summary><div className="mt-3 space-y-2">{documents.map(file => <div key={file.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-50 p-3"><span className="break-all text-sm">{file.title || file.file_name || 'Document'}</span><button type="button" disabled={!fileCanDownload(file) || downloading} onClick={() => void downloadOne(file)} className="min-h-11 rounded-xl border bg-white px-4 py-2 text-sm font-bold disabled:opacity-40">Download</button></div>)}</div></details>}
        </section>

        <section className="grid gap-4 lg:grid-cols-[1.15fr_.85fr]">
          <div className="rounded-2xl border border-[#e5dfd3] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start justify-between gap-3"><div><p className="text-[11px] font-bold uppercase tracking-[.18em] text-amber-700">Event delivery</p><h2 className="mt-1 text-xl font-semibold">{data.event_name || 'Final Delivery'}</h2><p className="mt-1 text-sm text-stone-500">{data.package_name || 'Photography package'}</p></div><span className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${statusColor}`}>{deliveryStatus}</span></div>
            <div className="mt-5 grid grid-cols-2 gap-3 text-sm"><div className="rounded-xl bg-[#f8f6f1] p-3"><div className="flex items-center gap-2 text-xs text-stone-500"><CalendarDays className="h-4 w-4" /> Event date</div><strong className="mt-1 block">{date(data.event_date)}</strong></div><div className="rounded-xl bg-[#f8f6f1] p-3"><div className="flex items-center gap-2 text-xs text-stone-500"><BadgeCheck className="h-4 w-4" /> Payment status</div><strong className="mt-1 block">{data.payment_status.replaceAll('_',' ')}</strong></div></div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm"><div className="rounded-xl bg-[#f8f6f1] p-3"><span className="block text-xs text-stone-500">Access expiry</span><strong>{date(accessExpiry)}</strong></div><div className="rounded-xl bg-[#f8f6f1] p-3"><span className="block text-xs text-stone-500">Storage retention</span><strong>{date(data.storage_retention_until)}</strong></div></div>
          </div>
          <div className="rounded-2xl bg-[#292820] p-5 text-white shadow-sm sm:p-6">
            <p className="text-[11px] font-bold uppercase tracking-[.18em] text-amber-300">Payment summary</p>
            <div className="mt-4 space-y-3 text-sm"><div className="flex justify-between gap-3 text-white/70"><span>Total bill</span><strong className="text-white">{money(data.package_price)}</strong></div><div className="flex justify-between gap-3 text-white/70"><span>Verified payments</span><strong className="text-white">{money(data.total_paid ?? data.verified_total_paid)}</strong></div><div className="flex justify-between gap-3 border-t border-white/15 pt-3"><span className="font-semibold">Remaining balance</span><strong className="text-xl text-amber-300">{money(data.remaining_due)}</strong></div></div>
            <p className="mt-4 rounded-xl bg-white/5 p-3 text-xs leading-5 text-white/65">Only verified payments are included. Download access is checked again on the server for every file.</p>
          </div>
        </section>

        {unavailable ? <section className="rounded-2xl border border-red-200 bg-white p-8 text-center"><LockKeyhole className="mx-auto h-8 w-8 text-red-600"/><h2 className="mt-3 text-xl font-semibold">Storage retention ended</h2><p className="mt-2 text-sm text-stone-600">The storage retention period has ended. Please contact RamyaChobi for help.</p></section> : locked ? <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5"><h2 className="font-semibold">Download access expired</h2><p className="mt-1 text-sm text-stone-600">Access has expired. Send a restoration payment only after confirming the amount with RamyaChobi.</p></section> : null}

        {!fullyPaid && !unavailable && <section className="grid gap-4 lg:grid-cols-[.8fr_1.2fr]">
          <div className="rounded-2xl bg-[#292820] p-5 text-white"><WalletCards className="h-7 w-7 text-amber-300"/><h2 className="mt-3 text-xl font-semibold">Submit payment</h2><p className="mt-1 text-sm text-white/65">নম্বর কপি করে bKash-এ Send Money করুন। তারপর প্রেরকের নম্বর, TrxID ও স্ক্রিনশট জমা দিন। অন্য মাধ্যম বেছে নিলে সেই অ্যাকাউন্ট ব্যবহার করুন।</p><div className="mt-4 space-y-2">{paymentOptions.length ? paymentOptions.map((option) => <button key={option.id} onClick={() => setPaymentMethod(option.id)} className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left ${paymentMethod===option.id ? 'border-amber-300 bg-white/10' : 'border-white/10 bg-white/5'}`}><span className={`grid h-8 w-8 place-items-center rounded-lg text-sm font-black ${option.color}`}>{option.mark}</span><span className="text-sm font-semibold">{option.label}</span>{paymentMethod===option.id && <Check className="ml-auto h-4 w-4 text-amber-300"/>}</button>) : <p className="rounded-xl bg-white/5 p-3 text-sm text-white/70">Payment methods are not configured. Contact RamyaChobi.</p>}</div>
            {currentMethod && <div className="mt-3 rounded-xl bg-white/10 p-3"><div className="text-[10px] uppercase tracking-[.16em] text-white/55">{currentMethod.label} number</div><div className="mt-1 flex items-center justify-between gap-3"><strong className="text-lg">{currentMethod.account}</strong><button type="button" onClick={async () => { try { await navigator.clipboard.writeText(currentMethod.account); setPaymentMessage('নম্বর কপি হয়েছে।'); } catch { setPaymentMessage('কপি হয়নি। প্রদর্শিত নম্বরটি ধরে কপি করুন।'); } }} className="rounded-lg bg-white px-2.5 py-2 text-xs font-bold text-stone-900"><Copy className="mr-1 inline h-3.5 w-3.5"/>নম্বর কপি</button></div></div>}
          </div>
          <form onSubmit={submitPayment} className="rounded-2xl border border-[#e5dfd3] bg-white p-5">
            <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold">Payer mobile<input value={payerPhone} onChange={(e) => setPayerPhone(e.target.value)} placeholder="01XXXXXXXXX" className="mt-1.5 w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"/></label><label className="text-xs font-semibold">Transaction ID<input value={transactionId} onChange={(e) => setTransactionId(e.target.value)} placeholder="Enter TrxID" className="mt-1.5 w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"/></label>{isAccessPayment && <label className="text-xs font-semibold">Restore access<select value={selectedDays} onChange={(e) => setSelectedDays(Number(e.target.value))} className="mt-1.5 w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm">{[1,2,3,5,7].map((day) => <option key={day} value={day}>{day} day{day>1?'s':''} · {money(day*dailyFee)}</option>)}</select></label>}<label className="text-xs font-semibold">Amount (BDT)<input type="number" min="1" max={isAccessPayment ? undefined : remaining || undefined} readOnly={isAccessPayment} value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-1.5 w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm read-only:bg-stone-50"/><span className="mt-1 block font-normal text-stone-500">{isAccessPayment ? 'Restoration fee' : `Balance due: ${money(remaining)}`}</span></label><label className="text-xs font-semibold">Payment screenshot<input type="file" accept="image/jpeg,image/png,image/webp" required onChange={(e) => setPaymentScreenshot(e.target.files?.[0] || null)} className="mt-1.5 w-full rounded-xl border border-dashed border-stone-300 bg-stone-50 px-2 py-2 text-xs"/><span className="mt-1 block font-normal text-stone-500">JPEG, PNG or WebP, up to 5 MB</span></label></div>
            <button disabled={submitting || !currentMethod} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#292820] px-4 py-3 text-sm font-bold text-white disabled:opacity-40"><Smartphone className="h-4 w-4"/>{submitting ? 'Submitting…' : 'Submit for verification'}</button>{paymentMessage && <p className="mt-3 rounded-xl bg-stone-50 p-3 text-sm text-stone-700">{paymentMessage}</p>}
            {paymentWhatsApp && <a href={paymentWhatsApp} target="_blank" rel="noreferrer" className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white">WhatsApp-এ বার্তা খুলুন</a>}
            <p className="mt-3 text-xs leading-5 text-stone-500">Status: {paymentSubmitted || data.payment_status === 'SUBMITTED' ? 'Pending admin verification' : data.payment_status === 'REJECTED' ? 'Rejected · contact support' : 'No submitted payment'}.</p>
          </form>
        </section>}

        <section className="rounded-2xl bg-white p-6 text-center"><h2 className="text-xl font-bold">আপনার অভিজ্ঞতা জানান</h2><p className="mb-4 mt-2 text-sm text-stone-500">Facebook-এ রিভিউ লিখুন অথবা আমাদের পেজ Like / Follow করুন। এটি ঐচ্ছিক।</p><FacebookPageActions /></section>
        <section className="rounded-2xl border border-stone-200 bg-white p-5"><h2 className="text-lg font-bold">File Recovery / আবার ফাইল পেতে চান?</h2><p className="mt-2 text-sm text-stone-600">মেয়াদ শেষ হলে বা পুরোনো ফাইলের প্রয়োজন হলে আলাদা রিকভারি অংশে নির্দেশনা দেখুন।</p><a href={href('recovery')} className="mt-4 inline-flex min-h-11 items-center rounded-xl border border-stone-300 px-4 py-2 text-sm font-bold">রিকভারি ও অ্যাক্সেসের সাহায্য →</a></section>
        <section>
          <div className="rounded-2xl bg-[#ebe4d7] p-5"><h2 className="text-lg font-semibold">Need help?</h2><p className="mt-1 text-sm leading-6 text-stone-600">Contact RamyaChobi about payments, delivery status, or access dates.</p>{supportPhone && <a href={phoneHref(supportPhone)} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#292820] px-4 py-3 text-sm font-bold text-white"><MessageCircle className="h-4 w-4"/>WhatsApp support</a>}<div className="mt-5 flex items-start gap-2 border-t border-stone-300 pt-4 text-xs leading-5 text-stone-600"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"/>Original files stay in private Drive storage. This page never receives a Google login or direct Drive credential.</div></div>
        </section>
        <footer className="pb-4 text-center text-[11px] text-stone-500">RamyaChobi · Private client delivery</footer>
      </div>


    </main>
  );
}
