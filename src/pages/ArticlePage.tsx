import { useEffect, useMemo } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArticleRow } from '../components/cards';
import { Breadcrumbs, Button } from '../components/ui';
import { useCatalog } from '../context/CatalogContext';
import { useUI } from '../context/UIContext';
import { readingTime, relatedArticles } from '../data/articles';
import { useDocumentTitle } from '../hooks';
import { resolveMediaUrl } from '../lib/api';
import { formatDateVn } from '../lib/format';
import { sanitizeArticleHtml } from '../lib/sanitizeHtml';
import './pages.css';

export default function ArticlePage() {
  const { slug } = useParams();
  const { findArticle, articles, loadingCatalog } = useCatalog();
  const article = findArticle(slug);
  const { openBooking, toast } = useUI();

  const seoTitle = article?.metaTitle?.trim() || article?.title;
  useDocumentTitle(seoTitle ?? (loadingCatalog ? 'Đang tải bài viết...' : 'Không tìm thấy bài viết'));

  // Sync SEO meta description cleanly when reading an article
  const metaDesc = article?.metaDescription?.trim() || article?.excerpt || '';
  useEffect(() => {
    if (!metaDesc || typeof document === 'undefined') return;
    let el = document.querySelector('meta[name="description"]');
    const created = !el;
    const prev = el?.getAttribute('content') ?? '';
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute('name', 'description');
      document.head.appendChild(el);
    }
    el.setAttribute('content', metaDesc);
    return () => {
      if (created) el?.remove();
      else if (prev) el?.setAttribute('content', prev);
    };
  }, [metaDesc]);

  const cleanHtml = useMemo(
    () => (article?.contentHtml?.trim() ? sanitizeArticleHtml(article.contentHtml, resolveMediaUrl) : ''),
    [article?.contentHtml],
  );

  if (!article && loadingCatalog) return <div className="page-loading" aria-busy="true" />;
  if (!article) return <Navigate to="/404" replace />;

  const related = relatedArticles(article, 3, articles);
  const url = typeof window !== 'undefined' ? window.location.href : '';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast('Đã sao chép liên kết bài viết');
    } catch {
      toast('Không thể sao chép liên kết', 'error');
    }
  };

  return (
    <section className="page-section">
      <div className="container">
        <Breadcrumbs items={[{ label: 'Cẩm nang làm đẹp', to: '/cam-nang' }, { label: article.title }]} />
        <div className="article" style={{ marginTop: 20 }}>
          <article>
            <div className="article__cover">
              <img src={article.image} alt={article.title} style={{ objectPosition: article.imagePos }} />
            </div>
            <div className="article__meta">
              <Link className="tag tag--gold" to={`/cam-nang?cat=${encodeURIComponent(article.category)}`}>
                {article.category}
              </Link>
              <time dateTime={article.date}>{formatDateVn(article.date)}</time>
              <span>{readingTime(article)} phút đọc</span>
              <span>Bởi {article.author}</span>
            </div>
            <h1 className="display gold-text article__title">{article.title}</h1>
            {cleanHtml ? (
              <div
                className="article__body article__body--rich"
                dangerouslySetInnerHTML={{ __html: cleanHtml }}
              />
            ) : (
              <div className="article__body">
                {article.body.map((b, i) => {
                  if (b.type === 'h1') {
                    return (
                      <h1 key={i} className="display gold-text article__h1">
                        {b.text}
                      </h1>
                    );
                  }
                  if (b.type === 'h2') return <h2 key={i}>{b.text}</h2>;
                  if (b.type === 'h3') return <h3 key={i}>{b.text}</h3>;
                  if (b.type === 'quote') return <blockquote key={i}>{b.text}</blockquote>;
                  if (b.type === 'ul') {
                    return (
                      <ul key={i}>
                        {b.items.map((it, idx) => (
                          <li key={`${idx}-${it}`}>{it}</li>
                        ))}
                      </ul>
                    );
                  }
                  return <p key={i}>{b.text}</p>;
                })}
              </div>
            )}
            <div className="article__share">
              <span>Chia sẻ:</span>
              <a
                className="chip"
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}
                target="_blank"
                rel="noreferrer"
                style={{ display: 'inline-flex', alignItems: 'center' }}
              >
                Facebook
              </a>
              <button type="button" className="chip" onClick={copy}>
                Sao chép liên kết
              </button>
            </div>
          </article>
          <aside className="aside-box">
            <h3>Bài viết liên quan</h3>
            {related.map((a) => (
              <ArticleRow key={a.slug} article={a} />
            ))}
            <div className="aside-cta">
              <p>Trải nghiệm liệu trình chăm sóc chuyên sâu cùng đội ngũ kỹ thuật viên Osaka Spa.</p>
              <Button onClick={() => openBooking()}>Đặt lịch ngay</Button>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
