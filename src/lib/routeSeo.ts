import type { Lang } from '../i18n/I18nContext';
import { stripLocalePrefix } from '../i18n/I18nContext';
import { DEFAULT_GAME_CONFIGS, resolveGameKeyFromParam } from './gamesCatalog';
import { findSeoLandingHub } from './seoLandingCatalog';

interface RouteFaqItem {
  qVi: string;
  aVi: string;
  qEn: string;
  aEn: string;
}

interface RouteSeoMeta {
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  noIndex?: boolean;
  canonicalPath?: string;
  schemaType?: 'WebApplication' | 'OfferCatalog';
  appCategory?: string;
  faqItems?: RouteFaqItem[];
}

const CANONICAL_ALIAS_MAP: Record<string, string> = {
  '/category/roasted-coffee': '/coffee/roasted',
  '/category/roasted-beans': '/coffee/roasted-beans',
  '/category/green-coffee': '/coffee/green-coffee',
  '/category/ca-phe-phin-giay': '/coffee/ca-phe-phin-giay',
  '/coffee/drip-bag': '/coffee/ca-phe-phin-giay',
  '/green-coffee': '/coffee/green-beans',
  '/cua-hang': '/shop',
  '/san-pham': '/shop',
  '/ve-roar': '/about',
  '/khuyen-mai': '/promotions',
  '/uu-dai': '/promotions',
  '/tro-choi': '/play',
  '/games': '/play',
  '/roar-play': '/play',
  '/b2b-wholesale': '/partners',
  '/media-kit': '/partner-media-kit',
  '/kho-tai-lieu': '/partner-media-kit',
  '/tinh-loi-nhuan-quan': '/du-toan-quan-cafe',
  '/subscription': '/subscriptions',
  '/lien-he': '/contact',
  '/stores': '/he-thong-cua-hang',
  '/corporate-gifting': '/qua-tang-doanh-nghiep',
  '/invite': '/moi-ban',
  '/qr': '/moi-ban',
  '/join': '/moi-ban',
  '/thanh-vien-nhanh': '/moi-ban',
  '/order-track': '/tra-cuu-don-hang',
  '/tai-khoan': '/account',
  '/sample-kit': '/mau-thu-quan-cafe',
  '/lo-rang': '/truy-xuat-me-rang',
  '/trace': '/truy-xuat-me-rang',
  '/roast-tracker': '/truy-xuat-me-rang',
  '/mix-combo': '/combo-builder',
  '/tu-chon-combo': '/combo-builder',
  '/combo-tiet-kiem': '/combo-builder',
  '/dat-dinh-ky': '/subscriptions',
  '/giao-dinh-ky': '/subscriptions',
  '/soi-hat-ca-phe': '/ai-barista-lens',
  '/barista-lens': '/ai-barista-lens',
  '/xem-3d': '/3d-studio',
  '/multi-branch-cafe': '/chuoi-quan-chi-nhanh',
  '/compare-coffee': '/so-sanh-ca-phe',
  '/quan-ly-chuoi-roar-cafe': '/roar-cafe-chain',
  '/chuoi-roar-cafe-bom': '/roar-cafe-chain',
  '/roast-schedule': '/lich-rang-tuan',
  '/export-fob-cif': '/xuat-khau-fob-cif',
  '/e-gift-card': '/the-qua-tang',
  '/franchise': '/nhuong-quyen-roar-cafe',
  '/office-catering': '/ca-phe-van-phong-su-kien',
  '/brew-timer': '/dong-ho-pha-che',
  '/equipment-qr': '/bao-tri-thiet-bi',
  '/landing': '/mua-ngay',
  '/offer': '/mua-ngay',
  '/bo-suu-tap-rang-moc': '/mua-ngay',
  '/milk-steaming-lab': '/chuan-hoa-sua-danh-bot',
  '/blind-tasting-kit': '/thu-nem-mu-ca-phe',
  '/grind-dial-in': '/chuan-hoa-chiet-xuat',
  '/partner-wifi-standee': '/tao-standee-wifi-quan',
};

function resolveCanonicalCleanPath(cleanPath: string): string {
  const normalized = cleanPath.length > 1 ? cleanPath.replace(/\/+$/, '') : cleanPath;
  return CANONICAL_ALIAS_MAP[normalized] || normalized;
}

function getSeoOrigin(): string {
  if (typeof window === 'undefined') return 'https://roarcoffee.vn';
  const host = window.location.hostname.toLowerCase();
  if (host === 'roarcoffee.vn' || host === 'www.roarcoffee.vn') {
    return 'https://roarcoffee.vn';
  }
  return window.location.origin;
}

const DEFAULT_SEO: RouteSeoMeta = {
  titleVi: 'ROAR COFFEE® — Khơi Bản Lĩnh. Đậm Chất Riêng. | Cà Phê Việt Nam',
  titleEn: 'ROAR COFFEE® — Igniting Courage. Defining Character. | Vietnam Coffee',
  descVi:
    'ROAR COFFEE — Thương hiệu cà phê Việt Nam cao cấp: Cà phê rang xay, 27 SKUs nhân xanh S14/S16/S18 (Natural, Honey, CBU Washed), Hòa tan & B2B Export.',
  descEn:
    'ROAR COFFEE — Distinctive Vietnamese coffee brand: roasted blends, 27-SKU green coffee matrix (NAT, HON, CBU), instant coffee, gift vouchers & B2B export.',
};

const STATIC_ROUTE_SEO: Record<string, RouteSeoMeta> = {
  '/': DEFAULT_SEO,
  '/shop': {
    titleVi: 'Cửa Hàng Cà Phê Chính Thức | ROAR COFFEE®',
    titleEn: 'Official Coffee Storefront | ROAR COFFEE®',
    descVi:
      'Khám phá trọn bộ cà phê rang xay, cà phê hạt rang 5 mức giá kg, cà phê nhân xanh B2B, hòa tan Silver/Gold và Gift Voucher ROAR COFFEE.',
    descEn:
      'Shop roasted ground coffee, 5-tier volume roasted beans, B2B green coffee, instant collections, and ROAR digital gift vouchers.',
  },
  '/coffee/roasted': {
    titleVi: 'Cà Phê Rang Xay & Phối Trộn 8 Linh Vật Bản Sắc | ROAR COFFEE®',
    titleEn: 'Roasted Coffee & Eight Personalities Blends | ROAR COFFEE®',
    descVi:
      'Tuyển chọn Robusta House Blend, Arabica Selection, Espresso và Espresso Gold rang mộc theo 8 linh vật bản sắc ROAR COFFEE.',
    descEn:
      'Explore Robusta House Blend, Arabica Selection, Espresso and Espresso Gold freshly roasted for Vietnam brewing rituals.',
  },
  '/category/roasted-coffee': {
    titleVi: 'Cà Phê Rang Xay & Phối Trộn 8 Linh Vật Bản Sắc | ROAR COFFEE®',
    titleEn: 'Roasted Coffee & Eight Personalities Blends | ROAR COFFEE®',
    descVi:
      'Tuyển chọn Robusta House Blend, Arabica Selection, Espresso và Espresso Gold rang mộc theo 8 linh vật bản sắc ROAR COFFEE.',
    descEn:
      'Explore Robusta House Blend, Arabica Selection, Espresso and Espresso Gold freshly roasted for Vietnam brewing rituals.',
  },
  '/coffee/roasted-beans': {
    titleVi: 'Cà Phê Hạt Rang Giá Theo Kg (5 Mức Sản Lượng) | ROAR COFFEE®',
    titleEn: 'Roasted Coffee Beans (5-Tier Kg Volume Pricing) | ROAR COFFEE®',
    descVi:
      'Bảng giá sỉ & lẻ cà phê hạt rang Robusta, Arabica và Espresso nguyên chất theo 5 nấc sản lượng từ 1kg đến ≥100kg cho quán và văn phòng.',
    descEn:
      '5-tier volume kg pricing (1kg to ≥100kg) on fresh roasted whole beans for cafes, HORECA partners, and offices.',
  },
  '/category/roasted-beans': {
    titleVi: 'Cà Phê Hạt Rang Giá Theo Kg (5 Mức Sản Lượng) | ROAR COFFEE®',
    titleEn: 'Roasted Coffee Beans (5-Tier Kg Volume Pricing) | ROAR COFFEE®',
    descVi:
      'Bảng giá sỉ & lẻ cà phê hạt rang Robusta, Arabica và Espresso nguyên chất theo 5 nấc sản lượng từ 1kg đến ≥100kg cho quán và văn phòng.',
    descEn:
      '5-tier volume kg pricing (1kg to ≥100kg) on fresh roasted whole beans for cafes, HORECA partners, and offices.',
  },
  '/coffee/green-coffee': {
    titleVi: 'Cà Phê Nhân Xanh Cao Nguyên B2B | ROAR COFFEE®',
    titleEn: 'Vietnamese Green Coffee Beans B2B Catalog | ROAR COFFEE®',
    descVi:
      'Nguồn cung cà phê nhân xanh Robusta, Arabica, Culi sàng S14, S16, S18 sơ chế Natural, Honey và Washed CBU chuẩn COA.',
    descEn:
      'Commercial green coffee beans across Robusta, Arabica, and Culi in S14/S16/S18 grades and NAT/HON/CBU processing.',
  },
  '/category/green-coffee': {
    titleVi: 'Cà Phê Nhân Xanh Cao Nguyên B2B | ROAR COFFEE®',
    titleEn: 'Vietnamese Green Coffee Beans B2B Catalog | ROAR COFFEE®',
    descVi:
      'Nguồn cung cà phê nhân xanh Robusta, Arabica, Culi sàng S14, S16, S18 sơ chế Natural, Honey và Washed CBU chuẩn COA.',
    descEn:
      'Commercial green coffee beans across Robusta, Arabica, and Culi in S14/S16/S18 grades and NAT/HON/CBU processing.',
  },
  '/coffee/green-beans': {
    titleVi: 'Ma Trận 27 SKUs Cà Phê Nhân Xanh Xuất Khẩu | ROAR COFFEE®',
    titleEn: '27-SKU Green Coffee Export Matrix | ROAR COFFEE®',
    descVi:
      'Tra cứu và xuất báo giá 27 cấu hình cà phê nhân xanh Việt Nam (3 dòng hạt × 3 cỡ sàng × 3 phương pháp sơ chế) đóng bao 30–1000kg.',
    descEn:
      'Inspect specs, request samples, and export quotes for 27 standardized Vietnamese green coffee lots (S14–S18, NAT/HON/CBU).',
  },
  '/green-coffee': {
    titleVi: 'Ma Trận 27 SKUs Cà Phê Nhân Xanh Xuất Khẩu | ROAR COFFEE®',
    titleEn: '27-SKU Green Coffee Export Matrix | ROAR COFFEE®',
    descVi:
      'Tra cứu và xuất báo giá 27 cấu hình cà phê nhân xanh Việt Nam (3 dòng hạt × 3 cỡ sàng × 3 phương pháp sơ chế) đóng bao 30–1000kg.',
    descEn:
      'Inspect specs, request samples, and export quotes for 27 standardized Vietnamese green coffee lots (S14–S18, NAT/HON/CBU).',
  },
  '/coffee/ca-phe-phin-giay': {
    titleVi: 'Cà Phê Phin Giấy ROAR Coffee — Đậm Vị, Gu Việt, Vị Thanh | ROAR COFFEE®',
    titleEn: 'Drip Bag Coffee — Đậm Vị, Gu Việt, Vị Thanh | ROAR COFFEE®',
    descVi:
      'Cà phê rang xay trong phin giấy có quai gài miệng ly. Mỗi phin được bọc kín riêng. Chọn hộp 10 phin để thử gu hoặc túi zip 30 phin để pha hằng ngày.',
    descEn:
      'Ground coffee in a paper filter that hooks onto your cup. Each drip bag is individually sealed. Choose a box of 10 to find your favorite or a zip pouch of 30 for everyday brewing.',
  },
  '/category/ca-phe-phin-giay': {
    titleVi: 'Cà Phê Phin Giấy ROAR Coffee — Đậm Vị, Gu Việt, Vị Thanh | ROAR COFFEE®',
    titleEn: 'Drip Bag Coffee — Đậm Vị, Gu Việt, Vị Thanh | ROAR COFFEE®',
    descVi:
      'Cà phê rang xay trong phin giấy có quai gài miệng ly. Mỗi phin được bọc kín riêng. Chọn hộp 10 phin để thử gu hoặc túi zip 30 phin để pha hằng ngày.',
    descEn:
      'Ground coffee in a paper filter that hooks onto your cup. Each drip bag is individually sealed. Choose a box of 10 to find your favorite or a zip pouch of 30 for everyday brewing.',
  },
  '/coffee/drip-bag': {
    titleVi: 'Cà Phê Phin Giấy ROAR Coffee — Đậm Vị, Gu Việt, Vị Thanh | ROAR COFFEE®',
    titleEn: 'Drip Bag Coffee — Đậm Vị, Gu Việt, Vị Thanh | ROAR COFFEE®',
    descVi:
      'Cà phê rang xay trong phin giấy có quai gài miệng ly. Mỗi phin được bọc kín riêng. Chọn hộp 10 phin để thử gu hoặc túi zip 30 phin để pha hằng ngày.',
    descEn:
      'Ground coffee in a paper filter that hooks onto your cup. Each drip bag is individually sealed. Choose a box of 10 to find your favorite or a zip pouch of 30 for everyday brewing.',
  },
  '/coffee/instant': {
    titleVi: 'Cà Phê Hòa Tan Silver & Gold | ROAR COFFEE®',
    titleEn: 'ROAR Instant Coffee — Silver & Gold | ROAR COFFEE®',
    descVi:
      'Giải pháp cà phê hòa tan tiện lợi giữ trọn hậu vị Robusta & Arabica Việt Nam: dòng Silver đậm đà và Gold êm thanh.',
    descEn:
      'Convenient Silver & Gold instant coffee sachets crafted for rich Vietnamese character anytime, anywhere.',
  },
  '/category/instant': {
    titleVi: 'Cà Phê Hòa Tan Silver & Gold | ROAR COFFEE®',
    titleEn: 'ROAR Instant Coffee — Silver & Gold | ROAR COFFEE®',
    descVi:
      'Giải pháp cà phê hòa tan tiện lợi giữ trọn hậu vị Robusta & Arabica Việt Nam: dòng Silver đậm đà và Gold êm thanh.',
    descEn:
      'Convenient Silver & Gold instant coffee sachets crafted for rich Vietnamese character anytime, anywhere.',
  },
  '/coffee/pepper': {
    titleVi: 'Tiêu Đen & Tiêu Sọ Tây Nguyên Nguyên Chất | ROAR COFFEE®',
    titleEn: 'Highland Black & White Pepper Jars & Grinders | ROAR COFFEE®',
    descVi:
      'Đặc sản Tiêu Đen Xay 45g/90g, Tiêu Đen Sọ 45g/90g và Tiêu Hạt Cối Xay 70g tuyển chọn từ nông trại đất đỏ bazan Tây Nguyên.',
    descEn:
      'Pure Central Highlands black & white pepper jars (45g/90g) and 70g built-in grinder bottles sourced from Dak Lak & Gia Lai.',
  },
  '/category/pepper': {
    titleVi: 'Tiêu Đen & Tiêu Sọ Tây Nguyên Nguyên Chất | ROAR COFFEE®',
    titleEn: 'Highland Black & White Pepper Jars & Grinders | ROAR COFFEE®',
    descVi:
      'Đặc sản Tiêu Đen Xay 45g/90g, Tiêu Đen Sọ 45g/90g và Tiêu Hạt Cối Xay 70g tuyển chọn từ nông trại đất đỏ bazan Tây Nguyên.',
    descEn:
      'Pure Central Highlands black & white pepper jars (45g/90g) and 70g built-in grinder bottles sourced from Dak Lak & Gia Lai.',
  },
  '/pepper': {
    titleVi: 'Tiêu Đen & Tiêu Sọ Tây Nguyên Nguyên Chất | ROAR COFFEE®',
    titleEn: 'Highland Black & White Pepper Jars & Grinders | ROAR COFFEE®',
    descVi:
      'Đặc sản Tiêu Đen Xay 45g/90g, Tiêu Đen Sọ 45g/90g và Tiêu Hạt Cối Xay 70g tuyển chọn từ nông trại đất đỏ bazan Tây Nguyên.',
    descEn:
      'Pure Central Highlands black & white pepper jars (45g/90g) and 70g built-in grinder bottles sourced from Dak Lak & Gia Lai.',
  },
  '/coffee/gift-vouchers': {
    titleVi: 'Thẻ Quà Tặng Điện Tử ROAR E-Voucher | ROAR COFFEE®',
    titleEn: 'ROAR Digital Gift E-Vouchers | ROAR COFFEE®',
    descVi:
      'Gửi tặng E-Voucher cà phê ROAR qua Email hoặc SMS/Zalo với lời chúc riêng và mã sử dụng trừ trực tiếp khi thanh toán.',
    descEn:
      'Send instant ROAR coffee gift vouchers via Email or SMS/Zalo with personalized messages and direct checkout redemption.',
  },
  '/category/gift-vouchers': {
    titleVi: 'Thẻ Quà Tặng Điện Tử ROAR E-Voucher | ROAR COFFEE®',
    titleEn: 'ROAR Digital Gift E-Vouchers | ROAR COFFEE®',
    descVi:
      'Gửi tặng E-Voucher cà phê ROAR qua Email hoặc SMS/Zalo với lời chúc riêng và mã sử dụng trừ trực tiếp khi thanh toán.',
    descEn:
      'Send instant ROAR coffee gift vouchers via Email or SMS/Zalo with personalized messages and direct checkout redemption.',
  },
  '/about': {
    titleVi: 'Về ROAR COFFEE® — Câu Chuyện Thương Hiệu & Brand DNA R – O – A – R',
    titleEn: 'About ROAR COFFEE® — Brand Story & R – O – A – R Brand DNA',
    descVi:
      'Tìm hiểu ý nghĩa RO (Robusta) + AR (Arabica) = ROAR, 4 trụ cột Brand DNA R – O – A – R (Roots, Originality, Artistry, Refinement) và hành trình nâng tầm cà phê Việt Nam.',
    descEn:
      'Discover RO (Robusta) + AR (Arabica) = ROAR, our four R – O – A – R Brand DNA pillars (Roots, Originality, Artistry, Refinement), and Vietnamese coffee craft.',
  },
  '/personalities': {
    titleVi: '8 Linh Vật Bản Sắc ROAR COFFEE® | Chọn Gu Cà Phê Của Bạn',
    titleEn: 'Eight ROAR Coffee Personalities | Find Your Flavor Profile',
    descVi:
      'Khám phá 8 linh vật bản sắc từ Hổ đậm bản lĩnh, Sư tử chuẩn Phin, Cáo Espresso, Đại bàng Gold đến Song Đỉnh Báo Đen & Rồng Thăng Long.',
    descEn:
      'Explore the eight signature flavor archetypes from bold Tiger and Lion Phin blends to Eagle Gold, Black Panther & Imperial Dragon.',
  },
  '/origins': {
    titleVi: 'Bản Đồ 10+ Vùng Nguyên Liệu Cà Phê Việt Nam | ROAR COFFEE®',
    titleEn: '10+ Vietnamese Highland Coffee Origins Map | ROAR COFFEE®',
    descVi:
      'Bản đồ tương tác vùng trồng Robusta Tây Nguyên và Arabica Cầu Đất, Sơn La, Khe Sanh với thông số độ cao và niên vụ.',
    descEn:
      'Interactive highland origin map covering Buon Ma Thuot, Dak Nong, Cau Dat 1,500m, Son La and Khe Sanh.',
  },
  '/regions': {
    titleVi: 'Bản Đồ 10+ Vùng Nguyên Liệu Cà Phê Việt Nam | ROAR COFFEE®',
    titleEn: '10+ Vietnamese Highland Coffee Origins Map | ROAR COFFEE®',
    descVi:
      'Bản đồ tương tác vùng trồng Robusta Tây Nguyên và Arabica Cầu Đất, Sơn La, Khe Sanh với thông số độ cao và niên vụ.',
    descEn:
      'Interactive highland origin map covering Buon Ma Thuot, Dak Nong, Cau Dat 1,500m, Son La and Khe Sanh.',
  },
  '/farm-to-cup': {
    titleVi: 'Quy Trình Từ Nông Trại Đến Tách Cà Phê & Chuẩn COA | ROAR COFFEE®',
    titleEn: 'From Farm to Cup Traceability & Quality Control | ROAR COFFEE®',
    descVi:
      'Kiểm soát chất lượng từ thu hái chín đỏ, sơ chế Natural/Honey/CBU Washed, kiểm ẩm ≤12.5% đến rang mộc chuẩn COA.',
    descEn:
      'Full traceability from ripe cherry harvesting and NAT/HON/CBU processing to moisture COA verification and small-batch roasting.',
  },
  '/quality': {
    titleVi: 'Tiêu Chuẩn Chất Lượng Rang Mộc & COA | ROAR COFFEE®',
    titleEn: 'COA Quality Control & Pure Roasting Standards | ROAR COFFEE®',
    descVi:
      'Cam kết 100% cà phê rang mộc không tẩm ướp, kiểm nghiệm độ ẩm ≤12.5%, sàng lọc tạp chất và công bố COA theo từng lô.',
    descEn:
      'Pure roast commitment with zero flavorings, ≤12.5% moisture verification, screen grading and lot-level COA transparency.',
  },
  '/signature-reserve': {
    titleVi: 'ROAR Signature Reserve — Lô Đặc Sản Giới Hạn | ROAR COFFEE®',
    titleEn: 'ROAR Signature Reserve — Limited Micro-Lot Collection | ROAR COFFEE®',
    descVi:
      'Bộ sưu tập cà phê đặc sản tuyển chọn theo mùa vụ cao nguyên và dòng Báo Đen Signature Reserve dành cho người sành cà phê.',
    descEn:
      'Curated limited highland micro-lots and the flagship Black Panther Signature Reserve collection.',
  },
  '/brewing': {
    titleVi: 'Hướng Dẫn Pha Chế Phin, Espresso & Pour-Over | ROAR COFFEE®',
    titleEn: 'Phin, Espresso & Pour-Over Brewing Guide | ROAR COFFEE®',
    descVi:
      'Công thức tỷ lệ, nhiệt độ nước và cỡ xay chuẩn cho Phin Việt Nam, máy Espresso, Cold Brew và V60 cùng ROAR COFFEE.',
    descEn:
      'Dial-in brew ratios, grind guidance, and water temperatures for Vietnamese Phin, Espresso, Cold Brew, and Pour-Over.',
  },
  '/brewing-handbook': {
    titleVi: 'Cẩm Nang Pha Chế Cà Phê (50 Bài Chuyên Sâu, Ảnh Thật & Chuẩn SEO) | ROAR COFFEE®',
    titleEn: '50-Chapter Coffee Brewing Handbook & Extraction Library | ROAR COFFEE®',
    descVi:
      'Thư viện 50 bài hướng dẫn pha chế cà phê thực chiến qua 8 danh mục: Phin Việt, Espresso 9 Bar, Pour-Over, Cold Brew, Sáng Tạo, Khoa Học Nước, Phin Giấy & Vận Hành Quán.',
    descEn:
      'In-depth 50-chapter coffee brewing library across 8 categories: Vietnamese Phin, Espresso, Pour-Over, Cold Brew, Signatures, Water Science, Drip Bag & Café Operations.',
  },
  '/cam-nang-pha-che': {
    titleVi: 'Cẩm Nang Pha Chế Cà Phê (50 Bài Chuyên Sâu, Ảnh Thật & Chuẩn SEO) | ROAR COFFEE®',
    titleEn: '50-Chapter Coffee Brewing Handbook & Extraction Library | ROAR COFFEE®',
    descVi:
      'Thư viện 50 bài hướng dẫn pha chế cà phê thực chiến qua 8 danh mục: Phin Việt, Espresso 9 Bar, Pour-Over, Cold Brew, Sáng Tạo, Khoa Học Nước, Phin Giấy & Vận Hành Quán.',
    descEn:
      'In-depth 50-chapter coffee brewing library across 8 categories: Vietnamese Phin, Espresso, Pour-Over, Cold Brew, Signatures, Water Science, Drip Bag & Café Operations.',
  },
  '/farm-membership': {
    titleVi: 'Phát Hành Thẻ ROAR Club, Thẻ Hàng Xóm & Trang Trại ROAR | ROAR COFFEE®',
    titleEn: 'ROAR Club & Neighbor Pass Issuance · ROAR Highland Farm | ROAR COFFEE®',
    descVi:
      'Phát hành miễn phí Thẻ Thành Viên ROAR Club & Thẻ Hàng Xóm ROAR có mã QR định danh, đồng hành cây cà phê giáo dục Tây Nguyên và đặt lịch Cupping – tham quan nông trại.',
    descEn:
      'Activate your digital QR ROAR Club & Neighbor Pass, companion a highland coffee tree in Cau Dat or Dak Lak, and book partner farm visits & cupping sessions.',
  },
  '/the-thanh-vien': {
    titleVi: 'Phát Hành Thẻ Thành Viên ROAR Club Điện Tử (Tích Điểm Đến 2.0x) | ROAR COFFEE®',
    titleEn: 'Issue Digital ROAR Club Membership Card (Up to 2.0x Points) | ROAR COFFEE®',
    descVi:
      'Kích hoạt Thẻ Thành Viên ROAR Club miễn phí kèm mã QR tích điểm 1.0x–2.0x, lưu ảnh PNG về điện thoại và mở khóa đặc quyền Silver, Gold, Reserve.',
    descEn:
      'Activate your complimentary QR ROAR Club digital card for 1.0x–2.0x points, PNG wallet export, and Silver, Gold & Reserve privileges.',
  },
  '/the-hang-xom': {
    titleVi: 'Phát Hành Thẻ Hàng Xóm ROAR — Giảm 12% Nội Khu & Freeship 0₫ | ROAR COFFEE®',
    titleEn: 'ROAR Neighbor Pass — 12% Local Perks & Zero-Fee Delivery | ROAR COFFEE®',
    descVi:
      'Đặc quyền dành riêng cho cư dân & văn phòng lân cận ROAR COFFEE: giảm 12% nội khu, freeship 0₫, tặng ly thử hàng tháng và ưu tiên Cupping sáng Thứ 7.',
    descEn:
      'Exclusive local resident & office perks: 12% local discount, 0 VND delivery, monthly tasting cup, and Saturday morning cupping priority.',
  },
  '/trang-trai-roar': {
    titleVi: 'Trang Trại ROAR & Cộng Đồng Thành Viên — Đồng Hành Cây Cà Phê Tây Nguyên | ROAR COFFEE®',
    titleEn: 'ROAR Highland Farm & Member Community — Coffee Tree Companion | ROAR COFFEE®',
    descVi:
      'Khám phá 3 vùng nguyên liệu Cầu Đất, Đắk Lắk, Măng Đen, vòng đời 4 mùa cây cà phê, ghi danh đồng hành cây giáo dục và đăng ký tour nông trại đối tác.',
    descEn:
      'Explore Cau Dat, Dak Lak & Mang Den partner plots, the 4-season coffee lifecycle, educational tree companionship, and curated farm tours.',
  },
  '/journal': {
    titleVi: 'Tạp Chí Cà Phê & Kiến Thức Rang Xay | ROAR COFFEE®',
    titleEn: 'ROAR Coffee Journal & Sourcing Dispatches | ROAR COFFEE®',
    descVi:
      'Bài viết chuyên sâu về văn hóa cà phê Việt Nam, phân tích Robusta vs Arabica, kỹ thuật rang và xu hướng F&B.',
    descEn:
      'Editorial dispatches on Vietnamese coffee culture, Robusta & Arabica sensory profiles, roasting craft and F&B insights.',
  },
  '/ban-tin-thi-truong': {
    titleVi: 'Bản Tin Thị Trường Cà Phê & ROAR Journey | ROAR COFFEE®',
    titleEn: 'Coffee Market Bulletin & ROAR Journey | ROAR COFFEE®',
    descVi:
      'Tổng hợp bản tin thị trường cà phê trong nước & quốc tế, phân tích mùa vụ Tây Nguyên và nhật ký ROAR Journey từ tòa soạn ROAR COFFEE®.',
    descEn:
      'Curated Vietnam & global coffee market dispatches, Central Highlands harvest notes, and ROAR Journey stories from ROAR COFFEE®.',
  },
  '/promotions': {
    titleVi: 'Ưu Đãi & Mã Giảm Giá Thành Viên ROAR CLUB | ROAR COFFEE®',
    titleEn: 'Promotions & ROAR CLUB Member Vouchers | ROAR COFFEE®',
    descVi:
      'Tổng hợp mã giảm giá, freeship, quà tặng thành viên và ưu đãi nạp Ví ROAR mới nhất.',
    descEn:
      'Active promo codes, free shipping milestones, welcome perks and ROAR Wallet bonus offers.',
  },
  '/play': {
    titleVi: 'ROAR Play & Win — Mini-Game Săn Quà Cà Phê & Voucher | ROAR COFFEE®',
    titleEn: 'ROAR Play & Win — Interactive Coffee Games & Real Gifts | ROAR COFFEE®',
    descVi:
      'Chơi 7 mini-game tương tác Vòng Quay, Lắc Điện Thoại, Xin Xăm Cà Phê, Đoán Gu, Lật Thẻ, Thu Hoạch Cao Nguyên và Rương Bí Ẩn để nhận điểm ROAR, voucher và quà tặng cà phê thật.',
    descEn:
      'Play 7 interactive coffee mini-games including Lucky Wheel, Shake & Win, Fortune Stick, Flavour Quiz, Memory Match, Highland Harvest and Mystery Chests to win points, vouchers and real coffee gifts.',
  },
  '/games': {
    titleVi: 'ROAR Play & Win — Mini-Game Săn Quà Cà Phê & Voucher | ROAR COFFEE®',
    titleEn: 'ROAR Play & Win — Interactive Coffee Games & Real Gifts | ROAR COFFEE®',
    descVi:
      'Chơi 7 mini-game tương tác tại ROAR COFFEE để nhận điểm ROAR, mã giảm giá và sản phẩm cà phê tặng kèm.',
    descEn:
      'Play 7 interactive ROAR COFFEE mini-games to earn points, vouchers and physical coffee gift prizes.',
  },
  '/roar-play': {
    titleVi: 'ROAR Play & Win — Mini-Game Săn Quà Cà Phê & Voucher | ROAR COFFEE®',
    titleEn: 'ROAR Play & Win — Interactive Coffee Games & Real Gifts | ROAR COFFEE®',
    descVi:
      'Chơi 7 mini-game tương tác tại ROAR COFFEE để nhận điểm ROAR, mã giảm giá và sản phẩm cà phê tặng kèm.',
    descEn:
      'Play 7 interactive ROAR COFFEE mini-games to earn points, vouchers and physical coffee gift prizes.',
  },
  '/partners': {
    titleVi: 'Đối Tác Bán Sỉ & HORECA (Quán, Khách Sạn, Văn Phòng) | ROAR COFFEE®',
    titleEn: 'Wholesale & HORECA Coffee Partner Program | ROAR COFFEE®',
    descVi:
      'Cung ứng cà phê hạt rang giá sỉ 5 nấc sản lượng, rang gia công theo gu quán và đào tạo barista cho đối tác HORECA.',
    descEn:
      'Commercial wholesale supply, 5-tier roasted bean pricing, custom profile roasting and barista support for HORECA.',
  },
  '/b2b': {
    titleVi: 'Cổng Thương Mại B2B & Đối Tác Sỉ | ROAR COFFEE®',
    titleEn: 'B2B Commercial Supply & Wholesale Portal | ROAR COFFEE®',
    descVi:
      'Giải pháp cung ứng cà phê hạt rang và nhân xanh B2B toàn quốc với hợp đồng dài hạn và báo giá theo sản lượng.',
    descEn:
      'Nationwide B2B coffee supply for cafes, distributors and corporate buyers with volume contract pricing.',
  },
  '/bao-gia-si': {
    titleVi: 'Bảng Giá Sỉ Cà Phê Hạt Rang Mộc Cho Quán & Máy Tính Lợi Nhuận | ROAR COFFEE®',
    titleEn: 'Wholesale Roasted Bean Price List & Café Profit Calculator | ROAR COFFEE®',
    descVi:
      'Xem ngay bảng giá sỉ hạt rang mộc 5 bậc từ 1kg đến ≥100kg cho quán Espresso & Pha Phin, tính cost/ly, xuất báo giá Zalo 1 chạm & nhận bộ 3 mẫu thử.',
    descEn:
      'Live 5-tier factory wholesale pricing (1kg to 100kg+) for cafés and HORECA, live cup-cost profit simulator, 1-click Zalo quote & 3-lot sample kit.',
  },
  '/bang-gia-si': {
    titleVi: 'Bảng Giá Sỉ Cà Phê Hạt Rang Mộc Cho Quán & Máy Tính Lợi Nhuận | ROAR COFFEE®',
    titleEn: 'Wholesale Roasted Bean Price List & Café Profit Calculator | ROAR COFFEE®',
    descVi:
      'Xem ngay bảng giá sỉ hạt rang mộc 5 bậc từ 1kg đến ≥100kg cho quán Espresso & Pha Phin, tính cost/ly, xuất báo giá Zalo 1 chạm & nhận bộ 3 mẫu thử.',
    descEn:
      'Live 5-tier factory wholesale pricing (1kg to 100kg+) for cafés and HORECA, live cup-cost profit simulator, 1-click Zalo quote & 3-lot sample kit.',
  },
  '/dung-thu-99k': {
    titleVi: 'Gói Dùng Thử Cà Phê Rang Mộc 99K · Rang Mới 48H Không Tẩm | ROAR COFFEE®',
    titleEn: '99K First-Time Pure-Roasted Coffee Trial Pack · Fresh 48H | ROAR COFFEE®',
    descVi:
      'Trải nghiệm cà phê rang mộc 100% lần đầu chỉ từ 99K (~5.500₫/ly): chọn gói 250g, Combo 2 Gu 179K hoặc Phin Giấy 10 gói 119K. Chọn gu & cỡ xay 3 bước, áp mã giảm ngay.',
    descEn:
      'Try 100% pure-roasted Vietnamese coffee from 99K VND (~5.5K/cup): 250g Single-Origin, 2-Profile Duo 179K, or 10-Sachet Drip Box 119K. 3-step picker with instant voucher.',
  },
  '/combo-dung-thu': {
    titleVi: 'Combo Dùng Thử Cà Phê Rang Mộc 99K – 179K · Chọn Gu & Cỡ Xay | ROAR COFFEE®',
    titleEn: '99K–179K Pure-Roasted Coffee Trial Combos · Custom Grind | ROAR COFFEE®',
    descVi:
      'Combo dùng thử cà phê rang mộc lần đầu chỉ từ 99K: Robusta Đắk Lắk đậm gu, Arabica Cầu Đất 1.500m thanh thoát hoặc Phin Giấy văn phòng 90 giây. Rang mới 48h, hoàn tiền nếu không hợp gu.',
    descEn:
      'First-time pure-roasted coffee tasting packs from 99K VND: Dak Lak Robusta, Cau Dat 1,500m Arabica, or 90-second Drip Bags roasted fresh within 48 hours.',
  },
  '/mau-thu-quan-cafe': {
    titleVi: 'Nhận Bộ Mẫu Thử Quán Café & Báo Giá Sỉ Hạt Rang (PDF) | ROAR COFFEE®',
    titleEn: 'Free Café Coffee Sample Kit & Instant Wholesale Quote (PDF) | ROAR COFFEE®',
    descVi:
      'Chọn mô hình quán và sản lượng mỗi ngày để nhận bộ 3 mẫu thử 200g rang mới 48h kèm giá vốn trên từng ly và bảng báo giá sỉ PDF chính thức.',
    descEn:
      'Choose your café model and daily volume for a freshly roasted 3×200g sample kit, cost-per-cup breakdown, and printable wholesale PDF quotation.',
  },
  '/ai-barista-lens': {
    titleVi: 'ROAR AI Barista Lens — Soi Hạt Rang, Crema Espresso & Cỡ Xay Bằng AI | ROAR COFFEE®',
    titleEn: 'ROAR AI Barista Lens — AI Espresso Crema, Roast & Grind Analyzer | ROAR COFFEE®',
    descVi:
      'Tải ảnh lớp crema Espresso, hạt cà phê rang hoặc bột xay để AI Barista phân tích độ chiết xuất, gợi ý 3 bước chỉnh máy pha và chọn dòng hạt ROAR phù hợp.',
    descEn:
      'Upload a photo of espresso crema, roasted beans, or coffee grounds for instant AI extraction scoring, 3-step dial-in advice, and ROAR bean recommendations.',
  },
  '/3d-studio': {
    titleVi: 'Studio 3D 360° — Xoay Bao Bì Hạt Rang & Hộp Quà Doanh Nghiệp | ROAR COFFEE®',
    titleEn: '360° 3D Packaging & Luxury Gift Box Studio | ROAR COFFEE®',
    descVi:
      'Xoay 360° mô hình túi cà phê van 1 chiều và hộp quà nam châm Signature Reserve với 4 phiên bản chất liệu Lục Bảo, Đen Huyền, Kraft và Vàng Champagne.',
    descEn:
      'Interactive 360° 3D showcase of ROAR one-way valve coffee pouches and magnetic collector gift boxes across four finishes.',
  },
  '/chuoi-quan-chi-nhanh': {
    titleVi: 'Cổng Đặt Hàng Chuỗi Quán & Đa Chi Nhánh B2B | ROAR COFFEE®',
    titleEn: 'Multi-Branch Café Chain Ordering Portal & Ledger | ROAR COFFEE®',
    descVi:
      'Quản lý danh sách chi nhánh quán cà phê, đặt đơn cấp bù (PO) tự động tính giá sỉ 5 bậc theo sản lượng kg và theo dõi sổ tổng hợp chuỗi quán.',
    descEn:
      'Register café chain branches, submit restock POs with automatic 5-tier wholesale kg pricing, and track a consolidated multi-store ledger.',
  },
  '/so-sanh-ca-phe': {
    titleVi: 'So Sánh Hương Vị Cà Phê & Giá Vốn Mỗi Ly (Radar 5 Trục) | ROAR COFFEE®',
    titleEn: 'Side-by-Side Coffee Sensory Radar & Cost-per-Cup Matrix | ROAR COFFEE®',
    descVi:
      'So sánh trực quan tối đa 3 dòng cà phê ROAR trên biểu đồ Radar 5 trục hương vị, tính giá vốn thực tế từng ly Phin, Espresso, Pour-Over & biên lợi nhuận quán.',
    descEn:
      'Compare up to 3 ROAR coffees on a 5-axis sensory radar with real cost-per-cup math for Phin, Espresso, Pour-Over, and café gross margin.',
  },
  '/roar-cafe-chain': {
    titleVi: 'Quản Lý Chuỗi Cửa Hàng ROAR Café · Kho BOM & Đặt Hàng Về Công Ty | ROAR COFFEE®',
    titleEn: 'ROAR Café Chain Management · BOM Inventory & HQ Supply Ordering | ROAR COFFEE®',
    descVi:
      'Hệ thống quản lý chuỗi quán café, xe cà phê mang đi và kiosk ROAR: tự động quy đổi công thức BOM trừ tồn nguyên vật liệu khi bán hàng và đặt đơn quy đổi về Admin công ty.',
    descEn:
      'Manage ROAR Café shops, coffee carts, and kiosks with automated BOM stock deduction on sales and converted HQ supply ordering.',
  },
  '/lich-rang-tuan': {
    titleVi: 'Lịch Rang Tuần Này & Đặt Trước Mẻ Rang Mới (Giao Trong 24h) | ROAR COFFEE®',
    titleEn: 'Weekly Roastery Calendar & Fresh-off-Roaster Pre-Order | ROAR COFFEE®',
    descVi:
      'Xem lịch rang dự kiến từng ngày trong tuần và khóa khối lượng hạt mới rang đóng gói túi van 1 chiều giao trong 24 giờ sau khi hạ mẻ.',
    descEn:
      'View weekly roast schedules and reserve freshly roasted batches sealed in one-way valve bags and dispatched within 24 hours.',
  },
  '/xuat-khau-fob-cif': {
    titleVi: 'Máy Tính Xuất Khẩu Nhân Xanh FOB / CIF & Đóng Container 20ft/40ft | ROAR COFFEE®',
    titleEn: 'Vietnam Green Coffee Export FOB / CIF & Container Calculator | ROAR COFFEE®',
    descVi:
      'Tính trọng lượng đóng container 20ft/40ft, bao 60kg/GrainPro, phí cảng Cát Lái/Hải Phòng, cước tàu biển CIF và in Proforma Invoice (USD) cho 27 mã nhân xanh.',
    descEn:
      'Calculate 20ft/40ft FCL container loads, GrainPro packaging, Cat Lai/Hai Phong FOB & CIF costs, and print an English Proforma Invoice.',
  },
  '/the-qua-tang': {
    titleVi: 'Thẻ Quà Tặng Điện Tử ROAR e-Gift Card — Mã Đổi Trực Tiếp | ROAR COFFEE®',
    titleEn: 'ROAR Digital e-Gift Card Studio — Instant Checkout Redemption | ROAR COFFEE®',
    descVi:
      'Phát hành thẻ quà tặng điện tử ROAR COFFEE theo mệnh giá 200k – 2 triệu đồng, tùy biến thiệp chúc mừng và đổi trực tiếp mã ROAR-GC tại trang Thanh toán.',
    descEn:
      'Issue customizable ROAR digital e-Gift Cards redeemable directly at checkout with real-time remaining balance lookup.',
  },
  '/nhuong-quyen-roar-cafe': {
    titleVi: 'Nhượng Quyền ROAR Café (Xe / Kiosk / Quán) & Tính Hoàn Vốn ROI | ROAR COFFEE®',
    titleEn: 'ROAR Café Franchise Models & Interactive ROI Payback Calculator | ROAR COFFEE®',
    descVi:
      'Khám phá 3 gói nhượng quyền ROAR Café (Xe 39tr, Kiosk 95tr, Quán Standard 280tr), dự toán lợi nhuận & số tháng hoàn vốn ROI, gửi hồ sơ khảo sát mặt bằng.',
    descEn:
      'Explore 3 standardized ROAR Café franchise packages with an interactive ROI & payback calculator and direct site survey application.',
  },
  '/ca-phe-van-phong-su-kien': {
    titleVi: 'Cà Phê Văn Phòng Hàng Tháng & Tiệc Hội Nghị Coffee Break B2B | ROAR COFFEE®',
    titleEn: 'Corporate Office Pantry Coffee & Event Coffee Break Estimator | ROAR COFFEE®',
    descVi:
      'Dự toán gói cà phê văn phòng định kỳ (tài trợ máy pha từ 15kg/tháng) và tiệc hội nghị Coffee Break 30–1.000 khách, xuất báo giá PDF chuẩn hóa đơn VAT.',
    descEn:
      'Calculate monthly office coffee pantry subscriptions and conference coffee break catering with instant printable B2B VAT quotations.',
  },
  '/dong-ho-pha-che': {
    titleVi: 'Đồng Hồ Pha Chế Cà Phê Có Giọng Đọc Hướng Dẫn (Phin, V60, Espresso) | ROAR COFFEE®',
    titleEn: 'Interactive Guided Coffee Brew Timer with Studio Voice Cues | ROAR COFFEE®',
    descVi:
      'Đồng hồ pha chế tương tác cho Phin truyền thống, V60 Pour-Over, Espresso và Cold Brew — tự tính gam nước theo tỷ lệ, phát chuông báo và đọc hướng dẫn Studio.',
    descEn:
      'Interactive coffee brew timer for Vietnamese Phin, V60, Espresso, and Cold Brew with dynamic pour weights and optional Studio voice guidance.',
  },
  '/bao-tri-thiet-bi': {
    titleVi: 'Hộ Chiếu Bảo Trì Thiết Bị QR & Gọi Kỹ Thuật Viên Máy Pha | ROAR COFFEE®',
    titleEn: 'Espresso Machine QR Maintenance Passport & 1-Tap Technician Dispatch | ROAR COFFEE®',
    descVi:
      'Quét mã QR dán trên thân máy pha cà phê để xem lịch sử tẩy cặn, thay gioăng, hạn bảo trì định kỳ và gọi kỹ thuật viên ROAR chỉ với 1 chạm.',
    descEn:
      'Scan machine QR labels to inspect descaling & maintenance history, next service dates, and dispatch ROAR technicians in one tap.',
  },
  '/truy-xuat-me-rang': {
    titleVi: 'Truy Xuất Mẻ Rang & Đường Cong Nhiệt Lô Cà Phê | ROAR COFFEE®',
    titleEn: 'Roast Batch Traceability & Peak Freshness Window | ROAR COFFEE®',
    descVi:
      'Tra cứu minh bạch ngày rang, hồ sơ nhiệt RoR, điểm thử nếm SCA và khung ngày ngon nhất cho từng lô cà phê ROAR COFFEE®.',
    descEn:
      'Inspect roast date, RoR curve, SCA cupping notes, and optimal peak flavor window for every ROAR COFFEE® batch.',
  },
  '/oem-export': {
    titleVi: 'Gia Công OEM, Nhãn Riêng (Private Label) & Xuất Khẩu | ROAR COFFEE®',
    titleEn: 'OEM Roasting, Private Label & Coffee Export | ROAR COFFEE®',
    descVi:
      'Dịch vụ gia công rang xay OEM, đóng gói nhãn riêng và xuất khẩu cà phê Việt Nam theo điều kiện EXW / FOB / CIF.',
    descEn:
      'End-to-end OEM coffee roasting, private label packaging and international export under EXW, FOB and CIF terms.',
  },
  '/gia-thi-truong': {
    titleVi: 'Giá Cà Phê Và Hồ Tiêu — Giá Thị Trường | ROAR COFFEE®',
    titleEn: 'Coffee & Pepper Market Prices | ROAR COFFEE®',
    descVi:
      'Theo dõi giá cà phê kỳ hạn Robusta London, Arabica New York, B3 Brazil, giá cà phê Việt Nam, nội địa Brazil, hồ tiêu thế giới và tham khảo xuất khẩu.',
    descEn:
      'Reference market prices for Robusta London, Arabica New York, B3 Brazil futures, Vietnam domestic coffee, Brazil domestic coffee, world pepper, and export reference.',
  },
  '/market-prices': {
    titleVi: 'Giá Cà Phê Và Hồ Tiêu — Giá Thị Trường | ROAR COFFEE®',
    titleEn: 'Coffee & Pepper Market Prices | ROAR COFFEE®',
    descVi:
      'Theo dõi giá cà phê kỳ hạn Robusta London, Arabica New York, B3 Brazil, giá cà phê Việt Nam, nội địa Brazil, hồ tiêu thế giới và tham khảo xuất khẩu.',
    descEn:
      'Reference market prices for Robusta London, Arabica New York, B3 Brazil futures, Vietnam domestic coffee, Brazil domestic coffee, world pepper, and export reference.',
  },
  '/contact': {
    titleVi: 'Liên Hệ Tư Vấn Bán Lẻ & B2B | ROAR COFFEE®',
    titleEn: 'Contact Retail Support & B2B Desk | ROAR COFFEE®',
    descVi:
      'Liên hệ ROAR COFFEE để được tư vấn chọn vị cà phê, báo giá sỉ HORECA, yêu cầu mẫu nhân xanh hoặc hợp tác OEM.',
    descEn:
      'Reach ROAR COFFEE retail care, B2B wholesale desk, green bean sample fulfillment or OEM export specialists.',
  },
  '/orders/track': {
    titleVi: 'Tra Cứu Đơn Hàng & Tiến Độ Vận Chuyển | ROAR COFFEE®',
    titleEn: 'Track Order & Real-Time Shipping ETA | ROAR COFFEE®',
    descVi:
      'Kiểm tra trạng thái giao hàng thời gian thực, ngày nhận dự kiến, mã QR thanh toán và in hóa đơn đơn hàng ROAR COFFEE.',
    descEn:
      'Check live shipping progress, estimated arrival dates, payment QR codes and printable invoices for your ROAR orders.',
  },
  '/track-order': {
    titleVi: 'Tra Cứu Đơn Hàng & Tiến Độ Vận Chuyển | ROAR COFFEE®',
    titleEn: 'Track Order & Real-Time Shipping ETA | ROAR COFFEE®',
    descVi:
      'Kiểm tra trạng thái giao hàng thời gian thực, ngày nhận dự kiến, mã QR thanh toán và in hóa đơn đơn hàng ROAR COFFEE.',
    descEn:
      'Check live shipping progress, estimated arrival dates, payment QR codes and printable invoices for your ROAR orders.',
  },
  '/privacy': {
    titleVi: 'Chính Sách Bảo Mật Thông Tin Khách Hàng | ROAR COFFEE®',
    titleEn: 'Privacy Policy & Data Protection | ROAR COFFEE®',
    descVi:
      'Quy định thu thập, lưu trữ, bảo mật dữ liệu thành viên, lịch sử đơn hàng và quyền kiểm soát thông tin tại ROAR COFFEE.',
    descEn:
      'How ROAR COFFEE collects, safeguards and manages member profile data, orders and privacy preferences.',
  },
  '/terms': {
    titleVi: 'Điều Khoản Sử Dụng & Quy Định Thương Mại | ROAR COFFEE®',
    titleEn: 'Terms & Conditions of Sale & B2B Trade | ROAR COFFEE®',
    descVi:
      'Điều khoản giao dịch bán lẻ, quy định sử dụng E-Voucher, Ví thành viên ROAR và điều kiện thương mại B2B.',
    descEn:
      'Commercial terms covering retail orders, ROAR Wallet, E-Vouchers, loyalty points and B2B green coffee contracts.',
  },
  '/shipping': {
    titleVi: 'Chính Sách Vận Chuyển, Freeship & Đổi Trả | ROAR COFFEE®',
    titleEn: 'Shipping Rates, Free Delivery & Returns Policy | ROAR COFFEE®',
    descVi:
      'Thông tin phí giao hàng toàn quốc, miễn phí vận chuyển từ 500.000đ, thời gian nhận hàng và quy trình đổi trả 7 ngày.',
    descEn:
      'Nationwide shipping timelines, 500k VND free-shipping threshold, 7-day return eligibility and B2B freight terms.',
  },
  '/cart': {
    titleVi: 'Giỏ Hàng | ROAR COFFEE®',
    titleEn: 'Shopping Cart | ROAR COFFEE®',
    descVi: 'Xem lại sản phẩm cà phê trong giỏ hàng của bạn tại ROAR COFFEE.',
    descEn: 'Review your selected coffee products in your ROAR COFFEE shopping cart.',
    noIndex: true,
  },
  '/checkout': {
    titleVi: 'Thanh Toán Đơn Hàng | ROAR COFFEE®',
    titleEn: 'Checkout | ROAR COFFEE®',
    descVi: 'Hoàn tất đơn hàng ROAR COFFEE qua VietQR, Ví ROAR, điểm thưởng hoặc COD.',
    descEn: 'Complete your ROAR COFFEE order via VietQR, ROAR Wallet, reward points or COD.',
    noIndex: true,
  },
  '/account': {
    titleVi: 'Tài Khoản & Ví Thành Viên ROAR CLUB | ROAR COFFEE®',
    titleEn: 'ROAR CLUB Member Portal & Wallet | ROAR COFFEE®',
    descVi: 'Quản lý hạng thành viên, Ví ROAR, điểm thưởng, lịch sử đơn hàng và E-Voucher.',
    descEn: 'Manage your ROAR CLUB tier, member wallet, loyalty points, order history and gift vouchers.',
    noIndex: true,
  },
  '/hop-gu-ca-phe': {
    titleVi: 'So Độ Hợp Gu Cà Phê 2 Người · Xuất Thẻ Đôi 9:16 | ROAR COFFEE®',
    titleEn: 'Two-Person Coffee Compatibility Match & 9:16 Card | ROAR COFFEE®',
    descVi: 'Tạo link mời người yêu, bạn thân hoặc đồng nghiệp chấm % hợp gu cà phê và xuất Thẻ Đôi 9:16 đăng Story.',
    descEn: 'Invite a friend or partner to calculate your coffee compatibility score and download a 9:16 couple story card.',
  },
  '/coffee-match': {
    titleVi: 'So Độ Hợp Gu Cà Phê 2 Người · Xuất Thẻ Đôi 9:16 | ROAR COFFEE®',
    titleEn: 'Two-Person Coffee Compatibility Match & 9:16 Card | ROAR COFFEE®',
    descVi: 'Tạo link mời người yêu, bạn thân hoặc đồng nghiệp chấm % hợp gu cà phê và xuất Thẻ Đôi 9:16 đăng Story.',
    descEn: 'Invite a friend or partner to calculate your coffee compatibility score and download a 9:16 couple story card.',
  },
  '/dai-chien-bo-lac': {
    titleVi: 'Đại Chiến 8 Bộ Lạc Linh Vật ROAR (Hổ, Sư Tử, Rồng...) | ROAR COFFEE®',
    titleEn: 'Battle of the 8 ROAR Mascot Clans | ROAR COFFEE®',
    descVi: 'Gia nhập Bộ Lạc Linh Vật theo gu cà phê, tiếp sức mỗi ngày, tuyển đồng đội và mở khóa ưu đãi vô địch tuần.',
    descEn: 'Join one of 8 ROAR Mascot Clans, rally daily points, recruit teammates and unlock champion perks.',
  },
  '/clan-war': {
    titleVi: 'Đại Chiến 8 Bộ Lạc Linh Vật ROAR | ROAR COFFEE®',
    titleEn: 'Battle of the 8 ROAR Mascot Clans | ROAR COFFEE®',
    descVi: 'Gia nhập Bộ Lạc Linh Vật theo gu cà phê, tiếp sức mỗi ngày và đua Top 8 tuần.',
    descEn: 'Join one of 8 ROAR Mascot Clans, rally daily points and compete weekly.',
  },
  '/ca-phe-treo': {
    titleVi: 'Bức Tường Cà Phê Treo · Gửi Ly Năng Lượng Cho Người Lạ | ROAR COFFEE®',
    titleEn: 'Suspended Coffee Wall · Pay Kindness Forward | ROAR COFFEE®',
    descVi: 'Treo 1 ly cà phê kèm lời nhắn động lực hoặc nhận ly cà phê treo từ cộng đồng yêu cà phê ROAR.',
    descEn: 'Hang an encouraging suspended coffee note or claim a warm cup and story card from the ROAR community.',
  },
  '/suspended-coffee': {
    titleVi: 'Bức Tường Cà Phê Treo | ROAR COFFEE®',
    titleEn: 'Suspended Coffee Wall | ROAR COFFEE®',
    descVi: 'Treo 1 ly cà phê kèm lời nhắn động lực hoặc nhận ly cà phê treo từ cộng đồng ROAR.',
    descEn: 'Hang an encouraging suspended coffee note or claim a warm cup from the ROAR community.',
  },
  '/thu-thach-7-ngay': {
    titleVi: 'Thử Thách 7 Ngày Uống Cà Phê Chuẩn Gu & Chứng Nhận 9:16 | ROAR COFFEE®',
    titleEn: '7-Day Specialty Coffee Habit Challenge & Certificate | ROAR COFFEE®',
    descVi: 'Hoàn thành 7 nghi thức thưởng thức cà phê rang mộc mỗi ngày, nhận 200 ROAR Bean và tải Chứng Nhận 9:16.',
    descEn: 'Complete 7 daily specialty tasting rituals, earn 200 ROAR Beans and unlock your 9:16 Connoisseur Certificate.',
  },
  '/7-day-challenge': {
    titleVi: 'Thử Thách 7 Ngày Uống Cà Phê Chuẩn Gu | ROAR COFFEE®',
    titleEn: '7-Day Specialty Coffee Habit Challenge | ROAR COFFEE®',
    descVi: 'Hoàn thành 7 nghi thức thưởng thức cà phê rang mộc mỗi ngày và tải Chứng Nhận 9:16.',
    descEn: 'Complete 7 daily specialty tasting rituals and unlock your 9:16 Certificate.',
  },
  '/phong-thu-nem': {
    titleVi: 'Phòng Thử Nếm Cộng Đồng & Biểu Đồ Radar Hương Vị | ROAR COFFEE®',
    titleEn: 'Community Cupping Room & Live Flavor Radar | ROAR COFFEE®',
    descVi: 'So sánh biểu đồ cảm quan Roaster với điểm đánh giá thực tế từ cộng đồng ROAR trên 5 trục hương vị.',
    descEn: 'Compare Roaster sensory baselines with real community ratings across 5 coffee flavor axes.',
  },
  '/cupping-room': {
    titleVi: 'Phòng Thử Nếm Cộng Đồng | ROAR COFFEE®',
    titleEn: 'Community Cupping Room & Flavor Radar | ROAR COFFEE®',
    descVi: 'So sánh biểu đồ cảm quan Roaster với điểm đánh giá thực tế từ cộng đồng ROAR.',
    descEn: 'Compare Roaster sensory baselines with real community ratings.',
  },
  '/tu-phoi-tron': {
    titleVi: 'Xưởng Tự Phối Trộn Gu Cà Phê & In Nhãn Riêng | ROAR Coffee Lab',
    titleEn: 'Custom Coffee Blend Studio & Private Label | ROAR Coffee Lab',
    descVi: 'Tự chọn tỷ lệ Robusta, Arabica Cầu Đất, Culi, mức rang và in tên cá nhân lên bao bì ROAR.',
    descEn: 'Craft your personal Robusta, Arabica & Culi ratio with custom label engraving.',
  },
  '/custom-blend': {
    titleVi: 'Xưởng Tự Phối Trộn Gu Cà Phê | ROAR Coffee Lab',
    titleEn: 'Custom Coffee Blend Studio | ROAR Coffee Lab',
    descVi: 'Tự chọn tỷ lệ hạt và in nhãn cá nhân hóa tại ROAR Coffee Lab.',
    descEn: 'Design your bespoke origin blend and custom bag label.',
  },
  '/bac-si-pha-che': {
    titleVi: 'Bác Sĩ Pha Chế · Chẩn Đoán & Chỉnh Vị Cà Phê 1 Chạm | ROAR Coffee Lab',
    titleEn: 'Barista Brew Troubleshooter | ROAR Coffee Lab',
    descVi: 'Cà phê bị quá đắng, quá chua, loãng hay phin nghẹt? Nhận ngay 3 bước khắc phục chuẩn Barista.',
    descEn: 'Coffee too bitter, sour, weak or clogged? Get instant 3-step Barista dial-in fixes.',
  },
  '/barista-doctor': {
    titleVi: 'Bác Sĩ Pha Chế 1 Chạm | ROAR Coffee Lab',
    titleEn: 'Barista Brew Troubleshooter | ROAR Coffee Lab',
    descVi: 'Chẩn đoán lỗi chiết xuất Phin, Espresso, V60 ngay lập tức.',
    descEn: 'Instant dial-in troubleshooting for Phin, Espresso and Pour-Over.',
  },
  '/lich-caffeine': {
    titleVi: 'Lịch Uống Caffeine & Tối Ưu Giấc Ngủ | ROAR Coffee Lab',
    titleEn: 'Caffeine & Sleep Half-Life Planner | ROAR Coffee Lab',
    descVi: 'Tính toán thời điểm uống cà phê tỉnh táo nhất trong ngày mà vẫn ngủ ngon ban đêm.',
    descEn: 'Calculate your peak focus coffee window and caffeine cutoff time for deep sleep.',
  },
  '/caffeine-planner': {
    titleVi: 'Lịch Uống Caffeine & Giấc Ngủ | ROAR Coffee Lab',
    titleEn: 'Caffeine & Sleep Planner | ROAR Coffee Lab',
    descVi: 'Tối ưu lịch uống cà phê theo nhịp sinh học và giờ đi ngủ.',
    descEn: 'Optimize your daily coffee timing around your sleep schedule.',
  },
  '/binh-chon-gu': {
    titleVi: 'Bình Chọn Gu Cà Phê Mỗi Ngày | ROAR COFFEE®',
    titleEn: 'Daily Coffee Taste Poll | ROAR COFFEE®',
    descVi: 'Tham gia bình chọn kèo gu cà phê mỗi ngày cùng cộng đồng ROAR và nhận +15 ROAR Bean.',
    descEn: 'Vote in today’s ROAR coffee matchup and earn +15 ROAR Beans.',
  },
  '/the-gu-story': {
    titleVi: 'Tạo Thẻ Gu Cà Phê Story 9:16 Độc Quyền | ROAR COFFEE®',
    titleEn: '9:16 Coffee Identity Story Card Generator | ROAR COFFEE®',
    descVi: 'Xuất ảnh Story 9:16 chân dung Gu Cà Phê với 8 Linh Vật ROAR sắc nét 1080px.',
    descEn: 'Generate crisp 1080px 9:16 coffee personality story cards across 8 ROAR archetypes.',
  },
  '/phong-rang-ao': {
    titleVi: 'Phòng Rang Ảo Tương Tác (Virtual Roast Lab) | ROAR COFFEE®',
    titleEn: 'Interactive Virtual Coffee Roast Lab | ROAR COFFEE®',
    descVi: 'Trải nghiệm mô phỏng nhiệt độ rang mộc, đường cong First Crack và hương vị cà phê ROAR.',
    descEn: 'Simulate coffee roast curves, first crack timing, and flavor transformation in the ROAR Roast Lab.',
  },
  '/roast-lab': {
    titleVi: 'Phòng Rang Ảo Tương Tác | ROAR COFFEE®',
    titleEn: 'Interactive Virtual Coffee Roast Lab | ROAR COFFEE®',
    descVi: 'Mô phỏng nhiệt độ rang mộc và lựa chọn hồ sơ rang phù hợp gu thưởng thức.',
    descEn: 'Simulate coffee roast curves and match your ideal roast profile.',
  },
  '/hom-nay-uong-gi': {
    titleVi: 'Hôm Nay Uống Gì? — Gợi Ý Gu Cà Phê Theo Tâm Trạng | ROAR COFFEE®',
    titleEn: 'What Should I Drink Today? — Mood Coffee Pairing | ROAR COFFEE®',
    descVi: 'Chọn tâm trạng, thời tiết và khung giờ để ROAR gợi ý tách cà phê hợp gu nhất hôm nay.',
    descEn: 'Pick your mood, weather, and schedule to get an instant ROAR coffee pairing.',
  },
  '/mood-picker': {
    titleVi: 'Hôm Nay Uống Gì? | ROAR COFFEE®',
    titleEn: 'Mood Coffee Pairing Picker | ROAR COFFEE®',
    descVi: 'Gợi ý món cà phê ROAR phù hợp với tâm trạng và năng lượng trong ngày.',
    descEn: 'Find your ideal ROAR coffee match based on your current mood.',
  },
  '/ghep-cap-ca-phe-hat': {
    titleVi: 'Trạm Ghép Cặp Cà Phê × Hạt Dinh Dưỡng & Cacao (-10%) | ROAR Coffee Lab',
    titleEn: 'Coffee × Highland Nuts & Cacao Pairing Lab (-10%) | ROAR Coffee Lab',
    descVi: 'Ghép cặp chuẩn cảm quan & dinh dưỡng giữa cà phê rang mộc và 22 dòng hạt Tây Nguyên kèm chỉ số Caffeine, Kcal, Protein và mã giảm 10% ROARCOMBO10.',
    descEn: 'Pair live ROAR coffees with 22 Central Highlands nuts & cacao SKUs with Caffeine, Kcal, Protein metrics and 10% off ROARCOMBO10 combos.',
  },
  '/coffee-pairing': {
    titleVi: 'Ghép Cặp Cà Phê × Hạt Dinh Dưỡng | ROAR Coffee Lab',
    titleEn: 'Coffee × Highland Nuts & Cacao Pairing Lab | ROAR Coffee Lab',
    descVi: 'Gợi ý combo Cà Phê + Hạt Dinh Dưỡng Tây Nguyên theo gu pha và mục tiêu năng lượng.',
    descEn: 'Discover tailored Coffee + Highland Nut pairings with instant 10% combo savings.',
  },
  '/san-me-rang-moi': {
    titleVi: 'Phiên Săn Mẻ Rang Mới (Live Roast Drop -25%) | ROAR COFFEE®',
    titleEn: 'Live Roast Drop — Weekly Fresh Micro-Lots Up To 25% Off | ROAR COFFEE®',
    descVi: 'Gom người chung mẻ rang tươi giới hạn hàng tuần tại xưởng ROAR — đạt mốc 10/25/50 người giảm sâu tới 25%.',
    descEn: 'Join weekly small-batch ROAR fresh-roast drops and unlock group tiers up to 25% off.',
  },
  '/live-roast-drop': {
    titleVi: 'Săn Mẻ Rang Mới Live Roast Drop | ROAR COFFEE®',
    titleEn: 'Live Roast Drop — Weekly Fresh Micro-Lots | ROAR COFFEE®',
    descVi: 'Gom lô rang tươi hàng tuần giới hạn túi kèm đếm ngược và ưu đãi nhóm lên tới -25%.',
    descEn: 'Weekly limited fresh micro-lot group drops with countdown timers and tiered discounts.',
  },
  '/roar-wrapped': {
    titleVi: 'ROAR Wrapped — Tổng Kết Gu Cà Phê Cá Nhân & Poster 9:16 | ROAR COFFEE®',
    titleEn: 'ROAR Wrapped — Personal Coffee Recap & 9:16 Poster | ROAR COFFEE®',
    descVi: 'Xem tổng số ly ROAR/năm, tiền tiết kiệm so với quán ngoài, hệ Linh Vật đại diện và tải Poster 9:16 PNG sắc nét.',
    descEn: 'Review your annual ROAR coffee stats, savings vs cafés, mascot archetype, and download a 1080×1920 9:16 PNG poster.',
  },
  '/tong-ket-gu-ca-phe': {
    titleVi: 'Tổng Kết Gu Cà Phê ROAR Wrapped 9:16 | ROAR COFFEE®',
    titleEn: 'ROAR Wrapped Coffee Recap | ROAR COFFEE®',
    descVi: 'Tạo thẻ tổng kết gu cà phê cá nhân ROAR Wrapped và tải Poster 9:16 khoe lên Story.',
    descEn: 'Generate your personal ROAR Wrapped coffee recap and 9:16 Story PNG.',
  },
  '/lich-nhac-giong-noi': {
    titleVi: 'Lịch Nhắc Pha Cà Phê & Trợ Lý Giọng Nói Thông Minh | ROAR COFFEE®',
    titleEn: 'Smart Coffee Schedule & Voice Reminder Assistant | ROAR COFFEE®',
    descVi: 'Cài lịch nhắc pha cà phê, uống nước và cắt caffeine bằng giọng nói tiếng Việt / tiếng Anh tự động.',
    descEn: 'Automated voice reminders for brewing, hydration, and sleep-safe caffeine curfews.',
  },
  '/voice-reminders': {
    titleVi: 'Lịch Nhắc Giọng Nói Thông Minh | ROAR COFFEE®',
    titleEn: 'Smart Voice Coffee Reminders | ROAR COFFEE®',
    descVi: 'Trợ lý giọng nói nhắc nhở thói quen thưởng thức cà phê khoa học mỗi ngày.',
    descEn: 'Voice assistant for healthy daily coffee and hydration habits.',
  },
  '/rut-gon-link': {
    titleVi: 'Công Cụ Rút Gọn Link Thương Hiệu roarcoffee.vn/s/ | ROAR COFFEE®',
    titleEn: 'Branded Short URL Studio (roarcoffee.vn/s/) | ROAR COFFEE®',
    descVi: 'Tạo đường dẫn rút gọn thương hiệu roarcoffee.vn/s/xxx kèm mã QR và thống kê lượt truy cập.',
    descEn: 'Create custom roarcoffee.vn/s/xxx short links with QR codes and click tracking.',
  },
  '/shorten': {
    titleVi: 'Rút Gọn Link Thương Hiệu | ROAR COFFEE®',
    titleEn: 'Branded Short URL Tool | ROAR COFFEE®',
    descVi: 'Tạo link rút gọn roarcoffee.vn/s/xxx chuyên nghiệp cho chiến dịch và đối tác.',
    descEn: 'Generate branded roarcoffee.vn/s/xxx links for campaigns and partners.',
  },
  '/bao-gia-dien-tu': {
    titleVi: 'Tạo Link Báo Giá & Đề Xuất Ký Xác Nhận Điện Tử (E-Sign) | ROAR COFFEE®',
    titleEn: 'Online E-Sign Proposal & Quote Builder | ROAR COFFEE®',
    descVi: 'Tạo báo giá B2B & quà tặng doanh nghiệp trực tuyến, gửi link cho đối tác ký xác nhận điện tử ngay lập tức.',
    descEn: 'Create itemized B2B and corporate gift proposals with instant online electronic signature links.',
  },
  '/oem-studio': {
    titleVi: 'Studio Thiết Kế Bao Bì OEM / Private Label | ROAR COFFEE®',
    titleEn: 'Private Label Bag & OEM Mockup Studio | ROAR COFFEE®',
    descVi: 'Tự thiết kế túi cà phê mang thương hiệu riêng, tải logo và gắn trực tiếp vào báo giá E-Sign.',
    descEn: 'Design custom Private Label coffee pouches, upload your logo, and attach directly to quotes.',
  },
  '/thiet-ke-bao-bi': {
    titleVi: 'Thiết Kế Bao Bì Cà Phê Thương Hiệu Riêng OEM | ROAR COFFEE®',
    titleEn: 'Private Label Bag Studio | ROAR COFFEE®',
    descVi: 'Công cụ dựng mockup bao bì cà phê 250g/500g/1kg mặt trước & mặt sau cho quán và doanh nghiệp.',
    descEn: 'Interactive front and back coffee pouch mockup studio for cafés and corporate partners.',
  },
  '/chung-thu-coa': {
    titleVi: 'Chứng Thư Chất Lượng Số (Digital COA) & Truy Xuất Lô Rang | ROAR COFFEE®',
    titleEn: 'Digital COA & Roast Batch Traceability | ROAR COFFEE®',
    descVi: 'Tra cứu chứng nhận SCA Cupping, độ ẩm, độ cao vùng trồng và mã QR xác thực từng lô rang ROAR Coffee.',
    descEn: 'Inspect SCA cupping scores, moisture specs, elevation, and QR verification per roast batch.',
  },
  '/coa': {
    titleVi: 'Chứng Thư COA & Truy Xuất Nguồn Gốc | ROAR COFFEE®',
    titleEn: 'Digital COA Certificate Lookup | ROAR COFFEE®',
    descVi: 'Xác thực chất lượng hạt cà phê rang mộc ROAR Coffee theo từng mã lô.',
    descEn: 'Verify ROAR Coffee pure-roasted batch quality certificates online.',
  },
  '/cong-no-b2b': {
    titleVi: 'Cổng Công Nợ, Hạn Mức & Hóa Đơn VAT B2B | ROAR COFFEE®',
    titleEn: 'B2B Credit Limit & VAT E-Invoice Portal | ROAR COFFEE®',
    descVi: 'Quản lý hạn mức công nợ Net 15/30, đối chiếu sổ giao dịch và gửi yêu cầu xuất hóa đơn VAT điện tử.',
    descEn: 'Manage B2B credit lines, reconcile statements, and request compliant VAT e-invoices.',
  },
  '/dat-lich-thu-nem': {
    titleVi: 'Đặt Lịch Thử Nếm Cupping & Tham Quan Xưởng Rang | ROAR COFFEE®',
    titleEn: 'Book Cupping Session & Roastery Tour | ROAR COFFEE®',
    descVi: 'Đặt lịch thử mẫu hạt Specialty Cupping cùng Head Roaster và nhận vé điện tử QR check-in ngay.',
    descEn: 'Schedule a guided specialty cupping or B2B roastery tour with an instant QR boarding pass.',
  },
  '/ho-tro-don-hang': {
    titleVi: 'Trung Tâm Hỗ Trợ Đơn Hàng & Đổi Trả (RMA) | ROAR COFFEE®',
    titleEn: 'Order Support & RMA Ticket Center | ROAR COFFEE®',
    descVi: 'Mở phiếu hỗ trợ đổi độ xay, bảo hành hạt rang mộc và theo dõi tiến độ xử lý trực tuyến.',
    descEn: 'Submit order support or grind exchange tickets and track resolution progress live.',
  },
  '/sop-barista': {
    titleVi: 'Bộ Công Thức Quán & Tính Cost Ly (Barista SOP) | ROAR COFFEE®',
    titleEn: 'Barista SOP & Drink Menu Costing Kit | ROAR COFFEE®',
    descVi: 'Công thức chuẩn định lượng 6 món cà phê chủ lực, tính giá cost tự động và checklist mở/đóng ca cho quán.',
    descEn: 'Standard café drink recipes, live cup cost calculator, and printable shift checklists.',
  },
  '/cupping-lab': {
    titleVi: 'Phiếu Chấm Điểm SCA & Đường Cong Nhiệt Rang | ROAR COFFEE®',
    titleEn: 'SCA Cupping Protocol & Roast Curve Lab | ROAR COFFEE®',
    descVi: 'Chấm điểm thử nếm 10 tiêu chí chuẩn SCA với biểu đồ mạng nhện và theo dõi đường cong nhiệt rang Bean Temp / RoR / DTR %.',
    descEn: 'Official 10-criteria SCA cupping evaluation with live spider chart and batch Bean Temp / RoR curves.',
  },
  '/nuoc-pha-che': {
    titleVi: 'Kiểm Định Nước Pha Chế Chuẩn SCA & Pha Khoáng | ROAR COFFEE®',
    titleEn: 'SCA Brew Water Chemistry & Mineral Calculator | ROAR COFFEE®',
    descVi: 'Phân tích TDS, GH, KH, pH nguồn nước pha chế, cảnh báo đóng cặn nồi hơi và tính công thức bù khoáng theo lít.',
    descEn: 'Diagnose coffee brew water TDS, GH, KH, pH against SCA standards and compute mineral dosing.',
  },
  '/mau-thu-b2b': {
    titleVi: 'Đăng Ký Bộ Mẫu Thử Rang Xay Cho Quán (Sample Kit) | ROAR COFFEE®',
    titleEn: 'B2B Cafe Roast Sample Kit Request | ROAR COFFEE®',
    descVi: 'Chọn 3–5 dòng hạt 100g thử trực tiếp trên máy pha của quán kèm tư vấn dial-in từ Q-Grader ROAR.',
    descEn: 'Order 3–5 x 100g roast sample kits to dial in on your cafe espresso gear.',
  },
  '/hop-dong-khoa-gia': {
    titleVi: 'Hợp Đồng Nguyên Tắc & Khóa Giá Hạt B2B | ROAR COFFEE®',
    titleEn: 'B2B Supply Contracts & Bean Price Lock | ROAR COFFEE®',
    descVi: 'Khóa khung giá hạt 3–12 tháng chống biến động thị trường và theo dõi sản lượng rút hàng theo cam kết.',
    descEn: 'Lock wholesale coffee rates for 3–12 months and monitor real-time volume drawdowns.',
  },
  '/giao-nhan-pod': {
    titleVi: 'Điều Phối Giao Hàng & Ký Nhận Điện Tử (Digital POD) | ROAR COFFEE®',
    titleEn: 'Delivery Dispatch & Digital Proof of Delivery | ROAR COFFEE®',
    descVi: 'Quản lý tuyến giao hàng B2B, ký xác nhận giao nhận trực tiếp trên điện thoại và in biên bản chuẩn kế toán.',
    descEn: 'B2B delivery dispatch tracking with touch signature capture and printable POD receipts.',
  },
  '/bao-tri-may-pha': {
    titleVi: 'Sổ Bảo Trì Máy Pha, Máy Xay & Lọc Nước Quán | ROAR COFFEE®',
    titleEn: 'Espresso Machine & Grinder Maintenance Hub | ROAR COFFEE®',
    descVi: 'Theo dõi tự động lịch Backflush, thay gioăng, tuổi thọ lưỡi xay theo kg hạt và thay lõi lọc nước.',
    descEn: 'Automated maintenance countdowns for backflushing, group gaskets, burr life, and water cartridges.',
  },
  '/tao-menu-quan': {
    titleVi: 'Trình Tạo Thực Đơn Quán A4/A5 & Mã QR Đặt Bàn | ROAR COFFEE®',
    titleEn: 'Cafe Printable Menu & Table QR Builder | ROAR COFFEE®',
    descVi: 'Thiết kế menu đồ uống mang thương hiệu quán kèm huy hiệu Proudly Serving ROAR Coffee và mã QR đặt tại bàn.',
    descEn: 'Design branded cafe drink menus with Proudly Serving ROAR Coffee seals and printable table QR stands.',
  },
  '/tai-lieu-doi-tac': {
    titleVi: 'Kho Tài Liệu Bán Hàng & Media Kit Đối Tác | ROAR COFFEE®',
    titleEn: 'Partner Media Kit & Sales Enablement Vault | ROAR COFFEE®',
    descVi: 'Tải Spec Sheet kỹ thuật hạt, mẫu POSM đặt quầy, kịch bản chốt khách B2B và cẩm nang Barista.',
    descEn: 'Centralized spec sheets, counter POSM, B2B sales playbooks, and brew guides for ROAR partners.',
  },
  '/chung-nhan-esg': {
    titleVi: 'Chứng Nhận Cà Phê Bền Vững ESG & Dấu Chân Carbon | ROAR COFFEE®',
    titleEn: 'Corporate ESG Sustainability & Carbon Impact Report | ROAR COFFEE®',
    descVi: 'Định lượng thu nhập Direct Trade về nông hộ, CO₂ tiết giảm và cấp Chứng nhận ESG PDF cho doanh nghiệp.',
    descEn: 'Quantify Direct Trade farmer premiums, CO₂e savings, and issue printable Corporate ESG Certificates.',
  },
  '/cong-cu-quan-fnb': {
    titleVi: 'Bộ 8 Công Cụ Vận Hành & Tăng Trưởng Quán F&B | ROAR COFFEE®',
    titleEn: 'F&B Cafe Operations & Growth Toolkit | ROAR COFFEE®',
    descVi: 'Bộ công cụ miễn phí cho chủ quán cà phê: dự báo nguyên liệu, giao ca, xếp ca tính lương, định giá Grab/Shopee, thẻ tích điểm, QR Wi-Fi + VietQR, sổ Dial-In và dự toán mở quán.',
    descEn: 'All-in-one free toolkit for cafe owners: par-level inventory, shift handover, payroll, delivery app pricing, stamp cards, Wi-Fi + VietQR standees, espresso dial-in, and CAPEX payback.',
  },
  '/du-bao-nguyen-lieu': {
    titleVi: 'Dự Báo Hết Hàng & Kế Hoạch Nhập Nguyên Liệu Quán (Par-Level) | ROAR COFFEE®',
    titleEn: 'Cafe Par-Level & Ingredient Reorder Planner | ROAR COFFEE®',
    descVi: 'Tính số ngày đủ dùng của hạt cà phê, sữa, syrup theo sản lượng ly/ngày, tự tính lượng nhập và xuất phiếu đặt hàng CSV/PDF.',
    descEn: 'Forecast ingredient runway days and restock quantities from daily cup volume with CSV/PDF purchase order export.',
  },
  '/checklist-giao-ca': {
    titleVi: 'Checklist Mở/Đóng Ca & Kiểm Kê Quầy Bar F&B | ROAR COFFEE®',
    titleEn: 'Cafe Shift Checklist & Bar Inventory Reconciliation | ROAR COFFEE®',
    descVi: 'Checklist vận hành mở/giao/đóng ca, kiểm kê hao hụt hạt cà phê theo gram & % và đối soát két tiền mặt cuối ca.',
    descEn: 'Standardize cafe opening/closing checklists, bean variance tracking, and cash drawer reconciliation.',
  },
  '/lich-ca-tinh-luong': {
    titleVi: 'Xếp Lịch Ca Nhân Viên & Bảng Lương Quán Mini | ROAR COFFEE®',
    titleEn: 'Cafe Staff Shift Scheduler & Payroll Calculator | ROAR COFFEE®',
    descVi: 'Phân ca 7 ngày trực quan, tự tính tổng giờ công, quỹ lương tháng và cảnh báo tỷ lệ chi phí nhân sự trên doanh thu.',
    descEn: 'Interactive 7-day staff shift roster with automated payroll calculation and labor cost percentage alerts.',
  },
  '/tinh-gia-app-giao-hang': {
    titleVi: 'Tính Giá Bán App Giao Hàng GrabFood · ShopeeFood · BeFood | ROAR COFFEE®',
    titleEn: 'Delivery App Menu Pricing Calculator (Grab / Shopee / Be) | ROAR COFFEE®',
    descVi: 'Tính giá bán đề xuất trên GrabFood, ShopeeFood, BeFood sau chiết khấu, voucher và bao bì để giữ nguyên biên lãi tại quán.',
    descEn: 'Calculate recommended delivery app prices after commissions, vouchers, ads, and packaging to protect your profit margin.',
  },
  '/tao-the-tich-diem': {
    titleVi: 'Trình Tạo Thẻ Tích Điểm & Standee Khuyến Mãi QR | ROAR COFFEE®',
    titleEn: 'Cafe Loyalty Stamp Card & Promo Standee QR Builder | ROAR COFFEE®',
    descVi: 'Thiết kế thẻ tích điểm 6/8/10 dấu và standee ưu đãi A5/A6 kèm mã QR quét thật, tải in PDF ngay cho quán cà phê.',
    descEn: 'Design printable loyalty stamp cards and scannable QR promo standees for coffee shops.',
  },
  '/tao-bien-qr-wifi-vietqr': {
    titleVi: 'Tạo Biển QR Wi-Fi Tự Động & VietQR Chuyển Khoản 2-trong-1 | ROAR COFFEE®',
    titleEn: '2-in-1 Wi-Fi Auto-Connect QR & VietQR Counter Standee | ROAR COFFEE®',
    descVi: 'Tạo biển đặt quầy A5 tích hợp mã QR kết nối Wi-Fi tự động và VietQR chuyển khoản ngân hàng thật, in PDF miễn phí.',
    descEn: 'Build printable A5 counter standees with auto-connect Wi-Fi QR and live VietQR bank transfer codes.',
  },
  '/so-dial-in-espresso': {
    titleVi: 'Sổ Dial-In Espresso Hằng Ngày & Trợ Lý Chỉnh Vị Quầy Bar | ROAR COFFEE®',
    titleEn: 'Daily Espresso Dial-In Log & Extraction Coach | ROAR COFFEE®',
    descVi: 'Lưu thông số xay, liều bột, tỷ lệ chiết xuất, thời gian và nhiệt độ pha Espresso kèm chẩn đoán chỉnh vị chua/đắng cho Barista.',
    descEn: 'Log daily espresso recipes and receive live extraction troubleshooting tips for baristas.',
  },
  '/du-toan-mo-quan-capex': {
    titleVi: 'Dự Toán Đầu Tư Mở Quán Cà Phê (CAPEX) & Hoàn Vốn | ROAR COFFEE®',
    titleEn: 'New Cafe CAPEX Investment & Payback Calculator | ROAR COFFEE®',
    descVi: 'Lập dự toán vốn đầu tư mở quán Kiosk, Quán phố, Specialty Lounge, tính điểm hòa vốn ly/ngày, số tháng hoàn vốn và ROI năm đầu.',
    descEn: 'Plan cafe startup CAPEX and monthly OPEX to calculate break-even cups/day, payback period, and Year-1 ROI.',
  },
  '/ma-tran-menu': {
    titleVi: 'Ma Trận Tối Ưu Thực Đơn Quán Cà Phê (Menu Engineering) | ROAR COFFEE®',
    titleEn: 'Cafe Menu Engineering 4-Quadrant Matrix | ROAR COFFEE®',
    descVi: 'Phân loại món Ngôi sao, Ngựa thồ, Ẩn số, Cần cắt bỏ theo sản lượng và lãi gộp để tối ưu doanh thu và lợi nhuận menu quán.',
    descEn: 'Analyze drink popularity and profit margins in a 4-quadrant menu engineering matrix.',
  },
  '/tem-han-dung-quay-bar': {
    titleVi: 'Trình Tạo Tem Hạn Dùng Quầy Bar & Kiểm Soát FIFO | ROAR COFFEE®',
    titleEn: 'Bar FIFO & HACCP Shelf-Life Label Printer | ROAR COFFEE®',
    descVi: 'Tự tính hạn dùng chuẩn ATTP cho sữa, Cold Brew, trà ủ, kem muối và in tem nhãn A4 hoặc máy in tem nhiệt 50×30mm.',
    descEn: 'Calculate HACCP bar shelf-life expiry times and print A4 or 50×30mm thermal labels.',
  },
  '/mo-phong-khuyen-mai': {
    titleVi: 'Mô Phỏng Lãi/Lỗ Khuyến Mãi, BOGO & Giờ Vàng F&B | ROAR COFFEE®',
    titleEn: 'Cafe Promo, Happy Hour & Combo Profit Simulator | ROAR COFFEE®',
    descVi: 'Tính toán chính xác sản lượng cần tăng khi chạy Mua 1 Tặng 1, Giảm % giờ vàng hay Combo Upsell để đảm bảo lợi nhuận ròng.',
    descEn: 'Simulate discounts, BOGO, and bundle promos to find your break-even order volume lift.',
  },
  '/nhat-ky-huy-hang': {
    titleVi: 'Sổ Ghi Nhận Hủy Hàng & Kiểm Soát Thất Thoát Quầy Bar | ROAR COFFEE®',
    titleEn: 'Cafe Bar Waste & Shrinkage Cost Log | ROAR COFFEE®',
    descVi: 'Theo dõi món pha lỗi, sữa hết hạn, test máy theo ca và quy đổi tổng thất thoát hằng tháng so với doanh thu quán.',
    descEn: 'Log daily bar waste and shrinkage by reason to protect monthly profit margins.',
  },
  '/tao-bien-danh-gia-qr': {
    titleVi: 'Biển QR Đánh Giá 5★ Google Maps & Thu Góp Ý Quán | ROAR COFFEE®',
    titleEn: 'QR Google Maps 5-Star Review & Feedback Standee | ROAR COFFEE®',
    descVi: 'Tạo và in biển standee A5 tích hợp QR đánh giá 5 sao Google Maps kèm QR góp ý riêng về Zalo/Hotline quản lý quán.',
    descEn: 'Design printable A5 standees combining Google Maps review QR and private owner feedback routing.',
  },
  '/bao-cao-lai-lo-quan': {
    titleVi: 'Báo Cáo Lãi/Lỗ Quán Cà Phê Theo Tháng (Mini P&L) | ROAR COFFEE®',
    titleEn: '1-Page Monthly Cafe P&L Financial Snapshot | ROAR COFFEE®',
    descVi: 'Lập báo cáo lãi lỗ 1 trang chuẩn F&B với tỷ lệ COGS, Nhân sự, Mặt bằng, Prime Cost và xuất PDF/CSV ngay.',
    descEn: 'Build a monthly cafe P&L snapshot with F&B industry cost ratio benchmarks.',
  },
  '/mini-pos-quay-bar': {
    titleVi: 'Mini POS Quầy Bar, VietQR Động & In Tem Ly Nhiệt | ROAR COFFEE®',
    titleEn: 'Mini Counter Bar POS, Dynamic VietQR & Cup Stickers | ROAR COFFEE®',
    descVi: 'Bán hàng nhanh cho quán nhỏ & xe cà phê mang đi: tính tiền thối, VietQR động, in bill nhiệt K80/K58 và tem dán ly 50×30mm.',
    descEn: 'Countertop café POS with dynamic VietQR, K80/K58 thermal receipts, and 50x30mm drink cup labels.',
  },
  '/kiem-dem-ket-tien': {
    titleVi: 'Kiểm Đếm Két Tiền Mặt & Chốt Ca Cuối Ngày | ROAR COFFEE®',
    titleEn: 'Cash Drawer Counter & End-of-Shift Reconciliation | ROAR COFFEE®',
    descVi: 'Đếm từng mệnh giá tiền trong két, đối soát lệch thừa/thiếu với doanh thu POS/VietQR/App và in phiếu bàn giao ca nhiệt.',
    descEn: 'Count banknotes by denomination, reconcile shift cash over/short, and print thermal handover slips.',
  },
  '/quy-doi-cong-thuc-me': {
    titleVi: 'Quy Đổi Công Thức Mẻ Lớn (1L–10L) & Bảng SOP A4 | ROAR COFFEE®',
    titleEn: 'Batch Recipe Scaler & Printable A4 Bar SOP | ROAR COFFEE®',
    descVi: 'Nhân tỷ lệ chính xác từng gram/ml cho cốt phin, Cold Brew, kem muối, trà ủ và in bảng SOP A4 ép nhựa treo quầy bar.',
    descEn: 'Scale master café recipes accurately by batch size with live cost-per-cup and printable A4 SOP sheets.',
  },
  '/cham-cong-pin-quay-bar': {
    titleVi: 'Máy Chấm Công Nhân Viên Quầy Bar Bằng Mã PIN | ROAR COFFEE®',
    titleEn: 'Barista PIN Clock-In / Clock-Out Attendance Terminal | ROAR COFFEE®',
    descVi: 'Chấm công Vào ca / Ra ca bằng mã PIN 4 số ngay tại quầy bar, tự tính tổng giờ làm, lương tạm tính và xuất CSV/in bảng công.',
    descEn: 'Simple 4-digit PIN clock-in/out terminal for café teams with live hours and payroll estimates.',
  },
  '/man-hinh-bar-kds': {
    titleVi: 'Màn Hình Pha Chế Bar KDS & Bảng Gọi Số Lấy Ly | ROAR COFFEE®',
    titleEn: 'Mini Bar KDS Queue & Customer Pickup Display | ROAR COFFEE®',
    descVi: 'Màn hình KDS quầy bar nhận đơn tự động từ Mini POS, chuyển trạng thái Chờ → Đang pha → Mời lấy ly và hiển thị bảng gọi số cho khách.',
    descEn: 'Live café bar KDS queue connected to Mini POS with pickup number display board and chime.',
  },
  '/so-cong-no-nha-cung-cap': {
    titleVi: 'Quản Lý Đơn Nhập Hàng (PO) & Sổ Công Nợ Nhà Cung Cấp | ROAR COFFEE®',
    titleEn: 'Supplier PO & Payables Tracker for Cafés | ROAR COFFEE®',
    descVi: 'Theo dõi phiếu nhập hạt, sữa, ly nắp từ nhà cung cấp, cảnh báo công nợ sắp/quá hạn thanh toán và in phiếu đối chiếu A4.',
    descEn: 'Track café supplier purchase orders, due-date alerts, partial payments, and printable A4 statements.',
  },
  '/kiem-tra-thu-viec-barista': {
    titleVi: 'Bài Kiểm Tra Thử Việc Barista (15 Câu) & Phiếu Chấm Thực Hành | ROAR COFFEE®',
    titleEn: 'Barista Onboarding Quiz & Practical Evaluation Sheet | ROAR COFFEE®',
    descVi: 'Bộ 15 câu trắc nghiệm kiến thức Espresso, vệ sinh ATTP, FIFO cùng phiếu chấm tay nghề thực hành 5 tiêu chí in chuẩn A4.',
    descEn: '15-question barista competency quiz paired with a 5-criteria practical evaluation sheet.',
  },
  '/uoc-tinh-dien-nuoc-thiet-bi': {
    titleVi: 'Ước Tính Tiền Điện, Nước, Đá Bi & Khấu Hao Thiết Bị Quán | ROAR COFFEE®',
    titleEn: 'Café Electricity, Water, Ice & Equipment Depreciation Estimator | ROAR COFFEE®',
    descVi: 'Tính kWh từng thiết bị quầy bar, khấu hao máy móc mỗi tháng, chi phí ẩn trên từng ly bán ra và đồng bộ sang Báo cáo P&L.',
    descEn: 'Estimate monthly electricity kWh, water/ice, and equipment depreciation per cup with 1-click P&L sync.',
  },
  '/tien-ich-ca-phe': {
    titleVi: 'Tiện Ích Cà Phê Hằng Ngày Cho User & Văn Phòng (6 Công Cụ) | ROAR COFFEE®',
    titleEn: 'Daily Coffee Utilities for Drinkers & Offices (6 Tools) | ROAR COFFEE®',
    descVi: 'Bộ 6 tiện ích hằng ngày: Chia tiền cà phê nhóm + VietQR, Tủ hạt tại nhà, Thẻ gu cá nhân, Caffeine & Ngân sách, ROAR Focus Café và Hôm nay uống gì.',
    descEn: '6 daily coffee utilities: Bill Splitter, Bean Vault, Brew Card, Caffeine & Budget, ROAR Focus Café, and Drink Picker.',
  },
  '/chia-tien-ca-phe-nhom': {
    titleVi: 'Chia Tiền Cà Phê Nhóm Văn Phòng + VietQR Từng Người | ROAR COFFEE®',
    titleEn: 'Office Group Coffee Bill Splitter + VietQR | ROAR COFFEE®',
    descVi: 'Chia chuẩn phí ship và mã giảm giá theo tỷ lệ món, sinh mã VietQR riêng từng đồng nghiệp và copy bảng gửi Zalo trong 1 chạm.',
    descEn: 'Split group coffee bills, shipping, and discounts fairly with individual VietQR codes.',
  },
  '/tu-hat-ca-phe-tai-nha': {
    titleVi: 'Tủ Hạt Cà Phê Tại Nhà & Nhắc Độ Tươi Degas | ROAR COFFEE®',
    titleEn: 'Home Coffee Bean Vault & Degas Freshness Tracker | ROAR COFFEE®',
    descVi: 'Theo dõi ngày rang, cửa sổ đỉnh hương vị (Peak Window) và đếm ngược ngày hết hạt cho các gói cà phê đang mở tại nhà.',
    descEn: 'Track roast dates, peak degas windows, daily cup usage, and restock reminders for home coffee bags.',
  },
  '/the-gu-ca-phe-ca-nhan': {
    titleVi: 'Thẻ Gu Cà Phê Cá Nhân (Tải Ảnh PNG Đưa Barista) | ROAR COFFEE®',
    titleEn: 'My Personal Coffee Order Card Builder | ROAR COFFEE®',
    descVi: 'Tạo thẻ gu uống cà phê riêng của bạn, tải ảnh PNG bỏ túi đưa Barista và nhận gợi ý dòng hạt ROAR chuẩn gu.',
    descEn: 'Build and download a personal PNG coffee preference card for baristas with ROAR bean recommendations.',
  },
  '/theo-doi-caffeine-ngan-sach': {
    titleVi: 'Theo Dõi Caffeine Giờ Ngủ & Ngân Sách Cà Phê Tháng | ROAR COFFEE®',
    titleEn: 'Caffeine Half-Life Sleep Curve & Coffee Budget Tracker | ROAR COFFEE®',
    descVi: 'Biểu đồ bán hủy caffeine theo giờ đi ngủ và bảng tính tiền tiết kiệm mỗi tháng khi tự pha cà phê ROAR tại nhà.',
    descEn: 'Track daily caffeine half-life toward bedtime and calculate monthly home-brewing savings.',
  },
  '/roar-focus-cafe': {
    titleVi: 'ROAR Focus Café · Pomodoro 25/50p & Mixer Âm Thanh Quán | ROAR COFFEE®',
    titleEn: 'ROAR Focus Café · Pomodoro Timer & Ambient Café Mixer | ROAR COFFEE®',
    descVi: 'Không gian tập trung làm việc với đồng hồ Pomodoro 25/50 phút cùng bộ trộn tiếng mưa rơi, tiếng quán cà phê và brown noise.',
    descEn: 'Deep-focus Pomodoro timer paired with a live ambient rain, café murmur, and roaster sound mixer.',
  },
  '/quay-mon-hom-nay': {
    titleVi: 'Hôm Nay Uống Gì? Gợi Ý Theo Tâm Trạng & Quay Chọn Cho Team | ROAR COFFEE®',
    titleEn: 'What to Drink Today? Mood Matcher & Office Team Picker | ROAR COFFEE®',
    descVi: 'Gợi ý món cà phê chuẩn theo tâm trạng/thời tiết hoặc quay chọn ngẫu nhiên cho cả team văn phòng và copy gửi Zalo 1 chạm.',
    descEn: 'Discover the right coffee for your mood or spin randomized drink orders for your office team.',
  },
  '/cho-user': {
    titleVi: 'Cổng Tiện Ích Cà Phê Cho User & Dân Văn Phòng | ROAR COFFEE®',
    titleEn: 'Coffee Utilities Hub for Drinkers & Offices | ROAR COFFEE®',
    descVi: 'Tổng hợp mọi tiện ích hằng ngày cho người yêu cà phê: chia tiền nhóm VietQR, tủ hạt Degas, Caffeine, Focus Café, Coffee Lab và Combo tiết kiệm.',
    descEn: 'All daily coffee utilities for drinkers & offices: bill splitter, bean vault, caffeine tracker, Focus Café & bundles.',
  },
  '/cho-nguoi-dung': {
    titleVi: 'Cổng Tiện Ích Cà Phê Cho Người Dùng | ROAR COFFEE®',
    titleEn: 'Coffee Utilities Hub for Drinkers | ROAR COFFEE®',
    descVi: 'Tổng hợp mọi tiện ích hằng ngày cho người yêu cà phê: chia tiền nhóm VietQR, tủ hạt Degas, Caffeine, Focus Café và Combo tiết kiệm.',
    descEn: 'All daily coffee utilities for coffee drinkers and office teams.',
  },
  '/cho-barista': {
    titleVi: 'Cổng Công Cụ Kỹ Thuật Cho Barista | ROAR COFFEE®',
    titleEn: 'Technical Tools Hub for Baristas | ROAR COFFEE®',
    descVi: 'Tổng hợp công cụ Barista: SCA Cupping Lab, hóa học nước pha chế, sổ tay SOP Barista, quy đổi công thức mẻ và sổ Dial-In Espresso.',
    descEn: 'SCA cupping lab, water chemistry, barista SOPs, batch scaling, and daily espresso dial-in.',
  },
  '/cho-quan': {
    titleVi: 'Cổng Công Cụ Vận Hành Cho Chủ Quán Cà Phê F&B | ROAR COFFEE®',
    titleEn: 'Café Owner & F&B Operations Hub | ROAR COFFEE®',
    descVi: 'Trọn bộ 22+ công cụ vận hành quán cà phê: Mini POS + KDS quầy bar, kiểm két chốt ca, công nợ NCC, test Barista, giá Grab/Shopee, P&L và Menu QR.',
    descEn: '22+ café operations tools: Mini POS + Bar KDS, cash drawer EOD, supplier payables, delivery pricing, P&L & QR menu.',
  },
  '/cho-chu-quan': {
    titleVi: 'Cổng Công Cụ Vận Hành Cho Chủ Quán Cà Phê F&B | ROAR COFFEE®',
    titleEn: 'Café Owner & F&B Operations Hub | ROAR COFFEE®',
    descVi: 'Trọn bộ công cụ mở quán, vận hành và tối ưu lợi nhuận cho chủ quán cà phê.',
    descEn: 'All-in-one operational toolkit for café owners.',
  },
  '/cho-b2b': {
    titleVi: 'Cổng Giải Pháp & Công Cụ Cho Đối Tác B2B & Đại Lý | ROAR COFFEE®',
    titleEn: 'B2B Partners & Distributors Hub | ROAR COFFEE®',
    descVi: 'Cổng Đại lý in bảng giá sỉ riêng, OEM Private Label Studio, chứng thư COA số, bộ mẫu thử B2B, công nợ VAT và kho tài liệu đối tác.',
    descEn: 'Distributor price sheets, OEM bag mockup studio, digital COA, sample kits, B2B credit & partner media kit.',
  },
  '/cho-dai-ly': {
    titleVi: 'Cổng Giải Pháp Cho Đại Lý Phân Phối ROAR COFFEE®',
    titleEn: 'ROAR COFFEE® Distributor Solutions Hub',
    descVi: 'Công cụ in bảng giá sỉ riêng, OEM Private Label, COA kiểm nghiệm và tài liệu bán hàng cho đại lý.',
    descEn: 'Wholesale tools, OEM studio, digital COA and sales enablement kit for distributors.',
  },
  '/cho-quan-tri': {
    titleVi: 'Cổng Quản Trị Xưởng & Showroom | ROAR COFFEE®',
    titleEn: 'Admin & Roastery Operations Hub | ROAR COFFEE®',
    descVi: 'Công cụ vận hành nội bộ: Mini POS Showroom, đối soát VietQR Webhook và in tem lô rang.',
    descEn: 'Internal roastery & showroom tools.',
    noIndex: true,
  },
  '/he-thong-cua-hang': {
    titleVi: 'Hệ Thống Cửa Hàng & Xưởng Rang ROAR COFFEE®',
    titleEn: 'ROAR COFFEE® Store Locator & Flagship Roastery',
    descVi: 'Tìm cửa hàng, showroom thử nếm và xưởng rang ROAR COFFEE® gần nhất tại TP.HCM, Đắk Lắk và Đà Lạt kèm bản đồ chỉ đường.',
    descEn: 'Find ROAR COFFEE® flagship cafés, cupping showrooms, and roasteries across Ho Chi Minh City, Dak Lak, and Da Lat.',
  },
  '/qua-tang-doanh-nghiep': {
    titleVi: 'Quà Tặng Cà Phê Doanh Nghiệp In Logo | ROAR COFFEE®',
    titleEn: 'Corporate Coffee Gifting & Custom Logo Sets | ROAR COFFEE®',
    descVi: 'Thiết kế set quà cà phê cao cấp in logo doanh nghiệp, thiệp sáp niêm phong và chiết khấu sỉ theo số lượng từ 20 hộp.',
    descEn: 'Bespoke corporate coffee gift boxes with custom logo embossing, wax-seal cards, and tiered B2B pricing from 20 sets.',
  },
  '/moi-ban': {
    titleVi: 'Mở Thẻ Thành Viên 1 Chạm & QR F1/F2 | ROAR COFFEE®',
    titleEn: '1-Click Instant Membership & F1/F2 QR Pass | ROAR COFFEE®',
    descVi: 'Chạm 1 lần hoặc quét mã QR nhận ngay Thẻ Thành Viên ROAR Club, điểm thưởng chào mừng, mã giảm 15% và hoa hồng F1/F2.',
    descEn: 'Tap once or scan a QR code for instant ROAR Club membership, welcome points, 15% off first order, and F1/F2 rewards.',
  },
  '/partner-media-kit': {
    titleVi: 'Kho Tài Liệu & Media Kit Đối Tác B2B | ROAR COFFEE®',
    titleEn: 'B2B Partner Media Kit & Spec Sheets | ROAR COFFEE®',
    descVi: 'Tải bảng thông số hạt sỉ S18, mẫu Standee POSM, kịch bản mở quán và sổ tay SOP Barista miễn phí cho đối tác ROAR.',
    descEn: 'Download wholesale S18 bean specs, POSM standees, café launch scripts, and Barista SOP manuals for ROAR partners.',
  },
  '/du-toan-quan-cafe': {
    titleVi: 'Tính Lợi Nhuận & Dự Toán Mở Quán Café | ROAR COFFEE®',
    titleEn: 'Café Profit & Cost-Per-Cup Calculator | ROAR COFFEE®',
    descVi: 'Công cụ dự toán vốn mở quán cà phê, tính giá vốn từng ly Espresso/Phin và điểm hòa vốn tự động cho chủ quán F&B.',
    descEn: 'Interactive café profit, cost-per-cup, and break-even calculator built for Vietnamese coffee shop owners.',
  },
  '/tra-cuu-don-hang': {
    titleVi: 'Tra Cứu Đơn Hàng | ROAR COFFEE®',
    titleEn: 'Track Order | ROAR COFFEE®',
    descVi: 'Tra cứu hành trình vận đơn và trạng thái giao hàng ROAR COFFEE®.',
    descEn: 'Check live fulfillment and shipping status for your ROAR COFFEE® order.',
    noIndex: true,
  },
  '/chan-doan-anh-pha-che': {
    titleVi: 'AI Chẩn Đoán Ảnh Pha Chế & Crema (Barista Vision) | ROAR COFFEE®',
    titleEn: 'AI Barista Vision Espresso & Brew Photo Analyzer | ROAR COFFEE®',
    descVi: 'Chụp ảnh tách Espresso, bã cà phê, bột xay hoặc Pour-Over — AI Barista phân tích lớp Crema, độ mịn, tỷ lệ chiết xuất và kê đơn chỉnh vị chuẩn xác.',
    descEn: 'Upload a photo of your espresso crema, coffee grounds, or pour-over bed for AI extraction diagnostics and dial-in recommendations.',
  },
  '/barista-vision': {
    titleVi: 'AI Chẩn Đoán Ảnh Pha Chế & Crema (Barista Vision) | ROAR COFFEE®',
    titleEn: 'AI Barista Vision Espresso & Brew Photo Analyzer | ROAR COFFEE®',
    descVi: 'Chẩn đoán lỗi chiết xuất cà phê tức thì qua ảnh chụp với công nghệ AI Barista Vision của ROAR COFFEE®.',
    descEn: 'Instant espresso crema and coffee grounds photo analysis powered by ROAR COFFEE® AI Barista Vision.',
  },
  '/menu-tv-quan': {
    titleVi: 'Bảng Menu TV Quán Cà Phê Toàn Màn Hình & Kiosk QR | ROAR COFFEE®',
    titleEn: 'Full-Screen Café TV Menu Board & QR Ordering Kiosk | ROAR COFFEE®',
    descVi: 'Biến Smart TV hoặc iPad quầy bar thành bảng menu điện tử sang trọng kèm đồng hồ trực tiếp, mã QR gọi món và đồng bộ đám mây miễn phí.',
    descEn: 'Turn any Smart TV or tablet into a full-screen digital café menu board with live clock, customizable prices, and ordering QR code.',
  },
  '/cafe-tv-menu': {
    titleVi: 'Bảng Menu TV Quán Cà Phê Toàn Màn Hình | ROAR COFFEE®',
    titleEn: 'Full-Screen Café TV Menu Board Kiosk | ROAR COFFEE®',
    descVi: 'Tạo bảng menu TV toàn màn hình chuẩn quán cà phê chuyên nghiệp hoàn toàn miễn phí.',
    descEn: 'Create a professional full-screen café TV menu display for free.',
  },
  '/chia-bill-van-phong': {
    titleVi: 'Chia Bill & Lịch Tiếp Hạt Nhóm Văn Phòng (Office Coffee Pool) | ROAR COFFEE®',
    titleEn: 'Office Coffee Pool Bill Splitter & Team Restock Planner | ROAR COFFEE®',
    descVi: 'Tính tổng kg hạt cà phê/tháng cho công ty, giá vốn mỗi ly, chia quỹ công bằng theo mức uống, tạo QR và gửi tin nhắn chốt đơn Zalo 1 chạm.',
    descEn: 'Plan monthly office coffee bean volume, per-cup cost, fair team bill splitting, and one-click group ordering.',
  },
  '/office-coffee-pool': {
    titleVi: 'Quỹ Cà Phê Văn Phòng & Chia Bill Nhóm | ROAR COFFEE®',
    titleEn: 'Office Coffee Pool & Team Bill Splitter | ROAR COFFEE®',
    descVi: 'Công cụ chia quỹ cà phê văn phòng và tính lịch tiếp hạt định kỳ tự động.',
    descEn: 'Fair office coffee fund calculator and automated team bean restock estimator.',
  },
  '/thu-thach-khoa-hoc-7-ngay': {
    titleVi: 'Thử Thách 7 Ngày Uống Cà Phê Chuẩn Khoa Học | ROAR COFFEE®',
    titleEn: '7-Day Scientific Coffee Habit Challenge | ROAR COFFEE®',
    descVi: 'Lộ trình 7 ngày uống cà phê tối ưu theo nhịp sinh học Cortisol, kiểm soát caffeine ≤300mg, cân bằng nước 1:1 và nhận Chứng Nhận PNG kèm ưu đãi.',
    descEn: '7-day circadian coffee mastery challenge with daily caffeine limits, hydration tracking, and a downloadable PNG certificate.',
  },
  '/7-day-coffee-challenge': {
    titleVi: 'Thử Thách 7 Ngày Uống Cà Phê Khoa Học | ROAR COFFEE®',
    titleEn: '7-Day Scientific Coffee Habit Challenge | ROAR COFFEE®',
    descVi: 'Rèn thói quen thưởng thức cà phê tỉnh táo ban ngày, ngủ sâu ban đêm trong 7 ngày cùng ROAR COFFEE®.',
    descEn: 'Build a healthy, circadian-aligned coffee routine in 7 days with ROAR COFFEE®.',
  },
  '/dinh-gia-oem': {
    titleVi: 'Trợ Lý Định Giá Rang Gia Công & Đóng Gói OEM Private Label | ROAR COFFEE®',
    titleEn: 'OEM Private Label Coffee Roasting & Packaging Cost Estimator | ROAR COFFEE®',
    descVi: 'Dự toán giá vốn rang gia công cà phê thương hiệu riêng theo sản lượng 50kg–10 tấn, tỷ lệ Arabica/Robusta, hao hụt rang, túi van và biên lợi nhuận.',
    descEn: 'Estimate private label coffee roasting, green bean blend, moisture loss, packaging, and margin costs per bag.',
  },
  '/oem-cost-estimator': {
    titleVi: 'Dự Toán Chi Phí Rang Gia Công OEM | ROAR COFFEE®',
    titleEn: 'OEM Coffee Roasting Cost Calculator | ROAR COFFEE®',
    descVi: 'Tính nhanh giá thành từng gói cà phê OEM 250g/500g/1kg và nhận báo giá xưởng rang ROAR.',
    descEn: 'Instant landed cost calculator for 250g/500g/1kg private label coffee bags.',
  },
  '/radio-sang-roar': {
    titleVi: 'ROAR Morning Radio · Đài Phát Thanh Sáng & Âm Thanh Quầy Bar | ROAR COFFEE®',
    titleEn: 'ROAR Morning Radio · Coffee Briefing & Barista Ambience | ROAR COFFEE®',
    descVi: 'Nghe bản tin cà phê sáng bằng giọng đọc AI tiếng Việt tự nhiên kết hợp tiếng máy pha Espresso, mưa Đà Lạt và nhạc nền tập trung.',
    descEn: 'Listen to daily coffee morning briefings with natural AI voiceover blended with espresso bar and rain ambience.',
  },
  '/morning-radio': {
    titleVi: 'ROAR Morning Radio · Bản Tin Cà Phê Sáng | ROAR COFFEE®',
    titleEn: 'ROAR Morning Radio · Daily Coffee Audio Briefing | ROAR COFFEE®',
    descVi: 'Trạm phát thanh sáng thư giãn cho người yêu cà phê và dân văn phòng.',
    descEn: 'Relaxing morning coffee radio briefing and ambient café soundscape.',
  },
  '/ban-do-mua-vu-ca-phe': {
    titleVi: 'Bản Đồ Mùa Vụ & Thổ Nhưỡng 6 Vùng Cà Phê Việt Nam | ROAR COFFEE®',
    titleEn: 'Interactive Vietnam Coffee Harvest & Terroir Satellite Map | ROAR COFFEE®',
    descVi: 'Khám phá bản đồ vệ tinh 6 vùng trồng cà phê danh tiếng Việt Nam (Cầu Đất, Buôn Ma Thuột, Gia Nghĩa, Pleiku, Măng Đen, Mộc Châu) theo lịch mùa vụ 12 tháng.',
    descEn: 'Explore Vietnam’s 6 premier coffee terroirs on an interactive satellite map with a 12-month harvest calendar and flavor notes.',
  },
  '/harvest-calendar': {
    titleVi: 'Lịch Mùa Vụ & Bản Đồ Thổ Nhưỡng Cà Phê Việt Nam | ROAR COFFEE®',
    titleEn: 'Vietnam Coffee Harvest Calendar & Terroir Map | ROAR COFFEE®',
    descVi: 'Tra cứu tháng thu hoạch chín rộ, độ cao và hương vị đặc trưng của 6 vùng cà phê cao nguyên Việt Nam.',
    descEn: 'Interactive harvest calendar, elevation profiles, and tasting notes for Vietnam’s top coffee regions.',
  },
  '/chuan-hoa-sua-danh-bot': {
    titleVi: 'Chuẩn Hóa Đánh Bọt Sữa & Phối Sữa Hạt (Milk Steaming Lab) | ROAR COFFEE®',
    titleEn: 'Milk Steaming & Plant-Milk Pairing Lab | ROAR COFFEE®',
    descVi: 'Tra cứu nhiệt độ đánh bọt microfoam (°C), thời gian tạo khí, chống tách lớp kết tủa cho sữa tươi, sữa yến mạch Oatly, hạnh nhân, đậu nành và tính thùng sữa tuần cho quán.',
    descEn: 'Master microfoam steaming temperatures, aeration times, anti-curdle guides for dairy & plant milks, and weekly café procurement math.',
    schemaType: 'WebApplication',
    appCategory: 'UtilitiesApplication',
  },
  '/milk-steaming-lab': {
    titleVi: 'Milk Steaming & Plant-Milk Pairing Lab | ROAR COFFEE®',
    titleEn: 'Milk Steaming & Plant-Milk Pairing Lab | ROAR COFFEE®',
    descVi: 'Công cụ chuẩn hóa nhiệt độ đánh sữa Latte Art và phối sữa thực vật cho Barista & chủ quán café.',
    descEn: 'Precision milk steaming temperature, foam ratio, and plant-milk anti-curdle guide for baristas.',
    schemaType: 'WebApplication',
    appCategory: 'UtilitiesApplication',
  },
  '/thu-nem-mu-ca-phe': {
    titleVi: 'Bộ Thử Nếm Mù & Triangulation Cuối Tuần (Blind Tasting Kit) | ROAR COFFEE®',
    titleEn: 'Blind Tasting & Triangulation Party Kit | ROAR COFFEE®',
    descVi: 'Tổ chức buổi thử nếm mù 2–8 người với mã ẩn A/B/C chuẩn SCA, đồng hồ đếm 4 phút, chấm điểm 5 tiêu chí, lật đáp án và tải bảng kết quả PNG.',
    descEn: 'Host a 2–8 player blind coffee cupping or triangulation session with hidden A/B/C labels, 4-min timer, blind scoring, and PNG scorecard export.',
    schemaType: 'WebApplication',
    appCategory: 'GameApplication',
  },
  '/blind-tasting-kit': {
    titleVi: 'Blind Tasting & Triangulation Party Kit | ROAR COFFEE®',
    titleEn: 'Blind Tasting & Triangulation Party Kit | ROAR COFFEE®',
    descVi: 'Trải nghiệm thử nếm mù cà phê cùng bạn bè với chế độ Cupping & Triangulation tìm ly khác biệt.',
    descEn: 'Interactive blind coffee cupping and triangulation party kit with PNG scorecard export.',
    schemaType: 'WebApplication',
    appCategory: 'GameApplication',
  },
  '/chuan-hoa-chiet-xuat': {
    titleVi: 'Tính Cỡ Xay & Chuẩn Hóa Chiết Xuất (Grind Dial-In) | ROAR COFFEE®',
    titleEn: 'Grind Size & Extraction Dial-In Troubleshooter | ROAR COFFEE®',
    descVi: 'Chọn dụng cụ (Phin, Espresso, V60, Cold Brew, Moka) và triệu chứng vị để nhận dải micron (µm), hướng xoay click và điều chỉnh chiết xuất chuẩn SCA.',
    descEn: 'Diagnose sour, bitter, fast, or choked brews with exact micron ranges, grinder click shifts, and water temperature fixes.',
    schemaType: 'WebApplication',
    appCategory: 'UtilitiesApplication',
  },
  '/grind-dial-in': {
    titleVi: 'Grind Size & Extraction Dial-In Troubleshooter | ROAR COFFEE®',
    titleEn: 'Grind Size & Extraction Dial-In Troubleshooter | ROAR COFFEE®',
    descVi: 'Công cụ tra cứu cỡ xay micron và xử lý lỗi chiết xuất cà phê cho Phin, Espresso, V60, Cold Brew.',
    descEn: 'Interactive coffee grind size micron chart and extraction troubleshooter.',
    schemaType: 'WebApplication',
    appCategory: 'UtilitiesApplication',
  },
  '/tao-standee-wifi-quan': {
    titleVi: 'Tạo Bảng Hiệu Wi-Fi QR & Menu Để Bàn Quán Đối Tác (In A5) | ROAR COFFEE®',
    titleEn: 'Partner Café Wi-Fi QR & Table Menu Standee Studio (A5) | ROAR COFFEE®',
    descVi: 'Tạo miễn phí biển Wi-Fi QR tự động kết nối kèm thực đơn signature chuẩn in A5 (PNG) dành cho quán cà phê đối tác ROAR.',
    descEn: 'Create a free print-ready A5 table standee featuring an auto-connect Wi-Fi QR code and signature menu highlights.',
    schemaType: 'WebApplication',
    appCategory: 'BusinessApplication',
  },
  '/partner-wifi-standee': {
    titleVi: 'Partner Café Wi-Fi QR & Table Standee Studio | ROAR COFFEE®',
    titleEn: 'Partner Café Wi-Fi QR & Table Standee Studio | ROAR COFFEE®',
    descVi: 'Thiết kế standee Wi-Fi QR để bàn chuẩn in A5 miễn phí cho quán cà phê.',
    descEn: 'Free A5 printable Wi-Fi QR and signature table menu standee generator for cafés.',
    schemaType: 'WebApplication',
    appCategory: 'BusinessApplication',
  },
  '/ops': {
    titleVi: 'Trung Tâm Vận Hành POS & Xưởng Rang | ROAR COFFEE®',
    titleEn: 'Roastery & Showroom Ops Center | ROAR COFFEE®',
    descVi: 'Bảng điều khiển vận hành nội bộ ROAR COFFEE®.',
    descEn: 'Internal ROAR COFFEE® operations console.',
    noIndex: true,
  },
  '/mua-ngay': {
    titleVi: 'Cà Phê Rang Mộc 100% Tây Nguyên — Combo Giảm 22% | ROAR COFFEE®',
    titleEn: '100% Pure-Roasted Highland Coffee — Save 22% | ROAR COFFEE®',
    descVi: 'Cà phê rang mộc nguyên chất hái chín Đắk Lắk & Cầu Đất, giao tươi 48h, không tẩm bơ đậu nành. Chọn cỡ xay theo phin/máy, Freeship 0₫ & đổi gu 7 ngày.',
    descEn: '100% pure-roasted Dak Lak & Cau Dat coffee shipped within 48h of roasting. Custom grind per brew method, free shipping & 7-day taste exchange.',
    schemaType: 'OfferCatalog',
    faqItems: [
      {
        qVi: 'Cà phê ROAR có cam kết 100% rang mộc không tẩm bơ, đậu nành không?',
        aVi: 'Có. Mọi lô hạt ROAR COFFEE® đều rang mộc 100% từ hạt hái chín Tây Nguyên, không độn đậu nành/bắp, không tẩm bơ thực vật hay hương liệu tổng hợp.',
        qEn: 'Is ROAR Coffee 100% pure-roasted without butter or fillers?',
        aEn: 'Yes. Every ROAR batch is 100% pure-roasted highland coffee with zero soy, corn, margarine, or synthetic flavorings.',
      },
      {
        qVi: 'Khi đặt hàng có được chọn cỡ xay theo phin hoặc máy pha không?',
        aVi: 'Có. Bạn có thể chọn Nguyên hạt, Xay pha Phin truyền thống, Xay máy Espresso hoặc Xay Pour-Over / Cold Brew ngay tại trang đặt hàng.',
        qEn: 'Can I choose my grind size for Phin or Espresso?',
        aEn: 'Yes. Choose Whole Bean, Traditional Phin, Espresso Machine, or Pour-Over/Cold Brew grind right on the offer page.',
      },
      {
        qVi: 'Đặt combo bao nhiêu thì được miễn phí vận chuyển và đổi gu?',
        aVi: 'Bộ Ba Chinh Phục Gu Việt hoặc đơn từ 500.000₫ được Freeship 0₫ toàn quốc và hỗ trợ đổi gu miễn phí trong 7 ngày nếu chưa hợp khẩu vị.',
        qEn: 'When do I qualify for free shipping and taste exchange?',
        aEn: 'Our Signature Trio bundle or orders from 500,000 VND ship free nationwide with a 7-day flavor exchange guarantee.',
      },
    ],
  },
  '/tinh-calo-ly-ca-phe': {
    titleVi: 'Tính Calo, Đường & Macro Ly Cà Phê Việt | ROAR COFFEE®',
    titleEn: 'Vietnamese Coffee Calorie, Sugar & Macro Calculator | ROAR COFFEE®',
    descVi: 'Tính chính xác Kcal, số viên đường, phút đi bộ và chuẩn Eat-Clean/Keto cho ly cà phê sữa đá, bạc xỉu, cà phê muối. Xuất thẻ Story 9:16 nhận mã 30K.',
    descEn: 'Calculate exact Kcal, sugar cubes, walk minutes, and Eat-Clean/Keto status for Vietnamese iced coffee, Bac Xiu & salted coffee.',
    schemaType: 'WebApplication',
    appCategory: 'HealthApplication',
    faqItems: [
      {
        qVi: '1 ly cà phê sữa đá Việt Nam bao nhiêu calo?',
        aVi: 'Một ly cà phê sữa đá tiêu chuẩn (phin Robusta + 30ml sữa đặc) chứa khoảng 135–160 kcal và 18–22g đường. Bạc xỉu hoặc thêm kem muối có thể đạt 240–340 kcal.',
        qEn: 'How many calories are in Vietnamese iced milk coffee?',
        aEn: 'A standard Vietnamese iced milk coffee with 30ml condensed milk contains ~135–160 kcal and 18–22g sugar.',
      },
      {
        qVi: 'Cà phê đen rang mộc không đường có giảm cân không?',
        aVi: 'Một ly cà phê đen rang mộc nguyên chất chỉ chứa 2–5 kcal, 0g đường và giàu Chlorogenic Acid hỗ trợ tỉnh táo và trao đổi chất trước buổi tập.',
        qEn: 'Does unsweetened black roasted coffee support weight management?',
        aEn: 'Pure black roasted coffee contains only 2–5 kcal and 0g sugar, preserving natural antioxidants ideal before workouts.',
      },
      {
        qVi: 'Làm sao uống cà phê sữa ngon chuẩn Eat-Clean / Keto?',
        aVi: 'Thay sữa đặc bằng sữa hạnh nhân không đường kết hợp cà phê rang mộc ROAR hậu ngọt tự nhiên giúp giảm hơn 75% đường & calo.',
        qEn: 'How can I make creamy coffee Eat-Clean or Keto friendly?',
        aEn: 'Swap condensed milk for unsweetened almond milk paired with naturally sweet pure-roasted ROAR coffee to cut 75%+ sugar.',
      },
    ],
  },
  '/soi-nhan-ca-phe-sach': {
    titleVi: 'Soi Thành Phần & Kiểm Định Cà Phê Sạch Rang Mộc 100% | ROAR COFFEE®',
    titleEn: 'Clean Coffee Label Decoder & 30-Second Purity Test | ROAR COFFEE®',
    descVi: 'Dán thành phần trên túi cà phê để chấm Điểm Rang Mộc 0–100, phát hiện đậu nành, bắp, bơ, màu caramel và làm 3 bài test nhận biết cà phê sạch tại nhà.',
    descEn: 'Paste any coffee bag ingredient list to score Pure Roast purity (0–100), detect soy/corn/butter fillers, and run 3 at-home purity checks.',
    schemaType: 'WebApplication',
    appCategory: 'LifestyleApplication',
    faqItems: [
      {
        qVi: 'Làm sao phân biệt cà phê nguyên chất và cà phê độn đậu nành, bắp?',
        aVi: 'Bột cà phê rang mộc nguyên chất tơi nhẹ, nổi lâu trên mặt nước lạnh và tan màu nâu chậm. Cà phê độn bắp/đậu nành nặng, chìm nhanh và loang đen kịt tức thì.',
        qEn: 'How can I tell pure coffee from soybean or corn fillers?',
        aEn: 'Pure roasted grounds float lightly on cold water and slowly release amber color, whereas soy/corn fillers sink rapidly and turn black.',
      },
      {
        qVi: 'Tại sao cà phê rang mộc thật có màu nâu cánh gián chứ không đen đặc?',
        aVi: 'Cà phê không tẩm màu Caramel E150d luôn cho nước màu nâu hổ phách đến nâu cánh gián trong trẻo khi tan đá, hậu ngọt sạch không gắt cổ.',
        qEn: 'Why is pure roasted coffee amber-brown instead of pitch black?',
        aEn: 'Without caramel E150d dyes, pure coffee extracts into a clear amber-chestnut hue over ice with a smooth finish.',
      },
      {
        qVi: 'Bọt cà phê đánh đường dày lâu tan có phải cà phê ngon không?',
        aVi: 'Bọt cà phê rang mộc thật mỏng, màu nâu đều và xẹp tự nhiên sau 1–2 phút. Lớp bọt dày trắng đục bám lì thành ly thường là dấu hiệu chất tạo bọt.',
        qEn: 'Does thick, lingering foam mean pure coffee?',
        aEn: 'No. Real coffee foam is thin, uniform brown, and dissipates within 1–2 minutes; thick soapy foam often signals foaming agents.',
      },
    ],
  },
  '/ca-phe-du-lich': {
    titleVi: 'Lập Kế Hoạch Cà Phê Du Lịch & Camping Theo Độ Cao | ROAR COFFEE®',
    titleEn: 'Travel & Camping Coffee Planner by Altitude | ROAR COFFEE®',
    descVi: 'Tính số gói cà phê phin giấy theo ngày đi, hiệu chỉnh nhiệt độ nước sôi tại Đà Lạt, Sapa, Măng Đen và checklist dụng cụ pha du lịch gọn nhẹ.',
    descEn: 'Calculate drip bag count for your trip, adjust boiling water temp for Da Lat or Sapa altitude, and pack with an interactive gear checklist.',
    schemaType: 'WebApplication',
    appCategory: 'TravelApplication',
  },
  '/can-pha-che-bluetooth': {
    titleVi: 'Cân Pha Chế Bluetooth & Biểu Đồ Tốc Độ Rót V60 | ROAR COFFEE®',
    titleEn: 'Web Bluetooth Coffee Scale & Live Flow-Rate Chart | ROAR COFFEE®',
    descVi: 'Kết nối cân pha chế Web Bluetooth hoặc mô phỏng rót Pour-Over/V60 trực tuyến, theo dõi biểu đồ Weight × Flow-Rate từng giây và lưu Nhật Ký Chiết Xuất.',
    descEn: 'Connect a Web Bluetooth coffee scale or run Pour-Over/V60 flow-rate simulations with live Weight × Flow-Rate telemetry and brew logs.',
    schemaType: 'WebApplication',
    appCategory: 'UtilitiesApplication',
  },
  '/kiem-dinh-nhan-xanh': {
    titleVi: 'Máy Đếm Lỗi Cà Phê Nhân Xanh Chuẩn SCA / CQI (350g) | ROAR COFFEE®',
    titleEn: 'SCA / CQI Green Coffee Defect Counter (350g Sample) | ROAR COFFEE®',
    descVi: 'Đếm lỗi Cat 1 & Cat 2 quy đổi Full Defect Equivalents chuẩn quốc tế, kiểm tra độ ẩm, cỡ sàng S18/S16 và in phiếu QC cà phê nhân xanh A4.',
    descEn: 'Count Category 1 & 2 green coffee defects into Full Defect Equivalents, check moisture & S18/S16 screen specs, and print A4 QC sheets.',
    schemaType: 'WebApplication',
    appCategory: 'BusinessApplication',
  },
  '/eudr-xuat-khau': {
    titleVi: 'Kiểm Tra Tọa Độ Xuất Khẩu Châu Âu EUDR (GeoJSON DDS) | ROAR COFFEE®',
    titleEn: 'EU EUDR Deforestation Coordinate & GeoJSON Checker | ROAR COFFEE®',
    descVi: 'Xác thực tọa độ WGS84 6 chữ số, tự tính diện tích hecta polygon >4ha chuẩn xuất khẩu Châu Âu EUDR và tải tệp .geojson nộp hồ sơ DDS.',
    descEn: 'Validate 6-decimal WGS84 farm coordinates, calculate polygon hectares for >4ha EU EUDR rules, and export compliant .geojson DDS files.',
    schemaType: 'WebApplication',
    appCategory: 'BusinessApplication',
  },
  '/cham-diem-mat-bang-quan': {
    titleVi: 'Chấm Điểm Mặt Bằng Mở Quán Café & So Sánh 3 Vị Trí | ROAR COFFEE®',
    titleEn: 'Café Site Location Scorecard & 3-Site Comparator | ROAR COFFEE®',
    descVi: 'Thẩm định mặt bằng mở quán cà phê qua 10 tiêu chí F&B, cảnh báo Red Flag, tính số ly tối thiểu trả tiền thuê nhà và so sánh trực quan 3 vị trí.',
    descEn: 'Score café locations across 10 F&B criteria, spot rental red flags, compute break-even daily cups for rent, and compare 3 sites side-by-side.',
    schemaType: 'WebApplication',
    appCategory: 'BusinessApplication',
    faqItems: [
      {
        qVi: 'Tiền thuê mặt bằng quán cà phê nên chiếm bao nhiêu phần trăm doanh thu?',
        aVi: 'Mức an toàn cho quán cà phê F&B là 10%–18% doanh thu dự kiến. Nếu vượt quá 22% doanh thu hoặc phải bán quá cao mới đủ trả tiền nhà, mặt bằng có rủi ro lớn.',
        qEn: 'What percentage of café revenue should rent ideally stay under?',
        aEn: 'A healthy café rent-to-revenue benchmark is 10%–18%. Exceeding 22% significantly increases cash-flow risk.',
      },
      {
        qVi: 'Những dấu hiệu Red Flag nào nên tránh khi thuê mặt bằng mở quán?',
        aVi: 'Cần cảnh giác đường một chiều không có chỗ đậu xe, tiền thuê vượt 20% doanh thu, chủ nhà không cho ký hợp đồng từ 2–3 năm trở lên hoặc vướng quy hoạch vỉa hè.',
        qEn: 'What site red flags should new café owners avoid?',
        aEn: 'Avoid one-way streets with no parking, rent above 20% of projected sales, and short leases under 2–3 years without renewal caps.',
      },
    ],
  },
  '/tinh-gia-san-tmdt': {
    titleVi: 'Tính Giá Bán & Phí Sàn Shopee, TikTok Shop, Lazada | ROAR COFFEE®',
    titleEn: 'Shopee, TikTok Shop & Lazada Margin & Break-Even ROAS | ROAR COFFEE®',
    descVi: 'Tính lãi ròng từng gói cà phê trên Shopee, TikTok Shop, Lazada & Website sau phí cố định, Freeship Xtra, hoa hồng KOC, thuế và ROAS hòa vốn.',
    descEn: 'Compute net profit per coffee bag on Shopee, TikTok Shop, Lazada & D2C after platform fees, KOC affiliate commissions, tax, and break-even ROAS.',
    schemaType: 'WebApplication',
    appCategory: 'FinanceApplication',
    faqItems: [
      {
        qVi: 'Làm sao tính ROAS hòa vốn khi chạy quảng cáo Shopee / TikTok Shop?',
        aVi: 'ROAS hòa vốn = Giá bán / Lợi nhuận gộp trước quảng cáo (sau khi trừ giá vốn, bao bì, phí sàn, Freeship Xtra, hoa hồng KOC và thuế).',
        qEn: 'How do you calculate break-even ROAS for Shopee or TikTok Shop?',
        aEn: 'Break-even ROAS equals selling price divided by pre-ad contribution margin after COGS, platform fees, affiliate commission, and taxes.',
      },
    ],
  },
  '/thiet-ke-tem-nhan-ca-phe': {
    titleVi: 'Thiết Kế & In Tem Nhãn Túi Cà Phê Nghị Định 43 + EAN-13 | ROAR COFFEE®',
    titleEn: 'Coffee Bag Thermal Label & GS1 EAN-13 Barcode Designer | ROAR COFFEE®',
    descVi: 'Kiểm tra đủ 7 thông tin bắt buộc Nghị định 43 trên bao bì cà phê, tạo mã vạch EAN-13 kèm QR truy xuất mẻ rang và tải file in nhiệt 50×70mm / 70×100mm.',
    descEn: 'Verify mandatory coffee packaging fields, generate GS1 EAN-13 barcodes with batch QR traceability, and print 50×70mm or 70×100mm thermal labels.',
    schemaType: 'WebApplication',
    appCategory: 'DesignApplication',
  },
  '/phan-tich-me-rang-ror': {
    titleVi: 'Phân Tích Mẻ Rang Cà Phê DTR% & Biểu Đồ RoR CSV | ROAR COFFEE®',
    titleEn: 'Artisan CSV Coffee Roast Curve, DTR% & RoR Analyzer | ROAR COFFEE®',
    descVi: 'Nạp file CSV từ Artisan/Cropster vẽ đường nhiệt Bean Temp × RoR, tính DTR%, hao hụt rang và tự động phát hiện lỗi Crash, Flick, Baking.',
    descEn: 'Import Artisan/Cropster roast CSV logs to chart Bean Temp × RoR, calculate DTR% & weight loss, and diagnose Crash, Flick, or Baking defects.',
    schemaType: 'WebApplication',
    appCategory: 'UtilitiesApplication',
  },
  '/chon-may-pha-ca-phe': {
    titleVi: 'Tư Vấn Chọn Máy Pha & Máy Xay Cà Phê Theo Ngân Sách | ROAR COFFEE®',
    titleEn: 'Espresso Machine & Grinder Recommender by Budget | ROAR COFFEE®',
    descVi: 'Gợi ý cấu hình máy pha Espresso, máy xay và hệ lọc nước tối ưu cho Gia đình, Văn phòng, Xe Take-away và Quán 1–2 Group kèm bảng hoàn vốn.',
    descEn: 'Match your budget and daily cup volume to the optimal espresso machine, burr grinder, water filter setup, and payback timeline.',
    schemaType: 'WebApplication',
    appCategory: 'BusinessApplication',
    faqItems: [
      {
        qVi: 'Quán bán 80–150 ly/ngày nên chọn máy pha cà phê 1 Group hay 2 Group?',
        aVi: 'Với công suất 80–150 ly/ngày và giờ cao điểm sáng đông khách, máy pha 1 Group nồi hơi lớn (≥4L) hoặc 2 Group Compact giúp giữ nhiệt ổn định và không bị hụt áp suất đánh sữa.',
        qEn: 'Should a café serving 80–150 cups/day pick a 1-Group or 2-Group espresso machine?',
        aEn: 'For 80–150 daily cups with morning rushes, a high-boiler 1-Group (≥4L) or Compact 2-Group machine ensures stable brew temp and steam power.',
      },
    ],
  },
  '/giai-phap': {
    titleVi: 'Chọn Cà Phê Rang Mộc Chuẩn Gu Theo Nhu Cầu (9 Chuyên Trang) | ROAR COFFEE®',
    titleEn: 'Curated Pure-Roasted Coffee Buying Guides by Brew & Need | ROAR COFFEE®',
    descVi: 'Tổng hợp 9 chuyên trang giải pháp chọn cà phê rang mộc ROAR: pha phin, pha máy Espresso cho quán, Robusta Honey, Arabica Cầu Đất, Eat-Clean, văn phòng & giao nhanh TPHCM/Hà Nội.',
    descEn: 'Explore 9 curated ROAR COFFEE® buying hubs for Phin, commercial Espresso, Honey Robusta, Cau Dat Arabica, Eat-Clean, offices, and express city delivery.',
    schemaType: 'OfferCatalog',
  },
  '/so-sanh-chi-phi-1-ly': {
    titleVi: 'Tính Chi Phí Uống Cà Phê Quán vs Tự Pha 1 Năm Tiết Kiệm Bao Nhiêu? | ROAR',
    titleEn: 'Annual Café Spending vs Home-Brew Coffee Savings Calculator | ROAR COFFEE®',
    descVi: 'Nhập số ly cà phê mua ngoài mỗi ngày để biết 1 năm bạn tốn bao nhiêu tiền, quy đổi ra chuyến đi Đà Lạt / chỉ vàng, tải Hóa Đơn Tiết Kiệm 9:16 và nhận mã ROARSAVE30.',
    descEn: 'Calculate your annual café & delivery spend vs home-brewing ROAR Pure Roast, export a 9:16 Savings Receipt Story card, and unlock voucher ROARSAVE30.',
    schemaType: 'WebApplication',
    appCategory: 'FinanceApplication',
    faqItems: [
      {
        qVi: 'Tự pha 1 ly cà phê rang mộc tại nhà hết bao nhiêu tiền?',
        aVi: 'Với định lượng 20–25g bột cà phê rang mộc ROAR (túi 500g khoảng 185.000₫–235.000₫), giá vốn 1 ly cà phê đen hoặc sữa đá tự pha chỉ từ 7.500₫–9.500₫, rẻ hơn 4–6 lần so với mua ngoài.',
        qEn: 'How much does 1 cup of home-brewed pure-roasted coffee cost?',
        aEn: 'Using 20–25g of ROAR Pure Roast grounds, each home-brewed cup costs roughly 7,500–9,500 VND — saving 70–85% versus café or delivery prices.',
      },
      {
        qVi: '1 năm tự pha cà phê thay vì mua ngoài có thể tiết kiệm được bao nhiêu?',
        aVi: 'Nếu bạn uống 1 ly 45.000₫ mỗi ngày, chuyển sang tự pha rang mộc tại nhà/văn phòng giúp tiết kiệm hơn 12–13 triệu đồng mỗi năm — tương đương 2 chuyến du lịch Đà Lạt hoặc hơn 1 chỉ vàng.',
        qEn: 'How much can home-brewing save over a full year?',
        aEn: 'Swapping a daily 45,000 VND café cup for home-brewed ROAR coffee saves over 12–13 million VND per year.',
      },
      {
        qVi: 'Không có thời gian pha phin buổi sáng thì chọn loại nào nhanh nhất?',
        aVi: 'Cà phê Phin Giấy ROAR chỉ mất 90 giây rót nước nóng, không cần rửa phin mà vẫn 100% cà phê rang xay thật, chi phí chỉ khoảng 10.000₫–12.000₫/ly.',
        qEn: 'What is the fastest additive-free option for busy mornings?',
        aEn: 'ROAR Drip Bag Coffee brews 100% real ground coffee in 90 seconds with zero cleanup for ~10,000–12,000 VND per cup.',
      },
    ],
  },
  '/mo-khoa-qua-nhom': {
    titleVi: 'Rủ 2 Bạn Mở Khóa Quà Nhóm — Voucher 50K Hoặc Hộp Phin Giấy 0₫ | ROAR',
    titleEn: 'Invite 2 Friends to Unlock Group Coffee Rewards (50K Off / Free Drip Box) | ROAR',
    descVi: 'Tạo phòng nhóm 3 người nhận mã QR chia sẻ Zalo/Messenger. Khi đủ 3/3 thành viên, cả nhóm đồng loạt mở khóa mã ROARNHOM50 (-50K) hoặc ROARPHINGIAY0D.',
    descEn: 'Create a 3-slot coffee reward room with an instant QR code. Once 2 friends join, all 3 unlock ROARNHOM50 (-50K VND) or ROARPHINGIAY0D.',
    schemaType: 'WebApplication',
    appCategory: 'LifestyleApplication',
  },
  '/tuyen-koc-ctv': {
    titleVi: 'Tuyển KOC & Cộng Tác Viên Bán Cà Phê Không Cần Vốn — Hoa Hồng 8% | ROAR',
    titleEn: 'Zero-Capital Coffee Affiliate & KOC Program — Earn 8% Commission | ROAR COFFEE®',
    descVi: 'Làm CTV / KOC bán cà phê rang mộc ROAR không cần vốn, không ôm hàng: tính thu nhập thụ động, lấy kho kịch bản TikTok 15s và tạo Link/QR giới thiệu trong 10 giây.',
    descEn: 'Join the ROAR COFFEE® zero-capital KOC & affiliate program: estimate monthly earnings, copy 15s TikTok scripts, and generate your tracking QR in 10 seconds.',
    schemaType: 'WebApplication',
    appCategory: 'BusinessApplication',
    faqItems: [
      {
        qVi: 'Làm Cộng Tác Viên / KOC bán cà phê ROAR có cần bỏ vốn nhập hàng không?',
        aVi: 'Hoàn toàn 0₫ vốn và không cần ôm hàng. Bạn chỉ cần tạo Link/QR Gian Hàng Đại Sứ cá nhân; khi khách đặt hàng qua link, ROAR trực tiếp rang mới, đóng gói giao hàng và cộng tự động 8% hoa hồng vào Ví ROAR.',
        qEn: 'Do I need upfront capital or inventory to join ROAR KOC / Affiliate?',
        aEn: 'Zero capital required. Share your personal tracking link or QR code; ROAR roasts and ships every order while crediting 8% commission automatically.',
      },
    ],
  },
};

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLinkTag(rel: string, href: string, hreflang?: string) {
  if (typeof document === 'undefined') return;
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`;
  let el = document.head.querySelector(selector) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    if (hreflang) el.setAttribute('hreflang', hreflang);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function upsertJsonLd(scriptId: string, payload: Record<string, unknown> | null) {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById(scriptId);
  if (!payload) {
    existing?.remove();
    return;
  }
  const el = (existing || document.createElement('script')) as HTMLScriptElement;
  el.id = scriptId;
  el.type = 'application/ld+json';
  el.textContent = JSON.stringify(payload);
  if (!existing) document.head.appendChild(el);
}

function syncBreadcrumbJsonLd(origin: string, cleanPath: string, title: string, lang: Lang, noIndex?: boolean) {
  if (noIndex || cleanPath === '/') {
    upsertJsonLd('roar-breadcrumb-jsonld', null);
    return;
  }
  const homeUrl = lang === 'en' ? `${origin}/en` : `${origin}/`;
  const currentUrl = lang === 'en' ? `${origin}/en${cleanPath}` : `${origin}${cleanPath}`;
  const cleanLabel = title.split('|')[0].split('—')[0].trim() || 'ROAR COFFEE®';
  const items: Array<Record<string, unknown>> = [
    {
      '@type': 'ListItem',
      position: 1,
      name: lang === 'en' ? 'Home' : 'Trang chủ',
      item: homeUrl,
    },
  ];
  if (cleanPath.startsWith('/coffee/') || cleanPath.startsWith('/product/')) {
    items.push({
      '@type': 'ListItem',
      position: 2,
      name: lang === 'en' ? 'Shop' : 'Cửa hàng',
      item: lang === 'en' ? `${origin}/en/shop` : `${origin}/shop`,
    });
    items.push({ '@type': 'ListItem', position: 3, name: cleanLabel, item: currentUrl });
  } else if (cleanPath.startsWith('/journal/')) {
    items.push({
      '@type': 'ListItem',
      position: 2,
      name: lang === 'en' ? 'Journal' : 'Tạp chí',
      item: lang === 'en' ? `${origin}/en/journal` : `${origin}/journal`,
    });
    items.push({ '@type': 'ListItem', position: 3, name: cleanLabel, item: currentUrl });
  } else if (cleanPath.startsWith('/ban-tin-thi-truong/')) {
    items.push({
      '@type': 'ListItem',
      position: 2,
      name: lang === 'en' ? 'Market Bulletin' : 'Bản tin thị trường',
      item: lang === 'en' ? `${origin}/en/ban-tin-thi-truong` : `${origin}/ban-tin-thi-truong`,
    });
    items.push({ '@type': 'ListItem', position: 3, name: cleanLabel, item: currentUrl });
  } else if (cleanPath.startsWith('/play/')) {
    items.push({
      '@type': 'ListItem',
      position: 2,
      name: 'ROAR Play',
      item: lang === 'en' ? `${origin}/en/play` : `${origin}/play`,
    });
    items.push({ '@type': 'ListItem', position: 3, name: cleanLabel, item: currentUrl });
  } else {
    items.push({ '@type': 'ListItem', position: 2, name: cleanLabel, item: currentUrl });
  }

  upsertJsonLd('roar-breadcrumb-jsonld', {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items,
  });
}

export function updateCustomSeoHead(opts: {
  title: string;
  description: string;
  pathname: string;
  type?: 'website' | 'product' | 'article';
  imageUrl?: string;
  noIndex?: boolean;
}) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const isEn = /^\/en(?:\/|$)/.test(opts.pathname);
  const cleanPath = resolveCanonicalCleanPath(stripLocalePrefix(opts.pathname));
  const origin = getSeoOrigin();
  const viHref = `${origin}${cleanPath === '/' ? '/' : cleanPath}`;
  const enHref = `${origin}${cleanPath === '/' ? '/en' : `/en${cleanPath}`}`;
  const canonicalUrl = isEn ? enHref : viHref;

  document.documentElement.lang = isEn ? 'en' : 'vi';
  document.title = opts.title;
  upsertMetaTag('name', 'description', opts.description);
  upsertMetaTag('property', 'og:type', opts.type || 'website');
  upsertMetaTag('property', 'og:title', opts.title);
  upsertMetaTag('property', 'og:description', opts.description);
  upsertMetaTag('property', 'og:url', canonicalUrl);
  upsertMetaTag('property', 'og:locale', isEn ? 'en_US' : 'vi_VN');
  upsertMetaTag('name', 'twitter:title', opts.title);
  upsertMetaTag('name', 'twitter:description', opts.description);
  upsertMetaTag(
    'name',
    'robots',
    opts.noIndex
      ? 'noindex, nofollow'
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
  );
  if (opts.imageUrl) {
    upsertMetaTag('property', 'og:image', opts.imageUrl);
    upsertMetaTag('name', 'twitter:image', opts.imageUrl);
  }
  upsertLinkTag('canonical', canonicalUrl);
  upsertLinkTag('alternate', viHref, 'vi');
  upsertLinkTag('alternate', enHref, 'en');
  upsertLinkTag('alternate', viHref, 'x-default');
  syncBreadcrumbJsonLd(origin, cleanPath, opts.title, isEn ? 'en' : 'vi', opts.noIndex);
}

export function applyRouteSeo(pathname: string, lang: Lang): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const isEn = lang === 'en' || /^\/en(?:\/|$)/.test(pathname);
  const rawCleanPath = stripLocalePrefix(pathname);
  const cleanPath = resolveCanonicalCleanPath(rawCleanPath);

  const origin = getSeoOrigin();
  const viHref = `${origin}${cleanPath === '/' ? '/' : cleanPath}`;
  const enHref = `${origin}${cleanPath === '/' ? '/en' : `/en${cleanPath}`}`;
  const canonicalUrl = isEn ? enHref : viHref;

  document.documentElement.lang = isEn ? 'en' : 'vi';
  upsertLinkTag('canonical', canonicalUrl);
  upsertLinkTag('alternate', viHref, 'vi');
  upsertLinkTag('alternate', enHref, 'en');
  upsertLinkTag('alternate', viHref, 'x-default');
  upsertMetaTag('property', 'og:locale', isEn ? 'en_US' : 'vi_VN');

  // Detail pages manage their own dynamic Product/Article/HowTo/CollectionPage titles & JSON-LD
  if (
    cleanPath.startsWith('/product/') ||
    cleanPath.startsWith('/journal/') ||
    cleanPath.startsWith('/brewing-handbook/') ||
    cleanPath.startsWith('/cam-nang-pha-che/') ||
    cleanPath.startsWith('/giai-phap/') ||
    Boolean(findSeoLandingHub(cleanPath)) ||
    cleanPath === '/about'
  ) {
    return;
  }

  let matched: RouteSeoMeta | undefined = STATIC_ROUTE_SEO[cleanPath] || STATIC_ROUTE_SEO[rawCleanPath];

  // Dynamic per-game SEO for all 101 ROAR games (/play/:gameSlug)
  if (!matched && (cleanPath.startsWith('/play/') || rawCleanPath.startsWith('/tro-choi/'))) {
    const slug = cleanPath.replace(/^\/(?:play|tro-choi)\//, '').split('/')[0];
    const gameKey = resolveGameKeyFromParam(slug);
    const cfg = gameKey ? DEFAULT_GAME_CONFIGS.find((g) => g.game_key === gameKey) : undefined;
    if (cfg) {
      matched = {
        titleVi: `${cfg.title_vi} — Chơi Miễn Phí Săn Quà | ROAR COFFEE®`,
        titleEn: `${cfg.title_en} — Play Free & Win Coffee | ROAR COFFEE®`,
        descVi: cfg.subtitle_vi || `Chơi ngay ${cfg.title_vi} trên ROAR COFFEE® để tích điểm thưởng, đổi voucher giảm giá và săn quà cà phê rang mộc.`,
        descEn: cfg.subtitle_en || `Play ${cfg.title_en} on ROAR COFFEE® to earn loyalty points, unlock discount vouchers, and win roasted coffee.`,
      };
      upsertJsonLd('roar-game-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'VideoGame',
        name: isEn ? cfg.title_en : cfg.title_vi,
        description: isEn ? matched.descEn : matched.descVi,
        applicationCategory: 'Game',
        operatingSystem: 'Web Browser',
        url: canonicalUrl,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'VND' },
        publisher: { '@type': 'Organization', name: 'ROAR COFFEE®' },
      });
    }
  } else {
    upsertJsonLd('roar-game-jsonld', null);
  }

  if (!matched && cleanPath.startsWith('/personalities/')) {
    matched = STATIC_ROUTE_SEO['/personalities'];
  } else if (
    !matched &&
    (cleanPath.startsWith('/admin') ||
      cleanPath.startsWith('/proposal/') ||
      cleanPath.startsWith('/invite/') ||
      cleanPath.startsWith('/ref/') ||
      cleanPath.startsWith('/qr/') ||
      cleanPath.startsWith('/join/') ||
      (/^\/gift\/[^/]+$/.test(cleanPath) &&
        !['/gift/templates', '/gift/personality', '/gift/business'].includes(cleanPath)))
  ) {
    const isAdmin = cleanPath.startsWith('/admin');
    matched = {
      titleVi: isAdmin ? 'Quản trị Hệ thống CMS | ROAR COFFEE®' : 'Trang Cá Nhân Hóa | ROAR COFFEE®',
      titleEn: isAdmin ? 'ROAR COFFEE® CMS Admin' : 'Private Link | ROAR COFFEE®',
      descVi: 'Liên kết cá nhân hóa trên hệ thống ROAR COFFEE®.',
      descEn: 'Personalized private link on ROAR COFFEE®.',
      noIndex: true,
    };
  }

  const resolved = matched || DEFAULT_SEO;
  const title = isEn ? resolved.titleEn : resolved.titleVi;
  const desc = isEn ? resolved.descEn : resolved.descVi;

  document.title = title;
  upsertMetaTag('name', 'description', desc);
  upsertMetaTag('property', 'og:type', 'website');
  upsertMetaTag('property', 'og:title', title);
  upsertMetaTag('property', 'og:description', desc);
  upsertMetaTag('property', 'og:url', canonicalUrl);
  upsertMetaTag('name', 'twitter:title', title);
  upsertMetaTag('name', 'twitter:description', desc);
  upsertMetaTag(
    'name',
    'robots',
    resolved.noIndex
      ? 'noindex, nofollow'
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
  );
  syncBreadcrumbJsonLd(origin, cleanPath, title, isEn ? 'en' : 'vi', resolved.noIndex);

  // Dynamic WebApplication / OfferCatalog Schema.org JSON-LD for high-intent tools & landing page
  if (!resolved.noIndex && resolved.schemaType === 'WebApplication') {
    upsertJsonLd('roar-route-schema-jsonld', {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: title.split('|')[0].trim(),
      description: desc,
      url: canonicalUrl,
      applicationCategory: resolved.appCategory || 'UtilitiesApplication',
      operatingSystem: 'All',
      inLanguage: isEn ? 'en-US' : 'vi-VN',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'VND',
      },
      publisher: { '@type': 'Organization', name: 'ROAR COFFEE®', url: origin },
    });
  } else if (!resolved.noIndex && resolved.schemaType === 'OfferCatalog') {
    upsertJsonLd('roar-route-schema-jsonld', {
      '@context': 'https://schema.org',
      '@type': 'OfferCatalog',
      name: title.split('|')[0].trim(),
      description: desc,
      url: canonicalUrl,
      provider: { '@type': 'Organization', name: 'ROAR COFFEE®', url: origin },
    });
  } else {
    upsertJsonLd('roar-route-schema-jsonld', null);
  }

  // Dynamic FAQPage Schema.org JSON-LD for Google Rich Results
  if (!resolved.noIndex && resolved.faqItems && resolved.faqItems.length > 0) {
    upsertJsonLd('roar-route-faq-jsonld', {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: resolved.faqItems.map((item) => ({
        '@type': 'Question',
        name: isEn ? item.qEn : item.qVi,
        acceptedAnswer: {
          '@type': 'Answer',
          text: isEn ? item.aEn : item.aVi,
        },
      })),
    });
  } else {
    upsertJsonLd('roar-route-faq-jsonld', null);
  }
}
