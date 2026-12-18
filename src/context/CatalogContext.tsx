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
  site as fallbackSite,
  socials as fallbackSocials,
  stats as fallbackStats,
  type Branch,
} from '../data/site';
import { api, resolveMediaUrl, type CatalogData, type FaqItem, type SiteConfigData } from '../lib/api';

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
  },
  stats: fallbackStats.map((s) => ({ ...s })),
  teamBanner: {
    eyebrow: 'chuyên môn - tận tâm - chuẩn mực',
    title: 'Đôi bàn tay chữa lành mọi mệt nhọc',
    lead: 'Đội ngũ hơn 25 kỹ thuật viên được đào tạo bài bản theo phương pháp dưỡng sinh Nhật Bản, luôn tận tâm trong từng liệu trình chăm sóc.',
  },
};

function mergeSiteConfig(partial?: Partial<SiteConfigData> | null): SiteConfigData {
  if (!partial) return defaultSiteConfig;
  return {
    site: { ...defaultSiteConfig.site, ...(partial.site ?? {}) },
    socials: partial.socials?.length ? partial.socials : defaultSiteConfig.socials,
    philosophy: {
      ...defaultSiteConfig.philosophy,
      ...(partial.philosophy ?? {}),
      bullets: partial.philosophy?.bullets?.length ? partial.philosophy.bullets : defaultSiteConfig.philosophy.bullets,
    },
    stats: partial.stats?.length ? partial.stats : defaultSiteConfig.stats,
    teamBanner: { ...defaultSiteConfig.teamBanner, ...(partial.teamBanner ?? {}) },
  };
}

interface CatalogContextValue extends Omit<CatalogData, 'siteConfig'> {
  siteConfig: SiteConfigData;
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
          services: res.services.map((s) => ({ ...s, cardImage: resolveMediaUrl(s.cardImage) })),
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
                  ? { ...res.siteConfig.philosophy, image: resolveMediaUrl(res.siteConfig.philosophy.image) }
                  : res.siteConfig.philosophy,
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
    return {
      branches: data.branches,
      services: data.services,
      treatments: data.treatments,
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
      featuredServices: () => data.services.filter((s) => s.featured),
      otherServices: (slug, limit = 4) => data.services.filter((s) => s.slug !== slug).slice(0, limit),
      findArticle: (slug) => data.articles.find((a) => a.slug === slug),
    };
  }, [data, loadedFromApi, loadingCatalog, reloadCatalog]);

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) {
    return {
      branches: initialCatalog.branches,
      services: initialCatalog.services,
      treatments: initialCatalog.treatments,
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
      featuredServices: () => initialCatalog.services.filter((s) => s.featured),
      otherServices: (slug, limit = 4) => initialCatalog.services.filter((s) => s.slug !== slug).slice(0, limit),
      findArticle: (slug) => initialCatalog.articles.find((a) => a.slug === slug),
    };
  }
  return ctx;
}

export type { Branch, ServiceLanding, Treatment, Promotion, Testimonial, Article, FaqItem, SiteConfigData };
