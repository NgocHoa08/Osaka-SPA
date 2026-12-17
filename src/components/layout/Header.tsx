import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { icon } from '../../assets';
import { useCatalog } from '../../context/CatalogContext';
import { useUI } from '../../context/UIContext';
import { navItems, site } from '../../data/site';
import { Button, Logo } from '../ui';
import './layout.css';

export function Header() {
  const { openBooking, openSearch } = useUI();
  const { services } = useCatalog();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [ddOpen, setDdOpen] = useState(false);
  const ddRef = useRef<HTMLLIElement>(null);
  const hoverOpenedAt = useRef(0);
  const location = useLocation();

  const closeDropdown = useCallback((el?: HTMLElement | null) => {
    hoverOpenedAt.current = 0;
    setDdOpen(false);
    setMenuOpen(false);
    el?.blur();
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close menus on navigation
  useEffect(() => {
    setMenuOpen(false);
    setDdOpen(false);
  }, [location.pathname, location.search]);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!ddOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (ddRef.current && !ddRef.current.contains(e.target as Node)) setDdOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDdOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [ddOpen]);

  useEffect(() => {
    document.body.classList.toggle('no-scroll', menuOpen);
    return () => document.body.classList.remove('no-scroll');
  }, [menuOpen]);

  // Keyboard shortcut "/" or Ctrl+K opens search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        openSearch();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [openSearch]);

  return (
    <header className={`header ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="container header__inner">
        <Link to="/" className="header__logo" aria-label="OSAKA SPA – Trang chủ">
          <Logo />
        </Link>

        <nav className={`header__nav ${menuOpen ? 'is-open' : ''}`} aria-label="Menu chính">
          <ul className="nav">
            {navItems.map((item) =>
              item.dropdown ? (
                <li
                  key={item.to}
                  ref={ddRef}
                  className={`nav__item nav__item--dd ${ddOpen ? 'is-open' : ''}`}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse' && !ddOpen) {
                      hoverOpenedAt.current = Date.now();
                      setDdOpen(true);
                    }
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType === 'mouse') {
                      hoverOpenedAt.current = 0;
                      setDdOpen(false);
                    }
                  }}
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                      hoverOpenedAt.current = 0;
                      setDdOpen(false);
                    }
                  }}
                >
                  <div className="nav__dd-head">
                    <NavLink
                      to={item.to}
                      className="nav__link"
                      onClick={(e) => closeDropdown(e.currentTarget)}
                    >
                      {item.label}
                    </NavLink>
                    <button
                      type="button"
                      className="nav__caret"
                      aria-label="Mở danh sách dịch vụ"
                      aria-expanded={ddOpen}
                      onClick={() => {
                        if (Date.now() - hoverOpenedAt.current < 400) {
                          hoverOpenedAt.current = 0;
                          setDdOpen(true);
                          return;
                        }
                        hoverOpenedAt.current = 0;
                        setDdOpen((v) => !v);
                      }}
                    >
                      <img src={icon.caretUp} alt="" />
                    </button>
                  </div>
                  <ul className="nav__dropdown">
                    {services.map((s) => (
                      <li key={s.slug}>
                        <NavLink
                          to={`/dich-vu/${s.slug}`}
                          onClick={(e) => closeDropdown(e.currentTarget)}
                        >
                          {s.name}
                        </NavLink>
                      </li>
                    ))}
                    <li className="nav__dropdown-all">
                      <Link to="/dich-vu" onClick={(e) => closeDropdown(e.currentTarget)}>
                        Xem tất cả dịch vụ →
                      </Link>
                    </li>
                  </ul>
                </li>
              ) : (
                <li key={item.to} className="nav__item">
                  <NavLink to={item.to} className="nav__link">
                    {item.label}
                  </NavLink>
                </li>
              ),
            )}
            <li className="nav__item nav__item--mobile-only">
              <NavLink to="/lich-hen" className="nav__link">
                Tra cứu lịch hẹn
              </NavLink>
            </li>
          </ul>
          <a className="header__hotline-mobile" href={`tel:${site.hotlineRaw}`}>
            Hotline: <strong>{site.hotline}</strong>
          </a>
        </nav>

        <div className="header__actions">
          <button type="button" className="header__search" onClick={openSearch} aria-label="Tìm kiếm (phím /)">
            <img src={icon.search} alt="" />
          </button>
          <Button className="header__cta" onClick={() => openBooking()}>
            Đặt lịch ngay
          </Button>
          <button
            type="button"
            className={`burger ${menuOpen ? 'is-open' : ''}`}
            aria-label={menuOpen ? 'Đóng menu' : 'Mở menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </div>
      {menuOpen && <div className="header__backdrop" onClick={() => setMenuOpen(false)} />}
    </header>
  );
}
