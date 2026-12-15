import type { Product } from '../../context/StoreContext';
import type { ProductFaqEntry, ProductRichDossier } from './types';

export function isGiftVoucherProduct(product: Product | null | undefined): boolean {
  if (!product) return false;
  const slug = String(product.slug || '').toLowerCase();
  const sku = String(product.sku || '').toUpperCase();
  const sub = String(product.sub_category || '').toLowerCase();
  const cat = String(product.category || '').toLowerCase();
  return (
    cat === 'gift_voucher' ||
    sub === 'gift voucher' ||
    sub.includes('voucher') ||
    slug.startsWith('gift-voucher') ||
    sku.startsWith('RC-GIFT')
  );
}

export function isMerchandiseProduct(product: Product | null | undefined): boolean {
  if (!product) return false;
  const slug = String(product.slug || '').toLowerCase();
  const sku = String(product.sku || '').toUpperCase();
  const sub = String(product.sub_category || '').toLowerCase();
  const ctype = String(product.coffee_type || '').toLowerCase();
  const cat = String(product.category || '').toLowerCase();
  return (
    cat === 'merchandise' ||
    sub.includes('merchandise') ||
    ctype.includes('merchandise') ||
    slug.startsWith('merch-') ||
    sku.startsWith('RC-MERCH')
  );
}

export function isGiftOrVoucherOrMerchProduct(product: Product | null | undefined): boolean {
  if (!product) return false;
  if (isGiftVoucherProduct(product) || isMerchandiseProduct(product)) return true;
  const hay = `${product.category || ''} ${product.sub_category || ''} ${product.slug || ''} ${product.name_vi || ''} ${product.name_en || ''}`.toLowerCase();
  return (
    hay.includes('quà tặng') ||
    hay.includes('qua-tang') ||
    hay.includes('gift') ||
    hay.includes('voucher') ||
    hay.includes('merchandise') ||
    hay.includes('mechandise')
  );
}

const MERCH_LABELS = {
  tabOverviewVi: 'Tổng quan & Thiết kế',
  tabOverviewEn: 'Overview & Design',
  tabNutritionVi: 'Chất liệu & Tiêu chuẩn',
  tabNutritionEn: 'Materials & Standards',
  tabBrewingVi: 'Hướng dẫn Sử dụng',
  tabBrewingEn: 'Usage & Care Guide',
  tabSpecsVi: 'Thông số & Đóng gói',
  tabSpecsEn: 'Specs & Packaging',
  sensoryHeadingVi: 'Đánh giá hoàn thiện sản phẩm (Thang 5)',
  sensoryHeadingEn: 'Craftsmanship & Quality Profile (5-Point Scale)',
  processLabelVi: 'Hoàn thiện:',
  processLabelEn: 'Finish:',
  contentLabelVi: 'Thương hiệu:',
  contentLabelEn: 'Branding:',
  ingredientsHeadingVi: 'Cấu tạo chất liệu & Gia công chi tiết',
  ingredientsHeadingEn: 'Materials & Construction Details',
  allergenHeadingVi: 'Lưu ý an toàn & Bảo quản bền đẹp',
  allergenHeadingEn: 'Safety & Longevity Advisory',
  nutritionHeadingVi: 'Bảng thông số kỹ thuật & tiêu chuẩn',
  nutritionHeadingEn: 'Technical & Quality Specifications',
  servingLabelVi: 'Tiêu chuẩn kiểm định:',
  servingLabelEn: 'Quality standard:',
  tempLabelVi: 'Chính sách đổi trả & Bảo hành:',
  tempLabelEn: 'Warranty & Replacement:',
  prepTimeVi: 'Đổi mới 1–1 trong 7 ngày nếu lỗi từ NSX',
  prepTimeEn: '7-day 1-for-1 replacement for factory defects',
  method1TitleVi: 'Cách 1 · Sử dụng & Vệ sinh hằng ngày',
  method1TitleEn: 'Guide 1 · Everyday Use & Cleaning',
  method2TitleVi: 'Cách 2 · Bảo quản bền màu & Làm quà tặng',
  method2TitleEn: 'Guide 2 · Longevity Care & Gifting',
  tipLabelVi: 'Gợi ý phối quà & Doanh nghiệp từ ROAR:',
  tipLabelEn: 'ROAR Gifting & Corporate Tip:',
  storageHeadingVi: 'Bảo quản & Chính sách hỗ trợ đơn hàng quà tặng',
  storageHeadingEn: 'Care & Corporate Gifting Support',
};

const MERCH_FAQS: ProductFaqEntry[] = [
  {
    qVi: 'Các sản phẩm ROAR Merchandise có gắn logo ROAR COFFEE® chính hãng không?',
    qEn: 'Do all ROAR Merchandise items feature the official ROAR COFFEE® emblem?',
    aVi: 'Có. 100% sản phẩm ROAR Merchandise đều được in nổi, khắc laser hoặc thêu 3D biểu tượng ROAR COFFEE® chính hãng với tông màu Xanh Rừng (#003D25) & Vàng Champagne (#C6A667) đồng bộ.',
    aEn: 'Yes. Every official ROAR Merchandise piece carries the authentic ROAR COFFEE® emblem via embossing, laser engraving, or 3D embroidery in our signature Forest Green & Champagne Gold palette.',
  },
  {
    qVi: 'Sản phẩm Merchandise có đi kèm hộp quà tặng hoặc nhận in/khắc logo doanh nghiệp không?',
    qEn: 'Do Merchandise items include gift packaging or corporate co-branding?',
    aVi: 'Các dòng Ly sứ, Phin nhôm và Bình giữ nhiệt đều có hộp giấy cứng ROAR sang trọng sẵn sàng biếu tặng. Với đơn doanh nghiệp từ 30 sản phẩm trở lên, ROAR hỗ trợ khắc tên/in logo đồng thương hiệu và xuất hóa đơn VAT đầy đủ.',
    aEn: 'Mugs, Phins, and Insulated Bottles arrive in rigid ROAR gift boxes. For corporate orders of 30+ units, we offer co-branded engraving/printing and full VAT invoicing.',
  },
  {
    qVi: 'Nếu sản phẩm giao đến bị nứt vỡ hoặc lỗi gia công thì xử lý thế nào?',
    qEn: 'What happens if an item arrives damaged or has a manufacturing defect?',
    aVi: 'ROAR COFFEE® đóng gói chống sốc 3 lớp và cam kết đổi mới 1–1 miễn phí 100% phí vận chuyển trong vòng 7 ngày nếu có bất kỳ lỗi vỡ, móp méo hoặc lỗi hoàn thiện nào từ nhà sản xuất.',
    aEn: 'Every order ships in triple-layer protective packaging with a free 7-day 1-for-1 replacement guarantee covering any transit damage or factory defect.',
  },
];

interface MerchSpecPreset {
  categoryLabelVi: string;
  categoryLabelEn: string;
  storyTitleVi: string;
  storyTitleEn: string;
  storyParagraphsVi: string[];
  storyParagraphsEn: string[];
  finishVi: string;
  finishEn: string;
  badgeMetric: string;
  warrantyBadge: string;
  materialsVi: string;
  materialsEn: string;
  safetyVi: string;
  safetyEn: string;
  standardVi: string;
  standardEn: string;
  techRows: Array<{ labelVi: string; labelEn: string; value: string }>;
  highlights: Array<{ titleVi: string; titleEn: string; descVi: string; descEn: string }>;
  useStepsVi: string[];
  useStepsEn: string[];
  careStepsVi: string[];
  careStepsEn: string[];
  tipVi: string;
  tipEn: string;
  specs: Array<{ labelVi: string; labelEn: string; valueVi: string; valueEn: string }>;
  storageVi: string;
  storageEn: string;
  idealForVi: string[];
  idealForEn: string[];
}

const MERCH_PRESETS: Record<string, MerchSpecPreset> = {
  'merch-ly-su-roar': {
    categoryLabelVi: 'ROAR Merchandise · Ly Sứ Cao Cấp 350ml',
    categoryLabelEn: 'ROAR Merchandise · 350ml Heritage Ceramic Mug',
    storyTitleVi: 'Gốm sứ nung 1.280°C men lì Xanh Rừng viền mạ vàng — tôn vinh trọn vẹn từng tách cà phê ROAR',
    storyTitleEn: '1,280°C matte forest-green stoneware with champagne-gold rim — crafted for daily coffee rituals',
    storyParagraphsVi: [
      'Ly Sứ ROAR Heritage 350ml được tạo hình từ cốt gốm sứ dày dặn nung ở nhiệt độ cao 1.280°C, phủ lớp men lì màu Xanh Rừng đặc trưng cùng đường viền miệng mạ vàng champagne sắc nét và logo ROAR COFFEE® in nổi sang trọng.',
      'Thành ly dày giúp giữ ấm cà phê Phin, Americano hay Latte lâu hơn, cầm chắc tay không nóng rát. Sản phẩm đóng gói kèm hộp quà cứng nắp gài chuẩn ROAR, sẵn sàng trao tặng đồng nghiệp, đối tác và người yêu cà phê.',
    ],
    storyParagraphsEn: [
      'Crafted from thick stoneware fired at 1,280°C, the ROAR Heritage 350ml Mug features a velvety matte forest-green glaze, brushed champagne-gold rim, and embossed ROAR COFFEE® crest.',
      'Its thick wall retains heat longer for Vietnamese Phin, Americano, or Latte without burning your fingers. Delivered in a rigid ROAR presentation box ready for gifting.',
    ],
    finishVi: 'Men sứ lì Xanh Rừng #003D25 · Viền mạ vàng kim · Logo ROAR in nổi',
    finishEn: 'Matte Forest-Green Glaze · Gold Rim · Embossed ROAR Logo',
    badgeMetric: '350 ml',
    warrantyBadge: 'Nung 1.280°C',
    materialsVi: '100% đất sét gốm sứ tinh luyện nung cao nhiệt 1.280°C, lớp men lì không chì (Lead-Free) an toàn tiếp xúc đồ uống nóng 100°C, đường viền mạ vàng trang trí cao cấp.',
    materialsEn: '100% refined stoneware clay fired at 1,280°C, lead-free food-safe matte glaze rated up to 100°C boiling beverages, accented with decorative gold rim trim.',
    safetyVi: 'Vì miệng ly có đường viền mạ vàng kim loại, KHÔNG đặt ly vào lò vi sóng (microwave). Khuyến nghị rửa tay bằng mút mềm để giữ lớp men lì và viền vàng luôn sáng bóng.',
    safetyEn: 'Because of the metallic gold rim, DO NOT place in a microwave oven. Hand-washing with a soft sponge is recommended to preserve the matte finish and gold trim.',
    standardVi: 'QCVN 12-4:2015/BYT (An toàn bao bì gốm sứ tiếp xúc thực phẩm)',
    standardEn: 'Food-Contact Ceramic Safety Certified (Lead & Cadmium Free)',
    techRows: [
      { labelVi: 'Dung tích sử dụng', labelEn: 'Capacity', value: '350 ml' },
      { labelVi: 'Chất liệu cốt', labelEn: 'Core Material', value: 'Gốm sứ nung 1.280°C' },
      { labelVi: 'Kích thước (Cao × Đường kính)', labelEn: 'Dimensions (H × Ø)', value: '9,8 × 8,4 cm' },
      { labelVi: 'Trọng lượng tịnh', labelEn: 'Net Weight', value: '~340 g' },
      { labelVi: 'An toàn thực phẩm', labelEn: 'Food Safety', value: '100% Lead & Cadmium Free' },
      { labelVi: 'Lò vi sóng (Microwave)', labelEn: 'Microwave Safe', value: 'Không (do viền mạ vàng)' },
    ],
    highlights: [
      { titleVi: 'Cốt sứ nung 1.280°C giữ nhiệt lâu', titleEn: '1,280°C High-Fired Heat Retention', descVi: 'Thành gốm dày hạn chế thất thoát nhiệt, giữ tách cà phê nóng thơm ngon trọn buổi sáng.', descEn: 'Thick stoneware walls retain warmth for Phin, Americano, and Latte.' },
      { titleVi: 'Men lì Xanh Rừng & viền vàng Champagne', titleEn: 'Matte Forest Green & Gold Rim', descVi: 'Tông màu thương hiệu ROAR COFFEE® sang trọng, nổi bật trên bàn làm việc và góc pha chế.', descEn: 'Signature ROAR forest-green & gold finish elevates any desk or brew bar.' },
      { titleVi: 'Tay cầm công thái học thoải mái', titleEn: 'Ergonomic Comfort Handle', descVi: 'Quai cầm rộng vừa ngón tay, cách nhiệt tốt và cân bằng trọng tâm khi rót đầy 350ml.', descEn: 'Generously proportioned cool-touch handle balanced for a full 350ml pour.' },
      { titleVi: 'Kèm hộp quà cứng ROAR sẵn sàng biếu tặng', titleEn: 'Includes Rigid ROAR Gift Box', descVi: 'Không cần gói lại — có phiên bản Bộ Đôi 2 Ly cực đẹp cho quà tân gia & doanh nghiệp.', descEn: 'Gift-ready rigid box included; also available as a 2-Mug Couple Gift Set.' },
    ],
    useStepsVi: [
      'Rửa sạch ly bằng nước ấm và nước rửa chén dịu nhẹ trước lần sử dụng đầu tiên.',
      'Tráng sơ nước nóng 80–90°C trước khi pha Phin hoặc rót Espresso để ly giữ nhiệt tối ưu.',
      'Sau khi uống, tráng ngay bằng nước sạch để hạn chế bám màu cà phê trên thành men.',
    ],
    useStepsEn: [
      'Wash gently with warm soapy water before first use.',
      'Preheat with a splash of hot water before brewing Phin or Espresso for optimal warmth.',
      'Rinse promptly after drinking to prevent coffee tannin staining.',
    ],
    careStepsVi: [
      'Dùng mút mềm vệ sinh; tránh búi sắt chà xát mạnh lên lớp men lì và viền mạ vàng.',
      'Không sử dụng trong lò vi sóng hoặc tiếp xúc trực tiếp với ngọn lửa bếp gas.',
      'Để ráo tự nhiên trên kệ thoáng khí hoặc lau khô bằng khăn cotton mềm.',
    ],
    careStepsEn: [
      'Clean with a soft sponge; avoid steel wool or abrasive scrubbers on the matte glaze and gold rim.',
      'Never microwave or expose directly to open stovetop flames.',
      'Air-dry on an open rack or wipe with a soft cotton towel.',
    ],
    tipVi: 'Kết hợp 01 Ly Sứ ROAR Heritage + 01 Hộp Cà Phê Phin Giấy hoặc Phin Nhôm ROAR để tạo ngay set quà bàn làm việc cực kỳ tinh tế dưới 400.000₫.',
    tipEn: 'Pair the ROAR Heritage Mug with a Drip Bag Box or Anodized Phin for an effortless executive desk gift set.',
    specs: [
      { labelVi: 'Thương hiệu', labelEn: 'Brand', valueVi: 'ROAR COFFEE® Official Merchandise', valueEn: 'ROAR COFFEE® Official Merchandise' },
      { labelVi: 'Mã sản phẩm (SKU)', labelEn: 'SKU', valueVi: 'RC-MERCH-MUG-350', valueEn: 'RC-MERCH-MUG-350' },
      { labelVi: 'Chất liệu', labelEn: 'Material', valueVi: 'Gốm sứ cao cấp nung 1.280°C', valueEn: '1,280°C High-Fired Ceramic' },
      { labelVi: 'Dung tích', labelEn: 'Capacity', valueVi: '350 ml', valueEn: '350 ml' },
      { labelVi: 'Màu sắc & Logo', labelEn: 'Finish & Emblem', valueVi: 'Xanh Rừng lì · Viền & Logo ROAR vàng kim', valueEn: 'Matte Forest Green · Gold Rim & ROAR Crest' },
      { labelVi: 'Đóng gói', labelEn: 'Packaging', valueVi: 'Hộp giấy cứng ROAR chống sốc 3 lớp', valueEn: 'Rigid ROAR Gift Box + Triple-Layer Protection' },
    ],
    storageVi: 'Đặt nơi khô ráo, tránh va đập mạnh vào bề mặt đá/kim loại để bảo toàn viền vàng và lớp men lì. Bảo hành đổi mới 1–1 miễn phí trong 7 ngày nếu nứt vỡ khi vận chuyển.',
    storageEn: 'Store on stable shelves away from hard impacts. Covered by our 7-day free 1-for-1 replacement guarantee against any shipping damage.',
    idealForVi: ['Bàn làm việc văn phòng & góc pha cà phê tại nhà', 'Quà sinh nhật, tân gia, lễ tri ân đồng nghiệp', 'Set quà tặng khách hàng & doanh nghiệp ROAR'],
    idealForEn: ['Office desks & home coffee bars', 'Birthdays, housewarmings & colleague gifts', 'Corporate client appreciation bundles'],
  },

  'merch-phin-ca-phe-roar': {
    categoryLabelVi: 'ROAR Merchandise · Phin Nhôm Anodized Cao Cấp',
    categoryLabelEn: 'ROAR Merchandise · Anodized Aluminum Vietnamese Phin',
    storyTitleVi: 'Phin Nhôm Anodized chuẩn mật độ lỗ chiết xuất — nhỏ giọt đều 4–5 phút, sạch cặn & bền màu vĩnh viễn',
    storyTitleEn: 'Precision-perforated anodized aluminum Phin — balanced 4–5 min slow drip, clean cup, lasting finish',
    storyParagraphsVi: [
      'Phin Cà Phê ROAR được gia công chính xác từ nhôm nguyên khối xử lý Anodized cao cấp chuẩn thực phẩm, chống oxy hóa và không thôi nhiễm vị kim loại vào cà phê. Lớp phủ màu Xanh Rừng kết hợp nắp & gài mạ vàng champagne khắc laser logo ROAR COFFEE® nổi bật.',
      'Mật độ và đường kính lỗ lọc được tính toán riêng cho cỡ xay Phin ROAR (750–900 µm), giúp từng giọt cà phê chiết xuất chậm rãi 4–5 phút, dậy trọn hương cacao – hạt dẻ mà vẫn sạch cặn tối đa.',
    ],
    storyParagraphsEn: [
      'Machined from solid food-grade anodized aluminum, the ROAR Phin resists corrosion and imparts zero metallic aftertaste. Finished in matte forest green with a brushed champagne-gold lid and laser-engraved ROAR COFFEE® crest.',
      'Its calibrated hole geometry pairs perfectly with Vietnamese Phin grinds (750–900 µm), delivering a rich, clean 4–5 minute slow-drip extraction.',
    ],
    finishVi: 'Nhôm Anodized Xanh Rừng · Nắp & gài vàng champagne · Khắc laser ROAR',
    finishEn: 'Forest-Green Anodized Aluminum · Gold Lid · Laser-Engraved ROAR',
    badgeMetric: '20 – 25g',
    warrantyBadge: 'Anodized',
    materialsVi: '100% hợp kim nhôm thực phẩm xử lý điện phân Anodized bền màu chống trầy xước, chống ăn mòn bởi axit cà phê tự nhiên; không chứa BPA hay lớp sơn bong tróc.',
    materialsEn: '100% food-grade anodized aluminum alloy resistant to natural coffee acidity, scratches, and tarnishing; zero peeling paint or BPA.',
    safetyVi: 'Không rửa Phin nhôm Anodized trong máy rửa chén có hóa chất tẩy kiềm mạnh (dễ làm mờ lớp Anodized). Chỉ cần tráng rửa bằng nước ấm và xà phòng dịu nhẹ.',
    safetyEn: 'Do not wash anodized aluminum in dishwashers using harsh alkaline detergents. Hand-wash gently with warm water and mild dish soap.',
    standardVi: 'Nhôm Anodized chuẩn tiếp xúc thực phẩm · Kiểm định dòng chảy ROAR Lab',
    standardEn: 'Food-Contact Anodized Aluminum · ROAR Lab Flow-Calibrated',
    techRows: [
      { labelVi: 'Định lượng pha chuẩn', labelEn: 'Recommended Dose', value: '20 – 25 g bột cà phê' },
      { labelVi: 'Chất liệu', labelEn: 'Material', value: 'Nhôm Anodized thực phẩm' },
      { labelVi: 'Cấu tạo bộ phin', labelEn: 'Components', value: '4 chi tiết (Đĩa · Thân · Gài · Nắp)' },
      { labelVi: 'Tốc độ nhỏ giọt chuẩn', labelEn: 'Target Drip Time', value: '4 – 5 phút / ly' },
      { labelVi: 'Logo thương hiệu', labelEn: 'Branding', value: 'Khắc laser ROAR COFFEE® sắc nét' },
      { labelVi: 'Tương thích', labelEn: 'Compatibility', value: 'Mọi ly đường kính miệng 6,5–9,5 cm' },
    ],
    highlights: [
      { titleVi: 'Lỗ lọc chuẩn mật độ — sạch cặn tối đa', titleEn: 'Calibrated Perforations · Ultra-Clean Cup', descVi: 'Giữ tốc độ nhỏ giọt vàng 1–2 giọt/giây giúp chiết xuất đủ ngọt hậu mà không nghẹt phin.', descEn: 'Holds the ideal 1–2 drops/sec rhythm for syrupy extraction without stalling.' },
      { titleVi: 'Xử lý Anodized chống gỉ & không ám mùi', titleEn: 'Anodized Anti-Corrosion Finish', descVi: 'Không bị xỉn đen hay ám mùi kim loại như phin nhôm mỏng thông thường.', descEn: 'Never oxidizes or transfers metallic taste like thin bare-aluminum filters.' },
      { titleVi: 'Giữ nhiệt thân phin ổn định suốt 5 phút', titleEn: 'Superior Thermal Stability', descVi: 'Thành nhôm dày giúp giữ nhiệt nước ủ 90–92°C ổn định từ giọt đầu đến giọt cuối.', descEn: 'Thick aluminum walls hold steady 90–92°C brewing temperature from start to finish.' },
      { titleVi: 'Thiết kế biểu tượng ROAR khắc laser tinh xảo', titleEn: 'Laser-Engraved ROAR Heritage Crest', descVi: 'Phiên bản kèm Ly Thủy Tinh Sọc & Hộp Quà là món quà Việt Nam đậm bản sắc.', descEn: 'Available with fluted glass & gift box for an authentic Vietnamese coffee ritual.' },
    ],
    useStepsVi: [
      'Tráng nóng toàn bộ 4 chi tiết phin bằng nước sôi trước khi cho 20–25g bột cà phê ROAR.',
      'Lắc nhẹ phẳng mặt bột, đặt gài vừa tay (không nén quá chặt), rót 30 ml nước 91–93°C ủ nở 45 giây.',
      'Châm thêm 55–65 ml nước nóng, đậy nắp chờ 4–5 phút thưởng thức ly cà phê đậm hương.',
    ],
    useStepsEn: [
      'Preheat all 4 parts with hot water, then add 20–25g ROAR Phin-ground coffee.',
      'Level gently, place the press lightly, and bloom with 30 ml of 91–93°C water for 45 seconds.',
      'Top up with 55–65 ml hot water, cover, and drip 4–5 minutes.',
    ],
    careStepsVi: [
      'Đổ bã cà phê ngay sau khi pha và tráng sạch dưới vòi nước ấm để lỗ lọc luôn thông thoáng.',
      'Rửa tay bằng miếng bọt biển mềm; không dùng máy rửa chén hoặc chất tẩy kiềm mạnh.',
      'Úp ngược cho ráo nước hoàn toàn trước khi cất giữ.',
    ],
    careStepsEn: [
      'Discard grounds promptly and rinse holes clean under warm running water.',
      'Hand-wash with a soft sponge; avoid dishwashers or harsh alkaline cleaners.',
      'Air-dry completely before storing.',
    ],
    tipVi: 'Dùng Phin Nhôm ROAR pha cùng dòng Robusta House Blend hoặc Rang Xay Đậm 500g để cảm nhận lớp crema nâu óng và hương cacao bùng nổ chuẩn gu Việt.',
    tipEn: 'Pair this Phin with ROAR Robusta House Blend or Bold Roast 500g for iconic Vietnamese iced milk coffee.',
    specs: [
      { labelVi: 'Thương hiệu', labelEn: 'Brand', valueVi: 'ROAR COFFEE® Official Merchandise', valueEn: 'ROAR COFFEE® Official Merchandise' },
      { labelVi: 'Mã sản phẩm (SKU)', labelEn: 'SKU', valueVi: 'RC-MERCH-PHIN-01', valueEn: 'RC-MERCH-PHIN-01' },
      { labelVi: 'Chất liệu', labelEn: 'Material', valueVi: 'Nhôm Anodized cao cấp chuẩn thực phẩm', valueEn: 'Food-Grade Anodized Aluminum' },
      { labelVi: 'Định lượng pha', labelEn: 'Brew Capacity', valueVi: 'Phin đơn tiêu chuẩn 20–25g cà phê', valueEn: 'Standard single-cup 20–25g dose' },
      { labelVi: 'Màu sắc', labelEn: 'Colorway', valueVi: 'Xanh Rừng (#003D25) & Vàng Champagne', valueEn: 'Forest Green & Champagne Gold' },
      { labelVi: 'Đóng gói', labelEn: 'Packaging', valueVi: 'Hộp giấy cứng ROAR (có bản kèm ly thủy tinh)', valueEn: 'ROAR Gift Box (optional fluted glass set)' },
    ],
    storageVi: 'Bảo quản nơi khô ráo thoáng mát sau khi rửa sạch. Không ngâm qua đêm trong dung dịch tẩy rửa đậm đặc để giữ lớp Anodized bền đẹp nhiều năm.',
    storageEn: 'Keep dry after rinsing. Never soak overnight in strong detergents to maintain the pristine anodized finish for years.',
    idealForVi: ['Tín đồ cà phê Phin truyền thống tại nhà & văn phòng', 'Quà tặng đối tác nước ngoài yêu văn hóa cà phê Việt', 'Khách hàng mua kèm gói Cà phê Rang Xay ROAR'],
    idealForEn: ['Daily Vietnamese Phin enthusiasts at home & office', 'Cultural coffee gifts for international partners', 'Bundling with ROAR Roasted Ground pouches'],
  },

  'merch-binh-giu-nhiet-roar': {
    categoryLabelVi: 'ROAR Merchandise · Bình Giữ Nhiệt Inox 304 · 500ml',
    categoryLabelEn: 'ROAR Merchandise · 500ml 304 Stainless Vacuum Bottle',
    storyTitleVi: 'Cách nhiệt chân không 2 lớp Inox 304 — giữ cà phê đá lạnh 24h & nóng 12h không bám mùi',
    storyTitleEn: 'Double-wall vacuum 304 stainless steel — 24h ice-cold & 12h piping-hot with zero flavor transfer',
    storyParagraphsVi: [
      'Bình Giữ Nhiệt ROAR 500ml sử dụng lõi thép không gỉ SUS 304 cao cấp chuẩn thực phẩm, hoàn toàn không phản ứng với axit cà phê và không lưu mùi giữa các lần đổi thức uống. Thân bình phủ sơn tĩnh điện nhám Xanh Rừng chống trầy xước, điểm xuyết vòng cổ vàng đồng và logo ROAR COFFEE® khắc laser tinh xảo.',
      'Thiết kế nhỏ gọn vừa vặn hộc đựng ly ô tô, balo công sở cùng gioăng silicone kín tuyệt đối 360° chống tràn khi di chuyển. Hỗ trợ khắc tên cá nhân hóa cho phiên bản quà tặng doanh nghiệp.',
    ],
    storyParagraphsEn: [
      'Engineered with a food-grade SUS 304 stainless steel interior, the ROAR 500ml Vacuum Bottle preserves pure coffee aromatics without metallic taste or lingering odors. Coated in scratch-resistant matte forest-green powder finish with a gold collar ring and laser-engraved ROAR COFFEE® emblem.',
      'Slim silhouette fits standard car cupholders and backpacks, backed by a 360° leakproof silicone gasket. Custom laser name engraving available for gifting.',
    ],
    finishVi: 'Sơn tĩnh điện nhám Xanh Rừng · Vòng cổ vàng · Khắc laser ROAR',
    finishEn: 'Matte Forest-Green Powder Coat · Gold Collar · Laser-Engraved ROAR',
    badgeMetric: '500 ml',
    warrantyBadge: 'Lạnh 24h · Nóng 12h',
    materialsVi: 'Ruột bình Inox 304 (18/8) chuẩn thực phẩm chống gỉ sét, vỏ ngoài Inox 201 sơn tĩnh điện nhám bám tay, nắp nhựa PP nguyên sinh không BPA tích hợp gioăng silicone kín nước.',
    materialsEn: 'Food-grade SUS 304 (18/8) stainless steel inner wall, powder-coated stainless outer shell, BPA-free virgin PP lid with leakproof medical-grade silicone seal.',
    safetyVi: 'Không đặt bình trong tủ đông (ngăn đá) hoặc lò vi sóng. Khi đựng cà phê nóng > 85°C, rót cách miệng bình 2 cm và mở nắp cẩn thận để hơi nóng thoát nhẹ.',
    safetyEn: 'Do not place in a freezer or microwave. Leave 2 cm headspace when filling with hot beverages above 85°C and open the lid with care.',
    standardVi: 'SUS 304 Food-Grade · BPA-Free · Kiểm định chân không 24h',
    standardEn: 'SUS 304 Food-Grade · BPA-Free · 24h Vacuum Retention Tested',
    techRows: [
      { labelVi: 'Dung tích chuẩn', labelEn: 'Volume', value: '500 ml' },
      { labelVi: 'Chất liệu ruột bình', labelEn: 'Inner Liner', value: 'Inox SUS 304 không gỉ' },
      { labelVi: 'Hiệu suất giữ nhiệt', labelEn: 'Thermal Retention', value: 'Nóng 12 giờ · Lạnh 24 giờ' },
      { labelVi: 'Chống đọng sương ngoài', labelEn: 'No-Sweat Exterior', value: '100% chân không 2 lớp' },
      { labelVi: 'Đường kính đáy bình', labelEn: 'Base Diameter', value: '6,8 cm (vừa hộc ly ô tô)' },
      { labelVi: 'Chống rò rỉ nước', labelEn: 'Leakproof Seal', value: 'Gioăng Silicone kín 360°' },
    ],
    highlights: [
      { titleVi: 'Giữ đá suốt 24h · Giữ nóng 12h', titleEn: '24h Iced · 12h Hot Vacuum Insulation', descVi: 'Cà phê sữa đá từ sáng sớm vẫn mát lạnh trọn vẹn đến cuối giờ chiều không bị tan loãng.', descEn: 'Keeps morning iced coffee crisp until evening without melting away.' },
      { titleVi: 'Lõi Inox 304 chuẩn vị không ám mùi', titleEn: 'Taste-Neutral SUS 304 Interior', descVi: 'Không lưu mùi cà phê cũ, dễ dàng chuyển đổi giữa Cold Brew, Espresso nóng hay nước lọc.', descEn: 'Zero flavor carryover between Cold Brew, hot Espresso, and water.' },
      { titleVi: 'Sơn nhám chống đọng sương ngoài thân', titleEn: 'Condensation-Free Matte Grip', descVi: 'Tuyệt đối không ướt giấy tờ, laptop trong balo và không trơn trượt khi cầm lái.', descEn: 'Zero exterior sweating to protect laptops and documents in your bag.' },
      { titleVi: 'Tùy chọn khắc tên cá nhân & hộp doanh nghiệp', titleEn: 'Personal Engraving & Corporate Box', descVi: 'Ghi tên riêng sắc nét bằng laser — món quà thiết thực nhất cho dân văn phòng.', descEn: 'Custom laser name engraving makes it an unforgettable everyday gift.' },
    ],
    useStepsVi: [
      'Rửa sạch ruột bình bằng nước ấm pha chút nước rửa chén dịu nhẹ (hoặc baking soda) trước khi dùng lần đầu.',
      'Muốn giữ nhiệt lâu tối đa, tráng sơ ruột bình bằng nước nóng (khi pha nóng) hoặc nước lạnh (khi uống đá) trong 30 giây.',
      'Vặn chặt nắp theo chiều kim đồng hồ để gioăng silicone ép kín tuyệt đối trước khi bỏ vào balo.',
    ],
    useStepsEn: [
      'Wash the interior thoroughly with warm soapy water or mild baking soda before first use.',
      'Pre-condition the flask with hot or cold water for 30 seconds to maximize thermal retention.',
      'Twist the cap firmly until the silicone gasket seals tightly before placing in a bag.',
    ],
    careStepsVi: [
      'Rửa sạch ngay sau khi đựng cà phê sữa hoặc đồ uống có đường; dùng cọ mềm vệ sinh đáy bình.',
      'Định kỳ tháo vòng gioăng silicone dưới nắp để rửa sạch và phơi khô tránh ẩm mốc.',
      'Tránh làm rơi rớt va đập mạnh làm móp vỏ bình ảnh hưởng đến lớp chân không cách nhiệt.',
    ],
    careStepsEn: [
      'Rinse promptly after milk-based coffee; clean interior using a soft bottle brush.',
      'Periodically remove and clean the silicone lid ring, drying completely before reassembling.',
      'Avoid heavy drops that could dent the shell and compromise vacuum insulation.',
    ],
    tipVi: 'Chọn phiên bản "Khắc Tên Cá Nhân + Hộp Quà Doanh Nghiệp" và ghi nội dung cần khắc ngay tại ô Ghi chú đơn hàng (Checkout).',
    tipEn: 'Select the Personalized Engraving variant and enter the recipient’s name in your Checkout Order Note.',
    specs: [
      { labelVi: 'Thương hiệu', labelEn: 'Brand', valueVi: 'ROAR COFFEE® Official Merchandise', valueEn: 'ROAR COFFEE® Official Merchandise' },
      { labelVi: 'Mã sản phẩm (SKU)', labelEn: 'SKU', valueVi: 'RC-MERCH-TRM-500', valueEn: 'RC-MERCH-TRM-500' },
      { labelVi: 'Chất liệu', labelEn: 'Material', valueVi: 'Inox SUS 304 (lõi) · Sơn tĩnh điện nhám', valueEn: 'SUS 304 Stainless Steel · Matte Powder Coat' },
      { labelVi: 'Dung tích & Kích thước', labelEn: 'Size', valueVi: '500 ml · Cao 22,5 cm · Đường kính 6,8 cm', valueEn: '500 ml · 22.5 cm H × 6.8 cm Ø' },
      { labelVi: 'Thời gian giữ nhiệt', labelEn: 'Retention', valueVi: 'Nóng 12 giờ / Lạnh 24 giờ', valueEn: '12h Hot / 24h Cold' },
      { labelVi: 'Bảo hành giữ nhiệt', labelEn: 'Thermal Warranty', valueVi: 'Đổi mới 1–1 trong 30 ngày nếu đọng sương/mất nhiệt', valueEn: '30-day 1-for-1 thermal vacuum guarantee' },
    ],
    storageVi: 'Mở nắp để khô tự nhiên khi không sử dụng trong thời gian dài. Bảo hành 1 đổi 1 trong 30 ngày nếu lỗi đọng sương ngoài thân hoặc mất khả năng giữ nhiệt từ nhà sản xuất.',
    storageEn: 'Store uncapped in a dry place when not in use. Backed by a 30-day replacement warranty for any vacuum insulation defect.',
    idealForVi: ['Dân văn phòng, tài xế ô tô, người tập gym & du lịch', 'Tín đồ cà phê đá & Cold Brew mang đi cả ngày', 'Quà tặng onboarding nhân sự & khách hàng VIP'],
    idealForEn: ['Commuters, drivers, office pros & travelers', 'All-day iced coffee & Cold Brew fans', 'Corporate onboarding & VIP appreciation gifts'],
  },

  'merch-non-luoi-trai-roar': {
    categoryLabelVi: 'ROAR Merchandise · Nón Lưỡi Trai Cotton Thêu 3D',
    categoryLabelEn: 'ROAR Merchandise · Embroidered Cotton Twill Cap',
    storyTitleVi: 'Vải Kaki Cotton 100% thoáng khí, form 6 múi chuẩn cổ điển & logo ROAR thêu chỉ vàng kim 3D',
    storyTitleEn: '100% breathable cotton twill 6-panel cap with 3D metallic-gold ROAR crest & brass strap',
    storyParagraphsVi: [
      'Nón Lưỡi Trai ROAR COFFEE® được may từ chất vải Kaki Cotton Twill 100% dày dặn, mềm mại và thấm hút mồ hôi vượt trội cho khí hậu nhiệt đới Việt Nam. Form nón 6 múi cong nhẹ tự nhiên ôm vừa vặn nhiều dáng khuôn mặt.',
      'Điểm nhấn đẳng cấp nằm ở biểu tượng ROAR COFFEE® thêu nổi 3D sắc sảo bằng chỉ vàng ánh kim trên nền vải Xanh Rừng cùng khóa điều chỉnh bằng đồng cổ khắc chìm phía sau.',
    ],
    storyParagraphsEn: [
      'Cut from heavyweight 100% breathable cotton twill, the ROAR COFFEE® Cap delivers effortless all-day comfort in tropical weather with a timeless curved-brim 6-panel silhouette.',
      'Finished with high-density 3D metallic-gold ROAR crest embroidery on signature forest green and an antique brass buckle strap at the back.',
    ],
    finishVi: 'Kaki Cotton Twill 100% · Thêu 3D chỉ vàng kim · Khóa đồng cổ',
    finishEn: '100% Cotton Twill · 3D Metallic Gold Embroidery · Brass Buckle',
    badgeMetric: '54 – 60 cm',
    warrantyBadge: '100% Cotton',
    materialsVi: '100% vải Kaki Cotton Twill định lượng cao thoáng mát, băng thấm mồ hôi cotton bên trong êm dịu, lỗ thoáng khí thêu viền 6 múi, khóa điều chỉnh hợp kim đồng chống gỉ.',
    materialsEn: '100% heavyweight breathable cotton twill shell, soft cotton inner sweatband, 6 embroidered ventilation eyelets, and anti-rust brass adjustor buckle.',
    safetyVi: 'Nên giặt tay nhẹ nhàng bằng nước lạnh và xà phòng trung tính; KHÔNG giặt máy hay vắt xoắn mạnh để giữ form vành nón và đường thêu 3D luôn sắc nét.',
    safetyEn: 'Hand-wash gently in cold water with mild detergent; DO NOT machine-wash or wring to preserve the curved brim structure and 3D gold stitching.',
    standardVi: 'Đường may mật độ cao · Vải nhuộm hoạt tính bền màu',
    standardEn: 'High-Density Stitching · Colorfast Reactive-Dyed Twill',
    techRows: [
      { labelVi: 'Chất liệu vải', labelEn: 'Fabric', value: '100% Kaki Cotton Twill dày' },
      { labelVi: 'Kích cỡ (Freesize)', labelEn: 'Size Range', value: 'Vòng đầu 54 – 60 cm' },
      { labelVi: 'Công nghệ Logo', labelEn: 'Logo Craft', value: 'Thêu nổi 3D chỉ vàng ánh kim' },
      { labelVi: 'Khóa sau nón', labelEn: 'Back Closure', value: 'Khóa đồng cổ điều chỉnh linh hoạt' },
      { labelVi: 'Kiểu dáng', labelEn: 'Fit Profile', value: 'Unisex 6 múi · Lưỡi cong cổ điển' },
      { labelVi: 'Lỗ thoáng khí', labelEn: 'Ventilation', value: '6 khoen thêu thoáng mát' },
    ],
    highlights: [
      { titleVi: '100% Cotton Twill thấm hút thoáng đầu', titleEn: '100% Breathable Cotton Twill', descVi: 'Êm nhẹ, không gây bí nóng khi đội đi dạo phố, du lịch hay hoạt động ngoài trời.', descEn: 'Cool, breathable natural cotton ideal for sunny commutes and weekend trips.' },
      { titleVi: 'Thêu nổi 3D chỉ vàng ánh kim sắc nét', titleEn: '3D Metallic-Gold ROAR Embroidery', descVi: 'Mật độ chỉ dày mịn, không xù lông hay bong tróc sau nhiều lần vệ sinh.', descEn: 'Crisp raised gold thread embroidery built to stay sharp season after season.' },
      { titleVi: 'Form chuẩn Unisex hợp cả Nam & Nữ', titleEn: 'Flattering Unisex 6-Panel Fit', descVi: 'Vành cong tự nhiên che nắng tốt, dễ phối cùng áo thun, sơ mi hay phong cách outdoor.', descEn: 'Balanced medium crown and curved visor flatter all face shapes.' },
      { titleVi: 'Khóa gài đồng cổ chắc chắn tinh tế', titleEn: 'Antique Brass Buckle Adjuster', descVi: 'Điều chỉnh vòng đầu từ 54–60 cm êm ái, phần dây thừa giấu gọn gàng bên trong.', descEn: 'Smooth brass clasp adjusts from 54–60 cm with a clean tuck-away strap.' },
    ],
    useStepsVi: [
      'Điều chỉnh khóa đồng phía sau sao cho vành nón ôm nhẹ thoải mái ngang trán.',
      'Khi mới đội có thể uốn nhẹ hai mép lưỡi trai theo độ cong yêu thích.',
      'Lau nhẹ băng thấm mồ hôi bên trong bằng khăn ẩm sau những ngày hoạt động nhiều nắng.',
    ],
    useStepsEn: [
      'Adjust the antique brass strap for a relaxed, secure fit across the forehead.',
      'Gently shape the curved brim to your personal preference.',
      'Wipe the inner cotton sweatband with a damp cloth after active sunny days.',
    ],
    careStepsVi: [
      'Giặt tay với nước lạnh (< 30°C) và bàn chải lông mềm chải nhẹ vùng bẩn; không dùng thuốc tẩy mạnh.',
      'Không bỏ vào máy giặt hoặc máy sấy nhiệt để tránh gãy cốt vành lưỡi trai.',
      'Phơi trong bóng râm thoáng gió, có thể nhét khăn mềm bên trong để giữ tròn form nón.',
    ],
    careStepsEn: [
      'Hand-wash in cool water (< 30°C) using a soft brush; avoid chlorine bleach.',
      'Never machine-wash or tumble-dry to protect the structured visor.',
      'Air-dry in shade stuffed with a clean towel to retain crown shape.',
    ],
    tipVi: 'Phối trọn bộ Nón Lưỡi Trai ROAR + Túi Tote Canvas + Bình Giữ Nhiệt 500ml cho phong cách Coffee Lover & Outdoor chuẩn chất riêng.',
    tipEn: 'Style with the ROAR Canvas Tote and 500ml Insulated Bottle for an unmistakable highland-inspired coffee kit.',
    specs: [
      { labelVi: 'Thương hiệu', labelEn: 'Brand', valueVi: 'ROAR COFFEE® Official Merchandise', valueEn: 'ROAR COFFEE® Official Merchandise' },
      { labelVi: 'Mã sản phẩm (SKU)', labelEn: 'SKU', valueVi: 'RC-MERCH-CAP-01', valueEn: 'RC-MERCH-CAP-01' },
      { labelVi: 'Chất liệu', labelEn: 'Material', valueVi: 'Kaki Cotton Twill 100%', valueEn: '100% Cotton Twill' },
      { labelVi: 'Kích thước', labelEn: 'Sizing', valueVi: 'Freesize Unisex (54 – 60 cm)', valueEn: 'Unisex One Size (54 – 60 cm)' },
      { labelVi: 'Màu sắc & Logo', labelEn: 'Color & Logo', valueVi: 'Xanh Rừng · Logo ROAR thêu 3D vàng kim', valueEn: 'Forest Green · 3D Gold Embroidered Crest' },
      { labelVi: 'Chính sách đổi', labelEn: 'Exchange Policy', valueVi: 'Đổi mới miễn phí 7 ngày nếu lỗi đường may/form', valueEn: '7-day free exchange for any stitching defect' },
    ],
    storageVi: 'Bảo quản trên móc treo hoặc kệ khô ráo, tránh đè vật nặng lên thân nón để giữ form cứng cáp.',
    storageEn: 'Store upright or on a hat hook away from heavy objects to preserve its structured 6-panel crown.',
    idealForVi: ['Đi cà phê cuối tuần, dã ngoại, chơi golf & du lịch', 'Đồng phục Barista, đội ngũ sự kiện & đối tác ROAR', 'Quà tặng thời trang năng động cho nam & nữ'],
    idealForEn: ['Weekend café runs, golf, outdoor travel & commutes', 'Barista uniforms & branded ROAR event teams', 'Stylish unisex everyday gift'],
  },

  'merch-du-gap-tu-dong-roar': {
    categoryLabelVi: 'ROAR Merchandise · Dù Gập Tự Động 2 Chiều UV 50+',
    categoryLabelEn: 'ROAR Merchandise · Auto Open/Close UPF 50+ Umbrella',
    storyTitleVi: 'Đóng mở tự động 1 chạm · Tán Pongee 210T chống tia UV 99% · Khung sợi thủy tinh chống lật gió',
    storyTitleEn: 'One-touch auto open/close · UPF 50+ water-repellent canopy · Windproof fiberglass ribs & walnut grip',
    storyParagraphsVi: [
      'Dù Gập Tự Động 2 Chiều ROAR thiết kế hướng đến sự lịch lãm và bền bỉ cho cả ngày nắng gắt lẫn mưa giông bất chợt. Tán dù rộng 102 cm may từ vải Pongee 210T mật độ cao phủ lớp đen cản tia cực tím UPF 50+ (chặn 99% tia UV) và hiệu ứng lá sen trượt nước tức thì.',
      'Bộ khung 8 nan hợp kim phối sợi thủy tinh đàn hồi cao chống gãy lật khi gió mạnh, kết hợp tay cầm gỗ óc chó thật tích hợp nút bấm mạ vàng 1 chạm và bao vải in logo ROAR COFFEE® sang trọng.',
    ],
    storyParagraphsEn: [
      'Built for sudden downpours and harsh tropical sun alike, the ROAR Auto-Folding Umbrella spans a generous 102 cm canopy of 210T Pongee fabric with a blackout UPF 50+ UV liner and lotus-effect water repellency.',
      'Reinforced with 8 flexible fiberglass windproof ribs, topped with a sculpted walnut handle featuring a single brass auto open/close button and a matching ROAR-branded sleeve.',
    ],
    finishVi: 'Tán Xanh Rừng phủ đen UV50+ · Cán gỗ óc chó · Nút bấm mạ vàng',
    finishEn: 'Forest-Green UPF50+ Canopy · Walnut Handle · Brass Auto Button',
    badgeMetric: 'Ø 102 cm',
    warrantyBadge: 'UPF 50+ · 8 Nan',
    materialsVi: 'Vải Pongee 210T trượt nước phủ Black-Coating chống tia UV 99%, trục thép sơn tĩnh điện chống gỉ, 8 nan sợi thủy tinh đàn hồi chống lật, tay cầm gỗ óc chó tự nhiên.',
    materialsEn: 'Water-repellent 210T Pongee with blackout UPF 50+ coating, rustproof steel shaft, 8 flexible fiberglass wind-flex ribs, and natural walnut handle.',
    safetyVi: 'Khi mở dù tự động, hướng đỉnh dù ra phía trước không gian trống trước khi bấm nút. Không dùng tay kéo gập nan trực tiếp khi dù đang căng — hãy bấm nút tự động để đóng tán rồi thu trục về cán.',
    safetyEn: 'Point the umbrella outward into clear space before pressing the auto-open button. Always press the button to collapse the canopy before pushing the shaft back into the handle.',
    standardVi: 'Chỉ số chống nắng UPF 50+ · Thử nghiệm đóng mở ≥ 3.000 chu kỳ',
    standardEn: 'UPF 50+ UV Blocking Certified · 3,000+ Auto Cycle Tested',
    techRows: [
      { labelVi: 'Cơ chế vận hành', labelEn: 'Mechanism', value: 'Tự động 2 chiều (Mở & Đóng 1 nút)' },
      { labelVi: 'Đường kính tán mở', labelEn: 'Open Canopy Ø', value: '102 cm (rộng cho 1–2 người)' },
      { labelVi: 'Chiều dài khi gấp gọn', labelEn: 'Folded Length', value: '31 cm (vừa balo & cốp xe)' },
      { labelVi: 'Khả năng chống tia UV', labelEn: 'UV Protection', value: 'UPF 50+ (chặn 99% UVA/UVB)' },
      { labelVi: 'Kết cấu khung nan', labelEn: 'Frame Structure', value: '8 nan sợi thủy tinh chống lật' },
      { labelVi: 'Tay cầm', labelEn: 'Handle', value: 'Gỗ óc chó tự nhiên + nút đồng' },
    ],
    highlights: [
      { titleVi: 'Đóng mở tự động 2 chiều bằng 1 tay', titleEn: 'One-Hand Auto Open & Close', descVi: 'Rất tiện lợi khi bước lên/xuống ô tô hoặc một tay đang cầm ly cà phê & cặp tài liệu.', descEn: 'Effortless single-hand operation getting in and out of cars while holding your coffee.' },
      { titleVi: 'Chống tia UV 50+ giảm nóng rõ rệt', titleEn: 'UPF 50+ Heat-Blocking Blackout Liner', descVi: 'Lớp phủ đen mặt trong cản 99% tia cực tím, mát dịu ngay cả giữa trưa nắng gắt.', descEn: 'Interior blackout shield blocks 99% UV rays and noticeably lowers under-canopy heat.' },
      { titleVi: 'Vải Pongee 210T rũ nhẹ khô ngay', titleEn: 'Quick-Dry Lotus-Effect Fabric', descVi: 'Giọt nước trượt tròn không thấm ướt vải, rũ nhẹ vài cái là có thể cho vào bao cất gọn.', descEn: 'Water beads right off — a quick shake leaves it nearly dry before sleeving.' },
      { titleVi: 'Tay cầm gỗ óc chó sang trọng chuẩn quà VIP', titleEn: 'Sculpted Walnut Executive Grip', descVi: 'Cảm giác cầm nắm đầm tay, tinh tế và nổi bật logo ROAR COFFEE® trên tán & bao dù.', descEn: 'Warm natural walnut grip with brass accents makes a standout executive gift.' },
    ],
    useStepsVi: [
      'Tháo đai dán, lắc nhẹ tán dù cho tơi rồi nhấn nút đồng trên cán để dù bung mở tự động.',
      'Khi cần thu dù, nhấn lại nút đồng một lần để tán tự động gập xuống.',
      'Dùng lòng bàn tay đẩy phần đỉnh trục sát về phía cán đến khi nghe tiếng "tách" khóa chặt.',
    ],
    useStepsEn: [
      'Undo the strap, shake canopy loosely, and press the brass button for instant auto-open.',
      'Press the same button once to auto-collapse the canopy.',
      'Press both ends together firmly until the shaft locks with an audible click.',
    ],
    careStepsVi: [
      'Sau khi đi mưa, mở hé dù phơi khô hoàn toàn ở nơi thoáng mát trước khi cuốn chặt cất vào bao.',
      'Lau sạch vết bùn đất bằng khăn ẩm mềm; tránh dùng chất tẩy hóa học lên lớp phủ chống UV.',
      'Không để dù ẩm ướt trong cốp xe nóng kéo dài để bảo vệ tay cầm gỗ óc chó và lớp phủ đen.',
    ],
    careStepsEn: [
      'Air-dry the canopy open after rain before strapping and sleeving.',
      'Wipe clean with a damp cloth; never use harsh chemicals on the UV coating.',
      'Avoid storing wet inside hot car trunks to protect the walnut grip and UV liner.',
    ],
    tipVi: 'Sản phẩm được các doanh nghiệp cực kỳ ưa chuộng đặt làm quà tặng khách hàng VIP và sự kiện mùa mưa nhờ độ bền khung sợi thủy tinh và cán gỗ óc chó cao cấp.',
    tipEn: 'A top corporate gifting pick for executive events thanks to its windproof fiberglass frame and natural walnut grip.',
    specs: [
      { labelVi: 'Thương hiệu', labelEn: 'Brand', valueVi: 'ROAR COFFEE® Official Merchandise', valueEn: 'ROAR COFFEE® Official Merchandise' },
      { labelVi: 'Mã sản phẩm (SKU)', labelEn: 'SKU', valueVi: 'RC-MERCH-UMB-UV', valueEn: 'RC-MERCH-UMB-UV' },
      { labelVi: 'Chất liệu tán', labelEn: 'Canopy', valueVi: 'Vải Pongee 210T phủ đen UPF 50+', valueEn: '210T Pongee with UPF 50+ Coating' },
      { labelVi: 'Kích thước', labelEn: 'Dimensions', valueVi: 'Mở 102 cm · Gấp gọn 31 cm · Nặng ~390 g', valueEn: '102 cm open · 31 cm folded · ~390 g' },
      { labelVi: 'Khung & Cán', labelEn: 'Frame & Grip', valueVi: '8 nan sợi thủy tinh · Cán gỗ óc chó nút đồng', valueEn: '8 Fiberglass Ribs · Walnut Handle & Brass Button' },
      { labelVi: 'Bảo hành cơ cấu', labelEn: 'Mechanism Warranty', valueVi: 'Đổi mới 1–1 trong 15 ngày nếu lỗi nút bấm/khung', valueEn: '15-day 1-for-1 replacement for mechanism defects' },
    ],
    storageVi: 'Phơi khô tán dù sau khi đi mưa rồi mới cho vào bao vải. Bảo hành đổi mới 1–1 trong 15 ngày đối với lỗi lò xo đóng mở tự động hoặc khung nan từ nhà sản xuất.',
    storageEn: 'Let dry completely after rain before storing in its sleeve. Covered by a 15-day replacement warranty for auto-mechanism defects.',
    idealForVi: ['Đi làm hằng ngày, để sẵn trên ô tô & balo công tác', 'Quà tặng đối tác, khách hàng VIP & doanh nghiệp', 'Sử dụng 4 mùa cho cả ngày nắng gắt lẫn mưa lớn'],
    idealForEn: ['Daily commutes, car gloveboxes & business trips', 'VIP client & executive corporate gifts', 'All-season sun & storm protection'],
  },

  'merch-tui-tote-canvas-roar': {
    categoryLabelVi: 'ROAR Merchandise · Túi Tote Canvas 12oz & Bộ Sổ Tay',
    categoryLabelEn: 'ROAR Merchandise · 12oz Canvas Tote & Tasting Notebook Set',
    storyTitleVi: 'Vải bố Canvas mộc 12oz dày dặn chịu tải 10kg — quai xanh rừng đinh tán đồng & phiên bản Combo Sổ Tay',
    storyTitleEn: 'Heavyweight 12oz organic canvas tote with 10kg load strength, riveted straps & optional Tasting Notebook',
    storyParagraphsVi: [
      'Túi Tote Canvas ROAR may từ vải bố canvas mộc định lượng dày 12oz (~340 gsm) đứng form sang trọng, đáy mở rộng 10 cm đựng thoải mái laptop 15 inch, bình giữ nhiệt và 2 túi cà phê 500g. Quai dệt Cotton màu Xanh Rừng được gia cố 4 đinh tán đồng chắc chắn chịu tải đến 10 kg.',
      'Phiên bản Combo Quà Tặng đi kèm Sổ Tay Thưởng Vị ROAR bìa cứng ép kim vàng (giấy kem chống lóa 100 gsm) và bút ký kim loại đồng — trọn bộ cảm hứng cho người làm sáng tạo và yêu cà phê.',
    ],
    storyParagraphsEn: [
      'Tailored from sturdy 12oz (~340 gsm) natural cotton canvas with a 10 cm gusseted base, the ROAR Tote holds a 15" laptop, insulated bottle, and coffee bags with ease. Forest-green cotton webbing straps are secured with 4 antique brass rivets rated for 10 kg loads.',
      'Upgrade to the Gift Set to include our gold-foiled ROAR Coffee Tasting Hardcover Notebook (100 gsm cream paper) and matching brushed-brass signature pen.',
    ],
    finishVi: 'Canvas mộc 12oz · In lụa logo ROAR xanh rừng & vàng · Đinh tán đồng',
    finishEn: '12oz Natural Canvas · Forest-Green & Gold ROAR Print · Brass Rivets',
    badgeMetric: '36 × 40 × 10 cm',
    warrantyBadge: 'Chịu tải 10 kg',
    materialsVi: '100% vải bố Canvas mộc dày 12oz thân thiện môi trường, quai dệt Cotton dày 3,2 cm tán đinh đồng chống rách, có ngăn nhỏ bên trong đựng điện thoại/chìa khóa. Bản Combo gồm thêm sổ bìa cứng 160 trang giấy 100 gsm + bút kim loại.',
    materialsEn: '100% eco-friendly 12oz natural cotton canvas, 3.2 cm forest-green webbing straps reinforced with brass rivets, inner slip pocket for phone/keys. Gift Set adds 160-page 100 gsm hardcover notebook + brass pen.',
    safetyVi: 'Vải Canvas mộc nguyên bản có thể co nhẹ 2–3% nếu giặt nước nóng. Khuyến nghị giặt tay bằng nước lạnh, không dùng thuốc tẩy mạnh và ủi mặt trái ở nhiệt độ vừa.',
    safetyEn: 'Unbleached natural canvas may shrink slightly in hot water. Hand-wash cold with mild soap, avoid bleach, and iron inside-out on medium heat.',
    standardVi: 'Canvas 12oz (~340 gsm) · Đường may 2 kim gia cố đinh tán đồng',
    standardEn: '12oz (~340 gsm) Heavy Canvas · Double-Stitched & Brass-Riveted',
    techRows: [
      { labelVi: 'Chất liệu túi', labelEn: 'Tote Fabric', value: '100% Canvas mộc dày 12oz' },
      { labelVi: 'Kích thước (Rộng × Cao × Đáy)', labelEn: 'Dimensions (W × H × D)', value: '36 × 40 × 10 cm' },
      { labelVi: 'Tải trọng kiểm định', labelEn: 'Load Capacity', value: 'Tối đa 10 kg' },
      { labelVi: 'Sức chứa Laptop', labelEn: 'Laptop Fit', value: 'Vừa laptop đến 15,6 inch' },
      { labelVi: 'Gia cố quai đeo', labelEn: 'Strap Hardware', value: '4 đinh tán hợp kim đồng + may chữ X' },
      { labelVi: 'Phiên bản Combo', labelEn: 'Gift Set Option', value: 'Túi Tote + Sổ Tay Ép Kim + Bút Đồng' },
    ],
    highlights: [
      { titleVi: 'Vải Canvas 12oz đứng form, siêu bền', titleEn: 'Structured 12oz Heavyweight Canvas', descVi: 'Dày dặn hơn hẳn túi vải mỏng thông thường, chống nhăn tốt và thân thiện môi trường.', descEn: 'Substantial 12oz weave holds its crisp silhouette far better than flimsy promo totes.' },
      { titleVi: 'Đinh tán đồng & đường may chữ X chịu 10kg', titleEn: 'Brass-Riveted 10kg Load Strength', descVi: 'Mang laptop 15", sách vở và bình giữ nhiệt hằng ngày hoàn toàn yên tâm không bung quai.', descEn: 'Carry a 15" laptop, books, and vacuum flask daily without strap strain.' },
      { titleVi: 'Ngăn phụ tiện lợi bên trong miệng túi', titleEn: 'Built-In Interior Slip Pocket', descVi: 'Giữ gọn điện thoại, ví thẻ, chìa khóa hoặc gói cà phê phin giấy không bị lẫn dưới đáy.', descEn: 'Keeps phone, cards, keys, or drip bags organized and instantly reachable.' },
      { titleVi: 'Tùy chọn Combo Sổ Tay Thưởng Vị & Bút Đồng', titleEn: 'Optional Tasting Notebook & Brass Pen', descVi: 'Bản Combo quà tặng chỉ 259.000₫ — sang trọng cho hội thảo, quà chào mừng nhân sự mới.', descEn: 'Complete creative gift bundle ideal for workshops, onboarding, and coffee lovers.' },
    ],
    useStepsVi: [
      'Đựng laptop 15", sổ tay, bình giữ nhiệt hoặc dùng thay túi nilon khi mua sắm cà phê hằng ngày.',
      'Cất điện thoại, thẻ xe và chìa khóa vào ngăn phụ nhỏ bên trong để lấy nhanh chỉ trong 1 giây.',
      'Với Sổ Tay Thưởng Vị (bản Combo), ghi lại công thức pha và ghi chú hương vị mỗi dòng cà phê yêu thích.',
    ],
    useStepsEn: [
      'Carry your 15" laptop, notebook, insulated bottle, or weekly coffee haul sustainably.',
      'Use the inner slip pocket for quick access to phone, transit cards, and keys.',
      'Use the included Tasting Notebook (Combo) to log favorite brews and creative notes.',
    ],
    careStepsVi: [
      'Vệ sinh vết bẩn cục bộ bằng bàn chải mềm và xà phòng loãng; giặt tay bằng nước lạnh khi cần làm sạch toàn túi.',
      'Không ngâm nước tẩy Javen và không vắt xoắn mạnh làm nhăn sợi bố mộc.',
      'Phơi ngang trong bóng râm thoáng gió; có thể ủi hơi nước ở mặt trái để túi phẳng đẹp như mới.',
    ],
    careStepsEn: [
      'Spot-clean stains with a soft brush and mild soap, or hand-wash cold when needed.',
      'Never bleach or wring harshly to maintain crisp natural canvas texture.',
      'Dry flat in shade; steam lightly from inside-out for a freshly pressed look.',
    ],
    tipVi: 'Đặt Combo Túi Tote + Sổ Tay + Bút Đồng kèm 01 Hộp Cà Phê Phin Giấy ROAR làm Welcome Kit nhân sự mới hoặc quà hội thảo cực kỳ chuyên nghiệp.',
    tipEn: 'Combine the Tote + Notebook Combo with a ROAR Drip Bag Box for an impressive company Welcome Kit.',
    specs: [
      { labelVi: 'Thương hiệu', labelEn: 'Brand', valueVi: 'ROAR COFFEE® Official Merchandise', valueEn: 'ROAR COFFEE® Official Merchandise' },
      { labelVi: 'Mã sản phẩm (SKU)', labelEn: 'SKU', valueVi: 'RC-MERCH-TOTE-SET', valueEn: 'RC-MERCH-TOTE-SET' },
      { labelVi: 'Chất liệu', labelEn: 'Material', valueVi: 'Canvas mộc 12oz · Quai Cotton xanh rừng · Đinh đồng', valueEn: '12oz Canvas · Forest-Green Straps · Brass Rivets' },
      { labelVi: 'Kích thước', labelEn: 'Dimensions', valueVi: '36 × 40 × 10 cm (vừa laptop 15,6")', valueEn: '36 × 40 × 10 cm (fits 15.6" laptop)' },
      { labelVi: 'Quy cách lựa chọn', labelEn: 'Variants', valueVi: 'Túi lẻ 169K · Combo Túi + Sổ Tay + Bút Đồng 259K', valueEn: 'Tote Solo · Gift Set (Tote + Notebook + Brass Pen)' },
      { labelVi: 'Chính sách đổi', labelEn: 'Warranty', valueVi: 'Đổi mới miễn phí 7 ngày nếu lỗi in ấn/đường may', valueEn: '7-day free exchange for any print or seam defect' },
    ],
    storageVi: 'Treo hoặc gấp gọn ở nơi khô thoáng, tránh để ẩm lâu ngày. Bảo hành đổi mới 1–1 trong 7 ngày nếu lỗi đường may, đinh tán hoặc hình in logo ROAR.',
    storageEn: 'Hang or fold dry in a ventilated space. Backed by a 7-day 1-for-1 replacement warranty for any seam, rivet, or print flaw.',
    idealForVi: ['Sinh viên, dân sáng tạo, nhân viên văn phòng mang laptop đi làm', 'Quà Welcome Kit công ty, sự kiện & hội thảo', 'Lối sống xanh bền vững thay thế túi nilon dùng một lần'],
    idealForEn: ['Creatives, students & professionals carrying daily laptops', 'Corporate Welcome Kits & conference gifting', 'Eco-conscious everyday shopping'],
  },
};

export function buildMerchandiseDossier(product: Product): ProductRichDossier {
  const preset = MERCH_PRESETS[product.slug];
  if (preset) {
    return {
      slug: product.slug,
      categoryLabelVi: preset.categoryLabelVi,
      categoryLabelEn: preset.categoryLabelEn,
      storyTitleVi: preset.storyTitleVi,
      storyTitleEn: preset.storyTitleEn,
      storyParagraphsVi: preset.storyParagraphsVi,
      storyParagraphsEn: preset.storyParagraphsEn,
      highlights: preset.highlights,
      sensoryAxes: [
        { labelVi: 'Chất liệu cao cấp', labelEn: 'Material Quality', score: 5.0, noteVi: 'Bền bỉ · An toàn', noteEn: 'Durable & Safe' },
        { labelVi: 'Độ hoàn thiện Logo ROAR', labelEn: 'ROAR Emblem Craft', score: 5.0, noteVi: 'Sắc nét · Chính hãng', noteEn: 'Crisp & Authentic' },
        { labelVi: 'Tính ứng dụng hằng ngày', labelEn: 'Daily Practicality', score: 4.9, noteVi: 'Tiện lợi mọi lúc', noteEn: 'Everyday utility' },
        { labelVi: 'Độ bền theo thời gian', labelEn: 'Long-Term Durability', score: 4.8, noteVi: 'Giữ form & bền màu', noteEn: 'Built to last' },
        { labelVi: 'Trình bày quà tặng', labelEn: 'Gift Readiness', score: 5.0, noteVi: 'Sang trọng tinh tế', noteEn: 'Prestige presentation' },
      ],
      extractionTechVi: preset.finishVi,
      extractionTechEn: preset.finishEn,
      coffeeContentVi: 'ROAR COFFEE® Official Merchandise · Chính hãng 100%',
      coffeeContentEn: 'ROAR COFFEE® Official Merchandise · 100% Authentic',
      ingredientsVi: preset.materialsVi,
      ingredientsEn: preset.materialsEn,
      allergenVi: preset.safetyVi,
      allergenEn: preset.safetyEn,
      nutrition: {
        servingSizeVi: preset.standardVi,
        servingSizeEn: preset.standardEn,
        energyKcal: preset.badgeMetric,
        caffeineMg: preset.warrantyBadge,
        rows: preset.techRows,
        disclaimerVi: 'Thông số đo thực tế có thể sai số nhẹ ±2% tùy đợt hoàn thiện thủ công. Hỗ trợ xuất hóa đơn VAT & khắc logo doanh nghiệp.',
        disclaimerEn: 'Minor ±2% tolerances may occur across hand-finished batches. Corporate VAT invoicing and co-branding available.',
      },
      brewingGuide: {
        waterTempVi: 'Đổi mới 1–1 miễn phí trong 7 ngày nếu lỗi vận chuyển / NSX',
        waterTempEn: 'Free 7-day 1-for-1 replacement for shipping or factory defects',
        hotRatioVi: 'Vệ sinh nhẹ nhàng · Dùng bền mỗi ngày',
        hotRatioEn: 'Gentle care · Built for daily use',
        hotStepsVi: preset.useStepsVi,
        hotStepsEn: preset.useStepsEn,
        icedRatioVi: 'Giữ màu Xanh Rừng & Vàng Champagne như mới',
        icedRatioEn: 'Keep Forest Green & Gold finish pristine',
        icedStepsVi: preset.careStepsVi,
        icedStepsEn: preset.careStepsEn,
        baristaTipVi: preset.tipVi,
        baristaTipEn: preset.tipEn,
      },
      specs: preset.specs,
      storageVi: preset.storageVi,
      storageEn: preset.storageEn,
      qualityCommitmentsVi: [
        '100% sản phẩm ROAR COFFEE® Merchandise chính hãng gắn biểu tượng nhận diện chuẩn',
        'Kiểm tra hoàn thiện 100% từng sản phẩm trước khi đóng gói chống sốc 3 lớp',
        'Cam kết đổi mới 1–1 miễn phí cước vận chuyển nếu nứt vỡ hoặc lỗi gia công',
        'Hỗ trợ đơn hàng quà tặng doanh nghiệp, in/khắc đồng thương hiệu và hóa đơn VAT',
      ],
      qualityCommitmentsEn: [
        '100% authentic ROAR COFFEE® branded merchandise crafted to official brand standards',
        'Individually inspected and packed in triple-layer protective gift packaging',
        'Complimentary 1-for-1 replacement covering transit damage or factory defects',
        'Turnkey corporate gifting with custom co-branding and full VAT invoicing',
      ],
      idealForVi: preset.idealForVi,
      idealForEn: preset.idealForEn,
      faqs: MERCH_FAQS,
      labels: MERCH_LABELS,
    };
  }

  // Dynamic fallback for any newly added Merchandise product in Admin CMS
  return {
    slug: product.slug,
    categoryLabelVi: `ROAR Merchandise · ${product.sub_category || 'Quà Tặng Thương Hiệu'}`,
    categoryLabelEn: `ROAR Merchandise · Branded Giftware`,
    storyTitleVi: product.subtitle_vi || product.name_vi,
    storyTitleEn: product.subtitle_en || product.name_en,
    storyParagraphsVi: [product.description_vi || `${product.name_vi} chính hãng ROAR COFFEE®.`],
    storyParagraphsEn: [product.description_en || `Official ROAR COFFEE® branded ${product.name_en}.`],
    highlights: [
      { titleVi: 'Thiết kế nhận diện ROAR COFFEE® chính hãng', titleEn: 'Authentic ROAR COFFEE® Branding', descVi: 'Tông màu Xanh Rừng & Vàng Champagne đồng bộ sang trọng.', descEn: 'Signature Forest Green & Champagne Gold design language.' },
      { titleVi: 'Chất liệu chọn lọc cao cấp', titleEn: 'Selected Premium Materials', descVi: product.blend_summary_vi || 'Gia công tỉ mỉ, an toàn và bền đẹp theo thời gian.', descEn: product.blend_summary_en || 'Meticulously crafted for everyday durability.' },
      { titleVi: 'Đóng gói chống sốc chuẩn quà tặng', titleEn: 'Gift-Ready Protective Packaging', descVi: 'Sẵn sàng trao tặng khách hàng, đối tác và người yêu cà phê.', descEn: 'Ready for personal or corporate gifting.' },
      { titleVi: 'Bảo hành đổi mới 1–1 trong 7 ngày', titleEn: '7-Day 1-for-1 Replacement', descVi: 'Miễn phí đổi mới nếu phát sinh lỗi vận chuyển hoặc gia công.', descEn: 'Complimentary replacement for any defect.' },
    ],
    sensoryAxes: [
      { labelVi: 'Chất liệu cao cấp', labelEn: 'Material Quality', score: 5.0, noteVi: 'Bền đẹp · An toàn', noteEn: 'Durable & Safe' },
      { labelVi: 'Hoàn thiện Logo ROAR', labelEn: 'ROAR Emblem Craft', score: 5.0, noteVi: 'Chính hãng 100%', noteEn: '100% Authentic' },
      { labelVi: 'Tính ứng dụng', labelEn: 'Practicality', score: 4.8, noteVi: 'Dùng hằng ngày', noteEn: 'Everyday utility' },
      { labelVi: 'Trình bày quà tặng', labelEn: 'Gift Presentation', score: 5.0, noteVi: 'Sang trọng', noteEn: 'Prestige finish' },
    ],
    extractionTechVi: product.blend_summary_vi || 'Gia công hoàn thiện chuẩn ROAR COFFEE®',
    extractionTechEn: product.blend_summary_en || 'ROAR COFFEE® Precision Craftsmanship',
    coffeeContentVi: 'ROAR COFFEE® Official Merchandise',
    coffeeContentEn: 'ROAR COFFEE® Official Merchandise',
    ingredientsVi: product.blend_summary_vi || 'Vật liệu cao cấp an toàn, bền màu và thân thiện người sử dụng.',
    ingredientsEn: product.blend_summary_en || 'High-grade, durable, user-safe materials.',
    allergenVi: 'Vệ sinh nhẹ nhàng theo chất liệu sản phẩm; tránh hóa chất tẩy rửa mạnh để giữ độ bền màu và logo ROAR sắc nét.',
    allergenEn: 'Clean gently according to material; avoid harsh chemicals to preserve finish and ROAR emblem.',
    nutrition: {
      servingSizeVi: 'Tiêu chuẩn kiểm định ROAR Official Merchandise',
      servingSizeEn: 'ROAR Official Merchandise Quality Standard',
      energyKcal: 'Chính hãng',
      caffeineMg: 'Đổi mới 7 ngày',
      rows: [
        { labelVi: 'Mã sản phẩm (SKU)', labelEn: 'SKU', value: product.sku },
        { labelVi: 'Chất liệu & Hoàn thiện', labelEn: 'Material & Finish', value: product.blend_summary_vi || 'Chuẩn cao cấp ROAR' },
        { labelVi: 'Quy cách & Thông số', labelEn: 'Specifications', value: product.roast_profile_vi || 'Tiêu chuẩn ROAR' },
        { labelVi: 'Điểm nổi bật', labelEn: 'Highlights', value: product.tasting_notes_vi || 'Gắn logo ROAR chính hãng' },
      ],
      disclaimerVi: 'Hỗ trợ xuất hóa đơn VAT và in/khắc đồng thương hiệu cho đơn quà tặng doanh nghiệp.',
      disclaimerEn: 'Full VAT invoicing and corporate co-branding supported.',
    },
    brewingGuide: {
      waterTempVi: 'Đổi mới 1–1 miễn phí trong 7 ngày nếu lỗi NSX',
      waterTempEn: 'Free 7-day 1-for-1 replacement for factory defects',
      hotRatioVi: 'Sử dụng tiện lợi hằng ngày',
      hotRatioEn: 'Effortless daily use',
      hotStepsVi: [
        'Kiểm tra ngoại quan và vệ sinh nhẹ nhàng trước lần sử dụng đầu tiên.',
        'Sử dụng đúng công năng thiết kế để sản phẩm luôn bền đẹp.',
      ],
      hotStepsEn: [
        'Inspect and clean gently prior to first use.',
        'Use as intended for long-lasting performance.',
      ],
      icedRatioVi: 'Bảo quản bền màu lâu dài',
      icedRatioEn: 'Long-term finish care',
      icedStepsVi: [
        'Bảo quản nơi khô thoáng, tránh va đập mạnh và chất tẩy ăn mòn.',
        'Liên hệ CSKH ROAR nếu cần hỗ trợ bảo hành hoặc đặt sỉ quà tặng doanh nghiệp.',
      ],
      icedStepsEn: [
        'Store in a dry place away from harsh cleaners and heavy impacts.',
        'Reach out to ROAR Concierge for warranty or corporate bulk inquiries.',
      ],
      baristaTipVi: 'Có thể kết hợp cùng Cà phê Rang Xay hoặc Phin Giấy ROAR để tạo hộp quà tặng sang trọng.',
      baristaTipEn: 'Bundle with ROAR Roasted Coffee or Drip Bags for an elevated gift set.',
    },
    specs: [
      { labelVi: 'Thương hiệu', labelEn: 'Brand', valueVi: 'ROAR COFFEE® Official Merchandise', valueEn: 'ROAR COFFEE® Official Merchandise' },
      { labelVi: 'Mã SKU', labelEn: 'SKU', valueVi: product.sku, valueEn: product.sku },
      { labelVi: 'Chất liệu', labelEn: 'Material', valueVi: product.blend_summary_vi || 'Cao cấp chuẩn ROAR', valueEn: product.blend_summary_en || 'ROAR Premium Material' },
      { labelVi: 'Thông số', labelEn: 'Specifications', valueVi: product.roast_profile_vi || 'Tiêu chuẩn', valueEn: product.roast_profile_en || 'Standard' },
    ],
    storageVi: 'Bảo quản nơi khô ráo, sạch sẽ. Cam kết đổi mới 1–1 miễn phí trong 7 ngày nếu có lỗi vận chuyển hoặc gia công từ nhà sản xuất.',
    storageEn: 'Store in a clean, dry place. Backed by a free 7-day 1-for-1 replacement warranty.',
    qualityCommitmentsVi: [
      '100% sản phẩm ROAR COFFEE® Merchandise chính hãng',
      'Đóng gói chống sốc 3 lớp, sẵn sàng làm quà tặng',
      'Đổi mới 1–1 miễn phí trong 7 ngày nếu lỗi NSX',
    ],
    qualityCommitmentsEn: [
      '100% authentic ROAR COFFEE® Merchandise',
      'Triple-layer protective gift-ready packaging',
      'Free 7-day 1-for-1 replacement guarantee',
    ],
    idealForVi: ['Quà tặng người yêu cà phê, bạn bè & đồng nghiệp', 'Quà tặng đối tác & doanh nghiệp'],
    idealForEn: ['Gifts for coffee lovers, friends & colleagues', 'Corporate & partner gifting'],
    faqs: MERCH_FAQS,
    labels: MERCH_LABELS,
  };
}
