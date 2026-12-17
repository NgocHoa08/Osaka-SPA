/**
 * Semantic map of every static asset exported from the Figma file
 * "Website Osaka Spa" (frames "Trang chủ" 1:2 and "Landing page dịch vụ" 165:372).
 * Files live in /public/assets/figma and are referenced by their Figma hash name.
 */
const f = (name: string) => `/assets/figma/${name}`;

export const img = {
  // Brand
  logo: f('1cb4e5bcb559f641.png'),

  // Home – hero banners
  heroBanner1: f('63b25fca62146307.png'),
  heroBanner2: f('4c348107e6d00e88.png'),

  // Home – philosophy collage + stats
  philosophy: f('934fa2558456016a.png'),

  // Section backgrounds
  bgServices: f('faa2d4d22ce8bc67.png'), // DICH_VU_NOI_BAT-1
  bgPromo: f('acb683af11f7a675.png'), // Rectangle 22
  bgTeam: f('95df5fb5e4a8263b.png'), // Rectangle 36 (team / contact banner)

  // Featured services
  svcHeadSpa: f('5e892d1b2dfd9e02.png'),
  svcBodyMassage: f('521051334cda7f5c.png'),
  svcTherapy: f('3ec53f93585a4540.png'),
  svcBeauty: f('e5967abe62891550.png'),
  svcFacial: f('0ddd1e199a85c2e8.png'),
  svcBodyCare: f('444bd449f7161b52.png'),

  // Promotions
  promo1: f('af2b91ab3b048c1a.png'),
  promo2: f('04fc9e72d132570b.png'),
  promo3: f('8b2b8b263f56782d.png'),

  // Why choose us
  whyChoose: f('3f9f511f6dab35f9.png'),

  // Favourite treatments (round thumbnails)
  treatNeckFemale: f('3ec53f93585a4540.png'),
  treatNeckMale: f('118e5176ad07728a.png'),
  treatFootMale: f('e64e8b76cf8037d4.png'),
  treatFootFemale: f('b6776fcb410ebdce.png'),

  // Testimonials
  review1: f('b72bf8ce302be385.png'),
  review2: f('ccc94b6def4016e7.png'),
  review3: f('ed55ce658b2c0ac5.png'),
  avatar1: f('517d678e410aa95f.png'),
  avatar2: f('3f1c6d5d993debd3.png'),
  avatar3: f('0e68962ccaa526ee.png'),

  // Blog
  blogFeatured: f('b6776fcb410ebdce.png'),
  blog1: f('49865ece99eaa886.png'),
  blog2: f('3f2c0c1606cd7fbc.png'),
  blog3: f('db43d0e07d2df85e.png'),

  // Branches / gallery
  branchNghiaTan: f('6c7503ed915fe254.png'),
  branchLinhNam: f('71757b9242d1b521.png'),
  branchPhuDo: f('7af74c59232a9604.png'),
  gallery4: f('b50917635ca414a2.png'),
  gallery5: f('231cfb06258efc84.png'),

  // Landing page (Massage trị liệu)
  landingHero: f('2cff2bd9a5bb4fe4.png'),
  landingIntro: f('7f328c3499b4c362.png'),
  landingProblem1: f('a4b4ee6423f896f7.png'),
  landingProblem2: f('602150e24224832c.png'),
  landingProblem3: f('d459284ad560adef.png'),
  landingProblem4: f('1f510c2b47c14036.png'),
  landingProcess1: f('646ba8eeec6d1eb3.png'),
  landingSpace1: f('d45d2eecaf1a91f8.png'),
  landingSpace2: f('2156b5cbd572eb63.png'),
  landingPackage3: f('5192e7c6202749e0.png'),
  landingBooking: f('810ea300fcd68066.png'),
} as const;

export const icon = {
  arrowRight: f('0782e8005821219b.svg'),
  search: f('17f425ec3c01dabc.svg'),
  caretUp: f('2f3e49d7aa9f3c33.svg'),
  chevronSmall: f('79806063d7e39366.svg'), // 10x17 gold
  chevronMedium: f('22f33bab546906c0.svg'), // 15x25.5 gold
  chevronLarge: f('c22276a87e46467d.svg'), // 19x28 light gold
  chat: f('fa1c97dfefac53e4.svg'),
  star: f('f734120b55535862.svg'),
  benefitMuscle: f('f3857c551db2e437.svg'),
  benefitHeart: f('05ed93f9636496d9.svg'),
  benefitSleep: f('9da5ac9fb8849039.svg'),
  benefitEnergy: f('951215bb0a83aa36.svg'),
  dividerV: f('666804da22220fe7.svg'),
  statDivider: f('824edd51eb17a0d1.svg'),
  timelineDot: f('88de7438fc63d3f5.svg'),
  timelineDotActive: f('d30748f1ea90d0e3.svg'),
  timelineLine: f('0ff4651c335e9290.svg'),
  selectCaret: f('4d1a32b601f1545d.svg'),
  calendar: f('d90f9537f7963594.svg'),
  lineGold: f('b897f53fb0e7be30.svg'),
  lineGoldAlt: f('c75bc79cb1364929.svg'),
  lineGoldLong: f('2b7a2853665b3837.svg'),
  lineGoldLongAlt: f('030baad978d1c3c1.svg'),
  lineStats: f('b0e76fcae23378b7.svg'),
  lineFooter: f('bb4b27458dd1740c.svg'),
  lineFooterBottom: f('befa7b9c32f4b4d7.svg'),
  lineFaq: f('fc5170fdfe8ba64c.svg'),
  facebook: f('2aa191a73e3c4ea7.svg'),
  messenger: f('b06ff7aae0b47d62.svg'),
  tiktok: f('9460da12983c6373.svg'),
  instagram: f('fcc310acb4214c93.svg'),
  youtube: f('87476c369500871c.svg'),
  gmail: f('cfe0b180e9a72626.svg'),
} as const;
