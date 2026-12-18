import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  BUILTIN_MEDIA,
  MEDIA_FOLDERS,
  UPLOAD_FOLDER_OPTIONS,
  findMediaTitle,
} from '../../data/mediaCatalog';
import { api, ApiError, type MediaAsset, type MediaFolder } from '../../lib/api';
import './media-library.css';

const normalizeVi = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase();

interface UnifiedMediaItem {
  id: string;
  url: string;
  title: string;
  fileName: string;
  folder: MediaFolder | string;
  isUpload: boolean;
  sizeBytes?: number;
  width?: number;
  height?: number;
  uploadedBy?: string;
  createdAt?: string;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return 'Ảnh có sẵn';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function optimizeImageFile(file: File): Promise<{
  blob: Blob;
  fileName: string;
  width: number;
  height: number;
}> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Vui lòng chọn tệp hình ảnh (JPG, PNG, WEBP, GIF).');
  }

  // Keep small GIFs untouched to preserve animation
  if (file.type === 'image/gif') {
    return { blob: file, fileName: file.name, width: 0, height: 0 };
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const imgEl = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Không thể đọc tệp hình ảnh này.'));
      i.src = bitmapUrl;
    });

    const origW = imgEl.naturalWidth || imgEl.width;
    const origH = imgEl.naturalHeight || imgEl.height;
    const maxDim = 1600;

    // Keep small files directly without re-encoding
    if (origW <= maxDim && origH <= maxDim && file.size <= 900 * 1024) {
      return { blob: file, fileName: file.name, width: origW, height: origH };
    }

    const scale = Math.min(1, maxDim / Math.max(origW, origH));
    const targetW = Math.max(1, Math.round(origW * scale));
    const targetH = Math.max(1, Math.round(origH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { blob: file, fileName: file.name, width: origW, height: origH };
    }
    ctx.drawImage(imgEl, 0, 0, targetW, targetH);

    const preferType = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), preferType, 0.85),
    );
    if (!blob || blob.size >= file.size) {
      return { blob: file, fileName: file.name, width: origW, height: origH };
    }

    const ext = preferType === 'image/webp' ? '.webp' : '.jpg';
    const baseName = file.name.replace(/\.[^.]+$/, '');
    return { blob, fileName: `${baseName}${ext}`, width: targetW, height: targetH };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

/* ================= Shared Media Library Browser ================= */
interface MediaLibraryBrowserProps {
  mode: 'pick' | 'manage';
  initialValue?: string;
  defaultFolder?: 'all' | MediaFolder;
  uploadFolderDefault?: MediaFolder;
  onSelect?: (url: string, item?: UnifiedMediaItem) => void;
  onClose?: () => void;
  onAuthError?: (err: unknown) => boolean;
  toast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

function MediaLibraryBrowser({
  mode,
  initialValue = '',
  defaultFolder = 'all',
  uploadFolderDefault = 'uploads',
  onSelect,
  onClose,
  onAuthError,
  toast,
}: MediaLibraryBrowserProps) {
  const [tab, setTab] = useState<'library' | 'upload'>('library');
  const [folder, setFolder] = useState<'all' | MediaFolder>(defaultFolder);
  const [search, setSearch] = useState('');
  const [uploads, setUploads] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUrl, setSelectedUrl] = useState(initialValue);

  // Upload state
  const [uploadFolder, setUploadFolder] = useState<MediaFolder>(uploadFolderDefault);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [uploadMsg, setUploadMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Rename state for uploaded asset in inspector
  const [editTitle, setEditTitle] = useState('');
  const [editFolder, setEditFolder] = useState<string>('uploads');
  const [savingMeta, setSavingMeta] = useState(false);

  // Multi-select & bulk delete state for uploaded images
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [deletingBulk, setDeletingBulk] = useState(false);

  const onAuthErrorRef = useRef(onAuthError);
  onAuthErrorRef.current = onAuthError;

  const loadUploads = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const list = await api.adminMedia(undefined, signal);
      setUploads(list);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        onAuthErrorRef.current?.(err);
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    void loadUploads(ac.signal);
    return () => ac.abort();
  }, [loadUploads]);

  const allItems = useMemo<UnifiedMediaItem[]>(() => {
    const uploadedItems: UnifiedMediaItem[] = uploads.map((u) => ({
      id: u.id,
      url: u.url,
      title: u.title,
      fileName: u.fileName,
      folder: u.folder,
      isUpload: true,
      sizeBytes: u.sizeBytes,
      width: u.width,
      height: u.height,
      uploadedBy: u.uploadedBy,
      createdAt: u.createdAt,
    }));
    const builtInItems: UnifiedMediaItem[] = BUILTIN_MEDIA.map((b) => ({
      id: b.id,
      url: b.url,
      title: b.title,
      fileName: b.fileName,
      folder: b.folder,
      isUpload: false,
    }));
    return [...uploadedItems, ...builtInItems];
  }, [uploads]);

  const filteredItems = useMemo(() => {
    const nq = normalizeVi(search.trim());
    return allItems.filter((item) => {
      if (folder === 'uploads' && !item.isUpload) return false;
      if (folder !== 'all' && folder !== 'uploads' && item.folder !== folder) return false;
      if (!nq) return true;
      return normalizeVi(item.title).includes(nq) || normalizeVi(item.fileName).includes(nq);
    });
  }, [allItems, folder, search]);

  const activeItem = useMemo(
    () => allItems.find((i) => i.url === selectedUrl) ?? filteredItems[0] ?? null,
    [allItems, filteredItems, selectedUrl],
  );

  useEffect(() => {
    if (activeItem?.isUpload) {
      setEditTitle(activeItem.title);
      setEditFolder(activeItem.folder);
    }
  }, [activeItem?.id, activeItem?.isUpload, activeItem?.title, activeItem?.folder]);

  const handleUploadFiles = async (files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (!list.length) {
      toast?.('Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WEBP, GIF).', 'error');
      return;
    }
    setUploading(true);
    setUploadMsg('');
    let lastUploaded: MediaAsset | null = null;
    let successCount = 0;

    try {
      for (const rawFile of list) {
        setUploadMsg(`Đang tối ưu & tải lên "${rawFile.name}"...`);
        const opt = await optimizeImageFile(rawFile);
        const created = await api.adminUploadMedia(opt.blob, {
          fileName: opt.fileName,
          folder: uploadFolder,
          width: opt.width,
          height: opt.height,
        });
        lastUploaded = created;
        successCount++;
        setUploads((prev) => [created, ...prev]);
      }

      if (lastUploaded) {
        setSelectedUrl(lastUploaded.url);
        setFolder('all');
        setTab('library');
        toast?.(
          successCount > 1
            ? `Đã tải lên ${successCount} ảnh vào Thư viện ảnh!`
            : `Đã tải lên ảnh "${lastUploaded.title}"!`,
        );
      }
    } catch (err) {
      if (!onAuthError?.(err)) {
        const msg = err instanceof ApiError ? err.message : (err as Error).message || 'Không thể tải ảnh lên.';
        toast?.(msg, 'error');
      }
    } finally {
      setUploading(false);
      setUploadMsg('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files?.length) {
      void handleUploadFiles(e.dataTransfer.files);
    }
  };

  const onSaveMeta = async () => {
    if (!activeItem?.isUpload) return;
    const cleanTitle = editTitle.trim();
    if (!cleanTitle) {
      toast?.('Tên ảnh không được để trống.', 'error');
      return;
    }
    setSavingMeta(true);
    try {
      const updated = await api.adminUpdateMedia(activeItem.id, { title: cleanTitle, folder: editFolder });
      setUploads((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      toast?.('Đã cập nhật thông tin ảnh.');
    } catch (err) {
      if (!onAuthError?.(err)) {
        toast?.(err instanceof ApiError ? err.message : 'Không thể lưu thông tin ảnh.', 'error');
      }
    } finally {
      setSavingMeta(false);
    }
  };

  const onDeleteUpload = async (item: UnifiedMediaItem) => {
    if (!item.isUpload) return;
    if (!window.confirm(`Xóa vĩnh viễn ảnh "${item.title}" khỏi Thư viện ảnh?`)) return;
    try {
      const res = await api.adminDeleteMedia(item.id);
      setUploads((prev) => prev.filter((u) => u.id !== item.id));
      setSelectedIds((prev) => {
        if (!prev.has(item.id)) return prev;
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
      if (selectedUrl === item.url) setSelectedUrl('');
      toast?.(res.message);
    } catch (err) {
      if (!onAuthError?.(err)) {
        toast?.(err instanceof ApiError ? err.message : 'Không thể xóa ảnh.', 'error');
      }
    }
  };

  const filteredUploadItems = useMemo(() => filteredItems.filter((i) => i.isUpload), [filteredItems]);

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const onSelectAllUploads = () => {
    setSelectedIds(new Set(filteredUploadItems.map((i) => i.id)));
  };

  const onClearSelectedIds = () => {
    setSelectedIds(new Set());
  };

  const onToggleSelectMode = () => {
    setSelectMode((prev) => {
      const next = !prev;
      if (!next) setSelectedIds(new Set());
      return next;
    });
  };

  const onBulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (!ids.length) return;
    if (!window.confirm(`Xóa vĩnh viễn ${ids.length} ảnh đã chọn khỏi Thư viện ảnh? Thao tác này không thể hoàn tác.`)) {
      return;
    }
    setDeletingBulk(true);
    try {
      const deletedIds = new Set<string>();
      const deletedUrls = new Set<string>();
      let failed = 0;
      for (const id of ids) {
        try {
          await api.adminDeleteMedia(id);
          deletedIds.add(id);
          const match = uploads.find((u) => u.id === id);
          if (match) deletedUrls.add(match.url);
        } catch (err) {
          if (onAuthError?.(err)) return;
          failed++;
        }
      }
      if (deletedIds.size > 0) {
        setUploads((prev) => prev.filter((u) => !deletedIds.has(u.id)));
        if (deletedUrls.has(selectedUrl)) setSelectedUrl('');
      }
      setSelectedIds(new Set());
      if (uploads.length - deletedIds.size <= 0) setSelectMode(false);
      if (failed === 0) {
        toast?.(`Đã xóa ${deletedIds.size} ảnh khỏi Thư viện ảnh!`);
      } else {
        toast?.(`Đã xóa ${deletedIds.size} ảnh, ${failed} ảnh xóa thất bại.`, 'error');
      }
    } finally {
      setDeletingBulk(false);
    }
  };

  const onCopyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast?.('Đã sao chép đường dẫn ảnh!');
    } catch {
      toast?.('Không thể sao chép tự động, vui lòng copy thủ công.', 'info');
    }
  };

  const folderCounts = useMemo(() => {
    const counts: Record<string, number> = { all: allItems.length, uploads: uploads.length };
    for (const item of allItems) {
      counts[item.folder] = (counts[item.folder] ?? 0) + 1;
    }
    return counts;
  }, [allItems, uploads.length]);

  return (
    <div className={`ml-browser ${mode === 'manage' ? 'ml-browser--page' : ''}`}>
      {/* Top Tabs + Search */}
      <div className="ml-tabs">
        <div className="ml-tabs__nav" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'library'}
            className={`ml-tab ${tab === 'library' ? 'is-active' : ''}`}
            onClick={() => setTab('library')}
          >
            <span>Thư viện ảnh ({allItems.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'upload'}
            className={`ml-tab ${tab === 'upload' ? 'is-active' : ''}`}
            onClick={() => setTab('upload')}
          >
            <span>+ Tải ảnh từ máy tính</span>
          </button>
        </div>

        {tab === 'library' && (
          <div className="ml-tabs__tools">
            <button
              type="button"
              className={`ml-select-toggle ${selectMode ? 'is-active' : ''}`}
              disabled={uploads.length === 0 && !selectMode}
              title={uploads.length === 0 ? 'Chưa có ảnh tải lên để chọn xóa' : 'Chọn nhiều ảnh tải lên để xóa cùng lúc'}
              onClick={onToggleSelectMode}
            >
              {selectMode ? 'Xong chọn xóa' : `Chọn xóa ảnh${uploads.length > 0 ? ` (${uploads.length})` : ''}`}
            </button>
            <input
              className="ml-search"
              placeholder="Tìm tên ảnh (VD: massage, gội đầu, ưu đãi)..."
              aria-label="Tìm ảnh trong thư viện"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        )}
      </div>

      {/* TAB 1: VISUAL GALLERY */}
      {tab === 'library' && (
        <>
          <div className="ml-folders" role="group" aria-label="Lọc theo danh mục ảnh">
            {MEDIA_FOLDERS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`ml-folder-pill ${folder === f.id ? 'is-active' : ''}`}
                onClick={() => setFolder(f.id)}
              >
                {f.label} ({folderCounts[f.id] ?? 0})
              </button>
            ))}
          </div>

          {selectMode && (
            <div className="ml-bulkbar" role="region" aria-label="Thanh chọn xóa nhiều ảnh">
              <span className="ml-bulkbar__info">
                Đã chọn <strong>{selectedIds.size}</strong> / {filteredUploadItems.length} ảnh tải lên
                <small> (chỉ xóa được ảnh bạn đã tải lên, không xóa ảnh mẫu hệ thống)</small>
              </span>
              <div className="ml-bulkbar__actions">
                <button
                  type="button"
                  className="ml-btn ml-btn--outline ml-btn--sm"
                  disabled={filteredUploadItems.length === 0 || deletingBulk}
                  onClick={onSelectAllUploads}
                >
                  Chọn tất cả ({filteredUploadItems.length})
                </button>
                <button
                  type="button"
                  className="ml-btn ml-btn--outline ml-btn--sm"
                  disabled={selectedIds.size === 0 || deletingBulk}
                  onClick={onClearSelectedIds}
                >
                  Bỏ chọn
                </button>
                <button
                  type="button"
                  className="ml-btn ml-btn--danger ml-btn--sm"
                  disabled={selectedIds.size === 0 || deletingBulk}
                  onClick={() => void onBulkDelete()}
                >
                  {deletingBulk ? 'Đang xóa...' : `Xóa đã chọn (${selectedIds.size})`}
                </button>
              </div>
            </div>
          )}

          <div className="ml-split">
            <div className="ml-grid-scroll">
              {filteredItems.length === 0 ? (
                <div className="ml-empty">
                  {loading
                    ? 'Đang tải thư viện ảnh...'
                    : folder === 'uploads'
                      ? 'Chưa có ảnh tải lên nào. Hãy chuyển sang tab "+ Tải ảnh từ máy tính" để thêm ảnh mới!'
                      : 'Không tìm thấy ảnh phù hợp.'}
                </div>
              ) : (
                <div className="ml-grid">
                  {filteredItems.map((item) => {
                    const isSelected = activeItem?.url === item.url;
                    const isBulkChecked = selectedIds.has(item.id);
                    const handleCardClick = () => {
                      if (selectMode) {
                        if (item.isUpload) {
                          toggleSelectId(item.id);
                          setSelectedUrl(item.url);
                        } else {
                          toast?.('Ảnh mẫu hệ thống không thể xóa — hãy chọn ảnh có nhãn "Đã tải lên".', 'info');
                        }
                        return;
                      }
                      setSelectedUrl(item.url);
                    };
                    return (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        className={`ml-card ${!selectMode && isSelected ? 'is-selected' : ''} ${selectMode && isBulkChecked ? 'is-bulk-selected' : ''} ${selectMode && !item.isUpload ? 'is-builtin-dim' : ''}`}
                        onClick={handleCardClick}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleCardClick();
                          }
                        }}
                        onDoubleClick={() => {
                          if (!selectMode && mode === 'pick') {
                            onSelect?.(item.url, item);
                            onClose?.();
                          }
                        }}
                        title={
                          selectMode
                            ? item.isUpload
                              ? 'Bấm để chọn/bỏ chọn xóa ảnh này'
                              : 'Ảnh mẫu hệ thống (không thể xóa)'
                            : mode === 'pick'
                              ? `${item.title} (Nhấp đúp để chọn nhanh)`
                              : item.title
                        }
                      >
                        <span className="ml-card__media">
                          <img src={item.url} alt={item.title} loading="lazy" />
                          {item.isUpload && <span className="ml-card__tag ml-card__tag--upload">Đã tải lên</span>}
                          {selectMode ? (
                            item.isUpload ? (
                              <span
                                className={`ml-card__checkbox ${isBulkChecked ? 'is-checked' : ''}`}
                                aria-hidden="true"
                              >
                                {isBulkChecked ? '✓' : ''}
                              </span>
                            ) : (
                              <span className="ml-card__tag">Ảnh mẫu</span>
                            )
                          ) : (
                            <>
                              {isSelected && <span className="ml-card__check" aria-hidden="true">✓</span>}
                              {item.isUpload && (
                                <button
                                  type="button"
                                  className="ml-card__del"
                                  title={`Xóa ảnh "${item.title}"`}
                                  aria-label={`Xóa ảnh "${item.title}"`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void onDeleteUpload(item);
                                  }}
                                >
                                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                                    <polyline points="3 6 5 6 21 6" />
                                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                                    <path d="M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                                  </svg>
                                </button>
                              )}
                            </>
                          )}
                        </span>
                        <span className="ml-card__caption">{item.title}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Inspector */}
            <aside className="ml-inspector" aria-label="Chi tiết ảnh đang chọn">
              {activeItem ? (
                <>
                  <div className="ml-inspector__preview">
                    <img src={activeItem.url} alt={activeItem.title} />
                  </div>
                  <h3 className="ml-inspector__title">{activeItem.title}</h3>
                  <div className="ml-inspector__facts">
                    <span>
                      Nguồn: <strong>{activeItem.isUpload ? 'Ảnh tải lên (Lưu DB)' : 'Thư viện Osaka Spa'}</strong>
                    </span>
                    {activeItem.width && activeItem.height ? (
                      <span>
                        Kích thước: <strong>{activeItem.width} × {activeItem.height}px</strong> ·{' '}
                        {formatBytes(activeItem.sizeBytes)}
                      </span>
                    ) : (
                      <span>Dung lượng: {formatBytes(activeItem.sizeBytes)}</span>
                    )}
                    <span>
                      Đường dẫn: <code>{activeItem.url}</code>
                    </span>
                  </div>

                  {activeItem.isUpload && (
                    <div className="ml-inspector__edit">
                      <label>
                        <span>Tên hiển thị</span>
                        <input
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          placeholder="Nhập tên ảnh..."
                        />
                      </label>
                      <label>
                        <span>Thư mục</span>
                        <select value={editFolder} onChange={(e) => setEditFolder(e.target.value)}>
                          {UPLOAD_FOLDER_OPTIONS.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        type="button"
                        className="ml-btn ml-btn--outline"
                        disabled={savingMeta}
                        onClick={() => void onSaveMeta()}
                      >
                        {savingMeta ? 'Đang lưu...' : 'Lưu tên / thư mục'}
                      </button>
                    </div>
                  )}

                  <div className="ml-inspector__ops">
                    <button
                      type="button"
                      className="ml-btn ml-btn--outline"
                      style={{ flex: 1 }}
                      onClick={() => void onCopyUrl(activeItem.url)}
                    >
                      Copy URL
                    </button>
                    {activeItem.isUpload && (
                      <button
                        type="button"
                        className="ml-btn ml-btn--danger"
                        onClick={() => void onDeleteUpload(activeItem)}
                      >
                        Xóa ảnh
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div className="ml-empty">Chọn một hình ảnh để xem chi tiết.</div>
              )}
            </aside>
          </div>
        </>
      )}

      {/* TAB 2: UPLOAD DROPZONE */}
      {tab === 'upload' && (
        <div className="ml-upload-pane">
          <label className="ml-upload-folder">
            <span>Lưu vào nhóm:</span>
            <select
              value={uploadFolder}
              onChange={(e) => setUploadFolder(e.target.value as MediaFolder)}
              disabled={uploading}
            >
              {UPLOAD_FOLDER_OPTIONS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>

          <div
            className={`ml-dropzone ${dragOver ? 'is-dragover' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            onClick={() => !uploading && fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!uploading) fileInputRef.current?.click();
              }
            }}
          >
            <span className="ml-dropzone__icon" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
            </span>
            <h3>{uploading ? uploadMsg || 'Đang tải ảnh lên...' : 'Kéo thả ảnh vào đây hoặc bấm để chọn tệp'}</h3>
            <p>
              Hỗ trợ JPG, PNG, WEBP, GIF (tối đa 5MB/ảnh, chọn nhiều ảnh cùng lúc). Hệ thống tự tối ưu kích thước và lưu trực tiếp vào cơ sở dữ liệu.
            </p>
            <button type="button" className="ml-btn ml-btn--primary" disabled={uploading}>
              {uploading ? 'Đang xử lý...' : 'Chọn ảnh từ thiết bị'}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                if (e.target.files?.length) void handleUploadFiles(e.target.files);
              }}
            />
          </div>
        </div>
      )}

      {/* Modal Selection Footer */}
      {mode === 'pick' && (
        <div className="ml-dialog__foot">
          <div className="ml-dialog__selected-hint">
            {activeItem ? (
              <>
                <img src={activeItem.url} alt="" />
                <span>
                  Đang chọn: <strong>{activeItem.title}</strong>
                </span>
              </>
            ) : (
              <span>Chọn một ảnh từ thư viện hoặc tải ảnh mới lên</span>
            )}
          </div>
          <div className="ml-dialog__foot-btns">
            <button type="button" className="ml-btn ml-btn--outline" onClick={onClose}>
              Hủy
            </button>
            <button
              type="button"
              className="ml-btn ml-btn--primary"
              disabled={!activeItem}
              onClick={() => {
                if (activeItem) {
                  onSelect?.(activeItem.url, activeItem);
                  onClose?.();
                }
              }}
            >
              Chọn ảnh này
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ================= Top-layer Media Library Modal ================= */
export function MediaLibraryModal({
  open,
  initialValue,
  defaultFolder = 'all',
  uploadFolderDefault = 'uploads',
  onSelect,
  onClose,
  onAuthError,
  toast,
}: {
  open: boolean;
  initialValue?: string;
  defaultFolder?: 'all' | MediaFolder;
  uploadFolderDefault?: MediaFolder;
  onSelect: (url: string, item?: { title?: string }) => void;
  onClose: () => void;
  onAuthError?: (err: unknown) => boolean;
  toast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}) {
  useEffect(() => {
    if (!open) return;
    // Capture-phase Escape handler so closing MediaLibraryModal does NOT also close an underlying form modal!
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="ml-overlay"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ml-dialog" role="dialog" aria-modal="true" aria-label="Thư viện ảnh Osaka Spa">
        <div className="ml-dialog__head">
          <h2 className="ml-dialog__title">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
            <span>Thư viện ảnh (Media Library)</span>
          </h2>
          <button type="button" className="ml-dialog__close" onClick={onClose} aria-label="Đóng thư viện ảnh">
            ×
          </button>
        </div>
        <MediaLibraryBrowser
          mode="pick"
          initialValue={initialValue}
          defaultFolder={defaultFolder}
          uploadFolderDefault={uploadFolderDefault}
          onSelect={(url, item) => onSelect(url, item)}
          onClose={onClose}
          onAuthError={onAuthError}
          toast={toast}
        />
      </div>
    </div>,
    document.body,
  );
}

/* ================= Standalone Media Library Page Panel ================= */
export function MediaLibraryPanel({
  onAuthError,
  toast,
}: {
  onAuthError?: (err: unknown) => boolean;
  toast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}) {
  return <MediaLibraryBrowser mode="manage" onAuthError={onAuthError} toast={toast} />;
}

/* ================= Reusable MediaPicker Field ================= */
export function MediaPicker({
  label,
  value,
  onChange,
  theme = 'dark',
  aspect = 'rect',
  defaultFolder = 'all',
  uploadFolder = 'uploads',
  allowEmpty = true,
  placeholder = '/assets/figma/... hoặc https://...',
  onAuthError,
  toast,
}: {
  label?: string;
  value: string;
  onChange: (nextUrl: string) => void;
  theme?: 'dark' | 'light';
  aspect?: 'rect' | 'avatar';
  defaultFolder?: 'all' | MediaFolder;
  uploadFolder?: MediaFolder;
  allowEmpty?: boolean;
  placeholder?: string;
  onAuthError?: (err: unknown) => boolean;
  toast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [quickUploading, setQuickUploading] = useState(false);
  const quickInputRef = useRef<HTMLInputElement>(null);

  const displayName = useMemo(() => {
    if (!value) return 'Chưa chọn hình ảnh';
    const known = findMediaTitle(value);
    if (known) return known;
    if (value.includes('/api/media/')) return 'Ảnh tải lên từ Thư viện Media';
    return value.split('/').pop() || 'Ảnh tùy chỉnh';
  }, [value]);

  const onQuickUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setQuickUploading(true);
    try {
      const opt = await optimizeImageFile(file);
      const uploaded = await api.adminUploadMedia(opt.blob, {
        fileName: opt.fileName,
        folder: uploadFolder,
        width: opt.width,
        height: opt.height,
      });
      onChange(uploaded.url);
      toast?.(`Đã tải lên & chọn ảnh "${uploaded.title}"!`);
    } catch (err) {
      if (!onAuthError?.(err)) {
        const msg = err instanceof ApiError ? err.message : (err as Error).message || 'Không thể tải ảnh lên.';
        toast?.(msg, 'error');
      }
    } finally {
      setQuickUploading(false);
      if (quickInputRef.current) quickInputRef.current.value = '';
    }
  };

  return (
    <div className={`mpicker mpicker--${theme}`}>
      {label && <span className="mpicker__label">{label}</span>}

      <div className="mpicker__box">
        <button
          type="button"
          className={`mpicker__thumb ${aspect === 'avatar' ? 'mpicker__thumb--avatar' : ''}`}
          onClick={() => setLibraryOpen(true)}
          title="Bấm để mở Thư viện ảnh"
        >
          {value ? (
            <>
              <img src={value} alt={displayName} />
              <span className="mpicker__thumb-hover">Đổi ảnh</span>
            </>
          ) : (
            <span className="mpicker__thumb-empty">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
              <span>Chưa có ảnh</span>
            </span>
          )}
        </button>

        <div className="mpicker__meta">
          <div className="mpicker__info">
            <span className="mpicker__name">{displayName}</span>
            <span className="mpicker__url-preview">{value || 'Chọn ảnh từ thư viện hoặc tải lên từ thiết bị'}</span>
          </div>

          <div className="mpicker__actions">
            <button
              type="button"
              className="mpicker__btn mpicker__btn--primary"
              onClick={() => setLibraryOpen(true)}
            >
              Thư viện ảnh
            </button>
            <button
              type="button"
              className="mpicker__btn mpicker__btn--ghost"
              disabled={quickUploading}
              onClick={() => quickInputRef.current?.click()}
            >
              {quickUploading ? 'Đang tải...' : 'Tải ảnh lên'}
            </button>
            <button
              type="button"
              className="mpicker__btn mpicker__btn--ghost"
              onClick={() => setShowUrlInput((v) => !v)}
            >
              {showUrlInput ? 'Ẩn URL' : 'Nhập URL'}
            </button>
            {allowEmpty && value && (
              <button
                type="button"
                className="mpicker__btn mpicker__btn--danger"
                onClick={() => onChange('')}
              >
                Xóa ảnh
              </button>
            )}
          </div>

          <input
            ref={quickInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => void onQuickUpload(e)}
          />
        </div>
      </div>

      {showUrlInput && (
        <div className="mpicker__url-row">
          <input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            aria-label={label ? `Đường dẫn ${label}` : 'Đường dẫn ảnh'}
          />
        </div>
      )}

      <MediaLibraryModal
        open={libraryOpen}
        initialValue={value}
        defaultFolder={defaultFolder}
        uploadFolderDefault={uploadFolder}
        onSelect={(url) => onChange(url)}
        onClose={() => setLibraryOpen(false)}
        onAuthError={onAuthError}
        toast={toast}
      />
    </div>
  );
}
