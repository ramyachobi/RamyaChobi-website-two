import { BudgetPackages } from '../packages/PackageCollections';
import React,{useEffect,useRef,useState} from 'react';
import {ArrowRight,BookOpenCheck,CalendarDays,Camera,Check,ChevronRight,Download,Facebook,Film,FolderHeart,Home,Images,Instagram,Menu,ShieldCheck,Star,TicketCheck,X,Youtube} from 'lucide-react';
import {getPublicPortfolioPosts} from '../services/portfolioService';
import {getApprovedClientReviews,type ClientReview} from '../services/reviewService';
import FacebookReviews from './FacebookReviews';

type Work={image:string;title:string;category:string;caption:string};
const adminHref='/delivery-admin';
const invitationAdminHref='/invitation-admin';
const links=[{label:'হোম',href:'/#home',icon:Home},{label:'সহজ বুকিং',href:'/booking',icon:CalendarDays},{label:'প্যাকেজ ও বাজেট',href:'/packages',icon:BookOpenCheck},{label:'আমাদের কাজ',href:'/portfolio',icon:Images},{label:'ছবির গ্যালারি',href:'/client-gallery',icon:FolderHeart},{label:'ফাইনাল ছবি ডাউনলোড',href:'/delivery',icon:Download},{label:'মুখ দিয়ে ছবি খুঁজুন',href:'/face-search',icon:Camera},{label:'আমাদের সেবা',href:'/#services',icon:Film},{label:'রম্যছবি সম্পর্কে',href:'/about',icon:BookOpenCheck},{label:'ক্লায়েন্টের মতামত',href:'/#reviews',icon:Star},{label:'Spin & Win',href:'/spin-result',icon:TicketCheck},{label:'যোগাযোগ / আলোচনা',href:'/#contact',icon:CalendarDays}];
const socialLinks = [
  { name: 'Facebook', href: 'https://www.facebook.com/RamyaChobi/', icon: Facebook },
  { name: 'Instagram', href: 'https://www.instagram.com/romochobi/', icon: Instagram },
  { name: 'YouTube', href: 'https://www.youtube.com/watch?v=4v8jB1rNKG4', icon: Youtube },
];
const focus='focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700';
function PortfolioCollage({ photos }: { photos: Work[] }) {
  const [reversed, setReversed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [selected, setSelected] = useState<Work | null>(null);
  const viewer = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (selected && !viewer.current?.open) viewer.current?.showModal();
  }, [selected]);

  const tileCount = Math.ceil(14 / photos.length) * photos.length;

  return (
    <>
      <style>{`
        @keyframes portfolio-collage-scroll { to { transform: translateX(-50%); } }
        .portfolio-collage-track { animation: portfolio-collage-scroll 55s linear infinite; }
        .portfolio-collage-track[data-reverse="true"] { animation-direction: reverse; }
        .portfolio-collage[data-paused="true"] .portfolio-collage-track,
        .portfolio-collage:focus-within .portfolio-collage-track { animation-play-state: paused; }
        @media (hover: hover) {
          .portfolio-collage:hover .portfolio-collage-track { animation-play-state: paused; }
        }
        @media (prefers-reduced-motion: reduce) {
          .portfolio-collage-track { animation: none; }
          .portfolio-collage-row { overflow-x: auto; }
        }
      `}</style>
      <div className="mb-3 flex flex-wrap gap-2" aria-label="ছবির স্লাইড নিয়ন্ত্রণ">
        <button type="button" className={`min-h-11 rounded-lg border border-stone-300 px-3 text-sm ${focus}`} onClick={() => setReversed(false)} aria-pressed={!reversed}>← বাঁ দিকে</button>
        <button type="button" className={`min-h-11 rounded-lg border border-stone-300 px-3 text-sm ${focus}`} onClick={() => setReversed(true)} aria-pressed={reversed}>ডান দিকে →</button>
        <button type="button" className={`min-h-11 rounded-lg border border-stone-300 px-3 text-sm ${focus}`} onClick={() => setPaused(value => !value)}>{paused ? 'স্লাইড চালু করুন' : 'স্লাইড থামান'}</button>
      </div>
      <div className="portfolio-collage grid gap-1.5" data-paused={paused || Boolean(selected)}>
        {[0, 1, 2].map(row => (
          <div key={row} className="portfolio-collage-row overflow-hidden rounded-xl">
            <div className="portfolio-collage-track flex w-max" data-reverse={row === 1 ? !reversed : reversed}>
              {[0, 1].map(copy => (
                <div key={copy} className="flex shrink-0 gap-1.5 pr-1.5">
                  {Array.from({ length: tileCount }, (_, index) => {
                    const photo = photos[(index + row * 4) % photos.length];
                    return (
                      <button key={index} type="button" onClick={() => setSelected(photo)}
                        tabIndex={copy === 0 && index < photos.length ? 0 : -1}
                        aria-label={photo.title + ' বড় করে দেখুন'}
                        className={`h-24 shrink-0 overflow-hidden rounded-lg bg-stone-200 sm:h-32 ${(index + row) % 3 === 0 ? 'w-40 sm:w-52' : 'w-24 sm:w-36'} ${focus}`}>
                        <img src={photo.image} alt="" decoding="async" className="h-full w-full object-cover opacity-70 transition-opacity hover:opacity-100" />
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <dialog ref={viewer} aria-label="পোর্টফোলিও ছবি" onClose={() => setSelected(null)}
        onClick={event => { if (event.target === event.currentTarget) viewer.current?.close(); }}
        className="fixed inset-0 m-auto max-h-[96dvh] max-w-[96vw] overflow-visible rounded-xl border-0 bg-stone-950 p-0 backdrop:bg-black/85">
        {selected && <>
          <button autoFocus type="button" aria-label="ছবি বন্ধ করুন" onClick={() => viewer.current?.close()}
            className="absolute right-2 top-2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/75 text-white focus-visible:outline-2 focus-visible:outline-white"><X aria-hidden="true" /></button>
          <img src={selected.image} alt={selected.title} className="block max-h-[88dvh] max-w-[96vw] rounded-xl object-contain" />
        </>}
      </dialog>
    </>
  );
}

export default function RamyaChobiHome(){
 const [work,setWork]=useState<Work[]>([]),[heroSlides,setHeroSlides]=useState<Work[]>([]),[heroIndex,setHeroIndex]=useState(0),[heroPaused,setHeroPaused]=useState(false),[reviews,setReviews]=useState<ClientReview[]>([]),[loading,setLoading]=useState(true),[more,setMore]=useState(false);
 const [collagePhotos, setCollagePhotos] = useState<Work[]>([]);
 const dialog=useRef<HTMLDialogElement>(null),menuButton=useRef<HTMLButtonElement>(null);
 useEffect(()=>{let live=true;const loadPortfolio=async()=>{try{const posts=await getPublicPortfolioPosts(false);if(!live)return;const published=posts.filter(post=>post.is_published);const featured=published.map(post=>({image:post.cover_image_url||post.portfolio_media?.[0]?.image_url||'',title:post.title,category:post.event_type,caption:post.story||''})).filter(item=>!!item.image);const slides=published.flatMap(post=>{const images=[...new Set([post.cover_image_url,...(post.portfolio_media||[]).map(media=>media.image_url)].filter((image):image is string=>typeof image==='string'&&image.length>0))];return images.map(image=>({image,title:post.title,category:post.event_type,caption:post.story||''}))}).slice(0,24);setWork(featured);setHeroSlides(slides);
      const recentPhotos = published
        .filter(post => Date.parse(post.published_at || post.created_at) >= Date.parse('2026-12-01T00:00:00+06:00'))
        .flatMap(post => [post.cover_image_url, ...(post.portfolio_media || []).map(media => media.image_url)]
          .filter((image): image is string => Boolean(image))
          .map(image => ({ image, title: post.title, category: post.event_type, caption: post.story || '' })));
      setCollagePhotos([...new Map(recentPhotos.map(photo => [photo.image, photo])).values()].slice(0, 18));}catch{}finally{if(live)setLoading(false)}};void loadPortfolio();const refresh=window.setInterval(()=>void loadPortfolio(),60000);getApprovedClientReviews().then(data=>{if(live)setReviews(data)}).catch(()=>{});return()=>{live=false;window.clearInterval(refresh)}},[]);useEffect(()=>{if(heroIndex>=heroSlides.length)setHeroIndex(0)},[heroIndex,heroSlides.length]);useEffect(()=>{if(heroSlides.length<2||heroPaused||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const timer=window.setInterval(()=>setHeroIndex(index=>(index+1)%heroSlides.length),5000);return()=>window.clearInterval(timer)},[heroSlides.length,heroPaused]);
 function closeMenu(){dialog.current?.close();menuButton.current?.focus()}
 const activeHero=heroSlides[heroIndex]||work[0];const hero=activeHero?.image||'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1100&q=80';
 return <div lang="bn" className="min-h-screen bg-[#f8f6ef] pb-20 text-[#19382e] md:pb-0" style={{overflowWrap:'anywhere'}}>
 <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-lg focus:bg-white focus:p-3">মূল কনটেন্টে যান</a>
 <header className="sticky top-0 z-30 border-b border-[#19382e]/10 bg-[#f8f6ef]/95 backdrop-blur-md"><div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6"><a href="/" aria-label="রম্যছবি হোম" className={'flex items-center gap-2.5 '+focus}><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#193e32] text-[#efe4b8]"><Camera className="h-5 w-5"/></span><span><b className="block text-xl leading-tight">রম্যছবি</b><small className="block text-[10px] tracking-[.15em] text-stone-500">PHOTOGRAPHY & FILM</small></span></a><nav aria-label="প্রধান নেভিগেশন" className="hidden items-center gap-6 text-sm font-semibold md:flex"><a className={focus} href="/portfolio">আমাদের কাজ</a><a className={focus} href="/packages">প্যাকেজ</a><a className={focus} href="/client-gallery">নিজের ছবি</a><a className={focus} href="/spin-result">Spin & Win</a><a className={'rounded-xl bg-[#193e32] px-4 py-2.5 text-white '+focus} href="/booking">বুকিং করুন</a></nav><button ref={menuButton} type="button" aria-haspopup="dialog" onClick={()=>dialog.current?.showModal()} className={'flex min-h-11 items-center gap-1.5 rounded-xl border border-[#19382e]/20 px-3 text-sm font-semibold '+focus}><Menu className="h-5 w-5"/>মেনু</button></div></header>
 <dialog ref={dialog} aria-labelledby="home-menu-title" onClick={e=>{if(e.target===e.currentTarget)closeMenu()}} onClose={()=>menuButton.current?.focus()} className="fixed inset-y-0 left-auto right-0 m-0 ml-auto h-dvh max-h-none w-[88vw] max-w-sm rounded-l-3xl border-0 bg-[#f8f6ef] p-5 text-[#19382e] shadow-2xl backdrop:bg-black/50"><div className="flex items-center justify-between border-b border-stone-200 pb-4"><h2 id="home-menu-title" className="text-xl font-bold">কোথায় যেতে চান?</h2><button type="button" autoFocus aria-label="মেনু বন্ধ করুন" onClick={closeMenu} className={'flex h-11 w-11 items-center justify-center rounded-xl border border-stone-300 '+focus}><X className="h-5 w-5"/></button></div><nav aria-label="সব পেজ" className="py-2">{links.map(({label,href,icon:Icon})=><a key={href} href={href} onClick={closeMenu} className={'flex min-h-12 items-center gap-3 rounded-xl px-2 py-3 text-sm hover:bg-emerald-50 '+focus}><Icon className="h-5 w-5 shrink-0 text-emerald-800"/>{label}<ChevronRight className="ml-auto h-4 w-4"/></a>)}</nav><a href={adminHref} className={'mt-2 flex min-h-11 items-center gap-2 border-t border-stone-200 pt-4 text-xs text-stone-500 '+focus}><ShieldCheck className="h-4 w-4"/>অ্যাডমিন প্যানেল</a><a href={invitationAdminHref} className={'flex min-h-11 items-center gap-2 pt-2 text-xs text-stone-500 '+focus}><CalendarDays className="h-4 w-4"/>ইনভিটেশন অ্যাডমিন</a></dialog>
 <main id="main-content">
 <section id="home" className="mx-auto grid max-w-6xl gap-5 px-4 pb-6 pt-6 sm:px-6 md:grid-cols-2 md:items-center md:gap-10 md:py-12"><div><p className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-wide text-emerald-800"><span className="h-1.5 w-1.5 rounded-full bg-emerald-700"/>আপনার মুহূর্ত, আপনার গল্প</p><h1 className="max-w-xl text-[2rem] font-bold leading-[1.35] sm:text-5xl sm:leading-[1.3]">মুহূর্তগুলো থাকুক<br/><span className="font-normal text-[#8a6740]">স্মৃতি হয়ে।</span></h1><p className="mt-3 max-w-md text-sm leading-7 text-stone-600 sm:text-base">বিয়ে, জন্মদিন কিংবা পরিবারের ছোট আয়োজন। ছবি ও ভিডিওর জন্য আপনার প্রয়োজনমতো প্যাকেজ বেছে নিন।</p><div className="mt-5 grid grid-cols-2 gap-2.5"><a href="/booking" className={'flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#193e32] px-3 py-3 text-sm font-bold text-white '+focus}>বুকিং / বাজেট<ArrowRight className="h-4 w-4"/></a><a href="/packages" className={'flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#19382e]/25 bg-white px-3 py-3 text-sm font-bold '+focus}>প্যাকেজ দেখুন</a></div><p className="mt-3 flex items-center gap-1.5 text-xs text-stone-500"><Check className="h-3.5 w-3.5"/>অনুষ্ঠান ও সময় বাছলেই খরচের হিসাব</p></div><div className="relative" onMouseEnter={()=>setHeroPaused(true)} onMouseLeave={()=>setHeroPaused(false)} onFocusCapture={()=>setHeroPaused(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setHeroPaused(false)}} onTouchStart={()=>setHeroPaused(true)} onTouchEnd={()=>setHeroPaused(false)}><style>{'@keyframes ramyaHeroFade {from{opacity:.45;transform:scale(1.035)}to{opacity:1;transform:scale(1)}}'}</style><div className="relative aspect-[16/9] overflow-hidden rounded-[1.5rem] bg-stone-200 md:aspect-[4/4.3] md:rounded-[2rem]" aria-roledescription="carousel" aria-label="নির্বাচিত ছবি"><img key={hero} src={hero} alt={activeHero?.title||'বিয়ের আয়োজনের ছবি'} fetchPriority="high" decoding="async" className="h-full w-full object-cover" style={{animation:'ramyaHeroFade 750ms ease both'}}/><div className="pointer-events-none absolute inset-0 rounded-[inherit] bg-gradient-to-t from-black/35 via-transparent to-black/5"/>{heroSlides.length>1&&<><button type="button" aria-label="আগের ছবি" onClick={()=>setHeroIndex(index=>(index-1+heroSlides.length)%heroSlides.length)} className="absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm">‹</button><button type="button" aria-label="পরের ছবি" onClick={()=>setHeroIndex(index=>(index+1)%heroSlides.length)} className="absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm">›</button><div className="absolute bottom-[4.7rem] left-0 right-0 z-10 flex items-center justify-center gap-1.5">{heroSlides.map((slide,index)=><button key={slide.image+index} type="button" aria-label={'ছবি '+(index+1)+' দেখুন'} aria-current={heroIndex===index?'true':undefined} onClick={()=>setHeroIndex(index)} className="flex h-7 min-w-5 items-center justify-center"><span className={'h-1.5 rounded-full transition-all '+(heroIndex===index?'w-6 bg-white':'w-1.5 bg-white/65')}/></button>)}</div></>}</div><div className="absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between gap-2 rounded-xl bg-[#f8f6ef]/95 px-3 py-2.5 shadow-sm backdrop-blur"><span className="min-w-0 truncate text-xs font-semibold">{activeHero?.title||'ছবি ও ভিডিওতে আপনার গল্প'}</span><a href="/portfolio" className={'flex min-h-9 shrink-0 items-center gap-1 text-xs font-bold text-emerald-900 '+focus}>কাজ দেখুন<ArrowRight className="h-3.5 w-3.5"/></a></div></div></section>
 <section aria-labelledby="quick-actions-title" className="mx-auto max-w-6xl px-4 pb-8 sm:px-6"><div className="mb-3 flex items-center justify-between gap-3"><h2 id="quick-actions-title" className="text-base font-bold">আপনি কী করতে চান?</h2><span className="text-[11px] text-stone-500">সরাসরি বেছে নিন</span></div><div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">{[{title:'ছোট শুট বুকিং',text:'১ ঘণ্টা থেকে সময় বাছুন',href:'/booking/city',icon:Camera},{title:'নিজের ছবি দেখুন',text:'ক্লায়েন্ট গ্যালারি খুলুন',href:'/client-gallery',icon:FolderHeart},{title:'ছবি ডাউনলোড',text:'ফাইনাল ডেলিভারি নিন',href:'/delivery',icon:Download},{title:'ছবি খুঁজে নিন',text:'মুখ দিয়ে নিজের ছবি খুঁজুন',href:'/face-search',icon:Images}].map(({title,text,href,icon:Icon})=><a href={href} key={href} className={'group rounded-2xl border border-[#19382e]/10 bg-white p-3 transition hover:border-emerald-500 sm:p-4 '+focus}><Icon className="mb-2 h-5 w-5 text-emerald-800"/><h3 className="text-sm font-bold">{title}</h3><p className="mt-1 text-[11px] leading-5 text-stone-500 sm:text-xs">{text}</p><ArrowRight aria-hidden="true" className="mt-2 h-4 w-4 text-stone-400 transition group-hover:translate-x-1"/></a>)}</div></section>
 <section id="portfolio" className="border-y border-[#19382e]/10 bg-white"><div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 md:py-12"><div className="mb-5 flex items-end justify-between gap-3"><div><p className="text-[11px] font-semibold uppercase tracking-[.16em] text-[#8a6740]">OUR STORIES</p><h2 className="mt-1 text-2xl font-bold">গল্পগুলো দেখুন</h2></div><a href="/portfolio" className={'flex min-h-11 shrink-0 items-center gap-1 text-xs font-bold '+focus}>সব কাজ<ArrowRight className="h-4 w-4"/></a></div>{loading?<p role="status" className="py-8 text-sm text-stone-500">ছবিগুলো আসছে…</p>:work.length?<div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">{work.slice(0,6).map((item,i)=><a key={item.title+i} href="/portfolio" className={'group relative aspect-[4/5] overflow-hidden rounded-2xl bg-stone-200 '+focus}><img src={item.image} alt={item.title} loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-500 motion-safe:group-hover:scale-105"/><div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-3 pb-3 pt-10 text-white"><p className="text-[10px] text-white/75">{item.category}</p><h3 className="mt-1 line-clamp-2 text-sm font-semibold">{item.title}</h3></div></a>)}</div>:<a href="/portfolio" className={'flex min-h-24 items-center justify-between rounded-2xl bg-[#f8f6ef] p-5 '+focus}><span><b>আমাদের ফটোগ্রাফি ও ভিডিও</b><small className="mt-1 block text-stone-500">পোর্টফোলিওতে কাজগুলো দেখুন</small></span><ArrowRight className="h-5 w-5"/></a>}</div></section>
 <section id="services" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 md:py-12"><div className="mb-5"><p className="text-[11px] font-semibold tracking-[.16em] text-[#8a6740]">WHAT WE DO</p><h2 className="mt-1 text-2xl font-bold">আপনার আয়োজনের জন্য</h2></div>{collagePhotos.length ? <PortfolioCollage photos={collagePhotos} /> : <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{[{icon:Camera,title:'ফটোগ্রাফি',text:'বিয়ে, জন্মদিন, পরিবার ও অন্যান্য অনুষ্ঠান।'},{icon:Film,title:'সিনেমাটোগ্রাফি',text:'মুহূর্তগুলো নিয়ে ভিডিও, হাইলাইট ও গল্প।'},{icon:Images,title:'ছবি সিলেকশন',text:'গ্যালারি থেকে পছন্দের ছবি সহজে বাছাই।'},{icon:Download,title:'ফাইনাল ডেলিভারি',text:'নিজের গ্যালারিতে প্রস্তুত ছবি ও ভিডিও।'}].map(({icon:Icon,title,text})=><article key={title} className="rounded-2xl border border-[#19382e]/10 p-4"><Icon className="mb-3 h-6 w-6 text-emerald-800"/><h3 className="font-bold">{title}</h3><p className="mt-2 text-xs leading-6 text-stone-600">{text}</p></article>)}</div>}</section>
 <section className="bg-[#e9eee5]"><div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 md:py-12"><h2 className="text-2xl font-bold">বুকিং হবে সহজেই</h2><div className="mt-5 grid gap-4 sm:grid-cols-3">{[['১','অনুষ্ঠান ও সময় বাছুন','কাস্টম প্যাকেজ, নির্ধারিত প্যাকেজ বা ছোট শুট।'],['২','খরচ দেখে আবেদন করুন','প্রয়োজনীয় তথ্য ও অগ্রিমের রসিদ দিন।'],['৩','অফিস নিশ্চিত করবে','পেমেন্ট ও টিমের সময় যাচাই করে বুকিং হবে।']].map(([n,title,text])=><div key={n} className="flex items-start gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold">{n}</span><div><h3 className="text-sm font-bold">{title}</h3><p className="mt-1 text-xs leading-6 text-stone-600">{text}</p></div></div>)}</div><a href="/booking" className={'mt-5 inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#193e32] px-5 py-3 text-sm font-bold text-white '+focus}>নিজের বাজেট দেখুন<ArrowRight className="h-4 w-4"/></a></div></section>
 <section id="reviews" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 md:py-12"><h2 className="text-2xl font-bold">ক্লায়েন্টের অভিজ্ঞতা</h2>{reviews.length>0&&<><div className="mt-5 grid gap-3 md:grid-cols-2">{reviews.slice(0,more?reviews.length:2).map(review=><article key={review.id} className="rounded-2xl border border-[#19382e]/10 bg-white p-4"><div className="flex items-center justify-between gap-3"><h3 className="text-sm font-bold">{review.client_name}</h3><span aria-label={review.rating+' out of 5'} className="text-sm tracking-wider text-[#9c762e]">{'★'.repeat(review.rating)}</span></div><p className="mt-3 text-sm leading-7 text-stone-600">{review.review_text}</p><p className="mt-3 text-xs text-stone-400">{review.event_name||review.review_type}</p></article>)}</div>{reviews.length>2&&<button type="button" aria-expanded={more} onClick={()=>setMore(!more)} className={'mt-3 min-h-11 rounded-xl border border-stone-300 px-4 text-sm font-semibold '+focus}>{more?'কম দেখুন':'আরও অভিজ্ঞতা পড়ুন'}</button>}</>}</section>
 <section aria-label="Facebook Reviews" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 md:py-12"><div className="mx-auto max-w-3xl"><FacebookReviews/></div></section>
 <section id="contact" className="bg-[#193e32] text-white"><div className="mx-auto flex max-w-3xl flex-col items-center gap-4 px-4 py-8 text-center sm:px-6 md:py-12"><div><h2 className="text-2xl font-bold">আগে কথা বলতে চান?</h2><p className="mt-2 text-sm leading-7 text-white/70">তারিখ বা প্যাকেজ নিয়ে প্রশ্ন থাকলে আলোচনার অনুরোধ দিন। সিদ্ধান্ত নিতে অফিস সাহায্য করবে।</p></div><div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:justify-center"><a href="/booking" className={'flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#efe4b8] px-5 py-3 text-sm font-bold text-[#193e32] sm:w-auto '+focus}>বুকিং / আলোচনা<ArrowRight className="h-4 w-4"/></a><a href="/about" className={'flex min-h-12 w-full items-center justify-center rounded-xl border border-white/30 px-5 py-3 text-sm font-semibold sm:w-auto '+focus}>আমাদের সম্পর্কে</a></div></div></section>
 <BudgetPackages />
 </main>
 <footer className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
 <nav aria-label="RamyaChobi social media" className="mb-6 flex justify-center gap-3">
  {socialLinks.map(({ name, href, icon: Icon }) => <a key={name} aria-label={'RamyaChobi on ' + name}
    href={href} target="_blank" rel="noopener noreferrer"
    className={'flex h-11 w-11 items-center justify-center rounded-full border border-pink-300 bg-[#181120] text-pink-200 transition-colors hover:bg-pink-800 hover:text-white ' + focus}>
    <Icon size={21} aria-hidden="true" />
  </a>)}
 </nav><div className="flex flex-wrap items-center justify-between gap-4"><a href="/" className="text-lg font-bold">রম্যছবি</a><div className="flex flex-wrap gap-x-5 gap-y-3 text-xs text-stone-500"><a className={focus} href="/privacy.html">গোপনীয়তা</a><a className={focus} href="/data-deletion.html">ডেটা মুছুন</a><a className={focus} href={adminHref}>অ্যাডমিন প্যানেল</a><a className={focus} href={invitationAdminHref}>ইনভিটেশন অ্যাডমিন</a></div></div><p className="mt-4 text-[11px] text-stone-400">© {new Date().getFullYear()} RamyaChobi · Photography & Cinematography</p></footer>
 <nav aria-label="মোবাইলে দ্রুত নেভিগেশন" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[#19382e]/10 bg-[#f8f6ef]/95 px-2 pt-2 backdrop-blur-md md:hidden" style={{paddingBottom:'max(8px, env(safe-area-inset-bottom))'}}>{[{title:'হোম',href:'/#home',icon:Home},{title:'প্যাকেজ',href:'/packages',icon:BookOpenCheck},{title:'বুকিং',href:'/booking',icon:CalendarDays},{title:'নিজের ছবি',href:'/client-gallery',icon:FolderHeart}].map(({title,href,icon:Icon})=><a key={title} href={href} aria-current={title==='হোম'?'page':undefined} className={'flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold '+(title==='বুকিং'?'bg-[#193e32] text-white':'text-[#19382e]')+' '+focus}><Icon className="h-5 w-5"/>{title}</a>)}</nav>
 </div>
}
