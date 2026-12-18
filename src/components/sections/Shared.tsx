import { useState } from 'react';
import type React from 'react';
import { Link } from 'react-router-dom';
import { icon, img } from '../../assets';
import { useCatalog } from '../../context/CatalogContext';
import { useUI } from '../../context/UIContext';
import type { Testimonial } from '../../data/content';
import { useCarousel, useCountUp, useInView, useResponsiveCount } from '../../hooks';
import { BranchCard, TestimonialCard } from '../cards';
import { Accordion, Arrow, Button, Lightbox, Ornament, Reveal, SectionTitle } from '../ui';
import './sections.css';

/* ---------------- Stats counter ---------------- */
function Stat({ value, suffix, label, start }: { value: number; suffix: string; label: string; start: boolean }) {
  const n = useCountUp(value, start);
  return (
    <div className="stat">
      <p className="stat__num">
        {n.toLocaleString('de-DE')}
        {suffix}
      </p>
      <p className="stat__label">{label}</p>
    </div>
  );
}

export function Stats({ variant = 'plain' }: { variant?: 'plain' | 'boxed' }) {
  const { siteConfig } = useCatalog();
  const { ref, inView } = useInView<HTMLDivElement>();
  return (
    <div ref={ref} className={`stats stats--${variant}`}>
      {siteConfig.stats.map((s, i) => (
        <div key={`${i}-${s.label}`} className="stats__cell">
          {variant === 'boxed' && i > 0 && <img className="stats__divider" src={icon.statDivider} alt="" aria-hidden="true" />}
          <Stat {...s} start={inView} />
        </div>
      ))}
    </div>
  );
}

/* ---------------- Testimonials ---------------- */
export function TestimonialsSection({
  items,
  compact,
  className = '',
  background,
}: {
  items?: Testimonial[];
  compact?: boolean;
  className?: string;
  background?: React.ReactNode;
}) {
  const { testimonials: catalogTestimonials } = useCatalog();
  const source = items ?? catalogTestimonials;
  const perView = useResponsiveCount({ 0: 1, 700: 2, 1024: 3 });
  const list = compact ? source : source.filter((t) => t.photo);
  const car = useCarousel({ count: list.length, perView, autoplay: 6000 });
  const showNav = list.length > perView;
  return (
    <section className={`section reviews ${compact ? 'reviews--compact' : ''} ${className}`} id="cam-nhan">
      {background}
      <div className="container">
        <div className="section-head section-head--center reviews__head">
          <SectionTitle center>Cảm nhận của khách hàng</SectionTitle>
          <Ornament />
        </div>
        <div className="carousel" {...car.swipe} tabIndex={0} aria-roledescription="carousel">
          {showNav && <Arrow dir="prev" size="md" className="carousel__prev" onClick={car.prev} />}
          <div className="carousel__viewport">
            <ul
              className="carousel__track"
              style={{ '--per': perView, transform: `translateX(calc(${-car.index} * (100% + var(--gap)) / var(--per)))` } as React.CSSProperties}
            >
              {list.map((t) => (
                <li key={t.id} className="carousel__slide">
                  <TestimonialCard t={t} compact={compact} />
                </li>
              ))}
            </ul>
          </div>
          {showNav && <Arrow dir="next" size="md" className="carousel__next" onClick={car.next} />}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Branches ---------------- */
export function BranchesSection() {
  const { branches } = useCatalog();
  return (
    <section className="section branches" id="co-so">
      <div className="container">
        <div className="section-head section-head--center">
          <SectionTitle center>địa chỉ cơ sở osaka spa tại hà nội</SectionTitle>
          <Ornament />
        </div>
        <div className="branches__grid">
          {branches.map((b, i) => (
            <Reveal key={b.id} delay={i * 100}>
              <BranchCard branch={b} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- FAQ ---------------- */
export function FaqSection({
  items,
  image,
  lead = 'Những thắc mắc thường gặp khi trải nghiệm dịch vụ tại Osaka Spa. Nếu chưa tìm thấy câu trả lời, hãy gọi hotline để được hỗ trợ.',
  bgOpacity = 0.53,
}: {
  items?: { q: string; a: string }[];
  image?: string;
  lead?: string;
  bgOpacity?: number;
}) {
  const { homeFaqs, siteConfig } = useCatalog();
  const site = siteConfig.site;
  const faqPhone = siteConfig.faqHotline?.trim() || site.hotline;
  const faqPhoneRaw = faqPhone.replace(/\D/g, '') || site.hotlineRaw;
  const faqImg = image || siteConfig.pageBanners.faq || img.gallery5;
  const rawList = items ?? homeFaqs;
  const list = rawList.map((f) => ({
    q: f.q,
    a: f.a.replace(/0912\s*110\s*729/g, faqPhone),
  }));
  return (
    <section className="section faq" id="hoi-dap">
      <div className="bg-layer">
        <img src={img.bgServices} alt="" style={{ opacity: bgOpacity }} />
      </div>
      <div className="container faq__grid">
        <Reveal className="faq__img">
          <img src={faqImg} alt="Không gian Osaka Spa" loading="lazy" />
        </Reveal>
        <div className="faq__content">
          <SectionTitle>câu hỏi thường gặp</SectionTitle>
          <p className="section-lead faq__lead">{lead}</p>
          <Accordion items={list} />
          <p className="faq__more">
            Vẫn còn thắc mắc? <a href={`tel:${faqPhoneRaw}`}>Gọi {faqPhone}</a>
          </p>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Gallery ---------------- */
export function GallerySection() {
  const { siteConfig } = useCatalog();
  const galleryImages = siteConfig.gallery;
  const perView = useResponsiveCount({ 0: 1.4, 600: 2.5, 900: 3.5, 1200: 5 });
  const whole = Math.floor(perView);
  const car = useCarousel({ count: galleryImages.length * 2, perView: whole, autoplay: 4000 });
  const [lightbox, setLightbox] = useState<number | null>(null);
  // Duplicate list so the full-bleed strip always has items to slide into
  const items = [...galleryImages, ...galleryImages];
  if (!galleryImages.length) return null;
  return (
    <section className="section gallery" id="hinh-anh">
      <div className="container section-head section-head--center">
        <SectionTitle center>hình ảnh cơ sở</SectionTitle>
        <p className="section-lead section-lead--center">
          Không gian thư giãn mang đậm phong cách Nhật Bản với gỗ tự nhiên, cây xanh và ánh sáng dịu nhẹ tại các cơ sở của Osaka Spa.
        </p>
      </div>
      <div className="gallery__strip" {...car.swipe}>
        <ul
          className="gallery__track"
          style={{ '--per': perView, transform: `translateX(calc(${-car.index} * (100% + 25px) / var(--per)))` } as React.CSSProperties}
        >
          {items.map((g, i) => (
            <li key={`${g.id}-${i}`}>
              <button type="button" onClick={() => setLightbox(i % galleryImages.length)} aria-label={`Xem ảnh: ${g.alt}`}>
                <img src={g.src} alt={g.alt} loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
        <Arrow dir="prev" size="md" className="gallery__prev" onClick={car.prev} />
        <Arrow dir="next" size="md" className="gallery__next" onClick={car.next} />
      </div>
      <Lightbox images={galleryImages} index={lightbox} onClose={() => setLightbox(null)} onIndex={setLightbox} />
    </section>
  );
}

/* ---------------- Team / contact banner ---------------- */
export function TeamBanner() {
  const { openBooking } = useUI();
  const { branches, siteConfig } = useCatalog();
  const { site, teamBanner } = siteConfig;
  return (
    <section className="team" id="lien-he-nhanh">
      <div className="bg-layer team__bg">
        <img src={teamBanner.image || img.bgTeam} alt="" />
        <span className="team__overlay" />
      </div>
      <div className="container team__inner">
        <p className="team__eyebrow">{teamBanner.eyebrow}</p>
        <h2 className="team__title">{teamBanner.title}</h2>
        <p className="team__lead">{teamBanner.lead}</p>
        <div className="team__branches">
          {branches.map((b) => (
            <button key={b.id} type="button" className="team__branch" onClick={() => openBooking({ branchId: b.id })}>
              <strong>{b.name}</strong>
              <span>{b.address}</span>
              <span>
                Điện thoại: <b>{b.phone}</b>
              </span>
            </button>
          ))}
        </div>
        <p className="team__info">
          <span>
            <b>Email:</b> <a href={`mailto:${site.email}`}>{site.email}</a>
          </span>
          <span>
            <b>Giờ mở cửa: </b>
            {site.hours}
          </span>
        </p>
        <Button onClick={() => openBooking()} style={{ width: 198 }}>
          Đặt lịch ngay
        </Button>
      </div>
    </section>
  );
}

export function MoreLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link to={to} className="more-link">
      {children}
    </Link>
  );
}
