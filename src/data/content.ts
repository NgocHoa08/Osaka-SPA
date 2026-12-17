import { img } from '../assets';

/* ------------------------------------------------------------------ */
/* Promotions                                                          */
/* ------------------------------------------------------------------ */
export interface Promotion {
  id: string;
  title: string;
  excerpt: string;
  image: string;
  discountPercent: number;
  /** ISO date (inclusive) – promotions past this date are hidden automatically. */
  validUntil: string;
  appliesTo: string[]; // service slugs, empty = all
  details: string[];
}

export const promotions: Promotion[] = [
  {
    id: 'thu-gian-buoi-toi',
    title: 'Thư giãn buổi tối: nạp lại năng lượng sau ngày dài',
    excerpt: 'Kết thúc một ngày tất bật với công việc, chăm sóc gia đình hay ngược xuôi kinh doanh...',
    image: img.promo1,
    discountPercent: 50,
    validUntil: '2027-03-31',
    appliesTo: [],
    details: [
      'Giảm đến 50% cho tất cả liệu trình đặt lịch trong khung giờ 18:00 – 21:00.',
      'Tặng ngay trà đạo & quà tặng chăm sóc sức khỏe cho khách hàng mới.',
      'Áp dụng tại cả 3 cơ sở Nghĩa Tân, Lĩnh Nam và Phú Đô.',
    ],
  },
  {
    id: 'massage-da-nong',
    title: 'Massage đá nóng – xua tan mỏi mệt mùa đông',
    excerpt: 'Liệu trình đá nóng bazan giữ ấm cơ thể, làm mềm cơ sâu và giúp bạn ngủ ngon hơn...',
    image: img.promo2,
    discountPercent: 30,
    validUntil: '2027-02-28',
    appliesTo: ['massage-body', 'massage-tri-lieu'],
    details: [
      'Giảm 30% gói Massage body đá nóng 90 phút.',
      'Miễn phí ngâm chân thảo dược 15 phút trước liệu trình.',
      'Mỗi khách hàng áp dụng tối đa 2 lần trong thời gian chương trình.',
    ],
  },
  {
    id: 'combo-cap-doi',
    title: 'Combo cặp đôi – chia sẻ khoảnh khắc thư thái',
    excerpt: 'Đặt lịch cho 2 người để cùng nhau tận hưởng không gian phòng đôi riêng tư...',
    image: img.promo3,
    discountPercent: 20,
    validUntil: '2027-01-31',
    appliesTo: [],
    details: [
      'Giảm 20% khi đặt lịch từ 2 người trở lên cùng khung giờ.',
      'Ưu tiên sắp xếp phòng đôi riêng tư.',
      'Tặng set trà thảo mộc mang về.',
    ],
  },
  {
    id: 'goi-dau-sinh-vien',
    title: 'Gội đầu dưỡng sinh – ưu đãi học sinh, sinh viên',
    excerpt: 'Chỉ từ 99.000đ cho liệu trình gội đầu dưỡng sinh 45 phút khi xuất trình thẻ HSSV...',
    image: img.svcHeadSpa,
    discountPercent: 35,
    validUntil: '2027-06-30',
    appliesTo: ['goi-dau-duong-sinh'],
    details: [
      'Giá ưu đãi 99.000đ cho gói Gội đầu dưỡng sinh cơ bản 45 phút.',
      'Áp dụng từ thứ Hai đến thứ Sáu, trước 17:00.',
      'Vui lòng xuất trình thẻ học sinh, sinh viên còn hiệu lực.',
    ],
  },
  {
    id: 'cham-soc-da-thang',
    title: 'Chăm sóc da mặt – mua 5 tặng 1',
    excerpt: 'Liệu trình chăm sóc da định kỳ giúp làn da luôn sáng khỏe, căng mịn suốt mùa hanh khô...',
    image: img.blog1,
    discountPercent: 17,
    validUntil: '2027-04-30',
    appliesTo: ['cham-soc-da-mat'],
    details: [
      'Mua liệu trình 5 buổi chăm sóc da mặt bất kỳ, tặng thêm 1 buổi cùng loại.',
      'Thẻ liệu trình có giá trị sử dụng trong 6 tháng.',
    ],
  },
  {
    id: 'tri-an-khach-hang',
    title: 'Tri ân khách hàng thân thiết cuối năm',
    excerpt: 'Cảm ơn bạn đã đồng hành cùng Osaka Spa, chúng tôi gửi tặng ưu đãi đặc biệt dịp cuối năm...',
    image: img.whyChoose,
    discountPercent: 25,
    validUntil: '2026-11-30',
    appliesTo: [],
    details: ['Giảm 25% cho khách hàng đã sử dụng dịch vụ từ 5 lần trở lên.'],
  },
];

/** Active promotions on a given day (inclusive end date). */
export function activePromotions(now: Date = new Date(), list: Promotion[] = promotions): Promotion[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return list.filter((p) => {
    const [y, m, d] = p.validUntil.split('-').map(Number);
    return new Date(y, m - 1, d).getTime() >= today;
  });
}

/** Days left until a promotion ends (0 = ends today). */
export function daysLeft(p: Promotion, now: Date = new Date()): number {
  const [y, m, d] = p.validUntil.split('-').map(Number);
  const end = new Date(y, m - 1, d).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((end - today) / 86_400_000);
}

/* ------------------------------------------------------------------ */
/* Why choose us                                                       */
/* ------------------------------------------------------------------ */
export const reasons = [
  {
    no: '01',
    title: 'dưỡng sinh phong cách Nhật',
    text: 'Ứng dụng tinh hoa dưỡng sinh Nhật Bản trong từng liệu trình, kết hợp các phương pháp chăm sóc tự nhiên giúp thư giãn cơ thể, cân bằng năng lượng và nuôi dưỡng sức khỏe từ sâu bên trong.',
  },
  {
    no: '02',
    title: 'Đa dạng liệu trình',
    text: 'Cung cấp nhiều dịch vụ chăm sóc toàn diện từ gội đầu dưỡng sinh, chăm sóc da đầu đến massage thư giãn và chăm sóc sắc đẹp, đáp ứng đa dạng nhu cầu làm đẹp và phục hồi năng lượng.',
  },
  {
    no: '03',
    title: 'Chi phí hợp lý',
    text: 'Mang đến nhiều gói dịch vụ với mức giá linh hoạt, phù hợp với ngân sách của từng khách hàng. Chú trọng chất lượng trải nghiệm, giúp bạn dễ dàng lựa chọn liệu trình chăm sóc phù hợp mà không phải lo lắng về chi phí.',
  },
  {
    no: '04',
    title: 'Chăm sóc tận tâm',
    text: 'Đặt sự hài lòng của khách hàng làm ưu tiên hàng đầu, đội ngũ nhân viên luôn tận tình tư vấn và chăm sóc chu đáo trong từng chi tiết, mang đến không gian thư giãn thoải mái cùng những trải nghiệm trọn vẹn.',
  },
];

/* ------------------------------------------------------------------ */
/* Testimonials                                                        */
/* ------------------------------------------------------------------ */
export interface Testimonial {
  id: string;
  name: string;
  location: string;
  rating: number;
  text: string;
  avatar: string;
  photo?: string;
  photoPos?: string;
}

export const testimonials: Testimonial[] = [
  {
    id: 't1',
    name: 'Gia Hân',
    location: 'TP Hà Nội',
    rating: 5,
    text: 'Dịch vụ rất tốt, nhân viên tư vấn kỹ và chăm sóc tận tình. Sau liệu trình, da mình sáng hơn, mềm mịn và đều màu rõ rệt. Mình chắc chắn sẽ tiếp tục quay lại.',
    avatar: img.avatar1,
    photo: img.review1,
  },
  {
    id: 't2',
    name: 'Cô An - chú Bình',
    location: 'Cầu giấy, TP Hà Nội',
    rating: 5,
    text: 'Hai cô chú đi massage chân mỗi tuần, các bạn kỹ thuật viên nhẹ nhàng, chu đáo. Không gian yên tĩnh, sạch sẽ, về nhà ngủ ngon hẳn. Rất đáng để quay lại.',
    avatar: img.avatar2,
    photo: img.review2,
  },
  {
    id: 't3',
    name: 'Giang Hân',
    location: 'TP Hà Nội',
    rating: 5,
    text: 'Mình làm liệu trình chăm sóc da mặt với thảo dược, da dịu và mướt hơn hẳn chỉ sau vài buổi. Nhân viên tư vấn đúng tình trạng da, không chèo kéo.',
    avatar: img.avatar3,
    photo: img.review3,
    photoPos: 'center 26%',
  },
  {
    id: 't4',
    name: 'Minh Anh',
    location: 'Đống Đa, TP Hà Nội',
    rating: 5,
    text: 'Gội đầu dưỡng sinh ở đây là số một! Massage cổ vai gáy rất đã, làm việc văn phòng cả tuần chỉ mong đến cuối tuần để ghé Osaka Spa.',
    avatar: img.avatar1,
  },
  {
    id: 't5',
    name: 'Anh Tuấn',
    location: 'Hoàng Mai, TP Hà Nội',
    rating: 4,
    text: 'Massage trị liệu giúp mình đỡ hẳn đau vai gáy. Đặt lịch online tiện, đến nơi không phải chờ. Giá hợp lý so với chất lượng.',
    avatar: img.avatar2,
  },
];

/** Average rating rounded to one decimal. */
export const averageRating = (list: Testimonial[] = testimonials) =>
  list.length ? Math.round((list.reduce((s, t) => s + t.rating, 0) / list.length) * 10) / 10 : 0;

/* ------------------------------------------------------------------ */
/* Home FAQ                                                            */
/* ------------------------------------------------------------------ */
export const homeFaqs = [
  {
    q: 'Osaka Spa hiện có những cơ sở nào tại Hà Nội?',
    a: 'Osaka Spa hiện có 3 cơ sở: Nghĩa Tân (108/24 Phố Nghĩa Tân, Nghĩa Đô), Lĩnh Nam (125/250 đường Lĩnh Nam, Vĩnh Hưng) và Phú Đô (Số 6B, ngõ 34, phố Phú Đô, Từ Liêm). Tất cả đều dùng chung hotline 0912 110 729.',
  },
  {
    q: 'Tôi có cần đặt lịch trước khi đến spa không?',
    a: 'Bạn nên đặt lịch trước ít nhất 1 giờ để được giữ chỗ và chọn khung giờ mong muốn. Bạn có thể đặt lịch online ngay trên website hoặc gọi hotline 0912 110 729.',
  },
  {
    q: 'Chính sách dời hoặc hủy lịch của Osaka Spa như thế nào?',
    a: 'Bạn có thể dời hoặc hủy lịch miễn phí trước giờ hẹn ít nhất 2 tiếng tại trang "Tra cứu lịch hẹn" hoặc qua hotline. Sau thời gian này, lịch hẹn chỉ có thể thay đổi qua hotline.',
  },
  {
    q: 'Giờ mở cửa của Osaka Spa là mấy giờ?',
    a: 'Osaka Spa mở cửa từ 08:30 đến 21:00 tất cả các ngày trong tuần, kể cả ngày lễ.',
  },
  {
    q: 'Tôi nên mặc trang phục gì khi đến làm liệu trình?',
    a: 'Bạn có thể mặc trang phục thoải mái bất kỳ. Osaka Spa chuẩn bị sẵn áo choàng, khăn và đồ dùng cá nhân sạch sẽ, dùng một lần cho mỗi khách hàng.',
  },
];
