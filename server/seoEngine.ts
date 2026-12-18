import type Database from 'better-sqlite3';
import type express from 'express';
import { BREWING_HANDBOOK_ARTICLES } from '../src/data/brewingHandbook.ts';
import { DEFAULT_GAME_CONFIGS, GAME_URL_SLUGS, resolveGameKeyFromParam, type GameKey } from '../src/lib/gamesCatalog.ts';

export const CANONICAL_PUBLIC_STATIC_ROUTES: Array<{
  path: string;
  priority: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
}> = [
  {
    path: '/',
    priority: '1.0',
    changefreq: 'daily',
    titleVi: 'ROAR COFFEE® — Cà Phê Rang Mộc Tây Nguyên & Xuất Khẩu B2B',
    titleEn: 'ROAR COFFEE® — Vietnamese Highland Roasted Coffee & B2B Export',
    descVi: 'ROAR COFFEE® — Cà phê rang mộc Tây Nguyên nguyên chất: Rang Xay, Hạt Rang S18, Phin Giấy, Nhân Xanh 27 SKU (Natural, Honey, CBU) & Hòa Tan cao cấp.',
    descEn: 'ROAR COFFEE® — Distinctive Vietnamese highland coffee: Roasted blends, S18 whole beans, Drip Bags, 27-SKU green coffee matrix & B2B export.',
  },
  {
    path: '/shop',
    priority: '0.9',
    changefreq: 'daily',
    titleVi: 'Cửa Hàng Cà Phê Chính Thức | ROAR COFFEE®',
    titleEn: 'Official Coffee Storefront | ROAR COFFEE®',
    descVi: 'Mua sắm cà phê rang xay, cà phê hạt rang 5 mức giá kg, phin giấy, nhân xanh B2B, hòa tan Silver/Gold, tiêu Tây Nguyên & Gift Voucher ROAR COFFEE®.',
    descEn: 'Shop roasted coffee, 5-tier volume whole beans, drip bags, B2B green coffee, instant collections, highland pepper & ROAR gift vouchers.',
  },
  {
    path: '/coffee/roasted',
    priority: '0.9',
    changefreq: 'weekly',
    titleVi: 'Cà Phê Rang Xay 100% Rang Mộc | ROAR COFFEE®',
    titleEn: '100% Pure Roasted Ground Coffee | ROAR COFFEE®',
    descVi: 'Tuyển chọn các dòng cà phê rang xay ROAR: Robusta Đậm, Arabica Cầu Đất, Gu Việt Phin & Espresso rang mộc nguyên chất.',
    descEn: 'Explore freshly roasted Vietnamese ground coffee blends crafted for Phin, Espresso, and Pour-Over rituals.',
  },
  {
    path: '/coffee/roasted-beans',
    priority: '0.9',
    changefreq: 'weekly',
    titleVi: 'Cà Phê Hạt Rang S18 Giá Sỉ Theo Kg | ROAR COFFEE®',
    titleEn: 'Whole Roasted Coffee Beans S18 (5-Tier Kg Pricing) | ROAR COFFEE®',
    descVi: 'Bảng giá sỉ & lẻ cà phê hạt rang Robusta, Arabica và Espresso nguyên chất theo 5 mốc sản lượng từ 1kg đến ≥100kg cho quán cà phê.',
    descEn: '5-tier wholesale & retail kg pricing on fresh S18 whole roasted beans for cafés, offices, and HORECA partners.',
  },
  {
    path: '/coffee/ca-phe-phin-giay',
    priority: '0.9',
    changefreq: 'weekly',
    titleVi: 'Cà Phê Phin Giấy ROAR — Đậm Vị, Gu Việt, Vị Thanh | ROAR COFFEE®',
    titleEn: 'ROAR Drip Bag Coffee — Bold, Vietnamese & Bright | ROAR COFFEE®',
    descVi: 'Cà phê phin giấy tiện lợi pha chuẩn trong 60 giây: Đậm Vị, Gu Việt, Vị Thanh — Hộp 10 phin dùng thử hoặc túi zip 30 phin tiết kiệm.',
    descEn: 'Individually sealed specialty drip bag coffee brewed in 60 seconds — available in 10-bag tasting boxes and 30-bag pouches.',
  },
  {
    path: '/coffee/green-beans',
    priority: '0.9',
    changefreq: 'weekly',
    titleVi: 'Ma Trận 27 SKU Cà Phê Nhân Xanh Xuất Khẩu | ROAR COFFEE®',
    titleEn: '27-SKU Vietnamese Green Coffee Export Matrix | ROAR COFFEE®',
    descVi: 'Tra cứu thông số kỹ thuật 27 dòng cà phê nhân xanh Robusta, Arabica, Culi cỡ sàng S14/S16/S18 (Natural, Honey, Washed CBU) chuẩn COA.',
    descEn: 'Inspect export specs and request B2B quotes across 27 Vietnamese green coffee configurations (S14–S18, NAT/HON/CBU).',
  },
  {
    path: '/coffee/green-coffee',
    priority: '0.8',
    changefreq: 'weekly',
    titleVi: 'Cà Phê Nhân Xanh Cao Nguyên B2B | ROAR COFFEE®',
    titleEn: 'Vietnamese Highland Green Coffee B2B | ROAR COFFEE®',
    descVi: 'Nguồn cung cà phê nhân xanh Tây Nguyên đạt chuẩn ẩm, mật độ và truy xuất vùng trồng Đắk Lắk – Lâm Đồng.',
    descEn: 'Traceable Central Highlands green coffee beans with verified moisture, screen grading, and COA documentation.',
  },
  {
    path: '/coffee/instant',
    priority: '0.9',
    changefreq: 'weekly',
    titleVi: 'Cà Phê Hòa Tan ROAR 3 in 1, Đen & Cà Phê Muối | ROAR COFFEE®',
    titleEn: 'ROAR Instant Coffee — 3-in-1, Black & Salted | ROAR COFFEE®',
    descVi: 'Bộ sưu tập cà phê hòa tan ROAR Silver & Gold: 3 in 1, Cà Phê Muối, Cà Phê Sữa Đá và Đen Hòa Tan đậm vị pha nhanh mọi nơi.',
    descEn: 'ROAR Silver & Gold instant coffee sticks: 3-in-1, Salted Coffee, Vietnamese Iced Milk, and rich Black Instant.',
  },
  {
    path: '/coffee/pepper',
    priority: '0.8',
    changefreq: 'weekly',
    titleVi: 'Tiêu Đen & Tiêu Sọ Đắk Lắk Cao Cấp | ROAR COFFEE®',
    titleEn: 'Dak Lak Highland Black & White Pepper | ROAR COFFEE®',
    descVi: 'Hạt tiêu chín cây Đắk Lắk thơm nồng tự nhiên, lọ xay sẵn 45g/90g và lọ cối xay 70g tiện lợi chuẩn xuất khẩu.',
    descEn: 'Sun-dried Dak Lak highland black and white peppercorns in 45g/90g jars and 70g ceramic grinders.',
  },
  {
    path: '/coffee/nuts-snacks-cacao',
    priority: '0.8',
    changefreq: 'weekly',
    titleVi: 'Hạt Dinh Dưỡng, Trái Cây Sấy & Cacao Tây Nguyên | ROAR COFFEE®',
    titleEn: 'Highland Nuts, Dried Fruit & Pure Cacao | ROAR COFFEE®',
    descVi: 'Hạt điều rang củi, mắc ca Đắk Lắk, xoài sấy dẻo và bột cacao nguyên chất Tây Nguyên thưởng thức cùng cà phê ROAR.',
    descEn: 'Wood-roasted cashews, Dak Lak macadamia, dried mango, and pure highland cacao crafted to pair with ROAR Coffee.',
  },
  {
    path: '/coffee/gift-vouchers',
    priority: '0.8',
    changefreq: 'weekly',
    titleVi: 'Quà Tặng Cà Phê, Merchandise & Gift Voucher | ROAR COFFEE®',
    titleEn: 'Coffee Merchandise & Digital Gift Vouchers | ROAR COFFEE®',
    descVi: 'Phin đồng, ly giữ nhiệt, bình pha cà phê, bộ quà Tết và E-Voucher ROAR COFFEE® gửi tặng bạn bè và đối tác.',
    descEn: 'Artisan phin filters, tumblers, signature gift boxes, and digital ROAR COFFEE® vouchers.',
  },
  {
    path: '/personalities',
    priority: '0.8',
    changefreq: 'monthly',
    titleVi: '8 Linh Vật Bản Sắc Cà Phê | ROAR COFFEE®',
    titleEn: 'Eight Brand Mascots & Roast Characters | ROAR COFFEE®',
    descVi: 'Khám phá 8 linh vật biểu trưng cho 8 phong vị rang xay ROAR COFFEE®: Rồng, Hổ, Sư Tử, Báo Đen, Sói, Đại Bàng, Bò Tót và Gấu.',
    descEn: 'Meet the 8 ROAR COFFEE® mascots representing 8 distinct Vietnamese roast personalities.',
  },
  {
    path: '/origins',
    priority: '0.8',
    changefreq: 'monthly',
    titleVi: 'Vùng Nguyên Liệu Cà Phê Tây Nguyên & Sơn La | ROAR COFFEE®',
    titleEn: 'Vietnamese Coffee Origins — Dak Lak, Cau Dat & Son La | ROAR COFFEE®',
    descVi: 'Bản đồ vùng trồng cà phê đặc sản Việt Nam: Buôn Ma Thuột Đắk Lắk, Cầu Đất Đà Lạt 1.500m, Di Linh, Gia Lai và Sơn La.',
    descEn: 'Interactive Vietnam coffee origin atlas covering Buon Ma Thuot, Cau Dat 1,500m, Di Linh, Pleiku, and Son La.',
  },
  {
    path: '/farm-to-cup',
    priority: '0.8',
    changefreq: 'monthly',
    titleVi: 'Hành Trình Từ Nông Trại Đến Tách Cà Phê | ROAR COFFEE®',
    titleEn: 'From Highland Farm to Your Cup | ROAR COFFEE®',
    descVi: 'Quy trình hái chín 98%, sơ chế Natural/Honey/Washed, kiểm soát đường cong rang RoR và truy xuất lô rang minh bạch tại ROAR COFFEE®.',
    descEn: '98% ripe-cherry harvest, Natural/Honey/Washed processing, precision RoR drum roasting, and transparent batch traceability.',
  },
  {
    path: '/brewing',
    priority: '0.8',
    changefreq: 'monthly',
    titleVi: 'Hướng Dẫn Pha Cà Phê Phin, Espresso & Pour-Over | ROAR COFFEE®',
    titleEn: 'Vietnamese Phin, Espresso & Pour-Over Brewing Guide | ROAR COFFEE®',
    descVi: 'Chuẩn hóa tỷ lệ gram cà phê, nhiệt độ nước và thời gian chiết xuất cho Phin Việt Nam, Espresso, V60 và Cold Brew ngon như quán.',
    descEn: 'Master exact coffee-to-water ratios, water temperatures, and extraction times for Phin, Espresso, V60, and Cold Brew.',
  },
  {
    path: '/brewing-handbook',
    priority: '0.9',
    changefreq: 'weekly',
    titleVi: 'Cẩm Nang Pha Chế Cà Phê Chuyên Sâu (15+ Công Thức) | ROAR COFFEE®',
    titleEn: 'Complete Coffee Brewing Handbook (15+ Recipes) | ROAR COFFEE®',
    descVi: 'Bộ cẩm nang pha cà phê toàn diện từ Phin truyền thống, Espresso 9-Bar, V60 4:6, AeroPress đến Cold Brew cam sả và Dirty Coffee.',
    descEn: 'In-depth specialty brewing guides covering Phin, 9-Bar Espresso, V60 4:6, AeroPress, Cold Brew, and Dirty Coffee.',
  },
  {
    path: '/about',
    priority: '0.8',
    changefreq: 'monthly',
    titleVi: 'Về ROAR COFFEE® — Khơi Bản Lĩnh. Đậm Chất Riêng.',
    titleEn: 'About ROAR COFFEE® — Igniting Courage. Defining Character.',
    descVi: 'Câu chuyện thương hiệu ROAR COFFEE® nâng tầm giá trị cà phê Việt Nam từ nông trại Tây Nguyên ra thế giới.',
    descEn: 'The story behind ROAR COFFEE® elevating Vietnamese specialty and commercial coffee from highland farms to global markets.',
  },
  {
    path: '/signature-reserve',
    priority: '0.8',
    changefreq: 'weekly',
    titleVi: 'ROAR Signature Reserve — Bộ Sưu Tập Rang Giới Hạn | ROAR COFFEE®',
    titleEn: 'ROAR Signature Reserve — Micro-Lot Coffee | ROAR COFFEE®',
    descVi: 'Các lô hạt Cầu Đất & Đắk Lắk micro-lot rang giới hạn theo mùa với hương hoa quả chín và hậu vị kéo dài.',
    descEn: 'Seasonal limited-release micro-lot Vietnamese coffees from Cau Dat and Dak Lak with vibrant aromatic complexity.',
  },
  {
    path: '/promotions',
    priority: '0.9',
    changefreq: 'daily',
    titleVi: 'Ưu Đãi & Mã Giảm Giá Cà Phê ROAR Mới Nhất | ROAR COFFEE®',
    titleEn: 'Latest Coffee Promotions & Discount Codes | ROAR COFFEE®',
    descVi: 'Săn voucher giảm đến 15%, miễn phí vận chuyển, combo tiết kiệm và quà tặng thành viên ROAR Club mỗi tuần.',
    descEn: 'Claim up to 15% off promo codes, free shipping offers, seasonal coffee bundles, and ROAR Club member perks.',
  },
  {
    path: '/he-thong-cua-hang',
    priority: '0.8',
    changefreq: 'weekly',
    titleVi: 'Hệ Thống Cửa Hàng & Xưởng Rang ROAR COFFEE®',
    titleEn: 'ROAR COFFEE® Store Locator & Flagship Roastery',
    descVi: 'Địa chỉ hệ thống quán, phòng thử nếm Cupping và xưởng rang ROAR COFFEE® tại TP.HCM, Đắk Lắk và Đà Lạt.',
    descEn: 'Find ROAR COFFEE® flagship cafés, tasting showrooms, and roasteries in Ho Chi Minh City, Dak Lak, and Da Lat.',
  },
  {
    path: '/qua-tang-doanh-nghiep',
    priority: '0.8',
    changefreq: 'weekly',
    titleVi: 'Quà Tặng Cà Phê Doanh Nghiệp In Logo | ROAR COFFEE®',
    titleEn: 'Corporate Coffee Gifting & Custom Logo Sets | ROAR COFFEE®',
    descVi: 'Giải pháp hộp quà cà phê doanh nghiệp in logo riêng, thiệp sáp niêm phong và chiết khấu sỉ từ 20 hộp xuất hóa đơn VAT.',
    descEn: 'Custom-branded corporate coffee gift sets with wax-seal cards, VAT invoices, and tiered pricing from 20 boxes.',
  },
  {
    path: '/moi-ban',
    priority: '0.8',
    changefreq: 'weekly',
    titleVi: 'Mở Thẻ Thành Viên 1 Chạm & QR F1/F2 | ROAR COFFEE®',
    titleEn: '1-Click Instant Membership & F1/F2 QR Pass | ROAR COFFEE®',
    descVi: 'Chạm 1 lần hoặc quét QR nhận ngay Thẻ Thành Viên ROAR Club, điểm thưởng chào mừng, mã giảm 15% và hoa hồng F1/F2.',
    descEn: 'One click or QR scan for instant ROAR Club membership, welcome points, 15% off first order, and F1/F2 rewards.',
  },
  {
    path: '/partners',
    priority: '0.9',
    changefreq: 'weekly',
    titleVi: 'Đối Tác Sỉ Quán Café, HORECA & Đại Lý B2B | ROAR COFFEE®',
    titleEn: 'Wholesale Café, HORECA & B2B Coffee Partners | ROAR COFFEE®',
    descVi: 'Nguồn cung cà phê hạt rang giá sỉ ổn định, hỗ trợ mẫu thử, đào tạo Barista và tài liệu bán hàng cho quán café & đại lý.',
    descEn: 'Consistent wholesale roasted coffee supply, free sample kits, barista training, and partner enablement for cafés.',
  },
  {
    path: '/mau-thu-quan-cafe',
    priority: '0.9',
    changefreq: 'weekly',
    titleVi: 'Nhận Bộ Mẫu Thử Quán Café & Báo Giá Sỉ Hạt Rang (PDF) | ROAR COFFEE®',
    titleEn: 'Free Café Coffee Sample Kit & Instant Wholesale Quote (PDF) | ROAR COFFEE®',
    descVi: 'Chọn mô hình quán và sản lượng ly/ngày để nhận bộ 3 mẫu thử 200g rang mới trong 48h kèm giá vốn trên từng ly và bảng báo giá sỉ PDF chính thức.',
    descEn: 'Select your café model and daily volume to get 3 freshly roasted 200g samples, cost-per-cup math, and an instant printable wholesale quote.',
  },
  {
    path: '/ai-barista-lens',
    priority: '0.85',
    changefreq: 'weekly',
    titleVi: 'ROAR AI Barista Lens — Soi Hạt Rang, Crema Espresso & Cỡ Xay Bằng AI | ROAR COFFEE®',
    titleEn: 'ROAR AI Barista Lens — AI Espresso Crema, Roast & Grind Analyzer | ROAR COFFEE®',
    descVi: 'Tải ảnh lớp crema Espresso, hạt cà phê rang hoặc bột xay để AI Barista phân tích độ chiết xuất, đề xuất 3 bước tinh chỉnh máy pha và gợi ý dòng hạt ROAR phù hợp.',
    descEn: 'Upload a photo of espresso crema, roasted beans, or coffee grounds for instant AI extraction scoring, 3-step dial-in adjustments, and ROAR bean matching.',
  },
  {
    path: '/3d-studio',
    priority: '0.8',
    changefreq: 'weekly',
    titleVi: 'Studio 3D 360° — Xoay Bao Bì Hạt Rang & Hộp Quà Doanh Nghiệp | ROAR COFFEE®',
    titleEn: '360° 3D Packaging & Luxury Gift Box Studio | ROAR COFFEE®',
    descVi: 'Trải nghiệm xoay 360° túi cà phê van 1 chiều và hộp quà nam châm Signature Reserve với 4 chất liệu Lục Bảo, Đen Huyền, Kraft và Vàng Champagne.',
    descEn: 'Interactive 360° 3D showcase of ROAR one-way valve pouches and magnetic collector gift boxes in four curated material finishes.',
  },
  {
    path: '/chuoi-quan-chi-nhanh',
    priority: '0.82',
    changefreq: 'weekly',
    titleVi: 'Cổng Đặt Hàng Chuỗi Quán & Đa Chi Nhánh B2B | ROAR COFFEE®',
    titleEn: 'Multi-Branch Café Chain Ordering Portal & Ledger | ROAR COFFEE®',
    descVi: 'Quản lý chi nhánh chuỗi quán café, đặt đơn cấp bù PO tự động áp dụng bảng giá sỉ 5 bậc theo kg và đối soát sổ tổng hợp đơn hàng toàn chuỗi.',
    descEn: 'Manage multiple café chain locations, submit volume-tiered wholesale restock POs, and print a unified multi-branch ledger.',
  },
  {
    path: '/so-sanh-ca-phe',
    priority: '0.84',
    changefreq: 'weekly',
    titleVi: 'So Sánh Hương Vị Cà Phê & Giá Vốn Mỗi Ly (Radar 5 Trục) | ROAR COFFEE®',
    titleEn: 'Side-by-Side Coffee Sensory Radar & Cost-per-Cup Matrix | ROAR COFFEE®',
    descVi: 'So sánh tối đa 3 dòng cà phê ROAR trực quan qua biểu đồ Radar 5 trục, tính giá vốn theo phương pháp pha Phin, Espresso, Pour-Over & Cold Brew.',
    descEn: 'Compare up to 3 ROAR coffees side by side with a 5-axis sensory radar and interactive cost-per-cup & café margin calculator.',
  },
  {
    path: '/roar-cafe-chain',
    priority: '0.85',
    changefreq: 'weekly',
    titleVi: 'Quản Lý Chuỗi Cửa Hàng ROAR Café · Kho BOM & Đặt Hàng Về Công Ty | ROAR COFFEE®',
    titleEn: 'ROAR Café Chain Management · BOM Inventory & HQ Supply | ROAR COFFEE®',
    descVi: 'Quản lý chuỗi quán café, xe cà phê mang đi và kiosk ROAR: tự động trừ tồn kho nguyên vật liệu theo BOM khi bán và quy đổi đơn đặt hàng về công ty.',
    descEn: 'Manage ROAR Café stores, carts, and kiosks with automated BOM stock deduction and converted HQ supply orders.',
  },
  {
    path: '/lich-rang-tuan',
    priority: '0.85',
    changefreq: 'daily',
    titleVi: 'Lịch Rang Tuần Này & Đặt Trước Mẻ Rang Mới | ROAR COFFEE®',
    titleEn: 'Weekly Roast Schedule & Fresh Batch Pre-Order | ROAR COFFEE®',
    descVi: 'Theo dõi lịch rang cà phê hằng tuần tại xưởng ROAR và đặt giữ suất hạt rang mới giao trong 24 giờ.',
    descEn: 'Track weekly roastery schedules and reserve fresh batches dispatched within 24 hours of roast.',
  },
  {
    path: '/xuat-khau-fob-cif',
    priority: '0.84',
    changefreq: 'weekly',
    titleVi: 'Máy Tính Xuất Khẩu Nhân Xanh FOB / CIF & Container 20ft/40ft | ROAR COFFEE®',
    titleEn: 'Vietnam Green Coffee Export FOB / CIF & Container Calculator | ROAR COFFEE®',
    descVi: 'Tính toán chi phí xuất khẩu nhân xanh EXW/FOB/CIF, đóng container 20ft/40ft và xuất Proforma Invoice USD.',
    descEn: 'Calculate EXW/FOB/CIF Vietnam green coffee export container quotes and print English Proforma Invoices.',
  },
  {
    path: '/the-qua-tang',
    priority: '0.82',
    changefreq: 'weekly',
    titleVi: 'Thẻ Quà Tặng Điện Tử ROAR e-Gift Card | ROAR COFFEE®',
    titleEn: 'ROAR Digital e-Gift Card Studio | ROAR COFFEE®',
    descVi: 'Tạo thẻ quà tặng điện tử ROAR COFFEE theo mệnh giá, tùy biến lời chúc và dùng mã ROAR-GC trừ trực tiếp tại giỏ hàng.',
    descEn: 'Issue customizable ROAR digital e-Gift Cards redeemable directly at checkout.',
  },
  {
    path: '/nhuong-quyen-roar-cafe',
    priority: '0.86',
    changefreq: 'weekly',
    titleVi: 'Nhượng Quyền ROAR Café (Xe / Kiosk / Quán) & Tính Hoàn Vốn ROI | ROAR COFFEE®',
    titleEn: 'ROAR Café Franchise Packages & ROI Payback Calculator | ROAR COFFEE®',
    descVi: '3 mô hình nhượng quyền ROAR Café (Xe 39tr, Kiosk 95tr, Quán 280tr) kèm công cụ tính hoàn vốn ROI và đăng ký khảo sát mặt bằng.',
    descEn: 'Standardized ROAR Café franchise models with an interactive ROI payback calculator and site survey application.',
  },
  {
    path: '/ca-phe-van-phong-su-kien',
    priority: '0.85',
    changefreq: 'weekly',
    titleVi: 'Cà Phê Văn Phòng Hàng Tháng & Tiệc Hội Nghị Coffee Break | ROAR COFFEE®',
    titleEn: 'Office Pantry Coffee & Event Coffee Break Catering | ROAR COFFEE®',
    descVi: 'Dự toán gói cà phê văn phòng 20–500 nhân sự và tiệc Coffee Break 30–1.000 khách, in báo giá PDF chuẩn VAT.',
    descEn: 'Estimate monthly office pantry coffee plans and conference coffee break catering with instant printable PDF quotes.',
  },
  {
    path: '/dong-ho-pha-che',
    priority: '0.82',
    changefreq: 'weekly',
    titleVi: 'Đồng Hồ Pha Chế Cà Phê Tương Tác Có Giọng Đọc Hướng Dẫn | ROAR COFFEE®',
    titleEn: 'Interactive Guided Coffee Brew Timer with Studio Voice | ROAR COFFEE®',
    descVi: 'Đồng hồ pha chế Phin, V60, Espresso và Cold Brew tự tính định lượng nước từng bước kèm chuông báo và giọng đọc Studio.',
    descEn: 'Step-by-step guided coffee brew timer for Phin, V60, Espresso, and Cold Brew with dynamic water calculations and voice cues.',
  },
  {
    path: '/bao-tri-thiet-bi',
    priority: '0.8',
    changefreq: 'weekly',
    titleVi: 'Hộ Chiếu Bảo Trì Thiết Bị QR & Điều Phối Kỹ Thuật Máy Pha | ROAR COFFEE®',
    titleEn: 'Espresso Machine QR Maintenance Passport & Technical Care | ROAR COFFEE®',
    descVi: 'Tra cứu lý lịch bảo trì, lịch tẩy cặn máy pha cà phê theo mã QR và gọi kỹ thuật viên ROAR xử lý sự cố 1 chạm.',
    descEn: 'Inspect espresso machine service logs via QR passport and dispatch ROAR technical support in one tap.',
  },
  {
    path: '/truy-xuat-me-rang',
    priority: '0.8',
    changefreq: 'weekly',
    titleVi: 'Truy Xuất Mẻ Rang & Đường Cong Nhiệt Lô Cà Phê | ROAR COFFEE®',
    titleEn: 'Roast Batch Traceability & Freshness Window | ROAR COFFEE®',
    descVi: 'Tra cứu minh bạch ngày rang, hồ sơ nhiệt RoR, điểm thử nếm SCA và khung ngày ngon nhất cho từng lô cà phê ROAR COFFEE®.',
    descEn: 'Trace roast date, RoR temperature curve, SCA cupping score, and optimal peak freshness window for every ROAR coffee lot.',
  },
  {
    path: '/oem-export',
    priority: '0.9',
    changefreq: 'weekly',
    titleVi: 'Gia Công Cà Phê OEM Private Label & Xuất Khẩu | ROAR COFFEE®',
    titleEn: 'OEM Private Label Coffee & Global Export | ROAR COFFEE®',
    descVi: 'Dịch vụ rang gia công OEM theo gu riêng, đóng gói bao bì nhãn riêng và xuất khẩu cà phê nhân xanh & rang xay chuẩn quốc tế.',
    descEn: 'Turnkey OEM private-label roasting, custom packaging, and international green & roasted coffee export from Vietnam.',
  },
  {
    path: '/farm-membership',
    priority: '0.8',
    changefreq: 'weekly',
    titleVi: 'Chương Trình Nhận Nuôi Cây Cà Phê & ROAR Farm Club | ROAR COFFEE®',
    titleEn: 'Adopt a Coffee Tree & ROAR Farm Membership | ROAR COFFEE®',
    descVi: 'Sở hữu cây cà phê riêng tại cao nguyên Đắk Lắk – Cầu Đất, nhận cà phê thu hoạch theo mùa và vé trải nghiệm nông trại.',
    descEn: 'Adopt your own highland coffee tree in Dak Lak or Cau Dat with seasonal harvest deliveries and farm tour passes.',
  },
  {
    path: '/gia-thi-truong',
    priority: '0.9',
    changefreq: 'daily',
    titleVi: 'Giá Cà Phê Hôm Nay — Robusta London, Arabica NY & Tây Nguyên | ROAR COFFEE®',
    titleEn: 'Live Coffee Market Prices — Robusta London, Arabica NY & Vietnam | ROAR COFFEE®',
    descVi: 'Cập nhật giá cà phê Robusta London, Arabica New York và giá nhân xô Đắk Lắk, Lâm Đồng, Gia Lai, Đắk Nông theo thời gian thực.',
    descEn: 'Real-time Robusta London, Arabica New York futures, and Vietnam Central Highlands green bean prices.',
  },
  {
    path: '/journal',
    priority: '0.9',
    changefreq: 'daily',
    titleVi: 'Tạp Chí Cà Phê & Kiến Thức Rang Xay | ROAR COFFEE®',
    titleEn: 'Coffee Journal & Specialty Roasting Insights | ROAR COFFEE®',
    descVi: 'Bài viết chuyên sâu về cà phê Tây Nguyên, kỹ thuật rang xay, xu hướng F&B, mở quán cà phê và văn hóa thưởng thức Việt Nam.',
    descEn: 'In-depth articles on Vietnamese coffee terroir, roasting science, café business guides, and brewing culture.',
  },
  {
    path: '/play',
    priority: '0.9',
    changefreq: 'daily',
    titleVi: 'ROAR Play — 101 Mini-Game Cà Phê Săn Voucher & Quà Thật | ROAR COFFEE®',
    titleEn: 'ROAR Play — 101 Free Coffee Games & Real Voucher Rewards | ROAR COFFEE®',
    descVi: 'Chơi miễn phí 101 game cà phê hấp dẫn (Xì Dách, Picross, Cờ Caro, Bầu Cua, 9-Bar Espresso, Cyber Volley...) tích điểm đổi voucher cà phê thật.',
    descEn: 'Play 101 free interactive coffee games daily to earn ROAR points, unlock vouchers, and win roasted coffee gifts.',
  },
  {
    path: '/dau-truong-quan',
    priority: '0.8',
    changefreq: 'daily',
    titleVi: 'Đấu Trường Quán Café & Bảng Xếp Hạng Tuần | ROAR COFFEE®',
    titleEn: 'ROAR Café Arena & Weekly Leaderboard | ROAR COFFEE®',
    descVi: 'Tranh tài bảng xếp hạng 101 game tại quán cà phê ROAR và nhận thưởng điểm, voucher mỗi tuần.',
    descEn: 'Compete on live café leaderboards across 101 ROAR games for weekly vouchers and loyalty points.',
  },
  {
    path: '/coffee-lab',
    priority: '0.8',
    changefreq: 'weekly',
    titleVi: 'ROAR Coffee Lab — Tìm Gu 30 Giây & Tự Phối Trộn | ROAR COFFEE®',
    titleEn: 'ROAR Coffee Lab — 30s Taste Quiz & Custom Blend Studio | ROAR COFFEE®',
    descVi: 'Làm trắc nghiệm tìm gu cà phê trong 30 giây, tự phối trộn tỷ lệ Robusta/Arabica và thiết kế nhãn bao bì cá nhân hóa.',
    descEn: 'Take our 30-second coffee taste quiz, customize your Robusta/Arabica blend, and personalize your coffee bag label.',
  },
  {
    path: '/subscriptions',
    priority: '0.8',
    changefreq: 'weekly',
    titleVi: 'Đặt Cà Phê Định Kỳ Rang Mới Mỗi Tháng | ROAR COFFEE®',
    titleEn: 'Freshly Roasted Monthly Coffee Subscriptions | ROAR COFFEE®',
    descVi: 'Đăng ký giao cà phê rang mới định kỳ cho gia đình và văn phòng — tiết kiệm đến 15%, linh hoạt tạm dừng bất cứ lúc nào.',
    descEn: 'Subscribe to freshly roasted Vietnamese coffee delivered monthly for home or office with up to 15% savings.',
  },
  {
    path: '/combo-builder',
    priority: '0.8',
    changefreq: 'weekly',
    titleVi: 'Tự Ghép Combo Cà Phê Tiết Kiệm | ROAR COFFEE®',
    titleEn: 'Build Your Custom Coffee Bundle | ROAR COFFEE®',
    descVi: 'Tự chọn combo cà phê rang xay, phin giấy, hạt dinh dưỡng và cacao với mức chiết khấu cộng dồn hấp dẫn.',
    descEn: 'Mix and match roasted coffee, drip bags, highland nuts, and cacao for stacked bundle savings.',
  },
  {
    path: '/tools',
    priority: '0.8',
    changefreq: 'weekly',
    titleVi: 'Trung Tâm Công Cụ Cà Phê & F&B Toàn Diện | ROAR COFFEE®',
    titleEn: 'Complete Coffee, Barista & Café F&B Tools Hub | ROAR COFFEE®',
    descVi: 'Kho 25+ công cụ miễn phí cho người yêu cà phê, Barista, chủ quán café và đại lý B2B tại ROAR COFFEE®.',
    descEn: '25+ free interactive tools for coffee drinkers, baristas, café owners, and B2B wholesale partners.',
  },
  {
    path: '/du-toan-quan-cafe',
    priority: '0.8',
    changefreq: 'weekly',
    titleVi: 'Tính Lợi Nhuận & Dự Toán Mở Quán Café | ROAR COFFEE®',
    titleEn: 'Café Profit & Cost-Per-Cup Calculator | ROAR COFFEE®',
    descVi: 'Tính nhanh giá vốn mỗi ly cà phê, biên lợi nhuận và thời gian hoàn vốn mở quán cà phê hoàn toàn miễn phí.',
    descEn: 'Calculate cost-per-cup, profit margins, and break-even timeline for your coffee shop.',
  },
  {
    path: '/partner-media-kit',
    priority: '0.8',
    changefreq: 'weekly',
    titleVi: 'Kho Tài Liệu & Media Kit Đối Tác B2B | ROAR COFFEE®',
    titleEn: 'B2B Partner Media Kit & Spec Sheets | ROAR COFFEE®',
    descVi: 'Tải thông số hạt sỉ S18, bộ Standee POSM, kịch bản mở quán và sổ tay SOP Barista chuẩn ROAR COFFEE®.',
    descEn: 'Access S18 wholesale spec sheets, printable POSM standees, café playbooks, and Barista SOP manuals.',
  },
  {
    path: '/sca-cupping-lab',
    priority: '0.7',
    changefreq: 'monthly',
    titleVi: 'Phòng Thử Nếm SCA Cupping Lab Online | ROAR COFFEE®',
    titleEn: 'Interactive SCA Cupping Lab | ROAR COFFEE®',
    descVi: 'Chấm điểm cà phê theo chuẩn SCA 100 điểm, ghi chú bánh xe hương vị và lưu hồ sơ thử nếm chuyên nghiệp.',
    descEn: 'Score specialty coffee lots on the 100-point SCA cupping protocol with flavor wheel notes.',
  },
  {
    path: '/brew-water-lab',
    priority: '0.7',
    changefreq: 'monthly',
    titleVi: 'Phòng Hóa Học Nước Pha Chế SCA | ROAR COFFEE®',
    titleEn: 'SCA Brew Water Chemistry Lab | ROAR COFFEE®',
    descVi: 'Tính chỉ số TDS, GH, KH tối ưu độ ngọt và độ sạch cho nước pha Espresso và Pour-Over theo chuẩn SCA.',
    descEn: 'Optimize TDS, GH, and KH water chemistry for cleaner, sweeter Espresso and Pour-Over extraction.',
  },
  {
    path: '/bo-cong-cu-quan-cafe',
    priority: '0.8',
    changefreq: 'weekly',
    titleVi: 'Bộ Công Cụ Vận Hành Quán Café F&B | ROAR COFFEE®',
    titleEn: 'Café F&B Operations Toolkit | ROAR COFFEE®',
    descVi: 'Mini POS + KDS, chốt ca kiểm két, tính giá bán Grab/ShopeeFood và tạo Menu QR miễn phí cho quán cà phê.',
    descEn: 'Free Mini POS, Bar KDS, delivery pricing calculator, and digital QR menu builder for cafés.',
  },
  {
    path: '/oem-studio',
    priority: '0.8',
    changefreq: 'monthly',
    titleVi: 'OEM Private Label Bag Studio | ROAR COFFEE®',
    titleEn: 'OEM Private Label Coffee Bag Studio | ROAR COFFEE®',
    descVi: 'Thiết kế trực quan bao bì cà phê nhãn riêng (Private Label) và nhận báo giá gia công trực tiếp từ xưởng rang ROAR.',
    descEn: 'Preview custom private-label coffee bags in real time and request OEM roasting quotes.',
  },
  {
    path: '/digital-coa',
    priority: '0.7',
    changefreq: 'monthly',
    titleVi: 'Tra Cứu Chứng Thư Kiểm Nghiệm COA Số | ROAR COFFEE®',
    titleEn: 'Digital Certificate of Analysis (COA) Lookup | ROAR COFFEE®',
    descVi: 'Tra cứu minh bạch chứng thư COA độ ẩm, sàng hạt, khiếm khuyết và ngày rang cho từng lô cà phê ROAR.',
    descEn: 'Verify digital COA moisture, screen size, defect count, and roast logs for every ROAR lot.',
  },
  {
    path: '/esg-impact',
    priority: '0.7',
    changefreq: 'monthly',
    titleVi: 'Báo Cáo Tác Động Bền Vững ESG & Nông Dân Tây Nguyên | ROAR COFFEE®',
    titleEn: 'ESG Sustainability & Highland Farmer Impact | ROAR COFFEE®',
    descVi: 'Cam kết thu mua công bằng, nông nghiệp tái sinh và minh bạch chuỗi cung ứng cà phê Tây Nguyên của ROAR COFFEE®.',
    descEn: 'Our fair-trade highland sourcing, regenerative farming initiatives, and transparent supply chain impact.',
  },
  {
    path: '/community',
    priority: '0.8',
    changefreq: 'daily',
    titleVi: 'Cộng Đồng Yêu Cà Phê ROAR — Khoe Ly & Công Thức | ROAR COFFEE®',
    titleEn: 'ROAR Coffee Community — Brew Feed & Recipes | ROAR COFFEE®',
    descVi: 'Chia sẻ ly cà phê mỗi ngày, kiểm tra độ hợp gu, tham gia mua chung giá sỉ và thử thách 7 ngày thưởng thức.',
    descEn: 'Share daily brews, compare taste compatibility, join group buys, and complete 7-day coffee challenges.',
  },
  {
    path: '/gift',
    priority: '0.8',
    changefreq: 'weekly',
    titleVi: 'Gửi Thiệp Quà Tặng Cà Phê Niêm Phong Sáp | ROAR COFFEE®',
    titleEn: 'Send Wax-Seal Digital Coffee Gift Cards | ROAR COFFEE®',
    descVi: 'Tạo thiệp cà phê điện tử niêm phong sáp kèm lời chúc, mã PIN riêng tư và tặng voucher cà phê ROAR qua Zalo/Messenger.',
    descEn: 'Craft personalized wax-seal digital coffee gift cards and send instant coffee treats via link or QR.',
  },
  {
    path: '/gift/templates',
    priority: '0.7',
    changefreq: 'monthly',
    titleVi: 'Mẫu Thiệp Quà Tặng Cà Phê ROAR | ROAR COFFEE®',
    titleEn: 'ROAR Coffee Gift Card Templates | ROAR COFFEE®',
    descVi: 'Bộ sưu tập mẫu thiệp sinh nhật, cảm ơn, lễ Tết và tri ân đối tác độc quyền từ ROAR COFFEE®.',
    descEn: 'Browse exclusive birthday, thank-you, holiday, and client appreciation coffee gift card designs.',
  },
  {
    path: '/gift/personality',
    priority: '0.7',
    changefreq: 'monthly',
    titleVi: 'Chọn Quà Cà Phê Theo 8 Linh Vật Tính Cách | ROAR COFFEE®',
    titleEn: 'Match Coffee Gifts by 8 Mascot Personalities | ROAR COFFEE®',
    descVi: 'Gợi ý hộp quà cà phê chuẩn gu dựa trên 8 linh vật bản sắc ROAR COFFEE®.',
    descEn: 'Find the perfect coffee gift matched to our 8 ROAR roast personalities.',
  },
  {
    path: '/gift/business',
    priority: '0.8',
    changefreq: 'weekly',
    titleVi: 'Gửi Quà Tặng Cà Phê Doanh Nghiệp Số Lượng Lớn | ROAR COFFEE®',
    titleEn: 'Bulk Corporate Coffee Gifting | ROAR COFFEE®',
    descVi: 'Phát hành hàng loạt E-Voucher và hộp quà cà phê tri ân khách hàng, nhân viên cho doanh nghiệp.',
    descEn: 'Distribute bulk coffee e-vouchers and custom gift hampers for clients and teams.',
  },
  {
    path: '/contact',
    priority: '0.7',
    changefreq: 'monthly',
    titleVi: 'Liên Hệ ROAR COFFEE® — Hotline, Showroom & Tư Vấn B2B',
    titleEn: 'Contact ROAR COFFEE® — Hotline, Showroom & B2B Inquiries',
    descVi: 'Liên hệ đội ngũ tư vấn bán lẻ, mở quán café, gia công OEM và xuất khẩu cà phê ROAR COFFEE® Việt Nam.',
    descEn: 'Reach ROAR COFFEE® Vietnam for retail orders, wholesale café partnerships, OEM roasting, and export.',
  },
  {
    path: '/chuan-hoa-sua-danh-bot',
    changefreq: 'monthly',
    priority: '0.75',
    titleVi: 'Lab Chuẩn Hóa Sữa & Đánh Bọt Microfoam | ROAR COFFEE®',
    titleEn: 'Milk Steaming & Microfoam Lab | ROAR COFFEE®',
    descVi: 'Công cụ tính nhiệt độ, tỷ lệ bọt microfoam & sửa lỗi đánh sữa Latte/Cappuccino cho Barista.',
    descEn: 'Interactive barista milk steaming temperature, microfoam ratio & texture troubleshooter.',
  },
  {
    path: '/thu-nem-mu-ca-phe',
    changefreq: 'monthly',
    priority: '0.75',
    titleVi: 'Bộ Kit Thử Nếm Mù Cà Phê (Blind Tasting Party) | ROAR COFFEE®',
    titleEn: 'Blind Coffee Tasting Party Kit | ROAR COFFEE®',
    descVi: 'Tổ chức buổi cupping thử nếm mù nhóm bạn hoặc đào tạo quán café với bảng chấm điểm hương vị trực quan.',
    descEn: 'Host blind coffee tasting sessions and café staff sensory calibrations with live scorecards.',
  },
  {
    path: '/chuan-hoa-chiet-xuat',
    changefreq: 'monthly',
    priority: '0.75',
    titleVi: 'Chuẩn Hóa Cỡ Xay & Chẩn Đoán Chiết Xuất | ROAR COFFEE®',
    titleEn: 'Grind & Extraction Dial-In Troubleshooter | ROAR COFFEE®',
    descVi: 'Chẩn đoán lỗi pha chua, đắng khét, chảy nhanh/chậm cho Phin, Espresso, V60 & Cold Brew theo micron và clicks.',
    descEn: 'Fix sour, bitter, fast or choked brews across Phin, Espresso, V60 & Cold Brew with micron/click targets.',
  },
  {
    path: '/tao-standee-wifi-quan',
    changefreq: 'monthly',
    priority: '0.75',
    titleVi: 'Studio Tạo Standee Wi-Fi QR & Menu Bàn Quán Café | ROAR COFFEE®',
    titleEn: 'Partner Café Wi-Fi QR & Table Standee Studio | ROAR COFFEE®',
    descVi: 'Tự tạo bảng standee để bàn tích hợp mã QR Wi-Fi tự kết nối và menu quán café chuẩn in ấn miễn phí.',
    descEn: 'Free printable table standee builder with auto-connect Wi-Fi QR code and café menu for partners.',
  },
];

export function resolvePublicBaseUrl(req?: express.Request): string {
  const envUrl = String(process.env.APP_URL || '').trim().replace(/\/$/, '');
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl;
  }
  if (req) {
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    if (host && !/^(localhost|127\.0\.0\.1)/i.test(host)) {
      const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
      return `${proto}://${host}`.replace(/\/$/, '');
    }
  }
  return 'https://roarcoffee.vn';
}

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtmlAttr(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildRobotsTxt(baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /admin/',
    'Disallow: /api/',
    'Disallow: /cart',
    'Disallow: /checkout',
    'Disallow: /account',
    'Disallow: /tai-khoan',
    'Disallow: /ops',
    'Disallow: /tra-cuu-don-hang',
    'Disallow: /order-track',
    'Disallow: /proposal/',
    'Disallow: /invite/',
    'Disallow: /ref/',
    'Disallow: /qr/',
    'Disallow: /join/',
    '',
    'User-agent: Googlebot',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api/',
    '',
    'User-agent: Googlebot-Image',
    'Allow: /',
    '',
    `Sitemap: ${cleanBase}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildLlmsTxt(db: Database.Database, baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/$/, '');
  const products = db
    .prepare("SELECT slug, name_vi, name_en, category, price_vnd FROM products WHERE status != 'draft' ORDER BY featured DESC, id ASC LIMIT 30")
    .all() as Array<{ slug: string; name_vi: string; name_en: string; category: string; price_vnd: number }>;

  const productLines = products.map(
    (p) => `- [${p.name_vi} (${p.name_en})](${cleanBase}/product/${p.slug}): ${Number(p.price_vnd || 0).toLocaleString('vi-VN')} VND`
  );

  return [
    '# ROAR COFFEE® Vietnam',
    '',
    '> ROAR COFFEE® is a specialty Vietnamese coffee brand connecting Central Highlands farms (Dak Lak, Cau Dat 1,500m, Di Linh, Son La) with retail coffee lovers, cafés/HORECA, and international B2B green & roasted coffee buyers.',
    '',
    '## Core Storefront & B2B Pages',
    `- [Homepage](${cleanBase}/)`,
    `- [Official Coffee Shop](${cleanBase}/shop)`,
    `- [Roasted Ground Coffee](${cleanBase}/coffee/roasted)`,
    `- [Whole Roasted Coffee Beans (5-Tier Kg Pricing)](${cleanBase}/coffee/roasted-beans)`,
    `- [Drip Bag Coffee](${cleanBase}/coffee/ca-phe-phin-giay)`,
    `- [27-SKU Green Coffee Export Matrix (S14/S16/S18 · NAT/HON/CBU)](${cleanBase}/coffee/green-beans)`,
    `- [Instant Coffee Collection](${cleanBase}/coffee/instant)`,
    `- [Highland Pepper](${cleanBase}/coffee/pepper)`,
    `- [Highland Nuts, Dried Fruit & Cacao](${cleanBase}/coffee/nuts-snacks-cacao)`,
    `- [Corporate Coffee Gifting](${cleanBase}/qua-tang-doanh-nghiep)`,
    `- [Store Locator & Roastery](${cleanBase}/he-thong-cua-hang)`,
    `- [B2B Wholesale & Café Partners](${cleanBase}/partners)`,
    `- [OEM Private Label & Global Export](${cleanBase}/oem-export)`,
    `- [Live Coffee Market Prices (Robusta London / Arabica NY / Vietnam)](${cleanBase}/gia-thi-truong)`,
    `- [Brewing Handbook (15+ Guides)](${cleanBase}/brewing-handbook)`,
    `- [Coffee Journal](${cleanBase}/journal)`,
    `- [ROAR Play (101 Interactive Coffee Games)](${cleanBase}/play)`,
    `- [Instant 1-Click / QR Membership](${cleanBase}/moi-ban)`,
    '',
    '## Interactive Specialty Coffee & Barista Tools',
    `- [All Specialty Coffee & F&B Tools Hub](${cleanBase}/cong-cu)`,
    `- [Guided Brew Timer (Phin, V60, Espresso, Cold Brew)](${cleanBase}/dong-ho-pha-che)`,
    `- [Grind & Extraction Dial-In Troubleshooter](${cleanBase}/chuan-hoa-chiet-xuat)`,
    `- [Milk Steaming & Microfoam Lab](${cleanBase}/chuan-hoa-sua-danh-bot)`,
    `- [Blind Coffee Tasting Party Kit](${cleanBase}/thu-nem-mu-ca-phe)`,
    `- [Partner Café Wi-Fi QR & Table Standee Studio](${cleanBase}/tao-standee-wifi-quan)`,
    `- [Equipment Care & Descaling Tracker](${cleanBase}/bao-tri-thiet-bi)`,
    `- [Café Profit & Cost Calculator](${cleanBase}/du-toan-quan-cafe)`,
    '',
    '## Machine-Readable Catalog Feeds (GS1 EAN-13 893531280)',
    `- [Public Real-Time JSON Catalog API](${cleanBase}/api/public/catalog.json)`,
    `- [Public Full JSON Catalog API (with Descriptions & Tasting Notes)](${cleanBase}/api/public/catalog.json?detail=full)`,
    `- [Google Merchant Center XML Feed](${cleanBase}/merchant-feed.xml)`,
    `- [Google Merchant Center CSV Feed](${cleanBase}/merchant-feed.csv)`,
    '',
    '## Featured Products',
    ...productLines,
    '',
    '## Contact',
    '- Website: https://roarcoffee.vn',
    '- Email: hello@roarcoffee.vn',
    '- Phone / Zalo: +84-904-313-192',
    `- Sitemap: ${cleanBase}/sitemap.xml`,
    '',
  ].join('\n');
}

export interface SitemapStats {
  totalUrls: number;
  staticPages: number;
  products: number;
  journalArticles: number;
  brewingGuides: number;
  personalities: number;
  games: number;
  lastmod: string;
}

export function buildSitemapXml(
  db: Database.Database,
  baseUrl: string
): { xml: string; stats: SitemapStats } {
  const cleanBase = baseUrl.replace(/\/$/, '');
  const today = new Date().toISOString().slice(0, 10);

  const products = db
    .prepare("SELECT slug, name_vi, created_at FROM products WHERE status != 'draft' ORDER BY id ASC")
    .all() as Array<{ slug: string; name_vi: string; created_at?: string }>;
  const articles = db
    .prepare('SELECT slug, published_at FROM journal_articles WHERE published = 1 ORDER BY id ASC')
    .all() as Array<{ slug: string; published_at?: string }>;
  const personalities = db
    .prepare('SELECT slug FROM personalities ORDER BY id ASC')
    .all() as Array<{ slug: string }>;

  const gameSlugs = Object.values(GAME_URL_SLUGS as Record<GameKey, string>);

  interface Entry {
    path: string;
    lastmod: string;
    changefreq: 'daily' | 'weekly' | 'monthly';
    priority: string;
  }

  const seen = new Set<string>();
  const entries: Entry[] = [];
  const pushEntry = (e: Entry) => {
    const clean = e.path === '/' ? '/' : `/${e.path.replace(/^\/+|\/+$/g, '')}`;
    if (seen.has(clean)) return;
    seen.add(clean);
    entries.push({ ...e, path: clean });
  };

  for (const r of CANONICAL_PUBLIC_STATIC_ROUTES) {
    pushEntry({ path: r.path, lastmod: today, changefreq: r.changefreq, priority: r.priority });
  }
  for (const p of products) {
    const mod = p.created_at ? String(p.created_at).slice(0, 10) : today;
    pushEntry({ path: `/product/${p.slug}`, lastmod: /^\d{4}-\d{2}-\d{2}$/.test(mod) ? mod : today, changefreq: 'weekly', priority: '0.8' });
  }
  for (const a of articles) {
    const mod = a.published_at ? String(a.published_at).slice(0, 10) : today;
    pushEntry({ path: `/journal/${a.slug}`, lastmod: /^\d{4}-\d{2}-\d{2}$/.test(mod) ? mod : today, changefreq: 'monthly', priority: '0.7' });
  }
  for (const h of BREWING_HANDBOOK_ARTICLES) {
    pushEntry({ path: `/brewing-handbook/${h.slug}`, lastmod: today, changefreq: 'monthly', priority: '0.7' });
  }
  for (const m of personalities) {
    pushEntry({ path: `/personalities/${m.slug}`, lastmod: today, changefreq: 'monthly', priority: '0.7' });
  }
  for (const gs of gameSlugs) {
    pushEntry({ path: `/play/${gs}`, lastmod: today, changefreq: 'weekly', priority: '0.6' });
  }

  const xmlBlocks: string[] = [];
  for (const e of entries) {
    const viUrl = `${cleanBase}${e.path === '/' ? '/' : e.path}`;
    const enUrl = `${cleanBase}${e.path === '/' ? '/en' : `/en${e.path}`}`;
    const altLinks = [
      `    <xhtml:link rel="alternate" hreflang="vi" href="${escapeXml(viUrl)}" />`,
      `    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(enUrl)}" />`,
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(viUrl)}" />`,
    ].join('\n');

    xmlBlocks.push(
      `  <url>\n    <loc>${escapeXml(viUrl)}</loc>\n    <lastmod>${e.lastmod}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n${altLinks}\n  </url>`,
      `  <url>\n    <loc>${escapeXml(enUrl)}</loc>\n    <lastmod>${e.lastmod}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n${altLinks}\n  </url>`
    );
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${xmlBlocks.join('\n')}\n</urlset>\n`;

  return {
    xml,
    stats: {
      totalUrls: entries.length * 2,
      staticPages: CANONICAL_PUBLIC_STATIC_ROUTES.length,
      products: products.length,
      journalArticles: articles.length,
      brewingGuides: BREWING_HANDBOOK_ARTICLES.length,
      personalities: personalities.length,
      games: gameSlugs.length,
      lastmod: today,
    },
  };
}

const PRIVATE_NOINDEX_PREFIXES = [
  '/admin',
  '/account',
  '/tai-khoan',
  '/cart',
  '/checkout',
  '/ops',
  '/tra-cuu-don-hang',
  '/order-track',
  '/proposal/',
  '/invite/',
  '/ref/',
  '/qr/',
  '/join/',
];

export function isPrivateNoIndexPath(pathname: string): boolean {
  const clean = pathname.replace(/^\/(?:vi|en)(?=\/|$)/, '') || '/';
  if (PRIVATE_NOINDEX_PREFIXES.some((p) => clean === p || clean.startsWith(p.endsWith('/') ? p : `${p}/`))) {
    return true;
  }
  if (/^\/gift\/[^/]+$/.test(clean) && !['/gift/templates', '/gift/personality', '/gift/business'].includes(clean)) {
    return true;
  }
  return false;
}

const SERVER_CANONICAL_ALIAS_MAP: Record<string, string> = {
  '/cua-hang': '/shop',
  '/category/roasted-coffee': '/coffee/roasted',
  '/category/ca-phe-phin-giay': '/coffee/ca-phe-phin-giay',
  '/category/green-coffee': '/coffee/green-coffee',
  '/category/instant-coffee': '/coffee/instant',
  '/roasted-beans': '/coffee/roasted-beans',
  '/ca-phe-hat-rang': '/coffee/roasted-beans',
  '/green-beans': '/coffee/green-beans',
  '/ca-phe-nhan-xanh': '/coffee/green-beans',
  '/pepper': '/coffee/pepper',
  '/tieu-tay-nguyen': '/coffee/pepper',
  '/nuts-snacks-cacao': '/coffee/nuts-snacks-cacao',
  '/hat-dinh-duong-cacao': '/coffee/nuts-snacks-cacao',
  '/cam-nang-pha-che': '/brewing-handbook',
  '/tro-choi': '/play',
  '/tinh-loi-nhuan-quan': '/du-toan-quan-cafe',
  '/stores': '/he-thong-cua-hang',
  '/cua-hang-roar': '/he-thong-cua-hang',
  '/corporate-gifting': '/qua-tang-doanh-nghiep',
  '/qua-tang-tet-doanh-nghiep': '/qua-tang-doanh-nghiep',
  '/invite': '/moi-ban',
  '/qr': '/moi-ban',
  '/join': '/moi-ban',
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
};

/**
 * Injects exact route-level <title>, <meta description>, canonical, hreflang, OG/Twitter tags,
 * optional Google Search Console verification tag, and Schema.org JSON-LD into index.html
 * so Googlebot and social crawlers receive complete SEO metadata in the initial HTML payload.
 */
export function injectServerRouteSeo(
  htmlTemplate: string,
  req: express.Request,
  db: Database.Database
): string {
  const rawPath = (req.path || '/').replace(/\/+$/, '') || '/';
  const isEn = /^\/en(?:\/|$)/.test(rawPath);
  const strippedPath = rawPath.replace(/^\/(?:vi|en)(?=\/|$)/, '') || '/';
  const cleanPath =
    SERVER_CANONICAL_ALIAS_MAP[strippedPath] ||
    (strippedPath.startsWith('/cam-nang-pha-che/')
      ? `/brewing-handbook/${strippedPath.slice('/cam-nang-pha-che/'.length)}`
      : strippedPath.startsWith('/tro-choi/')
        ? `/play/${strippedPath.slice('/tro-choi/'.length)}`
        : strippedPath);
  const baseUrl = resolvePublicBaseUrl(req);
  const viUrl = `${baseUrl}${cleanPath === '/' ? '/' : cleanPath}`;
  const enUrl = `${baseUrl}${cleanPath === '/' ? '/en' : `/en${cleanPath}`}`;
  const canonicalUrl = isEn ? enUrl : viUrl;
  const noIndex = isPrivateNoIndexPath(rawPath);

  let title = isEn
    ? 'ROAR COFFEE® — Vietnamese Highland Roasted Coffee & B2B Export'
    : 'ROAR COFFEE® — Cà Phê Rang Mộc Tây Nguyên & Xuất Khẩu B2B';
  let description = isEn
    ? 'ROAR COFFEE® — Distinctive Vietnamese highland coffee: Roasted blends, S18 whole beans, Drip Bags, 27-SKU green coffee matrix & B2B export.'
    : 'ROAR COFFEE® — Cà phê rang mộc Tây Nguyên nguyên chất: Rang Xay, Hạt Rang S18, Phin Giấy, Nhân Xanh 27 SKU (Natural, Honey, CBU) & Hòa Tan cao cấp.';
  let ogType = 'website';
  const ogImage = `${baseUrl}/og-thumbnail.png`;
  let extraJsonLd: Record<string, unknown> | null = null;

  // 1. Static route lookup
  const staticMatch = CANONICAL_PUBLIC_STATIC_ROUTES.find((r) => r.path === cleanPath);
  if (staticMatch) {
    title = isEn ? staticMatch.titleEn : staticMatch.titleVi;
    description = isEn ? staticMatch.descEn : staticMatch.descVi;
  }

  // 2. Dynamic Product page (/product/:slug)
  if (cleanPath.startsWith('/product/')) {
    const slug = cleanPath.slice('/product/'.length).split('/')[0];
    const prod = db
      .prepare('SELECT slug, sku, name_vi, name_en, subtitle_vi, subtitle_en, description_vi, description_en, price_vnd, inventory, status FROM products WHERE slug = ? LIMIT 1')
      .get(slug) as any;
    if (prod) {
      const pName = isEn ? prod.name_en || prod.name_vi : prod.name_vi;
      const pDesc = (isEn ? prod.subtitle_en || prod.description_en : prod.subtitle_vi || prod.description_vi) || description;
      title = `${pName} | ROAR COFFEE®`;
      description = String(pDesc).replace(/\s+/g, ' ').trim().slice(0, 158);
      ogType = 'product';
      extraJsonLd = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: pName,
        sku: prod.sku || prod.slug,
        description,
        image: ogImage,
        brand: { '@type': 'Brand', name: 'ROAR COFFEE®' },
        offers: {
          '@type': 'Offer',
          url: canonicalUrl,
          priceCurrency: 'VND',
          price: Number(prod.price_vnd || 0),
          availability:
            prod.status === 'out_of_stock'
              ? 'https://schema.org/OutOfStock'
              : 'https://schema.org/InStock',
          seller: { '@type': 'Organization', name: 'ROAR COFFEE®' },
        },
      };
    }
  }

  // 3. Dynamic Journal article (/journal/:slug)
  if (cleanPath.startsWith('/journal/')) {
    const slug = cleanPath.slice('/journal/'.length).split('/')[0];
    const art = db
      .prepare('SELECT slug, title_vi, title_en, excerpt_vi, excerpt_en, author, published_at FROM journal_articles WHERE slug = ? AND published = 1 LIMIT 1')
      .get(slug) as any;
    if (art) {
      const aTitle = isEn ? art.title_en || art.title_vi : art.title_vi;
      const aDesc = (isEn ? art.excerpt_en || art.excerpt_vi : art.excerpt_vi) || description;
      title = `${aTitle} | ROAR COFFEE® Journal`;
      description = String(aDesc).replace(/\s+/g, ' ').trim().slice(0, 158);
      ogType = 'article';
      const pubDate = art.published_at || new Date().toISOString();
      extraJsonLd = {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: aTitle,
        description,
        image: ogImage,
        author: { '@type': 'Organization', name: art.author || 'ROAR COFFEE® Editorial' },
        publisher: {
          '@type': 'Organization',
          name: 'ROAR COFFEE®',
          logo: { '@type': 'ImageObject', url: `${baseUrl}/pwa-512x512.png` },
        },
        datePublished: pubDate,
        dateModified: pubDate,
        mainEntityOfPage: canonicalUrl,
      };
    }
  }

  // 4. Dynamic Brewing Handbook guide (/brewing-handbook/:slug)
  if (cleanPath.startsWith('/brewing-handbook/')) {
    const slug = cleanPath.slice('/brewing-handbook/'.length).split('/')[0];
    const guide = BREWING_HANDBOOK_ARTICLES.find((a) => a.slug === slug);
    if (guide) {
      title = `${isEn ? guide.titleEn : guide.titleVi} | ROAR COFFEE®`;
      description = String(isEn ? guide.excerptEn : guide.excerptVi).replace(/\s+/g, ' ').trim().slice(0, 158);
      ogType = 'article';
      extraJsonLd = {
        '@context': 'https://schema.org',
        '@type': 'HowTo',
        name: isEn ? guide.titleEn : guide.titleVi,
        description,
        url: canonicalUrl,
      };
    }
  }

  // 5. Dynamic Personality page (/personalities/:slug)
  if (cleanPath.startsWith('/personalities/')) {
    const slug = cleanPath.slice('/personalities/'.length).split('/')[0];
    const pers = db
      .prepare('SELECT slug, animal_vi, animal_en, traits_vi, traits_en, story_vi, story_en FROM personalities WHERE slug = ? LIMIT 1')
      .get(slug) as any;
    if (pers) {
      const pTitle = isEn ? pers.animal_en || pers.animal_vi : pers.animal_vi;
      const pDesc = (isEn ? pers.story_en || pers.traits_en : pers.story_vi || pers.traits_vi) || description;
      title = `${pTitle} — Coffee Personality | ROAR COFFEE®`;
      description = String(pDesc).replace(/\s+/g, ' ').trim().slice(0, 158);
      ogType = 'article';
    }
  }

  // 6. Dynamic Game page (/play/:gameSlug)
  if (cleanPath.startsWith('/play/')) {
    const slug = cleanPath.slice('/play/'.length).split('/')[0];
    const key = resolveGameKeyFromParam(slug);
    const cfg = key ? DEFAULT_GAME_CONFIGS.find((g) => g.game_key === key) : undefined;
    if (cfg) {
      title = isEn
        ? `${cfg.title_en} — Play Free & Win Coffee | ROAR COFFEE®`
        : `${cfg.title_vi} — Chơi Miễn Phí Săn Quà | ROAR COFFEE®`;
      description = String(isEn ? cfg.subtitle_en : cfg.subtitle_vi).replace(/\s+/g, ' ').trim().slice(0, 158);
      extraJsonLd = {
        '@context': 'https://schema.org',
        '@type': 'VideoGame',
        name: isEn ? cfg.title_en : cfg.title_vi,
        description,
        applicationCategory: 'Game',
        operatingSystem: 'Web Browser',
        url: canonicalUrl,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'VND' },
      };
    }
  }

  // Optional Google Search Console verification tag from env or site_settings
  let googleVerifyCode = String(process.env.GOOGLE_SITE_VERIFICATION || '').trim();
  if (!googleVerifyCode) {
    try {
      const row = db
        .prepare("SELECT value FROM site_settings WHERE key = 'google_site_verification' LIMIT 1")
        .get() as { value?: string } | undefined;
      googleVerifyCode = String(row?.value || '').trim();
    } catch {
      // ignore
    }
  }

  const robotsContent = noIndex
    ? 'noindex, nofollow'
    : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

  let out = htmlTemplate;
  out = out.replace(/<html lang="[^"]*"/i, `<html lang="${isEn ? 'en' : 'vi'}"`);
  out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(title)}</title>`);
  out = out.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtmlAttr(description)}" />`
  );
  out = out.replace(
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="robots" content="${robotsContent}" />`
  );
  out = out.replace(
    /<meta\s+name="googlebot"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="googlebot" content="${robotsContent}" />`
  );
  out = out.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`
  );
  out = out.replace(
    /<link\s+rel="alternate"\s+hreflang="vi"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="alternate" hreflang="vi" href="${escapeHtmlAttr(viUrl)}" />`
  );
  out = out.replace(
    /<link\s+rel="alternate"\s+hreflang="en"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="alternate" hreflang="en" href="${escapeHtmlAttr(enUrl)}" />`
  );
  out = out.replace(
    /<link\s+rel="alternate"\s+hreflang="x-default"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="alternate" hreflang="x-default" href="${escapeHtmlAttr(viUrl)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:type" content="${ogType}" />`
  );
  out = out.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtmlAttr(title)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtmlAttr(description)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:locale"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:locale" content="${isEn ? 'en_US' : 'vi_VN'}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeHtmlAttr(title)}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeHtmlAttr(description)}" />`
  );

  const injectedHeadBits: string[] = [];
  if (googleVerifyCode && /^[a-zA-Z0-9_-]{8,128}$/.test(googleVerifyCode)) {
    injectedHeadBits.push(
      `    <meta name="google-site-verification" content="${escapeHtmlAttr(googleVerifyCode)}" />`
    );
  }
  if (extraJsonLd) {
    const safeJson = JSON.stringify(extraJsonLd).replace(/</g, '\\u003c');
    injectedHeadBits.push(`    <script id="roar-ssr-jsonld" type="application/ld+json">${safeJson}</script>`);
  }
  if (injectedHeadBits.length > 0) {
    out = out.replace('</head>', `${injectedHeadBits.join('\n')}\n  </head>`);
  }

  return out;
}
