import { img } from '../assets';
import { Philosophy, PromoAndWhy } from '../components/sections/Home';
import { BranchesSection, GallerySection, TeamBanner, TestimonialsSection } from '../components/sections/Shared';
import { useDocumentTitle } from '../hooks';
import { PageHero } from './PageHero';

export default function AboutPage() {
  useDocumentTitle('Về chúng tôi');
  return (
    <>
      <PageHero
        title="Về Osaka Spa"
        lead="Hệ thống dưỡng sinh Nhật Bản cùng cô giáo Tâm Băng – hơn 10 năm chăm sóc sức khỏe và sắc đẹp cho hàng nghìn khách hàng tại Hà Nội."
        image={img.heroBanner2}
        imagePos="right center"
        crumbs={[{ label: 'Về chúng tôi' }]}
      />
      <Philosophy />
      <PromoAndWhy showPromos={false} />
      <TeamBanner />
      <TestimonialsSection />
      <BranchesSection />
      <GallerySection />
    </>
  );
}
