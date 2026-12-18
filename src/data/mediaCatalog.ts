import { img } from '../assets';
import type { MediaFolder } from '../lib/api';

export interface BuiltInMediaItem {
  id: string;
  title: string;
  url: string;
  folder: Exclude<MediaFolder, 'uploads'>;
  fileName: string;
}

export const MEDIA_FOLDERS: { id: 'all' | MediaFolder; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'uploads', label: 'Ảnh đã tải lên' },
  { id: 'services', label: 'Dịch vụ & Liệu trình' },
  { id: 'promotions', label: 'Ưu đãi & Banner' },
  { id: 'space', label: 'Không gian Spa' },
  { id: 'articles', label: 'Cẩm nang' },
  { id: 'reviews', label: 'Khách hàng & Avatar' },
];

export const UPLOAD_FOLDER_OPTIONS: { id: MediaFolder; label: string }[] = [
  { id: 'uploads', label: 'Thư viện chung' },
  { id: 'services', label: 'Dịch vụ & Liệu trình' },
  { id: 'promotions', label: 'Ưu đãi & Banner' },
  { id: 'space', label: 'Không gian Spa' },
  { id: 'articles', label: 'Cẩm nang làm đẹp' },
  { id: 'reviews', label: 'Khách hàng & Avatar' },
];

export const BUILTIN_MEDIA: BuiltInMediaItem[] = [
  // Services & Treatments
  { id: 'builtin-svc-headspa', title: 'Gội đầu dưỡng sinh', url: img.svcHeadSpa, folder: 'services', fileName: 'goi-dau-duong-sinh.png' },
  { id: 'builtin-svc-body', title: 'Massage body thư giãn', url: img.svcBodyMassage, folder: 'services', fileName: 'massage-body.png' },
  { id: 'builtin-svc-therapy', title: 'Massage trị liệu cổ vai gáy', url: img.svcTherapy, folder: 'services', fileName: 'massage-tri-lieu.png' },
  { id: 'builtin-svc-facial', title: 'Chăm sóc da mặt chuyên sâu', url: img.svcFacial, folder: 'services', fileName: 'cham-soc-da-mat.png' },
  { id: 'builtin-svc-beauty', title: 'Chăm sóc sắc đẹp', url: img.svcBeauty, folder: 'services', fileName: 'cham-soc-sac-dep.png' },
  { id: 'builtin-svc-bodycare', title: 'Chăm sóc toàn thân', url: img.svcBodyCare, folder: 'services', fileName: 'cham-soc-toan-than.png' },
  { id: 'builtin-treat-neck-m', title: 'Trị liệu cổ vai gáy nam', url: img.treatNeckMale, folder: 'services', fileName: 'co-vai-gay-nam.png' },
  { id: 'builtin-treat-foot-f', title: 'Massage chân thảo dược nữ', url: img.treatFootFemale, folder: 'services', fileName: 'massage-chan-nu.png' },
  { id: 'builtin-treat-foot-m', title: 'Massage chân chuyên sâu nam', url: img.treatFootMale, folder: 'services', fileName: 'massage-chan-nam.png' },
  { id: 'builtin-pkg-3', title: 'Liệu trình ngâm chân thư giãn', url: img.landingPackage3, folder: 'services', fileName: 'lieu-trinh-chan.png' },
  { id: 'builtin-landing-intro', title: 'Trải nghiệm trị liệu Osaka', url: img.landingIntro, folder: 'services', fileName: 'trai-nghiem-tri-lieu.png' },
  { id: 'builtin-landing-proc', title: 'Quy trình chăm sóc chuẩn Nhật', url: img.landingProcess1, folder: 'services', fileName: 'quy-trinh-cham-soc.png' },

  // Promotions & Banners
  { id: 'builtin-promo-1', title: 'Ưu đãi gói trải nghiệm 1', url: img.promo1, folder: 'promotions', fileName: 'uu-dai-1.png' },
  { id: 'builtin-promo-2', title: 'Ưu đãi thư giãn nhóm 2', url: img.promo2, folder: 'promotions', fileName: 'uu-dai-2.png' },
  { id: 'builtin-promo-3', title: 'Ưu đãi chăm sóc sắc đẹp 3', url: img.promo3, folder: 'promotions', fileName: 'uu-dai-3.png' },
  { id: 'builtin-hero-1', title: 'Banner trang chủ 1', url: img.heroBanner1, folder: 'promotions', fileName: 'banner-trang-chu-1.png' },
  { id: 'builtin-hero-2', title: 'Banner trang chủ 2', url: img.heroBanner2, folder: 'promotions', fileName: 'banner-trang-chu-2.png' },
  { id: 'builtin-philosophy', title: 'Triết lý dưỡng sinh Osaka Spa', url: img.philosophy, folder: 'promotions', fileName: 'triet-ly-osaka-spa.png' },
  { id: 'builtin-why', title: 'Vì sao chọn Osaka Spa', url: img.whyChoose, folder: 'promotions', fileName: 'vi-sao-chon-osaka.png' },
  { id: 'builtin-lhero', title: 'Banner trang dịch vụ', url: img.landingHero, folder: 'promotions', fileName: 'banner-dich-vu.png' },
  { id: 'builtin-bg-team', title: 'Banner đội ngũ cuối trang', url: img.bgTeam, folder: 'promotions', fileName: 'banner-doi-ngu.png' },
  { id: 'builtin-bg-services', title: 'Banner nền danh mục dịch vụ', url: img.bgServices, folder: 'promotions', fileName: 'banner-nen-dich-vu.png' },
  { id: 'builtin-bg-promo', title: 'Banner nền ưu đãi & bảng giá', url: img.bgPromo, folder: 'promotions', fileName: 'banner-nen-uu-dai.png' },
  { id: 'builtin-blog-featured', title: 'Banner Cẩm nang làm đẹp', url: img.blogFeatured, folder: 'promotions', fileName: 'banner-cam-nang.png' },

  // Spaces & Branches
  { id: 'builtin-branch-nt', title: 'Không gian cơ sở Nghĩa Tân', url: img.branchNghiaTan, folder: 'space', fileName: 'co-so-nghia-tan.png' },
  { id: 'builtin-branch-ln', title: 'Không gian cơ sở Lĩnh Nam', url: img.branchLinhNam, folder: 'space', fileName: 'co-so-linh-nam.png' },
  { id: 'builtin-branch-pd', title: 'Không gian cơ sở Phú Đô', url: img.branchPhuDo, folder: 'space', fileName: 'co-so-phu-do.png' },
  { id: 'builtin-gallery-4', title: 'Phòng trị liệu riêng tư', url: img.gallery4, folder: 'space', fileName: 'phong-tri-lieu.png' },
  { id: 'builtin-gallery-5', title: 'Phòng gội đầu dưỡng sinh', url: img.gallery5, folder: 'space', fileName: 'phong-goi-dau.png' },
  { id: 'builtin-space-1', title: 'Khu vực tiếp đón ấm cúng', url: img.landingSpace1, folder: 'space', fileName: 'khu-tiep-don.png' },
  { id: 'builtin-space-2', title: 'Không gian thư giãn Nhật Bản', url: img.landingSpace2, folder: 'space', fileName: 'khong-gian-nhat-ban.png' },
  { id: 'builtin-lbook', title: 'Không gian đặt lịch Osaka', url: img.landingBooking, folder: 'space', fileName: 'khong-gian-dat-lich.png' },

  // Articles / Blog
  { id: 'builtin-blog-1', title: 'Cẩm nang chăm sóc da 1', url: img.blog1, folder: 'articles', fileName: 'cam-nang-da-1.png' },
  { id: 'builtin-blog-2', title: 'Cẩm nang chăm sóc da 2', url: img.blog2, folder: 'articles', fileName: 'cam-nang-da-2.png' },
  { id: 'builtin-blog-3', title: 'Cẩm nang thư giãn dưỡng sinh', url: img.blog3, folder: 'articles', fileName: 'cam-nang-duong-sinh.png' },
  { id: 'builtin-prob-1', title: 'Đau mỏi cổ vai gáy văn phòng', url: img.landingProblem1, folder: 'articles', fileName: 'dau-moi-co-vai-gay.png' },
  { id: 'builtin-prob-2', title: 'Căng thẳng mất ngủ kéo dài', url: img.landingProblem2, folder: 'articles', fileName: 'cang-thang-mat-ngu.png' },
  { id: 'builtin-prob-3', title: 'Tê bì chân tay lưu thông kém', url: img.landingProblem3, folder: 'articles', fileName: 'te-bi-chan-tay.png' },
  { id: 'builtin-prob-4', title: 'Cơ thể suy nhược thiếu năng lượng', url: img.landingProblem4, folder: 'articles', fileName: 'suy-nhuoc-co-the.png' },

  // Reviews & Avatars
  { id: 'builtin-avatar-1', title: 'Ảnh đại diện khách hàng 1', url: img.avatar1, folder: 'reviews', fileName: 'avatar-khach-1.png' },
  { id: 'builtin-avatar-2', title: 'Ảnh đại diện khách hàng 2', url: img.avatar2, folder: 'reviews', fileName: 'avatar-khach-2.png' },
  { id: 'builtin-avatar-3', title: 'Ảnh đại diện khách hàng 3', url: img.avatar3, folder: 'reviews', fileName: 'avatar-khach-3.png' },
  { id: 'builtin-review-1', title: 'Ảnh trải nghiệm khách hàng 1', url: img.review1, folder: 'reviews', fileName: 'anh-khach-1.png' },
  { id: 'builtin-review-2', title: 'Ảnh trải nghiệm khách hàng 2', url: img.review2, folder: 'reviews', fileName: 'anh-khach-2.png' },
  { id: 'builtin-review-3', title: 'Ảnh trải nghiệm khách hàng 3', url: img.review3, folder: 'reviews', fileName: 'anh-khach-3.png' },
];

export function findMediaTitle(url: string): string | null {
  if (!url) return null;
  const hit = BUILTIN_MEDIA.find((m) => m.url === url);
  return hit?.title ?? null;
}
