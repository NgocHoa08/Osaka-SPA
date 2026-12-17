/** Safe JSON list persistence on localStorage (no-ops when storage is unavailable). */
export function readList<T>(key: string): T[] {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function writeList<T>(key: string, list: T[]): void {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(list));
    globalThis.dispatchEvent?.(new CustomEvent('osaka:storage', { detail: key }));
  } catch {
    /* quota exceeded / private mode – ignore */
  }
}
