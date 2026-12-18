import { Link } from 'react-router-dom';
import { icon } from '../../assets';
import { useCatalog } from '../../context/CatalogContext';
import { quickLinks } from '../../data/site';
import { Logo } from '../ui';
import './layout.css';

export function Footer() {
  const { branches, siteConfig } = useCatalog();
  const { site, socials } = siteConfig;
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <Link to="/" className="footer__logo" aria-label="OSAKA SPA – Trang chủ">
          <Logo style={{ width: 177.04, height: 139.761 }} />
        </Link>

        <ul className="footer__socials">
          {socials.map((s) => (
            <li key={s.id}>
              <a href={s.href} target={s.id === 'gmail' ? undefined : '_blank'} rel="noreferrer">
                <img src={icon[s.icon]} alt="" />
                <span>{s.label}</span>
              </a>
            </li>
          ))}
        </ul>

        <img className="footer__line" src={icon.lineFooter} alt="" aria-hidden="true" />

        <div className="footer__cols">
          {branches.map((b) => (
            <div key={b.id} className="footer__branch">
              <h3>{b.name}</h3>
              <p>
                <strong>Địa chỉ:</strong> {b.address}
              </p>
              <p>
                <strong>Hotline:</strong> <a href={`tel:${b.phone.replace(/\s/g, '')}`}>{b.phone}</a>
              </p>
              <p>
                <strong>Giờ mở cửa:</strong> {b.hours}
              </p>
              <a className="footer__map" href={b.mapUrl} target="_blank" rel="noreferrer">
                Chỉ đường
              </a>
            </div>
          ))}
          <div className="footer__links">
            <h3>Liên kết nhanh</h3>
            <ul>
              {quickLinks.map((l) => (
                <li key={l.to}>
                  <Link to={l.to}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <img className="footer__line footer__line--bottom" src={icon.lineFooterBottom} alt="" aria-hidden="true" />

        <div className="footer__bottom">
          <p>{site.copyright}</p>
          <p>
            <Link to="/chinh-sach/dieu-khoan">Điều khoản dịch vụ</Link> / <Link to="/chinh-sach/bao-mat">Chính sách bảo mật</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
