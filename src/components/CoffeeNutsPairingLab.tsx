import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Coffee,
  Flame,
  Nut,
  RefreshCw,
  ScanBarcode,
  Share2,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { copyShareText } from '../lib/socialShare';
import { MediaImage } from './MediaImage';
import { gameSound } from './games/RoarGamesSound';

type CoffeeStyleId = 'phin' | 'espresso' | 'pourover' | 'coldbrew' | 'drip' | 'instant';
type OccasionId = 'morning_focus' | 'afternoon_boost' | 'clean_gym' | 'gifting' | 'late_deadline';

interface StyleSpec {
  id: CoffeeStyleId;
  vi: string;
  en: string;
  subVi: string;
  subEn: string;
  categories: string[];
  keywords: string[];
  caffeineMg: number;
  focusHours: string;
}

interface OccasionSpec {
  id: OccasionId;
  vi: string;
  en: string;
  nutKeywords: string[];
  kcal: number;
  proteinG: number;
  rationaleVi: string;
  rationaleEn: string;
}

const COFFEE_STYLES: StyleSpec[] = [
  {
    id: 'phin',
    vi: 'Phin Truyền Thống',
    en: 'Vietnamese Phin',
    subVi: 'Đậm sâu · Sô-cô-la đen',
    subEn: 'Bold · Dark Chocolate',
    categories: ['roasted', 'roasted_beans'],
    keywords: ['robusta', 'đậm', 'bold', 'phin', 'culi', 'sói', 'rồng'],
    caffeineMg: 165,
    focusHours: '4.5h',
  },
  {
    id: 'espresso',
    vi: 'Espresso & Latte',
    en: 'Espresso & Latte',
    subVi: 'Crema dày · Cacao bơ',
    subEn: 'Thick Crema · Butter Cacao',
    categories: ['roasted_beans', 'roasted'],
    keywords: ['espresso', 'gold', 'blend', 'hổ', 'báo', 'rồng'],
    caffeineMg: 130,
    focusHours: '3.5h',
  },
  {
    id: 'pourover',
    vi: 'Pour-Over V60',
    en: 'Pour-Over V60',
    subVi: 'Hương hoa · Chua thanh',
    subEn: 'Floral · Crisp Acidity',
    categories: ['roasted_beans', 'roasted'],
    keywords: ['arabica', 'cầu đất', 'cau-dat', 'cú mèo', 'signature', 'reserve'],
    caffeineMg: 105,
    focusHours: '3.5h',
  },
  {
    id: 'coldbrew',
    vi: 'Cold Brew 16h',
    en: '16h Cold Brew',
    subVi: 'Êm mát · Ngọt hậu trái cây',
    subEn: 'Silky · Sweet Fruit Finish',
    categories: ['roasted_beans', 'roasted'],
    keywords: ['arabica', 'honey', 'hươu', 'sơn la', 'reserve'],
    caffeineMg: 145,
    focusHours: '5.0h',
  },
  {
    id: 'drip',
    vi: 'Phin Giấy Drip Bag',
    en: 'Drip Bag',
    subVi: 'Tiện lợi 2 phút · Nguyên chất',
    subEn: '2-Min Pour · Pure Roast',
    categories: ['drip_bag'],
    keywords: ['phin giấy', 'drip', 'túi lọc'],
    caffeineMg: 95,
    focusHours: '3.0h',
  },
  {
    id: 'instant',
    vi: 'Cà Phê Hòa Tan',
    en: 'Specialty Instant',
    subVi: 'Pha nhanh 15 giây · Văn phòng',
    subEn: '15s Brew · Office Ready',
    categories: ['instant'],
    keywords: ['hòa tan', 'instant', '3in1', 'sấy lạnh'],
    caffeineMg: 90,
    focusHours: '2.5h',
  },
];

const OCCASIONS: OccasionSpec[] = [
  {
    id: 'morning_focus',
    vi: 'Sáng Tập Trung Cao Độ',
    en: 'Deep Morning Focus',
    nutKeywords: ['mắc ca', 'macadamia', 'óc chó', 'hạnh nhân', 'điều', 'cashew'],
    kcal: 185,
    proteinG: 6.8,
    rationaleVi: 'Chất béo tốt Omega-3/9 từ hạt rang mộc giúp làm chậm hấp thu caffeine, tạo sóng năng lượng êm bền 4–5 giờ không run tay.',
    rationaleEn: 'Healthy Omega-3/9 fats from slow-roasted nuts smooth out caffeine release for 4–5 hours of jitter-free focus.',
  },
  {
    id: 'afternoon_boost',
    vi: 'Chiều Chống Đói & Tỉnh Táo',
    en: 'Afternoon Recharge',
    nutKeywords: ['cacao', 'sô-cô-la', 'chocolate', 'granola', 'rong biển', 'bánh', 'điều'],
    kcal: 210,
    proteinG: 7.4,
    rationaleVi: 'Theobromine trong cacao nguyên chất Tây Nguyên cộng hưởng cùng caffeine giúp đánh tan cơn buồn ngủ 15h mà không cần đường tinh luyện.',
    rationaleEn: 'Natural theobromine from Highland cacao pairs with coffee caffeine to crush the 3 PM slump without refined sugar crashes.',
  },
  {
    id: 'clean_gym',
    vi: 'Eat Clean · Trước Tập Gym',
    en: 'Eat Clean · Pre-Workout',
    nutKeywords: ['hạnh nhân', 'almond', 'bí xanh', 'hạt điều', 'granola', 'không đường', 'mộc', 'nguyên vị'],
    kcal: 160,
    proteinG: 8.5,
    rationaleVi: 'Bổ sung đạm thực vật sạch cùng chất xơ tự nhiên, giữ đường huyết ổn định và đốt mỡ tốt hơn khi kết hợp cà phê đen không đường.',
    rationaleEn: 'Clean plant protein and fiber keep blood sugar steady while black coffee supports metabolic energy during training.',
  },
  {
    id: 'gifting',
    vi: 'Tiếp Khách & Quà Biếu Sang',
    en: 'Hosting & Refined Gifting',
    nutKeywords: ['mắc ca', 'macadamia', 'điều vỏ lụa', 'cacao', 'hộp', 'set', 'tuyển chọn'],
    kcal: 195,
    proteinG: 6.2,
    rationaleVi: 'Hương vị bùi béo thanh tao của đặc sản Tây Nguyên nâng tầm hậu vị cà phê rang mới — chuẩn mực bàn trà tiếp khách doanh nhân.',
    rationaleEn: 'Buttery Central Highlands delicacy nuts elevate fresh-roasted coffee aromatics for memorable client hosting and gifting.',
  },
  {
    id: 'late_deadline',
    vi: 'Chạy Deadline Bền Bỉ',
    en: 'Late Deadline Sprint',
    nutKeywords: ['cacao', 'bơ', 'điều', 'hạnh nhân', 'óc chó', 'mix', 'thập cẩm'],
    kcal: 225,
    proteinG: 7.9,
    rationaleVi: 'Cặp đôi chống đói gọn bàn làm việc: vị bùi mặn dịu hoặc đắng nhẹ cacao cân bằng hoàn hảo độ đậm của Robusta/Espresso.',
    rationaleEn: 'Desk-friendly sustained fuel: savory roasted crunch or dark cacao balances bold Robusta & Espresso intensity.',
  },
];

interface PairingCombo {
  id: string;
  coffee: Product;
  snack: Product;
  matchScore: number;
  tagVi: string;
  tagEn: string;
  synergyVi: string;
  synergyEn: string;
  caffeineMg: number;
  kcal: number;
  proteinG: number;
  focusHours: string;
}

interface VietFoodPairingSpec {
  id: string;
  category: 'breakfast' | 'pastry';
  nameVi: string;
  nameEn: string;
  subVi: string;
  subEn: string;
  idealBrewVi: string;
  idealBrewEn: string;
  coffeeKeywords: string[];
  matchScore: number;
  fatCut: number;
  acidBalance: number;
  aftertasteLift: number;
  scienceVi: string;
  scienceEn: string;
  serveTipVi: string;
  serveTipEn: string;
}

const VIET_FOOD_PAIRINGS: VietFoodPairingSpec[] = [
  {
    id: 'banh-mi-pate',
    category: 'breakfast',
    nameVi: 'Bánh Mì Thịt Pate Sài Gòn',
    nameEn: 'Saigon Pork & Paté Bánh Mì',
    subVi: 'Đậm béo pate · Đồ chua · Vỏ giòn',
    subEn: 'Rich paté · Pickled crunch · Crusty',
    idealBrewVi: 'Phin Đậm Robusta / Culi Đá',
    idealBrewEn: 'Bold Iced Robusta / Culi Phin',
    coffeeKeywords: ['robusta', 'culi', 'phin', 'đậm', 'sói'],
    matchScore: 98,
    fatCut: 96,
    acidBalance: 88,
    aftertasteLift: 95,
    scienceVi: 'Độ đắng cacao sạch và body dày của Robusta rang vừa-đậm cắt ngọt lớp béo của pate bơ trứng, đồng thời làm nổi bật mùi rau mùi và tiêu xay.',
    scienceEn: 'Clean cacao bitterness and heavy Robusta body slice right through rich paté and mayo while amplifying cilantro and cracked pepper.',
    serveTipVi: 'Pha Phin 25g / 60ml nước cốt + đá già, giảm sữa đặc 20% để vị bánh mì không bị ngấy.',
    serveTipEn: 'Brew 25g phin concentrate over solid ice with 20% less condensed milk to keep the palate crisp.',
  },
  {
    id: 'xoi-man',
    category: 'breakfast',
    nameVi: 'Xôi Mặn Lạp Xưởng Hành Phi',
    nameEn: 'Savory Sticky Rice & Lap Cheong',
    subVi: 'Dẻo nếp · Mặn ngọt · Mỡ hành',
    subEn: 'Glutinous · Sweet-savory · Scallion oil',
    idealBrewVi: 'Cà Phê Sữa Đá / Blend Đậm Đà',
    idealBrewEn: 'Iced Milk Coffee / Classic Blend',
    coffeeKeywords: ['blend', 'sữa', 'robusta', 'hổ', 'truyền thống'],
    matchScore: 95,
    fatCut: 92,
    acidBalance: 86,
    aftertasteLift: 94,
    scienceVi: 'Nốt caramel cháy nhẹ của dòng Blend 70/30 bắt nhịp cực chuẩn với vị ngọt mặn của lạp xưởng nướng và hành phi giòn.',
    scienceEn: 'Toasted caramel notes in a 70/30 blend echo the glazed sweetness of lap cheong and fragrant fried shallots.',
    serveTipVi: 'Uống từng ngụm cà phê sữa đá lạnh sau 2–3 thìa xôi giúp làm sạch khoang miệng tức thì.',
    serveTipEn: 'Sip chilled milk coffee between spoonfuls to refresh the palate from rich glutinous rice.',
  },
  {
    id: 'pho-bun-bo',
    category: 'breakfast',
    nameVi: 'Phở Bò / Bún Bò Huế Sáng',
    nameEn: 'Beef Phở / Spicy Bún Bò Huế',
    subVi: 'Nước dùng hồi quế · Thảo mộc nóng',
    subEn: 'Star anise & cinnamon · Aromatic broth',
    idealBrewVi: 'Cold Brew 16h / Pour-Over Cầu Đất',
    idealBrewEn: '16h Cold Brew / Cầu Đất Pour-Over',
    coffeeKeywords: ['arabica', 'cầu đất', 'cold', 'honey', 'cú mèo'],
    matchScore: 94,
    fatCut: 89,
    acidBalance: 96,
    aftertasteLift: 93,
    scienceVi: 'Sau tô nước dùng nóng đậm gia vị hồi quế sả ớt, một ly Arabica Cầu Đất ủ lạnh chua thanh cam quýt sẽ hạ nhiệt và mở hậu vị sạch mượt.',
    scienceEn: 'After warm spiced broth, chilled Cầu Đất Arabica with bright citrus acidity cools the palate and leaves a clean floral finish.',
    serveTipVi: 'Uống cách bữa phở 10 phút, ưu tiên Cold Brew không đường hoặc thêm lát cam vàng.',
    serveTipEn: 'Enjoy 10 minutes after finishing broth, neat over large ice or with an orange peel twist.',
  },
  {
    id: 'croissant-bo',
    category: 'pastry',
    nameVi: 'Croissant Bơ Pháp Nướng Giòn',
    nameEn: 'Flaky French Butter Croissant',
    subVi: 'Ngàn lớp bơ lạt · Thơm vỏ nướng',
    subEn: 'Cultured butter layers · Toasty crust',
    idealBrewVi: 'Espresso / Flat White Arabica Blend',
    idealBrewEn: 'Espresso / Flat White Arabica Blend',
    coffeeKeywords: ['espresso', 'gold', 'arabica', 'báo', 'rồng'],
    matchScore: 98,
    fatCut: 95,
    acidBalance: 94,
    aftertasteLift: 97,
    scienceVi: 'Crema Espresso giàu dầu thơm hòa quyện trực tiếp với bơ sữa lên men tạo cảm giác tan chảy hạt phỉ — cặp đôi kinh điển chuẩn châu Âu.',
    scienceEn: 'Aromatic espresso crema emulsifies with cultured French butter to unlock roasted hazelnut richness.',
    serveTipVi: 'Hâm nóng croissant 170°C trong 2 phút, dùng kèm Flat White sữa 60°C microfoam mịn.',
    serveTipEn: 'Warm croissant at 170°C for 2 mins alongside a 60°C velvety Flat White.',
  },
  {
    id: 'tiramisu',
    category: 'pastry',
    nameVi: 'Tiramisu Mascarpone Cacao',
    nameEn: 'Classic Mascarpone Tiramisu',
    subVi: 'Kem phô mai béo · Bột cacao đắng',
    subEn: 'Velvety mascarpone · Dusting cocoa',
    idealBrewVi: 'Ristretto / Phin Đen Không Đường',
    idealBrewEn: 'Ristretto / Unsweetened Black Phin',
    coffeeKeywords: ['espresso', 'robusta', 'đậm', 'rồng', 'signature'],
    matchScore: 96,
    fatCut: 97,
    acidBalance: 90,
    aftertasteLift: 96,
    scienceVi: 'Hậu vị đen sâu không đường cắt lớp béo ngậy của mascarpone, đồng thời cộng hưởng nốt cacao Tây Nguyên kéo dài vị ngọt tinh tế.',
    scienceEn: 'Unsweetened dark intensity balances creamy mascarpone while echoing Highland cocoa notes.',
    serveTipVi: 'Tránh dùng chung cà phê quá ngọt; chọn Espresso nguyên bản hoặc Americano nóng.',
    serveTipEn: 'Skip sweet lattes here—pair with straight espresso or hot black Americano.',
  },
  {
    id: 'banh-flan',
    category: 'pastry',
    nameVi: 'Bánh Flan Caramel Sữa Trứng',
    nameEn: 'Vietnamese Caramel Crème Flan',
    subVi: 'Mềm mịn trứng sữa · Caramel đắng nhẹ',
    subEn: 'Silky egg custard · Burnt caramel',
    idealBrewVi: 'Phin Đen Đá Rưới Trực Tiếp',
    idealBrewEn: 'Iced Black Phin Pour-Over Flan',
    coffeeKeywords: ['phin', 'robusta', 'culi', 'sói', 'blend'],
    matchScore: 96,
    fatCut: 91,
    acidBalance: 92,
    aftertasteLift: 98,
    scienceVi: 'Đường thắng caramel và nước cốt cà phê Phin đen chia sẻ cùng nhóm hợp chất Maillard rang thơm — rưới trực tiếp 15ml cốt lên mặt bánh là đỉnh cao Sài Gòn.',
    scienceEn: 'Burnt caramel and dark phin concentrate share roasted Maillard aromatics—drizzling 15ml over custard is a Saigon icon.',
    serveTipVi: 'Rưới 1 thìa cà phê cốt Phin ROAR + đá bào nhuyễn trực tiếp lên đĩa bánh flan lạnh.',
    serveTipEn: 'Spoon 15ml fresh ROAR phin extract and crushed ice directly over chilled flan.',
  },
  {
    id: 'banh-mi-bo-toi',
    category: 'pastry',
    nameVi: 'Bánh Mì Bơ Tỏi Phô Mai',
    nameEn: 'Korean Cream Cheese Garlic Bread',
    subVi: 'Phô mai béo ngậy · Tỏi bơ thơm nồng',
    subEn: 'Sweet cream cheese · Savory garlic butter',
    idealBrewVi: 'Iced Americano / V60 Chua Thanh',
    idealBrewEn: 'Iced Americano / Crisp V60 Filter',
    coffeeKeywords: ['arabica', 'cầu đất', 'espresso', 'cú mèo', 'reserve'],
    matchScore: 93,
    fatCut: 95,
    acidBalance: 94,
    aftertasteLift: 90,
    scienceVi: 'Độ chua sáng tự nhiên của Arabica rang vừa giải phóng vị ngấy của cream cheese và khử mùi tỏi bơ cực nhanh sau mỗi miếng.',
    scienceEn: 'Bright natural acidity in medium-roast Arabica lifts heavy cream cheese and cleanses savory garlic aromatics fast.',
    serveTipVi: 'Dùng Iced Americano tỷ lệ 1:5 nhiều đá, không siro để giữ độ thanh sắc nét.',
    serveTipEn: 'Serve as a crisp 1:5 Iced Americano with zero syrup for maximum palate lift.',
  },
  {
    id: 'yogurt-granola',
    category: 'breakfast',
    nameVi: 'Yến Mạch Sữa Chua & Trái Cây',
    nameEn: 'Greek Yogurt Oat & Berry Bowl',
    subVi: 'Thanh nhẹ Eat-Clean · Chua dịu trái cây',
    subEn: 'Eat-Clean light · Bright berry tang',
    idealBrewVi: 'Pour-Over V60 / Cold Brew Trái Cây',
    idealBrewEn: 'V60 Floral Pour-Over / Fruity Cold Brew',
    coffeeKeywords: ['arabica', 'honey', 'sơn la', 'hươu', 'reserve'],
    matchScore: 97,
    fatCut: 86,
    acidBalance: 98,
    aftertasteLift: 95,
    scienceVi: 'Arabica chế biến Honey/Washed giữ trọn hương hoa trắng và quả mọng đỏ, nâng tầm vị sữa chua thanh mà không làm át độ tươi của trái cây.',
    scienceEn: 'Honey/Washed Arabica mirrors berry and floral notes in yogurt bowls without overpowering fresh fruit.',
    serveTipVi: 'Pha V60 15g : 240ml ở 91°C hoặc Cold Brew tỷ lệ 1:12 uống sáng sớm chuẩn Eat-Clean.',
    serveTipEn: 'Brew 15g:240ml V60 at 91°C or 1:12 Cold Brew for an energized Eat-Clean breakfast.',
  },
];

function getEffectiveVnd(p: Product): number {
  const firstVar = Array.isArray(p.variants) && p.variants.length > 0 ? p.variants[0] : null;
  return Number(firstVar?.priceVnd || p.price_vnd || 0);
}

function getEffectiveUsd(p: Product): number {
  const firstVar = Array.isArray(p.variants) && p.variants.length > 0 ? p.variants[0] : null;
  return Number(firstVar?.priceUsd || p.price_usd || 0);
}

function getProductBarcode(p: Product): string {
  const firstVar = Array.isArray(p.variants) && p.variants.length > 0 ? p.variants[0] : null;
  return firstVar?.barcode || p.barcode || '';
}

function scoreProduct(p: Product, keywords: string[], preferredCats?: string[]): number {
  const hay = `${p.name_vi} ${p.name_en} ${p.slug} ${p.tasting_notes_vi || ''} ${p.origin_region || ''}`.toLowerCase();
  let score = 0;
  if (preferredCats && preferredCats.includes(p.category)) score += 12;
  keywords.forEach((kw) => {
    if (hay.includes(kw.toLowerCase())) score += 5;
  });
  if (p.featured) score += 2;
  return score;
}

export const CoffeeNutsPairingLab: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { addToCart, setCartOpen, setPendingVoucherCode, formatPrice, showToast } = useStore();
  const isVi = lang === 'vi';

  const [labMode, setLabMode] = useState<'nuts' | 'viet_food'>('nuts');
  const [foodFilter, setFoodFilter] = useState<'all' | 'breakfast' | 'pastry'>('all');
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStyle, setSelectedStyle] = useState<CoffeeStyleId>('phin');
  const [selectedOccasion, setSelectedOccasion] = useState<OccasionId>('morning_focus');
  const [shuffleOffset, setShuffleOffset] = useState(0);
  const [addedComboId, setAddedComboId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchProductsWithFallback()
      .then((list) => {
        if (active) setCatalog(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const styleSpec = useMemo(
    () => COFFEE_STYLES.find((s) => s.id === selectedStyle) || COFFEE_STYLES[0],
    [selectedStyle]
  );

  const occasionSpec = useMemo(
    () => OCCASIONS.find((o) => o.id === selectedOccasion) || OCCASIONS[0],
    [selectedOccasion]
  );

  const combos = useMemo<PairingCombo[]>(() => {
    const coffeePool = catalog.filter((p) =>
      ['roasted', 'roasted_beans', 'drip_bag', 'instant'].includes(p.category)
    );
    const snackPool = catalog.filter((p) => p.category === 'nuts_snacks_cacao');

    if (coffeePool.length === 0 || snackPool.length === 0) return [];

    const rankedCoffees = [...coffeePool].sort(
      (a, b) =>
        scoreProduct(b, styleSpec.keywords, styleSpec.categories) -
        scoreProduct(a, styleSpec.keywords, styleSpec.categories)
    );
    const rankedSnacks = [...snackPool].sort(
      (a, b) => scoreProduct(b, occasionSpec.nutKeywords) - scoreProduct(a, occasionSpec.nutKeywords)
    );

    const badges = [
      { vi: 'Cặp Đôi Hoàn Hảo #1', en: 'Best Match #1', score: 98 },
      { vi: 'Cân Bằng Dinh Dưỡng #2', en: 'Balanced Pick #2', score: 94 },
      { vi: 'Khám Phá Vị Mới #3', en: 'Explorer Pick #3', score: 91 },
    ];

    const out: PairingCombo[] = [];
    for (let i = 0; i < 3; i++) {
      const coffee = rankedCoffees[(i + shuffleOffset) % Math.min(rankedCoffees.length, 9)];
      const snack = rankedSnacks[(i + shuffleOffset) % Math.min(rankedSnacks.length, 10)];
      if (!coffee || !snack) continue;

      const snackHay = `${snack.name_vi} ${snack.slug}`.toLowerCase();
      const extraSynergyVi = snackHay.includes('cacao')
        ? 'Hậu vị cacao nguyên chất làm dịu vị đắng, kéo dài hương sô-cô-la mượt trên vòm miệng.'
        : snackHay.includes('mắc ca') || snackHay.includes('macadamia')
          ? 'Độ béo bơ tự nhiên của hạt mắc ca Đắk Lắk bọc lấy crema cà phê tạo cảm giác cực êm.'
          : occasionSpec.rationaleVi;
      const extraSynergyEn = snackHay.includes('cacao')
        ? 'Pure Highland cacao softens bitterness and extends a velvety chocolate finish.'
        : snackHay.includes('mắc ca') || snackHay.includes('macadamia')
          ? 'Buttery Dak Lak macadamia coats the palate and elevates coffee crema silkiness.'
          : occasionSpec.rationaleEn;

      out.push({
        id: `${coffee.id}-${snack.id}-${i}`,
        coffee,
        snack,
        matchScore: badges[i].score,
        tagVi: badges[i].vi,
        tagEn: badges[i].en,
        synergyVi: extraSynergyVi,
        synergyEn: extraSynergyEn,
        caffeineMg: styleSpec.caffeineMg + (i === 0 ? 0 : i === 1 ? -10 : 10),
        kcal: occasionSpec.kcal + i * 12,
        proteinG: Number((occasionSpec.proteinG + (i === 1 ? 0.6 : 0)).toFixed(1)),
        focusHours: styleSpec.focusHours,
      });
    }
    return out;
  }, [catalog, styleSpec, occasionSpec, shuffleOffset]);

  const handleAddComboToCart = (combo: PairingCombo) => {
    const coffeeVar = combo.coffee.variants?.[0];
    const snackVar = combo.snack.variants?.[0];

    addToCart({
      productId: combo.coffee.id,
      slug: combo.coffee.slug,
      sku: coffeeVar?.sku || combo.coffee.sku,
      nameVi: combo.coffee.name_vi,
      nameEn: combo.coffee.name_en,
      imageKey: coffeeVar?.imageKey || combo.coffee.image_key,
      variantLabel: coffeeVar?.label || '250g',
      unitPriceVnd: getEffectiveVnd(combo.coffee),
      unitPriceUsd: getEffectiveUsd(combo.coffee),
      quantity: 1,
      category: combo.coffee.category,
    });

    addToCart({
      productId: combo.snack.id,
      slug: combo.snack.slug,
      sku: snackVar?.sku || combo.snack.sku,
      nameVi: combo.snack.name_vi,
      nameEn: combo.snack.name_en,
      imageKey: snackVar?.imageKey || combo.snack.image_key,
      variantLabel: snackVar?.label || '250g',
      unitPriceVnd: getEffectiveVnd(combo.snack),
      unitPriceUsd: getEffectiveUsd(combo.snack),
      quantity: 1,
      category: combo.snack.category,
    });

    setPendingVoucherCode('ROARCOMBO10');
    setAddedComboId(combo.id);
    gameSound.playWin();
    showToast(
      t(
        'Đã thêm cả cặp Cà Phê + Hạt Dinh Dưỡng & tự động áp mã ROARCOMBO10 (-10%)!',
        'Added Coffee + Highland Nut Combo & applied ROARCOMBO10 (-10%)!'
      )
    );
    setCartOpen(true);
    window.setTimeout(() => setAddedComboId(null), 2400);
  };

  const handleShareCombo = async (combo: PairingCombo) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    const text = isVi
      ? `Combo Pairing ROAR (${combo.matchScore}% khớp gu): ${combo.coffee.name_vi} × ${combo.snack.name_vi} (${combo.caffeineMg}mg Caffeine · ${combo.kcal} Kcal · ${combo.proteinG}g Protein). Khám phá tại: ${origin}${localePath('/ghep-cap-ca-phe-hat')}`
      : `ROAR Pairing Combo (${combo.matchScore}% Match): ${combo.coffee.name_en} × ${combo.snack.name_en} (${combo.caffeineMg}mg Caffeine · ${combo.kcal} Kcal · ${combo.proteinG}g Protein). Explore at: ${origin}${localePath('/coffee-pairing')}`;
    await copyShareText(text);
    setCopiedId(combo.id);
    showToast(t('Đã sao chép công thức ghép cặp Cà Phê × Hạt!', 'Copied Coffee × Nut pairing recipe!'));
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  const vietFoodCards = useMemo(() => {
    const coffeePool = catalog.filter((p) =>
      ['roasted', 'roasted_beans', 'drip_bag', 'instant'].includes(p.category)
    );
    return VIET_FOOD_PAIRINGS.filter((f) => foodFilter === 'all' || f.category === foodFilter).map((food) => {
      const matchedCoffee =
        coffeePool.length > 0
          ? [...coffeePool].sort(
              (a, b) => scoreProduct(b, food.coffeeKeywords) - scoreProduct(a, food.coffeeKeywords)
            )[0]
          : null;
      return { food, matchedCoffee };
    });
  }, [catalog, foodFilter]);

  const handleAddSingleCoffee = (product: Product, foodName: string) => {
    const firstVar = product.variants?.[0];
    addToCart({
      productId: product.id,
      slug: product.slug,
      sku: firstVar?.sku || product.sku,
      nameVi: product.name_vi,
      nameEn: product.name_en,
      imageKey: firstVar?.imageKey || product.image_key,
      variantLabel: firstVar?.label || '250g',
      unitPriceVnd: getEffectiveVnd(product),
      unitPriceUsd: getEffectiveUsd(product),
      quantity: 1,
      category: product.category,
    });
    gameSound.playWin();
    showToast(
      t(
        `Đã thêm ${product.name_vi} — phối chuẩn cùng ${foodName}!`,
        `Added ${product.name_en} — matched for ${foodName}!`
      )
    );
    setCartOpen(true);
  };

  return (
    <section className="space-y-6">
      {/* Studio Hero Header */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0B2218] via-[#0F2F21] to-[#081710] text-[#F8F5EF] border border-[#C6A667]/35 p-6 sm:p-8 shadow-xl space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E8CA86] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('ROAR PAIRING LAB · HẠT DINH DƯỠNG & BỮA SÁNG VIỆT', 'ROAR PAIRING LAB · HIGHLAND NUTS & VIETNAMESE BREAKFAST')}</span>
            </p>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-balance">
              {labMode === 'nuts'
                ? t('Trạm Ghép Cặp Cà Phê × Hạt Dinh Dưỡng Chuẩn Cảm Quan', 'Precision Coffee × Highland Nuts & Cacao Pairing Lab')
                : t('Bản Đồ Phối Cà Phê × Bữa Sáng Việt & Bánh Ngọt Chuẩn Vị', 'Vietnamese Breakfast & Pastry × Coffee Pairing Guide')}
            </h2>
            <p className="text-xs sm:text-sm text-[#F8F5EF]/75 leading-relaxed">
              {labMode === 'nuts'
                ? t(
                    'Chọn cách pha cà phê và khung giờ thưởng thức — hệ thống ghép trực tiếp 2 sản phẩm thật từ kho ROAR kèm chỉ số Caffeine, Kcal, Protein và tự động kích hoạt mã ROARCOMBO10 (-10%) khi thêm cả cặp.',
                    'Pick your brew style and moment — we pair two live ROAR catalog items with Caffeine, Kcal, and Protein metrics plus automatic ROARCOMBO10 (-10%) combo savings.'
                  )
                : t(
                    'Khám phá 8 món ăn sáng & bánh ngọt kinh điển tại Việt Nam phối cùng dòng hạt ROAR lý tưởng — phân tích chi tiết độ cắt béo, cân bằng chua-ngọt và mẹo pha giúp giữ hậu vị sạch mượt.',
                    'Explore 8 iconic Vietnamese breakfast & pastry pairings with live ROAR bean recommendations, fat-cut & acid balance scores, and barista serving tips.'
                  )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex rounded-xl bg-white/8 border border-white/15 p-1">
              <button
                type="button"
                onClick={() => {
                  setLabMode('nuts');
                  gameSound.playClick();
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
                  labMode === 'nuts'
                    ? 'bg-[#C6A667] text-[#081710]'
                    : 'text-[#F8F5EF]/80 hover:text-white'
                }`}
              >
                <Nut className="w-3.5 h-3.5" />
                <span>{t('Hạt & Quà Vặt ROAR', 'ROAR Nuts & Cacao')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLabMode('viet_food');
                  gameSound.playClick();
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
                  labMode === 'viet_food'
                    ? 'bg-[#C6A667] text-[#081710]'
                    : 'text-[#F8F5EF]/80 hover:text-white'
                }`}
              >
                <UtensilsCrossed className="w-3.5 h-3.5" />
                <span>{t('Bữa Sáng Việt & Bánh Ngọt', 'Viet Breakfast & Pastry')}</span>
              </button>
            </div>
            {labMode === 'nuts' && (
              <button
                type="button"
                onClick={() => {
                  setShuffleOffset((n) => n + 1);
                  gameSound.playClick();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 text-xs font-bold text-[#F8F5EF] cursor-pointer transition shrink-0 whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#E8CA86]" />
                <span>{t('Đổi cặp gợi ý khác', 'Shuffle Pairings')}</span>
              </button>
            )}
          </div>
        </div>

        {labMode === 'nuts' ? (
          <>
            {/* Step 1: Coffee Style Picker */}
            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[#E8CA86] flex items-center gap-1.5">
                <Coffee className="w-3.5 h-3.5" />
                <span>{t('1. Chọn kiểu pha cà phê bạn yêu thích', '1. Choose Your Coffee Style')}</span>
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {COFFEE_STYLES.map((style) => {
                  const active = selectedStyle === style.id;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => {
                        setSelectedStyle(style.id);
                        setShuffleOffset(0);
                        gameSound.playClick();
                      }}
                      className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                        active
                          ? 'bg-[#C6A667] text-[#081710] border-[#E8CA86] shadow-md'
                          : 'bg-white/6 hover:bg-white/12 text-white border-white/12'
                      }`}
                    >
                      <p className="text-xs font-black leading-tight">{t(style.vi, style.en)}</p>
                      <p className={`text-[10.5px] mt-1 leading-snug ${active ? 'text-[#081710]/75' : 'text-white/60'}`}>
                        {t(style.subVi, style.subEn)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Occasion Picker */}
            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[#E8CA86] flex items-center gap-1.5">
                <Nut className="w-3.5 h-3.5" />
                <span>{t('2. Chọn mục tiêu & thời điểm thưởng thức', '2. Choose Occasion & Nutrition Goal')}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {OCCASIONS.map((occ) => {
                  const active = selectedOccasion === occ.id;
                  return (
                    <button
                      key={occ.id}
                      type="button"
                      onClick={() => {
                        setSelectedOccasion(occ.id);
                        setShuffleOffset(0);
                        gameSound.playClick();
                      }}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        active
                          ? 'bg-emerald-400 text-[#071A12] border-emerald-300'
                          : 'bg-white/6 hover:bg-white/12 text-white/85 border-white/12'
                      }`}
                    >
                      {t(occ.vi, occ.en)}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {(
              [
                ['all', t('Tất cả 8 món kinh điển', 'All 8 Classics')],
                ['breakfast', t('Bữa Sáng Việt (Bánh mì · Xôi · Phở · Yến mạch)', 'Vietnamese Breakfast')],
                ['pastry', t('Bánh Ngọt & Tráng Miệng (Croissant · Flan · Tiramisu)', 'Pastries & Desserts')],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setFoodFilter(key);
                  gameSound.playClick();
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  foodFilter === key
                    ? 'bg-emerald-400 text-[#071A12] border-emerald-300'
                    : 'bg-white/6 hover:bg-white/12 text-white/85 border-white/12'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Results: Vietnamese Breakfast & Pastry Mode OR Top 3 Nuts Pairings */}
      {labMode === 'viet_food' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {vietFoodCards.map(({ food, matchedCoffee }) => (
            <article
              key={food.id}
              className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-5 flex flex-col justify-between gap-4 shadow-sm"
            >
              <div className="space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#00552B] dark:text-[#E8CA86] font-bold">
                      {food.category === 'breakfast' ? t('BỮA SÁNG VIỆT', 'VIET BREAKFAST') : t('BÁNH NGỌT & PASTRY', 'PASTRY & DESSERT')}
                    </p>
                    <h3 className="text-base font-black text-[#202020] dark:text-[#F1EFEA] mt-0.5">
                      {t(food.nameVi, food.nameEn)}
                    </h3>
                    <p className="text-xs text-[#202020]/65 dark:text-white/60">{t(food.subVi, food.subEn)}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xl font-black font-mono tabular-nums text-[#00552B] dark:text-[#E8CA86]">
                      {food.matchScore}%
                    </p>
                    <p className="text-[10px] uppercase tracking-wider text-[#202020]/55 dark:text-white/50">
                      {t('Độ hợp vị', 'Match')}
                    </p>
                  </div>
                </div>

                {/* Ideal Brew Callout */}
                <div className="rounded-xl bg-[#00552B]/8 dark:bg-[#00552B]/25 border border-[#00552B]/20 dark:border-[#C6A667]/25 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#202020]/70 dark:text-white/75 flex items-center gap-1.5">
                    <Coffee className="w-3.5 h-3.5 text-[#00552B] dark:text-[#E8CA86]" />
                    {t('Kiểu pha chuẩn vị:', 'Ideal Brew:')}
                  </span>
                  <span className="font-extrabold text-[#00552B] dark:text-[#E8CA86] text-right">
                    {t(food.idealBrewVi, food.idealBrewEn)}
                  </span>
                </div>

                {/* 3-Axis Flavor Balance */}
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  {[
                    { label: t('Cắt béo', 'Fat-Cut'), val: food.fatCut },
                    { label: t('Cân bằng chua-ngọt', 'Acid-Sweet'), val: food.acidBalance },
                    { label: t('Kéo hậu vị', 'Aftertaste'), val: food.aftertasteLift },
                  ].map((m) => (
                    <div key={m.label} className="rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] p-2 space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] opacity-70 truncate">{m.label}</span>
                        <span className="font-mono font-bold tabular-nums text-[#00552B] dark:text-[#E8CA86]">{m.val}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                        <div className="h-full bg-[#00552B] dark:bg-[#C6A667]" style={{ width: `${m.val}%` }} />
                      </div>
                    </div>
                  ))}
                </div>

                <p className="text-xs text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed">
                  {t(food.scienceVi, food.scienceEn)}
                </p>

                <div className="rounded-xl bg-[#FAF7EF] dark:bg-[#0E1512] border border-[#C6A667]/30 px-3 py-2 text-[11.5px] text-[#202020]/80 dark:text-[#F1EFEA]/80">
                  <strong className="text-[#00552B] dark:text-[#E8CA86]">{t('Mẹo Barista:', 'Barista Tip:')}</strong>{' '}
                  {t(food.serveTipVi, food.serveTipEn)}
                </div>
              </div>

              {matchedCoffee && (
                <div className="pt-3 border-t border-[#202020]/10 dark:border-white/10 flex items-center justify-between gap-3">
                  <Link
                    to={localePath(`/product/${matchedCoffee.slug}`)}
                    className="flex items-center gap-2.5 min-w-0 group"
                  >
                    <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#F8F5EF] dark:bg-[#0E1512] shrink-0">
                      <MediaImage
                        imageKey={matchedCoffee.image_key}
                        alt={isVi ? matchedCoffee.name_vi : matchedCoffee.name_en}
                        className="w-full h-full object-cover group-hover:scale-105 transition"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] truncate group-hover:text-[#00552B] dark:group-hover:text-[#E8CA86]">
                        {isVi ? matchedCoffee.name_vi : matchedCoffee.name_en}
                      </p>
                      <p className="text-[11px] font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                        {formatPrice(getEffectiveVnd(matchedCoffee), getEffectiveUsd(matchedCoffee))}
                      </p>
                    </div>
                  </Link>

                  <button
                    type="button"
                    onClick={() => handleAddSingleCoffee(matchedCoffee, isVi ? food.nameVi : food.nameEn)}
                    className="px-3.5 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 text-[#E8CA86]" />
                    <span>{t('Chọn dòng hạt này', 'Add Bean')}</span>
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : loading ? (
        <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#131F19] p-8 text-center text-sm text-[#202020]/65 dark:text-white/65">
          {t('Đang đồng bộ kho Cà Phê & 22 dòng Hạt Dinh Dưỡng ROAR...', 'Syncing live Coffee & 22 Highland Nuts catalog...')}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {combos.map((combo, idx) => {
            const coffeeVnd = getEffectiveVnd(combo.coffee);
            const snackVnd = getEffectiveVnd(combo.snack);
            const coffeeUsd = getEffectiveUsd(combo.coffee);
            const snackUsd = getEffectiveUsd(combo.snack);
            const totalVnd = coffeeVnd + snackVnd;
            const totalUsd = Number((coffeeUsd + snackUsd).toFixed(2));
            const discountedVnd = Math.round(totalVnd * 0.9);
            const discountedUsd = Number((totalUsd * 0.9).toFixed(2));
            const isAdded = addedComboId === combo.id;
            const coffeeBarcode = getProductBarcode(combo.coffee);
            const snackBarcode = getProductBarcode(combo.snack);

            return (
              <article
                key={combo.id}
                className={`rounded-2xl bg-white dark:bg-[#131F19] border p-5 flex flex-col justify-between gap-4 shadow-sm transition hover:shadow-md ${
                  idx === 0
                    ? 'border-[#C6A667] ring-1 ring-[#C6A667]/35'
                    : 'border-[#202020]/10 dark:border-white/10'
                }`}
              >
                <div className="space-y-4">
                  {/* Top Header */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-[#00552B] text-white text-[11px] font-bold">
                      {t(combo.tagVi, combo.tagEn)}
                    </span>
                    <span className="text-xs font-black text-[#00552B] dark:text-[#E8CA86] tabular-nums">
                      {combo.matchScore}% {t('Khớp Gu', 'Match')}
                    </span>
                  </div>

                  {/* Paired 2 Real Products */}
                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      { item: combo.coffee, label: t('Cà Phê', 'Coffee'), barcode: coffeeBarcode },
                      { item: combo.snack, label: t('Hạt / Cacao', 'Nut / Cacao'), barcode: snackBarcode },
                    ].map(({ item, label, barcode }) => (
                      <Link
                        key={item.id}
                        to={localePath(`/product/${item.slug}`)}
                        className="group rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/8 p-2.5 flex flex-col gap-2 hover:border-[#00552B] dark:hover:border-[#C6A667] transition"
                      >
                        <div className="relative aspect-square rounded-lg overflow-hidden bg-white dark:bg-[#16221C]">
                          <MediaImage
                            imageKey={item.image_key}
                            alt={isVi ? item.name_vi : item.name_en}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          />
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-[9.5px] font-bold text-[#E8CA86]">
                            {label}
                          </span>
                        </div>
                        <div className="space-y-0.5 min-w-0">
                          <h3 className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] line-clamp-2 leading-snug">
                            {isVi ? item.name_vi : item.name_en}
                          </h3>
                          <p className="text-[11px] font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                            {formatPrice(getEffectiveVnd(item), getEffectiveUsd(item))}
                          </p>
                          {barcode && (
                            <p className="text-[9.5px] font-mono text-[#202020]/50 dark:text-white/45 flex items-center gap-1 truncate">
                              <ScanBarcode className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">{barcode}</span>
                            </p>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>

                  {/* Sensory Synergy Note */}
                  <p className="text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed bg-[#F8F5EF] dark:bg-[#0E1512] rounded-xl p-3 border border-[#202020]/8 dark:border-white/8">
                    {isVi ? combo.synergyVi : combo.synergyEn}
                  </p>

                  {/* 4 Nutrition & Energy Metrics */}
                  <div className="grid grid-cols-4 gap-1.5 text-center">
                    <div className="rounded-lg bg-[#00552B]/8 dark:bg-white/5 p-2">
                      <Zap className="w-3.5 h-3.5 mx-auto text-[#00552B] dark:text-[#C6A667]" />
                      <p className="text-xs font-black font-mono tabular-nums mt-0.5">{combo.caffeineMg}mg</p>
                      <p className="text-[9.5px] text-[#202020]/60 dark:text-white/55">Caffeine</p>
                    </div>
                    <div className="rounded-lg bg-[#00552B]/8 dark:bg-white/5 p-2">
                      <Flame className="w-3.5 h-3.5 mx-auto text-amber-600 dark:text-amber-400" />
                      <p className="text-xs font-black font-mono tabular-nums mt-0.5">{combo.kcal}</p>
                      <p className="text-[9.5px] text-[#202020]/60 dark:text-white/55">Kcal</p>
                    </div>
                    <div className="rounded-lg bg-[#00552B]/8 dark:bg-white/5 p-2">
                      <Nut className="w-3.5 h-3.5 mx-auto text-emerald-700 dark:text-emerald-400" />
                      <p className="text-xs font-black font-mono tabular-nums mt-0.5">{combo.proteinG}g</p>
                      <p className="text-[9.5px] text-[#202020]/60 dark:text-white/55">Protein</p>
                    </div>
                    <div className="rounded-lg bg-[#00552B]/8 dark:bg-white/5 p-2">
                      <Coffee className="w-3.5 h-3.5 mx-auto text-[#00552B] dark:text-[#C6A667]" />
                      <p className="text-xs font-black font-mono tabular-nums mt-0.5">{combo.focusHours}</p>
                      <p className="text-[9.5px] text-[#202020]/60 dark:text-white/55">{t('Tỉnh táo', 'Focus')}</p>
                    </div>
                  </div>
                </div>

                {/* Pricing & 1-Click Combo Cart CTA */}
                <div className="pt-3 border-t border-[#202020]/10 dark:border-white/10 space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <p className="text-[10.5px] text-[#202020]/55 dark:text-white/55">
                        {t('Giá Combo (-10% ROARCOMBO10)', 'Combo Price (-10% ROARCOMBO10)')}
                      </p>
                      <div className="flex items-baseline gap-2">
                        <span className="text-base font-black text-[#00552B] dark:text-[#E8CA86] tabular-nums">
                          {formatPrice(discountedVnd, discountedUsd)}
                        </span>
                        <span className="text-xs line-through text-[#202020]/45 dark:text-white/40 tabular-nums">
                          {formatPrice(totalVnd, totalUsd)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleShareCombo(combo)}
                      title={t('Chia sẻ công thức Pairing', 'Share Pairing')}
                      className="p-2 rounded-lg border border-[#202020]/12 dark:border-white/12 hover:border-[#00552B] dark:hover:border-[#C6A667] text-[#202020]/70 dark:text-white/75 cursor-pointer"
                    >
                      {copiedId === combo.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Share2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddComboToCart(combo)}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-black inline-flex items-center justify-center gap-2 cursor-pointer transition ${
                      isAdded
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#00552B] hover:bg-[#003D25] text-white'
                    }`}
                  >
                    {isAdded ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4 text-[#E8CA86]" />}
                    <span>
                      {isAdded
                        ? t('Đã thêm Combo vào giỏ!', 'Combo Added!')
                        : t('Thêm Combo Pairing (-10%) vào giỏ', 'Add Pairing Combo (-10%)')}
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default CoffeeNutsPairingLab;
