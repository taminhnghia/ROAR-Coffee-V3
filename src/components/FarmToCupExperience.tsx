import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  Droplets,
  Flame,
  Gauge,
  Leaf,
  Mountain,
  QrCode,
  ShieldCheck,
  Sliders,
  Sparkles,
  Thermometer,
} from 'lucide-react';
import { AdminPageEditLink } from './AdminPageEditBar';
import { EcosystemInterlinkHub } from './EcosystemInterlinkHub';
import { MediaImage } from './MediaImage';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

interface StageItem {
  step: string;
  phaseVi: string;
  phaseEn: string;
  titleVi: string;
  titleEn: string;
  bodyVi: string;
  bodyEn: string;
  imageKey: string;
  icon: React.ReactNode;
  specs: Array<{ labelVi: string; labelEn: string; valueVi: string; valueEn: string }>;
  checkpointsVi: string[];
  checkpointsEn: string[];
  linkTo: string;
  linkVi: string;
  linkEn: string;
}

const STAGES: StageItem[] = [
  {
    step: '01',
    phaseVi: 'Nông trại & Thổ nhưỡng',
    phaseEn: 'Farm & Terroir',
    titleVi: '01. Canh tác & Thổ nhưỡng',
    titleEn: '01. Cultivation & Terroir',
    bodyVi:
      'Chăm sóc cây cà phê dưới tán che sinh thái trên đất đỏ Bazan Đắk Lắk, Đắk Nông, Gia Lai (500–800m) và cao nguyên Cầu Đất – Lâm Đồng (1.450–1.550m). Biên độ nhiệt ngày–đêm rộng giúp quả tích tụ đường tự nhiên và hương thơm sắc nét.',
    bodyEn:
      'Shade-grown stewardship across volcanic red basalt in Đắk Lắk, Đắk Nông, Gia Lai (500–800m) and Cầu Đất – Lâm Đồng (1,450–1,550m). Cool highland nights slow cherry maturation and concentrate natural sugars.',
    imageKey: 'journal_sustainable_farm',
    icon: <Mountain className="w-4 h-4" />,
    specs: [
      { labelVi: 'Độ cao', labelEn: 'Altitude', valueVi: '550 – 1.550m', valueEn: '550 – 1,550m' },
      { labelVi: 'Thổ nhưỡng', labelEn: 'Soil', valueVi: 'Đất đỏ Bazan', valueEn: 'Red Basalt' },
      { labelVi: 'Giống chủ lực', labelEn: 'Varieties', valueVi: 'TR4 · TR9 · Catimor', valueEn: 'TR4 · TR9 · Catimor' },
    ],
    checkpointsVi: [
      'Liên kết trực tiếp 10 vùng trồng từ Tây Bắc đến Tây Nguyên',
      'Canh tác bền vững, giảm hóa chất, bảo vệ độ tơi xốp đất bazan',
    ],
    checkpointsEn: [
      'Direct sourcing across 10 Vietnamese coffee regions',
      'Sustainable shade-tree stewardship preserving volcanic soil health',
    ],
    linkTo: '/origins',
    linkVi: 'Bản đồ 10 vùng nguyên liệu',
    linkEn: '10-Region Origin Map',
  },
  {
    step: '02',
    phaseVi: 'Thu hoạch chọn lọc',
    phaseEn: 'Selective Harvest',
    titleVi: '02. Thu hái chọn lọc',
    titleEn: '02. Selective Harvesting',
    bodyVi:
      'Thu hoạch bằng tay nhiều đợt theo độ chín từng cành, ưu tiên tỷ lệ quả chín đỏ trên 95% đạt độ đường 18–22° Brix. Loại bỏ quả xanh, quả sâu khô ngay tại vườn và vận chuyển về xưởng sơ chế trong vòng 8 giờ.',
    bodyEn:
      'Multi-pass hand harvesting selects cherries above 95% red ripeness at 18–22° Brix. Unripe and defective fruit is sorted out on-farm and delivered to the mill within 8 hours.',
    imageKey: 'journal_farmer_harvest',
    icon: <Leaf className="w-4 h-4" />,
    specs: [
      { labelVi: 'Quả chín đỏ', labelEn: 'Ripe Ratio', valueVi: '≥ 95%', valueEn: '≥ 95%' },
      { labelVi: 'Độ đường', labelEn: 'Sugar Brix', valueVi: '18 – 22° Bx', valueEn: '18 – 22° Bx' },
      { labelVi: 'Đưa về xưởng', labelEn: 'To Mill', valueVi: '< 8 giờ', valueEn: '< 8 hours' },
    ],
    checkpointsVi: [
      'Rửa sạch, vớt trái nổi bằng bể nước tách tạp chất và quả lép',
      'Ghi nhận mã nông hộ, ngày hái và độ ẩm lô ngay đầu vào',
    ],
    checkpointsEn: [
      'Flotation washing removes floaters, twigs, and under-dense cherries',
      'Lot ID, farm origin, and harvest date logged on intake',
    ],
    linkTo: '/journal/mua-vu-ca-phe-thu-hoach-chon-loc-va-chat-luong',
    linkVi: 'Nhật ký mùa vụ Tây Nguyên',
    linkEn: 'Highland Harvest Notes',
  },
  {
    step: '03',
    phaseVi: 'Sơ chế chuẩn hóa',
    phaseEn: 'Post-Harvest Craft',
    titleVi: '03. Sơ chế sau thu hoạch',
    titleEn: '03. Post-Harvest Processing',
    bodyVi:
      'Thực hiện bài bản theo 3 phương pháp chuẩn hóa: Natural (phơi nguyên trái), Honey (giữ lớp mật nhầy) và Washed / CBU (chế biến ướt đánh bóng sạch). Phơi giàn cao và nhà màng 12–21 ngày đến độ ẩm mục tiêu 11.5–12.5%.',
    bodyEn:
      'Disciplined execution across three standardized methods: Natural (whole-cherry dried), Honey (mucilage-retained), and Washed / CBU (clean washed & polished). Raised-bed solar drying for 12–21 days to 11.5–12.5% moisture.',
    imageKey: 'journal_coffee_processes',
    icon: <Droplets className="w-4 h-4" />,
    specs: [
      { labelVi: 'Phương pháp', labelEn: 'Methods', valueVi: 'Natural · Honey · CBU', valueEn: 'Natural · Honey · CBU' },
      { labelVi: 'Thời gian phơi', labelEn: 'Drying', valueVi: '12 – 21 ngày', valueEn: '12 – 21 days' },
      { labelVi: 'Độ ẩm chuẩn', labelEn: 'Moisture', valueVi: '11.5 – 12.5%', valueEn: '11.5 – 12.5%' },
    ],
    checkpointsVi: [
      'Đảo đều hạt trên giàn cao thoáng gió, tránh lên men lỗi',
      'Nghỉ thóc ổn định độ ẩm trước khi xát vỏ và phân sàng',
    ],
    checkpointsEn: [
      'Continuous raised-bed turning prevents over-fermentation defects',
      'Parchment resting stabilizes water activity prior to hulling',
    ],
    linkTo: '/coffee/green-beans',
    linkVi: 'Xem 27 mã nhân xanh',
    linkEn: '27-SKU Green Matrix',
  },
  {
    step: '04',
    phaseVi: 'Phân loại & Lưu kho',
    phaseEn: 'Grading & Storage',
    titleVi: '04. Tuyển chọn nhân xanh',
    titleEn: '04. Green Bean Selection',
    bodyVi:
      'Phân sàng đồng nhất cỡ hạt S14, S16, S18 qua sàng trọng lực và máy bắn màu quang học tách sạch hạt đen, vỡ, tạp chất (≤ 0.1%). Bảo quản trong bao kín khí GrainPro trên pallet gỗ chuẩn xuất khẩu kèm phiếu COA theo lô.',
    bodyEn:
      'Screen-graded across S14, S16, and S18 via gravity tables and optical color sorters to eliminate defects and foreign matter (≤ 0.1%). Rested in hermetic GrainPro liners with lot-level COA verification.',
    imageKey: 'journal_green_coffee_grading',
    icon: <ShieldCheck className="w-4 h-4" />,
    specs: [
      { labelVi: 'Cỡ sàng', labelEn: 'Screens', valueVi: 'S14 · S16 · S18', valueEn: 'S14 · S16 · S18' },
      { labelVi: 'Tạp chất', labelEn: 'Foreign', valueVi: '≤ 0.1%', valueEn: '≤ 0.1%' },
      { labelVi: 'Lưu kho', labelEn: 'Storage', valueVi: 'GrainPro · 55–62% RH', valueEn: 'GrainPro · 55–62% RH' },
    ],
    checkpointsVi: [
      'Kiểm định độ ẩm, tỷ trọng (density) và tỷ lệ lỗi theo tiêu chuẩn TCVN 4193',
      'Cấp chứng từ COA & truy xuất nguồn gốc cho khách rang & xuất khẩu B2B',
    ],
    checkpointsEn: [
      'Moisture, density, and defect grading verified to export benchmarks',
      'Lot-level COA & traceability sheets for roasters and B2B export',
    ],
    linkTo: '/oem-export',
    linkVi: 'Tiêu chuẩn Nhân xanh & OEM',
    linkEn: 'Green & OEM Standards',
  },
  {
    step: '05',
    phaseVi: 'Xưởng rang ROAR',
    phaseEn: 'ROAR Roastery',
    titleVi: '05. Nghệ thuật Rang',
    titleEn: '05. Precision Roasting',
    bodyVi:
      '100% rang mộc — tuyệt đối không bơ, không đường cháy, không hương liệu phụ gia. Xây dựng biểu đồ nhiệt (RoR) riêng cho Robusta, Arabica, Culi và Signature Reserve trên trống gang, làm nguội nhanh dưới 3 phút và thử nếm Cupping từng mẻ.',
    bodyEn:
      '100% pure roasting — zero butter, caramel coloring, or flavoring. Individual Rate-of-Rise curves for Robusta, Arabica, Culi, and Signature Reserve in cast-iron drums, rapid <3 min cooling, and sensory cupping on every lot.',
    imageKey: 'product_roasting_drum_clean',
    icon: <Flame className="w-4 h-4" />,
    specs: [
      { labelVi: 'Độ tinh khiết', labelEn: 'Purity', valueVi: '100% Rang mộc', valueEn: '100% Pure Roast' },
      { labelVi: 'Làm nguội', labelEn: 'Cooling', valueVi: '< 3 phút', valueEn: '< 3 minutes' },
      { labelVi: 'Đóng gói', labelEn: 'Valve Bag', valueVi: 'Van 1 chiều + QR', valueEn: 'One-Way Valve + QR' },
    ],
    checkpointsVi: [
      'Giám sát cảm biến nhiệt độ hạt (BT) & tốc độ tăng nhiệt (RoR) theo giây',
      'Đóng gói túi cản sáng có van thoát khí 1 chiều & mã QR truy xuất mẻ rang',
    ],
    checkpointsEn: [
      'Real-time Bean Temp (BT) and Rate-of-Rise (RoR) logging per batch',
      'Light-barrier one-way degassing valve bags stamped with Batch QR',
    ],
    linkTo: '/trace',
    linkVi: 'Tra cứu mẻ rang QR',
    linkEn: 'Live QR Batch Lookup',
  },
  {
    step: '06',
    phaseVi: 'Chuẩn hóa cỡ xay',
    phaseEn: 'Grind Calibration',
    titleVi: '06. Xay theo phương pháp pha',
    titleEn: '06. Precision Grinding',
    bodyVi:
      'Đồng nhất phân bố kích thước hạt bột cho từng dụng cụ: từ Espresso mịn (250–380µm), Pour-Over vừa (600–750µm), Phin Việt Nam vừa–thô (750–900µm) đến French Press và Cold Brew thô (1.000–1.200µm) để hạn chế bột mịn gây đắng chát.',
    bodyEn:
      'Uniform particle size distribution calibrated to every brewer: Fine Espresso (250–380µm), Medium Pour-Over (600–750µm), Medium-Coarse Phin (750–900µm), and Coarse French Press / Cold Brew (1,000–1,200µm) to minimize astringent fines.',
    imageKey: 'journal_cupping_qc',
    icon: <Sliders className="w-4 h-4" />,
    specs: [
      { labelVi: 'Espresso', labelEn: 'Espresso', valueVi: '250 – 380 µm', valueEn: '250 – 380 µm' },
      { labelVi: 'Phin Việt Nam', labelEn: 'VN Phin', valueVi: '750 – 900 µm', valueEn: '750 – 900 µm' },
      { labelVi: 'Cold Brew', labelEn: 'Cold Brew', valueVi: '1.000 – 1.200 µm', valueEn: '1,000 – 1,200 µm' },
    ],
    checkpointsVi: [
      'Khuyến nghị xay tươi ngay trước khi pha hoặc chọn đúng cỡ xay khi đặt hàng',
      'Kiểm soát nhiệt lưỡi xay phẳng (flat burr) không làm cháy hương thơm',
    ],
    checkpointsEn: [
      'Fresh-ground to order or matched to your exact brewer at checkout',
      'Low-heat flat-burr milling protects volatile aromatics',
    ],
    linkTo: '/coffee/roasted',
    linkVi: 'Chọn cà phê theo cỡ xay',
    linkEn: 'Shop by Grind Size',
  },
  {
    step: '07',
    phaseVi: 'Thông số pha chế',
    phaseEn: 'Extraction Science',
    titleVi: '07. Chiết xuất & Pha chế',
    titleEn: '07. Brewing & Extraction',
    bodyVi:
      'Kiểm soát nước lọc chuẩn TDS 70–150 ppm, nhiệt độ chiết xuất ổn định 90–94°C, thời gian ủ nở (bloom 30 giây) và tỷ lệ bột/nước chính xác cho Phin (1:4), Espresso (1:2) hay V60 (1:15) nhằm đạt vùng chiết xuất cân bằng 18–22%.',
    bodyEn:
      'Controlled water chemistry (70–150 ppm TDS), stable 90–94°C temperature, 30-second bloom, and calibrated brew ratios for Phin (1:4), Espresso (1:2), and V60 (1:15) targeting a balanced 18–22% extraction yield.',
    imageKey: 'journal_espresso_crema',
    icon: <Thermometer className="w-4 h-4" />,
    specs: [
      { labelVi: 'Nhiệt độ nước', labelEn: 'Water Temp', valueVi: '90 – 94°C', valueEn: '90 – 94°C' },
      { labelVi: 'Độ cứng TDS', labelEn: 'Water TDS', valueVi: '70 – 150 ppm', valueEn: '70 – 150 ppm' },
      { labelVi: 'Tỷ lệ chuẩn', labelEn: 'Brew Ratio', valueVi: '1:2 · 1:4 · 1:15', valueEn: '1:2 · 1:4 · 1:15' },
    ],
    checkpointsVi: [
      'Đồng hồ bấm giờ pha chế & công cụ xử lý lỗi chiết xuất miễn phí trên web',
      'Hỗ trợ đào tạo SOP & cân chỉnh máy pha trực tiếp cho quán đối tác',
    ],
    checkpointsEn: [
      'Built-in interactive brew timer & extraction troubleshooter online',
      'Dedicated SOP calibration and machine dial-in for café partners',
    ],
    linkTo: '/brewing',
    linkVi: 'Mở cẩm nang & đồng hồ pha chế',
    linkEn: 'Brewing Guide & Timer',
  },
  {
    step: '08',
    phaseVi: 'Trải nghiệm trọn vẹn',
    phaseEn: 'Sensory Ritual',
    titleVi: '08. Thưởng thức bản lĩnh',
    titleEn: '08. Sensory Enjoyment',
    bodyVi:
      'Trải nghiệm trọn vẹn hương vị nguyên bản và dấu ấn cá tính trong từng tách cà phê — từ ly cà phê sữa đá đậm đà buổi sáng, tách Espresso sánh mịn lớp crema đến bình Pour-Over thanh tao, minh bạch nguồn gốc ngay trên mỗi túi hạt.',
    bodyEn:
      'Experience authentic Vietnamese coffee character in every ritual — from bold morning iced milk coffee and velvety crema Espresso to aromatic Pour-Over, backed by full lot transparency on every pack.',
    imageKey: 'product_signature_reserve',
    icon: <Award className="w-4 h-4" />,
    specs: [
      { labelVi: 'Thời điểm ngon nhất', labelEn: 'Peak Window', valueVi: 'Ngày 7 – 45 sau rang', valueEn: 'Days 7 – 45 post-roast' },
      { labelVi: 'Bảo quản tại nhà', labelEn: 'Home Care', valueVi: 'Khô ráo · Kín sáng', valueEn: 'Cool · Sealed Valve' },
      { labelVi: 'Định vị gu vị', labelEn: 'Flavor Match', valueVi: '7 cá tính ROAR', valueEn: '7 ROAR Profiles' },
    ],
    checkpointsVi: [
      'Đa dạng 7 dòng bản sắc từ Robusta mạnh mẽ đến Signature Reserve Báo Đen',
      'Hỗ trợ soi hạt & crema trực tuyến bằng ROAR AI Barista Lens',
    ],
    checkpointsEn: [
      'Seven signature profiles from bold Robusta to Black Panther Reserve',
      'Instant bean & crema diagnostics with ROAR AI Barista Lens',
    ],
    linkTo: '/shop',
    linkVi: 'Khám phá toàn bộ bộ sưu tập',
    linkEn: 'Explore Full Collection',
  },
];

const PROCESSING_SIGNATURES = [
  {
    code: 'NATURAL',
    titleVi: 'Sơ chế Khô (Natural)',
    titleEn: 'Natural Process',
    imageKey: 'journal_coffee_processes',
    dryingVi: '18 – 21 ngày phơi nguyên trái',
    dryingEn: '18 – 21 days whole-cherry drying',
    moistureVi: '11.5 – 12.5%',
    bodyVi: 'Rất dày · Kem sánh',
    bodyEn: 'Full · Syrupy',
    notesVi: 'Sô-cô-la đen, caramel đậm, hạt rang, trái chín khô',
    notesEn: 'Dark chocolate, deep caramel, roasted nuts, dried fruit',
    descVi:
      'Phơi nguyên trái chín đỏ trên giàn cao giúp lớp thịt quả thẩm thấu đường tự nhiên vào nhân hạt, tạo độ ngọt sâu và thể chất dày đặc trưng.',
    descEn:
      'Whole ripe cherries slow-dry on raised beds so natural fruit sugars infuse into the bean, building deep sweetness and full body.',
    bestForVi: 'Phin truyền thống · Cà phê sữa đá · Espresso gu đậm',
    bestForEn: 'Vietnamese Phin · Iced Milk Coffee · Bold Espresso',
  },
  {
    code: 'HONEY',
    titleVi: 'Sơ chế Mật Ong (Honey)',
    titleEn: 'Honey Process',
    imageKey: 'journal_farmer_harvest',
    dryingVi: '14 – 18 ngày giữ lớp mật nhầy',
    dryingEn: '14 – 18 days mucilage-intact drying',
    moistureVi: '11.5 – 12.2%',
    bodyVi: 'Tròn đầy · Mượt mà',
    bodyEn: 'Rounded · Velvety',
    notesVi: 'Mật ong rừng, đường nâu, ca cao sữa, hậu ngọt kéo dài',
    notesEn: 'Wild honey, brown sugar, milk cocoa, lingering sweet finish',
    descVi:
      'Xát vỏ giữ lại một phần lớp nhầy giàu đường tự nhiên rồi phơi kiểm soát ánh nắng, cân bằng tuyệt vời giữa độ ngọt dịu và hương thơm tinh tế.',
    descEn:
      'Depulped with golden mucilage left intact during controlled sun drying, harmonizing caramel sweetness with clean aromatic clarity.',
    bestForVi: 'Espresso cân bằng · Latte / Cappuccino · Phin dịu ngọt',
    bestForEn: 'Balanced Espresso · Milk Drinks · Smooth Phin',
  },
  {
    code: 'WASHED · CBU',
    titleVi: 'Chế biến Ướt (Washed CBU)',
    titleEn: 'Washed (CBU) Process',
    imageKey: 'journal_green_coffee_grading',
    dryingVi: '12 – 15 ngày rửa sạch & đánh bóng',
    dryingEn: '12 – 15 days washed & polished',
    moistureVi: '11.5 – 12.0%',
    bodyVi: 'Thanh sạch · Sắc nét',
    bodyEn: 'Crisp · Transparent',
    notesVi: 'Hoa trắng, cam chanh nhẹ, caramel thanh, hậu vị cực sạch',
    notesEn: 'White blossom, gentle citrus, clean caramel, crisp finish',
    descVi:
      'Loại bỏ hoàn toàn lớp nhớt bằng nước nguồn cao nguyên và đánh bóng nhân xanh chuẩn xuất khẩu (CBU), giữ trọn hương thơm tinh khiết.',
    descEn:
      'Mucilage is fully washed away with highland spring water and polished to export CBU standard for maximum clarity and bright aromatics.',
    bestForVi: 'Pour-Over V60 · Espresso hiện đại · Signature Reserve',
    bestForEn: 'Pour-Over V60 · Modern Espresso · Signature Reserve',
  },
];

const QC_PILLARS = [
  {
    icon: <ShieldCheck className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />,
    titleVi: 'Chuẩn Nhân Xanh TCVN & Xuất Khẩu',
    titleEn: 'Export-Grade Green Bean Spec',
    itemsVi: [
      'Cỡ sàng chuẩn S14, S16, S18 đồng nhất kích thước',
      'Độ ẩm nhân xanh kiểm soát 11.5% – 12.5%',
      'Tạp chất ≤ 0.1% qua sàng trọng lực & bắn màu quang học',
      'Lưu kho bao kín khí GrainPro trên pallet khô thoáng',
    ],
    itemsEn: [
      'Uniform screen sizing across S14, S16, and S18',
      'Controlled green moisture strictly within 11.5% – 12.5%',
      'Foreign matter ≤ 0.1% via gravity & optical color sorting',
      'Hermetic GrainPro warehouse storage on elevated pallets',
    ],
  },
  {
    icon: <Flame className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />,
    titleVi: 'Cam Kết 100% Rang Mộc & Cupping',
    titleEn: '100% Pure Roast & Cupping QC',
    itemsVi: [
      'Không bơ, không đường cháy, không hương liệu hay phụ gia độn',
      'Biểu đồ nhiệt độ (RoR) ghi nhận tự động theo từng mẻ rang',
      'Thử nếm cảm quan (Cupping) đánh giá cân bằng trước khi đóng gói',
      'Túi van thoát khí 1 chiều cản sáng & mã QR truy xuất từng mẻ',
    ],
    itemsEn: [
      'Zero butter, caramel coloring, artificial flavors, or fillers',
      'Automated Rate-of-Rise thermal profile logged per batch',
      'Sensory cupping check for balance & cleanliness before packing',
      'Light-barrier one-way valve bags with scannable Batch QR',
    ],
  },
  {
    icon: <Gauge className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />,
    titleVi: 'Chuẩn Hóa Chiết Xuất & Đồng Hành',
    titleEn: 'Extraction & Barista Support',
    itemsVi: [
      '5 dải cỡ xay hiệu chỉnh riêng: Phin, Espresso, V60, French Press, Cold Brew',
      'Công thức nhiệt độ 90–94°C & tỷ lệ nước chuẩn hóa cho từng dòng hạt',
      'Cung cấp bộ mẫu thử 3–5 dòng hạt & báo giá B2B cho chủ quán',
      'Hỗ trợ soi crema & điều chỉnh cỡ xay trực tiếp với Barista ROAR',
    ],
    itemsEn: [
      '5 calibrated grind profiles: Phin, Espresso, V60, Press, Cold Brew',
      '90–94°C thermal & brew-ratio sheets tailored to each SKU',
      'Curated 3–5 bean sample kits & B2B quotations for cafés',
      'Ongoing dial-in calibration & crema troubleshooting support',
    ],
  },
];

const KEY_REGIONS = [
  {
    nameVi: 'Buôn Ma Thuột · Đắk Lắk',
    nameEn: 'Buôn Ma Thuột · Đắk Lắk',
    alt: '500 – 800m',
    beanVi: 'Robusta S18 · Culi tuyển chọn',
    beanEn: 'Robusta S18 · Selected Peaberry',
    noteVi: 'Thủ phủ đất đỏ bazan — thể chất dày, hương ca cao & sô-cô-la đậm.',
    noteEn: 'Volcanic basalt heartland — full body, bold cocoa & dark chocolate.',
  },
  {
    nameVi: 'Cầu Đất · Lâm Đồng',
    nameEn: 'Cầu Đất · Lâm Đồng',
    alt: '1.450 – 1.550m',
    beanVi: 'Arabica Catimor · Bourbon',
    beanEn: 'Arabica Catimor · Bourbon',
    noteVi: 'Sương mù quanh năm — hương hoa quả thanh tao, vị chua dịu sáng.',
    noteEn: 'High-altitude mist — floral fragrance, crisp refined acidity.',
  },
  {
    nameVi: 'Pleiku · Gia Lai',
    nameEn: 'Pleiku · Gia Lai',
    alt: '700 – 850m',
    beanVi: 'Robusta Honey · Natural',
    beanEn: 'Robusta Honey · Natural',
    noteVi: 'Đất bazan cổ — vị ngọt mật ong tròn đầy, hậu sạch cân bằng.',
    noteEn: 'Ancient basalt plateau — rounded honey sweetness, clean finish.',
  },
  {
    nameVi: 'Đắk Mil · Đắk Nông',
    nameEn: 'Đắk Mil · Đắk Nông',
    alt: '650 – 900m',
    beanVi: 'Fine Robusta · Washed CBU',
    beanEn: 'Fine Robusta · Washed CBU',
    noteVi: 'Khí hậu ôn hòa — hạt chắc tỷ trọng cao, lý tưởng cho Espresso.',
    noteEn: 'Temperate highland climate — dense beans ideal for Espresso crema.',
  },
];

export const FarmToCupExperience: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { cmsPages } = useStore();
  const [selectedStep, setSelectedStep] = useState<string>('all');
  const page = cmsPages['farm-to-cup'];

  const eyebrow =
    (lang === 'vi' ? page?.eyebrow_vi : page?.eyebrow_en) ||
    t('Từ Nông Trại Đến Tách Cà Phê', 'From Farm to Cup');
  const headline =
    (lang === 'vi' ? page?.title_vi : page?.title_en) ||
    t('8 Giai Đoạn Tạo Nên Chuẩn Mực ROAR COFFEE', 'Eight Stages of Coffee Craftsmanship');
  const intro =
    (lang === 'vi' ? page?.body_vi : page?.body_en) ||
    t(
      'Hành trình minh bạch từ vùng trồng Tây Nguyên, qua 3 phương pháp sơ chế Natural, Honey, CBU, rang mộc 100% đến tách cà phê hoàn chỉnh.',
      'A transparent craft journey from Vietnam’s volcanic highlands through Natural, Honey, and Washed (CBU) processing and 100% pure roasting to the final cup.'
    );

  const stages = STAGES.map((item, idx) => {
    const cmsSec = page?.sections?.[idx];
    return {
      ...item,
      titleVi: cmsSec?.title_vi || item.titleVi,
      titleEn: cmsSec?.title_en || item.titleEn,
      bodyVi: cmsSec?.body_vi || item.bodyVi,
      bodyEn: cmsSec?.body_en || item.bodyEn,
    };
  });

  const visibleStages = selectedStep === 'all' ? stages : stages.filter((s) => s.step === selectedStep);

  return (
    <div className="bg-[#FAF8F4] dark:bg-[#0D1411] text-[#1A1A1A] dark:text-[#F1EFEA]">
      {/* 1. COMPACT FLAGSHIP HERO */}
      <section className="relative overflow-hidden bg-[#0B2218] text-white border-b border-[#C6A667]/20">
        <div className="absolute inset-0 opacity-28">
          <MediaImage
            imageKey={page?.hero_image_key || 'origin_central_highlands'}
            alt={t('Cao nguyên cà phê Tây Nguyên ROAR COFFEE', 'ROAR COFFEE Vietnamese Highlands')}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-[#091D14]/95 via-[#0B2218]/85 to-[#0B2218]/65" />

        <div className="relative max-w-[1240px] mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C6A667]">
                  {eyebrow}
                </p>
                <AdminPageEditLink slug="farm-to-cup" />
              </div>

              <h1
                className="font-serif text-2xl sm:text-4xl lg:text-[42px] font-bold leading-[1.15] text-white"
                style={{ textWrap: 'balance' }}
              >
                {headline}
              </h1>

              <p className="text-sm sm:text-[15px] text-white/80 leading-relaxed max-w-2xl">
                {intro}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={localePath(page?.cta_url || '/coffee/roasted')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C6A667] hover:bg-[#d4b678] text-[#111111] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <span>
                    {(lang === 'vi' ? page?.cta_label_vi : page?.cta_label_en) ||
                      t('Khám phá Cửa hàng Rang xay', 'Explore Roasted Shop')}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to={localePath('/trace')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-white/25 hover:border-[#C6A667] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
                >
                  <QrCode className="w-4 h-4 text-[#C6A667]" />
                  <span>{t('Truy xuất mẻ rang QR', 'QR Batch Traceability')}</span>
                </Link>
                <Link
                  to={localePath('/origins')}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs sm:text-sm font-medium text-white/80 hover:text-[#C6A667] transition-colors whitespace-nowrap"
                >
                  <Compass className="w-4 h-4" />
                  <span>{t('Bản đồ 10 vùng trồng', '10-Region Map')}</span>
                </Link>
              </div>
            </div>

            {/* Compact Key Standards Panel */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-3">
              {[
                { val: '10', unit: t('Vùng trồng', 'Regions'), sub: t('Tây Bắc đến Tây Nguyên', 'Northwest to Highlands') },
                { val: '≥ 95%', unit: t('Quả chín đỏ', 'Ripe Cherries'), sub: t('Thu hái tay chọn lọc', 'Selective hand-picking') },
                { val: '3', unit: t('Sơ chế chuẩn', 'Processes'), sub: 'Natural · Honey · Washed CBU' },
                { val: '100%', unit: t('Rang mộc', 'Pure Roast'), sub: t('0% bơ · 0% hương liệu', 'Zero butter · Zero additives') },
              ].map((m) => (
                <div
                  key={m.val + m.unit}
                  className="rounded-xl bg-white/[0.06] border border-white/12 px-4 py-3.5"
                >
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono text-xl sm:text-2xl font-bold text-[#C6A667] tabular-nums">
                      {m.val}
                    </span>
                    <span className="text-xs font-semibold text-white">{m.unit}</span>
                  </div>
                  <p className="text-[11px] text-white/65 mt-1">{m.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-12 sm:space-y-16">
        {/* 2. FULL 8-STAGE JOURNEY (ALL VISIBLE + QUICK FILTER) */}
        <section className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#1A1A1A]/10 dark:border-white/10">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#C6A667]">
                {t('Quy trình khép kín 8 bước', 'Complete 8-Stage Chain')}
              </p>
              <h2 className="font-serif text-xl sm:text-3xl font-bold text-[#141A17] dark:text-[#F5F2EB]">
                {t('Toàn cảnh hành trình từ Nông trại đến Tách cà phê', 'Complete Farm-to-Cup Craft Workflow')}
              </h2>
            </div>

            {/* Clean Step Filter Bar */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              <button
                type="button"
                onClick={() => setSelectedStep('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedStep === 'all'
                    ? 'bg-[#00552B] text-white'
                    : 'bg-white dark:bg-[#16221D] border border-[#1A1A1A]/12 dark:border-white/10 text-[#1A1A1A]/75 dark:text-[#F1EFEA]/75 hover:border-[#00552B]'
                }`}
              >
                {t('Tất cả 8 bước', 'All 8 Stages')}
              </button>
              {stages.map((s) => (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => setSelectedStep(s.step)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selectedStep === s.step
                      ? 'bg-[#00552B] text-white'
                      : 'bg-white dark:bg-[#16221D] border border-[#1A1A1A]/12 dark:border-white/10 text-[#1A1A1A]/70 dark:text-[#F1EFEA]/70 hover:border-[#00552B]'
                  }`}
                >
                  {s.step}
                </button>
              ))}
            </div>
          </div>

          {/* Structured 2-Column Compact Stage Cards (All 8 Shown by Default) */}
          <div className={`grid grid-cols-1 ${selectedStep === 'all' ? 'lg:grid-cols-2' : 'max-w-3xl mx-auto'} gap-5`}>
            {visibleStages.map((stage) => (
              <article
                key={stage.step}
                className="group rounded-xl bg-white dark:bg-[#15201B] border border-[#1A1A1A]/10 dark:border-white/10 overflow-hidden flex flex-col hover:border-[#00552B]/40 dark:hover:border-[#C6A667]/40 transition-colors"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12">
                  {/* Compact Photo */}
                  <div className="sm:col-span-4 relative aspect-[16/10] sm:aspect-auto sm:min-h-[190px] bg-[#102018] overflow-hidden">
                    <MediaImage
                      imageKey={stage.imageKey}
                      alt={lang === 'vi' ? stage.titleVi : stage.titleEn}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                    />
                    <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-[#091D14]/85 text-[#C6A667] font-mono text-xs font-bold">
                      {stage.step}
                    </div>
                  </div>

                  {/* Compact Complete Info */}
                  <div className="sm:col-span-8 p-4 sm:p-5 flex flex-col justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                        {stage.icon}
                        <span>{t(stage.phaseVi, stage.phaseEn)}</span>
                      </div>
                      <h3 className="font-serif text-base sm:text-lg font-bold text-[#141A17] dark:text-white leading-snug">
                        {lang === 'vi' ? stage.titleVi : stage.titleEn}
                      </h3>
                      <p className="text-xs sm:text-[13px] text-[#1A1A1A]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
                        {lang === 'vi' ? stage.bodyVi : stage.bodyEn}
                      </p>
                    </div>

                    {/* Checkpoints */}
                    <ul className="space-y-1 pt-1">
                      {(lang === 'vi' ? stage.checkpointsVi : stage.checkpointsEn).map((cp) => (
                        <li
                          key={cp}
                          className="flex items-start gap-1.5 text-[11.5px] text-[#1A1A1A]/70 dark:text-[#F1EFEA]/70"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
                          <span>{cp}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Tight Technical Spec Footer */}
                <div className="px-4 sm:px-5 py-3 bg-[#FAF8F4]/80 dark:bg-[#0F1814] border-t border-[#1A1A1A]/8 dark:border-white/8 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                    {stage.specs.map((sp) => (
                      <div key={sp.labelEn} className="text-[11px]">
                        <span className="text-[#1A1A1A]/50 dark:text-[#F1EFEA]/50">
                          {t(sp.labelVi, sp.labelEn)}:{' '}
                        </span>
                        <span className="font-semibold text-[#141A17] dark:text-white tabular-nums">
                          {t(sp.valueVi, sp.valueEn)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <Link
                    to={localePath(stage.linkTo)}
                    className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap shrink-0"
                  >
                    <span>{t(stage.linkVi, stage.linkEn)}</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 3. THREE PROCESSING SIGNATURES (COMPACT COMPARISON CARDS) */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#1A1A1A]/10 dark:border-white/10">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#C6A667]">
                {t('Ba phương pháp sơ chế chuẩn hóa', 'Three Standardized Processing Tracks')}
              </p>
              <h2 className="font-serif text-xl sm:text-3xl font-bold text-[#141A17] dark:text-[#F5F2EB]">
                {t('Natural · Honey · Washed (CBU)', 'Natural · Honey · Washed (CBU)')}
              </h2>
            </div>
            <Link
              to={localePath('/coffee/green-beans')}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap"
            >
              <span>{t('Xem ma trận 27 mã nhân xanh B2B', 'Inspect 27-SKU Green Matrix')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {PROCESSING_SIGNATURES.map((proc) => (
              <div
                key={proc.code}
                className="rounded-xl bg-white dark:bg-[#15201B] border border-[#1A1A1A]/10 dark:border-white/10 overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/9] bg-[#102018] relative overflow-hidden">
                  <MediaImage
                    imageKey={proc.imageKey}
                    alt={t(proc.titleVi, proc.titleEn)}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded bg-[#091D14]/85 text-[#C6A667] font-mono text-[11px] font-semibold tracking-wider">
                    {proc.code}
                  </span>
                </div>

                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <h3 className="font-serif text-lg font-bold text-[#141A17] dark:text-white">
                      {t(proc.titleVi, proc.titleEn)}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-[#1A1A1A]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
                      {t(proc.descVi, proc.descEn)}
                    </p>
                  </div>

                  <dl className="space-y-1.5 pt-3 border-t border-[#1A1A1A]/8 dark:border-white/8 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#1A1A1A]/55 dark:text-[#F1EFEA]/55">{t('Phơi sấy', 'Drying')}</dt>
                      <dd className="font-medium text-right">{t(proc.dryingVi, proc.dryingEn)}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#1A1A1A]/55 dark:text-[#F1EFEA]/55">{t('Độ ẩm chuẩn', 'Moisture')}</dt>
                      <dd className="font-mono font-semibold text-[#00552B] dark:text-[#C6A667]">{proc.moistureVi}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#1A1A1A]/55 dark:text-[#F1EFEA]/55">{t('Thể chất', 'Body')}</dt>
                      <dd className="font-medium text-right">{t(proc.bodyVi, proc.bodyEn)}</dd>
                    </div>
                    <div className="pt-1.5 border-t border-[#1A1A1A]/6 dark:border-white/6">
                      <span className="text-[11px] text-[#1A1A1A]/55 dark:text-[#F1EFEA]/55 block">
                        {t('Hương vị đặc trưng:', 'Tasting Notes:')}
                      </span>
                      <span className="text-[11.5px] font-medium text-[#141A17] dark:text-white">
                        {t(proc.notesVi, proc.notesEn)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#00552B] dark:text-[#C6A667] font-medium pt-0.5">
                      {t(proc.bestForVi, proc.bestForEn)}
                    </p>
                  </dl>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 4. QUALITY ASSURANCE MATRIX & KEY HIGHLAND ORIGINS */}
        <section className="space-y-5">
          <div className="pb-4 border-b border-[#1A1A1A]/10 dark:border-white/10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#C6A667]">
              {t('Chuẩn kiểm soát chất lượng ROAR QC', 'ROAR Quality Control Benchmarks')}
            </p>
            <h2 className="font-serif text-xl sm:text-3xl font-bold text-[#141A17] dark:text-[#F5F2EB] mt-1">
              {t('Minh bạch thông số từ nhân xanh đến tách pha chế', 'Transparent Specifications from Green Bean to Cup')}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {QC_PILLARS.map((pillar) => (
              <div
                key={pillar.titleEn}
                className="rounded-xl bg-white dark:bg-[#15201B] border border-[#1A1A1A]/10 dark:border-white/10 p-5 space-y-3"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 flex items-center justify-center shrink-0">
                    {pillar.icon}
                  </div>
                  <h3 className="font-serif text-base font-bold text-[#141A17] dark:text-white">
                    {t(pillar.titleVi, pillar.titleEn)}
                  </h3>
                </div>
                <ul className="space-y-2">
                  {(lang === 'vi' ? pillar.itemsVi : pillar.itemsEn).map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 text-xs text-[#1A1A1A]/75 dark:text-[#F1EFEA]/75 leading-relaxed"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Compact 4-Origin Terroir Strip */}
          <div className="rounded-xl bg-white dark:bg-[#15201B] border border-[#1A1A1A]/10 dark:border-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Mountain className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <h3 className="font-serif text-base sm:text-lg font-bold text-[#141A17] dark:text-white">
                  {t('4 Vùng Nguyên Liệu Trọng Điểm', 'Four Signature Highland Terroirs')}
                </h3>
              </div>
              <Link
                to={localePath('/origins')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
              >
                <span>{t('Xem bản đồ đầy đủ 10 vùng', 'Explore all 10 regions')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {KEY_REGIONS.map((reg) => (
                <div
                  key={reg.nameEn}
                  className="rounded-lg bg-[#FAF8F4] dark:bg-[#0F1814] border border-[#1A1A1A]/8 dark:border-white/8 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#141A17] dark:text-white">
                      {t(reg.nameVi, reg.nameEn)}
                    </span>
                    <span className="font-mono text-[10.5px] text-[#00552B] dark:text-[#C6A667] shrink-0">
                      {reg.alt}
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667]">
                    {t(reg.beanVi, reg.beanEn)}
                  </p>
                  <p className="text-[11.5px] text-[#1A1A1A]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                    {t(reg.noteVi, reg.noteEn)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. COMPACT ACTION BANNER */}
        <section className="rounded-2xl bg-[#0B2218] text-white px-6 sm:px-10 py-8 sm:py-10 border border-[#C6A667]/20 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C6A667]">
              ROAR COFFEE® Vietnam · Farm to Cup
            </p>
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-white">
              {t(
                'Sẵn sàng trải nghiệm mẻ rang mới nhất hoặc nhận bộ mẫu thử cho quán café?',
                'Ready to taste our freshest roast or request a café sample kit?'
              )}
            </h2>
            <p className="text-xs sm:text-sm text-white/75">
              {t(
                'Đặt mua trực tiếp hạt rang mộc 100%, tra cứu biểu đồ rang QR hoặc dùng AI Barista Lens soi crema & hạt cà phê miễn phí.',
                'Order 100% pure fresh roasts, inspect live QR roast logs, or analyze crema & beans with ROAR AI Barista Lens.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to={localePath('/coffee/roasted-beans')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C6A667] hover:bg-[#d4b678] text-[#111111] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
            >
              <span>{t('Chọn hạt rang mộc', 'Shop Whole Beans')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to={localePath('/mau-thu-quan-cafe')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-white/25 hover:border-[#C6A667] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
            >
              <span>{t('Mẫu thử quán & Báo giá', 'Café Sample Kit')}</span>
            </Link>
            <Link
              to={localePath('/ai-barista-lens')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-[#E8D5A8] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('AI Barista Lens', 'AI Barista Lens')}</span>
            </Link>
          </div>
        </section>

        <EcosystemInterlinkHub context="explore" currentId="farm-to-cup" />
      </div>
    </div>
  );
};
