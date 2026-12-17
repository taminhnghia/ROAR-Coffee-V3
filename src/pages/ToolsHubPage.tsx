import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Coffee,
  Download,
  Flame,
  Lock,
  Pin,
  PinOff,
  Search,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import {
  findPinItemByPath,
  loadHubPinnedIds,
  MAX_HUB_PINS,
  PINNABLE_UTILITIES_CATALOG,
  subscribeHubPins,
  toggleHubPinById,
} from '../lib/pinnedUtilities';
import { TimeOfDayCoffeeAdvisor } from '../components/TimeOfDayCoffeeAdvisor';
import { downloadSitemapExcel, ROAR_SITEMAP_ROUTES } from '../lib/sitemapRoutesCatalog';

type ToolRole = 'all' | 'drinker' | 'barista' | 'cafe_owner' | 'b2b_partner' | 'admin';

interface ToolDirectoryItem {
  id: string;
  role: Exclude<ToolRole, 'all'>;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  to: string;
  categoryVi: string;
  categoryEn: string;
  keywords: string;
  adminOnly?: boolean;
}

const PINNED_STORAGE_KEY = 'roar_pinned_tools_v1';

const TOOLS_DIRECTORY: ToolDirectoryItem[] = [
  // Đợt nâng cấp mới nhất — 6 Trụ Cột Hệ Sinh Thái (Zero Overlap)
  {
    id: 'live-pvp-arena',
    role: 'drinker',
    titleVi: 'Đấu Trường Trực Tuyến 1v1 (Live PvP Arena)',
    titleEn: 'Live 1v1 PvP Arena (Real-Time Rooms)',
    descVi: 'Tạo phòng đấu trực tiếp thời gian thực với bạn bè qua link mời: Cờ Caro 15×15, Connect 4, Cờ Vua Chiến Thuật 6×6 và Đấu Trí Cà Phê 1v1 — tích điểm thưởng ROAR.',
    descEn: 'Real-time 1v1 rooms with instant shareable invite links for Caro 15x15, Connect 4, Mini-Chess 6x6, and Coffee Trivia Duel.',
    to: '/pvp',
    categoryVi: 'Đấu 1v1 Trực Tuyến',
    categoryEn: 'Live 1v1 PvP',
    keywords: 'pvp 1v1 dau truc tiep caro co vua connect 4 coffee quiz choi cung ban thach dau game online',
  },
  {
    id: 'roar-academy',
    role: 'barista',
    titleVi: 'Học Viện Cà Phê & Chứng Chỉ Điện Tử ROAR Academy',
    titleEn: 'ROAR Coffee Academy & Verifiable Certificates',
    descVi: '4 lộ trình đào tạo thực chiến (Home Brewer, Barista Pro, Artisan Roaster, Chủ Quán F&B) kết nối trực tiếp bộ công cụ pha chế — cấp Chứng Chỉ PNG có mã xác thực công khai.',
    descEn: '4 structured micro-courses linked to interactive brew/roast/cafe tools with verifiable public electronic certificates.',
    to: '/academy',
    categoryVi: 'Học Viện & Chứng Chỉ',
    categoryEn: 'Academy & Certs',
    keywords: 'hoc vien academy chung chi khoa hoc barista roaster chu quan verify cert roar-cert',
  },
  {
    id: 'acoustic-coffee-lab',
    role: 'barista',
    titleVi: 'Phòng Lab Phân Tích Âm Thanh Rang & Đánh Sữa (Acoustic Lab)',
    titleEn: 'Web Audio Acoustic Coffee Lab (First Crack & Microfoam)',
    descVi: 'Phân tích phổ tần số FFT trực tiếp từ Microphone: đếm tiếng nổ First Crack tính DTR% tự động cho Thợ Rang và đo dải tần "xé giấy" (1.8–4.2kHz) đánh sữa Microfoam.',
    descEn: 'Live Microphone FFT analyzer for First Crack pop counting, automatic DTR%, and microfoam paper-tearing pitch diagnostics.',
    to: '/phan-tich-am-thanh',
    categoryVi: 'Lab Âm Thanh FFT',
    categoryEn: 'Acoustic FFT Lab',
    keywords: 'am thanh acoustic first crack dtr danh sua microfoam microphone fft pho tan so rang ca phe',
  },
  {
    id: 'equipment-exchange',
    role: 'cafe_owner',
    titleVi: 'Chợ Thiết Bị Cà Phê Cũ Kiểm Định & Định Giá Khấu Hao',
    titleEn: 'Verified Coffee Equipment Exchange & Depreciation Valuation',
    descVi: 'Công cụ ước tính giá sang nhượng máy pha Espresso, máy xay, máy rang cũ trong 10 giây và sàn ký gửi thiết bị đã kiểm định áp suất có bảo hành kỹ thuật ROAR.',
    descEn: 'Instant equipment depreciation calculator plus technician-verified pre-owned espresso machines, grinders, and roasters.',
    to: '/cho-thiet-bi-cu',
    categoryVi: 'Chợ Thiết Bị Cũ',
    categoryEn: 'Equipment Exchange',
    keywords: 'may pha cu thiet bi cu ban may pha thanh ly quan dinh gia khau hao ky gui espresso grinder roaster',
  },
  {
    id: 'smart-ecosystem-navigator',
    role: 'drinker',
    titleVi: 'Điều Hướng Hệ Sinh Thái Thông Minh (Smart Navigator)',
    titleEn: 'Smart Ecosystem Situational Navigator',
    descVi: 'Nhập tình huống thực tế ("mở quán 30m²", "espresso bị chua", "uống giảm cân", "tặng quà sếp") để nhận ngay lộ trình 3 bước dẫn thẳng tới công cụ phù hợp.',
    descEn: 'Describe any real-world coffee goal to unlock an instant 3-step guided workflow across all ROAR tools and products.',
    to: '/tim-nhanh',
    categoryVi: 'Điều Hướng Nhanh',
    categoryEn: 'Smart Navigator',
    keywords: 'tim nhanh dieu huong navigator lo trinh tinh huong mo quan espresso chua giam can qua tang',
  },
  {
    id: 'roast-color-grind-lab',
    role: 'barista',
    titleVi: 'Đo Màu Hạt Rang Agtron & Độ Đồng Đều Cỡ Xay (µm)',
    titleEn: 'Agtron Roast Color & Grind Uniformity Optical Lab',
    descVi: 'Phân tích quang học từ ảnh chụp hạt/bột cà phê: hiệu chuẩn giấy trắng đo chỉ số Agtron (25–95) và đo biểu đồ cỡ xay Fines / Boulders theo chuẩn micron + xuất PNG Lab.',
    descEn: 'White-balance calibrated Agtron roast meter (25–95) and micron particle grind uniformity histogram directly in browser.',
    to: '/do-mau-hat-rang',
    categoryVi: 'Lab Quang Học',
    categoryEn: 'Optical Lab',
    keywords: 'agtron do mau hat rang cielab co xay fines boulders micron do dong deu may xay quang hoc',
  },
  {
    id: 'cafe-explorer-passport',
    role: 'drinker',
    titleVi: 'Bản Đồ Quán Đối Tác ROAR & Hộ Chiếu Tích Mộc',
    titleEn: 'ROAR Partner Cafe Map & Explorer Passport',
    descVi: 'Tìm quán cà phê đang pha hạt rang mộc ROAR gần bạn bằng GPS, lọc theo V60/Espresso/Phin/Cold Brew và đóng mộc quầy tích đủ 4 mộc nhận túi hạt 250g miễn phí.',
    descEn: 'GPS-sorted map of partner cafes brewing ROAR beans with counter QR passport stamps unlocking a free 250g bean bag.',
    to: '/ban-do-quan-roar',
    categoryVi: 'Bản Đồ & Hộ Chiếu',
    categoryEn: 'Cafe Explorer',
    keywords: 'ban do quan ca phe roar partner cafe explorer ho chieu tich moc voucher gps gan toi',
  },
  {
    id: 'recipe-card-studio',
    role: 'barista',
    titleVi: 'Tạo Thẻ Công Thức Pha Chế Visual 9:16 + Mã QR',
    titleEn: 'Brew Recipe Visual Card Studio 9:16 + Timer QR',
    descVi: 'Tạo thẻ Infographic chuẩn Story 9:16 hoặc 1:1 kèm ảnh ly cà phê thực tế, biểu đồ vị giác 5 trục và mã QR mở thẳng vào Đồng Hồ Pha Chế.',
    descEn: 'Create shareable 9:16 & 1:1 brew recipe cards with real coffee photo, 5-axis sensory radar, and direct Brew Timer QR.',
    to: '/tao-the-cong-thuc',
    categoryVi: 'Thẻ Công Thức Visual',
    categoryEn: 'Recipe Studio',
    keywords: 'tao the cong thuc story 9:16 infographic radar vi giac qr dong ho pha che chia se instagram tiktok',
  },
  {
    id: 'weather-brew-advisor',
    role: 'drinker',
    titleVi: 'Cà Phê Theo Thời Tiết & Bù Trừ Độ Ẩm Máy Xay',
    titleEn: 'Weather-to-Brew & Humidity Dial-In Advisor',
    descVi: 'Đọc nhiệt độ & độ ẩm thời gian thực theo vị trí của bạn để bù trừ cỡ xay Barista ngày mưa/khô, gợi ý món hợp thời tiết và lập lịch uống cà phê tối ưu sự tỉnh táo.',
    descEn: 'Live Open-Meteo weather & humidity barometer calculating barista grind adjustments and weather-matched coffee recipes.',
    to: '/ca-phe-theo-thoi-tiet',
    categoryVi: 'Thời Tiết & Barista',
    categoryEn: 'Weather Brew',
    keywords: 'thoi tiet do am bu tru co xay barista ngay mua nang nong cold brew phin nong lich uong ca phe',
  },
  {
    id: 'voice-gift-qr-studio',
    role: 'drinker',
    titleVi: 'Thiệp Quà Tặng Giọng Nói QR Dán Túi Cà Phê',
    titleEn: 'Voice Greeting QR Coffee Gift Studio',
    descVi: 'Thu âm trực tiếp lời chúc tối đa 30 giây, xuất tem dán QR sang trọng gắn lên túi hạt ROAR — người nhận chỉ cần quét QR để nghe giọng nói thật của bạn.',
    descEn: 'Record a 30s voice greeting in-browser and export a printable QR sticker for coffee gift bags.',
    to: '/qua-ca-nhan-hoa',
    categoryVi: 'Quà Tặng Giọng Nói',
    categoryEn: 'Voice QR Gift',
    keywords: 'qua tang giong noi voice gift qr thu am loi chuc dan tui ca phe sinh nhat doi tac',
  },
  {
    id: 'live-support-chat',
    role: 'b2b_partner',
    titleVi: 'Chat CSKH Trực Tiếp & Nhận Giỏ Hàng Ưu Đãi 1 Chạm',
    titleEn: 'Live CSKH Support & 1-Click In-Chat Offers',
    descVi: 'Kết nối trực tiếp với chuyên viên ROAR theo thời gian thực để tư vấn gu hạt, báo giá sỉ B2B và nhận thẻ Voucher hoặc Giỏ hàng gợi ý chốt đơn 1 chạm.',
    descEn: 'Chat live with ROAR specialists and receive 1-click voucher cards and curated checkout bundles directly inside the chat.',
    to: '/support-chat',
    categoryVi: 'CSKH Live 1 Chạm',
    categoryEn: 'Live CSKH Chat',
    keywords: 'cskh chat truc tiep ho tro tu van voucher gio hang chot don live inbox',
  },
  // Mới ra mắt (Đợt mới nhất — Zero Duplicate)
  {
    id: 'milk-steaming-lab',
    role: 'barista',
    titleVi: 'Chuẩn Hóa Đánh Bọt Sữa & Phối Sữa Hạt (Milk Steaming Lab)',
    titleEn: 'Milk Steaming & Plant-Milk Pairing Lab',
    descVi: 'Tra cứu nhiệt độ đánh bọt chuẩn (°C), thời gian tạo khí, tránh tách lớp kết tủa cho sữa tươi thanh trùng, Oatly/Yến mạch, Hạnh nhân, Đậu nành và tính ngay định mức thùng sữa tuần cho quán.',
    descEn: 'Dial in exact steaming temperatures, aeration times, and anti-curdle tips for dairy, oat, almond, and soy milks plus weekly café procurement math.',
    to: '/chuan-hoa-sua-danh-bot',
    categoryVi: 'Đánh sữa & Sữa hạt',
    categoryEn: 'Milk & Plant-Milk Lab',
    keywords: 'danh sua tao bot microfoam latte art sua hat oatly yen mach hanh nhan dau nanh nhiet do tach lop barista',
  },
  {
    id: 'blind-tasting-kit',
    role: 'drinker',
    titleVi: 'Bộ Thử Nếm Mù & Triangulation Cuối Tuần (Blind Tasting Kit)',
    titleEn: 'Blind Tasting & Triangulation Party Kit',
    descVi: 'Tổ chức buổi thử nếm mù 2–8 người với mã ẩn A/B/C chuẩn SCA: đồng bộ đếm giờ 4 phút, chấm điểm mù 5 tiêu chí, lật đáp án tìm nhà vô địch khẩu vị và tải ảnh PNG kỷ niệm.',
    descEn: 'Host a 2–8 player blind coffee cupping or triangulation game with hidden A/B/C labels, 4-min timer, blind scoring, reveal podium, and PNG scorecard export.',
    to: '/thu-nem-mu-ca-phe',
    categoryVi: 'Thử nếm mù & Party',
    categoryEn: 'Blind Tasting Kit',
    keywords: 'thu nem mu blind tasting triangulation cupping cuoi tuan nhom ban choi do vi ca phe a b c png scorecard',
  },
  {
    id: 'grind-dial-in-troubleshooter',
    role: 'barista',
    titleVi: 'Tính Cỡ Xay & Chuẩn Hóa Chiết Xuất (Grind Dial-In)',
    titleEn: 'Grind Size & Extraction Dial-In Troubleshooter',
    descVi: 'Chọn dụng cụ (Phin, Espresso, V60, Cold Brew, Moka) & triệu chứng vị (quá chua, đắng khét, chảy nhanh/nghẹt) — ra ngay dải micron (µm), hướng xoay click, nhiệt độ và tỷ lệ pha.',
    descEn: 'Pick your brewer and taste symptom to get exact micron ranges, click shifts, water temp, and ratio adjustments.',
    to: '/chuan-hoa-chiet-xuat',
    categoryVi: 'Cỡ xay & Chiết xuất',
    categoryEn: 'Grind & Dial-In',
    keywords: 'co xay chuan hoa chiet xuat dial in micron click phin espresso v60 cold brew moka qua chua qua dang',
  },
  {
    id: 'partner-wifi-standee',
    role: 'cafe_owner',
    titleVi: 'Tạo Bảng Hiệu Wi-Fi QR & Menu Để Bàn Quán Đối Tác (In A5)',
    titleEn: 'Partner Café Wi-Fi QR & Table Menu Standee Studio (A5)',
    descVi: 'Nhập tên Wi-Fi, mật khẩu & 4–6 món signature — tự tạo mã QR tự động kết nối Wi-Fi trên khung Standee để bàn chuẩn in A5 (PNG) miễn phí cho quán đối tác ROAR.',
    descEn: 'Generate a print-ready A5 table standee with an instant auto-connect Wi-Fi QR code and signature menu highlights.',
    to: '/tao-standee-wifi-quan',
    categoryVi: 'Standee Wi-Fi QR Quán',
    categoryEn: 'Wi-Fi QR Standee',
    keywords: 'standee wifi qr quan menu de ban a5 tu dong ket noi wifi chu quan doi tac b2b in an mien phi',
  },
  {
    id: 'barista-vision-ai',
    role: 'barista',
    titleVi: 'Soi Ảnh Chiết Xuất Bằng AI (Barista Vision Scanner)',
    titleEn: 'AI Barista Vision Extraction Photo Scanner',
    descVi: 'Chụp hoặc tải ảnh bánh bã Espresso, lớp Crema, đáy phễu V60/Phin hoặc bột xay — AI chấm điểm chuẩn SCA, bắt lỗi channeling và chỉ 4 thông số chỉnh cho ly sau.',
    descEn: 'Snap your espresso puck, crema, filter bed, or grounds for instant Gemini AI visual scoring and 4-point dial-in fixes.',
    to: '/chan-doan-anh-pha-che',
    categoryVi: 'Soi ảnh AI Barista',
    categoryEn: 'AI Vision Scanner',
    keywords: 'soi anh barista vision ai puck espresso crema channeling v60 phin chup anh chan doan chiet xuat',
  },
  {
    id: 'cafe-tv-menu-kiosk',
    role: 'cafe_owner',
    titleVi: 'Màn Hình Menu TV Quán 16:9 Toàn Màn Hình (Digital Menu Kiosk)',
    titleEn: '16:9 Fullscreen Café TV Digital Menu Board Kiosk',
    descVi: 'Biến TV / iPad quầy bar thành bảng menu điện tử chuyên nghiệp: sửa giá tức thì, bật/tắt Hết Món, hiện mã QR Wi-Fi quán tự động và chiếu Fullscreen 16:9.',
    descEn: 'Turn any TV or iPad into a live café menu board with instant price edits, Sold Out toggles, auto Wi-Fi QR codes, and 16:9 fullscreen mode.',
    to: '/menu-tv-quan',
    categoryVi: 'Menu TV Quán 16:9',
    categoryEn: 'TV Menu Kiosk',
    keywords: 'menu tv quan digital menu board kiosk man hinh tivi ipad wifi qr het mon best seller chu quan',
  },
  {
    id: 'office-coffee-pool',
    role: 'drinker',
    titleVi: 'Chia Bill & Lịch Tiếp Hạt Nhóm Văn Phòng (Office Coffee Pool)',
    titleEn: 'Office Coffee Pool Bill Splitter & Team Restock Planner',
    descVi: 'Nhập số thành viên & số ly uống mỗi ngày → tự tính tổng kg hạt/tháng, giá mỗi ly, chia bill theo tỷ lệ hoặc chia đều, tạo mã QR và chép tin nhắn gửi nhóm Zalo.',
    descEn: 'Calculate monthly office coffee kg, cost per cup, proportional/equal bill splits, QR summary, and 1-tap team cart checkout.',
    to: '/chia-bill-van-phong',
    categoryVi: 'Quỹ cà phê văn phòng',
    categoryEn: 'Office Coffee Pool',
    keywords: 'chia bill van phong office coffee pool nhom team dong nghiep tiep hat dinh ky zalo qr',
  },
  {
    id: 'coffee-habit-7day',
    role: 'drinker',
    titleVi: 'Thử Thách 7 Ngày Uống Cà Phê Chuẩn Khoa Học',
    titleEn: '7-Day Scientific Coffee Habit Challenge',
    descVi: 'Lộ trình 7 ngày tối ưu khung giờ Cortisol, cân bằng nước lọc 1:1, kiểm soát ngưỡng ≤300mg caffeine & cắt trước giờ ngủ — hoàn tất mở khóa Chứng Nhận PNG & mã ROAR7DAY.',
    descEn: '7-day circadian coffee mastery tracker with daily caffeine & water meters, reward code unlock, and downloadable PNG certificate.',
    to: '/thu-thach-khoa-hoc-7-ngay',
    categoryVi: 'Thử thách 7 ngày',
    categoryEn: '7-Day Challenge',
    keywords: 'thu thach 7 ngay uong ca phe khoa hoc cortisol caffeine ngu ngon chung nhan png roar7day',
  },
  {
    id: 'oem-cost-estimator',
    role: 'b2b_partner',
    titleVi: 'Trợ Lý Định Giá Rang Gia Công & Đóng Gói OEM',
    titleEn: 'Private Label OEM Roasting & Packaging Cost Estimator',
    descVi: 'Tính nhanh giá vốn thành phẩm từng gói 250g/500g/1kg theo sản lượng tháng, tỷ lệ Arabica/Robusta, hao hụt rang, túi van/hộp thiếc và biên lợi nhuận gộp.',
    descEn: 'Estimate landed private-label cost per bag across volume tiers, blend ratios, roast moisture loss, packaging, and target gross margin.',
    to: '/dinh-gia-oem',
    categoryVi: 'Định giá rang OEM',
    categoryEn: 'OEM Cost Estimator',
    keywords: 'dinh gia rang gia cong oem private label gia von bao bi hao hut rang b2b thuong hieu rieng',
  },
  {
    id: 'roar-morning-radio',
    role: 'drinker',
    titleVi: 'Đài Cà Phê Sáng ROAR (Morning Radio + Auto Audio Ducking)',
    titleEn: 'ROAR Morning Coffee Radio (Studio AI + Auto Audio Ducking)',
    descVi: 'Phát liên tục điểm tin giá cà phê, bài đọc Tạp Chí & mẹo pha chế bằng 6 giọng Studio AI kèm nhạc nền Mưa Đà Lạt / Quán Quen / Lo-Fi tự động hạ âm lượng khi phát thanh viên đọc.',
    descEn: 'Continuous morning broadcast blending market pulse, ROAR Journal stories, and barista tips with 6 Studio AI voices and auto-ducking ambient soundscapes.',
    to: '/radio-sang-roar',
    categoryVi: 'Radio Sáng AI',
    categoryEn: 'Morning Coffee Radio',
    keywords: 'radio sang roar morning coffee audio ducking nhac nen mua da lat lofi tts podcast diem tin gia ca phe',
  },
  {
    id: 'vietnam-harvest-map',
    role: 'drinker',
    titleVi: 'Bản Đồ Vi Khí Hậu & Lịch Mùa Vụ 12 Tháng (6 Vùng Cà Phê VN)',
    titleEn: 'Vietnam 6-Region Coffee Terroir Map & 12-Month Harvest Calendar',
    descVi: 'Khám phá bản đồ 6 vùng Cầu Đất, Buôn Ma Thuột, Đắk Nông, Gia Lai, Măng Đen, Sơn La, lịch mùa vụ theo tháng thực tế và đăng ký báo sớm lô rang mùa mới.',
    descEn: 'Explore 6 Vietnamese highland coffee terroirs with a live 12-month harvest matrix, elevation telemetry, matched ROAR lots, and fresh-crop alerts.',
    to: '/ban-do-mua-vu-ca-phe',
    categoryVi: 'Bản đồ mùa vụ 6 vùng',
    categoryEn: 'Harvest Calendar Map',
    keywords: 'ban do mua vu ca phe 6 vung cau dat buon ma thuot dak nong gia lai mang den son la vi khi hau lich thu hoach micro lot',
  },
  {
    id: 'coffee-calorie-macro',
    role: 'drinker',
    titleVi: 'Tính Calo, Đường & Macro Ly Cà Phê Việt (Eat-Clean / Keto)',
    titleEn: 'Vietnamese Coffee Calorie, Sugar & Macro Calculator',
    descVi: 'Mô phỏng ly cà phê SVG từng lớp theo món (Sữa đá, Bạc xỉu, Muối, Trứng, Cold Brew...), đếm viên đường, Kcal và gợi ý công thức Eat-Clean đổi ngay 1 chạm.',
    descEn: 'Layered SVG cup visualizer calculating Kcal, sugar cubes, protein/fat/carbs with 1-click Eat-Clean & Keto swaps.',
    to: '/tinh-calo-ly-ca-phe',
    categoryVi: 'Calo & Eat-Clean',
    categoryEn: 'Calorie & Macro Lab',
    keywords: 'tinh calo ly ca phe duong sua dac bac xiu ca phe muoi eat clean keto giam can macro kcal',
  },
  {
    id: 'clean-coffee-label-checker',
    role: 'drinker',
    titleVi: 'Soi Thành Phần & Kiểm Định Cà Phê Sạch Rang Mộc',
    titleEn: 'Clean Coffee Label & Pure-Roast Checker',
    descVi: 'Dán nhãn thành phần hoặc tick dấu hiệu (đậu nành, bắp, bơ, caramel, hương liệu) để chấm điểm Thuần Khiết 0–100 kèm 3 bài test nhận biết cà phê mộc tại nhà trong 30 giây.',
    descEn: 'Scan ingredient labels or additives for a 0–100 Pure Roast Score plus a 30-second home purity test guide.',
    to: '/soi-nhan-ca-phe-sach',
    categoryVi: 'Soi nhãn cà phê sạch',
    categoryEn: 'Clean Label Check',
    keywords: 'soi nhan ca phe sach rang moc 100 dau nanh bap bo caramel huong lieu kiem dinh ca phe nguyen chat',
  },
  {
    id: 'travel-coffee-kit',
    role: 'drinker',
    titleVi: 'Lập Kế Hoạch Cà Phê Du Lịch & Đỉnh Núi (Travel Coffee Kit)',
    titleEn: 'Travel & Camping Coffee Kit Planner (Altitude Boiling)',
    descVi: 'Tính số gói Phin Giấy / Cold Brew theo số ngày & số người, tự chỉnh nhiệt độ sôi theo độ cao (Đà Lạt, Sapa, Măng Đen, Fansipan) và checklist hành lý pha chế.',
    descEn: 'Plan drip bags and brew gear by trip days & group size with altitude boiling-point correction and packing checklist.',
    to: '/ca-phe-du-lich',
    categoryVi: 'Cà phê du lịch & Camping',
    categoryEn: 'Travel Coffee Kit',
    keywords: 'ca phe du lich camping da lat sapa mang den fansipan phin giay do cao nhiet do soi checklist hanh ly',
  },
  {
    id: 'bluetooth-brew-scale',
    role: 'barista',
    titleVi: 'Cân Pha Chế Bluetooth & Biểu Đồ Dòng Chảy (Flow-Rate Live)',
    titleEn: 'Web Bluetooth Coffee Scale & Live Flow-Rate Chart',
    descVi: 'Kết nối cân pha chế Bluetooth trực tiếp trên trình duyệt (hoặc mô phỏng rót bằng tay), vẽ biểu đồ Weight (g) × Flow Rate (g/s) thời gian thực và lưu thẳng vào Nhật Ký Chiết Xuất.',
    descEn: 'Connect a Web Bluetooth coffee scale or interactive pour simulator with dual-axis Weight × Flow Rate graphing and 1-click Brew Journal logging.',
    to: '/can-pha-che-bluetooth',
    categoryVi: 'Cân Bluetooth & Flow-Rate',
    categoryEn: 'Bluetooth Scale Live',
    keywords: 'can pha che bluetooth web bluetooth flow rate toc do rot bieu do v60 pour over acaia felicita timemore',
  },
  {
    id: 'green-bean-defect-counter',
    role: 'b2b_partner',
    titleVi: 'Máy Đếm Lỗi Nhân Xanh Chuẩn SCA / CQI (Mẫu 350g)',
    titleEn: 'SCA / CQI 350g Green Bean Physical Defect Counter',
    descVi: 'Đếm lỗi Cat 1 & Cat 2 quy đổi Full Defect Equivalents chuẩn quốc tế, kiểm tra độ ẩm 10–12.5%, sàng S18/S16/S13, xếp hạng Specialty / Fine Robusta và in phiếu kiểm định A4.',
    descEn: 'Count Category 1 & 2 physical defects per 350g sample with Full Defect Equivalents, moisture/screen grading, and printable A4 QC sheets.',
    to: '/kiem-dinh-nhan-xanh',
    categoryVi: 'Kiểm định nhân xanh SCA',
    categoryEn: 'SCA Green Grading',
    keywords: 'kiem dinh nhan xanh sca cqi 350g dem loi cat 1 cat 2 full defect fine robusta specialty sang s18 do am',
  },
  {
    id: 'eudr-compliance-checker',
    role: 'b2b_partner',
    titleVi: 'Kiểm Tra Tọa Độ Xuất Khẩu Châu Âu (EUDR GeoJSON DDS)',
    titleEn: 'EU Deforestation Regulation (EUDR) GeoJSON Validator',
    descVi: 'Kiểm tra hợp lệ tọa độ lô rẫy WGS84 6 chữ số thập phân, tự tính diện tích hecta cầu (kiểm tra polygon khép kín > 4ha), xem sơ đồ rẫy SVG và tải file .geojson chuẩn nộp DDS.',
    descEn: 'Validate WGS84 6-decimal coordinates, spherical hectare polygon checks (>4ha rule), SVG plot preview, and DDS .geojson export.',
    to: '/eudr-xuat-khau',
    categoryVi: 'Chuẩn xuất khẩu EUDR',
    categoryEn: 'EUDR GeoJSON DDS',
    keywords: 'eudr xuat khau chau au geojson polygon toa do wgs84 dds truy xuat vung trong khong pha rung b2b',
  },
  {
    id: 'cafe-location-scorecard',
    role: 'cafe_owner',
    titleVi: 'Chấm Điểm Mặt Bằng Mở Quán Café & So Sánh 3 Vị Trí',
    titleEn: 'Cafe Site Selection Scorecard (10 Criteria & 3-Site Compare)',
    descVi: 'Chấm điểm mặt bằng thang 100 qua 10 tiêu chí trọng số F&B, cảnh báo Red Flag, tính số ly tối thiểu/ngày để trả tiền nhà và so sánh trực tiếp tối đa 3 mặt bằng tiềm năng.',
    descEn: 'Score cafe sites on 10 weighted F&B criteria, spot Red Flags, calculate daily cups needed for rent, and compare up to 3 saved candidate sites.',
    to: '/cham-diem-mat-bang-quan',
    categoryVi: 'Chấm điểm mặt bằng quán',
    categoryEn: 'Site Selection Scorecard',
    keywords: 'cham diem mat bang mo quan cafe so sanh vi tri tien thue nha luu luong cho de xe red flag fnb',
  },
  {
    id: 'ecommerce-fee-calculator',
    role: 'b2b_partner',
    titleVi: 'Tính Giá Bán, Phí Sàn TMĐT & ROAS Hòa Vốn (Shopee / TikTok / Lazada)',
    titleEn: 'Shopee / TikTok Shop / Lazada Fee & Break-Even ROAS Calculator',
    descVi: 'Tính lãi ròng từng gói cà phê trên Shopee, Shopee Mall, TikTok Shop & Lazada sau phí cố định, Freeship Xtra, hoa hồng KOC, thuế và giải ngược giá bán theo mục tiêu.',
    descEn: 'Compute net profit per bag across Shopee, Mall, TikTok Shop & Lazada after platform fees, KOC affiliate, tax, and break-even ROAS.',
    to: '/tinh-gia-san-tmdt',
    categoryVi: 'Tính giá sàn TMĐT',
    categoryEn: 'E-Com Fee & ROAS',
    keywords: 'tinh gia san tmdt shopee mall tiktok shop lazada phi san freeship xtra koc affiliate roas hoa von vat hkd',
  },
  {
    id: 'coffee-label-studio',
    role: 'b2b_partner',
    titleVi: 'Thiết Kế & In Tem Nhãn Túi Cà Phê Chuẩn Pháp Lý + Mã Vạch EAN-13',
    titleEn: 'Legal Coffee Bag Label & Thermal EAN-13 Sticker Studio',
    descVi: 'Kiểm tra đủ 7 thông tin bắt buộc Nghị định 43/111, tự sinh mã vạch GS1 EAN-13 chuẩn checksum kèm QR truy xuất mẻ rang và tải PNG khổ in nhiệt 50×70mm / 70×100mm.',
    descEn: 'Validate 7 mandatory labeling items, generate checksum-verified GS1 EAN-13 barcodes + batch QR, and export 50×70mm / 70×100mm thermal PNGs.',
    to: '/thiet-ke-tem-nhan-ca-phe',
    categoryVi: 'Tem nhãn & EAN-13',
    categoryEn: 'Legal Label Studio',
    keywords: 'thiet ke in tem nhan tui ca phe nghi dinh 43 111 ma vach ean 13 gs1 qr truy xuat 50x70 70x100 in nhiet oem',
  },
  {
    id: 'roast-ror-analyzer',
    role: 'barista',
    titleVi: 'Phân Tích Mẻ Rang Chuyên Sâu DTR% & Biểu Đồ RoR (CSV Artisan)',
    titleEn: 'Artisan / Cropster Roast Profile DTR% & RoR Analyzer',
    descVi: 'Nạp file CSV từ Artisan/Cropster vẽ đường nhiệt Bean Temp × RoR, tính DTR%, hao hụt trọng lượng và chẩn đoán tự động lỗi Crash, Flick, Baking.',
    descEn: 'Import Artisan/Cropster CSV logs to chart BT × RoR, compute DTR% & weight loss, and diagnose Crash, Flick, or Baking roast defects.',
    to: '/phan-tich-me-rang-ror',
    categoryVi: 'Phân tích mẻ rang RoR',
    categoryEn: 'Roast RoR Analyzer',
    keywords: 'phan tich me rang ror dtr artisan cropster csv bean temp first crack crash flick baking xuong rang roaster',
  },
  {
    id: 'coffee-machine-advisor',
    role: 'cafe_owner',
    titleVi: 'Tư Vấn Chọn Máy Pha & Máy Xay Theo Ngân Sách + Công Suất',
    titleEn: 'Coffee Machine & Grinder Selector (Budget & Volume)',
    descVi: 'Chọn mô hình (Gia đình, Văn phòng, Take-away, Quán 1–2 Group), sản lượng ly/ngày, điện 1/3 pha và nước cấp → nhận cấu hình máy, tháng hoàn vốn & hạt ROAR tương thích.',
    descEn: 'Match espresso machine, grinder, and water filtration to your daily cups, budget, and power/water setup with payback forecast.',
    to: '/chon-may-pha-ca-phe',
    categoryVi: 'Chọn máy pha & máy xay',
    categoryEn: 'Equipment Advisor',
    keywords: 'chon may pha ca phe may xay espresso 1 group 2 group ngan sach loc nuoc dien 1 pha 3 pha mo quan',
  },
  {
    id: 'points-flash-store',
    role: 'drinker',
    titleVi: 'Gian Hàng Đổi Điểm Flash (ROAR Points Flash Store)',
    titleEn: 'ROAR Points Flash Store (Limited Point Drops)',
    descVi: 'Đổi điểm ROAR tích lũy lấy túi hạt mini, phin giấy, ly ROAR, freeship và mã giảm 50K–100K với số lượng giới hạn cập nhật thật từng giây.',
    descEn: 'Redeem ROAR Points for limited-stock coffee packs, drip bags, freeship passes, and 50K–100K vouchers.',
    to: '/doi-diem-flash',
    categoryVi: 'Đổi điểm Flash',
    categoryEn: 'Points Flash Store',
    keywords: 'doi diem flash store voucher qua tang roar bean points redeem mien phi ship',
  },
  {
    id: 'brew-journal-sca',
    role: 'barista',
    titleVi: 'Sổ Nhật Ký Chiết Xuất & Bản Đồ SCA Brewing Control Chart',
    titleEn: 'Brew Extraction Journal & SCA Brewing Control Chart',
    descVi: 'Ghi chép tỷ lệ pha, độ mịn, nhiệt độ, vẽ chấm tọa độ trực tiếp lên biểu đồ SCA (TDS vs EY%), chẩn đoán vị & xuất CSV.',
    descEn: 'Log dose, grind, yield, and plot extraction directly on the interactive SCA Brewing Control Chart with CSV export.',
    to: '/nhat-ky-pha-che',
    categoryVi: 'Nhật ký chiết xuất SCA',
    categoryEn: 'SCA Brew Journal',
    keywords: 'nhat ky pha che brew journal sca brewing control chart tds extraction yield v60 espresso phin csv',
  },
  {
    id: 'coffee-converter-studio',
    role: 'barista',
    titleVi: 'Bộ Quy Đổi Pha Chế & Pha Loãng Cold Brew Concentrate',
    titleEn: 'Coffee Brew Converter & Cold Brew Dilution Studio',
    descVi: 'Quy đổi nhanh Oz/ml/Gram, °C/°F, tỷ lệ pha nước nóng/đá, pha loãng cốt Cold Brew theo mục tiêu TDS% và quy đổi 175ml nước đá tan.',
    descEn: 'Convert Oz/ml/Grams, °C/°F, hot/iced brew ratios, Cold Brew concentrate dilution to target TDS%, and ice-melt offsets.',
    to: '/quy-doi-pha-che',
    categoryVi: 'Quy đổi pha chế',
    categoryEn: 'Brew Converter',
    keywords: 'quy doi pha che coffee converter cold brew concentrate pha loang tds oz ml do c do f ty le da',
  },
  {
    id: 'bean-storage-advisor',
    role: 'drinker',
    titleVi: 'Tư Vấn Bảo Quản Hạt Theo Khí Hậu & Trữ Đông Specialty',
    titleEn: 'Climate Bean Storage & Specialty Freezing Advisor',
    descVi: 'Tính hạn đỉnh hương vị theo vùng khí hậu Việt Nam (Hà Nội nồm ẩm, Sài Gòn nóng, Đà Lạt mát), lịch degas và quy trình trữ đông ống -18°C.',
    descEn: 'Calculate peak freshness window by Vietnam climate zone, degas schedule, and single-dose -18°C freezing protocol.',
    to: '/bao-quan-ca-phe',
    categoryVi: 'Bảo quản & Trữ đông hạt',
    categoryEn: 'Bean Storage Lab',
    keywords: 'bao quan ca phe hat specialty tru dong freezing degas khi hau do am nom am ha noi sai gon da lat',
  },
  {
    id: 'seasonal-rd-lab',
    role: 'cafe_owner',
    titleVi: 'Phòng R&D Món Mới Theo Mùa & Thẻ Công Thức Quầy Bar PNG',
    titleEn: 'Seasonal Drink R&D Lab & Printable Bar Recipe Card PNG',
    descVi: 'Thiết kế món signature theo mùa (Hè, Thu-Đông, Tết), tính chuẩn giá vốn ly, biên lợi nhuận, hàm lượng caffein/calo & tải Thẻ Công Thức PNG cho Barista.',
    descEn: 'Design seasonal signature drinks with live COGS, profit margin, nutrition estimates, and export printable PNG Bar Recipe Cards.',
    to: '/rd-cong-thuc-mua',
    categoryVi: 'Phòng R&D món mới',
    categoryEn: 'Seasonal R&D Lab',
    keywords: 'rd cong thuc mua seasonal drink lab menu moi gia von cogs png recipe card barista signature',
  },
  // Mới nâng cấp
  {
    id: 'smart-quick-order-parser',
    role: 'drinker',
    titleVi: 'Đặt Hàng 1 Câu Thông Minh (Gõ / Đọc Giọng Nói)',
    titleEn: '1-Sentence Smart Quick-Order (Text & Voice)',
    descVi: 'Nhập hoặc đọc 1 câu ngắn (VD: "2 gói Sư Tử xay phin + 1 hộp phin giấy") để tự động nhận diện sản phẩm, cỡ xay và nạp thẳng vào giỏ.',
    descEn: 'Type or dictate one natural sentence to auto-detect ROAR products, quantities, and grind preferences.',
    to: '/dat-nhanh',
    categoryVi: 'Đặt hàng siêu tốc',
    categoryEn: 'Smart Quick Order',
    keywords: 'dat hang 1 cau giong noi voice quick order thong minh parser',
  },
  {
    id: 'roar-p2p-points-transfer',
    role: 'drinker',
    titleVi: 'Tặng Điểm ROAR Bean Nội Bộ (Chuyển Qua SĐT / Mã Thẻ)',
    titleEn: 'ROAR Peer-to-Peer Points Transfer',
    descVi: 'Chuyển điểm ROAR tức thì cho đồng nghiệp, hàng xóm qua SĐT, Email hoặc mã thẻ RC26/RN26 ngay trong mục Tài khoản.',
    descEn: 'Send ROAR Points instantly to friends and neighbors via Phone, Email, or RC26/RN26 Card Code.',
    to: '/tai-khoan?tab=rewards',
    categoryVi: 'ROAR Club P2P',
    categoryEn: 'ROAR Club P2P',
    keywords: 'tang diem chuyen diem p2p bean moi ca phe rc26 rn26',
  },
  {
    id: 'b2b-roast-coop-pool',
    role: 'cafe_owner',
    titleVi: 'Ghép Mẻ Rang Sỉ 30kg–50kg (Từ 2kg Hưởng Giá Xưởng)',
    titleEn: 'Shared 30kg–50kg Wholesale Roast Batch Co-Op',
    descVi: 'Nhiều quán nhỏ & văn phòng góp chung 1 mẻ rang tươi để khóa giá sỉ thấp hơn 20–25% mà không cần ôm tồn kho lớn.',
    descEn: 'Pool fresh wholesale roast batches from just 2kg with fellow cafes to unlock 20–25% factory savings.',
    to: '/lich-rang-tuan',
    categoryVi: 'Ghép mẻ rang sỉ',
    categoryEn: 'Roast Co-Op Pool',
    keywords: 'ghep me rang si mua chung 30kg 50kg coop gia xuong quan nho',
  },
  // 1. Người thưởng thức (Drinkers)
  {
    id: 'gs1-authentic-verifier',
    role: 'drinker',
    titleVi: 'Xác Thực Chính Hãng GS1 (Mã 893531280xxxx)',
    titleEn: 'GS1 Authentic Product & Barcode Verifier',
    descVi: 'Kiểm tra checksum mã vạch EAN-13 chuẩn GS1 Việt Nam, đối chiếu SKU, vùng nguyên liệu, công thức pha & mua lại 1 chạm.',
    descEn: 'Verify official ROAR GS1 EAN-13 barcodes, check origin & roast profiles, and reorder in 1 tap.',
    to: '/xac-thuc-gs1',
    categoryVi: 'Xác thực GS1',
    categoryEn: 'GS1 Verification',
    keywords: 'xac thuc gs1 chinh hang barcode ma vach 893531280 sku kiem tra hang that truy xuat',
  },
  {
    id: 'brew-ratio-grind-studio',
    role: 'barista',
    titleVi: 'Thước Cỡ Xay 1:1 & Tính Tỷ Lệ Pha / Chi Phí Mỗi Ly',
    titleEn: '1:1 Grind Size Ruler & Brew Ratio / Cost-per-Cup Studio',
    descVi: 'Trực quan hạt bột 220–1200µm, quy đổi nấc Click máy xay (Timemore, Comandante, 1Zpresso, Mazzer) & tính chi phí tự pha vs mua quán.',
    descEn: 'Interactive 220–1200µm grind particle canvas, grinder click converter & real cost-per-cup savings calculator.',
    to: '/thuoc-co-xay-ty-le-pha',
    categoryVi: 'Cỡ xay & Tỷ lệ pha',
    categoryEn: 'Grind & Brew Ratio',
    keywords: 'thuoc co xay 1:1 micron click timemore comandante 1zpresso ty le pha brew ratio chi phi moi ly',
  },
  {
    id: 'combo-builder',
    role: 'drinker',
    titleVi: 'Tự Chọn Combo Tiết Kiệm (Mix & Match -10% đến -15%)',
    titleEn: 'Mix & Match Combo Builder (Save 10%–15%)',
    descVi: 'Tự phối Cà phê + Hạt dinh dưỡng + Trái cây sấy + Cacao hoặc chọn nhanh 4 bộ gợi ý và tự áp mã ROARCOMBO10/ROARCOMBO15.',
    descEn: 'Build custom Coffee + Nuts + Dried Fruit + Cacao bundles or load 4 presets with instant 10%–15% tier savings.',
    to: '/combo-tiet-kiem',
    categoryVi: 'Tiết kiệm Combo',
    categoryEn: 'Bundle Builder',
    keywords: 'combo tiet kiem mix match hat cacao giam 10 15 roarcombo10 roarcombo15',
  },
  {
    id: 'nutrition-planner',
    role: 'drinker',
    titleVi: 'Lịch Dinh Dưỡng & Ghép Cặp Cà Phê 7 Ngày',
    titleEn: '7-Day Nutrition & Smart Coffee Pairing Planner',
    descVi: 'Tính khẩu phần Hạt dinh dưỡng (g/ngày), Đạm thực vật, Omega-3 & giờ cắt Caffeine theo mục tiêu cá nhân với giỏ mua trọn tuần 1 chạm.',
    descEn: 'Calculate daily nut grams, plant protein, Omega-3 & safe caffeine curfew with a 1-tap weekly basket.',
    to: '/dinh-duong-7-ngay',
    categoryVi: 'Dinh dưỡng & Hạt',
    categoryEn: 'Nutrition & Pairing',
    keywords: 'dinh duong 7 ngay nutrition eat clean gym keto me bau omega 3 hat granola cacao',
  },
  {
    id: 'user-office-bill-splitter',
    role: 'drinker',
    titleVi: 'Chia Tiền Cà Phê Nhóm Văn Phòng + VietQR Từng Người',
    titleEn: 'Office Group Coffee Bill Splitter + Individual VietQR',
    descVi: 'Tự chia phí ship & voucher giảm giá theo tỷ lệ món hoặc đều đầu người, tạo mã VietQR riêng cho từng đồng nghiệp quét trả chủ xị.',
    descEn: 'Split group coffee delivery fees and vouchers fairly with instant individual VietQR transfer codes.',
    to: '/chia-tien-ca-phe-nhom',
    categoryVi: 'Văn phòng & Nhóm',
    categoryEn: 'Group & Office',
    keywords: 'chia tien ca phe nhom van phong vietqr bill splitter ship voucher chuyen khoan',
  },
  {
    id: 'user-home-bean-vault',
    role: 'drinker',
    titleVi: 'Tủ Hạt Cà Phê Tại Nhà & Nhắc Độ Tươi Degas',
    titleEn: 'Home Coffee Bean Vault & Degas Freshness Tracker',
    descVi: 'Theo dõi ngày rang, cửa sổ đỉnh hương vị (Peak Flavor), trừ gram theo từng ly uống mỗi sáng và cảnh báo khi sắp hết hạt.',
    descEn: 'Track roast dates, peak degas flavor window, daily cup consumption, and low-bean restock alerts.',
    to: '/tu-hat-ca-phe-tai-nha',
    categoryVi: 'Tủ hạt tại nhà',
    categoryEn: 'Home Bean Vault',
    keywords: 'tu hat ca phe tai nha degas do tuoi ngay rang het hat home brewer bean tracker',
  },
  {
    id: 'user-coffee-order-card',
    role: 'drinker',
    titleVi: 'Thẻ Gu Cà Phê Cá Nhân (Tải Ảnh PNG Đưa Barista)',
    titleEn: 'Personal Coffee Order Card (PNG Export & Bean Match)',
    descVi: 'Lưu chuẩn gu uống (cách pha, mức rang, % đường, % đá, sữa, ghi chú Barista) thành thẻ ảnh PNG bỏ túi và gợi ý dòng hạt ROAR hợp vị.',
    descEn: 'Design and export a personal PNG coffee preference card for baristas with dynamic ROAR bean matching.',
    to: '/the-gu-ca-phe-ca-nhan',
    categoryVi: 'Gu cá nhân',
    categoryEn: 'Personal Taste',
    keywords: 'the gu ca phe ca nhan order card barista png tai anh do ngot it da sua dac',
  },
  {
    id: 'user-caffeine-budget',
    role: 'drinker',
    titleVi: 'Theo Dõi Caffeine Giờ Ngủ & Ngân Sách Cà Phê Tháng',
    titleEn: 'Caffeine Half-Life Sleep Curve & Monthly Coffee Budget Tracker',
    descVi: 'Ghi nhận từng ly cà phê trong ngày, xem đường cong bán hủy caffeine lúc đi ngủ và tính tiền tiết kiệm khi tự pha hạt ROAR tại nhà.',
    descEn: 'Log daily cups, visualize bedtime caffeine decay curve, and compare café spend vs home-brewing savings.',
    to: '/theo-doi-caffeine-ngan-sach',
    categoryVi: 'Sức khỏe & Ngân sách',
    categoryEn: 'Caffeine & Savings',
    keywords: 'caffeine ban huy ngan sach thang tiet kiem tu pha giac ngu mat ngu sleep budget tracker',
  },
  {
    id: 'user-roar-focus-cafe',
    role: 'drinker',
    titleVi: 'ROAR Focus Café · Pomodoro 25/50p + Mixer Âm Thanh Quán',
    titleEn: 'ROAR Focus Café · Pomodoro Timer & Web Audio Ambient Mixer',
    descVi: 'Đồng hồ Pomodoro tập trung sâu kết hợp mixer tiếng mưa rơi, không gian quán cà phê, máy rang xay và brown noise tạo ngay trên trình duyệt.',
    descEn: 'Deep-work Pomodoro timer paired with a procedural Web Audio rain, café murmur, roaster & brown-noise mixer.',
    to: '/roar-focus-cafe',
    categoryVi: 'Tập trung làm việc',
    categoryEn: 'Focus & Ambient',
    keywords: 'roar focus cafe pomodoro tap trung am thanh mua tieng quan ca phe brown noise ambient mixer',
  },
  {
    id: 'user-mood-drink-picker',
    role: 'drinker',
    titleVi: 'Hôm Nay Uống Gì? (Gợi Ý Theo Tâm Trạng & Quay Cho Team)',
    titleEn: 'What to Drink Today? (Mood Matcher & Office Team Spinner)',
    descVi: 'Chọn tâm trạng/thời tiết để gợi ý món chuẩn gu hoặc nhập danh sách đồng nghiệp để quay random món & copy gửi Zalo 1 chạm.',
    descEn: 'Match your mood or weather to the right coffee drink, or spin randomized drink picks for your office team.',
    to: '/quay-mon-hom-nay',
    categoryVi: 'Gợi ý món & Team',
    categoryEn: 'Mood & Team Picker',
    keywords: 'hom nay uong gi tam trang random quay mon ca phe team van phong zalo picker',
  },
  {
    id: 'community-feed',
    role: 'drinker',
    titleVi: 'Cộng Đồng Khoe Ly Sáng & Giao Lưu Yêu Cà Phê',
    titleEn: 'ROAR Community Brew Feed & Morning Check-In',
    descVi: 'Đăng ảnh ly cà phê sáng, chia sẻ kết quả từ các tiện ích ROAR và nhận +30 điểm thưởng mỗi bài đăng.',
    descEn: 'Share your daily brew photos, publish directly from ROAR utilities, and earn +30 community points.',
    to: '/cong-dong',
    categoryVi: 'Cộng đồng ROAR',
    categoryEn: 'Community Hub',
    keywords: 'cong dong khoe ly sang feed community chia se diem thuong',
  },
  {
    id: 'community-group-order',
    role: 'drinker',
    titleVi: 'Đơn Nhóm Live & Mua Chung Văn Phòng',
    titleEn: 'Live Group Coffee Order & Office Split',
    descVi: 'Tạo phòng đặt cà phê chung trực tiếp với đồng nghiệp, liên kết mượt với công cụ Chia Tiền + VietQR.',
    descEn: 'Create live group ordering rooms for your office team, linked directly with the VietQR Bill Splitter.',
    to: '/mua-chung',
    categoryVi: 'Cộng đồng ROAR',
    categoryEn: 'Community Hub',
    keywords: 'mua chung don nhom live van phong group order cong dong',
  },
  {
    id: 'community-recipes',
    role: 'drinker',
    titleVi: 'Thi Công Thức Pha Chế Cộng Đồng',
    titleEn: 'Community Brew Recipe Contest',
    descVi: 'Gửi công thức Phin, Cold Brew, Cà phê muối riêng của bạn để cộng đồng bình chọn và săn quà ROAR.',
    descEn: 'Submit your custom Phin, Cold Brew, or signature coffee recipes for community voting.',
    to: '/cong-thuc',
    categoryVi: 'Cộng đồng ROAR',
    categoryEn: 'Community Hub',
    keywords: 'thi cong thuc pha che cong dong recipe contest binh chon',
  },
  {
    id: 'community-events-reviews',
    role: 'drinker',
    titleVi: 'Sự Kiện Workshop Vé QR & Ảnh Đánh Giá Thật',
    titleEn: 'ROAR Events QR Pass & Verified Photo Reviews',
    descVi: 'Đăng ký nhận vé QR Workshop Cupping/Rang xay miễn phí và xem ảnh đánh giá thật từ khách mua hàng.',
    descEn: 'Claim instant QR passes for live ROAR cupping workshops and browse verified customer photo reviews.',
    to: '/su-kien-roar',
    categoryVi: 'Cộng đồng ROAR',
    categoryEn: 'Community Hub',
    keywords: 'su kien workshop ve qr anh danh gia that cong dong events reviews',
  },
  {
    id: 'coffee-lab',
    role: 'drinker',
    titleVi: 'Coffee Lab · Tìm Gu, Tỉ Lệ Pha & Phối Trộn',
    titleEn: 'Coffee Lab · Taste Quiz, Brew Ratio & Blend',
    descVi: 'Trắc nghiệm tìm gu trong 30 giây, tự phối tỷ lệ hạt riêng, đồng hồ pha live và dự đoán caffeine giấc ngủ.',
    descEn: '30-second taste match, custom bean blending studio, live brew timer, and caffeine sleep planner.',
    to: '/coffee-lab',
    categoryVi: 'Khám phá & Pha chế',
    categoryEn: 'Discovery & Brew',
    keywords: 'gu taste quiz blend timer caffeine sleep lab',
  },
  {
    id: 'brewing-handbook',
    role: 'drinker',
    titleVi: 'Cẩm Nang Pha Chế (15 Công Thức Chuẩn)',
    titleEn: 'Brewing Handbook (15 Recipes)',
    descVi: 'Hướng dẫn từng bước Phin truyền thống, Pour-Over V60, Espresso, Cold Brew và Cà phê Muối.',
    descEn: 'Step-by-step guides for Vietnamese Phin, V60 Pour-Over, Espresso, Cold Brew, and Salted Coffee.',
    to: '/brewing-handbook',
    categoryVi: 'Hướng dẫn',
    categoryEn: 'Handbook',
    keywords: 'pha phin v60 espresso cold brew recipe handbook',
  },
  {
    id: 'subscriptions',
    role: 'drinker',
    titleVi: 'Gói Giao Cà Phê Định Kỳ (-15%)',
    titleEn: 'Fresh Roast Coffee Subscriptions (-15%)',
    descVi: 'Đặt lịch nhận mẻ rang mới định kỳ 2 tuần / 1 tháng, tự do tạm dừng hoặc đổi vị hạt trong Tài khoản.',
    descEn: 'Automated biweekly/monthly fresh-roasted deliveries with self-service pause and bean swap.',
    to: '/subscriptions',
    categoryVi: 'Tiết kiệm định kỳ',
    categoryEn: 'Subscription',
    keywords: 'dinh ky subscription auto delivery pause swap',
  },
  {
    id: 'play-games',
    role: 'drinker',
    titleVi: 'ROAR Play & Win (Nhận Quà & Voucher)',
    titleEn: 'ROAR Play & Win Arcade',
    descVi: 'Trải nghiệm kho mini-game rang xay, ROAR Cube 3D, điểm danh hằng ngày đổi quà và voucher thật.',
    descEn: 'Coffee mini-games, 3D ROAR Cube, daily check-in streaks, and redeemable store vouchers.',
    to: '/play',
    categoryVi: 'Giải trí & Đổi quà',
    categoryEn: 'Games & Rewards',
    keywords: 'game play win voucher qua tang mini game cube',
  },
  {
    id: 'community-viral',
    role: 'drinker',
    titleVi: 'Cộng Đồng, Hộ Chiếu Cà Phê & Đặt Nhóm',
    titleEn: 'Community, Coffee Passport & Group Order',
    descVi: 'Đóng dấu hành trình vùng trồng Việt Nam, lì xì cà phê và tạo phòng đặt nhóm văn phòng giảm giá sâu.',
    descEn: 'Collect Vietnamese origin stamps, share lucky envelopes, and split office group orders.',
    to: '/community',
    categoryVi: 'Cộng đồng',
    categoryEn: 'Community',
    keywords: 'cong dong passport ho chieu dat nhom group order li xi',
  },
  {
    id: 'gift-vouchers',
    role: 'drinker',
    titleVi: 'Thẻ Quà Tặng Điện Tử & Hộp Quà Sáp Niêm Phong',
    titleEn: 'Digital Gift Vouchers & Wax-Seal Gift Box',
    descVi: 'Gửi tặng thẻ quà ROAR qua Email/Zalo kèm thiệp chúc mừng mở hộp tương tác.',
    descEn: 'Send instant ROAR Gift Vouchers via Email/Zalo with interactive wax-seal unboxing.',
    to: '/coffee/gift-vouchers',
    categoryVi: 'Quà tặng',
    categoryEn: 'Gifting',
    keywords: 'gift voucher qua tang thiep unboxing',
  },

  // 2. Barista & Kỹ thuật (Barista & Roastery Tech)
  {
    id: 'water-chemistry',
    role: 'barista',
    titleVi: 'Phòng Thí Nghiệm Nước Pha Chế Chuẩn SCA',
    titleEn: 'SCA Brew Water Chemistry Lab',
    descVi: 'Tính toán TDS, độ cứng GH/KH, tỷ lệ pha nước RO và định lượng muối Epsom / Baking Soda chuẩn chiết xuất.',
    descEn: 'Dial TDS, GH/KH hardness, RO dilution ratio, and mineral dosing to protect boilers and boost sweetness.',
    to: '/nuoc-pha-che',
    categoryVi: 'Kỹ thuật chiết xuất',
    categoryEn: 'Extraction Science',
    keywords: 'nuoc pha che water tds gh kh ro sca epsom',
  },
  {
    id: 'sca-cupping-lab',
    role: 'barista',
    titleVi: 'SCA Cupping & Phòng Phân Tích Đường Cong Rang',
    titleEn: 'SCA Cupping & Roast Curve Lab',
    descVi: 'Chấm điểm thử nếm 10 tiêu chí SCA, tính Development Time Ratio (DTR%) và lưu hồ sơ mẻ rang.',
    descEn: '10-attribute SCA cupping sheet, DTR% roast curve telemetry, and QC sensory scoring.',
    to: '/cupping-lab',
    categoryVi: 'QC & Thử nếm',
    categoryEn: 'QC & Cupping',
    keywords: 'sca cupping roast curve dtr agtron qc',
  },
  {
    id: 'roast-tracker',
    role: 'barista',
    titleVi: 'Truy Xuất Lô Rang & Chu Kỳ Degas',
    titleEn: 'Roast Batch Tracker & Degas Window',
    descVi: 'Tra cứu mã lô trên bao bì để xem ngày rang, Q-Grader phụ trách và cửa sổ thưởng thức ngon nhất.',
    descEn: 'Look up bag batch codes for roast date, roaster notes, and peak degas brew window.',
    to: '/trace',
    categoryVi: 'Truy xuất nguồn gốc',
    categoryEn: 'Traceability',
    keywords: 'lo rang batch tracker degas qr truy xuat',
  },
  {
    id: 'market-prices',
    role: 'barista',
    titleVi: 'Bảng Giá Sàn Cà Phê London / New York & Tây Nguyên',
    titleEn: 'Live Coffee Futures & Highland Market Prices',
    descVi: 'Theo dõi giá Robusta London, Arabica New York, cà phê nhân Tây Nguyên và tiêu xuất khẩu.',
    descEn: 'Track Robusta London, Arabica NY futures, domestic highland green bean and pepper prices.',
    to: '/gia-thi-truong',
    categoryVi: 'Dữ liệu thị trường',
    categoryEn: 'Market Intel',
    keywords: 'gia ca phe san london new york robusta arabica tay nguyen',
  },
  {
    id: 'espresso-dialin-log',
    role: 'barista',
    titleVi: 'Sổ Dial-In Espresso Hằng Ngày & Chỉnh Vị Quầy Bar',
    titleEn: 'Daily Espresso Dial-In Log & Taste Troubleshooter',
    descVi: 'Ghi chép cỡ xay, lượng bột, chiết xuất, thời gian, nhiệt độ theo ca với trợ lý chuẩn đoán vị chua/đắng và in sổ quầy bar.',
    descEn: 'Log daily grind, dose, yield, ratio, and time with live extraction troubleshooting and printable bar logs.',
    to: '/so-dial-in-espresso',
    categoryVi: 'Chất lượng Espresso',
    categoryEn: 'Espresso QC',
    keywords: 'dial in espresso chiet xuat chinh may xay chua dang shot log barista',
  },

  // 3. Chủ quán & F&B (Cafe Owners)
  {
    id: 'cafe-calculator',
    role: 'cafe_owner',
    titleVi: 'Máy Tính Cost Ly & Biên Lợi Nhuận Quán Cà Phê',
    titleEn: 'Cafe Cup Costing & Profit Margin Calculator',
    descVi: 'Tính chi tiết giá vốn nguyên liệu theo từng món, điểm hòa vốn tháng và gợi ý giá bán tối ưu.',
    descEn: 'Calculate exact per-cup COGS, monthly break-even volume, and optimal menu pricing.',
    to: '/du-toan-quan-cafe',
    categoryVi: 'Tài chính quán',
    categoryEn: 'Cafe Finance',
    keywords: 'cost ly loi nhuan margin tinh gia von quan cafe',
  },
  {
    id: 'barista-sop',
    role: 'cafe_owner',
    titleVi: 'Bộ SOP Pha Chế & Định Lượng Quầy Bar',
    titleEn: 'Barista SOP & Standardized Costing Kit',
    descVi: 'Chuẩn hóa quy trình vận hành quầy bar, định lượng gram/ml đồng nhất cho nhân viên mới.',
    descEn: 'Standardized bar recipes, dosing sheets, and shift checklists for consistent cup quality.',
    to: '/sop-barista',
    categoryVi: 'Vận hành quầy bar',
    categoryEn: 'Bar Operations',
    keywords: 'sop barista dinh luong cong thuc quan nhan vien',
  },
  {
    id: 'cafe-menu-qr',
    role: 'cafe_owner',
    titleVi: 'Trình Tạo Menu Quán & Mã QR Đặt Bàn',
    titleEn: 'Cafe Menu & Table QR Builder',
    descVi: 'Tạo thực đơn điện tử chuyên nghiệp và in bộ mã QR đặt tại từng bàn trong vài phút.',
    descEn: 'Design digital cafe menus and print scannable table QR stands in minutes.',
    to: '/tao-menu-quan',
    categoryVi: 'Marketing tại quán',
    categoryEn: 'In-Store Marketing',
    keywords: 'menu qr ban quan cafe thuc don',
  },
  {
    id: 'equipment-care',
    role: 'cafe_owner',
    titleVi: 'Sổ Bảo Trì Máy Pha, Máy Xay & Lọc Nước',
    titleEn: 'Espresso Machine & Water Filter Maintenance Hub',
    descVi: 'Theo dõi lịch thay gioăng, thay lõi lọc nước, vệ sinh backflush để tránh hỏng máy giờ cao điểm.',
    descEn: 'Track gasket swaps, water filter life, and backflush schedules to prevent peak-hour downtime.',
    to: '/bao-tri-may-pha',
    categoryVi: 'Bảo trì thiết bị',
    categoryEn: 'Equipment Care',
    keywords: 'bao tri may pha espresso may xay loc nuoc',
  },
  {
    id: 'quick-order',
    role: 'cafe_owner',
    titleVi: 'Đặt Hàng Nhanh Cho Quán (Bulk Quick Order)',
    titleEn: 'Rapid Cafe Restock Order Sheet',
    descVi: 'Chọn số lượng nhiều mã hạt rang sỉ trên một màn hình duy nhất và đẩy thẳng vào giỏ thanh toán.',
    descEn: 'Enter quantities across all roasted coffee SKUs on one sheet for 15-second restocking.',
    to: '/dat-nhanh',
    categoryVi: 'Nhập hàng nhanh',
    categoryEn: 'Fast Reorder',
    keywords: 'dat hang nhanh bulk quick order nhap hang si',
  },
  {
    id: 'fnb-par-reorder',
    role: 'cafe_owner',
    titleVi: 'Dự Báo Hết Hàng & Kế Hoạch Nhập Nguyên Liệu (Par-Level)',
    titleEn: 'Par-Level & Ingredient Reorder Planner',
    descVi: 'Nhập lượng ly bán/ngày & tồn kho hiện tại để tính số ngày đủ dùng, lượng cần nhập, xuất PO CSV/PDF và đặt sỉ 1 chạm.',
    descEn: 'Calculate ingredient runway days and optimal restock quantities from daily cup volume with CSV/PDF PO export.',
    to: '/du-bao-nguyen-lieu',
    categoryVi: 'Kho & Nhập hàng',
    categoryEn: 'Inventory & Par-Level',
    keywords: 'par level du bao nguyen lieu ton kho nhap hang po cafe sua bot da',
  },
  {
    id: 'fnb-shift-checklist',
    role: 'cafe_owner',
    titleVi: 'Checklist Mở/Đóng Ca & Kiểm Kê Quầy Bar',
    titleEn: 'Shift Checklist & Bar Inventory Reconciliation',
    descVi: 'Checklist mở ca, giao ca, đóng ca; tính hao hụt hạt cà phê theo gram & %; đối soát két tiền và lưu biên bản giao ca.',
    descEn: 'Opening/handover/closing checklists, bean variance (g & %), cash drawer reconciliation, and printable shift logs.',
    to: '/checklist-giao-ca',
    categoryVi: 'Vận hành ca',
    categoryEn: 'Shift Operations',
    keywords: 'checklist giao ca mo ca dong ca kiem ke hat hao hut ket tien quay bar',
  },
  {
    id: 'fnb-staff-payroll',
    role: 'cafe_owner',
    titleVi: 'Xếp Lịch Ca Nhân Viên & Bảng Lương Quán Mini',
    titleEn: 'Staff Shift Scheduler & Mini Payroll Tool',
    descVi: 'Bảng phân ca 7 ngày (S/C/T/Full/Off), tự tính giờ làm, quỹ lương tháng và cảnh báo tỷ trọng lương >22% doanh thu.',
    descEn: '7-day interactive shift roster with automatic monthly payroll totals and >22% labor-to-revenue alerts.',
    to: '/lich-ca-tinh-luong',
    categoryVi: 'Nhân sự & Lương',
    categoryEn: 'Staff & Payroll',
    keywords: 'lich ca xep ca nhan vien tinh luong labor cost fnb part time full time',
  },
  {
    id: 'fnb-app-pricing',
    role: 'cafe_owner',
    titleVi: 'Tính Giá Bán App Giao Hàng (GrabFood · ShopeeFood · BeFood)',
    titleEn: 'Delivery App Pricing Calculator (Grab / Shopee / Be)',
    descVi: 'Tính phí hoa hồng app, voucher đồng tài trợ, quảng cáo và bao bì để đề xuất giá bán trên app vẫn giữ nguyên lãi tại quán.',
    descEn: 'Factor in delivery app commission, co-funded vouchers, ads, and packaging to keep your in-store net profit intact.',
    to: '/tinh-gia-app-giao-hang',
    categoryVi: 'Định giá App',
    categoryEn: 'Delivery Pricing',
    keywords: 'grabfood shopeefood befood tinh gia app giao hang chiet khau hoa hong menu app',
  },
  {
    id: 'fnb-stamp-voucher',
    role: 'cafe_owner',
    titleVi: 'Trình Tạo Thẻ Tích Điểm & Standee Khuyến Mãi Có QR',
    titleEn: 'Loyalty Stamp Card & Promo Standee QR Builder',
    descVi: 'Thiết kế thẻ tích điểm 6/8/10 dấu ("Mua 9 tặng 1") và Standee/Voucher A5/A6 kèm mã QR quét thật, in PDF ngay.',
    descEn: 'Create customizable 6/8/10-stamp loyalty cards and scannable QR promo standees ready for A5/A6 PDF printing.',
    to: '/tao-the-tich-diem',
    categoryVi: 'Giữ chân khách',
    categoryEn: 'Loyalty & Promo',
    keywords: 'the tich diem loyalty stamp card mua 9 tang 1 voucher standee qr khuyen mai',
  },
  {
    id: 'fnb-wifi-vietqr',
    role: 'cafe_owner',
    titleVi: 'Tạo Biển QR Wi-Fi Tự Động & VietQR Chuyển Khoản 2-trong-1',
    titleEn: '2-in-1 Wi-Fi Auto-Connect QR & VietQR Standee',
    descVi: 'Tạo biển đặt quầy A5 quét kết nối Wi-Fi tức thì kèm mã VietQR chuyển khoản ngân hàng thật, hỗ trợ in PDF sắc nét.',
    descEn: 'Print A5 counter standees combining auto-connect Wi-Fi QR and live VietQR bank transfer codes.',
    to: '/tao-bien-qr-wifi-vietqr',
    categoryVi: 'Tiện ích tại bàn',
    categoryEn: 'Counter Standee',
    keywords: 'wifi qr vietqr chuyen khoan bien dat ban ngan hang standee a5',
  },
  {
    id: 'fnb-capex-payback',
    role: 'cafe_owner',
    titleVi: 'Dự Toán Đầu Tư Mở Quán (CAPEX) & Thời Gian Hoàn Vốn',
    titleEn: 'New Cafe CAPEX & Payback Period Planner',
    descVi: '3 mô hình Kiosk / Quán phố / Specialty Lounge, tính chi phí đầu tư, định phí, điểm hòa vốn ly/ngày, tháng hoàn vốn và ROI.',
    descEn: 'Model Kiosk, Neighborhood, or Specialty cafes with editable CAPEX/OPEX, break-even cups/day, payback months, and ROI.',
    to: '/du-toan-mo-quan-capex',
    categoryVi: 'Kế hoạch mở quán',
    categoryEn: 'Launch Planning',
    keywords: 'capex opex mo quan cafe du toan von hoan von roi diem hoa von kiosk',
  },
  {
    id: 'fnb-menu-engineering',
    role: 'cafe_owner',
    titleVi: 'Ma Trận Tối Ưu Thực Đơn (Menu Engineering 4 Góc)',
    titleEn: 'Menu Engineering 4-Quadrant Profit Matrix',
    descVi: 'Phân loại món Ngôi sao / Ngựa thồ / Ẩn số / Cần cắt bỏ theo sản lượng và lãi gộp, kèm biểu đồ trực quan & khuyến nghị chỉnh giá.',
    descEn: 'Classify Star, Plowhorse, Puzzle, and Dog drinks by volume and unit margin with an interactive quadrant chart.',
    to: '/ma-tran-menu',
    categoryVi: 'Tối ưu Menu',
    categoryEn: 'Menu Engineering',
    keywords: 'ma tran menu engineering ngoi sao star plowhorse puzzle dog toi uu thuc don',
  },
  {
    id: 'fnb-fifo-labels',
    role: 'cafe_owner',
    titleVi: 'Trình Tạo Tem Hạn Dùng Quầy Bar & FIFO (A4 / 50×30mm)',
    titleEn: 'Bar FIFO & Shelf-Life Label Printer (A4 / Thermal 50×30mm)',
    descVi: 'Tự tính giờ hết hạn chuẩn ATTP cho sữa, Cold Brew, trà ủ, kem muối và in tem cắt A4 hoặc in trực tiếp máy tem nhiệt 50×30mm.',
    descEn: 'Auto-calculate HACCP bar expiry timestamps and print A4 cut-sheets or 50×30mm thermal bar stickers.',
    to: '/tem-han-dung-quay-bar',
    categoryVi: 'ATTP & Quầy Bar',
    categoryEn: 'Bar FIFO & HACCP',
    keywords: 'tem han dung fifo attp haccp sua cold brew may in tem nhiet 50x30',
  },
  {
    id: 'fnb-promo-simulator',
    role: 'cafe_owner',
    titleVi: 'Mô Phỏng Lãi/Lỗ Khuyến Mãi & Combo Giờ Vàng',
    titleEn: 'Happy Hour, BOGO & Combo Profit Simulator',
    descVi: 'Test trước Mua 1 Tặng 1, Giảm 20% giờ vàng hay Combo Upsell để tính chính xác cần tăng thêm bao nhiêu % đơn mới có lãi thật.',
    descEn: 'Simulate BOGO, Happy Hour discounts, and combos to compute exact volume lift needed to grow net profit.',
    to: '/mo-phong-khuyen-mai',
    categoryVi: 'Khuyến mãi & Upsell',
    categoryEn: 'Promo Simulation',
    keywords: 'khuyen mai bogo mua 1 tang 1 gio vang happy hour combo upsell tinh lai lo',
  },
  {
    id: 'fnb-waste-log',
    role: 'cafe_owner',
    titleVi: 'Sổ Ghi Nhận Hủy Hàng & Thất Thoát Quầy Bar',
    titleEn: 'Bar Waste & Shrinkage Cost Tracker',
    descVi: 'Ghi nhanh món pha lỗi, sữa hết hạn, test máy theo ca để quy đổi tiền thất thoát tháng và kiểm soát lỗ ngầm dưới 2% doanh thu.',
    descEn: 'Track daily drink mistakes, dial-in waste, and expired stock by shift to curb hidden revenue leakage.',
    to: '/nhat-ky-huy-hang',
    categoryVi: 'Kiểm soát thất thoát',
    categoryEn: 'Waste Control',
    keywords: 'huy hang that thoat waste shrinkage pha sai do vo het han quay bar',
  },
  {
    id: 'fnb-review-standee',
    role: 'cafe_owner',
    titleVi: 'Biển QR Kéo Đánh Giá 5★ Google Maps & Góp Ý Riêng',
    titleEn: 'QR Google Maps 5-Star Review & Feedback Standee',
    descVi: 'In biển đặt bàn A5 kèm QR quét đánh giá Google Maps tức thì và QR góp ý riêng gửi thẳng về Zalo/Hotline chủ quán.',
    descEn: 'Print A5 table standees with scannable Google Maps review QR plus private owner feedback routing.',
    to: '/tao-bien-danh-gia-qr',
    categoryVi: 'Đánh giá & Local SEO',
    categoryEn: 'Reviews & Local SEO',
    keywords: 'danh gia 5 sao google maps review qr standee gop y khach hang local seo',
  },
  {
    id: 'fnb-mini-pnl',
    role: 'cafe_owner',
    titleVi: 'Báo Cáo Lãi/Lỗ Quán Nhanh Theo Tháng (Mini Café P&L)',
    titleEn: '1-Page Monthly Cafe P&L Financial Snapshot',
    descVi: 'Nhập doanh thu và các khoản chi để xem Lãi ròng, Prime Cost (COGS + Lương) và chẩn đoán sức khỏe tài chính chuẩn ngành F&B.',
    descEn: 'Generate a 1-page monthly cafe P&L with Prime Cost and F&B industry benchmark diagnostics.',
    to: '/bao-cao-lai-lo-quan',
    categoryVi: 'Báo cáo Lãi/Lỗ',
    categoryEn: 'Monthly P&L',
    keywords: 'pnl bao cao lai lo quan cafe tai chinh prime cost cogs labor rent',
  },
  {
    id: 'fnb-mini-pos',
    role: 'cafe_owner',
    titleVi: 'Mini POS Quầy Bar, VietQR Động & In Tem Ly Nhiệt',
    titleEn: 'Mini Counter Bar POS, Dynamic VietQR & Cup Sticker Printer',
    descVi: 'Chọn món nhanh cho xe take-away/quán nhỏ, tự tính tiền thối, sinh mã VietQR đúng tiền đơn, in bill K80/K58 và tem dán ly 50×30mm.',
    descEn: 'Fast counter POS with change calculator, dynamic VietQR, K80/K58 thermal receipts, and 50x30mm cup stickers.',
    to: '/mini-pos-quay-bar',
    categoryVi: 'POS & In Tem Ly',
    categoryEn: 'POS & Labels',
    keywords: 'mini pos quay bar in bill nhiet k80 k58 tem ly 50x30 vietqr thu ngan take away',
  },
  {
    id: 'fnb-cash-drawer',
    role: 'cafe_owner',
    titleVi: 'Kiểm Đếm Két Tiền Mặt & Chốt Ca Cuối Ngày',
    titleEn: 'Cash Drawer Denomination Counter & EOD Reconciliation',
    descVi: 'Đếm từng mệnh giá tiền trong két (500k–1k), đối soát thừa/thiếu với POS/VietQR/Grab và in phiếu chốt ca nhiệt ký bàn giao.',
    descEn: 'Count banknotes by denomination, reconcile drawer over/short against POS/apps, and print thermal EOD handover slips.',
    to: '/kiem-dem-ket-tien',
    categoryVi: 'Két tiền & Chốt ca',
    categoryEn: 'Cash Drawer EOD',
    keywords: 'kiem dem ket tien chot ca menh gia doi soat thua thieu thu ngan cash drawer',
  },
  {
    id: 'fnb-batch-scaler',
    role: 'cafe_owner',
    titleVi: 'Quy Đổi Công Thức Mẻ Lớn (1L–10L) & Bảng SOP A4',
    titleEn: 'Batch Recipe Scaler (1L–10L) & Laminated A4 Bar SOP',
    descVi: 'Nhân tỷ lệ chính xác theo từng gram/ml cho cốt phin, Cold Brew, kem muối, trà ủ, tự tính giá vốn từng ly và in bảng A4 treo quầy bar.',
    descEn: 'Scale café master recipes by batch multiplier with live cost-per-cup math and printable A4 bar SOP sheets.',
    to: '/quy-doi-cong-thuc-me',
    categoryVi: 'Công thức & SOP',
    categoryEn: 'Batch SOP',
    keywords: 'quy doi cong thuc me lon batch scaler cold brew cot phin kem muoi sop a4 quay bar',
  },
  {
    id: 'fnb-pin-clock',
    role: 'cafe_owner',
    titleVi: 'Máy Chấm Công Nhân Viên Quầy Bar Bằng Mã PIN',
    titleEn: 'Barista PIN Clock-In / Clock-Out Attendance Terminal',
    descVi: 'Nhân viên bấm Vào ca / Ra ca bằng PIN 4 số ngay tại quầy bar, tự tổng hợp giờ công, lương tạm tính và xuất CSV/in bảng công.',
    descEn: 'Countertop 4-digit PIN clock-in/out terminal tracking live on-shift staff, hours worked, and estimated payroll.',
    to: '/cham-cong-pin-quay-bar',
    categoryVi: 'Chấm công nhân sự',
    categoryEn: 'PIN Attendance',
    keywords: 'cham cong pin nhan vien barista vao ca ra ca gio cong bang luong clock in out',
  },
  {
    id: 'fnb-kds-bar',
    role: 'cafe_owner',
    titleVi: 'Màn Hình Pha Chế Bar KDS & Bảng Gọi Số Lấy Ly Cho Khách',
    titleEn: 'Mini Bar KDS Queue & Customer Pickup Number Board',
    descVi: 'Nhận đơn trực tiếp từ Mini POS, chuyển trạng thái Chờ → Đang pha → Mời lấy ly kèm chuông gọi số và chế độ màn hình chờ cho khách.',
    descEn: 'Live bar prep queue linked to Mini POS with Waiting/Making/Ready columns, pickup chime, and customer display mode.',
    to: '/man-hinh-bar-kds',
    categoryVi: 'Điều phối Quầy Bar',
    categoryEn: 'Bar KDS Queue',
    keywords: 'man hinh bar kds pha che bang goi so lay ly pickup board queue pos dong bo',
  },
  {
    id: 'fnb-supplier-payables',
    role: 'cafe_owner',
    titleVi: 'Quản Lý Đơn Nhập Hàng (PO) & Sổ Công Nợ Nhà Cung Cấp',
    titleEn: 'Supplier Purchase Orders & Payables Tracker',
    descVi: 'Theo dõi phiếu nhập hạt, sữa, ly nắp từ các nhà cung cấp, tự cảnh báo phiếu sắp/quá hạn thanh toán và in đối chiếu công nợ A4.',
    descEn: 'Track coffee, milk & cup supplier POs, overdue due-date alerts, partial payments, and printable A4 statements.',
    to: '/so-cong-no-nha-cung-cap',
    categoryVi: 'Công nợ & Nhập hàng',
    categoryEn: 'Supplier Payables',
    keywords: 'so cong no nha cung cap po don nhap hang qua han thanh toan doi chieu a4 supplier',
  },
  {
    id: 'fnb-barista-quiz',
    role: 'cafe_owner',
    titleVi: 'Bài Test Thử Việc Barista (15 Câu SCA/ATTP) & Chấm Thực Hành',
    titleEn: 'Barista Onboarding Quiz (15 Qs) & Practical Evaluation Rubric',
    descVi: 'Trắc nghiệm 15 câu kiến thức Espresso, vệ sinh ATTP, FIFO, định lượng sữa kèm bảng chấm thực hành 5 tiêu chí và in biên bản A4.',
    descEn: '15-question barista competency quiz (extraction, hygiene, FIFO) plus 5-point practical rubric & printable A4 evaluation.',
    to: '/kiem-tra-thu-viec-barista',
    categoryVi: 'Đào tạo Barista',
    categoryEn: 'Barista Training',
    keywords: 'kiem tra thu viec barista test 15 cau sca attp thuc hanh danh gia dao tao nhan su',
  },
  {
    id: 'fnb-utility-cost',
    role: 'cafe_owner',
    titleVi: 'Ước Tính Điện, Nước, Đá Bi & Khấu Hao Thiết Bị Theo Tháng',
    titleEn: 'Monthly Electricity, Water, Ice & Equipment Depreciation Estimator',
    descVi: 'Tính kWh từng máy (Espresso, tủ mát, máy lạnh, máy đá), phân bổ chi phí ẩn vào mỗi ly và đồng bộ 1 chạm sang Báo cáo P&L.',
    descEn: 'Calculate appliance kWh bills, water/ice costs, equipment depreciation per cup, and sync 1-click to Mini P&L.',
    to: '/uoc-tinh-dien-nuoc-thiet-bi',
    categoryVi: 'Chi phí vận hành',
    categoryEn: 'Utility & Equip Cost',
    keywords: 'uoc tinh dien nuoc da bi khau hao thiet bi kwh may espresso may lanh pnl chi phi an',
  },

  // 4. Đại lý & Đối tác B2B (Distributors & B2B)
  {
    id: 'distributor-portal',
    role: 'b2b_partner',
    titleVi: 'Cổng Đại Lý & In Bảng Giá Sỉ Gắn Tên Riêng',
    titleEn: 'Distributor Portal & Custom Wholesale Price Sheet',
    descVi: 'Tùy chọn sản phẩm thêm/bớt, gắn tên đại lý riêng và in/lưu PDF bảng giá sỉ chuẩn chuyên nghiệp.',
    descEn: 'Customize product selections, brand wholesale price lists with your agency name, and export PDF.',
    to: '/cong-dai-ly',
    categoryVi: 'Đại lý phân phối',
    categoryEn: 'Distributors',
    keywords: 'dai ly bang gia si pdf phan phoi portal',
  },
  {
    id: 'oem-studio',
    role: 'b2b_partner',
    titleVi: 'Studio Thiết Kế Bao Bì OEM / Private Label',
    titleEn: 'OEM Private Label Bag Mockup Studio',
    descVi: 'Xem trước logo thương hiệu riêng trên túi cà phê van 1 chiều và gửi yêu cầu gia công trực tiếp.',
    descEn: 'Preview your private-label logo on valve bags and submit custom OEM roast briefs.',
    to: '/oem-studio',
    categoryVi: 'Gia công OEM',
    categoryEn: 'OEM Studio',
    keywords: 'oem private label bao bi tui gia cong thuong hieu',
  },
  {
    id: 'digital-coa',
    role: 'b2b_partner',
    titleVi: 'Trung Tâm Chứng Nhận COA Số & Kiểm Nghiệm',
    titleEn: 'Digital COA & Lab Certificates Center',
    descVi: 'Tra cứu giấy chứng nhận chất lượng, độ ẩm, an toàn thực phẩm cho từng lô hàng xuất xưởng.',
    descEn: 'Verify lab moisture, safety certificates, and sensory COA sheets for wholesale lots.',
    to: '/chung-thu-coa',
    categoryVi: 'Hồ sơ chất lượng',
    categoryEn: 'Compliance & COA',
    keywords: 'coa chung nhan kiem nghiem chat luong vsattp',
  },
  {
    id: 'b2b-sample-kit',
    role: 'b2b_partner',
    titleVi: 'Đăng Ký Bộ Mẫu Thử Hạt Rang B2B',
    titleEn: 'B2B Roast Sample Kit Request',
    descVi: 'Yêu cầu bộ mẫu thử hạt rang/nhân xanh theo đúng gu của quán trước khi ký hợp đồng cung ứng.',
    descEn: 'Request curated roasted or green bean sample kits tailored to your cafe profile.',
    to: '/mau-thu-b2b',
    categoryVi: 'Mẫu thử B2B',
    categoryEn: 'Sample Kit',
    keywords: 'mau thu sample kit b2b quan',
  },
  {
    id: 'b2b-credit-vat',
    role: 'b2b_partner',
    titleVi: 'Cổng Công Nợ, Hợp Đồng & Hóa Đơn VAT',
    titleEn: 'B2B Credit Terms, Contracts & VAT Portal',
    descVi: 'Theo dõi hạn mức công nợ, lịch thanh toán và tải hồ sơ hóa đơn đỏ doanh nghiệp.',
    descEn: 'Track corporate credit limits, supply contract schedules, and VAT invoices.',
    to: '/cong-no-b2b',
    categoryVi: 'Kế toán B2B',
    categoryEn: 'B2B Finance',
    keywords: 'cong no vat hoa don hop dong b2b',
  },
  {
    id: 'partner-media-kit',
    role: 'b2b_partner',
    titleVi: 'Kho Ảnh Truyền Thông & Chứng Nhận ESG',
    titleEn: 'Partner Media Kit & ESG Impact',
    descVi: 'Tải bộ ảnh sản phẩm độ phân giải cao, brochure đại lý và chứng nhận phát triển bền vững.',
    descEn: 'Download high-res product assets, distributor brochures, and sustainability impact reports.',
    to: '/tai-lieu-doi-tac',
    categoryVi: 'Tài liệu bán hàng',
    categoryEn: 'Sales Enablement',
    keywords: 'media kit brochure anh esg ben vung',
  },

  // 5. Quản trị & Vận hành Xưởng (Admin Only)
  {
    id: 'admin-mini-pos',
    role: 'admin',
    titleVi: 'Mini POS Quét Mã Tại Quầy / Showroom',
    titleEn: 'Showroom Counter Mini POS',
    descVi: 'Quét mã vạch sản phẩm & QR hội viên để trừ Ví ROAR, tích điểm tức thì và in hóa đơn nhiệt 80mm.',
    descEn: 'Scan barcodes & member QR cards to settle via ROAR Wallet/Points and print 80mm receipts.',
    to: '/admin?section=mini_pos',
    categoryVi: 'Quản trị bán hàng',
    categoryEn: 'Admin POS',
    keywords: 'pos quay showroom quet ma in hoa don 80mm',
    adminOnly: true,
  },
  {
    id: 'admin-ops-auto',
    role: 'admin',
    titleVi: 'Tự Động Đối Soát VietQR & Cảnh Báo Vận Hành',
    titleEn: 'VietQR Auto-Reconcile & Ops Alerts',
    descVi: 'Cấu hình Webhook SePay/Casso/PayOS tự cộng Ví/xác nhận đơn và cảnh báo Telegram/Webhook tức thì.',
    descEn: 'Configure SePay/Casso/PayOS auto-settlement webhooks and instant Telegram/Webhook alerts.',
    to: '/admin?section=ops_automation',
    categoryVi: 'Tự động hóa Admin',
    categoryEn: 'Admin Automation',
    keywords: 'vietqr webhook sepay casso payos telegram alert tu dong',
    adminOnly: true,
  },
  {
    id: 'admin-ops-center',
    role: 'admin',
    titleVi: 'Trung Tâm Vận Hành Tồn Kho, Doanh Thu & MiniPOS (/ops)',
    titleEn: 'Real-Time Inventory, Revenue & MiniPOS Ops Center (/ops)',
    descVi: 'Theo dõi tồn kho trực tiếp, doanh thu theo giờ, bán hàng MiniPOS và kiểm tra thẻ thành viên tại quầy.',
    descEn: 'Monitor real-time stock, hourly revenue, counter MiniPOS sales, and member card check-ins.',
    to: '/ops',
    categoryVi: 'Trung tâm vận hành',
    categoryEn: 'Ops Center',
    keywords: 'ops center ton kho doanh thu mini pos van hanh showroom',
    adminOnly: true,
  },
  {
    id: 'admin-batch-labels',
    role: 'admin',
    titleVi: 'In Tem Nhãn Lô Rang & Mã Vạch Túi',
    titleEn: 'Roast Batch & Bag Label Printer',
    descVi: 'Xuất tem dán túi cà phê có QR truy xuất lô rang, ngày rang và hạn dùng theo chuẩn xưởng.',
    descEn: 'Print coffee bag labels with traceable roast batch QR, roast date, and expiry.',
    to: '/admin?section=batch_labels',
    categoryVi: 'Xưởng rang',
    categoryEn: 'Roastery Ops',
    keywords: 'in tem nhan lo rang qr batch label',
    adminOnly: true,
  },
];

function loadPinnedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(PINNED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

const ROLE_ROUTE_MAP: Record<ToolRole, string> = {
  all: '/tien-ich',
  drinker: '/cho-user',
  barista: '/cho-barista',
  cafe_owner: '/cho-quan',
  b2b_partner: '/cho-b2b',
  admin: '/cho-quan-tri',
};

const ROLE_HEADER_COPY: Record<ToolRole, { badgeVi: string; badgeEn: string; titleVi: string; titleEn: string; descVi: string; descEn: string }> = {
  all: {
    badgeVi: 'Trung tâm Tiện ích ROAR COFFEE®',
    badgeEn: 'ROAR COFFEE® Tools Directory',
    titleVi: 'Mọi công cụ cà phê gọn gàng theo đúng nhu cầu của bạn',
    titleEn: 'Every coffee utility organized by your role',
    descVi: 'Lọc nhanh theo nhóm người dùng, tìm kiếm tức thì hoặc ghim các công cụ hay dùng nhất lên đầu trang để truy cập trong 1 chạm.',
    descEn: 'Filter by role, search instantly, or pin your most-used tools to the top for one-tap access.',
  },
  drinker: {
    badgeVi: 'Cổng Tiện Ích Cho User & Dân Văn Phòng (/cho-user)',
    badgeEn: 'Coffee Drinker & Office Hub (/cho-user)',
    titleVi: 'Tiện ích hằng ngày cho Người thưởng thức cà phê',
    titleEn: 'Daily utilities for coffee lovers & offices',
    descVi: 'Tự chọn combo tiết kiệm, chia tiền nhóm + VietQR, theo dõi tủ hạt Degas, Caffeine giấc ngủ, Pomodoro Focus Café và quay chọn món hôm nay.',
    descEn: 'Mix & match bundles, group bill splitting with VietQR, home bean vault, caffeine tracker, Focus Café & drink picker.',
  },
  barista: {
    badgeVi: 'Cổng Kỹ Thuật Cho Barista (/cho-barista)',
    badgeEn: 'Barista & Technical Hub (/cho-barista)',
    titleVi: 'Công cụ kỹ thuật chiết xuất & chất lượng cho Barista',
    titleEn: 'Extraction & technical toolkit for Baristas',
    descVi: 'Phòng thử nếm SCA Cupping Lab, tính khoáng nước pha chế, Sổ tay SOP Barista, quy đổi công thức mẻ và sổ Dial-In Espresso hằng ngày.',
    descEn: 'SCA cupping lab, brew water chemistry, barista SOPs, batch recipe scaling, and daily espresso dial-in logs.',
  },
  cafe_owner: {
    badgeVi: 'Cổng Vận Hành Cho Chủ Quán F&B (/cho-quan)',
    badgeEn: 'Café Owner & F&B Operations Hub (/cho-quan)',
    titleVi: 'Trọn bộ công cụ mở quán, vận hành & tối ưu lợi nhuận F&B',
    titleEn: 'All-in-one toolkit to launch, run & scale your café',
    descVi: 'Mini POS liên thông Màn hình Bar KDS, kiểm két chốt ca, công nợ NCC, test thử việc Barista, tính giá Grab/Shopee, điện nước khấu hao, P&L & Menu QR.',
    descEn: 'Mini POS synced with Bar KDS, cash drawer EOD, supplier payables, barista quiz, delivery pricing, P&L & QR menu.',
  },
  b2b_partner: {
    badgeVi: 'Cổng Đại Lý & Đối Tác B2B (/cho-b2b)',
    badgeEn: 'Distributors & B2B Partner Hub (/cho-b2b)',
    titleVi: 'Hệ sinh thái công cụ cho Đại lý phân phối & Khách hàng B2B',
    titleEn: 'B2B partner, distributor & OEM roastery tools',
    descVi: 'In bảng giá sỉ gắn tên đại lý riêng, thiết kế bao bì OEM Private Label, tra cứu COA kiểm nghiệm, đặt bộ mẫu thử B2B, công nợ VAT & kho Media Kit.',
    descEn: 'Custom wholesale price lists, OEM bag mockup studio, digital COA certificates, sample kits, B2B credit & media kit.',
  },
  admin: {
    badgeVi: 'Cổng Quản Trị & Vận Hành Xưởng (/cho-quan-tri)',
    badgeEn: 'Roastery & Admin Operations Hub',
    titleVi: 'Công cụ quản trị quầy Showroom & tự động hóa Xưởng rang',
    titleEn: 'Showroom POS, VietQR webhooks & roast batch labels',
    descVi: 'Mini POS quét mã Showroom, tự động đối soát VietQR Webhook và in tem nhãn QR truy xuất từng lô rang.',
    descEn: 'Showroom counter POS, automated VietQR settlement webhooks, and traceable roast batch label printing.',
  },
};

export const ToolsHubPage: React.FC<{ initialRole?: ToolRole }> = ({ initialRole = 'all' }) => {
  const { t, localePath } = useI18n();
  const { user, showToast } = useStore();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';
  const isManager = user?.role === 'admin' || user?.role === 'b2b_partner';

  const [role, setRole] = useState<ToolRole>(initialRole === 'admin' && !isAdmin ? 'all' : initialRole);
  const [search, setSearch] = useState('');
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => loadPinnedIds());
  const [hubPinnedIds, setHubPinnedIds] = useState<string[]>(() => loadHubPinnedIds());

  useEffect(() => {
    setRole(initialRole === 'admin' && !isAdmin ? 'all' : initialRole);
  }, [initialRole, isAdmin]);

  useEffect(() => subscribeHubPins(setHubPinnedIds), []);

  const handleSelectRole = (nextRole: ToolRole) => {
    if (nextRole === 'admin' && !isAdmin) return;
    setRole(nextRole);
    navigate(localePath(ROLE_ROUTE_MAP[nextRole]));
  };

  const togglePin = (id: string) => {
    const dirItem = TOOLS_DIRECTORY.find((x) => x.id === id);
    const hubMatch = dirItem ? findPinItemByPath(dirItem.to) : undefined;

    setPinnedIds((prev) => {
      const removing = prev.includes(id);
      const next = removing ? prev.filter((x) => x !== id) : [id, ...prev].slice(0, 8);
      try {
        window.localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage error
      }
      if (hubMatch) {
        const currentlyInHub = hubPinnedIds.includes(hubMatch.id);
        if (!removing && !currentlyInHub) {
          const res = toggleHubPinById(hubMatch.id);
          if (res.limitReached) {
            showToast(
              t(
                `Đã ghim ở trang này (ROAR Hub đang đủ ${MAX_HUB_PINS} ghim — bạn có thể đổi trong ROAR Hub).`,
                `Pinned here (ROAR Hub already has ${MAX_HUB_PINS} pins — swap any inside ROAR Hub).`
              )
            );
          } else {
            showToast(t('Đã ghim & đồng bộ lên hộp nổi ROAR Hub!', 'Pinned & synced to ROAR Hub!'));
          }
        } else if (removing && currentlyInHub) {
          toggleHubPinById(hubMatch.id);
        }
      }
      return next;
    });
  };

  const visibleTools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return TOOLS_DIRECTORY.filter((item) => {
      if (item.adminOnly && !isAdmin) return false;
      if (role !== 'all' && item.role !== role) return false;
      if (!q) return true;
      return (
        item.titleVi.toLowerCase().includes(q) ||
        item.titleEn.toLowerCase().includes(q) ||
        item.descVi.toLowerCase().includes(q) ||
        item.descEn.toLowerCase().includes(q) ||
        item.keywords.includes(q)
      );
    });
  }, [isAdmin, role, search]);

  const pinnedTools = useMemo(() => {
    const fromDirectory = pinnedIds
      .map((id) => TOOLS_DIRECTORY.find((x) => x.id === id && (!x.adminOnly || isAdmin)))
      .filter((x): x is ToolDirectoryItem => Boolean(x));
    const seenPaths = new Set(fromDirectory.map((x) => x.to));
    const fromHub = hubPinnedIds
      .map((hid) => PINNABLE_UTILITIES_CATALOG.find((c) => c.id === hid))
      .filter((c): c is NonNullable<typeof c> => Boolean(c))
      .filter((c) => !c.managerOnly || isManager)
      .filter((c) => !seenPaths.has(c.path))
      .map((c) => {
        const matched = TOOLS_DIRECTORY.find((d) => d.to === c.path && (!d.adminOnly || isAdmin));
        if (matched) return matched;
        return {
          id: c.id,
          role: 'drinker' as const,
          titleVi: c.labelVi,
          titleEn: c.labelEn,
          descVi: c.tagVi,
          descEn: c.tagEn,
          to: c.path,
          categoryVi: c.tagVi,
          categoryEn: c.tagEn,
          keywords: '',
        };
      });
    return [...fromDirectory, ...fromHub];
  }, [pinnedIds, hubPinnedIds, isAdmin, isManager]);

  const roleTabs: Array<{ id: ToolRole; vi: string; en: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'all', vi: 'Tất cả tiện ích', en: 'All Tools', icon: Coffee },
    { id: 'drinker', vi: 'Cho User', en: 'For Drinkers', icon: Coffee },
    { id: 'barista', vi: 'Cho Barista', en: 'For Baristas', icon: Flame },
    { id: 'cafe_owner', vi: 'Cho Quán F&B', en: 'For Cafés', icon: Store },
    { id: 'b2b_partner', vi: 'Cho B2B & Đại Lý', en: 'For B2B', icon: Building2 },
    ...(isAdmin ? [{ id: 'admin' as const, vi: 'Quản trị Xưởng', en: 'Admin Ops', icon: ShieldCheck }] : []),
  ];

  const headerCopy = ROLE_HEADER_COPY[role] ?? ROLE_HEADER_COPY.all;

  if (initialRole === 'admin' && !isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 sm:p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] mx-auto flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
              ROAR COFFEE® ADMIN HUB
            </p>
            <h1 className="text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Khu vực chỉ dành cho Quản trị viên', 'Administrator Access Only')}
            </h1>
            <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
              {t(
                'Các công cụ vận hành xưởng rang, Mini POS Showroom, đối soát tự động và danh mục toàn bộ trang hệ thống chỉ hiển thị với tài khoản Quản trị viên ROAR COFFEE®.',
                'Roastery operations, Showroom Mini POS, automation controls, and the full system sitemap are restricted to authorized ROAR COFFEE® administrators.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <Link
              to={localePath('/tien-ich')}
              className="px-4 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold"
            >
              {t('Về Trung tâm Tiện ích', 'Back to Tools Hub')}
            </Link>
            <Link
              to={localePath('/shop')}
              className="px-4 py-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold text-[#202020] dark:text-[#F1EFEA]"
            >
              {t('Về Cửa hàng', 'Back to Shop')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-3 sm:px-6 py-4 sm:py-7 space-y-5">
      <div className="rounded-2xl bg-[#003D25] text-[#F8F5EF] p-4 sm:p-5 border border-[#C6A667]/25 space-y-3.5 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#C6A667]">
                {t(headerCopy.badgeVi, headerCopy.badgeEn)}
              </span>
              <span className="text-[#F8F5EF]/30">·</span>
              <span className="text-[11px] font-semibold text-[#F8F5EF]/80">
                {visibleTools.length} {t('công cụ', 'tools')}
              </span>
            </div>
            <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-balance leading-snug">
              {t(headerCopy.titleVi, headerCopy.titleEn)}
            </h1>
            <p className="hidden sm:block text-xs text-[#F8F5EF]/75 leading-relaxed max-w-2xl">
              {t(headerCopy.descVi, headerCopy.descEn)}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full md:w-auto shrink-0">
            <div className="relative w-full md:w-72 shrink-0">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#F8F5EF]/55" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('Tìm công cụ: GS1, cỡ xay, chia tiền, cost ly...', 'Search: GS1, grind ruler, bill split, cost...')}
                className="w-full min-h-[38px] pl-9 pr-3.5 py-2 text-xs sm:text-sm rounded-xl bg-white/10 border border-white/18 text-white placeholder:text-[#F8F5EF]/55 focus:outline-none focus:border-[#C6A667] focus:bg-white/15 transition-colors"
              />
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => downloadSitemapExcel()}
                className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#C6A667] hover:bg-[#b59454] text-[#111111] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t(`Xuất Excel (${ROAR_SITEMAP_ROUTES.length} trang)`, `Export Excel (${ROAR_SITEMAP_ROUTES.length} pages)`)}</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar snap-x -mx-4 px-4 sm:mx-0 sm:px-0 pt-0.5">
          {roleTabs.map((tab) => {
            const Icon = tab.icon;
            const active = role === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectRole(tab.id)}
                className={`snap-start shrink-0 min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#C6A667] text-[#111111] shadow-xs'
                    : 'bg-white/10 text-[#F8F5EF] hover:bg-white/18'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t(tab.vi, tab.en)}
              </button>
            );
          })}
        </div>
      </div>

      {!search.trim() && (role === 'all' || role === 'drinker') && <TimeOfDayCoffeeAdvisor />}

      {pinnedTools.length > 0 && !search.trim() && (
        <section className="space-y-3 pb-6 border-b border-[#202020]/10 dark:border-white/10">
          <h2 className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
            <Pin className="w-3.5 h-3.5" />
            {t('Công cụ đã ghim của bạn', 'Your Pinned Tools')} ({pinnedTools.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {pinnedTools.map((tool) => (
              <div
                key={`pin-${tool.id}`}
                className="bg-[#00552B]/6 dark:bg-[#C6A667]/10 rounded-xl border border-[#00552B]/20 dark:border-[#C6A667]/25 p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={tool.adminOnly ? tool.to : localePath(tool.to)}
                    className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] leading-snug"
                  >
                    {t(tool.titleVi, tool.titleEn)}
                  </Link>
                  <button
                    type="button"
                    onClick={() => togglePin(tool.id)}
                    aria-label={t('Bỏ ghim', 'Unpin')}
                    className="p-1 text-[#00552B] dark:text-[#C6A667] hover:bg-black/5 rounded cursor-pointer shrink-0"
                  >
                    <PinOff className="w-3.5 h-3.5" />
                  </button>
                </div>
                <Link
                  to={tool.adminOnly ? tool.to : localePath(tool.to)}
                  className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1"
                >
                  {t('Mở ngay', 'Open')}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {visibleTools.length === 0 ? (
        <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-[#202020] dark:text-[#F1EFEA]">
            {t('Không tìm thấy công cụ phù hợp.', 'No matching tools found.')}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setRole('all');
            }}
            className="px-4 py-2 bg-[#00552B] text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            {t('Xem tất cả công cụ', 'Show All Tools')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleTools.map((tool) => {
            const isPinned = pinnedIds.includes(tool.id);
            const targetHref = tool.adminOnly ? tool.to : localePath(tool.to);
            return (
              <div
                key={tool.id}
                className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-5 flex flex-col justify-between gap-4 hover:border-[#00552B]/35 dark:hover:border-[#C6A667]/40 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55">
                    <span>{t(tool.categoryVi, tool.categoryEn)}</span>
                    <button
                      type="button"
                      onClick={() => togglePin(tool.id)}
                      title={isPinned ? t('Bỏ ghim', 'Unpin') : t('Ghim lên đầu', 'Pin to top')}
                      className={`p-1 rounded cursor-pointer transition-colors ${
                        isPinned
                          ? 'text-[#00552B] dark:text-[#C6A667]'
                          : 'text-[#202020]/40 dark:text-[#F1EFEA]/40 hover:text-[#202020] dark:hover:text-white'
                      }`}
                    >
                      {isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  <Link
                    to={targetHref}
                    className="block text-base font-bold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] leading-snug"
                  >
                    {t(tool.titleVi, tool.titleEn)}
                  </Link>

                  <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                    {t(tool.descVi, tool.descEn)}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#202020]/8 dark:border-white/10 flex items-center justify-between">
                  <Link
                    to={targetHref}
                    className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5 hover:underline"
                  >
                    {t('Mở công cụ', 'Launch Tool')}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
