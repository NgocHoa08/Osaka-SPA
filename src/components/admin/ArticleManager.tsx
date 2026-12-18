import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { img } from '../../assets';
import { Button } from '../ui';
import {
  articleCategories,
  articleCategoryOptions,
  readingTime,
  slugifyVietnamese,
  type Article,
  type ArticleCategory,
  type Block,
} from '../../data/articles';
import { api, ApiError } from '../../lib/api';
import { formatDateVn, toIsoDate } from '../../lib/format';

type BlockKind = Block['type'];

interface EditorBlock {
  uid: string;
  type: BlockKind;
  text: string;
}

interface EditorState {
  mode: 'create' | 'edit';
  originalSlug?: string;
  title: string;
  slug: string;
  slugTouched: boolean;
  category: ArticleCategory;
  date: string;
  author: string;
  excerpt: string;
  image: string;
  blocks: EditorBlock[];
}

const COVER_PRESETS: { label: string; url: string }[] = [
  { label: 'Massage chân', url: img.blogFeatured },
  { label: 'Chăm sóc da 1', url: img.blog1 },
  { label: 'Chăm sóc da 2', url: img.blog2 },
  { label: 'Thư giãn spa', url: img.blog3 },
  { label: 'Gội đầu dưỡng sinh', url: img.svcHeadSpa },
  { label: 'Massage body', url: img.svcBodyMassage },
  { label: 'Massage trị liệu', url: img.svcTherapy },
  { label: 'Chăm sóc da mặt', url: img.svcFacial },
  { label: 'Cổ vai gáy', url: img.treatNeckMale },
  { label: 'Không gian spa', url: img.branchNghiaTan },
];

const BLOCK_TYPES: { type: BlockKind; short: string; label: string; placeholder: string }[] = [
  { type: 'h1', short: 'H1', label: 'Heading 1', placeholder: 'Nhập tiêu đề lớn Heading 1...' },
  { type: 'h2', short: 'H2', label: 'Heading 2', placeholder: 'Nhập tiêu đề mục Heading 2...' },
  { type: 'h3', short: 'H3', label: 'Heading 3', placeholder: 'Nhập tiêu đề phụ Heading 3...' },
  { type: 'p', short: 'Đoạn văn', label: 'Đoạn văn', placeholder: 'Nhập nội dung đoạn văn...' },
  { type: 'ul', short: 'Danh sách', label: 'Danh sách', placeholder: 'Mỗi dòng là một ý gạch đầu dòng...' },
  { type: 'quote', short: 'Trích dẫn', label: 'Trích dẫn', placeholder: 'Nhập câu trích dẫn nổi bật...' },
];

let uidCounter = 1;
const nextUid = () => `blk-${Date.now()}-${uidCounter++}`;

function toEditorBlocks(body: Block[]): EditorBlock[] {
  if (!body.length) {
    return [
      { uid: nextUid(), type: 'h1', text: '' },
      { uid: nextUid(), type: 'p', text: '' },
    ];
  }
  return body.map((b) => ({
    uid: nextUid(),
    type: b.type,
    text: b.type === 'ul' ? b.items.join('\n') : b.text,
  }));
}

function toPayloadBlocks(blocks: EditorBlock[]): Block[] {
  const out: Block[] = [];
  for (const b of blocks) {
    if (b.type === 'ul') {
      const items = b.text
        .split('\n')
        .map((line) => line.replace(/^[-•*]\s*/, '').trim())
        .filter(Boolean);
      if (items.length) out.push({ type: 'ul', items });
    } else {
      const text = b.text.trim();
      if (text) out.push({ type: b.type, text });
    }
  }
  return out;
}

function headingStats(body: Block[]) {
  let h1 = 0;
  let h2 = 0;
  let h3 = 0;
  for (const b of body) {
    if (b.type === 'h1') h1++;
    else if (b.type === 'h2') h2++;
    else if (b.type === 'h3') h3++;
  }
  return { h1, h2, h3 };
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
  const [viewMode, setViewMode] = useState<'split' | 'edit' | 'preview'>('split');
  const [saving, setSaving] = useState(false);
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
    setViewMode('split');
    setEditor({
      mode: 'create',
      title: '',
      slug: '',
      slugTouched: false,
      category: 'Chăm sóc da',
      date: toIsoDate(new Date()),
      author: defaultAuthor || 'Osaka Spa',
      excerpt: '',
      image: img.blogFeatured,
      blocks: [
        { uid: nextUid(), type: 'p', text: '' },
        { uid: nextUid(), type: 'h1', text: '' },
        { uid: nextUid(), type: 'h2', text: '' },
        { uid: nextUid(), type: 'p', text: '' },
      ],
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
    setViewMode('split');
    setEditor({
      mode: 'edit',
      originalSlug: article.slug,
      title: article.title,
      slug: article.slug,
      slugTouched: true,
      category: article.category,
      date: article.date,
      author: article.author,
      excerpt: article.excerpt,
      image: article.image,
      blocks: toEditorBlocks(article.body),
    });
  };

  const addBlock = (type: BlockKind, afterIndex?: number) => {
    setEditor((prev) => {
      if (!prev) return prev;
      const item: EditorBlock = { uid: nextUid(), type, text: '' };
      const blocks = [...prev.blocks];
      if (afterIndex === undefined) blocks.push(item);
      else blocks.splice(afterIndex + 1, 0, item);
      return { ...prev, blocks };
    });
  };

  const updateBlock = (uid: string, patch: Partial<EditorBlock>) => {
    setEditor((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        blocks: prev.blocks.map((b) => (b.uid === uid ? { ...b, ...patch } : b)),
      };
    });
  };

  const moveBlock = (index: number, delta: -1 | 1) => {
    setEditor((prev) => {
      if (!prev) return prev;
      const target = index + delta;
      if (target < 0 || target >= prev.blocks.length) return prev;
      const blocks = [...prev.blocks];
      const [moved] = blocks.splice(index, 1);
      blocks.splice(target, 0, moved);
      return { ...prev, blocks };
    });
  };

  const removeBlock = (uid: string) => {
    setEditor((prev) => {
      if (!prev) return prev;
      const remaining = prev.blocks.filter((b) => b.uid !== uid);
      return {
        ...prev,
        blocks: remaining.length ? remaining : [{ uid: nextUid(), type: 'p', text: '' }],
      };
    });
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editor) return;
    setErrorMsg('');
    const body = toPayloadBlocks(editor.blocks);
    if (!editor.title.trim() || editor.title.trim().length < 4) {
      setErrorMsg('Tiêu đề bài viết cần ít nhất 4 ký tự.');
      return;
    }
    if (!body.length) {
      setErrorMsg('Vui lòng nhập nội dung cho ít nhất 1 khối (Heading 1, Heading 2, đoạn văn hoặc danh sách).');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        slug: editor.mode === 'create' && editor.slug.trim() ? editor.slug.trim() : undefined,
        title: editor.title.trim(),
        excerpt: editor.excerpt.trim() || undefined,
        image: editor.image.trim() || img.blogFeatured,
        category: editor.category,
        date: editor.date,
        author: editor.author.trim() || 'Osaka Spa',
        body,
      };

      if (editor.mode === 'create') {
        const created = await api.adminCreateArticle(payload);
        toast(`Đã đăng bài viết "${created.title}" lên Cẩm nang!`);
      } else if (editor.originalSlug) {
        const updated = await api.adminUpdateArticle(editor.originalSlug, payload);
        toast(`Đã cập nhật bài viết "${updated.title}"`);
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

  const previewBlocks = useMemo(() => (editor ? toPayloadBlocks(editor.blocks) : []), [editor]);
  const previewOutline = useMemo(
    () =>
      previewBlocks.filter(
        (b): b is { type: 'h1' | 'h2' | 'h3'; text: string } =>
          b.type === 'h1' || b.type === 'h2' || b.type === 'h3',
      ),
    [previewBlocks],
  );

  // ================= EDITOR WORKSPACE =================
  if (editor) {
    return (
      <div className="art-editor">
        <div className="art-editor__topbar">
          <div className="toolbar__group">
            <button type="button" className="btn btn--outline" onClick={() => setEditor(null)}>
              ← Danh sách bài viết
            </button>
            <h2 className="display gold-text" style={{ fontSize: 28, margin: 0 }}>
              {editor.mode === 'create' ? 'Viết bài Cẩm nang mới' : 'Chỉnh sửa bài viết Cẩm nang'}
            </h2>
          </div>
          <div className="art-view-switch" role="group" aria-label="Chế độ hiển thị trình soạn thảo">
            <button
              type="button"
              className={`branch-chip ${viewMode === 'edit' ? 'is-active' : ''}`}
              onClick={() => setViewMode('edit')}
            >
              Soạn thảo
            </button>
            <button
              type="button"
              className={`branch-chip ${viewMode === 'split' ? 'is-active' : ''}`}
              onClick={() => setViewMode('split')}
            >
              Chia đôi
            </button>
            <button
              type="button"
              className={`branch-chip ${viewMode === 'preview' ? 'is-active' : ''}`}
              onClick={() => setViewMode('preview')}
            >
              Xem trước
            </button>
          </div>
        </div>

        <form onSubmit={onSubmit} className={`art-workspace art-workspace--${viewMode}`}>
          {viewMode !== 'preview' && (
            <div className="art-pane art-pane--form">
              <div className="art-card">
                <h3 className="art-card__title">1. Thông tin bài viết</h3>
                <div className="art-meta-grid">
                  <label className="cfg-field art-meta-grid__full">
                    <span>Tiêu đề bài viết (H1 chính)*</span>
                    <input
                      className="input art-title-input"
                      placeholder="VD: Bí quyết chăm sóc da chuẩn Nhật tại nhà..."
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
                  </label>

                  <label className="cfg-field">
                    <span>Đường dẫn URL (/cam-nang/...)</span>
                    <input
                      className="input"
                      placeholder="tu-dong-tao-tu-tieu-de"
                      value={editor.slug}
                      disabled={editor.mode === 'edit'}
                      onChange={(e) =>
                        setEditor((prev) =>
                          prev ? { ...prev, slug: e.target.value, slugTouched: true } : prev,
                        )
                      }
                    />
                  </label>

                  <label className="cfg-field">
                    <span>Chuyên mục*</span>
                    <select
                      className="select"
                      style={{ height: 38 }}
                      value={editor.category}
                      onChange={(e) =>
                        setEditor((prev) =>
                          prev ? { ...prev, category: e.target.value as ArticleCategory } : prev,
                        )
                      }
                    >
                      {articleCategoryOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="cfg-field">
                    <span>Ngày đăng</span>
                    <input
                      className="input"
                      type="date"
                      value={editor.date}
                      onChange={(e) =>
                        setEditor((prev) => (prev ? { ...prev, date: e.target.value } : prev))
                      }
                    />
                  </label>

                  <label className="cfg-field">
                    <span>Tác giả</span>
                    <input
                      className="input"
                      value={editor.author}
                      onChange={(e) =>
                        setEditor((prev) => (prev ? { ...prev, author: e.target.value } : prev))
                      }
                    />
                  </label>

                  <label className="cfg-field art-meta-grid__full">
                    <span>Mô tả ngắn (hiển thị ngoài danh sách Cẩm nang — bỏ trống sẽ tự tóm tắt)</span>
                    <textarea
                      className="input art-textarea"
                      rows={2}
                      placeholder="Đoạn mở đầu ngắn thu hút người đọc..."
                      value={editor.excerpt}
                      onChange={(e) =>
                        setEditor((prev) => (prev ? { ...prev, excerpt: e.target.value } : prev))
                      }
                    />
                  </label>

                  <div className="cfg-field art-meta-grid__full">
                    <span>Ảnh bìa bài viết (chọn nhanh hoặc dán URL ảnh)</span>
                    <input
                      className="input"
                      placeholder="/assets/figma/... hoặc https://..."
                      value={editor.image}
                      onChange={(e) =>
                        setEditor((prev) => (prev ? { ...prev, image: e.target.value } : prev))
                      }
                    />
                    <div className="cover-picker" role="group" aria-label="Chọn ảnh bìa có sẵn">
                      {COVER_PRESETS.map((p) => (
                        <button
                          key={p.url}
                          type="button"
                          className={`cover-thumb ${editor.image === p.url ? 'is-active' : ''}`}
                          onClick={() =>
                            setEditor((prev) => (prev ? { ...prev, image: p.url } : prev))
                          }
                          title={p.label}
                        >
                          <img src={p.url} alt={p.label} />
                          <span>{p.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="art-card">
                <div className="art-card__head">
                  <div>
                    <h3 className="art-card__title" style={{ marginBottom: 2 }}>
                      2. Nội dung bài viết (Chỉnh sửa Heading 1, Heading 2, đoạn văn...)
                    </h3>
                    <small style={{ opacity: 0.78 }}>
                      Bấm nút <strong>H1</strong> / <strong>H2</strong> / <strong>H3</strong> ngay trên từng khối để chuyển đổi cấp tiêu đề tức thì.
                    </small>
                  </div>
                </div>

                <div className="art-addbar" role="toolbar" aria-label="Thêm khối nội dung mới">
                  {BLOCK_TYPES.map((bt) => (
                    <button
                      key={bt.type}
                      type="button"
                      className={`art-addbar__btn ${
                        bt.type === 'h1' || bt.type === 'h2' ? 'art-addbar__btn--heading' : ''
                      }`}
                      onClick={() => addBlock(bt.type)}
                    >
                      + {bt.label}
                    </button>
                  ))}
                </div>

                <div className="art-blocks">
                  {editor.blocks.map((blk, idx) => {
                    const meta = BLOCK_TYPES.find((t) => t.type === blk.type) ?? BLOCK_TYPES[3];
                    return (
                      <div key={blk.uid} className={`art-block art-block--${blk.type}`}>
                        <div className="art-block__bar">
                          <span className="art-block__idx">#{idx + 1}</span>
                          <div className="art-block__switcher" role="group" aria-label={`Định dạng khối ${idx + 1}`}>
                            {BLOCK_TYPES.map((bt) => (
                              <button
                                key={bt.type}
                                type="button"
                                className={`blk-pill ${blk.type === bt.type ? 'is-active' : ''}`}
                                aria-pressed={blk.type === bt.type}
                                onClick={() => updateBlock(blk.uid, { type: bt.type })}
                              >
                                {bt.short}
                              </button>
                            ))}
                          </div>
                          <div className="art-block__ops">
                            <button
                              type="button"
                              className="blk-op"
                              disabled={idx === 0}
                              title="Di chuyển lên"
                              aria-label="Di chuyển lên"
                              onClick={() => moveBlock(idx, -1)}
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              className="blk-op"
                              disabled={idx === editor.blocks.length - 1}
                              title="Di chuyển xuống"
                              aria-label="Di chuyển xuống"
                              onClick={() => moveBlock(idx, 1)}
                            >
                              ↓
                            </button>
                            <button
                              type="button"
                              className="blk-op"
                              title="Chèn đoạn văn phía dưới"
                              aria-label="Chèn khối phía dưới"
                              onClick={() => addBlock('p', idx)}
                            >
                              +
                            </button>
                            <button
                              type="button"
                              className="blk-op blk-op--danger"
                              title="Xóa khối"
                              aria-label="Xóa khối"
                              onClick={() => removeBlock(blk.uid)}
                            >
                              ✕
                            </button>
                          </div>
                        </div>

                        {blk.type === 'h1' || blk.type === 'h2' || blk.type === 'h3' ? (
                          <input
                            className={`blk-input blk-input--${blk.type}`}
                            placeholder={meta.placeholder}
                            aria-label={`${meta.label} khối ${idx + 1}`}
                            value={blk.text}
                            onChange={(e) => updateBlock(blk.uid, { text: e.target.value })}
                          />
                        ) : (
                          <textarea
                            className={`blk-input blk-input--${blk.type}`}
                            rows={blk.type === 'ul' ? 4 : 3}
                            placeholder={meta.placeholder}
                            aria-label={`${meta.label} khối ${idx + 1}`}
                            value={blk.text}
                            onChange={(e) => updateBlock(blk.uid, { text: e.target.value })}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                {errorMsg && (
                  <p className="bform__error" role="alert" style={{ marginTop: 12 }}>
                    {errorMsg}
                  </p>
                )}

                <div className="art-editor__footer">
                  <button type="button" className="btn btn--outline" onClick={() => setEditor(null)}>
                    Hủy bỏ
                  </button>
                  <Button type="submit" size="lg" arrow={false} disabled={saving}>
                    {saving
                      ? 'Đang lưu...'
                      : editor.mode === 'create'
                        ? 'Đăng bài lên Cẩm nang'
                        : 'Lưu thay đổi bài viết'}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {viewMode !== 'edit' && (
            <aside className="art-pane art-pane--preview" aria-label="Xem trước bài viết">
              <div className="art-card art-preview">
                <div className="art-preview__head">
                  <span>Xem trước hiển thị thực tế</span>
                  <small>
                    {previewOutline.filter((x) => x.type === 'h1').length + (editor.title.trim() ? 1 : 0)} H1 ·{' '}
                    {previewOutline.filter((x) => x.type === 'h2').length} H2 ·{' '}
                    {readingTime({ body: previewBlocks })} phút đọc
                  </small>
                </div>

                {previewOutline.length > 0 && (
                  <div className="art-outline">
                    <strong>Cấu trúc tiêu đề (Outline):</strong>
                    <ul>
                      {editor.title.trim() && (
                        <li className="art-outline__h1">
                          <code>H1</code> {editor.title}
                        </li>
                      )}
                      {previewOutline.map((h, i) => (
                        <li key={i} className={`art-outline__${h.type}`}>
                          <code>{h.type.toUpperCase()}</code> {h.text}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="article__cover" style={{ marginTop: 14 }}>
                  <img src={editor.image || img.blogFeatured} alt={editor.title || 'Ảnh bìa'} />
                </div>
                <div className="article__meta">
                  <span className="tag tag--gold">{editor.category}</span>
                  <span>{editor.date ? formatDateVn(editor.date) : 'Hôm nay'}</span>
                  <span>{readingTime({ body: previewBlocks })} phút đọc</span>
                  <span>Bởi {editor.author || 'Osaka Spa'}</span>
                </div>
                <h1 className="display gold-text article__title" style={{ fontSize: 32 }}>
                  {editor.title.trim() || 'Tiêu đề bài viết (H1)...'}
                </h1>
                <div className="article__body">
                  {previewBlocks.length === 0 ? (
                    <p style={{ opacity: 0.6 }}>Nhập nội dung ở bên trái để xem trước bài viết...</p>
                  ) : (
                    previewBlocks.map((b, i) => {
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
                    })
                  )}
                </div>
              </div>
            </aside>
          )}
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
            Quản lý bài viết Cẩm nang
          </h2>
          <p className="admin-head__sub">
            Viết bài mới, chỉnh sửa cấu trúc Heading 1 / Heading 2 và cập nhật tức thì lên mục Cẩm nang làm đẹp.
          </p>
        </div>
        <Button arrow={false} onClick={openCreate}>
          + Viết bài mới
        </Button>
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
          placeholder="Tìm tiêu đề, slug, tác giả..."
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
              <th>Chuyên mục</th>
              <th>Cấu trúc Heading</th>
              <th>Ngày đăng</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {filteredArticles.length === 0 && (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', padding: 28 }}>
                  {loading ? 'Đang tải danh sách bài viết...' : 'Chưa có bài viết nào phù hợp.'}
                </td>
              </tr>
            )}
            {filteredArticles.map((a) => {
              const st = headingStats(a.body);
              return (
                <tr key={a.slug}>
                  <td>
                    <div className="art-row-cell">
                      <img src={a.image} alt="" className="art-row-thumb" />
                      <div>
                        <strong>{a.title}</strong>
                        <br />
                        <small style={{ opacity: 0.72 }}>/cam-nang/{a.slug}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="role-pill role-pill--branch">{a.category}</span>
                  </td>
                  <td>
                    <div className="heading-tags">
                      <span className="htag htag--h1">H1: {st.h1 + 1}</span>
                      <span className="htag htag--h2">H2: {st.h2}</span>
                      {st.h3 > 0 && <span className="htag">H3: {st.h3}</span>}
                      <small style={{ opacity: 0.72 }}>{a.body.length} khối</small>
                    </div>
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
                      <a
                        href={`/cam-nang/${a.slug}`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn--outline"
                      >
                        Xem
                      </a>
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
