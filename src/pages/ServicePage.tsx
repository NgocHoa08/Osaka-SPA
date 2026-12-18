import { Navigate, useParams } from 'react-router-dom';
import {
  LandingBenefits,
  LandingBooking,
  LandingHero,
  LandingIntro,
  LandingOthers,
  LandingPackages,
  LandingProblems,
  LandingReviewsFaq,
  LandingSpaces,
} from '../components/sections/Landing';
import { useCatalog } from '../context/CatalogContext';
import { useDocumentTitle } from '../hooks';

export default function ServicePage() {
  const { slug } = useParams();
  const { findService, loadingCatalog } = useCatalog();
  const service = findService(slug);
  useDocumentTitle(service?.name ?? (loadingCatalog ? 'Đang tải dịch vụ...' : 'Không tìm thấy dịch vụ'));
  if (!service && loadingCatalog) return <div className="page-loading" aria-busy="true" />;
  if (!service) return <Navigate to="/404" replace />;
  if (!service.featured) return <Navigate to="/dich-vu" replace />;
  return (
    <div key={service.slug}>
      <LandingHero service={service} />
      <LandingIntro service={service} />
      <LandingProblems service={service} />
      <LandingBenefits service={service} />
      <LandingSpaces service={service} />
      <LandingPackages service={service} />
      <LandingReviewsFaq service={service} />
      <LandingBooking service={service} />
      <LandingOthers service={service} />
    </div>
  );
}
