import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { img } from '../assets';
import { ArticleCard } from '../components/cards';
import { Button } from '../components/ui';
import { useCatalog } from '../context/CatalogContext';
import { articleCategories } from '../data/articles';
import { useDocumentTitle } from '../hooks';
import { filterArticles, paginate } from '../lib/catalog';
import { PageHero } from './PageHero';
import './pages.css';

const PER_PAGE = 6;

export default function BlogPage() {
  useDocumentTitle('Cẩm nang làm đẹp');
  const { articles } = useCatalog();
  const [params, setParams] = useSearchParams();
  const cat = params.get('cat') ?? 'Tất cả';
  const q = params.get('q') ?? '';
  const page = Number(params.get('page') ?? 1);

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  const filtered = useMemo(() => filterArticles(articles, cat, q), [articles, cat, q]);
  const { items, pages, page: current } = paginate(filtered, page, PER_PAGE);

  return (
    <>
      <PageHero
        title="Cẩm nang làm đẹp"
        lead="Kiến thức chăm sóc sức khỏe và bí quyết cân bằng thân – tâm từ đội ngũ Osaka Spa."
        image={img.blogFeatured}
        crumbs={[{ label: 'Cẩm nang làm đẹp' }]}
      />
      <section className="page-section">
        <div className="container">
          <div className="toolbar">
            <div className="toolbar__group">
              {articleCategories.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`chip ${cat === c ? 'is-active' : ''}`}
                  onClick={() => set({ cat: c === 'Tất cả' ? null : c, page: null })}
                >
                  {c}
                </button>
              ))}
            </div>
            <input
              className="input"
              style={{ flex: '1 1 240px', maxWidth: 340 }}
              type="search"
              placeholder="Tìm bài viết..."
              aria-label="Tìm bài viết"
              value={q}
              onChange={(e) => set({ q: e.target.value || null, page: null })}
            />
          </div>
          <p className="result-count">{filtered.length} bài viết</p>
          {items.length === 0 ? (
            <div className="empty">
              <p>Không có bài viết phù hợp.</p>
              <Button variant="outline" arrow={false} onClick={() => setParams({}, { replace: true })}>
                Xem tất cả bài viết
              </Button>
            </div>
          ) : (
            <div className="blog-grid">
              {items.map((a) => (
                <ArticleCard key={a.slug} article={a} />
              ))}
            </div>
          )}
          {pages > 1 && (
            <nav className="pagination" aria-label="Phân trang">
              <button type="button" disabled={current <= 1} onClick={() => set({ page: String(current - 1) })} aria-label="Trang trước">
                ‹
              </button>
              {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
                <button key={p} type="button" className={p === current ? 'is-active' : ''} aria-current={p === current ? 'page' : undefined} onClick={() => set({ page: String(p) })}>
                  {p}
                </button>
              ))}
              <button type="button" disabled={current >= pages} onClick={() => set({ page: String(current + 1) })} aria-label="Trang sau">
                ›
              </button>
            </nav>
          )}
        </div>
      </section>
    </>
  );
}
