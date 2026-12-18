import { ServiceCard } from '../components/cards';
import { FavoriteTreatments } from '../components/sections/Home';
import { FaqSection } from '../components/sections/Shared';
import { Button, Reveal } from '../components/ui';
import { useCatalog } from '../context/CatalogContext';
import { useUI } from '../context/UIContext';
import { useDocumentTitle } from '../hooks';
import { priceRange } from '../lib/catalog';
import { formatVnd } from '../lib/format';
import { PageHero } from './PageHero';
import './pages.css';

export default function ServicesPage() {
  useDocumentTitle('Dịch vụ');
  const { openBooking } = useUI();
  const { activeServices, treatments, treatmentsOf, siteConfig } = useCatalog();
  return (
    <>
      <PageHero
        title="Dịch vụ tại Osaka Spa"
        lead="Gội đầu dưỡng sinh, massage trị liệu, chăm sóc da mặt và sắc đẹp theo phong cách dưỡng sinh Nhật Bản."
        image={siteConfig.pageBanners.services}
        crumbs={[{ label: 'Dịch vụ' }]}
      />
      <section className="page-section">
        <div className="container">
          <div className="svc-list">
            {activeServices.map((s, i) => {
              const r = priceRange(s.slug, treatments);
              return (
                <Reveal key={s.slug} className="svc-list__item" delay={(i % 3) * 90}>
                  <ServiceCard service={s} />
                  {r && (
                    <div className="svc-list__meta">
                      <span>
                        {r.count} liệu trình · {r.minDur}–{r.maxDur} phút
                      </span>
                      <span>
                        {r.min > 0 ? (
                          <>
                            Từ <strong>{formatVnd(r.min)}</strong>
                          </>
                        ) : (
                          <strong>Liên hệ</strong>
                        )}
                      </span>
                    </div>
                  )}
                  <Button variant="outline" arrow={false} onClick={() => openBooking({ serviceId: treatmentsOf(s.slug)[0]?.id })}>
                    Đặt lịch {s.name.toLowerCase()}
                  </Button>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>
      <FavoriteTreatments />
      <FaqSection />
    </>
  );
}
