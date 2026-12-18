import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { icon } from '../../assets';
import { useCatalog } from '../../context/CatalogContext';
import { useUI } from '../../context/UIContext';
import { useBodyLock } from '../../hooks';
import { api, type SearchResponse } from '../../lib/api';
import { formatPriceOrContact } from '../../lib/format';
import { highlight, search } from '../../lib/text';
import { Highlighted } from '../ui';
import './layout.css';

const SUGGESTIONS = ['Massage cổ vai gáy', 'Gội đầu', 'Chăm sóc da', 'Massage chân', 'Tắm trắng'];

export function SearchOverlay() {
  const { searchOpen, closeSearch, openBooking } = useUI();
  const { activeServices, activeTreatments, articles, siteConfig } = useCatalog();
  const site = siteConfig.site;
  const [q, setQ] = useState('');
  const [results, setResults] = useState<SearchResponse | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  useBodyLock(searchOpen);

  useEffect(() => {
    if (!searchOpen) return;
    setQ('');
    setResults(null);
    window.setTimeout(() => inputRef.current?.focus(), 30);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeSearch();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [searchOpen, closeSearch]);

  useEffect(() => {
    if (!searchOpen) return;
    const trimmed = q.trim();
    if (trimmed.length < 2) {
      setResults(null);
      return;
    }

    const ac = new AbortController();
    const timer = window.setTimeout(() => {
      api
        .search(trimmed, ac.signal)
        .then((res) => setResults(res))
        .catch((err) => {
          if ((err as Error).name === 'AbortError') return;
          // Fallback to local search if server is unreachable
          setResults({
            services: search(activeServices, trimmed, (s) => ({ title: s.name, text: s.shortDesc, keywords: [s.intro.lead] })).slice(0, 5),
            treatments: search(activeTreatments, trimmed, (t) => ({ title: t.name, text: t.description })).slice(0, 6),
            articles: search(articles, trimmed, (a) => ({ title: a.title, text: a.excerpt, keywords: [a.category] })).slice(0, 5),
          });
        });
    }, 150);

    return () => {
      window.clearTimeout(timer);
      ac.abort();
    };
  }, [q, searchOpen, activeServices, activeTreatments, articles]);

  if (!searchOpen) return null;
  const total = results ? results.services.length + results.treatments.length + results.articles.length : 0;

  const go = (path: string) => {
    closeSearch();
    navigate(path);
  };

  return (
    <div className="search" role="dialog" aria-modal="true" aria-label="Tìm kiếm" onMouseDown={(e) => e.target === e.currentTarget && closeSearch()}>
      <div className="search__panel">
        <form
          className="search__bar"
          onSubmit={(e) => {
            e.preventDefault();
            if (!results) return;
            const first = results.services[0] ?? null;
            if (first) go(`/dich-vu/${first.slug}`);
            else if (results.articles[0]) go(`/cam-nang/${results.articles[0].slug}`);
            else if (results.treatments[0]) go(`/bang-gia?q=${encodeURIComponent(q)}`);
          }}
        >
          <label className="search__field">
            <span className="sr-only">Tìm kiếm</span>
            <input
              ref={inputRef}
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm kiếm ..."
              autoComplete="off"
            />
            <img src={icon.search} alt="" />
          </label>
          <a className="search__hotline" href={`tel:${site.hotlineRaw}`}>
            📞 hotline: {site.hotline}
          </a>
          <button type="button" className="search__close" onClick={closeSearch} aria-label="Đóng tìm kiếm">
            ×
          </button>
        </form>

        {!results && (
          <>
            <p className="search__hint">Gợi ý tìm kiếm (không cần gõ dấu):</p>
            <div className="search__chips">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" onClick={() => setQ(s)}>
                  {s}
                </button>
              ))}
            </div>
          </>
        )}

        {results && total === 0 && (
          <p className="search__empty">
            Không tìm thấy kết quả cho “{q}”. Hãy thử từ khóa khác hoặc gọi hotline {site.hotline} để được tư vấn.
          </p>
        )}

        {results && results.services.length > 0 && (
          <div className="search__group">
            <h3>Dịch vụ</h3>
            <ul className="search__results">
              {results.services.map((s) => (
                <li key={s.slug}>
                  <button type="button" className="search__result" onClick={() => go(`/dich-vu/${s.slug}`)}>
                    <img src={s.cardImage} alt="" />
                    <span>
                      <strong>
                        <Highlighted parts={highlight(s.name, q)} />
                      </strong>
                      <small>{s.shortDesc}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {results && results.treatments.length > 0 && (
          <div className="search__group">
            <h3>Liệu trình & bảng giá</h3>
            <ul className="search__results">
              {results.treatments.map((t) => (
                <li key={t.id}>
                  <button type="button" className="search__result" onClick={() => openBooking({ serviceId: t.id })}>
                    <img src={t.image} alt="" style={{ objectPosition: t.imagePos }} />
                    <span>
                      <strong>
                        <Highlighted parts={highlight(t.name, q)} />
                      </strong>
                      <small>{t.description}</small>
                    </span>
                    <span className="search__price">{formatPriceOrContact(t.price)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {results && results.articles.length > 0 && (
          <div className="search__group">
            <h3>Cẩm nang làm đẹp</h3>
            <ul className="search__results">
              {results.articles.map((a) => (
                <li key={a.slug}>
                  <button type="button" className="search__result" onClick={() => go(`/cam-nang/${a.slug}`)}>
                    <img src={a.image} alt="" style={{ objectPosition: a.imagePos }} />
                    <span>
                      <strong>
                        <Highlighted parts={highlight(a.title, q)} />
                      </strong>
                      <small>{a.excerpt}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
