import { Link } from 'react-router-dom';
import { icon } from '../../assets';
import { useUI } from '../../context/UIContext';
import type { Article } from '../../data/articles';
import type { Promotion } from '../../data/content';
import type { Testimonial } from '../../data/content';
import type { ServiceLanding, Treatment } from '../../data/services';
import type { Branch } from '../../data/site';
import { formatDateVn, formatShortPriceOrContact, formatVnd } from '../../lib/format';
import { Button, Stars } from '../ui';
import './cards.css';

/* ---------- Featured service (Component 90) ---------- */
export function ServiceCard({ service, alt }: { service: ServiceLanding; alt?: boolean }) {
  const useAlt = alt && service.altCard;
  const src = useAlt ? service.altCard!.image : service.cardImage;
  const style = useAlt
    ? { inset: 'auto', ...service.altCard!.style, maxWidth: 'none', objectFit: 'fill' as const }
    : { objectPosition: service.cardImagePos };
  return (
    <Link to={`/dich-vu/${service.slug}`} className="svc-card">
      <span className="svc-card__clip">
        <img className="svc-card__img" src={src} alt={service.name} loading="lazy" style={style} />
      </span>
      <span className="svc-card__shade" />
      <span className="svc-card__frame" />
      <span className="svc-card__body">
        <h3 className="display gold-text svc-card__title">{service.name}</h3>
        <p className="svc-card__desc">{service.shortDesc}</p>
        <span className="svc-card__more">Xem chi tiết</span>
      </span>
    </Link>
  );
}

/* ---------- Package / price card (landing Component 90 variant) ---------- */
export function PackageCard({ treatment, image, imagePos }: { treatment: Treatment; image?: string; imagePos?: string }) {
  const { openBooking, openConsult } = useUI();
  return (
    <article className="pkg-card">
      <span className="svc-card__clip">
        <img className="svc-card__img" src={image ?? treatment.image} alt={treatment.name} loading="lazy" style={{ objectPosition: imagePos ?? treatment.imagePos }} />
      </span>
      <span className="svc-card__shade" />
      <span className="svc-card__frame pkg-card__frame" />
      <div className="pkg-card__body">
        <h3 className="pkg-card__name">{treatment.name}</h3>
        <p className="display gold-text pkg-card__price">{formatShortPriceOrContact(treatment.price)}</p>
        <div className="pkg-card__actions">
          <button type="button" onClick={() => openBooking({ serviceId: treatment.id })}>
            Đặt lịch ngay
          </button>
          <img src={icon.dividerV} alt="" aria-hidden="true" />
          <button type="button" onClick={() => openConsult(treatment.name)}>
            Nhận tư vấn
          </button>
        </div>
      </div>
    </article>
  );
}

/* ---------- Treatment row (Component 107) ---------- */
export function TreatmentItem({ treatment }: { treatment: Treatment }) {
  const { openBooking } = useUI();
  return (
    <button type="button" className="treat-item" onClick={() => openBooking({ serviceId: treatment.id })} aria-label={`Đặt lịch ${treatment.name}`}>
      <span className="treat-item__img">
        <img src={treatment.image} alt="" loading="lazy" style={{ objectPosition: treatment.imagePos }} />
      </span>
      <span className="treat-item__body">
        <strong className="treat-item__name">{treatment.name}</strong>
        <span className="treat-item__price">{treatment.price > 0 ? `Từ ${formatVnd(treatment.price)}` : 'Liên hệ'}</span>
        <span className="treat-item__desc">{treatment.description}</span>
      </span>
    </button>
  );
}

/* ---------- Testimonial (Component 114) ---------- */
export function TestimonialCard({ t, compact }: { t: Testimonial; compact?: boolean }) {
  return (
    <article className={`review ${compact ? 'review--compact' : ''}`}>
      {!compact && t.photo && (
        <div className="review__photo">
          <img src={t.photo} alt={`Khách hàng ${t.name}`} loading="lazy" style={{ objectPosition: t.photoPos }} />
        </div>
      )}
      <header className="review__head">
        <img className="review__avatar" src={t.avatar} alt="" width={55} height={55} loading="lazy" />
        <div>
          <h3 className="review__name">{t.name}</h3>
          <p className="review__loc">{t.location}</p>
        </div>
        <Stars value={t.rating} />
      </header>
      <p className="review__text">{t.text}</p>
    </article>
  );
}

/* ---------- Branch (Component 117/118/119) ---------- */
export function BranchCard({ branch }: { branch: Branch }) {
  const { openBooking } = useUI();
  return (
    <article className="branch-card">
      <div className="branch-card__img">
        <img src={branch.image} alt={branch.name} loading="lazy" />
      </div>
      <h3 className="branch-card__name">{branch.name}</h3>
      <p className="branch-card__addr">{branch.address}</p>
      <p className="branch-card__meta">
        Điện thoại:{' '}
        <a href={`tel:${branch.phone.replace(/\s/g, '')}`}>
          <strong>{branch.phone}</strong>
        </a>
        <br />
        Giờ mở cửa: {branch.hours}
      </p>
      <div className="branch-card__actions">
        <Button onClick={() => openBooking({ branchId: branch.id })} style={{ width: 164 }}>
          Đặt lịch ngay
        </Button>
        <a className="link-underline branch-card__map" href={branch.mapUrl} target="_blank" rel="noreferrer">
          Chỉ đường
        </a>
      </div>
    </article>
  );
}

/* ---------- Promotion (Group 13) ---------- */
export function PromoCard({ promo, onOpen, badge }: { promo: Promotion; onOpen: () => void; badge?: string }) {
  return (
    <button type="button" className="promo-card" onClick={onOpen}>
      <span className="promo-card__img">
        <img src={promo.image} alt="" loading="lazy" />
        {badge && <span className="promo-card__badge">{badge}</span>}
      </span>
      <strong className="promo-card__title">{promo.title}</strong>
      <span className="promo-card__excerpt">{promo.excerpt}</span>
    </button>
  );
}

/* ---------- Article ---------- */
export function ArticleCard({ article }: { article: Article }) {
  return (
    <article className="article-card">
      <Link to={`/cam-nang/${article.slug}`} className="article-card__img">
        <img src={article.image} alt={article.title} loading="lazy" style={{ objectPosition: article.imagePos }} />
        <span className="article-card__cat">{article.category}</span>
      </Link>
      <div className="article-card__body">
        <time dateTime={article.date}>{formatDateVn(article.date)}</time>
        <h3>
          <Link to={`/cam-nang/${article.slug}`}>{article.title}</Link>
        </h3>
        <p>{article.excerpt}</p>
        <Link to={`/cam-nang/${article.slug}`} className="article-card__more">
          Xem thêm
        </Link>
      </div>
    </article>
  );
}

/* ---------- Article row (Group 18) ---------- */
export function ArticleRow({ article }: { article: Article }) {
  return (
    <article className="article-row">
      <Link to={`/cam-nang/${article.slug}`} className="article-row__img" tabIndex={-1} aria-hidden="true">
        <img src={article.image} alt="" loading="lazy" style={{ objectPosition: article.imagePos }} />
      </Link>
      <div className="article-row__body">
        <h3>
          <Link to={`/cam-nang/${article.slug}`}>{article.title}</Link>
        </h3>
        <p>{article.excerpt}</p>
        <Link to={`/cam-nang/${article.slug}`} className="article-row__more">
          Xem thêm
        </Link>
      </div>
    </article>
  );
}
