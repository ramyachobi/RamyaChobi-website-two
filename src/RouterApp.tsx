import React, { useEffect, useState } from "react";
import RamyaChatWidget from "./components/RamyaChatWidget";
import { getPublicPortfolioPosts } from "./services/portfolioService";
import LegacyApp from "./App";
import BookingPortal from "./booking/BookingPortal";
import PublicDeliveryAlbums from "./delivery/PublicDeliveryAlbums";
import RamyaChobiDelivery from "./delivery/RamyaChobiDelivery";
import RamyaChobiDeliveryAdmin from "./delivery/RamyaChobiDeliveryAdmin";
import RamyaChobiHome from "./home/RamyaChobiHome";
import RamyaChobiEntry from "./home/RamyaChobiEntry";
import { PremiumPackages } from "./packages/PackageCollections";
import RamyaChobiPackages from "./home/RamyaChobiPackages";
import RamyaChobiAbout from "./home/RamyaChobiAbout";
import ClientAccessPage from "./home/ClientAccessPage";
import PortfolioPage from "./home/PortfolioPage";
import AlbumGalleryPage from "./home/AlbumGalleryPage";
import FacebookAccessGate from "./home/FacebookAccessGate";
import SpinResultSubmission from "./home/SpinResultSubmission";
import WeddingMembershipPage from "./home/WeddingMembershipPage";
import WeddingInvitationPortal from "./wedding/WeddingInvitationPortal";

const withChat = (page: React.ReactNode) => /^(\/booking\/admin|\/delivery-admin|\/invitation-admin|\/studio)(\/|$)/.test(window.location.pathname) ? <>{page}</> : <>{page}<RamyaChatWidget /></>;

function SitePortfolioBackground() {
  const [images, setImages] = useState<string[]>([]);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const posts = await getPublicPortfolioPosts(false);
        const urls = posts
          .filter(post => post.is_published && Date.parse(post.published_at || post.created_at) >= Date.parse('2026-12-01T00:00:00+06:00'))
          .flatMap(post => [post.cover_image_url, ...(post.portfolio_media || []).map(media => media.image_url)])
          .filter((url): url is string => Boolean(url));
        if (active) setImages([...new Set(urls)].slice(0, 18));
      } catch {
        // Keep the public page usable if the photo feed is temporarily unavailable.
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  if (!images.length) return null;
  const tiles = Array.from({ length: Math.ceil(18 / images.length) * images.length });

  return <>
    <style>{`
      .site-portfolio-shell { isolation: isolate; }
      .site-portfolio-shell:has(.site-portfolio-background) > .site-portfolio-content > :first-child {
        background-color: transparent;
      }
      .site-portfolio-background { position: fixed; inset: 0; overflow: hidden; pointer-events: none; z-index: -1; background: #f8f6ef; }
      .site-portfolio-background::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, #f8f6ef45, #f8f6efed 17%, #f8f6efed 83%, #f8f6ef45); }
      .site-portfolio-background-track { display: flex; width: max-content; opacity: .7; animation: site-portfolio-scroll 70s linear infinite; }
      .site-portfolio-background-track:nth-child(even) { animation-direction: reverse; }
      .site-portfolio-background[data-paused='true'] .site-portfolio-background-track { animation-play-state: paused; }
      @keyframes site-portfolio-scroll { to { transform: translateX(-50%); } }
      @media (max-width: 767px) { .site-portfolio-background::after { background: #f8f6efd9; } }
      @media (prefers-reduced-motion: reduce) { .site-portfolio-background-track { animation: none; } .site-portfolio-motion-control { display: none; } }
    `}</style>
    <div className="site-portfolio-background flex flex-col gap-2" aria-hidden="true" data-paused={paused}>
      {[0, 1, 2, 3, 4, 5].map(row => (
        <div className="site-portfolio-background-track" key={row}>
          {[0, 1].map(copy => <div className="flex shrink-0 gap-2 pr-2" key={copy}>
            {tiles.map((_, index) => <img key={index} alt="" decoding="async"
              src={images[(index + row * 3) % images.length]}
              className={`h-28 shrink-0 rounded-lg object-cover sm:h-40 ${index % 3 === 0 ? 'w-40 sm:w-60' : 'w-28 sm:w-40'}`} />)}
          </div>)}
        </div>
      ))}
    </div>
    <button type="button" onClick={() => setPaused(value => !value)}
      className="site-portfolio-motion-control fixed bottom-24 left-3 z-30 rounded-full bg-white px-3 py-2 text-xs font-semibold text-stone-800 shadow md:bottom-4">
      {paused ? 'ব্যাকগ্রাউন্ড স্লাইড চালু করুন' : 'ব্যাকগ্রাউন্ড স্লাইড থামান'}
    </button>
  </>;
}

export default function RouterApp() {
  const path = window.location.pathname;

  useEffect(() => {
    const isPublicPage = path === "/" || path === "/about" || path === "/packages" || path === "/portfolio" || path === "/stories" || path === "/blog" || path === "/wedding-membership" || path.startsWith("/invite/");
    let robots = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (!robots) {
      robots = document.createElement("meta");
      robots.name = "robots";
      document.head.appendChild(robots);
    }
    robots.content = isPublicPage ? "index,follow" : "noindex,nofollow";
    let referrer = document.querySelector('meta[name="referrer"]') as HTMLMetaElement | null;
    if (!referrer) { referrer = document.createElement('meta'); referrer.name = 'referrer'; document.head.appendChild(referrer); }
    referrer.content = path.startsWith('/delivery/') ? 'no-referrer' : 'strict-origin-when-cross-origin';

    document.title =
      path === "/"
        ? "RamyaChobi · Photography & Cinematography"
        : path === "/about"
          ? "About · RamyaChobi"
          : path === "/packages"
            ? "Packages · RamyaChobi"
            : path === "/wedding-membership"
              ? "Wedding Package – 5% Membership Discount | RamyaChobi"
            : path === "/portfolio"
              ? "Portfolio · RamyaChobi"
              : path === "/stories" || path === "/blog"
                ? "Stories · RamyaChobi"
                : path === "/face-search"
            ? "Face Search · RamyaChobi"
            : path === "/client-gallery"
              ? "Client Gallery · RamyaChobi"
              : path === "/invitation-admin"
              ? "RamyaChobi · Invitation Studio"
              : path.startsWith("/delivery-admin")
              ? "RamyaChobi · Delivery Admin"
              : path.startsWith("/delivery")
                ? "RamyaChobi · Private Client Delivery"
                : path.startsWith("/photo-selection") || path.startsWith("/gallery/") || path.startsWith("/select/")
                  ? "RamyaChobi · Photo Selection"
                  : path.startsWith("/booking")
                    ? "RamyaChobi · Booking"
                    : "RamyaChobi";
  }, [path]);

  const page = (() => {
  if (path === "/facebook-login") return <FacebookAccessGate callback />;

  if (path === "/invitation-admin") return <WeddingInvitationPortal />;
  if (path.startsWith("/invite/")) return <WeddingInvitationPortal />;

  if (path === "/") return <RamyaChobiEntry />;
  if (path === "/spin-result") return <SpinResultSubmission />;
  if (path === "/about") return (<RamyaChobiAbout />);
  if (path === "/packages" || path === "/packages/") return <PremiumPackages />;
  if (path === "/packages/legacy") return <RamyaChobiPackages />;
  if (path === "/wedding-membership") return <WeddingMembershipPage />;
  if (path === "/portfolio") return (<PortfolioPage />);
  if (path === "/stories" || path === "/blog") return (<PortfolioPage featuredOnly={false} />);
  if (path === "/face-search" || path === "/client-gallery") return <FacebookAccessGate><AlbumGalleryPage /></FacebookAccessGate>;
  if (path === "/albums") return <FacebookAccessGate><AlbumGalleryPage /></FacebookAccessGate>;
  if (path.startsWith("/albums/")) return <FacebookAccessGate><AlbumGalleryPage token={decodeURIComponent(path.split("/")[2] || "")} /></FacebookAccessGate>;
  if (path.startsWith("/client-gallery/")) return <FacebookAccessGate><AlbumGalleryPage token={decodeURIComponent(path.split("/")[2] || "")} /></FacebookAccessGate>;
  if (path.startsWith("/album/")) return <FacebookAccessGate><AlbumGalleryPage token={decodeURIComponent(path.replace(/^\/album\//, "").split("/")[0] || "")} /></FacebookAccessGate>;

  if (path.startsWith("/booking")) return (<BookingPortal />);

  if (path.startsWith("/delivery-admin")) return <RamyaChobiDeliveryAdmin />;
  if (path.startsWith("/photo-selection") || path.startsWith("/gallery/") || path.startsWith("/select/") || path === "/studio" || path.startsWith("/studio/")) return <LegacyApp />;
  if (path.startsWith("/delivery/album/")) return <PublicDeliveryAlbums albumId={path.split("/")[3] || ""} />;
  if (path.startsWith("/delivery/")) {
    const token = decodeURIComponent(path.replace(/^\/delivery\//, "").split("/")[0] || "");
    return <RamyaChobiDelivery token={token} view={path.split('/')[3]} />;
  }
  if (path === "/delivery") return (<PublicDeliveryAlbums />);
  return (<RamyaChobiHome />);
  })();
  const showBackground = ['/', '/about', '/packages', '/packages/', '/packages/legacy', '/portfolio', '/stories', '/blog', '/wedding-membership'].includes(path);
  if (!showBackground) return withChat(page);

  return <div className="site-portfolio-shell">
    <SitePortfolioBackground />
    <div className="site-portfolio-content">{page}</div>
    <RamyaChatWidget />
  </div>;
}
