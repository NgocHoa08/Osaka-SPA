import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { img } from '../../assets';
import {
  articleCategories,
  articleCategoryOptions,
  slugifyVietnamese,
  type Article,
  type ArticleCategory,
} from '../../data/articles';
import { api, ApiError } from '../../lib/api';
import { formatDateVn, toIsoDate } from '../../lib/format';
import { blocksToHtml, countArticleHeadings, stripHtmlToText } from '../../lib/sanitizeHtml';
import { MediaPicker } from './MediaLibrary';
import { RichTextEditor } from './RichTextEditor';

interface EditorState {
  mode: 'create' | 'edit';
  originalSlug?: string;
  category: '' | ArticleCategory;
  title: string;
  image: string;
  excerpt: string;
  contentHtml: string;
  isActive: boolean;
  showOnHome: boolean;
  slug: string;
  slugTouched: boolean;
  metaTitle: string;
  metaDescription: string;
  date: string;
  author: string;
}

interface ArticleManagerProps {
  articles: Article[];
  loading: boolean;
  defaultAuthor: string;
  onRefresh: () => Promise<void>;
  onAuthError: (err: unknown) => boolean;
  toast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  createSignal?: number;
  listSignal?: number;
}

export function ArticleManager({
  articles,
  loading,
  defaultAuthor,
  onRefresh,
  onAuthError,
  toast,
  createSignal = 0,
  listSignal = 0,
}: ArticleManagerProps) {
  const [catFilter, setCatFilter] = useState<string>('Tất cả');
  const [searchQ, setSearchQ] = useState('');
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [saving, setSaving] = useState(false);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const filteredArticles = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return articles.filter((a) => {
      if (catFilter !== 'Tất cả' && a.category !== catFilter) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q) ||
        a.excerpt.toLowerCase().includes(q) ||
        a.author.toLowerCase().includes(q)
      );
    });
  }, [articles, catFilter, searchQ]);

  const openCreate = () => {
    setErrorMsg('');
    setEditor({
      mode: 'create',
      category: '',
      title: '',
      image: '',
      excerpt: '',
      contentHtml: '',
      isActive: true,
      showOnHome: false,
      slug: '',
      slugTouched: false,
      metaTitle: '',
      metaDescription: '',
      date: toIsoDate(new Date()),
      author: defaultAuthor || 'Osaka Spa',
    });
  };

  useEffect(() => {
    if (createSignal > 0) {
      openCreate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createSignal]);

  useEffect(() => {
    if (listSignal > 0) {
      setEditor(null);
    }
  }, [listSignal]);

  const openEdit = (article: Article) => {
    setErrorMsg('');
    const initialHtml = article.contentHtml?.trim()
      ? article.contentHtml
      : blocksToHtml(article.body);
    setEditor({
      mode: 'edit',
      originalSlug: article.slug,
      category: article.category,
      title: article.title,
      image: article.image,
      excerpt: article.excerpt,
      contentHtml: initialHtml,
      isActive: article.isActive ?? true,
      showOnHome: article.showOnHome ?? true,
      slug: article.slug,
      slugTouched: true,
      metaTitle: article.metaTitle ?? '',
      metaDescription: article.metaDescription ?? '',
      date: article.date,
      author: article.author,
    });
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editor) return;
    setErrorMsg('');

    if (!editor.category) {
      setErrorMsg('Vui lòng chọn danh mục bài viết.');
      return;
    }
    if (editor.title.trim().length < 4) {
      setErrorMsg('Tiêu đề bài viết cần ít nhất 4 ký tự.');
      return;
    }
    const plain = stripHtmlToText(editor.contentHtml);
    const hasMedia = /<\s*(img|iframe)\b/i.test(editor.contentHtml);
    if (!plain && !hasMedia) {
      setErrorMsg('Vui lòng nhập nội dung bài viết.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        slug: editor.slug.trim() ? slugifyVietnamese(editor.slug.trim()) : undefined,
        title: editor.title.trim(),
        excerpt: editor.excerpt.trim() || undefined,
        image: editor.image.trim() || img.blogFeatured,
        category: editor.category,
        date: editor.date,
        author: editor.author.trim() || 'Osaka Spa',
        body: [],
        contentHtml: editor.contentHtml,
        isActive: editor.isActive,
        showOnHome: editor.showOnHome,
        metaTitle: editor.metaTitle.trim() || null,
        metaDescription: editor.metaDescription.trim() || null,
      };

      if (editor.mode === 'create') {
        const created = await api.adminCreateArticle(payload);
        toast(`Đã thêm bài viết "${created.title}"!`);
      } else if (editor.originalSlug) {
        const updated = await api.adminUpdateArticle(editor.originalSlug, payload);
        toast(`Đã cập nhật bài viết "${updated.title}"!`);
      }

      await onRefresh();
      setEditor(null);
    } catch (err) {
      if (!onAuthError(err)) {
        setErrorMsg(err instanceof ApiError ? err.message : 'Không thể lưu bài viết.');
      }
    } finally {
      setSaving(false);
    }
  };

  const onToggleFlag = async (article: Article, field: 'isActive' | 'showOnHome') => {
    const key = `${article.slug}:${field}`;
    const nextVal = !(article[field] ?? true);
    setTogglingKey(key);
    try {
      await api.adminPatchArticleFlags(article.slug, { [field]: nextVal });
      toast(
        field === 'isActive'
          ? nextVal
            ? `Đã bật hiển thị bài "${article.title}"`
            : `Đã ẩn bài "${article.title}" khỏi website`
          : nextVal
            ? `Đã ghim bài "${article.title}" ra trang chủ`
            : `Đã bỏ ghim bài "${article.title}" khỏi trang chủ`,
      );
      await onRefresh();
    } catch (err) {
      if (!onAuthError(err)) {
        toast(err instanceof ApiError ? err.message : 'Không thể cập nhật trạng thái bài viết.', 'error');
      }
    } finally {
      setTogglingKey(null);
    }
  };

  const onDelete = async (article: Article) => {
    if (!window.confirm(`Xóa vĩnh viễn bài viết "${article.title}" khỏi Cẩm nang?`)) return;
    try {
      const res = await api.adminDeleteArticle(article.slug);
      toast(res.message);
      await onRefresh();
    } catch (err) {
      if (!onAuthError(err)) {
        toast(err instanceof ApiError ? err.message : 'Không thể xóa bài viết.', 'error');
      }
    }
  };

  // ================= SIMPLE HORIZONTAL EDITOR VIEW =================
  if (editor) {
    return (
      <div className="art-editor art-editor--simple">
        {/* Centered Header Banner */}
        <div className="art-form-banner">
          <h1>{editor.mode === 'create' ? 'THÊM MỚI BÀI VIẾT' : 'CHỈNH SỬA BÀI VIẾT'}</h1>
        </div>

        {/* Top Back Button */}
        <div className="art-form-topbar">
          <button
            type="button"
            className="art-form-list-btn"
            onClick={() => setEditor(null)}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <line x1="8" y1="6" x2="21" y2="6" />
              <line x1="8" y1="12" x2="21" y2="12" />
              <line x1="8" y1="18" x2="21" y2="18" />
              <circle cx="4" cy="6" r="1.2" fill="currentColor" stroke="none" />
              <circle cx="4" cy="12" r="1.2" fill="currentColor" stroke="none" />
              <circle cx="4" cy="18" r="1.2" fill="currentColor" stroke="none" />
            </svg>
            <span>Danh sách bài viết</span>
          </button>

          {editor.mode === 'edit' && editor.originalSlug && (
            <a
              href={`/cam-nang/${editor.originalSlug}`}
              target="_blank"
              rel="noreferrer"
              className="btn btn--outline"
            >
              Xem bài trên web ↗
            </a>
          )}
        </div>

        {/* Clean Horizontal Label–Control Form */}
        <form onSubmit={onSubmit} className="art-form-card" noValidate>
          {/* 1. Danh mục bài viết */}
          <div className="art-form-row">
            <label htmlFor="art-category" className="art-form-label">
              Danh mục bài viết
            </label>
            <div className="art-form-control">
              <select
                id="art-category"
                className="art-form-input"
                value={editor.category}
                onChange={(e) =>
                  setEditor((prev) =>
                    prev ? { ...prev, category: e.target.value as '' | ArticleCategory } : prev,
                  )
                }
                required
              >
                <option value="">Chọn danh mục bài viết</option>
                {articleCategoryOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 2. Tiêu đề */}
          <div className="art-form-row">
            <label htmlFor="art-title" className="art-form-label">
              Tiêu đề
            </label>
            <div className="art-form-control">
              <input
                id="art-title"
                className="art-form-input"
                placeholder="Nhập tiêu đề bài viết..."
                value={editor.title}
                onChange={(e) => {
                  const title = e.target.value;
                  setEditor((prev) =>
                    prev
                      ? {
                          ...prev,
                          title,
                          slug:
                            prev.mode === 'create' && !prev.slugTouched
                              ? slugifyVietnamese(title)
                              : prev.slug,
                        }
                      : prev,
                  );
                }}
                required
              />
            </div>
          </div>

          {/* 3. Ảnh đại diện */}
          <div className="art-form-row art-form-row--top">
            <span className="art-form-label">Ảnh đại diện</span>
            <div className="art-form-control">
              <MediaPicker
                theme="light"
                defaultFolder="articles"
                uploadFolder="articles"
                allowEmpty
                value={editor.image}
                onChange={(url) =>
                  setEditor((prev) => (prev ? { ...prev, image: url } : prev))
                }
                onAuthError={onAuthError}
                toast={toast}
              />
              <p className="art-form-img-note">Chấp nhận ảnh jpg, png, gif, jpeg, webp &lt; 5MB</p>
            </div>
          </div>

          {/* 4. Trích dẫn ngắn */}
          <div className="art-form-row art-form-row--top">
            <label htmlFor="art-excerpt" className="art-form-label">
              Trích dẫn ngắn
            </label>
            <div className="art-form-control">
              <textarea
                id="art-excerpt"
                className="art-form-textarea art-form-textarea--excerpt"
                rows={3}
                maxLength={240}
                placeholder="Mô tả ngắn gọn 2–3 dòng hiển thị ngoài danh sách Cẩm nang (bỏ trống sẽ tự động trích từ nội dung)..."
                value={editor.excerpt}
                onChange={(e) =>
                  setEditor((prev) => (prev ? { ...prev, excerpt: e.target.value } : prev))
                }
              />
              <small className="art-form-counter">
                {editor.excerpt.length}/240 ký tự · Hiển thị tối đa 2–3 dòng ngoài danh sách bài viết
              </small>
            </div>
          </div>

          {/* 5. Nội dung (CKEditor-style WYSIWYG + Mã HTML + Media Library) */}
          <div className="art-form-row art-form-row--top">
            <span className="art-form-label">Nội dung</span>
            <div className="art-form-control">
              <RichTextEditor
                value={editor.contentHtml}
                onChange={(html) =>
                  setEditor((prev) => (prev ? { ...prev, contentHtml: html } : prev))
                }
                previewTitle={editor.title}
                previewCover={editor.image || img.blogFeatured}
                previewCategory={editor.category || 'Cẩm nang làm đẹp'}
                onAuthError={onAuthError}
                toast={toast}
              />
            </div>
          </div>

          {/* 6. Hoạt động */}
          <div className="art-form-row">
            <label htmlFor="art-active" className="art-form-label">
              Hoạt động
            </label>
            <div className="art-form-control art-form-checkline">
              <input
                id="art-active"
                type="checkbox"
                className="art-form-checkbox"
                checked={editor.isActive}
                onChange={(e) =>
                  setEditor((prev) => (prev ? { ...prev, isActive: e.target.checked } : prev))
                }
              />
              <label htmlFor="art-active" className="art-form-checkhint">
                Hiển thị bài viết công khai trên website
              </label>
            </div>
          </div>

          {/* 7. Hiện trang chủ */}
          <div className="art-form-row">
            <label htmlFor="art-home" className="art-form-label">
              Hiện trang chủ
            </label>
            <div className="art-form-control art-form-checkline">
              <input
                id="art-home"
                type="checkbox"
                className="art-form-checkbox"
                checked={editor.showOnHome}
                onChange={(e) =>
                  setEditor((prev) => (prev ? { ...prev, showOnHome: e.target.checked } : prev))
                }
              />
              <label htmlFor="art-home" className="art-form-checkhint">
                Ưu tiên hiển thị ở mục Cẩm nang làm đẹp ngoài trang chủ
              </label>
            </div>
          </div>

          {/* 8. Url */}
          <div className="art-form-row">
            <label htmlFor="art-url" className="art-form-label">
              Url
            </label>
            <div className="art-form-control">
              <div className="art-url-group">
                <span className="art-url-prefix">/cam-nang/</span>
                <input
                  id="art-url"
                  className="art-form-input art-url-input"
                  placeholder="tu-dong-tao-tu-tieu-de"
                  value={editor.slug}
                  onChange={(e) =>
                    setEditor((prev) =>
                      prev ? { ...prev, slug: e.target.value, slugTouched: true } : prev,
                    )
                  }
                />
              </div>
            </div>
          </div>

          {/* 9. Thẻ tiêu đề (Meta Title) */}
          <div className="art-form-row">
            <label htmlFor="art-meta-title" className="art-form-label">
              Thẻ tiêu đề
            </label>
            <div className="art-form-control">
              <input
                id="art-meta-title"
                className="art-form-input"
                maxLength={250}
                placeholder="Tiêu đề SEO hiển thị trên Google (bỏ trống sẽ dùng Tiêu đề bài viết)"
                value={editor.metaTitle}
                onChange={(e) =>
                  setEditor((prev) => (prev ? { ...prev, metaTitle: e.target.value } : prev))
                }
              />
              {editor.metaTitle.length > 0 && (
                <small className="art-form-counter">{editor.metaTitle.length}/70 ký tự khuyến nghị SEO</small>
              )}
            </div>
          </div>

          {/* 10. Thẻ mô tả (Meta Description) */}
          <div className="art-form-row art-form-row--top">
            <label htmlFor="art-meta-desc" className="art-form-label">
              Thẻ mô tả
            </label>
            <div className="art-form-control">
              <textarea
                id="art-meta-desc"
                className="art-form-textarea"
                rows={4}
                maxLength={500}
                placeholder="Mô tả SEO hiển thị dưới kết quả tìm kiếm Google..."
                value={editor.metaDescription}
                onChange={(e) =>
                  setEditor((prev) => (prev ? { ...prev, metaDescription: e.target.value } : prev))
                }
              />
              {editor.metaDescription.length > 0 && (
                <small className="art-form-counter">
                  {editor.metaDescription.length}/160 ký tự khuyến nghị SEO
                </small>
              )}
            </div>
          </div>

          {errorMsg && (
            <div className="art-form-row">
              <span className="art-form-label" />
              <div className="art-form-control">
                <p className="art-form-error" role="alert">
                  {errorMsg}
                </p>
              </div>
            </div>
          )}

          {/* Submit Row */}
          <div className="art-form-row art-form-row--submit">
            <span className="art-form-label" />
            <div className="art-form-control art-form-actions">
              <button type="submit" className="art-form-submit" disabled={saving}>
                {saving
                  ? 'Đang lưu...'
                  : editor.mode === 'create'
                    ? 'Thêm mới'
                    : 'Cập nhật'}
              </button>
              <button
                type="button"
                className="btn btn--outline"
                onClick={() => setEditor(null)}
                disabled={saving}
              >
                Hủy bỏ
              </button>
            </div>
          </div>
        </form>
      </div>
    );
  }

  // ================= ARTICLE LIST VIEW =================
  return (
    <div className="art-manager">
      <div className="admin-config__head">
        <div>
          <h2 className="display gold-text section-title" style={{ fontSize: 30 }}>
            Danh sách bài viết Cẩm nang
          </h2>
          <p className="admin-head__sub">
            Quản lý bài viết, bật/tắt hiển thị ngoài website &amp; trang chủ, soạn thảo trực quan với đầy đủ định dạng và SEO.
          </p>
        </div>
        <button type="button" className="art-form-submit" onClick={openCreate}>
          + Thêm mới bài viết
        </button>
      </div>

      <div className="toolbar">
        <div className="branch-chips" style={{ marginBottom: 0 }}>
          {articleCategories.map((c) => (
            <button
              key={c}
              type="button"
              className={`branch-chip ${catFilter === c ? 'is-active' : ''}`}
              onClick={() => setCatFilter(c)}
            >
              {c}
            </button>
          ))}
        </div>
        <input
          className="input"
          placeholder="Tìm tiêu đề, đường dẫn url..."
          value={searchQ}
          onChange={(e) => setSearchQ(e.target.value)}
          aria-label="Tìm bài viết cẩm nang"
        />
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Bài viết</th>
              <th>Danh mục</th>
              <th style={{ textAlign: 'center' }}>Hoạt động</th>
              <th style={{ textAlign: 'center' }}>Trang chủ</th>
              <th>Ngày đăng</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {filteredArticles.length === 0 && (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: 28 }}>
                  {loading ? 'Đang tải danh sách bài viết...' : 'Chưa có bài viết nào phù hợp.'}
                </td>
              </tr>
            )}
            {filteredArticles.map((a) => {
              const isActive = a.isActive ?? true;
              const showOnHome = a.showOnHome ?? true;
              const st = countArticleHeadings(a);
              return (
                <tr key={a.slug} className={!isActive ? 'art-row--inactive' : ''}>
                  <td>
                    <div className="art-row-cell">
                      <img src={a.image} alt="" className="art-row-thumb" />
                      <div>
                        <strong>{a.title}</strong>
                        <br />
                        <small style={{ opacity: 0.72 }}>
                          /cam-nang/{a.slug}
                          {(st.h1 > 0 || st.h2 > 0) && ` · H1:${st.h1 + 1} H2:${st.h2}`}
                          {a.metaTitle ? ' · SEO' : ''}
                        </small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="role-pill role-pill--branch">{a.category}</span>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      className="art-form-checkbox"
                      checked={isActive}
                      disabled={togglingKey === `${a.slug}:isActive`}
                      aria-label={`Hoạt động: ${a.title}`}
                      onChange={() => void onToggleFlag(a, 'isActive')}
                    />
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      className="art-form-checkbox"
                      checked={showOnHome}
                      disabled={togglingKey === `${a.slug}:showOnHome`}
                      aria-label={`Hiện trang chủ: ${a.title}`}
                      onChange={() => void onToggleFlag(a, 'showOnHome')}
                    />
                  </td>
                  <td>
                    {formatDateVn(a.date)}
                    <br />
                    <small style={{ opacity: 0.72 }}>{a.author}</small>
                  </td>
                  <td>
                    <div className="table-actions">
                      <button type="button" className="btn btn--gold" onClick={() => openEdit(a)}>
                        Sửa bài
                      </button>
                      {isActive && (
                        <a
                          href={`/cam-nang/${a.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn--outline"
                        >
                          Xem
                        </a>
                      )}
                      <button type="button" className="btn btn--outline" onClick={() => onDelete(a)}>
                        Xóa
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
