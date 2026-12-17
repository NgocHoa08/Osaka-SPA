/** Remove Vietnamese diacritics and lowercase – "Gội Đầu" -> "goi dau". */
export function normalize(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** URL-friendly slug from a Vietnamese string. */
export function slugify(input: string): string {
  return normalize(input)
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export interface Searchable {
  title: string;
  text?: string;
  keywords?: string[];
}

/**
 * Relevance score of an item for a query (diacritic-insensitive).
 * Every query token must appear somewhere (AND semantics); title hits weigh more,
 * a full-phrase title hit and prefix matches get bonuses. Returns 0 when not matching.
 */
export function scoreMatch(item: Searchable, query: string): number {
  const q = normalize(query);
  if (!q) return 0;
  const tokens = q.split(' ').filter(Boolean);
  const title = normalize(item.title);
  const body = normalize([item.text ?? '', ...(item.keywords ?? [])].join(' '));
  let score = 0;
  for (const t of tokens) {
    const inTitle = title.includes(t);
    const inBody = body.includes(t);
    if (!inTitle && !inBody) return 0;
    if (inTitle) score += 3;
    if (inBody) score += 1;
    if (title.split(' ').some((w) => w.startsWith(t))) score += 1;
  }
  if (title.includes(q)) score += 5;
  if (title.startsWith(q)) score += 2;
  return score;
}

/** Filter + sort a list by relevance. Stable for equal scores. */
export function search<T>(list: T[], query: string, toSearchable: (item: T) => Searchable): T[] {
  return list
    .map((item, index) => ({ item, index, score: scoreMatch(toSearchable(item), query) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((r) => r.item);
}

/** Wrap matches of `query` tokens in <mark> – returns segments for safe React rendering. */
export function highlight(text: string, query: string): { text: string; match: boolean }[] {
  const tokens = normalize(query).split(' ').filter((t) => t.length > 0);
  if (!tokens.length) return [{ text, match: false }];
  // Build a normalized copy with a 1:1 char index mapping to the original string.
  const chars = [...text];
  const norm = chars.map((c) => normalize(c) || c);
  const flags = new Array(chars.length).fill(false);
  const joined = norm.join('');
  // map position in joined -> char index
  const posToChar: number[] = [];
  norm.forEach((n, i) => {
    for (let k = 0; k < n.length; k++) posToChar.push(i);
  });
  for (const t of tokens) {
    let from = 0;
    let idx: number;
    while ((idx = joined.indexOf(t, from)) !== -1) {
      for (let p = idx; p < idx + t.length; p++) flags[posToChar[p]] = true;
      from = idx + t.length;
    }
  }
  const out: { text: string; match: boolean }[] = [];
  chars.forEach((c, i) => {
    const last = out[out.length - 1];
    if (last && last.match === flags[i]) last.text += c;
    else out.push({ text: c, match: flags[i] });
  });
  return out;
}
