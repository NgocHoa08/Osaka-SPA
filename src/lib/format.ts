/** 250000 -> "250.000đ" */
export const formatVnd = (value: number) => `${Math.round(value).toLocaleString('de-DE')}đ`;

/** 250000 -> "250.000đ", 0 -> "Liên hệ" */
export const formatPriceOrContact = (value: number) => (value > 0 ? formatVnd(value) : 'Liên hệ');

/** 250000 -> "250k", 1500000 -> "1,5tr" */
export function formatShortVnd(value: number): string {
  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1).replace('.', ',')}tr`;
  }
  return `${Math.round(value / 1000)}k`;
}

/** 250000 -> "250k", 0 -> "Liên hệ" */
export const formatShortPriceOrContact = (value: number) => (value > 0 ? formatShortVnd(value) : 'Liên hệ');

const pad = (n: number) => String(n).padStart(2, '0');

/** Date -> "2026-12-16" in local time. */
export const toIsoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "2026-12-16" -> Date at local midnight. */
export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** "2026-12-16" -> "16/12/2026" */
export function formatDateVn(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

const WEEKDAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
export const weekdayVn = (iso: string) => WEEKDAYS[parseIsoDate(iso).getDay()];

/** "08:30" -> 510 */
export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/** 510 -> "08:30" */
export const minutesToTime = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

/** Pretty phone "0912110729" -> "0912 110 729" */
export function formatPhone(raw: string): string {
  const d = raw.replace(/\D/g, '');
  if (d.length === 10) return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}`;
  return raw;
}
