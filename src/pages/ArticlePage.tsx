import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArticleRow } from '../components/cards';
import { Breadcrumbs, Button } from '../components/ui';
import { useCatalog } from '../context/CatalogContext';
import { useUI } from '../context/UIContext';
import { readingTime, relatedArticles } from '../data/articles';
import { useDocumentTitle } from '../hooks';
import { resolveMediaUrl } from '../lib/api';
import { formatDateVn } from '../lib/format';
import { buildBlocksToc, extractArticleToc, sanitizeArticleHtml } from '../lib/sanitizeHtml';
import './pages.css';

export default function ArticlePage() {
  const { slug } = useParams();
  const { findArticle, articles, loadingCatalog } = useCatalog();
  const article = findArticle(slug);
  const { openBooking, toast } = useUI();

  const [tocOpen, setTocOpen] = useState(true);
  const [activeTocId, setActiveTocId] = useState<string>('');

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

  const { enrichedHtml, tocItems, blockIds } = useMemo(() => {
    if (!article) {
      return { enrichedHtml: '', tocItems: [], blockIds: {} as Record<number, string> };
    }
    if (article.contentHtml?.trim()) {
      const sanitized = sanitizeArticleHtml(article.contentHtml, resolveMediaUrl);
      const { html, items } = extractArticleToc(sanitized);
      return { enrichedHtml: html, tocItems: items, blockIds: {} as Record<number, string> };
    }
    const { items, idByIndex } = buildBlocksToc(article.body);
    return { enrichedHtml: '', tocItems: items, blockIds: idByIndex };
  }, [article]);

  // Reset TOC open state and highlight active heading on scroll
  useEffect(() => {
    setTocOpen(true);
    setActiveTocId(tocItems[0]?.id ?? '');
    if (!tocItems.length || typeof IntersectionObserver === 'undefined') return;

    const elements = tocItems
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveTocId(visible[0].target.id);
        }
      },
      { rootMargin: '-96px 0px -65% 0px', threshold: 0.1 },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [tocItems, article?.slug]);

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

  const scrollToHeading = (id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    setActiveTocId(id);
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (typeof window !== 'undefined' && window.history?.replaceState) {
      window.history.replaceState(null, '', `#${id}`);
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

            {/* Table of Contents (Mục lục bài viết) */}
            {tocItems.length > 0 && (
              <nav className="article-toc" aria-label="Mục lục bài viết">
                <div className="article-toc__head">
                  <div className="article-toc__title">
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
                      <line x1="8" y1="6" x2="21" y2="6" />
                      <line x1="8" y1="12" x2="21" y2="12" />
                      <line x1="8" y1="18" x2="21" y2="18" />
                      <circle cx="4" cy="6" r="1.3" fill="currentColor" stroke="none" />
                      <circle cx="4" cy="12" r="1.3" fill="currentColor" stroke="none" />
                      <circle cx="4" cy="18" r="1.3" fill="currentColor" stroke="none" />
                    </svg>
                    <span>Mục lục bài viết</span>
                    <span className="article-toc__count">{tocItems.length} mục</span>
                  </div>
                  <button
                    type="button"
                    className="article-toc__toggle"
                    aria-expanded={tocOpen}
                    onClick={() => setTocOpen((v) => !v)}
                  >
                    {tocOpen ? 'Thu gọn' : 'Mở rộng'}
                  </button>
                </div>

                {tocOpen && (
                  <ol className="article-toc__list">
                    {tocItems.map((item) => (
                      <li key={item.id} className={`article-toc__item article-toc__item--d${item.depth}`}>
                        <a
                          href={`#${item.id}`}
                          className={`article-toc__link ${activeTocId === item.id ? 'is-active' : ''}`}
                          onClick={(e) => {
                            e.preventDefault();
                            scrollToHeading(item.id);
                          }}
                        >
                          {!item.hasManualPrefix && <span className="article-toc__num">{item.number}.</span>}
                          <span>{item.text}</span>
                        </a>
                      </li>
                    ))}
                  </ol>
                )}
              </nav>
            )}

            {enrichedHtml ? (
              <div
                className="article__body article__body--rich"
                dangerouslySetInnerHTML={{ __html: enrichedHtml }}
              />
            ) : (
              <div className="article__body">
                {article.body.map((b, i) => {
                  if (b.type === 'h1') {
                    return (
                      <h1 key={i} id={blockIds[i]} className="display gold-text article__h1">
                        {b.text}
                      </h1>
                    );
                  }
                  if (b.type === 'h2') return <h2 key={i} id={blockIds[i]}>{b.text}</h2>;
                  if (b.type === 'h3') return <h3 key={i} id={blockIds[i]}>{b.text}</h3>;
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
