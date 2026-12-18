import type Database from 'better-sqlite3';

export interface SiteRouteDirectoryEntry {
  to: string;
  labelVi: string;
  labelEn: string;
  category: string;
  summaryVi: string;
  keywords: string[];
}

export const ROAR_SITE_DIRECTORY: SiteRouteDirectoryEntry[] = [
  // Storefront & Categories
  {
    to: '/shop',
    labelVi: 'Cửa hàng ROAR COFFEE (Toàn bộ sản phẩm)',
    labelEn: 'ROAR COFFEE Shop (All Products)',
    category: 'Mua sắm',
    summaryVi: 'Tất cả 8 danh mục chính hãng ROAR COFFEE®: Rang xay, Hạt rang kg, Phin giấy, Nhân xanh, Hòa tan, Hạt & Cacao, Tiêu Tây Nguyên, Quà tặng & Voucher.',
    keywords: ['shop', 'cửa hàng', 'mua', 'sản phẩm', 'danh mục', 'menu', 'giá'],
  },
  {
    to: '/coffee/roasted-beans',
    labelVi: 'Cà phê Hạt rang (Bảng giá sỉ 5 mức kg)',
    labelEn: 'Roasted Coffee Beans (5-tier kg Pricing)',
    category: 'Mua sắm',
    summaryVi: '6 mã Cà phê Hạt rang S18 (Robusta, Robusta Honey, Robusta CBU, Arabica Cầu Đất, Arabica CBU, Culi S18) với bảng giá tự động 5 mức: 1kg, 5-19kg, 20-49kg, 50-99kg, Sỉ ≥100kg.',
    keywords: ['hạt rang', 'kg', 'sỉ', 's18', 'robusta', 'arabica', 'culi', 'báo giá', 'wholesale', 'roasted beans'],
  },
  {
    to: '/coffee/ca-phe-phin-giay',
    labelVi: 'Cà phê Phin giấy (Drip Bag)',
    labelEn: 'Drip Bag Coffee',
    category: 'Mua sắm',
    summaryVi: 'Cà phê phin giấy tiện lợi 10g/phin bọc kín riêng (Đậm Vị, Gu Việt, Vị Thanh) — Hộp 10 phin dùng thử hoặc Túi zip 30 phin tiết kiệm.',
    keywords: ['phin giấy', 'drip', 'drip bag', 'túi lọc', 'du lịch', 'văn phòng'],
  },
  {
    to: '/coffee/green-beans',
    labelVi: 'Ma trận 27 mã Cà phê Nhân xanh B2B',
    labelEn: '27 B2B Green Coffee Bean SKUs',
    category: 'B2B & Xuất khẩu',
    summaryVi: '27 mã Nhân xanh chuẩn xuất khẩu (Robusta / Arabica / Culi × Sàng S14 / S16 / S18 × Natural / Honey / CBU Washed) có COA, độ ẩm, tỷ trọng, nhận báo giá sỉ & xuất khẩu.',
    keywords: ['nhân xanh', 'green bean', 's14', 's16', 's18', 'natural', 'honey', 'cbu', 'washed', 'coa', 'xuất khẩu'],
  },
  {
    to: '/coffee/hat-do-an-nhe-cacao',
    labelVi: 'Hạt dinh dưỡng, Đồ ăn nhẹ & Bột Cacao',
    labelEn: 'Nuts, Snacks & Pure Cacao',
    category: 'Mua sắm',
    summaryVi: '22 mã hạt dinh dưỡng & đồ ăn nhẹ Tây Nguyên / nhập khẩu (Hạt điều rang muối vỏ lụa, Mắc ca Đắk Lắk, Hạnh nhân, Óc chó vàng/đỏ, Hạt dẻ cười, Bí xanh, Granola, Xoài sấy, Nho khô, Bột Cacao nguyên chất Eat-Clean).',
    keywords: ['hạt', 'điều', 'mắc ca', 'macca', 'hạnh nhân', 'óc chó', 'dẻ cười', 'granola', 'xoài', 'cacao', 'ca cao', 'snack', 'eat clean'],
  },
  {
    to: '/shop?category=instant',
    labelVi: 'Cà phê Hòa tan (3in1, Muối, Silver/Gold)',
    labelEn: 'Instant Coffee Collection',
    category: 'Mua sắm',
    summaryVi: 'Cà phê hòa tan ROAR tiện lợi: 3in1 Hộp & Túi 45 gói, Cà phê Muối hòa tan, dòng Silver & Gold đậm đà.',
    keywords: ['hòa tan', 'instant', '3in1', 'cà phê muối', 'silver', 'gold'],
  },
  {
    to: '/shop?category=pepper',
    labelVi: 'Tiêu Tây Nguyên ROAR',
    labelEn: 'Central Highlands Pepper',
    category: 'Mua sắm',
    summaryVi: 'Tiêu đen xay, Tiêu sọ trắng, Hũ tiêu đen & tiêu trắng có cối xay thủy tinh cao cấp từ vùng trồng Tây Nguyên.',
    keywords: ['tiêu', 'pepper', 'tiêu đen', 'tiêu trắng', 'tiêu sọ', 'gia vị'],
  },
  {
    to: '/shop?category=gift_voucher',
    labelVi: 'Quà tặng, Merchandise & Voucher ROAR',
    labelEn: 'Gifts, Merch & Vouchers',
    category: 'Quà tặng',
    summaryVi: 'Phin nhôm/inox ROAR, Ly sứ, Bình giữ nhiệt, Túi tote, Nón, Dù ROAR chính hãng và các bộ quà tặng cao cấp.',
    keywords: ['quà tặng', 'merch', 'ly sứ', 'bình giữ nhiệt', 'phin', 'túi vải', 'nón', 'dù'],
  },

  // Brand, Personalities, Origins, Knowledge
  {
    to: '/personalities',
    labelVi: '8 Cá tính Thương hiệu (8 Linh thú ROAR)',
    labelEn: '8 Brand Personalities',
    category: 'Thương hiệu',
    summaryVi: 'Khám phá 8 linh thú đại diện 8 gu cà phê: Hổ (Tiger), Sư Tử (Lion), Cáo (Fox), Đại Bàng (Eagle), Cú Mèo (Owl), Sói (Wolf), Báo Đen (Black Panther Signature Reserve) và Rồng (Dragon Việt Nam).',
    keywords: ['cá tính', 'linh thú', 'hổ', 'sư tử', 'cáo', 'đại bàng', 'cú', 'sói', 'báo đen', 'rồng', 'tiger', 'lion', 'fox', 'eagle', 'owl', 'wolf', 'panther', 'dragon'],
  },
  {
    to: '/regions',
    labelVi: 'Bản đồ Vùng trồng Tây Nguyên',
    labelEn: 'Vietnam Coffee Growing Regions',
    category: 'Thương hiệu',
    summaryVi: 'Vùng nguyên liệu chính gốc: Cầu Đất (Đà Lạt 1.500m+ Arabica), Buôn Ma Thuột / Đắk Lắk (Fine Robusta), Gia Lai, Kon Tum, Lâm Đồng.',
    keywords: ['vùng trồng', 'cầu đất', 'đà lạt', 'đắk lắk', 'buôn ma thuột', 'gia lai', 'kon tum', 'tây nguyên', 'nguồn gốc', 'origin'],
  },
  {
    to: '/farm-to-cup',
    labelVi: 'Hành trình Farm-to-Cup 8 bước',
    labelEn: '8-Step Farm-to-Cup Journey',
    category: 'Thương hiệu',
    summaryVi: 'Quy trình minh bạch 8 bước từ thu hoạch trái chín, sơ chế Natural/Honey/Washed, bảo quản nhân xanh, rang mẻ nhỏ đến tách cà phê chuẩn vị.',
    keywords: ['farm to cup', 'quy trình', 'nông trại', 'truy xuất', 'minh bạch', 'sơ chế'],
  },
  {
    to: '/about',
    labelVi: 'Về ROAR COFFEE®',
    labelEn: 'About ROAR COFFEE®',
    category: 'Thương hiệu',
    summaryVi: 'Câu chuyện thương hiệu, sứ mệnh nâng tầm hạt cà phê Việt Nam, tiêu chuẩn xưởng rang và hệ sinh thái ROAR COFFEE®.',
    keywords: ['giới thiệu', 'về chúng tôi', 'about', 'thương hiệu', 'câu chuyện', 'roar coffee là gì'],
  },
  {
    to: '/brewing-handbook',
    labelVi: 'Cẩm nang Pha chế (50 bài chuyên sâu)',
    labelEn: 'Brewing Handbook (50 Guides)',
    category: 'Kiến thức & Pha chế',
    summaryVi: '50 bài hướng dẫn chi tiết tỉ lệ, nhiệt độ, cỡ xay, mẹo barista cho Pha Phin, Espresso, Pour-Over V60, Cold Brew, Phin giấy, Moka Pot, AeroPress, Cà phê muối/trứng & Cacao.',
    keywords: ['cẩm nang', 'pha chế', 'cách pha', 'phin', 'v60', 'espresso', 'cold brew', 'aeropress', 'moka', 'tỉ lệ', 'nhiệt độ', 'brew'],
  },
  {
    to: '/journal',
    labelVi: 'Tạp chí ROAR Journal',
    labelEn: 'ROAR Coffee Journal',
    category: 'Kiến thức & Pha chế',
    summaryVi: 'Các bài viết chuyên sâu về kỹ thuật rang, hóa học nước pha, cỡ xay, sơ chế kỵ khí, thị trường cà phê, dinh dưỡng hạt & cacao.',
    keywords: ['journal', 'tạp chí', 'bài viết', 'blog', 'kiến thức', 'đọc'],
  },

  // Games, Loyalty & Promotions
  {
    to: '/play',
    labelVi: 'Sảnh Game ROAR Play & Win (133+ Mini-Game)',
    labelEn: 'ROAR Play & Win (133+ Mini-Games)',
    category: 'Game & Ưu đãi',
    summaryVi: '133+ Mini-Game chơi miễn phí săn điểm ROAR, thẻ quà tặng, cà phê và voucher giảm giá (-10%, -25K, Freeship) kèm bảng xếp hạng tuần & đấu trường PvP (/pvp).',
    keywords: ['game', 'chơi game', 'mini game', 'play', 'săn mã', 'bảng xếp hạng', 'pvp', 'cube', 'đấu trường'],
  },
  {
    to: '/promotions',
    labelVi: 'Khuyến mãi & Mã Voucher',
    labelEn: 'Promotions & Vouchers',
    category: 'Game & Ưu đãi',
    summaryVi: 'Tổng hợp toàn bộ mã giảm giá, Freeship, ưu đãi thành viên, combo tiết kiệm -15% và chương trình tích điểm ROAR Loyalty.',
    keywords: ['voucher', 'khuyến mãi', 'mã giảm giá', 'ưu đãi', 'freeship', 'combo', 'tích điểm', 'loyalty'],
  },
  {
    to: '/orders/track',
    labelVi: 'Tra cứu Đơn hàng',
    labelEn: 'Track Order',
    category: 'Khách hàng',
    summaryVi: 'Tra cứu trạng thái vận đơn và tiến độ giao hàng theo Mã đơn, Số điện thoại hoặc Email.',
    keywords: ['tra cứu', 'đơn hàng', 'track', 'vận đơn', 'giao tới đâu'],
  },

  // Interactive Labs, AI & Personalization Tools
  {
    to: '/tools',
    labelVi: 'Trung tâm Tiện ích & Công cụ ROAR (Tools Hub)',
    labelEn: 'ROAR Tools Hub',
    category: 'Công cụ & Lab',
    summaryVi: 'Toàn bộ bộ công cụ phân loại theo vai trò: Người thưởng thức (/cho-user), Barista (/cho-barista), Chủ quán (/cho-quan), Đối tác B2B (/cho-b2b).',
    keywords: ['công cụ', 'tiện ích', 'tools', 'hub', 'app'],
  },
  {
    to: '/ai-barista-lens',
    labelVi: 'ROAR AI Barista Lens (Soi hạt & Crema)',
    labelEn: 'AI Barista Lens',
    category: 'Công cụ & Lab',
    summaryVi: 'Tải ảnh hạt rang, bột xay hoặc lớp crema Espresso để AI phân tích mức rang Agtron, độ đồng đều cỡ xay và gợi ý chỉnh chiết xuất.',
    keywords: ['barista lens', 'soi hạt', 'agtron', 'crema', 'phân tích ảnh', 'camera'],
  },
  {
    to: '/dong-ho-pha-che',
    labelVi: 'Đồng hồ Pha chế Hướng dẫn Giọng nói',
    labelEn: 'Guided Coffee Brew Timer',
    category: 'Công cụ & Lab',
    summaryVi: 'Đồng hồ đếm thời gian & rót nước từng bước cho Phin, V60, Espresso, Cold Brew kèm chuông báo và giọng đọc hướng dẫn.',
    keywords: ['đồng hồ', 'timer', 'bấm giờ', 'rót nước'],
  },
  {
    to: '/so-sanh-ca-phe',
    labelVi: 'Ma trận So sánh Cà phê & Giá vốn ly',
    labelEn: 'Coffee Compare Matrix',
    category: 'Công cụ & Lab',
    summaryVi: 'So sánh tối đa 3 sản phẩm trên biểu đồ Radar 5 trục hương vị (Đậm, Đắng, Chua thanh, Hương thơm, Hậu ngọt) & tính giá vốn từng ly.',
    keywords: ['so sánh', 'compare', 'radar', 'giá vốn ly', 'cost'],
  },
  {
    to: '/3d-studio',
    labelVi: '3D Packaging Studio (In logo lên bao bì 360°)',
    labelEn: '3D Packaging Studio',
    category: 'Quà tặng & B2B',
    summaryVi: 'Thử ép kim logo doanh nghiệp trực tiếp lên hộp quà / túi cà phê 3D xoay 360° và tải ảnh mockup PNG chất lượng cao.',
    keywords: ['3d', 'studio', 'bao bì', 'mockup', 'in logo', 'ép kim'],
  },
  {
    to: '/qua-tang-doanh-nghiep',
    labelVi: 'Quà tặng Doanh nghiệp & Báo giá nhanh',
    labelEn: 'Corporate Gifting & Instant Quote',
    category: 'Quà tặng & B2B',
    summaryVi: 'Thiết kế hộp quà Tết / sự kiện doanh nghiệp, chiết khấu bậc thang đến 22% (từ 10 đến 10.000 hộp), in logo và xuất báo giá VAT ngay.',
    keywords: ['quà doanh nghiệp', 'quà tết', 'corporate gift', 'báo giá hộp quà', 'doanh nghiệp'],
  },
  {
    to: '/the-qua-tang',
    labelVi: 'Thẻ Quà Tặng Điện Tử ROAR e-Gift Card',
    labelEn: 'ROAR Digital e-Gift Card',
    category: 'Quà tặng',
    summaryVi: 'Phát hành thẻ quà tặng điện tử ROAR-GC kèm lời chúc cá nhân hóa & ghi âm giọng nói 15 giây (/qua-ca-nhan-hoa).',
    keywords: ['thẻ quà tặng', 'gift card', 'e-gift', 'voice gift', 'lời chúc', 'thiệp'],
  },
  {
    to: '/gia-ca-phe',
    labelVi: 'Giá Cà phê Tây Nguyên & Sàn London/NY',
    labelEn: 'Live Coffee Market Prices',
    category: 'Thị trường',
    summaryVi: 'Cập nhật giá cà phê Đắk Lắk, Lâm Đồng, Gia Lai, Đắk Nông và sàn kỳ hạn Robusta London / Arabica New York kèm bản tin Radio 60s.',
    keywords: ['giá cà phê', 'thị trường', 'london', 'new york', 'radio', 'hôm nay'],
  },
  {
    to: '/lich-rang-tuan',
    labelVi: 'Lịch Rang Hàng Tuần & Đặt Trước Mẻ Mới',
    labelEn: 'Weekly Roast Schedule',
    category: 'Mua sắm',
    summaryVi: 'Xem lịch rang từng ngày trong tuần tại xưởng ROAR và đặt giữ suất hạt mới rang giao trong 24 giờ.',
    keywords: ['lịch rang', 'mẻ rang', 'mới rang', 'roast schedule'],
  },
  {
    to: '/academy',
    labelVi: 'Học viện ROAR Academy & Chứng chỉ',
    labelEn: 'ROAR Academy & Certificates',
    category: 'Kiến thức & Pha chế',
    summaryVi: 'Các khóa học pha chế, rang xay, mở quán và hệ thống tra cứu xác thực chứng chỉ điện tử (/verify-cert).',
    keywords: ['học viện', 'academy', 'khóa học', 'chứng chỉ', 'cert'],
  },
  {
    to: '/do-mau-hat-rang',
    labelVi: 'Lab Đo màu Hạt rang & Cỡ xay / Acoustic Lab',
    labelEn: 'Roast Color, Grind & Acoustic Lab',
    category: 'Công cụ & Lab',
    summaryVi: 'Các phòng Lab miễn phí: Đo màu Agtron & cỡ xay (/do-mau-hat-rang), Phân tích âm thanh nổ rang (/acoustic-lab), Chuẩn hóa đánh sữa (/chuan-hoa-sua-danh-bot), Thử nếm mù (/thu-nem-mu-ca-phe), Cà phê theo thời tiết (/ca-phe-theo-thoi-tiet), Chia tiền nhóm & Tủ hạt (/tien-ich-ca-phe).',
    keywords: ['lab', 'đo màu', 'cỡ xay', 'acoustic', 'đánh sữa', 'latte art', 'thử nếm', 'thời tiết', 'chia tiền'],
  },

  // B2B, Franchise, Cafe Chain, F&B Toolkit, ERP
  {
    to: '/partners',
    labelVi: 'Hợp tác B2B, Đại lý & Rang gia công OEM',
    labelEn: 'B2B Partners, HORECA & OEM',
    category: 'B2B & Xuất khẩu',
    summaryVi: 'Đăng ký đối tác đại lý, cung ứng HORECA quán cà phê, rang gia công thương hiệu riêng (OEM / Private Label) và xuất khẩu.',
    keywords: ['b2b', 'đại lý', 'oem', 'gia công', 'horeca', 'đối tác', 'hợp tác', 'nhà phân phối'],
  },
  {
    to: '/mau-thu-quan-cafe',
    labelVi: 'Đặt Bộ Mẫu Thử Quán Café (Sample Kit)',
    labelEn: 'Café Sample Kit',
    category: 'B2B & Xuất khẩu',
    summaryVi: 'Đặt bộ 3 mẫu thử 200g × 3 cho chủ quán test gu Phin/Espresso, tự tính cost ly và xuất báo giá sỉ PDF.',
    keywords: ['mẫu thử', 'sample', 'test mẫu', 'quán cafe'],
  },
  {
    to: '/xuat-khau-fob-cif',
    labelVi: 'Tính Giá Xuất khẩu FOB/CIF & Container',
    labelEn: 'Export FOB/CIF Calculator',
    category: 'B2B & Xuất khẩu',
    summaryVi: 'Tính đóng container 20ft/40ft, phí cảng Cát Lái/Hải Phòng và in Proforma Invoice USD cho 27 mã nhân xanh xuất khẩu.',
    keywords: ['fob', 'cif', 'container', 'xuất khẩu', 'proforma', 'export', 'usd'],
  },
  {
    to: '/nhuong-quyen-roar-cafe',
    labelVi: 'Nhượng quyền ROAR Café & Tính hoàn vốn ROI',
    labelEn: 'ROAR Café Franchise & ROI',
    category: 'Kinh doanh Quán',
    summaryVi: '3 gói nhượng quyền ROAR Café (Xe Takeaway 39 triệu, Kiosk Văn Phòng 95 triệu, Quán Standard 280 triệu) kèm máy tính hoàn vốn ROI & khảo sát mặt bằng.',
    keywords: ['nhượng quyền', 'franchise', 'roi', 'mở quán', 'kiosk', 'xe cà phê', 'takeaway'],
  },
  {
    to: '/ca-phe-van-phong-su-kien',
    labelVi: 'Cà phê Văn phòng & Tiệc Coffee Break',
    labelEn: 'Office Pantry & Event Catering',
    category: 'B2B & Sự kiện',
    summaryVi: 'Gói cà phê văn phòng 20–500 nhân sự (tài trợ máy pha từ 15kg/tháng) và tiệc hội nghị Coffee Break 30–1.000 khách kèm báo giá PDF VAT.',
    keywords: ['văn phòng', 'office', 'catering', 'coffee break', 'hội nghị', 'sự kiện', 'máy pha'],
  },
  {
    to: '/cong-cu-quan-fnb',
    labelVi: 'Bộ 22 Công cụ Quản lý Quán F&B miễn phí',
    labelEn: '22 Free F&B Cafe Toolkit',
    category: 'Kinh doanh Quán',
    summaryVi: '22 công cụ thực chiến cho chủ quán: Dự toán mở quán CAPEX, Ma trận Menu, Tính giá App Grab/ShopeeFood, Lãi lỗ Mini P&L, POS quầy bar, KDS, Sổ dial-in Espresso, Lịch ca tính lương, Tem FIFO, Biển QR WiFi/VietQR...',
    keywords: ['fnb', 'chủ quán', 'capex', 'menu', 'grab', 'shopeefood', 'p&l', 'dial-in', 'fifo', 'wifi qr', 'lịch ca'],
  },
  {
    to: '/roar-cafe-chain',
    labelVi: 'Hệ thống Chuỗi Quán ROAR Café (BOM, KDS, QR Order)',
    labelEn: 'ROAR Café Chain Operations',
    category: 'Kinh doanh Quán',
    summaryVi: 'Quản lý chuỗi quán/kiosk ROAR Café: định mức BOM, trừ tồn nguyên liệu tự động, khách quét QR đặt món, KDS, in tem ly, Z-Report, dự báo tồn 7 ngày & P&L chuỗi.',
    keywords: ['chuỗi quán', 'cafe chain', 'bom', 'kds', 'qr đặt món', 'z-report'],
  },
  {
    to: '/bao-tri-thiet-bi',
    labelVi: 'Hộ chiếu QR Bảo trì Máy pha & Chợ Thiết bị',
    labelEn: 'Machine QR Maintenance & Equipment Exchange',
    category: 'Kinh doanh Quán',
    summaryVi: 'Quản lý lịch tẩy cặn/thay gioăng máy pha qua mã QR, gọi kỹ thuật viên 1 chạm và sàn giao dịch thiết bị quán cà phê (/equipment-exchange).',
    keywords: ['bảo trì', 'máy pha', 'sửa máy', 'tẩy cặn', 'thiết bị', 'máy xay'],
  },
  {
    to: '/erp',
    labelVi: 'ROAR Enterprise ERP (40+ Phân hệ & Đồng bộ Website)',
    labelEn: 'ROAR Enterprise ERP Suite',
    category: 'Quản trị ERP',
    summaryVi: 'Hệ thống ERP toàn diện chuẩn Odoo kết nối đồng bộ 2 chiều với Website: Bán hàng SO, Mua hàng PO/RFQ, Kho WMS/FEFO, Sản xuất Rang/BOM/MRP, Kế toán TT200/TT133, Quỹ/Ngân hàng VietQR, POS Bán lẻ & F&B, HRM Chấm công QR/GPS, CRM & Marketing, Báo cáo BI Realtime.',
    keywords: ['erp', 'quản trị', 'kế toán', 'kho', 'wms', 'hrm', 'nhân sự', 'chấm công', 'báo cáo', 'odoo', 'đồng bộ', 'pos'],
  },
  {
    to: '/contact',
    labelVi: 'Liên hệ, Chính sách Giao hàng & Bảo mật',
    labelEn: 'Contact, Shipping & Policies',
    category: 'Hỗ trợ',
    summaryVi: 'Thông tin Hotline, Zalo, Email CSKH/B2B, địa chỉ văn phòng & xưởng rang, cùng các trang chính sách: Giao hàng (/shipping), Điều khoản (/terms), Bảo mật (/privacy), Hỗ trợ trực tuyến (/support-chat).',
    keywords: ['liên hệ', 'hotline', 'zalo', 'địa chỉ', 'email', 'giờ làm việc', 'chính sách', 'đổi trả', 'bảo mật', 'giao hàng', 'ship'],
  },
];

function normalizeTokens(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

function normalizeStr(text: string): string {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function scoreTextMatch(haystack: string, tokens: string[], rawQueryLower: string): number {
  if (!haystack) return 0;
  const normHay = normalizeStr(haystack);
  let score = 0;
  if (rawQueryLower.length >= 3 && normHay.includes(normalizeStr(rawQueryLower))) {
    score += 12;
  }
  for (const tok of tokens) {
    if (normHay.includes(tok)) score += 3;
  }
  return score;
}

export interface SiteKnowledgeContextResult {
  contextText: string;
  allProducts: any[];
  activePromos: any[];
  siteMap: Record<string, string>;
  matchedRoutes: SiteRouteDirectoryEntry[];
  matchedHandbook: any[];
  matchedJournal: any[];
  matchedGames: any[];
}

export function buildComprehensiveSiteContext(
  db: Database.Database,
  query: string,
  currentPath = '/',
  erpSnapshot?: any
): SiteKnowledgeContextResult {
  const tokens = normalizeTokens(query);
  const rawLower = query.trim().toLowerCase();

  // 1. All non-draft products across ALL 8 categories (including 27 green beans & 22 nuts/cacao)
  const allProducts = db
    .prepare(
      `SELECT id, slug, sku, sub_category, category, name_vi, name_en, subtitle_vi, price_vnd, price_usd,
              inventory, status, image_key, tasting_notes_vi, tasting_notes_en, roast_profile_vi,
              origin_region, screen_size, processing_method, mascot_slug, pricing_tiers_json, variants_json
       FROM products WHERE status != 'draft' ORDER BY featured DESC, id ASC`
    )
    .all() as any[];

  // 2. Site Settings
  const siteRows = db.prepare('SELECT key, value FROM site_settings').all() as Array<{ key: string; value: string }>;
  const siteMap: Record<string, string> = {};
  for (const r of siteRows) siteMap[r.key] = r.value;

  const hotline = siteMap.hotline || siteMap.contact_phone || '0904313192';
  const zaloPhone = siteMap.zalo_phone || hotline;
  const contactEmail = siteMap.contact_email || 'hello@roarcoffee.vn';
  const b2bEmail = siteMap.b2b_email || 'b2b@roarcoffee.vn';
  const addressVi = siteMap.office_address_vi || 'TP. Hồ Chí Minh & Xưởng rang Tây Nguyên (Đắk Lắk / Lâm Đồng), Việt Nam';
  const freeShipMin = Number(siteMap.free_shipping_threshold_vnd || 500000);

  // 3. Active Promotions
  const activePromos = db
    .prepare(
      'SELECT code, title_vi, description_vi, discount_type, discount_value, max_discount, min_order_value, eligible_category, terms_vi FROM promotions WHERE active = 1 ORDER BY id ASC'
    )
    .all() as any[];

  // 4. Loyalty Settings & Membership Tiers
  let loyaltyLine = '';
  try {
    const ls = db.prepare('SELECT * FROM loyalty_settings WHERE id = 1').get() as any;
    const tiers = db.prepare('SELECT name, min_spend_vnd, point_multiplier, benefits_vi FROM membership_tiers ORDER BY min_spend_vnd ASC').all() as any[];
    if (ls || tiers.length > 0) {
      loyaltyLine =
        `Loyalty & Membership:\n` +
        (ls
          ? `- Tích điểm: ${ls.points_per_10k_vnd} điểm / 10.000₫ chi tiêu | Quy đổi: 1 điểm = ${ls.vnd_per_point}₫ (tối đa ${ls.max_redeem_percent}% đơn hàng, hạn ${ls.expiration_days} ngày).\n`
          : '') +
        tiers
          .map(
            (t) =>
              `- Hạng ${t.name}: chi tiêu từ ${Number(t.min_spend_vnd || 0).toLocaleString('vi-VN')}₫ (x${t.point_multiplier} điểm) — ${t.benefits_vi}`
          )
          .join('\n');
    }
  } catch {
    loyaltyLine = '';
  }

  // 5. Personalities (8 Mascots)
  let personalitiesText = '';
  try {
    const pers = db
      .prepare('SELECT slug, animal_vi, animal_en, traits_vi, product_association_vi, associated_product_slug FROM personalities ORDER BY sort_order ASC, id ASC')
      .all() as any[];
    personalitiesText = pers
      .map(
        (p) =>
          `- ${p.animal_vi} (${p.animal_en}): ${p.traits_vi} → Sản phẩm: ${p.product_association_vi}${p.associated_product_slug ? ` (slug="${p.associated_product_slug}")` : ''}`
      )
      .join('\n');
  } catch {
    personalitiesText = '';
  }

  // 6. Coffee Origins
  let originsText = '';
  try {
    const origins = db
      .prepare('SELECT region_name_vi, localities_vi, elevation, varieties, processing_methods, characteristics_vi FROM coffee_origins ORDER BY id ASC')
      .all() as any[];
    originsText = origins
      .map(
        (o) =>
          `- ${o.region_name_vi} (${o.localities_vi}, độ cao ${o.elevation}): Giống ${o.varieties} | Sơ chế: ${o.processing_methods} | Đặc trưng: ${o.characteristics_vi}`
      )
      .join('\n');
  } catch {
    originsText = '';
  }

  // 7. Dynamic keyword search across Brewing Handbook (50 guides), Journal, CMS Pages & Games
  let matchedHandbook: any[] = [];
  let handbookTotal = 0;
  try {
    const allGuides = db
      .prepare(
        'SELECT slug, topic_vi, title_vi, excerpt_vi, spec_json, barista_tip_vi, primary_product_slug FROM brewing_handbook_articles WHERE published = 1 ORDER BY sort_order ASC, id ASC'
      )
      .all() as any[];
    handbookTotal = allGuides.length;
    matchedHandbook = allGuides
      .map((g) => ({
        ...g,
        _score: scoreTextMatch(`${g.topic_vi} ${g.title_vi} ${g.excerpt_vi} ${g.barista_tip_vi}`, tokens, rawLower),
      }))
      .filter((g) => g._score > 0)
      .sort((a, b) => b._score - a._score)
      .slice(0, 5);
  } catch {
    matchedHandbook = [];
  }

  let matchedJournal: any[] = [];
  let journalTotal = 0;
  try {
    const allArticles = db
      .prepare('SELECT slug, category, title_vi, excerpt_vi, content_vi FROM journal_articles WHERE published = 1 ORDER BY id DESC')
      .all() as any[];
    journalTotal = allArticles.length;
    matchedJournal = allArticles
      .map((a) => ({
        ...a,
        _score: scoreTextMatch(`${a.category} ${a.title_vi} ${a.excerpt_vi} ${String(a.content_vi || '').slice(0, 400)}`, tokens, rawLower),
      }))
      .filter((a) => a._score > 0)
      .sort((a, b) => b._score - a._score)
      .slice(0, 4);
  } catch {
    matchedJournal = [];
  }

  let matchedCmsPages: any[] = [];
  try {
    const pages = db.prepare('SELECT slug, title_vi, summary_vi, content_vi FROM cms_pages WHERE published = 1').all() as any[];
    matchedCmsPages = pages
      .map((p) => ({
        ...p,
        _score: scoreTextMatch(`${p.slug} ${p.title_vi} ${p.summary_vi} ${String(p.content_vi || '').slice(0, 400)}`, tokens, rawLower),
      }))
      .filter((p) => p._score > 0)
      .sort((a, b) => b._score - a._score)
      .slice(0, 3);
  } catch {
    matchedCmsPages = [];
  }

  let matchedGames: any[] = [];
  let totalGamesDb = 0;
  try {
    const games = db.prepare('SELECT slug, title_vi, category, description_vi FROM game_configs WHERE enabled = 1').all() as any[];
    totalGamesDb = games.length;
    matchedGames = games
      .map((g) => ({
        ...g,
        _score: scoreTextMatch(`${g.slug} ${g.title_vi} ${g.category} ${g.description_vi}`, tokens, rawLower),
      }))
      .filter((g) => g._score > 0)
      .sort((a, b) => b._score - a._score)
      .slice(0, 5);
  } catch {
    matchedGames = [];
  }

  // 8. Relevant site routes
  const matchedRoutes = ROAR_SITE_DIRECTORY.map((r) => ({
    ...r,
    _score: scoreTextMatch(`${r.labelVi} ${r.summaryVi} ${r.keywords.join(' ')}`, tokens, rawLower),
  }))
    .filter((r) => r._score > 0)
    .sort((a, b) => b._score - a._score)
    .slice(0, 6);

  // 9. Format ALL Products concisely (Split retail/roasted/drip/instant/nuts/pepper/gifts + compact green beans matrix)
  const formatProductLine = (p: any) => {
    let tierStr = `${Number(p.price_vnd || 0).toLocaleString('vi-VN')}₫`;
    try {
      const tiers = JSON.parse(p.pricing_tiers_json || '[]');
      if (Array.isArray(tiers) && tiers.length > 0) {
        tierStr = `5-mức kg: ${tiers.map((t: any) => `${t.labelVi}=${Number(t.priceVnd).toLocaleString('vi-VN')}₫/kg`).join(', ')}`;
      }
    } catch {
      // keep base price
    }
    const stockTag = p.status === 'out_of_stock' || Number(p.inventory || 0) <= 0 ? 'Hết hàng' : `Còn ${p.inventory}`;
    const note = p.tasting_notes_vi || p.roast_profile_vi || p.subtitle_vi || '';
    return `- slug="${p.slug}" | ${p.sku} | ${p.name_vi} [${p.category}] | ${tierStr} | ${stockTag}${note ? ` | ${note}` : ''}`;
  };

  const nonGreenProducts = allProducts.filter((p) => p.category !== 'green_bean');
  const greenProducts = allProducts.filter((p) => p.category === 'green_bean');

  const wantsGreen =
    /nhan xanh|nhân xanh|green|s14|s16|s18|fob|cif|xuat khau|xuất khẩu|b2b|cbu|washed|honey|natural/i.test(rawLower);
  const wantsNutsOrPepper =
    /hat |hạt |dieu|điều|mac ca|mắc ca|hanh nhan|hạnh nhân|oc cho|óc chó|cacao|granola|tieu|tiêu|snack|eat clean/i.test(rawLower);

  // Score non-green products for query relevance and always include core coffee + roasted bean staples
  const scoredNonGreen = nonGreenProducts
    .map((p) => ({
      p,
      score: scoreTextMatch(
        `${p.name_vi} ${p.name_en} ${p.sku} ${p.category} ${p.sub_category || ''} ${p.tasting_notes_vi || ''} ${p.roast_profile_vi || ''}`,
        tokens,
        rawLower
      ),
    }))
    .sort((a, b) => b.score - a.score);

  const selectedProductMap = new Map<string, any>();
  for (const item of scoredNonGreen.slice(0, 12)) {
    if (item.score > 0) selectedProductMap.set(item.p.slug, item.p);
  }
  // Always keep signature coffee + 5-tier kg roasted beans + drip bag + instant staples visible
  for (const p of nonGreenProducts) {
    if (
      p.category === 'roasted_coffee' ||
      p.category === 'roasted_beans' ||
      p.category === 'drip_bag' ||
      p.category === 'instant_coffee' ||
      p.category === 'gifts'
    ) {
      if (selectedProductMap.size < 28) selectedProductMap.set(p.slug, p);
    }
  }
  if (wantsNutsOrPepper) {
    for (const p of nonGreenProducts) {
      if ((p.category === 'nuts_snacks' || p.category === 'pepper') && selectedProductMap.size < 42) {
        selectedProductMap.set(p.slug, p);
      }
    }
  }
  const focusedNonGreen = Array.from(selectedProductMap.values());

  const greenLines = wantsGreen
    ? greenProducts
        .slice(0, 18)
        .map(
          (p) =>
            `- slug="${p.slug}" | ${p.sku} | ${p.name_vi} | Sàng ${p.screen_size || '-'} · ${p.processing_method || '-'} | ${Number(p.price_vnd || 0).toLocaleString('vi-VN')}₫/kg`
        )
        .join('\n')
    : `(${greenProducts.length} mã cà phê nhân xanh B2B/Xuất khẩu S14/S16/S18 × Natural/Honey/CBU Washed tại /coffee/green-beans & /xuat-khau-fob-cif)`;

  const promoLines = activePromos
    .slice(0, 8)
    .map(
      (pr) =>
        `- Mã ${pr.code}: ${pr.title_vi} (${pr.discount_type === 'percent' ? `-${pr.discount_value}%` : pr.discount_type === 'free_shipping' ? 'Freeship' : `-${Number(pr.discount_value || 0).toLocaleString('vi-VN')}₫`}, đơn từ ${Number(pr.min_order_value || 0).toLocaleString('vi-VN')}₫)`
    )
    .join('\n');

  const directoryCompact = (matchedRoutes.length > 0 ? matchedRoutes : ROAR_SITE_DIRECTORY.slice(0, 14))
    .map((d) => `- ${d.to} (${d.labelVi}): ${d.summaryVi}`)
    .join('\n');

  const erpLine = erpSnapshot
    ? `Live Business & ERP Sync: ${erpSnapshot.roarStorefront?.totalProducts || allProducts.length} SP (${erpSnapshot.roarStorefront?.totalOrders || 0} đơn Online, DT ${Number(erpSnapshot.roarStorefront?.totalRevenueVnd || 0).toLocaleString('vi-VN')}₫), ERP ${erpSnapshot.erpSuite?.catalogItems || 0} SKU đồng bộ, ${erpSnapshot.erpSuite?.stockLots || 0} lô WMS, ${erpSnapshot.erpSuite?.salesOrders || 0} đơn SO, ${erpSnapshot.erpSuite?.employees || 34} nhân sự (/erp).`
    : '';

  const contextSections: string[] = [
    `=== CURRENT USER PAGE ===\nRoute: ${currentPath || '/'}`,
    `=== BRAND, CONTACT & POLICIES ===\n` +
      `- ROAR COFFEE® Vietnam: Cà phê rang xay đặc sản, hạt rang nguyên chất 5 mức giá sỉ kg, phin giấy, cà phê nhân xanh B2B/xuất khẩu (27 SKU), 22 hạt dinh dưỡng & cacao Tây Nguyên, tiêu đặc sản, quà tặng doanh nghiệp, ROAR ERP (/erp).\n` +
      `- Hotline/Zalo: ${hotline} (Zalo ${zaloPhone}) | CSKH: ${contactEmail} | B2B: ${b2bEmail} | Giờ LV: 08:00–17:30 T2–T7 | Đ/c: ${addressVi}\n` +
      `- Giao hàng (/shipping): Toàn quốc 1–3 ngày (HCM 2–4h), Freeship đơn từ ${freeShipMin.toLocaleString('vi-VN')}₫. Thanh toán: COD, VietQR, e-Gift Card, Ví điểm. Tra cứu đơn: /orders/track.`,
    loyaltyLine ? `=== LOYALTY ===\n${loyaltyLine}` : '',
    `=== ACTIVE VOUCHERS (${activePromos.length}) ===\n${promoLines || 'Xem tại /promotions'}`,
    /linh vat|linh vật|ca tinh|cá tính|ho|hổ|su tu|sư tử|cao|cáo|dai bang|đại bàng|cu meo|cú mèo|soi|sói|bao den|báo đen|rong|rồng|personality|mascot/i.test(rawLower) && personalitiesText
      ? `=== 8 BRAND PERSONALITIES (/personalities) ===\n${personalitiesText}`
      : '',
    /vung trong|vùng trồng|cau dat|cầu đất|dak lak|đắk lắk|gia lai|kon tum|arabica|robusta|origin/i.test(rawLower) && originsText
      ? `=== GROWING REGIONS (/regions) ===\n${originsText}`
      : '',
    `=== KEY SITE ROUTES (${handbookTotal} Brewing Guides, ${journalTotal} Journal, 133+ Mini-Games) ===\n${directoryCompact}`,
    erpLine,
    `=== RELEVANT & SIGNATURE PRODUCTS (${focusedNonGreen.length} of ${allProducts.length} SKUs) ===\n${focusedNonGreen.map(formatProductLine).join('\n')}`,
    greenProducts.length > 0 ? `=== GREEN COFFEE B2B ===\n${greenLines}` : '',
  ];

  if (matchedHandbook.length > 0) {
    contextSections.push(
      `=== RELEVANT BREWING HANDBOOK GUIDES (from ${handbookTotal} guides) ===\n` +
        matchedHandbook
          .map(
            (g) =>
              `- [/brewing-handbook/${g.slug}] ${g.title_vi} (${g.topic_vi}): ${g.excerpt_vi} | Spec: ${g.spec_json} | Mẹo Barista: ${g.barista_tip_vi} | SP gợi ý: slug="${g.primary_product_slug}"`
          )
          .join('\n')
    );
  }

  if (matchedJournal.length > 0) {
    contextSections.push(
      `=== RELEVANT ROAR JOURNAL ARTICLES (from ${journalTotal} articles) ===\n` +
        matchedJournal
          .map(
            (a) =>
              `- [/journal/${a.slug}] ${a.title_vi} (${a.category}): ${a.excerpt_vi} | Tóm tắt: ${String(a.content_vi || '').replace(/<[^>]+>/g, ' ').slice(0, 260)}`
          )
          .join('\n')
    );
  }

  if (matchedCmsPages.length > 0) {
    contextSections.push(
      `=== RELEVANT CMS / POLICY PAGES ===\n` +
        matchedCmsPages
          .map(
            (p) =>
              `- [/${p.slug}] ${p.title_vi}: ${p.summary_vi || String(p.content_vi || '').replace(/<[^>]+>/g, ' ').slice(0, 260)}`
          )
          .join('\n')
    );
  }

  if (matchedGames.length > 0) {
    contextSections.push(
      `=== RELEVANT MINI-GAMES (from ${Math.max(133, totalGamesDb)}+ games at /play) ===\n` +
        matchedGames.map((g) => `- ${g.title_vi} (${g.category}): ${g.description_vi}`).join('\n')
    );
  }

  return {
    contextText: contextSections.filter(Boolean).join('\n\n'),
    allProducts,
    activePromos,
    siteMap,
    matchedRoutes,
    matchedHandbook,
    matchedJournal,
    matchedGames,
  };
}

export function buildOmniscientFallbackReply(params: {
  query: string;
  lang: 'vi' | 'en';
  ctx: SiteKnowledgeContextResult;
  resolveVolumeTier: (tiers: any[], kg: number) => any;
}): {
  reply: string;
  recommendedProducts: any[];
  quickLinks: Array<{ label: string; to: string }>;
  followUpPrompts: string[];
} {
  const { query, lang, ctx, resolveVolumeTier } = params;
  const isEn = lang === 'en';
  const q = query.trim().toLowerCase();
  const tokens = normalizeTokens(query);
  const kgMatch = q.match(/(\d+)\s*kg/);
  const requestedKg = kgMatch ? Math.max(1, Number(kgMatch[1])) : null;

  const hotline = ctx.siteMap.hotline || ctx.siteMap.contact_phone || '0904313192';
  const zaloPhone = ctx.siteMap.zalo_phone || hotline;
  const contactEmail = ctx.siteMap.contact_email || 'hello@roarcoffee.vn';
  const b2bEmail = ctx.siteMap.b2b_email || 'b2b@roarcoffee.vn';
  const addressVi = ctx.siteMap.office_address_vi || 'TP. Hồ Chí Minh & Xưởng rang Tây Nguyên (Đắk Lắk / Lâm Đồng), Việt Nam';

  // Rank products against query
  const rankedProducts = ctx.allProducts
    .map((p) => ({
      p,
      score: scoreTextMatch(
        `${p.sku} ${p.name_vi} ${p.name_en} ${p.category} ${p.sub_category} ${p.tasting_notes_vi} ${p.origin_region} ${p.processing_method} ${p.screen_size}`,
        tokens,
        q
      ),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.p);

  const quickLinks: Array<{ label: string; to: string }> = ctx.matchedRoutes.slice(0, 3).map((r) => ({
    label: isEn ? r.labelEn : r.labelVi,
    to: r.to,
  }));

  // 1. Specific kg wholesale quote
  if (requestedKg && (q.includes('kg') || q.includes('sỉ') || q.includes('báo giá') || q.includes('hạt rang'))) {
    const beans = ctx.allProducts.filter((p) => p.category === 'roasted_beans');
    const chosen = rankedProducts.filter((p) => p.category === 'roasted_beans').slice(0, 3);
    const list = chosen.length > 0 ? chosen : beans.slice(0, 3);
    const lines = list
      .map((p) => {
        const tiers = JSON.parse(p.pricing_tiers_json || '[]');
        const tier = resolveVolumeTier(tiers, requestedKg);
        const unitP = tier ? tier.priceVnd : p.price_vnd;
        return `• ${p.name_vi}: ${Number(unitP).toLocaleString('vi-VN')}₫/kg × ${requestedKg}kg = ${(Number(unitP) * requestedKg).toLocaleString('vi-VN')}₫`;
      })
      .join('\n');
    return {
      reply: isEn
        ? `Instant wholesale quote for ${requestedKg}kg ROAR Roasted Beans:\n${lines}`
        : `Báo giá nhanh ${requestedKg}kg Cà phê Hạt rang ROAR (tự động áp dụng bậc giá theo kg):\n${lines}`,
      recommendedProducts: list,
      quickLinks: [{ label: isEn ? 'Roasted Beans (5-tier kg)' : 'Bảng giá Hạt rang (5 mức kg)', to: '/coffee/roasted-beans' }],
      followUpPrompts: ['Đặt bộ mẫu thử quán 200g × 3', 'Xem 27 mã Cà phê Nhân xanh B2B', 'Chính sách Freeship & giao hàng'],
    };
  }

  // 2. ERP / Business Sync questions
  if (q.includes('erp') || q.includes('đồng bộ') || q.includes('kế toán') || q.includes('nhân sự') || q.includes('hrm') || q.includes('wms') || q.includes('odoo')) {
    return {
      reply: isEn
        ? 'ROAR Enterprise ERP (/erp) integrates 40+ modules (Sales, Procurement, WMS/FEFO, Roastery MRP, TT200/TT133 Accounting, Treasury/VietQR, Retail & F&B POS, HRM QR/GPS Attendance, CRM/Marketing, Odoo-style Realtime BI) with 2-way real-time sync to the ROAR Storefront.'
        : 'Hệ thống ROAR Enterprise ERP (/erp) tích hợp hơn 40 phân hệ (Bán hàng SO, Mua hàng PO, Kho WMS/FEFO, Sản xuất Rang/BOM, Kế toán TT200/TT133, Quỹ/VietQR, POS Bán lẻ & F&B, HRM Chấm công QR/GPS, CRM & Báo cáo BI Realtime) và đồng bộ dữ liệu kinh doanh 2 chiều trực tiếp với Website ROAR COFFEE.',
      recommendedProducts: [],
      quickLinks: [
        { label: 'Mở ROAR Enterprise ERP', to: '/erp' },
        { label: 'Chuỗi Quán ROAR Café (BOM/KDS)', to: '/roar-cafe-chain' },
      ],
      followUpPrompts: ['Cách đồng bộ Website và ERP 2 chiều', 'Bộ 22 công cụ F&B cho chủ quán', 'Gói nhượng quyền ROAR Café'],
    };
  }

  // 3. Games & Vouchers
  if (q.includes('game') || q.includes('chơi') || q.includes('pvp') || q.includes('săn mã')) {
    const gamePreview = ctx.matchedGames.slice(0, 3).map((g) => `• ${g.title_vi}`).join('\n');
    return {
      reply: isEn
        ? 'ROAR Play & Win (/play) features 133+ free mini-games and Live PvP Arena (/pvp) where you earn ROAR points, coffee gifts, and discount vouchers (-10%, -25K, Freeship) every day!'
        : `Sảnh ROAR Play & Win (/play) có hơn 133 Mini-Game chơi miễn phí & Đấu trường PvP (/pvp) giúp bạn tích điểm ROAR, săn cà phê và mã giảm giá (-10%, -25K, Freeship) mỗi ngày!${gamePreview ? `\nGợi ý game nổi bật:\n${gamePreview}` : ''}`,
      recommendedProducts: [],
      quickLinks: [
        { label: 'Vào sảnh 133+ Mini-Game', to: '/play' },
        { label: 'Đấu trường PvP trực tiếp', to: '/pvp' },
        { label: 'Xem Voucher khuyến mãi', to: '/promotions' },
      ],
      followUpPrompts: ['Các mã voucher đang áp dụng hôm nay', 'Cách tích & đổi điểm thành viên ROAR', 'Xem top cà phê bán chạy'],
    };
  }

  // 4. Brewing Handbook / Recipes
  if (ctx.matchedHandbook.length > 0 && (q.includes('pha') || q.includes('cách') || q.includes('tỉ lệ') || q.includes('nhiệt độ') || q.includes('cẩm nang') || q.includes('brew'))) {
    const topGuides = ctx.matchedHandbook.slice(0, 3);
    const guideText = topGuides
      .map((g) => `• ${g.title_vi}: ${g.excerpt_vi}${g.barista_tip_vi ? ` (Mẹo: ${g.barista_tip_vi})` : ''}`)
      .join('\n');
    const linkedProds = topGuides
      .map((g) => ctx.allProducts.find((p) => p.slug === g.primary_product_slug))
      .filter(Boolean);
    return {
      reply: isEn
        ? `From ROAR Brewing Handbook (50 guides):\n${guideText}`
        : `Từ Cẩm nang Pha chế ROAR (50 bài chuyên sâu):\n${guideText}`,
      recommendedProducts: linkedProds.slice(0, 3),
      quickLinks: [
        ...topGuides.slice(0, 2).map((g) => ({ label: g.title_vi, to: `/brewing-handbook/${g.slug}` })),
        { label: 'Đồng hồ pha chế có giọng đọc', to: '/dong-ho-pha-che' },
      ],
      followUpPrompts: ['Mở đồng hồ pha chế từng bước', 'Soi độ rang & cỡ xay bằng AI Barista Lens', 'Gợi ý cà phê pha Phin đậm đà'],
    };
  }

  // 5. Journal Articles
  if (ctx.matchedJournal.length > 0 && (q.includes('bài viết') || q.includes('tạp chí') || q.includes('journal') || q.includes('kiến thức') || q.includes('tại sao') || q.includes('là gì'))) {
    const topArt = ctx.matchedJournal.slice(0, 3);
    return {
      reply: `Từ Tạp chí ROAR Journal:\n${topArt.map((a) => `• ${a.title_vi}: ${a.excerpt_vi}`).join('\n')}`,
      recommendedProducts: rankedProducts.slice(0, 2),
      quickLinks: topArt.slice(0, 2).map((a) => ({ label: a.title_vi, to: `/journal/${a.slug}` })),
      followUpPrompts: ['Xem Cẩm nang pha chế 50 bài', 'Khám phá 8 Cá tính Linh thú ROAR', 'Xem bản đồ vùng trồng Tây Nguyên'],
    };
  }

  // 6. Contact / Hours / Shipping / Vouchers
  if (q.includes('hotline') || q.includes('zalo') || q.includes('địa chỉ') || q.includes('liên hệ') || q.includes('giờ')) {
    return {
      reply: `Thông tin liên hệ ROAR COFFEE®:\n• Hotline / Zalo: ${hotline} / ${zaloPhone}\n• Email CSKH: ${contactEmail} | Email B2B: ${b2bEmail}\n• Địa chỉ: ${addressVi}\n• Giờ làm việc: 08:00 – 17:30 (Thứ 2 – Thứ 7). Trợ lý AI & Zalo hỗ trợ 24/7.`,
      recommendedProducts: [],
      quickLinks: [
        { label: 'Trang Liên hệ', to: '/contact' },
        { label: 'Hỗ trợ trực tuyến', to: '/support-chat' },
      ],
      followUpPrompts: ['Chính sách giao hàng & Freeship', 'Tra cứu đơn hàng của tôi', 'Các mã voucher đang có'],
    };
  }

  if (q.includes('voucher') || q.includes('khuyến mãi') || q.includes('mã giảm') || q.includes('freeship')) {
    const pText = ctx.activePromos
      .slice(0, 6)
      .map((pr) => `• ${pr.code}: ${pr.title_vi} (đơn từ ${Number(pr.min_order_value || 0).toLocaleString('vi-VN')}₫)`)
      .join('\n');
    return {
      reply: `Các ưu đãi & mã Voucher đang áp dụng tại ROAR COFFEE®:\n${pText || 'Xem danh sách mới nhất tại trang Khuyến mãi.'}`,
      recommendedProducts: [],
      quickLinks: [
        { label: 'Xem tất cả Khuyến mãi', to: '/promotions' },
        { label: 'Chơi 133+ Mini-Game săn mã', to: '/play' },
      ],
      followUpPrompts: ['Chính sách tích điểm thành viên ROAR', 'Đặt combo tự chọn giảm 15%', 'Tư vấn chọn cà phê hợp gu'],
    };
  }

  // 7. Matched specific products or site features
  if (rankedProducts.length > 0 || ctx.matchedRoutes.length > 0) {
    const topProds = rankedProducts.slice(0, 3);
    const topRoute = ctx.matchedRoutes[0];
    const prodSummary = topProds
      .map(
        (p) =>
          `• ${p.name_vi} (${p.sku}): ${Number(p.price_vnd || 0).toLocaleString('vi-VN')}₫${p.tasting_notes_vi ? ` — ${p.tasting_notes_vi}` : ''}`
      )
      .join('\n');
    const routeSummary = topRoute ? `${topRoute.labelVi}: ${topRoute.summaryVi}` : '';
    return {
      reply: [routeSummary, prodSummary ? `Sản phẩm phù hợp từ danh mục ROAR COFFEE®:\n${prodSummary}` : '']
        .filter(Boolean)
        .join('\n\n'),
      recommendedProducts: topProds,
      quickLinks: quickLinks.length > 0 ? quickLinks : [{ label: 'Khám phá Cửa hàng ROAR', to: '/shop' }],
      followUpPrompts: ['Báo giá sỉ hạt rang 20kg', 'Xem Cẩm nang pha chế chuẩn gu', 'Khám phá Trung tâm công cụ ROAR'],
    };
  }

  return {
    reply: isEn
      ? 'Welcome to ROAR COFFEE®! I can answer anything across our entire platform: all coffee & nuts/cacao/pepper products, 5-tier kg quotes, 27 green coffee SKUs, 50 brewing guides, Journal articles, 133+ mini-games, vouchers, B2B/OEM/franchise, F&B tools, order tracking, and ROAR ERP.'
      : 'Xin chào từ ROAR COFFEE®! Mình là Trợ lý AI toàn diện — bạn có thể hỏi bất kỳ nội dung nào trên toàn website: toàn bộ sản phẩm (cà phê rang xay, hạt rang kg, phin giấy, 27 mã nhân xanh, hòa tan, hạt dinh dưỡng/cacao, tiêu, quà tặng), 8 cá tính linh thú, 50 bài cẩm nang pha chế, Tạp chí, 133+ Mini-Game, voucher, B2B/nhượng quyền, 22 công cụ F&B, tra cứu đơn hay hệ thống ROAR ERP!',
    recommendedProducts: ctx.allProducts.filter((p) => p.category === 'roasted' || p.category === 'drip_bag').slice(0, 3),
    quickLinks: [
      { label: 'Cửa hàng ROAR COFFEE', to: '/shop' },
      { label: 'Trung tâm Tiện ích & Công cụ', to: '/tools' },
      { label: 'ROAR Enterprise ERP', to: '/erp' },
    ],
    followUpPrompts: ['Tư vấn cà phê pha Phin đậm đà', 'Báo giá 25kg hạt rang S18', 'Website có những công cụ & game gì?'],
  };
}
