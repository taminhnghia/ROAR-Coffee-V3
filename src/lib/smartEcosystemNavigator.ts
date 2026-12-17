export interface EcosystemDestination {
  id: string;
  path: string;
  category: 'new' | 'tool' | 'shop' | 'game' | 'business' | 'academy';
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  keywords: string[];
}

export interface GuidedWorkflowStep {
  stepTitleVi: string;
  stepTitleEn: string;
  actionLabelVi: string;
  actionLabelEn: string;
  path: string;
}

export interface SituationalPlaybook {
  id: string;
  promptVi: string;
  promptEn: string;
  summaryVi: string;
  summaryEn: string;
  triggers: string[];
  steps: GuidedWorkflowStep[];
}

export function normalizeVi(input: string): string {
  return (input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const ECOSYSTEM_DESTINATIONS: EcosystemDestination[] = [
  {
    id: 'live-pvp',
    path: '/pvp',
    category: 'new',
    titleVi: 'Đấu Trường Trực Tuyến 1v1 (Live PvP)',
    titleEn: 'Live 1v1 PvP Arena',
    descVi: 'Tạo phòng đấu Caro 15×15, Connect 4, Cờ Vua 6×6 & Coffee Quiz 1v1 theo thời gian thực với bạn bè.',
    descEn: 'Real-time 1v1 rooms for Caro 15x15, Connect 4, Tactical Mini-Chess 6x6 & Coffee Trivia.',
    keywords: ['pvp', '1v1', 'dau truc tiep', 'caro', 'co vua', 'connect 4', 'choi cung ban', 'thach dau', 'game online'],
  },
  {
    id: 'academy',
    path: '/academy',
    category: 'academy',
    titleVi: 'Học Viện Cà Phê & Chứng Chỉ Điện Tử ROAR',
    titleEn: 'ROAR Coffee Academy & Certificates',
    descVi: '4 lộ trình Home Brewer, Barista Pro, Artisan Roaster, Chủ Quán F&B có cấp Chứng Chỉ xác thực công khai.',
    descEn: '4 structured tracks with quizzes, live tool practice, and public verifiable electronic certificates.',
    keywords: ['hoc vien', 'academy', 'chung chi', 'khoa hoc', 'hoc pha che', 'hoc rang', 'barista', 'certificate'],
  },
  {
    id: 'verify-cert',
    path: '/verify-cert',
    category: 'academy',
    titleVi: 'Tra Cứu & Xác Thực Chứng Chỉ ROAR',
    titleEn: 'Verify ROAR Certificate',
    descVi: 'Kiểm tra tính hợp lệ của mã chứng chỉ ROAR-CERT-... công khai.',
    descEn: 'Publicly verify any ROAR-CERT-... electronic certificate code.',
    keywords: ['xac thuc', 'verify', 'tra cuu chung chi', 'roar-cert'],
  },
  {
    id: 'acoustic-lab',
    path: '/phan-tich-am-thanh',
    category: 'new',
    titleVi: 'Phòng Lab Âm Thanh Rang & Đánh Sữa (Acoustic Lab)',
    titleEn: 'Web Audio Acoustic Coffee Lab',
    descVi: 'Dùng Microphone phân tích phổ FFT: đếm tiếng nổ First Crack tính DTR% và đo dải tần "xé giấy" đánh sữa.',
    descEn: 'Microphone FFT analyzer for First Crack pop counting, DTR%, and microfoam pitch feedback.',
    keywords: ['am thanh', 'acoustic', 'first crack', 'dtr', 'danh sua', 'microfoam', 'microphone', 'fft', 'tieng no rang'],
  },
  {
    id: 'equipment-exchange',
    path: '/cho-thiet-bi-cu',
    category: 'new',
    titleVi: 'Chợ Thiết Bị Cũ Kiểm Định & Định Giá Khấu Hao',
    titleEn: 'Verified Coffee Equipment Exchange',
    descVi: 'Mua bán & ký gửi máy pha Espresso, máy xay, máy rang cũ đã kiểm định + công cụ định giá khấu hao tự động.',
    descEn: 'Buy/sell verified pre-owned espresso machines, grinders & roasters with depreciation calculator.',
    keywords: ['may pha cu', 'thiet bi cu', 'ban may pha', 'mua may pha', 'thanh ly quan', 'dinh gia may', 'grinder cu', 'ky gui'],
  },
  {
    id: 'roast-color-grind-lab',
    path: '/do-mau-hat-rang',
    category: 'new',
    titleVi: 'Đo Màu Hạt Rang Agtron & Độ Đồng Đều Cỡ Xay (µm)',
    titleEn: 'Agtron Roast Color & Grind Uniformity Lab',
    descVi: 'Phân tích quang học từ ảnh chụp hạt/bột cà phê: đo Agtron 25–95 và biểu đồ hạt mịn Fines / Boulders chuẩn micron.',
    descEn: 'White-balance calibrated Agtron roast color meter and micron grind uniformity histogram.',
    keywords: ['agtron', 'do mau hat rang', 'mau rang', 'co xay', 'fines', 'boulders', 'micron', 'uniformity', 'quang hoc'],
  },
  {
    id: 'cafe-explorer',
    path: '/ban-do-quan-roar',
    category: 'new',
    titleVi: 'Bản Đồ Quán Đối Tác ROAR & Hộ Chiếu Tích Mộc',
    titleEn: 'ROAR Partner Cafe Map & Explorer Passport',
    descVi: 'Tìm quán đối tác pha hạt ROAR gần bạn theo GPS, đóng mộc quầy đủ 4 quán nhận túi hạt 250g miễn phí.',
    descEn: 'GPS-sorted partner cafe directory with 4-stamp passport unlocking a free 250g bean voucher.',
    keywords: ['ban do quan', 'quan ca phe gan day', 'cafe explorer', 'ho chieu', 'tich moc', 'doi tac roar'],
  },
  {
    id: 'recipe-card-studio',
    path: '/tao-the-cong-thuc',
    category: 'new',
    titleVi: 'Tạo Thẻ Công Thức Visual 9:16 + QR Đồng Hồ Pha',
    titleEn: 'Brew Recipe Visual Card Studio 9:16 + QR',
    descVi: 'Xuất thẻ Infographic Story 9:16 kèm biểu đồ vị giác 5 trục và mã QR mở thẳng vào Đồng Hồ Pha Chế.',
    descEn: 'Export 9:16 & 1:1 brew recipe visual cards with 5-axis flavor radar and scannable Brew Timer QR.',
    keywords: ['the cong thuc', 'story', '9:16', 'infographic', 'chia se cong thuc', 'radar vi giac', 'qr pha che'],
  },
  {
    id: 'weather-brew',
    path: '/ca-phe-theo-thoi-tiet',
    category: 'new',
    titleVi: 'Cà Phê Theo Thời Tiết & Bù Trừ Độ Ẩm Máy Xay',
    titleEn: 'Weather-to-Brew & Humidity Dial-In',
    descVi: 'Đọc nhiệt độ & độ ẩm thời gian thực để bù trừ cỡ xay ngày mưa/khô và gợi ý món hợp thời tiết.',
    descEn: 'Live local weather & humidity grind compensation plus weather-matched coffee recipes.',
    keywords: ['thoi tiet', 'do am', 'troi mua', 'nang nong', 'bu tru co xay', 'weather', 'humidity'],
  },
  {
    id: 'voice-gift',
    path: '/qua-ca-nhan-hoa',
    category: 'new',
    titleVi: 'Thiệp Quà Tặng Giọng Nói QR Dán Túi Cà Phê',
    titleEn: 'Voice Greeting QR Gift Studio',
    descVi: 'Ghi âm lời chúc 30 giây, xuất tem dán QR gắn túi cà phê ROAR để người nhận quét nghe giọng thật.',
    descEn: 'Record a 30s voice greeting and generate a printable QR gift sticker for ROAR coffee bags.',
    keywords: ['qua tang', 'giong noi', 'voice gift', 'ghi am', 'loi chuc', 'qr qua tang', 'tang sep', 'sinh nhat'],
  },
  {
    id: 'live-support',
    path: '/support-chat',
    category: 'new',
    titleVi: 'Chat CSKH Trực Tiếp & Nhận Ưu Đãi 1 Chạm',
    titleEn: 'Live CSKH Support & In-Chat Offers',
    descVi: 'Trò chuyện thời gian thực với chuyên viên ROAR, nhận voucher và giỏ hàng gợi ý thanh toán 1 chạm.',
    descEn: 'Real-time support chat with ROAR specialists, 1-click vouchers, and curated cart offers.',
    keywords: ['cskh', 'ho tro', 'chat truc tiep', 'tu van', 'support', 'khieu nai', 'don hang'],
  },
  {
    id: 'brew-timer',
    path: '/dong-ho-pha-che',
    category: 'tool',
    titleVi: 'Đồng Hồ Pha Chế & Hướng Dẫn Rót (Brew Timer)',
    titleEn: 'Interactive Brew Timer',
    descVi: 'Bấm giờ blooming và các nhịp rót chuẩn cho Phin, V60, AeroPress, Espresso.',
    descEn: 'Step-by-step pour-over, Phin, and espresso extraction timer.',
    keywords: ['dong ho', 'brew timer', 'pha v60', 'pha phin', 'blooming', 'bam gio'],
  },
  {
    id: 'grind-studio',
    path: '/thuoc-co-xay-ty-le-pha',
    category: 'tool',
    titleVi: 'Thước Cỡ Xay & Tỉ Lệ Pha (Grind Studio)',
    titleEn: 'Grind Size & Brew Ratio Studio',
    descVi: 'Tra cứu cỡ xay micron chuẩn và chỉnh lỗi espresso chua/đắng.',
    descEn: 'Micron grind reference and espresso sour/bitter dial-in guide.',
    keywords: ['co xay', 'grind', 'espresso bi chua', 'espresso bi dang', 'chua', 'dang', 'ty le pha', 'micron'],
  },
  {
    id: 'roast-lab',
    path: '/phong-rang-ao',
    category: 'tool',
    titleVi: 'Phòng Rang Ảo (Virtual Roast Lab)',
    titleEn: 'Virtual Coffee Roast Lab',
    descVi: 'Mô phỏng đường cong nhiệt độ, RoR và phát triển hương vị hạt rang.',
    descEn: 'Simulate roast temperature curves, RoR, and flavor development.',
    keywords: ['rang', 'roast', 'phong rang ao', 'ror', 'profile rang'],
  },
  {
    id: 'cafe-calc',
    path: '/du-toan-quan-cafe',
    category: 'business',
    titleVi: 'Dự Toán Đầu Tư & Điểm Hòa Vốn Quán Cafe',
    titleEn: 'Cafe Startup & Break-Even Calculator',
    descVi: 'Tính chi phí mở quán theo diện tích m², định phí, số ly hòa vốn mỗi ngày và thời gian hoàn vốn.',
    descEn: 'Calculate cafe setup CAPEX, fixed costs, daily break-even cups, and payback period.',
    keywords: ['mo quan', 'du toan', 'hoa von', 'bep', 'chi phi mo quan', '30m2', '50m2', 'loi nhuan'],
  },
  {
    id: 'menu-cost',
    path: '/tinh-gia-cost-menu',
    category: 'business',
    titleVi: 'Tính Giá Vốn COGS & Định Giá Menu Quán',
    titleEn: 'Menu Cost & COGS Pricing Engine',
    descVi: 'Tính chi tiết giá vốn từng món đồ uống (ly, sữa, đá, hạt) để giữ COGS dưới 30%.',
    descEn: 'Compute per-drink recipe cost to keep cafe COGS below 30%.',
    keywords: ['gia von', 'cogs', 'cost menu', 'dinh gia mon', 'lai gop'],
  },
  {
    id: 'b2b-wholesale',
    path: '/b2b-gia-si',
    category: 'business',
    titleVi: 'Nguồn Hạt Rang Sỉ B2B & Gia Công OEM',
    titleEn: 'B2B Wholesale Beans & OEM Roasting',
    descVi: 'Bảng giá sỉ trực tiếp từ xưởng rang ROAR cho quán cà phê, văn phòng, khách sạn.',
    descEn: 'Direct roastery wholesale pricing and private-label roasting for cafes and offices.',
    keywords: ['gia si', 'b2b', 'nhap si', 'oem', 'rang gia cong', 'quan cafe', 'van phong'],
  },
  {
    id: 'roar-erp',
    path: '/erp',
    category: 'business',
    titleVi: 'ROAR ERP — Quản Trị Vận Hành Xưởng & Chuỗi F&B',
    titleEn: 'ROAR ERP — Enterprise F&B Suite',
    descVi: 'Hệ thống kế toán, kho FEFO, sản xuất rang xay, POS, CRM và báo cáo 360°.',
    descEn: 'Full accounting, FEFO warehouse, production, POS, CRM, and 360° analytics.',
    keywords: ['erp', 'quan tri', 'kho', 'ke toan', 'pos', 'ban hang', 'crm'],
  },
  {
    id: 'shop',
    path: '/cua-hang',
    category: 'shop',
    titleVi: 'Cửa Hàng Hạt Rang Mộc, Phin & Quà Tặng ROAR',
    titleEn: 'ROAR Coffee Shop & Gift Sets',
    descVi: 'Khám phá hạt Fine Robusta, Arabica Cầu Đất, cà phê phin giấy và hộp quà doanh nghiệp.',
    descEn: 'Explore Fine Robusta, Cau Dat Arabica, drip bags, and luxury gift boxes.',
    keywords: ['mua ca phe', 'cua hang', 'shop', 'qua tang', 'tang sep', '500k', 'arabica', 'robusta', 'phin giay'],
  },
  {
    id: 'taste-quiz',
    path: '/trac-nghiem-gu-ca-phe',
    category: 'tool',
    titleVi: 'Trắc Nghiệm Tìm Gu Cà Phê & Linh Vật ROAR',
    titleEn: 'Coffee Taste & Personality Quiz',
    descVi: 'Tìm dòng hạt hợp khẩu vị trong 45 giây theo thói quen uống, mức caffeine và phong cách sống.',
    descEn: 'Find your ideal coffee profile in 45 seconds based on palate and caffeine preference.',
    keywords: ['gu ca phe', 'chon hat', 'giam can', 'it caffeine', 'khong say', 'trac nghiem', 'linh vat'],
  },
  {
    id: 'games-hub',
    path: '/tro-choi',
    category: 'game',
    titleVi: 'Trung Tâm 140+ Mini-Games Săn Điểm ROAR',
    titleEn: '140+ Solo Mini-Games Hub',
    descVi: 'Giải trí nhanh cùng hơn 140 trò chơi cổ điển & sáng tạo, tích điểm đổi voucher cà phê.',
    descEn: 'Play 140+ casual & arcade mini-games to earn redeemable ROAR coffee rewards.',
    keywords: ['game', 'tro choi', 'giai tri', 'san diem', 'voucher'],
  },
  {
    id: 'caffeine-calc',
    path: '/tinh-caffeine-an-toan',
    category: 'tool',
    titleVi: 'Máy Tính Lượng Caffeine & Giấc Ngủ An Toàn',
    titleEn: 'Safe Caffeine & Sleep Calculator',
    descVi: 'Ước tính thời gian bán hủy caffeine theo cân nặng để uống tỉnh táo, giảm cân mà không mất ngủ.',
    descEn: 'Estimate caffeine half-life for alertness and fitness without disrupting sleep.',
    keywords: ['caffeine', 'giam can', 'mat ngu', 'tap gym', 'suc khoe', 'calo'],
  },
  {
    id: 'tasting-lab',
    path: '/cham-diem-ly-ca-phe',
    category: 'tool',
    titleVi: 'Nhật Ký Cupping & Chấm Điểm Ly Cà Phê',
    titleEn: 'Coffee Tasting & Cupping Lab',
    descVi: 'Ghi nhận vòng tròn hương vị và chấm điểm cảm quan chuẩn SCA.',
    descEn: 'Log flavor wheel notes and SCA sensory cupping scores.',
    keywords: ['cupping', 'cham diem', 'huong vi', 'tasting', 'sca'],
  },
  {
    id: 'origins',
    path: '/kham-pha-nguon-goc',
    category: 'academy',
    titleVi: 'Bản Đồ Vùng Nguyên Liệu Cà Phê Việt Nam',
    titleEn: 'Vietnam Coffee Origins Map',
    descVi: 'Khám phá Cầu Đất, Đắk Lắk, Gia Lai, Sơn La cùng độ cao và phương pháp sơ chế.',
    descEn: 'Explore Cau Dat, Dak Lak, Gia Lai, and Son La elevations and processing methods.',
    keywords: ['vung trong', 'nguon goc', 'cau dat', 'dak lak', 'son la', 'ban do'],
  },
];

export const SITUATIONAL_PLAYBOOKS: SituationalPlaybook[] = [
  {
    id: 'open-cafe',
    promptVi: 'Mở quán cà phê 30m² – 50m² tối ưu vốn & hòa vốn nhanh',
    promptEn: 'Open a 30–50m² cafe with optimal CAPEX & fast break-even',
    summaryVi: 'Lộ trình 3 bước thực chiến từ tính điểm hòa vốn, tối ưu tiền máy pha đến chốt nguồn hạt sỉ.',
    summaryEn: '3-step execution workflow from break-even modeling to verified equipment and wholesale beans.',
    triggers: ['mo quan', '30m2', '50m2', 'khoi nghiep', 'kinh doanh quan', 'chu quan', 'von mo quan'],
    steps: [
      {
        stepTitleVi: 'Bước 1: Chạy bảng Dự toán CAPEX & số ly hòa vốn/ngày',
        stepTitleEn: 'Step 1: Model CAPEX & daily break-even cups',
        actionLabelVi: 'Mở Dự Toán Quán',
        actionLabelEn: 'Open Cafe Calculator',
        path: '/du-toan-quan-cafe',
      },
      {
        stepTitleVi: 'Bước 2: Tiết kiệm 35% chi phí máy bằng Thiết Bị Cũ Kiểm Định',
        stepTitleEn: 'Step 2: Save 35% CAPEX with Verified Pre-Owned Gear',
        actionLabelVi: 'Xem Chợ Thiết Bị Cũ',
        actionLabelEn: 'Browse Equipment Exchange',
        path: '/cho-thiet-bi-cu',
      },
      {
        stepTitleVi: 'Bước 3: Học quản trị COGS < 30% & đăng ký hạt sỉ B2B',
        stepTitleEn: 'Step 3: Master COGS < 30% & apply for B2B wholesale beans',
        actionLabelVi: 'Xem Chính Sách B2B',
        actionLabelEn: 'Open B2B Wholesale',
        path: '/b2b-gia-si',
      },
    ],
  },
  {
    id: 'fix-sour-espresso',
    promptVi: 'Pha Espresso bị chua gắt, chảy quá nhanh hoặc bọt sữa bị rỗ',
    promptEn: 'Fix sour, fast-pulling Espresso or bubbly milk foam',
    summaryVi: 'Chẩn đoán cỡ xay mịn hơn, luyện tai đánh sữa Microfoam bằng Micro và lấy chứng chỉ Barista.',
    summaryEn: 'Dial grind finer, verify steam wand pitch via Acoustic Lab, and complete Barista Pro lessons.',
    triggers: ['espresso', 'chua', 'bi chua', 'dang', 'bi dang', 'chaneling', 'bot sua', 'danh sua', 'latte art', 'pha loi'],
    steps: [
      {
        stepTitleVi: 'Bước 1: Chỉnh cỡ xay chuẩn 18g→36g trong 27 giây',
        stepTitleEn: 'Step 1: Dial 18g→36g in 27s with Grind Studio',
        actionLabelVi: 'Mở Thước Cỡ Xay',
        actionLabelEn: 'Open Grind Studio',
        path: '/thuoc-co-xay-ty-le-pha',
      },
      {
        stepTitleVi: 'Bước 2: Đo âm thanh "xé giấy" đánh sữa bằng Microphone',
        stepTitleEn: 'Step 2: Measure microfoam pitch live in Acoustic Lab',
        actionLabelVi: 'Mở Acoustic Lab',
        actionLabelEn: 'Launch Acoustic Lab',
        path: '/phan-tich-am-thanh',
      },
      {
        stepTitleVi: 'Bước 3: Hoàn thành lộ trình Barista Pro nhận Chứng Chỉ',
        stepTitleEn: 'Step 3: Complete Barista Pro track for Certificate',
        actionLabelVi: 'Học Barista Pro',
        actionLabelEn: 'Open Academy',
        path: '/academy',
      },
    ],
  },
  {
    id: 'weight-loss-healthy',
    promptVi: 'Uống cà phê giảm cân, tập gym tỉnh táo mà không mất ngủ',
    promptEn: 'Drink coffee for weight loss & workouts without ruining sleep',
    summaryVi: 'Tính khung giờ cắt caffeine an toàn, chọn hạt rang mộc không tẩm bơ và bấm giờ pha Cold Brew/Pour-over.',
    summaryEn: 'Calculate your caffeine cutoff window, pick clean unflavored beans, and brew crisp black coffee.',
    triggers: ['giam can', 'tap gym', 'healthy', 'eat clean', 'mat ngu', 'caffeine', 'khong duong', 'calo'],
    steps: [
      {
        stepTitleVi: 'Bước 1: Tính liều Caffeine & giờ uống cuối trong ngày',
        stepTitleEn: 'Step 1: Calculate safe caffeine dose & sleep cutoff',
        actionLabelVi: 'Tính Caffeine An Toàn',
        actionLabelEn: 'Caffeine Calculator',
        path: '/tinh-caffeine-an-toan',
      },
      {
        stepTitleVi: 'Bước 2: Chọn dòng Arabica rang sáng/vừa không đường, ít đắng',
        stepTitleEn: 'Step 2: Match light/medium clean Arabica beans',
        actionLabelVi: 'Trắc Nghiệm Gu Cà Phê',
        actionLabelEn: 'Take Taste Quiz',
        path: '/trac-nghiem-gu-ca-phe',
      },
      {
        stepTitleVi: 'Bước 3: Pha đen sạch vị theo nhịp trên Brew Timer',
        stepTitleEn: 'Step 3: Brew clean black coffee with Brew Timer',
        actionLabelVi: 'Mở Brew Timer',
        actionLabelEn: 'Open Brew Timer',
        path: '/dong-ho-pha-che',
      },
    ],
  },
  {
    id: 'play-friends-pvp',
    promptVi: 'Chơi cờ Caro, Cờ Vua hoặc Đố vui cà phê trực tiếp với bạn bè',
    promptEn: 'Play live Caro, Mini-Chess, or Coffee Quiz with friends',
    summaryVi: 'Tạo phòng PvP 1v1 lấy link mời trực tiếp trong 3 giây — hoàn toàn đồng bộ thời gian thực.',
    summaryEn: 'Create a real-time 1v1 PvP room and share an invite link in 3 seconds.',
    triggers: ['choi co', 'choi voi ban', 'pvp', '1v1', 'caro', 'co vua', 'thach dau', 'game hai nguoi', 'giai tri'],
    steps: [
      {
        stepTitleVi: 'Bước 1: Tạo phòng Đấu Trường 1v1 & sao chép link mời',
        stepTitleEn: 'Step 1: Create a 1v1 Arena room & copy invite link',
        actionLabelVi: 'Vào Đấu Trường 1v1',
        actionLabelEn: 'Enter 1v1 Arena',
        path: '/pvp',
      },
      {
        stepTitleVi: 'Bước 2: Khám phá thêm 140+ Mini-Games tích điểm đổi quà',
        stepTitleEn: 'Step 2: Explore 140+ Solo Mini-Games for loyalty points',
        actionLabelVi: 'Mở Kho 140+ Games',
        actionLabelEn: 'Open Games Hub',
        path: '/tro-choi',
      },
      {
        stepTitleVi: 'Bước 3: Đổi điểm thưởng khi đặt hạt rang tươi ROAR',
        stepTitleEn: 'Step 3: Redeem earned points on fresh ROAR beans',
        actionLabelVi: 'Xem Cửa Hàng',
        actionLabelEn: 'Visit Shop',
        path: '/cua-hang',
      },
    ],
  },
  {
    id: 'corporate-gift',
    promptVi: 'Tặng quà cà phê cho sếp, đối tác ngân sách 300k – 1 triệu',
    promptEn: 'Coffee gifts for executives or clients (300k – 1M VND)',
    summaryVi: 'Chọn hộp quà cao cấp, chat trực tiếp CSKH lấy giỏ hàng kèm voucher và in thiệp doanh nghiệp.',
    summaryEn: 'Pick curated gift boxes and message live CSKH for custom bundles & 1-click checkout.',
    triggers: ['qua tang', 'tang sep', 'doi tac', '500k', 'hop qua', 'doanh nghiep', 'bieu tang', 'gift'],
    steps: [
      {
        stepTitleVi: 'Bước 1: Xem các set hộp quà rang mộc & phin giấy cao cấp',
        stepTitleEn: 'Step 1: Browse specialty coffee & drip-bag gift sets',
        actionLabelVi: 'Xem Cửa Hàng Quà Tặng',
        actionLabelEn: 'Browse Gift Sets',
        path: '/cua-hang',
      },
      {
        stepTitleVi: 'Bước 2: Chat CSKH trực tiếp để lên giỏ hàng & nhận mã giảm giá',
        stepTitleEn: 'Step 2: Live chat CSKH for tailored cart offer & voucher',
        actionLabelVi: 'Chat CSKH Trực Tiếp',
        actionLabelEn: 'Open Live Support',
        path: '/support-chat',
      },
      {
        stepTitleVi: 'Bước 3: Đặt số lượng doanh nghiệp nhận chiết khấu B2B',
        stepTitleEn: 'Step 3: Bulk corporate gift pricing via B2B',
        actionLabelVi: 'Xem Chính Sách B2B',
        actionLabelEn: 'B2B Corporate Gifts',
        path: '/b2b-gia-si',
      },
    ],
  },
  {
    id: 'sell-used-machine',
    promptVi: 'Định giá & sang nhượng máy pha Espresso / máy xay cũ',
    promptEn: 'Value and sell or buy a used Espresso machine / grinder',
    summaryVi: 'Tính giá khấu hao tự động trong 10 giây, đăng tin ký gửi có kỹ thuật viên ROAR kiểm định áp suất.',
    summaryEn: 'Calculate instant depreciation value and post a technician-verified consignment listing.',
    triggers: ['ban may', 'thanh ly', 'may cu', 'sang nhuong', 'ky gui', 'dinh gia', 'mua may cu', 'thiet bi'],
    steps: [
      {
        stepTitleVi: 'Bước 1: Dùng Máy Tính Định Giá Khấu Hao để biết giá bán hợp lý',
        stepTitleEn: 'Step 1: Run the Depreciation Valuation Calculator',
        actionLabelVi: 'Định Giá Máy Ngay',
        actionLabelEn: 'Open Valuation Tool',
        path: '/cho-thiet-bi-cu',
      },
      {
        stepTitleVi: 'Bước 2: Đăng tin ký gửi hoặc đặt lịch test máy đã kiểm định',
        stepTitleEn: 'Step 2: Post consignment or book verified inspection',
        actionLabelVi: 'Xem Chợ Thiết Bị',
        actionLabelEn: 'Browse Listings',
        path: '/cho-thiet-bi-cu',
      },
      {
        stepTitleVi: 'Bước 3: Liên hệ kỹ thuật viên qua CSKH Live để thẩm định tận nơi',
        stepTitleEn: 'Step 3: Connect with ROAR technicians via Live Chat',
        actionLabelVi: 'Chat Với CSKH',
        actionLabelEn: 'Message Support',
        path: '/support-chat',
      },
    ],
  },
  {
    id: 'roasting-mastery',
    promptVi: 'Rang cà phê tại nhà / xưởng nhỏ: bắt First Crack & kiểm soát DTR%',
    promptEn: 'Roast coffee at home or micro-roastery: track First Crack & DTR%',
    summaryVi: 'Mô phỏng trước đường cong rang, dùng Microphone đo First Crack thực tế và lấy chứng chỉ Artisan Roaster.',
    summaryEn: 'Simulate curves first, measure live First Crack via microphone FFT, and earn your Roaster certificate.',
    triggers: ['rang ca phe', 'first crack', 'dtr', 'roaster', 'me rang', 'tho rang', 'xuong rang'],
    steps: [
      {
        stepTitleVi: 'Bước 1: Luyện điều khiển lửa & đường cong RoR trên Phòng Rang Ảo',
        stepTitleEn: 'Step 1: Practice heat & RoR curves in Virtual Roast Lab',
        actionLabelVi: 'Mở Phòng Rang Ảo',
        actionLabelEn: 'Virtual Roast Lab',
        path: '/phong-rang-ao',
      },
      {
        stepTitleVi: 'Bước 2: Bật Microphone đếm First Crack & tính DTR% tự động',
        stepTitleEn: 'Step 2: Track real First Crack pops & DTR% via Mic',
        actionLabelVi: 'Mở Acoustic Lab',
        actionLabelEn: 'Open Acoustic Lab',
        path: '/phan-tich-am-thanh',
      },
      {
        stepTitleVi: 'Bước 3: Hoàn tất khóa Artisan Roaster nhận Chứng Chỉ Điện Tử',
        stepTitleEn: 'Step 3: Earn Artisan Roaster Electronic Certificate',
        actionLabelVi: 'Vào Học Viện ROAR',
        actionLabelEn: 'ROAR Academy',
        path: '/academy',
      },
    ],
  },
];

export function searchEcosystem(rawQuery: string): {
  matchedPlaybook: SituationalPlaybook | null;
  destinations: EcosystemDestination[];
} {
  const q = normalizeVi(rawQuery);
  if (!q) {
    return {
      matchedPlaybook: null,
      destinations: ECOSYSTEM_DESTINATIONS.slice(0, 8),
    };
  }
  const tokens = q.split(' ').filter((t) => t.length >= 2);

  // Score playbooks
  let bestPlaybook: SituationalPlaybook | null = null;
  let bestPlaybookScore = 0;
  for (const pb of SITUATIONAL_PLAYBOOKS) {
    let score = 0;
    const hay = normalizeVi(`${pb.promptVi} ${pb.promptEn} ${pb.triggers.join(' ')}`);
    for (const trig of pb.triggers) {
      if (q.includes(trig)) score += 6;
    }
    for (const tk of tokens) {
      if (hay.includes(tk)) score += 2;
    }
    if (score > bestPlaybookScore) {
      bestPlaybookScore = score;
      bestPlaybook = pb;
    }
  }

  // Score destinations
  const scored = ECOSYSTEM_DESTINATIONS.map((dest) => {
    let score = 0;
    const hay = normalizeVi(`${dest.titleVi} ${dest.titleEn} ${dest.descVi} ${dest.keywords.join(' ')}`);
    for (const kw of dest.keywords) {
      if (q.includes(kw)) score += 5;
    }
    for (const tk of tokens) {
      if (hay.includes(tk)) score += 2;
    }
    return { dest, score };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.dest);

  return {
    matchedPlaybook: bestPlaybookScore >= 4 ? bestPlaybook : null,
    destinations: scored.length > 0 ? scored.slice(0, 9) : ECOSYSTEM_DESTINATIONS.slice(0, 6),
  };
}
