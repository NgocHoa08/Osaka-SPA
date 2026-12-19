import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { icon } from '../../assets';
import { useCatalog } from '../../context/CatalogContext';
import { useUI, type BookingPrefill } from '../../context/UIContext';
import { api } from '../../lib/api';
import {
  calcTotal,
  emptyBookingInput,
  MAX_DAYS_AHEAD,
  MAX_PEOPLE,
  validateBooking,
  type Booking,
  type BookingErrors,
  type BookingInput,
  type Slot,
} from '../../lib/booking';
import { formatDateVn, formatPriceOrContact, formatVnd, toIsoDate, weekdayVn } from '../../lib/format';
import { downloadIcs } from '../../lib/ics';
import { Button } from '../ui';
import './booking.css';

const PROFILE_KEY = 'osaka.profile';

function loadProfile(): Partial<BookingInput> {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}');
  } catch {
    return {};
  }
}

interface Props {
  prefill?: BookingPrefill;
  /** 'select' renders a branch <select>; 'external' takes the branch from props (landing timeline). */
  branchMode?: 'select' | 'external';
  externalBranchId?: string;
  submitLabel?: string;
  compact?: boolean;
  onDone?: (b: Booking) => void;
}

export function BookingForm({ prefill = {}, branchMode = 'select', externalBranchId, submitLabel = 'Đặt lịch ngay', onDone }: Props) {
  const { toast } = useUI();
  const { branches, activeServices, treatments, treatmentsOf, findTreatment, findBranch } = useCatalog();
  const [values, setValues] = useState<BookingInput>(() => {
    const profile = loadProfile();
    return {
      ...emptyBookingInput(),
      name: profile.name ?? '',
      phone: profile.phone ?? '',
      email: profile.email ?? '',
      ...Object.fromEntries(Object.entries(prefill).filter(([, v]) => v !== undefined)),
    };
  });
  const [errors, setErrors] = useState<BookingErrors>({});
  const [touched, setTouched] = useState<Partial<Record<keyof BookingInput, boolean>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<Booking | null>(null);

  const [slots, setSlots] = useState<Slot[]>([]);
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotRefresh, setSlotRefresh] = useState(0);

  const branchId = branchMode === 'external' ? (externalBranchId ?? '') : values.branchId;
  const effective = useMemo(() => ({ ...values, branchId }), [values, branchId]);

  const catalogCtx = useMemo(() => ({ branches, treatments }), [branches, treatments]);

  // Re-apply prefill when it changes (e.g. user clicks another "Đặt lịch" button)
  useEffect(() => {
    setValues((v) => ({ ...v, ...Object.fromEntries(Object.entries(prefill).filter(([, x]) => x !== undefined)) }));
    setErrors((er) => ({
      ...er,
      ...(prefill.serviceId ? { serviceId: undefined } : {}),
      ...(prefill.branchId ? { branchId: undefined } : {}),
    }));
  }, [prefill.serviceId, prefill.branchId, prefill.date, prefill.time, prefill.people]); // eslint-disable-line react-hooks/exhaustive-deps

  const now = new Date();
  const todayIso = toIsoDate(now);
  const maxIso = toIsoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + MAX_DAYS_AHEAD));
  const treatment = findTreatment(values.serviceId);
  const people = Math.max(1, Number(values.people) || 1);

  // Fetch live availability from .NET 11 + MSSQL API
  useEffect(() => {
    if (!values.date || !branchId) {
      setSlots([]);
      setSuggestion(null);
      return;
    }
    const ac = new AbortController();
    setLoadingSlots(true);
    api
      .getSlots({ branchId, date: values.date, serviceId: values.serviceId || undefined, people }, ac.signal)
      .then((res) => {
        setSlots(res.slots);
        setSuggestion(res.nextAvailableDate);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setSlots([]);
          setSuggestion(null);
        }
      })
      .finally(() => {
        if (!ac.signal.aborted) setLoadingSlots(false);
      });
    return () => ac.abort();
  }, [values.date, branchId, values.serviceId, people, slotRefresh]);

  const noSlotsLeft = !loadingSlots && values.date && branchId && slots.length > 0 && !slots.some((s) => s.available);

  // Drop an already-chosen time that became unavailable after changing date/service/people/branch
  useEffect(() => {
    if (values.time && slots.length && !slots.find((s) => s.time === values.time && s.available)) {
      setValues((v) => ({ ...v, time: '' }));
      setErrors((er) => (er.time ? { ...er, time: undefined } : er));
    }
  }, [slots, values.time]);

  const pricing = calcTotal(treatment, people);

  const set = (field: keyof BookingInput) => (e: { target: { value: string } }) => {
    const value = e.target.value;
    setValues((v) => ({ ...v, [field]: value }));
    if (touched[field] || errors[field]) {
      const next = validateBooking({ ...effective, [field]: value }, new Date(), [], catalogCtx);
      setErrors((er) => ({ ...er, [field]: next[field] }));
    }
  };
  const blur = (field: keyof BookingInput) => () => {
    setTouched((t) => ({ ...t, [field]: true }));
    const next = validateBooking(effective, new Date(), [], catalogCtx);
    setErrors((er) => ({ ...er, [field]: next[field] }));
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { booking, errors: errs } = await api.createBooking(effective);
      if (!booking) {
        setErrors(errs);
        setTouched(Object.fromEntries(Object.keys(errs).map((k) => [k, true])));
        if (errs.time) setSlotRefresh((n) => n + 1);
        toast('Vui lòng kiểm tra lại thông tin đặt lịch', 'error');
        return;
      }
      localStorage.setItem(PROFILE_KEY, JSON.stringify({ name: booking.name, phone: values.phone, email: booking.email ?? '' }));
      setDone(booking);
      setSlotRefresh((n) => n + 1);
      toast(`Đặt lịch thành công! Mã lịch hẹn: ${booking.id}`);
      onDone?.(booking);
    } catch {
      toast('Không thể kết nối máy chủ. Vui lòng thử lại hoặc gọi hotline.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (done) return <BookingSuccess booking={done} onAgain={() => { setDone(null); setValues((v) => ({ ...v, time: '', note: '' })); }} />;

  const err = (f: keyof BookingInput) => (touched[f] || errors[f] ? errors[f] : undefined);
  const branch = findBranch(branchId);

  return (
    <form className="bform" onSubmit={onSubmit} noValidate>
      <Field error={err('name')}>
        <input
          className="bform__input"
          placeholder="Họ và tên*"
          aria-label="Họ và tên"
          value={values.name}
          onChange={set('name')}
          onBlur={blur('name')}
          autoComplete="name"
          maxLength={50}
        />
      </Field>

      <div className="bform__row">
        <Field error={err('phone')}>
          <input
            className="bform__input"
            placeholder="Số điện thoại*"
            aria-label="Số điện thoại"
            type="tel"
            inputMode="tel"
            value={values.phone}
            onChange={set('phone')}
            onBlur={blur('phone')}
            autoComplete="tel"
            maxLength={15}
          />
        </Field>
        <Field error={err('people')}>
          <input
            className="bform__input"
            placeholder="Số lượng người*"
            aria-label="Số lượng người"
            type="number"
            min={1}
            max={MAX_PEOPLE}
            value={values.people}
            onChange={set('people')}
            onBlur={blur('people')}
          />
        </Field>
      </div>

      <Field error={err('email')}>
        <input
          className="bform__input"
          placeholder="Email (nhận xác nhận lịch hẹn)"
          aria-label="Email"
          type="email"
          value={values.email}
          onChange={set('email')}
          onBlur={blur('email')}
          autoComplete="email"
        />
      </Field>

      {branchMode === 'select' && (
        <Field error={err('branchId')} select>
          <select
            className={`bform__input bform__select ${values.branchId ? '' : 'is-placeholder'}`}
            aria-label="Chọn cơ sở"
            value={values.branchId}
            onChange={set('branchId')}
            onBlur={blur('branchId')}
          >
            <option value="">Chọn cơ sở*</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} – {b.address}
              </option>
            ))}
          </select>
        </Field>
      )}

      <Field error={err('serviceId')} select>
        <select
          className={`bform__input bform__select ${values.serviceId ? '' : 'is-placeholder'}`}
          aria-label="Chọn dịch vụ"
          value={values.serviceId}
          onChange={set('serviceId')}
          onBlur={blur('serviceId')}
        >
          <option value="">Chọn dịch vụ</option>
          {activeServices.map((s) => {
            const catList = treatmentsOf(s.slug);
            if (!catList.length) return null;
            return (
              <optgroup key={s.slug} label={s.name}>
                {catList.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} – {formatPriceOrContact(t.price)}
                  </option>
                ))}
              </optgroup>
            );
          })}
        </select>
      </Field>

      <div className="bform__row">
        <Field error={err('date')}>
          <div className="bform__date">
            <input
              className={`bform__input ${values.date ? '' : 'is-empty'}`}
              type="date"
              aria-label="Ngày hẹn"
              min={todayIso}
              max={maxIso}
              value={values.date}
              onChange={set('date')}
              onBlur={blur('date')}
            />
            {!values.date && <span className="bform__date-ph">dd/mm/yyyy</span>}
            <img src={icon.calendar} alt="" aria-hidden="true" />
          </div>
        </Field>
        <Field error={err('time')} select>
          <select
            className={`bform__input bform__select ${values.time ? '' : 'is-placeholder'}`}
            aria-label="Giờ hẹn"
            value={values.time}
            onChange={set('time')}
            onBlur={blur('time')}
            disabled={!values.date || !branchId || loadingSlots}
            title={!branchId ? 'Vui lòng chọn cơ sở trước' : !values.date ? 'Vui lòng chọn ngày trước' : undefined}
          >
            <option value="">{loadingSlots ? 'Đang kiểm tra giờ...' : 'Giờ hẹn (không bắt buộc)'}</option>
            {slots.map((s) => (
              <option key={s.time} value={s.time} disabled={!s.available}>
                {s.time}
                {s.available ? (s.remaining <= 2 ? ` (còn ${s.remaining} chỗ)` : '') : ` – ${s.reason}`}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {noSlotsLeft && (
        <p className="bform__notice">
          Ngày {formatDateVn(values.date)} hiện hết khung giờ đặt sẵn — bạn vẫn có thể để trống giờ để spa liên hệ sắp xếp.
          {suggestion && (
            <>
              {' '}
              <button type="button" className="link-underline" onClick={() => setValues((v) => ({ ...v, date: suggestion }))}>
                Hoặc chọn ngày gần nhất còn trống: {formatDateVn(suggestion)}
              </button>
            </>
          )}
        </p>
      )}

      <Field error={err('note')}>
        <input
          className="bform__input"
          placeholder="Lưu ý khác"
          aria-label="Lưu ý khác"
          value={values.note}
          onChange={set('note')}
          onBlur={blur('note')}
          maxLength={500}
        />
      </Field>

      {(treatment || (branchMode === 'external' && branch)) && (
        <div className="bform__summary" aria-live="polite">
          {branchMode === 'external' && branch && (
            <span>
              Đặt tại: <strong>{branch.name}</strong>
            </span>
          )}
          {treatment && (
            <span>
              {treatment.price > 0 ? (
                <>
                  Tạm tính: <strong>{formatVnd(pricing.total)}</strong>
                  {pricing.rate > 0 && (
                    <em>
                      {' '}
                      (đã giảm {pricing.rate * 100}% cho nhóm {people} người – tiết kiệm {formatVnd(pricing.discount)})
                    </em>
                  )}
                </>
              ) : (
                <>
                  Giá dịch vụ: <strong>Liên hệ</strong>
                </>
              )}
              {' · '}
              {treatment.duration} phút
            </span>
          )}
        </div>
      )}
      {branchMode === 'external' && err('branchId') && <p className="bform__error">{err('branchId')}</p>}

      <div className="bform__submit">
        <Button type="submit" size="lg" className="bform__btn" disabled={submitting}>
          {submitting ? 'Đang gửi...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function Field({ children, error, select }: { children: ReactNode; error?: string; select?: boolean }) {
  return (
    <div className={`bform__field ${error ? 'has-error' : ''} ${select ? 'bform__field--select' : ''}`}>
      {children}
      {select && <img className="bform__caret" src={icon.selectCaret} alt="" aria-hidden="true" />}
      {error && (
        <p className="bform__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function BookingSuccess({ booking, onAgain }: { booking: Booking; onAgain?: () => void }) {
  const { closeBooking } = useUI();
  const { findTreatment, findBranch } = useCatalog();
  const t = findTreatment(booking.serviceId);
  const b = findBranch(booking.branchId);
  return (
    <div className="bsuccess" role="status">
      <div className="bsuccess__icon" aria-hidden="true">
        ✓
      </div>
      <h3 className="display gold-text">Đặt lịch thành công!</h3>
      <p>
        Cảm ơn <strong>{booking.name}</strong>. Osaka Spa sẽ gọi xác nhận qua số <strong>{booking.phone}</strong> trong ít phút.
        {booking.email && (
          <>
            {' '}
            Thông tin xác nhận đơn cũng sẽ được gửi qua email <strong>{booking.email}</strong>.
          </>
        )}
      </p>
      <dl className="bsuccess__info">
        <div>
          <dt>Mã lịch hẹn</dt>
          <dd className="bsuccess__code">{booking.id}</dd>
        </div>
        <div>
          <dt>Dịch vụ</dt>
          <dd>{t?.name}</dd>
        </div>
        <div>
          <dt>Thời gian</dt>
          <dd>
            {booking.time ? `${booking.time} – ` : 'Linh hoạt – '}
            {weekdayVn(booking.date)}, {formatDateVn(booking.date)}
          </dd>
        </div>
        <div>
          <dt>Cơ sở</dt>
          <dd>
            {b?.name} – {b?.address}
          </dd>
        </div>
        <div>
          <dt>Số khách</dt>
          <dd>{booking.people} người</dd>
        </div>
        <div>
          <dt>Tạm tính</dt>
          <dd>{formatPriceOrContact(booking.total)}</dd>
        </div>
      </dl>
      <div className="bsuccess__actions">
        <button type="button" className="btn btn--outline" onClick={() => downloadIcs(booking)}>
          Thêm vào lịch
        </button>
        <Link className="btn btn--outline" to={`/lich-hen?q=${booking.id}`} onClick={closeBooking}>
          Tra cứu lịch hẹn
        </Link>
        {onAgain && (
          <Button onClick={onAgain} arrow={false}>
            Đặt lịch khác
          </Button>
        )}
      </div>
      <p className="bsuccess__note">Bạn có thể hủy lịch miễn phí trước giờ hẹn ít nhất 2 tiếng.</p>
    </div>
  );
}
