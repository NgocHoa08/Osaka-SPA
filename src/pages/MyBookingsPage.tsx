import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { img } from '../assets';
import { Button } from '../components/ui';
import { useCatalog } from '../context/CatalogContext';
import { useUI } from '../context/UIContext';
import { site } from '../data/site';
import { useDocumentTitle } from '../hooks';
import { api } from '../lib/api';
import { canCancel, minutesUntil, statusLabel, type Booking } from '../lib/booking';
import { formatDateVn, formatPriceOrContact, weekdayVn } from '../lib/format';
import { downloadIcs } from '../lib/ics';
import { PageHero } from './PageHero';
import './pages.css';

function countdown(min: number): string {
  if (min <= 0) return 'Đã diễn ra';
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  return d > 0 ? `Còn ${d} ngày ${h} giờ` : h > 0 ? `Còn ${h} giờ ${m} phút` : `Còn ${m} phút`;
}

export default function MyBookingsPage() {
  useDocumentTitle('Tra cứu lịch hẹn');
  const { toast, openBooking } = useUI();
  const { findTreatment, findBranch } = useCatalog();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const [input, setInput] = useState(query);
  const [results, setResults] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    setInput(query);
  }, [query]);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    const ac = new AbortController();
    setLoading(true);
    api
      .lookupBookings(query, ac.signal)
      .then((list) => setResults(list))
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          toast('Không thể tra cứu lịch hẹn. Vui lòng thử lại.', 'error');
        }
      })
      .finally(() => {
        if (!ac.signal.aborted) setLoading(false);
      });
    return () => ac.abort();
  }, [query, refresh, toast]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setParams(input.trim() ? { q: input.trim() } : {}, { replace: true });
  };

  const onCancel = async (id: string) => {
    if (!window.confirm('Bạn chắc chắn muốn hủy lịch hẹn này?')) return;
    try {
      const r = await api.cancelBooking(id);
      toast(r.message, r.ok ? 'success' : 'error');
      if (r.ok) setRefresh((n) => n + 1);
    } catch {
      toast('Không thể hủy lịch hẹn lúc này.', 'error');
    }
  };

  return (
    <>
      <PageHero
        title="Tra cứu lịch hẹn"
        lead="Nhập số điện thoại hoặc mã lịch hẹn (VD: OSK-261217-AB12) để xem, thêm vào lịch hoặc hủy lịch hẹn."
        image={img.gallery5}
        crumbs={[{ label: 'Tra cứu lịch hẹn' }]}
      />
      <section className="page-section">
        <div className="container">
          <form className="lookup" onSubmit={submit}>
            <input className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Số điện thoại hoặc mã lịch hẹn" aria-label="Số điện thoại hoặc mã lịch hẹn" />
            <Button type="submit" size="lg" disabled={loading}>
              {loading ? 'Đang tìm...' : 'Tra cứu'}
            </Button>
          </form>

          {query && !loading && results.length === 0 && (
            <div className="empty" style={{ marginTop: 26 }}>
              <p>Không tìm thấy lịch hẹn cho “{query}”. Vui lòng kiểm tra lại hoặc gọi {site.hotline}.</p>
              <Button onClick={() => openBooking()}>Đặt lịch mới</Button>
            </div>
          )}

          {results.length > 0 && (
            <ul className="booking-list">
              {results.map((b) => {
                const t = findTreatment(b.serviceId);
                const br = findBranch(b.branchId);
                const mins = minutesUntil(b);
                return (
                  <li key={b.id} className="booking-item">
                    <div>
                      <h3>
                        {t?.name} <span className={`status status--${b.status}`}>{statusLabel[b.status]}</span>
                      </h3>
                      <dl>
                        <div>
                          <dt>Mã lịch hẹn</dt>
                          <dd>{b.id}</dd>
                        </div>
                        <div>
                          <dt>Thời gian</dt>
                          <dd>
                            {b.time || 'Linh hoạt'} · {weekdayVn(b.date)}, {formatDateVn(b.date)}
                          </dd>
                        </div>
                        <div>
                          <dt>Cơ sở</dt>
                          <dd>{br?.name}</dd>
                        </div>
                        <div>
                          <dt>Khách hàng</dt>
                          <dd>
                            {b.name} · {b.people} người
                          </dd>
                        </div>
                        <div>
                          <dt>Tạm tính</dt>
                          <dd>{formatPriceOrContact(b.total)}</dd>
                        </div>
                        {b.status !== 'cancelled' && (
                          <div>
                            <dt>Trạng thái</dt>
                            <dd>{countdown(mins)}</dd>
                          </div>
                        )}
                      </dl>
                    </div>
                    <div className="booking-item__actions">
                      {b.status !== 'cancelled' && mins > 0 && (
                        <button type="button" className="btn btn--outline" onClick={() => downloadIcs(b)}>
                          Thêm vào lịch
                        </button>
                      )}
                      {canCancel(b) ? (
                        <button type="button" className="btn btn--outline" onClick={() => onCancel(b.id)}>
                          Hủy lịch
                        </button>
                      ) : (
                        b.status !== 'cancelled' &&
                        mins > 0 && <small style={{ maxWidth: 200, textAlign: 'right', opacity: 0.8 }}>Dưới 2 tiếng trước giờ hẹn – vui lòng gọi hotline để thay đổi.</small>
                      )}
                      <Button arrow={false} onClick={() => openBooking({ serviceId: b.serviceId, branchId: b.branchId, people: String(b.people) })}>
                        Đặt lại
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
