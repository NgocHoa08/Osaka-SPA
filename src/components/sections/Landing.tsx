import { useMemo, useState } from 'react';
import type React from 'react';
import { icon, img } from '../../assets';
import { useCatalog } from '../../context/CatalogContext';
import { useUI } from '../../context/UIContext';
import type { ServiceLanding } from '../../data/services';
import { useCarousel, useResponsiveCount } from '../../hooks';
import { BookingForm } from '../booking/BookingForm';
import { PackageCard, ServiceCard } from '../cards';
import { Arrow, Button, Dots, Ornament, Reveal, SectionTitle } from '../ui';
import { FaqSection, Stats, TestimonialsSection } from './Shared';
import './landing.css';
import './sections.css';

/* ================= Hero ================= */
export function LandingHero({ service }: { service: ServiceLanding }) {
  const { openBooking, openConsult } = useUI();
  const { treatmentsOf } = useCatalog();
  const first = treatmentsOf(service.slug)[0];
  return (
    <section className="lhero">
      <div className="bg-layer">
        <img src={service.hero.image} alt="" style={{ objectPosition: service.hero.imagePos ?? 'center' }} fetchPriority="high" />
        <span className="lhero__shade" />
      </div>
      <div className="container lhero__inner">
        <p className="lhero__eyebrow">{service.hero.eyebrow}</p>
        <h1 className="display lhero__title">{service.hero.title}</h1>
        <p className="lhero__sub">{service.hero.subtitle}</p>
        <div className="lhero__actions">
          <Button size="lg" style={{ width: 187 }} onClick={() => openBooking({ serviceId: first?.id })}>
            Đặt lịch ngay
          </Button>
          <button type="button" className="btn btn--outline btn--lg lhero__consult" onClick={() => openConsult(service.name)}>
            <img src={icon.chat} alt="" aria-hidden="true" />
            Tư vấn miễn phí
          </button>
        </div>
        <div className="lhero__stats">
          <Stats variant="boxed" />
        </div>
      </div>
    </section>
  );
}

/* ================= Intro ================= */
export function LandingIntro({ service }: { service: ServiceLanding }) {
  const { intro } = service;
  return (
    <section className="lintro">
      <div className="container lintro__grid">
        <Reveal className="lintro__img">
          <img src={intro.image} alt={service.name} loading="lazy" />
        </Reveal>
        <div className="lintro__text">
          <SectionTitle>{intro.title}</SectionTitle>
          <div className="lintro__body">
            <p className="lintro__lead">{intro.lead}</p>
            {intro.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </div>
        <Reveal className="lintro__strip" delay={150}>
          {intro.thumbs.map((t, i) => (
            <span key={i} className="lintro__thumb">
              <img src={t} alt="" loading="lazy" />
            </span>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

/* ================= Problems + Process ================= */
export function LandingProblems({ service }: { service: ServiceLanding }) {
  const perView = useResponsiveCount({ 0: 1, 700: 2, 1024: 3 });
  const car = useCarousel({ count: service.process.length, perView, autoplay: 0 });
  return (
    <section className="lprob">
      <div className="bg-layer">
        <img src={img.bgServices} alt="" style={{ opacity: 0.7 }} />
      </div>
      <div className="container">
        <SectionTitle center className="lprob__title">
          bạn có hay gặp tình trạng này không?
        </SectionTitle>
        <div className="lprob__grid">
          {service.problems.map((p, i) => (
            <Reveal key={p.title} className={`lprob__item lprob__item--${i < 2 ? 'top' : 'bottom'}`} delay={i * 80}>
              <span className="lprob__img">
                <img src={p.image} alt={p.title} loading="lazy" />
              </span>
              <div className="lprob__text">
                <h3>{p.title}</h3>
                <p>{p.text}</p>
              </div>
            </Reveal>
          ))}
        </div>

        <div className="section-head section-head--center lproc__head">
          <SectionTitle center>quy trình chăm sóc</SectionTitle>
          <p className="section-lead section-lead--center">
            Quy trình chuẩn {service.process.length} bước được thực hiện bởi kỹ thuật viên giàu kinh nghiệm, đảm bảo an toàn và mang lại hiệu quả thư giãn tối
            đa.
          </p>
        </div>
        <div className="carousel lproc" {...car.swipe} tabIndex={0}>
          {car.maxIndex > 0 && <Arrow dir="prev" size="lg" className="carousel__prev lproc__arrow" onClick={car.prev} />}
          <div className="carousel__viewport">
            <ol
              className="carousel__track"
              style={{ '--per': perView, '--gap': '15.5px', transform: `translateX(calc(${-car.index} * (100% + var(--gap)) / var(--per)))` } as React.CSSProperties}
            >
              {service.process.map((s) => (
                <li key={s.title} className="carousel__slide lproc__card">
                  <span className="lproc__img">
                    <img src={s.image} alt="" loading="lazy" />
                  </span>
                  <div className="lproc__box">
                    <h3>{s.title}</h3>
                    <p>{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          {car.maxIndex > 0 && <Arrow dir="next" size="lg" className="carousel__next lproc__arrow" onClick={car.next} />}
        </div>
      </div>
    </section>
  );
}

/* ================= Benefits ================= */
export function LandingBenefits({ service }: { service: ServiceLanding }) {
  return (
    <section className="lbenefit">
      <div className="container">
        <div className="section-head section-head--center lbenefit__head">
          <SectionTitle center>Những giá trị tuyệt vời bạn nhận được</SectionTitle>
          <Ornament />
        </div>
        <ul className="lbenefit__grid">
          {service.benefits.map((b, i) => (
            <Reveal as="li" key={b.title} className="lbenefit__item" delay={i * 90}>
              <span className="lbenefit__icon">
                <img src={b.icon} alt="" />
              </span>
              <h3>{b.title}</h3>
              <p>{b.text}</p>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ================= Spaces (center-focus carousel) ================= */
export function LandingSpaces({ service }: { service: ServiceLanding }) {
  const n = service.spaces.length;
  const car = useCarousel({ count: n, perView: 1, autoplay: 5000 });
  const half = Math.floor(n / 2);
  return (
    <section className="lspace">
      <div className="bg-layer">
        <img src={img.bgServices} alt="" style={{ opacity: 0.53 }} />
      </div>
      <div className="container section-head section-head--center lspace__head">
        <SectionTitle center>không gian tại osaka spa</SectionTitle>
        <Ornament size="lg" />
      </div>
      <div className="lspace__stage" {...car.swipe} tabIndex={0} aria-roledescription="carousel">
        {service.spaces.map((s, i) => {
          const d = ((i - car.index + n + half) % n) - half;
          return (
            <figure
              key={s.title}
              className={`lspace__slide ${d === 0 ? 'is-active' : ''}`}
              style={{ '--d': d, zIndex: 10 - Math.abs(d), opacity: Math.abs(d) > 1 ? 0 : 1 } as React.CSSProperties}
              aria-hidden={d !== 0}
              onClick={() => d !== 0 && car.goTo(i)}
            >
              <img src={s.image} alt={s.title} loading="lazy" style={{ objectPosition: s.imagePos }} />
              <figcaption className="lspace__caption">
                <strong>{s.title}</strong>
                <span>{s.text}</span>
              </figcaption>
              <span className="lspace__dim" />
            </figure>
          );
        })}
      </div>
      <Dots variant="light" className="lspace__dots" count={n} active={car.index} onSelect={car.goTo} />
    </section>
  );
}

/* ================= Packages ================= */
const packageImages: Record<string, { image: string; pos?: string }> = {
  'tl-co-vai-gay-nu': { image: img.svcTherapy },
  'tl-co-vai-gay-nam': { image: img.svcBodyMassage },
  'tl-chan-nu': { image: img.landingPackage3, pos: 'center' },
  'tl-chan-nam': { image: img.treatFootMale, pos: 'center 100%' },
};

const LANDING_SLIDER_BP = { 0: 1, 640: 2, 1024: 4 };

export function LandingPackages({ service }: { service: ServiceLanding }) {
  const { treatmentsOf } = useCatalog();
  const { openConsult } = useUI();
  const list = treatmentsOf(service.slug);
  const perView = useResponsiveCount(LANDING_SLIDER_BP);
  const showNav = list.length > perView;
  const car = useCarousel({ count: list.length, perView, loop: true, autoplay: showNav ? 5000 : 0 });
  return (
    <section className="section lpkg" id="bang-gia-dich-vu">
      <div className="container">
        <div className="section-head section-head--center">
          <SectionTitle center>Lựa chọn gói dịch vụ phù hợp</SectionTitle>
          <p className="section-lead section-lead--center">
            Bảng giá minh bạch, không phát sinh chi phí. Đặt lịch theo nhóm từ 2 người được giảm 5%, từ 4 người được giảm 10% tổng hóa đơn.
          </p>
        </div>
        {list.length === 0 ? (
          <div className="fav__empty">
            <p>
              Các gói liệu trình cho <strong>{service.name}</strong> đang được cập nhật. Liên hệ ngay để được chuyên viên Osaka Spa tư vấn và báo giá ưu đãi.
            </p>
            <Button arrow={false} onClick={() => openConsult(service.name)}>
              Nhận tư vấn miễn phí
            </Button>
          </div>
        ) : (
          <>
            <div className="carousel feat__carousel" {...car.swipe} tabIndex={0} aria-roledescription="carousel" aria-label="Các gói dịch vụ">
              {showNav && <Arrow dir="prev" size="md" className="carousel__prev" onClick={car.prev} />}
              <div className="carousel__viewport feat__viewport">
                <ul
                  className="carousel__track"
                  style={
                    {
                      '--per': perView,
                      '--gap': '14px',
                      justifyContent: list.length < perView ? 'center' : undefined,
                      transform: showNav ? `translateX(calc(${-car.index} * (100% + var(--gap)) / var(--per)))` : undefined,
                    } as React.CSSProperties
                  }
                >
                  {list.map((t) => (
                    <li key={t.id} className="carousel__slide">
                      <PackageCard
                        treatment={t}
                        image={t.image || packageImages[t.id]?.image}
                        imagePos={t.imagePos ?? packageImages[t.id]?.pos}
                      />
                    </li>
                  ))}
                </ul>
              </div>
              {showNav && <Arrow dir="next" size="md" className="carousel__next" onClick={car.next} />}
            </div>
            {showNav && (
              <Dots variant="light" className="feat__dots" count={car.maxIndex + 1} active={car.index} onSelect={car.goTo} />
            )}
          </>
        )}
      </div>
    </section>
  );
}

/* ================= Reviews + FAQ (shared background) ================= */
export function LandingReviewsFaq({ service }: { service: ServiceLanding }) {
  const { testimonials } = useCatalog();
  const compactList = useMemo(() => testimonials.slice(0, 3), [testimonials]);
  return (
    <div className="lreviews">
      <div className="bg-layer">
        <img src={img.bgPromo} alt="" />
        <span className="promo__overlay" />
      </div>
      <TestimonialsSection items={compactList} compact className="lreviews__reviews" />
      <div className="lreviews__faq">
        <FaqSection items={service.faqs} bgOpacity={0} lead="Giải đáp những thắc mắc thường gặp về liệu trình để bạn yên tâm trải nghiệm." />
      </div>
    </div>
  );
}

/* ================= Branch system + booking ================= */
export function LandingBooking({ service }: { service: ServiceLanding }) {
  const { branches, treatmentsOf, siteConfig } = useCatalog();
  const siteInfo = siteConfig.site;
  const [branchId, setBranchId] = useState(branches[1]?.id ?? branches[0]?.id ?? '');
  const prefill = useMemo(() => ({ serviceId: treatmentsOf(service.slug)[0]?.id }), [service.slug, treatmentsOf]);
  return (
    <section className="lbook" id="dat-lich">
      <div className="container lbook__grid">
        <div className="lbook__left">
          <SectionTitle>hệ thống cơ sở</SectionTitle>
          <p className="lbook__info">
            <b>Email:</b> <a href={`mailto:${siteInfo.email}`}>{siteInfo.email}</a>
            <br />
            <b>Giờ mở cửa:</b> {siteInfo.hours}
          </p>
          <div className="timeline" role="radiogroup" aria-label="Chọn cơ sở đặt lịch">
            <img className="timeline__line" src={icon.timelineLine} alt="" aria-hidden="true" />
            {branches.map((b) => {
              const active = b.id === branchId;
              return (
                <div key={b.id} className={`timeline__row ${active ? 'is-active' : ''}`}>
                  <button
                    type="button"
                    className="timeline__dot"
                    aria-label={`Chọn ${b.name}`}
                    aria-pressed={active}
                    title={`Chọn ${b.name}`}
                    onClick={() => setBranchId(b.id)}
                  >
                    <img src={active ? icon.timelineDotActive : icon.timelineDot} alt="" aria-hidden="true" />
                  </button>
                  <button type="button" role="radio" aria-checked={active} className="tl-card" onClick={() => setBranchId(b.id)}>
                    <span className="tl-card__img">
                      <img src={b.image} alt={b.name} loading="lazy" />
                    </span>
                    <span className="tl-card__body">
                      <strong>{b.name}</strong>
                      <span>{b.address}</span>
                      <span className="tl-card__phone">
                        Điện thoại: <b>{b.phone}</b>
                      </span>
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lbook__box">
          <div className="bg-layer lbook__bg">
            <span className="lbook__tint" />
            <img src={img.landingBooking} alt="" />
          </div>
          <div className="lbook__content">
            <p className="script lbook__script">Bạn sẵn sàng thư giãn?</p>
            <h2 className="display gold-text section-title lbook__title">bạn có hẹn với osaka spa</h2>
            <p className="lbook__lead">
              Hãy để Osaka Spa đồng hành cùng bạn trên hành trình chăm sóc và tái tạo năng lượng. Liên hệ ngay để được tư vấn liệu trình phù hợp.
            </p>
            <BookingForm branchMode="external" externalBranchId={branchId} prefill={prefill} />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ================= Other services ================= */
export function LandingOthers({ service }: { service: ServiceLanding }) {
  const { otherServices } = useCatalog();
  const list = otherServices(service.slug, 12);
  const perView = useResponsiveCount(LANDING_SLIDER_BP);
  const showNav = list.length > perView;
  const car = useCarousel({ count: list.length, perView, loop: true, autoplay: showNav ? 5000 : 0 });
  if (!list.length) return null;
  return (
    <section className="section lothers">
      <div className="container">
        <SectionTitle center className="lothers__title">
          khám phá dịch vụ khác
        </SectionTitle>
        <div className="carousel feat__carousel" {...car.swipe} tabIndex={0} aria-roledescription="carousel" aria-label="Khám phá dịch vụ khác">
          {showNav && <Arrow dir="prev" size="md" className="carousel__prev" onClick={car.prev} />}
          <div className="carousel__viewport feat__viewport">
            <ul
              className="carousel__track"
              style={
                {
                  '--per': perView,
                  '--gap': '15px',
                  justifyContent: list.length < perView ? 'center' : undefined,
                  transform: showNav ? `translateX(calc(${-car.index} * (100% + var(--gap)) / var(--per)))` : undefined,
                } as React.CSSProperties
              }
            >
              {list.map((s) => (
                <li key={s.slug} className="carousel__slide">
                  <ServiceCard service={s} alt />
                </li>
              ))}
            </ul>
          </div>
          {showNav && <Arrow dir="next" size="md" className="carousel__next" onClick={car.next} />}
        </div>
        {showNav && (
          <Dots variant="light" className="feat__dots" count={car.maxIndex + 1} active={car.index} onSelect={car.goTo} />
        )}
      </div>
    </section>
  );
}
