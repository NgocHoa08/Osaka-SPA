import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { icon } from '../../assets';
import { useCatalog } from '../../context/CatalogContext';
import { useUI } from '../../context/UIContext';
import { BookingModal } from '../booking/BookingModal';
import { ConsultModal } from '../booking/ConsultModal';
import { Footer } from './Footer';
import { Header } from './Header';
import { SearchOverlay } from './SearchOverlay';
import './layout.css';

function ScrollManager() {
  const { pathname, search, hash } = useLocation();
  const { closeBooking, closeConsult, closeSearch } = useUI();
  useEffect(() => {
    closeBooking();
    closeConsult();
    closeSearch();
  }, [pathname, search, closeBooking, closeConsult, closeSearch]);
  useEffect(() => {
    if (hash) {
      const id = decodeURIComponent(hash.slice(1));
      window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [pathname, hash]);
  return null;
}

function FloatingActions() {
  const { siteConfig } = useCatalog();
  const { site, socials } = siteConfig;
  const messengerHref = socials.find((s) => s.id === 'messenger')?.href || 'https://m.me/osakaspa';
  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 600);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <div className="fab">
      <a className="fab__btn fab__btn--call" href={`tel:${site.hotlineRaw}`} aria-label={`Gọi hotline ${site.hotline}`}>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" />
        </svg>
      </a>
      <a className="fab__btn fab__btn--messenger" href={messengerHref} target="_blank" rel="noreferrer" aria-label="Nhắn tin Messenger">
        <img src={icon.messenger} alt="" />
      </a>
      <button
        type="button"
        className={`fab__btn fab__btn--top ${showTop ? 'is-visible' : ''}`}
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label="Lên đầu trang"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
          <path d="M6 15l6-6 6 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}

function Toasts() {
  const { toasts, dismissToast } = useUI();
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast--${t.kind}`} role="status">
          <span>{t.kind === 'error' ? '⚠️' : '✅'}</span>
          <span>{t.message}</span>
          <button type="button" onClick={() => dismissToast(t.id)} aria-label="Đóng thông báo">
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

export function Layout() {
  const { pathname } = useLocation();
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
  return (
    <>
      <ScrollManager />
      {!isAdminRoute && (
        <>
          <a href="#main" className="sr-only">
            Bỏ qua đến nội dung chính
          </a>
          <Header />
        </>
      )}
      <main id="main">
        <Outlet />
      </main>
      {!isAdminRoute && (
        <>
          <Footer />
          <FloatingActions />
          <SearchOverlay />
          <BookingModal />
          <ConsultModal />
        </>
      )}
      <Toasts />
    </>
  );
}
