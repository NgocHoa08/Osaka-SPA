import { beforeEach, describe, expect, it } from 'vitest';
import {
  calcTotal,
  canCancel,
  cancelBooking,
  createBooking,
  emptyBookingInput,
  findBookings,
  firstAvailableDate,
  generateBookingId,
  getSlots,
  isValidEmail,
  isValidName,
  isValidPhone,
  loadBookings,
  minutesUntil,
  normalizePhone,
  peakOccupancy,
  validateBooking,
  validateConsultation,
  type Booking,
  type BookingInput,
} from '../lib/booking';
import { findTreatment } from '../data/services';
import { formatPriceOrContact, formatShortPriceOrContact } from '../lib/format';
import { priceRange } from '../lib/catalog';
import { buildIcs } from '../lib/ics';

// Fixed "now": Wed 16 Dec 2026, 10:00 local time
const NOW = new Date(2026, 11, 16, 10, 0);

const mk = (over: Partial<Booking> = {}): Booking => ({
  id: 'OSK-TEST-' + Math.random().toString(36).slice(2, 6),
  name: 'Test',
  phone: '0912110729',
  people: 1,
  branchId: 'phu-do', // capacity 5
  serviceId: 'tl-chan-nu',
  date: '2026-12-17',
  time: '10:00',
  duration: 60,
  total: 250000,
  status: 'pending',
  createdAt: NOW.toISOString(),
  ...over,
});

const validInput = (over: Partial<BookingInput> = {}): BookingInput => ({
  ...emptyBookingInput(),
  name: 'Nguyễn Thị Hoa',
  phone: '0912 110 729',
  people: '2',
  branchId: 'linh-nam',
  serviceId: 'tl-co-vai-gay-nu',
  date: '2026-12-17',
  time: '14:00',
  ...over,
});

beforeEach(() => localStorage.clear());

describe('phone / email / name validation', () => {
  it('normalises VN phone formats', () => {
    expect(normalizePhone('+84 912.110.729')).toBe('0912110729');
    expect(normalizePhone('84912110729')).toBe('0912110729');
    expect(normalizePhone('0912-110-729')).toBe('0912110729');
  });
  it('accepts valid mobile prefixes only', () => {
    expect(isValidPhone('0912110729')).toBe(true);
    expect(isValidPhone('0381234567')).toBe(true);
    expect(isValidPhone('+84 386 123 456')).toBe(true);
    expect(isValidPhone('0212110729')).toBe(false); // landline prefix
    expect(isValidPhone('091211072')).toBe(false); // 9 digits
    expect(isValidPhone('abc')).toBe(false);
  });
  it('validates email and Vietnamese names', () => {
    expect(isValidEmail('a@b.vn')).toBe(true);
    expect(isValidEmail('a@b')).toBe(false);
    expect(isValidName('Đặng Thị Ánh')).toBe(true);
    expect(isValidName('A')).toBe(false);
    expect(isValidName('John123')).toBe(false);
  });
});

describe('time slots', () => {
  it('generates 30-minute slots that finish before closing', () => {
    const slots = getSlots({ date: '2026-12-17', branchId: 'linh-nam', duration: 60, people: 1, now: NOW });
    expect(slots[0].time).toBe('08:30');
    expect(slots.at(-1)!.time).toBe('20:00'); // 20:00 + 60' = 21:00
    expect(slots).toHaveLength(24);
    expect(slots.every((s) => s.available)).toBe(true);
  });

  it('respects treatment duration (120 min ends by 21:00)', () => {
    const slots = getSlots({ date: '2026-12-17', branchId: 'linh-nam', duration: 120, people: 1, now: NOW });
    expect(slots.at(-1)!.time).toBe('19:00');
  });

  it('blocks past slots and the 60-minute lead time for today', () => {
    const slots = getSlots({ date: '2026-12-16', branchId: 'linh-nam', duration: 60, people: 1, now: NOW });
    expect(slots.find((s) => s.time === '10:30')!.available).toBe(false);
    expect(slots.find((s) => s.time === '11:00')!.available).toBe(true);
  });

  it('computes peak occupancy across overlapping bookings', () => {
    const list = [mk({ time: '10:00', people: 2 }), mk({ time: '10:30', people: 2 }), mk({ time: '11:30', people: 3 })];
    // window 10:00–11:00 overlaps first two (peak 4 at 10:30)
    expect(peakOccupancy(list, 600, 660)).toBe(4);
    // window 11:00–12:00: second booking (10:30–11:30) + third from 11:30 -> peak 3
    expect(peakOccupancy(list, 660, 720)).toBe(3);
    // cancelled bookings are ignored
    expect(peakOccupancy([mk({ status: 'cancelled', people: 5 })], 600, 660)).toBe(0);
  });

  it('marks slots full when branch capacity is reached', () => {
    const bookings = [mk({ time: '10:00', people: 3 }), mk({ time: '10:00', people: 2 })]; // Phú Đô capacity 5
    const slots = getSlots({ date: '2026-12-17', branchId: 'phu-do', duration: 60, people: 1, now: NOW, bookings });
    expect(slots.find((s) => s.time === '10:00')!.available).toBe(false);
    expect(slots.find((s) => s.time === '09:30')!.available).toBe(false); // 09:30–10:30 overlaps
    expect(slots.find((s) => s.time === '11:00')!.available).toBe(true);
  });

  it('considers party size against remaining beds', () => {
    const bookings = [mk({ time: '15:00', people: 3 })];
    const slots = getSlots({ date: '2026-12-17', branchId: 'phu-do', duration: 60, people: 3, now: NOW, bookings });
    const s = slots.find((x) => x.time === '15:00')!;
    expect(s.available).toBe(false);
    expect(s.remaining).toBe(2);
    expect(s.reason).toBe('Chỉ còn 2 chỗ');
  });

  it('suggests the first date with free slots', () => {
    const late = new Date(2026, 11, 16, 20, 30); // after last bookable time today
    expect(firstAvailableDate({ branchId: 'linh-nam', duration: 60, people: 1, now: late })).toBe('2026-12-17');
  });
});

describe('booking validation & lifecycle', () => {
  it('accepts a valid booking', () => {
    expect(validateBooking(validInput(), NOW)).toEqual({});
  });

  it('accepts a valid booking without time (flexible time)', () => {
    expect(validateBooking(validInput({ time: '' }), NOW)).toEqual({});
    const { booking, errors } = createBooking(validInput({ time: '' }), NOW);
    expect(errors).toEqual({});
    expect(booking?.time).toBe('');
    expect(canCancel(booking!, NOW)).toBe(true);
    expect(buildIcs(booking!)).toContain('BEGIN:VEVENT');
  });

  it('reports every invalid required field (time is optional)', () => {
    const e = validateBooking(validInput({ name: '', phone: '123', email: 'x', people: '0', branchId: '', serviceId: '', date: '', time: '' }), NOW);
    expect(Object.keys(e).sort()).toEqual(['branchId', 'date', 'email', 'name', 'people', 'phone', 'serviceId'].sort());
  });

  it('formats zero price as Liên hệ and ignores zero prices in priceRange', () => {
    expect(formatPriceOrContact(0)).toBe('Liên hệ');
    expect(formatPriceOrContact(250000)).toBe('250.000đ');
    expect(formatShortPriceOrContact(0)).toBe('Liên hệ');
    expect(formatShortPriceOrContact(250000)).toBe('250k');
    const r = priceRange('cat', [
      { id: 'a', categoryId: 'cat', name: 'A', duration: 60, price: 0, description: '', image: '' },
      { id: 'b', categoryId: 'cat', name: 'B', duration: 90, price: 300000, description: '', image: '' },
    ]);
    expect(r?.min).toBe(300000);
    expect(r?.max).toBe(300000);
    const rAllZero = priceRange('cat', [
      { id: 'a', categoryId: 'cat', name: 'A', duration: 60, price: 0, description: '', image: '' },
    ]);
    expect(rAllZero?.min).toBe(0);
  });

  it('rejects past dates, far-future dates and closed times', () => {
    expect(validateBooking(validInput({ date: '2026-12-15' }), NOW).date).toBeTruthy();
    expect(validateBooking(validInput({ date: '2027-03-01' }), NOW).date).toBeTruthy();
    expect(validateBooking(validInput({ time: '20:30' }), NOW).time).toBeTruthy(); // ends 21:30
    expect(validateBooking(validInput({ time: '08:00' }), NOW).time).toBeTruthy();
  });

  it('creates, finds and cancels a booking', () => {
    const { booking, errors } = createBooking(validInput(), NOW);
    expect(errors).toEqual({});
    expect(booking!.id).toMatch(/^OSK-261216-[A-Z2-9]{4}$/);
    expect(booking!.phone).toBe('0912110729');
    expect(booking!.total).toBe(475000); // 2 × 250k − 5%
    expect(loadBookings()).toHaveLength(1);
    expect(findBookings('0912 110 729')).toHaveLength(1);
    expect(findBookings(booking!.id.toLowerCase())).toHaveLength(1);

    expect(canCancel(booking!, NOW)).toBe(true);
    expect(cancelBooking(booking!.id, NOW).ok).toBe(true);
    expect(loadBookings()[0].status).toBe('cancelled');
    expect(cancelBooking(booking!.id, NOW).ok).toBe(false); // already cancelled
  });

  it('enforces the 2-hour cancellation window', () => {
    const b = mk({ date: '2026-12-16', time: '11:30' });
    expect(minutesUntil(b, NOW)).toBe(90);
    expect(canCancel(b, NOW)).toBe(false);
    expect(canCancel(mk({ date: '2026-12-16', time: '12:00' }), NOW)).toBe(true);
  });

  it('prevents overbooking through createBooking', () => {
    for (let i = 0; i < 8; i++) createBooking(validInput({ people: '1', phone: `09121107${10 + i}` }), NOW); // Lĩnh Nam capacity 8
    const res = createBooking(validInput({ people: '1' }), NOW);
    expect(res.booking).toBeUndefined();
    expect(res.errors.time).toBe('Đã kín lịch');
  });

  it('accepts dynamically added admin treatments when catalog context is provided', () => {
    const customTreatments = [{ id: 'lt-moi-admin-2026', duration: 75 }];
    const errsWithoutCatalog = validateBooking(validInput({ serviceId: 'lt-moi-admin-2026' }), NOW, []);
    expect(errsWithoutCatalog.serviceId).toBeTruthy();

    const errsWithCatalog = validateBooking(validInput({ serviceId: 'lt-moi-admin-2026' }), NOW, [], {
      treatments: customTreatments,
    });
    expect(errsWithCatalog.serviceId).toBeUndefined();
    expect(errsWithCatalog).toEqual({});
  });

  it('validates consultation phone and name strictly', () => {
    expect(validateConsultation({ name: '', phone: '' })).toMatchObject({
      name: expect.any(String),
      phone: expect.any(String),
    });
    expect(validateConsultation({ name: 'Ngọc Hoa', phone: '12345' }).phone).toContain('Số điện thoại không hợp lệ');
    expect(validateConsultation({ name: 'Ngọc Hoa', phone: '0123456789' }).phone).toBeTruthy();
    expect(validateConsultation({ name: 'Ngọc Hoa', phone: '0912 110 729' })).toEqual({});
    expect(validateConsultation({ name: 'Ngọc Hoa', phone: '+84 912 110 729' })).toEqual({});
  });

  it('generates unique booking ids', () => {
    const taken = new Set<string>();
    for (let i = 0; i < 200; i++) taken.add(generateBookingId(NOW, taken));
    expect(taken.size).toBe(200);
  });
});

describe('pricing', () => {
  const t = findTreatment('tl-co-vai-gay-nam'); // 300k
  it('applies group discounts', () => {
    expect(calcTotal(t, 1)).toMatchObject({ total: 300000, rate: 0 });
    expect(calcTotal(t, 2)).toMatchObject({ subtotal: 600000, discount: 30000, total: 570000 });
    expect(calcTotal(t, 4)).toMatchObject({ subtotal: 1200000, discount: 120000, total: 1080000 });
    expect(calcTotal(undefined, 3).total).toBe(0);
  });
});

describe('ics export', () => {
  it('builds a valid calendar event', () => {
    const ics = buildIcs(mk({ id: 'OSK-1', time: '20:30', duration: 60 }));
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('DTSTART:20261217T203000');
    expect(ics).toContain('DTEND:20261217T213000');
    expect(ics).toContain('UID:OSK-1@osakaspa.vn');
  });
});
