import type { Article } from '../data/articles';
import { treatmentsOf, type Treatment } from '../data/services';
import { search } from './text';

export type SortKey = 'popular' | 'price-asc' | 'price-desc' | 'duration';
export type GenderFilter = 'all' | 'nam' | 'nu';

/** Filtering + sorting for the price list. A search query overrides the sort (relevance order). */
export function filterTreatments(
  list: Treatment[],
  opts: { tab: string; q: string; gender: GenderFilter; sort: SortKey },
): Treatment[] {
  let out = opts.tab === 'all' ? list : list.filter((t) => t.categoryId === opts.tab);
  if (opts.gender !== 'all') out = out.filter((t) => !t.gender || t.gender === opts.gender);
  if (opts.q.trim()) return search(out, opts.q, (t) => ({ title: t.name, text: t.description }));
  const sorted = [...out];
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
      return sorted.sort((a, b) => Number(!!b.popular) - Number(!!a.popular));
  }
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
