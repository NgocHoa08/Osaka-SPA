import { BlogTeaser, FavoriteTreatments, FeaturedServices, HeroCarousel, Philosophy, PromoAndWhy } from '../components/sections/Home';
import { BranchesSection, FaqSection, GallerySection, TeamBanner, TestimonialsSection } from '../components/sections/Shared';
import { useDocumentTitle } from '../hooks';

export default function HomePage() {
  useDocumentTitle('');
  return (
    <>
      <HeroCarousel />
      <Philosophy />
      <FeaturedServices />
      <PromoAndWhy />
      <FavoriteTreatments />
      <TeamBanner />
      <TestimonialsSection />
      <BlogTeaser />
      <BranchesSection />
      <FaqSection />
      <GallerySection />
    </>
  );
}
