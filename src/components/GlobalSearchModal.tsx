import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Clock,
  Coffee,
  Compass,
  FileText,
  Gamepad2,
  Mic,
  MicOff,
  PackageSearch,
  Plus,
  Search,
  Sparkles,
  Store,
  TrendingUp,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { MediaImage } from './MediaImage';
import { fetchJournalWithFallback, fetchProductsWithFallback } from '../lib/staticFallback';
import { DEFAULT_GAME_CONFIGS, GAME_URL_SLUGS } from '../lib/gamesCatalog';
import { ROAR_SITEMAP_ROUTES } from '../lib/sitemapRoutesCatalog';
import { SEO_LANDING_HUBS } from '../lib/seoLandingCatalog';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
}

interface SearchShortcut {
  id: string;
  group: 'guide' | 'feature';
  titleVi: string;
  titleEn: string;
  subtitleVi: string;
  subtitleEn: string;
  path: string;
  keywords: string;
  minRole?: 'admin' | 'manager';
}

const BREW_AND_FEATURE_SHORTCUTS: SearchShortcut[] = [
  {
    id: 'seo-solutions-hub',
    group: 'feature',
    titleVi: '9 Chuyên Trang Chọn Cà Phê Theo Nhu Cầu & Khu Vực',
    titleEn: '9 Curated Coffee Solution Hubs (Brew Style & Region)',
    subtitleVi: 'Pha phin, Espresso cho quán, Eat-Clean 2 kcal, Phin giấy văn phòng, TP.HCM & Hà Nội',
    subtitleEn: 'Phin, Espresso wholesale, Eat-Clean 2 kcal, Office Drip Bags, HCMC & Hanoi',
    path: '/giai-phap',
    keywords: 'giai phap chon ca phe pha phin espresso eat clean giam can tphcm ha noi van phong',
  },
  {
    id: 'trial-pack-99k',
    group: 'feature',
    titleVi: 'Gói Dùng Thử Rang Mộc Lần Đầu Từ 99K (~5.5K/ly)',
    titleEn: 'First-Time Pure-Roast Trial Pack From 99K (~5.5K/cup)',
    subtitleVi: 'Chọn 250g / Combo 2 Gu 179K / Phin Giấy 119K · Chọn cỡ xay 3 bước · Rang mới 48h',
    subtitleEn: '250g Single-Origin, 179K 2-Profile Duo or 119K Drip Box · 3-step grind picker',
    path: '/dung-thu-99k',
    keywords: 'dung thu 99k combo dung thu lan dau goi thu ca phe rang moc 250g phin giay 119k 179k',
  },
  {
    id: 'quick-buy-30s',
    group: 'feature',
    titleVi: 'Mua Nhanh 30 Giây · Combo Bán Chạy (-15% + Freeship)',
    titleEn: '30-Sec Quick Buy · Best-Selling Combos (-15%)',
    subtitleVi: 'Chốt nhanh top dòng cà phê rang mộc sạch với mã ROARCOMBO15',
    subtitleEn: 'Fast-track checkout for ROAR top pure-roasted coffees with ROARCOMBO15',
    path: '/mua-ngay',
    keywords: 'mua ngay mua nhanh deal hot flash sale combo giam 15%',
  },
  {
    id: 'coffee-savings-1yr',
    group: 'feature',
    titleVi: 'Tính Tiền Tiết Kiệm Cà Phê 1 Năm (Quán vs Tự Pha)',
    titleEn: '1-Year Coffee Savings Calculator (Cafe vs Home Brew)',
    subtitleVi: 'So sánh 45K/ly quán vs 6K/ly ROAR rang mộc + xuất thẻ Story 9:16 + mã ROARSAVE30',
    subtitleEn: 'Compare cafe spend vs home brew + export 9:16 card + ROARSAVE30',
    path: '/so-sanh-chi-phi-1-ly',
    keywords: 'tinh tien ca phe 1 nam so sanh chi phi 1 ly tiet kiem roarsave30 viral',
  },
  {
    id: 'group-gift-unlock',
    group: 'feature',
    titleVi: 'Mời 2 Bạn Mở Khóa Quà 50K / Phin Giấy 0₫',
    titleEn: 'Invite 2 Friends · Unlock 50K Voucher / Free Drip Bag',
    subtitleVi: 'Rủ đồng nghiệp/bạn bè cùng uống cà phê sạch để mở khóa ngay mã ROARNHOM50',
    subtitleEn: 'Share clean-roast link with 2 friends to unlock ROARNHOM50 instantly',
    path: '/mo-khoa-qua-nhom',
    keywords: 'mo khoa qua nhom moi 2 ban tang 50k phin giay 0d roarnhom50 ru ban',
  },
  {
    id: 'koc-ctv-zero-capital',
    group: 'feature',
    titleVi: 'Tuyển KOC / CTV Vốn 0₫ · Hoa Hồng Tới 12%',
    titleEn: 'ROAR KOC & Affiliate Program (0 Capital · Up to 12%)',
    subtitleVi: 'Tính thu nhập tháng, lấy link + QR trong 10s & 4 kịch bản quay TikTok 15s sẵn dùng',
    subtitleEn: 'Commission simulator, 10s link/QR generator & 4 ready-to-film 15s scripts',
    path: '/tuyen-koc-ctv',
    keywords: 'tuyen koc ctv cong tac vien affiliate von 0d hoa hong tiktok kiem tien',
  },
  {
    id: 'b2b-wholesale-price-list',
    group: 'feature',
    titleVi: 'Bảng Giá Sỉ Quán Café (5 Bậc Kg) & Huy Hiệu Quán Sạch',
    titleEn: 'Café Wholesale Price List (5 Kg Tiers) & Verified Badge',
    subtitleVi: 'Xem giá xưởng 1kg–100kg+, tính cost ly, chép báo giá Zalo & tải poster quán 100% rang mộc',
    subtitleEn: 'Live factory kg tiers, cup-cost simulator, Zalo quote & verified pure-roast café poster',
    path: '/bao-gia-si',
    keywords: 'bao gia si bang gia si ca phe hat rang cho quan horeca loi nhuan huy hieu quan sach',
  },
  {
    id: 'morning-ecard-0d',
    group: 'feature',
    titleVi: 'Tạo Thiệp Chúc Sáng 9:16 Tặng Mã Cà Phê Sạch (-10%) Gửi Zalo',
    titleEn: 'Free 9:16 Morning Coffee E-Card (+10% Welcome Gift)',
    subtitleVi: 'Miễn phí 0₫ · Tạo thiệp chúc buổi sáng kèm mã ROARWELCOME10 gửi đồng nghiệp/bạn bè',
    subtitleEn: '100% free · Craft a morning greeting card with ROARWELCOME10 for Zalo/Story',
    path: '/qua-tang',
    keywords: 'thiep chuc sang 0d tang ma ca phe sach qua tang zalo roarwelcome10',
  },
  {
    id: 'guest-order-track-reorder',
    group: 'feature',
    titleVi: 'Tra Cứu Đơn Bằng SĐT / Mã Đơn · Mua Lại 3s (-5%)',
    titleEn: 'Track Order by Phone / ID · 3s Reorder (-5%)',
    subtitleVi: 'Xem tiến độ rang & giao hàng, đặt lại đúng gu cũ giảm 5% hoặc gửi ảnh nhận -20K',
    subtitleEn: 'Check live roast/delivery progress, 1-tap 5% reorder or photo review for -20K',
    path: '/tra-cuu-don-hang',
    keywords: 'tra cuu don hang kiem tra don mua lai 3s sdt roarrefill5 van don',
  },
  {
    id: 'taste-quiz-mbti',
    group: 'feature',
    titleVi: 'Trắc Nghiệm Gu Cà Phê MBTI (30 Giây · -15%)',
    titleEn: '30-Sec MBTI Coffee Taste Quiz (-15%)',
    subtitleVi: 'Tìm chuẩn 2 túi cà phê hợp gu + xuất thẻ 9:16 + áp mã ROARGU15',
    subtitleEn: 'Match your ideal 2-bag bundle + 9:16 Story card + ROARGU15',
    path: '/tim-gu-ca-phe',
    keywords: 'tim gu ca phe trac nghiem mbti quiz chon ca phe roargu15',
  },
  {
    id: 'calorie-eat-clean',
    group: 'feature',
    titleVi: 'Tính Calo Ly Cà Phê · Chế Độ Eat-Clean 2 Kcal',
    titleEn: 'Coffee Calorie Calculator · 2 Kcal Eat-Clean',
    subtitleVi: 'So sánh calo bạc xỉu, cà phê sữa đá vs cà phê đen rang mộc 2 kcal',
    subtitleEn: 'Compare milk coffee vs 2 kcal pure black roasted coffee',
    path: '/tinh-calo-ly-ca-phe',
    keywords: 'tinh calo ly ca phe eat clean giam can gym 2 kcal ca phe den',
  },
  {
    id: 'pure-coffee-scanner',
    group: 'feature',
    titleVi: 'Soi Nhãn Cà Phê Sạch vs Cà Phê Tẩm Đậu Nành',
    titleEn: 'Pure vs Adulterated Coffee Label Scanner',
    subtitleVi: 'Kiểm tra dấu hiệu cà phê rang mộc 100% không tẩm bơ bắp hóa chất',
    subtitleEn: 'Verify 100% pure roast vs soy/corn/butter adulterated coffee',
    path: '/soi-nhan-ca-phe-sach',
    keywords: 'soi nhan ca phe sach nguyen chat khong tam bo dau nanh phan biet',
  },
  {
    id: 'smart-restock-3s',
    group: 'feature',
    titleVi: 'Nhắc Hết Hạt Thông Minh · Mua Lại 3s (-5%)',
    titleEn: 'Smart Restock Reminder · 3s Reorder (-5%)',
    subtitleVi: 'Tính ngày hết túi cà phê & đặt lại đúng gu kèm mã ROARREFILL5',
    subtitleEn: 'Calculate bag run-out date & reorder in 3s with ROARREFILL5',
    path: '/nhac-het-hat',
    keywords: 'nhac het hat mua lai 3s roarefill5 roarrefill5 dinh ky',
  },
  ...SEO_LANDING_HUBS.map((hub) => ({
    id: `seo-hub-${hub.slug}`,
    group: 'guide' as const,
    titleVi: hub.keywordTagVi,
    titleEn: hub.keywordTagEn,
    subtitleVi: hub.heroHeadingVi,
    subtitleEn: hub.heroHeadingEn,
    path: hub.directPath,
    keywords: `${hub.slug.replace(/-/g, ' ')} ${hub.keywordTagVi} ${hub.keywordTagEn} ${hub.promoCode}`,
  })),
  {
    id: 'barista-vision-ai',
    group: 'feature',
    titleVi: 'AI Chẩn Đoán Ảnh Pha Chế & Lớp Crema (Barista Vision)',
    titleEn: 'AI Barista Vision · Espresso & Brew Photo Diagnostics',
    subtitleVi: 'Chụp ảnh tách Espresso, bã cà phê, bột xay hoặc V60 để AI chấm điểm chiết xuất & kê đơn chỉnh vị',
    subtitleEn: 'Upload espresso crema, puck, grounds, or V60 photo for instant AI extraction dial-in advice',
    path: '/chan-doan-anh-pha-che',
    keywords: 'ai barista vision chan doan anh pha che crema puck bot xay v60 chiet xuat',
  },
  {
    id: 'cafe-tv-menu-kiosk',
    group: 'feature',
    titleVi: 'Bảng Menu TV Quán Cà Phê Toàn Màn Hình & Kiosk QR',
    titleEn: 'Full-Screen Café TV Menu Board & QR Kiosk',
    subtitleVi: 'Biến Smart TV hoặc iPad thành bảng menu điện tử toàn màn hình kèm đồng hồ live, QR gọi món & đồng bộ đám mây',
    subtitleEn: 'Turn any Smart TV or tablet into a live full-screen café menu board with QR ordering & cloud sync',
    path: '/menu-tv-quan',
    keywords: 'menu tv quan bang gia dien tu kiosk smart tv ipad toan man hinh qr chu quan fnb',
  },
  {
    id: 'office-coffee-pool',
    group: 'feature',
    titleVi: 'Chia Bill & Quỹ Hạt Nhóm Văn Phòng (Office Coffee Pool)',
    titleEn: 'Office Coffee Pool · Team Restock & Fair Bill Splitter',
    subtitleVi: 'Tính tổng kg hạt/tháng cho công ty, giá mỗi ly, chia quỹ theo số ly & copy tin nhắn Zalo 1 chạm',
    subtitleEn: 'Calculate monthly office coffee kg, per-cup cost, fair team split & 1-click group checkout',
    path: '/chia-bill-van-phong',
    keywords: 'chia bill van phong office coffee pool quy ca phe nhom cong ty tiep hat zalo qr',
  },
  {
    id: 'scientific-habit-7day',
    group: 'feature',
    titleVi: 'Thử Thách 7 Ngày Uống Cà Phê Chuẩn Khoa Học',
    titleEn: '7-Day Scientific Coffee Habit Challenge',
    subtitleVi: 'Tối ưu khung giờ Cortisol, kiểm soát ≤300mg caffeine/ngày, nước lọc 1:1 & nhận Chứng Nhận PNG',
    subtitleEn: 'Circadian cortisol timing, ≤300mg caffeine cap, 1:1 hydration & downloadable PNG certificate',
    path: '/thu-thach-khoa-hoc-7-ngay',
    keywords: 'thu thach 7 ngay khoa hoc cortisol caffeine giac ngu uong nuoc chung nhan png roar7day',
  },
  {
    id: 'oem-cost-estimator',
    group: 'feature',
    titleVi: 'Trợ Lý Định Giá Rang Gia Công & Đóng Gói OEM Private Label',
    titleEn: 'OEM Private Label Roasting & Packaging Cost Estimator',
    subtitleVi: 'Tính giá vốn từng gói 250g/500g/1kg theo sản lượng tháng, tỷ lệ Arabica/Robusta, hao hụt rang & biên lãi',
    subtitleEn: 'Estimate landed bag cost by monthly volume, blend ratio, roast loss, packaging & target margin',
    path: '/dinh-gia-oem',
    keywords: 'dinh gia oem rang gia cong private label bao bi tui van hao hut gia von b2b',
  },
  {
    id: 'roar-morning-radio',
    group: 'feature',
    titleVi: 'ROAR Morning Radio · Bản Tin Cà Phê Sáng & Âm Thanh Quầy Bar',
    titleEn: 'ROAR Morning Radio · Daily AI Coffee Briefing & Ambience',
    subtitleVi: 'Nghe bản tin cà phê sáng giọng AI tiếng Việt kết hợp tiếng máy pha Espresso & mưa Đà Lạt',
    subtitleEn: 'Daily AI-voiced coffee morning briefing blended with espresso bar & highland rain ambience',
    path: '/radio-sang-roar',
    keywords: 'roar morning radio ban tin sang phat thanh giong ai am thanh quan mua da lat espresso',
  },
  {
    id: 'vietnam-harvest-terroir-map',
    group: 'feature',
    titleVi: 'Bản Đồ Vệ Tinh Mùa Vụ & Thổ Nhưỡng 6 Vùng Cà Phê Việt Nam',
    titleEn: 'Vietnam Coffee Harvest Calendar & Interactive Satellite Map',
    subtitleVi: 'Khám phá bản đồ vệ tinh thật 6 vùng trồng danh tiếng từ Cầu Đất, Buôn Ma Thuột đến Mộc Châu theo 12 tháng',
    subtitleEn: 'Interactive satellite map of Vietnam’s 6 premier coffee highlands with 12-month harvest calendar',
    path: '/ban-do-mua-vu-ca-phe',
    keywords: 'ban do mua vu ca phe ve tinh viet nam cau dat buon ma thuot gia nghia pleiku mang den moc chau',
  },
  {
    id: 'milk-steaming-lab',
    group: 'feature',
    titleVi: 'Chuẩn Hóa Đánh Bọt Sữa & Phối Sữa Hạt (Milk Steaming Lab)',
    titleEn: 'Milk Steaming & Plant-Milk Pairing Lab',
    subtitleVi: 'Nhiệt độ đánh bọt °C, chống tách lớp Oatly/hạnh nhân/đậu nành & tính thùng sữa tuần cho quán',
    subtitleEn: 'Microfoam temp chart, anti-curdle tips for oat/almond/soy milk & weekly café milk planner',
    path: '/chuan-hoa-sua-danh-bot',
    keywords: 'danh sua tao bot microfoam latte art sua hat oatly yen mach hanh nhan dau nanh nhiet do tach lop',
  },
  {
    id: 'blind-tasting-kit',
    group: 'feature',
    titleVi: 'Bộ Thử Nếm Mù & Triangulation Cuối Tuần (Blind Tasting Kit)',
    titleEn: 'Blind Tasting & Triangulation Party Kit',
    subtitleVi: 'Chấm điểm mù 2–8 người mã ẩn A/B/C chuẩn SCA, đếm giờ 4 phút, lật đáp án & tải bảng PNG',
    subtitleEn: '2–8 player blind cupping & triangulation game with 4-min timer, podium reveal & PNG export',
    path: '/thu-nem-mu-ca-phe',
    keywords: 'thu nem mu blind tasting triangulation cupping cuoi tuan nhom ban a b c png scorecard',
  },
  {
    id: 'grind-dial-in',
    group: 'feature',
    titleVi: 'Tính Cỡ Xay & Chuẩn Hóa Chiết Xuất (Grind Dial-In)',
    titleEn: 'Grind Size & Extraction Dial-In Troubleshooter',
    subtitleVi: 'Chọn dụng cụ Phin/Espresso/V60/Cold Brew & lỗi vị để nhận dải micron (µm) và số click chỉnh ngay',
    subtitleEn: 'Fix sour, bitter, fast, or choked extractions with micron ranges, click shifts & temp fixes',
    path: '/chuan-hoa-chiet-xuat',
    keywords: 'co xay chuan hoa chiet xuat dial in micron click phin espresso v60 cold brew qua chua qua dang',
  },
  {
    id: 'partner-wifi-standee',
    group: 'feature',
    titleVi: 'Tạo Bảng Hiệu Wi-Fi QR & Menu Để Bàn Quán (In A5)',
    titleEn: 'Partner Café Wi-Fi QR & Table Menu Standee Studio (A5)',
    subtitleVi: 'Xuất ảnh PNG chuẩn in A5 tích hợp mã QR tự động kết nối Wi-Fi & 6 món signature của quán',
    subtitleEn: 'Generate print-ready A5 table standees with auto-connect Wi-Fi QR & signature menu highlights',
    path: '/tao-standee-wifi-quan',
    keywords: 'standee wifi qr quan menu de ban a5 tu dong ket noi wifi chu quan doi tac in an',
  },
  {
    id: 'ai-barista-lens',
    group: 'feature',
    titleVi: 'ROAR AI Barista Lens · Soi Ảnh Hạt Rang & Lớp Crema',
    titleEn: 'ROAR AI Barista Lens · Roast Bean & Crema Vision Diagnostics',
    subtitleVi: 'Chụp ảnh hạt cà phê, bột xay hoặc lớp crema để AI chấm điểm Agtron & đề xuất chỉnh độ xay chuẩn gu',
    subtitleEn: 'Snap coffee beans, grind size, or crema for instant AI Agtron analysis & dial-in tips',
    path: '/ai-barista-lens',
    keywords: 'ai barista lens soi hat crema agtron chup anh chan doan chiet xuat espresso phin',
  },
  {
    id: 'packaging-3d-studio',
    group: 'feature',
    titleVi: 'Studio Bao Bì & Hộp Quà 3D 360° (Thử Logo Ép Kim & Tải PNG)',
    titleEn: '360° 3D Packaging & Corporate Gift Box Studio (Logo Foil & PNG)',
    subtitleVi: 'Xoay 3D 360° túi cà phê và hộp quà, tải logo doanh nghiệp ép kim vàng & xuất mockup PNG',
    subtitleEn: 'Rotate 3D pouches & hinged gift boxes, preview gold-foil company logo & export PNG mockup',
    path: '/3d-studio',
    keywords: 'studio 3d 360 bao bi hop qua logo ep kim mockup png xoay 3d doanh nghiep',
  },
  {
    id: 'multi-branch-cafe',
    group: 'feature',
    titleVi: 'Cổng Đặt Hàng Chuỗi Quán & Đa Chi Nhánh (B2B PO)',
    titleEn: 'Multi-Branch Café Chain Ordering Portal & Consolidated Ledger',
    subtitleVi: 'Đăng ký nhiều chi nhánh quán, lên đơn cấp bù PO áp giá sỉ 5 bậc kg & in sổ đối soát toàn chuỗi',
    subtitleEn: 'Manage multiple café locations, submit tiered wholesale POs & print unified chain ledger',
    path: '/chuoi-quan-chi-nhanh',
    keywords: 'chuoi quan chi nhanh multi branch cafe po don si b2b dai ly cap bu so tong hop',
    minRole: 'manager',
  },
  {
    id: 'coffee-compare-matrix',
    group: 'feature',
    titleVi: 'So Sánh Hương Vị Radar 5 Trục & Giá Vốn Từng Ly Cà Phê',
    titleEn: 'Side-by-Side Coffee Sensory Radar & Cost-per-Cup Matrix',
    subtitleVi: 'Đặt 3 dòng hạt cạnh nhau, đối chiếu vị đậm/chua/hậu vị & tính cost ly Phin, Espresso, Pour-Over',
    subtitleEn: 'Compare 3 coffees on a 5-axis sensory radar with Phin, Espresso & Pour-Over cup-cost math',
    path: '/so-sanh-ca-phe',
    keywords: 'so sanh ca phe compare radar huong vi gia von cost per cup bien loi nhuan phin espresso',
  },
  {
    id: 'roar-cafe-chain-bom',
    group: 'feature',
    titleVi: 'Quản Lý Chuỗi ROAR Café (Quán / Xe / Kiosk) · Kho BOM & Đặt Hàng Công Ty',
    titleEn: 'ROAR Café Chain (Shops / Carts / Kiosks) · BOM Inventory & HQ Supply',
    subtitleVi: 'Chốt ca bán hàng tự động trừ tồn nguyên vật liệu theo BOM & quy đổi gói/thùng đặt hàng về Admin công ty',
    subtitleEn: 'Automatic BOM raw material deduction from shift sales & converted supply orders to ROAR HQ',
    path: '/roar-cafe-chain',
    keywords: 'roar cafe chain chuoi cua hang xe ca phe kiosk bom dinh muc nguyen vat lieu ton kho dat hang cong ty',
    minRole: 'manager',
  },
  {
    id: 'weekly-roast-schedule',
    group: 'feature',
    titleVi: 'Lịch Rang Tuần Này & Đặt Trước Mẻ Rang Mới (Giao 24h)',
    titleEn: 'Weekly Roastery Schedule & Fresh-off-Roaster Pre-Order',
    subtitleVi: 'Xem lịch rang Thứ 2 / Thứ 4 / Thứ 6 / Thứ 7 và khóa suất hạt rang mới nhất',
    subtitleEn: 'Check upcoming weekly roast slots and reserve freshly roasted kg quotas',
    path: '/lich-rang-tuan',
    keywords: 'lich rang tuan dat truoc me rang moi preorder roastery fresh roast schedule',
  },
  {
    id: 'export-fob-cif-calc',
    group: 'feature',
    titleVi: 'Máy Tính Xuất Khẩu Nhân Xanh FOB / CIF & Container 20ft/40ft',
    titleEn: 'Green Coffee Export FOB / CIF & 20ft/40ft Container Calculator',
    subtitleVi: 'Tính đóng bao 60kg/GrainPro, phí cảng Cát Lái/Hải Phòng & in Proforma Invoice (USD)',
    subtitleEn: 'Calculate container load, GrainPro bags, FOB/CIF port fees & printable USD Proforma Invoice',
    path: '/xuat-khau-fob-cif',
    keywords: 'xuat khau export fob cif exw container 20ft 40ft nhan xanh proforma invoice usd cat lai grainpro',
  },
  {
    id: 'digital-egift-card',
    group: 'feature',
    titleVi: 'Thẻ Quà Tặng Điện Tử ROAR e-Gift Card (ROAR-GC)',
    titleEn: 'ROAR Digital e-Gift Card Studio & Balance Lookup',
    subtitleVi: 'Tạo thẻ quà tặng số 200k – 2 triệu, tùy biến lời chúc & trừ trực tiếp tại giỏ hàng',
    subtitleEn: 'Issue customizable digital gift cards redeemable directly at checkout',
    path: '/the-qua-tang',
    keywords: 'the qua tang dien tu egift card roar-gc voucher qua tang so du thiep chuc mung',
  },
  {
    id: 'franchise-portal',
    group: 'feature',
    titleVi: 'Nhượng Quyền ROAR Café (Xe 39tr / Kiosk 95tr / Quán 280tr) & Tính ROI',
    titleEn: 'ROAR Café Franchise Models & Interactive ROI Payback Calculator',
    subtitleVi: 'Chọn gói đầu tư, kéo thanh trượt tính số tháng hoàn vốn & gửi hồ sơ khảo sát mặt bằng',
    subtitleEn: 'Compare 3 franchise packages, calculate monthly ROI & payback period, and apply online',
    path: '/nhuong-quyen-roar-cafe',
    keywords: 'nhuong quyen franchise roi hoan von xe ca phe 39tr kiosk 95tr quan roar standard dau tu mo quan',
  },
  {
    id: 'office-catering',
    group: 'feature',
    titleVi: 'Cà Phê Văn Phòng Hàng Tháng & Tiệc Hội Nghị Coffee Break (Báo Giá PDF)',
    titleEn: 'Office Pantry Monthly Coffee & Event Coffee Break Estimator (PDF Quote)',
    subtitleVi: 'Dự toán gói hạt + tài trợ máy pha cho 20–500 nhân sự hoặc tiệc Coffee Break 30–1.000 khách',
    subtitleEn: 'Estimate monthly office pantry beans + loaner espresso machine or corporate coffee break catering',
    path: '/ca-phe-van-phong-su-kien',
    keywords: 'ca phe van phong office pantry coffee break su kien hoi nghi teabreak doanh nghiep bao gia pdf vat',
  },
  {
    id: 'guided-brew-timer',
    group: 'guide',
    titleVi: 'Đồng Hồ Pha Chế Có Giọng Đọc Hướng Dẫn (Phin / V60 / Espresso / Cold Brew)',
    titleEn: 'Guided Coffee Brew Timer with Studio Voice & Pour Targets',
    subtitleVi: 'Tự tính gam nước theo tỷ lệ, đếm ngược từng mốc rót kèm chuông báo & giọng đọc Studio',
    subtitleEn: 'Dynamic dose/ratio pour targets, live countdown ring, chimes & optional Studio voice narration',
    path: '/dong-ho-pha-che',
    keywords: 'dong ho pha che brew timer phin v60 pour over espresso cold brew ty le nuoc giong doc huong dan',
  },
  {
    id: 'equipment-qr-service',
    group: 'feature',
    titleVi: 'Hộ Chiếu Bảo Trì Máy Pha QR & Gọi Kỹ Thuật Viên 1 Chạm',
    titleEn: 'Espresso Machine QR Maintenance Passport & Technician Dispatch',
    subtitleVi: 'Quét QR xem lịch sử tẩy cặn, thay gioăng, bộ đếm shot & gọi KTV ROAR xử lý gấp',
    subtitleEn: 'Scan machine QR for service logs, descaling due dates & 1-tap urgent technician support',
    path: '/bao-tri-thiet-bi',
    keywords: 'bao tri thiet bi may pha ca phe qr ho chieu ky thuat vien sua may tay can espresso loaner',
  },
  {
    id: 'b2b-cafe-sample-kit',
    group: 'feature',
    titleVi: 'Đặt Bộ 3 Mẫu Thử Quán Café (200g × 3) & Báo Giá Sỉ PDF',
    titleEn: 'Order Café Sample Tasting Kit (3 × 200g) & Instant Wholesale Quote',
    subtitleVi: 'Chọn 3 dòng hạt chủ lực thử tại quầy, tính giá vốn theo ly & nhận báo giá sỉ quán ngay',
    subtitleEn: 'Pick 3 flagship roasts for bar testing with automatic cup-cost breakdown & PDF quote',
    path: '/mau-thu-quan-cafe',
    keywords: 'mau thu quan cafe sample kit 200g gia si horeca mo quan test hat bao gia pdf',
  },
  {
    id: 'gs1-authentic-verifier',
    group: 'feature',
    titleVi: 'Xác Thực Hàng Chính Hãng GS1 (893531280xxxx)',
    titleEn: 'GS1 Authentic Product & Barcode Verifier (893531280xxxx)',
    subtitleVi: 'Kiểm tra mã vạch GS1 chuẩn Việt Nam, truy xuất vùng nguyên liệu & hướng dẫn pha chuẩn gu ROAR',
    subtitleEn: 'Verify official GS1 EAN-13 barcode, origin traceability, roast profile & 1-tap reorder',
    path: '/xac-thuc-gs1',
    keywords: 'xac thuc gs1 chinh hang barcode ma vach 893531280 sku kiem tra hang that truy xuat',
  },
  {
    id: 'brew-ratio-grind-studio',
    group: 'feature',
    titleVi: 'Thước Cỡ Xay 1:1 & Tính Tỷ Lệ Pha / Chi Phí Thực Tế Mỗi Ly',
    titleEn: '1:1 Grind Size Visual Ruler & Brew Ratio / Cost-per-Cup Studio',
    subtitleVi: 'Đo cỡ bột 220–1200µm, quy đổi nấc Click cối xay & so sánh chi phí tự pha tại nhà vs mua quán',
    subtitleEn: 'Compare 220–1200µm grind particle sizes, grinder clicks & real home-brew cost vs café prices',
    path: '/thuoc-co-xay-ty-le-pha',
    keywords: 'thuoc co xay 1:1 micron click timemore comandante ty le pha brew ratio chi phi moi ly tiet kiem',
  },
  {
    id: 'live-roast-drop',
    group: 'feature',
    titleVi: 'Săn Mẻ Rang Mới · Live Roast Drop (-10% đến -25%)',
    titleEn: 'Live Micro-Lot Roast Drops (Save 10%–25%)',
    subtitleVi: 'Gom chung mẻ rang nóng từ Đắk Lắk & Cầu Đất · Mở khóa mã ROARDROP10 / ROARDROP18 / ROARDROP25',
    subtitleEn: 'Reserve live small-batch roasts together and unlock ROARDROP10/18/25 group savings',
    path: '/san-me-rang-moi',
    keywords: 'san me rang moi live roast drop gom chung roardrop10 roardrop18 roardrop25 me rang nong',
  },
  {
    id: 'coffee-nuts-pairing',
    group: 'feature',
    titleVi: 'Trạm Ghép Cặp Cà Phê × Hạt Dinh Dưỡng & Cacao (-10%)',
    titleEn: 'Coffee × Highland Nuts & Cacao Pairing Lab (-10%)',
    subtitleVi: 'Chấm điểm đồng điệu cảm quan giữa cà phê & 22 dòng hạt · 1 chạm áp mã ROARCOMBO10',
    subtitleEn: 'Score sensory harmony between ROAR coffees & 22 highland nuts/cacao with 1-click ROARCOMBO10',
    path: '/ghep-cap-ca-phe-hat',
    keywords: 'ghep cap ca phe hat macca dieu cacao pairing lab roarcombo10 an kem',
  },
  {
    id: 'roar-wrapped',
    group: 'feature',
    titleVi: 'ROAR Wrapped · Tổng Kết Gu & Xuất Poster Story 9:16',
    titleEn: 'ROAR Wrapped · Personal Coffee Summary & 9:16 Poster',
    subtitleVi: 'Tổng hợp kỷ lục Q-Grader, 8 Linh Vật GS1, bản đồ 12 tỉnh thành ảnh HD chia sẻ ngay',
    subtitleEn: 'Compile your Q-Grader accuracy, GS1 Blind-Box badges & 12-province map into a 9:16 poster',
    path: '/roar-wrapped',
    keywords: 'roar wrapped tong ket gu poster story 9:16 chia se ky luc q-grader',
  },
  {
    id: 'combo-builder',
    group: 'feature',
    titleVi: 'Tự Chọn Combo Tiết Kiệm (Mix & Match -10% đến -15%)',
    titleEn: 'Mix & Match Combo Builder (Save 10%–15%)',
    subtitleVi: 'Tự phối Cà phê + Hạt dinh dưỡng + Cacao + Phin giấy · Tự áp mã ROARCOMBO10 / ROARCOMBO15',
    subtitleEn: 'Build custom Coffee + Nuts + Cacao + Drip bundles with instant 10%–15% tier savings',
    path: '/combo-tiet-kiem',
    keywords: 'combo tiet kiem mix match goi tiet kiem giam 10 15 roarcombo10 roarcombo15 bundle',
  },
  {
    id: 'nutrition-planner',
    group: 'feature',
    titleVi: 'Lịch Dinh Dưỡng & Gợi Ý Cà Phê 7 Ngày (Hạt + Cacao)',
    titleEn: '7-Day Nutrition & Smart Coffee Pairing Planner',
    subtitleVi: 'Tính khẩu phần Hạt dinh dưỡng, Protein, Omega-3 & giờ cắt Caffeine theo mục tiêu cá nhân',
    subtitleEn: 'Personalized 7-day nut grams, protein, Omega-3 & caffeine curfew with 1-tap weekly basket',
    path: '/dinh-duong-7-ngay',
    keywords: 'dinh duong 7 ngay nutrition planner eat clean gym keto me bau omega 3 hat granola cacao',
  },
  {
    id: 'nuts-snacks-cacao',
    group: 'feature',
    titleVi: 'Hạt, Đồ Ăn Nhẹ & Cacao Nguyên Chất (22 Sản Phẩm)',
    titleEn: 'Nuts, Dried Fruit, Granola & Cacao (22 SKUs)',
    subtitleVi: 'Điều rang muối, Mắc ca nứt vỏ, Hạt hỗn hợp 5 loại, Xoài sấy dẻo, Granola & Bột Cacao',
    subtitleEn: 'Salted cashews, macadamias, 5-nut mix, soft dried mango, granola & pure cacao powder',
    path: '/coffee/hat-do-an-nhe-cacao',
    keywords: 'hat do an nhe cacao dieu rang muoi mac ca hanh nhan oc cho bi xanh granola xoai say nho kho',
  },
  {
    id: 'track-order',
    group: 'feature',
    titleVi: 'Tra cứu đơn hàng & Mua lại 1 chạm',
    titleEn: 'Track Order & 1-Tap Reorder',
    subtitleVi: 'Xem 5 bước rang → đóng gói → giao hàng bằng Mã đơn hoặc SĐT',
    subtitleEn: '5-step roast-to-door progress via Order ID or phone',
    path: '/tra-cuu-don-hang',
    keywords: 'tra cuu don hang van don shipping track reorder mua lai',
  },
  {
    id: 'affiliate-shop',
    group: 'feature',
    titleVi: 'Gian hàng Đại Sứ ROAR (CTV Hoa hồng 8%)',
    titleEn: 'ROAR Ambassador Mini-Shop (8% Commission)',
    subtitleVi: 'Tạo trang Top 3 gu tủ cá nhân, chia sẻ nhận hoa hồng về Ví ROAR',
    subtitleEn: 'Curate your Top 3 coffees and earn 8% wallet commission',
    path: '/dai-su',
    keywords: 'dai su ctv affiliate hoa hong gian hang chia se link kiem tien',
  },
  {
    id: 'market-prices',
    group: 'feature',
    titleVi: 'Giá Cà Phê Hôm Nay (Nội địa & London/NY)',
    titleEn: 'Live Coffee Market Prices (VN & ICE)',
    subtitleVi: 'Biểu đồ diễn biến Đắk Lắk, Lâm Đồng, Gia Lai, Robusta & Arabica',
    subtitleEn: 'Vietnam domestic & ICE futures real-time coffee charts',
    path: '/gia-thi-truong',
    keywords: 'gia ca phe hom nay thi truong dak lak lam dong robusta arabica london',
  },
  {
    id: 'b2b-horeca',
    group: 'feature',
    titleVi: 'Báo giá Sỉ Quán & HORECA / Nhân xanh 27 SKU',
    titleEn: 'B2B Wholesale HORECA & 27-SKU Green Beans',
    subtitleVi: 'Ước tính Cost ly, chiết khấu 5 bậc kg & đăng ký mẫu thử miễn phí',
    subtitleEn: 'Cup cost calculator, 5-tier kg pricing & free B2B samples',
    path: '/partners',
    keywords: 'gia si horeca mo quan b2b nhan xanh xuong rang oem xuat khau',
  },
  {
    id: 'short-url',
    group: 'feature',
    titleVi: 'Rút Gọn Link Thương Hiệu (roarcoffee.vn/s/xxx)',
    titleEn: 'Branded Short URL Tool (roarcoffee.vn/s/xxx)',
    subtitleVi: 'Tạo link rút gọn kiểu bit.ly mang tên miền ROAR kèm mã QR & đếm lượt click',
    subtitleEn: 'Create custom roarcoffee.vn/s/xxx short links with QR codes & click tracking',
    path: '/rut-gon-link',
    keywords: 'rut gon link shorten url bitly bit.ly roarcoffee.vn/s qr code',
  },
  {
    id: 'esign-proposal',
    group: 'feature',
    titleVi: 'Link Báo Giá & Đề Xuất Ký Điện Tử Online (E-Sign)',
    titleEn: 'Online E-Sign Quote & Proposal Link',
    subtitleVi: 'Tạo báo giá doanh nghiệp & gửi link để đối tác ký xác nhận trực tuyến ngay',
    subtitleEn: 'Generate B2B proposals with live electronic signature pad and PDF print',
    path: '/bao-gia-dien-tu',
    keywords: 'bao gia de xuat ky dien tu esign e-sign hop dong proposal b2b qua tang',
  },
  {
    id: 'oem-studio',
    group: 'feature',
    titleVi: 'Studio Thiết Kế Bao Bì OEM / Private Label',
    titleEn: 'OEM / Private Label Bag Mockup Studio',
    subtitleVi: 'Tải logo, chọn màu túi cà phê, xuất PNG & gắn thẳng vào Báo Giá E-Sign',
    subtitleEn: 'Upload logo, preview front/back coffee pouch, export PNG & attach to quote',
    path: '/oem-studio',
    keywords: 'oem private label thiet ke bao bi tui ca phe gia cong thuong hieu rieng mockup',
  },
  {
    id: 'digital-coa',
    group: 'feature',
    titleVi: 'Chứng Thư Chất Lượng Số & Truy Xuất Lô Rang (COA)',
    titleEn: 'Digital COA & Roast Batch Traceability',
    subtitleVi: 'Tra cứu điểm Cupping SCA, độ ẩm, tỷ trọng hạt & mã QR kiểm định từng mẻ rang',
    subtitleEn: 'Verify SCA cupping scores, bean moisture, elevation & batch QR certificates',
    path: '/chung-thu-coa',
    keywords: 'coa chung thu chat luong truy xuat nguon goc sca cupping me rang qr',
  },
  {
    id: 'b2b-credit',
    group: 'feature',
    titleVi: 'Cổng Công Nợ, Hạn Mức & Xuất Hóa Đơn VAT B2B',
    titleEn: 'B2B Credit Limit, Ledger & VAT E-Invoice Portal',
    subtitleVi: 'Theo dõi công nợ Net 15/30, đối chiếu chứng từ và yêu cầu xuất hóa đơn VAT',
    subtitleEn: 'Track Net 15/30 credit balances, statements, and request VAT e-invoices',
    path: '/cong-no-b2b',
    keywords: 'cong no han muc b2b net 30 hoa don vat hddt ke toan',
  },
  {
    id: 'cupping-tour',
    group: 'feature',
    titleVi: 'Đặt Lịch Thử Nếm (Cupping) & Tham Quan Xưởng Rang',
    titleEn: 'Book Cupping Session & Roastery Tour',
    subtitleVi: 'Chọn khung giờ thử mẫu hạt cùng Head Roaster và nhận ngay vé QR check-in',
    subtitleEn: 'Reserve guided cupping or B2B roastery tour with instant QR boarding pass',
    path: '/dat-lich-thu-nem',
    keywords: 'dat lich thu nem cupping tham quan xuong rang workshop ve qr',
  },
  {
    id: 'rma-support',
    group: 'feature',
    titleVi: 'Trung Tâm Hỗ Trợ Đơn Hàng & Đổi Trả (RMA)',
    titleEn: 'Order Support & RMA Ticket Center',
    subtitleVi: 'Gửi phiếu đổi độ xay, bảo hành hạt rang mộc hoặc hỗ trợ vận chuyển theo mã đơn',
    subtitleEn: 'Open order support tickets for grind exchanges or roast quality warranty',
    path: '/ho-tro-don-hang',
    keywords: 'rma doi tra bao hanh ho tro don hang khieu nai sai do xay',
  },
  {
    id: 'barista-sop',
    group: 'feature',
    titleVi: 'Bộ Công Thức Pha Chế Quán & Tính Cost Ly (Barista SOP)',
    titleEn: 'Barista SOP & Drink Menu Costing Kit',
    subtitleVi: 'Định lượng 6 món chủ lực, tính giá vốn theo giá hạt ROAR & checklist mở/đóng ca',
    subtitleEn: 'Standardized café drink recipes, live cup costing & printable shift checklists',
    path: '/sop-barista',
    keywords: 'barista sop cong thuc pha che tinh cost ly menu quan mo ca dong ca checklist',
  },
  {
    id: 'sca-cupping-lab',
    group: 'feature',
    titleVi: 'Phiếu Chấm Điểm SCA & Đường Cong Nhiệt Rang',
    titleEn: 'SCA Cupping Protocol & Roast Profile Curve Lab',
    subtitleVi: 'Chấm 10 tiêu chí SCA, biểu đồ mạng nhện & đường cong Bean Temp / RoR / DTR %',
    subtitleEn: 'Evaluate 10 SCA sensory metrics with live radar chart and real batch roast curves',
    path: '/cupping-lab',
    keywords: 'sca cupping cham diem duong cong rang ror dtr roast curve qc lab',
  },
  {
    id: 'water-chemistry',
    group: 'feature',
    titleVi: 'Kiểm Định Nước Pha Chế SCA & Pha Khoáng (TDS/GH/KH)',
    titleEn: 'SCA Brew Water Chemistry & Mineral Calculator',
    subtitleVi: 'Đo TDS/GH/KH/pH, cảnh báo đóng cặn nồi hơi & tính công thức bù khoáng Epsom/Baking Soda',
    subtitleEn: 'Diagnose brew water TDS/GH/KH/pH and compute exact mineral dosing per liter',
    path: '/nuoc-pha-che',
    keywords: 'nuoc pha che tds gh kh ph sca khoang water chemistry dong can noi hoi',
  },
  {
    id: 'b2b-sample-kit',
    group: 'feature',
    titleVi: 'Đăng Ký Bộ Mẫu Thử Rang Xay Cho Quán (Sample Kit)',
    titleEn: 'Request Free B2B Cafe Roast Sample Kit',
    subtitleVi: 'Chọn 3–5 gói 100g test trực tiếp trên máy pha của quán & nhận tư vấn dial-in',
    subtitleEn: 'Select 3–5 roast samples (100g) to test on your cafe machine',
    path: '/mau-thu-b2b',
    keywords: 'mau thu sample kit b2b mo quan test hat rang xay mien phi',
  },
  {
    id: 'supply-contracts',
    group: 'feature',
    titleVi: 'Hợp Đồng Nguyên Tắc & Khóa Giá Hạt Theo Mùa',
    titleEn: 'B2B Supply Contracts & Green Bean Price Lock',
    subtitleVi: 'Khóa giá trần 3–12 tháng chống biến động sàn cà phê & theo dõi sản lượng rút hàng',
    subtitleEn: 'Lock wholesale coffee rates for 3–12 months and track volume drawdowns',
    path: '/hop-dong-khoa-gia',
    keywords: 'hop dong khoa gia b2b price lock san luong cam ket chuoi quan',
  },
  {
    id: 'delivery-pod',
    group: 'feature',
    titleVi: 'Giao Hàng & Ký Biên Bản Giao Nhận Điện Tử (Digital POD)',
    titleEn: 'Delivery Dispatch & Digital Proof of Delivery',
    subtitleVi: 'Kiểm đếm thùng hàng, ký xác nhận trực tiếp trên điện thoại & xuất biên bản PDF',
    subtitleEn: 'Verify cartons, capture touch signatures, and print official POD receipts',
    path: '/giao-nhan-pod',
    keywords: 'giao hang pod ky nhan bien ban giao nhan dien tu delivery dispatch',
  },
  {
    id: 'equipment-care',
    group: 'feature',
    titleVi: 'Sổ Bảo Trì Máy Pha, Máy Xay & Lọc Nước Quán',
    titleEn: 'Espresso Machine, Grinder & Filter Maintenance Hub',
    subtitleVi: 'Tự động đếm tuổi thọ lưỡi xay (kg), lõi lọc nước (lít) & lịch vệ sinh Backflush',
    subtitleEn: 'Automated countdowns for backflushing, gaskets, grinder burrs, and water cartridges',
    path: '/bao-tri-may-pha',
    keywords: 'bao tri may pha may xay loc nuoc backflush gasket luoi xay maintenance',
  },
  {
    id: 'cafe-menu-qr',
    group: 'feature',
    titleVi: 'Trình Tạo Menu Quán A4/A5 & Mã QR Đặt Tại Bàn',
    titleEn: 'Cafe Printable Menu & Table QR Builder',
    subtitleVi: 'Tùy biến món & giá, gắn huy hiệu Proudly Serving ROAR Coffee & in menu kèm mã QR',
    subtitleEn: 'Build custom branded cafe menus with table QR codes ready for printing',
    path: '/tao-menu-quan',
    keywords: 'tao menu quan qr dat ban thuc don in a4 tent card cafe menu',
  },
  {
    id: 'fnb-suite-hub',
    group: 'feature',
    titleVi: 'Bộ 8 Công Cụ Vận Hành & Tăng Trưởng Quán F&B',
    titleEn: 'F&B Cafe Operations & Growth Toolkit',
    subtitleVi: 'Tồn kho Par-Level, giao ca, tính lương, giá Grab/Shopee, thẻ tích điểm, QR Wi-Fi + VietQR, Dial-In & CAPEX',
    subtitleEn: 'All-in-one suite: inventory, shift checklist, payroll, app pricing, stamp card, Wi-Fi VietQR, dial-in & CAPEX',
    path: '/cong-cu-quan-fnb',
    keywords: 'cong cu quan fnb chu quan cafe van hanh tang truong bo cong cu',
  },
  {
    id: 'fnb-par-reorder',
    group: 'feature',
    titleVi: 'Dự Báo Hết Hàng & Kế Hoạch Nhập Nguyên Liệu (Par-Level)',
    titleEn: 'Par-Level & Ingredient Reorder Planner',
    subtitleVi: 'Tính ngày hết hàng theo sản lượng ly/ngày, xuất PO nhập kho CSV/PDF & đặt sỉ 1 chạm',
    subtitleEn: 'Forecast stock runway days and restock quantities from daily cup volume',
    path: '/du-bao-nguyen-lieu',
    keywords: 'du bao nguyen lieu par level ton kho nhap hang po cafe sua bot',
  },
  {
    id: 'fnb-shift-checklist',
    group: 'feature',
    titleVi: 'Checklist Mở/Đóng Ca & Kiểm Kê Quầy Bar',
    titleEn: 'Shift Checklist & Bar Inventory Reconciliation',
    subtitleVi: 'Checklist mở/giao/đóng ca, kiểm kê hao hụt hạt (g & %) và đối soát két tiền cuối ca',
    subtitleEn: 'Opening/closing bar checklists, bean variance tracking & cash drawer check',
    path: '/checklist-giao-ca',
    keywords: 'checklist giao ca mo ca dong ca kiem ke hat hao hut ket tien',
  },
  {
    id: 'fnb-staff-payroll',
    group: 'feature',
    titleVi: 'Xếp Lịch Ca Nhân Viên & Bảng Lương Quán Mini',
    titleEn: 'Staff Shift Scheduler & Payroll Mini-Tool',
    subtitleVi: 'Xếp ca 7 ngày (S/C/T/Full/Off), tính quỹ lương tháng & cảnh báo tỷ lệ lương >22% doanh thu',
    subtitleEn: '7-day shift roster with auto payroll & >22% labor cost alert',
    path: '/lich-ca-tinh-luong',
    keywords: 'lich ca xep ca nhan vien tinh luong bang luong labor cost',
  },
  {
    id: 'fnb-app-pricing',
    group: 'feature',
    titleVi: 'Tính Giá Bán App Giao Hàng (GrabFood · ShopeeFood · BeFood)',
    titleEn: 'Delivery App Pricing Calculator',
    subtitleVi: 'Tính chiết khấu app, voucher & bao bì để giữ nguyên lãi ròng như bán tại quán',
    subtitleEn: 'Calculate recommended GrabFood/ShopeeFood/BeFood menu prices preserving net profit',
    path: '/tinh-gia-app-giao-hang',
    keywords: 'grabfood shopeefood befood tinh gia app giao hang hoa hong chiet khau',
  },
  {
    id: 'fnb-stamp-voucher',
    group: 'feature',
    titleVi: 'Trình Tạo Thẻ Tích Điểm & Standee Khuyến Mãi QR',
    titleEn: 'Loyalty Stamp Card & Promo Standee QR Builder',
    subtitleVi: 'Thiết kế thẻ tích điểm 6/8/10 dấu & voucher/standee A5/A6 kèm QR quét thật',
    subtitleEn: 'Design printable 6/8/10-stamp loyalty cards & QR promo standees',
    path: '/tao-the-tich-diem',
    keywords: 'the tich diem loyalty stamp card mua 9 tang 1 standee voucher qr',
  },
  {
    id: 'fnb-wifi-vietqr',
    group: 'feature',
    titleVi: 'Tạo Biển QR Wi-Fi Tự Động & VietQR Chuyển Khoản 2-trong-1',
    titleEn: '2-in-1 Wi-Fi Auto-Connect QR & VietQR Standee',
    subtitleVi: 'In biển đặt quầy A5 quét vào Wi-Fi tức thì kèm mã VietQR chuyển khoản ngân hàng thật',
    subtitleEn: 'Printable A5 counter standee with auto-connect Wi-Fi QR & live VietQR bank transfer',
    path: '/tao-bien-qr-wifi-vietqr',
    keywords: 'wifi qr vietqr chuyen khoan bien dat ban ngan hang standee a5',
  },
  {
    id: 'fnb-espresso-dialin',
    group: 'feature',
    titleVi: 'Sổ Dial-In Espresso Hằng Ngày & Chỉnh Vị Quầy Bar',
    titleEn: 'Daily Espresso Dial-In Log & Barista Coach',
    subtitleVi: 'Ghi cỡ xay, dose, yield, thời gian chiết xuất kèm chẩn đoán chỉnh vị chua/đắng',
    subtitleEn: 'Log daily espresso shots with live sour/bitter extraction troubleshooting',
    path: '/so-dial-in-espresso',
    keywords: 'dial in espresso chiet xuat chinh may xay shot log barista',
  },
  {
    id: 'fnb-capex-payback',
    group: 'feature',
    titleVi: 'Dự Toán Đầu Tư Mở Quán (CAPEX) & Thời Gian Hoàn Vốn',
    titleEn: 'New Cafe CAPEX & Payback Planner',
    subtitleVi: '3 mô hình Kiosk / Quán phố / Specialty, tính điểm hòa vốn ly/ngày, tháng hoàn vốn & ROI',
    subtitleEn: 'Estimate startup CAPEX, monthly OPEX, break-even cups/day, payback months & ROI',
    path: '/du-toan-mo-quan-capex',
    keywords: 'capex opex mo quan cafe du toan von hoan von roi diem hoa von kiosk',
  },
  {
    id: 'fnb-menu-engineering',
    group: 'feature',
    titleVi: 'Ma Trận Tối Ưu Thực Đơn (Menu Engineering 4 Góc)',
    titleEn: 'Menu Engineering 4-Quadrant Matrix',
    subtitleVi: 'Phân loại món Ngôi sao / Ngựa thồ / Ẩn số / Cần cắt bỏ theo sản lượng & lãi gộp',
    subtitleEn: 'Classify Star, Plowhorse, Puzzle & Dog drinks with live quadrant chart',
    path: '/ma-tran-menu',
    keywords: 'ma tran menu engineering ngoi sao star plowhorse puzzle dog thuc don',
  },
  {
    id: 'fnb-fifo-labels',
    group: 'feature',
    titleVi: 'Trình Tạo Tem Hạn Dùng Quầy Bar & FIFO (A4 / 50×30mm)',
    titleEn: 'Bar FIFO & Shelf-Life Label Printer',
    subtitleVi: 'Tính hạn dùng ATTP cho sữa, Cold Brew, trà ủ & in tem A4 hoặc máy tem nhiệt 50×30mm',
    subtitleEn: 'HACCP expiry labels for A4 sheets or 50×30mm thermal bar sticker printers',
    path: '/tem-han-dung-quay-bar',
    keywords: 'tem han dung fifo attp haccp may in tem nhiet 50x30 sua cold brew',
  },
  {
    id: 'fnb-promo-simulator',
    group: 'feature',
    titleVi: 'Mô Phỏng Lãi/Lỗ Khuyến Mãi & Combo Giờ Vàng',
    titleEn: 'Promo, BOGO & Happy Hour Profit Simulator',
    subtitleVi: 'Kiểm tra Mua 1 Tặng 1, Giảm 20% giờ vàng, Combo để tính chính xác % đơn cần tăng',
    subtitleEn: 'Simulate BOGO, discounts & bundles to prevent profit-eroding promos',
    path: '/mo-phong-khuyen-mai',
    keywords: 'khuyen mai bogo mua 1 tang 1 gio vang happy hour combo upsell',
  },
  {
    id: 'fnb-waste-log',
    group: 'feature',
    titleVi: 'Sổ Ghi Nhận Hủy Hàng & Thất Thoát Quầy Bar',
    titleEn: 'Bar Waste & Shrinkage Tracker',
    subtitleVi: 'Ghi nhanh món pha lỗi, sữa hết hạn, test máy & quy đổi tiền thất thoát hằng tháng',
    subtitleEn: 'Track daily bar waste by shift and reason to protect profit margins',
    path: '/nhat-ky-huy-hang',
    keywords: 'huy hang that thoat waste shrinkage pha sai het han quay bar',
  },
  {
    id: 'fnb-review-standee',
    group: 'feature',
    titleVi: 'Biển QR Đánh Giá 5★ Google Maps & Góp Ý Riêng',
    titleEn: 'QR Google Maps 5-Star Review Standee',
    subtitleVi: 'In biển đặt bàn A5 kéo đánh giá 5★ Google Maps & đón góp ý riêng về Zalo chủ quán',
    subtitleEn: 'Printable A5 standee with Google Maps review QR & private feedback routing',
    path: '/tao-bien-danh-gia-qr',
    keywords: 'danh gia 5 sao google maps review qr standee gop y local seo',
  },
  {
    id: 'fnb-mini-pnl',
    group: 'feature',
    titleVi: 'Báo Cáo Lãi/Lỗ Quán Nhanh Theo Tháng (Mini Café P&L)',
    titleEn: '1-Page Monthly Cafe P&L Snapshot',
    subtitleVi: 'Tính Lãi ròng, Prime Cost (COGS + Lương) & chẩn đoán tỷ trọng chi phí chuẩn F&B',
    subtitleEn: '1-page monthly cafe P&L with Prime Cost and industry benchmarks',
    path: '/bao-cao-lai-lo-quan',
    keywords: 'pnl bao cao lai lo quan cafe prime cost cogs labor rent tai chinh',
  },
  {
    id: 'fnb-mini-pos',
    group: 'feature',
    titleVi: 'Mini POS Quầy Bar, VietQR Động & In Tem Ly Nhiệt',
    titleEn: 'Mini Counter Bar POS & Cup Sticker Printer',
    subtitleVi: 'Bán hàng nhanh, tính tiền thối, VietQR đúng tiền đơn, in bill K80/K58 & tem ly 50×30mm',
    subtitleEn: 'Countertop POS with dynamic VietQR, K80/K58 receipts & 50x30mm cup stickers',
    path: '/mini-pos-quay-bar',
    keywords: 'mini pos quay bar in bill nhiet k80 k58 tem ly 50x30 vietqr thu ngan',
  },
  {
    id: 'fnb-cash-drawer',
    group: 'feature',
    titleVi: 'Kiểm Đếm Két Tiền Mặt & Chốt Ca Cuối Ngày',
    titleEn: 'Cash Drawer Counter & Shift Reconciliation',
    subtitleVi: 'Đếm mệnh giá 500k–1k, đối soát thừa/thiếu két & in phiếu chốt ca nhiệt',
    subtitleEn: 'Banknote denomination counter, shift cash reconciliation & thermal handover slip',
    path: '/kiem-dem-ket-tien',
    keywords: 'kiem dem ket tien chot ca doi soat thua thieu menh gia thu ngan',
  },
  {
    id: 'fnb-batch-scaler',
    group: 'feature',
    titleVi: 'Quy Đổi Công Thức Mẻ Lớn (1L–10L) & Bảng SOP A4',
    titleEn: 'Batch Recipe Scaler & Printable A4 Bar SOP',
    subtitleVi: 'Nhân tỷ lệ gram/ml cốt phin, Cold Brew, kem muối, trà ủ & in bảng SOP A4 treo quầy',
    subtitleEn: 'Scale café master recipes accurately with cost-per-cup & printable A4 bar SOP',
    path: '/quy-doi-cong-thuc-me',
    keywords: 'quy doi cong thuc me lon batch scaler cold brew cot phin kem muoi sop a4',
  },
  {
    id: 'fnb-pin-clock',
    group: 'feature',
    titleVi: 'Máy Chấm Công Nhân Viên Quầy Bar Bằng Mã PIN',
    titleEn: 'Barista PIN Clock-In / Clock-Out Terminal',
    subtitleVi: 'Nhân viên bấm Vào/Ra ca bằng mã PIN 4 số, tổng hợp giờ công & xuất CSV/in bảng công',
    subtitleEn: '4-digit PIN attendance terminal tracking shifts, hours worked & payroll estimates',
    path: '/cham-cong-pin-quay-bar',
    keywords: 'cham cong pin nhan vien barista vao ca ra ca gio cong bang luong',
  },
  {
    id: 'user-office-bill-splitter',
    group: 'feature',
    titleVi: 'Chia Tiền Cà Phê Nhóm Văn Phòng + VietQR Từng Người',
    titleEn: 'Office Coffee Bill Splitter + Individual VietQR',
    subtitleVi: 'Chia phí ship & voucher theo tỷ lệ món, sinh mã VietQR riêng từng người & copy gửi Zalo',
    subtitleEn: 'Split group coffee orders, shipping & vouchers with individual VietQR codes',
    path: '/chia-tien-ca-phe-nhom',
    keywords: 'chia tien ca phe nhom van phong vietqr bill splitter ship voucher zalo',
  },
  {
    id: 'user-home-bean-vault',
    group: 'feature',
    titleVi: 'Tủ Hạt Cà Phê Tại Nhà & Nhắc Độ Tươi Degas',
    titleEn: 'Home Coffee Bean Vault & Degas Tracker',
    subtitleVi: 'Theo dõi ngày rang, cửa sổ đỉnh hương vị (Peak Window) & đếm ngược ngày sắp hết hạt',
    subtitleEn: 'Track roast dates, peak degas flavor window & remaining cups at home',
    path: '/tu-hat-ca-phe-tai-nha',
    keywords: 'tu hat ca phe tai nha degas do tuoi ngay rang het hat bean vault',
  },
  {
    id: 'user-coffee-order-card',
    group: 'feature',
    titleVi: 'Thẻ Gu Cà Phê Cá Nhân (Tải Ảnh PNG Đưa Barista)',
    titleEn: 'My Personal Coffee Order Card Builder',
    subtitleVi: 'Lưu gu uống chuẩn thành ảnh PNG bỏ túi đưa Barista & gợi ý dòng hạt ROAR hợp vị',
    subtitleEn: 'Export a personal PNG coffee preference card for baristas with bean matching',
    path: '/the-gu-ca-phe-ca-nhan',
    keywords: 'the gu ca phe ca nhan order card barista png do ngot it da sua dac',
  },
  {
    id: 'user-caffeine-budget',
    group: 'feature',
    titleVi: 'Theo Dõi Caffeine Giờ Ngủ & Ngân Sách Cà Phê Tháng',
    titleEn: 'Caffeine Half-Life & Monthly Coffee Budget Tracker',
    subtitleVi: 'Biểu đồ bán hủy caffeine trước giờ đi ngủ & tính tiền tiết kiệm tự pha ROAR tại nhà',
    subtitleEn: 'Bedtime caffeine decay chart and monthly café vs home-brew savings tracker',
    path: '/theo-doi-caffeine-ngan-sach',
    keywords: 'caffeine ban huy giac ngu ngan sach thang tiet kiem tu pha sleep budget',
  },
  {
    id: 'user-roar-focus-cafe',
    group: 'feature',
    titleVi: 'ROAR Focus Café · Pomodoro 25/50p & Mixer Âm Thanh Quán',
    titleEn: 'ROAR Focus Café · Pomodoro Timer & Ambient Sound Mixer',
    subtitleVi: 'Đồng hồ Pomodoro tập trung sâu kèm mixer tiếng mưa, quán cà phê, máy rang & brown noise',
    subtitleEn: 'Pomodoro focus timer with live Web Audio rain, café murmur, roaster & brown noise mixer',
    path: '/roar-focus-cafe',
    keywords: 'roar focus cafe pomodoro tap trung tieng mua quan ca phe brown noise ambient',
  },
  {
    id: 'user-mood-drink-picker',
    group: 'feature',
    titleVi: 'Hôm Nay Uống Gì? (Gợi Ý Tâm Trạng & Quay Chọn Cho Team)',
    titleEn: 'What to Drink Today? Mood Matcher & Office Team Picker',
    subtitleVi: 'Gợi ý đồ uống theo tâm trạng hoặc quay chọn ngẫu nhiên cho cả nhóm văn phòng gửi Zalo',
    subtitleEn: 'Mood-based coffee suggestions or randomized office team drink spinner',
    path: '/quay-mon-hom-nay',
    keywords: 'hom nay uong gi tam trang quay mon random team van phong zalo',
  },
  {
    id: 'fnb-kds-bar',
    group: 'feature',
    titleVi: 'Màn Hình Pha Chế Bar KDS & Bảng Gọi Số Lấy Ly Cho Khách',
    titleEn: 'Mini Bar KDS Queue & Customer Pickup Display',
    subtitleVi: 'Nhận đơn trực tiếp từ Mini POS, chuyển trạng thái Chờ → Đang pha → Mời lấy ly kèm chuông gọi số',
    subtitleEn: 'Live bar prep queue linked to Mini POS with customer pickup number display & chime',
    path: '/man-hinh-bar-kds',
    keywords: 'man hinh bar kds pha che bang goi so lay ly pickup queue pos',
  },
  {
    id: 'fnb-supplier-payables',
    group: 'feature',
    titleVi: 'Quản Lý Đơn Nhập Hàng (PO) & Sổ Công Nợ Nhà Cung Cấp',
    titleEn: 'Supplier PO & Payables Tracker',
    subtitleVi: 'Theo dõi phiếu nhập nguyên liệu, cảnh báo công nợ sắp/quá hạn & in đối chiếu A4',
    subtitleEn: 'Track supplier purchase orders, due dates, partial payments & printable A4 statements',
    path: '/so-cong-no-nha-cung-cap',
    keywords: 'so cong no nha cung cap po don nhap hang qua han doi chieu a4 supplier',
  },
  {
    id: 'fnb-barista-quiz',
    group: 'feature',
    titleVi: 'Bài Kiểm Tra Thử Việc Barista (15 Câu) & Chấm Thực Hành',
    titleEn: 'Barista Onboarding Quiz (15 Qs) & Practical Rubric',
    subtitleVi: 'Trắc nghiệm 15 câu Espresso/ATTP/FIFO cùng phiếu chấm thực hành 5 tiêu chí in A4',
    subtitleEn: '15-question barista quiz with 5-point practical scoring rubric & printable A4 sheet',
    path: '/kiem-tra-thu-viec-barista',
    keywords: 'kiem tra thu viec barista test 15 cau sca attp thuc hanh danh gia dao tao',
  },
  {
    id: 'fnb-utility-cost',
    group: 'feature',
    titleVi: 'Ước Tính Điện, Nước, Đá Bi & Khấu Hao Thiết Bị Theo Tháng',
    titleEn: 'Monthly Electricity, Water, Ice & Equipment Depreciation Estimator',
    subtitleVi: 'Tính kWh từng máy quầy bar, chi phí ẩn/ly và đồng bộ 1 chạm sang Báo cáo P&L',
    subtitleEn: 'Calculate monthly appliance kWh, water/ice & depreciation per cup with P&L sync',
    path: '/uoc-tinh-dien-nuoc-thiet-bi',
    keywords: 'uoc tinh dien nuoc da bi khau hao thiet bi kwh may espresso pnl chi phi an',
  },
  {
    id: 'partner-media-kit',
    group: 'feature',
    titleVi: 'Kho Tài Liệu Bán Hàng & Media Kit Đối Tác',
    titleEn: 'Partner Media Kit & Sales Enablement Vault',
    subtitleVi: 'Spec Sheet 8 dòng hạt, POSM đặt quầy, kịch bản chốt quán & sổ tay Barista',
    subtitleEn: 'Download bean spec sheets, counter POSM, B2B sales scripts & brew guides',
    path: '/tai-lieu-doi-tac',
    keywords: 'tai lieu doi tac media kit spec sheet posm standee kich ban ban hang',
  },
  {
    id: 'esg-impact',
    group: 'feature',
    titleVi: 'Chứng Nhận Cà Phê Bền Vững ESG & Dấu Chân Carbon',
    titleEn: 'Corporate ESG Sustainability & Carbon Impact Certificate',
    subtitleVi: 'Tính thặng dư nông hộ Direct Trade, CO₂ tiết giảm & in Chứng nhận ESG PDF',
    subtitleEn: 'Quantify Direct Trade farmer premiums, CO₂ savings & print ESG certificates',
    path: '/chung-nhan-esg',
    keywords: 'esg ben vung carbon footprint direct trade nong ho csr doanh nghiep chung nhan',
  },
  {
    id: 'voice-reminders',
    group: 'feature',
    titleVi: 'Lịch Nhắc Thông Minh & Nhắc Bằng Giọng Nói ROAR',
    titleEn: 'Smart Schedule & Spoken Voice Reminders',
    subtitleVi: 'Tự đọc giọng tiếng Việt nhắc pha cà phê, uống nước, cắt caffeine & xuất lịch .ICS',
    subtitleEn: 'Automated voice reminders for brewing, hydration, caffeine curfew & .ICS export',
    path: '/lich-nhac-giong-noi',
    keywords: 'lich nhac thong minh giong noi voice reminder bao thuc doc tieng viet uong nuoc cat caffeine',
  },
  {
    id: 'roast-lab',
    group: 'feature',
    titleVi: 'Phòng Rang Ảo Trực Tiếp (Roast Curve Lab)',
    titleEn: 'Interactive Roast Curve & Bean Lab',
    subtitleVi: 'Kéo thanh nhiệt 145°C–234°C xem hạt biến màu, 1st/2nd Crack & biểu đồ hương vị',
    subtitleEn: 'Scrub 145°C–234°C roast timeline with live bean color & flavor shift',
    path: '/phong-rang-ao',
    keywords: 'phong rang ao roast curve lab rang nhat rang vua rang dam agtron 1st crack',
  },
  {
    id: 'mood-pairing',
    group: 'feature',
    titleVi: 'Hôm Nay Uống Gì? (Gợi Ý Theo Tâm Trạng & Đồ Ăn)',
    titleEn: 'Mood & Food Pairing Coffee Picker',
    subtitleVi: 'Chọn tâm trạng + đồ ăn kèm → ra ngay công thức pha, hạt ROAR & nhạc quán',
    subtitleEn: 'Pick your mood + snack pairing for tailored recipe, beans & soundtrack',
    path: '/hom-nay-uong-gi',
    keywords: 'hom nay uong gi mood pairing tam trang banh mi croissant keo ngot goi y',
  },
  {
    id: 'extraction-compass',
    group: 'feature',
    titleVi: 'La Bàn Chiết Xuất 2D & Bác Sĩ Pha Chế',
    titleEn: '2D Coffee Extraction Compass & Troubleshooter',
    subtitleVi: 'Chạm tọa độ Chua/Đắng × Nhạt/Đậm để vẽ mũi tên cân chỉnh về Sweet Spot',
    subtitleEn: 'Tap Sour/Bitter × Weak/Strong grid for instant dial-in correction vector',
    path: '/bac-si-pha-che',
    keywords: 'la ban chiet xuat bac si pha che chua dang nhat dam sweet spot dial in',
  },
  {
    id: 'gift-scratch-card',
    group: 'feature',
    titleVi: 'Thiệp Quà Tặng Sáp Vàng & Cào Voucher Ẩn',
    titleEn: 'Wax Seal Gift Unboxing & Gold Foil Scratch Card',
    subtitleVi: 'Trải nghiệm mở thiệp sáp ROAR & cào lớp nhũ vàng mở mã ưu đãi bí mật',
    subtitleEn: 'Break the wax seal and scratch gold foil to reveal a secret voucher',
    path: '/gift/roar-reserve-gift-demo',
    keywords: 'thiep qua tang cao voucher sap vang gift unboxing scratch card qua tang',
  },
  {
    id: 'taste-quiz',
    group: 'feature',
    titleVi: 'Trắc nghiệm Tìm Gu Cà Phê 30 giây & Tự Phối Trộn 3D',
    titleEn: '30s Coffee Taste Quiz & 3D Custom Blend Studio',
    subtitleVi: 'Gợi ý chuẩn tỷ lệ Robusta/Arabica, xoay túi 3D, chọn huy hiệu & tải ảnh PNG',
    subtitleEn: 'Find your roast profile, tilt 3D pouch with crests & export PNG mockup',
    path: '/tim-gu-ca-phe',
    keywords: 'tim gu quiz coffee lab phoi tron nhan rieng custom blend 3d png',
  },
  {
    id: 'subscription',
    group: 'feature',
    titleVi: 'Giao Cà Phê Định Kỳ (Tiết kiệm đến 15% + Freeship)',
    titleEn: 'Coffee Subscription (Save up to 15% + Freeship)',
    subtitleVi: 'Tự động rang mới và giao định kỳ 14–45 ngày không lo hết hạt',
    subtitleEn: 'Freshly roasted recurring delivery every 14–45 days',
    path: '/giao-dinh-ky',
    keywords: 'giao dinh ky subscription dat dinh ky freeship tiet kiem',
  },
  {
    id: 'community-viral',
    group: 'feature',
    titleVi: 'Cộng đồng ROAR · Giải Đấu Tuần · Blind-Box · Chém Giá',
    titleEn: 'ROAR Community · Weekly Tournament · Blind-Box · Slash',
    subtitleVi: 'Đập hộp 8 linh vật, tổ đội điểm danh 7 ngày & chém giá tập thể',
    subtitleEn: 'Collect 8 mascots, 7-day squad chest & group slash deals',
    path: '/community',
    keywords: 'cong dong blind box linh vat giai dau tuan chem gia to doi diem danh',
  },
  {
    id: 'roast-trace',
    group: 'feature',
    titleVi: 'Truy xuất Mẻ Rang & Nhật ký Cao Nguyên',
    titleEn: 'Roast Batch Traceability',
    subtitleVi: 'Kiểm tra ngày rang, nông hộ, độ cao và đường cong rang mẻ hạt',
    subtitleEn: 'Verify roast date, farm lot, altitude & roast curve',
    path: '/truy-xuat-me-rang',
    keywords: 'truy xuat me rang trace batch ngay rang cau dat dak lak',
  },
  {
    id: 'guide-phin',
    group: 'guide',
    titleVi: 'Cẩm nang pha Phin Truyền Thống chuẩn đậm vị',
    titleEn: 'Vietnamese Phin Brewing Master Guide',
    subtitleVi: 'Tỷ lệ 25g cà phê · 92°C · Ủ 30 giây cho giọt đậm sánh mịn',
    subtitleEn: '25g dose · 92°C · 30s bloom for syrupy rich Phin extraction',
    path: '/brewing-handbook',
    keywords: 'pha phin cam nang pha che ty le nuoc nhiet do u ca phe',
  },
  {
    id: 'guide-espresso',
    group: 'guide',
    titleVi: 'Công thức pha Espresso & Latte Art tại nhà',
    titleEn: 'Espresso & Latte Art Home Guide',
    subtitleVi: '18g in → 36g out trong 27 giây · Crema dày màu hạt dẻ',
    subtitleEn: '18g in → 36g out in 27s · Rich hazelnut crema',
    path: '/brewing-handbook',
    keywords: 'espresso may pha latte cappuccino crema chiet xuat barista',
  },
  {
    id: 'guide-pourover',
    group: 'guide',
    titleVi: 'Pour-Over V60 & Cold Brew ủ lạnh 14 giờ',
    titleEn: 'V60 Pour-Over & 14h Cold Brew Guide',
    subtitleVi: 'Khai mở hương hoa quả thanh tao của Arabica Cầu Đất 1.500m',
    subtitleEn: 'Unlock floral & fruity notes of 1,500m Cau Dat Arabica',
    path: '/brewing-handbook',
    keywords: 'v60 pour over cold brew u lanh arabica chua thanh',
  },
];

const TRENDING_TERMS_VI = [
  'Dùng thử 99K',
  'Cà phê pha phin',
  'Tính tiền cà phê 1 năm',
  'Mở khóa quà 50K',
  'Eat-Clean 2 kcal',
  'Làm KOC vốn 0₫',
  'Espresso cho quán',
  'Tìm gu MBTI',
];
const TRENDING_TERMS_EN = [
  '99K Trial Pack',
  'Phin Coffee',
  '1-Year Savings',
  'Unlock 50K Gift',
  'Eat-Clean 2 kcal',
  'KOC Program',
  'Cafe Espresso',
  'Taste Quiz',
];

const RECENT_SEARCH_KEY = 'roar_recent_searches';

function foldText(str: string): string {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

interface ParsedSearchIntent {
  hasIntent: boolean;
  maxVnd: number | null;
  lowAcidity: boolean;
  bold: boolean;
  floral: boolean;
  sweet: boolean;
  espresso: boolean;
  phin: boolean;
  drip: boolean;
  coldbrew: boolean;
  gift: boolean;
  nutsSnacks: boolean;
  summaryVi: string;
  summaryEn: string;
}

function parseSearchIntent(q: string): ParsedSearchIntent {
  const empty: ParsedSearchIntent = {
    hasIntent: false,
    maxVnd: null,
    lowAcidity: false,
    bold: false,
    floral: false,
    sweet: false,
    espresso: false,
    phin: false,
    drip: false,
    coldbrew: false,
    gift: false,
    nutsSnacks: false,
    summaryVi: '',
    summaryEn: '',
  };
  if (!q) return empty;

  let maxVnd: number | null = null;
  const kMatch = q.match(/(?:duoi|under|<=|tam|khoang|\s|^)(\d{2,4})\s*k\b/);
  if (kMatch) {
    const val = Number(kMatch[1]);
    if (val >= 30 && val <= 5000) maxVnd = val * 1000;
  } else {
    const vndMatch = q.match(/(?:duoi|under|<=)\s*(\d{5,7})\b/);
    if (vndMatch) {
      const val = Number(vndMatch[1]);
      if (val >= 30000 && val <= 5000000) maxVnd = val;
    }
  }

  const lowAcidity = /(it chua|khong chua|ko chua|bot chua|low acid)/.test(q);
  const bold = /(dam|dang|manh|bold|tinh tao|robusta|culi)/.test(q);
  const floral = /(thom|chua thanh|hoa qua|floral|fruity|arabica|cau dat|nhe nhang)/.test(q);
  const sweet = /(ngot|sua|caramel|honey|mat ong|hoa tan|instant)/.test(q);
  const espresso = /(pha may|espresso|latte|cappuccino|crema)/.test(q);
  const phin = /(pha phin|\bphin\b)/.test(q) && !/(phin giay)/.test(q);
  const drip = /(phin giay|drip|tui loc)/.test(q);
  const coldbrew = /(cold brew|coldbrew|u lanh|pour over|v60)/.test(q);
  const gift = /(qua tang|voucher|gift|tang qua|ly su|binh giu nhiet|non|du |tote|merch)/.test(q);
  const nutsSnacks = /(hat |dieu|mac ca|macadamia|hanh nhan|almond|oc cho|walnut|bi xanh|pumpkin|de cuoi|pistachio|ko nia|xoai|mango|nho |raisin|granola|banh hat|cacao|cocoa|eat clean|an vat|snack)/.test(q);

  const labelsVi: string[] = [];
  const labelsEn: string[] = [];
  if (nutsSnacks) {
    labelsVi.push('Hạt, Đồ ăn nhẹ & Cacao');
    labelsEn.push('Nuts, Snacks & Cacao');
  }
  if (gift) {
    labelsVi.push('Quà tặng & Voucher');
    labelsEn.push('Gifts & Vouchers');
  }
  if (bold) {
    labelsVi.push('Gu đậm đà');
    labelsEn.push('Bold body');
  }
  if (lowAcidity) {
    labelsVi.push('Ít chua');
    labelsEn.push('Low acidity');
  }
  if (floral) {
    labelsVi.push('Thơm thanh hoa quả');
    labelsEn.push('Floral & bright');
  }
  if (sweet) {
    labelsVi.push('Hậu ngọt dịu');
    labelsEn.push('Sweet finish');
  }
  if (espresso) {
    labelsVi.push('Pha máy Espresso');
    labelsEn.push('Espresso');
  }
  if (phin) {
    labelsVi.push('Pha Phin');
    labelsEn.push('Phin brew');
  }
  if (drip) {
    labelsVi.push('Phin giấy tiện lợi');
    labelsEn.push('Drip bag');
  }
  if (coldbrew) {
    labelsVi.push('Pour-Over / Cold Brew');
    labelsEn.push('Pour-Over / Cold Brew');
  }
  if (maxVnd !== null) {
    labelsVi.push(`Ngân sách ≤ ${maxVnd.toLocaleString('vi-VN')}₫`);
    labelsEn.push(`Budget ≤ ${maxVnd.toLocaleString('en-US')}₫`);
  }

  const hasIntent = labelsVi.length > 0;
  return {
    hasIntent,
    maxVnd,
    lowAcidity,
    bold,
    floral,
    sweet,
    espresso,
    phin,
    drip,
    coldbrew,
    gift,
    nutsSnacks,
    summaryVi: labelsVi.join(' · '),
    summaryEn: labelsEn.join(' · '),
  };
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({ open, onClose }) => {
  const { lang, t, localePath } = useI18n();
  const { user, formatPrice, addToCart, showToast } = useStore();
  const isAdmin = user?.role === 'admin';
  const isManager = user?.role === 'admin' || user?.role === 'b2b_partner';
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<any>(null);

  const [query, setQuery] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [articles, setArticles] = useState<any[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [listening, setListening] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem(RECENT_SEARCH_KEY) : null;
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((s) => typeof s === 'string').slice(0, 6) : [];
    } catch {
      return [];
    }
  });

  const saveRecentSearch = (term: string) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
      try {
        window.localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(next));
      } catch {
        // silent
      }
      return next;
    });
  };

  const removeRecentSearch = (term: string) => {
    setRecentSearches((prev) => {
      const next = prev.filter((item) => item !== term);
      try {
        window.localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(next));
      } catch {
        // silent
      }
      return next;
    });
  };

  const clearRecentSearches = () => {
    setRecentSearches([]);
    try {
      window.localStorage.removeItem(RECENT_SEARCH_KEY);
    } catch {
      // silent
    }
  };

  const stopVoiceSearch = () => {
    try {
      recognitionRef.current?.stop?.();
    } catch {
      // silent
    }
    recognitionRef.current = null;
    setListening(false);
  };

  const toggleVoiceSearch = () => {
    if (listening) {
      stopVoiceSearch();
      return;
    }
    const SpeechRec =
      typeof window !== 'undefined'
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;
    if (!SpeechRec) {
      showToast(
        t(
          'Trình duyệt hiện tại chưa hỗ trợ tìm kiếm giọng nói.',
          'Voice search is not supported in this browser.'
        )
      );
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = lang === 'vi' ? 'vi-VN' : 'en-US';
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onstart = () => setListening(true);
      rec.onresult = (event: any) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          transcript += event.results[i][0]?.transcript || '';
        }
        const cleaned = transcript.trim();
        if (cleaned) {
          setQuery(cleaned);
          if (event.results[event.results.length - 1]?.isFinal) {
            saveRecentSearch(cleaned);
          }
        }
      };
      rec.onerror = () => {
        setListening(false);
        recognitionRef.current = null;
      };
      rec.onend = () => {
        setListening(false);
        recognitionRef.current = null;
      };
      recognitionRef.current = rec;
      rec.start();
    } catch {
      setListening(false);
    }
  };

  useEffect(() => {
    if (!open && listening) stopVoiceSearch();
  }, [open, listening]);

  useEffect(() => {
    if (!open) return;
    window.setTimeout(() => inputRef.current?.focus(), 40);
    if (products.length === 0) {
      fetchProductsWithFallback(new URLSearchParams())
        .then((list) => setProducts((list || []).filter((p) => p.status === 'active')))
        .catch(() => {});
    }
    if (articles.length === 0) {
      fetchJournalWithFallback()
        .then((list) => setArticles(Array.isArray(list) ? list : []))
        .catch(() => {});
    }
  }, [open, products.length, articles.length]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  const normalizedQ = foldText(query);
  const searchIntent = useMemo(() => parseSearchIntent(normalizedQ), [normalizedQ]);
  const totalGamesCount = DEFAULT_GAME_CONFIGS.length;

  const matchedProducts = useMemo(() => {
    if (!normalizedQ) return products.filter((p) => p.category !== 'green_bean').slice(0, 4);

    const scored = products
      .map((p) => {
        const variantTokens = (p.variants || [])
          .map((v) => `${v.sku || ''} ${v.barcode || ''} ${v.label || ''}`)
          .join(' ');
        const hay = foldText(
          `${p.name_vi} ${p.name_en} ${p.sku} ${p.barcode || ''} ${variantTokens} ${p.category} ${p.sub_category || ''} ${p.coffee_type || ''} ${p.roast_profile_vi || ''} ${p.tasting_notes_vi || ''} ${p.subtitle_vi || ''} ${(p.brewing_methods || []).join(' ')}`
        );
        const effPrice = p.variants?.[0]?.priceVnd || p.price_vnd;
        let score = 0;

        const cleanCode = query.trim().toLowerCase();
        const exactBarcodeOrSku =
          cleanCode.length >= 4 &&
          (String(p.sku || '').toLowerCase() === cleanCode ||
            String(p.barcode || '').toLowerCase() === cleanCode ||
            (p.variants || []).some(
              (v) =>
                String(v.sku || '').toLowerCase() === cleanCode ||
                String(v.barcode || '').toLowerCase() === cleanCode
            ));
        if (exactBarcodeOrSku) score += 260;
        if (hay.includes(normalizedQ)) score += 100;
        const tokens = normalizedQ.split(/\s+/).filter((tok) => tok.length >= 2);
        let tokenHits = 0;
        for (const tok of tokens) {
          if (hay.includes(tok)) tokenHits += 1;
        }
        if (tokenHits > 0) score += tokenHits * 14;

        if (searchIntent.hasIntent) {
          const isGiftItem =
            p.category === 'gift_voucher' ||
            /(voucher|qua tang|gift|ly su|binh|phin nhom|non|tote|du )/.test(hay);
          const isRobustaLike = /(robusta|culi|bold|dam|phin)/.test(hay);
          const isArabicaLike = /(arabica|cau dat|hoa qua|floral|signature|reserve|chua thanh)/.test(hay);

          if (searchIntent.nutsSnacks) {
            if (p.category === 'nuts_snacks_cacao') score += 60;
            else score -= 10;
          }
          if (searchIntent.gift) {
            if (isGiftItem) score += 55;
            else score -= 12;
          }
          if (searchIntent.lowAcidity) {
            if (isRobustaLike && !isGiftItem && p.category !== 'pepper' && p.category !== 'green_bean') score += 45;
            if (isArabicaLike && !isRobustaLike) score -= 25;
          }
          if (searchIntent.bold) {
            if (isRobustaLike && p.category !== 'green_bean') score += 40;
          }
          if (searchIntent.floral) {
            if (isArabicaLike && p.category !== 'green_bean') score += 45;
          }
          if (searchIntent.sweet) {
            if (/(honey|mat ong|caramel|sua|instant|hoa tan|milk)/.test(hay)) score += 42;
          }
          if (searchIntent.espresso) {
            if (/(espresso|pha may|crema|latte)/.test(hay)) score += 45;
          }
          if (searchIntent.phin) {
            if (/(phin|robusta|bold|heritage)/.test(hay) && p.category !== 'drip_bag') score += 40;
          }
          if (searchIntent.drip) {
            if (p.category === 'drip_bag' || /(phin giay|drip)/.test(hay)) score += 55;
          }
          if (searchIntent.coldbrew) {
            if (/(cold brew|pour over|v60|arabica|cau dat)/.test(hay)) score += 45;
          }
          if (searchIntent.maxVnd !== null) {
            if (effPrice > 0 && effPrice <= searchIntent.maxVnd && p.category !== 'green_bean') {
              score += 36;
            } else {
              score -= 60;
            }
          }
        }

        return { p, score };
      })
      .filter((x) => x.score > 18)
      .sort((a, b) => b.score - a.score);

    return scored.slice(0, 6).map((x) => x.p);
  }, [products, normalizedQ, searchIntent]);

  const matchedArticles = useMemo(() => {
    if (articles.length === 0) return [];
    if (!normalizedQ) return articles.slice(0, 3);
    return articles
      .filter((a) => {
        const hay = foldText(
          `${a.title_vi || ''} ${a.title_en || ''} ${a.excerpt_vi || ''} ${a.excerpt_en || ''} ${a.category || ''} ${a.slug || ''} ${String(a.content_vi || '').slice(0, 400)}`
        );
        return hay.includes(normalizedQ);
      })
      .slice(0, 5);
  }, [articles, normalizedQ]);

  const matchedGames = useMemo(() => {
    if (!normalizedQ) return DEFAULT_GAME_CONFIGS.slice(0, 4);
    return DEFAULT_GAME_CONFIGS.filter((g) => {
      const slug = GAME_URL_SLUGS[g.game_key] || g.game_key;
      const hay = foldText(
        `${g.title_vi} ${g.title_en} ${slug} ${g.game_key} ${g.subtitle_vi} ${g.subtitle_en}`
      );
      return hay.includes(normalizedQ);
    }).slice(0, 5);
  }, [normalizedQ]);

  const matchedShortcuts = useMemo(() => {
    const existingPaths = new Set(BREW_AND_FEATURE_SHORTCUTS.map((s) => s.path));
    const sitemapExtras: SearchShortcut[] = ROAR_SITEMAP_ROUTES.filter((r) => {
      if (!r.primaryPath || r.primaryPath.includes(':') || r.primaryPath === '/' || existingPaths.has(r.primaryPath)) {
        return false;
      }
      if (r.primaryPath.startsWith('/admin') || r.primaryPath.startsWith('/ops')) {
        return isAdmin;
      }
      if (r.primaryPath === '/roar-cafe-chain' || r.primaryPath === '/chuoi-quan-chi-nhanh') {
        return isManager;
      }
      return true;
    }).map((r) => ({
      id: `route-${r.stt}`,
      group: 'feature' as const,
      titleVi: r.nameVi,
      titleEn: r.nameVi,
      subtitleVi: `${r.group.replace(/^\d+\.\s*/, '')} · ${r.description}`,
      subtitleEn: `${r.group.replace(/^\d+\.\s*/, '')} · ${r.description}`,
      path: r.primaryPath,
      keywords: `${r.primaryPath} ${r.aliases} ${r.audience} ${r.group}`,
    }));

    const allowed = [
      ...BREW_AND_FEATURE_SHORTCUTS.filter((s) => {
        if (s.minRole === 'admin') return isAdmin;
        if (s.minRole === 'manager') return isManager;
        return true;
      }),
      ...sitemapExtras,
    ];

    if (!normalizedQ) return allowed.slice(0, 6);

    const tokens = normalizedQ.split(/\s+/).filter((tok) => tok.length >= 2);
    return allowed
      .map((s) => {
        const titleFold = foldText(`${s.titleVi} ${s.titleEn}`);
        const hay = foldText(`${s.titleVi} ${s.titleEn} ${s.subtitleVi} ${s.subtitleEn} ${s.keywords} ${s.path}`);
        let score = 0;
        if (titleFold.includes(normalizedQ)) score += 120;
        else if (hay.includes(normalizedQ)) score += 80;
        if (tokens.length > 0) {
          let hits = 0;
          for (const tok of tokens) {
            if (titleFold.includes(tok)) {
              hits += 1;
              score += 24;
            } else if (hay.includes(tok)) {
              hits += 1;
              score += 12;
            }
          }
          if (hits === tokens.length) score += 45;
          else if (score < 80 && hits < Math.ceil(tokens.length * 0.6)) score = 0;
        }
        return { s, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map((x) => x.s);
  }, [normalizedQ, isAdmin, isManager]);

  const flatDestinations = useMemo(() => {
    const list: Array<{ key: string; path: string }> = [];
    matchedProducts.forEach((p) => list.push({ key: `p-${p.id}`, path: `/product/${p.slug}` }));
    matchedArticles.forEach((a) => list.push({ key: `a-${a.slug || a.id}`, path: `/journal/${a.slug}` }));
    matchedGames.forEach((g) => {
      const slug = GAME_URL_SLUGS[g.game_key] || g.game_key;
      list.push({ key: `g-${g.game_key}`, path: `/play/${slug}` });
    });
    matchedShortcuts.forEach((s) => list.push({ key: `s-${s.id}`, path: s.path }));
    return list;
  }, [matchedProducts, matchedArticles, matchedGames, matchedShortcuts]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (flatDestinations.length ? (prev + 1) % flatDestinations.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          flatDestinations.length ? (prev - 1 + flatDestinations.length) % flatDestinations.length : 0
        );
      } else if (e.key === 'Enter' && flatDestinations[activeIndex]) {
        e.preventDefault();
        const target = flatDestinations[activeIndex];
        onClose();
        navigate(localePath(target.path));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, flatDestinations, activeIndex, navigate, localePath]);

  if (!open) return null;

  const go = (path: string) => {
    if (query.trim().length >= 2) saveRecentSearch(query.trim());
    stopVoiceSearch();
    onClose();
    navigate(localePath(path));
  };

  const hasAny =
    matchedProducts.length > 0 ||
    matchedArticles.length > 0 ||
    matchedGames.length > 0 ||
    matchedShortcuts.length > 0;
  let runningIdx = -1;

  const modalNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('Tìm kiếm toàn trang ROAR COFFEE', 'Global ROAR COFFEE Search')}
      className="fixed inset-0 z-[105] flex items-start justify-center p-3 sm:p-6 pt-[7vh] sm:pt-[10vh]"
    >
      <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-2xl rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/15 dark:border-[#C6A667]/30 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
        {/* Search Input Header */}
        <div className="px-4 py-3.5 border-b border-[#202020]/10 dark:border-white/10 flex items-center gap-2.5 bg-[#F8F5EF]/70 dark:bg-[#0E1512]">
          <Search className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              listening
                ? t('Đang lắng nghe giọng nói của bạn...', 'Listening to your voice...')
                : t(
                    `Tìm cà phê, điều rang muối, mắc ca, cacao, combo, ${totalGamesCount} game...`,
                    `Search coffee, cashews, macadamias, cacao, combos, ${totalGamesCount} games...`
                  )
            }
            className="flex-1 bg-transparent text-sm text-[#202020] dark:text-[#F1EFEA] placeholder:text-[#202020]/45 dark:placeholder:text-white/40 focus:outline-none min-w-0"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={t('Xóa từ khóa', 'Clear query')}
              className="p-1.5 text-[#202020]/50 dark:text-white/50 hover:text-[#202020] dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={toggleVoiceSearch}
            aria-label={t('Tìm bằng giọng nói', 'Voice search')}
            title={t('Tìm bằng giọng nói (Tiếng Việt / English)', 'Voice search')}
            className={`p-2 rounded-lg transition-colors cursor-pointer shrink-0 ${
              listening
                ? 'bg-red-600 text-white animate-pulse'
                : 'bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B] hover:text-white'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono text-[#202020]/55 dark:text-white/55 border border-[#202020]/15 dark:border-white/15 rounded">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Đóng tìm kiếm', 'Close search')}
            className="sm:hidden p-1 text-[#202020]/60 dark:text-white/60 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Recent Search History */}
        {recentSearches.length > 0 && !query && (
          <div className="px-4 py-2 border-b border-[#202020]/8 dark:border-white/10 flex flex-wrap items-center gap-1.5 bg-[#F8F5EF]/40 dark:bg-[#0E1512]/50">
            <Clock className="w-3.5 h-3.5 text-[#202020]/50 dark:text-white/50 shrink-0" />
            <span className="text-[11px] font-medium text-[#202020]/55 dark:text-white/55 mr-0.5">
              {t('Gần đây:', 'Recent:')}
            </span>
            {recentSearches.map((term) => (
              <span
                key={term}
                className="inline-flex items-center rounded-md bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 text-[11px] text-[#202020]/80 dark:text-[#F1EFEA]/85 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setQuery(term)}
                  className="px-2 py-0.5 hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer"
                >
                  {term}
                </button>
                <button
                  type="button"
                  onClick={() => removeRecentSearch(term)}
                  aria-label={t('Xóa khỏi lịch sử', 'Remove from history')}
                  className="px-1 py-0.5 text-[#202020]/40 dark:text-white/40 hover:text-red-600 cursor-pointer"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={clearRecentSearches}
              className="ml-auto text-[10px] font-medium text-[#202020]/50 dark:text-white/50 hover:text-red-600 cursor-pointer"
            >
              {t('Xóa hết', 'Clear all')}
            </button>
          </div>
        )}

        {/* Trending & Smart Intent Chips (Wrapped, Never Clipped) */}
        <div className="px-4 py-2 border-b border-[#202020]/8 dark:border-white/10 flex flex-wrap items-center gap-1.5 bg-white dark:bg-[#131F19]">
          <TrendingUp className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
          {(lang === 'vi' ? TRENDING_TERMS_VI : TRENDING_TERMS_EN).map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => {
                setQuery(term);
                saveRecentSearch(term);
              }}
              className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:bg-[#00552B] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {term}
            </button>
          ))}
        </div>

        {searchIntent.hasIntent && (
          <div className="px-4 py-2 bg-[#00552B]/8 dark:bg-[#C6A667]/12 border-b border-[#00552B]/15 dark:border-[#C6A667]/25 flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#003D25] dark:text-[#F3D79B] min-w-0">
              <Sparkles className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
              <span className="truncate">
                {t('Bộ lọc thông minh:', 'Smart intent:')}{' '}
                <span className="font-bold">{lang === 'vi' ? searchIntent.summaryVi : searchIntent.summaryEn}</span>
              </span>
            </span>
            <span className="font-mono text-[10px] text-[#00552B] dark:text-[#C6A667] shrink-0">
              {matchedProducts.length} {t('gợi ý', 'matches')}
            </span>
          </div>
        )}

        {/* Results Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
          {!hasAny ? (
            <div className="py-10 text-center space-y-2">
              <Coffee className="w-8 h-8 mx-auto text-[#202020]/25 dark:text-white/25" />
              <p className="text-sm font-medium text-[#202020]/75 dark:text-[#F1EFEA]/75">
                {t(`Không tìm thấy kết quả khớp với "${query}"`, `No results matched "${query}"`)}
              </p>
              <button
                type="button"
                onClick={() => go(`/shop?q=${encodeURIComponent(query.trim())}`)}
                className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
              >
                {t('Mở trang Cửa hàng để tìm nâng cao →', 'Search full catalog in Shop →')}
              </button>
            </div>
          ) : (
            <>
              {/* 1. Products */}
              {matchedProducts.length > 0 && (
                <section className="space-y-1.5">
                  <div className="flex items-center justify-between px-2">
                    <span className="text-[11px] font-bold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
                      <Coffee className="w-3.5 h-3.5" />
                      <span>{t('Sản phẩm Cà phê ROAR', 'ROAR Coffee Products')}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => go(query.trim() ? `/shop?q=${encodeURIComponent(query.trim())}` : '/shop')}
                      className="text-[11px] text-[#202020]/60 dark:text-white/60 hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer"
                    >
                      {t('Xem tất cả →', 'All products →')}
                    </button>
                  </div>
                  <div className="space-y-1">
                    {matchedProducts.map((p) => {
                      runningIdx += 1;
                      const isActive = runningIdx === activeIndex;
                      const firstVar = p.variants?.[0];
                      const priceVnd = firstVar?.priceVnd || p.price_vnd;
                      const priceUsd = firstVar?.priceUsd || p.price_usd;
                      return (
                        <div
                          key={p.id}
                          onMouseEnter={() => setActiveIndex(runningIdx)}
                          className={`flex items-center gap-3 p-2 rounded-xl transition-colors ${
                            isActive
                              ? 'bg-[#00552B]/10 dark:bg-[#C6A667]/15'
                              : 'hover:bg-[#F8F5EF] dark:hover:bg-white/5'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => go(`/product/${p.slug}`)}
                            className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                          >
                            <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10">
                              <MediaImage
                                imageKey={p.image_key}
                                alt={lang === 'vi' ? p.name_vi : p.name_en}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs sm:text-sm font-semibold text-[#202020] dark:text-[#F1EFEA] truncate">
                                {lang === 'vi' ? p.name_vi : p.name_en}
                              </p>
                              <p className="text-[11px] text-[#202020]/60 dark:text-white/60 truncate font-mono">
                                {p.sku}
                                {(p.variants?.[0]?.barcode || p.barcode) ? ` · GS1: ${p.variants?.[0]?.barcode || p.barcode}` : ''}
                                {' · '}
                                {formatPrice(priceVnd, priceUsd)}
                              </p>
                            </div>
                          </button>
                          {p.category !== 'green_bean' && (
                            <button
                              type="button"
                              onClick={() => {
                                addToCart({
                                  productId: p.id,
                                  slug: p.slug,
                                  sku: firstVar?.sku || p.sku,
                                  nameVi: p.name_vi,
                                  nameEn: p.name_en,
                                  variantLabel: firstVar?.label || 'Standard',
                                  unitPriceVnd: priceVnd,
                                  unitPriceUsd: priceUsd,
                                  baseUnitPriceVnd: priceVnd,
                                  baseUnitPriceUsd: priceUsd,
                                  category: p.category,
                                  quantity: 1,
                                  imageKey: firstVar?.imageKey || p.image_key,
                                });
                                showToast(t(`Đã thêm ${p.name_vi} vào giỏ`, `Added ${p.name_en} to cart`));
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap"
                            >
                              <Plus className="w-3 h-3" />
                              <span>{t('Thêm', 'Add')}</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 2. Journal Articles */}
              {matchedArticles.length > 0 && (
                <section className="space-y-1.5">
                  <div className="flex items-center justify-between px-2">
                    <span className="text-[11px] font-bold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5" />
                      <span>{t('Bài viết & Tạp chí Cà phê', 'Journal Articles & Guides')}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => go('/journal')}
                      className="text-[11px] text-[#202020]/60 dark:text-white/60 hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer"
                    >
                      {t('Tất cả bài viết →', 'All articles →')}
                    </button>
                  </div>
                  <div className="space-y-1">
                    {matchedArticles.map((art) => {
                      runningIdx += 1;
                      const isActive = runningIdx === activeIndex;
                      const artTitle = lang === 'en' ? art.title_en || art.title_vi : art.title_vi || art.title_en;
                      const artExcerpt = lang === 'en' ? art.excerpt_en || art.excerpt_vi : art.excerpt_vi || art.excerpt_en;
                      return (
                        <button
                          key={art.slug || art.id}
                          type="button"
                          onMouseEnter={() => setActiveIndex(runningIdx)}
                          onClick={() => go(`/journal/${art.slug}`)}
                          className={`w-full flex items-center gap-3 p-2 rounded-xl text-left transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-[#00552B]/10 dark:bg-[#C6A667]/15'
                              : 'hover:bg-[#F8F5EF] dark:hover:bg-white/5'
                          }`}
                        >
                          <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10">
                            {art.cover_image_key ? (
                              <MediaImage imageKey={art.cover_image_key} alt={artTitle} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[#00552B] dark:text-[#C6A667]">
                                <BookOpen className="w-4 h-4" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs sm:text-sm font-semibold text-[#202020] dark:text-[#F1EFEA] truncate">
                              {artTitle}
                            </p>
                            <p className="text-[11px] text-[#202020]/60 dark:text-white/60 truncate">
                              {art.category ? `${art.category} · ` : ''}
                              {artExcerpt || t('Đọc chi tiết trên Tạp chí ROAR', 'Read on ROAR Journal')}
                            </p>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 3. Games */}
              {matchedGames.length > 0 && (
                <section className="space-y-1.5">
                  <div className="flex items-center justify-between px-2">
                    <span className="text-[11px] font-bold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
                      <Gamepad2 className="w-3.5 h-3.5" />
                      <span>{t(`${totalGamesCount} Trò chơi Săn Voucher ROAR Play`, `${totalGamesCount} ROAR Play Games`)}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => go('/play')}
                      className="text-[11px] text-[#202020]/60 dark:text-white/60 hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer"
                    >
                      {t(`Sảnh ${totalGamesCount} game →`, `All ${totalGamesCount} games →`)}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {matchedGames.map((g) => {
                      runningIdx += 1;
                      const isActive = runningIdx === activeIndex;
                      const gameSlug = GAME_URL_SLUGS[g.game_key] || g.game_key;
                      return (
                        <button
                          key={g.game_key}
                          type="button"
                          onMouseEnter={() => setActiveIndex(runningIdx)}
                          onClick={() => go(`/play/${gameSlug}`)}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-[#00552B]/10 dark:bg-[#C6A667]/15'
                              : 'hover:bg-[#F8F5EF] dark:hover:bg-white/5'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] truncate">
                              {lang === 'vi' ? g.title_vi : g.title_en}
                            </p>
                            <p className="text-[11px] text-[#202020]/55 dark:text-white/55 truncate">
                              {lang === 'vi' ? g.subtitle_vi : g.subtitle_en}
                            </p>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 3. Guides & Features */}
              {matchedShortcuts.length > 0 && (
                <section className="space-y-1.5">
                  <div className="px-2">
                    <span className="text-[11px] font-bold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
                      <Compass className="w-3.5 h-3.5" />
                      <span>{t('Tiện ích, Cẩm nang & Cộng đồng', 'Tools, Guides & Community')}</span>
                    </span>
                  </div>
                  <div className="space-y-1">
                    {matchedShortcuts.map((s) => {
                      runningIdx += 1;
                      const isActive = runningIdx === activeIndex;
                      const Icon =
                        s.id === 'track-order'
                          ? PackageSearch
                          : s.id === 'affiliate-shop'
                            ? Store
                            : s.group === 'guide'
                              ? BookOpen
                              : Sparkles;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onMouseEnter={() => setActiveIndex(runningIdx)}
                          onClick={() => go(s.path)}
                          className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-[#00552B]/10 dark:bg-[#C6A667]/15'
                              : 'hover:bg-[#F8F5EF] dark:hover:bg-white/5'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-8 h-8 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] flex items-center justify-center shrink-0">
                              <Icon className="w-4 h-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] truncate">
                                {lang === 'vi' ? s.titleVi : s.titleEn}
                              </p>
                              <p className="text-[11px] text-[#202020]/55 dark:text-white/55 truncate">
                                {lang === 'vi' ? s.subtitleVi : s.subtitleEn}
                              </p>
                            </div>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-[#202020]/40 dark:text-white/40 shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        {/* Clean Footer Hints */}
        <div className="px-4 py-2.5 border-t border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF]/60 dark:bg-[#0E1512] flex items-center justify-between text-[11px] text-[#202020]/55 dark:text-white/55">
          <span>
            {t('Tìm nhanh sản phẩm, bài viết & toàn bộ hệ sinh thái ROAR COFFEE', 'Instant search across products, journal articles & ROAR ecosystem')}
          </span>
          <span className="hidden sm:inline font-mono">↑↓ · Enter · Ctrl+K</span>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalNode;
  return createPortal(modalNode, document.body);
};
