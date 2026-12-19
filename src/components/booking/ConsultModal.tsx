import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useCatalog } from '../../context/CatalogContext';
import { useUI } from '../../context/UIContext';
import { api } from '../../lib/api';
import { validateConsultation } from '../../lib/booking';
import { Button, Modal } from '../ui';
import './booking.css';

export function ConsultModal() {
  const { consultOpen, closeConsult, consultTopic, toast } = useUI();
  const { activeServices, branches, siteConfig } = useCatalog();
  const site = siteConfig.site;
  const [values, setValues] = useState({ name: '', phone: '', topic: '', branchId: '', message: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (consultOpen) {
      setValues((v) => ({ ...v, topic: consultTopic || v.topic || activeServices[0]?.name || 'Khác' }));
      setErrors({});
      setTouched({});
      setSent(false);
    }
  }, [consultOpen, consultTopic, activeServices]);

  const setField = (field: 'name' | 'phone' | 'message') => (val: string) => {
    const nextVals = { ...values, [field]: val };
    setValues(nextVals);
    if (touched[field] || errors[field]) {
      const nextErrs = validateConsultation(nextVals);
      setErrors((prev) => ({ ...prev, [field]: nextErrs[field] ?? '' }));
    }
  };

  const blurField = (field: 'name' | 'phone' | 'message') => () => {
    setTouched((t) => ({ ...t, [field]: true }));
    const nextErrs = validateConsultation(values);
    setErrors((prev) => ({ ...prev, [field]: nextErrs[field] ?? '' }));
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clientErrors = validateConsultation(values);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      setTouched({ name: true, phone: true, message: true });
      if (clientErrors.name) nameRef.current?.focus();
      else if (clientErrors.phone) phoneRef.current?.focus();
      toast('Vui lòng nhập đúng số điện thoại và thông tin liên hệ', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const { item, errors: errs } = await api.createConsultation(values);
      setErrors(errs);
      if (item) {
        setSent(true);
        toast('Đã gửi yêu cầu tư vấn. Chúng tôi sẽ liên hệ lại trong 15 phút!');
      } else if (Object.keys(errs).length > 0) {
        setTouched({ name: true, phone: true, message: true });
        if (errs.name) nameRef.current?.focus();
        else if (errs.phone) phoneRef.current?.focus();
        toast('Vui lòng kiểm tra lại số điện thoại và thông tin liên hệ', 'error');
      }
    } catch {
      toast('Không thể gửi yêu cầu. Vui lòng thử lại hoặc gọi hotline.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={consultOpen} onClose={closeConsult} label="Nhận tư vấn miễn phí" size="sm">
      <div className="bmodal">
        <h2 className="display gold-text bmodal__title">Tư vấn miễn phí</h2>
        {sent ? (
          <div className="bsuccess">
            <div className="bsuccess__icon">✓</div>
            <p>
              Cảm ơn <strong>{values.name}</strong>! Chuyên viên Osaka Spa sẽ gọi lại cho bạn qua số <strong>{values.phone}</strong> trong giờ làm việc ({site.hours}).
            </p>
            <Button onClick={closeConsult} arrow={false}>
              Đóng
            </Button>
          </div>
        ) : (
          <>
            <p className="bmodal__lead">Để lại thông tin, chuyên viên sẽ gọi lại tư vấn liệu trình phù hợp nhất với bạn.</p>
            <form className="bform" onSubmit={onSubmit} noValidate>
              <div className={`bform__field ${errors.name ? 'has-error' : ''}`}>
                <input
                  ref={nameRef}
                  className="bform__input"
                  placeholder="Họ và tên*"
                  aria-label="Họ và tên"
                  autoComplete="name"
                  maxLength={50}
                  value={values.name}
                  onChange={(e) => setField('name')(e.target.value)}
                  onBlur={blurField('name')}
                />
                {errors.name && (
                  <p className="bform__error" role="alert">
                    {errors.name}
                  </p>
                )}
              </div>
              <div className={`bform__field ${errors.phone ? 'has-error' : ''}`}>
                <input
                  ref={phoneRef}
                  className="bform__input"
                  placeholder="Số điện thoại* (VD: 0912 110 729)"
                  aria-label="Số điện thoại"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  maxLength={15}
                  value={values.phone}
                  onChange={(e) => setField('phone')(e.target.value)}
                  onBlur={blurField('phone')}
                />
                {errors.phone && (
                  <p className="bform__error" role="alert">
                    {errors.phone}
                  </p>
                )}
              </div>
              <div className="bform__field bform__field--select">
                <select
                  className="bform__input bform__select"
                  aria-label="Dịch vụ quan tâm"
                  value={values.topic}
                  onChange={(e) => setValues({ ...values, topic: e.target.value })}
                >
                  {activeServices.map((s) => (
                    <option key={s.slug} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                  <option value="Khác">Khác</option>
                </select>
              </div>
              <div className="bform__field bform__field--select">
                <select
                  className={`bform__input bform__select ${values.branchId ? '' : 'is-placeholder'}`}
                  aria-label="Cơ sở quan tâm"
                  value={values.branchId}
                  onChange={(e) => setValues({ ...values, branchId: e.target.value })}
                >
                  <option value="">Chọn cơ sở gần bạn (không bắt buộc)</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className={`bform__field ${errors.message ? 'has-error' : ''}`}>
                <textarea
                  className="bform__input bform__textarea"
                  placeholder="Bạn cần tư vấn điều gì?"
                  aria-label="Nội dung"
                  rows={3}
                  maxLength={500}
                  value={values.message}
                  onChange={(e) => setField('message')(e.target.value)}
                  onBlur={blurField('message')}
                />
                {errors.message && (
                  <p className="bform__error" role="alert">
                    {errors.message}
                  </p>
                )}
              </div>
              <div className="bform__submit">
                <Button type="submit" size="lg" disabled={submitting}>
                  {submitting ? 'Đang gửi...' : 'Gửi yêu cầu'}
                </Button>
              </div>
            </form>
          </>
        )}
      </div>
    </Modal>
  );
}
