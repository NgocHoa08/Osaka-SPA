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
import { formatDateVn, formatVnd, toIsoDate } from '../../lib/format';
import { Button, Modal } from '../ui';

export type CmsSubTab = 'pricing' | 'promotions' | 'testimonials' | 'faqs' | 'general' | 'home';

const IMAGE_PRESETS: { label: string; url: string }[] = [
  { label: 'Gội đầu dưỡng sinh', url: img.svcHeadSpa },
  { label: 'Massage body', url: img.svcBodyMassage },
  { label: 'Massage trị liệu', url: img.svcTherapy },
  { label: 'Chăm sóc da mặt', url: img.svcFacial },
  { label: 'Chăm sóc sắc đẹp', url: img.svcBeauty },
  { label: 'Cổ vai gáy nam', url: img.treatNeckMale },
  { label: 'Massage chân nữ', url: img.treatFootFemale },
  { label: 'Massage chân nam', url: img.treatFootMale },
  { label: 'Ưu đãi 1', url: img.promo1 },
  { label: 'Ưu đãi 2', url: img.promo2 },
  { label: 'Ưu đãi 3', url: img.promo3 },
  { label: 'Triết lý spa', url: img.philosophy },
];

const AVATAR_PRESETS = [
  { label: 'Avatar 1', url: img.avatar1 },
  { label: 'Avatar 2', url: img.avatar2 },
  { label: 'Avatar 3', url: img.avatar3 },
];

const REVIEW_PHOTO_PRESETS = [
  { label: 'Không ảnh', url: '' },
  { label: 'Ảnh khách 1', url: img.review1 },
  { label: 'Ảnh khách 2', url: img.review2 },
  { label: 'Ảnh khách 3', url: img.review3 },
  { label: 'Không gian spa', url: img.branchNghiaTan },
];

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

  // ================= 5 & 6. SiteConfig (General + Socials + Home) =================
  const [cfgDraft, setCfgDraft] = useState<SiteConfigData>(siteConfig);
  const [bulletsText, setBulletsText] = useState(() => siteConfig.philosophy.bullets.join('\n'));
  const [busy, setBusy] = useState(false);
  const [modalErr, setModalErr] = useState('');

  useEffect(() => {
    setCfgDraft(siteConfig);
    setBulletsText(siteConfig.philosophy.bullets.join('\n'));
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
        price: '350000',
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

  // Handlers: Treatments
  const openCreateTreatment = () => {
    setModalErr('');
    setTreatModal({
      mode: 'create',
      categoryId: treatCatFilter !== 'all' ? treatCatFilter : services[0]?.slug ?? 'massage-tri-lieu',
      name: '',
      duration: '60',
      price: '250000',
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
      price: String(t.price),
      gender: t.gender ?? '',
      description: t.description,
      image: t.image,
      popular: Boolean(t.popular),
    });
  };

  const onSaveTreatment = async (e: FormEvent) => {
    e.preventDefault();
    if (!treatModal) return;
    setBusy(true);
    setModalErr('');
    try {
      const payload = {
        categoryId: treatModal.categoryId,
        name: treatModal.name.trim(),
        duration: Number(treatModal.duration) || 60,
        price: Number(treatModal.price) || 0,
        gender: treatModal.gender || null,
        description: treatModal.description.trim(),
        image: treatModal.image.trim() || img.svcTherapy,
        popular: treatModal.popular,
      };
      if (treatModal.mode === 'create') {
        const created = await api.adminCreateTreatment(payload);
        toast(`Đã thêm liệu trình "${created.name}"`);
      } else if (treatModal.id) {
        const updated = await api.adminUpdateTreatment(treatModal.id, payload);
        toast(`Đã cập nhật "${updated.name}" (${formatVnd(updated.price)})`);
      }
      await reloadCatalog();
      setTreatModal(null);
    } catch (err) {
      if (!onAuthError(err)) setModalErr(err instanceof ApiError ? err.message : 'Không thể lưu liệu trình.');
    } finally {
      setBusy(false);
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

  // Handlers: SiteConfig (General, Socials, Home Philosophy & Stats)
  const onSaveSiteConfig = async (e: FormEvent) => {
    e.preventDefault();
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
          <div className="art-card">
            <h3 className="art-card__title">Danh mục dịch vụ chính ({services.length})</h3>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Danh mục</th>
                    <th>Tên tab</th>
                    <th>Mô tả ngắn</th>
                    <th>Nổi bật</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {services.map((s) => (
                    <tr key={s.slug}>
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
                      <td>{s.tabLabel}</td>
                      <td style={{ maxWidth: 320 }}>{s.shortDesc}</td>
                      <td>
                        <span className={`status ${s.featured ? 'status--confirmed' : 'status--pending'}`}>
                          {s.featured ? 'Hiện trang chủ' : 'Ẩn trang chủ'}
                        </span>
                      </td>
                      <td>
                        <button type="button" className="btn btn--outline" onClick={() => openEditService(s)}>
                          Sửa danh mục
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="art-card">
            <div className="admin-config__head" style={{ marginBottom: 14 }}>
              <h3 className="art-card__title" style={{ margin: 0 }}>
                Bảng giá liệu trình ({filteredTreatments.length})
              </h3>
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
                  <option value="all">Tất cả danh mục</option>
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
                    <th>Giá bán</th>
                    <th>Đối tượng</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTreatments.map((t) => (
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
                      <td style={{ color: 'var(--c-gold)', fontWeight: 700 }}>{formatVnd(t.price)}</td>
                      <td>{t.gender === 'nam' ? 'Nam' : t.gender === 'nu' ? 'Nữ' : 'Tất cả'}</td>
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
                  ))}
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
        <div className="art-card">
          <div className="admin-config__head" style={{ marginBottom: 14 }}>
            <h3 className="art-card__title" style={{ margin: 0 }}>
              Câu hỏi thường gặp (Trang chủ &amp; Liên hệ)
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
              <label className="cfg-field">
                <span>URL ảnh minh họa</span>
                <input
                  className="input"
                  value={cfgDraft.philosophy.image}
                  onChange={(e) =>
                    setCfgDraft({ ...cfgDraft, philosophy: { ...cfgDraft.philosophy, image: e.target.value } })
                  }
                />
              </label>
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
            </div>
            <div className="art-editor__footer">
              <Button type="submit" size="lg" arrow={false} disabled={busy}>
                {busy ? 'Đang lưu...' : 'Lưu nội dung trang chủ'}
              </Button>
            </div>
          </div>
        </form>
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
                <input
                  className="bform__input"
                  placeholder="URL ảnh đại diện danh mục"
                  aria-label="Ảnh danh mục"
                  value={svcModal.cardImage}
                  onChange={(e) => setSvcModal({ ...svcModal, cardImage: e.target.value })}
                />
              </div>
              <label className="cfg-check">
                <input
                  type="checkbox"
                  checked={svcModal.featured}
                  onChange={(e) => setSvcModal({ ...svcModal, featured: e.target.checked })}
                />
                <span>Hiển thị trong mục “Dịch vụ nổi bật” ở Trang chủ</span>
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
                <input
                  className="bform__input"
                  placeholder="Tên liệu trình (VD: Massage body đá nóng 90 phút)*"
                  aria-label="Tên liệu trình"
                  value={treatModal.name}
                  onChange={(e) => setTreatModal({ ...treatModal, name: e.target.value })}
                  required
                />
              </div>
              <div className="bform__row">
                <div className="bform__field">
                  <input
                    className="bform__input"
                    type="number"
                    min={0}
                    step={1000}
                    placeholder="Giá (VNĐ)*"
                    aria-label="Giá liệu trình"
                    value={treatModal.price}
                    onChange={(e) => setTreatModal({ ...treatModal, price: e.target.value })}
                    required
                  />
                </div>
                <div className="bform__field">
                  <input
                    className="bform__input"
                    type="number"
                    min={10}
                    max={360}
                    placeholder="Thời lượng (phút)*"
                    aria-label="Thời lượng liệu trình"
                    value={treatModal.duration}
                    onChange={(e) => setTreatModal({ ...treatModal, duration: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="bform__field">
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
                <input
                  className="bform__input"
                  placeholder="URL ảnh minh họa"
                  aria-label="Ảnh liệu trình"
                  value={treatModal.image}
                  onChange={(e) => setTreatModal({ ...treatModal, image: e.target.value })}
                />
                <div className="cms-mini-picker">
                  {IMAGE_PRESETS.slice(0, 8).map((p) => (
                    <button
                      key={p.url}
                      type="button"
                      className={`branch-chip ${treatModal.image === p.url ? 'is-active' : ''}`}
                      onClick={() => setTreatModal({ ...treatModal, image: p.url })}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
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
                <input
                  className="bform__input"
                  placeholder="URL ảnh ưu đãi"
                  aria-label="Ảnh ưu đãi"
                  value={promoModal.image}
                  onChange={(e) => setPromoModal({ ...promoModal, image: e.target.value })}
                />
                <div className="cms-mini-picker">
                  {IMAGE_PRESETS.slice(8).map((p) => (
                    <button
                      key={p.url}
                      type="button"
                      className={`branch-chip ${promoModal.image === p.url ? 'is-active' : ''}`}
                      onClick={() => setPromoModal({ ...promoModal, image: p.url })}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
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
                <small style={{ opacity: 0.85, display: 'block', marginBottom: 4 }}>Chọn ảnh đại diện:</small>
                <div className="cms-mini-picker">
                  {AVATAR_PRESETS.map((a) => (
                    <button
                      key={a.url}
                      type="button"
                      className={`branch-chip ${reviewModal.avatar === a.url ? 'is-active' : ''}`}
                      onClick={() => setReviewModal({ ...reviewModal, avatar: a.url })}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="bform__field">
                <small style={{ opacity: 0.85, display: 'block', marginBottom: 4 }}>
                  Ảnh thực tế (có ảnh sẽ hiện trên carousel Trang chủ):
                </small>
                <input
                  className="bform__input"
                  placeholder="Để trống nếu không kèm ảnh"
                  aria-label="Ảnh thực tế đánh giá"
                  value={reviewModal.photo}
                  onChange={(e) => setReviewModal({ ...reviewModal, photo: e.target.value })}
                />
                <div className="cms-mini-picker">
                  {REVIEW_PHOTO_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      className={`branch-chip ${reviewModal.photo === p.url ? 'is-active' : ''}`}
                      onClick={() => setReviewModal({ ...reviewModal, photo: p.url })}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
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
