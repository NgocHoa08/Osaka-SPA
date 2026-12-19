/** Remove Vietnamese diacritics, punctuation, and lowercase – "Gội Đầu" -> "goi dau". */
export function normalize(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Lowercase keeping Vietnamese diacritics, replacing punctuation with spaces for accurate word matching. */
export function normalizeKeepTone(input: string): string {
  return input
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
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

const FEMALE_QUERY_PHRASES = [
  'danh cho nu',
  'cho nu',
  'nu gioi',
  'phai nu',
  'phai dep',
  'chi em',
];

const MALE_QUERY_PHRASES = [
  'danh cho nam',
  'cho nam',
  'nam gioi',
  'phai manh',
  'quy ong',
];

/**
 * Detect gender intent ("nam" / "nu") from a user search query without confusing
 * accented Vietnamese words like "nám" (melasma), "năm" (year), "nằm" (lie down),
 * "nước" (water), "nuôi" (nourish), or "Việt Nam".
 */
export function detectQueryGender(rawQuery: string): { gender: 'nam' | 'nu' | null; cleanedQuery: string } {
  const toned = normalizeKeepTone(rawQuery);
  if (!toned) return { gender: null, cleanedQuery: '' };

  const tonedWords = toned.split(' ').filter(Boolean);
  const plain = normalize(rawQuery);
  const plainWords = plain.split(' ').filter(Boolean);

  // If user typed "nam nữ" / "nam va nu", they want all genders.
  const hasExplicitNam =
    tonedWords.some((w, i) => w === 'nam' && tonedWords[i - 1] !== 'việt' && tonedWords[i - 1] !== 'viet') ||
    MALE_QUERY_PHRASES.some((p) => ` ${plain} `.includes(` ${p} `));

  const hasExplicitNu =
    tonedWords.includes('nữ') ||
    FEMALE_QUERY_PHRASES.some((p) => ` ${plain} `.includes(` ${p} `)) ||
    plainWords.includes('nu');

  if (hasExplicitNam && hasExplicitNu) {
    return { gender: null, cleanedQuery: rawQuery.trim() };
  }

  let gender: 'nam' | 'nu' | null = null;
  if (hasExplicitNam) gender = 'nam';
  else if (hasExplicitNu) gender = 'nu';

  if (!gender) return { gender: null, cleanedQuery: rawQuery.trim() };

  // Strip gender intent phrases/words to get the remaining topic query (e.g. "massage dành cho nam" -> "massage").
  let cleaned = ` ${toned} `;
  const stripList =
    gender === 'nam'
      ? ['dành cho nam giới', 'danh cho nam gioi', 'dành cho nam', 'danh cho nam', 'cho nam giới', 'cho nam gioi', 'cho nam', 'nam giới', 'nam gioi', 'phái mạnh', 'phai manh', 'quý ông', 'quy ong', 'nam']
      : ['dành cho nữ giới', 'danh cho nu gioi', 'dành cho nữ', 'danh cho nu', 'cho nữ giới', 'cho nu gioi', 'cho nữ', 'cho nu', 'nữ giới', 'nu gioi', 'phái nữ', 'phai nu', 'phái đẹp', 'phai dep', 'chị em', 'chi em', 'nữ', 'nu'];

  for (const phrase of stripList) {
    cleaned = cleaned.replaceAll(` ${phrase} `, ' ');
  }
  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  // Remove dangling connector words like "dành cho" or "cho"
  cleaned = cleaned.replace(/^(dành cho|danh cho|cho|của|cua)\s*/i, '').trim();

  return { gender, cleanedQuery: cleaned };
}

function tokenMatchesWords(words: string[], token: string): boolean {
  // Short 1-2 char tokens ("nu", "da", "co") must match a full word so "nu" doesn't match "nuoi"/"nuoc"
  // and "da" doesn't match "dau"/"danh". Longer tokens allow word-prefix matching.
  if (token.length <= 2) return words.some((w) => w === token);
  return words.some((w) => w.startsWith(token));
}

function hasDiacritics(word: string): boolean {
  return word.normalize('NFD') !== word.normalize('NFD').replace(/[\u0300-\u036f]/g, '') || /[đĐ]/.test(word);
}

/**
 * Relevance score of an item for a query (diacritic-insensitive with word-boundary precision).
 * Every query token must appear at a word start (exact word for <=2 chars); title hits weigh more,
 * full-phrase hits and exact-tone hits get bonuses. Returns 0 when not matching.
 */
export function scoreMatch(item: Searchable, query: string): number {
  const q = normalize(query);
  if (!q) return 0;
  const tokens = q.split(' ').filter(Boolean);
  const tonedTokens = normalizeKeepTone(query).split(' ').filter(Boolean);

  const title = normalize(item.title);
  const titleWords = title.split(' ').filter(Boolean);
  const titleTonedWords = normalizeKeepTone(item.title).split(' ').filter(Boolean);

  const bodyRaw = [item.text ?? '', ...(item.keywords ?? [])].join(' ');
  const body = normalize(bodyRaw);
  const bodyWords = body.split(' ').filter(Boolean);
  const bodyTonedWords = normalizeKeepTone(bodyRaw).split(' ').filter(Boolean);

  let score = 0;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const tonedTok = tonedTokens[i] ?? '';
    const requireTone = tonedTok.length > 0 && hasDiacritics(tonedTok);

    const inTitle = tokenMatchesWords(titleWords, t);
    const inBody = tokenMatchesWords(bodyWords, t);
    if (!inTitle && !inBody) return 0;

    // When the user explicitly typed a Vietnamese tone (e.g. "nám", "nữ", "cổ"), reject false matches
    // that ONLY match a differently-accented word (e.g. "nám" matching "nam" or "năm").
    if (requireTone) {
      const toneInTitle = tokenMatchesWords(titleTonedWords, tonedTok);
      const toneInBody = tokenMatchesWords(bodyTonedWords, tonedTok);
      if (!toneInTitle && !toneInBody) return 0;
      if (toneInTitle) score += 2;
      if (toneInBody) score += 1;
    }

    if (inTitle) score += 3;
    if (inBody) score += 1;
    if (titleWords.some((w) => w === t)) score += 1;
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
  const norm = chars.map((c) => {
    const n = c
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'd')
      .toLowerCase();
    return n || c;
  });
  const flags = new Array(chars.length).fill(false);
  const joined = norm.join('');
  const posToChar: number[] = [];
  norm.forEach((n, i) => {
    for (let k = 0; k < n.length; k++) posToChar.push(i);
  });
  const isWordChar = (ch: string | undefined) => !!ch && /[a-z0-9]/.test(ch);

  for (const t of tokens) {
    let from = 0;
    let idx: number;
    while ((idx = joined.indexOf(t, from)) !== -1) {
      const atWordStart = idx === 0 || !isWordChar(joined[idx - 1]);
      const atWordEnd = idx + t.length >= joined.length || !isWordChar(joined[idx + t.length]);
      if (atWordStart && (t.length > 2 || atWordEnd)) {
        for (let p = idx; p < idx + t.length; p++) flags[posToChar[p]] = true;
      }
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
