import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { icon } from '../../assets';
import { useCatalog } from '../../context/CatalogContext';
import { useUI } from '../../context/UIContext';
import { useBodyLock } from '../../hooks';
import { api, type SearchResponse } from '../../lib/api';
import { resolveTreatmentGender, searchCatalogLocal, treatmentGenderLabel } from '../../lib/catalog';
import { formatPriceOrContact } from '../../lib/format';
import { detectQueryGender, highlight } from '../../lib/text';
import { Highlighted } from '../ui';
import './layout.css';

const SUGGESTIONS = ['Massage cổ vai gáy', 'Gội đầu dưỡng sinh', 'Dành cho Nam', 'Dành cho Nữ', 'Chăm sóc da mặt', 'Massage chân'];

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

    const localFallback = () =>
      searchCatalogLocal(trimmed, {
        services: activeServices,
        treatments: activeTreatments,
        articles,
      });

    // Show immediate accurate local results while backend query finishes (and guard against older API responses).
    setResults(localFallback());

    const ac = new AbortController();
    const timer = window.setTimeout(() => {
      api
        .search(trimmed, ac.signal)
        .then((res) => {
          const intent = detectQueryGender(trimmed);
          const filteredTreatments = intent.gender
            ? res.treatments
                .filter((t) => {
                  const g = resolveTreatmentGender(t);
                  return g === null || g === intent.gender;
                })
                .sort(
                  (a, b) =>
                    Number(resolveTreatmentGender(b) === intent.gender) -
                    Number(resolveTreatmentGender(a) === intent.gender),
                )
            : res.treatments;
          const filteredServices =
            intent.gender === 'nam'
              ? res.services.filter((s) => s.slug !== 'cham-soc-sac-dep')
              : res.services;

          // If backend returned empty on a valid gender/local match (e.g. during rolling deploy), keep local results.
          const remoteCount = filteredServices.length + filteredTreatments.length + res.articles.length;
          if (remoteCount === 0) {
            setResults(localFallback());
          } else {
            setResults({
              services: intent.gender && !intent.cleanedQuery ? [] : filteredServices,
              treatments: filteredTreatments,
              articles: intent.gender && !intent.cleanedQuery ? [] : res.articles,
            });
          }
        })
        .catch((err) => {
          if ((err as Error).name === 'AbortError') return;
          setResults(localFallback());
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
            else if (results.treatments[0]) {
              const intent = detectQueryGender(q);
              const sp = new URLSearchParams();
              if (intent.gender) sp.set('gender', intent.gender);
              if (intent.cleanedQuery) sp.set('q', intent.cleanedQuery);
              else if (!intent.gender && q.trim()) sp.set('q', q.trim());
              go(`/bang-gia${sp.toString() ? `?${sp.toString()}` : ''}`);
            } else if (results.articles[0]) go(`/cam-nang/${results.articles[0].slug}`);
          }}
        >
          <label className="search__field">
            <span className="sr-only">Tìm kiếm</span>
            <input
              ref={inputRef}
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm dịch vụ, liệu trình (VD: dành cho nam, gội đầu, cổ vai gáy)..."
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
            <h3>Liệu trình &amp; bảng giá</h3>
            <ul className="search__results">
              {results.treatments.map((t) => {
                const effGender = resolveTreatmentGender(t);
                return (
                  <li key={t.id}>
                    <button type="button" className="search__result" onClick={() => openBooking({ serviceId: t.id })}>
                      <img src={t.image} alt="" style={{ objectPosition: t.imagePos }} />
                      <span className="search__result-body">
                        <strong className="search__title-row">
                          <span>
                            <Highlighted parts={highlight(t.name, q)} />
                          </span>
                          <span className={`search__tag ${effGender ? `search__tag--${effGender}` : ''}`}>
                            {treatmentGenderLabel(effGender)}
                          </span>
                        </strong>
                        <small>{t.description}</small>
                      </span>
                      <span className="search__price">{formatPriceOrContact(t.price)}</span>
                    </button>
                  </li>
                );
              })}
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
