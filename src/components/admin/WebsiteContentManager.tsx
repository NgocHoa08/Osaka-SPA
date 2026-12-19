import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { img } from '../../assets';
import {
  useCatalog,
  type FaqItem,
  type Promotion,
  type ServiceLanding,
  type SiteConfigData,
  type Testimonial,
  type Treatment,
} from '../../context/CatalogContext';
import { activePromotions } from '../../data/content';
import { api, ApiError } from '../../lib/api';
import { priceRange, resolveTreatmentGender, treatmentGenderLabel } from '../../lib/catalog';
import { formatDateVn, formatPriceOrContact, formatVnd, toIsoDate } from '../../lib/format';
import { Button, Modal } from '../ui';
import { BannerAndBranchMediaManager } from './BannerAndBranchMediaManager';
import { MediaPicker } from './MediaLibrary';

export type CmsSubTab = 'pricing' | 'promotions' | 'testimonials' | 'faqs' | 'general' | 'home' | 'banners';

/** Accepts "", "liên hệ", "0", "250000", "250.000", "250,000" -> integer (0 means "Liên hệ", NaN if invalid). */
function parseVndInput(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed || /^li[eê]n\s*h[eệ]$/i.test(trimmed)) return 0;
  const digits = trimmed.replace(/[.,\sđ₫]/gi, '').trim();
  if (!digits) return 0;
  if (!/^\d+$/.test(digits)) return Number.NaN;
  return Number.parseInt(digits, 10);
}

interface WebsiteContentManagerProps {
  onAuthError: (err: unknown) => boolean;
  toast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  activeSection?: CmsSubTab;
  onSectionChange?: (section: CmsSubTab) => void;
  createAction?: { kind: 'treatment' | 'promotion' | 'testimonial' | 'faq'; seq: number } | null;
  hideHeader?: boolean;
}

export function WebsiteContentManager({
  onAuthError,
  toast,
  activeSection,
  onSectionChange,
  createAction,
  hideHeader = false,
}: WebsiteContentManagerProps) {
  const { services, treatments, promotions, testimonials, homeFaqs, siteConfig, reloadCatalog } = useCatalog();
  const [internalTab, setInternalTab] = useState<CmsSubTab>('pricing');
  const subTab = activeSection ?? internalTab;
  const setSubTab = (next: CmsSubTab) => {
    setInternalTab(next);
    onSectionChange?.(next);
  };

  // ================= 1. Treatments & Service Categories =================
  const [treatCatFilter, setTreatCatFilter] = useState<string>('all');
  const [treatSearch, setTreatSearch] = useState('');
  const [inlinePriceId, setInlinePriceId] = useState<string | null>(null);
  const [inlinePriceVal, setInlinePriceVal] = useState('');
  const [savingInlineId, setSavingInlineId] = useState<string | null>(null);
  const [treatModal, setTreatModal] = useState<{
    mode: 'create' | 'edit';
    id?: string;
    categoryId: string;
    name: string;
    duration: string;
    price: string;
    gender: '' | 'nam' | 'nu';
    description: string;
    image: string;
    popular: boolean;
  } | null>(null);
  const [svcModal, setSvcModal] = useState<{
    slug: string;
    name: string;
    tabLabel: string;
    shortDesc: string;
    cardImage: string;
    heroImage: string;
    featured: boolean;
  } | null>(null);

  // ================= 2. Promotions =================
  const [promoModal, setPromoModal] = useState<{
    mode: 'create' | 'edit';
    id?: string;
    title: string;
    excerpt: string;
    image: string;
    discountPercent: string;
    validUntil: string;
    appliesTo: string[];
    detailsText: string;
  } | null>(null);

  // ================= 3. Testimonials =================
  const [reviewModal, setReviewModal] = useState<{
    mode: 'create' | 'edit';
    id?: string;
    name: string;
    location: string;
    rating: string;
    text: string;
    avatar: string;
    photo: string;
  } | null>(null);

  // ================= 4. FAQs =================
  const [faqModal, setFaqModal] = useState<{
    mode: 'create' | 'edit';
    id?: number;
    q: string;
    a: string;
  } | null>(null);

  // ================= 5 & 6. SiteConfig (General + Socials + Home + FAQ) =================
  const [cfgDraft, setCfgDraft] = useState<SiteConfigData>(siteConfig);
  const [bulletsText, setBulletsText] = useState(() => siteConfig.philosophy.bullets.join('\n'));
  const [faqPhoneDraft, setFaqPhoneDraft] = useState(() => siteConfig.faqHotline || siteConfig.site.hotline);
  const [syncGlobalHotline, setSyncGlobalHotline] = useState(true);
  const [togglingServiceSlug, setTogglingServiceSlug] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [modalErr, setModalErr] = useState('');

  useEffect(() => {
    setCfgDraft(siteConfig);
    setBulletsText(siteConfig.philosophy.bullets.join('\n'));
    setFaqPhoneDraft(siteConfig.faqHotline || siteConfig.site.hotline);
  }, [siteConfig]);

  useEffect(() => {
    if (!createAction || !createAction.seq) return;
    setModalErr('');
    if (createAction.kind === 'treatment') {
      setTreatModal({
        mode: 'create',
        categoryId: services[0]?.slug ?? 'massage-tri-lieu',
        name: '',
        duration: '60',
        price: '',
        gender: '',
        description: '',
        image: img.svcTherapy,
        popular: false,
      });
    } else if (createAction.kind === 'promotion') {
      const nextMonth = new Date();
      nextMonth.setMonth(nextMonth.getMonth() + 1);
      setPromoModal({
        mode: 'create',
        title: '',
        excerpt: '',
        image: img.promo1,
        discountPercent: '15',
        validUntil: toIsoDate(nextMonth),
        appliesTo: [],
        detailsText: '',
      });
    } else if (createAction.kind === 'testimonial') {
      setReviewModal({
        mode: 'create',
        name: '',
        location: 'Hà Nội',
        rating: '5',
        text: '',
        avatar: img.avatar1,
        photo: '',
      });
    } else if (createAction.kind === 'faq') {
      setFaqModal({ mode: 'create', q: '', a: '' });
    }
  }, [createAction, services]);

  const filteredTreatments = useMemo(() => {
    const q = treatSearch.trim().toLowerCase();
    return treatments.filter((t) => {
      if (treatCatFilter !== 'all' && t.categoryId !== treatCatFilter) return false;
      if (!q) return true;
      return t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q);
    });
  }, [treatments, treatCatFilter, treatSearch]);

  const activePromoIds = useMemo(
    () => new Set(activePromotions(new Date(), promotions).map((p) => p.id)),
    [promotions],
  );

  // Handlers: Service Category
  const openEditService = (s: ServiceLanding) => {
    setModalErr('');
    setSvcModal({
      slug: s.slug,
      name: s.name,
      tabLabel: s.tabLabel,
      shortDesc: s.shortDesc,
      cardImage: s.cardImage,
      heroImage: s.hero.image,
      featured: s.featured,
    });
  };

  const onSaveService = async (e: FormEvent) => {
    e.preventDefault();
    if (!svcModal) return;
    setBusy(true);
    setModalErr('');
    try {
      await api.adminUpdateServiceCategory(svcModal.slug, {
        name: svcModal.name,
        tabLabel: svcModal.tabLabel,
        shortDesc: svcModal.shortDesc,
        cardImage: svcModal.cardImage,
        heroImage: svcModal.heroImage,
        featured: svcModal.featured,
      });
      await reloadCatalog();
      toast(`Đã cập nhật danh mục "${svcModal.name}"`);
      setSvcModal(null);
    } catch (err) {
      if (!onAuthError(err)) setModalErr(err instanceof ApiError ? err.message : 'Không thể lưu danh mục.');
    } finally {
      setBusy(false);
    }
  };

  const onToggleServiceVisibility = async (s: ServiceLanding) => {
    setTogglingServiceSlug(s.slug);
    const nextVisible = !s.featured;
    try {
      await api.adminUpdateServiceCategory(s.slug, {
        name: s.name,
        tabLabel: s.tabLabel,
        shortDesc: s.shortDesc,
        cardImage: s.cardImage,
        cardImagePos: s.cardImagePos ?? null,
        heroImage: s.hero.image,
        featured: nextVisible,
      });
      await reloadCatalog();
      toast(
        nextVisible
          ? `Đã bật hiển thị danh mục "${s.name}" trên website.`
          : `Đã ẩn danh mục "${s.name}" khỏi Trang chủ, Menu Dịch vụ & Bảng giá.`,
      );
    } catch (err) {
      if (!onAuthError(err)) {
        toast(err instanceof ApiError ? err.message : 'Không thể đổi trạng thái hiển thị danh mục.', 'error');
      }
    } finally {
      setTogglingServiceSlug(null);
    }
  };

  // Handlers: Treatments
  const openCreateTreatment = () => {
    setModalErr('');
    setTreatModal({
      mode: 'create',
      categoryId: treatCatFilter !== 'all' ? treatCatFilter : services[0]?.slug ?? 'massage-tri-lieu',
      name: '',
      duration: '60',
      price: '',
      gender: '',
      description: '',
      image: img.svcTherapy,
      popular: false,
    });
  };

  const openEditTreatment = (t: Treatment) => {
    setModalErr('');
    setTreatModal({
      mode: 'edit',
      id: t.id,
      categoryId: t.categoryId,
      name: t.name,
      duration: String(t.duration),
      price: t.price > 0 ? String(t.price) : '',
      gender: t.gender ?? '',
      description: t.description,
      image: t.image,
      popular: Boolean(t.popular),
    });
  };

  const onSaveTreatment = async (e: FormEvent) => {
    e.preventDefault();
    if (!treatModal) return;
    const parsedPrice = parseVndInput(treatModal.price);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 50_000_000) {
      setModalErr('Giá bán không hợp lệ (nhập số VNĐ từ 0 đến 50.000.000, hoặc để trống để hiển thị "Liên hệ").');
      return;
    }
    const rawDur = treatModal.duration.trim();
    const parsedDuration = rawDur ? Number.parseInt(rawDur, 10) : 60;
    if (!Number.isFinite(parsedDuration) || parsedDuration < 10 || parsedDuration > 360) {
      setModalErr('Thời lượng phải từ 10 đến 360 phút (hoặc để trống để mặc định 60 phút).');
      return;
    }
    setBusy(true);
    setModalErr('');
    try {
      const payload = {
        categoryId: treatModal.categoryId,
        name: treatModal.name.trim(),
        duration: parsedDuration,
        price: parsedPrice,
        gender: treatModal.gender || null,
        description: treatModal.description.trim(),
        image: treatModal.image.trim() || img.svcTherapy,
        popular: treatModal.popular,
      };
      if (treatModal.mode === 'create') {
        const created = await api.adminCreateTreatment(payload);
        if (treatCatFilter !== 'all' && treatCatFilter !== payload.categoryId) {
          setTreatCatFilter(payload.categoryId);
        }
        toast(`Đã thêm liệu trình "${created.name}" (${formatPriceOrContact(created.price)})`);
      } else if (treatModal.id) {
        const updated = await api.adminUpdateTreatment(treatModal.id, payload);
        toast(`Đã cập nhật giá "${updated.name}": ${formatPriceOrContact(updated.price)}`);
      }
      await reloadCatalog();
      setTreatModal(null);
    } catch (err) {
      if (!onAuthError(err)) {
        const msg = err instanceof ApiError ? err.message : 'Không thể lưu liệu trình.';
        setModalErr(msg);
        toast(msg, 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  const onSaveInlinePrice = async (t: Treatment) => {
    const parsedPrice = parseVndInput(inlinePriceVal);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 50_000_000) {
      toast('Giá bán không hợp lệ (nhập số VNĐ hoặc để trống = Liên hệ).', 'error');
      return;
    }
    setSavingInlineId(t.id);
    try {
      const updated = await api.adminUpdateTreatment(t.id, {
        categoryId: t.categoryId,
        name: t.name,
        duration: t.duration,
        price: parsedPrice,
        gender: t.gender ?? null,
        description: t.description,
        image: t.image,
        imagePos: t.imagePos ?? null,
        popular: Boolean(t.popular),
      });
      await reloadCatalog();
      setInlinePriceId(null);
      toast(`Đã đổi giá "${updated.name}" thành ${formatPriceOrContact(updated.price)}`);
    } catch (err) {
      if (!onAuthError(err)) {
        toast(err instanceof ApiError ? err.message : 'Không thể cập nhật giá dịch vụ.', 'error');
      }
    } finally {
      setSavingInlineId(null);
    }
  };

  const onDeleteTreatment = async (t: Treatment) => {
    if (!window.confirm(`Xóa liệu trình "${t.name}" khỏi bảng giá?`)) return;
    try {
      const res = await api.adminDeleteTreatment(t.id);
      await reloadCatalog();
      toast(res.message);
    } catch (err) {
      if (!onAuthError(err)) toast(err instanceof ApiError ? err.message : 'Không thể xóa liệu trình.', 'error');
    }
  };

  // Handlers: Promotions
  const openCreatePromo = () => {
    const nextMonth = new Date(Date.now() + 86_400_000 * 60);
    setModalErr('');
    setPromoModal({
      mode: 'create',
      title: '',
      excerpt: '',
      image: img.promo1,
      discountPercent: '20',
      validUntil: toIsoDate(nextMonth),
      appliesTo: [],
      detailsText: 'Áp dụng tại tất cả 3 cơ sở Osaka Spa.',
    });
  };

  const openEditPromo = (p: Promotion) => {
    setModalErr('');
    setPromoModal({
      mode: 'edit',
      id: p.id,
      title: p.title,
      excerpt: p.excerpt,
      image: p.image,
      discountPercent: String(p.discountPercent),
      validUntil: p.validUntil,
      appliesTo: [...p.appliesTo],
      detailsText: p.details.join('\n'),
    });
  };

  const onSavePromo = async (e: FormEvent) => {
    e.preventDefault();
    if (!promoModal) return;
    setBusy(true);
    setModalErr('');
    try {
      const details = promoModal.detailsText
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean);
      const payload = {
        title: promoModal.title.trim(),
        excerpt: promoModal.excerpt.trim(),
        image: promoModal.image.trim() || img.promo1,
        discountPercent: Number(promoModal.discountPercent) || 0,
        validUntil: promoModal.validUntil,
        appliesTo: promoModal.appliesTo,
        details: details.length ? details : [promoModal.excerpt.trim()],
      };
      if (promoModal.mode === 'create') {
        const created = await api.adminCreatePromotion(payload);
        toast(`Đã tạo ưu đãi "${created.title}"`);
      } else if (promoModal.id) {
        const updated = await api.adminUpdatePromotion(promoModal.id, payload);
        toast(`Đã cập nhật ưu đãi "${updated.title}"`);
      }
      await reloadCatalog();
      setPromoModal(null);
    } catch (err) {
      if (!onAuthError(err)) setModalErr(err instanceof ApiError ? err.message : 'Không thể lưu ưu đãi.');
    } finally {
      setBusy(false);
    }
  };

  const onDeletePromo = async (p: Promotion) => {
    if (!window.confirm(`Xóa chương trình ưu đãi "${p.title}"?`)) return;
    try {
      const res = await api.adminDeletePromotion(p.id);
      await reloadCatalog();
      toast(res.message);
    } catch (err) {
      if (!onAuthError(err)) toast(err instanceof ApiError ? err.message : 'Không thể xóa ưu đãi.', 'error');
    }
  };

  // Handlers: Testimonials
  const openCreateReview = () => {
    setModalErr('');
    setReviewModal({
      mode: 'create',
      name: '',
      location: 'TP Hà Nội',
      rating: '5',
      text: '',
      avatar: img.avatar1,
      photo: img.review1,
    });
  };

  const openEditReview = (t: Testimonial) => {
    setModalErr('');
    setReviewModal({
      mode: 'edit',
      id: t.id,
      name: t.name,
      location: t.location,
      rating: String(t.rating),
      text: t.text,
      avatar: t.avatar,
      photo: t.photo ?? '',
    });
  };

  const onSaveReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewModal) return;
    setBusy(true);
    setModalErr('');
    try {
      const payload = {
        name: reviewModal.name.trim(),
        location: reviewModal.location.trim(),
        rating: Number(reviewModal.rating) || 5,
        text: reviewModal.text.trim(),
        avatar: reviewModal.avatar.trim() || img.avatar1,
        photo: reviewModal.photo.trim() || null,
      };
      if (reviewModal.mode === 'create') {
        await api.adminCreateTestimonial(payload);
        toast(`Đã thêm đánh giá của "${payload.name}"`);
      } else if (reviewModal.id) {
        await api.adminUpdateTestimonial(reviewModal.id, payload);
        toast(`Đã cập nhật đánh giá của "${payload.name}"`);
      }
      await reloadCatalog();
      setReviewModal(null);
    } catch (err) {
      if (!onAuthError(err)) setModalErr(err instanceof ApiError ? err.message : 'Không thể lưu đánh giá.');
    } finally {
      setBusy(false);
    }
  };

  const onDeleteReview = async (t: Testimonial) => {
    if (!window.confirm(`Xóa đánh giá của khách hàng "${t.name}"?`)) return;
    try {
      const res = await api.adminDeleteTestimonial(t.id);
      await reloadCatalog();
      toast(res.message);
    } catch (err) {
      if (!onAuthError(err)) toast(err instanceof ApiError ? err.message : 'Không thể xóa đánh giá.', 'error');
    }
  };

  // Handlers: FAQs
  const openCreateFaq = () => {
    setModalErr('');
    setFaqModal({ mode: 'create', q: '', a: '' });
  };

  const openEditFaq = (f: FaqItem) => {
    setModalErr('');
    setFaqModal({ mode: 'edit', id: f.id, q: f.q, a: f.a });
  };

  const onSaveFaq = async (e: FormEvent) => {
    e.preventDefault();
    if (!faqModal) return;
    setBusy(true);
    setModalErr('');
    try {
      if (faqModal.mode === 'create') {
        await api.adminCreateFaq({ q: faqModal.q.trim(), a: faqModal.a.trim() });
        toast('Đã thêm câu hỏi thường gặp');
      } else if (faqModal.id) {
        await api.adminUpdateFaq(faqModal.id, { q: faqModal.q.trim(), a: faqModal.a.trim() });
        toast('Đã cập nhật câu hỏi thường gặp');
      }
      await reloadCatalog();
      setFaqModal(null);
    } catch (err) {
      if (!onAuthError(err)) setModalErr(err instanceof ApiError ? err.message : 'Không thể lưu FAQ.');
    } finally {
      setBusy(false);
    }
  };

  const onDeleteFaq = async (f: FaqItem) => {
    if (!f.id) return;
    if (!window.confirm(`Xóa câu hỏi "${f.q}"?`)) return;
    try {
      const res = await api.adminDeleteFaq(f.id);
      await reloadCatalog();
      toast(res.message);
    } catch (err) {
      if (!onAuthError(err)) toast(err instanceof ApiError ? err.message : 'Không thể xóa FAQ.', 'error');
    }
  };

  // Handlers: SiteConfig (General, Socials, Home Philosophy, Stats, Banners & Gallery)
  const saveSiteConfig = async () => {
    setBusy(true);
    try {
      const hotlineRaw = cfgDraft.site.hotline.replace(/\D/g, '') || cfgDraft.site.hotlineRaw;
      const bullets = bulletsText
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean);
      const next: SiteConfigData = {
        ...cfgDraft,
        site: { ...cfgDraft.site, hotlineRaw },
        philosophy: {
          ...cfgDraft.philosophy,
          bullets: bullets.length ? bullets : cfgDraft.philosophy.bullets,
        },
      };
      await api.adminUpdateSiteConfig(next);
      await reloadCatalog();
      toast('Đã lưu nội dung & cấu hình website! Thay đổi đã cập nhật trực tiếp lên trang.');
    } catch (err) {
      if (!onAuthError(err)) toast(err instanceof ApiError ? err.message : 'Không thể lưu cấu hình website.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const onSaveSiteConfig = async (e: FormEvent) => {
    e.preventDefault();
    await saveSiteConfig();
  };

  const onSaveFaqSettings = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedPhone = faqPhoneDraft.trim();
    if (!cleanedPhone) {
      toast('Vui lòng nhập số điện thoại hỗ trợ.', 'error');
      return;
    }
    setBusy(true);
    try {
      const nextHotline = syncGlobalHotline ? cleanedPhone : cfgDraft.site.hotline;
      const nextHotlineRaw = nextHotline.replace(/\D/g, '') || cfgDraft.site.hotlineRaw;
      const next: SiteConfigData = {
        ...cfgDraft,
        site: {
          ...cfgDraft.site,
          hotline: nextHotline,
          hotlineRaw: nextHotlineRaw,
        },
        faqHotline: cleanedPhone,
      };
      await api.adminUpdateSiteConfig(next);
      await reloadCatalog();
      toast('Đã cập nhật hình ảnh & số điện thoại mục Câu hỏi thường gặp!');
    } catch (err) {
      if (!onAuthError(err)) {
        toast(err instanceof ApiError ? err.message : 'Không thể lưu cấu hình Câu hỏi thường gặp.', 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="cms-panel">
      {!hideHeader && (
        <>
          <div className="admin-config__head">
            <div>
              <h2 className="display gold-text section-title" style={{ fontSize: 30 }}>
                Quản lý nội dung Website
              </h2>
              <p className="admin-head__sub">
                Chỉnh sửa bảng giá dịch vụ, chương trình ưu đãi, đánh giá khách hàng, câu hỏi thường gặp, hotline &amp; mạng xã hội — cập nhật ngay lên website.
              </p>
            </div>
          </div>

          <div className="branch-chips" role="tablist" aria-label="Danh mục nội dung website" style={{ marginBottom: 20 }}>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'pricing'}
              className={`branch-chip ${subTab === 'pricing' ? 'is-active' : ''}`}
              onClick={() => setSubTab('pricing')}
            >
              Dịch vụ &amp; Bảng giá ({treatments.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'promotions'}
              className={`branch-chip ${subTab === 'promotions' ? 'is-active' : ''}`}
              onClick={() => setSubTab('promotions')}
            >
              Ưu đãi ({promotions.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'testimonials'}
              className={`branch-chip ${subTab === 'testimonials' ? 'is-active' : ''}`}
              onClick={() => setSubTab('testimonials')}
            >
              Đánh giá khách ({testimonials.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'faqs'}
              className={`branch-chip ${subTab === 'faqs' ? 'is-active' : ''}`}
              onClick={() => setSubTab('faqs')}
            >
              Câu hỏi thường gặp ({homeFaqs.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'general'}
              className={`branch-chip ${subTab === 'general' ? 'is-active' : ''}`}
              onClick={() => setSubTab('general')}
            >
              Thông tin chung &amp; MXH
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'home'}
              className={`branch-chip ${subTab === 'home' ? 'is-active' : ''}`}
              onClick={() => setSubTab('home')}
            >
              Trang chủ (Triết lý &amp; Con số)
            </button>
          </div>
        </>
      )}

      {/* ================= SUB-TAB 1: SERVICES & PRICING ================= */}
      {subTab === 'pricing' && (
        <div className="cms-stack">
          <div className="art-card" id="cms-pricing-table">
            <div className="admin-config__head" style={{ marginBottom: 14 }}>
              <div>
                <h3 className="art-card__title" style={{ margin: 0 }}>
                  Bảng giá liệu trình ({filteredTreatments.length})
                </h3>
                <small style={{ color: '#64748b' }}>
                  Bấm trực tiếp vào giá tiền để sửa nhanh tại chỗ, hoặc bấm <strong>Sửa</strong> để chỉnh đầy đủ tên, thời lượng, ảnh và mô tả.
                </small>
              </div>
              <Button arrow={false} onClick={openCreateTreatment}>
                + Thêm liệu trình
              </Button>
            </div>
            <div className="toolbar">
              <div className="toolbar__group">
                <select
                  className="select"
                  aria-label="Lọc theo danh mục dịch vụ"
                  value={treatCatFilter}
                  onChange={(e) => setTreatCatFilter(e.target.value)}
                >
                  <option value="all">Tất cả danh mục ({treatments.length})</option>
                  {services.map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <input
                  className="input"
                  placeholder="Tìm tên liệu trình..."
                  aria-label="Tìm liệu trình"
                  value={treatSearch}
                  onChange={(e) => setTreatSearch(e.target.value)}
                />
              </div>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Liệu trình</th>
                    <th>Danh mục</th>
                    <th>Thời lượng</th>
                    <th>Giá bán (bấm để sửa nhanh)</th>
                    <th>Đối tượng</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTreatments.map((t) => {
                    const editingInline = inlinePriceId === t.id;
                    const savingInline = savingInlineId === t.id;
                    return (
                      <tr key={t.id}>
                        <td>
                          <div className="art-row-cell">
                            <img src={t.image} alt="" className="art-row-thumb" />
                            <div>
                              <strong>{t.name}</strong>
                              {t.popular && <span className="self-tag">Nổi bật</span>}
                              <br />
                              <small style={{ opacity: 0.72 }}>{t.description.slice(0, 72)}</small>
                            </div>
                          </div>
                        </td>
                        <td>{services.find((s) => s.slug === t.categoryId)?.tabLabel ?? t.categoryId}</td>
                        <td>{t.duration} phút</td>
                        <td>
                          {editingInline ? (
                            <div className="inline-price">
                              <input
                                className="input inline-price__input"
                                inputMode="numeric"
                                placeholder="Trống = Liên hệ"
                                aria-label={`Giá mới cho ${t.name}`}
                                value={inlinePriceVal}
                                onChange={(e) => setInlinePriceVal(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    void onSaveInlinePrice(t);
                                  } else if (e.key === 'Escape') {
                                    setInlinePriceId(null);
                                  }
                                }}
                                autoFocus
                              />
                              <button
                                type="button"
                                className="btn btn--gold"
                                disabled={savingInline}
                                onClick={() => void onSaveInlinePrice(t)}
                              >
                                {savingInline ? '...' : 'Lưu'}
                              </button>
                              <button
                                type="button"
                                className="btn btn--outline"
                                disabled={savingInline}
                                onClick={() => setInlinePriceId(null)}
                                aria-label="Hủy sửa giá"
                              >
                                ✕
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="inline-price__trigger"
                              title="Bấm để sửa nhanh giá dịch vụ này (để trống sẽ hiển thị Liên hệ)"
                              onClick={() => {
                                setInlinePriceId(t.id);
                                setInlinePriceVal(t.price > 0 ? String(t.price) : '');
                              }}
                            >
                              <strong>{formatPriceOrContact(t.price)}</strong>
                              <span className="inline-price__hint">Sửa giá</span>
                            </button>
                          )}
                        </td>
                        <td>{treatmentGenderLabel(resolveTreatmentGender(t))}</td>
                        <td>
                          <div className="table-actions">
                            <button type="button" className="btn btn--gold" onClick={() => openEditTreatment(t)}>
                              Sửa
                            </button>
                            <button type="button" className="btn btn--outline" onClick={() => onDeleteTreatment(t)}>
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

          <div className="art-card">
            <h3 className="art-card__title">Danh mục dịch vụ chính ({services.length})</h3>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Danh mục</th>
                    <th>Khoảng giá hiện tại</th>
                    <th>Mô tả ngắn</th>
                    <th>Hiển thị trên web</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {services.map((s) => {
                    const r = priceRange(s.slug, treatments);
                    const toggling = togglingServiceSlug === s.slug;
                    return (
                      <tr key={s.slug} className={!s.featured ? 'art-row--inactive' : ''}>
                        <td>
                          <div className="art-row-cell">
                            <img src={s.cardImage} alt="" className="art-row-thumb" />
                            <div>
                              <strong>{s.name}</strong>
                              <br />
                              <small style={{ opacity: 0.72 }}>/dich-vu/{s.slug}</small>
                            </div>
                          </div>
                        </td>
                        <td>
                          {r ? (
                            <>
                              <strong style={{ color: 'var(--c-gold)' }}>
                                {r.min === 0
                                  ? 'Liên hệ'
                                  : r.min === r.max
                                    ? formatVnd(r.min)
                                    : `${formatVnd(r.min)} – ${formatVnd(r.max)}`}
                              </strong>
                              <br />
                              <small style={{ opacity: 0.72 }}>{r.count} liệu trình</small>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td style={{ maxWidth: 300 }}>{s.shortDesc}</td>
                        <td>
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: toggling ? 'wait' : 'pointer' }}>
                            <input
                              type="checkbox"
                              className="art-form-checkbox"
                              checked={s.featured}
                              disabled={toggling}
                              aria-label={`Hiển thị danh mục ${s.name} trên website`}
                              onChange={() => void onToggleServiceVisibility(s)}
                            />
                            <span className={`status ${s.featured ? 'status--confirmed' : 'status--cancelled'}`}>
                              {s.featured ? 'Đang hiện' : 'Đang ẩn'}
                            </span>
                          </label>
                        </td>
                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              className="btn btn--gold"
                              onClick={() => {
                                setTreatCatFilter(s.slug);
                                document.getElementById('cms-pricing-table')?.scrollIntoView({ behavior: 'smooth' });
                              }}
                            >
                              Sửa giá ({r?.count ?? 0})
                            </button>
                            <button type="button" className="btn btn--outline" onClick={() => openEditService(s)}>
                              Sửa danh mục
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
        </div>
      )}

      {/* ================= SUB-TAB 2: PROMOTIONS ================= */}
      {subTab === 'promotions' && (
        <div className="art-card">
          <div className="admin-config__head" style={{ marginBottom: 14 }}>
            <div>
              <h3 className="art-card__title" style={{ marginBottom: 2 }}>
                Chương trình ưu đãi &amp; khuyến mãi
              </h3>
              <small style={{ opacity: 0.78 }}>
                Các ưu đãi còn hạn sẽ tự động hiển thị trên Trang chủ; ưu đãi quá hạn tự ẩn khỏi trang khách.
              </small>
            </div>
            <Button arrow={false} onClick={openCreatePromo}>
              + Thêm ưu đãi
            </Button>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Chương trình ưu đãi</th>
                  <th>Giảm</th>
                  <th>Hạn áp dụng</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {promotions.map((p) => {
                  const isActive = activePromoIds.has(p.id);
                  return (
                    <tr key={p.id}>
                      <td>
                        <div className="art-row-cell">
                          <img src={p.image} alt="" className="art-row-thumb" />
                          <div>
                            <strong>{p.title}</strong>
                            <br />
                            <small style={{ opacity: 0.75 }}>{p.excerpt.slice(0, 80)}</small>
                          </div>
                        </div>
                      </td>
                      <td style={{ color: 'var(--c-gold)', fontWeight: 700 }}>-{p.discountPercent}%</td>
                      <td>{formatDateVn(p.validUntil)}</td>
                      <td>
                        <span className={`status ${isActive ? 'status--confirmed' : 'status--cancelled'}`}>
                          {isActive ? 'Đang chạy' : 'Hết hạn'}
                        </span>
                      </td>
                      <td>
                        <div className="table-actions">
                          <button type="button" className="btn btn--gold" onClick={() => openEditPromo(p)}>
                            Sửa
                          </button>
                          <button type="button" className="btn btn--outline" onClick={() => onDeletePromo(p)}>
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
      )}

      {/* ================= SUB-TAB 3: TESTIMONIALS ================= */}
      {subTab === 'testimonials' && (
        <div className="art-card">
          <div className="admin-config__head" style={{ marginBottom: 14 }}>
            <h3 className="art-card__title" style={{ margin: 0 }}>
              Đánh giá từ khách hàng
            </h3>
            <Button arrow={false} onClick={openCreateReview}>
              + Thêm đánh giá
            </Button>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Khách hàng</th>
                  <th>Sao</th>
                  <th>Nội dung đánh giá</th>
                  <th>Ảnh thực tế</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {testimonials.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <div className="art-row-cell">
                        <img
                          src={t.avatar}
                          alt=""
                          style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover' }}
                        />
                        <div>
                          <strong>{t.name}</strong>
                          <br />
                          <small style={{ opacity: 0.75 }}>{t.location}</small>
                        </div>
                      </div>
                    </td>
                    <td style={{ color: 'var(--c-gold)', whiteSpace: 'nowrap' }}>
                      {'★'.repeat(t.rating)}
                      {'☆'.repeat(Math.max(0, 5 - t.rating))}
                    </td>
                    <td style={{ maxWidth: 420 }}>{t.text}</td>
                    <td>{t.photo ? 'Có ảnh' : 'Chỉ văn bản'}</td>
                    <td>
                      <div className="table-actions">
                        <button type="button" className="btn btn--gold" onClick={() => openEditReview(t)}>
                          Sửa
                        </button>
                        <button type="button" className="btn btn--outline" onClick={() => onDeleteReview(t)}>
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 4: FAQs ================= */}
      {subTab === 'faqs' && (
        <div className="cms-stack">
          <form onSubmit={onSaveFaqSettings} className="art-card">
            <div className="admin-config__head" style={{ marginBottom: 14 }}>
              <div>
                <h3 className="art-card__title" style={{ marginBottom: 2 }}>
                  Hình ảnh &amp; Số điện thoại mục Câu hỏi thường gặp
                </h3>
                <small style={{ color: '#64748b' }}>
                  Cập nhật ảnh bên trái và dòng “Vẫn còn thắc mắc? Gọi ...” hiển thị trên Trang chủ, Liên hệ và các trang Dịch vụ.
                </small>
              </div>
              <Button type="submit" arrow={false} disabled={busy}>
                {busy ? 'Đang lưu...' : 'Lưu ảnh & SĐT hỗ trợ'}
              </Button>
            </div>
            <div className="mail-grid">
              <div>
                <MediaPicker
                  label="Ảnh minh họa mục Câu hỏi thường gặp"
                  theme="light"
                  defaultFolder="space"
                  uploadFolder="space"
                  value={cfgDraft.pageBanners.faq}
                  onChange={(url) =>
                    setCfgDraft({
                      ...cfgDraft,
                      pageBanners: { ...cfgDraft.pageBanners, faq: url },
                    })
                  }
                  onAuthError={onAuthError}
                  toast={toast}
                />
              </div>
              <div className="mail-stack">
                <label className="cfg-field">
                  <span>Số điện thoại hỗ trợ (Vẫn còn thắc mắc? Gọi ...)</span>
                  <input
                    className="input"
                    aria-label="Số điện thoại hỗ trợ mục Câu hỏi thường gặp"
                    placeholder="VD: 0912 110 729"
                    value={faqPhoneDraft}
                    onChange={(e) => setFaqPhoneDraft(e.target.value)}
                    required
                  />
                </label>
                <label className="art-form-checkline" style={{ marginTop: 4 }}>
                  <input
                    type="checkbox"
                    className="art-form-checkbox"
                    checked={syncGlobalHotline}
                    onChange={(e) => setSyncGlobalHotline(e.target.checked)}
                  />
                  <span className="art-form-checkhint">
                    Đồng thời cập nhật Hotline chung toàn website (nút gọi nhanh, đầu trang, cuối trang)
                  </span>
                </label>
              </div>
            </div>
          </form>

          <div className="art-card">
            <div className="admin-config__head" style={{ marginBottom: 14 }}>
              <h3 className="art-card__title" style={{ margin: 0 }}>
                Danh sách Câu hỏi thường gặp ({homeFaqs.length})
              </h3>
              <Button arrow={false} onClick={openCreateFaq}>
                + Thêm câu hỏi
              </Button>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Câu hỏi</th>
                    <th>Câu trả lời</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {homeFaqs.map((f, idx) => (
                    <tr key={f.id ?? idx}>
                      <td style={{ minWidth: 240, fontWeight: 600 }}>{f.q}</td>
                      <td>{f.a}</td>
                      <td>
                        <div className="table-actions">
                          <button type="button" className="btn btn--gold" onClick={() => openEditFaq(f)}>
                            Sửa
                          </button>
                          {f.id && (
                            <button type="button" className="btn btn--outline" onClick={() => onDeleteFaq(f)}>
                              Xóa
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 5: GENERAL SITE INFO & SOCIALS ================= */}
      {subTab === 'general' && (
        <form onSubmit={onSaveSiteConfig} className="mail-grid">
          <div className="art-card">
            <h3 className="art-card__title">Thông tin thương hiệu &amp; liên hệ chung</h3>
            <div className="mail-stack">
              <label className="cfg-field">
                <span>Tên thương hiệu</span>
                <input
                  className="input"
                  aria-label="Tên thương hiệu"
                  value={cfgDraft.site.name}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, site: { ...cfgDraft.site, name: e.target.value } })}
                  required
                />
              </label>
              <label className="cfg-field">
                <span>Slogan</span>
                <input
                  className="input"
                  aria-label="Slogan"
                  value={cfgDraft.site.slogan}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, site: { ...cfgDraft.site, slogan: e.target.value } })}
                />
              </label>
              <div className="cfg-row-2">
                <label className="cfg-field">
                  <span>Hotline hiển thị</span>
                  <input
                    className="input"
                    aria-label="Hotline chung"
                    value={cfgDraft.site.hotline}
                    onChange={(e) => setCfgDraft({ ...cfgDraft, site: { ...cfgDraft.site, hotline: e.target.value } })}
                    required
                  />
                </label>
                <label className="cfg-field">
                  <span>Email liên hệ chung</span>
                  <input
                    className="input"
                    type="email"
                    aria-label="Email liên hệ chung"
                    value={cfgDraft.site.email}
                    onChange={(e) => setCfgDraft({ ...cfgDraft, site: { ...cfgDraft.site, email: e.target.value } })}
                  />
                </label>
              </div>
              <label className="cfg-field">
                <span>Giờ mở cửa hiển thị</span>
                <input
                  className="input"
                  aria-label="Giờ mở cửa chung"
                  value={cfgDraft.site.hours}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, site: { ...cfgDraft.site, hours: e.target.value } })}
                />
              </label>
              <label className="cfg-field">
                <span>Dòng bản quyền cuối trang (Footer)</span>
                <input
                  className="input"
                  aria-label="Bản quyền footer"
                  value={cfgDraft.site.copyright}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, site: { ...cfgDraft.site, copyright: e.target.value } })}
                />
              </label>
            </div>
          </div>

          <div className="art-card">
            <h3 className="art-card__title">Liên kết mạng xã hội (Footer &amp; Nút Messenger nổi)</h3>
            <div className="mail-stack">
              {cfgDraft.socials.map((s, idx) => (
                <div key={s.id} className="cfg-row-2">
                  <label className="cfg-field">
                    <span>Tên hiển thị ({s.id})</span>
                    <input
                      className="input"
                      value={s.label}
                      onChange={(e) => {
                        const socials = cfgDraft.socials.map((it, i) =>
                          i === idx ? { ...it, label: e.target.value } : it,
                        );
                        setCfgDraft({ ...cfgDraft, socials });
                      }}
                    />
                  </label>
                  <label className="cfg-field">
                    <span>Đường dẫn URL</span>
                    <input
                      className="input"
                      value={s.href}
                      onChange={(e) => {
                        const socials = cfgDraft.socials.map((it, i) =>
                          i === idx ? { ...it, href: e.target.value } : it,
                        );
                        setCfgDraft({ ...cfgDraft, socials });
                      }}
                    />
                  </label>
                </div>
              ))}
            </div>
            <div className="art-editor__footer">
              <Button type="submit" size="lg" arrow={false} disabled={busy}>
                {busy ? 'Đang lưu...' : 'Lưu thông tin chung & MXH'}
              </Button>
            </div>
          </div>
        </form>
      )}

      {/* ================= SUB-TAB 6: HOME PHILOSOPHY, STATS & TEAM BANNER ================= */}
      {subTab === 'home' && (
        <form onSubmit={onSaveSiteConfig} className="mail-grid">
          <div className="art-card">
            <h3 className="art-card__title">Khối “Triết lý của chúng tôi” (Trang chủ)</h3>
            <div className="mail-stack">
              <label className="cfg-field">
                <span>Dòng chữ viết tay (UTM Sloop 1)</span>
                <input
                  className="input"
                  value={cfgDraft.philosophy.script}
                  onChange={(e) =>
                    setCfgDraft({ ...cfgDraft, philosophy: { ...cfgDraft.philosophy, script: e.target.value } })
                  }
                />
              </label>
              <label className="cfg-field">
                <span>Tiêu đề lớn</span>
                <input
                  className="input"
                  value={cfgDraft.philosophy.title}
                  onChange={(e) =>
                    setCfgDraft({ ...cfgDraft, philosophy: { ...cfgDraft.philosophy, title: e.target.value } })
                  }
                />
              </label>
              <label className="cfg-field">
                <span>Đoạn văn giới thiệu</span>
                <textarea
                  className="input art-textarea"
                  rows={4}
                  value={cfgDraft.philosophy.paragraph}
                  onChange={(e) =>
                    setCfgDraft({ ...cfgDraft, philosophy: { ...cfgDraft.philosophy, paragraph: e.target.value } })
                  }
                />
              </label>
              <label className="cfg-field">
                <span>Các ý nổi bật (mỗi dòng 1 ý)</span>
                <textarea
                  className="input art-textarea"
                  rows={4}
                  value={bulletsText}
                  onChange={(e) => setBulletsText(e.target.value)}
                />
              </label>
              <div className="philo-admin-imgbox mpicker--light">
                <div className="philo-admin-imgbox__head">
                  <span className="mpicker__label" style={{ margin: 0 }}>Kiểu hiển thị ảnh khối Triết lý</span>
                  <div className="philo-admin-mode" role="group" aria-label="Chọn kiểu hiển thị ảnh Triết lý">
                    <button
                      type="button"
                      className={`philo-admin-mode__btn ${(cfgDraft.philosophy.imageMode ?? 'single') === 'single' ? 'is-active' : ''}`}
                      onClick={() =>
                        setCfgDraft({
                          ...cfgDraft,
                          philosophy: { ...cfgDraft.philosophy, imageMode: 'single' },
                        })
                      }
                    >
                      1 ảnh ghép sẵn
                    </button>
                    <button
                      type="button"
                      className={`philo-admin-mode__btn ${cfgDraft.philosophy.imageMode === 'collage' ? 'is-active' : ''}`}
                      onClick={() => {
                        const existing = cfgDraft.philosophy.images ?? [];
                        const padded = [0, 1, 2, 3].map(
                          (idx) =>
                            existing[idx] ??
                            [img.svcTherapy, img.svcBodyMassage, img.whyChoose, img.svcHeadSpa][idx],
                        );
                        setCfgDraft({
                          ...cfgDraft,
                          philosophy: { ...cfgDraft.philosophy, imageMode: 'collage', images: padded },
                        });
                      }}
                    >
                      Ghép 4 ảnh riêng biệt
                    </button>
                  </div>
                </div>

                {(cfgDraft.philosophy.imageMode ?? 'single') === 'single' ? (
                  <>
                    <MediaPicker
                      label="Ảnh minh họa khối Triết lý"
                      theme="light"
                      defaultFolder="promotions"
                      uploadFolder="space"
                      allowEmpty
                      value={cfgDraft.philosophy.image}
                      onChange={(url) =>
                        setCfgDraft({ ...cfgDraft, philosophy: { ...cfgDraft.philosophy, image: url } })
                      }
                      onAuthError={onAuthError}
                      toast={toast}
                    />
                    {!cfgDraft.philosophy.image && (
                      <div className="philo-admin-hint">
                        <span>Đang để trống — nếu lưu, web sẽ dùng lại ảnh ghép mặc định của Osaka Spa.</span>
                        <button
                          type="button"
                          className="mpicker__btn mpicker__btn--ghost"
                          onClick={() =>
                            setCfgDraft({
                              ...cfgDraft,
                              philosophy: { ...cfgDraft.philosophy, image: img.philosophy },
                            })
                          }
                        >
                          Khôi phục ảnh mặc định
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  (() => {
                    const slots = [0, 1, 2, 3].map((idx) => cfgDraft.philosophy.images?.[idx] ?? '');
                    const slotLabels = [
                      'Ô 1 · Trên trái',
                      'Ô 2 · Trên phải',
                      'Ô 3 · Dưới trái',
                      'Ô 4 · Dưới phải',
                    ];
                    const defaultFour = [img.svcTherapy, img.svcBodyMassage, img.whyChoose, img.svcHeadSpa];
                    const setSlot = (idx: number, url: string) => {
                      const nextImages = slots.map((cur, i) => (i === idx ? url : cur));
                      setCfgDraft({
                        ...cfgDraft,
                        philosophy: { ...cfgDraft.philosophy, imageMode: 'collage', images: nextImages },
                      });
                    };
                    const filledCount = slots.filter(Boolean).length;
                    return (
                      <div className="philo-admin-collage">
                        <div className="philo-admin-collage__bar">
                          <span className="philo-admin-collage__count">
                            Đã chọn <strong>{filledCount}/4</strong> ảnh (tự động ghép lưới kèm logo Osaka Spa ở giữa)
                          </span>
                          <div className="philo-admin-collage__ops">
                            <button
                              type="button"
                              className="mpicker__btn mpicker__btn--ghost"
                              onClick={() =>
                                setCfgDraft({
                                  ...cfgDraft,
                                  philosophy: { ...cfgDraft.philosophy, imageMode: 'collage', images: defaultFour },
                                })
                              }
                            >
                              Khôi phục 4 ảnh mẫu
                            </button>
                            {filledCount > 0 && (
                              <button
                                type="button"
                                className="mpicker__btn mpicker__btn--danger"
                                onClick={() =>
                                  setCfgDraft({
                                    ...cfgDraft,
                                    philosophy: { ...cfgDraft.philosophy, imageMode: 'collage', images: ['', '', '', ''] },
                                  })
                                }
                              >
                                Xóa tất cả 4 ảnh
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="philo-admin-preview" aria-label="Xem trước lưới 4 ảnh Triết lý">
                          {slots.map((url, idx) => (
                            <div key={idx} className={`philo-admin-preview__cell ${url ? '' : 'is-empty'}`}>
                              {url ? (
                                <>
                                  <img src={url} alt={slotLabels[idx]} />
                                  <button
                                    type="button"
                                    className="philo-admin-preview__del"
                                    title={`Xóa ${slotLabels[idx]}`}
                                    aria-label={`Xóa ${slotLabels[idx]}`}
                                    onClick={() => setSlot(idx, '')}
                                  >
                                    ×
                                  </button>
                                </>
                              ) : (
                                <span>{slotLabels[idx]} (Trống)</span>
                              )}
                            </div>
                          ))}
                          {filledCount >= 2 && (
                            <span className="philo-admin-preview__badge" aria-hidden="true">
                              <img src={img.logo} alt="" />
                            </span>
                          )}
                        </div>

                        <div className="philo-admin-slots">
                          {slots.map((url, idx) => (
                            <MediaPicker
                              key={idx}
                              label={slotLabels[idx]}
                              theme="light"
                              defaultFolder="space"
                              uploadFolder="space"
                              allowEmpty
                              value={url}
                              onChange={(nextUrl) => setSlot(idx, nextUrl)}
                              onAuthError={onAuthError}
                              toast={toast}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })()
                )}
              </div>
            </div>
          </div>

          <div className="art-card">
            <h3 className="art-card__title">4 Con số nổi bật &amp; Banner đội ngũ</h3>
            <div className="mail-stack">
              {cfgDraft.stats.map((st, idx) => (
                <div key={idx} className="cms-stat-row">
                  <label className="cfg-field">
                    <span>Số #{idx + 1}</span>
                    <input
                      className="input"
                      type="number"
                      value={st.value}
                      onChange={(e) => {
                        const stats = cfgDraft.stats.map((it, i) =>
                          i === idx ? { ...it, value: Number(e.target.value) || 0 } : it,
                        );
                        setCfgDraft({ ...cfgDraft, stats });
                      }}
                    />
                  </label>
                  <label className="cfg-field">
                    <span>Hậu tố</span>
                    <input
                      className="input"
                      value={st.suffix}
                      onChange={(e) => {
                        const stats = cfgDraft.stats.map((it, i) =>
                          i === idx ? { ...it, suffix: e.target.value } : it,
                        );
                        setCfgDraft({ ...cfgDraft, stats });
                      }}
                    />
                  </label>
                  <label className="cfg-field">
                    <span>Nhãn hiển thị</span>
                    <input
                      className="input"
                      value={st.label}
                      onChange={(e) => {
                        const stats = cfgDraft.stats.map((it, i) =>
                          i === idx ? { ...it, label: e.target.value } : it,
                        );
                        setCfgDraft({ ...cfgDraft, stats });
                      }}
                    />
                  </label>
                </div>
              ))}

              <hr style={{ border: 0, borderTop: '1px solid rgba(232,185,89,0.25)', margin: '6px 0' }} />
              <strong style={{ fontSize: 13, color: 'var(--c-gold)' }}>Banner đội ngũ cuối trang:</strong>
              <label className="cfg-field">
                <span>Dòng nhỏ trên tiêu đề</span>
                <input
                  className="input"
                  value={cfgDraft.teamBanner.eyebrow}
                  onChange={(e) =>
                    setCfgDraft({ ...cfgDraft, teamBanner: { ...cfgDraft.teamBanner, eyebrow: e.target.value } })
                  }
                />
              </label>
              <label className="cfg-field">
                <span>Tiêu đề banner</span>
                <input
                  className="input"
                  value={cfgDraft.teamBanner.title}
                  onChange={(e) =>
                    setCfgDraft({ ...cfgDraft, teamBanner: { ...cfgDraft.teamBanner, title: e.target.value } })
                  }
                />
              </label>
              <label className="cfg-field">
                <span>Mô tả banner</span>
                <textarea
                  className="input art-textarea"
                  rows={3}
                  value={cfgDraft.teamBanner.lead}
                  onChange={(e) =>
                    setCfgDraft({ ...cfgDraft, teamBanner: { ...cfgDraft.teamBanner, lead: e.target.value } })
                  }
                />
              </label>
              <MediaPicker
                label="Ảnh nền Banner đội ngũ cuối trang"
                theme="light"
                defaultFolder="promotions"
                uploadFolder="promotions"
                value={cfgDraft.teamBanner.image ?? img.bgTeam}
                onChange={(url) =>
                  setCfgDraft({ ...cfgDraft, teamBanner: { ...cfgDraft.teamBanner, image: url } })
                }
                onAuthError={onAuthError}
                toast={toast}
              />
            </div>
            <div className="art-editor__footer">
              <Button type="submit" size="lg" arrow={false} disabled={busy}>
                {busy ? 'Đang lưu...' : 'Lưu nội dung trang chủ'}
              </Button>
            </div>
          </div>
        </form>
      )}

      {/* ================= SUB-TAB 7: BANNERS & BRANCH IMAGES ================= */}
      {subTab === 'banners' && (
        <BannerAndBranchMediaManager
          cfgDraft={cfgDraft}
          setCfgDraft={setCfgDraft}
          savingSiteConfig={busy}
          onSaveSiteConfig={saveSiteConfig}
          onAuthError={onAuthError}
          toast={toast}
        />
      )}

      {/* ================= MODAL: EDIT SERVICE CATEGORY ================= */}
      <Modal open={Boolean(svcModal)} onClose={() => setSvcModal(null)} label="Sửa danh mục dịch vụ" size="md">
        {svcModal && (
          <div className="bmodal">
            <h2 className="display gold-text bmodal__title" style={{ fontSize: 28 }}>
              Sửa danh mục: {svcModal.name}
            </h2>
            <form className="bform" onSubmit={onSaveService}>
              <div className="bform__field">
                <input
                  className="bform__input"
                  placeholder="Tên danh mục*"
                  aria-label="Tên danh mục"
                  value={svcModal.name}
                  onChange={(e) => setSvcModal({ ...svcModal, name: e.target.value })}
                  required
                />
              </div>
              <div className="bform__field">
                <input
                  className="bform__input"
                  placeholder="Tên ngắn trên tab*"
                  aria-label="Tên tab"
                  value={svcModal.tabLabel}
                  onChange={(e) => setSvcModal({ ...svcModal, tabLabel: e.target.value })}
                  required
                />
              </div>
              <div className="bform__field">
                <textarea
                  className="bform__input art-textarea"
                  rows={3}
                  placeholder="Mô tả ngắn"
                  aria-label="Mô tả ngắn"
                  value={svcModal.shortDesc}
                  onChange={(e) => setSvcModal({ ...svcModal, shortDesc: e.target.value })}
                />
              </div>
              <div className="bform__field">
                <MediaPicker
                  label="Ảnh đại diện danh mục"
                  theme="dark"
                  defaultFolder="services"
                  uploadFolder="services"
                  value={svcModal.cardImage}
                  onChange={(url) => setSvcModal({ ...svcModal, cardImage: url })}
                  onAuthError={onAuthError}
                  toast={toast}
                />
              </div>
              <div className="bform__field">
                <MediaPicker
                  label="Ảnh Banner đầu trang dịch vụ"
                  theme="dark"
                  defaultFolder="services"
                  uploadFolder="services"
                  value={svcModal.heroImage}
                  onChange={(url) => setSvcModal({ ...svcModal, heroImage: url })}
                  onAuthError={onAuthError}
                  toast={toast}
                />
              </div>
              <label className="cfg-check">
                <input
                  type="checkbox"
                  checked={svcModal.featured}
                  onChange={(e) => setSvcModal({ ...svcModal, featured: e.target.checked })}
                />
                <span>Hiển thị danh mục này trên website (Trang chủ, Menu Dịch vụ &amp; Bảng giá)</span>
              </label>
              {modalErr && <p className="bform__error">{modalErr}</p>}
              <div className="bform__submit">
                <Button type="submit" size="lg" arrow={false} disabled={busy}>
                  {busy ? 'Đang lưu...' : 'Lưu danh mục'}
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>

      {/* ================= MODAL: CREATE / EDIT TREATMENT ================= */}
      <Modal
        open={Boolean(treatModal)}
        onClose={() => setTreatModal(null)}
        label={treatModal?.mode === 'edit' ? 'Sửa liệu trình' : 'Thêm liệu trình'}
        size="md"
      >
        {treatModal && (
          <div className="bmodal">
            <h2 className="display gold-text bmodal__title" style={{ fontSize: 28 }}>
              {treatModal.mode === 'edit' ? 'Cập nhật liệu trình' : 'Thêm liệu trình mới'}
            </h2>
            <form className="bform" onSubmit={onSaveTreatment}>
              <div className="bform__field">
                <span className="bform__label">Danh mục dịch vụ</span>
                <select
                  className="bform__input"
                  aria-label="Danh mục liệu trình"
                  value={treatModal.categoryId}
                  onChange={(e) => setTreatModal({ ...treatModal, categoryId: e.target.value })}
                >
                  {services.map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="bform__field">
                <span className="bform__label">Tên liệu trình*</span>
                <input
                  className="bform__input"
                  placeholder="VD: Massage body đá nóng 90 phút"
                  aria-label="Tên liệu trình"
                  value={treatModal.name}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    let nextGender = treatModal.gender;
                    if (treatModal.mode === 'create' && !treatModal.gender) {
                      const inferred = resolveTreatmentGender({ name: nextName, gender: undefined });
                      if (inferred) nextGender = inferred;
                    }
                    setTreatModal({ ...treatModal, name: nextName, gender: nextGender });
                  }}
                  required
                />
              </div>
              <div className="bform__row">
                <div className="bform__field">
                  <span className="bform__label">
                    Giá bán (VNĐ){' '}
                    {Number.isFinite(parseVndInput(treatModal.price)) && (
                      <em className="bform__hint-gold">= {formatPriceOrContact(parseVndInput(treatModal.price))}</em>
                    )}
                  </span>
                  <input
                    className="bform__input"
                    type="text"
                    inputMode="numeric"
                    placeholder="Để trống = Liên hệ (VD: 250.000)"
                    aria-label="Giá liệu trình"
                    value={treatModal.price}
                    onChange={(e) => setTreatModal({ ...treatModal, price: e.target.value })}
                  />
                </div>
                <div className="bform__field">
                  <span className="bform__label">Thời lượng (phút)</span>
                  <input
                    className="bform__input"
                    type="number"
                    min={10}
                    max={360}
                    placeholder="Mặc định 60 phút"
                    aria-label="Thời lượng liệu trình"
                    value={treatModal.duration}
                    onChange={(e) => setTreatModal({ ...treatModal, duration: e.target.value })}
                  />
                </div>
              </div>
              <div className="bform__field">
                <span className="bform__label">Đối tượng áp dụng</span>
                <select
                  className="bform__input"
                  aria-label="Đối tượng"
                  value={treatModal.gender}
                  onChange={(e) => setTreatModal({ ...treatModal, gender: e.target.value as '' | 'nam' | 'nu' })}
                >
                  <option value="">Áp dụng cho cả Nam &amp; Nữ</option>
                  <option value="nu">Dành cho Nữ</option>
                  <option value="nam">Dành cho Nam</option>
                </select>
              </div>
              <div className="bform__field">
                <span className="bform__label">Mô tả ngắn</span>
                <textarea
                  className="bform__input art-textarea"
                  rows={3}
                  placeholder="Mô tả ngắn về liệu trình..."
                  aria-label="Mô tả liệu trình"
                  value={treatModal.description}
                  onChange={(e) => setTreatModal({ ...treatModal, description: e.target.value })}
                />
              </div>
              <div className="bform__field">
                <MediaPicker
                  label="Ảnh minh họa liệu trình"
                  theme="dark"
                  defaultFolder="services"
                  uploadFolder="services"
                  value={treatModal.image}
                  onChange={(url) => setTreatModal({ ...treatModal, image: url })}
                  onAuthError={onAuthError}
                  toast={toast}
                />
              </div>
              <label className="cfg-check">
                <input
                  type="checkbox"
                  checked={treatModal.popular}
                  onChange={(e) => setTreatModal({ ...treatModal, popular: e.target.checked })}
                />
                <span>Đánh dấu liệu trình nổi bật (ưu tiên đầu bảng giá)</span>
              </label>
              {modalErr && <p className="bform__error">{modalErr}</p>}
              <div className="bform__submit">
                <Button type="submit" size="lg" arrow={false} disabled={busy}>
                  {busy ? 'Đang lưu...' : treatModal.mode === 'create' ? 'Thêm liệu trình' : 'Lưu thay đổi'}
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>

      {/* ================= MODAL: CREATE / EDIT PROMOTION ================= */}
      <Modal
        open={Boolean(promoModal)}
        onClose={() => setPromoModal(null)}
        label={promoModal?.mode === 'edit' ? 'Sửa ưu đãi' : 'Thêm ưu đãi'}
        size="md"
      >
        {promoModal && (
          <div className="bmodal">
            <h2 className="display gold-text bmodal__title" style={{ fontSize: 28 }}>
              {promoModal.mode === 'edit' ? 'Cập nhật chương trình ưu đãi' : 'Tạo ưu đãi mới'}
            </h2>
            <form className="bform" onSubmit={onSavePromo}>
              <div className="bform__field">
                <input
                  className="bform__input"
                  placeholder="Tiêu đề ưu đãi*"
                  aria-label="Tiêu đề ưu đãi"
                  value={promoModal.title}
                  onChange={(e) => setPromoModal({ ...promoModal, title: e.target.value })}
                  required
                />
              </div>
              <div className="bform__field">
                <textarea
                  className="bform__input art-textarea"
                  rows={2}
                  placeholder="Mô tả ngắn*"
                  aria-label="Mô tả ưu đãi"
                  value={promoModal.excerpt}
                  onChange={(e) => setPromoModal({ ...promoModal, excerpt: e.target.value })}
                  required
                />
              </div>
              <div className="bform__row">
                <div className="bform__field">
                  <input
                    className="bform__input"
                    type="number"
                    min={0}
                    max={100}
                    placeholder="% giảm giá*"
                    aria-label="Phần trăm giảm giá"
                    value={promoModal.discountPercent}
                    onChange={(e) => setPromoModal({ ...promoModal, discountPercent: e.target.value })}
                    required
                  />
                </div>
                <div className="bform__field">
                  <input
                    className="bform__input"
                    type="date"
                    aria-label="Hạn áp dụng"
                    value={promoModal.validUntil}
                    onChange={(e) => setPromoModal({ ...promoModal, validUntil: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="bform__field">
                <textarea
                  className="bform__input art-textarea"
                  rows={4}
                  placeholder="Chi tiết điều kiện ưu đãi (mỗi dòng 1 ý)..."
                  aria-label="Điều kiện ưu đãi"
                  value={promoModal.detailsText}
                  onChange={(e) => setPromoModal({ ...promoModal, detailsText: e.target.value })}
                />
              </div>
              <div className="bform__field">
                <small style={{ opacity: 0.85, display: 'block', marginBottom: 6 }}>
                  Áp dụng cho danh mục (bỏ trống = áp dụng toàn bộ dịch vụ):
                </small>
                <div className="cms-mini-picker">
                  {services.map((s) => {
                    const checked = promoModal.appliesTo.includes(s.slug);
                    return (
                      <button
                        key={s.slug}
                        type="button"
                        className={`branch-chip ${checked ? 'is-active' : ''}`}
                        onClick={() =>
                          setPromoModal({
                            ...promoModal,
                            appliesTo: checked
                              ? promoModal.appliesTo.filter((x) => x !== s.slug)
                              : [...promoModal.appliesTo, s.slug],
                          })
                        }
                      >
                        {s.tabLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="bform__field">
                <MediaPicker
                  label="Ảnh chương trình ưu đãi"
                  theme="dark"
                  defaultFolder="promotions"
                  uploadFolder="promotions"
                  value={promoModal.image}
                  onChange={(url) => setPromoModal({ ...promoModal, image: url })}
                  onAuthError={onAuthError}
                  toast={toast}
                />
              </div>
              {modalErr && <p className="bform__error">{modalErr}</p>}
              <div className="bform__submit">
                <Button type="submit" size="lg" arrow={false} disabled={busy}>
                  {busy ? 'Đang lưu...' : promoModal.mode === 'create' ? 'Tạo ưu đãi' : 'Lưu ưu đãi'}
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>

      {/* ================= MODAL: CREATE / EDIT TESTIMONIAL ================= */}
      <Modal
        open={Boolean(reviewModal)}
        onClose={() => setReviewModal(null)}
        label={reviewModal?.mode === 'edit' ? 'Sửa đánh giá' : 'Thêm đánh giá'}
        size="md"
      >
        {reviewModal && (
          <div className="bmodal">
            <h2 className="display gold-text bmodal__title" style={{ fontSize: 28 }}>
              {reviewModal.mode === 'edit' ? 'Sửa đánh giá khách hàng' : 'Thêm đánh giá khách hàng'}
            </h2>
            <form className="bform" onSubmit={onSaveReview}>
              <div className="bform__row">
                <div className="bform__field">
                  <input
                    className="bform__input"
                    placeholder="Tên khách hàng*"
                    aria-label="Tên khách hàng"
                    value={reviewModal.name}
                    onChange={(e) => setReviewModal({ ...reviewModal, name: e.target.value })}
                    required
                  />
                </div>
                <div className="bform__field">
                  <input
                    className="bform__input"
                    placeholder="Khu vực (VD: Cầu Giấy, Hà Nội)*"
                    aria-label="Khu vực"
                    value={reviewModal.location}
                    onChange={(e) => setReviewModal({ ...reviewModal, location: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="bform__field">
                <select
                  className="bform__input"
                  aria-label="Số sao"
                  value={reviewModal.rating}
                  onChange={(e) => setReviewModal({ ...reviewModal, rating: e.target.value })}
                >
                  <option value="5">5 sao ★★★★★</option>
                  <option value="4">4 sao ★★★★☆</option>
                  <option value="3">3 sao ★★★☆☆</option>
                  <option value="2">2 sao ★★☆☆☆</option>
                  <option value="1">1 sao ★☆☆☆☆</option>
                </select>
              </div>
              <div className="bform__field">
                <textarea
                  className="bform__input art-textarea"
                  rows={4}
                  placeholder="Nội dung cảm nhận của khách hàng*"
                  aria-label="Nội dung cảm nhận"
                  value={reviewModal.text}
                  onChange={(e) => setReviewModal({ ...reviewModal, text: e.target.value })}
                  required
                />
              </div>
              <div className="bform__field">
                <MediaPicker
                  label="Ảnh đại diện khách hàng"
                  theme="dark"
                  aspect="avatar"
                  defaultFolder="reviews"
                  uploadFolder="reviews"
                  value={reviewModal.avatar}
                  onChange={(url) => setReviewModal({ ...reviewModal, avatar: url })}
                  onAuthError={onAuthError}
                  toast={toast}
                />
              </div>
              <div className="bform__field">
                <MediaPicker
                  label="Ảnh thực tế (có ảnh sẽ hiện trên carousel Trang chủ)"
                  theme="dark"
                  defaultFolder="reviews"
                  uploadFolder="reviews"
                  allowEmpty
                  value={reviewModal.photo}
                  onChange={(url) => setReviewModal({ ...reviewModal, photo: url })}
                  onAuthError={onAuthError}
                  toast={toast}
                />
              </div>
              {modalErr && <p className="bform__error">{modalErr}</p>}
              <div className="bform__submit">
                <Button type="submit" size="lg" arrow={false} disabled={busy}>
                  {busy ? 'Đang lưu...' : reviewModal.mode === 'create' ? 'Thêm đánh giá' : 'Lưu đánh giá'}
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>

      {/* ================= MODAL: CREATE / EDIT FAQ ================= */}
      <Modal
        open={Boolean(faqModal)}
        onClose={() => setFaqModal(null)}
        label={faqModal?.mode === 'edit' ? 'Sửa câu hỏi' : 'Thêm câu hỏi'}
        size="md"
      >
        {faqModal && (
          <div className="bmodal">
            <h2 className="display gold-text bmodal__title" style={{ fontSize: 28 }}>
              {faqModal.mode === 'edit' ? 'Sửa câu hỏi thường gặp' : 'Thêm câu hỏi thường gặp'}
            </h2>
            <form className="bform" onSubmit={onSaveFaq}>
              <div className="bform__field">
                <input
                  className="bform__input"
                  placeholder="Câu hỏi*"
                  aria-label="Câu hỏi"
                  value={faqModal.q}
                  onChange={(e) => setFaqModal({ ...faqModal, q: e.target.value })}
                  required
                />
              </div>
              <div className="bform__field">
                <textarea
                  className="bform__input art-textarea"
                  rows={5}
                  placeholder="Câu trả lời chi tiết*"
                  aria-label="Câu trả lời"
                  value={faqModal.a}
                  onChange={(e) => setFaqModal({ ...faqModal, a: e.target.value })}
                  required
                />
              </div>
              {modalErr && <p className="bform__error">{modalErr}</p>}
              <div className="bform__submit">
                <Button type="submit" size="lg" arrow={false} disabled={busy}>
                  {busy ? 'Đang lưu...' : faqModal.mode === 'create' ? 'Thêm câu hỏi' : 'Lưu câu hỏi'}
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}
