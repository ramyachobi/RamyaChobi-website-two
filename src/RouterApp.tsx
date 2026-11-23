import React, { useEffect } from "react";
import RamyaChatWidget from "./components/RamyaChatWidget";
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
  return withChat(page);
}
