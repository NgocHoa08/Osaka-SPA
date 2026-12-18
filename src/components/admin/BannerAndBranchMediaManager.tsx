import { useEffect, useState } from 'react';
import { img } from '../../assets';
import { useCatalog, type Branch, type ServiceLanding, type SiteConfigData } from '../../context/CatalogContext';
import { api, ApiError, type GalleryPhotoConfig, type HeroSlideConfig, type PageBannersConfig } from '../../lib/api';
import { Button } from '../ui';
import { MediaPicker } from './MediaLibrary';

type BannerTab = 'hero' | 'branches' | 'pages' | 'services';

interface BannerAndBranchMediaManagerProps {
  cfgDraft: SiteConfigData;
  setCfgDraft: (next: SiteConfigData) => void;
  savingSiteConfig: boolean;
  onSaveSiteConfig: () => Promise<void>;
  onAuthError: (err: unknown) => boolean;
  toast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const PAGE_BANNER_FIELDS: {
  key: keyof PageBannersConfig;
  label: string;
  hint: string;
  folder: 'promotions' | 'space' | 'articles';
}[] = [
  {
    key: 'about',
    label: 'Banner trang Về chúng tôi',
    hint: 'Hiển thị đầu trang /ve-chung-toi',
    folder: 'promotions',
  },
  {
    key: 'services',
    label: 'Banner trang Dịch vụ',
    hint: 'Hiển thị đầu trang /dich-vu',
    folder: 'promotions',
  },
  {
    key: 'pricing',
    label: 'Banner trang Bảng giá',
    hint: 'Hiển thị đầu trang /bang-gia',
    folder: 'promotions',
  },
  {
    key: 'blog',
    label: 'Banner trang Cẩm nang làm đẹp',
    hint: 'Hiển thị đầu trang /cam-nang',
    folder: 'articles',
  },
  {
    key: 'contact',
    label: 'Banner trang Liên hệ & Đặt lịch',
    hint: 'Hiển thị đầu trang /lien-he',
    folder: 'space',
  },
  {
    key: 'bookings',
    label: 'Banner trang Tra cứu lịch hẹn',
    hint: 'Hiển thị đầu trang /lich-hen',
    folder: 'space',
  },
  {
    key: 'whyChoose',
    label: 'Ảnh khối “Vì sao chọn Osaka Spa”',
    hint: 'Ảnh minh họa lớn ở Trang chủ & Về chúng tôi',
    folder: 'promotions',
  },
  {
    key: 'faq',
    label: 'Ảnh khối “Câu hỏi thường gặp (FAQ)”',
    hint: 'Ảnh bên trái mục Hỏi đáp trên Trang chủ & Liên hệ',
    folder: 'space',
  },
];

export function BannerAndBranchMediaManager({
  cfgDraft,
  setCfgDraft,
  savingSiteConfig,
  onSaveSiteConfig,
  onAuthError,
  toast,
}: BannerAndBranchMediaManagerProps) {
  const { branches, services, reloadCatalog } = useCatalog();
  const [tab, setTab] = useState<BannerTab>('hero');

  // Local editable image drafts per branch & service landing hero
  const [branchImages, setBranchImages] = useState<Record<string, string>>({});
  const [savingBranchId, setSavingBranchId] = useState<string | null>(null);

  const [serviceHeroImages, setServiceHeroImages] = useState<Record<string, string>>({});
  const [savingSvcSlug, setSavingSvcSlug] = useState<string | null>(null);

  useEffect(() => {
    setBranchImages((prev) => {
      const next: Record<string, string> = {};
      for (const b of branches) {
        next[b.id] = prev[b.id] ?? b.image;
      }
      return next;
    });
  }, [branches]);

  useEffect(() => {
    setServiceHeroImages((prev) => {
      const next: Record<string, string> = {};
      for (const s of services) {
        next[s.slug] = prev[s.slug] ?? s.hero.image;
      }
      return next;
    });
  }, [services]);

  // ================= Hero Slide Handlers =================
  const updateSlide = (idx: number, patch: Partial<HeroSlideConfig>) => {
    const heroSlides = cfgDraft.heroSlides.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    setCfgDraft({ ...cfgDraft, heroSlides });
  };

  const moveSlide = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= cfgDraft.heroSlides.length) return;
    const heroSlides = [...cfgDraft.heroSlides];
    const [item] = heroSlides.splice(idx, 1);
    heroSlides.splice(target, 0, item);
    setCfgDraft({ ...cfgDraft, heroSlides });
  };

  const removeSlide = (idx: number) => {
    if (cfgDraft.heroSlides.length <= 1) {
      toast('Trang chủ cần giữ lại ít nhất 1 banner trượt.', 'error');
      return;
    }
    const heroSlides = cfgDraft.heroSlides.filter((_, i) => i !== idx);
    setCfgDraft({ ...cfgDraft, heroSlides });
  };

  const addSlide = () => {
    const nextSlide: HeroSlideConfig = {
      id: `hero-${Date.now()}`,
      kind: 'image',
      src: img.heroBanner1,
      alt: 'Banner khuyến mãi Osaka Spa',
      to: '/dich-vu',
    };
    setCfgDraft({ ...cfgDraft, heroSlides: [...cfgDraft.heroSlides, nextSlide] });
  };

  // ================= Gallery Photo Handlers =================
  const updateGallery = (idx: number, patch: Partial<GalleryPhotoConfig>) => {
    const gallery = cfgDraft.gallery.map((g, i) => (i === idx ? { ...g, ...patch } : g));
    setCfgDraft({ ...cfgDraft, gallery });
  };

  const moveGallery = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= cfgDraft.gallery.length) return;
    const gallery = [...cfgDraft.gallery];
    const [item] = gallery.splice(idx, 1);
    gallery.splice(target, 0, item);
    setCfgDraft({ ...cfgDraft, gallery });
  };

  const removeGallery = (idx: number) => {
    if (cfgDraft.gallery.length <= 1) {
      toast('Cần giữ lại ít nhất 1 hình ảnh cơ sở.', 'error');
      return;
    }
    const gallery = cfgDraft.gallery.filter((_, i) => i !== idx);
    setCfgDraft({ ...cfgDraft, gallery });
  };

  const addGallery = () => {
    const nextPhoto: GalleryPhotoConfig = {
      id: `gal-${Date.now()}`,
      src: img.gallery5,
      alt: 'Không gian thư giãn Osaka Spa',
    };
    setCfgDraft({ ...cfgDraft, gallery: [...cfgDraft.gallery, nextPhoto] });
  };

  // ================= Branch Representative Image Save =================
  const onSaveBranchImage = async (b: Branch) => {
    const nextImg = (branchImages[b.id] ?? b.image).trim();
    if (!nextImg) {
      toast('Vui lòng chọn hình ảnh cho cơ sở.', 'error');
      return;
    }
    setSavingBranchId(b.id);
    try {
      const updated = await api.adminUpdateBranch(b.id, {
        name: b.name,
        shortName: b.shortName,
        address: b.address,
        phone: b.phone,
        hours: b.hours,
        capacity: b.capacity,
        notificationEmail: b.notificationEmail ?? '',
        image: nextImg,
      });
      setBranchImages((prev) => ({ ...prev, [b.id]: updated.image }));
      await reloadCatalog();
      toast(`Đã cập nhật hình ảnh cho ${updated.name}!`);
    } catch (err) {
      if (!onAuthError(err)) {
        toast(err instanceof ApiError ? err.message : 'Không thể lưu ảnh cơ sở.', 'error');
      }
    } finally {
      setSavingBranchId(null);
    }
  };

  // ================= Service Landing Hero Banner Save =================
  const onSaveServiceHero = async (s: ServiceLanding) => {
    const nextHero = (serviceHeroImages[s.slug] ?? s.hero.image).trim();
    if (!nextHero) {
      toast('Vui lòng chọn hình ảnh banner dịch vụ.', 'error');
      return;
    }
    setSavingSvcSlug(s.slug);
    try {
      const updated = await api.adminUpdateServiceCategory(s.slug, {
        name: s.name,
        tabLabel: s.tabLabel,
        shortDesc: s.shortDesc,
        cardImage: s.cardImage,
        cardImagePos: s.cardImagePos ?? null,
        featured: s.featured,
        heroImage: nextHero,
      });
      setServiceHeroImages((prev) => ({ ...prev, [s.slug]: updated.hero.image }));
      await reloadCatalog();
      toast(`Đã cập nhật banner trang "${updated.name}"!`);
    } catch (err) {
      if (!onAuthError(err)) {
        toast(err instanceof ApiError ? err.message : 'Không thể lưu banner dịch vụ.', 'error');
      }
    } finally {
      setSavingSvcSlug(null);
    }
  };

  return (
    <div className="bmgr">
      {/* Sub-navigation pills */}
      <div className="branch-chips" role="tablist" aria-label="Nhóm Banner và Hình ảnh cơ sở" style={{ marginBottom: 18 }}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'hero'}
          className={`branch-chip ${tab === 'hero' ? 'is-active' : ''}`}
          onClick={() => setTab('hero')}
        >
          Banner trượt Trang chủ ({cfgDraft.heroSlides.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'branches'}
          className={`branch-chip ${tab === 'branches' ? 'is-active' : ''}`}
          onClick={() => setTab('branches')}
        >
          Hình ảnh cơ sở ({branches.length} chi nhánh · {cfgDraft.gallery.length} ảnh không gian)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'pages'}
          className={`branch-chip ${tab === 'pages' ? 'is-active' : ''}`}
          onClick={() => setTab('pages')}
        >
          Banner trang con &amp; Nền (9)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'services'}
          className={`branch-chip ${tab === 'services' ? 'is-active' : ''}`}
          onClick={() => setTab('services')}
        >
          Banner trang Dịch vụ ({services.length})
        </button>
      </div>

      {/* ================= TAB 1: HOME HERO SLIDES ================= */}
      {tab === 'hero' && (
        <div className="art-card">
          <div className="bmgr__head">
            <div>
              <h3 className="art-card__title" style={{ marginBottom: 3 }}>
                Banner trượt đầu Trang chủ (Hero Carousel)
              </h3>
              <small style={{ color: '#64748b' }}>
                Đổi hình ảnh banner trực tiếp từ Thư viện ảnh hoặc tải ảnh mới, sắp xếp thứ tự và thêm/bớt slide hiển thị ngoài trang chủ.
              </small>
            </div>
            <div className="bmgr__head-actions">
              <button type="button" className="btn btn--outline" onClick={addSlide}>
                + Thêm banner trượt
              </button>
              <Button arrow={false} disabled={savingSiteConfig} onClick={() => void onSaveSiteConfig()}>
                {savingSiteConfig ? 'Đang lưu...' : 'Lưu Banner trang chủ'}
              </Button>
            </div>
          </div>

          <div className="bmgr__list">
            {cfgDraft.heroSlides.map((slide, idx) => (
              <div key={slide.id} className="bmgr__item">
                <div className="bmgr__item-bar">
                  <div className="bmgr__item-title">
                    <span className="bmgr__badge">Banner #{idx + 1}</span>
                    <select
                      className="bmgr__kind-select"
                      aria-label={`Kiểu hiển thị Banner ${idx + 1}`}
                      value={slide.kind}
                      onChange={(e) =>
                        updateSlide(idx, {
                          kind: e.target.value as 'image' | 'composed',
                          eyebrow: slide.eyebrow || 'Osaka Spa',
                          title: slide.title || 'Trải nghiệm dưỡng sinh Nhật Bản',
                          text: slide.text || 'Chăm sóc chuyên sâu giúp thư giãn và phục hồi năng lượng.',
                          cta: slide.cta || 'Khám phá ngay',
                        })
                      }
                    >
                      <option value="image">Ảnh banner đầy đủ (chỉ hiển thị ảnh)</option>
                      <option value="composed">Ảnh nền + Chữ tiêu đề &amp; nút bấm</option>
                    </select>
                  </div>
                  <div className="bmgr__item-ops">
                    <button
                      type="button"
                      className="blk-op"
                      disabled={idx === 0}
                      title="Đưa lên trước"
                      aria-label="Đưa banner lên trước"
                      onClick={() => moveSlide(idx, -1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="blk-op"
                      disabled={idx === cfgDraft.heroSlides.length - 1}
                      title="Đưa xuống sau"
                      aria-label="Đưa banner xuống sau"
                      onClick={() => moveSlide(idx, 1)}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="blk-op blk-op--danger"
                      title="Xóa banner"
                      aria-label="Xóa banner"
                      onClick={() => removeSlide(idx)}
                    >
                      ✕
                    </button>
                  </div>
                </div>

                <div className="bmgr__item-body">
                  <MediaPicker
                    label="Hình ảnh banner (khuyến nghị tỉ lệ ngang 16:7 hoặc 1920×720)"
                    theme="light"
                    defaultFolder="promotions"
                    uploadFolder="promotions"
                    value={slide.src}
                    onChange={(url) => updateSlide(idx, { src: url })}
                    onAuthError={onAuthError}
                    toast={toast}
                  />

                  <div className="cfg-row-2" style={{ marginTop: 12 }}>
                    <label className="cfg-field">
                      <span>Đường dẫn khi bấm vào banner</span>
                      <input
                        className="input"
                        placeholder="/ve-chung-toi, /dich-vu, /bang-gia hoặc /#uu-dai"
                        value={slide.to}
                        onChange={(e) => updateSlide(idx, { to: e.target.value })}
                      />
                    </label>
                    <label className="cfg-field">
                      <span>Mô tả ảnh (Alt SEO)</span>
                      <input
                        className="input"
                        placeholder="Mô tả ngắn nội dung banner..."
                        value={slide.alt}
                        onChange={(e) => updateSlide(idx, { alt: e.target.value })}
                      />
                    </label>
                  </div>

                  {slide.kind === 'composed' && (
                    <div className="bmgr__composed-box">
                      <div className="cfg-row-2">
                        <label className="cfg-field">
                          <span>Dòng nhỏ phía trên (Eyebrow)</span>
                          <input
                            className="input"
                            value={slide.eyebrow ?? ''}
                            onChange={(e) => updateSlide(idx, { eyebrow: e.target.value })}
                          />
                        </label>
                        <label className="cfg-field">
                          <span>Chữ trên nút bấm (CTA)</span>
                          <input
                            className="input"
                            value={slide.cta ?? ''}
                            onChange={(e) => updateSlide(idx, { cta: e.target.value })}
                          />
                        </label>
                      </div>
                      <label className="cfg-field">
                        <span>Tiêu đề lớn trên banner</span>
                        <input
                          className="input"
                          value={slide.title ?? ''}
                          onChange={(e) => updateSlide(idx, { title: e.target.value })}
                        />
                      </label>
                      <div className="cfg-row-2">
                        <label className="cfg-field">
                          <span>Mô tả ngắn dưới tiêu đề</span>
                          <input
                            className="input"
                            value={slide.text ?? ''}
                            onChange={(e) => updateSlide(idx, { text: e.target.value })}
                          />
                        </label>
                        <label className="cfg-field">
                          <span>Vị trí lấy nét ảnh nền</span>
                          <select
                            className="select"
                            style={{ height: 38 }}
                            value={slide.pos ?? 'center'}
                            onChange={(e) => updateSlide(idx, { pos: e.target.value })}
                          >
                            <option value="center">Chính giữa (center)</option>
                            <option value="center 25%">Ưu tiên phía trên (center 25%)</option>
                            <option value="center 30%">Trên nhẹ (center 30%)</option>
                            <option value="center 75%">Ưu tiên phía dưới (center 75%)</option>
                            <option value="center 80%">Dưới (center 80%)</option>
                          </select>
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="art-editor__footer">
            <Button arrow={false} size="lg" disabled={savingSiteConfig} onClick={() => void onSaveSiteConfig()}>
              {savingSiteConfig ? 'Đang lưu...' : 'Lưu Banner trang chủ'}
            </Button>
          </div>
        </div>
      )}

      {/* ================= TAB 2: BRANCH IMAGES + SPACE GALLERY ================= */}
      {tab === 'branches' && (
        <div className="bmgr__stack">
          {/* 2A: Representative photo per branch */}
          <div className="art-card">
            <div className="bmgr__head">
              <div>
                <h3 className="art-card__title" style={{ marginBottom: 3 }}>
                  1. Ảnh đại diện từng cơ sở ({branches.length} chi nhánh)
                </h3>
                <small style={{ color: '#64748b' }}>
                  Hiển thị trên thẻ Địa chỉ cơ sở (Trang chủ, Về chúng tôi) và danh sách chọn cơ sở ở các trang Dịch vụ.
                </small>
              </div>
            </div>

            <div className="bmgr__grid-3">
              {branches.map((b) => {
                const imgVal = branchImages[b.id] ?? b.image;
                const isSaving = savingBranchId === b.id;
                const changed = imgVal !== b.image;
                return (
                  <div key={b.id} className="bmgr__branch-card">
                    <div className="bmgr__branch-head">
                      <strong>{b.name}</strong>
                      <small>{b.address}</small>
                    </div>
                    <MediaPicker
                      theme="light"
                      defaultFolder="space"
                      uploadFolder="space"
                      value={imgVal}
                      onChange={(url) => setBranchImages((prev) => ({ ...prev, [b.id]: url }))}
                      onAuthError={onAuthError}
                      toast={toast}
                    />
                    <div className="bmgr__branch-foot">
                      <Button
                        arrow={false}
                        disabled={isSaving}
                        onClick={() => void onSaveBranchImage(b)}
                      >
                        {isSaving ? 'Đang lưu...' : changed ? 'Lưu ảnh mới' : 'Lưu ảnh cơ sở'}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2B: "HÌNH ẢNH CƠ SỞ" gallery strip on Home & About */}
          <div className="art-card">
            <div className="bmgr__head">
              <div>
                <h3 className="art-card__title" style={{ marginBottom: 3 }}>
                  2. Bộ ảnh “Hình ảnh cơ sở” (Trang chủ &amp; Về chúng tôi)
                </h3>
                <small style={{ color: '#64748b' }}>
                  Dải ảnh không gian Spa trượt ngang với chế độ xem phóng to (Lightbox). Bạn có thể đổi ảnh, sửa chú thích hoặc thêm ảnh mới.
                </small>
              </div>
              <div className="bmgr__head-actions">
                <button type="button" className="btn btn--outline" onClick={addGallery}>
                  + Thêm ảnh cơ sở
                </button>
                <Button arrow={false} disabled={savingSiteConfig} onClick={() => void onSaveSiteConfig()}>
                  {savingSiteConfig ? 'Đang lưu...' : 'Lưu bộ ảnh cơ sở'}
                </Button>
              </div>
            </div>

            <div className="bmgr__grid-2">
              {cfgDraft.gallery.map((g, idx) => (
                <div key={g.id} className="bmgr__item">
                  <div className="bmgr__item-bar">
                    <span className="bmgr__badge">Ảnh không gian #{idx + 1}</span>
                    <div className="bmgr__item-ops">
                      <button
                        type="button"
                        className="blk-op"
                        disabled={idx === 0}
                        title="Đưa lên trước"
                        onClick={() => moveGallery(idx, -1)}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="blk-op"
                        disabled={idx === cfgDraft.gallery.length - 1}
                        title="Đưa xuống sau"
                        onClick={() => moveGallery(idx, 1)}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className="blk-op blk-op--danger"
                        title="Xóa ảnh"
                        onClick={() => removeGallery(idx)}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                  <div className="bmgr__item-body">
                    <MediaPicker
                      theme="light"
                      defaultFolder="space"
                      uploadFolder="space"
                      value={g.src}
                      onChange={(url) => updateGallery(idx, { src: url })}
                      onAuthError={onAuthError}
                      toast={toast}
                    />
                    <label className="cfg-field" style={{ marginTop: 10 }}>
                      <span>Chú thích hiển thị khi phóng to ảnh</span>
                      <input
                        className="input"
                        placeholder="VD: Phòng gội đầu dưỡng sinh – Cơ sở Nghĩa Tân"
                        value={g.alt}
                        onChange={(e) => updateGallery(idx, { alt: e.target.value })}
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>

            <div className="art-editor__footer">
              <Button arrow={false} size="lg" disabled={savingSiteConfig} onClick={() => void onSaveSiteConfig()}>
                {savingSiteConfig ? 'Đang lưu...' : 'Lưu bộ ảnh cơ sở'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 3: SUBPAGE & SECTION BANNERS ================= */}
      {tab === 'pages' && (
        <div className="art-card">
          <div className="bmgr__head">
            <div>
              <h3 className="art-card__title" style={{ marginBottom: 3 }}>
                Banner đầu các trang con &amp; Khối nền nổi bật
              </h3>
              <small style={{ color: '#64748b' }}>
                Thay đổi hình banner cho các trang Về chúng tôi, Dịch vụ, Bảng giá, Cẩm nang, Liên hệ, Tra cứu lịch hẹn và Banner đội ngũ cuối trang.
              </small>
            </div>
            <Button arrow={false} disabled={savingSiteConfig} onClick={() => void onSaveSiteConfig()}>
              {savingSiteConfig ? 'Đang lưu...' : 'Lưu banner trang con'}
            </Button>
          </div>

          <div className="bmgr__grid-2">
            {/* Team Banner Background */}
            <div className="bmgr__page-card">
              <div className="bmgr__branch-head">
                <strong>Banner đội ngũ cuối trang</strong>
                <small>Ảnh nền khối “Đôi bàn tay chữa lành mọi mệt nhọc” ở Trang chủ &amp; Về chúng tôi</small>
              </div>
              <MediaPicker
                theme="light"
                defaultFolder="promotions"
                uploadFolder="promotions"
                value={cfgDraft.teamBanner.image ?? img.bgTeam}
                onChange={(url) =>
                  setCfgDraft({
                    ...cfgDraft,
                    teamBanner: { ...cfgDraft.teamBanner, image: url },
                  })
                }
                onAuthError={onAuthError}
                toast={toast}
              />
            </div>

            {/* All 8 Page Banners & Key Section Photos */}
            {PAGE_BANNER_FIELDS.map((field) => (
              <div key={field.key} className="bmgr__page-card">
                <div className="bmgr__branch-head">
                  <strong>{field.label}</strong>
                  <small>{field.hint}</small>
                </div>
                <MediaPicker
                  theme="light"
                  defaultFolder={field.folder}
                  uploadFolder={field.folder}
                  value={cfgDraft.pageBanners[field.key]}
                  onChange={(url) =>
                    setCfgDraft({
                      ...cfgDraft,
                      pageBanners: { ...cfgDraft.pageBanners, [field.key]: url },
                    })
                  }
                  onAuthError={onAuthError}
                  toast={toast}
                />
              </div>
            ))}
          </div>

          <div className="art-editor__footer">
            <Button arrow={false} size="lg" disabled={savingSiteConfig} onClick={() => void onSaveSiteConfig()}>
              {savingSiteConfig ? 'Đang lưu...' : 'Lưu banner trang con'}
            </Button>
          </div>
        </div>
      )}

      {/* ================= TAB 4: SERVICE LANDING HERO BANNERS ================= */}
      {tab === 'services' && (
        <div className="art-card">
          <div className="bmgr__head">
            <div>
              <h3 className="art-card__title" style={{ marginBottom: 3 }}>
                Banner đầu các trang Landing Dịch vụ ({services.length} nhóm)
              </h3>
              <small style={{ color: '#64748b' }}>
                Hình nền lớn hiển thị ở đầu mỗi trang chi tiết dịch vụ (/dich-vu/...).
              </small>
            </div>
          </div>

          <div className="bmgr__grid-2">
            {services.map((s) => {
              const heroVal = serviceHeroImages[s.slug] ?? s.hero.image;
              const isSaving = savingSvcSlug === s.slug;
              const changed = heroVal !== s.hero.image;
              return (
                <div key={s.slug} className="bmgr__branch-card">
                  <div className="bmgr__branch-head">
                    <strong>{s.name}</strong>
                    <small>/dich-vu/{s.slug}</small>
                  </div>
                  <MediaPicker
                    theme="light"
                    defaultFolder="services"
                    uploadFolder="services"
                    value={heroVal}
                    onChange={(url) => setServiceHeroImages((prev) => ({ ...prev, [s.slug]: url }))}
                    onAuthError={onAuthError}
                    toast={toast}
                  />
                  <div className="bmgr__branch-foot">
                    <Button arrow={false} disabled={isSaving} onClick={() => void onSaveServiceHero(s)}>
                      {isSaving ? 'Đang lưu...' : changed ? 'Lưu banner mới' : 'Lưu banner dịch vụ'}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
