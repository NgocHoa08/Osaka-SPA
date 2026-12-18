import { useMemo, useState } from 'react';
import type React from 'react';
import { Link } from 'react-router-dom';
import { img } from '../../assets';
import { useCatalog } from '../../context/CatalogContext';
import { useUI } from '../../context/UIContext';
import { activePromotions, daysLeft, reasons, type Promotion } from '../../data/content';
import { useCarousel, useResponsiveCount } from '../../hooks';
import { formatDateVn, formatVnd } from '../../lib/format';
import { ArticleRow, PromoCard, ServiceCard, TreatmentItem } from '../cards';
import { Arrow, Button, Dots, Modal, Reveal, SectionTitle } from '../ui';
import { Stats } from './Shared';
import './sections.css';

/* ================= Hero carousel ================= */
type Slide =
  | { kind: 'image'; src: string; alt: string; to?: string }
  | { kind: 'composed'; src: string; pos?: string; eyebrow: string; title: string; text: string; cta: string; to: string };

const slides: Slide[] = [
  { kind: 'image', src: img.heroBanner1, alt: 'OSAKA SPA – Tinh hoa chăm sóc sắc đẹp Nhật Bản, tận tâm cùng cô giáo Tâm Băng', to: '/ve-chung-toi' },
  { kind: 'image', src: img.heroBanner2, alt: 'Hệ thống dưỡng sinh Nhật Bản cùng cô giáo Tâm Băng – Dịch vụ đẳng cấp, mức giá bình dân', to: '/dich-vu' },
  {
    kind: 'composed',
    src: img.landingHero,
    pos: 'center 80%',
    eyebrow: 'Massage trị liệu',
    title: 'Đánh thức sự thư thái xua tan mọi căng cứng',
    text: 'Massage cổ, vai, gáy, chân chuyên sâu – chỉ từ 250.000đ.',
    cta: 'Khám phá ngay',
    to: '/dich-vu/massage-tri-lieu',
  },
  {
    kind: 'composed',
    src: img.bgTeam,
    pos: 'center 30%',
    eyebrow: 'Ưu đãi đặc biệt',
    title: 'Giảm đến 50% cho tất cả liệu trình',
    text: 'Thư giãn buổi tối 18:00 – 21:00 tại cả 3 cơ sở Osaka Spa.',
    cta: 'Xem ưu đãi',
    to: '/#uu-dai',
  },
];

export function HeroCarousel() {
  const { treatmentsOf } = useCatalog();
  const liveSlides = useMemo<Slide[]>(() => {
    const therapy = treatmentsOf('massage-tri-lieu').filter((t) => t.price > 0);
    const minTherapyPrice = therapy.length ? Math.min(...therapy.map((t) => t.price)) : 0;
    return slides.map((s) =>
      s.kind === 'composed' && s.to === '/dich-vu/massage-tri-lieu'
        ? {
            ...s,
            text:
              minTherapyPrice > 0
                ? `Massage cổ, vai, gáy, chân chuyên sâu – chỉ từ ${formatVnd(minTherapyPrice)}.`
                : 'Massage cổ, vai, gáy, chân chuyên sâu – liên hệ nhận tư vấn.',
          }
        : s,
    );
  }, [treatmentsOf]);
  const car = useCarousel({ count: liveSlides.length, perView: 1, autoplay: 5500 });
  return (
    <section className="hero" aria-roledescription="carousel" aria-label="Banner" {...car.swipe} tabIndex={0}>
      <div className="hero__track" style={{ transform: `translateX(${-car.index * 100}%)` }}>
        {liveSlides.map((s, i) => (
          <div key={i} className="hero__slide" aria-hidden={i !== car.index} role="group" aria-label={`${i + 1} / ${liveSlides.length}`}>
            {s.kind === 'image' ? (
              s.to ? (
                <Link to={s.to} tabIndex={i === car.index ? 0 : -1} draggable={false}>
                  <img src={s.src} alt={s.alt} draggable={false} fetchPriority={i === 0 ? 'high' : 'auto'} />
                </Link>
              ) : (
                <img src={s.src} alt={s.alt} draggable={false} />
              )
            ) : (
              <div className="hero__composed">
                <img src={s.src} alt="" style={{ objectPosition: s.pos }} draggable={false} loading="lazy" />
                <span className="hero__shade" />
                <div className="container hero__copy">
                  <p className="hero__eyebrow">{s.eyebrow}</p>
                  <h2 className="display hero__title">{s.title}</h2>
                  <p className="hero__text">{s.text}</p>
                  <Button to={s.to} size="lg">
                    {s.cta}
                  </Button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
      <Dots className="hero__dots" count={liveSlides.length} active={car.index} onSelect={car.goTo} />
    </section>
  );
}

/* ================= Philosophy + stats ================= */
export function Philosophy() {
  const { siteConfig } = useCatalog();
  const ph = siteConfig.philosophy;
  return (
    <section className="philo" id="triet-ly">
      <div className="container">
        <div className="philo__grid">
          <Reveal className="philo__text">
            <p className="script">{ph.script}</p>
            <h2 className="display gold-text philo__title">{ph.title}</h2>
            <div className="philo__body">
              <p>{ph.paragraph}</p>
              <ul>
                {ph.bullets.map((line, i) => (
                  <li key={`${i}-${line}`}>{line}</li>
                ))}
              </ul>
            </div>
            <Button to="/ve-chung-toi" style={{ width: 181 }}>
              Khám phá ngay
            </Button>
          </Reveal>
          <Reveal className="philo__img" delay={120}>
            <img src={ph.image || img.philosophy} alt="Kỹ thuật viên Osaka Spa đang chăm sóc khách hàng" loading="lazy" />
          </Reveal>
        </div>
        <img className="philo__line" src="/assets/figma/b0e76fcae23378b7.svg" alt="" aria-hidden="true" />
        <Stats />
      </div>
    </section>
  );
}

/* ================= Featured services ================= */
export function FeaturedServices() {
  const { featuredServices } = useCatalog();
  return (
    <section className="section feat" id="dich-vu">
      <div className="bg-layer">
        <img src={img.bgServices} alt="" style={{ opacity: 0.7 }} />
      </div>
      <div className="container">
        <div className="section-head feat__head">
          <div>
            <SectionTitle>danh mục dịch vụ nổi bật</SectionTitle>
            <p className="feat__sub">Khám phá dịch vụ chăm sóc tại OSAKA SPA</p>
          </div>
          <Button to="/dich-vu" style={{ width: 204 }}>
            Xem tất cả dịch vụ
          </Button>
        </div>
        <div className="cards-4">
          {featuredServices().map((s, i) => (
            <Reveal key={s.slug} delay={i * 90}>
              <ServiceCard service={s} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ================= Promotions + Why choose us ================= */
export function PromoAndWhy({ showPromos = true }: { showPromos?: boolean }) {
  const { promotions, findService, treatmentsOf } = useCatalog();
  const promos = useMemo(() => activePromotions(new Date(), promotions), [promotions]);
  const perView = useResponsiveCount({ 0: 1, 640: 2, 1024: 3 });
  const car = useCarousel({ count: promos.length, perView, autoplay: 0 });
  const [open, setOpen] = useState<Promotion | null>(null);
  const { openBooking } = useUI();

  return (
    <section className="promo" id="uu-dai">
      <div className="bg-layer">
        <img src={img.bgPromo} alt="" />
        <span className="promo__overlay" />
      </div>
      <div className="container promo__inner">
        {showPromos && (
          <>
        <div className="section-head section-head--center promo__head">
          <SectionTitle center>chương trình ưu đãi</SectionTitle>
          <p className="section-lead section-lead--center">
            Cập nhật những chương trình ưu đãi hấp dẫn nhất tại Osaka Spa. Đặt lịch sớm để không bỏ lỡ cơ hội trải nghiệm dịch vụ chăm sóc cao
            cấp với mức giá tiết kiệm.
          </p>
        </div>

        {promos.length === 0 ? (
          <p className="promo__empty">Hiện chưa có chương trình ưu đãi mới. Vui lòng quay lại sau!</p>
        ) : (
          <div className="carousel promo__carousel" {...car.swipe} tabIndex={0}>
            <Arrow dir="prev" className="carousel__prev promo__arrow" onClick={car.prev} disabled={!car.canPrev} />
            <div className="carousel__viewport">
              <ul
                className="carousel__track"
                style={{ '--per': perView, '--gap': '29.5px', transform: `translateX(calc(${-car.index} * (100% + var(--gap)) / var(--per)))` } as React.CSSProperties}
              >
                {promos.map((p) => {
                  const left = daysLeft(p);
                  return (
                    <li key={p.id} className="carousel__slide">
                      <PromoCard promo={p} onOpen={() => setOpen(p)} badge={left <= 30 ? `Còn ${left} ngày` : undefined} />
                    </li>
                  );
                })}
              </ul>
            </div>
            <Arrow dir="next" className="carousel__next promo__arrow" onClick={car.next} disabled={!car.canNext} />
          </div>
        )}
          </>
        )}

        <div className={`section-head section-head--center why__head ${showPromos ? '' : 'why__head--first'}`} id="vi-sao">
          <SectionTitle center>vì sao khách hàng chọn osaka spa</SectionTitle>
          <p className="section-lead section-lead--center">Hơn 10 năm đồng hành cùng hàng nghìn khách hàng trên hành trình chăm sóc sức khỏe và sắc đẹp.</p>
        </div>
        <div className="why__grid">
          {reasons.map((r, i) => (
            <Reveal key={r.no} className={`why__card why__card--${i + 1}`} delay={i * 80}>
              <p className="why__no">{r.no}</p>
              <h3 className="why__title">{r.title}</h3>
              <p className="why__text">{r.text}</p>
            </Reveal>
          ))}
          <Reveal className="why__img">
            <img src={img.whyChoose} alt="Kỹ thuật viên Osaka Spa thực hiện liệu trình massage" loading="lazy" />
          </Reveal>
        </div>
      </div>

      <Modal open={!!open} onClose={() => setOpen(null)} label="Chi tiết ưu đãi" size="md">
        {open && (
          <div className="promo-modal">
            <img src={open.image} alt="" />
            <div className="promo-modal__body">
              <span className="promo-modal__tag">
                Giảm đến {open.discountPercent}% · HSD {formatDateVn(open.validUntil)} (còn {daysLeft(open)} ngày)
              </span>
              <h3 className="promo-modal__title">{open.title}</h3>
              <ul>
                {open.details.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
              <p className="promo-modal__applies">
                Áp dụng cho:{' '}
                {open.appliesTo.length === 0
                  ? 'Tất cả dịch vụ'
                  : open.appliesTo.map((slug, i) => (
                      <span key={slug}>
                        {i > 0 && ', '}
                        <Link to={`/dich-vu/${slug}`} onClick={() => setOpen(null)}>
                          {findService(slug)?.name}
                        </Link>
                      </span>
                    ))}
              </p>
              <Button
                onClick={() => {
                  const first = open.appliesTo[0] ? treatmentsOf(open.appliesTo[0])[0]?.id : undefined;
                  setOpen(null);
                  openBooking({ serviceId: first });
                }}
              >
                Đặt lịch nhận ưu đãi
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}

/* ================= Favourite treatments (tabs) ================= */
export function FavoriteTreatments({ defaultTab = 'massage-tri-lieu' }: { defaultTab?: string }) {
  const { services, treatmentsOf } = useCatalog();
  const [tab, setTab] = useState(defaultTab);
  const list = treatmentsOf(tab).slice(0, 4);
  return (
    <section className="section fav" id="lieu-trinh">
      <div className="container">
        <div className="section-head section-head--center">
          <SectionTitle center>Liệu trình được khách hàng yêu thích</SectionTitle>
          <p className="section-lead section-lead--center">
            Những liệu trình được đặt nhiều nhất tại Osaka Spa. Chọn danh mục để xem chi tiết và đặt lịch chỉ với một chạm.
          </p>
        </div>
        <div className="tabs" role="tablist" aria-label="Danh mục liệu trình">
          {services.map((s) => (
            <button
              key={s.slug}
              type="button"
              role="tab"
              aria-selected={tab === s.slug}
              className={`tabs__tab ${tab === s.slug ? 'is-active' : ''}`}
              onClick={() => setTab(s.slug)}
            >
              {s.tabLabel}
            </button>
          ))}
        </div>
        <div className="fav__grid" role="tabpanel" key={tab}>
          {list.map((t) => (
            <div key={t.id} className="fav__item">
              <TreatmentItem treatment={t} />
            </div>
          ))}
        </div>
        <p className="fav__more">
          <Link to={`/bang-gia?tab=${tab}`} className="more-link">
            Xem bảng giá đầy đủ →
          </Link>
        </p>
      </div>
    </section>
  );
}

/* ================= Blog teaser ================= */
export function BlogTeaser() {
  const { articles } = useCatalog();
  const homePreferred = articles.filter((a) => a.showOnHome !== false);
  const displayList = homePreferred.length > 0 ? homePreferred : articles;
  const [featured, ...rest] = displayList;
  if (!featured) return null;
  return (
    <section className="section blog" id="cam-nang">
      <div className="container">
        <div className="section-head blog__head">
          <div>
            <SectionTitle>Cẩm nang làm đẹp</SectionTitle>
            <p className="feat__sub blog__sub">Kiến thức chăm sóc sức khỏe và bí quyết cân bằng thân – tâm từ đội ngũ Osaka Spa</p>
          </div>
          <Button to="/cam-nang" style={{ width: 133 }}>
            Xem tất cả
          </Button>
        </div>
        <div className="blog__grid">
          <Reveal className="blog__featured">
            <Link to={`/cam-nang/${featured.slug}`} className="blog__featured-img">
              <img src={featured.image} alt={featured.title} loading="lazy" />
            </Link>
            <h3>
              <Link to={`/cam-nang/${featured.slug}`}>{featured.title}</Link>
            </h3>
            <p>{featured.excerpt}</p>
            <Link to={`/cam-nang/${featured.slug}`} className="article-row__more">
              Xem thêm
            </Link>
          </Reveal>
          <div className="blog__list">
            {rest.slice(0, 3).map((a, i) => (
              <Reveal key={a.slug} delay={i * 80}>
                <ArticleRow article={a} />
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
