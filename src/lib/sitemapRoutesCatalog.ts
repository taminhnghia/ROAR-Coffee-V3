import * as XLSX from './spreadsheetService';

export interface RoarRouteCatalogEntry {
  stt: number;
  group: string;
  nameVi: string;
  primaryPath: string;
  aliases: string;
  audience: string;
  description: string;
}

const RAW_ROUTES: Array<Omit<RoarRouteCatalogEntry, 'stt'>> = [
  // 1. Trang chủ & Cửa hàng / Sản phẩm
  { group: '1. Cửa hàng & Sản phẩm', nameVi: 'Trang chủ ROAR Coffee', primaryPath: '/', aliases: '/vi, /en', audience: 'Tất cả', description: 'Trang chủ thương hiệu, sản phẩm nổi bật, câu chuyện và tiện ích nhanh' },
  { group: '1. Cửa hàng & Sản phẩm', nameVi: 'Landing Page Bán Hàng Rang Mộc (-15% & Freeship)', primaryPath: '/mua-ngay', aliases: '/landing, /offer, /bo-suu-tap-rang-moc', audience: 'Khách hàng / Chạy Ads', description: 'Trang bán hàng chuyển đổi cao: chọn cỡ xay, 3 gói combo ưu đãi, so sánh cà phê mộc & đặt nhanh 30 giây' },
  { group: '1. Cửa hàng & Sản phẩm', nameVi: 'Cửa hàng tất cả sản phẩm', primaryPath: '/shop', aliases: '/cua-hang, /san-pham', audience: 'Khách hàng', description: 'Danh mục đầy đủ sản phẩm ROAR Coffee có bộ lọc & tìm kiếm' },
  { group: '1. Cửa hàng & Sản phẩm', nameVi: 'Cà phê Rang Xay', primaryPath: '/coffee/roasted', aliases: '/category/roasted-coffee', audience: 'Khách hàng', description: 'Các dòng cà phê rang xay pha phin, pha máy nguyên bản' },
  { group: '1. Cửa hàng & Sản phẩm', nameVi: 'Cà phê Hạt Rang', primaryPath: '/coffee/roasted-beans', aliases: '/category/roasted-beans', audience: 'Khách hàng / Quán', description: 'Cà phê nguyên hạt (Whole Bean) rang mới theo mẻ' },
  { group: '1. Cửa hàng & Sản phẩm', nameVi: 'Cà phê Phin Giấy (Drip Bag)', primaryPath: '/coffee/ca-phe-phin-giay', aliases: '/coffee/drip-bag, /category/ca-phe-phin-giay, /category/drip-bag', audience: 'Khách hàng / Văn phòng', description: 'Cà phê phin giấy tiện lợi mang đi văn phòng và du lịch' },
  { group: '1. Cửa hàng & Sản phẩm', nameVi: 'Cà phê Hòa Tan', primaryPath: '/coffee/instant', aliases: '/category/instant', audience: 'Khách hàng', description: 'Dòng cà phê hòa tan pha nhanh chuẩn vị' },
  { group: '1. Cửa hàng & Sản phẩm', nameVi: 'Hạt Dinh Dưỡng, Đồ Ăn Nhẹ & Cacao', primaryPath: '/coffee/hat-do-an-nhe-cacao', aliases: '/coffee/nuts-snacks-cacao, /category/hat-do-an-nhe-cacao', audience: 'Khách hàng', description: 'Hạt điều, macca, granola, trái cây sấy & cacao nguyên chất' },
  { group: '1. Cửa hàng & Sản phẩm', nameVi: 'Tiêu Tây Nguyên', primaryPath: '/coffee/pepper', aliases: '/category/pepper, /pepper', audience: 'Khách hàng', description: 'Tiêu chín cây đặc sản Cao nguyên tuyển chọn' },
  { group: '1. Cửa hàng & Sản phẩm', nameVi: 'Phiếu Quà Tặng (Gift Vouchers)', primaryPath: '/coffee/gift-vouchers', aliases: '/category/gift-vouchers', audience: 'Khách hàng', description: 'Phiếu quà tặng điện tử và giấy ROAR Coffee' },
  { group: '1. Cửa hàng & Sản phẩm', nameVi: 'Cà phê Nhân Xanh (Green Coffee)', primaryPath: '/green-coffee', aliases: '/coffee/green-coffee, /coffee/green-beans, /category/green-coffee', audience: 'B2B / Nhà rang', description: 'Nhân xanh Robusta & Arabica chất lượng cao chuẩn xuất khẩu' },
  { group: '1. Cửa hàng & Sản phẩm', nameVi: 'Chi tiết sản phẩm', primaryPath: '/product/:slug', aliases: '', audience: 'Khách hàng', description: 'Thông tin chi tiết, hồ sơ hương vị, chọn trọng lượng/cỡ xay & đánh giá' },
  { group: '1. Cửa hàng & Sản phẩm', nameVi: 'So sánh Cà phê', primaryPath: '/so-sanh-ca-phe', aliases: '/compare-coffee', audience: 'Khách hàng', description: 'So sánh song song hàm lượng caffeine, độ rang, hương vị và giá' },
  { group: '1. Cửa hàng & Sản phẩm', nameVi: 'Tự chọn Combo Tiết Kiệm (Mix & Match)', primaryPath: '/combo-tiet-kiem', aliases: '/mix-match, /mix-combo, /tu-chon-combo, /combo-builder', audience: 'Khách hàng', description: 'Tự phối combo cà phê + hạt dinh dưỡng giảm tự động 10%–15%' },
  { group: '1. Cửa hàng & Sản phẩm', nameVi: 'Đặt Hàng Nhanh & Đặt 1 Câu (Text / Giọng nói)', primaryPath: '/dat-nhanh', aliases: '/quick-order', audience: 'Khách hàng / B2B', description: 'Bảng đặt sỉ/lẻ nhanh + công cụ bóc tách đơn 1 câu tiếng Việt bằng gõ hoặc giọng nói' },
  { group: '1. Cửa hàng & Sản phẩm', nameVi: 'Gói Giao Cà Phê Định Kỳ', primaryPath: '/giao-dinh-ky', aliases: '/subscription, /subscriptions, /dat-dinh-ky', audience: 'Khách hàng', description: 'Đăng ký giao định kỳ giảm 12%, hỗ trợ tự đổi gu hạt/cỡ xay/chu kỳ trực tiếp' },
  { group: '1. Cửa hàng & Sản phẩm', nameVi: 'Khuyến Mãi & Săn Voucher', primaryPath: '/khuyen-mai', aliases: '/promotions, /uu-dai, /voucher, /san-voucher', audience: 'Khách hàng', description: 'Kho mã giảm giá, Flash Combo và ưu đãi theo mùa' },

  // 2. Giỏ hàng, Thanh toán & Tra cứu đơn
  { group: '2. Giỏ hàng & Đơn hàng', nameVi: 'Giỏ hàng', primaryPath: '/cart', aliases: '', audience: 'Khách hàng', description: 'Quản lý sản phẩm trong giỏ, áp mã ưu đãi và tính phí giao hàng' },
  { group: '2. Giỏ hàng & Đơn hàng', nameVi: 'Thanh toán đơn hàng', primaryPath: '/checkout', aliases: '', audience: 'Khách hàng', description: 'Thanh toán VietQR, COD, Ví ROAR, tích điểm và xuất hóa đơn VAT' },
  { group: '2. Giỏ hàng & Đơn hàng', nameVi: 'Tra cứu đơn hàng', primaryPath: '/tra-cuu-don-hang', aliases: '/track-order, /order-track, /order-tracking, /orders/track', audience: 'Khách hàng', description: 'Kiểm tra trạng thái xử lý, mẻ rang và vận chuyển đơn hàng' },
  { group: '2. Giỏ hàng & Đơn hàng', nameVi: 'Hỗ trợ đơn hàng & Đổi trả (RMA)', primaryPath: '/ho-tro-don-hang', aliases: '/rma', audience: 'Khách hàng', description: 'Gửi yêu cầu đổi trả, bảo hành hoặc khiếu nại chất lượng' },

  // 3. Tài khoản, ROAR Club, Thẻ Thành Viên & Thẻ Hàng Xóm
  { group: '3. Tài khoản & Thành viên', nameVi: 'Tài khoản Thành viên & Ví ROAR', primaryPath: '/tai-khoan', aliases: '/account', audience: 'Thành viên', description: 'Quản lý đơn hàng, Ví ROAR, Tặng điểm P2P, Bình hạt tại nhà, Vouchers & Hạng thẻ' },
  { group: '3. Tài khoản & Thành viên', nameVi: 'Thẻ Thành Viên ROAR Club (RC26)', primaryPath: '/the-thanh-vien', aliases: '', audience: 'Thành viên', description: 'Quy chế thống nhất ROAR Club & đăng ký cấp thẻ RC26 (-10%)' },
  { group: '3. Tài khoản & Thành viên', nameVi: 'Thẻ Hàng Xóm ROAR (RN26)', primaryPath: '/the-hang-xom', aliases: '', audience: 'Cư dân / Văn phòng lân cận', description: 'Quy chế Thẻ Hàng Xóm RN26 (-12% + freeship 0₫) & Giải Đấu Hàng Xóm Theo Tuần' },
  { group: '3. Tài khoản & Thành viên', nameVi: 'Trang Trại ROAR & Thành Viên Nông Trại', primaryPath: '/trang-trai-roar', aliases: '/farm-membership', audience: 'Thành viên', description: 'Nhận nuôi cây cà phê & đồng hành cùng nông trại ROAR' },
  { group: '3. Tài khoản & Thành viên', nameVi: 'Mời bạn & Kích hoạt Thành viên QR nhanh', primaryPath: '/moi-ban', aliases: '/invite, /invite/:code, /ref/:code, /join, /join/:code, /qr, /qr/:code, /thanh-vien-nhanh', audience: 'Khách mới / Thành viên', description: 'Quét QR kích hoạt thành viên nhanh & nhận thưởng giới thiệu' },
  { group: '3. Tài khoản & Thành viên', nameVi: 'Mini-Shop Đại Sứ Thương Hiệu (Affiliate)', primaryPath: '/dai-su', aliases: '/dai-su/:code, /ambassador, /ambassador/:code', audience: 'Đại sứ / KOC', description: 'Trang bán hàng cá nhân hóa theo mã đại sứ có ghi nhận hoa hồng' },

  // 4. Mini-Game & Đấu Trường
  { group: '4. Mini-Game & Đấu Trường', nameVi: 'Đấu Trường Mini-Game ROAR Play', primaryPath: '/play', aliases: '/play/:gameSlug, /games, /games/:gameSlug, /tro-choi, /tro-choi/:gameSlug, /roar-play, /roar-play/:gameSlug', audience: 'Thành viên', description: '15+ mini-game cà phê (Domino, Cờ Đam, Connect 4, Simon, Typing...) & BXH Giải Đấu Hàng Xóm Tuần' },
  { group: '4. Mini-Game & Đấu Trường', nameVi: 'ROAR Cube 3D (Toàn màn hình)', primaryPath: '/roar-cube', aliases: '/roar-cube/*, /game, /game/*', audience: 'Thành viên', description: 'Trò chơi 3D tương tác toàn màn hình săn điểm ROAR' },
  { group: '4. Mini-Game & Đấu Trường', nameVi: 'Đấu Trường Trực Tuyến 1v1 (Live PvP)', primaryPath: '/pvp', aliases: '/pvp/:roomCode, /dau-truc-tiep, /dau-truc-tiep/:roomCode', audience: 'Tất cả / Thành viên', description: 'Phòng đấu thời gian thực 1v1 (Caro 15×15, Connect 4, Cờ Vua 6×6, Coffee Quiz) qua link mời bạn bè' },
  { group: '4. Mini-Game & Đấu Trường', nameVi: 'Phòng Đấu Quán (Café Arena)', primaryPath: '/phong-dau-quan', aliases: '/phong-dau-quan/:code, /cafe-arena, /cafe-arena/:code', audience: 'Nhóm tại quán', description: 'Tạo phòng đấu trực tiếp giữa bạn bè ngay tại quán cà phê' },
  { group: '6. Học Viện, Lab & Hệ Sinh Thái Mới', nameVi: 'Học Viện Cà Phê & Chứng Chỉ Điện Tử ROAR', primaryPath: '/academy', aliases: '/hoc-vien', audience: 'Home Brewer / Barista / Roaster / Chủ quán', description: '4 lộ trình đào tạo thực chiến (16 bài học) kèm bài kiểm tra và cấp Chứng Chỉ Điện Tử có mã xác thực công khai' },
  { group: '6. Học Viện, Lab & Hệ Sinh Thái Mới', nameVi: 'Tra Cứu & Xác Thực Chứng Chỉ ROAR', primaryPath: '/verify-cert', aliases: '/verify-cert/:code, /xac-thuc-chung-chi, /xac-thuc-chung-chi/:code', audience: 'Công khai', description: 'Cổng xác thực điện tử công khai mã chứng chỉ ROAR-CERT-...' },
  { group: '6. Học Viện, Lab & Hệ Sinh Thái Mới', nameVi: 'Phòng Lab Âm Thanh Rang & Đánh Sữa (Acoustic Lab)', primaryPath: '/phan-tich-am-thanh', aliases: '/acoustic-lab', audience: 'Thợ rang / Barista', description: 'Phân tích phổ FFT qua Microphone: đếm tiếng nổ First Crack tính DTR% và đo dải tần "xé giấy" đánh sữa Microfoam' },
  { group: '6. Học Viện, Lab & Hệ Sinh Thái Mới', nameVi: 'Chợ Thiết Bị Cũ Kiểm Định & Định Giá Khấu Hao', primaryPath: '/cho-thiet-bi-cu', aliases: '/equipment-exchange', audience: 'Chủ quán / Home Barista', description: 'Ký gửi, mua bán máy pha Espresso/máy xay/máy rang cũ đã kiểm định cùng công cụ định giá khấu hao tự động' },
  { group: '6. Học Viện, Lab & Hệ Sinh Thái Mới', nameVi: 'Điều Hướng Hệ Sinh Thái Thông Minh (Smart Navigator)', primaryPath: '/tim-nhanh', aliases: '/navigator', audience: 'Tất cả', description: 'Nhập tình huống thực tế nhận ngay lộ trình 3 bước dẫn thẳng tới công cụ, khóa học, game và sản phẩm phù hợp' },
  { group: '6. Học Viện, Lab & Hệ Sinh Thái Mới', nameVi: 'Chat CSKH Trực Tiếp & Chốt Đơn Trong Chat', primaryPath: '/support-chat', aliases: '/ho-tro-truc-tuyen', audience: 'Khách hàng / B2B', description: 'Trò chuyện thời gian thực với chuyên viên ROAR, nhận voucher và giỏ hàng gợi ý thanh toán 1 chạm' },
  { group: '6. Học Viện, Lab & Hệ Sinh Thái Mới', nameVi: 'Đo Màu Hạt Rang Agtron & Độ Đồng Đều Cỡ Xay (µm)', primaryPath: '/do-mau-hat-rang', aliases: '/roast-color-grind-lab', audience: 'Thợ rang / Barista', description: 'Đo màu rang Agtron 25–95 hiệu chuẩn cân bằng trắng và phân tích phổ hạt mịn Fines / Boulders theo chuẩn micron' },
  { group: '6. Học Viện, Lab & Hệ Sinh Thái Mới', nameVi: 'Bản Đồ Quán Đối Tác ROAR & Hộ Chiếu Tích Mộc', primaryPath: '/ban-do-quan-roar', aliases: '/cafe-explorer', audience: 'Cộng đồng / Khách hàng', description: 'Bản đồ quán đối tác pha hạt ROAR sắp xếp theo GPS kèm hộ chiếu tích 4 mộc đổi túi hạt 250g miễn phí' },
  { group: '6. Học Viện, Lab & Hệ Sinh Thái Mới', nameVi: 'Tạo Thẻ Công Thức Visual 9:16 + Mã QR', primaryPath: '/tao-the-cong-thuc', aliases: '/recipe-card-studio', audience: 'Barista / Home Brewer', description: 'Tạo thẻ Infographic công thức pha chế 9:16 / 1:1 kèm radar 5 trục và QR mở thẳng Đồng Hồ Pha Chế' },
  { group: '6. Học Viện, Lab & Hệ Sinh Thái Mới', nameVi: 'Cà Phê Theo Thời Tiết & Bù Trừ Độ Ẩm Máy Xay', primaryPath: '/ca-phe-theo-thoi-tiet', aliases: '/weather-brew', audience: 'Tất cả / Barista', description: 'Đọc thời tiết & độ ẩm trực tiếp từ Open-Meteo để bù trừ cỡ xay Barista và gợi ý đồ uống phù hợp' },
  { group: '6. Học Viện, Lab & Hệ Sinh Thái Mới', nameVi: 'Thiệp Quà Tặng Giọng Nói QR Dán Túi Cà Phê', primaryPath: '/qua-ca-nhan-hoa', aliases: '/voice-gift, /voice-gift/:code', audience: 'Khách mua quà / Doanh nghiệp', description: 'Thu âm lời chúc tối đa 30 giây, xuất tem dán QR lên túi cà phê để người nhận quét nghe giọng thật' },

  // 5. Cộng đồng & Viral
  { group: '5. Cộng Đồng & Viral', nameVi: 'Bảng tin Cộng đồng ROAR', primaryPath: '/cong-dong', aliases: '/community', audience: 'Cộng đồng', description: 'Không gian giao lưu, chia sẻ trải nghiệm và hoạt động cộng đồng' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Bức Tường Cà Phê Treo', primaryPath: '/ca-phe-treo', aliases: '/suspended-coffee', audience: 'Cộng đồng', description: 'Treo lời nhắn & tài trợ ly cà phê thật (đồng bộ server + sinh mã quầy ROAR-TREO)' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Hộ Chiếu 8 Vùng Cà Phê Việt Nam', primaryPath: '/ho-chieu-ca-phe', aliases: '/passport', audience: 'Thành viên', description: 'Đóng mộc 8 vùng nguyên liệu, tự động quét đơn hàng ROAR & xác thực mã lô rang' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Gom Đơn Nhóm Văn Phòng', primaryPath: '/mua-chung', aliases: '/group-order', audience: 'Văn phòng / Nhóm', description: 'Tạo phòng gom đơn nhóm chia món, hỗ trợ bật Thẻ Hàng Xóm (-12% & freeship 0₫)' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Công Thức Pha Chế Cộng Đồng', primaryPath: '/cong-thuc', aliases: '/recipes', audience: 'Cộng đồng', description: 'Chia sẻ công thức pha chế kèm nút 1 chạm nạp thẳng vào Đồng Hồ Pha Chế' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Hợp Gu Cà Phê (Coffee Match)', primaryPath: '/hop-gu-ca-phe', aliases: '/coffee-match', audience: 'Cộng đồng', description: 'Ghép đôi kiểm tra độ hợp gu cà phê cùng bạn bè' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Đại Chiến Bộ Lạc Linh Vật', primaryPath: '/dai-chien-bo-lac', aliases: '/clan-war', audience: 'Thành viên', description: 'Đua điểm theo bộ lạc linh vật ROAR' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Giải Đấu Tuần Cộng Đồng', primaryPath: '/giai-dau-tuan', aliases: '/weekly-tournament', audience: 'Thành viên', description: 'Bảng xếp hạng thi đấu cộng đồng theo tuần' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Bộ Sưu Tập Linh Vật Blind Box', primaryPath: '/bo-suu-tap-linh-vat', aliases: '/blind-box', audience: 'Thành viên', description: 'Mở hộp mù sưu tầm linh vật ROAR' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Tổ Đội Điểm Danh (Squad Streak)', primaryPath: '/to-doi-diem-danh', aliases: '/squad-streak', audience: 'Nhóm bạn', description: 'Giữ chuỗi điểm danh nhóm để nhân điểm thưởng' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Chém Giá Tập Thể (Group Slash)', primaryPath: '/chem-gia-tap-the', aliases: '/group-slash', audience: 'Cộng đồng', description: 'Mời bạn bè cùng giảm giá sâu cho sản phẩm nổi bật' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Săn Mẻ Rang Mới (Live Roast Drop)', primaryPath: '/san-me-rang-moi', aliases: '/live-roast-drop', audience: 'Khách hàng', description: 'Đặt suất các lô rang giới hạn vừa hạ mẻ' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Đấu Giá Micro-Lot Trực Tiếp', primaryPath: '/dau-gia', aliases: '/live-auction', audience: 'Người sành cà phê', description: 'Đấu giá trực tuyến các lô cà phê đặc sản số lượng cực hiếm' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Thử Thách Thói Quen 7 Ngày', primaryPath: '/thu-thach-7-ngay', aliases: '/7-day-challenge', audience: 'Thành viên', description: 'Hoàn thành thói quen thưởng thức cà phê lành mạnh trong 7 ngày' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Phòng Thử Nếm Cộng Đồng (Cupping Room)', primaryPath: '/phong-thu-nem', aliases: '/cupping-room', audience: 'Cộng đồng', description: 'Chấm điểm và so sánh cảm quan các lô cà phê' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Bình Chọn Gu Mỗi Ngày', primaryPath: '/binh-chon-gu', aliases: '/daily-poll', audience: 'Cộng đồng', description: 'Khảo sát nhanh gu cà phê hàng ngày nhận điểm thưởng' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Tạo Thẻ Gu Story 9:16', primaryPath: '/the-gu-story', aliases: '/story-card', audience: 'Cộng đồng', description: 'Tạo ảnh Story cá tính cà phê chuẩn tỷ lệ 9:16 chia sẻ mạng xã hội' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Tổng Kết Gu Cà Phê (ROAR Wrapped)', primaryPath: '/roar-wrapped', aliases: '/tong-ket-gu-ca-phe', audience: 'Thành viên', description: 'Bản tổng kết hành trình thưởng thức cà phê cá nhân' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Mốc Thưởng Giới Thiệu (Referral)', primaryPath: '/referral', aliases: '', audience: 'Thành viên', description: 'Theo dõi số lượng bạn bè đã mời và mở khóa mốc thưởng' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Rút Quẻ Cà Phê (Coffee Tarot)', primaryPath: '/rut-que-ca-phe', aliases: '/tarot', audience: 'Cộng đồng', description: 'Rút quẻ năng lượng ngày mới gợi ý món cà phê phù hợp' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Nhắc Hết Hạt & Quà Sinh Nhật', primaryPath: '/nhac-het-hat', aliases: '/restock', audience: 'Thành viên', description: 'Nhắc lịch tái đặt thông minh và đặc quyền tháng sinh nhật' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Chia Lộc Lì Xì Cà Phê', primaryPath: '/chia-loc', aliases: '/lucky-envelope, /lucky-envelope/:code', audience: 'Cộng đồng', description: 'Tạo phong bao chia lộc điểm & voucher cho nhóm bạn' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Bản Đồ Check-in ROAR Việt Nam', primaryPath: '/ban-do-roar', aliases: '/vietnam-map', audience: 'Cộng đồng', description: 'Check-in tỉnh thành và theo dõi dấu chân cộng đồng ROAR' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Kho Huy Hiệu Linh Vật', primaryPath: '/huy-hieu', aliases: '/badges', audience: 'Thành viên', description: 'Xem các huy hiệu thành tựu và khung avatar đã mở khóa' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Hỏi Đáp Cùng Roaster', primaryPath: '/hoi-dap-roaster', aliases: '/ask-roaster', audience: 'Cộng đồng', description: 'Gửi câu hỏi kỹ thuật rang xay và pha chế cho chuyên gia ROAR' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Sự Kiện & Workshop ROAR', primaryPath: '/su-kien-roar', aliases: '/events', audience: 'Cộng đồng', description: 'Lịch workshop pha chế, cupping và sự kiện cộng đồng' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Tường Ảnh Đánh Giá Xác Thực', primaryPath: '/anh-danh-gia', aliases: '/photo-reviews', audience: 'Khách hàng', description: 'Hình ảnh thực tế và nhận xét từ khách hàng đã mua' },
  { group: '5. Cộng Đồng & Viral', nameVi: 'Bảng Xếp Hạng Thành Viên', primaryPath: '/bang-xep-hang-thanh-vien', aliases: '/members', audience: 'Cộng đồng', description: 'Vinh danh thành viên tích cực nhất hệ sinh thái ROAR' },

  // 6. Quà tặng & Doanh nghiệp
  { group: '6. Quà Tặng & Gift Hub', nameVi: 'Trung Tâm Quà Tặng ROAR Gift Hub', primaryPath: '/gift', aliases: '', audience: 'Khách hàng / Doanh nghiệp', description: 'Tổng hợp toàn bộ giải pháp tặng quà cá nhân và doanh nghiệp' },
  { group: '6. Quà Tặng & Gift Hub', nameVi: 'Studio Thiết Kế Quà Tặng Nhanh', primaryPath: '/gift/studio', aliases: '/gift/quick', audience: 'Khách hàng', description: 'Tạo thiệp chúc, lời nhắn và chọn hộp quà trong 60 giây' },
  { group: '6. Quà Tặng & Gift Hub', nameVi: 'Kho Mẫu Thiệp Quà Tặng', primaryPath: '/gift/templates', aliases: '', audience: 'Khách hàng', description: 'Các mẫu thiệp theo dịp lễ, sinh nhật, tri ân' },
  { group: '6. Quà Tặng & Gift Hub', nameVi: 'Thiệp Quà Điện Tử', primaryPath: '/gift/card', aliases: '/gift/cards', audience: 'Khách hàng', description: 'Gửi thiệp chúc mừng đính kèm mã quà tặng điện tử' },
  { group: '6. Quà Tặng & Gift Hub', nameVi: 'Gian Hàng Quà Tặng', primaryPath: '/gift/shop', aliases: '', audience: 'Khách hàng', description: 'Danh sách các set quà có sẵn giao nhanh' },
  { group: '6. Quà Tặng & Gift Hub', nameVi: 'Tự Phối Hộp Quà (Gift Box)', primaryPath: '/gift/box', aliases: '', audience: 'Khách hàng', description: 'Tùy biến thành phần hộp quà theo ngân sách' },
  { group: '6. Quà Tặng & Gift Hub', nameVi: 'Chọn Quà Theo Tính Cách', primaryPath: '/gift/personality', aliases: '', audience: 'Khách hàng', description: 'Gợi ý set quà đúng gu tính cách người nhận' },
  { group: '6. Quà Tặng & Gift Hub', nameVi: 'Lịch Nhắc Tặng Quà', primaryPath: '/gift/calendar', aliases: '', audience: 'Thành viên', description: 'Lưu các ngày kỷ niệm quan trọng và nhắc chuẩn bị quà' },
  { group: '6. Quà Tặng & Gift Hub', nameVi: 'Quà Tặng Doanh Nghiệp (Trong Gift Hub)', primaryPath: '/gift/business', aliases: '', audience: 'Doanh nghiệp', description: 'Báo giá quà tặng in logo doanh nghiệp số lượng lớn' },
  { group: '6. Quà Tặng & Gift Hub', nameVi: 'Mở Hộp Quà Điện Tử (Unboxing)', primaryPath: '/gift/:token', aliases: '', audience: 'Người nhận quà', description: 'Trải nghiệm mở thiệp và nhận quà điện tử qua đường dẫn riêng' },
  { group: '6. Quà Tặng & Gift Hub', nameVi: 'Quà Tặng Của Tôi', primaryPath: '/account/gifts', aliases: '', audience: 'Thành viên', description: 'Quản lý danh sách quà đã gửi và đã nhận' },
  { group: '6. Quà Tặng & Gift Hub', nameVi: 'Thẻ Quà Tặng Điện Tử (E-Gift Card)', primaryPath: '/the-qua-tang', aliases: '/e-gift-card', audience: 'Khách hàng', description: 'Phát hành và nạp mã thẻ quà tặng điện tử ROAR' },
  { group: '6. Quà Tặng & Gift Hub', nameVi: 'Quà Tặng Doanh Nghiệp & Tết', primaryPath: '/qua-tang-doanh-nghiep', aliases: '/corporate-gifts', audience: 'Doanh nghiệp', description: 'Catalogue hộp quà doanh nghiệp, in khắc logo và xuất VAT' },

  // 7. Coffee Lab & Tiện Ích Người Dùng
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Trung Tâm Toàn Bộ Tiện Ích', primaryPath: '/tien-ich', aliases: '/tools, /cho-user, /cho-nguoi-dung, /cho-barista, /cho-quan, /cho-chu-quan, /cho-b2b, /cho-dai-ly, /cho-quan-tri', audience: 'Tất cả vai trò', description: 'Danh bạ toàn bộ công cụ theo vai trò + Gợi ý món theo khung giờ thực tế & nút Xuất Excel' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Coffee Lab & Trắc Nghiệm Tìm Gu', primaryPath: '/coffee-lab', aliases: '/tim-gu-ca-phe', audience: 'Khách hàng', description: 'Phòng thí nghiệm hương vị & bài test xác định gu cà phê' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Đồng Hồ Hướng Dẫn Pha Chế', primaryPath: '/dong-ho-pha-che', aliases: '/brew-timer', audience: 'Khách hàng / Barista', description: 'Bộ đếm từng bước rót nước (Phin/V60/Espresso/Cold Brew), nhận nạp công thức cộng đồng 1 chạm' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Lịch Caffeine & Nhật Ký Uống Hôm Nay', primaryPath: '/lich-caffeine', aliases: '/caffeine-planner', audience: 'Khách hàng', description: 'Tính thời gian bán rã caffeine, giờ cắt ngủ ngon & ghi nhận ly uống thực tế' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Xác Thực Chính Hãng Mã Vạch GS1', primaryPath: '/xac-thuc-gs1', aliases: '/verify-gs1', audience: 'Khách hàng', description: 'Kiểm tra checksum EAN-13 chuẩn GS1 Việt Nam & truy xuất SKU' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Thước Cỡ Xay 1:1 & Tỷ Lệ Pha', primaryPath: '/thuoc-co-xay-ty-le-pha', aliases: '/grind-ratio-studio', audience: 'Barista / Home Brewer', description: 'So sánh hạt bột 220–1200µm, quy đổi Click máy xay & tính giá thành mỗi ly' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Lịch Nhắc Uống Cà Phê Giọng Nói', primaryPath: '/lich-nhac-giong-noi', aliases: '/voice-reminders', audience: 'Khách hàng', description: 'Đặt lịch nhắc giờ uống cà phê, uống nước kèm giọng đọc' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Phòng Rang Ảo Tương Tác', primaryPath: '/phong-rang-ao', aliases: '/roast-lab', audience: 'Khách hàng / Barista', description: 'Mô phỏng đường cong nhiệt độ và mức độ rang Light–Dark' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Hôm Nay Uống Gì (Mood Picker)', primaryPath: '/hom-nay-uong-gi', aliases: '/mood-picker', audience: 'Khách hàng', description: 'Gợi ý thức uống ROAR theo tâm trạng hiện tại' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Ghép Cặp Cà Phê & Hạt Dinh Dưỡng', primaryPath: '/ghep-cap-ca-phe-hat', aliases: '/coffee-pairing', audience: 'Khách hàng', description: 'Kết hợp hương vị cà phê cùng hạt rang, trái cây sấy và cacao' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Studio Tự Phối Trộn (Custom Blend)', primaryPath: '/tu-phoi-tron', aliases: '/custom-blend', audience: 'Khách hàng / Quán', description: 'Tự pha tỷ lệ Arabica/Robusta/Culi theo khẩu vị riêng' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Bác Sĩ Pha Chế (Troubleshooter)', primaryPath: '/bac-si-pha-che', aliases: '/barista-doctor', audience: 'Home Brewer / Barista', description: 'Chẩn đoán lỗi đắng gắt, chua gắt, loãng nước và cách khắc phục' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Bánh Xe Hương Vị SCA', primaryPath: '/banh-xe-huong-vi', aliases: '', audience: 'Khách hàng / Barista', description: 'Khám phá phổ nốt hương cà phê trực quan' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Thiết Kế Hộp Quà (Coffee Lab)', primaryPath: '/hop-qua-tang', aliases: '', audience: 'Khách hàng', description: 'Phối nhanh hộp quà cà phê trong Coffee Lab' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Lịch Dinh Dưỡng & Cà Phê 7 Ngày', primaryPath: '/dinh-duong-7-ngay', aliases: '/nutrition-planner', audience: 'Khách hàng', description: 'Tính khẩu phần hạt dinh dưỡng, đạm thực vật và giờ cắt caffeine' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'AI Barista Lens (Soi Hạt Cà Phê)', primaryPath: '/ai-barista-lens', aliases: '/soi-hat-ca-phe, /barista-lens', audience: 'Khách hàng / Barista', description: 'Chụp ảnh hạt/bột/tách cà phê để phân tích chất lượng chiết xuất' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Studio Xem Bao Bì 3D', primaryPath: '/3d-studio', aliases: '/xem-3d', audience: 'Khách hàng / B2B', description: 'Xoay mô hình bao bì ROAR 3D tương tác trực tiếp' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Chia Tiền Cà Phê Nhóm + VietQR', primaryPath: '/chia-tien-ca-phe-nhom', aliases: '/tien-ich-ca-phe', audience: 'Văn phòng / Nhóm', description: 'Chia bill, phí ship & mã giảm giá kèm VietQR riêng cho từng người' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Tủ Hạt Cà Phê Tại Nhà & Độ Tươi Degas', primaryPath: '/tu-hat-ca-phe-tai-nha', aliases: '', audience: 'Home Brewer', description: 'Theo dõi ngày rang, cửa sổ đỉnh hương vị và nhắc hết hạt' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Thẻ Gu Cà Phê Cá Nhân (PNG)', primaryPath: '/the-gu-ca-phe-ca-nhan', aliases: '', audience: 'Khách hàng', description: 'Tạo thẻ sở thích đá/đường/cà phê xuất ảnh PNG đưa Barista' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Theo Dõi Caffeine & Ngân Sách', primaryPath: '/theo-doi-caffeine-ngan-sach', aliases: '', audience: 'Khách hàng', description: 'So sánh chi tiêu tự pha tại nhà vs mua ngoài quán' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'ROAR Focus Café (Lo-fi & Pomodoro)', primaryPath: '/roar-focus-cafe', aliases: '', audience: 'Khách hàng', description: 'Không gian âm thanh quán cà phê & bộ đếm tập trung làm việc' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Vòng Quay Chọn Món Hôm Nay', primaryPath: '/quay-mon-hom-nay', aliases: '', audience: 'Khách hàng', description: 'Quay ngẫu nhiên thức uống khi phân vân không biết uống gì' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Gian Hàng Đổi Điểm Flash (ROAR Points Flash Store)', primaryPath: '/doi-diem-flash', aliases: '/points-flash-store', audience: 'Thành viên ROAR', description: 'Đổi điểm ROAR lấy quà, phin giấy, freeship và voucher số lượng giới hạn cập nhật thật theo tồn kho' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Sổ Nhật Ký Chiết Xuất & Biểu Đồ SCA', primaryPath: '/nhat-ky-pha-che', aliases: '/brew-journal', audience: 'Home Brewer / Barista', description: 'Ghi chép thông số pha, chấm tọa độ lên SCA Brewing Control Chart (TDS vs EY%) và xuất CSV' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Bộ Quy Đổi Pha Chế & Pha Loãng Cold Brew', primaryPath: '/quy-doi-pha-che', aliases: '/coffee-converter', audience: 'Home Brewer / Barista', description: 'Quy đổi đơn vị pha chế, tỷ lệ nước/đá, nhiệt độ °C/°F và pha loãng cốt Cold Brew theo TDS%' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Tư Vấn Bảo Quản Hạt & Trữ Đông Specialty', primaryPath: '/bao-quan-ca-phe', aliases: '/bean-storage', audience: 'Khách hàng / Barista', description: 'Tính đỉnh hương vị theo vùng khí hậu Việt Nam và hướng dẫn trữ đông hạt Specialty -18°C' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Phòng R&D Món Mới Theo Mùa & Thẻ Quầy Bar PNG', primaryPath: '/rd-cong-thuc-mua', aliases: '/seasonal-rd-lab', audience: 'Chủ quán / Barista', description: 'Xây dựng công thức món theo mùa, tính giá vốn COGS/lợi nhuận và xuất ảnh PNG thẻ pha chế' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'AI Chẩn Đoán Ảnh Pha Chế & Crema (Barista Vision)', primaryPath: '/chan-doan-anh-pha-che', aliases: '/barista-vision', audience: 'Home Brewer / Barista', description: 'Chụp ảnh tách Espresso, Crema, bột xay hoặc V60 để AI phân tích chiết xuất và gợi ý tinh chỉnh' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Bảng Menu TV Quán Cà Phê Toàn Màn Hình', primaryPath: '/menu-tv-quan', aliases: '/cafe-tv-menu', audience: 'Chủ quán F&B', description: 'Hiển thị thực đơn quán trên TV/iPad toàn màn hình kèm đồng hồ live, mã QR gọi món và đồng bộ đám mây' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Chia Bill & Quỹ Hạt Nhóm Văn Phòng (Office Pool)', primaryPath: '/chia-bill-van-phong', aliases: '/office-coffee-pool', audience: 'Văn phòng / Nhóm', description: 'Tính sản lượng kg hạt/tháng, chi phí từng ly, chia quỹ nhóm và chép tin chốt đơn Zalo 1 chạm' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Thử Thách 7 Ngày Uống Cà Phê Chuẩn Khoa Học', primaryPath: '/thu-thach-khoa-hoc-7-ngay', aliases: '/7-day-coffee-challenge', audience: 'Khách hàng', description: 'Theo dõi nhịp sinh học Cortisol, kiểm soát ≤300mg caffeine/ngày, nước lọc 1:1 & nhận chứng nhận PNG' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Trợ Lý Định Giá Rang Gia Công & Đóng Gói OEM', primaryPath: '/dinh-gia-oem', aliases: '/oem-cost-estimator', audience: 'Đối tác B2B / OEM', description: 'Dự toán chi phí rang gia công, tỷ lệ phối trộn, hao hụt rang, bao bì và biên lợi nhuận từng túi OEM' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'ROAR Morning Radio · Bản Tin Cà Phê Sáng', primaryPath: '/radio-sang-roar', aliases: '/morning-radio', audience: 'Khách hàng', description: 'Nghe bản tin sáng bằng giọng đọc AI tiếng Việt kết hợp âm thanh máy pha Espresso và mưa Đà Lạt' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Bản Đồ Mùa Vụ & Thổ Nhưỡng 6 Vùng Cà Phê Việt Nam', primaryPath: '/ban-do-mua-vu-ca-phe', aliases: '/harvest-calendar', audience: 'Tất cả', description: 'Bản đồ vệ tinh tương tác 6 vùng trồng cà phê Việt Nam theo lịch thu hoạch 12 tháng và nốt hương' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Chuẩn Hóa Đánh Bọt Sữa & Phối Sữa Hạt (Milk Steaming Lab)', primaryPath: '/chuan-hoa-sua-danh-bot', aliases: '/milk-steaming-lab', audience: 'Barista / Chủ quán', description: 'Tra cứu nhiệt độ đánh bọt microfoam (°C), chống tách lớp sữa hạt Oatly/hạnh nhân/đậu nành và tính thùng sữa tuần' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Bộ Thử Nếm Mù & Triangulation Cuối Tuần (Blind Tasting Kit)', primaryPath: '/thu-nem-mu-ca-phe', aliases: '/blind-tasting-kit', audience: 'Khách hàng / Nhóm bạn', description: 'Tổ chức buổi thử nếm mù 2–8 người mã ẩn A/B/C chuẩn SCA, đếm giờ 4 phút, chấm điểm mù & tải bảng kết quả PNG' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Tính Cỡ Xay & Chuẩn Hóa Chiết Xuất (Grind Dial-In)', primaryPath: '/chuan-hoa-chiet-xuat', aliases: '/grind-dial-in', audience: 'Home Brewer / Barista', description: 'Tra cứu dải micron (µm), hướng xoay click và cách xử lý ly quá chua, đắng khét hoặc nghẹt dòng cho Phin/Espresso/V60' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Tạo Standee Wi-Fi QR & Menu Để Bàn Quán (In A5)', primaryPath: '/tao-standee-wifi-quan', aliases: '/partner-wifi-standee', audience: 'Chủ quán F&B', description: 'Tạo biển để bàn chuẩn A5 (PNG) tích hợp mã QR tự động kết nối Wi-Fi và 6 món signature cho quán đối tác' },
  { group: '7. Coffee Lab & Tiện Ích', nameVi: 'Công Cụ Rút Gọn Link ROAR', primaryPath: '/rut-gon-link', aliases: '/shorten, /s/:slug', audience: 'Thành viên / Đại sứ', description: 'Tạo đường dẫn rút gọn thương hiệu ROAR để chia sẻ' },

  // 8. Chuỗi Quán ROAR Café & Bộ 22 Công Cụ F&B
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Quản Lý Chuỗi ROAR Café & Kho BOM', primaryPath: '/roar-cafe-chain', aliases: '/quan-ly-chuoi-roar-cafe, /chuoi-roar-cafe-bom', audience: 'Chủ quán / Vận hành', description: 'Quản trị điểm bán, công thức định lượng BOM, trừ kho tự động & đơn QR tại quầy' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'QR Self-Order & Mời Cà Phê Liên Bàn', primaryPath: '/dat-mon/:storeCode', aliases: '/qr-order/:storeCode', audience: 'Khách tại quán', description: 'Quét QR gọi món, Mời Cà Phê Liên Bàn kèm thiệp, áp Thẻ Hàng Xóm -12%, Hẹn giờ & Tích tem 9+1' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Quản Lý Chuỗi Quán Đa Chi Nhánh', primaryPath: '/chuoi-quan-chi-nhanh', aliases: '/multi-branch-cafe', audience: 'Chủ chuỗi quán', description: 'So sánh doanh thu, định mức nguyên liệu và tồn kho liên chi nhánh' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Hệ Thống Điểm Bán, Dự Báo Độ Đông & Giờ Trầm -15%', primaryPath: '/diem-ban', aliases: '/stores', audience: 'Khách hàng', description: 'Tìm quán ROAR gần nhất, xem biểu đồ độ đông theo giờ & săn mã Giờ Trầm ROARCHILL15 (-15%)' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Dự Toán Lợi Nhuận Quán Café', primaryPath: '/du-toan-quan-cafe', aliases: '/tinh-loi-nhuan-quan, /cafe-calculator', audience: 'Chủ quán', description: 'Tính giá vốn ly, điểm hòa vốn và biên lợi nhuận hàng tháng' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Trung Tâm 22 Công Cụ Quán F&B', primaryPath: '/cong-cu-quan-fnb', aliases: '/fnb-toolkit', audience: 'Chủ quán / Barista', description: 'Tổng hợp toàn bộ 22 công cụ vận hành quầy bar chuyên nghiệp' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Dự Báo Nguyên Liệu & Đặt Hàng (Par Level)', primaryPath: '/du-bao-nguyen-lieu', aliases: '', audience: 'Chủ quán', description: 'Cảnh báo định mức tồn tối thiểu và đề xuất đặt nhập' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Checklist Giao Ca Quầy Bar', primaryPath: '/checklist-giao-ca', aliases: '', audience: 'Barista / Quản lý', description: 'Danh mục kiểm tra mở ca, giao ca và vệ sinh máy' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Lịch Ca & Tính Lương Nhân Sự', primaryPath: '/lich-ca-tinh-luong', aliases: '', audience: 'Chủ quán', description: 'Xếp ca làm việc và tổng hợp bảng lương giờ' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Tính Giá Bán Trên App Giao Hàng', primaryPath: '/tinh-gia-app-giao-hang', aliases: '', audience: 'Chủ quán', description: 'Tính giá menu trên GrabFood/ShopeeFood sau chiết khấu & quảng cáo' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Tạo Thẻ Tích Điểm & Voucher Quán', primaryPath: '/tao-the-tich-diem', aliases: '', audience: 'Chủ quán', description: 'Thiết kế và in thẻ tích tem khách hàng thân thiết' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Tạo Biển QR Wi-Fi & VietQR Quầy', primaryPath: '/tao-bien-qr-wifi-vietqr', aliases: '', audience: 'Chủ quán', description: 'Xuất biển để bàn tích hợp QR Wi-Fi và chuyển khoản VietQR' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Sổ Dial-in Espresso Đầu Ca', primaryPath: '/so-dial-in-espresso', aliases: '', audience: 'Barista', description: 'Lưu thông số liều lượng, thời gian chiết xuất và cỡ xay hàng ngày' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Dự Toán Mở Quán CAPEX & Hoàn Vốn', primaryPath: '/du-toan-mo-quan-capex', aliases: '', audience: 'Chủ quán mới', description: 'Lập kế hoạch đầu tư thiết bị, mặt bằng và thời gian hoàn vốn' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Ma Trận Kỹ Thuật Thực Đơn (Menu Engineering)', primaryPath: '/ma-tran-menu', aliases: '', audience: 'Chủ quán', description: 'Phân loại món Ngôi sao, Bò sữa, Dấu hỏi để tối ưu lợi nhuận' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'In Tem Hạn Dùng FIFO Quầy Bar', primaryPath: '/tem-han-dung-quay-bar', aliases: '', audience: 'Barista', description: 'Tạo và in tem nhãn ngày mở nắp, hạn sử dụng nguyên liệu' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Mô Phỏng Hiệu Quả Khuyến Mãi', primaryPath: '/mo-phong-khuyen-mai', aliases: '', audience: 'Chủ quán', description: 'Tính tác động giảm giá/combo lên lợi nhuận ròng' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Nhật Ký Hủy Hàng & Thất Thoát', primaryPath: '/nhat-ky-huy-hang', aliases: '', audience: 'Quản lý quán', description: 'Ghi nhận nguyên liệu hỏng, đổ vỡ và quy đổi chi phí' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Tạo Biển Đánh Giá QR Google Maps', primaryPath: '/tao-bien-danh-gia-qr', aliases: '', audience: 'Chủ quán', description: 'Thiết kế standee kêu gọi khách đánh giá 5 sao qua mã QR' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Báo Cáo Lãi Lỗ Quán (Mini P&L)', primaryPath: '/bao-cao-lai-lo-quan', aliases: '', audience: 'Chủ quán', description: 'Tổng hợp doanh thu, COGS, lương, mặt bằng và lãi ròng tháng' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Mini POS Quầy Bar', primaryPath: '/mini-pos-quay-bar', aliases: '', audience: 'Thu ngân / Barista', description: 'Tính tiền nhanh, in hóa đơn nhiệt và đẩy đơn sang KDS' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Kiểm Đếm Két Tiền Cuối Ca', primaryPath: '/kiem-dem-ket-tien', aliases: '', audience: 'Thu ngân / Quản lý', description: 'Đếm mệnh giá tiền mặt và đối soát lệch két cuối ngày' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Quy Đổi Công Thức Pha Mẻ Lớn', primaryPath: '/quy-doi-cong-thuc-me', aliases: '', audience: 'Barista', description: 'Tự động nhân tỷ lệ nguyên liệu khi ủ Cold Brew, cốt phin số lượng lớn' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Chấm Công PIN Barista & Quỹ Chia Tip Ca', primaryPath: '/cham-cong-pin-quay-bar', aliases: '', audience: 'Quản lý / Barista', description: 'Chấm công mã PIN tại quầy + chia quỹ tip theo giờ công hoặc chia đều & in phiếu' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Màn Hình Quầy Bar (KDS)', primaryPath: '/man-hinh-bar-kds', aliases: '', audience: 'Barista', description: 'Theo dõi thứ tự ly chờ pha chế theo thời gian thực' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Sổ Công Nợ Nhà Cung Cấp', primaryPath: '/so-cong-no-nha-cung-cap', aliases: '', audience: 'Chủ quán', description: 'Quản lý hóa đơn nhập sữa, đá, hạt và lịch thanh toán' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Kiểm Tra Thử Việc Barista & Cấp Chứng Chỉ QR', primaryPath: '/kiem-tra-thu-viec-barista', aliases: '', audience: 'Quản lý / Barista', description: '15 câu test SCA/ATTP, phiếu chấm thực hành A4 & tải Chứng Chỉ PNG kèm QR xác thực' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Ước Tính Điện Nước Thiết Bị Quầy Bar', primaryPath: '/uoc-tinh-dien-nuoc-thiet-bi', aliases: '', audience: 'Chủ quán', description: 'Tính điện năng tiêu thụ máy pha, máy xay, tủ mát hàng tháng' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Chấm Điểm Mặt Bằng Mở Quán Café (So Sánh 3 Vị Trí)', primaryPath: '/cham-diem-mat-bang-quan', aliases: '/cafe-location-scorecard', audience: 'Chủ quán mới', description: 'Chấm điểm 10 tiêu chí F&B, cảnh báo Red Flag, tính số ly hòa tiền nhà và so sánh 3 vị trí' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Cân Pha Chế Bluetooth & Biểu Đồ Flow-Rate', primaryPath: '/can-pha-che-bluetooth', aliases: '/bluetooth-scale', audience: 'Barista / Home Brewer', description: 'Kết nối Web Bluetooth hoặc mô phỏng rót tay, vẽ biểu đồ Weight × Flow-Rate thời gian thực' },

  // 9. B2B, Đại Lý, Xưởng Rang, Nhượng Quyền & Xuất Khẩu
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Cổng Đối Tác B2B & Mua Sỉ', primaryPath: '/partners', aliases: '/b2b, /b2b-wholesale', audience: 'Đối tác B2B', description: 'Chính sách giá sỉ cà phê rang xay cho quán, nhà hàng và khách sạn' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Chương Trình Đại Lý Phân Phối', primaryPath: '/dai-ly', aliases: '/distributor', audience: 'Nhà phân phối', description: 'Quyền lợi chiết khấu và đăng ký làm đại lý khu vực ROAR' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Cổng Đặt Hàng Đại Lý', primaryPath: '/cong-dai-ly', aliases: '/distributor-portal', audience: 'Đại lý', description: 'Cổng quản trị đơn sỉ và chính sách chiết khấu riêng cho đại lý' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Nhượng Quyền ROAR Café', primaryPath: '/nhuong-quyen-roar-cafe', aliases: '/franchise', audience: 'Nhà đầu tư', description: 'Mô hình xe cà phê, kiosk, quán chuẩn ROAR và bảng hoàn vốn' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Cà Phê Văn Phòng & Tiệc Sự Kiện', primaryPath: '/ca-phe-van-phong-su-kien', aliases: '/office-catering', audience: 'Doanh nghiệp', description: 'Cung cấp cà phê định kỳ cho văn phòng và quầy barista phục vụ sự kiện' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Lịch Rang Tuần & Ghép Mẻ Rang Sỉ 30–50kg', primaryPath: '/lich-rang-tuan', aliases: '/roast-schedule', audience: 'Chủ quán / B2B', description: 'Giữ suất mẻ rang mới trong tuần + mua chung mẻ sỉ từ 2kg hưởng giá xưởng' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Truy Xuất Nguồn Gốc Mẻ Rang', primaryPath: '/lo-rang', aliases: '/lo-rang/:code, /trace, /trace/:code, /roast-tracker, /truy-xuat-me-rang', audience: 'Khách hàng / B2B', description: 'Tra cứu ngày rang, vùng trồng, độ ẩm và hồ sơ mẻ rang' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Gia Công OEM & Nhãn Hàng Riêng', primaryPath: '/oem-export', aliases: '/oem-private-label', audience: 'Doanh nghiệp OEM', description: 'Dịch vụ rang gia công, đóng gói bao bì thương hiệu riêng và xuất khẩu' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Studio Thiết Kế Bao Bì OEM', primaryPath: '/oem-studio', aliases: '/thiet-ke-bao-bi', audience: 'Doanh nghiệp OEM', description: 'Tùy biến mockup túi cà phê, màu sắc và logo trực quan' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Tính Giá Xuất Khẩu FOB / CIF', primaryPath: '/xuat-khau-fob-cif', aliases: '/export-fob-cif', audience: 'Đối tác Xuất khẩu', description: 'Dự toán chi phí container, cước biển và báo giá xuất khẩu USD' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Giá Cà Phê Thị Trường Trực Tiếp', primaryPath: '/gia-thi-truong', aliases: '/market-prices', audience: 'Nông dân / B2B', description: 'Cập nhật giá sàn London Robusta, New York Arabica và giá Tây Nguyên' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Cổng Công Nợ B2B & Xuất Hóa Đơn VAT', primaryPath: '/cong-no-b2b', aliases: '/b2b-credit', audience: 'Khách hàng B2B', description: 'Theo dõi hạn mức công nợ Net 15/30, xuất CSV kế toán, VietQR tất toán & yêu cầu VAT' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Hợp Đồng Cung Ứng & Khóa Giá', primaryPath: '/hop-dong-khoa-gia', aliases: '/supply-contracts', audience: 'Khách hàng B2B', description: 'Quản lý hợp đồng khóa giá nguyên liệu dài hạn' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Báo Giá Điện Tử & Ký Xác Nhận', primaryPath: '/bao-gia-dien-tu', aliases: '/de-xuat/:code, /proposal/:code', audience: 'Khách hàng B2B', description: 'Xem đề xuất báo giá chi tiết và ký xác nhận trực tuyến' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Đăng Ký Bộ Mẫu Thử Quán Café', primaryPath: '/mau-thu-b2b', aliases: '/mau-thu-quan-cafe, /sample-kit', audience: 'Chủ quán mới', description: 'Đặt bộ mẫu thử nhiều gu hạt rang trước khi nhập sỉ' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Chứng Thư Kiểm Nghiệm COA Điện Tử', primaryPath: '/chung-thu-coa', aliases: '/coa, /coa/:code', audience: 'Đối tác B2B', description: 'Tra cứu và tải chứng thư chất lượng lô hàng' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Phòng Cupping SCA & Hồ Sơ Rang', primaryPath: '/cupping-lab', aliases: '/ho-so-rang', audience: 'Chuyên gia / B2B', description: 'Chấm điểm cảm quan chuẩn SCA 100 điểm và lưu hồ sơ rang' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Phòng Hóa Học Nước Pha Chế', primaryPath: '/nuoc-pha-che', aliases: '/water-chemistry', audience: 'Barista / Quán', description: 'Tính toán TDS, độ cứng GH/KH tối ưu chiết xuất cà phê' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Biên Bản Giao Nhận Điện Tử (POD)', primaryPath: '/giao-nhan-pod', aliases: '/pod/:code', audience: 'B2B / Vận chuyển', description: 'Xác nhận giao nhận hàng hóa điện tử có chữ ký & ảnh' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Bảo Trì Máy Pha & Thiết Bị QR', primaryPath: '/bao-tri-thiet-bi', aliases: '/bao-tri-thiet-bi/:unitCode, /equipment-qr, /equipment-qr/:unitCode, /bao-tri-may-pha, /equipment-care', audience: 'Chủ quán / Kỹ thuật', description: 'Quét QR máy pha theo dõi lịch vệ sinh, thay gioăng và gọi kỹ thuật' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Tạo Menu QR Cho Quán Đối Tác', primaryPath: '/tao-menu-quan', aliases: '/menu-qr-builder', audience: 'Chủ quán', description: 'Khởi tạo thực đơn điện tử quét mã QR nhanh cho quán đối tác' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Kho Tài Liệu & Media Kit Đối Tác', primaryPath: '/tai-lieu-doi-tac', aliases: '/partner-kit, /media-kit, /kho-tai-lieu', audience: 'Đại lý / Báo chí', description: 'Tải logo chính thức, ảnh sản phẩm, catalogue và POSM' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Chứng Nhận Tác Động Bền Vững ESG', primaryPath: '/chung-nhan-esg', aliases: '/esg-impact', audience: 'Doanh nghiệp', description: 'Báo cáo canh tác bền vững và giảm phát thải nông trại ROAR' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Đặt Lịch Tham Quan & Thử Nếm Xưởng Rang', primaryPath: '/dat-lich-thu-nem', aliases: '/cupping-tour', audience: 'Khách hàng / B2B', description: 'Đặt lịch trải nghiệm trực tiếp tại xưởng rang ROAR' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Bộ Quy Trình SOP & Định Lượng Barista', primaryPath: '/sop-barista', aliases: '/barista-sop', audience: 'Chủ quán / Barista', description: 'Tài liệu đào tạo pha chế chuẩn và bảng cost công thức' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Máy Đếm Lỗi Nhân Xanh Chuẩn SCA / CQI (350g)', primaryPath: '/kiem-dinh-nhan-xanh', aliases: '/green-bean-grading', audience: 'Xưởng rang / Xuất khẩu', description: 'Đếm lỗi Cat 1 & Cat 2 quy đổi Full Defect Equivalents, độ ẩm, cỡ sàng & in phiếu QC A4' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Kiểm Tra Tọa Độ Xuất Khẩu Châu Âu (EUDR GeoJSON)', primaryPath: '/eudr-xuat-khau', aliases: '/eudr-compliance', audience: 'Xuất khẩu / Nông trại', description: 'Xác thực tọa độ WGS84 6 chữ số, tính hecta polygon >4ha và tải file .geojson nộp DDS' },
  { group: '7. Tiện Ích & Công Cụ Pha Chế', nameVi: 'Tính Calo, Đường & Macro Ly Cà Phê Việt', primaryPath: '/tinh-calo-ly-ca-phe', aliases: '/coffee-calories', audience: 'Người dùng / Eat-Clean', description: 'Mô phỏng ly cà phê SVG từng lớp, tính Kcal, số viên đường, macro & đổi món Eat-Clean/Keto' },
  { group: '7. Tiện Ích & Công Cụ Pha Chế', nameVi: 'Soi Thành Phần & Kiểm Định Cà Phê Sạch Rang Mộc', primaryPath: '/soi-nhan-ca-phe-sach', aliases: '/clean-coffee-check', audience: 'Người tiêu dùng', description: 'Phân tích thành phần phụ gia, chấm điểm Thuần Khiết 0–100 & hướng dẫn 3 bài test nhanh 30 giây' },
  { group: '7. Tiện Ích & Công Cụ Pha Chế', nameVi: 'Lập Kế Hoạch Cà Phê Du Lịch & Đỉnh Núi', primaryPath: '/ca-phe-du-lich', aliases: '/travel-coffee-kit', audience: 'Du lịch / Camping', description: 'Tính lượng phin giấy/cold brew theo chuyến đi, hiệu chỉnh nhiệt sôi theo độ cao & checklist hành lý' },
  { group: '8. Chuỗi Quán & Bộ F&B', nameVi: 'Tư Vấn Chọn Máy Pha & Máy Xay Theo Ngân Sách', primaryPath: '/chon-may-pha-ca-phe', aliases: '/equipment-advisor', audience: 'Gia đình / Chủ quán', description: 'Đề xuất máy pha, máy xay, lọc nước theo công suất ly/ngày, điện 1/3 pha & tháng hoàn vốn' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Tính Giá Bán & Phí Sàn TMĐT (Shopee/TikTok/Lazada)', primaryPath: '/tinh-gia-san-tmdt', aliases: '/ecommerce-fee-calculator', audience: 'Đại lý / Bán hàng online', description: 'Tính lãi ròng, tổng phí sàn, hoa hồng KOC, thuế & ROAS hòa vốn trên 4 sàn TMĐT' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Thiết Kế & In Tem Nhãn Túi Cà Phê + Mã Vạch EAN-13', primaryPath: '/thiet-ke-tem-nhan-ca-phe', aliases: '/coffee-label-studio', audience: 'Xưởng rang / OEM', description: 'Kiểm tra 7 mục pháp lý Nghị định 43/111, sinh EAN-13 + QR truy xuất & xuất PNG in nhiệt 50x70 / 70x100mm' },
  { group: '9. B2B, Đại Lý & Xưởng Rang', nameVi: 'Phân Tích Mẻ Rang DTR% & Biểu Đồ RoR (CSV Artisan)', primaryPath: '/phan-tich-me-rang-ror', aliases: '/roast-ror-analyzer', audience: 'Thợ rang / QA Xưởng', description: 'Nạp CSV Artisan/Cropster vẽ đường nhiệt BT × RoR, tính DTR% và chẩn đoán lỗi Crash/Flick/Baking' },

  // 10. Thương hiệu, Cẩm nang, Tạp chí & Pháp lý
  { group: '10. Thương Hiệu & Cẩm Nang', nameVi: 'Về Thương Hiệu ROAR Coffee', primaryPath: '/ve-roar', aliases: '/about', audience: 'Tất cả', description: 'Triết lý rang mộc 100%, câu chuyện sáng lập và cam kết chất lượng' },
  { group: '10. Thương Hiệu & Cẩm Nang', nameVi: 'Bộ Sưu Tập Tính Cách Cà Phê ROAR', primaryPath: '/personalities', aliases: '/personalities/:slug', audience: 'Khách hàng', description: 'Khám phá bản sắc các dòng Sư Tử, Báo Đen, Sói Bạc, Đại Bàng...' },
  { group: '10. Thương Hiệu & Cẩm Nang', nameVi: 'Vùng Nguyên Liệu Cao Nguyên', primaryPath: '/origins', aliases: '/regions', audience: 'Khách hàng', description: 'Đắk Lắk, Cầu Đất Đà Lạt, Đắk Hà, Sơn La, Di Linh, Pleiku' },
  { group: '10. Thương Hiệu & Cẩm Nang', nameVi: 'Hành Trình Từ Nông Trại Đến Tách Cà Phê', primaryPath: '/farm-to-cup', aliases: '/quality', audience: 'Khách hàng', description: 'Quy trình hái chín, sơ chế Honey/Natural/Washed và kiểm soát chất lượng' },
  { group: '10. Thương Hiệu & Cẩm Nang', nameVi: 'Bộ Sưu Tập Signature Reserve', primaryPath: '/signature-reserve', aliases: '', audience: 'Khách hàng cao cấp', description: 'Các lô cà phê tuyển chọn độc bản đánh số từng mẻ' },
  { group: '10. Thương Hiệu & Cẩm Nang', nameVi: 'Hướng Dẫn Pha Chế Cơ Bản', primaryPath: '/brewing', aliases: '', audience: 'Khách hàng', description: 'Hướng dẫn pha Phin, Pour-Over, Espresso và Cold Brew tại nhà' },
  { group: '10. Thương Hiệu & Cẩm Nang', nameVi: 'Cẩm Nang Pha Chế Chuyên Sâu', primaryPath: '/cam-nang-pha-che', aliases: '/cam-nang-pha-che/:slug, /brewing-handbook, /brewing-handbook/:slug', audience: 'Khách hàng / Barista', description: 'Thư viện hướng dẫn chiết xuất chi tiết từng dụng cụ' },
  { group: '10. Thương Hiệu & Cẩm Nang', nameVi: 'Tạp Chí Cà Phê (ROAR Journal)', primaryPath: '/journal', aliases: '/journal/:slug', audience: 'Tất cả', description: 'Bài viết chuyên sâu về văn hóa, thị trường và kỹ thuật cà phê có đọc audio' },
  { group: '10. Thương Hiệu & Cẩm Nang', nameVi: 'Liên Hệ ROAR Coffee', primaryPath: '/lien-he', aliases: '/contact', audience: 'Tất cả', description: 'Thông tin xưởng rang, hotline, email và biểu mẫu liên hệ' },
  { group: '10. Thương Hiệu & Cẩm Nang', nameVi: 'Chính Sách Bảo Mật', primaryPath: '/privacy', aliases: '', audience: 'Tất cả', description: 'Quy định bảo vệ dữ liệu khách hàng ROAR' },
  { group: '10. Thương Hiệu & Cẩm Nang', nameVi: 'Điều Khoản Sử Dụng', primaryPath: '/terms', aliases: '', audience: 'Tất cả', description: 'Điều khoản mua hàng, thành viên và sử dụng dịch vụ' },
  { group: '10. Thương Hiệu & Cẩm Nang', nameVi: 'Chính Sách Vận Chuyển', primaryPath: '/shipping', aliases: '', audience: 'Tất cả', description: 'Thời gian giao hàng, phí ship và chính sách freeship' },

  // 11. Quản trị & Vận hành Nội bộ
  { group: '11. Quản Trị & Vận Hành', nameVi: 'Trung Tâm Vận Hành POS & Phát Hành Thẻ', primaryPath: '/ops', aliases: '/ops/pos, /ops/cards', audience: 'Nhân viên / Quản trị', description: 'Bán hàng tại quầy POS, quét mã và cấp thẻ Thành viên / Hàng xóm' },
  { group: '11. Quản Trị & Vận Hành', nameVi: 'Cổng Quản Trị CMS & Hệ Thống (Admin)', primaryPath: '/admin', aliases: '/admin/*', audience: 'Quản trị viên', description: 'Quản trị sản phẩm, đơn hàng, thành viên, game, blog, công nợ và cài đặt hệ thống' },
];

export const ROAR_SITEMAP_ROUTES: RoarRouteCatalogEntry[] = RAW_ROUTES.map((item, idx) => ({
  stt: idx + 1,
  ...item,
}));

export function buildSitemapWorkbook(baseUrl = 'https://roarcoffee.vn'): XLSX.WorkBook {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const wb = XLSX.utils.book_new();

  // Sheet 1: Full Pages & Routes Directory
  const sheet1Rows = ROAR_SITEMAP_ROUTES.map((r) => ({
    STT: r.stt,
    'Nhóm Chức Năng': r.group,
    'Tên Trang': r.nameVi,
    'Đường Dẫn Chính': r.primaryPath,
    'Đường Dẫn Đầy Đủ (URL)': `${cleanBase}${r.primaryPath}`,
    'Đường Dẫn Thay Thế (Aliases)': r.aliases || '—',
    'Hỗ Trợ Đa Ngôn Ngữ': r.primaryPath.startsWith('/admin') ? 'Không' : `/vi${r.primaryPath === '/' ? '' : r.primaryPath} · /en${r.primaryPath === '/' ? '' : r.primaryPath}`,
    'Đối Tượng': r.audience,
    'Mô Tả Tính Năng': r.description,
  }));

  const ws1 = XLSX.utils.json_to_sheet(sheet1Rows);
  ws1['!cols'] = [
    { wch: 6 },
    { wch: 28 },
    { wch: 40 },
    { wch: 28 },
    { wch: 52 },
    { wch: 42 },
    { wch: 36 },
    { wch: 22 },
    { wch: 58 },
  ];
  XLSX.utils.book_append_sheet(wb, ws1, 'Danh Sách Trang & Đường Dẫn');

  // Sheet 2: Summary by Group
  const groupCounts = new Map<string, number>();
  for (const r of ROAR_SITEMAP_ROUTES) {
    groupCounts.set(r.group, (groupCounts.get(r.group) || 0) + 1);
  }
  const summaryRows = Array.from(groupCounts.entries()).map(([group, count], idx) => ({
    STT: idx + 1,
    'Nhóm Chức Năng': group,
    'Số Trang Chính': count,
  }));
  summaryRows.push({
    STT: summaryRows.length + 1,
    'Nhóm Chức Năng': 'TỔNG CỘNG TOÀN HỆ THỐNG',
    'Số Trang Chính': ROAR_SITEMAP_ROUTES.length,
  });

  const ws2 = XLSX.utils.json_to_sheet(summaryRows);
  ws2['!cols'] = [{ wch: 6 }, { wch: 34 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, ws2, 'Tổng Hợp Theo Nhóm');

  return wb;
}

export function downloadSitemapExcel(baseUrl?: string): void {
  const origin =
    baseUrl ||
    (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : 'https://roarcoffee.vn');
  const wb = buildSitemapWorkbook(origin);
  const dateStr = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `ROAR-Coffee-Danh-Sach-Trang-Va-Duong-Dan-${dateStr}.xlsx`);
}
