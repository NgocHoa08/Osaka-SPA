import { branches, CLOSE_TIME, OPEN_TIME, type Branch } from '../data/site';
import { findTreatment, type Treatment } from '../data/services';
import { minutesToTime, parseIsoDate, timeToMinutes, toIsoDate } from './format';
import { readList, writeList } from './storage';

export const SLOT_STEP = 30; // minutes between bookable start times
export const LEAD_TIME = 60; // must book at least 60' ahead on the same day
export const MAX_DAYS_AHEAD = 60;
export const MAX_PEOPLE = 10;
export const CANCEL_LIMIT_MIN = 120; // free cancellation up to 2h before
export const DEFAULT_DURATION = 60;

export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface Booking {
  id: string;
  name: string;
  phone: string;
  email?: string;
  people: number;
  branchId: string;
  serviceId: string; // treatment id
  date: string; // yyyy-mm-dd
  time: string; // HH:mm
  duration: number;
  note?: string;
  total: number;
  status: BookingStatus;
  createdAt: string;
}

export interface BookingInput {
  name: string;
  phone: string;
  email: string;
  people: string;
  branchId: string;
  serviceId: string;
  date: string;
  time: string;
  note: string;
}

export const emptyBookingInput = (): BookingInput => ({
  name: '',
  phone: '',
  email: '',
  people: '',
  branchId: '',
  serviceId: '',
  date: '',
  time: '',
  note: '',
});

const STORAGE_KEY = 'osaka.bookings';

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

/** Normalise VN phone: strips spaces/dots/dashes and converts +84 / 84 prefix to 0. */
export function normalizePhone(raw: string): string {
  let p = raw.replace(/[\s.\-()]/g, '');
  if (p.startsWith('+84')) p = '0' + p.slice(3);
  else if (p.startsWith('84') && p.length === 11) p = '0' + p.slice(2);
  return p;
}

/** Valid Vietnamese mobile number (10 digits, carrier prefixes 03/05/07/08/09). */
export const isValidPhone = (raw: string) => /^0(3|5|7|8|9)\d{8}$/.test(normalizePhone(raw));

export const isValidEmail = (raw: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw.trim());

/** Letters (incl. Vietnamese), spaces, dot, apostrophe and hyphen; 2–50 chars. */
export const isValidName = (raw: string) => {
  const v = raw.trim();
  return v.length >= 2 && v.length <= 50 && /^[\p{L}\s.'-]+$/u.test(v);
};

export type BookingErrors = Partial<Record<keyof BookingInput, string>>;

export interface BookingCatalogContext {
  branches?: Pick<Branch, 'id' | 'capacity'>[];
  treatments?: Pick<Treatment, 'id' | 'duration'>[];
}

export interface ConsultationInput {
  name: string;
  phone: string;
  message?: string;
}

export function validateConsultation(input: ConsultationInput): Record<string, string> {
  const e: Record<string, string> = {};
  if (!input.name.trim()) e.name = 'Vui lòng nhập họ và tên';
  else if (!isValidName(input.name)) e.name = 'Họ tên chỉ gồm chữ cái, từ 2–50 ký tự';

  if (!input.phone.trim()) e.phone = 'Vui lòng nhập số điện thoại để Osaka Spa liên hệ';
  else if (!isValidPhone(input.phone)) e.phone = 'Số điện thoại không hợp lệ (10 chữ số, VD: 0912 110 729)';

  if ((input.message?.length ?? 0) > 500) e.message = 'Nội dung tối đa 500 ký tự';
  return e;
}

export function validateBooking(
  input: BookingInput,
  now: Date = new Date(),
  existing: Booking[] = [],
  catalog?: BookingCatalogContext,
): BookingErrors {
  const branchList = catalog?.branches?.length ? catalog.branches : branches;
  const matchedBranch = branchList.find((b) => b.id === input.branchId);
  const matchedTreatment = catalog?.treatments?.length
    ? catalog.treatments.find((t) => t.id === input.serviceId)
    : findTreatment(input.serviceId);

  const e: BookingErrors = {};
  if (!input.name.trim()) e.name = 'Vui lòng nhập họ và tên';
  else if (!isValidName(input.name)) e.name = 'Họ tên chỉ gồm chữ cái, từ 2–50 ký tự';

  if (!input.phone.trim()) e.phone = 'Vui lòng nhập số điện thoại';
  else if (!isValidPhone(input.phone)) e.phone = 'Số điện thoại không hợp lệ (VD: 0912 110 729)';

  if (input.email.trim() && !isValidEmail(input.email)) e.email = 'Email không hợp lệ';

  const people = Number(input.people);
  if (!input.people) e.people = 'Vui lòng nhập số lượng người';
  else if (!Number.isInteger(people) || people < 1 || people > MAX_PEOPLE)
    e.people = `Số lượng từ 1 đến ${MAX_PEOPLE} người`;

  if (!input.branchId || !matchedBranch) e.branchId = 'Vui lòng chọn cơ sở';
  if (!input.serviceId || !matchedTreatment) e.serviceId = 'Vui lòng chọn dịch vụ';

  if (!input.date) e.date = 'Vui lòng chọn ngày';
  else {
    const d = parseIsoDate(input.date);
    const today = parseIsoDate(toIsoDate(now));
    const diff = Math.round((d.getTime() - today.getTime()) / 86_400_000);
    if (Number.isNaN(d.getTime())) e.date = 'Ngày không hợp lệ';
    else if (diff < 0) e.date = 'Không thể đặt lịch cho ngày đã qua';
    else if (diff > MAX_DAYS_AHEAD) e.date = `Chỉ nhận đặt lịch trong vòng ${MAX_DAYS_AHEAD} ngày`;
  }

  if (input.time.trim() && !e.date && !e.branchId && !e.serviceId && !e.people) {
    const duration = matchedTreatment && matchedTreatment.duration > 0 ? matchedTreatment.duration : DEFAULT_DURATION;
    const slots = getSlots({
      date: input.date,
      branchId: input.branchId,
      duration,
      people,
      now,
      bookings: existing,
      branchCapacity: matchedBranch?.capacity,
    });
    const slot = slots.find((s) => s.time === input.time.trim());
    if (!slot) e.time = 'Giờ không hợp lệ';
    else if (!slot.available) e.time = slot.reason ?? 'Khung giờ này đã kín';
  }

  if (input.note.length > 500) e.note = 'Ghi chú tối đa 500 ký tự';
  return e;
}

/* ------------------------------------------------------------------ */
/* Time-slot algorithm                                                 */
/* ------------------------------------------------------------------ */

export interface Slot {
  time: string;
  available: boolean;
  remaining: number;
  reason?: string;
}

export interface SlotQuery {
  date: string;
  branchId: string;
  duration: number;
  people: number;
  now?: Date;
  bookings?: Booking[];
  branchCapacity?: number;
}

/**
 * Peak number of guests occupying the branch at any minute within [start, end).
 * Guests overlap when booking intervals intersect. Since occupancy only changes at booking
 * boundaries, we evaluate it at `start` and at every booking start falling inside the window.
 */
export function peakOccupancy(bookings: Booking[], start: number, end: number): number {
  const active = bookings.filter((b) => b.status !== 'cancelled' && Boolean(b.time?.trim()));
  const points = new Set<number>([start]);
  for (const b of active) {
    const bs = timeToMinutes(b.time);
    if (bs > start && bs < end) points.add(bs);
  }
  let peak = 0;
  for (const p of points) {
    let load = 0;
    for (const b of active) {
      const bs = timeToMinutes(b.time);
      const be = bs + b.duration;
      if (bs <= p && p < be) load += b.people;
    }
    peak = Math.max(peak, load);
  }
  return peak;
}

/**
 * All start times of a day for a branch with availability:
 *  - slots start every SLOT_STEP minutes from opening time;
 *  - the treatment must END no later than closing time;
 *  - for today, start must be at least LEAD_TIME minutes from now;
 *  - the branch's bed capacity must fit the party for the whole duration.
 */
export function getSlots({ date, branchId, duration, people, now = new Date(), bookings = [], branchCapacity }: SlotQuery): Slot[] {
  const branch: Branch | undefined = branches.find((b) => b.id === branchId);
  const capacity = branchCapacity ?? branch?.capacity ?? 0;
  const open = timeToMinutes(OPEN_TIME);
  const close = timeToMinutes(CLOSE_TIME);
  const isToday = date === toIsoDate(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const sameDay = bookings.filter((b) => b.date === date && b.branchId === branchId);

  const slots: Slot[] = [];
  for (let start = open; start + duration <= close; start += SLOT_STEP) {
    const time = minutesToTime(start);
    if (isToday && start < nowMin + LEAD_TIME) {
      slots.push({ time, available: false, remaining: 0, reason: 'Đã qua thời gian đặt' });
      continue;
    }
    const remaining = Math.max(0, capacity - peakOccupancy(sameDay, start, start + duration));
    const available = remaining >= Math.max(1, people);
    slots.push({
      time,
      available,
      remaining,
      reason: available ? undefined : remaining === 0 ? 'Đã kín lịch' : `Chỉ còn ${remaining} chỗ`,
    });
  }
  return slots;
}

/** First date (from today) that still has an available slot – used to suggest a date. */
export function firstAvailableDate(q: Omit<SlotQuery, 'date'>, maxDays = 14): string | null {
  const now = q.now ?? new Date();
  for (let i = 0; i <= maxDays; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const iso = toIsoDate(d);
    if (getSlots({ ...q, date: iso }).some((s) => s.available)) return iso;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Pricing                                                             */
/* ------------------------------------------------------------------ */

/** Group discount: 2–3 guests -5%, 4+ guests -10%. Returns total in VND for the party. */
export function calcTotal(treatment: Treatment | undefined, people: number) {
  if (!treatment || people < 1) return { subtotal: 0, discount: 0, total: 0, rate: 0 };
  const subtotal = treatment.price * people;
  const rate = people >= 4 ? 0.1 : people >= 2 ? 0.05 : 0;
  const discount = Math.round((subtotal * rate) / 1000) * 1000;
  return { subtotal, discount, total: subtotal - discount, rate };
}

/* ------------------------------------------------------------------ */
/* Persistence (localStorage-backed mock API)                         */
/* ------------------------------------------------------------------ */

export const loadBookings = (): Booking[] => readList<Booking>(STORAGE_KEY);
export const saveBookings = (list: Booking[]) => writeList(STORAGE_KEY, list);

/** Booking code: OSK-YYMMDD-XXXX (random, collision-checked). */
export function generateBookingId(date: Date = new Date(), taken: Set<string> = new Set()): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const ymd = toIsoDate(date).slice(2).replace(/-/g, '');
  let id = '';
  do {
    let rand = '';
    for (let i = 0; i < 4; i++) rand += alphabet[Math.floor(Math.random() * alphabet.length)];
    id = `OSK-${ymd}-${rand}`;
  } while (taken.has(id));
  return id;
}

export function createBooking(input: BookingInput, now: Date = new Date()): { booking?: Booking; errors: BookingErrors } {
  const existing = loadBookings();
  const errors = validateBooking(input, now, existing);
  if (Object.keys(errors).length) return { errors };
  const treatment = findTreatment(input.serviceId)!;
  const people = Number(input.people);
  const booking: Booking = {
    id: generateBookingId(now, new Set(existing.map((b) => b.id))),
    name: input.name.trim().replace(/\s+/g, ' '),
    phone: normalizePhone(input.phone),
    email: input.email.trim() || undefined,
    people,
    branchId: input.branchId,
    serviceId: input.serviceId,
    date: input.date,
    time: input.time,
    duration: treatment.duration,
    note: input.note.trim() || undefined,
    total: calcTotal(treatment, people).total,
    status: 'pending',
    createdAt: now.toISOString(),
  };
  saveBookings([...existing, booking]);
  return { booking, errors: {} };
}

/** Minutes from `now` until the appointment starts (negative if already started). */
export function minutesUntil(b: Pick<Booking, 'date' | 'time'>, now: Date = new Date()): number {
  const start = parseIsoDate(b.date);
  start.setMinutes(timeToMinutes(b.time?.trim() || CLOSE_TIME));
  return Math.round((start.getTime() - now.getTime()) / 60_000);
}

export function canCancel(b: Booking, now: Date = new Date()): boolean {
  return (b.status === 'pending' || b.status === 'confirmed') && minutesUntil(b, now) >= CANCEL_LIMIT_MIN;
}

export function cancelBooking(id: string, now: Date = new Date()): { ok: boolean; message: string } {
  const list = loadBookings();
  const b = list.find((x) => x.id === id);
  if (!b) return { ok: false, message: 'Không tìm thấy lịch hẹn' };
  if (!canCancel(b, now))
    return { ok: false, message: 'Chỉ có thể hủy lịch trước giờ hẹn ít nhất 2 tiếng. Vui lòng gọi hotline để được hỗ trợ.' };
  saveBookings(list.map((x) => (x.id === id ? { ...x, status: 'cancelled' } : x)));
  return { ok: true, message: 'Đã hủy lịch hẹn thành công' };
}

export function updateBookingStatus(id: string, status: BookingStatus) {
  saveBookings(loadBookings().map((x) => (x.id === id ? { ...x, status } : x)));
}

/** Lookup by phone (normalised) or booking code, newest appointment first. */
export function findBookings(query: string, list: Booking[] = loadBookings()): Booking[] {
  const q = query.trim().toUpperCase();
  if (!q) return [];
  const phone = normalizePhone(query);
  return list
    .filter((b) => b.id === q || b.phone === phone)
    .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
}

export const statusLabel: Record<BookingStatus, string> = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
};

/* ------------------------------------------------------------------ */
/* Consultation requests                                               */
/* ------------------------------------------------------------------ */

export interface Consultation {
  id: string;
  name: string;
  phone: string;
  topic: string;
  message?: string;
  createdAt: string;
  handled: boolean;
}

const CONSULT_KEY = 'osaka.consultations';
export const loadConsultations = () => readList<Consultation>(CONSULT_KEY);
export const saveConsultations = (list: Consultation[]) => writeList(CONSULT_KEY, list);

export function createConsultation(
  input: { name: string; phone: string; topic: string; message: string },
  now: Date = new Date(),
): { item?: Consultation; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  if (!isValidName(input.name)) errors.name = 'Vui lòng nhập họ tên hợp lệ';
  if (!isValidPhone(input.phone)) errors.phone = 'Số điện thoại không hợp lệ';
  if (input.message.length > 500) errors.message = 'Nội dung tối đa 500 ký tự';
  if (Object.keys(errors).length) return { errors };
  const item: Consultation = {
    id: `TV-${now.getTime().toString(36).toUpperCase()}`,
    name: input.name.trim(),
    phone: normalizePhone(input.phone),
    topic: input.topic,
    message: input.message.trim() || undefined,
    createdAt: now.toISOString(),
    handled: false,
  };
  saveConsultations([...loadConsultations(), item]);
  return { item, errors: {} };
}
