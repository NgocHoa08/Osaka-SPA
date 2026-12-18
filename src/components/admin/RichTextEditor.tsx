import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { createPortal } from 'react-dom';
import {
  countArticleHeadings,
  escapeHtmlText,
  extractArticleToc,
  parseVideoEmbedUrl,
  sanitizeArticleHtml,
  stripHtmlToText,
} from '../../lib/sanitizeHtml';
import { MediaLibraryModal } from './MediaLibrary';
import './rich-text-editor.css';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  previewTitle?: string;
  previewCover?: string;
  previewCategory?: string;
  onAuthError?: (err: unknown) => boolean;
  toast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const TEXT_COLORS = [
  '#1e293b',
  '#475569',
  '#7b0d16',
  '#b91c1c',
  '#c2410c',
  '#b45309',
  '#ca8a04',
  '#15803d',
  '#0f766e',
  '#0369a1',
  '#1d4ed8',
  '#6d28d9',
  '#be185d',
  '#e8b959',
  '#feeccc',
  '#ffffff',
];

const BG_COLORS = [
  'transparent',
  '#fef9c3',
  '#ffedd5',
  '#fee2e2',
  '#fce7f3',
  '#f3e8ff',
  '#dbeafe',
  '#dcfce7',
  '#f1f5f9',
  '#fef3c7',
  '#7b0d16',
  '#1e293b',
];

const SPECIAL_CHARS = [
  '₫',
  '°',
  '•',
  '–',
  '—',
  '“',
  '”',
  '«',
  '»',
  '✓',
  '✔',
  '★',
  '☆',
  '♥',
  '✿',
  '❀',
  '©',
  '®',
  '™',
  '±',
  '×',
  '÷',
  '€',
  '¥',
];

const FONT_FAMILIES = [
  { label: 'Mặc định', value: '' },
  { label: 'Be Vietnam Pro', value: "'Be Vietnam Pro', sans-serif" },
  { label: 'Times New Roman', value: "'Times New Roman', serif" },
  { label: 'Georgia', value: 'Georgia, serif' },
  { label: 'Arial', value: 'Arial, sans-serif' },
  { label: 'Tahoma', value: 'Tahoma, sans-serif' },
  { label: 'Courier New', value: "'Courier New', monospace" },
];

const FONT_SIZES = ['12px', '13px', '14px', '15px', '16px', '18px', '20px', '24px', '28px', '32px'];

type PopoverKind = null | 'link' | 'table' | 'video' | 'textColor' | 'bgColor' | 'char';

interface ActiveState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  sub: boolean;
  sup: boolean;
  ol: boolean;
  ul: boolean;
  blockquote: boolean;
  alignLeft: boolean;
  alignCenter: boolean;
  alignRight: boolean;
  alignJustify: boolean;
  blockTag: string;
  domPath: string;
}

const DEFAULT_ACTIVE: ActiveState = {
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  sub: false,
  sup: false,
  ol: false,
  ul: false,
  blockquote: false,
  alignLeft: false,
  alignCenter: false,
  alignRight: false,
  alignJustify: false,
  blockTag: 'p',
  domPath: 'body',
};

export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Nhập nội dung bài viết tại đây... Bạn có thể chọn Định dạng H1/H2/H3, in đậm, chèn ảnh từ Thư viện hoặc chuyển sang Mã HTML.',
  previewTitle,
  previewCover,
  previewCategory,
  onAuthError,
  toast,
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const lastHtmlRef = useRef<string>(value);
  const savedRangeRef = useRef<Range | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const [sourceMode, setSourceMode] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [popover, setPopover] = useState<PopoverKind>(null);
  const [active, setActive] = useState<ActiveState>(DEFAULT_ACTIVE);
  const [textColor, setTextColor] = useState('#7b0d16');
  const [bgColor, setBgColor] = useState('#fef9c3');

  // Popover form states
  const [linkUrl, setLinkUrl] = useState('https://');
  const [linkText, setLinkText] = useState('');
  const [linkBlank, setLinkBlank] = useState(true);
  const [videoUrl, setVideoUrl] = useState('');
  const [videoError, setVideoError] = useState('');
  const [tableHover, setTableHover] = useState({ rows: 3, cols: 3 });

  // Selected image inspector state
  const [selectedImg, setSelectedImg] = useState<HTMLImageElement | null>(null);
  const [imgAlt, setImgAlt] = useState('');

  // Sync external value -> contentEditable when switching article or exiting source mode
  useEffect(() => {
    if (sourceMode) {
      lastHtmlRef.current = value;
      return;
    }
    const el = editorRef.current;
    if (!el) return;
    if (el.innerHTML !== value) {
      el.innerHTML = value || '';
      lastHtmlRef.current = el.innerHTML;
    }
  }, [value, sourceMode]);

  // Close popovers on outside click
  useEffect(() => {
    if (!popover) return;
    const onDocDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setPopover(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopover(null);
    };
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [popover]);

  // Lock body scroll in fullscreen
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !mediaOpen && !previewOpen && !popover) {
        setFullscreen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [fullscreen, mediaOpen, previewOpen, popover]);

  const emitChange = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const html = el.innerHTML;
    lastHtmlRef.current = html;
    onChange(html);
  }, [onChange]);

  const saveSelection = useCallback(() => {
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (el.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  }, []);

  const restoreSelection = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (!sel) return;
    if (savedRangeRef.current && el.contains(savedRangeRef.current.commonAncestorContainer)) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
      return;
    }
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
  }, []);

  const refreshActiveState = useCallback(() => {
    if (sourceMode) return;
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0) return;
    const anchor = sel.anchorNode;
    if (!anchor || !el.contains(anchor)) return;

    saveSelection();

    const safeState = (cmd: string) => {
      try {
        return document.queryCommandState(cmd);
      } catch {
        return false;
      }
    };

    // Walk up to build DOM path & detect active block tag
    const path: string[] = [];
    let cur: Node | null = anchor.nodeType === 3 ? anchor.parentNode : anchor;
    let blockTag = 'p';
    let inBlockquote = false;
    while (cur && cur !== el) {
      if (cur.nodeType === 1) {
        const tag = (cur as HTMLElement).tagName.toLowerCase();
        path.unshift(tag);
        if (['h1', 'h2', 'h3', 'h4', 'p', 'div'].includes(tag) && blockTag === 'p') {
          blockTag = tag === 'div' ? 'p' : tag;
        }
        if (tag === 'blockquote') inBlockquote = true;
      }
      cur = cur.parentNode;
    }

    setActive({
      bold: safeState('bold'),
      italic: safeState('italic'),
      underline: safeState('underline'),
      strike: safeState('strikeThrough'),
      sub: safeState('subscript'),
      sup: safeState('superscript'),
      ol: safeState('insertOrderedList'),
      ul: safeState('insertUnorderedList'),
      blockquote: inBlockquote,
      alignLeft: safeState('justifyLeft'),
      alignCenter: safeState('justifyCenter'),
      alignRight: safeState('justifyRight'),
      alignJustify: safeState('justifyFull'),
      blockTag,
      domPath: path.length ? `body › ${path.join(' › ')}` : 'body',
    });
  }, [sourceMode, saveSelection]);

  const exec = useCallback(
    (cmd: string, val?: string) => {
      if (sourceMode) return;
      restoreSelection();
      try {
        document.execCommand(cmd, false, val);
      } catch {
        /* ignore unsupported browser command */
      }
      emitChange();
      refreshActiveState();
    },
    [sourceMode, restoreSelection, emitChange, refreshActiveState],
  );

  const insertHtmlAtCursor = useCallback(
    (html: string) => {
      if (sourceMode) {
        const next = `${value}${value ? '\n' : ''}${html}`;
        onChange(next);
        return;
      }
      restoreSelection();
      try {
        document.execCommand('insertHTML', false, html);
      } catch {
        if (editorRef.current) {
          editorRef.current.insertAdjacentHTML('beforeend', html);
        }
      }
      emitChange();
      refreshActiveState();
    },
    [sourceMode, value, onChange, restoreSelection, emitChange, refreshActiveState],
  );

  const applyFormatBlock = (tag: string) => {
    if (sourceMode) return;
    restoreSelection();
    try {
      document.execCommand('formatBlock', false, `<${tag}>`);
    } catch {
      document.execCommand('formatBlock', false, tag);
    }
    emitChange();
    refreshActiveState();
  };

  const toggleBlockquote = () => {
    if (active.blockquote) {
      applyFormatBlock('p');
    } else {
      applyFormatBlock('blockquote');
    }
  };

  const applyFontSize = (size: string) => {
    if (!size || sourceMode) return;
    restoreSelection();
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed) {
      document.execCommand('fontSize', false, '7');
      const el = editorRef.current;
      if (el) {
        el.querySelectorAll('font[size="7"]').forEach((node) => {
          const span = document.createElement('span');
          span.style.fontSize = size;
          span.innerHTML = node.innerHTML;
          node.replaceWith(span);
        });
      }
      emitChange();
      refreshActiveState();
    } else {
      insertHtmlAtCursor(`<span style="font-size: ${size};">&nbsp;</span>`);
    }
  };

  const applyQuickStyle = (preset: string) => {
    if (!preset || sourceMode) return;
    restoreSelection();
    const sel = window.getSelection();
    const selectedText = sel && !sel.isCollapsed ? sel.toString().trim() : '';
    if (preset === 'callout') {
      insertHtmlAtCursor(
        `<div class="rte-callout"><p>${escapeHtmlText(selectedText || 'Nội dung nổi bật cần nhấn mạnh cho khách hàng...')}</p></div><p><br></p>`,
      );
    } else if (preset === 'note') {
      insertHtmlAtCursor(
        `<div class="rte-note"><p><strong>Lưu ý:</strong> ${escapeHtmlText(selectedText || 'Nhập ghi chú hoặc khuyến nghị chuyên môn tại đây...')}</p></div><p><br></p>`,
      );
    } else if (preset === 'lead') {
      insertHtmlAtCursor(
        `<p class="rte-lead">${escapeHtmlText(selectedText || 'Đoạn mở đầu thu hút người đọc...')}</p>`,
      );
    } else if (preset === 'caption') {
      insertHtmlAtCursor(
        `<p class="rte-caption">${escapeHtmlText(selectedText || 'Chú thích hình ảnh minh họa')}</p>`,
      );
    }
  };

  const openPopover = (kind: PopoverKind) => {
    if (sourceMode && kind !== null) return;
    saveSelection();
    if (popover === kind) {
      setPopover(null);
      return;
    }
    if (kind === 'link') {
      const sel = window.getSelection();
      const text = sel ? sel.toString().trim() : '';
      setLinkText(text);
      setLinkUrl('https://');
      setLinkBlank(true);
    }
    if (kind === 'video') {
      setVideoUrl('');
      setVideoError('');
    }
    setPopover(kind);
  };

  const submitLink = () => {
    const raw = linkUrl.trim();
    if (!raw || raw === 'https://') {
      setPopover(null);
      return;
    }
    const href = /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(raw) ? raw : `https://${raw}`;
    const label = escapeHtmlText(linkText.trim() || href);
    const targetAttr = linkBlank ? ' target="_blank" rel="noopener noreferrer"' : '';
    insertHtmlAtCursor(`<a href="${escapeHtmlText(href)}"${targetAttr}>${label}</a>`);
    setPopover(null);
  };

  const insertTable = (rows: number, cols: number) => {
    const headerCells = Array.from({ length: cols }, (_, c) => `<th>Tiêu đề ${c + 1}</th>`).join('');
    const bodyRows = Array.from(
      { length: Math.max(1, rows - 1) },
      () => `<tr>${Array.from({ length: cols }, () => '<td>&nbsp;</td>').join('')}</tr>`,
    ).join('');
    insertHtmlAtCursor(
      `<table class="rte-table"><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table><p><br></p>`,
    );
    setPopover(null);
  };

  const submitVideo = () => {
    const embed = parseVideoEmbedUrl(videoUrl);
    if (!embed) {
      setVideoError('Link chưa hợp lệ. Hãy dán link YouTube hoặc Vimeo (VD: https://www.youtube.com/watch?v=...)');
      return;
    }
    insertHtmlAtCursor(
      `<div class="rte-video"><iframe src="${escapeHtmlText(embed)}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div><p><br></p>`,
    );
    setPopover(null);
  };

  const handlePastePlain = async () => {
    if (sourceMode) return;
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        exec('insertText', text);
      }
    } catch {
      toast?.('Trình duyệt chặn đọc clipboard tự động — hãy dùng Ctrl + Shift + V để dán chữ thuần.', 'info');
    }
  };

  const handleEditorPaste = (e: ClipboardEvent<HTMLDivElement>) => {
    const html = e.clipboardData.getData('text/html');
    if (!html) return;
    // Sanitize pasted HTML so scripts/styles from Word or web pages never break layout
    e.preventDefault();
    const clean = sanitizeArticleHtml(html);
    insertHtmlAtCursor(clean);
  };

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=860,height=720');
    if (!win) {
      toast?.('Trình duyệt đang chặn cửa sổ bật lên để in.', 'info');
      return;
    }
    const clean = sanitizeArticleHtml(value);
    win.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${escapeHtmlText(previewTitle || 'Xem trước bài viết')}</title><style>body{font-family:'Be Vietnam Pro',system-ui,sans-serif;max-width:760px;margin:28px auto;padding:0 18px;line-height:1.7;color:#1e293b}img{max-width:100%;height:auto;border-radius:8px}table{width:100%;border-collapse:collapse;margin:14px 0}th,td{border:1px solid #cbd5e1;padding:8px 10px;text-align:left}blockquote{border-left:3px solid #7b0d16;padding:8px 14px;background:#f8fafc;margin:12px 0}</style></head><body>${previewTitle ? `<h1>${escapeHtmlText(previewTitle)}</h1>` : ''}${clean}</body></html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  const toggleSourceMode = () => {
    if (!sourceMode) {
      const current = editorRef.current?.innerHTML ?? value;
      lastHtmlRef.current = current;
      onChange(current);
      setSelectedImg(null);
      setPopover(null);
      setSourceMode(true);
    } else {
      const sanitized = sanitizeArticleHtml(value);
      lastHtmlRef.current = sanitized;
      onChange(sanitized);
      setSourceMode(false);
    }
  };

  const handleCanvasClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.tagName === 'IMG') {
      const imgEl = target as HTMLImageElement;
      setSelectedImg(imgEl);
      setImgAlt(imgEl.alt || '');
    } else {
      setSelectedImg(null);
    }
    refreshActiveState();
  };

  const updateSelectedImgStyle = (patch: Partial<CSSStyleDeclaration>) => {
    if (!selectedImg) return;
    Object.assign(selectedImg.style, patch);
    emitChange();
  };

  const deleteSelectedImg = () => {
    if (!selectedImg) return;
    const fig = selectedImg.closest('figure');
    if (fig && editorRef.current?.contains(fig)) fig.remove();
    else selectedImg.remove();
    setSelectedImg(null);
    emitChange();
  };

  const stats = useMemo(() => {
    const text = stripHtmlToText(value);
    const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
    const headings = countArticleHeadings({ contentHtml: value });
    return { words, ...headings };
  }, [value]);

  const previewData = useMemo(() => {
    if (!previewOpen) return { html: '', items: [] };
    return extractArticleToc(sanitizeArticleHtml(value));
  }, [previewOpen, value]);

  const keepFocus = (e: ReactMouseEvent) => e.preventDefault();

  const editorBody = (
    <div
      ref={wrapRef}
      className={`rte ${fullscreen ? 'rte--fullscreen' : ''} ${sourceMode ? 'rte--source' : ''}`}
    >
      {/* ================= 3-ROW CKEDITOR-STYLE TOOLBAR ================= */}
      <div className="rte__toolbar" role="toolbar" aria-label="Công cụ soạn thảo nội dung bài viết">
        {/* ROW 1: Source HTML, Preview/Print, Clipboard, History, Links, Media, Table, Video, Fullscreen */}
        <div className="rte__row">
          <div className="rte__group">
            <button
              type="button"
              className={`rte__btn rte__btn--source ${sourceMode ? 'is-active' : ''}`}
              onMouseDown={keepFocus}
              onClick={toggleSourceMode}
              title="Chuyển đổi giữa chế độ trực quan và Mã nguồn HTML"
              aria-pressed={sourceMode}
            >
              <span className="rte__code-badge">&lt;&gt;</span>
              <span>Mã HTML</span>
            </button>
          </div>

          <div className="rte__group">
            <button
              type="button"
              className="rte__btn"
              onMouseDown={keepFocus}
              onClick={() => setPreviewOpen(true)}
              title="Xem trước hiển thị ngoài website"
              aria-label="Xem trước bài viết"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </button>
            <button
              type="button"
              className="rte__btn"
              onMouseDown={keepFocus}
              onClick={handlePrint}
              title="In nội dung"
              aria-label="In nội dung"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="6 9 6 2 18 2 18 9" />
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                <rect x="6" y="14" width="12" height="8" />
              </svg>
            </button>
          </div>

          <div className="rte__group">
            <button
              type="button"
              className="rte__btn"
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => exec('cut')}
              title="Cắt (Ctrl+X)"
              aria-label="Cắt"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="6" cy="6" r="3" />
                <circle cx="6" cy="18" r="3" />
                <line x1="20" y1="4" x2="8.12" y2="15.88" />
                <line x1="14.47" y1="14.48" x2="20" y2="20" />
                <line x1="8.12" y1="8.12" x2="12" y2="12" />
              </svg>
            </button>
            <button
              type="button"
              className="rte__btn"
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => exec('copy')}
              title="Sao chép (Ctrl+C)"
              aria-label="Sao chép"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="9" y="9" width="13" height="13" rx="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
            </button>
            <button
              type="button"
              className="rte__btn"
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => void handlePastePlain()}
              title="Dán văn bản thuần (không giữ định dạng rác)"
              aria-label="Dán văn bản thuần"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                <rect x="8" y="2" width="8" height="4" rx="1" />
              </svg>
            </button>
          </div>

          <div className="rte__group">
            <button
              type="button"
              className="rte__btn"
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => exec('undo')}
              title="Hoàn tác (Ctrl+Z)"
              aria-label="Hoàn tác"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="9 14 4 9 9 4" />
                <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
              </svg>
            </button>
            <button
              type="button"
              className="rte__btn"
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => exec('redo')}
              title="Làm lại (Ctrl+Y)"
              aria-label="Làm lại"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="15 14 20 9 15 4" />
                <path d="M4 20v-7a4 4 0 0 1 4-4h12" />
              </svg>
            </button>
            <button
              type="button"
              className="rte__btn"
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => exec('removeFormat')}
              title="Xóa định dạng chữ đang chọn"
              aria-label="Xóa định dạng"
            >
              <span className="rte__txt-ico">T<sub>×</sub></span>
            </button>
          </div>

          <div className="rte__group rte__rel">
            <button
              type="button"
              className={`rte__btn ${popover === 'link' ? 'is-active' : ''}`}
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => openPopover('link')}
              title="Chèn liên kết (Link)"
              aria-label="Chèn liên kết"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
            </button>
            <button
              type="button"
              className="rte__btn"
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => exec('unlink')}
              title="Gỡ liên kết"
              aria-label="Gỡ liên kết"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18.84 12.25l1.72-1.71a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M5.17 11.75l-1.71 1.71a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                <line x1="2" y1="2" x2="22" y2="22" />
              </svg>
            </button>

            {popover === 'link' && (
              <div className="rte__popover" role="dialog" aria-label="Chèn liên kết">
                <div className="rte__pop-title">Chèn liên kết</div>
                <label className="rte__pop-field">
                  <span>Đường dẫn (URL)</span>
                  <input
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://osakaspa.vn/..."
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        submitLink();
                      }
                    }}
                  />
                </label>
                <label className="rte__pop-field">
                  <span>Chữ hiển thị</span>
                  <input
                    value={linkText}
                    onChange={(e) => setLinkText(e.target.value)}
                    placeholder="VD: Xem bảng giá dịch vụ"
                  />
                </label>
                <label className="rte__pop-check">
                  <input
                    type="checkbox"
                    checked={linkBlank}
                    onChange={(e) => setLinkBlank(e.target.checked)}
                  />
                  <span>Mở trong tab mới</span>
                </label>
                <div className="rte__pop-actions">
                  <button type="button" className="rte__pop-btn" onClick={() => setPopover(null)}>
                    Hủy
                  </button>
                  <button type="button" className="rte__pop-btn rte__pop-btn--primary" onClick={submitLink}>
                    Chèn link
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="rte__group rte__rel">
            <button
              type="button"
              className="rte__btn rte__btn--media"
              onMouseDown={keepFocus}
              onClick={() => {
                saveSelection();
                setPopover(null);
                setMediaOpen(true);
              }}
              title="Chèn hình ảnh từ Thư viện ảnh hoặc tải ảnh lên"
              aria-label="Chèn hình ảnh"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
              <span>Chèn ảnh</span>
            </button>

            <button
              type="button"
              className={`rte__btn ${popover === 'table' ? 'is-active' : ''}`}
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => openPopover('table')}
              title="Chèn bảng (Table)"
              aria-label="Chèn bảng"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <line x1="3" y1="9" x2="21" y2="9" />
                <line x1="3" y1="15" x2="21" y2="15" />
                <line x1="9" y1="3" x2="9" y2="21" />
                <line x1="15" y1="3" x2="15" y2="21" />
              </svg>
            </button>

            <button
              type="button"
              className="rte__btn"
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => insertHtmlAtCursor('<hr /><p><br></p>')}
              title="Chèn đường kẻ ngang"
              aria-label="Chèn đường kẻ ngang"
            >
              <span className="rte__txt-ico">—</span>
            </button>

            <button
              type="button"
              className={`rte__btn ${popover === 'char' ? 'is-active' : ''}`}
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => openPopover('char')}
              title="Chèn ký tự đặc biệt"
              aria-label="Ký tự đặc biệt"
            >
              <span className="rte__txt-ico">Ω</span>
            </button>

            <button
              type="button"
              className={`rte__btn ${popover === 'video' ? 'is-active' : ''}`}
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => openPopover('video')}
              title="Nhúng video YouTube / Vimeo"
              aria-label="Nhúng video YouTube"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="5" width="20" height="14" rx="3" />
                <polygon points="10 9 16 12 10 15 10 9" fill="currentColor" stroke="none" />
              </svg>
            </button>

            {popover === 'table' && (
              <div className="rte__popover rte__popover--table" role="dialog" aria-label="Chọn kích thước bảng">
                <div className="rte__pop-title">
                  Chèn bảng: {tableHover.rows} hàng × {tableHover.cols} cột
                </div>
                <div className="rte__table-grid">
                  {Array.from({ length: 6 }, (_, r) =>
                    Array.from({ length: 6 }, (_, c) => {
                      const activeCell = r < tableHover.rows && c < tableHover.cols;
                      return (
                        <button
                          key={`${r}-${c}`}
                          type="button"
                          className={`rte__table-cell ${activeCell ? 'is-active' : ''}`}
                          onMouseEnter={() => setTableHover({ rows: r + 1, cols: c + 1 })}
                          onClick={() => insertTable(r + 1, c + 1)}
                          aria-label={`Bảng ${r + 1} hàng ${c + 1} cột`}
                        />
                      );
                    }),
                  )}
                </div>
              </div>
            )}

            {popover === 'char' && (
              <div className="rte__popover rte__popover--chars" role="dialog" aria-label="Ký tự đặc biệt">
                <div className="rte__pop-title">Chọn ký tự đặc biệt</div>
                <div className="rte__char-grid">
                  {SPECIAL_CHARS.map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      className="rte__char-btn"
                      onClick={() => {
                        insertHtmlAtCursor(escapeHtmlText(ch));
                        setPopover(null);
                      }}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {popover === 'video' && (
              <div className="rte__popover" role="dialog" aria-label="Nhúng video YouTube">
                <div className="rte__pop-title">Nhúng video YouTube / Vimeo</div>
                <label className="rte__pop-field">
                  <span>Đường dẫn video</span>
                  <input
                    value={videoUrl}
                    onChange={(e) => {
                      setVideoUrl(e.target.value);
                      setVideoError('');
                    }}
                    placeholder="https://www.youtube.com/watch?v=..."
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        submitVideo();
                      }
                    }}
                  />
                </label>
                {videoError && <p className="rte__pop-err">{videoError}</p>}
                <div className="rte__pop-actions">
                  <button type="button" className="rte__pop-btn" onClick={() => setPopover(null)}>
                    Hủy
                  </button>
                  <button type="button" className="rte__pop-btn rte__pop-btn--primary" onClick={submitVideo}>
                    Chèn video
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="rte__group rte__group--right">
            <button
              type="button"
              className={`rte__btn ${fullscreen ? 'is-active' : ''}`}
              onMouseDown={keepFocus}
              onClick={() => setFullscreen((v) => !v)}
              title={fullscreen ? 'Thu nhỏ trình soạn thảo' : 'Phóng to toàn màn hình'}
              aria-label={fullscreen ? 'Thu nhỏ' : 'Phóng to'}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {fullscreen ? (
                  <>
                    <polyline points="4 14 10 14 10 20" />
                    <polyline points="20 10 14 10 14 4" />
                    <line x1="14" y1="10" x2="21" y2="3" />
                    <line x1="3" y1="21" x2="10" y2="14" />
                  </>
                ) : (
                  <>
                    <polyline points="15 3 21 3 21 9" />
                    <polyline points="9 21 3 21 3 15" />
                    <line x1="21" y1="3" x2="14" y2="10" />
                    <line x1="3" y1="21" x2="10" y2="14" />
                  </>
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* ROW 2: Inline Text Styling, Lists, Indent, Blockquote, Alignment */}
        <div className="rte__row">
          <div className="rte__group">
            <button
              type="button"
              className={`rte__btn ${active.bold ? 'is-active' : ''}`}
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => exec('bold')}
              title="In đậm (Ctrl+B)"
              aria-label="In đậm"
            >
              <strong>B</strong>
            </button>
            <button
              type="button"
              className={`rte__btn ${active.italic ? 'is-active' : ''}`}
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => exec('italic')}
              title="In nghiêng (Ctrl+I)"
              aria-label="In nghiêng"
            >
              <em>I</em>
            </button>
            <button
              type="button"
              className={`rte__btn ${active.underline ? 'is-active' : ''}`}
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => exec('underline')}
              title="Gạch chân (Ctrl+U)"
              aria-label="Gạch chân"
            >
              <u>U</u>
            </button>
            <button
              type="button"
              className={`rte__btn ${active.strike ? 'is-active' : ''}`}
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => exec('strikeThrough')}
              title="Gạch ngang chữ"
              aria-label="Gạch ngang chữ"
            >
              <s>S</s>
            </button>
            <button
              type="button"
              className={`rte__btn ${active.sub ? 'is-active' : ''}`}
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => exec('subscript')}
              title="Chỉ số dưới (Subscript)"
              aria-label="Chỉ số dưới"
            >
              <span className="rte__txt-ico">x<sub>2</sub></span>
            </button>
            <button
              type="button"
              className={`rte__btn ${active.sup ? 'is-active' : ''}`}
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => exec('superscript')}
              title="Chỉ số trên (Superscript)"
              aria-label="Chỉ số trên"
            >
              <span className="rte__txt-ico">x<sup>2</sup></span>
            </button>
          </div>

          <div className="rte__group">
            <button
              type="button"
              className={`rte__btn ${active.ol ? 'is-active' : ''}`}
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => exec('insertOrderedList')}
              title="Danh sách đánh số"
              aria-label="Danh sách đánh số"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="10" y1="6" x2="21" y2="6" />
                <line x1="10" y1="12" x2="21" y2="12" />
                <line x1="10" y1="18" x2="21" y2="18" />
                <path d="M4 6h1v4" />
                <path d="M4 10h2" />
                <path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" />
              </svg>
            </button>
            <button
              type="button"
              className={`rte__btn ${active.ul ? 'is-active' : ''}`}
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => exec('insertUnorderedList')}
              title="Danh sách gạch đầu dòng"
              aria-label="Danh sách gạch đầu dòng"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <circle cx="4" cy="6" r="1" fill="currentColor" />
                <circle cx="4" cy="12" r="1" fill="currentColor" />
                <circle cx="4" cy="18" r="1" fill="currentColor" />
              </svg>
            </button>
            <button
              type="button"
              className="rte__btn"
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => exec('outdent')}
              title="Giảm thụt lề"
              aria-label="Giảm thụt lề"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="21" y1="6" x2="11" y2="6" />
                <line x1="21" y1="12" x2="11" y2="12" />
                <line x1="21" y1="18" x2="11" y2="18" />
                <polyline points="7 8 3 12 7 16" />
              </svg>
            </button>
            <button
              type="button"
              className="rte__btn"
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => exec('indent')}
              title="Tăng thụt lề"
              aria-label="Tăng thụt lề"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="21" y1="6" x2="11" y2="6" />
                <line x1="21" y1="12" x2="11" y2="12" />
                <line x1="21" y1="18" x2="11" y2="18" />
                <polyline points="3 8 7 12 3 16" />
              </svg>
            </button>
            <button
              type="button"
              className={`rte__btn ${active.blockquote ? 'is-active' : ''}`}
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={toggleBlockquote}
              title="Khối trích dẫn (Blockquote)"
              aria-label="Khối trích dẫn"
            >
              <span className="rte__txt-ico" style={{ fontSize: 16, fontFamily: 'Georgia, serif' }}>”</span>
            </button>
          </div>

          <div className="rte__group">
            <button
              type="button"
              className={`rte__btn ${active.alignLeft ? 'is-active' : ''}`}
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => exec('justifyLeft')}
              title="Căn trái"
              aria-label="Căn trái"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="15" y2="12" />
                <line x1="3" y1="18" x2="18" y2="18" />
              </svg>
            </button>
            <button
              type="button"
              className={`rte__btn ${active.alignCenter ? 'is-active' : ''}`}
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => exec('justifyCenter')}
              title="Căn giữa"
              aria-label="Căn giữa"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="6" y1="12" x2="18" y2="12" />
                <line x1="4" y1="18" x2="20" y2="18" />
              </svg>
            </button>
            <button
              type="button"
              className={`rte__btn ${active.alignRight ? 'is-active' : ''}`}
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => exec('justifyRight')}
              title="Căn phải"
              aria-label="Căn phải"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="9" y1="12" x2="21" y2="12" />
                <line x1="6" y1="18" x2="21" y2="18" />
              </svg>
            </button>
            <button
              type="button"
              className={`rte__btn ${active.alignJustify ? 'is-active' : ''}`}
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => exec('justifyFull')}
              title="Căn đều hai bên"
              aria-label="Căn đều"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        {/* ROW 3: Kiểu, Định dạng (H1/H2/H3/H4/P), Phông, Cỡ chữ, Màu chữ, Màu nền */}
        <div className="rte__row">
          <div className="rte__group">
            <select
              className="rte__select"
              disabled={sourceMode}
              aria-label="Kiểu khối nhanh"
              defaultValue=""
              onChange={(e) => {
                applyQuickStyle(e.target.value);
                e.target.value = '';
              }}
            >
              <option value="">Kiểu</option>
              <option value="lead">Đoạn mở đầu nổi bật</option>
              <option value="callout">Khung nhấn mạnh</option>
              <option value="note">Hộp lưu ý chuyên gia</option>
              <option value="caption">Chú thích hình ảnh</option>
            </select>

            <select
              className="rte__select rte__select--format"
              disabled={sourceMode}
              aria-label="Định dạng tiêu đề H1, H2, H3, đoạn văn"
              value={active.blockTag}
              onChange={(e) => applyFormatBlock(e.target.value)}
            >
              <option value="p">Định dạng (Đoạn văn)</option>
              <option value="h1">Tiêu đề 1 (H1)</option>
              <option value="h2">Tiêu đề 2 (H2)</option>
              <option value="h3">Tiêu đề 3 (H3)</option>
              <option value="h4">Tiêu đề 4 (H4)</option>
            </select>

            <select
              className="rte__select"
              disabled={sourceMode}
              aria-label="Phông chữ"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) exec('fontName', e.target.value);
                e.target.value = '';
              }}
            >
              <option value="">Phông</option>
              {FONT_FAMILIES.slice(1).map((f) => (
                <option key={f.label} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>

            <select
              className="rte__select rte__select--size"
              disabled={sourceMode}
              aria-label="Cỡ chữ"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) applyFontSize(e.target.value);
                e.target.value = '';
              }}
            >
              <option value="">Cỡ...</option>
              {FONT_SIZES.map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </div>

          <div className="rte__group rte__rel">
            <button
              type="button"
              className={`rte__btn rte__btn--color ${popover === 'textColor' ? 'is-active' : ''}`}
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => openPopover('textColor')}
              title="Màu chữ"
              aria-label="Chọn màu chữ"
            >
              <span className="rte__color-a">A</span>
              <span className="rte__color-bar" style={{ background: textColor }} />
            </button>

            <button
              type="button"
              className={`rte__btn rte__btn--color ${popover === 'bgColor' ? 'is-active' : ''}`}
              disabled={sourceMode}
              onMouseDown={keepFocus}
              onClick={() => openPopover('bgColor')}
              title="Màu nền chữ (Highlight)"
              aria-label="Chọn màu nền chữ"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
              <span
                className="rte__color-bar"
                style={{ background: bgColor === 'transparent' ? '#e2e8f0' : bgColor }}
              />
            </button>

            {popover === 'textColor' && (
              <div className="rte__popover rte__popover--colors" role="dialog" aria-label="Bảng màu chữ">
                <div className="rte__pop-title">Màu chữ</div>
                <div className="rte__swatch-grid">
                  {TEXT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className="rte__swatch"
                      style={{ background: c }}
                      title={c}
                      onClick={() => {
                        setTextColor(c);
                        exec('foreColor', c);
                        setPopover(null);
                      }}
                    />
                  ))}
                </div>
                <label className="rte__custom-color">
                  <span>Màu tùy chọn:</span>
                  <input
                    type="color"
                    value={textColor}
                    onChange={(e) => {
                      setTextColor(e.target.value);
                      exec('foreColor', e.target.value);
                    }}
                  />
                </label>
              </div>
            )}

            {popover === 'bgColor' && (
              <div className="rte__popover rte__popover--colors" role="dialog" aria-label="Bảng màu nền chữ">
                <div className="rte__pop-title">Màu nền chữ</div>
                <div className="rte__swatch-grid">
                  {BG_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`rte__swatch ${c === 'transparent' ? 'rte__swatch--none' : ''}`}
                      style={{ background: c === 'transparent' ? '#ffffff' : c }}
                      title={c === 'transparent' ? 'Không nền' : c}
                      onClick={() => {
                        setBgColor(c);
                        exec('hiliteColor', c);
                        setPopover(null);
                      }}
                    >
                      {c === 'transparent' ? '×' : ''}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ================= IMAGE INSPECTOR BAR (WHEN CLICKING AN IMAGE) ================= */}
      {selectedImg && !sourceMode && (
        <div className="rte__imgbar" role="toolbar" aria-label="Tùy chỉnh hình ảnh đang chọn">
          <span className="rte__imgbar-label">Ảnh đang chọn:</span>
          <button
            type="button"
            className="rte__imgbar-btn"
            onClick={() => updateSelectedImgStyle({ width: '100%', maxWidth: '100%' })}
          >
            100%
          </button>
          <button
            type="button"
            className="rte__imgbar-btn"
            onClick={() => updateSelectedImgStyle({ width: '75%', maxWidth: '100%' })}
          >
            75%
          </button>
          <button
            type="button"
            className="rte__imgbar-btn"
            onClick={() => updateSelectedImgStyle({ width: '50%', maxWidth: '100%' })}
          >
            50%
          </button>
          <span className="rte__imgbar-sep" />
          <button
            type="button"
            className="rte__imgbar-btn"
            onClick={() => updateSelectedImgStyle({ display: 'block', marginLeft: '0', marginRight: 'auto' })}
          >
            Trái
          </button>
          <button
            type="button"
            className="rte__imgbar-btn"
            onClick={() => updateSelectedImgStyle({ display: 'block', marginLeft: 'auto', marginRight: 'auto' })}
          >
            Giữa
          </button>
          <button
            type="button"
            className="rte__imgbar-btn"
            onClick={() => updateSelectedImgStyle({ display: 'block', marginLeft: 'auto', marginRight: '0' })}
          >
            Phải
          </button>
          <input
            className="rte__imgbar-alt"
            value={imgAlt}
            placeholder="Mô tả Alt SEO..."
            onChange={(e) => {
              setImgAlt(e.target.value);
              selectedImg.alt = e.target.value;
              emitChange();
            }}
          />
          <button type="button" className="rte__imgbar-btn rte__imgbar-btn--danger" onClick={deleteSelectedImg}>
            Xóa ảnh
          </button>
        </div>
      )}

      {/* ================= EDITABLE CANVAS OR HTML SOURCE TEXTAREA ================= */}
      {sourceMode ? (
        <textarea
          className="rte__source"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
          aria-label="Mã nguồn HTML của bài viết"
          placeholder="<h2>Tiêu đề mục</h2><p>Nhập nội dung HTML tại đây...</p>"
        />
      ) : (
        <div
          ref={editorRef}
          className="rte__canvas"
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Nội dung bài viết"
          data-placeholder={placeholder}
          onInput={emitChange}
          onKeyUp={refreshActiveState}
          onMouseUp={refreshActiveState}
          onClick={handleCanvasClick}
          onBlur={saveSelection}
          onPaste={handleEditorPaste}
        />
      )}

      {/* ================= BOTTOM STATUS BAR ================= */}
      <div className="rte__statusbar">
        <span className="rte__path">{sourceMode ? 'Chế độ Mã nguồn HTML' : active.domPath}</span>
        <span className="rte__stats">
          {stats.words} từ · {stats.h1} H1 · {stats.h2} H2
          {stats.h3 > 0 ? ` · ${stats.h3} H3` : ''}
        </span>
      </div>

      {/* ================= MEDIA LIBRARY PICKER FOR INLINE IMAGES ================= */}
      <MediaLibraryModal
        open={mediaOpen}
        defaultFolder="articles"
        uploadFolderDefault="articles"
        onSelect={(url, item) => {
          const alt = escapeHtmlText(item?.title || 'Hình ảnh Osaka Spa');
          insertHtmlAtCursor(
            `<figure class="rte-figure"><img src="${escapeHtmlText(url)}" alt="${alt}" style="display: block; margin-left: auto; margin-right: auto; width: 100%; max-width: 100%;" /></figure><p><br></p>`,
          );
          setMediaOpen(false);
        }}
        onClose={() => setMediaOpen(false)}
        onAuthError={onAuthError}
        toast={toast}
      />

      {/* ================= LIVE PUBLIC PREVIEW MODAL ================= */}
      {previewOpen &&
        createPortal(
          <div
            className="rte-preview-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Xem trước bài viết ngoài website"
            onClick={(e) => {
              if (e.target === e.currentTarget) setPreviewOpen(false);
            }}
          >
            <div className="rte-preview-modal">
              <div className="rte-preview-modal__head">
                <strong>Xem trước hiển thị thực tế trên website Osaka Spa</strong>
                <button
                  type="button"
                  className="rte-preview-modal__close"
                  onClick={() => setPreviewOpen(false)}
                  aria-label="Đóng xem trước"
                >
                  ✕
                </button>
              </div>
              <div className="rte-preview-modal__body">
                {previewCover && (
                  <div className="article__cover" style={{ marginBottom: 16 }}>
                    <img src={previewCover} alt={previewTitle || 'Ảnh đại diện'} />
                  </div>
                )}
                {previewCategory && (
                  <div className="article__meta">
                    <span className="tag tag--gold">{previewCategory}</span>
                    <span>{Math.max(1, Math.round(stats.words / 200))} phút đọc</span>
                  </div>
                )}
                <h1 className="display gold-text article__title" style={{ fontSize: 34, marginBottom: 14 }}>
                  {previewTitle || 'Tiêu đề bài viết'}
                </h1>
                {previewData.items.length > 0 && (
                  <nav className="article-toc" aria-label="Xem trước mục lục bài viết" style={{ marginBottom: 18 }}>
                    <div className="article-toc__head">
                      <div className="article-toc__title">
                        <span>Mục lục bài viết</span>
                        <span className="article-toc__count">{previewData.items.length} mục</span>
                      </div>
                    </div>
                    <ol className="article-toc__list">
                      {previewData.items.map((item) => (
                        <li key={item.id} className={`article-toc__item article-toc__item--d${item.depth}`}>
                          <span className="article-toc__link">
                            {!item.hasManualPrefix && <span className="article-toc__num">{item.number}.</span>}
                            <span>{item.text}</span>
                          </span>
                        </li>
                      ))}
                    </ol>
                  </nav>
                )}
                <div
                  className="article__body article__body--rich"
                  dangerouslySetInnerHTML={{
                    __html: previewData.html || '<p style="opacity:0.7">Chưa có nội dung bài viết.</p>',
                  }}
                />
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );

  return editorBody;
}
