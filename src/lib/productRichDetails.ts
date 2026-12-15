import type { Product } from '../context/StoreContext';
import type {
  NutritionRow,
  ProductDossierLabels,
  ProductFaqEntry,
  ProductHighlightItem,
  ProductRichDossier,
  ProductSensoryAxis,
  ProductSpecRow,
} from './dossiers/types';
import { DRIP_BAG_DOSSIERS } from './dossiers/dripBagDossiers';
import { ROASTED_COLLECTION_DOSSIERS } from './dossiers/roastedCollectionDossiers';
import { ROASTED_500G_DOSSIERS } from './dossiers/roasted500gDossiers';
import { ROASTED_BEANS_DOSSIERS } from './dossiers/roastedBeansDossiers';
import { PEPPER_DOSSIERS } from './dossiers/pepperDossiers';
import { NUTS_SNACKS_CACAO_DOSSIERS } from './dossiers/nutsSnacksCacaoDossiers';
import { buildGiftVoucherDossier, buildGreenBeanDossier } from './dossiers/greenAndVoucherDossiers';
import { buildMerchandiseDossier, isMerchandiseProduct } from './dossiers/merchandiseDossiers';

export type {
  NutritionRow,
  ProductDossierLabels,
  ProductFaqEntry,
  ProductHighlightItem,
  ProductRichDossier,
  ProductSensoryAxis,
  ProductSpecRow,
};

const INSTANT_COMMON_QUALITY_VI = [
  '100% hạt cà phê tuyển chọn vùng Tây Nguyên Việt Nam (Đắk Lắk, Lâm Đồng)',
  'Không sử dụng chất bảo quản, không phẩm màu tổng hợp',
  'Bao bì gói stick màng nhôm ghép đa lớp khóa kín hương thơm và chống ẩm',
  'Sản xuất trên dây chuyền đạt tiêu chuẩn VSATTP, ISO 22000 & HACCP',
];

const INSTANT_COMMON_QUALITY_EN = [
  '100% selected coffee beans from Vietnam’s Central Highlands (Dak Lak & Lam Dong)',
  'No preservatives and no artificial coloring',
  'Multi-layer aluminum foil stick barrier locks in aroma and blocks humidity',
  'Produced under Food Safety, ISO 22000 & HACCP certified controls',
];

const INSTANT_COMMON_FAQS: ProductFaqEntry[] = [
  {
    qVi: 'Nên pha cà phê hòa tan ROAR bằng nước ở nhiệt độ bao nhiêu để thơm ngon nhất?',
    qEn: 'What is the ideal water temperature for brewing ROAR Instant Coffee?',
    aVi: 'Nhiệt độ lý tưởng là 80–85°C (nước vừa đun sôi để nguội bớt khoảng 1–2 phút). Tránh dùng nước sôi 100°C trực tiếp vì nhiệt quá cao dễ làm bay hương thơm thanh của hạt Arabica và khiến vị cà phê bị gắt.',
    aEn: 'The sweet spot is 80–85°C (boiled water rested for 1–2 minutes). Avoid pouring 100°C boiling water directly, as excessive heat dulls delicate Arabica aromatics and creates harsh bitterness.',
  },
  {
    qVi: 'Pha uống đá nên dùng 1 gói hay 2 gói để giữ trọn vị đậm đà?',
    qEn: 'Should I use 1 or 2 sticks for Vietnamese iced coffee?',
    aVi: 'Để có ly cà phê sữa đá đậm đà đúng chuẩn quán Việt, khuyến nghị dùng 2 gói pha với 70–80 ml nước nóng (80–85°C), khuấy tan hoàn toàn rồi thêm đầy đá viên. Nếu chỉ dùng 1 gói uống đá, hãy giảm lượng nước xuống 45–50 ml để không bị loãng.',
    aEn: 'For authentic café-strength iced coffee, dissolve 2 sticks in 70–80 ml of hot water (80–85°C), stir well, then pour over ice. When brewing a single iced stick, reduce water to 45–50 ml to preserve body.',
  },
  {
    qVi: 'Sản phẩm có chứa thành phần từ sữa hoặc chất gây dị ứng không?',
    qEn: 'Does this instant coffee contain dairy or common allergens?',
    aVi: 'Các dòng hòa tan 3in1, Cà phê Muối, Silver và Gold đều có thành phần bột kem sữa / đạm sữa (Sodium Caseinate hoặc sữa bột). Khách hàng dị ứng đạm sữa bò nên cân nhắc hoặc chuyển sang dòng Phin giấy / Cà phê rang mộc nguyên chất.',
    aEn: 'Our 3in1, Salted Coffee, Silver, and Gold blends contain dairy-derived creamer or milk protein (Sodium Caseinate / milk powder). Guests with milk allergies should opt for our pure Drip Bag or Roasted Coffee range.',
  },
  {
    qVi: 'Hạn sử dụng bao lâu và bảo quản thế nào để bột không bị vón cục?',
    qEn: 'What is the shelf life and how should I store the sticks to prevent clumping?',
    aVi: 'Hạn sử dụng từ 18–24 tháng kể từ ngày sản xuất (in rõ trên đáy hộp và mép từng gói nhỏ). Bảo quản nơi khô ráo, thoáng mát dưới 30°C, tránh ánh nắng trực tiếp và sử dụng ngay sau khi xé gói stick.',
    aEn: 'Shelf life is 18–24 months from the manufacturing date printed on the box and stick seal. Store in a cool, dry place below 30°C away from direct sunlight and brew immediately after opening a stick.',
  },
  {
    qVi: 'Doanh nghiệp mua số lượng lớn cho văn phòng / pantry có chiết khấu và hóa đơn VAT không?',
    qEn: 'Do you offer office pantry bulk discounts and VAT invoices?',
    aVi: 'Có. ROAR COFFEE hỗ trợ xuất hóa đơn VAT điện tử đầy đủ và chính sách giá sỉ theo thùng (12–24 hộp/túi) cho văn phòng, khách sạn và đại lý. Nhấn "Yêu cầu giá sỉ / HORECA" ngay phía trên để nhận báo giá trong 2 giờ.',
    aEn: 'Yes. ROAR COFFEE issues full electronic VAT invoices and case pricing (12–24 boxes/pouches per carton) for offices, hotels, and distributors. Click Wholesale Inquiry above for a quote within 2 hours.',
  },
];

export const PRODUCT_RICH_DOSSIERS: Record<string, ProductRichDossier> = {
  'ca-phe-hoa-tan-3in1-hop-10-goi': {
    slug: 'ca-phe-hoa-tan-3in1-hop-10-goi',
    categoryLabelVi: 'Cà Phê Hòa Tan 3in1 · Hộp Tiêu Chuẩn 10 Gói',
    categoryLabelEn: '3in1 Instant Coffee · Standard 10-Stick Box',
    storyTitleVi: 'Chuẩn vị cà phê sữa Việt hài hòa trong 10 giây — gọn nhẹ mọi hành trình',
    storyTitleEn: 'Balanced Vietnamese milk coffee in 10 seconds — built for daily rituals & travel',
    storyParagraphsVi: [
      'Cà Phê Hòa Tan 3in1 ROAR hộp 10 gói × 17g được phối trộn theo tỷ lệ vàng giữa tinh chất cà phê Robusta Buôn Ma Thuột đậm đà, điểm hương Arabica Cầu Đất thanh dịu cùng bột kem thực vật sánh mịn và đường tinh luyện vừa vặn.',
      'Ứng dụng công nghệ trích ly áp suất kiểm soát và sấy phun tầng sôi hiện đại, từng hạt bột tơi mịn tan hoàn toàn chỉ sau 10 giây khuấy nhẹ — không lắng cặn, giữ trọn mùi cà phê rang mới và hậu ngọt êm dịu dù pha nóng buổi sáng hay pha đá giữa giờ chiều.',
    ],
    storyParagraphsEn: [
      'ROAR 3in1 Instant Coffee (Box of 10 × 17g) pairs bold Buon Ma Thuot Robusta extract and subtle Cau Dat Arabica aromatics with velvety non-dairy creamer and measured sweetness.',
      'Crafted with controlled-pressure extraction and fluidized-bed spray drying, the fine granules dissolve completely in 10 seconds with zero sediment — delivering an inviting freshly roasted aroma and clean sweet finish hot or over ice.',
    ],
    highlights: [
      {
        titleVi: '13,5% tinh chất cà phê nguyên chất',
        titleEn: '13.5% pure soluble coffee extract',
        descVi: 'Hàm lượng cà phê thực cao hơn mặt bằng 3in1 phổ thông, giữ vị cà phê rõ nét không bị ngọt gắt.',
        descEn: 'Higher pure coffee solids than standard 3in1 mixes so roasted character shines without cloying sweetness.',
      },
      {
        titleVi: 'Tan hoàn toàn trong 10 giây',
        titleEn: 'Dissolves cleanly in 10 seconds',
        descVi: 'Hạt sấy phun tầng sôi tơi xốp, tan nhanh không vón cục ngay cả với nước ấm 75–80°C.',
        descEn: 'Porous spray-dried granules disperse effortlessly with no clumps even at 75–80°C.',
      },
      {
        titleVi: 'Đóng gói stick màng nhôm khóa hương',
        titleEn: 'Foil-sealed aroma-lock sticks',
        descVi: 'Mỗi gói 17g định lượng chuẩn 1 ly nóng, tiện bỏ túi xách, balo công tác hay ngăn bàn làm việc.',
        descEn: 'Each 17g stick is pre-measured for one hot cup and fits easily into work bags or carry-on luggage.',
      },
      {
        titleVi: 'Năng lượng tỉnh táo ~60 mg Caffeine',
        titleEn: 'Clean ~60 mg natural caffeine lift',
        descVi: 'Đủ giúp tập trung công việc buổi sáng mà vẫn êm dạ dày, dễ uống hằng ngày.',
        descEn: 'Gentle yet reliable morning focus without jitteriness, suited for everyday enjoyment.',
      },
    ],
    sensoryAxes: [
      { labelVi: 'Độ đậm cà phê', labelEn: 'Coffee Intensity', score: 3.5, noteVi: 'Đậm vừa, rõ vị Robusta', noteEn: 'Medium-bold Robusta core' },
      { labelVi: 'Hương thơm', labelEn: 'Aroma', score: 4.0, noteVi: 'Thơm rang mộc & caramel nhẹ', noteEn: 'Roasted nut & light caramel' },
      { labelVi: 'Độ béo kem sữa', labelEn: 'Creaminess', score: 4.0, noteVi: 'Sánh mịn, không ngấy', noteEn: 'Silky, balanced body' },
      { labelVi: 'Độ ngọt', labelEn: 'Sweetness', score: 3.5, noteVi: 'Ngọt thanh dễ chịu', noteEn: 'Moderate clean sweetness' },
      { labelVi: 'Hậu vị', labelEn: 'Aftertaste', score: 4.0, noteVi: 'Êm dịu, đọng hương cacao', noteEn: 'Smooth cocoa linger' },
    ],
    extractionTechVi: 'Trích ly hồi hương & Sấy phun tầng sôi (Aroma-Recovery Spray-Dried)',
    extractionTechEn: 'Aroma-Recovery Extraction & Fluidized-Bed Spray Drying',
    coffeeContentVi: '13,5% tinh chất cà phê hòa tan (Robusta Đắk Lắk & Arabica Lâm Đồng)',
    coffeeContentEn: '13.5% pure instant coffee extract (Dak Lak Robusta & Lam Dong Arabica)',
    ingredientsVi:
      'Đường tinh luyện, bột kem không sữa (sirô glucoza, dầu thực vật hydro hóa, đạm sữa — Sodium Caseinate, chất ổn định 340ii/451i, chất nhũ hóa 471/481i, chất chống đông vón 551), cà phê hòa tan nguyên chất (13,5%), maltodextrin, muối ăn, hương cà phê giống tự nhiên dùng trong thực phẩm.',
    ingredientsEn:
      'Refined cane sugar, non-dairy creamer (glucose syrup, hydrogenated vegetable oil, milk protein — sodium caseinate, stabilizers E340ii/E451i, emulsifiers E471/E481i, anti-caking agent E551), pure instant coffee extract (13.5%), maltodextrin, salt, nature-identical coffee flavoring.',
    allergenVi: 'Sản phẩm có chứa đạm sữa (Sodium Caseinate). Không phù hợp cho người dị ứng sữa bò.',
    allergenEn: 'Contains milk protein (Sodium Caseinate). Not suitable for individuals with cow’s milk allergy.',
    nutrition: {
      servingSizeVi: '1 gói (17g)',
      servingSizeEn: '1 stick (17g)',
      energyKcal: '76 kcal',
      caffeineMg: '~58 – 65 mg',
      rows: [
        { labelVi: 'Năng lượng', labelEn: 'Energy', value: '76 kcal (318 kJ)' },
        { labelVi: 'Chất đạm', labelEn: 'Protein', value: '0,5 g' },
        { labelVi: 'Carbohydrate tổng', labelEn: 'Total Carbohydrate', value: '13,6 g' },
        { labelVi: 'Đường tổng số', labelEn: 'Total Sugars', value: '9,4 g', subItem: true },
        { labelVi: 'Chất béo tổng', labelEn: 'Total Fat', value: '2,2 g' },
        { labelVi: 'Chất béo bão hòa', labelEn: 'Saturated Fat', value: '1,9 g', subItem: true },
        { labelVi: 'Natri (Sodium)', labelEn: 'Sodium', value: '38 mg' },
        { labelVi: 'Caffeine tự nhiên (ước tính)', labelEn: 'Est. Natural Caffeine', value: '~60 mg' },
      ],
      disclaimerVi: 'Giá trị dinh dưỡng tham khảo trung bình trên 1 khẩu phần 17g theo hồ sơ công bố tiêu chuẩn.',
      disclaimerEn: 'Typical reference nutritional values per 17g stick based on standard formulation specs.',
    },
    brewingGuide: {
      waterTempVi: '80 – 85°C',
      waterTempEn: '80 – 85°C',
      hotRatioVi: '1 gói (17g) + 75 ml nước nóng',
      hotRatioEn: '1 stick (17g) + 75 ml hot water',
      hotStepsVi: [
        'Xé 1 gói Cà Phê Hòa Tan 3in1 (17g) cho vào tách sứ hoặc ly chịu nhiệt.',
        'Rót khoảng 75 ml nước nóng (80–85°C), khuấy đều trong 10 giây cho đến khi bột tan mịn và dậy hương.',
        'Thưởng thức nóng ngay để cảm nhận lớp hương cà phê và kem sữa hòa quyện.',
      ],
      hotStepsEn: [
        'Empty 1 stick (17g) of ROAR 3in1 Instant Coffee into a mug.',
        'Pour 75 ml of hot water (80–85°C) and stir smoothly for 10 seconds until completely dissolved.',
        'Enjoy warm right away for maximum aroma and velvety milk balance.',
      ],
      icedRatioVi: '2 gói (34g) + 75 ml nước nóng + 120 g đá viên',
      icedRatioEn: '2 sticks (34g) + 75 ml hot water + 120 g ice cubes',
      icedStepsVi: [
        'Cho 2 gói (hoặc 1 gói với 45 ml nước nếu thích vị nhẹ) vào ly.',
        'Rót 75 ml nước nóng (80–85°C), khuấy kỹ để cà phê và kem sữa tan hoàn toàn.',
        'Thêm khoảng 100–120 g đá viên, khuấy đều và thưởng thức ly cà phê sữa đá mát lạnh chuẩn vị Việt.',
      ],
      icedStepsEn: [
        'Pour 2 sticks into a tall glass (or 1 stick with 45 ml water for a lighter cup).',
        'Add 75 ml of hot water (80–85°C) and stir until silky and completely dissolved.',
        'Top with 100–120 g of ice cubes, stir briefly, and enjoy an authentic Vietnamese iced milk coffee.',
      ],
      baristaTipVi:
        'Muốn ly cà phê sữa đá béo thơm như ngoài quán, hãy dùng 1 gói 3in1 pha với 40 ml nước nóng rồi rót thêm 20 ml sữa tươi không đường trước khi cho đá.',
      baristaTipEn:
        'For a richer café-style iced latte, dissolve 1 stick in 40 ml hot water and splash in 20 ml chilled unsweetened milk before adding ice.',
    },
    specs: [
      { labelVi: 'Quy cách đóng gói', labelEn: 'Packaging Format', valueVi: 'Hộp giấy cứng 10 gói stick × 17g', valueEn: 'Rigid carton box · 10 foil sticks × 17g' },
      { labelVi: 'Khối lượng tịnh', labelEn: 'Net Weight', valueVi: '170 g', valueEn: '170 g' },
      { labelVi: 'Hàm lượng cà phê', labelEn: 'Coffee Solids', valueVi: '13,5% cà phê hòa tan nguyên chất', valueEn: '13.5% pure soluble coffee' },
      { labelVi: 'Nguồn gốc hạt', labelEn: 'Bean Origin', valueVi: 'Đắk Lắk & Lâm Đồng, Việt Nam', valueEn: 'Dak Lak & Lam Dong, Vietnam' },
      { labelVi: 'Độ ẩm tiêu chuẩn', labelEn: 'Moisture Standard', valueVi: '≤ 4,0%', valueEn: '≤ 4.0%' },
      { labelVi: 'Hạn sử dụng', labelEn: 'Shelf Life', valueVi: '18 tháng kể từ ngày sản xuất', valueEn: '18 months from manufacture date' },
      { labelVi: 'Màng gói stick', labelEn: 'Stick Film Barrier', valueVi: 'Màng ghép nhôm đa lớp chống ẩm & ánh sáng', valueEn: 'Multi-layer aluminum moisture & light barrier' },
      { labelVi: 'Phân phối & Tiêu chuẩn', labelEn: 'Standards', valueVi: 'ROAR COFFEE® · Đạt chuẩn VSATTP & ISO 22000', valueEn: 'ROAR COFFEE® · Food Safety & ISO 22000' },
    ],
    storageVi:
      'Bảo quản nơi khô ráo, thoáng mát (< 30°C), tránh ánh nắng trực tiếp và khu vực có độ ẩm hoặc mùi mạnh. Sử dụng ngay sau khi xé gói stick.',
    storageEn:
      'Store in a cool, dry place (< 30°C) away from direct sunlight, humidity, and strong odors. Brew immediately once a stick is opened.',
    qualityCommitmentsVi: INSTANT_COMMON_QUALITY_VI,
    qualityCommitmentsEn: INSTANT_COMMON_QUALITY_EN,
    idealForVi: ['Bữa sáng nhanh tại nhà', 'Bàn làm việc văn phòng', 'Du lịch & công tác ngắn ngày', 'Dùng thử gu 3in1 ROAR'],
    idealForEn: ['Quick home mornings', 'Office desk drawer', 'Short business trips & travel', 'First-time 3in1 discovery'],
    faqs: INSTANT_COMMON_FAQS,
  },

  'ca-phe-hoa-tan-3in1-tui-45-goi': {
    slug: 'ca-phe-hoa-tan-3in1-tui-45-goi',
    categoryLabelVi: 'Cà Phê Hòa Tan 3in1 · Túi Gia Đình & Văn Phòng 45 Gói',
    categoryLabelEn: '3in1 Instant Coffee · Family & Pantry 45-Stick Pouch',
    storyTitleVi: 'Bản tiết kiệm 45 gói (765g) — duy trì nguồn cảm hứng cà phê sữa mỗi ngày',
    storyTitleEn: '45-stick value pouch (765g) — keeping daily Vietnamese milk coffee stocked for teams & homes',
    storyParagraphsVi: [
      'Cà Phê Hòa Tan 3in1 ROAR túi lớn 45 gói × 17g mang trọn vẹn công thức 3in1 cân bằng đặc trưng của ROAR trong quy cách kinh tế nhất — giúp tiết kiệm chi phí trên mỗi ly đến ~10% so với hộp lẻ 10 gói.',
      'Thiết kế túi đứng gọn gàng, chắc chắn, bên trong chứa 45 gói stick màng nhôm riêng biệt giúp từng ly pha từ gói đầu tiên đến gói thứ 45 đều giữ nguyên độ tơi mịn, hương cà phê rang mới và vị béo sữa hài hòa.',
    ],
    storyParagraphsEn: [
      'ROAR 3in1 Instant Coffee Family & Office Pouch packs 45 individually sealed 17g sticks of our signature balanced 3in1 blend into an economical 765g format — lowering per-cup cost by ~10% compared to standard 10-stick boxes.',
      'Engineered for high-rotation kitchen counters, office pantries, and hospitality lounges, every foil-sealed stick preserves fresh roasted aroma and effortless solubility from cup one to cup forty-five.',
    ],
    highlights: [
      {
        titleVi: 'Tiết kiệm tối ưu cho gia đình & pantry',
        titleEn: 'Best per-cup value for homes & offices',
        descVi: 'Định lượng lớn 45 gói (765g), đáp ứng 1,5 tháng uống mỗi ngày hoặc tiếp khách văn phòng tiện lợi.',
        descEn: 'Generous 45-stick (765g) supply covering 6+ weeks of daily solo cups or busy team pantries.',
      },
      {
        titleVi: '13,5% tinh chất cà phê Tây Nguyên',
        titleEn: '13.5% Central Highlands coffee extract',
        descVi: 'Vị cà phê đậm rõ kết hợp kem sữa mịn, pha nóng êm dịu và pha đá 2 gói cực kỳ đã vị.',
        descEn: 'Distinct roasted depth balanced with creamy smoothness — satisfying both hot and double-stick iced.',
      },
      {
        titleVi: '45 gói màng nhôm bọc kín riêng lẻ',
        titleEn: '45 individually foil-locked sticks',
        descVi: 'Mở túi lớn không lo bột hút ẩm hay bay mùi — mỗi gói stick luôn tươi mới như vừa xuất xưởng.',
        descEn: 'Opening the outer pouch never exposes unused sticks to air or moisture.',
      },
      {
        titleVi: 'Hỗ trợ xuất VAT & giao định kỳ',
        titleEn: 'VAT invoicing & auto-restock ready',
        descVi: 'Dễ dàng đặt giao định kỳ 14–45 ngày kèm chiết khấu thành viên cho doanh nghiệp và gia đình.',
        descEn: 'Eligible for 14–45 day recurring subscriptions and corporate VAT billing.',
      },
    ],
    sensoryAxes: [
      { labelVi: 'Độ đậm cà phê', labelEn: 'Coffee Intensity', score: 3.5, noteVi: 'Đậm vừa, dễ uống số đông', noteEn: 'Crowd-pleasing medium-bold' },
      { labelVi: 'Hương thơm', labelEn: 'Aroma', score: 4.0, noteVi: 'Thơm cà phê sữa truyền thống', noteEn: 'Classic roasted milk coffee aroma' },
      { labelVi: 'Độ béo kem sữa', labelEn: 'Creaminess', score: 4.0, noteVi: 'Béo dịu, tròn vị', noteEn: 'Velvety rounded creaminess' },
      { labelVi: 'Độ ngọt', labelEn: 'Sweetness', score: 3.5, noteVi: 'Ngọt vừa, không gắt cổ', noteEn: 'Balanced, clean sweetness' },
      { labelVi: 'Hậu vị', labelEn: 'Aftertaste', score: 4.0, noteVi: 'Hậu ngọt cacao nhẹ nhàng', noteEn: 'Gentle cocoa finish' },
    ],
    extractionTechVi: 'Trích ly hồi hương & Sấy phun tầng sôi (Aroma-Recovery Spray-Dried)',
    extractionTechEn: 'Aroma-Recovery Extraction & Fluidized-Bed Spray Drying',
    coffeeContentVi: '13,5% tinh chất cà phê hòa tan (Robusta Đắk Lắk & Arabica Lâm Đồng)',
    coffeeContentEn: '13.5% pure instant coffee extract (Dak Lak Robusta & Lam Dong Arabica)',
    ingredientsVi:
      'Đường tinh luyện, bột kem không sữa (sirô glucoza, dầu thực vật hydro hóa, đạm sữa — Sodium Caseinate, chất ổn định 340ii/451i, chất nhũ hóa 471/481i, chất chống đông vón 551), cà phê hòa tan nguyên chất (13,5%), maltodextrin, muối ăn, hương cà phê giống tự nhiên dùng trong thực phẩm.',
    ingredientsEn:
      'Refined cane sugar, non-dairy creamer (glucose syrup, hydrogenated vegetable oil, milk protein — sodium caseinate, stabilizers E340ii/E451i, emulsifiers E471/E481i, anti-caking agent E551), pure instant coffee extract (13.5%), maltodextrin, salt, nature-identical coffee flavoring.',
    allergenVi: 'Sản phẩm có chứa đạm sữa (Sodium Caseinate). Không phù hợp cho người dị ứng sữa bò.',
    allergenEn: 'Contains milk protein (Sodium Caseinate). Not suitable for individuals with cow’s milk allergy.',
    nutrition: {
      servingSizeVi: '1 gói (17g) · 45 khẩu phần/túi',
      servingSizeEn: '1 stick (17g) · 45 servings/pouch',
      energyKcal: '76 kcal',
      caffeineMg: '~58 – 65 mg',
      rows: [
        { labelVi: 'Năng lượng', labelEn: 'Energy', value: '76 kcal (318 kJ)' },
        { labelVi: 'Chất đạm', labelEn: 'Protein', value: '0,5 g' },
        { labelVi: 'Carbohydrate tổng', labelEn: 'Total Carbohydrate', value: '13,6 g' },
        { labelVi: 'Đường tổng số', labelEn: 'Total Sugars', value: '9,4 g', subItem: true },
        { labelVi: 'Chất béo tổng', labelEn: 'Total Fat', value: '2,2 g' },
        { labelVi: 'Chất béo bão hòa', labelEn: 'Saturated Fat', value: '1,9 g', subItem: true },
        { labelVi: 'Natri (Sodium)', labelEn: 'Sodium', value: '38 mg' },
        { labelVi: 'Caffeine tự nhiên (ước tính)', labelEn: 'Est. Natural Caffeine', value: '~60 mg' },
      ],
      disclaimerVi: 'Giá trị dinh dưỡng tính trên 1 gói 17g. Túi 765g gồm 45 gói tiêu chuẩn.',
      disclaimerEn: 'Nutritional values listed per 17g stick. Each 765g pouch contains 45 standard sticks.',
    },
    brewingGuide: {
      waterTempVi: '80 – 85°C',
      waterTempEn: '80 – 85°C',
      hotRatioVi: '1 gói (17g) + 75 ml nước nóng',
      hotRatioEn: '1 stick (17g) + 75 ml hot water',
      hotStepsVi: [
        'Lấy 1 gói stick 17g từ túi lớn, xé miệng gói và đổ vào tách.',
        'Rót 75 ml nước nóng (80–85°C), khuấy đều tay trong 10 giây.',
        'Thưởng thức ngay vị cà phê sữa nóng thơm lừng.',
      ],
      hotStepsEn: [
        'Take 1 stick (17g) from the pouch and pour into a cup.',
        'Add 75 ml of hot water (80–85°C) and stir smoothly for 10 seconds.',
        'Serve immediately while fragrant and warm.',
      ],
      icedRatioVi: '2 gói (34g) + 75 ml nước nóng + 120 g đá viên',
      icedRatioEn: '2 sticks (34g) + 75 ml hot water + 120 g ice cubes',
      icedStepsVi: [
        'Cho 2 gói 17g vào ly cao để giữ trọn độ đậm khi tan đá.',
        'Rót 75 ml nước nóng (80–85°C), khuấy đều cho tan mịn hoàn toàn.',
        'Thêm 100–120 g đá viên, khuấy đều và thưởng thức.',
      ],
      icedStepsEn: [
        'Empty 2 sticks into a tall glass for bold iced strength.',
        'Dissolve fully in 75 ml of hot water (80–85°C).',
        'Fill with 100–120 g of ice cubes, stir, and enjoy.',
      ],
      baristaTipVi:
        'Tại pantry văn phòng, có thể pha sẵn bình 5 gói + 320 ml nước nóng 82°C, để nguội rồi ướp lạnh ngăn mát 2 giờ để có bình cà phê sữa ướp lạnh không bị loãng đá.',
      baristaTipEn:
        'For office sharing, dissolve 5 sticks in 320 ml hot water (82°C) in a carafe and chill for 2 hours for undiluted cold Vietnamese milk coffee.',
    },
    specs: [
      { labelVi: 'Quy cách đóng gói', labelEn: 'Packaging Format', valueVi: 'Túi lớn tiết kiệm 45 gói stick × 17g', valueEn: 'Economy stand-up pouch · 45 sticks × 17g' },
      { labelVi: 'Khối lượng tịnh', labelEn: 'Net Weight', valueVi: '765 g', valueEn: '765 g' },
      { labelVi: 'Hàm lượng cà phê', labelEn: 'Coffee Solids', valueVi: '13,5% cà phê hòa tan nguyên chất', valueEn: '13.5% pure soluble coffee' },
      { labelVi: 'Nguồn gốc hạt', labelEn: 'Bean Origin', valueVi: 'Đắk Lắk & Lâm Đồng, Việt Nam', valueEn: 'Dak Lak & Lam Dong, Vietnam' },
      { labelVi: 'Độ ẩm tiêu chuẩn', labelEn: 'Moisture Standard', valueVi: '≤ 4,0%', valueEn: '≤ 4.0%' },
      { labelVi: 'Hạn sử dụng', labelEn: 'Shelf Life', valueVi: '18 tháng kể từ ngày sản xuất', valueEn: '18 months from manufacture date' },
      { labelVi: 'Quy cách thùng sỉ (B2B)', labelEn: 'Wholesale Case', valueVi: '12 túi / thùng carton (xuất VAT đầy đủ)', valueEn: '12 pouches / master carton (VAT invoice available)' },
      { labelVi: 'Tiêu chuẩn chất lượng', labelEn: 'Quality Standard', valueVi: 'ROAR COFFEE® · VSATTP, ISO 22000 & HACCP', valueEn: 'ROAR COFFEE® · Food Safety, ISO 22000 & HACCP' },
    ],
    storageVi:
      'Gấp kín miệng túi lớn sau mỗi lần lấy gói, đặt ở nơi khô ráo, thoáng mát (< 30°C), tránh ánh nắng trực tiếp và hơi ẩm bếp đun.',
    storageEn:
      'Fold or clip the outer pouch closed after removing sticks and store in a cool, dry place (< 30°C) away from sunlight and cooking steam.',
    qualityCommitmentsVi: INSTANT_COMMON_QUALITY_VI,
    qualityCommitmentsEn: INSTANT_COMMON_QUALITY_EN,
    idealForVi: ['Gia đình uống hằng ngày', 'Pantry văn phòng 10–30 nhân sự', 'Phòng chờ & khách sạn', 'Khách đặt giao định kỳ'],
    idealForEn: ['Daily household consumption', '10–30 person office pantries', 'Waiting lounges & hotels', 'Recurring subscription members'],
    faqs: INSTANT_COMMON_FAQS,
  },

  'ca-phe-muoi-hop-10-goi': {
    slug: 'ca-phe-muoi-hop-10-goi',
    categoryLabelVi: 'Cà Phê Muối Hòa Tan · Đặc Sản Cố Đô (10 Gói × 18g)',
    categoryLabelEn: 'Salted Instant Coffee · Hue-Inspired Signature (10 × 18g)',
    storyTitleVi: 'Nghệ thuật cân bằng mặn – béo – đắng lấy cảm hứng từ Cà Phê Muối Cố Đô Huế',
    storyTitleEn: 'Savory-sweet-bold harmony inspired by Hue’s iconic Salted Coffee',
    storyParagraphsVi: [
      'Lấy cảm hứng từ thức uống Cà Phê Muối trứ danh đất Huế, ROAR COFFEE tinh chỉnh định lượng 18g/gói kết hợp cà phê Robusta rang đậm, bột kem béo mượt và muối biển tinh khiết tỷ lệ chuẩn 1,1% — đủ đánh thức vị giác mà không hề mặn chát.',
      'Về mặt cảm quan học, một chạm muối tinh khiết sẽ làm dịu cảm giác đắng gắt tự nhiên của Robusta, đồng thời khuếch đại độ ngậy của lớp kem sữa và kéo dài hậu ngọt caramel mượt mà trên đầu lưỡi.',
    ],
    storyParagraphsEn: [
      'Inspired by the beloved Salted Coffee born in Hue, each generous 18g ROAR stick unites dark-roasted Robusta extract, silky dairy creamer, and 1.1% pure sea salt calibrated to elevate flavor without harsh saltiness.',
      'Sensory science explains the magic: a whisper of sea salt softens natural coffee bitterness while amplifying creamy body and a lingering salted-caramel sweetness in a single effortless pour.',
    ],
    highlights: [
      {
        titleVi: 'Muối biển tinh khiết tỷ lệ vàng ~1,1%',
        titleEn: 'Calibrated ~1.1% pure sea salt',
        descVi: 'Trung hòa vị đắng gắt, làm bật lên vị béo ngậy của kem sữa và hậu ngọt caramel đặc trưng.',
        descEn: 'Rounds off sharp bitterness while lifting creamy sweetness and a salted-caramel finish.',
      },
      {
        titleVi: 'Gói lớn 18g — lớp kem bọt sánh mịn',
        titleEn: 'Generous 18g stick with silky foam',
        descVi: 'Tăng cường bột kem sữa béo mịn tạo cảm giác sánh quyện gần với lớp kem muối đánh tay ngoài quán.',
        descEn: 'Extra-creamy formulation creates a luscious micro-foam reminiscent of whipped salted cream.',
      },
      {
        titleVi: 'Robusta rang đậm không bị chìm vị',
        titleEn: 'Bold dark-roast Robusta backbone',
        descVi: '12,5% tinh chất cà phê rang đậm giúp giữ nền cà phê rõ rệt hòa quyện cùng kem muối.',
        descEn: '12.5% bold soluble coffee keeps roasted depth vivid beneath the savory cream.',
      },
      {
        titleVi: 'Xu hướng đồ uống được yêu thích nhất',
        titleEn: 'Customer-favorite modern Vietnamese cup',
        descVi: 'Pha nhanh 10 giây tại văn phòng hoặc tại nhà — thơm béo gây nghiện, cực ngon khi uống đá.',
        descEn: 'Ready in 10 seconds at home or work — irresistibly smooth, especially served over ice.',
      },
    ],
    sensoryAxes: [
      { labelVi: 'Độ đậm cà phê', labelEn: 'Coffee Intensity', score: 3.5, noteVi: 'Đậm êm, không gắt đắng', noteEn: 'Smooth bold roast, zero harshness' },
      { labelVi: 'Hương thơm', labelEn: 'Aroma', score: 4.5, noteVi: 'Caramel muối & cà phê rang', noteEn: 'Salted caramel & toasted bean' },
      { labelVi: 'Độ béo kem sữa', labelEn: 'Creaminess', score: 4.5, noteVi: 'Sánh ngậy như lớp foam kem', noteEn: 'Rich foam-like creaminess' },
      { labelVi: 'Độ ngọt – Mặn dịu', labelEn: 'Sweet-Savory Balance', score: 4.5, noteVi: 'Mặn nhẹ đầu lưỡi, ngọt hậu', noteEn: 'Delicate sea-salt lift, sweet finish' },
      { labelVi: 'Hậu vị', labelEn: 'Aftertaste', score: 4.5, noteVi: 'Béo mặn kéo dài đầy cuốn hút', noteEn: 'Lingering velvety caramel finish' },
    ],
    extractionTechVi: 'Chiết xuất Robusta rang đậm & Phối trộn kem muối vi hạt (Salted Cream Blend)',
    extractionTechEn: 'Dark-Roast Extraction & Micro-Blended Salted Cream',
    coffeeContentVi: '12,5% tinh chất cà phê hòa tan Robusta rang đậm + 1,1% muối biển tinh khiết',
    coffeeContentEn: '12.5% dark-roast Robusta extract + 1.1% refined sea salt',
    ingredientsVi:
      'Bột kem béo thực vật (sirô glucoza, dầu nhân cọ hydro hóa, đạm sữa — Sodium Caseinate, chất ổn định 340ii, chất nhũ hóa 471), đường tinh luyện, cà phê hòa tan nguyên chất (12,5%), bột sữa nguyên kem (4,5%), maltodextrin, muối biển tinh khiết (1,1%), hương cà phê và hương kem caramel giống tự nhiên.',
    ingredientsEn:
      'Non-dairy creamer (glucose syrup, hydrogenated palm kernel oil, milk protein — sodium caseinate, stabilizer E340ii, emulsifier E471), refined sugar, pure instant coffee extract (12.5%), whole milk powder (4.5%), maltodextrin, refined sea salt (1.1%), nature-identical coffee and caramel cream flavorings.',
    allergenVi: 'Sản phẩm có chứa sữa bột nguyên kem và đạm sữa (Sodium Caseinate). Chứa hàm lượng Natri từ muối biển (~215 mg/gói).',
    allergenEn: 'Contains whole milk powder and milk protein (Sodium Caseinate). Contains ~215 mg sodium per stick from sea salt.',
    nutrition: {
      servingSizeVi: '1 gói (18g)',
      servingSizeEn: '1 stick (18g)',
      energyKcal: '82 kcal',
      caffeineMg: '~55 – 62 mg',
      rows: [
        { labelVi: 'Năng lượng', labelEn: 'Energy', value: '82 kcal (343 kJ)' },
        { labelVi: 'Chất đạm', labelEn: 'Protein', value: '0,7 g' },
        { labelVi: 'Carbohydrate tổng', labelEn: 'Total Carbohydrate', value: '13,8 g' },
        { labelVi: 'Đường tổng số', labelEn: 'Total Sugars', value: '9,1 g', subItem: true },
        { labelVi: 'Chất béo tổng', labelEn: 'Total Fat', value: '2,6 g' },
        { labelVi: 'Chất béo bão hòa', labelEn: 'Saturated Fat', value: '2,1 g', subItem: true },
        { labelVi: 'Natri (từ muối biển)', labelEn: 'Sodium (Sea Salt)', value: '215 mg' },
        { labelVi: 'Caffeine tự nhiên (ước tính)', labelEn: 'Est. Natural Caffeine', value: '~58 mg' },
      ],
      disclaimerVi: 'Giá trị dinh dưỡng tham khảo trên 1 gói 18g. Người ăn chế độ hạn chế muối lưu ý chỉ số Natri.',
      disclaimerEn: 'Typical reference values per 18g stick. Please note sodium level if on a low-sodium diet.',
    },
    brewingGuide: {
      waterTempVi: '80 – 85°C',
      waterTempEn: '80 – 85°C',
      hotRatioVi: '1 gói (18g) + 75 ml nước nóng',
      hotRatioEn: '1 stick (18g) + 75 ml hot water',
      hotStepsVi: [
        'Đổ 1 gói Cà Phê Muối (18g) vào ly sứ.',
        'Rót 75 ml nước nóng (80–85°C) và khuấy đều nhanh tay trong 10–15 giây để tạo lớp bọt kem mịn nhẹ trên bề mặt.',
        'Nhấp ngụm đầu tiên khi còn ấm để cảm nhận vị mặn dịu mở đầu và hậu ngọt béo mượt mà.',
      ],
      hotStepsEn: [
        'Empty 1 stick (18g) of ROAR Salted Coffee into a mug.',
        'Pour 75 ml hot water (80–85°C) and whisk briskly for 10–15 seconds to lift a delicate creamy foam.',
        'Sip warm to experience the subtle sea-salt opening and silky sweet finish.',
      ],
      icedRatioVi: '2 gói (36g) + 75 ml nước nóng + 120 g đá viên (Ngọt béo đậm vị)',
      icedRatioEn: '2 sticks (36g) + 75 ml hot water + 120 g ice cubes (Signature Iced)',
      icedStepsVi: [
        'Cho 2 gói Cà Phê Muối (hoặc 1 gói + 45 ml nước nóng) vào ly.',
        'Rót 75 ml nước nóng (80–85°C), đánh đều tay đến khi hỗn hợp sánh mịn.',
        'Thêm 120 g đá viên và thưởng thức — đây là cách uống làm nổi bật rõ nhất vị kem muối béo mát!',
      ],
      icedStepsEn: [
        'Add 2 sticks into a glass (or 1 stick with 45 ml water for a smaller glass).',
        'Pour 75 ml hot water (80–85°C) and stir vigorously until smooth and frothy.',
        'Add 120 g ice cubes — serving cold highlights the creamy salted-caramel contrast best.',
      ],
      baristaTipVi:
        'Dùng cây đánh bọt cầm tay (milk frother) đánh 10 giây trước khi cho đá sẽ tạo lớp foam Cà Phê Muối bông mịn chuẩn vị quán specialty ngay tại nhà!',
      baristaTipEn:
        'Whisk with a handheld milk frother for 10 seconds before pouring over ice to create a café-worthy salted cream micro-foam at home!',
    },
    specs: [
      { labelVi: 'Quy cách đóng gói', labelEn: 'Packaging Format', valueVi: 'Hộp giấy cứng 10 gói stick × 18g', valueEn: 'Rigid box · 10 foil sticks × 18g' },
      { labelVi: 'Khối lượng tịnh', labelEn: 'Net Weight', valueVi: '180 g', valueEn: '180 g' },
      { labelVi: 'Thành phần đặc trưng', labelEn: 'Signature Component', valueVi: '12,5% Cà phê Robusta + 1,1% Muối biển tinh khiết', valueEn: '12.5% Robusta extract + 1.1% Sea Salt' },
      { labelVi: 'Nguồn gốc hạt', labelEn: 'Bean Origin', valueVi: 'Tây Nguyên, Việt Nam', valueEn: 'Central Highlands, Vietnam' },
      { labelVi: 'Độ ẩm tiêu chuẩn', labelEn: 'Moisture Standard', valueVi: '≤ 4,0%', valueEn: '≤ 4.0%' },
      { labelVi: 'Hạn sử dụng', labelEn: 'Shelf Life', valueVi: '18 tháng kể từ ngày sản xuất', valueEn: '18 months from manufacture date' },
      { labelVi: 'Hương vị nổi bật', labelEn: 'Flavor Profile', valueVi: 'Mặn dịu · Kem béo mịn · Caramel ngọt hậu', valueEn: 'Savory lift · Silky cream · Caramel finish' },
      { labelVi: 'Tiêu chuẩn chất lượng', labelEn: 'Quality Standard', valueVi: 'ROAR COFFEE® · VSATTP, ISO 22000 & HACCP', valueEn: 'ROAR COFFEE® · Food Safety, ISO 22000 & HACCP' },
    ],
    storageVi:
      'Bảo quản nơi khô ráo, thoáng mát (< 30°C), tránh ẩm vì thành phần muối khoáng và bột sữa dễ hút ẩm khi hở bao bì. Dùng ngay sau khi mở gói stick.',
    storageEn:
      'Store in a cool, dry place (< 30°C). Because sea salt and milk powder are moisture-sensitive, brew immediately after opening a stick.',
    qualityCommitmentsVi: INSTANT_COMMON_QUALITY_VI,
    qualityCommitmentsEn: INSTANT_COMMON_QUALITY_EN,
    idealForVi: ['Tín đồ Cà Phê Muối Huế', 'Uống đá giải nhiệt buổi chiều', 'Đổi vị cho góc pantry công ty', 'Quà tặng bạn bè đồng nghiệp'],
    idealForEn: ['Hue Salted Coffee fans', 'Refreshing afternoon iced treats', 'Creative office pantry variety', 'Thoughtful desk gifts'],
    faqs: INSTANT_COMMON_FAQS,
  },

  'instant-silver-collection': {
    slug: 'instant-silver-collection',
    categoryLabelVi: 'Bộ Sưu Tập Hòa Tan Cao Cấp · Dòng SILVER (Micro-Ground Blend)',
    categoryLabelEn: 'Signature Instant Collection · SILVER Series (Micro-Ground Blend)',
    storyTitleVi: 'Công nghệ phối cà phê rang xay siêu mịn Micro-Ground — chuẩn vị Phin tinh gọn cho dân văn phòng',
    storyTitleEn: 'Micro-Ground roasted coffee fusion — authentic Phin richness tailored for modern workdays',
    storyParagraphsVi: [
      'ROAR COFFEE Hòa Tan — Bộ Sưu Tập SILVER đại diện cho phân khúc hòa tan cao cấp mang sắc xanh rừng ánh bạc đặc trưng. Thay vì chỉ dùng bột hòa tan thông thường, dòng Silver ứng dụng công nghệ nghiền vi mịn (Micro-Ground) kết hợp tinh chất cà phê hòa tan với 15% tổng hàm lượng cà phê từ Robusta Đắk Lắk và Arabica Cầu Đất rang mộc.',
      'Nhờ bổ sung hạt cà phê rang xay siêu mịn ở cấp độ micron, ly Silver sở hữu tầng hương rang thật sâu sắc, vị đắng êm có chiều sâu và độ ngọt giảm nhẹ ~15% so với 3in1 phổ thông — lý tưởng cho người thích gu cà phê rõ nét, ít ngọt và tinh tế.',
    ],
    storyParagraphsEn: [
      'ROAR COFFEE Instant — SILVER Collection elevates everyday soluble coffee inside our signature forest-green and brushed-silver horizontal box. Rather than relying solely on standard spray-dried powder, Silver combines pure soluble extract with ultra-fine Micro-Ground roasted coffee for a total 15% real coffee content.',
      'This micron-milled roasted component releases authentic freshly brewed aromatics and deeper body while trimming sweetness by ~15% compared to conventional 3in1 — crafted for professionals who want true coffee character with effortless speed.',
    ],
    highlights: [
      {
        titleVi: '15% cà phê thật (Hòa tan + Micro-Ground)',
        titleEn: '15% real coffee (Soluble + Micro-Ground)',
        descVi: 'Kết hợp tinh chất hòa tan và bột cà phê rang xay siêu mịn giúp giữ trọn hương thơm như vừa pha phin.',
        descEn: 'Unites soluble extract with micron-milled roasted coffee for genuine fresh-brewed fragrance.',
      },
      {
        titleVi: 'Giảm ngọt ~15% — chuẩn gu hiện đại',
        titleEn: '~15% lighter sweetness for modern palates',
        descVi: 'Độ ngọt thanh vừa phải, không át vị cà phê Robusta Đắk Lắk và hương thơm Arabica Cầu Đất.',
        descEn: 'Restrained sweetness lets Dak Lak Robusta depth and Cau Dat Arabica aromatics lead.',
      },
      {
        titleVi: 'Thiết kế hộp ngang xanh rừng ánh bạc',
        titleEn: 'Architectural forest-green & silver box',
        descVi: 'Bao bì ép kim ánh bạc thanh lịch, phù hợp đặt tại phòng họp, bàn làm việc giám đốc hoặc biếu tặng.',
        descEn: 'Refined silver-foil horizontal box designed for executive desks, boardrooms, and client gifting.',
      },
      {
        titleVi: 'Tỉnh táo bền bỉ ~70 mg Caffeine/gói',
        titleEn: 'Sustained ~70 mg caffeine clarity',
        descVi: 'Định lượng 18g/gói với hàm lượng cà phê cao giúp duy trì tập trung xuyên suốt ca làm việc.',
        descEn: '18g stick with elevated coffee content supports sharp focus through back-to-back sessions.',
      },
    ],
    sensoryAxes: [
      { labelVi: 'Độ đậm cà phê', labelEn: 'Coffee Intensity', score: 4.0, noteVi: 'Đậm rõ, có chiều sâu rang mộc', noteEn: 'Defined bold roasted depth' },
      { labelVi: 'Hương thơm', labelEn: 'Aroma', score: 4.5, noteVi: 'Hương cà phê rang xay thật & hạt dẻ', noteEn: 'Real roasted coffee & hazelnut' },
      { labelVi: 'Độ béo kem sữa', labelEn: 'Creaminess', score: 3.5, noteVi: 'Mượt nhẹ, không ngấy', noteEn: 'Clean light creaminess' },
      { labelVi: 'Độ ngọt', labelEn: 'Sweetness', score: 3.0, noteVi: 'Ngọt thanh, ít đường hơn 3in1', noteEn: 'Lighter, restrained sweetness' },
      { labelVi: 'Hậu vị', labelEn: 'Aftertaste', score: 4.5, noteVi: 'Sạch vị, đọng nốt sô-cô-la đen', noteEn: 'Clean dark-chocolate linger' },
    ],
    extractionTechVi: 'Hòa tan sấy phun kết hợp Nghiền siêu mịn Micro-Ground (Soluble + Finely Milled Roast)',
    extractionTechEn: 'Spray-Dried Soluble Extract fused with Micro-Ground Roasted Coffee',
    coffeeContentVi: '15% tổng hàm lượng cà phê (13% chiết xuất hòa tan + 2% cà phê rang xay vi mịn)',
    coffeeContentEn: '15% total coffee (13% soluble extract + 2% micro-ground roasted coffee)',
    ingredientsVi:
      'Đường mía tinh luyện, bột kem thực vật ít béo (sirô glucoza, dầu thực vật, đạm sữa — Sodium Caseinate, chất ổn định 340ii, chất nhũ hóa 471), cà phê hòa tan nguyên chất (13%), cà phê rang xay siêu mịn Micro-Ground (2% Robusta & Arabica Cầu Đất), muối tinh khiết, hương cà phê tự nhiên.',
    ingredientsEn:
      'Refined cane sugar, light non-dairy creamer (glucose syrup, vegetable oil, milk protein — sodium caseinate, stabilizer E340ii, emulsifier E471), pure instant coffee extract (13%), micro-ground roasted coffee (2% Dak Lak Robusta & Cau Dat Arabica), sea salt, natural coffee aroma.',
    allergenVi: 'Chứa đạm sữa (Sodium Caseinate). Có thể có lớp bột mịn cà phê rang xay tự nhiên lắng rất nhẹ dưới đáy ly (dấu hiệu của hạt Micro-Ground nguyên chất).',
    allergenEn: 'Contains milk protein (Sodium Caseinate). A faint natural trace of fine roasted coffee grounds at the bottom of the cup is normal and authentic to Micro-Ground coffee.',
    nutrition: {
      servingSizeVi: '1 gói (18g)',
      servingSizeEn: '1 stick (18g)',
      energyKcal: '74 kcal',
      caffeineMg: '~68 – 75 mg',
      rows: [
        { labelVi: 'Năng lượng', labelEn: 'Energy', value: '74 kcal (310 kJ)' },
        { labelVi: 'Chất đạm', labelEn: 'Protein', value: '0,6 g' },
        { labelVi: 'Carbohydrate tổng', labelEn: 'Total Carbohydrate', value: '12,9 g' },
        { labelVi: 'Đường tổng số', labelEn: 'Total Sugars', value: '8,1 g', subItem: true },
        { labelVi: 'Chất béo tổng', labelEn: 'Total Fat', value: '2,0 g' },
        { labelVi: 'Chất béo bão hòa', labelEn: 'Saturated Fat', value: '1,6 g', subItem: true },
        { labelVi: 'Natri (Sodium)', labelEn: 'Sodium', value: '35 mg' },
        { labelVi: 'Caffeine tự nhiên (ước tính)', labelEn: 'Est. Natural Caffeine', value: '~70 mg' },
      ],
      disclaimerVi: 'Giá trị dinh dưỡng tham khảo trên 1 gói 18g dòng ROAR Silver Collection.',
      disclaimerEn: 'Typical reference nutritional values per 18g ROAR Silver Collection stick.',
    },
    brewingGuide: {
      waterTempVi: '82 – 88°C',
      waterTempEn: '82 – 88°C',
      hotRatioVi: '1 gói (18g) + 80 ml nước nóng',
      hotRatioEn: '1 stick (18g) + 80 ml hot water',
      hotStepsVi: [
        'Xé 1 gói ROAR Silver (18g) cho vào tách sứ dày giữ nhiệt.',
        'Rót 80 ml nước nóng (82–88°C) giúp tinh dầu trong bột Micro-Ground bung hương tối đa.',
        'Khuấy đều 15 giây, chờ 5 giây cho hương cà phê lan tỏa rồi thưởng thức.',
      ],
      hotStepsEn: [
        'Empty 1 ROAR Silver stick (18g) into a pre-warmed ceramic mug.',
        'Pour 80 ml of hot water (82–88°C) to bloom the natural oils in the Micro-Ground roasted coffee.',
        'Stir for 15 seconds, pause briefly to inhale the roast aroma, and enjoy.',
      ],
      icedRatioVi: '2 gói (36g) + 80 ml nước nóng + 120 g đá viên',
      icedRatioEn: '2 sticks (36g) + 80 ml hot water + 120 g ice cubes',
      icedStepsVi: [
        'Cho 2 gói ROAR Silver vào ly (hoặc 1 gói với 50 ml nước nếu muốn khẩu phần nhỏ).',
        'Rót 80 ml nước nóng (82–88°C), khuấy kỹ cho tan hoàn toàn.',
        'Thêm 120 g đá viên, khuấy đều để có ly cà phê sữa đá đậm gu, ít ngọt thanh lịch.',
      ],
      icedStepsEn: [
        'Add 2 Silver sticks into a glass (or 1 stick with 50 ml water for a lighter serve).',
        'Dissolve thoroughly in 80 ml hot water (82–88°C).',
        'Pour over 120 g ice cubes for a crisp, coffee-forward iced cup with restrained sweetness.',
      ],
      baristaTipVi:
        'Vì có 2% bột cà phê rang xay siêu mịn, hãy rót 20 ml nước nóng trước khuấy sệt tạo crema mỏng, rồi mới rót nốt 60 ml nước còn lại để ly Silver thơm dày như pha máy!',
      baristaTipEn:
        'Because Silver contains 2% real micro-ground roast, stir the powder with 20 ml hot water first into a silky paste to build light crema before adding the remaining 60 ml.',
    },
    specs: [
      { labelVi: 'Quy cách đóng gói', labelEn: 'Packaging Format', valueVi: 'Hộp ngang ép bạc · 10 gói × 18g (180g) / 20 gói × 18g (360g)', valueEn: 'Silver-foil horizontal box · 10×18g (180g) / 20×18g (360g)' },
      { labelVi: 'Công nghệ chế biến', labelEn: 'Process Technology', valueVi: 'Hòa tan Sấy phun + Nghiền vi mịn Micro-Ground', valueEn: 'Spray-Dried Soluble + Micro-Ground Roast' },
      { labelVi: 'Hàm lượng cà phê', labelEn: 'Coffee Solids', valueVi: '15% (13% Hòa tan + 2% Rang xay vi mịn)', valueEn: '15% (13% Soluble + 2% Micro-Ground)' },
      { labelVi: 'Nguồn gốc hạt', labelEn: 'Bean Origin', valueVi: 'Robusta Đắk Lắk & Arabica Cầu Đất (Lâm Đồng)', valueEn: 'Dak Lak Robusta & Cau Dat Arabica (Lam Dong)' },
      { labelVi: 'Độ ẩm tiêu chuẩn', labelEn: 'Moisture Standard', valueVi: '≤ 4,0%', valueEn: '≤ 4.0%' },
      { labelVi: 'Hạn sử dụng', labelEn: 'Shelf Life', valueVi: '24 tháng kể từ ngày sản xuất', valueEn: '24 months from manufacture date' },
      { labelVi: 'Mức độ ngọt', labelEn: 'Sweetness Level', valueVi: 'Ít ngọt hơn ~15% so với 3in1 tiêu chuẩn', valueEn: '~15% less sweet than standard 3in1' },
      { labelVi: 'Tiêu chuẩn chất lượng', labelEn: 'Quality Standard', valueVi: 'ROAR COFFEE® · VSATTP, ISO 22000 & HACCP', valueEn: 'ROAR COFFEE® · Food Safety, ISO 22000 & HACCP' },
    ],
    storageVi:
      'Bảo quản hộp ở nơi khô ráo, thoáng mát (< 30°C), tránh ánh nắng trực tiếp và độ ẩm cao. Pha ngay sau khi xé gói stick màng nhôm.',
    storageEn:
      'Keep the box in a cool, dry cabinet (< 30°C) away from sunlight and moisture. Brew immediately after opening each aluminum stick.',
    qualityCommitmentsVi: INSTANT_COMMON_QUALITY_VI,
    qualityCommitmentsEn: INSTANT_COMMON_QUALITY_EN,
    idealForVi: ['Người chuộng gu đậm ít ngọt', 'Bàn làm việc & phòng họp doanh nghiệp', 'Đi công tác cần vị gần như cà phê phin', 'Quà tặng đồng nghiệp tinh gọn'],
    idealForEn: ['Low-sweetness coffee lovers', 'Executive desks & boardrooms', 'Frequent travelers craving Phin depth', 'Refined colleague gifts'],
    faqs: INSTANT_COMMON_FAQS,
  },

  'instant-gold-collection': {
    slug: 'instant-gold-collection',
    categoryLabelVi: 'Bộ Sưu Tập Hòa Tan Thượng Hạng · Dòng GOLD (Freeze-Dried Reserve)',
    categoryLabelEn: 'Flagship Luxury Instant · GOLD Collection (Freeze-Dried Reserve)',
    storyTitleVi: 'Công nghệ Sấy Thăng Hoa (Freeze-Dried) ở -40°C — đỉnh cao hương vị hòa tan chuẩn Specialty & Quà Tặng',
    storyTitleEn: '-40°C Freeze-Dried craftsmanship — flagship instant reserve for connoisseurs & corporate gifting',
    storyParagraphsVi: [
      'ROAR COFFEE Hòa Tan — Bộ Sưu Tập GOLD là tuyệt tác cao cấp nhất trong dòng cà phê hòa tan ROAR, được chế tác từ tuyển chọn hạt Arabica Cầu Đất chín mọng phối cùng Robusta S18 Honey Đắk Lắk và ứng dụng công nghệ sấy thăng hoa lạnh sâu (Freeze-Dried -40°C).',
      'Khác với sấy nhiệt truyền thống dễ làm thất thoát hương tinh dầu tự nhiên, phương pháp sấy thăng hoa giữ lại tới hơn 90% tầng hương hoa quả, sô-cô-la đen và caramel ấm áp nguyên bản của hạt rang. Đóng gói trong hộp ngang xanh rừng ép kim vàng Champagne Gold sang trọng, từng gói 20g đầy đặn mang lại trải nghiệm thưởng thức đẳng cấp cho doanh nhân, phòng khách sạn 5 sao và quà tặng đối tác.',
    ],
    storyParagraphsEn: [
      'ROAR COFFEE Instant — GOLD Collection is our flagship soluble reserve, crafted from ripe highland Cau Dat Arabica paired with Dak Lak S18 Honey Robusta using deep-cold Freeze-Drying (-40°C).',
      'Unlike high-heat drying that flashes off delicate aromatics, freeze-drying locks in over 90% of the bean’s native dark-chocolate, roasted-almond, and subtle honeyed notes. Presented in our forest-green box finished with Champagne Gold metallic accents, each generous 20g stick delivers luxury-grade depth for executive rituals, boutique hospitality, and corporate gifts.',
    ],
    highlights: [
      {
        titleVi: 'Công nghệ Sấy Thăng Hoa -40°C (Freeze-Dried)',
        titleEn: '-40°C Freeze-Dried aroma preservation',
        descVi: 'Thăng hoa nước trong môi trường chân không lạnh sâu giúp bảo toàn trọn vẹn tinh dầu thơm của Arabica Cầu Đất.',
        descEn: 'Vacuum sublimation at -40°C preserves delicate Cau Dat Arabica volatile oils without heat scorching.',
      },
      {
        titleVi: '16,5% hàm lượng cà phê thượng hạng · Gói lớn 20g',
        titleEn: '16.5% reserve coffee solids · Generous 20g stick',
        descVi: 'Định lượng 20g mỗi gói cho body sánh dày, hương sâu và hậu ngọt dài — chỉ cần 1 gói đã đủ tròn vị.',
        descEn: 'Full 20g stick weight creates velvety body, deep aroma, and long sweet finish from a single sachet.',
      },
      {
        titleVi: 'Hộp ngang ép kim Champagne Gold đẳng cấp',
        titleEn: 'Champagne Gold metallic gift presentation',
        descVi: 'Thiết kế sang trọng chuẩn quà tặng doanh nghiệp, phòng VIP khách sạn và đối tác cao cấp.',
        descEn: 'Elevated forest-green and champagne-gold packaging ready for executive gifting and luxury rooms.',
      },
      {
        titleVi: 'Phối kem sữa thượng hạng & hậu vị Sô-cô-la',
        titleEn: 'Silky milk-cream harmony & dark cocoa finish',
        descVi: 'Vị đắng thanh tao cân bằng cùng độ béo mượt tinh tế, không gắt đường, hậu vị sâu lắng.',
        descEn: 'Refined bittersweet balance with velvety creaminess and zero cloying aftertaste.',
      },
    ],
    sensoryAxes: [
      { labelVi: 'Độ đậm cà phê', labelEn: 'Coffee Intensity', score: 4.5, noteVi: 'Đậm sâu, dày body chuẩn thượng hạng', noteEn: 'Deep, full-bodied reserve profile' },
      { labelVi: 'Hương thơm', labelEn: 'Aroma', score: 5.0, noteVi: 'Thơm phức hợp Arabica · Cacao · Mật ong', noteEn: 'Complex Arabica · Cocoa · Honey' },
      { labelVi: 'Độ béo kem sữa', labelEn: 'Creaminess', score: 4.0, noteVi: 'Béo mịn thanh lịch, sánh nhẹ', noteEn: 'Silky, refined creaminess' },
      { labelVi: 'Độ ngọt', labelEn: 'Sweetness', score: 3.0, noteVi: 'Ngọt thanh dịu, tôn vị cà phê', noteEn: 'Subtle sweetness highlighting coffee' },
      { labelVi: 'Hậu vị', labelEn: 'Aftertaste', score: 5.0, noteVi: 'Hậu ngọt sâu, lưu hương lâu', noteEn: 'Long, resonant dark-cocoa finish' },
    ],
    extractionTechVi: 'Sấy thăng hoa lạnh sâu -40°C (Freeze-Dried Reserve) kết hợp chiết xuất Arabica & Robusta S18',
    extractionTechEn: '-40°C Deep Freeze-Dried Reserve (Cau Dat Arabica & S18 Honey Robusta)',
    coffeeContentVi: '16,5% tinh chất cà phê sấy thăng hoa thượng hạng (Arabica Cầu Đất & Robusta S18 Honey)',
    coffeeContentEn: '16.5% freeze-dried reserve coffee (Cau Dat Arabica & S18 Honey Robusta)',
    ingredientsVi:
      'Đường tinh luyện thanh nhẹ, bột kem sữa cao cấp (sirô glucoza, dầu thực vật chọn lọc, sữa bột tách béo, đạm sữa — Sodium Caseinate, chất ổn định 340ii, chất nhũ hóa 471), tinh chất cà phê sấy thăng hoa nguyên chất (16,5% từ Arabica Cầu Đất & Robusta S18 Đắk Lắk), muối khoáng tự nhiên, hương cà phê tự nhiên trích ly từ hạt rang.',
    ingredientsEn:
      'Fine cane sugar, premium milk creamer (glucose syrup, selected vegetable oil, skimmed milk powder, milk protein — sodium caseinate, stabilizer E340ii, emulsifier E471), pure freeze-dried instant coffee (16.5% Cau Dat Arabica & Dak Lak S18 Robusta), natural mineral salt, bean-derived natural coffee aroma.',
    allergenVi: 'Sản phẩm có chứa sữa bột tách béo và đạm sữa (Sodium Caseinate).',
    allergenEn: 'Contains skimmed milk powder and milk protein (Sodium Caseinate).',
    nutrition: {
      servingSizeVi: '1 gói (20g)',
      servingSizeEn: '1 stick (20g)',
      energyKcal: '84 kcal',
      caffeineMg: '~75 – 85 mg',
      rows: [
        { labelVi: 'Năng lượng', labelEn: 'Energy', value: '84 kcal (351 kJ)' },
        { labelVi: 'Chất đạm', labelEn: 'Protein', value: '0,8 g' },
        { labelVi: 'Carbohydrate tổng', labelEn: 'Total Carbohydrate', value: '14,2 g' },
        { labelVi: 'Đường tổng số', labelEn: 'Total Sugars', value: '8,6 g', subItem: true },
        { labelVi: 'Chất béo tổng', labelEn: 'Total Fat', value: '2,5 g' },
        { labelVi: 'Chất béo bão hòa', labelEn: 'Saturated Fat', value: '1,9 g', subItem: true },
        { labelVi: 'Natri (Sodium)', labelEn: 'Sodium', value: '42 mg' },
        { labelVi: 'Caffeine tự nhiên (ước tính)', labelEn: 'Est. Natural Caffeine', value: '~80 mg' },
      ],
      disclaimerVi: 'Giá trị dinh dưỡng tham khảo trên 1 gói 20g dòng ROAR Gold Collection.',
      disclaimerEn: 'Typical reference nutritional values per 20g ROAR Gold Collection stick.',
    },
    brewingGuide: {
      waterTempVi: '80 – 85°C (Khuyến nghị nước lọc tinh khiết)',
      waterTempEn: '80 – 85°C (Filtered water recommended)',
      hotRatioVi: '1 gói (20g) + 90 ml nước nóng',
      hotRatioEn: '1 stick (20g) + 90 ml hot water',
      hotStepsVi: [
        'Đổ 1 gói ROAR Gold (20g) vào tách sứ đã tráng ấm.',
        'Rót chậm 90 ml nước nóng 80–85°C để tinh thể cà phê sấy thăng hoa tan mịn và giải phóng tầng hương Arabica tự nhiên.',
        'Khuấy nhẹ 10 giây và thưởng thức chậm rãi như một ly specialty buổi sáng.',
      ],
      hotStepsEn: [
        'Pour 1 ROAR Gold stick (20g) into a warmed porcelain cup.',
        'Slowly add 90 ml of 80–85°C filtered water so the freeze-dried crystals release their full Arabica bouquet.',
        'Stir gently for 10 seconds and savor slowly.',
      ],
      icedRatioVi: '1 gói (20g) + 50 ml nước nóng + 100 g đá (hoặc 2 gói + 90 ml nước)',
      icedRatioEn: '1 stick (20g) + 50 ml hot water + 100 g ice (or 2 sticks + 90 ml water)',
      icedStepsVi: [
        'Hòa tan 1 gói 20g với 50 ml nước nóng 80–85°C (dùng 2 gói với 90 ml nước nếu muốn ly lớn thật đậm).',
        'Khuấy tan hoàn toàn để tạo nền cà phê sánh đậm màu hổ phách.',
        'Thêm 100–120 g đá viên sạch và thưởng thức.',
      ],
      icedStepsEn: [
        'Dissolve 1 generous 20g stick in 50 ml hot water (80–85°C), or 2 sticks in 90 ml for a tall bold glass.',
        'Stir completely into a rich amber concentrate.',
        'Pour over 100–120 g crystal ice cubes and enjoy.',
      ],
      baristaTipVi:
        'Pha 1 gói ROAR Gold với 45 ml nước nóng 82°C rồi rót lên 100 ml sữa yến mạch hoặc sữa tươi thanh trùng đánh bọt ấm — bạn sẽ có ngay ly Gold Reserve Latte chuẩn quán 5 sao trong chưa đầy 1 phút.',
      baristaTipEn:
        'Dissolve 1 ROAR Gold stick in 45 ml of 82°C water and pour over 100 ml steamed fresh or oat milk for a 5-star Gold Reserve Latte in under a minute.',
    },
    specs: [
      { labelVi: 'Quy cách đóng gói', labelEn: 'Packaging Format', valueVi: 'Hộp ngang ép vàng Gold · 10 gói × 20g (200g) / 20 gói × 20g (400g)', valueEn: 'Champagne Gold horizontal box · 10×20g (200g) / 20×20g (400g)' },
      { labelVi: 'Công nghệ chế biến', labelEn: 'Process Technology', valueVi: 'Sấy Thăng Hoa Lạnh Sâu -40°C (Freeze-Dried Reserve)', valueEn: '-40°C Deep Freeze-Dried Reserve' },
      { labelVi: 'Hàm lượng cà phê', labelEn: 'Coffee Solids', valueVi: '16,5% cà phê sấy thăng hoa thượng hạng', valueEn: '16.5% pure freeze-dried reserve coffee' },
      { labelVi: 'Nguồn gốc hạt', labelEn: 'Bean Origin', valueVi: 'Arabica Cầu Đất (1.500m) & Robusta S18 Honey Đắk Lắk', valueEn: 'Cau Dat Arabica (1,500m) & Dak Lak S18 Honey Robusta' },
      { labelVi: 'Độ ẩm tiêu chuẩn', labelEn: 'Moisture Standard', valueVi: '≤ 3,5%', valueEn: '≤ 3.5%' },
      { labelVi: 'Hạn sử dụng', labelEn: 'Shelf Life', valueVi: '24 tháng kể từ ngày sản xuất', valueEn: '24 months from manufacture date' },
      { labelVi: 'Hương vị nổi bật', labelEn: 'Flavor Profile', valueVi: 'Hương hoa quả nhẹ · Sô-cô-la đen · Mật ong hậu ngọt', valueEn: 'Floral lift · Dark chocolate · Honeyed finish' },
      { labelVi: 'Tiêu chuẩn chất lượng', labelEn: 'Quality Standard', valueVi: 'ROAR COFFEE® · VSATTP, ISO 22000 & HACCP', valueEn: 'ROAR COFFEE® · Food Safety, ISO 22000 & HACCP' },
    ],
    storageVi:
      'Bảo quản nơi khô ráo, thoáng mát (< 28°C), tránh ánh nắng trực tiếp. Tinh thể sấy thăng hoa rất giàu hương thơm tự nhiên, nên sử dụng ngay sau khi xé gói stick.',
    storageEn:
      'Store in a cool, dry place (< 28°C) away from direct sunlight. Freeze-dried crystals are rich in delicate aromatics — brew immediately upon opening each stick.',
    qualityCommitmentsVi: INSTANT_COMMON_QUALITY_VI,
    qualityCommitmentsEn: INSTANT_COMMON_QUALITY_EN,
    idealForVi: ['Quà tặng đối tác & doanh nhân', 'Phòng VIP & khách sạn 4–5 sao', 'Người sành cà phê cần sự tiện lợi cao cấp', 'Thưởng thức chuẩn Specialty không cần máy'],
    idealForEn: ['Executive & client gifting', '4–5 star hospitality rooms', 'Discerning instant coffee drinkers', 'Equipment-free reserve coffee'],
    faqs: INSTANT_COMMON_FAQS,
  },
};

const ALL_STATIC_DOSSIERS: Record<string, ProductRichDossier> = {
  ...PRODUCT_RICH_DOSSIERS,
  ...DRIP_BAG_DOSSIERS,
  ...ROASTED_COLLECTION_DOSSIERS,
  ...ROASTED_500G_DOSSIERS,
  ...ROASTED_BEANS_DOSSIERS,
  ...PEPPER_DOSSIERS,
  ...NUTS_SNACKS_CACAO_DOSSIERS,
};

/**
 * Resolves the built-in default dossier for any catalog product (all 87+ SKUs + safe fallbacks for admin-created products).
 */
export function getDefaultProductRichDossier(product: Product | null | undefined): ProductRichDossier | null {
  if (!product) return null;

  if (ALL_STATIC_DOSSIERS[product.slug]) {
    return ALL_STATIC_DOSSIERS[product.slug];
  }

  // Gift vouchers (note: stored under category 'roasted' in DB, matched by slug/sku prefix)
  if (product.slug.startsWith('gift-voucher') || (product.sku && product.sku.toUpperCase().startsWith('RC-GIFT'))) {
    return buildGiftVoucherDossier(product);
  }

  // ROAR Branded Merchandise (stored under category 'roasted' with sub_category 'Quà Tặng Merchandise')
  if (isMerchandiseProduct(product)) {
    return buildMerchandiseDossier(product);
  }

  // Green Coffee 27-SKU Matrix
  if (product.category === 'green_bean' || product.slug.startsWith('green-')) {
    return buildGreenBeanDossier(product);
  }

  // Safe category fallbacks for newly created Admin CMS products
  const fallbackByCategory: Record<string, ProductRichDossier> = {
    instant: PRODUCT_RICH_DOSSIERS['ca-phe-hoa-tan-3in1-hop-10-goi'],
    drip_bag: DRIP_BAG_DOSSIERS['phin-giay-gu-viet'],
    roasted: ROASTED_COLLECTION_DOSSIERS['robusta-house-blend'],
    roasted_beans: ROASTED_BEANS_DOSSIERS['roasted-beans-robusta-s18'],
    pepper: PEPPER_DOSSIERS['tieu-den-xay-45g'],
    nuts_snacks_cacao: NUTS_SNACKS_CACAO_DOSSIERS['dieu-rang-muoi-vo-lua'],
  };

  const base = fallbackByCategory[product.category] || ROASTED_COLLECTION_DOSSIERS['robusta-house-blend'];
  return {
    ...base,
    slug: product.slug,
    storyTitleVi: product.subtitle_vi || product.name_vi || base.storyTitleVi,
    storyTitleEn: product.subtitle_en || product.name_en || base.storyTitleEn,
    storyParagraphsVi: product.description_vi ? [product.description_vi] : base.storyParagraphsVi,
    storyParagraphsEn: product.description_en ? [product.description_en] : base.storyParagraphsEn,
  };
}

/**
 * Parses an Admin CMS custom `rich_dossier_json` string (if present) and merges it over the built-in default dossier.
 */
export function parseCustomDossierOverride(
  rawJson: string | null | undefined,
  fallback: ProductRichDossier | null,
): ProductRichDossier | null {
  if (!rawJson || !rawJson.trim()) return fallback;
  try {
    const parsed = JSON.parse(rawJson) as Partial<ProductRichDossier> | null;
    if (!parsed || typeof parsed !== 'object') return fallback;
    if (!fallback) return parsed as ProductRichDossier;

    return {
      ...fallback,
      ...parsed,
      nutrition: {
        ...fallback.nutrition,
        ...(parsed.nutrition || {}),
        rows: Array.isArray(parsed.nutrition?.rows) ? parsed.nutrition.rows : fallback.nutrition.rows,
      },
      brewingGuide: {
        ...fallback.brewingGuide,
        ...(parsed.brewingGuide || {}),
        hotStepsVi: Array.isArray(parsed.brewingGuide?.hotStepsVi) ? parsed.brewingGuide.hotStepsVi : fallback.brewingGuide.hotStepsVi,
        hotStepsEn: Array.isArray(parsed.brewingGuide?.hotStepsEn) ? parsed.brewingGuide.hotStepsEn : fallback.brewingGuide.hotStepsEn,
        icedStepsVi: Array.isArray(parsed.brewingGuide?.icedStepsVi) ? parsed.brewingGuide.icedStepsVi : fallback.brewingGuide.icedStepsVi,
        icedStepsEn: Array.isArray(parsed.brewingGuide?.icedStepsEn) ? parsed.brewingGuide.icedStepsEn : fallback.brewingGuide.icedStepsEn,
      },
      highlights: Array.isArray(parsed.highlights) ? parsed.highlights : fallback.highlights,
      sensoryAxes: Array.isArray(parsed.sensoryAxes) ? parsed.sensoryAxes : fallback.sensoryAxes,
      specs: Array.isArray(parsed.specs) ? parsed.specs : fallback.specs,
      faqs: Array.isArray(parsed.faqs) ? parsed.faqs : fallback.faqs,
      storyParagraphsVi: Array.isArray(parsed.storyParagraphsVi) ? parsed.storyParagraphsVi : fallback.storyParagraphsVi,
      storyParagraphsEn: Array.isArray(parsed.storyParagraphsEn) ? parsed.storyParagraphsEn : fallback.storyParagraphsEn,
      qualityCommitmentsVi: Array.isArray(parsed.qualityCommitmentsVi) ? parsed.qualityCommitmentsVi : fallback.qualityCommitmentsVi,
      qualityCommitmentsEn: Array.isArray(parsed.qualityCommitmentsEn) ? parsed.qualityCommitmentsEn : fallback.qualityCommitmentsEn,
      idealForVi: Array.isArray(parsed.idealForVi) ? parsed.idealForVi : fallback.idealForVi,
      idealForEn: Array.isArray(parsed.idealForEn) ? parsed.idealForEn : fallback.idealForEn,
      labels: parsed.labels ? { ...(fallback.labels || {}), ...parsed.labels } : fallback.labels,
    };
  } catch {
    return fallback;
  }
}

export function getProductRichDossier(product: Product | null | undefined): ProductRichDossier | null {
  if (!product) return null;
  const base = getDefaultProductRichDossier(product);
  const customRaw = (product as Product & { rich_dossier_json?: string | null }).rich_dossier_json;
  return parseCustomDossierOverride(customRaw, base);
}

