import { img } from '../assets';

export type Block =
  | { type: 'h1'; text: string }
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'p'; text: string }
  | { type: 'quote'; text: string }
  | { type: 'ul'; items: string[] };

export type ArticleCategory = 'Chăm sóc da' | 'Massage & trị liệu' | 'Sống khỏe' | 'Gội đầu dưỡng sinh';

export interface Article {
  slug: string;
  title: string;
  excerpt: string;
  image: string;
  imagePos?: string;
  category: ArticleCategory;
  date: string; // ISO
  author: string;
  body: Block[];
  contentHtml?: string | null;
  isActive?: boolean;
  showOnHome?: boolean;
  metaTitle?: string | null;
  metaDescription?: string | null;
}

export const articles: Article[] = [
  {
    slug: 'phuong-phap-massage-chan-hieu-qua',
    title: 'Phương pháp massage chân hiệu quả giúp thư giãn',
    excerpt:
      'Đôi chân phải nâng đỡ cơ thể suốt cả ngày nên rất dễ rơi vào trạng thái nặng, căng và mỏi sau khi đứng lâu, di chuyển nhiều hoặc ngồi làm việc...',
    image: img.blogFeatured,
    category: 'Massage & trị liệu',
    date: '2026-12-10',
    author: 'Osaka Spa',
    body: [
      {
        type: 'p',
        text: 'Đôi chân phải nâng đỡ cơ thể suốt cả ngày nên rất dễ rơi vào trạng thái nặng, căng và mỏi sau khi đứng lâu, di chuyển nhiều hoặc ngồi làm việc liên tục. Massage chân đúng cách là cách đơn giản nhất để “trả ơn” đôi chân.',
      },
      { type: 'h2', text: '1. Ngâm chân nước ấm thảo dược' },
      {
        type: 'p',
        text: 'Ngâm chân 10–15 phút trong nước ấm 40–42°C pha gừng, sả hoặc muối khoáng giúp giãn mạch, làm mềm cơ và chuẩn bị tốt cho bước massage.',
      },
      { type: 'h2', text: '2. Xoa bóp lòng bàn chân' },
      {
        type: 'p',
        text: 'Dùng ngón cái miết dọc từ gót lên các đầu ngón chân, sau đó day tròn tại huyệt Dũng Tuyền (1/3 trước lòng bàn chân) khoảng 1–2 phút để giảm mệt mỏi.',
      },
      { type: 'h2', text: '3. Massage bắp chân' },
      {
        type: 'p',
        text: 'Bóp nhẹ bắp chân theo hướng từ dưới lên trên giúp hỗ trợ tuần hoàn máu trở về tim, giảm cảm giác nặng chân và chuột rút.',
      },
      {
        type: 'ul',
        items: [
          'Massage 10–15 phút mỗi tối trước khi ngủ.',
          'Uống một cốc nước ấm sau khi massage.',
          'Không massage khi chân có vết thương hở hoặc giãn tĩnh mạch nặng.',
        ],
      },
      {
        type: 'p',
        text: 'Nếu bạn muốn trải nghiệm massage chân chuyên sâu kết hợp bấm huyệt, hãy đặt lịch liệu trình Massage chân 60 phút tại Osaka Spa.',
      },
    ],
  },
  {
    slug: 'spa-cham-soc-da-mat-tu-nhien',
    title: 'Spa chăm sóc da mặt tự nhiên - Đánh thức làn da tại Osaka Spa',
    excerpt: 'Làn da thường xuyên tiếp xúc với khói bụi, ánh nắng và áp lực hàng ngày rất cần...',
    image: img.blog1,
    imagePos: 'center 70%',
    category: 'Chăm sóc da',
    date: '2026-12-05',
    author: 'Osaka Spa',
    body: [
      {
        type: 'p',
        text: 'Làn da thường xuyên tiếp xúc với khói bụi, ánh nắng và áp lực hàng ngày rất cần được chăm sóc chuyên sâu định kỳ để duy trì vẻ rạng rỡ tự nhiên.',
      },
      { type: 'h2', text: 'Vì sao nên chọn chăm sóc da tự nhiên?' },
      {
        type: 'p',
        text: 'Các thành phần thiên nhiên như trà xanh, gạo Nhật, tảo biển lành tính, ít gây kích ứng và phù hợp với cả làn da nhạy cảm.',
      },
      { type: 'h2', text: 'Quy trình tại Osaka Spa' },
      {
        type: 'ul',
        items: [
          'Soi da và tư vấn liệu trình phù hợp.',
          'Làm sạch sâu, tẩy tế bào chết dịu nhẹ.',
          'Massage nâng cơ mặt theo phương pháp Nhật.',
          'Đắp mặt nạ dưỡng chất và cấp ẩm.',
        ],
      },
      { type: 'p', text: 'Chỉ sau 3–4 buổi, bạn sẽ cảm nhận làn da mềm mịn, đều màu và căng tràn sức sống hơn.' },
    ],
  },
  {
    slug: 'cham-soc-da-vung-mat-va-co',
    title: 'Chăm sóc da vùng mắt và cổ: Những bước thường bị bỏ quên mỗi ngày',
    excerpt: 'Khi chăm sóc da hằng ngày, phần lớn chúng ta thường tập trung vào hai bên má và vùng chữ...',
    image: img.blog2,
    category: 'Chăm sóc da',
    date: '2026-11-28',
    author: 'Osaka Spa',
    body: [
      {
        type: 'p',
        text: 'Khi chăm sóc da hằng ngày, phần lớn chúng ta thường tập trung vào hai bên má và vùng chữ T mà quên mất vùng mắt và cổ – nơi da mỏng nhất và lão hóa sớm nhất.',
      },
      { type: 'h2', text: 'Vùng mắt cần gì?' },
      {
        type: 'p',
        text: 'Da vùng mắt mỏng gấp 3–4 lần da mặt, dễ xuất hiện quầng thâm, bọng mắt và nếp nhăn. Hãy dùng kem mắt chuyên biệt và vỗ nhẹ bằng ngón áp út.',
      },
      { type: 'h2', text: 'Đừng quên vùng cổ' },
      {
        type: 'ul',
        items: [
          'Thoa kem dưỡng và chống nắng xuống cả vùng cổ.',
          'Massage từ dưới lên trên để chống chảy xệ.',
          'Hạn chế cúi đầu xem điện thoại quá lâu.',
        ],
      },
    ],
  },
  {
    slug: 'can-chuan-bi-gi-truoc-va-sau-khi-di-spa',
    title: 'Cần chuẩn bị gì trước và sau khi đi spa để liệu trình đạt hiệu quả trọn vẹn',
    excerpt: 'Dù là lần đầu ghé spa hay đã quen thuộc với các buổi trị liệu định kỳ, một vài bước chuẩn bị đơn...',
    image: img.blog3,
    category: 'Sống khỏe',
    date: '2026-11-20',
    author: 'Osaka Spa',
    body: [
      {
        type: 'p',
        text: 'Dù là lần đầu ghé spa hay đã quen thuộc với các buổi trị liệu định kỳ, một vài bước chuẩn bị đơn giản sẽ giúp liệu trình đạt hiệu quả trọn vẹn hơn.',
      },
      { type: 'h2', text: 'Trước khi đến spa' },
      {
        type: 'ul',
        items: [
          'Đặt lịch trước để được chọn khung giờ phù hợp.',
          'Không ăn quá no trong vòng 1 giờ trước khi massage.',
          'Đến sớm 10 phút để thư giãn và được tư vấn.',
        ],
      },
      { type: 'h2', text: 'Sau khi trải nghiệm' },
      {
        type: 'ul',
        items: [
          'Uống nhiều nước ấm để hỗ trợ đào thải độc tố.',
          'Tránh tắm ngay trong 1–2 giờ sau massage tinh dầu.',
          'Nghỉ ngơi, hạn chế vận động mạnh trong ngày.',
        ],
      },
    ],
  },
  {
    slug: 'goi-dau-duong-sinh-giup-ngu-ngon',
    title: 'Gội đầu dưỡng sinh – bí quyết ngủ ngon của người Nhật',
    excerpt: 'Không chỉ làm sạch tóc, gội đầu dưỡng sinh còn giúp lưu thông khí huyết, giảm căng thẳng và cải thiện giấc ngủ...',
    image: img.svcHeadSpa,
    category: 'Gội đầu dưỡng sinh',
    date: '2026-11-12',
    author: 'Osaka Spa',
    body: [
      {
        type: 'p',
        text: 'Không chỉ làm sạch tóc, gội đầu dưỡng sinh còn giúp lưu thông khí huyết, giảm căng thẳng và cải thiện giấc ngủ – điều mà người Nhật đã áp dụng từ hàng trăm năm nay.',
      },
      { type: 'h2', text: 'Cơ chế thư giãn' },
      {
        type: 'p',
        text: 'Vùng đầu tập trung nhiều huyệt đạo quan trọng như Bách Hội, Phong Trì, Thái Dương. Day ấn đúng cách giúp não bộ thư giãn và dễ đi vào giấc ngủ.',
      },
      { type: 'p', text: 'Hãy dành cho mình ít nhất một buổi gội đầu dưỡng sinh mỗi tuần để tái tạo năng lượng.' },
    ],
  },
  {
    slug: 'massage-co-vai-gay-cho-dan-van-phong',
    title: 'Massage cổ vai gáy – “cứu tinh” cho dân văn phòng',
    excerpt: 'Ngồi máy tính 8 tiếng mỗi ngày khiến vùng cổ vai gáy căng cứng, đau mỏi. Massage trị liệu là giải pháp...',
    image: img.treatNeckMale,
    category: 'Massage & trị liệu',
    date: '2026-11-02',
    author: 'Osaka Spa',
    body: [
      {
        type: 'p',
        text: 'Ngồi máy tính 8 tiếng mỗi ngày khiến vùng cổ vai gáy căng cứng, đau mỏi, thậm chí gây đau đầu và tê tay. Massage trị liệu là giải pháp an toàn và hiệu quả.',
      },
      { type: 'h2', text: 'Dấu hiệu bạn cần massage cổ vai gáy' },
      {
        type: 'ul',
        items: ['Cứng cổ, khó xoay đầu vào buổi sáng.', 'Đau mỏi vai khi ngồi lâu.', 'Đau đầu âm ỉ vùng gáy.'],
      },
      {
        type: 'p',
        text: 'Liệu trình Massage cổ, vai, gáy 60 phút tại Osaka Spa kết hợp xoa bóp, day ấn huyệt giúp giải phóng điểm căng cơ và phục hồi vận động.',
      },
    ],
  },
];

export const articleCategoryOptions: ArticleCategory[] = [
  'Chăm sóc da',
  'Massage & trị liệu',
  'Gội đầu dưỡng sinh',
  'Sống khỏe',
];

export const articleCategories = ['Tất cả', ...articleCategoryOptions] as const;

export function slugifyVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export const findArticle = (slug: string | undefined) => articles.find((a) => a.slug === slug);

/** Related articles: same category first, then most recent – excluding the current one. */
export function relatedArticles(current: Article, limit = 3, list: Article[] = articles): Article[] {
  const others = list.filter((a) => a.slug !== current.slug);
  const score = (a: Article) => (a.category === current.category ? 1 : 0);
  return [...others].sort((a, b) => score(b) - score(a) || b.date.localeCompare(a.date)).slice(0, limit);
}

export const readingTime = (a: Pick<Article, 'body' | 'contentHtml'>) => {
  const rawText =
    a.contentHtml && a.contentHtml.trim()
      ? a.contentHtml
          .replace(/<\s*(script|style)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, ' ')
          .replace(/<[^>]+>/g, ' ')
      : a.body.map((b) => (b.type === 'ul' ? b.items.join(' ') : b.text)).join(' ');
  const words = rawText.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
};
