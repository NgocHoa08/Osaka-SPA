import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../components/ui';
import { useCatalog } from '../context/CatalogContext';
import { useUI } from '../context/UIContext';
import { useDocumentTitle } from '../hooks';
import {
  filterTreatments,
  resolveTreatmentGender,
  treatmentGenderLabel,
  type GenderFilter,
  type SortKey,
} from '../lib/catalog';
import { formatPriceOrContact } from '../lib/format';
import { PageHero } from './PageHero';
import './pages.css';

export default function PricePage() {
  useDocumentTitle('Bảng giá');
  const { openBooking } = useUI();
  const { activeServices, activeTreatments, siteConfig } = useCatalog();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'all';
  const q = params.get('q') ?? '';
  const gender = (params.get('gender') as GenderFilter) ?? 'all';
  const sort = (params.get('sort') as SortKey) ?? 'popular';

  const update = (key: string, value: string, def: string) => {
    const next = new URLSearchParams(params);
    if (value === def || !value) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const effectiveTab = tab !== 'all' && !activeServices.some((s) => s.slug === tab) ? 'all' : tab;
  const list = useMemo(
    () => filterTreatments(activeTreatments, { tab: effectiveTab, q, gender, sort }),
    [activeTreatments, effectiveTab, q, gender, sort],
  );

  return (
    <>
      <PageHero
        title="Bảng giá dịch vụ"
        lead="Giá niêm yết minh bạch cho từng liệu trình. Nhóm từ 2 người giảm 5%, từ 4 người giảm 10%."
        image={siteConfig.pageBanners.pricing}
        crumbs={[{ label: 'Bảng giá' }]}
      />
      <section className="page-section">
        <div className="container">
          <div className="toolbar">
            <div className="toolbar__group" role="tablist" aria-label="Danh mục">
              <button type="button" role="tab" aria-selected={effectiveTab === 'all'} className={`chip ${effectiveTab === 'all' ? 'is-active' : ''}`} onClick={() => update('tab', 'all', 'all')}>
                Tất cả
              </button>
              {activeServices.map((s) => (
                <button
                  key={s.slug}
                  type="button"
                  role="tab"
                  aria-selected={effectiveTab === s.slug}
                  className={`chip ${effectiveTab === s.slug ? 'is-active' : ''}`}
                  onClick={() => update('tab', s.slug, 'all')}
                >
                  {s.tabLabel}
                </button>
              ))}
            </div>
          </div>
          <div className="toolbar">
            <input
              className="input"
              style={{ flex: '1 1 260px', maxWidth: 420 }}
              type="search"
              placeholder="Tìm liệu trình (VD: massage chan)..."
              aria-label="Tìm liệu trình"
              value={q}
              onChange={(e) => update('q', e.target.value, '')}
            />
            <div className="toolbar__group">
              <select className="select" aria-label="Lọc theo giới tính" value={gender} onChange={(e) => update('gender', e.target.value, 'all')}>
                <option value="all">Tất cả (Nam &amp; Nữ)</option>
                <option value="nu">Dành cho Nữ</option>
                <option value="nam">Dành cho Nam</option>
              </select>
              <select className="select" aria-label="Sắp xếp" value={sort} onChange={(e) => update('sort', e.target.value, 'popular')} disabled={!!q.trim()}>
                <option value="popular">Phổ biến nhất</option>
                <option value="price-asc">Giá: thấp → cao</option>
                <option value="price-desc">Giá: cao → thấp</option>
                <option value="duration">Thời lượng ngắn nhất</option>
              </select>
            </div>
          </div>

          <p className="result-count" aria-live="polite">
            {list.length} liệu trình{q.trim() ? ` phù hợp với “${q}”` : ''}
          </p>

          {list.length === 0 ? (
            <div className="empty">
              <p>Không tìm thấy liệu trình phù hợp.</p>
              <Button arrow={false} variant="outline" onClick={() => setParams({}, { replace: true })}>
                Xóa bộ lọc
              </Button>
            </div>
          ) : (
            <ul className="price-list">
              {list.map((t) => (
                <li key={t.id} className="price-row">
                  <img src={t.image} alt="" loading="lazy" style={{ objectPosition: t.imagePos }} />
                  <div>
                    <h3>{t.name}</h3>
                    <p>{t.description}</p>
                    <div className="price-row__meta">
                      <span className="tag">{activeServices.find((s) => s.slug === t.categoryId)?.name}</span>
                      <span className="tag">{t.duration} phút</span>
                      <span className="tag">{treatmentGenderLabel(resolveTreatmentGender(t))}</span>
                      {t.popular && <span className="tag tag--gold">Phổ biến</span>}
                    </div>
                  </div>
                  <span className="price-row__price">{formatPriceOrContact(t.price)}</span>
                  <Button onClick={() => openBooking({ serviceId: t.id })}>Đặt lịch</Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
