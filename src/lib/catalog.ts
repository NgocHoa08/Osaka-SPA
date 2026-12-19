import type { Article } from '../data/articles';
import { treatmentsOf, type ServiceLanding, type Treatment } from '../data/services';
import { detectQueryGender, normalize, normalizeKeepTone, search } from './text';

export type SortKey = 'popular' | 'price-asc' | 'price-desc' | 'duration';
export type GenderFilter = 'all' | 'nam' | 'nu';

const FEMALE_BEAUTY_HINTS = [
  'tam trang',
  'u trang',
  'giam beo',
  'tay te bao chet',
  'triet long',
  'lam hong',
  'phun xam',
  'noi mi',
  'uon mi',
  'lam mong',
  'nail',
  'me bau',
  'ba bau',
  'sau sinh',
  'phai dep',
  'chi em',
];

/**
 * Determine the effective gender target of a treatment.
 * Honors explicit `gender` ('nam' | 'nu'); when untagged, safely infers from the
 * treatment name/description (avoiding false positives like "nám", "năm", "Việt Nam", "nuôi", "nước").
 */
export function resolveTreatmentGender(
  t: Pick<Treatment, 'name' | 'gender'> & { categoryId?: string; description?: string },
): 'nam' | 'nu' | null {
  if (t.gender === 'nam') return 'nam';
  if (t.gender === 'nu') return 'nu';

  const toned = normalizeKeepTone(t.name);
  const tonedWords = toned.split(' ').filter(Boolean);
  const plain = normalize(t.name);

  const hasNamWord = tonedWords.some(
    (w, i) => w === 'nam' && tonedWords[i - 1] !== 'việt' && tonedWords[i - 1] !== 'viet',
  );
  const hasNuWord = tonedWords.includes('nữ');

  if (hasNuWord && !hasNamWord) return 'nu';
  if (hasNamWord && !hasNuWord) return 'nam';

  if (FEMALE_BEAUTY_HINTS.some((kw) => ` ${plain} `.includes(` ${kw} `))) {
    return 'nu';
  }

  if (t.description) {
    const descPlain = normalize(t.description);
    const hasBoth = descPlain.includes('nam va nu') || descPlain.includes('nam nu');
    if (!hasBoth) {
      if (['danh rieng cho nu', 'chi danh cho nu', 'cho phai dep', 'phai nu', 'chi em phu nu'].some((p) => ` ${descPlain} `.includes(` ${p} `))) {
        return 'nu';
      }
      if (['danh rieng cho nam', 'chi danh cho nam', 'cho phai manh', 'phai manh', 'quy ong'].some((p) => ` ${descPlain} `.includes(` ${p} `))) {
        return 'nam';
      }
    }
  }
  return null;
}

export function treatmentGenderLabel(g: 'nam' | 'nu' | null | undefined): string {
  if (g === 'nam') return 'Dành cho Nam';
  if (g === 'nu') return 'Dành cho Nữ';
  return 'Nam & Nữ';
}

export function treatmentSearchKeywords(t: Treatment): string[] {
  const g = resolveTreatmentGender(t);
  if (g === 'nam') return ['nam', 'dành cho nam', 'nam giới', 'phái mạnh'];
  if (g === 'nu') return ['nữ', 'dành cho nữ', 'nữ giới', 'phái đẹp'];
  return ['nam nữ', 'cả nam và nữ'];
}

/** Filtering + sorting for the price list. A search query overrides the sort (relevance order). */
export function filterTreatments(
  list: Treatment[],
  opts: { tab: string; q: string; gender: GenderFilter; sort: SortKey },
): Treatment[] {
  let out = opts.tab === 'all' ? list : list.filter((t) => t.categoryId === opts.tab);

  const queryIntent = opts.q.trim() ? detectQueryGender(opts.q) : { gender: null, cleanedQuery: '' };
  const effectiveGender: GenderFilter = opts.gender !== 'all' ? opts.gender : (queryIntent.gender ?? 'all');

  if (effectiveGender !== 'all') {
    out = out.filter((t) => {
      const g = resolveTreatmentGender(t);
      return g === null || g === effectiveGender;
    });
  }

  if (opts.q.trim()) {
    const qText = queryIntent.gender ? queryIntent.cleanedQuery : opts.q.trim();
    if (qText) {
      const matched = search(out, qText, (t) => ({
        title: t.name,
        text: t.description,
        keywords: treatmentSearchKeywords(t),
      }));
      if (effectiveGender !== 'all') {
        return [...matched].sort(
          (a, b) =>
            Number(resolveTreatmentGender(b) === effectiveGender) -
            Number(resolveTreatmentGender(a) === effectiveGender),
        );
      }
      return matched;
    }
    // Pure gender query like "dành cho nam" / "nam" -> put explicit gender matches first
    return [...out].sort(
      (a, b) =>
        Number(resolveTreatmentGender(b) === effectiveGender) -
          Number(resolveTreatmentGender(a) === effectiveGender) || Number(!!b.popular) - Number(!!a.popular),
    );
  }

  const sorted = [...out];
  const genderBoost = (t: Treatment) =>
    effectiveGender !== 'all' ? Number(resolveTreatmentGender(t) === effectiveGender) : 0;

  switch (opts.sort) {
    case 'price-asc':
      return sorted.sort(
        (a, b) =>
          (a.price > 0 ? a.price : Number.MAX_SAFE_INTEGER) - (b.price > 0 ? b.price : Number.MAX_SAFE_INTEGER) ||
          a.duration - b.duration,
      );
    case 'price-desc':
      return sorted.sort((a, b) => b.price - a.price || a.duration - b.duration);
    case 'duration':
      return sorted.sort((a, b) => a.duration - b.duration || a.price - b.price);
    default:
      return sorted.sort((a, b) => genderBoost(b) - genderBoost(a) || Number(!!b.popular) - Number(!!a.popular));
  }
}

/** Local fallback search matching backend /api/search semantics (incl. gender intent). */
export function searchCatalogLocal(
  query: string,
  catalog: { services: ServiceLanding[]; treatments: Treatment[]; articles: Article[] },
) {
  const trimmed = query.trim();
  if (trimmed.length < 2) return { services: [], treatments: [], articles: [] };

  const intent = detectQueryGender(trimmed);
  const candidateTreatments = intent.gender
    ? catalog.treatments.filter((t) => {
        const g = resolveTreatmentGender(t);
        return g === null || g === intent.gender;
      })
    : catalog.treatments;

  const matchedTreatments = intent.cleanedQuery
    ? search(candidateTreatments, intent.cleanedQuery, (t) => ({
        title: t.name,
        text: t.description,
        keywords: treatmentSearchKeywords(t),
      }))
        .sort((a, b) =>
          intent.gender
            ? Number(resolveTreatmentGender(b) === intent.gender) - Number(resolveTreatmentGender(a) === intent.gender)
            : 0,
        )
        .slice(0, 8)
    : [...candidateTreatments]
        .sort(
          (a, b) =>
            Number(resolveTreatmentGender(b) === intent.gender) -
              Number(resolveTreatmentGender(a) === intent.gender) || Number(!!b.popular) - Number(!!a.popular),
        )
        .slice(0, 8);

  const candidateServices =
    intent.gender === 'nam'
      ? catalog.services.filter((s) => s.slug !== 'cham-soc-sac-dep')
      : catalog.services;

  const topicQuery = intent.gender ? intent.cleanedQuery : trimmed;
  const matchedServices = topicQuery
    ? search(candidateServices, topicQuery, (s) => ({
        title: s.name,
        text: s.shortDesc,
        keywords: [s.intro.lead],
      })).slice(0, 5)
    : [];

  const matchedArticles = topicQuery
    ? search(catalog.articles, topicQuery, (a) => ({
        title: a.title,
        text: a.excerpt,
        keywords: [a.category],
      })).slice(0, 5)
    : [];

  return { services: matchedServices, treatments: matchedTreatments, articles: matchedArticles };
}

/** Lowest/highest price and duration range of a service category. */
export function priceRange(slug: string, source?: Treatment[]) {
  const list = source ? source.filter((t) => t.categoryId === slug) : treatmentsOf(slug);
  if (!list.length) return null;
  const priced = list.filter((t) => t.price > 0);
  return {
    min: priced.length ? Math.min(...priced.map((t) => t.price)) : 0,
    max: priced.length ? Math.max(...priced.map((t) => t.price)) : 0,
    minDur: Math.min(...list.map((t) => t.duration)),
    maxDur: Math.max(...list.map((t) => t.duration)),
    count: list.length,
  };
}

/** Clamp the page into range and slice. */
export function paginate<T>(list: T[], page: number, perPage: number) {
  const pages = Math.max(1, Math.ceil(list.length / perPage));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  return { items: list.slice((current - 1) * perPage, current * perPage), page: current, pages };
}

/** Blog filtering: category + diacritic-insensitive search, newest first when not searching. */
export function filterArticles(list: Article[], category: string, q: string): Article[] {
  const byCat = category === 'Tất cả' ? list : list.filter((a) => a.category === category);
  if (q.trim()) return search(byCat, q, (a) => ({ title: a.title, text: a.excerpt, keywords: [a.category] }));
  return [...byCat].sort((a, b) => b.date.localeCompare(a.date));
}
