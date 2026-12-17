import { useState } from 'react';
import { Link } from 'react-router-dom';
import { img } from '../assets';
import { BookingForm } from '../components/booking/BookingForm';
import { FaqSection } from '../components/sections/Shared';
import { Button } from '../components/ui';
import { useCatalog } from '../context/CatalogContext';
import { useUI } from '../context/UIContext';
import { site, socials } from '../data/site';
import { icon } from '../assets';
import { useDocumentTitle } from '../hooks';
import { PageHero } from './PageHero';
import './pages.css';

export default function ContactPage() {
  useDocumentTitle('Liên hệ');
  const { openConsult } = useUI();
  const { branches } = useCatalog();
  const [active, setActive] = useState(branches[0]?.id ?? 'nghia-tan');
  const branch = branches.find((b) => b.id === active) ?? branches[0];
  return (
    <>
      <PageHero
        title="Liên hệ & đặt lịch"
        lead={`Hotline ${site.hotline} · ${site.hours}`}
        image={img.branchLinhNam}
        crumbs={[{ label: 'Liên hệ' }]}
      />
      <section className="page-section">
        <div className="container contact">
          <div>
            <h2 className="display gold-text section-title">Hệ thống cơ sở</h2>
            <p style={{ marginTop: 6 }}>
              <b>Email:</b> <a href={`mailto:${site.email}`}>{site.email}</a>
              <br />
              <b>Hotline:</b> <a href={`tel:${site.hotlineRaw}`}>{site.hotline}</a>
            </p>
            <div className="contact__tabs" role="tablist" aria-label="Chọn cơ sở">
              {branches.map((b) => (
                <button key={b.id} type="button" role="tab" aria-selected={b.id === active} className={`chip ${b.id === active ? 'is-active' : ''}`} onClick={() => setActive(b.id)}>
                  {b.shortName}
                </button>
              ))}
            </div>
            <div className="contact__card">
              <h3>{branch.name}</h3>
              <p>
                <b>Địa chỉ:</b> {branch.address}
              </p>
              <p>
                <b>Điện thoại:</b> <a href={`tel:${branch.phone.replace(/\s/g, '')}`}>{branch.phone}</a> · <b>Giờ mở cửa:</b> {branch.hours}
              </p>
              <p style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
                <Button href={branch.mapUrl} variant="outline" arrow={false}>
                  Chỉ đường Google Maps
                </Button>
                <Button arrow={false} onClick={() => openConsult()}>
                  Nhận tư vấn
                </Button>
                <Link className="btn btn--outline" to="/lich-hen">
                  Tra cứu lịch hẹn
                </Link>
              </p>
            </div>
            <div className="contact__map">
              <iframe key={branch.id} title={`Bản đồ ${branch.name}`} src={branch.mapEmbed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
            </div>
            <ul className="footer__socials" style={{ justifyContent: 'flex-start', marginTop: 18 }}>
              {socials.map((s) => (
                <li key={s.id}>
                  <a href={s.href} target="_blank" rel="noreferrer">
                    <img src={icon[s.icon]} alt="" />
                    <span>{s.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className="form-box">
            <p className="script" style={{ textAlign: 'center' }}>
              Bạn sẵn sàng thư giãn?
            </p>
            <h2 className="display gold-text section-title">bạn có hẹn với osaka spa</h2>
            <p>Điền thông tin bên dưới, Osaka Spa sẽ gọi xác nhận lịch hẹn trong ít phút.</p>
            <BookingForm prefill={{ branchId: active }} />
          </div>
        </div>
      </section>
      <FaqSection />
    </>
  );
}
