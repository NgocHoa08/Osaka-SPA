import type { CSSProperties } from 'react';
import { icon, img } from '../assets';

export interface Treatment {
  id: string;
  categoryId: string;
  name: string;
  /** Duration in minutes – used to compute the last bookable slot. */
  duration: number;
  /** Price in VND for one guest. */
  price: number;
  gender?: 'nam' | 'nu';
  description: string;
  image: string;
  /** Optional object-position for round / cropped thumbnails. */
  imagePos?: string;
  popular?: boolean;
}

export interface ServiceLanding {
  slug: string;
  name: string;
  tabLabel: string;
  shortDesc: string;
  cardImage: string;
  cardImagePos?: string;
  /** Alternate crop used in "Khám phá dịch vụ khác" (landing Figma frame). */
  altCard?: { image: string; style?: CSSProperties };
  featured: boolean;
  hero: { image: string; imagePos?: string; eyebrow: string; title: string; subtitle: string };
  intro: { title: string; lead: string; paragraphs: string[]; image: string; thumbs: string[] };
  problems: { title: string; text: string; image: string }[];
  process: { title: string; text: string; image: string }[];
  benefits: { title: string; text: string; icon: string }[];
  spaces: { title: string; text: string; image: string; imagePos?: string }[];
  faqs: { q: string; a: string }[];
}

const commonFaqs = {
  booking: {
    q: 'Tôi có cần đặt lịch trước khi đến spa không?',
    a: 'Bạn nên đặt lịch trước ít nhất 1 giờ để Osaka Spa chuẩn bị phòng và kỹ thuật viên phù hợp. Bạn có thể đặt lịch online ngay trên website, gọi hotline 0912 110 729 hoặc nhắn tin qua Fanpage. Khách vãng lai vẫn được phục vụ nếu còn giường trống.',
  },
  hours: {
    q: 'Giờ mở cửa của Osaka Spa là mấy giờ?',
    a: 'Tất cả cơ sở của Osaka Spa mở cửa từ 08:30 đến 21:00 hàng ngày, kể cả thứ Bảy, Chủ nhật và ngày lễ. Lượt khách cuối được nhận sao cho liệu trình kết thúc trước 21:00.',
  },
};

const spaces = [
  {
    title: 'Không gian massage dưỡng sinh',
    text: 'Phòng trị liệu ấm áp với gỗ tự nhiên, ánh sáng dịu và hương tinh dầu thảo mộc, mang lại cảm giác bình yên ngay khi bước vào.',
    image: img.landingSpace1,
    imagePos: 'center 88%',
  },
  {
    title: 'Phòng trị liệu riêng tư',
    text: 'Phòng đôi và phòng riêng được cách âm, thích hợp cho cặp đôi, gia đình hoặc khách hàng cần sự riêng tư tuyệt đối.',
    image: img.review2,
  },
  {
    title: 'Khu gội đầu dưỡng sinh',
    text: 'Ghế gội thư giãn chuẩn Nhật, hệ thống nước ấm và thảo dược giúp da đầu được làm sạch, thư thái và nuôi dưỡng.',
    image: img.landingSpace2,
  },
  {
    title: 'Khu ngâm chân thảo dược',
    text: 'Không gian xanh mát với bồn ngâm chân thảo mộc, hỗ trợ lưu thông khí huyết và giảm mệt mỏi sau ngày dài.',
    image: img.gallery4,
  },
  {
    title: 'Sảnh đón tiếp',
    text: 'Đội ngũ lễ tân tận tình đón tiếp, tư vấn liệu trình và mời bạn thưởng thức trà thảo mộc trước mỗi buổi chăm sóc.',
    image: img.branchNghiaTan,
  },
];

const benefitsMassage = [
  { title: 'Thư giãn cơ bắp', text: 'Giúp thả lỏng vùng cơ bắp đang căng cứng.', icon: icon.benefitMuscle },
  {
    title: 'Hỗ trợ tuần hoàn',
    text: 'Các động tác massage nhẹ nhàng hỗ trợ lưu thông máu tại vùng được chăm sóc.',
    icon: icon.benefitHeart,
  },
  { title: 'Hỗ trợ giấc ngủ', text: 'Giúp cơ thể thư giãn, tạo điều kiện cho giấc ngủ dễ chịu hơn.', icon: icon.benefitSleep },
  { title: 'Tái tạo năng lượng', text: 'Mang đến khoảng thời gian nghỉ ngơi và chăm sóc bản thân.', icon: icon.benefitEnergy },
];

export const services: ServiceLanding[] = [
  {
    slug: 'goi-dau-duong-sinh',
    name: 'Gội đầu dưỡng sinh',
    tabLabel: 'Gội đầu dưỡng sinh',
    shortDesc:
      'Kết hợp gội đầu, massage và chăm sóc da đầu, giúp thư giãn tinh thần, giảm căng thẳng và nuôi dưỡng mái tóc.',
    cardImage: img.svcHeadSpa,
    featured: true,
    hero: {
      image: img.landingSpace2,
      eyebrow: 'Gội đầu dưỡng sinh',
      title: 'Thảnh thơi tâm trí nuôi dưỡng mái tóc',
      subtitle:
        'Gội đầu thảo dược kết hợp massage da đầu, cổ vai gáy theo phương pháp dưỡng sinh Nhật Bản – xua tan mệt mỏi, ngủ ngon hơn.',
    },
    intro: {
      title: 'Gội đầu dưỡng sinh là?',
      lead: 'Không chỉ là gội sạch, đó là liệu pháp chăm sóc từ da đầu đến tinh thần.',
      paragraphs: [
        'Gội đầu dưỡng sinh kết hợp thảo dược thiên nhiên với kỹ thuật day ấn huyệt vùng đầu, cổ, vai gáy, giúp khí huyết lưu thông và giảm đau đầu, căng thẳng.',
        'Liệu trình mang lại cảm giác nhẹ nhõm, thư thái và giúp mái tóc chắc khỏe, óng mượt từ gốc.',
      ],
      image: img.svcHeadSpa,
      thumbs: [img.branchPhuDo, img.promo2, img.landingSpace2, img.treatNeckMale],
    },
    problems: [
      { title: 'Đau đầu, căng thẳng', text: 'Áp lực công việc khiến bạn thường xuyên đau đầu, khó tập trung.', image: img.landingProblem1 },
      { title: 'Mất ngủ, ngủ không sâu', text: 'Tâm trí luôn bận rộn, khó đi vào giấc ngủ và hay thức giấc giữa đêm.', image: img.landingProblem4 },
      { title: 'Da đầu bết, gàu ngứa', text: 'Khói bụi, mồ hôi và hóa chất khiến da đầu nhạy cảm, tóc yếu dễ gãy rụng.', image: img.svcHeadSpa },
      { title: 'Cổ vai gáy mỏi nhừ', text: 'Ngồi máy tính nhiều giờ liền khiến vùng cổ vai gáy căng cứng, nặng nề.', image: img.landingProblem2 },
    ],
    process: [
      { title: '01 - Tư vấn da đầu', text: 'Kiểm tra tình trạng da đầu, tóc và chọn thảo dược phù hợp.', image: img.landingProcess1 },
      { title: '02 - Massage thư giãn', text: 'Day ấn huyệt vùng mặt, đầu và cổ vai gáy giúp thả lỏng.', image: img.promo2 },
      { title: '03 - Gội thảo dược', text: 'Gội sạch bằng dầu gội thảo mộc, xả nước ấm và ủ tóc.', image: img.landingSpace2 },
      { title: '04 - Sấy & trà thảo mộc', text: 'Sấy khô nhẹ nhàng và thưởng thức trà thảo mộc ấm nóng.', image: img.branchPhuDo },
    ],
    benefits: [
      { title: 'Giảm căng thẳng', text: 'Day ấn huyệt vùng đầu giúp tinh thần nhẹ nhõm.', icon: icon.benefitMuscle },
      { title: 'Lưu thông khí huyết', text: 'Hỗ trợ tuần hoàn máu lên não, giảm đau đầu.', icon: icon.benefitHeart },
      { title: 'Ngủ ngon hơn', text: 'Thư giãn sâu, dễ đi vào giấc ngủ.', icon: icon.benefitSleep },
      { title: 'Tóc chắc khỏe', text: 'Thảo dược nuôi dưỡng da đầu và chân tóc.', icon: icon.benefitEnergy },
    ],
    spaces,
    faqs: [
      { q: 'Một buổi gội đầu dưỡng sinh kéo dài bao lâu?', a: 'Tùy gói bạn chọn, liệu trình kéo dài từ 45 đến 90 phút, bao gồm massage, gội thảo dược và sấy tóc.' },
      commonFaqs.booking,
      { q: 'Gội đầu dưỡng sinh có phù hợp với bà bầu không?', a: 'Có. Osaka Spa có quy trình riêng cho mẹ bầu từ tháng thứ 4, tránh các huyệt nhạy cảm và dùng thảo dược lành tính. Vui lòng báo trước khi đặt lịch.' },
      commonFaqs.hours,
      { q: 'Nên gội đầu dưỡng sinh bao lâu một lần?', a: 'Để duy trì hiệu quả thư giãn, bạn nên trải nghiệm 1–2 lần mỗi tuần.' },
    ],
  },
  {
    slug: 'massage-body',
    name: 'Massage body',
    tabLabel: 'Massage body',
    shortDesc:
      'Áp dụng các động tác massage toàn thân, giúp thư giãn cơ bắp, giảm căng mỏi và phục hồi năng lượng hiệu quả.',
    cardImage: img.svcBodyMassage,
    featured: true,
    hero: {
      image: img.philosophy,
      eyebrow: 'Massage body',
      title: 'Thả lỏng toàn thân phục hồi năng lượng',
      subtitle:
        'Massage toàn thân với tinh dầu thiên nhiên và đá nóng – giải tỏa áp lực, phục hồi thể chất sau những ngày làm việc căng thẳng.',
    },
    intro: {
      title: 'Massage body là?',
      lead: 'Hành trình thư giãn trọn vẹn từ đầu đến chân.',
      paragraphs: [
        'Massage body kết hợp các kỹ thuật xoa bóp, miết, day và ấn huyệt trên toàn cơ thể cùng tinh dầu thảo mộc, giúp cơ bắp mềm mại và tinh thần thư thái.',
        'Liệu trình phù hợp cho người làm việc văn phòng, vận động nhiều hoặc cần tái tạo năng lượng.',
      ],
      image: img.svcBodyMassage,
      thumbs: [img.promo3, img.promo2, img.philosophy, img.whyChoose],
    },
    problems: [
      { title: 'Cơ thể mệt mỏi', text: 'Cảm giác uể oải, thiếu năng lượng kéo dài sau tuần làm việc.', image: img.landingProblem4 },
      { title: 'Đau lưng, mỏi vai', text: 'Tư thế ngồi sai khiến lưng và vai thường xuyên đau nhức.', image: img.landingProblem2 },
      { title: 'Căng thẳng kéo dài', text: 'Áp lực công việc khiến tinh thần luôn căng như dây đàn.', image: img.landingProblem1 },
      { title: 'Cơ bắp căng cứng', text: 'Sau tập luyện hoặc vận động nhiều, cơ bắp đau mỏi khó chịu.', image: img.landingProblem3 },
    ],
    process: [
      { title: '01 - Tư vấn thể trạng', text: 'Lắng nghe nhu cầu và chọn tinh dầu, lực ấn phù hợp.', image: img.landingProcess1 },
      { title: '02 - Ngâm chân thảo dược', text: 'Ngâm chân nước ấm giúp cơ thể thư giãn trước liệu trình.', image: img.gallery4 },
      { title: '03 - Massage toàn thân', text: 'Xoa bóp, day ấn chuyên sâu từ lưng, vai, tay đến chân.', image: img.promo3 },
      { title: '04 - Chườm đá nóng', text: 'Đá bazan ấm giúp làm mềm cơ và giữ nhiệt lâu.', image: img.philosophy },
    ],
    benefits: benefitsMassage,
    spaces,
    faqs: [
      { q: 'Massage body kéo dài bao lâu?', a: 'Các gói massage body kéo dài từ 60 đến 120 phút tùy nhu cầu.' },
      commonFaqs.booking,
      { q: 'Tôi có được chọn kỹ thuật viên nam/nữ không?', a: 'Có. Bạn có thể ghi chú yêu cầu trong mục "Lưu ý khác" khi đặt lịch, Osaka Spa sẽ sắp xếp phù hợp.' },
      commonFaqs.hours,
      { q: 'Sau khi massage nên làm gì?', a: 'Bạn nên uống nhiều nước ấm, nghỉ ngơi và tránh tắm ngay trong 1–2 giờ để tinh dầu thẩm thấu tốt nhất.' },
    ],
  },
  {
    slug: 'massage-tri-lieu',
    name: 'Massage trị liệu',
    tabLabel: 'Massage trị liệu',
    shortDesc:
      'Tập trung chăm sóc cổ, vai, gáy và đôi chân, giúp giảm căng cứng cơ bắp và mang lại cảm giác thoải mái.',
    cardImage: img.svcTherapy,
    featured: true,
    hero: {
      image: img.landingHero,
      imagePos: 'center 100%',
      eyebrow: 'Massage trị liệu',
      title: 'ĐÁNH THỨC SỰ THƯ THÁI XUA TAN MỌI CĂNG CỨNG',
      subtitle:
        'Massage cổ, vai, gáy, chân chuyên sâu – chăm sóc cơ thể, xoa dịu căng mỏi và tận hưởng những phút giây thư thái.',
    },
    intro: {
      title: 'Massage trị liệu là?',
      lead: 'Không chỉ là massage, đó là hành trình thả lỏng và phục hồi năng lượng.',
      paragraphs: [
        'Massage trị liệu là sự kết hợp giữa các kỹ thuật xoa bóp, day ấn huyệt và tác động chuyên sâu lên các vùng cơ, giúp thư giãn cơ bắp và giảm cảm giác căng mỏi.',
        'Trải nghiệm giúp bạn giải tỏa áp lực, phục hồi năng lượng và tận hưởng những phút giây chăm sóc cơ thể một cách trọn vẹn.',
      ],
      image: img.landingIntro,
      thumbs: [img.promo2, img.treatFootFemale, img.treatNeckMale, img.treatFootMale],
    },
    problems: [
      {
        title: 'Căng mỏi cổ – vai – gáy',
        text: 'Thường xuyên đau mỏi, căng cứng vùng cổ, vai và gáy do ngồi lâu hoặc làm việc liên tục.',
        image: img.landingProblem1,
      },
      {
        title: 'Nặng mỏi chân',
        text: 'Cảm giác tê mỏi, nặng chân sau thời gian dài đứng, đi lại hoặc vận động.',
        image: img.landingProblem3,
      },
      {
        title: 'Cơ thể thường xuyên căng cứng',
        text: 'Các vùng cơ dễ bị căng mỏi, khó chịu sau một ngày làm việc bận rộn.',
        image: img.landingProblem2,
      },
      {
        title: 'Mệt mỏi, thiếu thư giãn',
        text: 'Cảm thấy áp lực, uể oải và mong muốn có thời gian nghỉ ngơi, chăm sóc bản thân.',
        image: img.landingProblem4,
      },
    ],
    process: [
      {
        title: '01 - tư vấn tình trạng',
        text: 'Kiểm tra tình trạng vùng cơ bắp và xác định nhu cầu chăm sóc.',
        image: img.landingProcess1,
      },
      {
        title: '02 - Làm ấm và thư giãn cơ',
        text: 'Sử dụng tinh dầu kết hợp các động tác xoa nhẹ, làm ấm vùng cơ cần massage.',
        image: img.promo2,
      },
      {
        title: '03 - Massage chuyên sâu',
        text: 'Xoa bóp và day cơ tại các vùng cổ, vai, gáy, bàn chân hoặc bắp chân.',
        image: img.whyChoose,
      },
      {
        title: '04 - Bấm huyệt thư giãn',
        text: 'Ấn các huyệt đạo then chốt giúp khí huyết lưu thông, giảm đau mỏi.',
        image: img.treatNeckMale,
      },
      {
        title: '05 - Trà thảo mộc',
        text: 'Thưởng thức trà thảo mộc và nhận tư vấn chăm sóc tại nhà.',
        image: img.branchLinhNam,
      },
    ],
    benefits: benefitsMassage,
    spaces,
    faqs: [
      {
        q: 'Một liệu trình massage kéo dài bao lâu?',
        a: 'Mỗi liệu trình massage trị liệu tiêu chuẩn kéo dài 60 phút, bao gồm tư vấn, làm ấm cơ, massage chuyên sâu và bấm huyệt thư giãn.',
      },
      commonFaqs.booking,
      {
        q: 'Massage có gây đau hoặc khó chịu không?',
        a: 'Kỹ thuật viên luôn điều chỉnh lực ấn theo cảm nhận của bạn. Có thể hơi ê nhẹ ở vùng cơ căng cứng trong lần đầu, nhưng tuyệt đối không gây đau. Bạn có thể yêu cầu tăng/giảm lực bất cứ lúc nào.',
      },
      commonFaqs.hours,
      {
        q: 'Bao lâu nên trải nghiệm massage một lần?',
        a: 'Để duy trì hiệu quả, bạn nên massage trị liệu 1–2 lần mỗi tuần; với tình trạng căng cứng nặng, nên đi liệu trình 5–10 buổi liên tục.',
      },
    ],
  },
  {
    slug: 'cham-soc-da-mat',
    name: 'Chăm sóc da mặt',
    tabLabel: 'Chăm sóc da mặt',
    shortDesc:
      'Làm sạch sâu, cấp ẩm và phục hồi làn da với mỹ phẩm thiên nhiên, giúp da sáng mịn, căng tràn sức sống.',
    cardImage: img.svcFacial,
    cardImagePos: '60% 35%',
    altCard: {
      image: img.svcFacial,
      style: { width: '166.79%', height: '165.77%', left: '-45.54%', top: '-65.77%' },
    },
    featured: false,
    hero: {
      image: img.blog1,
      imagePos: 'center 40%',
      eyebrow: 'Chăm sóc da mặt',
      title: 'Đánh thức làn da rạng rỡ tự nhiên',
      subtitle:
        'Liệu trình chăm sóc da chuyên sâu theo từng loại da – làm sạch, cấp ẩm, trị mụn và trẻ hóa với mỹ phẩm thiên nhiên Nhật Bản.',
    },
    intro: {
      title: 'Chăm sóc da mặt là?',
      lead: 'Nuôi dưỡng làn da khỏe đẹp từ bên trong.',
      paragraphs: [
        'Chăm sóc da mặt tại Osaka Spa kết hợp soi da, làm sạch sâu, tẩy tế bào chết, massage nâng cơ và đắp mặt nạ dưỡng chất phù hợp với từng loại da.',
        'Liệu trình giúp da thông thoáng, đều màu và săn chắc hơn sau mỗi buổi chăm sóc.',
      ],
      image: img.svcFacial,
      thumbs: [img.blog1, img.blog2, img.svcBeauty, img.review3],
    },
    problems: [
      { title: 'Da xỉn màu, thiếu sức sống', text: 'Khói bụi và ánh nắng khiến da mất đi vẻ rạng rỡ tự nhiên.', image: img.blog1 },
      { title: 'Mụn và lỗ chân lông to', text: 'Bã nhờn tích tụ gây mụn, lỗ chân lông ngày càng to.', image: img.review3 },
      { title: 'Da khô, bong tróc', text: 'Thiếu ẩm khiến da căng rát, dễ bong tróc và kích ứng.', image: img.blog2 },
      { title: 'Nếp nhăn, chảy xệ', text: 'Da mất độ đàn hồi, xuất hiện nếp nhăn vùng mắt và cổ.', image: img.svcBeauty },
    ],
    process: [
      { title: '01 - Soi da & tư vấn', text: 'Phân tích tình trạng da và chọn liệu trình phù hợp.', image: img.blog1 },
      { title: '02 - Làm sạch sâu', text: 'Tẩy trang, rửa mặt và tẩy tế bào chết dịu nhẹ.', image: img.svcFacial },
      { title: '03 - Massage nâng cơ', text: 'Massage mặt giúp da săn chắc, tăng tuần hoàn máu.', image: img.svcBeauty },
      { title: '04 - Đắp mặt nạ', text: 'Mặt nạ dưỡng chất giúp cấp ẩm và làm dịu da.', image: img.review3 },
    ],
    benefits: [
      { title: 'Làm sạch sâu', text: 'Loại bỏ bụi bẩn và bã nhờn tích tụ.', icon: icon.benefitMuscle },
      { title: 'Cấp ẩm tức thì', text: 'Da mềm mịn, căng mọng sau liệu trình.', icon: icon.benefitHeart },
      { title: 'Thư giãn tinh thần', text: 'Massage mặt giúp bạn thư thái, ngủ ngon.', icon: icon.benefitSleep },
      { title: 'Da sáng khỏe', text: 'Cải thiện sắc tố, da đều màu rạng rỡ.', icon: icon.benefitEnergy },
    ],
    spaces,
    faqs: [
      { q: 'Bao lâu nên chăm sóc da mặt một lần?', a: 'Bạn nên chăm sóc da chuyên sâu 1 lần mỗi tuần hoặc 2 tuần/lần tùy tình trạng da.' },
      commonFaqs.booking,
      { q: 'Da nhạy cảm có làm được không?', a: 'Được. Kỹ thuật viên sẽ soi da và dùng dòng sản phẩm dịu nhẹ, không cồn, không hương liệu cho da nhạy cảm.' },
      commonFaqs.hours,
      { q: 'Sau khi chăm sóc da cần lưu ý gì?', a: 'Hạn chế trang điểm trong 12 giờ, dùng kem chống nắng và uống đủ nước để duy trì hiệu quả.' },
    ],
  },
  {
    slug: 'cham-soc-sac-dep',
    name: 'Chăm sóc sắc đẹp',
    tabLabel: 'Chăm sóc sắc đẹp',
    shortDesc:
      'Cung cấp các liệu trình chăm sóc da, trị mụn và giảm béo, giúp nuôi dưỡng làn da và tôn lên vẻ đẹp tự nhiên.',
    cardImage: img.svcBeauty,
    altCard: {
      image: img.svcBodyCare,
      style: { width: '189%', height: '187.2%', left: '-47.27%', top: '-89.24%' },
    },
    featured: true,
    hero: {
      image: img.svcBodyCare,
      imagePos: 'center 35%',
      eyebrow: 'Chăm sóc sắc đẹp',
      title: 'Tôn vinh vẻ đẹp tự nhiên của bạn',
      subtitle:
        'Tắm trắng toàn thân, giảm béo và trẻ hóa làn da bằng thảo dược thiên nhiên kết hợp công nghệ hiện đại.',
    },
    intro: {
      title: 'Chăm sóc sắc đẹp là?',
      lead: 'Đẹp từ làn da, tự tin từ bên trong.',
      paragraphs: [
        'Các liệu trình chăm sóc sắc đẹp toàn thân tại Osaka Spa giúp làn da trắng sáng, mịn màng và vóc dáng thon gọn một cách an toàn.',
        'Sử dụng nguyên liệu thiên nhiên, không bào mòn, phù hợp với làn da người Việt.',
      ],
      image: img.svcBodyCare,
      thumbs: [img.svcBeauty, img.svcFacial, img.blog2, img.review3],
    },
    problems: [
      { title: 'Da toàn thân sạm màu', text: 'Tiếp xúc ánh nắng thường xuyên khiến da không đều màu.', image: img.svcBodyCare },
      { title: 'Mỡ thừa vùng bụng', text: 'Ít vận động khiến mỡ tích tụ, vóc dáng kém thon gọn.', image: img.landingProblem4 },
      { title: 'Da thô ráp', text: 'Tế bào chết tích tụ khiến da sần sùi, kém mịn màng.', image: img.blog2 },
      { title: 'Thiếu tự tin', text: 'Làn da và vóc dáng chưa như ý khiến bạn ngại diện đồ đẹp.', image: img.review1 },
    ],
    process: [
      { title: '01 - Tư vấn & đo chỉ số', text: 'Đánh giá làn da, vóc dáng và xây dựng liệu trình riêng.', image: img.landingProcess1 },
      { title: '02 - Tẩy tế bào chết', text: 'Làm sạch và loại bỏ tế bào chết toàn thân.', image: img.svcBodyCare },
      { title: '03 - Ủ dưỡng thảo dược', text: 'Ủ thảo dược dưỡng trắng, nuôi dưỡng làn da.', image: img.svcBeauty },
      { title: '04 - Massage định hình', text: 'Massage săn chắc và định hình vóc dáng.', image: img.svcBodyMassage },
    ],
    benefits: [
      { title: 'Da trắng sáng', text: 'Làn da đều màu, sáng mịn tự nhiên.', icon: icon.benefitMuscle },
      { title: 'Vóc dáng thon gọn', text: 'Hỗ trợ giảm mỡ thừa, săn chắc cơ thể.', icon: icon.benefitHeart },
      { title: 'Thư giãn sâu', text: 'Kết hợp massage giúp cơ thể thư thái.', icon: icon.benefitSleep },
      { title: 'Tự tin tỏa sáng', text: 'Tôn lên vẻ đẹp tự nhiên của bạn.', icon: icon.benefitEnergy },
    ],
    spaces,
    faqs: [
      { q: 'Tắm trắng có an toàn không?', a: 'Osaka Spa sử dụng thảo dược thiên nhiên, không chứa corticoid hay chất tẩy trắng, an toàn cho da.' },
      commonFaqs.booking,
      { q: 'Bao lâu thì thấy hiệu quả?', a: 'Thông thường sau 3–5 buổi bạn sẽ thấy da sáng và mịn hơn rõ rệt; liệu trình giảm béo cần 8–10 buổi.' },
      commonFaqs.hours,
      { q: 'Có cần kiêng cữ gì không?', a: 'Hạn chế tắm nắng trực tiếp, dùng kem chống nắng và duy trì chế độ ăn uống lành mạnh.' },
    ],
  },
];

export const treatments: Treatment[] = [
  // Gội đầu dưỡng sinh
  {
    id: 'gd-co-ban',
    categoryId: 'goi-dau-duong-sinh',
    name: 'Gội đầu dưỡng sinh cơ bản 45 phút',
    duration: 45,
    price: 150000,
    description: 'Gội thảo dược kết hợp massage da đầu nhẹ nhàng, giúp thư giãn và làm sạch da đầu.',
    image: img.svcHeadSpa,
  },
  {
    id: 'gd-thao-duoc',
    categoryId: 'goi-dau-duong-sinh',
    name: 'Gội đầu thảo dược Nhật 60 phút',
    duration: 60,
    price: 200000,
    description: 'Thảo dược Nhật Bản nuôi dưỡng chân tóc, kết hợp day ấn huyệt vùng đầu, mặt.',
    image: img.landingSpace2,
    popular: true,
  },
  {
    id: 'gd-co-vai-gay',
    categoryId: 'goi-dau-duong-sinh',
    name: 'Gội đầu & massage cổ vai gáy 75 phút',
    duration: 75,
    price: 280000,
    description: 'Gội dưỡng sinh kết hợp massage cổ, vai, gáy chuyên sâu, xua tan đau mỏi.',
    image: img.branchPhuDo,
  },
  {
    id: 'gd-da-nong',
    categoryId: 'goi-dau-duong-sinh',
    name: 'Gội đầu dưỡng sinh đá nóng 90 phút',
    duration: 90,
    price: 350000,
    description: 'Liệu trình cao cấp với đá nóng, xông hơi thảo mộc và ủ tóc phục hồi.',
    image: img.promo2,
  },
  // Massage body
  {
    id: 'mb-thu-gian',
    categoryId: 'massage-body',
    name: 'Massage body thư giãn 60 phút',
    duration: 60,
    price: 350000,
    description: 'Massage toàn thân nhẹ nhàng với tinh dầu thiên nhiên, giúp thư giãn cơ bắp.',
    image: img.svcBodyMassage,
    popular: true,
  },
  {
    id: 'mb-tinh-dau',
    categoryId: 'massage-body',
    name: 'Massage body tinh dầu 90 phút',
    duration: 90,
    price: 450000,
    description: 'Kết hợp tinh dầu sả chanh, oải hương và kỹ thuật miết dọc cơ giúp giảm căng thẳng.',
    image: img.philosophy,
  },
  {
    id: 'mb-da-nong',
    categoryId: 'massage-body',
    name: 'Massage body đá nóng 90 phút',
    duration: 90,
    price: 500000,
    description: 'Đá bazan ấm làm mềm cơ sâu, hỗ trợ lưu thông khí huyết hiệu quả.',
    image: img.promo3,
  },
  {
    id: 'mb-thao-duoc',
    categoryId: 'massage-body',
    name: 'Massage body chườm thảo dược 120 phút',
    duration: 120,
    price: 650000,
    description: 'Massage toàn thân kết hợp chườm túi thảo dược nóng, phục hồi năng lượng tối đa.',
    image: img.whyChoose,
  },
  // Massage trị liệu (from Figma)
  {
    id: 'tl-co-vai-gay-nu',
    categoryId: 'massage-tri-lieu',
    name: 'Massage cổ, vai, gáy 60 phút - Nữ',
    duration: 60,
    price: 250000,
    gender: 'nu',
    description:
      'Liệu trình massage nhẹ nhàng giúp thư giãn vùng cổ, vai, gáy, giảm căng cứng và mang lại cảm giác thoải mái.',
    image: img.treatNeckFemale,
    popular: true,
  },
  {
    id: 'tl-co-vai-gay-nam',
    categoryId: 'massage-tri-lieu',
    name: 'Massage cổ, vai, gáy 60 phút - Nam',
    duration: 60,
    price: 300000,
    gender: 'nam',
    description:
      'Kết hợp xoa bóp và day ấn chuyên sâu giúp giảm căng cơ, xua tan mệt mỏi sau những giờ làm việc căng thẳng.',
    image: img.treatNeckMale,
    imagePos: 'center 77%',
  },
  {
    id: 'tl-chan-nu',
    categoryId: 'massage-tri-lieu',
    name: 'Massage chân 60 phút - Nữ',
    duration: 60,
    price: 250000,
    gender: 'nu',
    description: 'Massage kết hợp bấm huyệt giúp giảm cảm giác nặng mỏi, thư giãn đôi chân và phục hồi năng lượng.',
    image: img.treatFootFemale,
  },
  {
    id: 'tl-chan-nam',
    categoryId: 'massage-tri-lieu',
    name: 'Massage chân 60 phút - Nam',
    duration: 60,
    price: 300000,
    gender: 'nam',
    description:
      'Tập trung xoa bóp lòng bàn chân và bắp chân, giúp thư giãn cơ bắp, giảm mỏi và mang lại cảm giác dễ chịu.',
    image: img.treatFootMale,
    imagePos: 'center 58%',
  },
  // Chăm sóc da mặt
  {
    id: 'dm-co-ban',
    categoryId: 'cham-soc-da-mat',
    name: 'Chăm sóc da mặt cơ bản 60 phút',
    duration: 60,
    price: 300000,
    description: 'Làm sạch sâu, tẩy tế bào chết, massage mặt và đắp mặt nạ dưỡng ẩm.',
    image: img.svcFacial,
    imagePos: 'center 40%',
    popular: true,
  },
  {
    id: 'dm-cap-am',
    categoryId: 'cham-soc-da-mat',
    name: 'Cấp ẩm chuyên sâu 75 phút',
    duration: 75,
    price: 400000,
    description: 'Điện di tinh chất HA và collagen giúp da căng mọng, mịn màng.',
    image: img.blog1,
    imagePos: 'center 30%',
  },
  {
    id: 'dm-tri-mun',
    categoryId: 'cham-soc-da-mat',
    name: 'Điều trị mụn chuẩn y khoa 90 phút',
    duration: 90,
    price: 450000,
    description: 'Lấy nhân mụn vô khuẩn, kháng viêm và phục hồi da sau mụn.',
    image: img.review3,
  },
  {
    id: 'dm-mat-co',
    categoryId: 'cham-soc-da-mat',
    name: 'Chăm sóc da vùng mắt và cổ 45 phút',
    duration: 45,
    price: 250000,
    description: 'Giảm quầng thâm, bọng mắt và nếp nhăn vùng cổ.',
    image: img.blog2,
  },
  // Chăm sóc sắc đẹp
  {
    id: 'sd-tam-trang',
    categoryId: 'cham-soc-sac-dep',
    name: 'Tắm trắng toàn thân 90 phút',
    duration: 90,
    price: 600000,
    gender: 'nu',
    description: 'Tẩy tế bào chết, ủ trắng thảo dược và massage dưỡng thể toàn thân.',
    image: img.svcBodyCare,
    imagePos: 'center 35%',
    popular: true,
  },
  {
    id: 'sd-giam-beo',
    categoryId: 'cham-soc-sac-dep',
    name: 'Giảm béo bụng công nghệ cao 60 phút',
    duration: 60,
    price: 500000,
    gender: 'nu',
    description: 'Công nghệ RF kết hợp massage định hình giúp vòng eo thon gọn.',
    image: img.svcBeauty,
  },
  {
    id: 'sd-tay-da-chet',
    categoryId: 'cham-soc-sac-dep',
    name: 'Tẩy tế bào chết toàn thân 45 phút',
    duration: 45,
    price: 300000,
    gender: 'nu',
    description: 'Muối khoáng và thảo mộc giúp da mịn màng, sáng mượt.',
    image: img.blog2,
  },
  {
    id: 'sd-u-thao-duoc',
    categoryId: 'cham-soc-sac-dep',
    name: 'Ủ trắng thảo dược 60 phút',
    duration: 60,
    price: 400000,
    gender: 'nu',
    description: 'Ủ thảo dược thiên nhiên giúp dưỡng trắng, cấp ẩm cho da toàn thân.',
    image: img.review1,
  },
];

export const findService = (slug: string | undefined) => services.find((s) => s.slug === slug);
export const findTreatment = (id: string | undefined) => treatments.find((t) => t.id === id);
export const treatmentsOf = (categoryId: string) => treatments.filter((t) => t.categoryId === categoryId);
export const featuredServices = () => services.filter((s) => s.featured);

/** "Khám phá dịch vụ khác": every service except the current one, max 4, preserving catalogue order. */
export const otherServices = (slug: string, limit = 4) => services.filter((s) => s.slug !== slug).slice(0, limit);
