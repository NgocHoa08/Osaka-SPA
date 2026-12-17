import { img } from '../assets';

export interface Branch {
  id: string;
  name: string;
  shortName: string;
  address: string;
  phone: string;
  hours: string;
  /** Number of treatment beds – used by the booking capacity algorithm. */
  capacity: number;
  notificationEmail?: string | null;
  image: string;
  mapUrl: string;
  mapEmbed: string;
}

const mapsSearch = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
const mapsEmbed = (q: string) => `https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=16&output=embed`;

export const OPEN_TIME = '08:30';
export const CLOSE_TIME = '21:00';

export const site = {
  name: 'OSAKA SPA',
  slogan: 'Hệ thống dưỡng sinh Nhật Bản',
  hotline: '0912 110 729',
  hotlineRaw: '0912110729',
  email: 'osakaspa.tambang@gmail.com',
  hours: `${OPEN_TIME} - ${CLOSE_TIME} hàng ngày`,
  copyright: `Copyright © ${new Date().getFullYear()} OSAKA SPA .All rights reserved. Designed by Vicogroup.vn`,
};

export const socials = [
  { id: 'facebook', label: 'Facebook', href: 'https://www.facebook.com/osakaspa', icon: 'facebook' },
  { id: 'messenger', label: 'Messenger', href: 'https://m.me/osakaspa', icon: 'messenger' },
  { id: 'tiktok', label: 'Tiktok', href: 'https://www.tiktok.com/@osakaspa', icon: 'tiktok' },
  { id: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/osakaspa', icon: 'instagram' },
  { id: 'youtube', label: 'Youtube', href: 'https://www.youtube.com/@osakaspa', icon: 'youtube' },
  { id: 'gmail', label: 'Gmail', href: `mailto:${site.email}`, icon: 'gmail' },
] as const;

export const branches: Branch[] = [
  {
    id: 'nghia-tan',
    name: 'Cơ sở Nghĩa Tân',
    shortName: 'Nghĩa Tân',
    address: '108/24 Phố Nghĩa Tân, phường Nghĩa Đô, thành phố Hà Nội',
    phone: '0912 110 729',
    hours: '08:30 – 21:00',
    capacity: 6,
    image: img.branchNghiaTan,
    mapUrl: mapsSearch('108/24 Phố Nghĩa Tân, Nghĩa Đô, Hà Nội'),
    mapEmbed: mapsEmbed('108/24 Phố Nghĩa Tân, Nghĩa Đô, Hà Nội'),
  },
  {
    id: 'linh-nam',
    name: 'Cơ sở Lĩnh Nam',
    shortName: 'Lĩnh Nam',
    address: '125/250 đường Lĩnh Nam, phường Vĩnh Hưng, thành phố Hà Nội',
    phone: '0912 110 729',
    hours: '08:30 – 21:00',
    capacity: 8,
    image: img.branchLinhNam,
    mapUrl: mapsSearch('125/250 Lĩnh Nam, Vĩnh Hưng, Hà Nội'),
    mapEmbed: mapsEmbed('125/250 Lĩnh Nam, Vĩnh Hưng, Hà Nội'),
  },
  {
    id: 'phu-do',
    name: 'Cơ sở Phú Đô',
    shortName: 'Phú Đô',
    address: 'Số 6B, ngõ 34, phố Phú Đô, phường Từ Liêm,  thành phố Hà Nội',
    phone: '0912 110 729',
    hours: '08:30 – 21:00',
    capacity: 5,
    image: img.branchPhuDo,
    mapUrl: mapsSearch('6B ngõ 34 Phú Đô, Từ Liêm, Hà Nội'),
    mapEmbed: mapsEmbed('6B ngõ 34 Phú Đô, Từ Liêm, Hà Nội'),
  },
];

export const findBranch = (id: string | undefined) => branches.find((b) => b.id === id);

export const navItems = [
  { label: 'Về chúng tôi', to: '/ve-chung-toi' },
  { label: 'Dịch vụ', to: '/dich-vu', dropdown: true },
  { label: 'Bảng giá', to: '/bang-gia' },
  { label: 'Cẩm nang làm đẹp', to: '/cam-nang' },
  { label: 'Liên hệ', to: '/lien-he' },
];

export const quickLinks = [
  { label: 'Về chúng tôi', to: '/ve-chung-toi' },
  { label: 'Dịch vụ', to: '/dich-vu' },
  { label: 'Bảng giá', to: '/bang-gia' },
  { label: 'Cẩm nang làm đẹp', to: '/cam-nang' },
  { label: 'Liên hệ', to: '/lien-he' },
];

export const stats = [
  { value: 10, suffix: '+', label: 'Năm kinh nghiệm' },
  { value: 2500, suffix: '+', label: 'Khách hàng tin chọn' },
  { value: 95, suffix: '%', label: 'Mức độ hài lòng' },
  { value: 25, suffix: '+', label: 'Kỹ thuật viên trị liệu' },
];

export const gallery = [
  { src: img.branchPhuDo, alt: 'Khu gội đầu dưỡng sinh – Cơ sở Phú Đô' },
  { src: img.branchNghiaTan, alt: 'Quầy lễ tân – Cơ sở Nghĩa Tân' },
  { src: img.branchLinhNam, alt: 'Phòng massage – Cơ sở Lĩnh Nam' },
  { src: img.gallery4, alt: 'Khu ngâm chân thảo dược' },
  { src: img.gallery5, alt: 'Phòng trị liệu riêng tư' },
];
