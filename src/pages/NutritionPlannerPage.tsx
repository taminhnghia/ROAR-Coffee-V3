import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Check,
  Clock,
  Coffee,
  Dumbbell,
  Flame,
  Heart,
  Leaf,
  ShoppingBag,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { MediaImage } from '../components/MediaImage';
import { fetchProductsWithFallback } from '../lib/staticFallback';

type NutritionGoal = 'office' | 'eat_clean' | 'gym' | 'maternity' | 'keto';
type ActivityLevel = 'light' | 'moderate' | 'active';
type CaffeinePref = 'normal' | 'sensitive' | 'decaf';

interface GoalConfig {
  id: NutritionGoal;
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
  nutGramsBase: number;
  proteinPer100g: number;
  omegaPer100g: number;
  kcalPer100g: number;
  maxCaffeineMg: number;
  morningSkus: string[];
  afternoonSkus: string[];
  shoppingSkus: string[];
  notesVi: string[];
  notesEn: string[];
}

const GOAL_CONFIGS: Record<NutritionGoal, GoalConfig> = {
  office: {
    id: 'office',
    labelVi: 'Văn phòng tỉnh táo',
    labelEn: 'Office Focus',
    descVi: 'Tỉnh táo bền bỉ buổi sáng, chống buồn ngủ đầu giờ chiều mà không gây tụt đường huyết.',
    descEn: 'Sustained morning clarity and crash-free afternoon focus.',
    nutGramsBase: 35,
    proteinPer100g: 18,
    omegaPer100g: 2.8,
    kcalPer100g: 560,
    maxCaffeineMg: 260,
    morningSkus: ['ROAR-HT-DM', 'ROAR-GR-BH', 'ROAR-HT-MX5', 'ROAR-GR-M4', 'ROAR-HT-DN', 'ROAR-CC-NC', 'ROAR-HT-MV23'],
    afternoonSkus: ['ROAR-TS-XD', 'ROAR-HT-BX', 'ROAR-TS-NV', 'ROAR-HT-DM', 'ROAR-HT-HS', 'ROAR-TS-XD', 'ROAR-GR-BH'],
    shoppingSkus: ['ROAR-HT-DM', 'ROAR-HT-MX5', 'ROAR-TS-XD', 'ROAR-GR-BH', 'ROAR-CC-NC'],
    notesVi: [
      'Phin giấy sáng + 30g Điều rang muối vỏ lụa bổ sung Magie giảm stress',
      'Espresso / Rang mộc + 2 gói Bánh hạt dinh dưỡng giàu chất xơ no lâu',
      'Cà phê sáng + 35g Hạt hỗn hợp 5 loại cân bằng đạm & béo tốt',
      'Sữa chua + Granola siêu hạt vị mật ong + 1 ly Arabica nhẹ nhàng',
      'Phin sáng + 30g Điều nguyên vị tách vỏ không dầu mỡ',
      'Mocha Cacao nguyên chất đánh nóng đầu cuối tuần thư giãn',
      'Cà phê sáng chậm rãi + Mắc ca nứt vỏ Tây Nguyên giàu Omega-9',
    ],
    notesEn: [
      'Morning Drip Bag + 30g Salted Skin-on Cashews for magnesium stress support',
      'Espresso + 2 Nut Biscotti Bars for steady fiber release',
      'Morning brew + 35g Five-Nut Mix for balanced protein & healthy fats',
      'Yogurt + Honey Granola + light floral Arabica',
      'Morning coffee + 30g Plain Cashew Kernels',
      'Warm Pure Cacao Mocha for a calm Saturday boost',
      'Slow Sunday brew + Cracked In-shell Macadamias rich in Omega-9',
    ],
  },
  eat_clean: {
    id: 'eat_clean',
    labelVi: 'Eat Clean & Giữ dáng',
    labelEn: 'Eat Clean & Lean',
    descVi: 'Ưu tiên hạt sấy mộc không muối, Granola ít đường và trái cây sấy nhiệt thấp kiểm soát calo.',
    descEn: 'Unsalted dry-roasted nuts, low-GI granola, and slow-dried fruit for clean weight control.',
    nutGramsBase: 30,
    proteinPer100g: 21,
    omegaPer100g: 3.1,
    kcalPer100g: 520,
    maxCaffeineMg: 220,
    morningSkus: ['ROAR-GR-M4', 'ROAR-HT-HS', 'ROAR-GR-M5', 'ROAR-HT-BX', 'ROAR-HT-MX5', 'ROAR-CC-NC', 'ROAR-GR-BH'],
    afternoonSkus: ['ROAR-TS-XD', 'ROAR-HT-DN', 'ROAR-TS-NV', 'ROAR-HT-HS', 'ROAR-HT-ONV', 'ROAR-TS-XD', 'ROAR-HT-BX'],
    shoppingSkus: ['ROAR-GR-M4', 'ROAR-HT-HS', 'ROAR-HT-BX', 'ROAR-HT-MX5', 'ROAR-TS-XD'],
    notesVi: [
      'Granola siêu hạt 40g + sữa hạt không đường & Americano đen không đường',
      '30g Hạnh nhân sấy mộc tách vỏ giàu Vitamin E & chất xơ',
      'Granola 5 loại hạt + Cà phê phin giấy đá không đường',
      '30g Nhân bí xanh rang mộc giàu Kẽm và đạm thực vật',
      '30g Hạt hỗn hợp 5 loại sấy mộc + Cold Brew thanh mát',
      '1 ly Cacao nguyên chất pha nước ấm (không đường) giàu chất chống oxy hóa',
      '2 thanh Bánh hạt dinh dưỡng ăn sáng nhanh gọn nhẹ bụng',
    ],
    notesEn: [
      '40g Super-Seed Granola + unsweetened plant milk & black Americano',
      '30g Plain Dried Almonds rich in Vitamin E & fiber',
      '5-Nut Granola + iced unsweetened drip coffee',
      '30g Pumpkin Seed Kernels high in Zinc & plant protein',
      '30g Five-Nut Mix + crisp Cold Brew',
      'Warm unsweetened Pure Cacao packed with polyphenols',
      '2 Nut Biscotti Bars for a clean light morning',
    ],
  },
  gym: {
    id: 'gym',
    labelVi: 'Tập Gym & Đạm thực vật',
    labelEn: 'Gym & Plant Protein',
    descVi: 'Tối ưu đạm thực vật từ Nhân bí xanh, Hạnh nhân, Điều nguyên vị và Caffeine trước buổi tập.',
    descEn: 'High plant protein from pumpkin seeds, almonds, cashews + pre-workout clean caffeine.',
    nutGramsBase: 45,
    proteinPer100g: 24,
    omegaPer100g: 3.4,
    kcalPer100g: 575,
    maxCaffeineMg: 320,
    morningSkus: ['ROAR-HT-BX', 'ROAR-HT-HS', 'ROAR-HT-DN', 'ROAR-GR-M5', 'ROAR-HT-DC', 'ROAR-CC-NC', 'ROAR-HT-MX5'],
    afternoonSkus: ['ROAR-GR-BH', 'ROAR-HT-BX', 'ROAR-HT-ONV', 'ROAR-HT-HS', 'ROAR-TS-NV', 'ROAR-HT-DN', 'ROAR-GR-BH'],
    shoppingSkus: ['ROAR-HT-BX', 'ROAR-HT-HS', 'ROAR-HT-DN', 'ROAR-GR-M5', 'ROAR-GR-BH'],
    notesVi: [
      'Pre-workout: 1 shot Espresso đậm + 45g Nhân bí xanh (~13g đạm thực vật)',
      '45g Hạnh nhân sấy mộc + 1 ly Robusta/Phin tăng sức bền cơ bắp',
      '45g Điều nguyên vị tách vỏ bổ sung khoáng chất phục hồi sau tập',
      '50g Granola 5 loại hạt nạp tinh bột tốt trước giờ tập chân/lưng',
      '40g Hạt dẻ cười giàu Kali & Vitamin B6 chống chuột rút',
      'Cacao nguyên chất pha sữa tươi không đường phục hồi cơ bắp',
      '45g Hạt hỗn hợp 5 loại nạp vi chất tổng hợp ngày nghỉ',
    ],
    notesEn: [
      'Pre-workout: Bold Espresso + 45g Pumpkin Seeds (~13g plant protein)',
      '45g Plain Almonds + strong coffee for endurance',
      '45g Plain Cashew Kernels for post-session mineral recovery',
      '50g 5-Nut Granola clean carbs before heavy training',
      '40g Pistachios high in Potassium & B6',
      'Pure Cacao protein shake for muscle recovery',
      '45g Five-Nut Mix on active recovery day',
    ],
  },
  maternity: {
    id: 'maternity',
    labelVi: 'Mẹ bầu & Omega-3',
    labelEn: 'Maternity & Omega-3',
    descVi: 'Tập trung Nhân óc chó đỏ/vàng, Mắc ca, Hạnh nhân & Cacao ấm — giới hạn tối đa Caffeine.',
    descEn: 'Rich in Red/Golden Walnuts, Macadamias, Almonds & warm Cacao with minimal/zero caffeine.',
    nutGramsBase: 40,
    proteinPer100g: 16,
    omegaPer100g: 6.8,
    kcalPer100g: 630,
    maxCaffeineMg: 100,
    morningSkus: ['ROAR-HT-OND', 'ROAR-HT-MN23', 'ROAR-HT-ONV', 'ROAR-HT-HS', 'ROAR-HT-MV28', 'ROAR-CC-NC', 'ROAR-HT-MX5'],
    afternoonSkus: ['ROAR-TS-NV', 'ROAR-HT-BX', 'ROAR-HT-DN', 'ROAR-TS-XD', 'ROAR-GR-BH', 'ROAR-HT-ONV', 'ROAR-HT-MN23'],
    shoppingSkus: ['ROAR-HT-OND', 'ROAR-HT-ONV', 'ROAR-HT-MN23', 'ROAR-HT-HS', 'ROAR-CC-NC'],
    notesVi: [
      '35g Nhân óc chó đỏ ruby giàu Omega-3 ALA hỗ trợ phát triển trí não',
      '35g Nhân mắc ca size 23–26 béo ngậy tự nhiên, giàu Folate & sắt',
      '35g Nhân óc chó vàng ăn trực tiếp hoặc trộn sữa chua không đường',
      '35g Hạnh nhân sấy mộc bổ sung Canxi & Vitamin E',
      'Mắc ca nứt vỏ size đại 28–32 ăn vặt chiều chống nghén',
      '1 ly Cacao nguyên chất ấm với sữa tươi (không cà phê)',
      '40g Hạt hỗn hợp 5 loại đa dạng dưỡng chất cả tuần',
    ],
    notesEn: [
      '35g Red Walnut Kernels rich in plant Omega-3 ALA',
      '35g Macadamia Kernels with natural folate & iron',
      '35g Golden Walnuts with plain yogurt',
      '35g Plain Almonds for calcium & Vitamin E',
      'Jumbo Cracked Macadamias for clean afternoon snacking',
      'Warm Pure Cacao milk (coffee-free)',
      '40g Five-Nut Mix for balanced micronutrients',
    ],
  },
  keto: {
    id: 'keto',
    labelVi: 'Keto & Ít đường',
    labelEn: 'Keto & Low-Carb',
    descVi: 'Tỷ lệ chất béo tốt cao, siêu ít tinh bột: Mắc ca, Óc chó, Hạnh nhân, Bí xanh & Cà phê đen.',
    descEn: 'High healthy fats & ultra-low net carbs: Macadamias, Walnuts, Almonds, Pumpkin Seeds & Black Coffee.',
    nutGramsBase: 40,
    proteinPer100g: 17,
    omegaPer100g: 5.5,
    kcalPer100g: 645,
    maxCaffeineMg: 280,
    morningSkus: ['ROAR-HT-MN28', 'ROAR-HT-ONV', 'ROAR-HT-HS', 'ROAR-HT-BX', 'ROAR-HT-OND', 'ROAR-CC-NC', 'ROAR-HT-MV23'],
    afternoonSkus: ['ROAR-HT-HS', 'ROAR-HT-MV28', 'ROAR-HT-BX', 'ROAR-HT-ONV', 'ROAR-HT-MN23', 'ROAR-HT-KN', 'ROAR-HT-OND'],
    shoppingSkus: ['ROAR-HT-MN28', 'ROAR-HT-ONV', 'ROAR-HT-OND', 'ROAR-HT-HS', 'ROAR-HT-BX'],
    notesVi: [
      'Cà phê đen nguyên chất + 40g Nhân mắc ca cỡ đại (net carb cực thấp)',
      'Americano đá không đường + 40g Nhân óc chó vàng giàu chất béo tốt',
      'Espresso + 40g Hạnh nhân sấy mộc tách vỏ giòn thơm',
      'Cà phê phin đen + 40g Nhân bí xanh bổ sung Magie chống keto-flu',
      'Cold Brew + 40g Nhân óc chó đỏ ruby',
      'Cacao nguyên chất pha nước ấm + 1 thìa kem béo / dầu MCT',
      'Mắc ca nứt vỏ Tây Nguyên ăn chậm cuối tuần chuẩn Keto',
    ],
    notesEn: [
      'Black coffee + 40g Jumbo Macadamia Kernels (ultra-low net carbs)',
      'Unsweetened Iced Americano + 40g Golden Walnuts',
      'Espresso + 40g Plain Dried Almonds',
      'Black Phin + 40g Pumpkin Seeds for Keto magnesium support',
      'Cold Brew + 40g Red Walnut Kernels',
      'Unsweetened Pure Cacao with splash of heavy cream / MCT',
      'Cracked In-shell Macadamias for relaxed weekend Keto snacking',
    ],
  },
};

const DAY_LABELS_VI = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'];
const DAY_LABELS_EN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const NutritionPlannerPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { formatPrice, addToCart, setPendingVoucherCode, setCartOpen, showToast } = useStore();

  const [catalog, setCatalog] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [goal, setGoal] = useState<NutritionGoal>('office');
  const [weightKg, setWeightKg] = useState(60);
  const [activity, setActivity] = useState<ActivityLevel>('moderate');
  const [caffeinePref, setCaffeinePref] = useState<CaffeinePref>('normal');
  const [bedtimeHour, setBedtimeHour] = useState(23);
  const [excludedSkus, setExcludedSkus] = useState<Record<string, boolean>>({});

  useEffect(() => {
    fetchProductsWithFallback(new URLSearchParams())
      .then((list) => setCatalog((list || []).filter((p) => p.status === 'active')))
      .finally(() => setLoading(false));
  }, []);

  const cfg = GOAL_CONFIGS[goal];

  const metrics = useMemo(() => {
    const actMult = activity === 'light' ? 0.9 : activity === 'active' ? 1.2 : 1.0;
    const wtMult = Math.max(0.8, Math.min(1.35, weightKg / 60));
    const dailyGrams = Math.round((cfg.nutGramsBase * actMult * wtMult) / 5) * 5;
    const dailyKcal = Math.round((dailyGrams / 100) * cfg.kcalPer100g);
    const dailyProtein = Number(((dailyGrams / 100) * cfg.proteinPer100g).toFixed(1));
    const dailyOmega = Number(((dailyGrams / 100) * cfg.omegaPer100g).toFixed(1));
    const cafCap =
      caffeinePref === 'decaf'
        ? 0
        : caffeinePref === 'sensitive'
          ? Math.min(120, Math.round(cfg.maxCaffeineMg * 0.55))
          : cfg.maxCaffeineMg;
    const cutoffHour = Math.max(12, bedtimeHour - 8);
    return { dailyGrams, dailyKcal, dailyProtein, dailyOmega, cafCap, cutoffHour };
  }, [cfg, weightKg, activity, caffeinePref, bedtimeHour]);

  const findProductBySkuOrFallback = (sku: string, fallbackCat: Product['category'] = 'nuts_snacks_cacao'): Product | undefined => {
    return (
      catalog.find((p) => p.sku === sku) ||
      catalog.find((p) => p.category === fallbackCat && p.inventory > 0) ||
      catalog[0]
    );
  };

  const recommendedCoffee = useMemo(() => {
    if (goal === 'maternity' || caffeinePref === 'decaf') {
      return catalog.find((p) => p.sku === 'ROAR-CC-NC') || catalog.find((p) => p.category === 'nuts_snacks_cacao');
    }
    if (goal === 'eat_clean' || goal === 'office') {
      return (
        catalog.find((p) => p.category === 'drip_bag' && p.inventory > 0) ||
        catalog.find((p) => p.category === 'roasted' && p.inventory > 0)
      );
    }
    return catalog.find((p) => p.category === 'roasted' && p.inventory > 0);
  }, [catalog, goal, caffeinePref]);

  const weekDays = useMemo(() => {
    return DAY_LABELS_VI.map((dayVi, idx) => {
      const morningProduct = findProductBySkuOrFallback(cfg.morningSkus[idx] || 'ROAR-HT-DM');
      const afternoonProduct = findProductBySkuOrFallback(cfg.afternoonSkus[idx] || 'ROAR-TS-XD');
      return {
        dayVi,
        dayEn: DAY_LABELS_EN[idx],
        morningProduct,
        afternoonProduct,
        noteVi: cfg.notesVi[idx],
        noteEn: cfg.notesEn[idx],
      };
    });
  }, [catalog, cfg]);

  const weeklyBasket = useMemo(() => {
    const items: Product[] = [];
    const seen = new Set<number>();
    if (recommendedCoffee && !seen.has(recommendedCoffee.id)) {
      items.push(recommendedCoffee);
      seen.add(recommendedCoffee.id);
    }
    for (const sku of cfg.shoppingSkus) {
      const p = catalog.find((item) => item.sku === sku);
      if (p && !seen.has(p.id)) {
        items.push(p);
        seen.add(p.id);
      }
    }
    return items.slice(0, 6);
  }, [catalog, cfg, recommendedCoffee]);

  const selectedBasketItems = useMemo(
    () => weeklyBasket.filter((p) => !excludedSkus[p.sku]),
    [weeklyBasket, excludedSkus]
  );

  const basketSubtotalVnd = useMemo(
    () =>
      selectedBasketItems.reduce((sum, p) => {
        const v = p.variants?.[0];
        return sum + (v?.priceVnd || p.price_vnd);
      }, 0),
    [selectedBasketItems]
  );

  const basketVoucherCode =
    selectedBasketItems.length >= 5 && basketSubtotalVnd >= 450000
      ? 'ROARCOMBO15'
      : selectedBasketItems.length >= 3 && basketSubtotalVnd >= 250000
        ? 'ROARCOMBO10'
        : '';

  const basketDiscountVnd =
    basketVoucherCode === 'ROARCOMBO15'
      ? Math.min(250000, Math.round(basketSubtotalVnd * 0.15))
      : basketVoucherCode === 'ROARCOMBO10'
        ? Math.min(120000, Math.round(basketSubtotalVnd * 0.1))
        : 0;

  const handleAddWeeklyBasket = () => {
    if (selectedBasketItems.length === 0) return;
    for (const p of selectedBasketItems) {
      const v = p.variants?.[0];
      const baseVnd = v?.priceVnd || p.price_vnd;
      const baseUsd = v?.priceUsd || p.price_usd;
      addToCart({
        productId: p.id,
        slug: p.slug,
        sku: v?.sku || p.sku,
        nameVi: p.name_vi,
        nameEn: p.name_en,
        variantLabel: v?.label || 'Standard',
        unitPriceVnd: baseVnd,
        unitPriceUsd: baseUsd,
        baseUnitPriceVnd: baseVnd,
        baseUnitPriceUsd: baseUsd,
        category: p.category,
        quantity: 1,
        imageKey: v?.imageKey || p.image_key,
      });
    }
    if (basketVoucherCode) {
      setPendingVoucherCode(basketVoucherCode);
      showToast(
        t(
          `Đã nạp trọn bộ ${selectedBasketItems.length} món thực đơn 7 ngày & tự áp mã ${basketVoucherCode}!`,
          `Added ${selectedBasketItems.length} weekly nutrition items & applied ${basketVoucherCode}!`
        )
      );
    } else {
      showToast(t(`Đã thêm ${selectedBasketItems.length} món vào giỏ hàng!`, `Added ${selectedBasketItems.length} items to cart!`));
    }
    setCartOpen(true);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6">
      {/* Header */}
      <header className="border-b border-[#202020]/10 dark:border-white/10 pb-4 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
            <Utensils className="w-3.5 h-3.5" />
            <span>{t('Trợ Lý Dinh Dưỡng & Ghép Cặp Cà Phê ROAR', 'ROAR Smart Nutrition & Coffee Pairing Planner')}</span>
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#202020] dark:text-[#F1EFEA] leading-tight">
            {t('Lịch Dinh Dưỡng 7 Ngày: Hạt Dinh Dưỡng, Cacao & Cà Phê Chuẩn Khoa Học', '7-Day Nutrition & Smart Coffee Pairing Planner')}
          </h1>
          <p className="text-xs sm:text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70">
            {t(
              'Chọn mục tiêu sức khỏe để tính khẩu phần hạt (g/ngày), đạm thực vật, Omega-3, giờ cắt Caffeine và lên thực đơn 7 ngày từ 22 mã Hạt – Đồ ăn nhẹ – Cacao ROAR.',
              'Personalize daily nut grams, plant protein, Omega-3, safe caffeine curfew, and a full 7-day plan mapped to live ROAR SKUs.'
            )}
          </p>
        </div>
        <Link
          to={localePath('/combo-tiet-kiem')}
          className="px-3.5 py-2 rounded-lg border border-[#00552B]/25 dark:border-[#C6A667]/35 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/8 transition-colors self-start md:self-auto"
        >
          {t('Tự Chọn Combo (-15%) →', 'Mix & Match Builder →')}
        </Link>
      </header>

      {/* Goal Selector */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {(Object.values(GOAL_CONFIGS) as GoalConfig[]).map((g) => {
          const active = goal === g.id;
          const Icon =
            g.id === 'gym'
              ? Dumbbell
              : g.id === 'maternity'
                ? Heart
                : g.id === 'eat_clean'
                  ? Leaf
                  : g.id === 'keto'
                    ? Flame
                    : Coffee;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => {
                setGoal(g.id);
                setExcludedSkus({});
                if (g.id === 'maternity') setCaffeinePref('decaf');
              }}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer space-y-1.5 ${
                active
                  ? 'bg-[#00552B] border-[#00552B] text-white shadow-md'
                  : 'bg-white dark:bg-[#16221C] border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-[#C6A667]' : 'text-[#00552B] dark:text-[#C6A667]'}`} />
              <p className="text-xs sm:text-sm font-bold leading-snug">{lang === 'vi' ? g.labelVi : g.labelEn}</p>
              <p className={`text-[11px] line-clamp-2 ${active ? 'text-white/80' : 'text-[#202020]/60 dark:text-[#F1EFEA]/60'}`}>
                {lang === 'vi' ? g.descVi : g.descEn}
              </p>
            </button>
          );
        })}
      </section>

      {/* Personalization Controls + Daily Macro KPIs */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <span>{t('Tùy chỉnh chỉ số cá nhân', 'Personalize Your Profile')}</span>
          </h2>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#202020]/75 dark:text-[#F1EFEA]/75">{t('Cân nặng hiện tại', 'Body Weight')}</span>
              <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">{weightKg} kg</span>
            </div>
            <input
              type="range"
              min={42}
              max={110}
              value={weightKg}
              onChange={(e) => setWeightKg(Number(e.target.value))}
              className="w-full accent-[#00552B] cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {([
              { id: 'light', vi: 'Vận động nhẹ', en: 'Light' },
              { id: 'moderate', vi: 'Trung bình', en: 'Moderate' },
              { id: 'active', vi: 'Tập luyện cao', en: 'Active' },
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setActivity(opt.id)}
                className={`py-2 px-2 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                  activity === opt.id
                    ? 'bg-[#00552B] border-[#00552B] text-white'
                    : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/12 dark:border-white/15'
                }`}
              >
                {lang === 'vi' ? opt.vi : opt.en}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70 block">
                {t('Mức độ dung nạp Caffeine', 'Caffeine Tolerance')}
              </label>
              <select
                value={caffeinePref}
                onChange={(e) => setCaffeinePref(e.target.value as CaffeinePref)}
                className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs focus:outline-none focus:border-[#00552B]"
              >
                <option value="normal">{t('Bình thường (1–2 ly/ngày)', 'Normal (1–2 cups/day)')}</option>
                <option value="sensitive">{t('Nhạy cảm (≤ 120mg/ngày)', 'Sensitive (≤ 120mg/day)')}</option>
                <option value="decaf">{t('Không Caffeine (Chỉ Hạt & Cacao)', 'Caffeine-Free (Nuts & Cacao)')}</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70 block">
                {t('Giờ đi ngủ dự kiến', 'Target Bedtime')}
              </label>
              <select
                value={bedtimeHour}
                onChange={(e) => setBedtimeHour(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs focus:outline-none focus:border-[#00552B]"
              >
                <option value={21}>21:00</option>
                <option value={22}>22:00</option>
                <option value={23}>23:00</option>
                <option value={24}>00:00</option>
              </select>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#003D25] text-white rounded-2xl p-5 flex flex-col justify-between gap-4 border border-[#C6A667]/30">
          <div className="space-y-1">
            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#C6A667]">
              {t('Chỉ tiêu Dinh Dưỡng Hằng Ngày Gợi Ý', 'Recommended Daily Targets')}
            </p>
            <h2 className="text-lg sm:text-xl font-bold">
              {lang === 'vi' ? cfg.labelVi : cfg.labelEn}
            </h2>
            <p className="text-xs text-white/75">{lang === 'vi' ? cfg.descVi : cfg.descEn}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-white/10 p-3 border border-white/10">
              <p className="text-[11px] text-white/70">{t('Khẩu phần hạt/ngày', 'Daily Nuts')}</p>
              <p className="text-xl font-bold font-mono text-[#F3D79B] tabular-nums mt-0.5">{metrics.dailyGrams}g</p>
              <p className="text-[10px] text-white/65 tabular-nums">~{metrics.dailyKcal} kcal</p>
            </div>
            <div className="rounded-xl bg-white/10 p-3 border border-white/10">
              <p className="text-[11px] text-white/70">{t('Đạm thực vật', 'Plant Protein')}</p>
              <p className="text-xl font-bold font-mono text-white tabular-nums mt-0.5">{metrics.dailyProtein}g</p>
              <p className="text-[10px] text-white/65">{t('Từ hạt & ngũ cốc', 'From nuts & seeds')}</p>
            </div>
            <div className="rounded-xl bg-white/10 p-3 border border-white/10">
              <p className="text-[11px] text-white/70">Omega-3 / Fat</p>
              <p className="text-xl font-bold font-mono text-white tabular-nums mt-0.5">{metrics.dailyOmega}g</p>
              <p className="text-[10px] text-white/65">{t('Chất béo tốt', 'Healthy lipids')}</p>
            </div>
            <div className="rounded-xl bg-white/10 p-3 border border-white/10">
              <p className="text-[11px] text-white/70 inline-flex items-center gap-1">
                <Clock className="w-3 h-3 text-[#C6A667]" />
                <span>{t('Ngừng Caffeine', 'Caffeine Cutoff')}</span>
              </p>
              <p className="text-xl font-bold font-mono text-[#F3D79B] tabular-nums mt-0.5">
                {metrics.cafCap === 0 ? '0 mg' : `${metrics.cutoffHour}:00`}
              </p>
              <p className="text-[10px] text-white/65 tabular-nums">
                {metrics.cafCap === 0 ? t('Không dùng cà phê', 'Zero caffeine') : `≤ ${metrics.cafCap} mg/${t('ngày', 'day')}`}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content: 7-Day Pairing Table (8 cols) + 1-Tap Weekly Basket (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-3">
          <h2 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#C6A667]" />
            <span>{t('Lịch Trình Sáng & Chiều Trong 7 Ngày', '7-Day Morning & Afternoon Pairing Schedule')}</span>
          </h2>

          {loading ? (
            <div className="py-10 text-center text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
              {t('Đang lập thực đơn từ kho sản phẩm ROAR...', 'Generating your 7-day plan...')}
            </div>
          ) : (
            <div className="space-y-2.5">
              {weekDays.map((day, idx) => (
                <div
                  key={day.dayVi}
                  className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3.5"
                >
                  <div className="sm:w-20 shrink-0">
                    <span className="text-xs font-mono font-bold uppercase text-[#00552B] dark:text-[#C6A667]">
                      {lang === 'vi' ? day.dayVi : day.dayEn}
                    </span>
                    <p className="text-[10px] text-[#202020]/55 dark:text-white/55 tabular-nums">
                      {t(`Ngày ${idx + 1}/7`, `Day ${idx + 1}/7`)}
                    </p>
                  </div>

                  <div className="flex-1 min-w-0 space-y-2">
                    <p className="text-xs sm:text-sm font-semibold text-[#202020] dark:text-[#F1EFEA]">
                      {lang === 'vi' ? day.noteVi : day.noteEn}
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5">
                      {day.morningProduct && (
                        <Link
                          to={localePath(`/product/${day.morningProduct.slug}`)}
                          className="inline-flex items-center gap-2 pr-2.5 py-1 pl-1 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B] transition-colors"
                        >
                          <div className="w-7 h-7 rounded overflow-hidden shrink-0">
                            <MediaImage imageKey={day.morningProduct.image_key} alt={day.morningProduct.name_vi} className="w-full h-full object-cover" />
                          </div>
                          <span className="text-[11px] font-medium text-[#202020] dark:text-[#F1EFEA]">
                            <strong className="text-[#00552B] dark:text-[#C6A667]">{t('Sáng:', 'AM:')}</strong>{' '}
                            {lang === 'vi' ? day.morningProduct.name_vi : day.morningProduct.name_en}
                          </span>
                        </Link>
                      )}
                      {day.afternoonProduct && (
                        <Link
                          to={localePath(`/product/${day.afternoonProduct.slug}`)}
                          className="inline-flex items-center gap-2 pr-2.5 py-1 pl-1 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B] transition-colors"
                        >
                          <div className="w-7 h-7 rounded overflow-hidden shrink-0">
                            <MediaImage imageKey={day.afternoonProduct.image_key} alt={day.afternoonProduct.name_vi} className="w-full h-full object-cover" />
                          </div>
                          <span className="text-[11px] font-medium text-[#202020] dark:text-[#F1EFEA]">
                            <strong className="text-[#00552B] dark:text-[#C6A667]">{t('Chiều:', 'PM:')}</strong>{' '}
                            {lang === 'vi' ? day.afternoonProduct.name_vi : day.afternoonProduct.name_en}
                          </span>
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Weekly 1-Tap Shopping Basket */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-white dark:bg-[#16221C] rounded-2xl border border-[#00552B]/20 dark:border-[#C6A667]/30 p-4 sm:p-5 space-y-4">
          <div className="border-b border-[#202020]/10 dark:border-white/10 pb-3">
            <h2 className="text-sm sm:text-base font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-1.5">
              <ShoppingBag className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <span>{t('Giỏ Thực Đơn 7 Ngày Đề Xuất', 'Recommended 7-Day Basket')}</span>
            </h2>
            <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5">
              {t('Tích chọn hoặc bỏ bớt món trước khi thêm cả bộ vào giỏ', 'Customize items before adding the full bundle')}
            </p>
          </div>

          <div className="space-y-2">
            {weeklyBasket.map((p) => {
              const checked = !excludedSkus[p.sku];
              const v = p.variants?.[0];
              const priceVnd = v?.priceVnd || p.price_vnd;
              return (
                <label
                  key={p.sku}
                  className={`flex items-center gap-2.5 p-2 rounded-xl border cursor-pointer transition-colors ${
                    checked
                      ? 'bg-[#F8F5EF]/80 dark:bg-[#0E1512] border-[#00552B]/25 dark:border-[#C6A667]/30'
                      : 'opacity-55 border-[#202020]/10 dark:border-white/10'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setExcludedSkus((prev) => ({ ...prev, [p.sku]: !prev[p.sku] }))
                    }
                    className="accent-[#00552B] w-4 h-4 shrink-0"
                  />
                  <div className="w-10 h-10 rounded-md overflow-hidden shrink-0 bg-white">
                    <MediaImage imageKey={p.image_key} alt={p.name_vi} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] truncate">
                      {lang === 'vi' ? p.name_vi : p.name_en}
                    </p>
                    <p className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                      {formatPrice(priceVnd)}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>

          <div className="space-y-1.5 pt-3 border-t border-[#202020]/10 dark:border-white/10 text-xs">
            <div className="flex items-center justify-between text-[#202020]/70 dark:text-[#F1EFEA]/70">
              <span>{t(`Tạm tính (${selectedBasketItems.length} món)`, `Subtotal (${selectedBasketItems.length} items)`)}</span>
              <span className="font-mono tabular-nums">{formatPrice(basketSubtotalVnd)}</span>
            </div>
            {basketVoucherCode && (
              <div className="flex items-center justify-between font-semibold text-[#00552B] dark:text-[#C6A667]">
                <span>{t(`Tự áp mã ${basketVoucherCode}`, `Auto code ${basketVoucherCode}`)}</span>
                <span className="font-mono tabular-nums">-{formatPrice(basketDiscountVnd)}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-sm font-bold pt-1 text-[#202020] dark:text-[#F1EFEA]">
              <span>{t('Tổng ước tính cả tuần', 'Estimated Weekly Total')}</span>
              <span className="text-base font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {formatPrice(Math.max(0, basketSubtotalVnd - basketDiscountVnd))}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={selectedBasketItems.length === 0}
            onClick={handleAddWeeklyBasket}
            className="w-full py-3 px-4 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-45 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Check className="w-4 h-4" />
            <span>
              {basketVoucherCode
                ? t(`Mua trọn bộ 7 ngày (${basketVoucherCode})`, `Add 7-Day Bundle (${basketVoucherCode})`)
                : t('Thêm các món đã chọn vào giỏ', 'Add Selected to Cart')}
            </span>
          </button>
        </aside>
      </div>
    </div>
  );
};
