import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { articles as fallbackArticles, type Article } from '../data/articles';
import { homeFaqs as fallbackFaqs, promotions as fallbackPromotions, testimonials as fallbackTestimonials, type Promotion, type Testimonial } from '../data/content';
import { services as fallbackServices, treatments as fallbackTreatments, type ServiceLanding, type Treatment } from '../data/services';
import { branches as fallbackBranches, type Branch } from '../data/site';
import { api, type CatalogData } from '../lib/api';

interface CatalogContextValue extends CatalogData {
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
        setData(res);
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

  const value = useMemo<CatalogContextValue>(
    () => ({
      ...data,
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
    }),
    [data, loadedFromApi, loadingCatalog, reloadCatalog],
  );

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) {
    // Allow isolated component tests without wrapping in CatalogProvider
    return {
      ...initialCatalog,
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

export type { Branch, ServiceLanding, Treatment, Promotion, Testimonial, Article };
