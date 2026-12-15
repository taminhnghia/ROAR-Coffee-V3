import type { BrewingHandbookArticle } from './brewingHandbook.ts';

/**
 * 25 Extended Brewing Handbook Guides (IDs 26–50)
 * - 8 diverse categories (phin, espresso, manual, coldbrew, fusion, science, instant, cafe_ops)
 * - 3 unique real editorial photos per guide (1 cover + 2 inline gallery images = 75 distinct photos, 0 duplicates)
 * - Rich internal links (interlinks) to related handbook guides, interactive ROAR Lab tools, and products
 * - Structured FAQ items + SEO keywords for HowTo / FAQPage / Article JSON-LD
 */
export const EXTENDED_BREWING_HANDBOOK_ARTICLES: BrewingHandbookArticle[] = [
  // ─── PHIN & GU VIỆT (26–28) ────────────────────────────────────────────────
  {
    id: 26,
    slug: 'pha-phin-nhom-vs-phin-inox-vs-phin-su-khac-nhau-the-nao',
    topic: 'phin',
    topicVi: 'Pha Phin & Gu Việt',
    topicEn: 'Vietnamese Phin',
    titleVi: 'So Sánh Phin Nhôm, Phin Inox & Phin Sứ: Loại Nào Chiết Xuất Cà Phê Ngon Nhất?',
    titleEn: 'Aluminum vs. Stainless Steel vs. Ceramic Phin: Which Brews Better Coffee?',
    excerptVi:
      'Phân tích độ dẫn nhiệt, đường kính lỗ lọc và tốc độ nhỏ giọt của 3 dòng phin phổ biến nhất để chọn đúng dụng cụ cho gu Robusta đậm hoặc Arabica thơm thanh.',
    excerptEn:
      'Compare thermal conductivity, perforation geometry, and drawdown speed across aluminum, steel, and ceramic Phin filters to match your roast.',
    readMinutes: 5,
    coverImageKey: 'handbook_phin_honey_drip',
    galleryImages: [
      {
        imageKey: 'studio_roar_phin',
        captionVi: 'Phin nhôm anod hóa ROAR với mật độ lỗ chuẩn xác giúp dòng chảy 1 giọt/giây mượt mà.',
        captionEn: 'Precision-drilled ROAR anodized aluminum Phin maintains a steady 1-drop-per-second flow.',
      },
      {
        imageKey: 'roar_phin_heritage_pack',
        captionVi: 'Kết hợp phin nhôm dẫn nhiệt đều cùng dòng ROAR PHIN xay vừa-thô cho hậu ngọt ca cao.',
        captionEn: 'Pairing thermal-balanced aluminum Phin with medium-coarse ROAR PHIN delivers sweet cacao body.',
      },
    ],
    spec: {
      dose: '25g',
      water: '90ml (30ml bloom + 60ml)',
      temp: '93°C (Nhôm) / 96°C (Sứ)',
      time: '4:30 – 5:15',
      grindVi: 'Vừa-thô (750–850µm)',
      grindEn: 'Medium-Coarse (750–850µm)',
    },
    introVi: [
      'Cùng một mẻ hạt rang mộc và tỷ lệ nước, nhưng ly cà phê pha từ phin nhôm, phin inox và phin sứ lại cho cảm giác hương vị khác biệt rõ rệt. Nguyên nhân nằm ở hai yếu tố vật lý cốt lõi: tốc độ thất thoát nhiệt (thermal mass) và thiết kế phân bổ lỗ đáy phin.',
      'Phin nhôm có trọng lượng nhẹ, hấp thụ nhiệt cực nhanh và giữ nhiệt ổn định trong 4–5 phút chiết xuất nên rất hợp với gu Robusta – Culi cần độ sánh dày. Trong khi đó, phin sứ dày thành đòi hỏi tráng nước sôi kỹ gấp đôi nếu không nước pha sẽ tụt xuống dưới 86°C gây vị chua loãng.',
    ],
    introEn: [
      'Using identical freshly roasted beans and water ratios, aluminum, stainless steel, and ceramic Phin brewers yield noticeably different cups because of thermal mass and filter hole distribution.',
      'Lightweight anodized aluminum heats rapidly and stabilizes slurry temperature for syrupy Robusta-Culi body, whereas thick ceramic requires thorough pre-heating to prevent temperature drops below 86°C.',
    ],
    stepsVi: [
      'Kiểm tra lỗ đáy phin dưới ánh sáng: phin chuẩn có lỗ nhỏ đồng đều, không bavia sắc làm kẹt cặn mịn.',
      'Tráng nóng thân phin: 1 lần với phin nhôm (10 giây), 2 lần nước sôi 100°C với phin inox dày hoặc phin sứ.',
      'Cân 25g bột cà phê chuẩn cỡ xay phin (750–850µm), vỗ ngang thân phin cho bề mặt phẳng tuyệt đối.',
      'Rót 30ml nước 93°C (hoặc 96°C nếu dùng phin sứ) ủ nở 35 giây để khí CO2 thoát hết khỏi tầng bột.',
      'Rót nốt 60ml nước nóng, đậy nắp giữ nhiệt và theo dõi nhịp nhỏ giọt 45–60 giọt/phút.',
    ],
    stepsEn: [
      'Inspect filter holes under light to verify uniform perforation without sharp burrs that trap fines.',
      'Pre-heat thoroughly: once for aluminum (10s) and twice with boiling water for thick steel or ceramic.',
      'Dose 25g calibrated Phin grind (750–850µm) and tap sideways until the coffee bed sits completely level.',
      'Pour 30ml at 93°C (96°C for ceramic) and bloom covered for 35 seconds to vent excess CO2.',
      'Add remaining 60ml water, cover to retain heat, and aim for 45–60 drops per minute.',
    ],
    baristaTipVi: 'Phin nhôm anod hóa bề mặt mờ giúp chống oxy hóa, không ám mùi kim loại và giữ nhiệt chiết xuất tốt nhất cho cà phê rang mộc.',
    baristaTipEn: 'Matte anodized aluminum resists oxidation, imparts zero metallic taste, and offers optimal thermal stability for pure roasts.',
    primaryProductSlug: 'roar-phin-heritage',
    secondaryProductSlug: 'merch-phin-ca-phe-roar',
    upsellHeadlineVi: 'Bộ đôi Phin Nhôm ROAR & Hạt Phin Sư Tử chuẩn vị',
    upsellHeadlineEn: 'ROAR Anodized Phin & Lion Crest Phin Blend',
    upsellReasonVi:
      'Phin nhôm ROAR thiết kế rổ lọc tối ưu nhịp nhỏ giọt kết hợp ROAR PHIN rang mộc 100% giúp chiết xuất dày vị mà không bị lọt cặn.',
    upsellReasonEn:
      'Precision-perforated ROAR Phin paired with 100% pure ROAR PHIN roast ensures rich extraction without sediment.',
    seoKeywordsVi: 'so sánh phin nhôm phin inox phin sứ, cách chọn phin pha cà phê ngon, pha phin việt nam chuẩn',
    seoKeywordsEn: 'aluminum vs stainless steel phin, ceramic vietnamese phin, best coffee phin filter',
    interlinks: [
      { labelVi: 'Cẩm nang pha Phin truyền thống không chát', labelEn: 'Traditional Vietnamese Phin Guide', to: '/brewing-handbook/bi-quyet-pha-phin-truyen-thong-dam-vi-khong-chat', kind: 'handbook' },
      { labelVi: 'Thước cỡ xay 1:1 chuẩn Micron cho Phin', labelEn: '1:1 Micron Grind Size Ruler', to: '/thuoc-co-xay-ty-le-pha', kind: 'tool' },
      { labelVi: 'Phin Cà Phê Nhôm Cao Cấp ROAR', labelEn: 'ROAR Precision Aluminum Phin', to: '/product/merch-phin-ca-phe-roar', kind: 'product' },
    ],
    faqs: [
      {
        qVi: 'Phin nhôm có an toàn khi pha nước nóng 95°C mỗi ngày không?',
        qEn: 'Is an anodized aluminum Phin safe for daily 95°C brewing?',
        aVi: 'Phin nhôm anod hóa chất lượng thực phẩm tạo lớp oxit trơ bền vững, không thôi nhiễm vị kim loại và được barista Việt tin dùng hàng chục năm.',
        aEn: 'Food-grade anodized aluminum forms an inert protective layer that imparts no metallic flavor and performs reliably for years.',
      },
      {
        qVi: 'Tại sao pha phin inox hay bị chảy nhanh và nhạt vị?',
        qEn: 'Why do stainless steel Phins often drain too fast?',
        aVi: 'Nhiều mẫu phin inox giá rẻ có lỗ đục thưa nhưng đường kính lớn; bạn chỉ cần chỉnh cối xay mịn hơn 1–2 nấc (khoảng 700µm) là cân bằng lại nhịp nhỏ giọt.',
        aEn: 'Budget steel filters often have oversized perforations; simply grind 1–2 clicks finer (~700µm) to restore a 4:30 drawdown.',
      },
    ],
  },
  {
    id: 27,
    slug: 'ca-phe-den-da-khong-duong-chuan-gu-tay-nguyen',
    topic: 'phin',
    topicVi: 'Pha Phin & Gu Việt',
    topicEn: 'Vietnamese Phin',
    titleVi: 'Pha Cà Phê Đen Đá Không Đường Ngọt Hậu, Sánh Đậm Chuẩn Gu Tây Nguyên',
    titleEn: 'Unsweetened Vietnamese Iced Black Coffee (Đen Đá) With Natural Sweet Finish',
    excerptVi:
      'Bí quyết hạ nhiệt sốc (flash chill) và chọn phối trộn Robusta S18 – Culi chín mọng để ly đen đá không đường vẫn thơm sô-cô-la, êm cổ và không gắt khét.',
    excerptEn:
      'Use thermal shock chilling and ripe Robusta S18 + Culi beans to craft clean, chocolaty unsweetened Đen Đá without burnt bitterness.',
    readMinutes: 4,
    coverImageKey: 'roasted_dam_bold',
    galleryImages: [
      {
        imageKey: 'roar_dam_bold_pack',
        captionVi: 'Hạt rang mộc chín đều không tẩm bơ giúp ly đen đá trong trẻo, hậu ngọt lâu.',
        captionEn: 'Pure unflavored evenly roasted beans keep black iced coffee clean with a lingering sweet finish.',
      },
      {
        imageKey: 'product_robusta_house',
        captionVi: 'Cốt cà phê đánh bọt nhẹ trước khi rót qua đá già làm bật tầng hương hạt rang & caramel.',
        captionEn: 'A gentle aeration before pouring over dense ice elevates toasted nut and caramel aromatics.',
      },
    ],
    spec: {
      dose: '24g',
      water: '85ml nóng + 120g đá viên già',
      temp: '92°C',
      time: '4:30',
      grindVi: 'Vừa (780µm)',
      grindEn: 'Medium (780µm)',
    },
    introVi: [
      'Cà phê đen đá không đường là bài kiểm tra trung thực nhất về chất lượng hạt rang mộc. Không có sữa đặc hay đường cát che phủ, mọi lỗi rang cháy, hạt sâu lỗi hay nhiệt nước quá sôi đều lộ rõ qua cảm giác khé cổ và đắng gắt.',
      'Để ly đen đá không đường mang hậu ngọt tự nhiên (sweet aftertaste), ROAR áp dụng nhiệt độ nước dịu hơn một chút (92°C) kết hợp lắc tạo bọt mịn (shake) cùng đá viên đặc ruột để làm tròn vị ngay tức thì.',
    ],
    introEn: [
      'Unsweetened iced black coffee is the purest honesty test of any roast. Without sugar or milk to mask flaws, over-roasting, defective beans, or scalding water immediately taste harsh.',
      'By dropping brew temperature slightly to 92°C and flash-aerating over dense ice cubes, you lock in natural caramel sweetness and velvety cacao notes.',
    ],
    stepsVi: [
      'Pha 24g cà phê rang mộc với 25ml nước 92°C ủ bloom 30 giây, sau đó rót thêm 60ml nước.',
      'Thu lấy 45–50ml cốt cà phê nóng màu nâu hổ phách đậm (không lấy phần nước cuối chảy loãng sau phút thứ 5).',
      'Cho 2–3 viên đá nhỏ vào ly cốt nóng, lắc hoặc khuấy nhanh 8 giây để hạ nhiệt nhanh và tạo lớp bọt nâu mịn.',
      'Đổ đầy 100g đá viên già đặc ruột vào ly thủy tinh cao rồi rót phần cốt đã đánh bọt lên trên.',
      'Thưởng thức sau 15 giây để đá tan nhẹ 5–8%, mở bung tầng hương cacao đen và hạt phỉ rang.',
    ],
    stepsEn: [
      'Bloom 24g pure ground coffee with 25ml water at 92°C for 30s, then add 60ml more water.',
      'Collect 45–50ml amber concentrate and remove the Phin before watery tail-end drops past minute 5.',
      'Swirl or shake with 2 small ice cubes for 8 seconds to flash-chill and raise a fine crema foam.',
      'Fill a tall glass with dense solid ice cubes and pour the chilled aerated coffee over top.',
      'Sip after 15 seconds once slight dilution opens dark cacao and roasted hazelnut sweetness.',
    ],
    baristaTipVi: 'Cắt phin ngay khi thu đủ 50ml cốt (bỏ phần giọt loãng cuối) là bí quyết vàng của quán Specialty để ly đen đá hoàn toàn sạch hậu vị.',
    baristaTipEn: 'Removing the Phin right at 50ml yield avoids astringent tail extraction and keeps unsweetened black coffee remarkably smooth.',
    primaryProductSlug: 'roar-dam-bold',
    secondaryProductSlug: 'robusta-house-blend',
    upsellHeadlineVi: 'Rang mộc nguyên bản cho tín đồ Đen Đá Không Đường',
    upsellHeadlineEn: 'Pure Unflavored Roast for Black Coffee Purists',
    upsellReasonVi:
      'ROAR COFFEE ĐẬM và Robusta House Blend rang mộc 100% tuyển chín Tây Nguyên, giữ hậu ngọt sạch và năng lượng tỉnh táo bền bỉ.',
    upsellReasonEn:
      'ROAR ĐẬM and Robusta House Blend are 100% pure highland roasts crafted for clean sweetness and sustained focus.',
    seoKeywordsVi: 'cách pha cà phê đen đá không đường ngon, cà phê đen đá ngọt hậu, cà phê rang mộc tây nguyên',
    seoKeywordsEn: 'unsweetened vietnamese iced black coffee, den da khong duong, pure robusta phin recipe',
    interlinks: [
      { labelVi: 'Khắc phục 7 lỗi pha cà phê bị đắng khét hoặc chua', labelEn: 'Fix 7 Common Brewing Mistakes', to: '/brewing-handbook/khac-phuc-7-loi-pha-ca-phe-qua-chua-qua-dang-ket-phin', kind: 'handbook' },
      { labelVi: 'Tính Lịch Caffeine & Giờ Ngủ An Toàn', labelEn: 'Caffeine & Sleep Half-Life Planner', to: '/lich-caffeine', kind: 'tool' },
      { labelVi: 'ROAR COFFEE ĐẬM (Hổ) Rang Mộc', labelEn: 'ROAR COFFEE ĐẬM Bold Roast', to: '/product/roar-dam-bold', kind: 'product' },
    ],
    faqs: [
      {
        qVi: 'Uống cà phê đen đá không đường bao nhiêu calo?',
        qEn: 'How many calories are in unsweetened Đen Đá?',
        aVi: 'Một ly cà phê đen đá nguyên chất không đường chỉ chứa khoảng 2–5 kcal, cực kỳ phù hợp cho chế độ giảm cân, Intermittent Fasting và tập gym.',
        aEn: 'One glass of pure unsweetened black coffee contains only 2–5 kcal, making it ideal for fasting, fitness, and clean diets.',
      },
    ],
  },
  {
    id: 28,
    slug: 'ca-phe-phin-sua-tuoi-va-sua-hat-it-ngot-healthy',
    topic: 'phin',
    topicVi: 'Pha Phin & Gu Việt',
    topicEn: 'Vietnamese Phin',
    titleVi: 'Cà Phê Phin Sữa Tươi & Sữa Yến Mạch Ít Ngọt: Công Thức Eat Clean Mỗi Sáng',
    titleEn: 'Low-Sugar Phin Latte With Fresh Milk or Oat Milk: Daily Clean Recipe',
    excerptVi:
      'Thay thế sữa đặc nhiều đường bằng sữa tươi thanh trùng hoặc sữa yến mạch Barista kết hợp cốt Phin đậm tỷ lệ 1:2.5 giúp ly sáng thanh béo chỉ dưới 95 kcal.',
    excerptEn:
      'Swap heavy condensed milk for pasteurized dairy or barista oat milk over bold Phin concentrate for a silky morning cup under 95 kcal.',
    readMinutes: 4,
    coverImageKey: 'roasted_phin_heritage',
    galleryImages: [
      {
        imageKey: 'merch_roar_mug',
        captionVi: 'Ly sứ giữ nhiệt ROAR giúp hương sữa yến mạch hòa quyện ấm áp cùng lớp cốt Phin sánh.',
        captionEn: 'Pre-warmed ROAR ceramic mug harmonizes creamy oat milk with concentrated Phin drip.',
      },
      {
        imageKey: 'studio_roar_mug',
        captionVi: 'Chỉ cần thêm 5ml mật hoa dừa hoặc hoàn toàn không đường để giữ trọn vị béo tự nhiên.',
        captionEn: 'Use 5ml coconut blossom nectar or go completely unsweetened to highlight natural grain sweetness.',
      },
    ],
    spec: {
      dose: '22g',
      water: '70ml nước nóng + 110ml sữa lạnh',
      temp: '93°C',
      time: '4:00',
      grindVi: 'Vừa (750µm)',
      grindEn: 'Medium (750µm)',
    },
    introVi: [
      'Nhiều người yêu thích hương thơm đặc trưng của Phin Việt Nam nhưng muốn cắt giảm lượng đường tinh luyện từ sữa đặc mỗi ngày. Cà phê Phin sữa tươi thanh trùng hoặc sữa yến mạch không đường chính là lời giải dung hòa hoàn hảo giữa vị ngon và sức khỏe.',
      'Bí quyết để ly cà phê không bị loãng vị sữa là pha cốt Phin cô đặc hơn bình thường (tỷ lệ bột:nước khoảng 1:3.2) và chọn loại sữa có hàm lượng béo tự nhiên từ 3.2–3.8%.',
    ],
    introEn: [
      'Many Vietnamese coffee lovers crave Phin aromatics while cutting refined sugar from condensed milk. Pairing concentrated Phin drip with fresh dairy or barista oat milk delivers rich creaminess with a fraction of the calories.',
      'The secret is pulling a tighter Phin ratio (~1:3.2) so roasted cacao notes shine cleanly through 110ml of cold milk.',
    ],
    stepsVi: [
      'Cho 22g cà phê rang vừa-đậm vào phin, ủ bloom 20ml nước 93°C trong 30 giây.',
      'Rót thêm 50ml nước nóng để thu được khoảng 40ml cốt Phin đặc sánh.',
      'Rót 110ml sữa tươi không đường (hoặc sữa yến mạch Barista ướp lạnh 4°C) vào ly cùng 4–5 viên đá lớn.',
      'Nếu thích ngọt dịu, khuấy trước 5ml mật ong hoa cà phê hoặc đường ăn kiêng Erythritol vào cốt nóng.',
      'Rót chậm cốt cà phê lên mặt đá để tạo hiệu ứng loang mây hai tầng đẹp mắt trước khi khuấy thưởng thức.',
    ],
    stepsEn: [
      'Bloom 22g medium-dark coffee in a Phin with 20ml water at 93°C for 30 seconds.',
      'Add 50ml hot water to yield ~40ml intense Phin concentrate.',
      'Pour 110ml chilled unsweetened milk or barista oat milk over 4–5 large ice cubes.',
      'Optionally stir 5ml coffee-blossom honey into the hot concentrate for gentle sweetness.',
      'Slowly float the concentrate over the ice for a striking two-tone marbling effect.',
    ],
    baristaTipVi: 'Đánh bông nhẹ sữa tươi lạnh bằng máy tạo bọt cầm tay trong 15 giây trước khi rót cốt Phin sẽ cho cảm giác béo ngậy gấp đôi mà không thêm calo.',
    baristaTipEn: 'Cold-frothing the milk for 15 seconds with a handheld whisk doubles perceived creaminess without adding any sugar.',
    primaryProductSlug: 'roar-phin-heritage',
    secondaryProductSlug: 'roar-espresso-gold',
    upsellHeadlineVi: 'Cốt Phin thơm béo quyện sữa tươi ít đường',
    upsellHeadlineEn: 'Aromatic Phin Blend Tailored for Fresh & Oat Milk',
    upsellReasonVi:
      'ROAR PHIN và Espresso Gold có nốt caramel bơ hạt rất hợp sữa thanh trùng và sữa yến mạch, không gây vị chua tách sữa.',
    upsellReasonEn:
      'ROAR PHIN and Espresso Gold feature nutty caramel notes that blend seamlessly with fresh and oat milk without curdling.',
    seoKeywordsVi: 'cà phê phin sữa tươi ít ngọt, cà phê sữa yến mạch eat clean, cách pha cà phê giảm cân',
    seoKeywordsEn: 'low sugar phin milk coffee, oat milk vietnamese phin, healthy iced coffee recipe',
    interlinks: [
      { labelVi: 'Lịch Dinh Dưỡng & Ghép Cặp Cà Phê 7 Ngày', labelEn: '7-Day Nutrition & Coffee Planner', to: '/dinh-duong-7-ngay', kind: 'tool' },
      { labelVi: 'Pha Cà Phê Sữa Hạt Không Tách Lớp', labelEn: 'Plant Milk Coffee Without Curdling', to: '/brewing-handbook/ca-phe-sua-hat-mac-ca-hanh-nhan-khong-tach-lop', kind: 'handbook' },
      { labelVi: 'Ly Sứ Cao Cấp ROAR COFFEE', labelEn: 'ROAR Ceramic Coffee Mug', to: '/product/merch-ly-su-roar', kind: 'product' },
    ],
    faqs: [
      {
        qVi: 'Sữa tươi thanh trùng hay tiệt trùng hợp cà phê Phin hơn?',
        qEn: 'Is pasteurized or UHT milk better for Phin coffee?',
        aVi: 'Sữa tươi thanh trùng giữ nguyên hương thơm béo thanh và độ ngọt sữa tự nhiên nên hòa quyện cùng cà phê rang mộc ngon hơn hẳn sữa tiệt trùng.',
        aEn: 'Fresh pasteurized milk preserves delicate dairy sweetness and creamy mouthfeel far better than UHT milk.',
      },
    ],
  },

  // ─── ESPRESSO & QUẦY BAR (29–31) ───────────────────────────────────────────
  {
    id: 29,
    slug: 'ristretto-espresso-va-lungo-phan-biet-ty-le-chiet-xuat',
    topic: 'espresso',
    topicVi: 'Espresso & Quầy Bar',
    topicEn: 'Espresso & Bar',
    titleVi: 'Phân Biệt Ristretto (1:1.5), Espresso (1:2) & Lungo (1:3) Trong Quầy Bar Chuyên Nghiệp',
    titleEn: 'Ristretto (1:1.5) vs. Normale Espresso (1:2) vs. Lungo (1:3) Extraction Guide',
    excerptVi:
      'Hiểu chính xác cách thay đổi tỷ lệ chiết xuất (Brew Ratio) để biến cùng một loại hạt thành ly Ristretto ngọt sánh cho sữa hoặc Lungo thanh thoát uống đen.',
    excerptEn:
      'Learn how adjusting espresso brew ratios turns the same bean into syrupy Ristretto for milk drinks or bright Lungo for black sipping.',
    readMinutes: 6,
    coverImageKey: 'roasted_espresso',
    galleryImages: [
      {
        imageKey: 'roar_espresso_pack',
        captionVi: 'ROAR Espresso cân chỉnh linh hoạt từ 1:1.5 (Ristretto) đến 1:2.2 (Espresso chuẩn).',
        captionEn: 'ROAR Espresso dials cleanly from 1:1.5 Ristretto through 1:2.2 classic Espresso.',
      },
      {
        imageKey: 'roar_bean_robusta_s18',
        captionVi: 'Hạt rang đồng đều màu giúp chiết xuất 9 bar ổn định giữa các shot liên tiếp giờ cao điểm.',
        captionEn: 'Uniform roast development keeps 9-bar extraction consistent across peak cafe rushes.',
      },
    ],
    spec: {
      dose: '18g',
      water: '27g (Ristretto) / 36g (Normale) / 54g (Lungo)',
      temp: '92–93°C · 9 bar',
      time: '25–32 giây',
      grindVi: 'Mịn Espresso (250–310µm)',
      grindEn: 'Fine Espresso (250–310µm)',
    },
    introVi: [
      'Trong suốt 25–30 giây chiết xuất dưới áp suất 9 bar, các hợp chất hương vị hòa tan vào nước theo thứ tự rõ ràng: 10 giây đầu giàu axit hữu cơ và tinh dầu đậm, 10 giây giữa bùng nổ vị ngọt caramel, còn 10 giây cuối tăng dần vị đắng cân bằng.',
      'Do đó, thay đổi điểm dừng cân (yield) giữa Ristretto (1:1.5), Espresso Normale (1:2) và Lungo (1:3) là công cụ mạnh nhất giúp Barista điều hướng hương vị cho từng món trong menu quán.',
    ],
    introEn: [
      'During a 25–30 second 9-bar extraction, soluble flavor compounds enter the cup sequentially: bright acids and oils first, caramel sweetness in the middle, and balancing bitterness toward the tail.',
      'Controlling stop-weight across Ristretto (1:1.5), Normale (1:2), and Lungo (1:3) gives baristas surgical control over menu balance.',
    ],
    stepsVi: [
      'Cố định liều lượng đầu vào 18g bột và nhiệt độ nồi hơi 92.5°C để dễ so sánh 3 kiểu chiết xuất.',
      'Kéo Ristretto (1:1.5): chỉnh cối xay mịn hơn 1 nấc, dừng cân tại 27g ở giây thứ 26–28 để có nền siêu sánh cho Flat White và Dirty Coffee.',
      'Kéo Espresso Normale (1:2): giữ cỡ xay chuẩn, dừng cân tại 36g trong 27–29 giây — tỷ lệ vàng cân bằng giữa ngọt, béo và hậu vị.',
      'Kéo Lungo (1:3): mở cối xay thô hơn 1–2 nấc, chiết xuất 54g trong 28–32 giây để uống nóng không bị khét đắng.',
      'Nếm thử liên tiếp 3 ly từ Ristretto đến Lungo để cảm nhận rõ độ dày thể chất (body) giảm dần trong khi độ trong trẻo tăng lên.',
    ],
    stepsEn: [
      'Lock dry dose at 18g and boiler temperature at 92.5°C to isolate ratio differences.',
      'Pull Ristretto (1:1.5): grind slightly finer and stop at 27g in 26–28s for syrupy milk-drink bases.',
      'Pull Normale (1:2): stop at 36g in 27–29s for peak sweetness, crema, and balance.',
      'Pull Lungo (1:3): coarsen the grind 1–2 notches and extract 54g in 28–32s without bitter over-extraction.',
      'Taste all three side by side to observe body thinning while aromatic clarity expands.',
    ],
    baristaTipVi: 'Đừng bao giờ kéo Lungo bằng cỡ xay của Ristretto trong 45 giây — nước sẽ trích ly quá mức gỗ chát; luôn chỉnh thô hơn để tổng thời gian giữ quanh 30 giây.',
    baristaTipEn: 'Never pull a 45-second Lungo on a Ristretto grind; coarsen slightly so total contact time stays around 30 seconds.',
    primaryProductSlug: 'roar-espresso',
    secondaryProductSlug: 'roasted-beans-robusta-s18',
    upsellHeadlineVi: 'Hạt Espresso chuyên dụng cho Ristretto & Lungo',
    upsellHeadlineEn: 'Dedicated Espresso Beans for Every Extraction Ratio',
    upsellReasonVi:
      'ROAR COFFEE ESPRESSO và Robusta S18 rang chuẩn Medium-Dark tạo lớp crema dày bóng ngay cả ở tỷ lệ Ristretto 1:1.5.',
    upsellReasonEn:
      'ROAR ESPRESSO and Robusta S18 Medium-Dark develop thick velvety crema even on tight 1:1.5 Ristretto pulls.',
    seoKeywordsVi: 'phân biệt ristretto espresso lungo, tỷ lệ chiết xuất espresso 1:2, cách chỉnh máy xay espresso',
    seoKeywordsEn: 'ristretto vs espresso vs lungo ratio, 1:2 espresso recipe, barista extraction ratios',
    interlinks: [
      { labelVi: 'Nghệ Thuật Chiết Xuất Espresso 9 Bar', labelEn: '9-Bar Espresso Extraction Guide', to: '/brewing-handbook/chiet-xuat-espresso-9-bar-tuyet-hao', kind: 'handbook' },
      { labelVi: 'Sổ Dial-In Espresso Hằng Ngày Cho Quán', labelEn: 'Daily Barista Espresso Dial-In Log', to: '/so-dial-in-espresso', kind: 'tool' },
      { labelVi: 'Thước Cỡ Xay 1:1 & Nấc Click Máy Xay', labelEn: '1:1 Grind Size & Click Converter', to: '/thuoc-co-xay-ty-le-pha', kind: 'tool' },
    ],
    faqs: [
      {
        qVi: 'Ristretto hay Espresso có nhiều caffeine hơn?',
        qEn: 'Does Ristretto or Espresso contain more caffeine?',
        aVi: 'Caffeine tan dần theo lượng nước chảy qua bánh cà phê, nên với cùng 18g bột, Lungo (54g) chứa nhiều caffeine nhất còn Ristretto (27g) đậm đặc hương vị nhưng ít caffeine hơn một chút.',
        aEn: 'Because caffeine extracts progressively with water volume, Lungo (54g) yields slightly more caffeine than Ristretto (27g) from the same 18g dose.',
      },
    ],
  },
  {
    id: 30,
    slug: 'ky-thuat-pre-infusion-va-tay-pha-khong-day-naked-portafilter',
    topic: 'espresso',
    topicVi: 'Espresso & Quầy Bar',
    topicEn: 'Espresso & Bar',
    titleVi: 'Chẩn Đoán Chiết Xuất Với Tay Pha Không Đáy (Bottomless) & Pre-Infusion 6 Giây',
    titleEn: 'Bottomless Portafilter Diagnostics & 6-Second Pre-Infusion Mastery',
    excerptVi:
      'Đọc vị bánh cà phê qua hình ảnh dòng chảy trên tay pha không đáy để triệt tiêu hoàn toàn hiện tượng phun tia (channeling) và tăng tỷ lệ chiết xuất ngọt.',
    excerptEn:
      'Read naked portafilter streams to eliminate channeling sprays and boost sweet extraction yield using gentle 6-second pre-infusion.',
    readMinutes: 6,
    coverImageKey: 'handbook_naked_portafilter_shot',
    galleryImages: [
      {
        imageKey: 'journal_wdt_refractometer_lab',
        captionVi: 'Dùng kim WDT 0.35mm đánh tơi bột trước khi nén giúp bánh cà phê đồng nhất mật độ.',
        captionEn: 'Using 0.35mm WDT needles breaks micro-clumps for uniform puck density before tamping.',
      },
      {
        imageKey: 'roasted_espresso_gold',
        captionVi: 'Dòng chiết xuất hợp nhất đúng tâm rổ lọc với vân hổ phách mượt mà từ ROAR Espresso Gold.',
        captionEn: 'Centered tiger-striped cone convergence pulled from ROAR Espresso Gold.',
      },
    ],
    spec: {
      dose: '18.5g',
      water: '37g chiết xuất (1:2)',
      temp: '92.5°C · 2 bar pre-infusion → 9 bar',
      time: '6s ủ + 24s chảy = 30s',
      grindVi: 'Mịn Espresso (260µm)',
      grindEn: 'Fine Espresso (260µm)',
    },
    introVi: [
      'Tay pha không đáy (Naked/Bottomless Portafilter) không chỉ để quay video dòng chảy đẹp mắt — nó là "máy chụp X-quang" trung thực nhất của Barista. Mọi lỗi lệch lực nén, vón cục bột hay rổ lọc bẩn đều lập tức biểu hiện bằng những tia nước bắn ngang hoặc vùng hở sáng màu (blonding sớm).',
      'Khi kết hợp đánh tơi bột WDT cùng 5–6 giây ủ áp suất thấp (Pre-Infusion 2–3 bar), toàn bộ bánh cà phê được thấm ướt đều và nở kín vết nứt vi mô trước khi chịu áp suất 9 bar thực thụ.',
    ],
    introEn: [
      'A bottomless portafilter is far more than social-media eye candy—it is an extraction X-ray. Any uneven tamp, clump, or dirty basket immediately reveals itself through side spritzes or premature pale streaks.',
      'Combining WDT needle distribution with 5–6 seconds of low-pressure pre-infusion saturates the entire puck gently and seals micro-fissures before full 9-bar pressure hits.',
    ],
    stepsVi: [
      'Kiểm tra rổ lọc 18–20g sạch hoàn toàn tinh dầu cũ bằng nước nóng và khăn microfiber khô.',
      'Xay 18.5g cà phê vào rổ lọc, xoay kim WDT theo vòng xoắn ốc từ đáy lên bề mặt trong 8–10 giây.',
      'Gõ nhẹ thẳng đứng 1 lần xuống tấm đệm cao su để bột lắng đều rồi nén phẳng một lực 12–15kg.',
      'Kích hoạt Pre-Infusion ở áp suất 2–3 bar trong 5–6 giây cho đến khi toàn bộ mặt đáy rổ lọc lấm tấm giọt nâu đầu tiên.',
      'Chuyển sang 9 bar: quan sát dòng chảy gom thành 1 cột duy nhất ở chính giữa trong 3 giây đầu; nếu có tia bắn ngang, ghi chú lại để cải thiện khâu WDT ở shot tiếp theo.',
    ],
    stepsEn: [
      'Ensure the 18–20g precision basket is spotless and wiped dry before dosing.',
      'Dose 18.5g and spiral a WDT tool from bottom to top for 8–10 seconds.',
      'Give one gentle vertical tap on a tamping mat and tamp dead-level.',
      'Engage 2–3 bar pre-infusion for 5–6 seconds until amber beads coat the entire bottom screen.',
      'Ramp to 9 bar and verify a single centered honey cone within 3 seconds; any sideways jet signals channeling.',
    ],
    baristaTipVi: 'Đặt thêm lưới Puck Screen inox 1.7mm lên trên bề mặt bánh cà phê giúp phân tán tia nước từ grouphead đều hơn và giữ họng pha luôn sạch bóng.',
    baristaTipEn: 'Adding a 1.7mm stainless puck screen disperses grouphead water evenly and keeps your shower screen remarkably clean.',
    primaryProductSlug: 'roar-espresso-gold',
    secondaryProductSlug: 'roar-espresso',
    upsellHeadlineVi: 'Hạt rang ổn định cao cho tay pha không đáy',
    upsellHeadlineEn: 'Precision-Roasted Espresso for Naked Portafilters',
    upsellReasonVi:
      'ROAR Espresso Gold rang tươi mỗi tuần kiểm soát độ ẩm & degas chuẩn giúp dòng chảy bottomless luôn gom tâm mượt mà và dày vân hổ phách.',
    upsellReasonEn:
      'Freshly roasted ROAR Espresso Gold delivers uniform moisture and degassing for gorgeous, spray-free bottomless extractions.',
    seoKeywordsVi: 'tay pha không đáy bottomless portafilter, khắc phục channeling espresso, kỹ thuật pre-infusion wdt',
    seoKeywordsEn: 'bottomless portafilter channeling fix, espresso pre-infusion technique, wdt puck prep guide',
    interlinks: [
      { labelVi: 'La Bàn Chiết Xuất & Bác Sĩ Pha Chế', labelEn: 'Barista Extraction Compass', to: '/bac-si-pha-che', kind: 'tool' },
      { labelVi: 'Hiểu Về TDS & Tỷ Lệ Chiết Xuất 18–22%', labelEn: 'Understanding TDS & 18–22% Yield', to: '/brewing-handbook/hieu-ve-tds-va-extraction-yield-chiet-xuat-vang-18-22', kind: 'handbook' },
      { labelVi: 'ROAR COFFEE ESPRESSO GOLD', labelEn: 'ROAR COFFEE ESPRESSO GOLD', to: '/product/roar-espresso-gold', kind: 'product' },
    ],
    faqs: [
      {
        qVi: 'Tại sao dùng hạt quá mới (mới rang 1–2 ngày) hay bị bắn tia trên tay pha không đáy?',
        qEn: 'Why do ultra-fresh 1–2 day old beans spray from a bottomless portafilter?',
        aVi: 'Hạt mới rang chứa lượng khí CO2 cực lớn tạo bọt đẩy phá vỡ cấu trúc bánh cà phê; hãy chờ hạt degas 7–10 ngày cho Espresso để dòng chảy mượt tuyệt đối.',
        aEn: 'Excess CO2 inside 1–2 day old beans creates turbulent micro-channels; rest espresso beans 7–10 days for velvety extraction.',
      },
    ],
  },
  {
    id: 31,
    slug: 'flat-white-cortado-va-piccolo-latte-khac-nhau-ra-sao',
    topic: 'espresso',
    topicVi: 'Espresso & Quầy Bar',
    topicEn: 'Espresso & Bar',
    titleVi: 'Chuẩn Hóa Tỷ Lệ Sữa Cho Flat White, Cortado & Piccolo Latte Chuẩn Quán Úc',
    titleEn: 'Flat White vs. Cortado vs. Piccolo Latte: Milk Ratios & Cup Sizing',
    excerptVi:
      'Bảng quy đổi dung tích ly, độ dày bọt microfoam (3–5mm) và tỷ lệ Espresso:Sữa giúp quán cà phê tạo menu sữa nóng chuẩn quốc tế.',
    excerptEn:
      'Standardize glass sizes, microfoam thickness (3–5mm), and espresso-to-milk ratios for authentic Australian and Spanish milk coffees.',
    readMinutes: 5,
    coverImageKey: 'roar_espresso_gold_pack',
    galleryImages: [
      {
        imageKey: 'contact_icon_horeca_chill',
        captionVi: 'Kiểm soát chuẩn dung tích ly 90ml – 130ml – 160ml là chìa khóa tạo bản sắc riêng cho từng món sữa.',
        captionEn: 'Respecting 90ml, 130ml, and 160ml cup volumes defines the flavor identity of each milk drink.',
      },
      {
        imageKey: 'roar_bean_arabica_s18',
        captionVi: 'Phối trộn có Arabica Cầu Đất S18 giúp vị sữa nóng ngọt thanh như kem bơ hạt phỉ.',
        captionEn: 'Cầu Đất S18 Arabica lends sweet hazelnut-cream harmony under silky steamed milk.',
      },
    ],
    spec: {
      dose: '18g (Double Ristretto 30g)',
      water: '60ml (Piccolo) / 90ml (Cortado) / 130ml (Flat White)',
      temp: 'Sữa 58–62°C',
      time: '27s shot + 12s steam',
      grindVi: 'Mịn Espresso',
      grindEn: 'Fine Espresso',
    },
    introVi: [
      'Rất nhiều khách hàng lẫn Barista mới vào nghề thường nhầm lẫn giữa Latte, Flat White, Cortado và Piccolo vì nguyên liệu đều chỉ có Espresso và sữa tươi đánh nóng. Sự khác biệt quyết định nằm ở tỷ lệ sữa trên cà phê và độ dày lớp bọt microfoam.',
      'Piccolo (90–100ml) dùng 1 shot Ristretto cho cảm giác nhỏ gọn đậm đà; Cortado (120–130ml) cân bằng 1:1 giữa Double Espresso và sữa ấm ít bọt; còn Flat White (150–170ml) trứ danh của Úc nổi bật nhờ lớp bọt siêu mỏng 4–5mm mịn mượt như nhung.',
    ],
    introEn: [
      'Latte, Flat White, Cortado, and Piccolo share the same two ingredients—espresso and steamed milk—yet taste wildly different because of milk-to-coffee ratios and foam depth.',
      'Piccolo (90–100ml) showcases a punchy ristretto, Cortado (120–130ml) balances 1:1 equal parts, and Australian Flat White (150–170ml) shines with velvety 4–5mm microfoam.',
    ],
    stepsVi: [
      'Chuẩn bị đúng cỡ ly: ly thủy tinh 100ml cho Piccolo, ly Gibraltar 130ml cho Cortado, tách sứ tulip 160ml cho Flat White.',
      'Chiết xuất Double Ristretto (30g từ 18g bột) cho Flat White hoặc Single Ristretto (20g) cho Piccolo.',
      'Đánh sữa tươi lạnh 4°C với thời gian nạp khí rất ngắn (chỉ 2 giây) để tạo lớp bọt siêu mỏng 3–5mm.',
      'Dừng vòi hơi sớm ở 58–60°C (thấp hơn Latte 3–4°C) để sữa đạt đỉnh ngọt lactose và uống được ngay không bỏng lưỡi.',
      'Rót dứt khoát từ độ cao 4cm để hòa crema, sau đó hạ sát miệng ly vẽ tim hoặc tulip nhỏ gọn.',
    ],
    stepsEn: [
      'Select proper glassware: 100ml glass for Piccolo, 130ml Gibraltar for Cortado, 160ml ceramic cup for Flat White.',
      'Pull a 30g Double Ristretto for Flat White/Cortado or 20g Single Ristretto for Piccolo.',
      'Stretch cold 4°C milk for just 2 seconds to produce whisper-thin 3–5mm microfoam.',
      'Stop steaming at 58–60°C to preserve peak natural lactose sweetness.',
      'Pour steadily from 4cm to integrate crema, then drop close to finish a crisp heart or tulip.',
    ],
    baristaTipVi: 'Đừng bao giờ rót lại sữa đã đánh thừa từ ly trước — protein sữa bị biến tính lần 2 sẽ mất hoàn toàn độ bóng và vị ngọt.',
    baristaTipEn: 'Never re-steam leftover milk—second-heat proteins lose their glossy microfoam texture and sweet finish.',
    primaryProductSlug: 'roar-espresso-gold',
    secondaryProductSlug: 'roasted-beans-arabica-s18',
    upsellHeadlineVi: 'Nền Espresso ngọt caramel chuẩn Flat White Úc',
    upsellHeadlineEn: 'Caramel-Sweet Espresso Built for Australian Flat Whites',
    upsellReasonVi:
      'ROAR Espresso Gold kết hợp Arabica Cầu Đất S18 tạo nền cà phê đậm mùi sô-cô-la sữa và hạt dẻ cười tuyệt hảo khi đi cùng sữa nóng 60°C.',
    upsellReasonEn:
      'ROAR Espresso Gold paired with Cầu Đất Arabica S18 delivers milk-chocolate and hazelnut sweetness under 60°C microfoam.',
    seoKeywordsVi: 'phân biệt flat white cortado piccolo latte, tỷ lệ pha flat white chuẩn úc, đánh sữa microfoam 60 độ',
    seoKeywordsEn: 'flat white vs cortado vs piccolo, australian flat white ratio, 60c microfoam guide',
    interlinks: [
      { labelVi: 'Đánh Sữa Microfoam & Latte Art Cơ Bản', labelEn: 'Silky Microfoam & Latte Art Guide', to: '/brewing-handbook/latte-art-va-danh-sua-microfoam-cho-barista', kind: 'handbook' },
      { labelVi: 'Tính Cost Ly & Lợi Nhuận Quán Cà Phê', labelEn: 'Cafe Cup Cost & Margin Calculator', to: '/cafe-calculator', kind: 'tool' },
      { labelVi: 'Hạt Rang Arabica Cầu Đất S18 (kg)', labelEn: 'Roasted Arabica S18 Whole Beans', to: '/product/roasted-beans-arabica-s18', kind: 'product' },
    ],
    faqs: [
      {
        qVi: 'Flat White khác Cappuccino ở điểm nào rõ nhất?',
        qEn: 'What is the biggest difference between Flat White and Cappuccino?',
        aVi: 'Cappuccino có lớp bọt dày 1.2–1.5cm bông xốp tách biệt, còn Flat White có lớp microfoam siêu mỏng 4–5mm hòa quyện đồng nhất từ ngụm đầu đến ngụm cuối.',
        aEn: 'Cappuccino carries a fluffy 1.2–1.5cm foam cap, while Flat White features thin 4–5mm wet-paint microfoam integrated throughout the cup.',
      },
    ],
  },

  // ─── POUR-OVER & PHA THỦ CÔNG (32–35) ──────────────────────────────────────
  {
    id: 32,
    slug: 'pour-over-kalita-wave-va-origami-dripper-ngot-can-bang',
    topic: 'manual',
    topicVi: 'Pour-Over & Pha Thủ Công',
    topicEn: 'Manual & Pour-Over',
    titleVi: 'Pha Pour-Over Bằng Kalita Wave Đáy Phẳng & Origami Dripper: Ngọt Tròn Cân Bằng',
    titleEn: 'Kalita Wave Flat-Bottom & Origami Dripper Guide: Balanced Sweetness',
    excerptVi:
      'Khám phá sự khác biệt giữa phễu đáy phẳng 3 lỗ Kalita Wave và phễu 20 rãnh Origami — hai vũ khí giúp người mới pha thủ công vẫn đạt ly cà phê ngọt sạch ít lỗi.',
    excerptEn:
      'Compare flat-bottom Kalita Wave stability with 20-rib Origami versatility to brew sweet, forgiving pour-over cups every morning.',
    readMinutes: 5,
    coverImageKey: 'handbook_origami_kalita_pour',
    galleryImages: [
      {
        imageKey: 'roasted_arabica_selection',
        captionVi: 'Arabica Cầu Đất rang Light-Medium bung nốt cam chín và trà hoa nhài trên phễu Kalita Wave.',
        captionEn: 'Light-Medium Cầu Đất Arabica unfolds ripe orange and jasmine tea aromatics in a Kalita Wave.',
      },
      {
        imageKey: 'roar_arabica_selection_pack',
        captionVi: 'Dòng ROAR Arabica Selection phù hợp cả giấy lọc lượn sóng (Wave) lẫn giấy hình nón V60.',
        captionEn: 'ROAR Arabica Selection adapts cleanly to both wave flat-bottom and conical filters.',
      },
    ],
    spec: {
      dose: '15g',
      water: '240ml (Ratio 1:16)',
      temp: '91–93°C',
      time: '2:40 – 3:05',
      grindVi: 'Vừa (650–720µm)',
      grindEn: 'Medium (650–720µm)',
    },
    introVi: [
      'Nếu phễu V60 hình nón nổi tiếng với vị chua sáng sắc nét nhưng đòi hỏi kỹ thuật rót ổn định, thì Kalita Wave đáy phẳng lại được giới Barista yêu chuộng nhờ sự đồng đều đáng kinh ngạc: tầng bột phẳng giúp nước đi qua mọi hạt cà phê với thời gian tiếp xúc gần như nhau.',
      'Trong khi đó, phễu sứ Origami với 20 đường rãnh sâu vừa dùng được giấy lọc sóng Kalita để lấy vị ngọt tròn, vừa chuyển sang giấy lọc nón V60 để tăng độ thanh thoát hoa quả chỉ trong tích tắc.',
    ],
    introEn: [
      'While conical V60 drippers highlight brisk acidity with high sensitivity to pouring errors, flat-bottom Kalita Wave brewers promote uniform bed depth and rounded sweetness.',
      'The 20-rib ceramic Origami bridges both worlds—accepting wave filters for round caramel balance or conical papers for brisk floral clarity.',
    ],
    stepsVi: [
      'Đặt giấy lọc lượn sóng (Wave 185) vào phễu, tráng kỹ 60ml nước nóng từ tâm ra rìa để khử mùi giấy và làm ấm bình server.',
      'Cho 15g Arabica xay cỡ vừa (680µm), lắc ngang nhẹ cho bề mặt bột phẳng hoàn toàn.',
      'Nhịp 1 (0:00–0:40): rót 45ml nước 92°C theo vòng xoắn ốc nhẹ và ủ bloom 40 giây.',
      'Nhịp 2 (0:40–1:25): rót thêm 95ml (tổng 140ml), giữ mực nước ổn định cao hơn mặt bột khoảng 1.5cm.',
      'Nhịp 3 (1:25–2:00): rót nốt 100ml (tổng 240ml) tập trung vào vòng tròn đồng tâm trung tâm; tổng thời gian chảy cạn đạt 2:45–3:00.',
    ],
    stepsEn: [
      'Seat a 185 wave filter and rinse thoroughly with 60ml hot water to remove paper taste and warm the server.',
      'Dose 15g medium-ground Arabica (~680µm) and shake gently to level the flat bed.',
      'Pour 1 (0:00–0:40): spiral 45ml at 92°C and bloom 40 seconds.',
      'Pour 2 (0:40–1:25): add 95ml (to 140ml), keeping slurry height steady ~1.5cm above grounds.',
      'Pour 3 (1:25–2:00): pour final 100ml (to 240ml) in tight concentric circles; finish drawdown around 2:45–3:00.',
    ],
    baristaTipVi: 'Với phễu Kalita Wave, tránh rót trực tiếp vào thành giấy lượn sóng vì dễ làm xẹp nếp gấp giấy gây tắc lỗ thoát nước.',
    baristaTipEn: 'Avoid pouring directly onto wave filter walls, which can collapse the flutes and restrict bottom drainage.',
    primaryProductSlug: 'arabica-selection',
    secondaryProductSlug: 'roasted-beans-arabica-s18-cbu',
    upsellHeadlineVi: 'Arabica Cầu Đất ngọt thanh cho Kalita & Origami',
    upsellHeadlineEn: 'Sweet Cầu Đất Arabica for Kalita & Origami',
    upsellReasonVi:
      'ROAR Arabica Selection và Hạt Arabica S18 CBU Washed tỏa hương hoa trắng, cam vàng và hậu ngọt mật ong cực hợp phễu đáy phẳng.',
    upsellReasonEn:
      'ROAR Arabica Selection and S18 CBU Washed express white blossoms, citrus, and honey sweetness cleanly on flat-bottom brewers.',
    seoKeywordsVi: 'cách pha kalita wave, pha pour over origami dripper, so sánh phễu đáy phẳng và v60',
    seoKeywordsEn: 'kalita wave brew guide, origami dripper recipe, flat bottom vs conical pour over',
    interlinks: [
      { labelVi: 'Pour-Over V60 Giọt Vàng Cao Nguyên', labelEn: 'Highland V60 Pour-Over Guide', to: '/brewing-handbook/pour-over-v60-giot-vang-cao-nguyen', kind: 'handbook' },
      { labelVi: 'Đồng Hồ Bấm Giờ Pha Pour-Over Trực Tiếp', labelEn: 'Interactive Pour-Over Live Timer', to: '/dong-ho-pha-che', kind: 'tool' },
      { labelVi: 'ROAR Arabica Selection Cầu Đất', labelEn: 'ROAR Arabica Selection', to: '/product/arabica-selection', kind: 'product' },
    ],
    faqs: [
      {
        qVi: 'Người mới tập Pour-Over nên mua V60 hay Kalita Wave trước?',
        qEn: 'Should pour-over beginners start with V60 or Kalita Wave?',
        aVi: 'Kalita Wave dễ cho ly cà phê ngọt cân bằng ngay từ những lần pha đầu nhờ thiết kế 3 lỗ đáy kiểm soát tốc độ dòng chảy tự nhiên.',
        aEn: 'Kalita Wave is much more forgiving for beginners because its 3-hole flat base self-regulates flow rate for consistently sweet cups.',
      },
    ],
  },
  {
    id: 33,
    slug: 'ky-thuat-pha-v60-4-6-tetsu-kasuya-chinh-chua-ngot',
    topic: 'manual',
    topicVi: 'Pour-Over & Pha Thủ Công',
    topicEn: 'Manual & Pour-Over',
    titleVi: 'Công Thức V60 4:6 Của Tetsu Kasuya: Chủ Động Chỉnh Độ Chua & Độ Ngọt Bằng Nhịp Rót',
    titleEn: 'Tetsu Kasuya 4:6 V60 Method: Dial Acidity & Sweetness by Pour Split',
    excerptVi:
      'Chia tổng 300ml nước thành 40% đầu chỉnh chua-ngọt và 60% sau chỉnh độ đậm đặc — công thức vô địch World Brewers Cup cực dễ áp dụng tại nhà.',
    excerptEn:
      'Split 300ml water into 40% flavor balance and 60% strength control with this World Brewers Cup winning V60 framework.',
    readMinutes: 6,
    coverImageKey: 'product_arabica_selection',
    galleryImages: [
      {
        imageKey: 'journal_ethiopia_heritage',
        captionVi: 'Công thức 4:6 giúp phô diễn trọn vẹn tầng hương trái cây chín của dòng Arabica chế biến ướt.',
        captionEn: 'The 4:6 method highlights bright stone-fruit layers of washed highland Arabica.',
      },
      {
        imageKey: 'roar_bean_arabica_cbu',
        captionVi: 'Cỡ xay thô hơn V60 thông thường (800–880µm) giúp 5 nhịp rót chảy thoáng, không đắng chát.',
        captionEn: 'A slightly coarser 800–880µm grind keeps all five pours clean and astringency-free.',
      },
    ],
    spec: {
      dose: '20g',
      water: '300ml (120ml + 180ml · Ratio 1:15)',
      temp: '92°C',
      time: '3:20 – 3:35',
      grindVi: 'Thô-vừa (820–880µm)',
      grindEn: 'Medium-Coarse (820–880µm)',
    },
    introVi: [
      'Phương pháp 4:6 do nhà vô địch World Brewers Cup 2016 Tetsu Kasuya sáng tạo đã thay đổi cách cả thế giới pha V60: thay vì phải đổi cỡ xay hay nhiệt độ liên tục, bạn điều khiển trực tiếp hương vị chỉ bằng cách chia lượng nước của 5 nhịp rót.',
      '40% lượng nước đầu tiên (120ml) quyết định độ chua và ngọt: rót 50ml + 70ml để ly cà phê ngọt hơn, hoặc 70ml + 50ml để tăng vị chua sáng trái cây. 60% lượng nước còn lại (180ml) quyết định độ đậm: chia 3 nhịp 60ml cho vị đậm vừa, hoặc 2 nhịp 90ml cho vị nhẹ thanh.',
    ],
    introEn: [
      'Created by 2016 World Brewers Cup champion Tetsu Kasuya, the 4:6 method lets you steer acidity, sweetness, and strength purely through pour volume splits rather than endless grind tweaks.',
      'The first 40% (120ml) tunes balance—50ml + 70ml amplifies sweetness, whereas 70ml + 50ml lifts bright acidity. The remaining 60% (180ml) controls strength via 2 or 3 separate pours.',
    ],
    stepsVi: [
      'Xay 20g Arabica cỡ thô-vừa (như muối biển nhỏ, ~850µm) — nhớ xay thô hơn V60 chuẩn 2–3 nấc.',
      'Nhịp 1 (0:00): rót 50ml nước 92°C (muốn ngọt sâu) hoặc 70ml (muốn chua thanh), chờ nước rút cạn hoàn toàn ở giây 0:45.',
      'Nhịp 2 (0:45): rót phần còn lại của 40% đầu (70ml hoặc 50ml sao cho tổng đạt 120ml), đợi rút cạn lúc 1:30.',
      'Nhịp 3 (1:30): rót 60ml (tổng 180ml) để bắt đầu phần 60% xây dựng cấu trúc đậm đặc.',
      'Nhịp 4 (2:10) & Nhịp 5 (2:45): rót thêm 2 nhịp 60ml (đạt 240ml và 300ml), kết thúc hoàn toàn ở 3:25–3:35.',
    ],
    stepsEn: [
      'Grind 20g Arabica medium-coarse (~850µm)—2 to 3 clicks coarser than standard V60.',
      'Pour 1 (0:00): pour 50ml for sweeter balance (or 70ml for brighter acidity) and let drain fully until 0:45.',
      'Pour 2 (0:45): add remainder of first 40% to reach 120ml total; drain until 1:30.',
      'Pour 3 (1:30): pour 60ml (180ml total) to initiate the 60% strength phase.',
      'Pours 4 & 5 (2:10 & 2:45): add two more 60ml pours to reach 300ml, finishing drawdown around 3:30.',
    ],
    baristaTipVi: 'Quy tắc bắt buộc của 4:6 là chờ mặt nước rút sát lớp bột ở mỗi nhịp trước khi rót nhịp tiếp theo; điều này giúp vị ngọt đường nâu nổi bật rõ rệt.',
    baristaTipEn: 'Allow each pour to drain completely to the coffee bed before starting the next—this pulses sweetness dramatically.',
    primaryProductSlug: 'roasted-beans-arabica-s18-cbu',
    secondaryProductSlug: 'arabica-selection',
    upsellHeadlineVi: 'Arabica S18 CBU Washed chuẩn bài thi V60 4:6',
    upsellHeadlineEn: 'S18 CBU Washed Arabica Tuned for 4:6 V60',
    upsellReasonVi:
      'Hạt Arabica S18 CBU chế biến ướt tuyển chọn Cầu Đất có độ ngọt tự nhiên cao, cực nhạy với từng thay đổi nhỏ của nhịp rót 4:6.',
    upsellReasonEn:
      'High-grown Cầu Đất S18 CBU Washed carries vivid citrus-honey clarity that responds beautifully to 4:6 pour splits.',
    seoKeywordsVi: 'công thức pha v60 4:6 tetsu kasuya, cách chỉnh vị chua ngọt pour over, hướng dẫn pha v60 chuyên nghiệp',
    seoKeywordsEn: 'tetsu kasuya 4:6 v60 recipe, adjust acidity sweetness pour over, world brewers cup v60',
    interlinks: [
      { labelVi: 'Thước Cỡ Xay 1:1 & Bảng Click Timemore / Comandante', labelEn: '1:1 Grind Ruler & Grinder Click Chart', to: '/thuoc-co-xay-ty-le-pha', kind: 'tool' },
      { labelVi: 'Bánh Xe Hương Vị SCA Tương Tác', labelEn: 'Interactive SCA Flavor Wheel', to: '/banh-xe-huong-vi', kind: 'tool' },
      { labelVi: 'Hạt Rang Arabica S18 CBU Washed', labelEn: 'Arabica S18 CBU Washed Beans', to: '/product/roasted-beans-arabica-s18-cbu', kind: 'product' },
    ],
    faqs: [
      {
        qVi: 'Tại sao công thức 4:6 lại yêu cầu xay thô hơn V60 thông thường?',
        qEn: 'Why does the 4:6 recipe require a coarser grind than regular V60?',
        aVi: 'Vì bạn rót tới 5 lần và khuấy động tầng bột nhiều lần hơn, cỡ xay thô (~850µm) giúp ngăn chiết xuất quá mức gây đắng chát và giữ tổng thời gian quanh 3 phút 30 giây.',
        aEn: 'Five separate pours create higher agitation, so a coarser ~850µm grind prevents over-extraction while keeping drawdown near 3:30.',
      },
    ],
  },
  {
    id: 34,
    slug: 'aeropress-inverted-dao-nguoc-dam-vi-nhu-espresso',
    topic: 'manual',
    topicVi: 'Pour-Over & Pha Thủ Công',
    topicEn: 'Manual & Pour-Over',
    titleVi: 'Kỹ Thuật Pha AeroPress Đảo Ngược (Inverted) Tạo Cốt Đậm Sánh Như Espresso',
    titleEn: 'Inverted AeroPress Concentrate: Espresso-Style Body Anywhere',
    excerptVi:
      'Tận dụng cơ chế ngâm toàn phần (full immersion) + ép khí áp suất tay để tạo 60ml cốt cà phê sánh mịn dùng pha Latte đá, Cà phê muối hoặc uống đen khi du lịch.',
    excerptEn:
      'Combine full immersion and manual air pressure to press 60ml syrupy concentrate ideal for iced lattes, salt coffee, or travel.',
    readMinutes: 5,
    coverImageKey: 'journal_moka_aeropress',
    galleryImages: [
      {
        imageKey: 'journal_moka_aeropress_syphon',
        captionVi: 'Dựng ngược ống AeroPress giúp không một giọt cà phê nào bị rò rỉ trong 90 giây ngâm ủ.',
        captionEn: 'Inverting the AeroPress eliminates premature drip-through during the 90-second steep.',
      },
      {
        imageKey: 'roar_bean_culi_s18',
        captionVi: 'Hạt Culi S18 tròn đều đậm hương sô-cô-la cực kỳ bùng nổ khi chiết xuất bằng AeroPress đảo ngược.',
        captionEn: 'Single-seed Culi S18 peaberries deliver dense chocolate aromatics under inverted AeroPress extraction.',
      },
    ],
    spec: {
      dose: '18g',
      water: '85ml (Ratio ~1:4.7)',
      temp: '91°C',
      time: '1:45 (ngâm 1:15 + ép 30s)',
      grindVi: 'Mịn-vừa (420–480µm)',
      grindEn: 'Medium-Fine (420–480µm)',
    },
    introVi: [
      'Cách pha AeroPress truyền thống dễ làm mất 10–15ml nước đầu tiên chảy lọt qua giấy lọc trước khi kịp đậy pít-tông. Phương pháp Đảo Ngược (Inverted) giải quyết triệt để vấn đề này, biến ống AeroPress thành bình ngâm kín giữ trọn 100% thời gian tiếp xúc giữa bột mịn và nước nóng.',
      'Thành phẩm thu được là khoảng 60ml nước cốt sánh mịn, sạch cặn hoàn toàn và đủ sức nâng đỡ sữa tươi, đá viên hay kem muối mà không cần máy pha Espresso hàng chục triệu đồng.',
    ],
    introEn: [
      'Standard upright AeroPress brewing allows early drip-through before vacuum seal forms. Inverting the brewer transforms it into a zero-bypass immersion chamber for concentrated extraction.',
      'The result is ~60ml of clean, velvety concentrate strong enough for iced lattes and Vietnamese salted cream without owning an espresso machine.',
    ],
    stepsVi: [
      'Lắp pít-tông vào thân ống sâu khoảng 1.5cm (ngay dưới vạch số 4) rồi đặt ngược vững chắc lên mặt bàn phẳng.',
      'Đổ 18g cà phê xay mịn-vừa (~450µm) vào khoang chứa và đặt 2 tờ giấy lọc (đã tráng ướt) vào nắp lưới.',
      'Rót 85ml nước nóng 91°C, dùng thìa khuấy dứt khoát 10 vòng trong 10 giây đầu để toàn bộ bột ngậm nước.',
      'Đợi đến phút 1:05, xoáy chặt nắp lưới, ấn nhẹ đẩy hết khoảng không khí thừa rồi úp ngược dứt khoát lên ly sứ chắc chắn.',
      'Dùng trọng lượng thân trên ép chậm và đều tay trong 25–30 giây; dừng ngay khi nghe tiếng xì khí (hiss) để cốt luôn ngọt mượt.',
    ],
    stepsEn: [
      'Insert plunger ~1.5cm past the #4 mark and stand the AeroPress inverted on a flat counter.',
      'Add 18g medium-fine coffee (~450µm) and pre-wet two paper filters inside the cap.',
      'Pour 85ml water at 91°C and stir vigorously for 10 seconds to wet every particle.',
      'At 1:05, twist the cap tight, press gently to expel trapped air, and carefully flip onto a sturdy mug.',
      'Press steadily over 25–30 seconds and stop right at the hiss to prevent harsh bitterness.',
    ],
    baristaTipVi: 'Lồng 2 tờ giấy lọc cùng lúc tạo áp suất cản cao hơn, cho cốt AeroPress dày crema giả mịn và sạch vị hơn hẳn khi dùng 1 tờ.',
    baristaTipEn: 'Doubling up two paper filters raises resistance slightly, producing a richer body and ultra-clean cup.',
    primaryProductSlug: 'roasted-beans-culi-s18',
    secondaryProductSlug: 'roar-espresso',
    upsellHeadlineVi: 'Culi S18 & Espresso Blend chuẩn cốt AeroPress',
    upsellHeadlineEn: 'Culi S18 & Espresso Blend for AeroPress Concentrates',
    upsellReasonVi:
      'Hạt Culi S18 Tây Nguyên chứa hàm lượng tinh dầu và cafein đậm đà, tạo lớp cốt AeroPress sánh quyện khi uống đen hay pha Latte đá.',
    upsellReasonEn:
      'Highland Culi S18 peaberries pack rich aromatics and natural oils that shine in concentrated AeroPress brews.',
    seoKeywordsVi: 'cách pha aeropress đảo ngược inverted, pha cốt espresso bằng aeropress, công thức aeropress đậm vị',
    seoKeywordsEn: 'inverted aeropress espresso style recipe, strong aeropress concentrate, travel coffee guide',
    interlinks: [
      { labelVi: 'AeroPress Linh Hoạt Du Lịch & Văn Phòng', labelEn: 'Classic AeroPress Travel Guide', to: '/brewing-handbook/aeropress-linh-hoat-khi-du-lich-va-van-phong', kind: 'handbook' },
      { labelVi: 'Kiểm Tra Cỡ Xay 450µm Trên Thước 1:1', labelEn: 'Inspect 450µm on 1:1 Grind Ruler', to: '/thuoc-co-xay-ty-le-pha', kind: 'tool' },
      { labelVi: 'Hạt Rang Culi S18 Tuyển Chọn', labelEn: 'Roasted Culi S18 Peaberry Beans', to: '/product/roasted-beans-culi-s18', kind: 'product' },
    ],
    faqs: [
      {
        qVi: 'Làm sao để lật AeroPress đảo ngược không bị bung đổ nước nóng?',
        qEn: 'How do I flip an inverted AeroPress safely without spills?',
        aVi: 'Hãy luôn đẩy pít-tông vào sâu tối thiểu 1.5–2cm trước khi rót nước, ép nhẹ bớt khí thừa trước khi vặn nắp và đặt ly úp lên nắp trước khi lật cả cụm cùng lúc.',
        aEn: 'Always seat the plunger at least 1.5–2cm deep, press out air before locking the cap, and place your mug upside down over the cap before flipping everything together.',
      },
    ],
  },
  {
    id: 35,
    slug: 'japanese-iced-pour-over-ca-phe-pha-da-thom-hoa-qua',
    topic: 'manual',
    topicVi: 'Pour-Over & Pha Thủ Công',
    topicEn: 'Manual & Pour-Over',
    titleVi: 'Japanese Iced Pour-Over (Flash Brew): Khóa Hương Hoa Quả Arabica Cầu Đất Trên Đá',
    titleEn: 'Japanese Iced Pour-Over (Flash Brew): Lock Floral Aromatics Over Ice',
    excerptVi:
      'Chiết xuất nóng trực tiếp lên 40% đá viên trong bình server giúp giữ trọn mùi hoa cam, mật ong tươi sáng hơn gấp nhiều lần so với Cold Brew ủ chậm.',
    excerptEn:
      'Brew hot directly onto 40% ice inside the server to flash-lock vibrant citrus blossoms and honey notes far brighter than slow cold brew.',
    readMinutes: 5,
    coverImageKey: 'product_brewing_ritual',
    galleryImages: [
      {
        imageKey: 'arabica_s18_cbu_beans',
        captionVi: 'Arabica Cầu Đất CBU rang sáng-vừa giữ nguyên hợp chất thơm bay hơi khi hạ nhiệt tức thì.',
        captionEn: 'Light-Medium Cầu Đất CBU Arabica preserves volatile floral esters under instant flash-chilling.',
      },
      {
        imageKey: 'journal_culi_peaberry',
        captionVi: 'Tỷ lệ 60% nước nóng : 40% đá viên tạo ly cà phê lạnh trong veo như trà hổ phách.',
        captionEn: 'A 60% hot water to 40% ice split delivers jewel-bright, tea-like iced clarity.',
      },
    ],
    spec: {
      dose: '20g',
      water: '180ml nước nóng + 120g đá viên (Tổng 300g)',
      temp: '93°C',
      time: '2:15 – 2:35',
      grindVi: 'Mịn hơn V60 nóng 2 nấc (560–620µm)',
      grindEn: '2 Clicks Finer Than Hot V60 (560–620µm)',
    },
    introVi: [
      'Khác với Cold Brew dùng nước lạnh ủ 16 tiếng (cho vị trầm, êm nhưng ít hương hoa tươi), Japanese Iced Coffee (Flash Brew) chiết xuất bằng nước nóng 93°C để giải phóng toàn bộ tinh dầu thơm, rồi ngay lập tức rơi xuống lớp đá viên trong bình nhằm "đóng băng" hương thơm trước khi bị oxy hóa.',
      'Chỉ mất đúng 2 phút 30 giây, bạn đã có ngay ly cà phê đá trong trẻo, hậu ngọt trái cây mọng nước cực kỳ sảng khoái giữa trưa hè.',
    ],
    introEn: [
      'Unlike 16-hour Cold Brew that mutes bright top notes, Japanese Flash Brew extracts volatile aromatics with 93°C water and immediately chills each drop onto ice before oxidation occurs.',
      'In just 2 minutes 30 seconds, you get a sparkling, juicy iced coffee overflowing with highland citrus and stone fruit.',
    ],
    stepsVi: [
      'Tráng giấy lọc V60 rồi đổ bỏ nước tráng; cân đúng 120g đá viên già vào bình thủy tinh server.',
      'Xay 20g Arabica Cầu Đất mịn hơn công thức pha nóng 2 nấc (~580µm) để bù lại lượng nước nóng ít hơn.',
      '0:00 – 0:40: rót 45ml nước 93°C ủ bloom và lắc nhẹ phễu (Rao swirl) cho bột thấm đều.',
      '0:40 – 1:15: rót chậm 70ml (tổng 115ml nước nóng); tiếp tục 1:15 – 1:50 rót nốt 65ml (tổng 180ml).',
      'Khi dòng chảy kết thúc lúc ~2:25, xoay tròn bình server 15 giây cho đá tan đều hạ nhiệt toàn bộ xuống 4°C rồi rót ra ly thêm đá tươi.',
    ],
    stepsEn: [
      'Rinse V60 filter, discard rinse water, and weigh 120g solid ice cubes into the glass server.',
      'Grind 20g Cầu Đất Arabica 2 clicks finer than hot V60 (~580µm) to compensate for less hot brew water.',
      '0:00–0:40: pour 45ml at 93°C, gently swirl to saturate, and bloom.',
      '0:40–1:50: add 70ml then 65ml in two calm spiral pours (180ml hot water total).',
      'At ~2:25 drawdown, swirl the server for 15 seconds until chilled to ~4°C, then serve over fresh ice.',
    ],
    baristaTipVi: 'Cần chỉnh cối xay mịn hơn pha nóng 2 nấc — nếu giữ cỡ xay cũ với chỉ 180ml nước nóng, cà phê sẽ bị thiếu chiết xuất và chua gắt.',
    baristaTipEn: 'Grinding 2 clicks finer is essential—using a standard hot grind with only 180ml hot water produces sour under-extraction.',
    primaryProductSlug: 'roasted-beans-arabica-s18-cbu',
    secondaryProductSlug: 'signature-reserve',
    upsellHeadlineVi: 'Arabica Cầu Đất CBU & Signature Reserve cho Flash Brew',
    upsellHeadlineEn: 'Cầu Đất CBU & Signature Reserve for Flash Brew',
    upsellReasonVi:
      'Hương hoa cà phê, cam chanh và trà ô-long của Arabica Cầu Đất CBU bùng nổ rõ rệt nhất khi pha theo phương pháp Japanese Iced.',
    upsellReasonEn:
      'Coffee blossom, sweet citrus, and oolong notes in Cầu Đất CBU Arabica shine brightest over flash-chilled ice.',
    seoKeywordsVi: 'japanese iced coffee pour over, flash brew cà phê đá thơm hoa quả, pha v60 đá không bị nhạt',
    seoKeywordsEn: 'japanese iced pour over recipe, flash brew v60 ratio, bright iced arabica coffee',
    interlinks: [
      { labelVi: 'Cold Brew Ủ Lạnh 16 Giờ Mượt Mà', labelEn: '16-Hour Smooth Cold Brew Guide', to: '/brewing-handbook/cold-brew-u-lanh-16-gio-it-chua-muot-ma', kind: 'handbook' },
      { labelVi: 'Công Thức V60 4:6 Tetsu Kasuya', labelEn: 'Tetsu Kasuya 4:6 V60 Method', to: '/brewing-handbook/ky-thuat-pha-v60-4-6-tetsu-kasuya-chinh-chua-ngot', kind: 'handbook' },
      { labelVi: 'ROAR Signature Reserve', labelEn: 'ROAR Signature Reserve', to: '/product/signature-reserve', kind: 'product' },
    ],
    faqs: [
      {
        qVi: 'Japanese Iced Coffee khác Cold Brew như thế nào?',
        qEn: 'How does Japanese Iced Coffee differ from Cold Brew?',
        aVi: 'Japanese Iced Coffee chỉ mất 3 phút, vị sáng, thơm hoa quả và thanh như trà; Cold Brew mất 12–18 giờ, vị trầm ấm, đậm sô-cô-la và giảm ~60% độ chua.',
        aEn: 'Japanese Iced takes 3 minutes and tastes floral, crisp, and tea-like; Cold Brew steeps 12–18 hours for chocolaty low-acid smoothness.',
      },
    ],
  },

  // ─── COLD BREW & SIGNATURE ĐÁ (36–39) ──────────────────────────────────────
  {
    id: 36,
    slug: 'cold-brew-concentrate-1-5-pha-san-cho-ca-tuan',
    topic: 'coldbrew',
    topicVi: 'Cold Brew & Signature Đá',
    topicEn: 'Cold Brew & Iced Signature',
    titleVi: 'Ủ Cold Brew Cốt Đặc Tỷ Lệ 1:5 Bảo Quản 7 Ngày: Pha 5 Món Chỉ Trong 30 Giây',
    titleEn: '1:5 Cold Brew Concentrate for the Whole Week: 5 Cafe Drinks in 30 Seconds',
    excerptVi:
      'Chỉ ủ 1 bình 150g bột tối Chủ Nhật để có sẵn 600ml cốt Cold Brew mượt mà, sáng đi làm rót ra pha Đen đá, Sữa yến mạch, Cam sả hay Tonic trong nửa phút.',
    excerptEn:
      'Steep one 150g batch on Sunday night for 600ml silky concentrate ready to pour into 5 iced cafe drinks all week long.',
    readMinutes: 5,
    coverImageKey: 'journal_dirty_nitro_coffee',
    galleryImages: [
      {
        imageKey: 'merch_roar_thermos',
        captionVi: 'Bình giữ nhiệt ROAR giúp mang Cold Brew mát lạnh đi làm suốt 8 giờ không mất mùi.',
        captionEn: 'ROAR insulated tumbler keeps cold brew crisp and aromatic through an 8-hour workday.',
      },
      {
        imageKey: 'studio_roar_thermos',
        captionVi: 'Lọc 2 lớp (rây mịn + giấy lọc V60) giúp bình cốt bảo quản tủ mát 7 ngày vẫn trong ngọt.',
        captionEn: 'Double-filtering through mesh and paper keeps concentrate bright and clean for 7 refrigerated days.',
      },
    ],
    spec: {
      dose: '150g',
      water: '750ml nước lọc mát (Ratio 1:5)',
      temp: '4–8°C (Tủ mát) hoặc 20°C',
      time: '16 giờ',
      grindVi: 'Thô (1000–1150µm)',
      grindEn: 'Coarse (1000–1150µm)',
    },
    introVi: [
      'Thay vì pha sẵn tỷ lệ uống liền 1:12 chiếm đầy cánh tủ lạnh, các quán Specialty và dân văn phòng bận rộn đều chọn ủ Cold Brew Concentrate (cốt đặc 1:5). Một chai thủy tinh 600ml gọn gàng đủ cho 10–12 ly suốt cả tuần.',
      'Nhờ độ đặc cao và lọc sạch bã mịn qua giấy lọc, bình cốt giữ nguyên vị ngọt đường nâu, cacao mượt mà suốt 7–10 ngày trong ngăn mát 4°C.',
    ],
    introEn: [
      'Rather than storing bulky 1:12 ready-to-drink pitchers, specialty cafes brew compact 1:5 Cold Brew Concentrate—one tidy 600ml bottle yields 10–12 drinks all week.',
      'Double-filtered through paper to remove bitter fines, it stays chocolaty and fresh for up to 7–10 days at 4°C.',
    ],
    stepsVi: [
      'Xay thô 150g cà phê (cỡ muối hột to ~1100µm) cho vào bình thủy tinh có nắp kín hoặc túi vải lọc.',
      'Rót 300ml nước lọc sạch trước, khuấy đều cho toàn bộ bột thấm ướt rồi rót nốt 450ml còn lại.',
      'Đậy kín nắp và ủ trong ngăn mát tủ lạnh 16–18 giờ (ủ lạnh giúp hương sạch và ngọt hơn ủ nhiệt độ phòng).',
      'Lọc bước 1 qua rây inox bỏ bã lớn, sau đó lọc bước 2 qua giấy lọc V60 hoặc Chemex để thu ~580–600ml cốt trong veo.',
      'Khi uống: pha tỷ lệ 1 cốt : 1 nước lọc/đá cho Đen đá; 1 cốt : 1.5 sữa yến mạch cho Latte lạnh; hoặc 1 cốt : 1.5 nước cam tươi.',
    ],
    stepsEn: [
      'Coarse-grind 150g coffee (~1100µm) into a sealable glass pitcher or cloth brew bag.',
      'Pour 300ml filtered water, stir thoroughly to saturate, then top with remaining 450ml.',
      'Seal and refrigerate for 16–18 hours for cleaner, sweeter extraction.',
      'Strain once through fine mesh, then polish through a V60/Chemex paper filter to yield ~600ml clear concentrate.',
      'Serve 1:1 with water/ice for iced black, 1:1.5 with oat milk for iced latte, or 1:1.5 with fresh orange juice.',
    ],
    baristaTipVi: 'Tuyệt đối không bóp mạnh túi lọc bã ở bước cuối — việc vắt mạnh sẽ đẩy lớp dầu đắng và cặn mịn làm chai cốt nhanh bị oxy hóa chỉ sau 2 ngày.',
    baristaTipEn: 'Never squeeze the filter bag—pressing forces bitter fines into the bottle and shortens shelf life to 2 days.',
    primaryProductSlug: 'roasted-beans-robusta-s18-honey',
    secondaryProductSlug: 'roasted-beans-arabica-s18-cbu',
    upsellHeadlineVi: 'Phối trộn 60% Arabica + 40% Robusta Honey cho Cold Brew',
    upsellHeadlineEn: '60% Arabica + 40% Robusta Honey Cold Brew Match',
    upsellReasonVi:
      'Robusta S18 Honey mang vị ngọt mật ong dày mượt kết hợp hương cam hoa của Arabica S18 CBU tạo bình cốt Cold Brew cân bằng tuyệt đỉnh.',
    upsellReasonEn:
      'Robusta S18 Honey adds velvety sweetness while Arabica S18 CBU contributes bright citrus aroma to your weekly concentrate.',
    seoKeywordsVi: 'cách ủ cold brew cốt đặc 1:5, bảo quản cold brew bao lâu, công thức pha cold brew cho cả tuần',
    seoKeywordsEn: '1:5 cold brew concentrate recipe, how long does cold brew last, weekly cold brew prep',
    interlinks: [
      { labelVi: 'Cold Brew Sữa & Cold Brew Nitro Mịn Tại Nhà', labelEn: 'Milky & Nitro Cold Brew at Home', to: '/brewing-handbook/cold-brew-sua-va-cold-brew-nitro-min-tai-nha', kind: 'handbook' },
      { labelVi: 'Tính Chi Phí Mỗi Ly Tự Pha vs Mua Quán', labelEn: 'Home-Brew Cost-per-Cup Calculator', to: '/thuoc-co-xay-ty-le-pha', kind: 'tool' },
      { labelVi: 'Bình Giữ Nhiệt Inox ROAR COFFEE', labelEn: 'ROAR Insulated Tumbler', to: '/product/merch-binh-giu-nhiet-roar', kind: 'product' },
    ],
    faqs: [
      {
        qVi: 'Cold Brew cốt đặc để tủ lạnh tối đa được mấy ngày?',
        qEn: 'How long can Cold Brew concentrate stay fresh in the fridge?',
        aVi: 'Nếu lọc qua giấy và đựng trong chai thủy tinh đậy kín ở 4°C, cốt Cold Brew giữ ngon nhất trong 7 ngày và an toàn đến ngày thứ 10.',
        aEn: 'Paper-filtered concentrate stored airtight at 4°C tastes best within 7 days and remains safe up to 10 days.',
      },
    ],
  },
  {
    id: 37,
    slug: 'cold-brew-tra-dao-cam-sa-va-thao-moc-mua-he',
    topic: 'coldbrew',
    topicVi: 'Cold Brew & Signature Đá',
    topicEn: 'Cold Brew & Iced Signature',
    titleVi: 'Cold Brew Cam Sả Thảo Mộc & Cold Brew Chanh Vàng Mật Ong Giải Nhiệt Mùa Hè',
    titleEn: 'Lemongrass Orange & Honey Yuzu Cold Brew: Summer Botanical Signatures',
    excerptVi:
      'Hai công thức Cold Brew trái cây signature bán chạy nhất tại các quán Specialty: cân bằng hoàn hảo giữa hậu ngọt Arabica Cầu Đất, tinh dầu vỏ cam và hương sả tươi.',
    excerptEn:
      'Two bestselling specialty cafe fruit cold brews balancing Cầu Đất Arabica sweetness with fresh lemongrass aromatics and citrus zest.',
    readMinutes: 5,
    coverImageKey: 'handbook_coldbrew_tonic_citrus',
    galleryImages: [
      {
        imageKey: 'snacks_dried_mango',
        captionVi: 'Trang trí lát cam sấy hoặc xoài sấy dẻo ROAR vừa đẹp chuẩn quán vừa thơm dịu tự nhiên.',
        captionEn: 'Garnish with dehydrated citrus or ROAR soft dried mango for aromatic cafe presentation.',
      },
      {
        imageKey: 'roar_brand_dried_fruit_pouch',
        captionVi: 'Thưởng thức Cold Brew trái cây cùng trái cây sấy ít đường tạo bữa trà chiều giải nhiệt cực cuốn.',
        captionEn: 'Pair botanical cold brew with low-sugar highland dried fruit for a refreshing afternoon ritual.',
      },
    ],
    spec: {
      dose: '80ml cốt Cold Brew (1:6)',
      water: '60ml nước cam tươi / nước sả + 15ml mật ong',
      temp: '4°C (Ướp lạnh sâu)',
      time: '2 phút pha chế',
      grindVi: 'Thô (1050µm khi ủ cốt)',
      grindEn: 'Coarse (1050µm base steep)',
    },
    introVi: [
      'Cà phê trái cây (Fruit Cold Brew) là cánh cửa tuyệt vời cho những ngày nắng nóng hoặc người thích vị thanh mát ít caffeine gắt. Thay vì dùng syrup công nghiệp quá ngọt, bí quyết của Barista ROAR là nấu nhanh nước sả gừng tươi và dùng nước ép cam vàng vắt tại chỗ.',
      'Sự kết hợp giữa nốt hoa quả tự nhiên của Arabica chế biến ướt cùng tinh dầu sả – vỏ cam tạo tầng hương sảng khoái dài bất tận.',
    ],
    introEn: [
      'Botanical fruit cold brews offer an invigorating escape from summer heat without cloying commercial syrups. ROAR baristas simmer fresh bruised lemongrass and press ripe Valencia orange juice to order.',
      'Washed Cầu Đất Arabica naturally echoes citrus acidity, weaving coffee and botanicals into one seamless refreshment.',
    ],
    stepsVi: [
      'Đập dập 2 nhánh sả tươi, đun nhỏ lửa với 150ml nước trong 5 phút rồi tắt bếp để nguội hẳn (thu nước cốt sả thơm).',
      'Khuấy 15ml mật ong nguyên chất cùng 50ml nước cam tươi và 30ml nước cốt sả ở đáy ly thủy tinh cao.',
      'Đổ đầy đá viên lớn trong suốt (giúp phân tầng rõ nét và tan chậm).',
      'Rót chậm 80ml cốt Cold Brew Arabica lên trên bề mặt 1 lát cam vàng hoặc lưng muỗng bar để tạo 2 tầng màu vàng – hổ phách.',
      'Vỗ nhẹ 1 nhánh hương thảo (rosemary) hoặc lá bạc hà đặt lên miệng ly để kích hoạt tinh dầu thơm ngay khi chạm mũi.',
    ],
    stepsEn: [
      'Simmer 2 bruised lemongrass stalks in 150ml water for 5 minutes, strain, and chill completely.',
      'Stir 15ml raw honey with 50ml fresh orange juice and 30ml lemongrass infusion at the base of a tall glass.',
      'Pack with large crystal-clear ice cubes for clean layering.',
      'Slowly float 80ml Arabica Cold Brew over an orange wheel or barspoon back for crisp dual-layer visuals.',
      'Slap a fresh rosemary sprig or mint leaf and place on top for immediate aromatic lift.',
    ],
    baristaTipVi: 'Vắt thêm 3ml nước cốt chanh vàng (hoặc tắc) vào ly Cold Brew Cam Sả sẽ làm vị ngọt sắc nét hơn hẳn nhờ cân bằng axit-đường.',
    baristaTipEn: 'A tiny 3ml squeeze of fresh lemon brightens sweet orange juice and sharpens the coffee finish.',
    primaryProductSlug: 'arabica-selection',
    secondaryProductSlug: 'xoai-say-deo',
    upsellHeadlineVi: 'Arabica Cầu Đất & Xoài Sấy Dẻo cho ly Signature mùa hè',
    upsellHeadlineEn: 'Cầu Đất Arabica & Soft Dried Mango Summer Pairing',
    upsellReasonVi:
      'ROAR Arabica Selection ủ lạnh mang vị chua cam dịu tự nhiên, đi kèm Xoài Sấy Dẻo tạo trải nghiệm thưởng thức trái cây nhiệt đới trọn vẹn.',
    upsellReasonEn:
      'Cold-steeped ROAR Arabica Selection shines with juicy citrus notes that pair effortlessly with ROAR Soft Dried Mango.',
    seoKeywordsVi: 'cách pha cold brew cam sả, công thức cold brew chanh vàng mật ong, đồ uống cà phê giải nhiệt mùa hè',
    seoKeywordsEn: 'orange lemongrass cold brew recipe, honey yuzu cold brew, summer specialty coffee drinks',
    interlinks: [
      { labelVi: 'Espresso Tonic & Cold Brew Cam Sả Giải Nhiệt', labelEn: 'Espresso Tonic & Citrus Cold Brew', to: '/brewing-handbook/espresso-tonic-va-cold-brew-cam-sa-giai-nhiet-mua-he', kind: 'handbook' },
      { labelVi: 'Ghép Cặp Cà Phê × Hạt & Trái Cây Sấy (-10%)', labelEn: 'Coffee × Highland Snacks Pairing Lab', to: '/ghep-cap-ca-phe-hat', kind: 'tool' },
      { labelVi: 'Xoài Sấy Dẻo Nguyên Chất ROAR', labelEn: 'ROAR Soft Dried Mango', to: '/product/xoai-say-deo', kind: 'product' },
    ],
    faqs: [
      {
        qVi: 'Có thể dùng hạt Robusta pha Cold Brew Cam Sả được không?',
        qEn: 'Can I use Robusta beans for Orange Lemongrass Cold Brew?',
        aVi: 'Bạn có thể phối tối đa 20–30% Robusta Honey để tăng hậu ngọt dày, nhưng nên giữ 70–80% Arabica Cầu Đất để mùi cam sả không bị lấn át bởi vị đắng đậm.',
        aEn: 'You can blend up to 20–30% Honey Robusta for body, while keeping 70–80% Arabica so delicate orange and lemongrass stay bright.',
      },
    ],
  },
  {
    id: 38,
    slug: 'kyoto-slow-drip-cold-brew-nho-giot-lanh-8-gio',
    topic: 'coldbrew',
    topicVi: 'Cold Brew & Signature Đá',
    topicEn: 'Cold Brew & Iced Signature',
    titleVi: 'Kyoto Slow-Drip Cold Brew Nhỏ Giọt Lạnh 8 Giờ: Vị Rượu Vang & Mật Hoa Trong Trẻo',
    titleEn: 'Kyoto Slow-Drip Cold Brew (8-Hour Ice Tower): Winey & Floral Clarity',
    excerptVi:
      'Khám phá nghệ thuật nhỏ giọt từng giọt nước đá tan bằng tháp Kyoto (Dutch Coffee) — tạo ly cà phê lạnh hương rượu vang đỏ và trái cây chín độc nhất vô nhị.',
    excerptEn:
      'Master the mesmerizing Japanese ice-drip tower method to extract wine-like, liqueur-smooth cold coffee over 6–8 hours.',
    readMinutes: 5,
    coverImageKey: 'journal_french_press_lab',
    galleryImages: [
      {
        imageKey: 'arabica_s18_beans',
        captionVi: 'Arabica S18 rang sáng-vừa giải phóng tầng hương quả mọng và mật hoa khi nhỏ giọt chậm.',
        captionEn: 'Light-Medium Arabica S18 unlocks red-berry and honey aromatics through slow percolation.',
      },
      {
        imageKey: 'product_owl_roast',
        captionVi: 'Dòng ROAR Cú Mèo (Owl) thanh tao cho hậu vị sạch như trà rượu vang khi ủ tiếp 12 giờ sau nhỏ giọt.',
        captionEn: 'Refined ROAR Owl roast yields crisp wine-like elegance when rested 12 hours after dripping.',
      },
    ],
    spec: {
      dose: '50g',
      water: '300g đá viên + 200ml nước lạnh (Ratio 1:10)',
      temp: '2–5°C (Nước đá tan)',
      time: '6 – 8 giờ (40–45 giọt/phút)',
      grindVi: 'Vừa (680–750µm)',
      grindEn: 'Medium (680–750µm)',
    },
    introVi: [
      'Nếu Cold Brew ngâm ủ truyền thống ví như trà ủ êm dịu thì Kyoto Slow-Drip (hay Dutch Coffee) chính là "rượu vang thượng hạng" của thế giới cà phê. Thay vì ngâm ngập bột trong nước, từng giọt nước đá lạnh tan ra rơi chậm lên tầng bột suốt 6–8 giờ liên tục.',
      'Quá trình thẩm thấu chậm ở nhiệt độ gần đóng băng vừa chiết xuất hương hoa rực rỡ vừa tạo phản ứng oxy hóa nhẹ mang âm hưởng quả mọng lên men, ca cao mượt và hậu vị ngọt kéo dài.',
    ],
    introEn: [
      'If immersion cold brew is smooth comfort, Kyoto Slow-Drip (Dutch Coffee) is vintage wine. Rather than soaking grounds, icy meltwater percolates drop-by-drop through the coffee bed over 6–8 hours.',
      'Near-freezing percolation yields shimmering clarity, aromatic berry-wine complexity, and a silky syrupy mouthfeel.',
    ],
    stepsVi: [
      'Đặt giấy lọc tròn dưới đáy phễu chứa bột, cho 50g Arabica xay cỡ vừa (~700µm) vào và làm phẳng bề mặt.',
      'Thấm ướt trước toàn bộ tầng bột bằng 40ml nước lạnh (pre-wet) rồi đặt thêm 1 tờ giấy lọc tròn lên trên để phân tán giọt nước đều.',
      'Cho 300g đá viên và 200ml nước lọc lạnh vào bầu thủy tinh trên cùng.',
      'Chỉnh van đồng thau ở tốc độ 40–45 giọt/phút (khoảng 1 giọt mỗi 1.4 giây) và kiểm tra lại sau 1 giờ đầu.',
      'Sau khi nhỏ giọt xong (6–8 giờ), đậy kín bình đựng để nghỉ trong tủ mát thêm 12 giờ (resting) trước khi rót thưởng thức cùng 1 viên đá cầu lớn.',
    ],
    stepsEn: [
      'Seat a round paper filter at the bottom, dose 50g medium-ground Arabica (~700µm), and level gently.',
      'Pre-wet grounds evenly with 40ml cold water and place a top round filter paper to diffuse incoming drops.',
      'Fill the upper glass chamber with 300g ice cubes and 200ml cold filtered water.',
      'Calibrate the brass valve to 40–45 drops/minute (~1 drop every 1.4s) and re-check after the first hour.',
      'Once complete (6–8 hours), seal and rest refrigerated for 12 hours to marry aromatics before pouring over a single large ice sphere.',
    ],
    baristaTipVi: 'Bước "ủ nghỉ" (resting) 12–24 giờ trong chai thủy tinh kín sau khi nhỏ giọt xong giúp hương rượu trái cây và độ ngọt mượt tăng rõ rệt gấp đôi.',
    baristaTipEn: 'Resting the finished drip in an airtight glass bottle for 12–24 hours dramatically rounds out berry-wine aromatics.',
    primaryProductSlug: 'roasted-beans-arabica-s18',
    secondaryProductSlug: 'roar-cu-meo-thanh-tao',
    upsellHeadlineVi: 'Arabica S18 & Cú Mèo Thanh Tao cho tháp Kyoto',
    upsellHeadlineEn: 'Arabica S18 & Refined Owl for Kyoto Towers',
    upsellReasonVi:
      'Hương hoa trắng, quả mọng và hậu ngọt sâu của Arabica S18 cùng ROAR Cú Mèo biến mỗi ly Kyoto Slow-Drip thành tác phẩm cảm quan đích thực.',
    upsellReasonEn:
      'Floral berry brightness in Arabica S18 and ROAR Owl turns every Kyoto ice-drip glass into a sensory showcase.',
    seoKeywordsVi: 'cách pha kyoto slow drip cold brew, dutch coffee nhỏ giọt lạnh, pha tháp cà phê lạnh 8 giờ',
    seoKeywordsEn: 'kyoto slow drip cold brew guide, dutch coffee ice tower recipe, slow drip rate drops per minute',
    interlinks: [
      { labelVi: 'Ủ Cold Brew Cốt Đặc 1:5 Cho Cả Tuần', labelEn: 'Weekly 1:5 Cold Brew Concentrate', to: '/brewing-handbook/cold-brew-concentrate-1-5-pha-san-cho-ca-tuan', kind: 'handbook' },
      { labelVi: 'Ảnh Hưởng Của Sơ Chế Natural, Honey & Washed', labelEn: 'Natural vs Honey vs Washed Brewing', to: '/brewing-handbook/anh-huong-cua-so-che-natural-honey-washed-den-cach-pha', kind: 'handbook' },
      { labelVi: 'ROAR Cú Mèo Thanh Tao', labelEn: 'ROAR Owl Refined Roast', to: '/product/roar-cu-meo-thanh-tao', kind: 'product' },
    ],
    faqs: [
      {
        qVi: 'Vì sao phải đặt thêm 1 tờ giấy lọc tròn lên mặt trên bột cà phê khi pha Kyoto?',
        qEn: 'Why place a second round paper filter on top of the grounds?',
        aVi: 'Giấy lọc mặt trên giúp giọt nước lan tỏa đều khắp toàn bộ bề mặt bột thay vì khoét một lỗ sâu ở chính giữa gây chiết xuất không đều.',
        aEn: 'A top dispersion filter spreads each drop across the whole coffee bed instead of drilling a single channel down the center.',
      },
    ],
  },
  {
    id: 39,
    slug: 'dirty-coffee-sua-lanh-va-espresso-nong-phan-tang-hoan-hao',
    topic: 'coldbrew',
    topicVi: 'Cold Brew & Signature Đá',
    topicEn: 'Cold Brew & Iced Signature',
    titleVi: 'Dirty Coffee Phân Tầng Hoàn Hảo: Cân Nhiệt Sữa Lạnh 2°C & Shot Ristretto Nóng',
    titleEn: 'Perfect Layered Dirty Coffee: 2°C Chilled Milk Meets Hot Ristretto',
    excerptVi:
      'Tạo hiệu ứng "vệt loang hổ phách" huyền thoại của Dirty Coffee không đá bằng cách làm lạnh ly ở ngăn đông, dùng sữa cô đặc lạnh sâu và kéo Ristretto sát miệng ly.',
    excerptEn:
      'Create the iconic no-ice amber cascade of Dirty Coffee using a freezer-chilled glass, ultra-cold rich milk, and a close-pulled hot Ristretto.',
    readMinutes: 4,
    coverImageKey: 'product_signature_reserve',
    galleryImages: [
      {
        imageKey: 'studio_signature_reserve',
        captionVi: 'ROAR Signature Reserve tạo lớp crema dày óng ánh loang chậm tuyệt đẹp trên nền sữa trắng.',
        captionEn: 'ROAR Signature Reserve delivers syrupy crema that cascades dramatically over white milk.',
      },
      {
        imageKey: 'roar_signature_reserve_pack',
        captionVi: 'Không cần dùng đá viên — độ lạnh sâu từ ly và sữa giữ trọn hương béo ngậy nguyên bản đến ngụm cuối.',
        captionEn: 'Zero ice dilution preserves velvety richness and hot-meets-cold contrast until the final sip.',
      },
    ],
    spec: {
      dose: '19g (Double Ristretto 32g)',
      water: '110ml sữa lạnh sâu 2°C (Không đá)',
      temp: 'Ly -10°C · Sữa 2°C · Shot 92°C',
      time: '28 giây chiết xuất trực tiếp',
      grindVi: 'Mịn Espresso (250µm)',
      grindEn: 'Fine Espresso (250µm)',
    },
    introVi: [
      'Dirty Coffee gây nghiện không chỉ vì hiệu ứng thị giác mãn nhãn mà còn bởi cú chạm đối lập đầy mê hoặc trên đầu lưỡi: lớp Ristretto nóng hổi đậm mùi bơ đường cháy ở tầng trên gặp ngay dòng sữa lạnh sâu béo ngậy bên dưới — hoàn toàn không có một viên đá nào làm loãng vị.',
      'Chìa khóa để hai tầng không hòa lẫn ngay lập tức nằm ở sự chênh lệch tỷ trọng nhiệt độ: ly thủy tinh phải làm lạnh trước trong ngăn đông ít nhất 20 phút và vòi chiết xuất đặt cách mặt sữa không quá 2cm.',
    ],
    introEn: [
      'Dirty Coffee captivates through pure sensory contrast: hot, caramelized ristretto floating directly above icy velvet milk—with zero ice cubes to dilute flavor.',
      'Clean marbling relies on thermal density difference: freeze the serving glass for 20 minutes and pull the ristretto within 2cm of the milk surface.',
    ],
    stepsVi: [
      'Đặt ly thủy tinh thành dày (180–200ml) vào ngăn đông tủ lạnh trước tối thiểu 20 phút cho lớp sương mờ phủ bên ngoài.',
      'Pha nền sữa lạnh sâu (2°C): 90ml sữa tươi nguyên kem thanh trùng + 20ml kem béo thực vật hoặc sữa cô đặc lạnh (giúp tăng độ sánh).',
      'Kê khay nâng dưới grouphead sao cho miệng ly lạnh nằm sát ngay dưới vòi tay pha (cách 1–2cm).',
      'Chiết xuất Double Ristretto (19g bột → 30–32g cốt trong 27–29 giây) chảy êm trực tiếp lên mặt sữa lạnh.',
      'Phục vụ ngay không khuấy; hướng dẫn khách uống từng ngụm lớn để cảm nhận tầng nóng đậm hòa tan vào tầng sữa lạnh mượt.',
    ],
    stepsEn: [
      'Chill a thick 180–200ml glass in the freezer for at least 20 minutes until lightly frosted.',
      'Combine 90ml cold pasteurized whole milk with 20ml chilled heavy cream or evaporated milk at 2°C for higher density.',
      'Elevate the glass right beneath the portafilter spouts (1–2cm clearance).',
      'Pull a 30–32g Double Ristretto (from 19g dose in 27–29s) gently onto the chilled milk.',
      'Serve immediately without stirring—take generous sips to experience hot espresso melting into cold sweet milk.',
    ],
    baristaTipVi: 'Nếu không có máy Espresso, bạn vẫn làm được Dirty Coffee đỉnh cao bằng cốt Moka Pot hoặc AeroPress đảo ngược rót chậm qua lưng thìa lạnh.',
    baristaTipEn: 'No espresso machine? Float hot Moka Pot or inverted AeroPress concentrate slowly over the back of a chilled spoon.',
    primaryProductSlug: 'signature-reserve',
    secondaryProductSlug: 'roar-espresso-gold',
    upsellHeadlineVi: 'ROAR Signature Reserve cho ly Dirty Coffee chuẩn quán',
    upsellHeadlineEn: 'ROAR Signature Reserve for Signature Dirty Coffee',
    upsellReasonVi:
      'Hương sô-cô-la đen, caramel bơ và crema sánh mượt của Signature Reserve tạo hiệu ứng loang mây và hậu ngọt béo xuất sắc.',
    upsellReasonEn:
      'Dark chocolate, butterscotch aroma, and dense crema make Signature Reserve effortless to layer over chilled milk.',
    seoKeywordsVi: 'cách làm dirty coffee phân tầng đẹp, công thức dirty coffee chuẩn quán, cà phê sữa lạnh không đá',
    seoKeywordsEn: 'layered dirty coffee recipe, no ice espresso cold milk, barista dirty latte technique',
    interlinks: [
      { labelVi: 'Phân Biệt Ristretto, Espresso & Lungo', labelEn: 'Ristretto vs Espresso vs Lungo Guide', to: '/brewing-handbook/ristretto-espresso-va-lungo-phan-biet-ty-le-chiet-xuat', kind: 'handbook' },
      { labelVi: 'Cà Phê Cacao Mocha Nguyên Chất', labelEn: 'Pure Highland Cacao Mocha Guide', to: '/brewing-handbook/ca-phe-cacao-mocha-nguyen-chat-va-bot-cacao-tay-nguyen', kind: 'handbook' },
      { labelVi: 'ROAR Signature Reserve (Báo Đen)', labelEn: 'ROAR Signature Reserve', to: '/product/signature-reserve', kind: 'product' },
    ],
    faqs: [
      {
        qVi: 'Tại sao uống Dirty Coffee không nên khuấy lên ngay?',
        qEn: 'Why should Dirty Coffee be enjoyed without stirring first?',
        aVi: 'Cái hay nhất của Dirty Coffee là trải nghiệm 3 tầng cảm giác thay đổi theo từng ngụm: ngụm 1 nóng đậm hương espresso, ngụm 2 béo ngậy hòa quyện và ngụm cuối ngọt lạnh thanh tao.',
        aEn: 'Its signature pleasure is tasting the shifting thermal gradient—bold hot ristretto first, creamy balance mid-cup, and sweet chilled milk at the finish.',
      },
    ],
  },

  // ─── SÁNG TẠO, CACAO & SỮA HẠT (40–43) ─────────────────────────────────────
  {
    id: 40,
    slug: 'ca-phe-cacao-mocha-nguyen-chat-va-bot-cacao-tay-nguyen',
    topic: 'fusion',
    topicVi: 'Sáng Tạo, Cacao & Sữa Hạt',
    topicEn: 'Creative, Cacao & Plant Milk',
    titleVi: 'Pha Cà Phê Cacao Mocha Đắng Ngọt Sâu Với Bột Cacao Nguyên Chất Tây Nguyên',
    titleEn: 'Artisan Highland Cacao Mocha Using 100% Pure Unsweetened Cacao Powder',
    excerptVi:
      'Tạm biệt sốt sô-cô-la hương liệu ngọt gắt: học cách đánh sốt cacao tươi (blooming cacao) trong 20 giây kết hợp Espresso tạo ly Mocha chuẩn quán Specialty.',
    excerptEn:
      'Ditch artificial chocolate syrups—bloom 100% pure Vietnamese cacao powder into fresh ganache in 20 seconds for deep artisan Mocha.',
    readMinutes: 5,
    coverImageKey: 'handbook_cacao_mocha_fusion',
    galleryImages: [
      {
        imageKey: 'cacao_pure_powder',
        captionVi: 'Bột Cacao nguyên chất ROAR giàu bơ cacao tự nhiên cho mùi thơm trầm ấm không gắt đường.',
        captionEn: 'ROAR 100% pure cacao powder retains natural cocoa butter for velvety depth without excess sugar.',
      },
      {
        imageKey: 'roar_brand_cacao_pouch',
        captionVi: 'Tạo hỗn hợp sốt cacao sệt (paste) bằng nước 85°C trước khi rót Espresso giúp ly mịn không vón cục.',
        captionEn: 'Blooming cacao powder into a glossy paste at 85°C prevents clumps and unlocks rich aroma.',
      },
    ],
    spec: {
      dose: '12g Bột Cacao nguyên chất + 1 shot Espresso (36g)',
      water: '25ml nước nóng đánh sốt + 150ml sữa tươi / sữa hạt',
      temp: '85°C (Cacao) · 62°C (Sữa nóng)',
      time: '3 phút',
      grindVi: 'Mịn Espresso hoặc Phin đậm',
      grindEn: 'Fine Espresso or Bold Phin',
    },
    introVi: [
      'Đa số ly Mocha công nghiệp trở nên ngấy vì sử dụng sốt sô-cô-la pha sẵn đầy đường hóa học và hương vani tổng hợp. Khi chuyển sang Bột Cacao nguyên chất 100% lên men tự nhiên từ Tây Nguyên, vị đắng thanh của cacao hòa quyện cùng nốt caramel của Espresso tạo chiều sâu hương vị hoàn toàn khác biệt.',
      'Bí quyết lớn nhất khi pha bột cacao nguyên chất là bước "ủ nở cacao" (blooming) với nước 80–85°C và một nhúm muối biển cực nhỏ để đánh tan toàn bộ bơ cacao thành hỗn hợp sệt bóng mượt.',
    ],
    introEn: [
      'Most commercial Mochas taste cloying due to synthetic chocolate syrups. Switching to 100% pure fermented Vietnamese cacao unlocks real dark-chocolate complexity that amplifies espresso caramel notes.',
      'The crucial technique is blooming cacao powder with 80–85°C water and a tiny pinch of sea salt into a glossy ganache paste before adding coffee and milk.',
    ],
    stepsVi: [
      'Rây 12g bột Cacao nguyên chất ROAR vào ly cùng 10–12g mật ong (hoặc đường nâu) và 1 hạt muối biển nhỏ.',
      'Rót 25ml nước nóng 85°C, dùng cây đánh bọt cầm tay hoặc thìa miết tròn 15 giây đến khi hỗn hợp thành sốt sô-cô-la sệt mịn.',
      'Chiết xuất 36g Espresso (hoặc 45ml cốt Phin đậm) trực tiếp vào lớp sốt cacao và khuấy đều cho hòa quyện.',
      'Phiên bản nóng: rót 150ml sữa tươi đánh microfoam 62°C và rắc nhẹ 1 lớp bột cacao khô lên bề mặt.',
      'Phiên bản đá: cho đầy đá viên, rót 130ml sữa tươi lạnh (hoặc sữa yến mạch) rồi rưới hỗn hợp Espresso Cacao lên trên.',
    ],
    stepsEn: [
      'Sift 12g pure ROAR cacao powder into a mug with 10–12g honey or brown sugar and a tiny pinch of sea salt.',
      'Add 25ml 85°C water and whisk 15 seconds until smooth, glossy dark chocolate ganache forms.',
      'Pull 36g Espresso (or 45ml bold Phin) straight into the cacao paste and stir well.',
      'Hot version: pour 150ml 62°C microfoam milk and dust lightly with dry cacao.',
      'Iced version: pack with ice, pour 130ml chilled dairy or oat milk, and top with the espresso-cacao mixture.',
    ],
    baristaTipVi: 'Chỉ 1 nhúm muối biển cực nhỏ (0.2g) trong sốt cacao sẽ kích hoạt cảm nhận ngọt tự nhiên và triệt tiêu vị chát nhẹ của vỏ hạt cacao.',
    baristaTipEn: 'A tiny 0.2g pinch of sea salt amplifies natural chocolate sweetness and smooths out cacao tannin.',
    primaryProductSlug: 'bot-cacao',
    secondaryProductSlug: 'roar-espresso',
    upsellHeadlineVi: 'Combo Bột Cacao Nguyên Chất & Espresso ROAR',
    upsellHeadlineEn: 'Pure Highland Cacao & ROAR Espresso Duo',
    upsellReasonVi:
      'Bột Cacao nguyên chất 100% không pha đường kết hợp ROAR Espresso giúp bạn tự pha 25–30 ly Mocha chuẩn quán ngay tại nhà.',
    upsellReasonEn:
      '100% unsweetened ROAR Cacao Powder paired with ROAR Espresso yields 25–30 artisan cafe Mochas at home.',
    seoKeywordsVi: 'cách pha cà phê cacao mocha ngon, bột cacao nguyên chất tây nguyên, công thức mocha không bị vón cục',
    seoKeywordsEn: 'pure cacao mocha recipe, blooming cacao powder espresso, vietnamese highland cacao coffee',
    interlinks: [
      { labelVi: 'Tự Chọn Combo Cà Phê + Cacao (-10% đến -15%)', labelEn: 'Build Coffee + Cacao Saver Combo', to: '/combo-tiet-kiem', kind: 'tool' },
      { labelVi: 'Pha Cà Phê Sữa Hạt Không Tách Lớp', labelEn: 'Plant Milk Coffee Without Curdling', to: '/brewing-handbook/ca-phe-sua-hat-mac-ca-hanh-nhan-khong-tach-lop', kind: 'handbook' },
      { labelVi: 'Bột Cacao Nguyên Chất ROAR', labelEn: 'ROAR 100% Pure Cacao Powder', to: '/product/bot-cacao', kind: 'product' },
    ],
    faqs: [
      {
        qVi: 'Tại sao bột cacao nguyên chất thường khó tan nếu khuấy thẳng vào nước lạnh?',
        qEn: 'Why does pure cacao powder clump in cold milk?',
        aVi: 'Bột cacao nguyên chất giữ lại 10–12% bơ cacao tự nhiên vốn chỉ tan chảy ở nhiệt độ trên 36°C; vì vậy luôn cần đánh sệt trước với một ít nước nóng 85°C.',
        aEn: 'Pure cacao retains 10–12% natural cocoa butter that only melts above 36°C—always bloom it in a splash of 85°C water first.',
      },
    ],
  },
  {
    id: 41,
    slug: 'ca-phe-sua-hat-mac-ca-hanh-nhan-khong-tach-lop',
    topic: 'fusion',
    topicVi: 'Sáng Tạo, Cacao & Sữa Hạt',
    topicEn: 'Creative, Cacao & Plant Milk',
    titleVi: 'Bí Quyết Pha Cà Phê Sữa Hạt (Mắc Ca, Hạnh Nhân, Óc Chó) Không Bị Kết Tủa Tách Lớp',
    titleEn: 'Nut-Milk Coffee Mastery (Macadamia & Almond): Prevent Curdling Forever',
    excerptVi:
      'Giải mã nguyên nhân khoa học khiến sữa hạt hay bị vón lợn cợn khi gặp cà phê nóng và 4 mẹo kiểm soát nhiệt độ – pH giúp ly Latte sữa hạt mịn mượt hoàn hảo.',
    excerptEn:
      'Understand the protein-pH science behind nut-milk curdling and master 4 barista rules for silky macadamia and almond lattes.',
    readMinutes: 5,
    coverImageKey: 'journal_plant_milk_cacao_mocha',
    galleryImages: [
      {
        imageKey: 'nuts_macadamia_roar',
        captionVi: 'Sữa hạt Mắc ca Tây Nguyên giàu chất béo không bão hòa tạo độ sánh bơ tuyệt hảo khi đi cùng Espresso.',
        captionEn: 'Highland macadamia milk offers creamy monounsaturated richness that mimics whole dairy.',
      },
      {
        imageKey: 'nuts_almonds_real',
        captionVi: 'Hạnh nhân sấy mộc xay sữa tươi tại nhà hòa quyện cùng cà phê rang Medium-Dark ít chua.',
        captionEn: 'Homemade roasted almond milk harmonizes seamlessly with low-acid Medium-Dark coffee.',
      },
    ],
    spec: {
      dose: '18g Espresso (36g) hoặc 45ml Phin',
      water: '160ml sữa hạt Mắc Ca / Hạnh Nhân',
      temp: 'Sữa nóng tối đa 55–58°C',
      time: '3 phút',
      grindVi: 'Mịn Espresso / Chuẩn Phin',
      grindEn: 'Espresso or Phin',
    },
    introVi: [
      'Sữa hạt Mắc ca, Hạnh nhân và Yến mạch ngày càng phổ biến nhờ thân thiện với người bất dung nạp lactose và giàu Omega-3. Tuy nhiên, nỗi ám ảnh lớn nhất khi tự pha tại nhà là sữa đột ngột kết tủa thành từng mảng lợn cợn ngay khi rót cà phê nóng vào.',
      'Thủ phạm chính là sự kết hợp của hai yếu tố: cà phê rang quá sáng có độ axit cao (pH thấp dưới 4.9) gặp sữa hạt đang bị sốc nhiệt (quá lạnh gặp cà phê 90°C, hoặc đánh nóng quá 60°C làm biến tính protein thực vật).',
    ],
    introEn: [
      'Macadamia, almond, and oat milks are beloved lactose-free upgrades, yet homemade plant-milk coffees frequently split into grainy curds.',
      'Curdling occurs when high-acidity light-roast coffee (low pH) thermally shocks plant proteins—either pouring boiling coffee into cold nut milk or steaming plant milk past 60°C.',
    ],
    stepsVi: [
      'Chọn dòng cà phê rang Medium-Dark đến Dark (như ROAR Espresso Gold hoặc Robusta Honey) có độ chua dịu, pH trung tính hơn Arabica rang sáng.',
      'Làm ấm sữa hạt trước lên 50–55°C (không bao giờ vượt quá 58°C vì protein hạnh nhân tách nước rất nhanh).',
      'Kỹ thuật rót chuẩn: rót CÀ PHÊ CHẬM vào SỮA HẠT (hoặc làm nguội shot cà phê 30 giây xuống ~75°C trước khi rót) để tránh sốc nhiệt.',
      'Nếu tự nấu sữa hạt tại nhà từ nhân Mắc ca/Hạnh nhân ROAR, thêm 1 nhúm cực nhỏ muối nở thực phẩm (0.1g baking soda cho 1 lít sữa) hoặc 15g yến mạch cán để ổn định pH và tạo độ sánh.',
      'Với phiên bản đá: khuấy sữa hạt lạnh cùng đá trước rồi mới rót chậm cốt cà phê đã nguội bớt lên trên.',
    ],
    stepsEn: [
      'Choose Medium-Dark roasts (ROAR Espresso Gold or Robusta Honey) with gentler acidity than Nordic light roasts.',
      'Warm plant milk gently to 50–55°C—never exceed 58°C where almond proteins coagulate.',
      'Temper carefully: let hot espresso rest 30 seconds (~75°C) before slowly pouring into warmed nut milk.',
      'When blending homemade macadamia/almond milk, add 15g rolled oats per liter for barista-grade stability and creaminess.',
      'For iced drinks, chill the nut milk over ice first, then gently float slightly cooled coffee on top.',
    ],
    baristaTipVi: 'Hạt Mắc ca chứa hàm lượng dầu béo tự nhiên lên tới 75%, nên sữa Mắc ca tự nấu là dòng sữa hạt ÍT TÁCH LỚP NHẤT và cho vị béo bơ ngon hơn cả sữa hạnh nhân.',
    baristaTipEn: 'Macadamia nuts contain ~75% healthy natural fats, making macadamia milk the creamiest and most stable plant milk for espresso.',
    primaryProductSlug: 'mac-ca-nut-vo-size-28-32',
    secondaryProductSlug: 'hanh-nhan-say-moc-tach-vo',
    upsellHeadlineVi: 'Hạt Mắc Ca & Hạnh Nhân ROAR tự làm sữa hạt chuẩn Barista',
    upsellHeadlineEn: 'ROAR Macadamia & Almonds for Barista Plant Milk',
    upsellReasonVi:
      'Nhân Mắc Ca Tây Nguyên và Hạnh Nhân sấy mộc không muối của ROAR giữ trọn độ béo thanh, xay sữa hạt kết hợp cà phê cực kỳ mịn mượt.',
    upsellReasonEn:
      'Unsalted highland Macadamia and natural Almonds blend into velvety, naturally sweet barista plant milk at home.',
    seoKeywordsVi: 'cách pha cà phê sữa hạt không bị tách lớp, cà phê sữa mắc ca hạnh nhân, sữa hạt bị kết tủa khi pha cà phê',
    seoKeywordsEn: 'stop nut milk curdling in coffee, macadamia milk latte recipe, almond milk coffee splitting fix',
    interlinks: [
      { labelVi: 'Ghép Cặp Cà Phê × 22 Dòng Hạt Dinh Dưỡng', labelEn: 'Coffee × 22 Highland Nuts Pairing Lab', to: '/ghep-cap-ca-phe-hat', kind: 'tool' },
      { labelVi: 'Cà Phê Phin Sữa Tươi & Sữa Yến Mạch Eat Clean', labelEn: 'Low-Sugar Phin & Oat Milk Guide', to: '/brewing-handbook/ca-phe-phin-sua-tuoi-va-sua-hat-it-ngot-healthy', kind: 'handbook' },
      { labelVi: 'Hạt Mắc Ca Tây Nguyên Size 28–32', labelEn: 'Highland Macadamia Size 28–32', to: '/product/mac-ca-nut-vo-size-28-32', kind: 'product' },
    ],
    faqs: [
      {
        qVi: 'Sữa hạt bị tách lớp nhẹ trong cà phê uống có bị đau bụng không?',
        qEn: 'Is lightly curdled nut-milk coffee unsafe to drink?',
        aVi: 'Hoàn toàn không hỏng nếu sữa vẫn còn hạn sử dụng — đó chỉ là hiện tượng kết tụ protein vật lý do axit cà phê, tuy nhiên hương vị sẽ bớt mịn màng.',
        aEn: 'As long as the milk is fresh, curdling is purely a harmless acid-protein reaction, though it reduces silky texture.',
      },
    ],
  },
  {
    id: 42,
    slug: 'ca-phe-bo-dak-lak-va-ca-phe-kem-trung-muoi-dac-san',
    topic: 'fusion',
    topicVi: 'Sáng Tạo, Cacao & Sữa Hạt',
    topicEn: 'Creative, Cacao & Plant Milk',
    titleVi: 'Cà Phê Bơ Đắk Lắk & Cà Phê Kem Trứng Muối: Công Thức Đánh Bọt Béo Mịn Chuẩn Quán',
    titleEn: 'Đắk Lắk Avocado Coffee & Salted Egg Cream Coffee: Specialty Bar Recipes',
    excerptVi:
      'Hai thức uống đặc sản cao nguyên gây bão giới trẻ: bơ sáp xay mịn không đắng quyện cốt Phin đậm và lớp kem trứng muối mặn béo thơm lừng không tách nước.',
    excerptEn:
      'Two viral Vietnamese specialty signatures: velvety Đắk Lắk avocado cream with bold Phin and savory-sweet salted egg foam.',
    readMinutes: 5,
    coverImageKey: 'cacao_powder_roar',
    galleryImages: [
      {
        imageKey: 'roar_macadamia_kernels_brand',
        captionVi: 'Rắc thêm nhân Mắc ca giã dập lên mặt Cà phê Bơ tạo độ giòn bùi cao cấp chuẩn quán Specialty.',
        captionEn: 'Crushed roasted macadamia kernels add crunchy luxury atop Đắk Lắk avocado coffee.',
      },
      {
        imageKey: 'roar_almond_butter_inshell_brand',
        captionVi: 'Hạnh nhân lát nướng và bột cacao nguyên chất nâng tầm hương vị cho ly kem trứng muối.',
        captionEn: 'Toasted almonds and pure cacao dusting elevate savory-sweet salted egg cream.',
      },
    ],
    spec: {
      dose: '45ml cốt Phin ROAR ĐẬM + 80g bơ sáp chín',
      water: '35ml sữa đặc + 40ml sữa tươi + 80g đá xay',
      temp: 'Lạnh sâu 2–4°C',
      time: '4 phút hoàn thiện',
      grindVi: 'Vừa (Chuẩn Phin đậm)',
      grindEn: 'Medium Phin',
    },
    introVi: [
      'Đắk Lắk không chỉ là thủ phủ Robusta mà còn là xứ sở của những trái bơ sáp 034 dẻo quánh béo ngậy. Khi xay mịn bơ chín cùng sữa đặc và rưới lên trên một dòng cốt cà phê Phin rang đậm đắng thơm, sự đối lập giữa vị béo mát và đắng ngọt tạo nên món tráng miệng uống cực kỳ gây nghiện.',
      'Song hành cùng đó là biến tấu Kem Trứng Muối (Salted Egg Cream): hòa quyện lòng đỏ trứng muối nướng chín nghiền mịn vào kem béo Rich’s đánh bông 70%, phủ dày trên nền cà phê đá tạo hậu vị mặn – béo – thơm đầy cuốn hút.',
    ],
    introEn: [
      'Đắk Lắk pairs its world-famous Robusta with buttery local avocados. Blending ripe avocado into thick chilled cream and pouring bold Phin concentrate on top creates an unforgettable highland dessert drink.',
      'Meanwhile, Salted Egg Cream blends baked, sifted salted egg yolk into half-whipped cream for a rich savory-sweet crown over iced coffee.',
    ],
    stepsVi: [
      'Chọn bơ sáp chín tới (không nẫu), nạo sạch sát vỏ tránh phần xanh sát vỏ gây đắng, cân 80g thịt bơ.',
      'Xay nhuyễn 80g bơ + 35ml sữa đặc + 40ml sữa tươi + 80g đá viên trong 25 giây đến khi hỗn hợp sánh mịn như kem gelato.',
      'Rót sinh tố bơ ra 2/3 ly, sau đó rưới chậm 45ml cốt Phin ROAR ĐẬM đã làm nguội xuống viền ly tạo vân nâu đẹp mắt.',
      'Với biến tấu Kem Trứng Muối: nướng lòng đỏ trứng muối 160°C trong 8 phút (khử tanh bằng rượu mai quế lộ), rây mịn rồi đánh cùng 80ml whipping cream + 15ml sữa đặc + 1g muối biển đến độ sệt chảy ruy-băng.',
      'Hoàn thiện bằng nhân Mắc ca giã nhỏ hoặc lát hạnh nhân nướng giòn và rắc nhẹ 1 chút bột cacao.',
    ],
    stepsEn: [
      'Scoop 80g ripe buttery avocado cleanly, avoiding bitter green flesh closest to the skin.',
      'Blend 80g avocado, 35ml condensed milk, 40ml fresh milk, and 80g ice for 25 seconds until gelato-smooth.',
      'Pour avocado cream two-thirds up the glass and drizzle 45ml cooled bold ROAR ĐẬM concentrate around the rim.',
      'For Salted Egg Cream: bake yolk at 160°C for 8 mins, sieve fine, and whip with 80ml heavy cream, 15ml condensed milk, and 1g sea salt to ribbon stage.',
      'Crown with crushed roasted macadamia nuts or toasted almonds and a whisper of pure cacao.',
    ],
    baristaTipVi: 'Tuyệt đối không xay trực tiếp bơ với cà phê nóng trong máy xay — nhiệt độ cao làm bơ bị đắng gắt ngay lập tức; luôn rưới cốt cà phê đã nguội lên trên sau cùng.',
    baristaTipEn: 'Never blend hot coffee directly with avocado—heat turns avocado bitter instantly; always drizzle cooled concentrate on top.',
    primaryProductSlug: 'roar-dam-bold',
    secondaryProductSlug: 'nhan-mac-ca-size-28-32',
    upsellHeadlineVi: 'Cốt Robusta Đắk Lắk Đậm + Nhân Mắc Ca topping chuẩn vị',
    upsellHeadlineEn: 'Bold Đắk Lắk Robusta + Crunchy Macadamia Topping',
    upsellReasonVi:
      'ROAR COFFEE ĐẬM tạo tầng cốt đậm xuyên qua độ béo dày của bơ sáp và kem trứng muối, tăng độ giòn bùi nhờ Nhân Mắc Ca Tây Nguyên.',
    upsellReasonEn:
      'ROAR ĐẬM cuts effortlessly through lush avocado and salted-egg cream, finished with crunchy highland macadamia kernels.',
    seoKeywordsVi: 'cách làm cà phê bơ đắk lắk không bị đắng, công thức cà phê kem trứng muối, đồ uống đặc sản tây nguyên',
    seoKeywordsEn: 'dak lak avocado coffee recipe, salted egg cream coffee, vietnamese specialty coffee fusion',
    interlinks: [
      { labelVi: 'Cà Phê Muối Huế Bọt Kem Mặn Mịn', labelEn: 'Hue Salted Cream Coffee Guide', to: '/brewing-handbook/ca-phe-muoi-hue-bot-kem-man-min-khong-tach-lop', kind: 'handbook' },
      { labelVi: 'Cà Phê Trứng Hà Nội Bông Mịn Không Tanh', labelEn: 'Hanoi Egg Coffee Guide', to: '/brewing-handbook/ca-phe-trung-ha-noi-bong-min-khong-tanh-giu-nhiet', kind: 'handbook' },
      { labelVi: 'Nhân Mắc Ca Tây Nguyên Tách Vỏ', labelEn: 'Shelled Highland Macadamia Kernels', to: '/product/nhan-mac-ca-size-28-32', kind: 'product' },
    ],
    faqs: [
      {
        qVi: 'Làm sao để sinh tố bơ trong Cà Phê Bơ không bị thâm đen khi để lâu?',
        qEn: 'How do I keep avocado cream bright green without browning?',
        aVi: 'Thêm đúng 2–3 giọt nước cốt chanh tươi vào cối xay cùng bơ giúp chống oxy hóa hoàn toàn mà không hề làm đổi vị béo thơm của bơ.',
        aEn: 'Adding just 2–3 drops of fresh lime juice prevents enzymatic browning without affecting the creamy flavor.',
      },
    ],
  },
  {
    id: 43,
    slug: 'ghep-cap-ca-phe-voi-hat-dinh-duong-va-trai-cay-say',
    topic: 'fusion',
    topicVi: 'Sáng Tạo, Cacao & Sữa Hạt',
    topicEn: 'Creative, Cacao & Plant Milk',
    titleVi: 'Nghệ Thuật Ghép Cặp Cà Phê × Hạt Điều, Mắc Ca, Granola & Xoài Sấy Dẻo (Coffee Pairing)',
    titleEn: 'Sensory Coffee Pairing: Matching Roasts With Cashews, Macadamias & Granola',
    excerptVi:
      'Áp dụng nguyên tắc Đồng Điệu & Tương Phản của chuyên gia Q-Grader để ghép từng dòng cà phê rang mộc với 22 loại hạt dinh dưỡng và trái cây sấy Tây Nguyên.',
    excerptEn:
      'Apply Q-Grader harmony and contrast principles to pair each roast profile with Vietnamese cashews, macadamias, granola, and dried fruit.',
    readMinutes: 5,
    coverImageKey: 'nuts_cafe_pairing_flight_roar',
    galleryImages: [
      {
        imageKey: 'nuts_cashew_salted_roar',
        captionVi: 'Hạt Điều rang củi vỏ lụa mặn nhẹ làm bùng nổ vị ngọt caramel trong ly Phin Robusta đậm.',
        captionEn: 'Lightly salted skin-on roasted cashews amplify caramel sweetness in bold Robusta Phin.',
      },
      {
        imageKey: 'snacks_granola_bars',
        captionVi: 'Granola siêu hạt & bánh hạt dinh dưỡng là bữa sáng cân bằng đường huyết hoàn hảo bên ly Pour-Over.',
        captionEn: 'Seed-rich granola and nut bars balance energy release alongside bright morning pour-over.',
      },
    ],
    spec: {
      dose: '1 ly cà phê chuẩn gu + 25–30g Hạt dinh dưỡng',
      water: '1 ly nước lọc tráng vị giữa các lượt nếm',
      temp: 'Cà phê 60–65°C (Đỉnh cảm quan)',
      time: '15 phút thưởng thức chậm',
      grindVi: 'Theo phương pháp pha chọn sẵn',
      grindEn: 'Matched to chosen brew method',
    },
    introVi: [
      'Cũng giống như rượu vang đi cùng phô mai, cà phê rang mộc bộc lộ thêm hàng chục tầng hương ẩn giấu khi thưởng thức kèm chất béo tốt từ hạt dinh dưỡng hoặc vị chua ngọt tự nhiên của trái cây sấy. Hơn nữa, ăn kèm 25g hạt giàu đạm thực vật và chất xơ giúp làm chậm quá trình hấp thụ caffeine, chấm dứt cảm giác cồn cào dạ dày buổi sáng.',
      'Hai quy tắc vàng trong Coffee Pairing là: Đồng điệu (hạt rang bùi đi với Robusta/Culi nốt cacao) và Tương phản (xoài sấy chua ngọt hoặc mắc ca béo ngậy làm dịu vị đậm của Espresso).',
    ],
    introEn: [
      'Much like wine and cheese, freshly roasted coffee unlocks hidden flavor dimensions alongside healthy nut fats and sun-dried fruit. Pairing 25g of protein-rich nuts also buffers morning caffeine absorption for smooth, jitter-free focus.',
      'Master two Q-Grader rules: Harmony (roasted cashews echoing cacao Robusta) and Contrast (sweet-tart dried mango lifting bright Arabica).',
    ],
    stepsVi: [
      'Phin Robusta Đậm / Sữa Đá × Hạt Điều Rang Muối Vỏ Lụa: vị mặn thanh của muối hạt kích thích tuyến nước bọt, khiến hậu ngọt sô-cô-la của cà phê kéo dài hơn.',
      'Espresso / Cappuccino × Nhân Mắc Ca & Hạnh Nhân Rang Bơ: chất béo mượt của mắc ca hòa quyện hoàn hảo với lớp crema béo ngậy.',
      'Pour-Over V60 Arabica Cầu Đất × Xoài Sấy Dẻo & Nho Vàng: vị ngọt trái cây nhiệt đới làm nổi bật nốt hương hoa cam và độ chua dịu.',
      'Cold Brew Sáng Làm Việc × Granola Siêu Hạt & Hỗn Hợp 5 Loại Hạt: cung cấp Omega-3 và năng lượng bền bỉ suốt 4 tiếng làm việc tập trung.',
      'Thứ tự nếm chuẩn: nhấp 1 ngụm cà phê ở 60°C, ăn 2–3 hạt nhai kỹ cho tinh dầu phủ vòm miệng, rồi nhấp tiếp ngụm thứ 2 để cảm nhận vị mới bung nở.',
    ],
    stepsEn: [
      'Bold Robusta Phin × Salted Skin-On Cashews: gentle sea salt heightens dark chocolate sweetness.',
      'Espresso / Cappuccino × Macadamia & Butter Almonds: creamy nut oils mirror rich espresso crema.',
      'Cầu Đất V60 Arabica × Soft Dried Mango & Golden Raisins: tropical fruit sweetness amplifies bright citrus aromatics.',
      'Office Cold Brew × Super-Nut Granola & 5-Nut Mix: delivers Omega-3 and steady 4-hour focus without crashes.',
      'Tasting sequence: take one sip at 60°C, chew 2–3 nuts to coat the palate, then take a second sip to discover new harmonies.',
    ],
    baristaTipVi: 'Uống cà phê khi nguội nhẹ về mức 58–65°C giúp lưỡi nhận diện vị ngọt tự nhiên của cả hạt điều lẫn cà phê rõ gấp 3 lần lúc còn nóng bỏng 85°C.',
    baristaTipEn: 'Tasting coffee as it cools to 58–65°C lets your palate perceive triple the natural sweetness of both beans and nuts.',
    primaryProductSlug: 'dieu-rang-muoi-vo-lua',
    secondaryProductSlug: 'hat-hon-hop-5-loai',
    upsellHeadlineVi: 'Khay Hạt Dinh Dưỡng Tây Nguyên thưởng thức cùng cà phê',
    upsellHeadlineEn: 'Highland Nut Flight Curated for Coffee Pairing',
    upsellReasonVi:
      'Điều rang muối vỏ lụa, Hỗn hợp 5 loại hạt và Granola ROAR rang mới giòn rụm, tự động giảm 10% khi ghép cặp cùng cà phê.',
    upsellReasonEn:
      'Freshly roasted Cashews, 5-Nut Mix, and ROAR Granola automatically unlock 10% savings when paired with ROAR Coffee.',
    seoKeywordsVi: 'ghép cặp cà phê với hạt dinh dưỡng, uống cà phê ăn hạt gì ngon, coffee pairing hạt điều mắc ca granola',
    seoKeywordsEn: 'coffee and nuts pairing guide, best snacks with vietnamese coffee, cashew macadamia coffee pairing',
    interlinks: [
      { labelVi: 'Trạm Ghép Cặp Cà Phê × 22 Hạt Dinh Dưỡng (-10%)', labelEn: 'Interactive Coffee × Nuts Pairing Lab', to: '/ghep-cap-ca-phe-hat', kind: 'tool' },
      { labelVi: 'Lịch Dinh Dưỡng & Hạt 7 Ngày Cá Nhân Hóa', labelEn: '7-Day Nutrition & Nut Planner', to: '/dinh-duong-7-ngay', kind: 'tool' },
      { labelVi: 'Hạt Điều Rang Muối Vỏ Lụa ROAR', labelEn: 'ROAR Salted Skin-On Cashews', to: '/product/dieu-rang-muoi-vo-lua', kind: 'product' },
    ],
    faqs: [
      {
        qVi: 'Ăn hạt dinh dưỡng trước hay trong khi uống cà phê tốt cho dạ dày hơn?',
        qEn: 'Should I eat nuts before or while drinking morning coffee?',
        aVi: 'Ăn trước 5–7 hạt hạnh nhân hoặc điều khoảng 5 phút trước ngụm cà phê đầu tiên giúp lót dạ dày nhẹ nhàng bằng chất béo tốt, hạn chế cồn cào rất hiệu quả.',
        aEn: 'Eating 5–7 almonds or cashews 5 minutes before your first sip gently buffers stomach acid and smooths caffeine absorption.',
      },
    ],
  },

  // ─── KHOA HỌC NƯỚC, XAY & RANG (44–46) ─────────────────────────────────────
  {
    id: 44,
    slug: 'hieu-ve-tds-va-extraction-yield-chiet-xuat-vang-18-22',
    topic: 'science',
    topicVi: 'Khoa Học Nước, Xay & Rang',
    topicEn: 'Water, Grind & Roast Science',
    titleVi: 'Hiểu Về TDS & Tỷ Lệ Chiết Xuất Vàng 18–22%: Chấm Dứt Pha Cà Phê Theo Cảm Tính',
    titleEn: 'Coffee TDS & 18–22% Extraction Yield Explained: Brew by Science',
    excerptVi:
      'Giải thích dễ hiểu hai chỉ số cốt lõi của SCA (TDS đo độ đậm, EY đo phần trăm chất hòa tan) giúp bạn tự chẩn đoán chuẩn xác lý do ly cà phê bị chua, nhạt hay chát.',
    excerptEn:
      'Demystify SCA Total Dissolved Solids (TDS) and Extraction Yield (EY) to pinpoint whether your cup needs a grind tweak or ratio change.',
    readMinutes: 6,
    coverImageKey: 'journal_water_chemistry',
    galleryImages: [
      {
        imageKey: 'journal_cupping_lab',
        captionVi: 'Kiểm soát chuẩn TDS (1.25–1.45% cho Filter, 8–10% cho Espresso) giúp mọi mẻ pha đồng nhất.',
        captionEn: 'Targeting 1.25–1.45% TDS for filter and 8–10% for espresso guarantees repeatability.',
      },
      {
        imageKey: 'journal_burr_grinder',
        captionVi: 'Độ đồng đều lưỡi dao máy xay quyết định trực tiếp việc bạn có chạm được ngưỡng chiết xuất 20% mà không đắng hay không.',
        captionEn: 'Burr grind uniformity directly determines how cleanly you hit 20% extraction without astringency.',
      },
    ],
    spec: {
      dose: '15g Filter / 18g Espresso',
      water: 'TDS mục tiêu: 1.35% (V60) · 9.0% (Espresso)',
      temp: '92–94°C',
      time: 'EY Vàng: 18% – 22%',
      grindVi: 'Đồng đều (Lưỡi burr thép/titan)',
      grindEn: 'Uniform Burr Grind',
    },
    introVi: [
      'Nhiều người thường nhầm lẫn giữa "đậm đặc" (Strength – đo bằng TDS%) và "chiết xuất nhiều" (Extraction Yield – EY%). Một ly cà phê có thể rất đậm đặc (TDS cao) nhưng vẫn bị chua gắt vì chiết xuất thiếu (EY dưới 18%); ngược lại, một ly pha loãng nước vẫn có thể bị đắng chát vì chiết xuất quá mức (EY trên 22%).',
      'Công thức SCA rất đơn giản: EY% = (Trọng lượng nước thành phẩm × TDS%) / Trọng lượng bột khô. Giữ EY nằm trong "vùng ngọt vàng" 18–22% là bí mật giúp các quán Specialty đạt hương vị ngọt cân bằng trăm ly như một.',
    ],
    introEn: [
      'Brewers often confuse Strength (TDS%) with Extraction Yield (EY%). A strong cup can still taste sour if under-extracted (<18% EY), while a watery cup can taste bitter if over-extracted (>22% EY).',
      'The SCA formula is straightforward: EY% = (Beverage Weight × TDS%) / Dry Dose. Staying inside the 18–22% sweet spot guarantees balanced sweetness every single time.',
    ],
    stepsVi: [
      'Phân biệt cảm giác trên lưỡi: nếu vị chua sắc, mặn và hậu ngắn → Thiếu chiết xuất (Under-extracted <18%) → Cần xay mịn hơn hoặc tăng nhiệt nước 2°C.',
      'Nếu vị đắng khô, chát đầu lưỡi và khé cổ → Chiết xuất quá mức (Over-extracted >22%) → Cần xay thô hơn 2 nấc hoặc rút ngắn thời gian tiếp xúc.',
      'Nếu vị ngọt ngon nhưng cảm giác quá đặc hoặc quá loãng → Đừng đổi cỡ xay, chỉ cần điều chỉnh tỷ lệ nước (ví dụ từ 1:15 sang 1:16.5).',
      'Sử dụng nước pha có tổng khoáng hòa tan TDS 70–120 ppm (không dùng nước cất RO 0 ppm vì thiếu Magie và Canxi để kéo hương thơm).',
      'Ghi lại thông số (Dose – Yield – Time – Click xay) vào sổ tay nếm thử sau mỗi lần đạt ly cà phê ưng ý nhất.',
    ],
    stepsEn: [
      'Diagnose sour, salty, thin cups as Under-extracted (<18% EY): grind finer or raise water temp by 2°C.',
      'Diagnose dry, harsh, astringent cups as Over-extracted (>22% EY): grind coarser or shorten brew time.',
      'If flavor is sweet and balanced yet too strong or weak, keep the grind unchanged and adjust brew ratio only.',
      'Brew with mineral-balanced water at 70–120 ppm TDS—pure 0 ppm RO water lacks magnesium ions needed for aromatics.',
      'Log winning Dose, Yield, Time, and Click numbers in your tasting notebook for instant repeatability.',
    ],
    baristaTipVi: 'Chỉ thay đổi ĐÚNG 1 BIẾN SỐ mỗi lần thử (chỉ chỉnh cỡ xay HOẶC chỉ chỉnh nhiệt độ) để biết chắc chắn yếu tố nào vừa cải thiện ly cà phê của bạn.',
    baristaTipEn: 'Change only ONE variable per test brew (grind OR temperature) so you always know what improved the cup.',
    primaryProductSlug: 'roasted-beans-arabica-s18-cbu',
    secondaryProductSlug: 'roar-espresso',
    upsellHeadlineVi: 'Hạt rang đồng đều chuẩn phòng Lab để kiểm soát EY 20%',
    upsellHeadlineEn: 'Lab-Calibrated Roasts Built for 20% Extraction',
    upsellReasonVi:
      'Mọi mẻ rang ROAR được đo màu Agtron và độ đồng đều hạt sàng 18, giúp hạt hòa tan đồng nhất vào đúng vùng ngọt 19–21% EY.',
    upsellReasonEn:
      'Every ROAR batch is Agtron-verified and Screen-18 graded so solubles extract cleanly into the 19–21% sweet zone.',
    seoKeywordsVi: 'tds cà phê là gì, tỷ lệ chiết xuất extraction yield 18-22%, chuẩn sca pha cà phê, khắc phục cà phê chua đắng',
    seoKeywordsEn: 'coffee tds vs extraction yield, sca 18-22 extraction chart, diagnose sour bitter coffee',
    interlinks: [
      { labelVi: 'Phòng Lab Hóa Học Nước Pha Chế (TDS & GH/KH)', labelEn: 'Brew Water Chemistry Lab', to: '/nuoc-pha-che', kind: 'tool' },
      { labelVi: 'La Bàn Chiết Xuất & Bác Sĩ Pha Chế', labelEn: 'Interactive Extraction Compass', to: '/bac-si-pha-che', kind: 'tool' },
      { labelVi: 'Nước Pha & Nhiệt Độ 90–94°C Trong Chiết Xuất', labelEn: 'Water & 90–94°C Thermal Science', to: '/brewing-handbook/nuoc-pha-va-nhiet-do-90-94c-trong-chiet-xuat', kind: 'handbook' },
    ],
    faqs: [
      {
        qVi: 'Không có khúc xạ kế (Refractometer) đắt tiền thì có áp dụng kiến thức TDS/EY được không?',
        qEn: 'Can I apply TDS and Extraction Yield science without a refractometer?',
        aVi: 'Hoàn toàn được! Chỉ cần cân điện tử 0.1g và la bàn cảm quan (chua → mịn hơn; đắng khô → thô hơn; đậm/nhạt → đổi tỷ lệ nước) là bạn đã kiểm soát tới 90% độ chuẩn xác.',
        aEn: 'Absolutely—a 0.1g scale and simple taste compass (sour → finer; bitter → coarser; strong/weak → ratio) get you 90% of the way there.',
      },
    ],
  },
  {
    id: 45,
    slug: 'degas-ca-phe-sau-rang-bao-lau-uong-ngon-nhat',
    topic: 'science',
    topicVi: 'Khoa Học Nước, Xay & Rang',
    topicEn: 'Water, Grind & Roast Science',
    titleVi: 'Thời Gian Degas Cà Phê Sau Rang: Khi Nào Phin, V60 & Espresso Đạt Đỉnh Hương Vị?',
    titleEn: 'Coffee Degassing Window: Peak Freshness Days for Phin, V60 & Espresso',
    excerptVi:
      'Vì sao cà phê vừa ra khỏi trống rang chưa phải lúc uống ngon nhất? Lịch trình degas chuẩn từng ngày cho từng mức rang và cách bảo quản giữ hương 60 ngày.',
    excerptEn:
      'Why beans straight off the roaster need rest—exact degassing timelines by roast level plus storage rules that lock peak flavor for 60 days.',
    readMinutes: 5,
    coverImageKey: 'product_roasting_drum_clean',
    galleryImages: [
      {
        imageKey: 'journal_burr_grinder_lab',
        captionVi: 'Lớp bọt bloom sủi mạnh đều tay là dấu hiệu nhận biết hạt đang ở cửa sổ đỉnh hương vị (Peak Degas).',
        captionEn: 'A lively, uniform dome during bloom signals beans right inside their peak degassing window.',
      },
      {
        imageKey: 'journal_traceability_lot',
        captionVi: 'Kiểm tra ngày rang & mã lô GS1 trên bao bì van 1 chiều để canh chuẩn lịch mở túi.',
        captionEn: 'Check roast date and GS1 lot code on one-way valve bags to time your opening window.',
      },
    ],
    spec: {
      dose: 'Mở túi sau ngày rang chuẩn',
      water: 'Phin/V60: Ngày 4–7 · Espresso: Ngày 7–14',
      temp: 'Bảo quản: 18–25°C, tránh nắng',
      time: 'Đỉnh ngon nhất: Ngày 7 – 45',
      grindVi: 'Chỉ xay ngay trước khi pha',
      grindEn: 'Grind right before brewing',
    },
    introVi: [
      'Trong quá trình rang ở 200°C, hàng loạt phản ứng Maillard và caramel hóa sinh ra lượng khí CO2 khổng lồ bị nén bên trong cấu trúc tế bào hạt cà phê. Trong 72 giờ đầu sau rang, khí CO2 thoát ra dữ dội đến mức đẩy nước ra khỏi hạt bột khi pha, gây vị chát kim loại (gassy) và dòng chảy Espresso sủi bọt loãng.',
      'Quá trình xả khí tự nhiên này gọi là Degas (Degassing). Canh đúng cửa sổ Degas giúp hương thơm bung mở tròn đầy và vị ngọt hậu đạt đỉnh cao nhất.',
    ],
    introEn: [
      'Roasting at 200°C traps massive volumes of CO2 inside the cellular matrix of each bean. During the first 72 hours, rapid CO2 off-gassing repels brew water, creating hollow, metallic cups and unstable espresso foam.',
      'Resting beans through their natural Degas window lets volatile aromatics settle and unlocks maximum syrupy sweetness.',
    ],
    stepsVi: [
      'Pha Phin & Pour-Over V60 (rang Medium): để hạt nghỉ 4–6 ngày sau rang trước khi pha; đỉnh hương vị kéo dài từ ngày 6 đến ngày 35.',
      'Pha Espresso 9 bar (rang Medium-Dark): để hạt nghỉ tối thiểu 7–10 ngày (thậm chí 12–14 ngày với hạt rang sáng Omni) để crema mịn chắc không sủi bọt khí to.',
      'Pha Cold Brew ủ lạnh: có thể pha sớm từ ngày thứ 3 vì thời gian ngâm 16 giờ đủ để CO2 thoát hết.',
      'Bảo quản chuẩn: giữ nguyên hạt trong túi có van thoát khí 1 chiều ROAR, ép hết không khí thừa trước khi kéo khóa zip và để nơi khô mát tránh bếp nóng.',
      'Nếu lỡ mua hạt quá mới (mới rang 2 ngày) mà muốn uống ngay: xay bột trước 30 phút rồi mới pha (pre-grinding) để CO2 thoát nhanh gấp 10 lần.',
    ],
    stepsEn: [
      'Phin & V60 (Medium roast): rest 4–6 days post-roast; peak flavor runs from day 6 to day 35.',
      '9-bar Espresso (Medium-Dark): rest 7–10 days (up to 14 days for lighter espresso roasts) for dense, stable crema.',
      'Cold Brew: ready as early as day 3 since 16-hour immersion vents CO2 naturally.',
      'Storage rule: keep whole beans in ROAR one-way valve zip pouches, squeeze air out before sealing, and store cool and dark.',
      'Need to brew 2-day-old beans urgently? Pre-grind 30 minutes ahead to accelerate CO2 release tenfold.',
    ],
    baristaTipVi: 'Tuyệt đối không để túi cà phê đang mở dở vào ngăn mát tủ lạnh — sự ngưng tụ hơi ẩm mỗi lần mở ra sẽ làm hạt mất 50% hương thơm chỉ sau 5 ngày.',
    baristaTipEn: 'Never store an opened coffee bag in the refrigerator—daily condensation strips away half of its aromatics within 5 days.',
    primaryProductSlug: 'roar-phin-heritage',
    secondaryProductSlug: 'roasted-beans-robusta-s18',
    upsellHeadlineVi: 'Hạt rang mới mỗi tuần đóng túi van 1 chiều chuẩn Degas',
    upsellHeadlineEn: 'Weekly Small-Batch Roasts in One-Way Valve Pouches',
    upsellReasonVi:
      'ROAR COFFEE in rõ ngày rang và mã lô GS1, giao hàng đúng thời điểm hạt vừa bước vào cửa sổ đỉnh hương vị Peak Flavor.',
    upsellReasonEn:
      'Every ROAR pouch carries its exact roast date and GS1 code, arriving right as your beans enter Peak Flavor.',
    seoKeywordsVi: 'degas cà phê là gì, cà phê mới rang bao lâu uống ngon nhất, cách bảo quản cà phê hạt rang mộc',
    seoKeywordsEn: 'coffee degassing window guide, how long to rest roasted beans, storing coffee beans fresh',
    interlinks: [
      { labelVi: 'Tủ Hạt Cà Phê Tại Nhà & Nhắc Độ Tươi Degas', labelEn: 'Home Bean Vault & Degas Tracker', to: '/tu-hat-ca-phe-tai-nha', kind: 'tool' },
      { labelVi: 'Xác Thực Chính Hãng GS1 & Mã Lô Rang', labelEn: 'GS1 Authenticity & Lot Verifier', to: '/xac-thuc-gs1', kind: 'tool' },
      { labelVi: 'Phòng Rang Ảo Tương Tác (Roast Curve Lab)', labelEn: 'Interactive Roast Curve Lab', to: '/phong-rang-ao', kind: 'tool' },
    ],
    faqs: [
      {
        qVi: 'Cà phê đã xay sẵn nên dùng hết trong bao lâu?',
        qEn: 'How soon should pre-ground coffee be finished?',
        aVi: 'Cà phê bột có diện tích tiếp xúc oxy lớn nên thơm ngon nhất trong 14–21 ngày kể từ khi mở túi; hãy kéo kín khóa zip ngay sau mỗi lần múc.',
        aEn: 'Ground coffee exposes far more surface area to oxygen and tastes brightest within 14–21 days after opening.',
      },
    ],
  },
  {
    id: 46,
    slug: 'anh-huong-cua-so-che-natural-honey-washed-den-cach-pha',
    topic: 'science',
    topicVi: 'Khoa Học Nước, Xay & Rang',
    topicEn: 'Water, Grind & Roast Science',
    titleVi: 'Điều Chỉnh Công Thức Pha Theo Phương Pháp Sơ Chế Natural, Honey & CBU Washed',
    titleEn: 'Adjusting Brew Recipes for Natural, Honey & CBU Washed Processes',
    excerptVi:
      'Hạt Natural nhiều đường dễ chiết xuất nhanh hơn hạt Washed cứng mật độ cao — nắm vững bảng chỉnh nhiệt độ (89–94°C) và cỡ xay để tôn vinh đúng bản sắc từng mẻ sơ chế.',
    excerptEn:
      'Porous high-sugar Naturals extract faster than dense Washed beans—learn exact 89–94°C temperature and grind shifts for every process.',
    readMinutes: 6,
    coverImageKey: 'journal_coffee_processes',
    galleryImages: [
      {
        imageKey: 'journal_anaerobic_ferment',
        captionVi: 'Hạt Natural & Anaerobic cấu trúc xốp giàu đường cần nhiệt nước dịu hơn (89–91°C) để tránh vị lên men gắt.',
        captionEn: 'Porous Natural and Anaerobic beans prefer gentler 89–91°C water to keep fruit sweetness clean.',
      },
      {
        imageKey: 'roar_bean_robusta_honey',
        captionVi: 'Hạt Robusta S18 Honey cân bằng hoàn hảo giữa độ ngọt mật ong và hương ca cao mượt mà.',
        captionEn: 'Robusta S18 Honey bridges syrupy honey sweetness with smooth cacao clarity.',
      },
    ],
    spec: {
      dose: '16g',
      water: '250ml (Ratio 1:15.5)',
      temp: 'Natural 89–90°C · Honey 91–92°C · Washed 93–94°C',
      time: '2:25 (Natural) – 2:55 (Washed)',
      grindVi: 'Natural thô hơn Washed 1–2 nấc',
      grindEn: 'Natural 1–2 clicks coarser than Washed',
    },
    introVi: [
      'Rất nhiều người thắc mắc vì sao dùng cùng công thức V60 94°C cho hai gói cà phê: gói Arabica CBU Washed thơm hoa sáng rực, nhưng gói Natural hoặc Anaerobic lại ra vị nặng nề và chát đuôi. Câu trả lời nằm ở độ xốp tế bào hạt hình thành từ khâu sơ chế sau thu hoạch.',
      'Hạt sơ chế Khô (Natural) phơi nguyên quả giữ lớp thịt quả giàu đường khiến cấu trúc hạt xốp, dễ hòa tan cực nhanh; ngược lại hạt sơ chế Ướt (CBU Washed) sạch vỏ nhầy có mật độ hạt chắc, cần nước nóng hơn và cỡ xay mịn hơn để giải phóng trọn vẹn vị ngọt.',
    ],
    introEn: [
      'Ever wondered why one 94°C recipe makes Washed Arabica sparkle yet makes a Natural lot taste muddy and heavy? Post-harvest processing dramatically changes bean porosity and solubility.',
      'Whole-cherry Natural beans are porous and highly soluble, demanding cooler water and slightly coarser grinds, while dense CBU Washed beans thrive on hotter 93–94°C water.',
    ],
    stepsVi: [
      'Với hạt CBU Washed (Chế biến ướt): dùng nước nóng 93–94°C, cỡ xay vừa-mịn (~650µm) và rót chia 3–4 nhịp để khai thác hết hương hoa cam và hậu ngọt thanh.',
      'Với hạt Honey (Chế biến mật ong): hạ nhiệt về 91–92°C, giữ cỡ xay vừa (~700µm) giúp lớp vị mật ong, đào chín và caramel tròn đầy mà không ngọt gắt.',
      'Với hạt Natural / Anaerobic (Phơi khô nguyên quả): giảm nhiệt xuống 89–90°C, mở cối xay thô hơn 2 nấc (~760µm) và rút ngắn tổng thời gian chảy còn 2:20–2:35.',
      'Giảm khuấy động (agitation) với hạt Natural vì chúng sinh nhiều hạt bụi mịn (fines) dễ làm tắc giấy lọc ở cuối nhịp rót.',
      'Nếm thử song song 2 ly Washed và Honey cùng một vùng nguyên liệu để huấn luyện khứu giác nhận diện bản sắc sơ chế.',
    ],
    stepsEn: [
      'CBU Washed: brew hot at 93–94°C with medium-fine ~650µm grind and 3–4 pours for floral clarity.',
      'Honey Process: dial to 91–92°C and medium ~700µm grind to highlight silky stone fruit and honey sweetness.',
      'Natural / Anaerobic: drop water to 89–90°C, coarsen grind 2 clicks (~760µm), and finish drawdown faster around 2:25.',
      'Minimize heavy swirling on Natural beans, as they generate more fines that can stall filter drainage.',
      'Taste a Washed lot beside a Honey lot from the same region to train your palate on process signatures.',
    ],
    baristaTipVi: 'Khi chuyển từ hạt Washed sang hạt Natural trên máy Espresso, hãy hạ nhiệt nồi hơi xuống 1.5°C và giảm nhẹ áp lực nén để hương quả chín bùng nổ sạch sẽ.',
    baristaTipEn: 'Switching from Washed to Natural on an espresso bar? Drop boiler temp by 1.5°C to keep ripe berry sweetness clean.',
    primaryProductSlug: 'roasted-beans-robusta-s18-honey',
    secondaryProductSlug: 'roasted-beans-robusta-s18-cbu',
    upsellHeadlineVi: 'Trải nghiệm trọn bộ 3 sơ chế Honey · CBU Washed · Natural ROAR',
    upsellHeadlineEn: 'Compare ROAR Honey, CBU Washed & Natural Roasts',
    upsellReasonVi:
      'ROAR cung cấp đầy đủ dòng hạt rang Robusta Honey, Robusta CBU Washed và Arabica CBU chuẩn S18 để bạn trực tiếp so sánh cảm quan.',
    upsellReasonEn:
      'Explore Screen-18 Honey, CBU Washed, and Arabica CBU lots side by side to master process-tuned brewing.',
    seoKeywordsVi: 'cách pha cà phê natural honey washed, khác biệt sơ chế ướt và chế biến mật ong, chỉnh nhiệt độ pha theo sơ chế',
    seoKeywordsEn: 'brewing natural vs honey vs washed coffee, temperature guide coffee processing, honey robusta brew',
    interlinks: [
      { labelVi: 'Khám Phá Hành Trình Farm-to-Cup Tây Nguyên', labelEn: 'Explore ROAR Farm-to-Cup Journey', to: '/farm-to-cup', kind: 'tool' },
      { labelVi: 'Hiểu Về TDS & Tỷ Lệ Chiết Xuất 18–22%', labelEn: 'TDS & 18–22% Extraction Science', to: '/brewing-handbook/hieu-ve-tds-va-extraction-yield-chiet-xuat-vang-18-22', kind: 'handbook' },
      { labelVi: 'Hạt Rang Robusta S18 Honey Tây Nguyên', labelEn: 'Robusta S18 Honey Roasted Beans', to: '/product/roasted-beans-robusta-s18-honey', kind: 'product' },
    ],
    faqs: [
      {
        qVi: 'Chế biến Honey (Mật ong) có phải là tẩm mật ong vào hạt cà phê không?',
        qEn: 'Does Honey-processed coffee have actual honey added?',
        aVi: 'Không hề! Tên gọi "Honey" xuất phát từ lớp chất nhầy tự nhiên giàu đường bao quanh hạt cà phê có màu vàng óng dính như mật ong trong lúc phơi khô trên giàn.',
        aEn: 'Not at all! "Honey" refers purely to the sticky, golden, sugar-rich fruit mucilage left naturally on the parchment during drying.',
      },
    ],
  },

  // ─── PHIN GIẤY, HÒA TAN & VĂN PHÒNG (47–48) ────────────────────────────────
  {
    id: 47,
    slug: 'bi-quyet-pha-ca-phe-phin-giay-drip-bag-thom-nhu-v60',
    topic: 'instant',
    topicVi: 'Phin Giấy, Hòa Tan & Văn Phòng',
    topicEn: 'Drip Bag, Instant & Office',
    titleVi: 'Bí Quyết Pha Cà Phê Phin Giấy (Drip Bag) 3 Nhịp Rót Thơm Ngọt Như V60 Tại Văn Phòng',
    titleEn: '3-Pour Drip Bag Coffee Guide: V60-Quality Clarity at Your Office Desk',
    excerptVi:
      'Chỉ cần ly sứ cao thành và nước nóng 92°C với kỹ thuật 3 nhịp rót chuẩn 150ml, gói Phin Giấy 12g ROAR tỏa hương rang mộc tinh tế không thua kém quán Specialty.',
    excerptEn:
      'Use a tall mug and a disciplined 3-pour 150ml sequence at 92°C to turn a 12g ROAR Drip Bag into specialty-grade office pour-over.',
    readMinutes: 4,
    coverImageKey: 'handbook_drip_bag_pour',
    galleryImages: [
      {
        imageKey: 'drip_gu_viet_box10',
        captionVi: 'Hộp 10 gói Phin Giấy Gu Việt ROAR đóng gói khí Nitơ giữ hương rang mới như vừa xay.',
        captionEn: 'Nitrogen-flushed ROAR Gu Việt Drip Bag Box locks in freshly ground aromatics.',
      },
      {
        imageKey: 'drip_vi_thanh_box10',
        captionVi: 'Phin Giấy Vị Thanh (100% Arabica) cực kỳ thích hợp uống đen nóng hoặc thêm đá giữa giờ chiều.',
        captionEn: 'ROAR Vị Thanh 100% Arabica Drip Bag shines hot or iced during afternoon deep work.',
      },
    ],
    spec: {
      dose: '1 gói Phin Giấy ROAR (12g)',
      water: '150ml nóng (hoặc 95ml cho uống đá)',
      temp: '92–94°C',
      time: '2:15 – 2:30',
      grindVi: 'Xay sẵn chuẩn Drip Bag Nhật Bản',
      grindEn: 'Pre-Calibrated Japanese Drip Grind',
    },
    introVi: [
      'Lỗi phổ biến nhất khi pha cà phê Phin Giấy (Drip Bag) tại văn phòng là chọn ly quá thấp khiến đáy túi bị ngâm chìm trong nước cà phê — biến ly pour-over thơm thanh thành cà phê ngâm đắng đục. Lỗi thứ hai là dội 1 lần quá nhiều nước làm tràn bọt thơm ra ngoài.',
      'Chỉ cần đổi sang ly cao thành và áp dụng đúng 3 nhịp rót chậm trong 2 phút, gói Phin Giấy 12g của ROAR sẽ cho hương vị ngọt sạch bất ngờ ngay tại bàn làm việc hay trên chuyến công tác.',
    ],
    introEn: [
      'The biggest office drip-bag mistake is hanging the filter in a short mug so the pouch sits submerged in brewed coffee—turning clean pour-over into muddy immersion.',
      'Switch to a tall mug and follow a calm 3-pour sequence over 2 minutes to unlock clean, sweet V60-grade aromatics anywhere.',
    ],
    stepsVi: [
      'Lắc nhẹ gói phin giấy cho bột lắng xuống đáy, xé ngang theo đường vạch và mở rộng hai tai móc chắc chắn lên thành ly CAO (tối thiểu 10cm).',
      'Nhịp 1 (Ủ Bloom – 0:00): rót chậm 25–30ml nước nóng 92°C vừa đủ thấm ướt toàn bộ mặt bột, chờ nở thơm đúng 30 giây.',
      'Nhịp 2 (0:30): rót chậm thêm 60ml nước nóng (vừa đầy miệng túi giấy) và đợi nước rút xuống gần hết.',
      'Nhịp 3 (1:15): rót nốt 60ml (nếu uống nóng, tổng 150ml) hoặc chỉ 30ml (nếu pha cốt đậm uống sữa đá).',
      'Nhấc bỏ túi phin giấy ngay khi nước vừa rút xong lúc ~2:20 — không bóp hay ngâm túi lại trong ly.',
    ],
    stepsEn: [
      'Tap grounds to the bottom, tear cleanly along the line, and hook both ears securely over a TALL mug (10cm+).',
      'Pour 1 (Bloom – 0:00): slowly wet all grounds with 25–30ml of 92°C water and bloom 30 seconds.',
      'Pour 2 (0:30): fill gently with 60ml to the top of the pouch and let drain nearly dry.',
      'Pour 3 (1:15): add final 60ml for hot black (150ml total) or just 30ml for iced milk coffee.',
      'Lift and discard the bag right at ~2:20 without squeezing or steeping it back into the mug.',
    ],
    baristaTipVi: 'Nếu ở văn phòng chỉ có bình nước nóng cây lọc (85–88°C), hãy kéo dài bước ủ bloom lên 45 giây và rót thật chậm để bù nhiệt độ.',
    baristaTipEn: 'Using an 86°C office water dispenser? Extend the bloom to 45 seconds and pour slowly to boost extraction.',
    primaryProductSlug: 'phin-giay-gu-viet',
    secondaryProductSlug: 'phin-giay-vi-thanh',
    upsellHeadlineVi: 'Phin Giấy ROAR: Gu Việt · Đậm Vị · Vị Thanh cho bàn làm việc',
    upsellHeadlineEn: 'ROAR Drip Bag Trio for Office & Travel',
    upsellReasonVi:
      'Đóng gói khí Nitơ từng túi lọc Nhật Bản không keo hóa chất, mang trọn vị rang mộc Tây Nguyên đi bất cứ đâu chỉ trong 2 phút.',
    upsellReasonEn:
      'Nitrogen-flushed Japanese ultrasonic filter bags bring freshly roasted highland coffee to any desk in 2 minutes.',
    seoKeywordsVi: 'cách pha cà phê phin giấy drip bag ngon, pha drip bag như v60, cà phê văn phòng tiện lợi rang mộc',
    seoKeywordsEn: 'how to brew drip bag coffee properly, office pour over drip bag, vietnamese drip coffee guide',
    interlinks: [
      { labelVi: 'Chia Tiền Cà Phê Nhóm Văn Phòng + VietQR', labelEn: 'Office Coffee Group Bill Splitter', to: '/chia-tien-ca-phe-nhom', kind: 'tool' },
      { labelVi: 'Phin Giấy ROAR Gu Việt (Hộp 10 Gói)', labelEn: 'ROAR Gu Việt Drip Bag Box', to: '/product/phin-giay-gu-viet', kind: 'product' },
      { labelVi: 'Phin Giấy ROAR Vị Thanh 100% Arabica', labelEn: 'ROAR Vị Thanh Arabica Drip Bag', to: '/product/phin-giay-vi-thanh', kind: 'product' },
    ],
    faqs: [
      {
        qVi: '1 gói Phin Giấy 12g có pha được cà phê sữa đá không?',
        qEn: 'Can one 12g Drip Bag make Vietnamese iced milk coffee?',
        aVi: 'Rất ngon! Bạn chỉ cần pha với tổng 75–85ml nước nóng (chia 3 lần rót chậm) trực tiếp lên 20ml sữa đặc rồi thêm đá già, chọn dòng Phin Giấy Đậm Vị hoặc Gu Việt.',
        aEn: 'Yes! Brew with just 75–85ml hot water in 3 slow pours directly over 20ml condensed milk and ice using Đậm Vị or Gu Việt.',
      },
    ],
  },
  {
    id: 48,
    slug: 'pha-ca-phe-muoi-va-3in1-hoa-tan-ngon-nhu-quan-trong-60-giay',
    topic: 'instant',
    topicVi: 'Phin Giấy, Hòa Tan & Văn Phòng',
    topicEn: 'Drip Bag, Instant & Office',
    titleVi: 'Biến Tấu Cà Phê Muối & Hòa Tan 3in1 Thành 4 Món Quán Đỉnh Cao Trong 60 Giây',
    titleEn: '4 Cafe-Style Instant & Salted Coffee Hacks in 60 Seconds',
    excerptVi:
      'Không chỉ pha nước nóng đơn điệu: biến gói Cà Phê Muối và Hòa Tan ROAR thành Dalgona đánh bông, Bạc Xỉu sữa tươi, Mocha Cacao và Cà Phê Đá Xay siêu nhanh.',
    excerptEn:
      'Go beyond hot water—transform ROAR Salted Coffee and 3in1 sachets into whipped Dalgona, Iced Bạc Xỉu, Cacao Mocha, and Coffee Frappe in 60 seconds.',
    readMinutes: 4,
    coverImageKey: 'instant_3in1_box_chill',
    galleryImages: [
      {
        imageKey: 'instant_silver_chill',
        captionVi: 'ROAR Instant Silver & Gold sấy lạnh giữ tinh chất hương rang đậm đà làm nền hoàn hảo cho mọi biến tấu.',
        captionEn: 'Freeze-dried ROAR Instant Silver & Gold supply rich espresso-like aroma for quick cafe hacks.',
      },
      {
        imageKey: 'instant_3in1_pouch_45_chill',
        captionVi: 'Túi tiết kiệm 45 gói ROAR 3in1 sẵn sàng nạp năng lượng cho cả team văn phòng mỗi chiều.',
        captionEn: '45-sachet ROAR 3in1 value pouch keeps the entire office fueled all week.',
      },
    ],
    spec: {
      dose: '1–2 gói Hòa tan ROAR / Cà Phê Muối',
      water: '50–70ml nước 80–85°C',
      temp: '80–85°C (Không dùng nước sôi 100°C)',
      time: '60 giây',
      grindVi: 'Tinh thể hòa tan sấy lạnh / Phun mịn',
      grindEn: 'Freeze-Dried / Micro-Instant Crystals',
    },
    introVi: [
      'Nhiều người có thói quen đổ nước sôi 100°C vào gói cà phê hòa tan — nhiệt quá cao làm bay hơi ngay những nốt hương thơm tinh tế nhất và khiến kem sữa trong gói 3in1 bị nổi váng. Chỉ cần hạ nhiệt nước xuống 80–85°C và khuấy ít nước trước, ly cà phê đã thơm ngon hơn hẳn.',
      'Dưới đây là 4 công thức "nâng cấp quán xá" trong đúng 60 giây dành cho dân văn phòng, sinh viên và những chuyến du lịch xa.',
    ],
    introEn: [
      'Pouring 100°C boiling water straight onto instant coffee scorches delicate freeze-dried aromatics. Dropping water to 80–85°C immediately unlocks smoother, rounder taste.',
      'Here are 4 cafe-caliber 60-second upgrades perfect for busy offices, dorms, and travel.',
    ],
    stepsVi: [
      'Món 1 – Cà Phê Muối Bọt Mịn: hòa 1 gói Cà Phê Muối ROAR với chỉ 45ml nước 85°C, đánh bằng cây tạo bọt cầm tay 15 giây cho bông kem mặn rồi đổ lên ly đầy đá già.',
      'Món 2 – Bạc Xỉu Văn Phòng: hòa 1 gói 3in1 với 35ml nước nóng, rót đầy đá và châm thêm 70ml sữa tươi không đường ướp lạnh để tạo độ béo thanh.',
      'Món 3 – Dalgona Cà Phê Sấy Lạnh: đánh bông 1 gói Instant Gold + 15g đường + 25ml nước ấm trong 40 giây thành lớp kem cứng mịn phủ lên ly sữa tươi đá.',
      'Món 4 – Mocha Văn Phòng: khuấy 1 gói 3in1 cùng 1 thìa cà phê bột Cacao ROAR trong 50ml nước nóng 85°C rồi thêm đá hoặc uống nóng.',
    ],
    stepsEn: [
      'Hack 1 – Whipped Salted Coffee: dissolve 1 ROAR Salted Coffee sachet in 45ml 85°C water, froth 15 seconds until velvety, and pour over solid ice.',
      'Hack 2 – Office Bạc Xỉu: mix 1 3in1 sachet in 35ml hot water, add ice, and top with 70ml cold unsweetened milk.',
      'Hack 3 – Freeze-Dried Dalgona: whip 1 Instant Gold sachet + 15g sugar + 25ml warm water for 40 seconds and spoon over iced milk.',
      'Hack 4 – Instant Cacao Mocha: whisk 1 3in1 sachet with 1 tsp pure ROAR Cacao powder in 50ml 85°C water.',
    ],
    baristaTipVi: 'Cho gói cà phê hòa tan và 40ml nước vào bình lắc (shaker hoặc bình giữ nhiệt đậy kín) lắc mạnh cùng 3 viên đá trong 10 giây sẽ tạo lớp bọt crema mịn dày đẹp như đánh máy!',
    baristaTipEn: 'Shake instant coffee, 40ml water, and 3 ice cubes inside a sealed tumbler for 10 seconds to create thick cafe-style foam instantly.',
    primaryProductSlug: 'ca-phe-muoi-hop-10-goi',
    secondaryProductSlug: 'ca-phe-hoa-tan-3in1-hop-10-goi',
    upsellHeadlineVi: 'Bộ Cà Phê Muối & 3in1 Hòa Tan ROAR cho văn phòng',
    upsellHeadlineEn: 'ROAR Salted Coffee & 3in1 Office Essentials',
    upsellReasonVi:
      'Cà Phê Muối ROAR cân vị mặn béo tinh tế và 3in1 rang đậm chuẩn gu Việt giúp cả văn phòng có ngay 4 món ngon trong 1 phút.',
    upsellReasonEn:
      'Balanced savory-sweet ROAR Salted Coffee and rich 3in1 sachets turn any pantry into a 60-second cafe bar.',
    seoKeywordsVi: 'cách pha cà phê muối hòa tan ngon, biến tấu cà phê 3in1 ngon như quán, làm dalgona từ cà phê hòa tan',
    seoKeywordsEn: 'salted instant coffee recipes, upgrade 3in1 instant coffee, 60 second office coffee hacks',
    interlinks: [
      { labelVi: 'Pha Cà Phê Hòa Tan Cao Cấp Du Lịch', labelEn: 'Premium Instant Travel Guide', to: '/brewing-handbook/pha-ca-phe-hoa-tan-cao-cap-van-phong-du-lich', kind: 'handbook' },
      { labelVi: 'Cà Phê Muối ROAR Hộp 10 Gói', labelEn: 'ROAR Salted Coffee (10 Sachets)', to: '/product/ca-phe-muoi-hop-10-goi', kind: 'product' },
      { labelVi: 'Cà Phê Hòa Tan 3in1 Hộp 10 Gói', labelEn: 'ROAR 3in1 Coffee (10 Sachets)', to: '/product/ca-phe-hoa-tan-3in1-hop-10-goi', kind: 'product' },
    ],
    faqs: [
      {
        qVi: 'Uống 1 gói hòa tan với đá bị loãng thì nên pha bao nhiêu ml nước nóng?',
        qEn: 'How much hot water should I use for iced instant coffee?',
        aVi: 'Khi uống đá chỉ nên dùng 45–55ml nước nóng (bằng một nửa lượng nước pha nóng) hoặc dùng 2 gói cho ly lớn 350ml để giữ trọn độ đậm.',
        aEn: 'Use just 45–55ml hot water (half the hot recipe) or two sachets for a tall 350ml iced glass.',
      },
    ],
  },

  // ─── CÔNG THỨC QUÁN F&B & COST (49–50) ────────────────────────────────────
  {
    id: 49,
    slug: 'quy-trinh-dial-in-dau-ca-va-kiem-soat-cost-ly-cho-quan',
    topic: 'cafe_ops',
    topicVi: 'Công Thức Quán F&B & Cost',
    topicEn: 'Café Menu & Bar Ops',
    titleVi: 'Quy Trình Dial-In Máy Pha Đầu Ca 10 Phút & Kiểm Soát Cost Ly Quán Cà Phê',
    titleEn: '10-Minute Morning Cafe Dial-In SOP & Cup Cost Control',
    excerptVi:
      'Checklist mở quầy chuẩn chuỗi Specialty: căn chỉnh cối xay theo độ ẩm buổi sáng, xả bột cũ tối ưu hao hụt dưới 3% và giữ COGS mỗi ly ổn định ở mức 22–28%.',
    excerptEn:
      'Chain-grade bar opening SOP: calibrate grinders for morning humidity, minimize purge waste under 3%, and lock cup COGS at 22–28%.',
    readMinutes: 6,
    coverImageKey: 'contact_roastery_hero_chill',
    galleryImages: [
      {
        imageKey: 'roar_bean_robusta_cbu',
        captionVi: 'Hạt Robusta S18 CBU giá sỉ theo bậc kg giúp quán tối ưu chi phí nền cốt chỉ 3.800–4.600đ/ly.',
        captionEn: 'Tiered wholesale Robusta S18 CBU keeps espresso base costs at 3,800–4,600 VND per cup.',
      },
      {
        imageKey: 'culi_s18_beans',
        captionVi: 'Đồng nhất định lượng 18g/shot bằng cân điện tử giúp ngăn thất thoát tới 2–3kg hạt mỗi tháng.',
        captionEn: 'Weighing every 18g dose prevents 2–3kg of invisible monthly bean shrinkage.',
      },
    ],
    spec: {
      dose: '18g ± 0.2g (Kiểm tra mỗi 2 giờ)',
      water: '36g ± 1g · Hao hụt < 3%',
      temp: '92.5°C ổn định',
      time: '10 phút đầu ca sáng',
      grindVi: 'Hiệu chỉnh theo độ ẩm trời mưa/nắng',
      grindEn: 'Adjusted daily for humidity',
    },
    introVi: [
      'Chất lượng ly cà phê đầu tiên lúc 7h sáng quyết định khách hàng có quay lại quán vào ngày mai hay không. Tuy nhiên, độ ẩm không khí thay đổi qua đêm khiến cỡ xay hôm qua thường bị lệch 3–5 giây chiết xuất vào sáng hôm sau.',
      'Một quy trình Dial-In chuẩn chỉ tốn đúng 10 phút và 2–3 shot thử (~50g hạt), nhưng giúp toàn bộ 200–300 ly bán ra trong ngày đồng đều hương vị và kiểm soát chặt chẽ chi phí nguyên vật liệu (COGS) không bị đội lên do định lượng cảm tính.',
    ],
    introEn: [
      'Your 7:00 AM first cup determines repeat loyalty. Overnight humidity shifts routinely alter espresso shot times by 3–5 seconds by morning.',
      'A disciplined 10-minute dial-in SOP costs only 50g of beans yet locks consistent flavor across 200–300 daily cups while protecting 22–28% COGS.',
    ],
    stepsVi: [
      'Bật máy pha trước giờ mở cửa 25–30 phút để nồi hơi và tay pha nóng đều hoàn toàn; xả nước nóng 5 giây mỗi họng pha.',
      'Xả bỏ 10–15g bột cũ nằm trong họng máy xay từ tối hôm trước (bột cũ bị oxy hóa sẽ làm sai lệch tốc độ dòng chảy).',
      'Kéo shot thử #1 (18g → 36g): bấm giờ và nếm; nếu chảy quá nhanh (<24s) chỉnh mịn lại 0.5 nấc, nếu chảy chậm (>32s) mở thô 0.5 nấc.',
      'Sau mỗi lần chỉnh nấc cối xay, nhớ xả 5g bột trung gian rồi mới kéo shot kiểm chứng #2 để kết quả chuẩn xác.',
      'Ghi công thức đạt chuẩn trong ngày (Dose – Yield – Time – Click) vào Sổ Dial-In Quầy Bar và kiểm tra lại định lượng lúc 13h chiều khi độ ẩm giảm.',
    ],
    stepsEn: [
      'Warm up the espresso machine 25–30 minutes before opening and flush each grouphead for 5 seconds.',
      'Purge 10–15g of stale overnight grounds trapped in the grinder chute.',
      'Pull Test Shot #1 (18g → 36g): if faster than 24s grind finer; if slower than 32s coarsen slightly.',
      'Purge 5g after every burr adjustment before pulling Verification Shot #2.',
      'Record winning morning parameters in the Bar Dial-In Log and re-verify dose weight at 1:00 PM as humidity drops.',
    ],
    baristaTipVi: 'Cài đặt chế độ xả thời gian (timer) trên máy xay và cân kiểm tra ngẫu nhiên 3 lần/ngày giúp tiết kiệm 8–12% lượng hạt tiêu hao ẩn tại quầy bar.',
    baristaTipEn: 'Spot-weighing timed grinder doses 3 times daily eliminates 8–12% hidden bean waste at busy bars.',
    primaryProductSlug: 'roasted-beans-robusta-s18-cbu',
    secondaryProductSlug: 'roasted-beans-culi-s18',
    upsellHeadlineVi: 'Nguồn Hạt Rang Sỉ 5 Bậc Giá Cho Quán Cà Phê & Chuỗi F&B',
    upsellHeadlineEn: '5-Tier Wholesale Roasted Beans for Cafés & Chains',
    upsellReasonVi:
      'ROAR cung cấp bảng giá sỉ tự động từ 1kg đến 100kg+, rang mới đồng nhất bằng máy điều khiển nhiệt tự động giúp quán Dial-In cực nhàn.',
    upsellReasonEn:
      'Consistent automated roast profiles and transparent 1kg–100kg+ wholesale pricing keep cafe dial-in effortless and profitable.',
    seoKeywordsVi: 'quy trình dial in máy pha espresso đầu ca, kiểm soát cost ly quán cà phê, sop mở ca barista',
    seoKeywordsEn: 'morning espresso dial in sop, cafe cup cost control, barista opening checklist',
    interlinks: [
      { labelVi: 'Sổ Dial-In Espresso Hằng Ngày Cho Barista', labelEn: 'Daily Barista Dial-In Log', to: '/so-dial-in-espresso', kind: 'tool' },
      { labelVi: 'Bộ 22 Công Cụ Vận Hành Quán F&B ROAR', labelEn: '22-Tool Cafe F&B Operations Suite', to: '/cong-cu-quan-fnb', kind: 'tool' },
      { labelVi: 'Bảng Giá Sỉ Hạt Rang Theo Kg (5 Bậc)', labelEn: 'Wholesale Roasted Beans (kg)', to: '/coffee/roasted-beans', kind: 'product' },
    ],
    faqs: [
      {
        qVi: 'Trời mưa ẩm buổi sáng nên chỉnh máy xay mịn hơn hay thô hơn?',
        qEn: 'Should I grind finer or coarser on humid rainy mornings?',
        aVi: 'Độ ẩm cao khiến hạt cà phê hút ẩm nở nhẹ và dễ kết dính hơn làm dòng chảy chậm lại, nên thường bạn sẽ cần mở cối xay THÔ hơn một chút (0.5 nấc).',
        aEn: 'High humidity causes grounds to clump and restrict flow, so rainy mornings usually require grinding slightly COARSER.',
      },
    ],
  },
  {
    id: 50,
    slug: 'pha-batch-brew-va-phin-cong-nghiep-200g-cho-su-kien-van-phong',
    topic: 'cafe_ops',
    topicVi: 'Công Thức Quán F&B & Cost',
    topicEn: 'Café Menu & Bar Ops',
    titleVi: 'Pha Batch Brew & Phin Công Nghiệp 200g Phục Vụ Nhanh 30–50 Ly Cho Quán & Sự Kiện',
    titleEn: 'Batch Brew & 200g Commercial Phin Scaling for 30–50 Guest Events',
    excerptVi:
      'Cách nhân bản công thức không bị sai vị khi pha Phin lớn 200g hoặc máy Batch Brew 2 lít — giữ trọn độ nóng, không tách vị trong suốt 2 giờ phục vụ hội nghị và giờ cao điểm.',
    excerptEn:
      'Scale up cleanly to 200g commercial Phins or 2L Batch Brewers for conferences and morning rushes without stalled beds or stale taste.',
    readMinutes: 5,
    coverImageKey: 'hero_roar_coffee',
    galleryImages: [
      {
        imageKey: 'drip_dam_vi_pouch30',
        captionVi: 'Túi 30 gói Phin Giấy Đậm Vị là phương án dự phòng siêu gọn cho khách VIP thích tự pha tại chỗ.',
        captionEn: '30-pouch Đậm Vị Drip Bags offer an effortless self-brew bar option for VIP event guests.',
      },
      {
        imageKey: 'product_dragon_roast',
        captionVi: 'Dòng ROAR Rồng Thăng Long & Robusta S18 giữ hương dày tròn ngay cả khi phục vụ số lượng lớn.',
        captionEn: 'ROAR Dragon Roast and Robusta S18 retain rich aroma even when scaled for large crowds.',
      },
    ],
    spec: {
      dose: '200g (Phin đại) / 120g (Batch Brew 2L)',
      water: '750ml cốt Phin / 2000ml Batch Brew',
      temp: '94°C',
      time: '12–15 phút (Phin đại) / 5:30 (Batch Brew)',
      grindVi: 'Thô hơn phin nhỏ 2 nấc (900–980µm)',
      grindEn: 'Coarse (900–980µm)',
    },
    introVi: [
      'Khi pha cho sự kiện công ty, teabreak hội nghị hay giờ cao điểm 7h–9h sáng tại quán, sai lầm lớn nhất là bê nguyên cỡ xay của phin nhỏ 25g nhân lên 8 lần cho phin công nghiệp 200g. Tầng bột dày gấp 4 lần sẽ lập tức gây tắc nghẽn dòng chảy, khiến mẻ cốt bị đắng chát và chảy mất hơn 25 phút.',
      'Quy tắc vàng khi nhân bản quy mô (Batch Scaling) là: lượng bột càng lớn thì cỡ xay càng phải THÔ HƠN và chia 2–3 lần châm nước ổn định nhiệt độ, sau đó trữ ngay trong bình giữ nhiệt chân không (Airpot) thay vì đun trên bếp điện.',
    ],
    introEn: [
      'Scaling a 25g Phin recipe up 8x to a 200g commercial brewer using the same grind immediately stalls drawdown past 25 minutes and creates harsh bitterness.',
      'The golden rule of batch scaling: coarsen the grind as bed depth grows, pour in staged thermal pulses, and transfer immediately into stainless thermal airpots—never leave coffee cooking on a hot plate.',
    ],
    stepsVi: [
      'Xay 200g cà phê cỡ thô (920–980µm, to hơn cỡ phin nhỏ rõ rệt) cho vào phin công nghiệp đã tráng nước sôi.',
      'Ủ nở (Bloom) bằng 220ml nước 94°C rót xoắn ốc đều mặt, đậy nắp kín ủ đúng 2 phút cho toàn bộ khối bột nở hết CO2.',
      'Rót tiếp 280ml nước nóng 94°C ở phút thứ 2; khi mực nước hạ còn 1/3 thì châm nốt 250ml còn lại (tổng 750ml).',
      'Kết thúc thu khoảng 480–500ml cốt đặc đậm trong vòng 12–15 phút (đủ pha chuẩn 10–12 ly Sữa đá / Đen đá đậm hoặc 15 ly Bạc Xỉu).',
      'Chuyển ngay sang bình thủy tinh kín (nếu dùng pha lạnh) hoặc bình Airpot inox chân không (nếu phục vụ nóng Batch Brew) và dùng hết trong 90–120 phút để hương tươi nguyên vẹn.',
    ],
    stepsEn: [
      'Grind 200g coffee coarsely (920–980µm) into a thoroughly pre-heated commercial Phin.',
      'Bloom evenly with 220ml of 94°C water and cover for a full 2 minutes to degas the deep bed.',
      'Add 280ml hot water at minute 2, then pour the final 250ml once slurry drops to one-third (750ml total).',
      'Collect 480–500ml syrupy concentrate in 12–15 minutes—enough for 10–12 bold iced coffees or 15 Bạc Xỉu.',
      'Transfer straight into sealed glass (for iced service) or vacuum stainless airpots (for hot batch brew) and serve within 90–120 minutes.',
    ],
    baristaTipVi: 'Khuấy đều toàn bộ bình cốt lớn 5 vòng trước khi rót từng ly vì tầng nước chảy đầu tiên đặc gấp 3 lần tầng nước chảy cuối cùng!',
    baristaTipEn: 'Always stir the finished batch 5 times before serving—early concentrate at the bottom is 3x stronger than tail drops on top.',
    primaryProductSlug: 'roar-rong-thang-long',
    secondaryProductSlug: 'phin-giay-dam-vi',
    upsellHeadlineVi: 'ROAR Rồng Thăng Long & Phin Giấy Đậm Vị cho Quán & Sự Kiện',
    upsellHeadlineEn: 'ROAR Dragon Roast & Bulk Drip Bags for Events',
    upsellReasonVi:
      'Chất vị đậm đà uy lực của Rồng Thăng Long cùng túi 30 gói Phin Giấy Đậm Vị giúp bạn phục vụ nhanh 30–50 khách mời đồng nhất chuẩn gu.',
    upsellReasonEn:
      'Commanding ROAR Dragon Roast and 30-pack Đậm Vị Drip Bags keep 30–50 guest meetings fast, aromatic, and effortless.',
    seoKeywordsVi: 'pha phin lớn 200g không bị tắc, công thức batch brew cho quán và sự kiện, pha cà phê số lượng lớn giữ ngon',
    seoKeywordsEn: 'commercial 200g vietnamese phin recipe, batch brew event scaling guide, office conference coffee',
    interlinks: [
      { labelVi: 'Pha Phin Lớn 100g Cho Quán & Gia Đình', labelEn: '100g Large Phin Extraction Guide', to: '/brewing-handbook/pha-phin-lon-100g-cho-quan-va-gia-dinh-chiet-xuat-dong-deu', kind: 'handbook' },
      { labelVi: 'Công Cụ Nhân Bản Công Thức Pha Theo Mẻ (Batch Scaler)', labelEn: 'F&B Batch Recipe Scaler Tool', to: '/cong-cu-quan-fnb', kind: 'tool' },
      { labelVi: 'ROAR Rồng Thăng Long Cao Cấp', labelEn: 'ROAR Dragon Roast', to: '/product/roar-rong-thang-long', kind: 'product' },
    ],
    faqs: [
      {
        qVi: 'Cốt phin lớn 200g pha sẵn buổi sáng bảo quản mát để chiều bán có bị chua không?',
        qEn: 'Will morning 200g Phin concentrate turn sour by afternoon?',
        aVi: 'Nếu làm nguội nhanh (đặt bình vào chậu đá) ngay sau khi nhỏ giọt xong và đậy kín trong ngăn mát 4°C, cốt cà phê giữ trọn hương thơm suốt 24 giờ mà không hề bị chua.',
        aEn: 'Flash-chilling the concentrate in an ice bath and storing airtight at 4°C keeps flavor clean and fresh for 24 hours.',
      },
    ],
  },
];
