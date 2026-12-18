import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { img } from '../assets';
import { articles as fallbackArticles, type Article } from '../data/articles';
import {
  homeFaqs as fallbackFaqs,
  promotions as fallbackPromotions,
  testimonials as fallbackTestimonials,
  type Promotion,
  type Testimonial,
} from '../data/content';
import {
  services as fallbackServices,
  treatments as fallbackTreatments,
  type ServiceLanding,
  type Treatment,
} from '../data/services';
import {
  branches as fallbackBranches,
  gallery as fallbackGallery,
  site as fallbackSite,
  socials as fallbackSocials,
  stats as fallbackStats,
  type Branch,
} from '../data/site';
import {
  api,
  resolveMediaUrl,
  type CatalogData,
  type FaqItem,
  type GalleryPhotoConfig,
  type HeroSlideConfig,
  type PageBannersConfig,
  type SiteConfigData,
} from '../lib/api';

export const defaultHeroSlides: HeroSlideConfig[] = [
  {
    id: 'hero-1',
    kind: 'image',
    src: img.heroBanner1,
    alt: 'OSAKA SPA – Tinh hoa chăm sóc sắc đẹp Nhật Bản, tận tâm cùng cô giáo Tâm Băng',
    to: '/ve-chung-toi',
  },
  {
    id: 'hero-2',
    kind: 'image',
    src: img.heroBanner2,
    alt: 'Hệ thống dưỡng sinh Nhật Bản cùng cô giáo Tâm Băng – Dịch vụ đẳng cấp, mức giá bình dân',
    to: '/dich-vu',
  },
  {
    id: 'hero-3',
    kind: 'composed',
    src: img.landingHero,
    pos: 'center 80%',
    alt: 'Massage trị liệu Osaka Spa',
    eyebrow: 'Massage trị liệu',
    title: 'Đánh thức sự thư thái xua tan mọi căng cứng',
    text: 'Massage cổ, vai, gáy, chân chuyên sâu – chỉ từ 250.000đ.',
    cta: 'Khám phá ngay',
    to: '/dich-vu/massage-tri-lieu',
  },
  {
    id: 'hero-4',
    kind: 'composed',
    src: img.bgTeam,
    pos: 'center 30%',
    alt: 'Ưu đãi đặc biệt Osaka Spa',
    eyebrow: 'Ưu đãi đặc biệt',
    title: 'Giảm đến 50% cho tất cả liệu trình',
    text: 'Thư giãn buổi tối 18:00 – 21:00 tại cả 3 cơ sở Osaka Spa.',
    cta: 'Xem ưu đãi',
    to: '/#uu-dai',
  },
];

export const defaultGalleryPhotos: GalleryPhotoConfig[] = fallbackGallery.map((g, i) => ({
  id: `gal-${i + 1}`,
  src: g.src,
  alt: g.alt,
}));

export const defaultPageBanners: PageBannersConfig = {
  about: img.heroBanner2,
  services: img.bgServices,
  pricing: img.bgPromo,
  blog: img.blogFeatured,
  contact: img.branchLinhNam,
  bookings: img.gallery5,
  whyChoose: img.whyChoose,
  faq: img.gallery5,
};

export const defaultSiteConfig: SiteConfigData = {
  site: { ...fallbackSite },
  socials: fallbackSocials.map((s) => ({ ...s })),
  philosophy: {
    script: 'Triết lý của chúng tôi',
    title: 'Chạm đến sự thư thái – Đánh thức vẻ đẹp từ bên trong',
    paragraph:
      'OSAKA SPA mang đến không gian chăm sóc sức khỏe và sắc đẹp theo phong cách dưỡng sinh Nhật Bản. Với các liệu trình gội đầu dưỡng sinh, massage trị liệu và chăm sóc da, chúng tôi hướng đến trải nghiệm thư giãn toàn diện, giúp khách hàng tái tạo năng lượng và chăm sóc bản thân mỗi ngày.',
    bullets: [
      'Không gian thư giãn phong cách Nhật Bản.',
      'Liệu trình chăm sóc đa dạng.',
      'Đội ngũ nhân viên tận tâm.',
      'Chi phí hợp lý, minh bạch.',
    ],
    image: img.philosophy,
    imageMode: 'single',
    images: [img.svcTherapy, img.svcBodyMassage, img.whyChoose, img.svcHeadSpa],
  },
  stats: fallbackStats.map((s) => ({ ...s })),
  teamBanner: {
    eyebrow: 'chuyên môn - tận tâm - chuẩn mực',
    title: 'Đôi bàn tay chữa lành mọi mệt nhọc',
    lead: 'Đội ngũ hơn 25 kỹ thuật viên được đào tạo bài bản theo phương pháp dưỡng sinh Nhật Bản, luôn tận tâm trong từng liệu trình chăm sóc.',
    image: img.bgTeam,
  },
  heroSlides: defaultHeroSlides.map((s) => ({ ...s })),
  gallery: defaultGalleryPhotos.map((g) => ({ ...g })),
  pageBanners: { ...defaultPageBanners },
  faqHotline: '',
};

function mergeSiteConfig(partial?: Partial<SiteConfigData> | null): SiteConfigData {
  if (!partial) return defaultSiteConfig;
  const pb = partial.pageBanners;
  return {
    site: { ...defaultSiteConfig.site, ...(partial.site ?? {}) },
    socials: partial.socials?.length ? partial.socials : defaultSiteConfig.socials,
    philosophy: {
      ...defaultSiteConfig.philosophy,
      ...(partial.philosophy ?? {}),
      bullets: partial.philosophy?.bullets?.length ? partial.philosophy.bullets : defaultSiteConfig.philosophy.bullets,
      image: partial.philosophy?.image !== undefined ? partial.philosophy.image.trim() : defaultSiteConfig.philosophy.image,
      imageMode: partial.philosophy?.imageMode === 'collage' ? 'collage' : 'single',
      images: Array.isArray(partial.philosophy?.images)
        ? partial.philosophy.images.slice(0, 4).map((u) => (typeof u === 'string' ? u.trim() : ''))
        : defaultSiteConfig.philosophy.images,
    },
    stats: partial.stats?.length ? partial.stats : defaultSiteConfig.stats,
    teamBanner: {
      ...defaultSiteConfig.teamBanner,
      ...(partial.teamBanner ?? {}),
      image: partial.teamBanner?.image?.trim() || defaultSiteConfig.teamBanner.image,
    },
    heroSlides: partial.heroSlides?.length
      ? partial.heroSlides.map((s, i) => ({
          ...s,
          id: s.id || `hero-${i + 1}`,
          kind: s.kind === 'composed' ? 'composed' : 'image',
          src: s.src?.trim() || defaultHeroSlides[0].src,
          alt: s.alt ?? '',
          to: s.to ?? '',
        }))
      : defaultSiteConfig.heroSlides,
    gallery: partial.gallery?.length
      ? partial.gallery.map((g, i) => ({
          id: g.id || `gal-${i + 1}`,
          src: g.src?.trim() || defaultGalleryPhotos[0].src,
          alt: g.alt ?? 'Không gian Osaka Spa',
        }))
      : defaultSiteConfig.gallery,
    pageBanners: {
      about: pb?.about?.trim() || defaultPageBanners.about,
      services: pb?.services?.trim() || defaultPageBanners.services,
      pricing: pb?.pricing?.trim() || defaultPageBanners.pricing,
      blog: pb?.blog?.trim() || defaultPageBanners.blog,
      contact: pb?.contact?.trim() || defaultPageBanners.contact,
      bookings: pb?.bookings?.trim() || defaultPageBanners.bookings,
      whyChoose: pb?.whyChoose?.trim() || defaultPageBanners.whyChoose,
      faq: pb?.faq?.trim() || defaultPageBanners.faq,
    },
    faqHotline: partial.faqHotline?.trim() ?? '',
  };
}

interface CatalogContextValue extends Omit<CatalogData, 'siteConfig'> {
  siteConfig: SiteConfigData;
  /** Visible service categories (featured = true) shown to public visitors. */
  activeServices: ServiceLanding[];
  /** Treatments belonging to visible service categories. */
  activeTreatments: Treatment[];
  loadedFromApi: boolean;
  loadingCatalog: boolean;
  reloadCatalog: () => Promise<void>;
  findBranch: (id: string | undefined) => Branch | undefined;
  findService: (slug: string | undefined) => ServiceLanding | undefined;
  findTreatment: (id: string | undefined) => Treatment | undefined;
  treatmentsOf: (categoryId: string) => Treatment[];
  featuredServices: () => ServiceLanding[];
  otherServices: (slug: string, limit?: number) => ServiceLanding[];
  findArticle: (slug: string | undefined) => Article | undefined;
}

const initialCatalog: CatalogData = {
  branches: fallbackBranches,
  services: fallbackServices,
  treatments: fallbackTreatments,
  promotions: fallbackPromotions,
  testimonials: fallbackTestimonials,
  articles: fallbackArticles,
  homeFaqs: fallbackFaqs,
  siteConfig: defaultSiteConfig,
};

const CatalogContext = createContext<CatalogContextValue | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<CatalogData>(initialCatalog);
  const [loadedFromApi, setLoadedFromApi] = useState(false);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const reloadCatalog = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await api.getCatalog(signal);
      if (res && res.branches?.length) {
        const normalized: CatalogData = {
          ...res,
          branches: res.branches.map((b) => ({ ...b, image: resolveMediaUrl(b.image) })),
          services: res.services.map((s) => ({
            ...s,
            cardImage: resolveMediaUrl(s.cardImage),
            hero: s.hero ? { ...s.hero, image: resolveMediaUrl(s.hero.image) } : s.hero,
          })),
          treatments: res.treatments.map((t) => ({ ...t, image: resolveMediaUrl(t.image) })),
          promotions: res.promotions.map((p) => ({ ...p, image: resolveMediaUrl(p.image) })),
          testimonials: res.testimonials.map((t) => ({
            ...t,
            avatar: resolveMediaUrl(t.avatar),
            photo: t.photo ? resolveMediaUrl(t.photo) : t.photo,
          })),
          articles: res.articles.map((a) => ({ ...a, image: resolveMediaUrl(a.image) })),
          siteConfig: res.siteConfig
            ? {
                ...res.siteConfig,
                philosophy: res.siteConfig.philosophy
                  ? {
                      ...res.siteConfig.philosophy,
                      image: res.siteConfig.philosophy.image ? resolveMediaUrl(res.siteConfig.philosophy.image) : '',
                      images: Array.isArray(res.siteConfig.philosophy.images)
                        ? res.siteConfig.philosophy.images.map((u) => (u ? resolveMediaUrl(u) : ''))
                        : res.siteConfig.philosophy.images,
                    }
                  : res.siteConfig.philosophy,
                teamBanner: res.siteConfig.teamBanner
                  ? {
                      ...res.siteConfig.teamBanner,
                      image: res.siteConfig.teamBanner.image
                        ? resolveMediaUrl(res.siteConfig.teamBanner.image)
                        : res.siteConfig.teamBanner.image,
                    }
                  : res.siteConfig.teamBanner,
                heroSlides: res.siteConfig.heroSlides?.map((s) => ({
                  ...s,
                  src: resolveMediaUrl(s.src),
                })),
                gallery: res.siteConfig.gallery?.map((g) => ({
                  ...g,
                  src: resolveMediaUrl(g.src),
                })),
                pageBanners: res.siteConfig.pageBanners
                  ? {
                      about: res.siteConfig.pageBanners.about ? resolveMediaUrl(res.siteConfig.pageBanners.about) : '',
                      services: res.siteConfig.pageBanners.services ? resolveMediaUrl(res.siteConfig.pageBanners.services) : '',
                      pricing: res.siteConfig.pageBanners.pricing ? resolveMediaUrl(res.siteConfig.pageBanners.pricing) : '',
                      blog: res.siteConfig.pageBanners.blog ? resolveMediaUrl(res.siteConfig.pageBanners.blog) : '',
                      contact: res.siteConfig.pageBanners.contact ? resolveMediaUrl(res.siteConfig.pageBanners.contact) : '',
                      bookings: res.siteConfig.pageBanners.bookings ? resolveMediaUrl(res.siteConfig.pageBanners.bookings) : '',
                      whyChoose: res.siteConfig.pageBanners.whyChoose ? resolveMediaUrl(res.siteConfig.pageBanners.whyChoose) : '',
                      faq: res.siteConfig.pageBanners.faq ? resolveMediaUrl(res.siteConfig.pageBanners.faq) : '',
                    }
                  : res.siteConfig.pageBanners,
              }
            : res.siteConfig,
        };
        setData(normalized);
        setLoadedFromApi(true);
      }
    } catch {
      /* fallback data already loaded */
    } finally {
      if (!signal?.aborted) setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    void reloadCatalog(ac.signal);
    return () => ac.abort();
  }, [reloadCatalog]);

  const value = useMemo<CatalogContextValue>(() => {
    const siteConfig = mergeSiteConfig(data.siteConfig);
    const activeServices = data.services.filter((s) => s.featured);
    const activeSlugs = new Set(activeServices.map((s) => s.slug));
    const activeTreatments = data.treatments.filter((t) => activeSlugs.has(t.categoryId));
    return {
      branches: data.branches,
      services: data.services,
      activeServices,
      treatments: data.treatments,
      activeTreatments,
      promotions: data.promotions,
      testimonials: data.testimonials,
      articles: data.articles,
      homeFaqs: data.homeFaqs,
      siteConfig,
      loadedFromApi,
      loadingCatalog,
      reloadCatalog: () => reloadCatalog(),
      findBranch: (id) => data.branches.find((b) => b.id === id),
      findService: (slug) => data.services.find((s) => s.slug === slug),
      findTreatment: (id) => data.treatments.find((t) => t.id === id),
      treatmentsOf: (categoryId) => data.treatments.filter((t) => t.categoryId === categoryId),
      featuredServices: () => activeServices,
      otherServices: (slug, limit = 4) => activeServices.filter((s) => s.slug !== slug).slice(0, limit),
      findArticle: (slug) => data.articles.find((a) => a.slug === slug),
    };
  }, [data, loadedFromApi, loadingCatalog, reloadCatalog]);

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) {
    const activeServices = initialCatalog.services.filter((s) => s.featured);
    const activeSlugs = new Set(activeServices.map((s) => s.slug));
    const activeTreatments = initialCatalog.treatments.filter((t) => activeSlugs.has(t.categoryId));
    return {
      branches: initialCatalog.branches,
      services: initialCatalog.services,
      activeServices,
      treatments: initialCatalog.treatments,
      activeTreatments,
      promotions: initialCatalog.promotions,
      testimonials: initialCatalog.testimonials,
      articles: initialCatalog.articles,
      homeFaqs: initialCatalog.homeFaqs,
      siteConfig: defaultSiteConfig,
      loadedFromApi: false,
      loadingCatalog: false,
      reloadCatalog: async () => {},
      findBranch: (id) => initialCatalog.branches.find((b) => b.id === id),
      findService: (slug) => initialCatalog.services.find((s) => s.slug === slug),
      findTreatment: (id) => initialCatalog.treatments.find((t) => t.id === id),
      treatmentsOf: (categoryId) => initialCatalog.treatments.filter((t) => t.categoryId === categoryId),
      featuredServices: () => activeServices,
      otherServices: (slug, limit = 4) => activeServices.filter((s) => s.slug !== slug).slice(0, limit),
      findArticle: (slug) => initialCatalog.articles.find((a) => a.slug === slug),
    };
  }
  return ctx;
}

export type { Branch, ServiceLanding, Treatment, Promotion, Testimonial, Article, FaqItem, SiteConfigData };
