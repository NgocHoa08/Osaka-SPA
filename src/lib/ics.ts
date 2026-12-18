import { findBranch } from '../data/site';
import { findTreatment } from '../data/services';
import type { Booking } from './booking';

const pad = (n: number) => String(n).padStart(2, '0');

/** Local date/time -> iCalendar floating time "YYYYMMDDTHHMMSS". */
function icsLocal(date: string, minutesFromMidnight: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 0, minutesFromMidnight);
  return `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}T${pad(dt.getHours())}${pad(dt.getMinutes())}00`;
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

export function buildIcs(b: Booking): string {
  const [h, m] = (b.time?.trim() || '09:00').split(':').map(Number);
  const start = (Number.isFinite(h) ? h : 9) * 60 + (Number.isFinite(m) ? m : 0);
  const t = findTreatment(b.serviceId);
  const br = findBranch(b.branchId);
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Osaka Spa//Booking//VI',
    'BEGIN:VEVENT',
    `UID:${b.id}@osakaspa.vn`,
    `DTSTAMP:${icsLocal(b.date, start)}`,
    `DTSTART:${icsLocal(b.date, start)}`,
    `DTEND:${icsLocal(b.date, start + b.duration)}`,
    `SUMMARY:${esc(`Osaka Spa – ${t?.name ?? 'Lịch hẹn'}`)}`,
    `LOCATION:${esc(br ? `${br.name}, ${br.address}` : '')}`,
    `DESCRIPTION:${esc(`Mã lịch hẹn: ${b.id}\nSố khách: ${b.people}\nHotline: 0912 110 729`)}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT60M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Nhắc lịch Osaka Spa',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadIcs(b: Booking) {
  const blob = new Blob([buildIcs(b)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `osaka-spa-${b.id}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
