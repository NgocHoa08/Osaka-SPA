import { describe, expect, it } from 'vitest';
import { articles, findArticle, readingTime, relatedArticles } from '../data/articles';
import { activePromotions, averageRating, daysLeft, promotions } from '../data/content';
import { otherServices, services, treatments, treatmentsOf } from '../data/services';
import { filterArticles, filterTreatments, paginate, priceRange, resolveTreatmentGender, searchCatalogLocal } from '../lib/catalog';
import { formatDateVn, formatShortVnd, formatVnd, minutesToTime, timeToMinutes } from '../lib/format';
import { detectQueryGender, highlight, normalize, scoreMatch, search, slugify } from '../lib/text';

describe('text utilities', () => {
  it('removes Vietnamese diacritics', () => {
    expect(normalize('Gội Đầu Dưỡng Sinh')).toBe('goi dau duong sinh');
    expect(slugify('Massage cổ, vai, gáy 60 phút - Nữ')).toBe('massage-co-vai-gay-60-phut-nu');
  });

  it('searches without diacritics and ranks title hits first', () => {
    const r = search(treatments, 'massage chan', (t) => ({ title: t.name, text: t.description }));
    expect(r.length).toBeGreaterThanOrEqual(2);
    expect(r.slice(0, 2).every((t) => normalize(t.name).includes('massage chan'))).toBe(true);
    expect(scoreMatch({ title: 'abc' }, 'xyz')).toBe(0);
    expect(scoreMatch({ title: 'abc' }, '')).toBe(0);
  });

  it('uses AND semantics across tokens', () => {
    expect(search(treatments, 'goi da nong', (t) => ({ title: t.name })).map((t) => t.id)).toEqual(['gd-da-nong']);
  });

  it('highlights matched characters preserving the original text', () => {
    const parts = highlight('Gội đầu', 'dau');
    expect(parts.map((p) => p.text).join('')).toBe('Gội đầu');
    expect(parts.find((p) => p.match)?.text).toBe('đầu');
  });

  it('uses word-boundary matching and tone precision to avoid false positives', () => {
    // "nữ" must NOT match "nuôi dưỡng" or "nước"
    expect(scoreMatch({ title: 'Gội đầu dưỡng sinh', text: 'Nuôi dưỡng mái tóc bằng nước thảo dược' }, 'nữ')).toBe(0);
    // "nám" must NOT match "nam"
    expect(scoreMatch({ title: 'Massage cổ, vai, gáy 60 phút - Nam' }, 'trị nám')).toBe(0);
    // Punctuation inside titles does not break phrase search
    expect(scoreMatch({ title: 'Massage cổ, vai, gáy 60 phút - Nam' }, 'massage cổ vai gáy')).toBeGreaterThan(0);
  });

  it('detects gender intent cleanly without mistaking nám/năm/Việt Nam', () => {
    expect(detectQueryGender('dành cho nam')).toEqual({ gender: 'nam', cleanedQuery: '' });
    expect(detectQueryGender('massage dành cho nam')).toEqual({ gender: 'nam', cleanedQuery: 'massage' });
    expect(detectQueryGender('Dành cho Nữ')).toEqual({ gender: 'nu', cleanedQuery: '' });
    expect(detectQueryGender('trị nám da mặt')).toEqual({ gender: null, cleanedQuery: 'trị nám da mặt' });
    expect(detectQueryGender('hơn 10 năm kinh nghiệm')).toEqual({ gender: null, cleanedQuery: 'hơn 10 năm kinh nghiệm' });
  });
});

describe('format utilities', () => {
  it('formats currency and time', () => {
    expect(formatVnd(250000)).toBe('250.000đ');
    expect(formatShortVnd(250000)).toBe('250k');
    expect(formatShortVnd(1500000)).toBe('1,5tr');
    expect(formatDateVn('2026-12-16')).toBe('16/12/2026');
    expect(timeToMinutes('08:30')).toBe(510);
    expect(minutesToTime(1260)).toBe('21:00');
  });
});

describe('catalogue data integrity', () => {
  it('every treatment belongs to an existing service and has sane values', () => {
    const slugs = new Set(services.map((s) => s.slug));
    for (const t of treatments) {
      expect(slugs.has(t.categoryId)).toBe(true);
      expect(t.price).toBeGreaterThan(0);
      expect(t.duration % 15).toBe(0);
    }
    expect(new Set(treatments.map((t) => t.id)).size).toBe(treatments.length);
  });

  it('each service has 4 treatments and complete landing content', () => {
    for (const s of services) {
      expect(treatmentsOf(s.slug)).toHaveLength(4);
      expect(s.problems).toHaveLength(4);
      expect(s.benefits).toHaveLength(4);
      expect(s.process.length).toBeGreaterThanOrEqual(3);
      expect(s.faqs.length).toBeGreaterThanOrEqual(5);
    }
  });

  it('"other services" excludes the current one', () => {
    const o = otherServices('massage-tri-lieu');
    expect(o).toHaveLength(4);
    expect(o.find((s) => s.slug === 'massage-tri-lieu')).toBeUndefined();
  });

  it('price range', () => {
    expect(priceRange('massage-tri-lieu')).toMatchObject({ min: 250000, max: 300000, count: 4 });
    expect(priceRange('nope')).toBeNull();
  });
});

describe('price list filtering', () => {
  it('filters by tab, gender and sorts', () => {
    const r = filterTreatments(treatments, { tab: 'massage-tri-lieu', q: '', gender: 'nam', sort: 'price-asc' });
    expect(r.map((t) => t.id)).toEqual(['tl-co-vai-gay-nam', 'tl-chan-nam']);
    const all = filterTreatments(treatments, { tab: 'all', q: '', gender: 'all', sort: 'price-desc' });
    expect(all[0].price).toBeGreaterThanOrEqual(all.at(-1)!.price);
    const dur = filterTreatments(treatments, { tab: 'all', q: '', gender: 'all', sort: 'duration' });
    expect(dur[0].duration).toBeLessThanOrEqual(dur.at(-1)!.duration);
  });

  it('search overrides sorting', () => {
    const r = filterTreatments(treatments, { tab: 'all', q: 'tam trang', gender: 'all', sort: 'price-asc' });
    expect(r[0].id).toBe('sd-tam-trang');
  });

  it('excludes all female treatments (tagged or inferred) when filtering or searching for men', () => {
    const customList = [
      ...treatments,
      {
        id: 'custom-nu-untagged',
        categoryId: 'goi-dau-duong-sinh',
        name: 'Gội đầu dưỡng sinh - Nữ',
        duration: 60,
        price: 200000,
        description: 'Gội đầu thảo dược',
        image: '',
      },
    ];
    const forMen = filterTreatments(customList, { tab: 'all', q: '', gender: 'nam', sort: 'popular' });
    expect(forMen.every((t) => resolveTreatmentGender(t) !== 'nu')).toBe(true);
    expect(forMen.some((t) => t.id === 'tl-co-vai-gay-nu')).toBe(false);
    expect(forMen.some((t) => t.id === 'sd-tam-trang')).toBe(false);
    expect(forMen.some((t) => t.id === 'custom-nu-untagged')).toBe(false);
    // Explicit male treatments are prioritized first
    expect(resolveTreatmentGender(forMen[0])).toBe('nam');

    const searchedMen = searchCatalogLocal('dành cho nam', {
      services,
      treatments: customList,
      articles,
    });
    expect(searchedMen.treatments.length).toBeGreaterThan(0);
    expect(searchedMen.treatments.every((t) => resolveTreatmentGender(t) !== 'nu')).toBe(true);
    expect(resolveTreatmentGender(searchedMen.treatments[0])).toBe('nam');
  });
});

describe('pagination', () => {
  it('clamps pages', () => {
    const list = Array.from({ length: 13 }, (_, i) => i);
    expect(paginate(list, 1, 6)).toMatchObject({ pages: 3, page: 1, items: [0, 1, 2, 3, 4, 5] });
    expect(paginate(list, 99, 6).page).toBe(3);
    expect(paginate(list, 3, 6).items).toEqual([12]);
    expect(paginate([], 1, 6)).toMatchObject({ pages: 1, page: 1, items: [] });
    expect(paginate(list, NaN, 6).page).toBe(1);
  });
});

describe('articles', () => {
  it('related articles prefer same category and exclude current', () => {
    const a = findArticle('phuong-phap-massage-chan-hieu-qua')!;
    const rel = relatedArticles(a);
    expect(rel).toHaveLength(3);
    expect(rel.find((x) => x.slug === a.slug)).toBeUndefined();
    expect(rel[0].category).toBe(a.category);
    expect(readingTime(a)).toBeGreaterThanOrEqual(1);
  });

  it('filters by category and search', () => {
    expect(filterArticles(articles, 'Chăm sóc da', '').every((a) => a.category === 'Chăm sóc da')).toBe(true);
    expect(filterArticles(articles, 'Tất cả', 'vung mat')[0].slug).toBe('cham-soc-da-vung-mat-va-co');
    const sorted = filterArticles(articles, 'Tất cả', '');
    expect(sorted[0].date >= sorted.at(-1)!.date).toBe(true);
  });
});

describe('promotions & reviews', () => {
  it('hides expired promotions', () => {
    const now = new Date(2026, 11, 16);
    const active = activePromotions(now);
    expect(active.find((p) => p.id === 'tri-an-khach-hang')).toBeUndefined();
    expect(active.length).toBe(promotions.length - 1);
    expect(daysLeft(promotions.find((p) => p.id === 'combo-cap-doi')!, now)).toBe(46);
    // inclusive end date
    expect(activePromotions(new Date(2027, 0, 31)).find((p) => p.id === 'combo-cap-doi')).toBeDefined();
    expect(activePromotions(new Date(2027, 1, 1)).find((p) => p.id === 'combo-cap-doi')).toBeUndefined();
  });

  it('average rating', () => {
    expect(averageRating()).toBe(4.8);
    expect(averageRating([])).toBe(0);
  });
});
