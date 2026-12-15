import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Coffee,
  Compass,
  Download,
  Droplets,
  Flame,
  HeartPulse,
  HelpCircle,
  Leaf,
  MapPin,
  Mountain,
  Package,
  Share2,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Thermometer,
  Ticket,
  Users,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { MediaImage } from '../components/MediaImage';
import { exportViralStoryCardPng } from '../lib/viralResultCardExporter';

/* ============================================================================
 * 1. COFFEE CALORIE, SUGAR & MACRO CUSTOMIZER (/tinh-calo-ly-ca-phe)
 * ============================================================================ */

interface CupBaseOption {
  id: string;
  nameVi: string;
  nameEn: string;
  ml: number;
  kcal: number;
  caffeineMg: number;
  color: string;
  noteVi: string;
}

interface MilkOption {
  id: string;
  nameVi: string;
  nameEn: string;
  ml: number;
  kcal: number;
  sugarG: number;
  fatG: number;
  proteinG: number;
  carbsG: number;
  color: string;
  ketoOk: boolean;
}

interface SweetenerOption {
  id: string;
  nameVi: string;
  nameEn: string;
  kcal: number;
  sugarG: number;
  carbsG: number;
  ketoOk: boolean;
}

interface ToppingOption {
  id: string;
  nameVi: string;
  nameEn: string;
  kcal: number;
  sugarG: number;
  fatG: number;
  proteinG: number;
  carbsG: number;
  layerColor: string;
  ketoOk: boolean;
}

const CUP_BASES: CupBaseOption[] = [
  { id: 'phin_robusta', nameVi: 'Cốt Phin Robusta (45ml)', nameEn: 'Robusta Phin Base (45ml)', ml: 45, kcal: 4, caffeineMg: 145, color: '#2B160B', noteVi: 'Đậm đắng, tỉnh táo mạnh' },
  { id: 'espresso_double', nameVi: 'Double Espresso (60ml)', nameEn: 'Double Espresso (60ml)', ml: 60, kcal: 5, caffeineMg: 126, color: '#3B1F11', noteVi: 'Cân bằng, crema dày' },
  { id: 'cold_brew', nameVi: 'Cold Brew ủ lạnh (150ml)', nameEn: 'Cold Brew Concentrate (150ml)', ml: 150, kcal: 6, caffeineMg: 165, color: '#4A2816', noteVi: 'Êm bụng, ít acid, mát lạnh' },
  { id: 'pourover_arabica', nameVi: 'Pour-Over Arabica (220ml)', nameEn: 'Arabica Pour-Over (220ml)', ml: 220, kcal: 3, caffeineMg: 95, color: '#69361A', noteVi: 'Thơm hoa quả, siêu nhẹ calo' },
];

const MILK_OPTIONS: MilkOption[] = [
  { id: 'none', nameVi: 'Không sữa (Đen mộc)', nameEn: 'No Milk (Black)', ml: 0, kcal: 0, sugarG: 0, fatG: 0, proteinG: 0, carbsG: 0, color: 'transparent', ketoOk: true },
  { id: 'condensed_30', nameVi: 'Sữa đặc có đường (30ml)', nameEn: 'Sweetened Condensed Milk (30ml)', ml: 30, kcal: 125, sugarG: 21, fatG: 3.3, proteinG: 2.8, carbsG: 21.5, color: '#F6E7C8', ketoOk: false },
  { id: 'condensed_50', nameVi: 'Sữa đặc nhiều kiểu Bạc Xỉu (50ml)', nameEn: 'Heavy Condensed Milk (50ml)', ml: 50, kcal: 208, sugarG: 35, fatG: 5.5, proteinG: 4.6, carbsG: 36, color: '#F3DFB5', ketoOk: false },
  { id: 'fresh_unsweet', nameVi: 'Sữa tươi không đường (120ml)', nameEn: 'Unsweetened Fresh Milk (120ml)', ml: 120, kcal: 74, sugarG: 5.8, fatG: 3.9, proteinG: 3.8, carbsG: 5.8, color: '#FAF6EE', ketoOk: false },
  { id: 'oat_milk', nameVi: 'Sữa Yến Mạch Barista (120ml)', nameEn: 'Barista Oat Milk (120ml)', ml: 120, kcal: 72, sugarG: 4.2, fatG: 3.0, proteinG: 1.5, carbsG: 9.5, color: '#EFE6D5', ketoOk: false },
  { id: 'almond_unsweet', nameVi: 'Sữa Hạnh Nhân không đường (120ml)', nameEn: 'Unsweetened Almond Milk (120ml)', ml: 120, kcal: 22, sugarG: 0.2, fatG: 1.8, proteinG: 0.8, carbsG: 0.8, color: '#F5EFE4', ketoOk: true },
  { id: 'heavy_cream', nameVi: 'Whipping Cream Keto (25ml)', nameEn: 'Keto Heavy Cream (25ml)', ml: 25, kcal: 86, sugarG: 0.7, fatG: 9.1, proteinG: 0.5, carbsG: 0.7, color: '#FFFDF7', ketoOk: true },
];

const SWEETENERS: SweetenerOption[] = [
  { id: 'none', nameVi: '0% Đường (Chuẩn mộc)', nameEn: '0% Sugar (Pure)', kcal: 0, sugarG: 0, carbsG: 0, ketoOk: true },
  { id: 'sugar_10', nameVi: 'Ít ngọt · 10g đường / syrup', nameEn: 'Light Sweet · 10g Sugar', kcal: 40, sugarG: 10, carbsG: 10, ketoOk: false },
  { id: 'sugar_20', nameVi: 'Ngọt vừa · 20g đường / syrup', nameEn: 'Regular Sweet · 20g Sugar', kcal: 80, sugarG: 20, carbsG: 20, ketoOk: false },
  { id: 'caramel_25', nameVi: 'Syrup Caramel / Hazelnut (25ml)', nameEn: 'Caramel / Hazelnut Syrup (25ml)', kcal: 96, sugarG: 24, carbsG: 24, ketoOk: false },
  { id: 'monk_fruit', nameVi: 'Đường La Hán Quả / Stevia (0 kcal)', nameEn: 'Monk Fruit / Stevia (0 kcal)', kcal: 0, sugarG: 0, carbsG: 0, ketoOk: true },
];

const TOPPINGS: ToppingOption[] = [
  { id: 'salted_cream', nameVi: 'Kem Muối Biển (40ml)', nameEn: 'Salted Cream Foam (40ml)', kcal: 138, sugarG: 8.5, fatG: 10.2, proteinG: 1.4, carbsG: 9.2, layerColor: '#FFF6E3', ketoOk: false },
  { id: 'egg_foam', nameVi: 'Kem Trứng Hà Nội (45ml)', nameEn: 'Egg Cream Foam (45ml)', kcal: 165, sugarG: 14, fatG: 9.5, proteinG: 4.2, carbsG: 15, layerColor: '#FDE89D', ketoOk: false },
  { id: 'coconut_cream', nameVi: 'Cốt Dừa Đá Xay (50ml)', nameEn: 'Coconut Cream (50ml)', kcal: 145, sugarG: 11, fatG: 10.5, proteinG: 1.1, carbsG: 12, layerColor: '#F7F3EA', ketoOk: false },
  { id: 'cacao_dust', nameVi: 'Rắc Bột Cacao Nguyên Chất (5g)', nameEn: 'Pure Cacao Powder (5g)', kcal: 12, sugarG: 0.1, fatG: 0.7, proteinG: 1.0, carbsG: 2.8, layerColor: '#5B3420', ketoOk: true },
  { id: 'mct_oil', nameVi: 'Dầu MCT Bulletproof (10ml)', nameEn: 'MCT Oil (10ml)', kcal: 82, sugarG: 0, fatG: 9.3, proteinG: 0, carbsG: 0, layerColor: '#E8C56E', ketoOk: true },
];

export const CoffeeCalorieMacroPage: React.FC = () => {
  const { t, lang, localePath } = useI18n();
  const { addToCart, setCartOpen, formatPrice, showToast, setPendingVoucherCode } = useStore();
  const [baseId, setBaseId] = useState('phin_robusta');
  const [milkId, setMilkId] = useState('condensed_30');
  const [sweetId, setSweetId] = useState('none');
  const [selectedToppings, setSelectedToppings] = useState<string[]>([]);
  const [withIce, setWithIce] = useState(true);
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [exportingStory, setExportingStory] = useState(false);
  const [unlockedCalorieVoucher, setUnlockedCalorieVoucher] = useState(false);

  useEffect(() => {
    fetchProductsWithFallback(new URLSearchParams())
      .then((list) => setCatalog((list || []).filter((p) => p.status === 'active')))
      .catch(() => {});
  }, []);

  const base = CUP_BASES.find((b) => b.id === baseId) || CUP_BASES[0];
  const milk = MILK_OPTIONS.find((m) => m.id === milkId) || MILK_OPTIONS[0];
  const sweet = SWEETENERS.find((s) => s.id === sweetId) || SWEETENERS[0];
  const activeToppings = TOPPINGS.filter((tp) => selectedToppings.includes(tp.id));

  const totals = useMemo(() => {
    const kcal = Math.round(base.kcal + milk.kcal + sweet.kcal + activeToppings.reduce((s, x) => s + x.kcal, 0));
    const sugarG = Number((milk.sugarG + sweet.sugarG + activeToppings.reduce((s, x) => s + x.sugarG, 0)).toFixed(1));
    const fatG = Number((milk.fatG + activeToppings.reduce((s, x) => s + x.fatG, 0)).toFixed(1));
    const proteinG = Number((milk.proteinG + activeToppings.reduce((s, x) => s + x.proteinG, 0)).toFixed(1));
    const carbsG = Number((milk.carbsG + sweet.carbsG + activeToppings.reduce((s, x) => s + x.carbsG, 0)).toFixed(1));
    const sugarCubes = Number((sugarG / 4).toFixed(1));
    const walkMinutes = Math.round(kcal / 4.2);
    const isKeto = milk.ketoOk && sweet.ketoOk && activeToppings.every((x) => x.ketoOk) && carbsG <= 5;
    const isEatClean = kcal <= 110 && sugarG <= 6;
    const isLowSugar = sugarG <= 5;
    return { kcal, sugarG, fatG, proteinG, carbsG, sugarCubes, walkMinutes, isKeto, isEatClean, isLowSugar };
  }, [base, milk, sweet, activeToppings]);

  const toggleTopping = (id: string) => {
    setSelectedToppings((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const applyEatCleanSwap = () => {
    setMilkId('almond_unsweet');
    setSweetId('monk_fruit');
    setSelectedToppings(['cacao_dust']);
    showToast(t('Đã chuyển sang công thức Eat-Clean giảm hơn 75% đường & calo!', 'Switched to Eat-Clean recipe cutting 75%+ sugar & calories!'));
  };

  const handleExportCalorieStory = async () => {
    setExportingStory(true);
    try {
      const verdictBadge = totals.isKeto
        ? 'CHUẨN KETO & EAT-CLEAN'
        : totals.isEatClean
          ? 'CHUẨN EAT-CLEAN NHẸ CALO'
          : totals.sugarG >= 22
            ? 'CẢNH BÁO ĐƯỜNG CAO'
            : 'NĂNG LƯỢNG CÂN BẰNG';
      const verdictTone = totals.sugarG >= 22 ? 'rose' : totals.isEatClean ? 'emerald' : 'amber';
      const verdictSummary =
        totals.kcal <= 60
          ? 'Ly cà phê siêu nhẹ calo, giữ nguyên chất chống oxy hóa hỗ trợ tỉnh táo và đốt mỡ.'
          : totals.sugarG >= 22
            ? `Lượng đường ${totals.sugarG}g đã gần chạm ngưỡng WHO (25g/ngày). Đổi sang ROAR Rang Mộc 0g đường ngay!`
            : `Tương đương ${totals.walkMinutes} phút đi bộ nhanh. Phối cùng cà phê rang mộc ROAR để kiểm soát đường tốt hơn.`;

      await exportViralStoryCardPng({
        kicker: 'ROAR NUTRITION LAB · BẢNG CALO LY CÀ PHÊ',
        title: `${base.nameVi} · ${milk.nameVi}`,
        heroValue: `${totals.kcal}`,
        heroUnit: 'kcal / ly',
        verdictBadge,
        verdictTone,
        verdictSummary,
        metrics: [
          {
            label: 'Lượng đường (≈ viên đường trắng)',
            value: `${totals.sugarG}g (${totals.sugarCubes} viên)`,
            accent: totals.sugarG >= 20 ? 'rose' : 'emerald',
          },
          {
            label: 'Đi bộ nhanh tiêu hao năng lượng',
            value: `${totals.walkMinutes} phút`,
            accent: 'gold',
          },
          {
            label: 'Hàm lượng Caffeine ước tính',
            value: `${base.caffeineMg} mg`,
            accent: 'amber',
          },
        ],
        targetUrl: 'https://roarcoffee.vn/mua-ngay?utm_source=story_calo&utm_medium=social_card&ref=ROARCALO30',
        voucherCode: 'ROARCALO30',
        voucherSubtitle: 'Giảm ngay 30.000₫ đơn cà phê rang mộc ROAR',
        ctaLine: 'Quét QR hoặc vào roarcoffee.vn/mua-ngay · 100% Rang Mộc 0g đường',
        fileSlug: `calo-${totals.kcal}kcal`,
      });
      setPendingVoucherCode('ROARCALO30');
      setUnlockedCalorieVoucher(true);
      showToast(
        t(
          'Đã tải ảnh Story 9:16 và mở khóa mã giảm 30K: ROARCALO30!',
          '9:16 Story PNG downloaded & 30K voucher ROARCALO30 unlocked!'
        )
      );
    } catch {
      showToast(t('Không thể tạo ảnh lúc này, vui lòng thử lại.', 'Could not generate image right now.'));
    } finally {
      setExportingStory(false);
    }
  };

  const handleShareCalorieResult = async () => {
    const shareUrl = 'https://roarcoffee.vn/tinh-calo-ly-ca-phe?utm_source=user_share&utm_medium=viral_tool&utm_campaign=calo_check';
    const shareText = `Ly ${base.nameVi} (${milk.nameVi}) của mình có ${totals.kcal} kcal & ${totals.sugarG}g đường (≈ ${totals.sugarCubes} viên đường trắng, cần đi bộ ${totals.walkMinutes} phút)! Thử tự tính ly của bạn tại đây:`;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: 'Tính Calo Ly Cà Phê — ROAR COFFEE®', text: shareText, url: shareUrl });
        return;
      }
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      showToast(t('Đã sao chép kết quả kèm link — dán gửi bạn bè ngay!', 'Result & link copied — paste to share!'));
    } catch {
      // user cancelled share dialog
    }
  };

  const healthyRecommendations = useMemo(() => {
    return catalog
      .filter((p) => p.category === 'roasted' || p.category === 'nuts_snacks_cacao' || p.category === 'drip_bag')
      .filter((p) => /arabica|cacao|macca|điều|hạnh nhân|signature|phin/i.test(`${p.name_vi} ${p.coffee_type}`))
      .slice(0, 3);
  }, [catalog]);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <div className="rounded-3xl bg-[#003D25] text-white p-6 sm:p-8 border border-[#C6A667]/30 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
            ROAR NUTRITION LAB · MACRO & CALORIE BUILDER
          </p>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold">
            {t('Tính Calo, Lượng Đường & Macro Theo Ly Cà Phê', 'Coffee Cup Calorie, Sugar & Macro Customizer')}
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
            {t(
              'Phối trực quan từng lớp cốt cà phê, sữa, đường và kem topping để biết chính xác bao nhiêu Kcal, mấy viên đường trắng và độ phù hợp Eat-Clean / Keto.',
              'Build your exact cup layer by layer to calculate Kcal, sugar cubes, macros, and Eat-Clean / Keto compatibility.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={applyEatCleanSwap}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d5b578] text-[#111111] text-xs font-bold cursor-pointer transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            <span>{t('Tối ưu Eat-Clean (-75% Calo)', 'Auto Eat-Clean Swap')}</span>
          </button>
          <Link
            to={localePath('/dinh-duong-7-ngay')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-semibold transition-colors"
          >
            <span>{t('Thực đơn 7 ngày', '7-Day Planner')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Builder Controls */}
        <div className="lg:col-span-7 space-y-5">
          <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-2">
                <Coffee className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                {t('1. Chọn cốt cà phê ROAR nguyên chất', '1. Choose Coffee Base')}
              </h2>
              <button
                type="button"
                onClick={() => setWithIce((v) => !v)}
                className={`px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer ${
                  withIce
                    ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-400 text-sky-800 dark:text-sky-200'
                    : 'border-[#202020]/15 dark:border-white/15 text-[#202020]/70 dark:text-[#F1EFEA]/70'
                }`}
              >
                {withIce ? t('Đang chọn: Uống Đá', 'Iced') : t('Đang chọn: Uống Nóng', 'Hot')}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CUP_BASES.map((opt) => {
                const active = baseId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBaseId(opt.id)}
                    className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#00552B]/8 dark:bg-[#C6A667]/15 border-[#00552B] dark:border-[#C6A667]'
                        : 'border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40'
                    }`}
                  >
                    <p className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA]">{lang === 'en' ? opt.nameEn : opt.nameVi}</p>
                    <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5 tabular-nums">
                      {opt.kcal} kcal · {opt.caffeineMg}mg caffeine · {opt.noteVi}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-2">
              <Droplets className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              {t('2. Chọn loại sữa phối hợp', '2. Choose Milk / Creamer')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {MILK_OPTIONS.map((opt) => {
                const active = milkId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMilkId(opt.id)}
                    className={`text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#00552B] text-white border-[#00552B]'
                        : 'border-[#202020]/10 dark:border-white/10 text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{lang === 'en' ? opt.nameEn : opt.nameVi}</span>
                      <span className={`font-mono text-[11px] tabular-nums ${active ? 'text-[#C6A667]' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
                        +{opt.kcal} kcal
                      </span>
                    </div>
                    <p className={`text-[10.5px] mt-0.5 tabular-nums ${active ? 'text-emerald-100' : 'text-[#202020]/55 dark:text-[#F1EFEA]/55'}`}>
                      {t('Đường', 'Sugar')}: {opt.sugarG}g · {t('Béo', 'Fat')}: {opt.fatG}g · {t('Đạm', 'Protein')}: {opt.proteinG}g
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
            <div className="space-y-2.5">
              <h2 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                {t('3. Mức đường / Syrup bổ sung', '3. Sweetener / Syrup')}
              </h2>
              <div className="flex flex-wrap gap-2">
                {SWEETENERS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSweetId(opt.id)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                      sweetId === opt.id
                        ? 'bg-[#C6A667] text-[#111111] border-[#C6A667] font-bold'
                        : 'border-[#202020]/12 dark:border-white/15 text-[#202020] dark:text-[#F1EFEA] hover:border-[#C6A667]'
                    }`}
                  >
                    {lang === 'en' ? opt.nameEn : opt.nameVi}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 pt-3 border-t border-[#202020]/8 dark:border-white/10">
              <h2 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                {t('4. Topping / Lớp kem phủ (Chọn nhiều)', '4. Optional Foams & Toppings')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {TOPPINGS.map((tp) => {
                  const active = selectedToppings.includes(tp.id);
                  return (
                    <button
                      key={tp.id}
                      type="button"
                      onClick={() => toggleTopping(tp.id)}
                      className={`text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#00552B]/10 dark:bg-[#C6A667]/15 border-[#00552B] dark:border-[#C6A667] font-semibold'
                          : 'border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40'
                      }`}
                    >
                      <span className="truncate">{lang === 'en' ? tp.nameEn : tp.nameVi}</span>
                      <span className="font-mono text-[11px] text-[#00552B] dark:text-[#C6A667] tabular-nums shrink-0">
                        +{tp.kcal} kcal
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* Right: Visual Layered Cup + Nutrition Label */}
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-[116px]">
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-5 shadow-sm">
            <div className="flex items-center gap-5">
              {/* Interactive Layered SVG Cup */}
              <div className="w-28 h-40 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 120 165" className="w-full h-full drop-shadow-sm" aria-label="Layered coffee cup preview">
                  <defs>
                    <clipPath id="roarCupClip">
                      <path d="M22 28 L98 28 L88 148 Q87 156 79 156 L41 156 Q33 156 32 148 Z" />
                    </clipPath>
                  </defs>
                  {/* Glass body */}
                  <g clipPath="url(#roarCupClip)">
                    <rect x="18" y="24" width="84" height="136" fill="#EDE7DC" fillOpacity="0.35" />
                    {/* Milk bottom layer if selected */}
                    {milk.ml > 0 && (
                      <rect x="18" y="102" width="84" height="58" fill={milk.color} />
                    )}
                    {/* Coffee layer */}
                    <rect
                      x="18"
                      y={activeToppings.length > 0 ? 58 : 44}
                      width="84"
                      height={milk.ml > 0 ? (activeToppings.length > 0 ? 48 : 62) : 114}
                      fill={base.color}
                      fillOpacity="0.94"
                    />
                    {/* Top foam/topping layer */}
                    {activeToppings.length > 0 && (
                      <rect x="18" y="34" width="84" height="26" fill={activeToppings[0].layerColor} />
                    )}
                    {/* Ice cubes */}
                    {withIce && (
                      <g fill="#FFFFFF" fillOpacity="0.32" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1">
                        <rect x="34" y="48" width="18" height="18" rx="3" transform="rotate(-12 43 57)" />
                        <rect x="62" y="54" width="19" height="19" rx="3" transform="rotate(14 71 63)" />
                        <rect x="48" y="76" width="17" height="17" rx="3" transform="rotate(-6 56 84)" />
                      </g>
                    )}
                  </g>
                  {/* Cup outline & rim */}
                  <path
                    d="M22 28 L98 28 L88 148 Q87 156 79 156 L41 156 Q33 156 32 148 Z"
                    fill="none"
                    stroke="#00552B"
                    strokeWidth="2.5"
                  />
                  <ellipse cx="60" cy="28" rx="38" ry="5" fill="none" stroke="#C6A667" strokeWidth="2" />
                </svg>
              </div>

              <div className="flex-1 min-w-0 space-y-2">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#202020]/55 dark:text-[#F1EFEA]/55">
                  {t('Tổng năng lượng ly này', 'Total Cup Energy')}
                </p>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-4xl font-mono font-extrabold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                    {totals.kcal}
                  </span>
                  <span className="text-xs font-semibold text-[#202020]/65 dark:text-[#F1EFEA]/65">kcal</span>
                </div>
                <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 tabular-nums">
                  ≈ {totals.sugarCubes} {t('viên đường trắng (4g/viên)', 'sugar cubes (4g ea)')} ·{' '}
                  {totals.walkMinutes} {t('phút đi bộ tiêu hao', 'min brisk walk')}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1 text-[11px] font-semibold">
                  {totals.isEatClean && (
                    <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200">
                      ✓ Eat-Clean
                    </span>
                  )}
                  {totals.isKeto && (
                    <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200">
                      ✓ Keto-Friendly
                    </span>
                  )}
                  {totals.isLowSugar && (
                    <span className="px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-900/50 text-sky-900 dark:text-sky-200">
                      ✓ Ít đường
                    </span>
                  )}
                  {totals.sugarG >= 20 && (
                    <span className="px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-900/50 text-rose-800 dark:text-rose-200">
                      ! Đường cao ({totals.sugarG}g)
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Macro Breakdown Grid */}
            <div className="grid grid-cols-4 gap-2 pt-3 border-t border-[#202020]/10 dark:border-white/10 text-center tabular-nums">
              <div className="p-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
                <p className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55">{t('Đường', 'Sugar')}</p>
                <p className="text-sm font-mono font-bold text-[#202020] dark:text-white">{totals.sugarG}g</p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
                <p className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55">{t('Carbs', 'Carbs')}</p>
                <p className="text-sm font-mono font-bold text-[#202020] dark:text-white">{totals.carbsG}g</p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
                <p className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55">{t('Chất béo', 'Fat')}</p>
                <p className="text-sm font-mono font-bold text-[#202020] dark:text-white">{totals.fatG}g</p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
                <p className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55">{t('Đạm', 'Protein')}</p>
                <p className="text-sm font-mono font-bold text-[#202020] dark:text-white">{totals.proteinG}g</p>
              </div>
            </div>

            <div className="rounded-xl bg-[#00552B]/6 dark:bg-[#C6A667]/10 border border-[#00552B]/15 dark:border-[#C6A667]/25 p-3.5 text-xs space-y-1">
              <p className="font-bold text-[#003D25] dark:text-[#C6A667] flex items-center gap-1.5">
                <HeartPulse className="w-3.5 h-3.5" />
                {t('Nhận xét chuyên gia dinh dưỡng ROAR', 'ROAR Nutrition Insight')}
              </p>
              <p className="text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed">
                {totals.kcal <= 60
                  ? t(
                      'Ly cà phê siêu nhẹ calo, giữ nguyên chất chống oxy hóa Chlorogenic Acid hỗ trợ đốt mỡ trước buổi tập!',
                      'Ultra-low calorie cup preserving natural antioxidants — great pre-workout fuel.'
                    )
                  : totals.sugarG >= 22
                    ? t(
                        `Lượng đường ${totals.sugarG}g đã gần bằng mức khuyến nghị cả ngày của WHO (25g). Hãy thử giảm một nửa sữa đặc hoặc đổi sang ROAR Rang Mộc kết hợp hạt dinh dưỡng không đường.`,
                        `${totals.sugarG}g sugar approaches the full WHO daily limit (25g). Try cutting condensed milk in half or pairing black ROAR coffee with roasted nuts.`
                      )
                    : t(
                        'Mức năng lượng cân bằng cho bữa sáng văn phòng. Kết hợp thêm 20g hạt Macca hoặc Điều ROAR để no lâu và ổn định đường huyết.',
                        'Balanced morning energy. Pair with 20g ROAR Macadamia or Cashews for steady blood sugar.'
                      )}
              </p>
            </div>

            {/* Viral 9:16 Story Card + Auto-Unlock Voucher 30K */}
            <div className="rounded-2xl bg-[#003D25] text-white p-4 border border-[#C6A667]/35 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#C6A667] font-bold">
                    {t('STORY 9:16 + QUÀ TẶNG 30.000₫', '9:16 STORY CARD + 30K VOUCHER')}
                  </p>
                  <p className="text-xs text-emerald-100/90 mt-0.5 leading-snug">
                    {t(
                      'Xuất thẻ kết quả 9:16 kèm mã QR đăng TikTok/Story để tự động mở khóa mã giảm 30K: ROARCALO30.',
                      'Export your 9:16 result card with QR to automatically unlock voucher ROARCALO30 (-30K).'
                    )}
                  </p>
                </div>
                <Ticket className="w-5 h-5 text-[#C6A667] shrink-0 mt-0.5" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleExportCalorieStory}
                  disabled={exportingStory}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d6b676] text-[#111111] text-xs font-bold cursor-pointer transition-colors disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {exportingStory
                      ? t('Đang xuất ảnh...', 'Exporting...')
                      : t('Tải Story 9:16 + Mã 30K', 'Export 9:16 + 30K Code')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleShareCalorieResult}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5 text-[#C6A667]" />
                  <span>{t('Gửi kết quả cho bạn', 'Share Result')}</span>
                </button>
              </div>
              {unlockedCalorieVoucher && (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/15 text-[11px]">
                  <span className="text-emerald-200 font-semibold">
                    ✓ {t('Đã lưu mã', 'Saved code')} <strong className="font-mono text-[#E5C98B]">ROARCALO30</strong>
                  </span>
                  <Link
                    to={localePath('/mua-ngay')}
                    className="inline-flex items-center gap-1 font-bold text-[#C6A667] hover:underline"
                  >
                    {t('Dùng ngay tại /mua-ngay', 'Redeem Now')} <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              )}
            </div>
          </div>

          {healthyRecommendations.length > 0 && (
            <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                {t('Gợi ý ROAR chuẩn Eat-Clean không đường', 'Eat-Clean ROAR Picks')}
              </p>
              <div className="space-y-2">
                {healthyRecommendations.map((p) => {
                  const v = p.variants?.[0];
                  const priceVnd = v?.priceVnd || p.price_vnd;
                  const priceUsd = v?.priceUsd || p.price_usd;
                  return (
                    <div key={p.id} className="flex items-center gap-3 p-2 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
                      <div className="w-11 h-12 rounded-lg overflow-hidden shrink-0">
                        <MediaImage imageKey={p.image_key} alt={p.name_vi} className="w-full h-full object-cover" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <Link to={localePath(`/product/${p.slug}`)} className="text-xs font-semibold truncate block hover:text-[#00552B]">
                          {lang === 'en' ? p.name_en : p.name_vi}
                        </Link>
                        <p className="text-[11px] font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                          {formatPrice(priceVnd, priceUsd)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          addToCart({
                            productId: p.id,
                            slug: p.slug,
                            sku: v?.sku || p.sku,
                            nameVi: p.name_vi,
                            nameEn: p.name_en,
                            variantLabel: v?.label || 'Standard',
                            unitPriceVnd: priceVnd,
                            unitPriceUsd: priceUsd,
                            baseUnitPriceVnd: priceVnd,
                            baseUnitPriceUsd: priceUsd,
                            category: p.category,
                            quantity: 1,
                            imageKey: v?.imageKey || p.image_key,
                          });
                          setCartOpen(true);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-semibold cursor-pointer shrink-0"
                      >
                        {t('Chọn', 'Add')}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* SEO-Indexable FAQ Section matching FAQPage JSON-LD */}
      <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="text-base sm:text-lg font-serif font-bold text-[#003D25] dark:text-[#C6A667] flex items-center gap-2">
            <HelpCircle className="w-4 h-4 shrink-0" />
            {t('Câu hỏi thường gặp về Calo & Đường trong cà phê Việt', 'Frequently Asked Questions on Coffee Calories & Sugar')}
          </h2>
          <Link
            to={localePath('/mua-ngay')}
            className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1"
          >
            {t('Xem combo Rang Mộc 0g đường', 'Shop 0g-Sugar Pure Roast')} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs leading-relaxed">
          <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] space-y-1.5">
            <h3 className="font-bold text-[#202020] dark:text-white">
              {t('1 ly cà phê sữa đá Việt Nam bao nhiêu calo?', 'How many calories are in Vietnamese iced milk coffee?')}
            </h3>
            <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75">
              {t(
                'Một ly cà phê sữa đá tiêu chuẩn (phin Robusta + 30ml sữa đặc) chứa khoảng 135–160 kcal và 18–22g đường. Nếu gọi bạc xỉu hoặc thêm kem muối, năng lượng có thể tăng lên 240–340 kcal.',
                'A standard Vietnamese iced milk coffee with 30ml condensed milk contains ~135–160 kcal and 18–22g sugar. Bac Xiu or salted cream can reach 240–340 kcal.'
              )}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] space-y-1.5">
            <h3 className="font-bold text-[#202020] dark:text-white">
              {t('Cà phê đen rang mộc không đường có giảm cân không?', 'Does unsweetened black roasted coffee support fat loss?')}
            </h3>
            <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75">
              {t(
                'Một ly cà phê đen rang mộc nguyên chất chỉ chứa 2–5 kcal, 0g đường và giàu Chlorogenic Acid giúp tăng trao đổi chất nhẹ trước buổi tập mà không làm tăng đường huyết.',
                'Pure black roasted coffee has only 2–5 kcal and 0g sugar, preserving natural antioxidants ideal before workouts without spiking blood glucose.'
              )}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] space-y-1.5">
            <h3 className="font-bold text-[#202020] dark:text-white">
              {t('Làm sao uống cà phê sữa ngon chuẩn Eat-Clean / Keto?', 'How can I enjoy creamy coffee on Eat-Clean or Keto?')}
            </h3>
            <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75">
              {t(
                'Thay sữa đặc bằng sữa hạnh nhân không đường hoặc sữa yến mạch ít ngọt kết hợp hạt cà phê ROAR rang mộc hậu vị ngọt thanh giúp cắt trên 75% lượng đường mà vẫn đậm đà.',
                'Swap condensed milk for unsweetened almond milk and pair with naturally sweet pure-roasted ROAR beans to cut over 75% sugar.'
              )}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

/* ============================================================================
 * 2. CLEAN COFFEE LABEL DECODER & 30-SECOND PURITY TEST (/soi-nhan-ca-phe-sach)
 * ============================================================================ */

interface AdditiveFlag {
  id: string;
  labelVi: string;
  keywords: RegExp;
  penalty: number;
  severity: 'high' | 'medium' | 'low';
  impactVi: string;
}

const ADDITIVE_FLAGS: AdditiveFlag[] = [
  {
    id: 'soy_corn',
    labelVi: 'Đậu nành / Bắp (Ngô) rang cháy',
    keywords: /đậu nành|đậu tương|soy|bắp|ngô|corn|ngũ cốc|tinh bột/i,
    penalty: 35,
    severity: 'high',
    impactVi: 'Độn khối lượng làm giảm hàm lượng cà phê thật, sinh nhiều muội than cháy và vị đắng gắt giả tạo.',
  },
  {
    id: 'synthetic_flavor',
    labelVi: 'Hương liệu cà phê / hương vani tổng hợp',
    keywords: /hương liệu|hương tổng hợp|hương cà phê|synthetic|flavor|flavour|hương vani/i,
    penalty: 25,
    severity: 'high',
    impactVi: 'Che lấp mùi hạt lỗi/mốc hoặc hạt cũ bằng mùi nồng gắt hóa học, gây cảm giác khé cổ sau khi uống.',
  },
  {
    id: 'caramel_color',
    labelVi: 'Màu thực phẩm Caramel (E150d) / Nước màu',
    keywords: /caramel|e150|phẩm màu|chất tạo màu|nước màu/i,
    penalty: 20,
    severity: 'high',
    impactVi: 'Tạo màu đen đặc quánh đánh lừa thị giác; cà phê rang mộc thật luôn có màu nâu cánh gián trong trẻo.',
  },
  {
    id: 'margarine_butter',
    labelVi: 'Bơ thực vật (Margarine) / Dầu thực vật tẩm rang',
    keywords: /bơ thực vật|margarine|bơ|shortening|dầu thực vật|butter/i,
    penalty: 18,
    severity: 'medium',
    impactVi: 'Chứa chất béo bão hòa/trans-fat, làm bết lưỡi dao máy xay espresso và tạo màng váng dầu nổi trên mặt ly.',
  },
  {
    id: 'thickener_chemical',
    labelVi: 'Chất tạo sánh / Chất bảo quản / Chất tạo bọt',
    keywords: /tạo sánh|bảo quản|preservative|cmc|xanthan|tạo bọt|saccharin|cyclamate/i,
    penalty: 25,
    severity: 'high',
    impactVi: 'Làm nước cà phê sánh đặc như siro và bọt xà phòng lâu tan — hoàn toàn khác cà phê mộc tự nhiên.',
  },
  {
    id: 'salt_wine',
    labelVi: 'Muối tinh / Rượu ủ truyền thống',
    keywords: /muối|rượu|nước mắm|salt|alcohol/i,
    penalty: 10,
    severity: 'low',
    impactVi: 'Phong cách tẩm truyền thống cũ để tăng hậu vị đậm nhưng làm mờ hương tự nhiên của vùng nguyên liệu.',
  },
];

const HOME_TESTS = [
  {
    id: 'water_float',
    titleVi: 'Bài test 1 · Ly nước lọc (15 giây)',
    stepVi: 'Rắc 1 thìa bột cà phê lên mặt ly nước lọc lạnh, KHÔNG khuấy.',
    pureVi: 'Cà phê Rang Mộc 100%: Bột tơi nhẹ nổi lâu trên mặt nước, nước chuyển vàng nâu chậm và trong.',
    adulteratedVi: 'Cà phê độn đậu/bắp: Bột nặng chìm nhanh xuống đáy, loang màu đen kịt ngay lập tức.',
  },
  {
    id: 'foam_check',
    titleVi: 'Bài test 2 · Lớp bọt khi đánh với đường (10 giây)',
    stepVi: 'Đánh mạnh cà phê đen với chút đường bằng thìa và quan sát lớp bọt.',
    pureVi: 'Rang Mộc: Bọt màu nâu cánh gián mỏng, hạt bọt đều và xẹp tự nhiên sau 1–2 phút.',
    adulteratedVi: 'Tẩm chất tạo bọt: Bọt dày trắng đục, có ánh cầu vồng và bám lì thành ly rất lâu.',
  },
  {
    id: 'ice_clarity',
    titleVi: 'Bài test 3 · Quan sát khi tan đá (5 giây)',
    stepVi: 'Cho đá viên vào ly cà phê đen và soi trước ánh sáng.',
    pureVi: 'Rang Mộc: Ánh nâu hổ phách / cánh gián trong veo, không có váng dầu nổi trên mặt.',
    adulteratedVi: 'Tẩm bơ & caramel: Màu đen đục ngầu, có lớp dầu bóng bám quanh viên đá và thành ly.',
  },
];

export const CleanCoffeeLabelCheckerPage: React.FC = () => {
  const { t, lang, localePath } = useI18n();
  const { addToCart, setCartOpen, formatPrice, showToast, setPendingVoucherCode } = useStore();
  const [labelText, setLabelText] = useState('');
  const [checkedFlags, setCheckedFlags] = useState<string[]>([]);
  const [failedHomeTests, setFailedHomeTests] = useState<string[]>([]);
  const [pureProducts, setPureProducts] = useState<Product[]>([]);
  const [exportingPurityStory, setExportingPurityStory] = useState(false);
  const [unlockedPurityVoucher, setUnlockedPurityVoucher] = useState(false);

  useEffect(() => {
    fetchProductsWithFallback(new URLSearchParams())
      .then((list) =>
        setPureProducts(
          (list || [])
            .filter((p) => p.status === 'active' && (p.category === 'roasted' || p.category === 'roasted_beans'))
            .slice(0, 3)
        )
      )
      .catch(() => {});
  }, []);

  const detectedFlags = useMemo(() => {
    const matchedIds = new Set(checkedFlags);
    if (labelText.trim()) {
      for (const f of ADDITIVE_FLAGS) {
        if (f.keywords.test(labelText)) {
          matchedIds.add(f.id);
        }
      }
    }
    return ADDITIVE_FLAGS.filter((f) => matchedIds.has(f.id));
  }, [labelText, checkedFlags]);

  const purityScore = useMemo(() => {
    const flagPenalty = detectedFlags.reduce((s, f) => s + f.penalty, 0);
    const testPenalty = failedHomeTests.length * 14;
    return Math.max(0, Math.min(100, 100 - flagPenalty - testPenalty));
  }, [detectedFlags, failedHomeTests]);

  const toggleFlag = (id: string) => {
    setCheckedFlags((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleFailedTest = (id: string) => {
    setFailedHomeTests((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleExportPurityStory = async () => {
    setExportingPurityStory(true);
    try {
      const verdictBadge =
        purityScore >= 85
          ? 'ĐẠT CHUẨN RANG MỘC SẠCH'
          : purityScore >= 55
            ? 'CẦN LƯU Ý PHỤ GIA TẨM ƯỚP'
            : 'CẢNH BÁO TẨM ĐỘN MẠNH';
      const verdictTone = purityScore >= 85 ? 'emerald' : purityScore >= 55 ? 'amber' : 'rose';
      const topFlagsLabel =
        detectedFlags.length > 0
          ? detectedFlags
              .slice(0, 2)
              .map((f) => f.labelVi.split('/')[0].trim())
              .join(', ')
          : 'Không phát hiện đậu nành, bắp hay bơ';

      await exportViralStoryCardPng({
        kicker: 'ROAR PURITY DECODER · CHỨNG NHẬN SOI NHÃN',
        title: labelText.trim()
          ? `Mẫu kiểm tra: ${labelText.trim().slice(0, 48)}`
          : 'Kết Quả Kiểm Định Túi Cà Phê Đang Uống',
        heroValue: `${purityScore}/100`,
        heroUnit: 'điểm rang mộc nguyên chất',
        verdictBadge,
        verdictTone,
        verdictSummary:
          purityScore >= 85
            ? 'Túi cà phê đạt độ thuần khiết cao, không phát hiện chất độn hay hương liệu tổng hợp.'
            : `Phát hiện ${detectedFlags.length} dấu hiệu phụ gia (${topFlagsLabel}). Nên chuyển sang cà phê 100% rang mộc.`,
        metrics: [
          {
            label: 'Phụ gia / chất độn phát hiện',
            value: detectedFlags.length === 0 ? '0 chất độn' : `${detectedFlags.length} cảnh báo`,
            accent: detectedFlags.length === 0 ? 'emerald' : 'rose',
          },
          {
            label: 'Bài test tại nhà bất thường',
            value: `${failedHomeTests.length} / 3 bài test`,
            accent: failedHomeTests.length === 0 ? 'emerald' : 'amber',
          },
          {
            label: 'Chuẩn khuyến nghị uống mỗi ngày',
            value: purityScore >= 85 ? 'An toàn cao' : 'Nên đổi hạt mộc',
            accent: 'gold',
          },
        ],
        targetUrl: 'https://roarcoffee.vn/mua-ngay?utm_source=story_clean&utm_medium=social_card&ref=ROARSACH30',
        voucherCode: 'ROARSACH30',
        voucherSubtitle: 'Giảm ngay 30.000₫ đổi sang ROAR Rang Mộc 100%',
        ctaLine: 'Quét QR nhận ưu đãi tại roarcoffee.vn/mua-ngay · Hoàn tiền nếu có phụ gia',
        fileSlug: `rang-moc-${purityScore}d`,
      });
      setPendingVoucherCode('ROARSACH30');
      setUnlockedPurityVoucher(true);
      showToast(
        t(
          'Đã tải Thẻ Kiểm Định 9:16 và mở khóa mã giảm 30K: ROARSACH30!',
          '9:16 Purity Card exported & 30K voucher ROARSACH30 unlocked!'
        )
      );
    } catch {
      showToast(t('Không thể tạo ảnh lúc này, vui lòng thử lại.', 'Could not generate image right now.'));
    } finally {
      setExportingPurityStory(false);
    }
  };

  const handleSharePurityResult = async () => {
    const shareUrl = 'https://roarcoffee.vn/soi-nhan-ca-phe-sach?utm_source=user_share&utm_medium=viral_tool&utm_campaign=purity_check';
    const shareText = `Mình vừa soi thành phần túi cà phê đang uống — Điểm Rang Mộc đạt ${purityScore}/100 (${detectedFlags.length} cảnh báo phụ gia)! Thử kiểm tra túi nhà bạn trong 30 giây tại đây:`;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: 'Soi Cà Phê Sạch Rang Mộc — ROAR COFFEE®', text: shareText, url: shareUrl });
        return;
      }
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      showToast(t('Đã sao chép kết quả kèm link — gửi bạn bè kiểm tra ngay!', 'Purity result & link copied!'));
    } catch {
      // user cancelled share dialog
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <div className="rounded-3xl bg-[#003D25] text-white p-6 sm:p-8 border border-[#C6A667]/30 space-y-2">
        <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
          ROAR PURITY DECODER · 100% RANG MỘC CHECK
        </p>
        <h1 className="text-2xl sm:text-3xl font-serif font-bold">
          {t('Giải Mã Nhãn Cà Phê Sạch & 3 Bài Test Rang Mộc 30 Giây', 'Clean Coffee Label Decoder & 30-Second Purity Test')}
        </h1>
        <p className="text-xs sm:text-sm text-emerald-100/90 max-w-2xl leading-relaxed">
          {t(
            'Dán dòng “Thành phần” in trên túi cà phê bạn đang uống hoặc tick dấu hiệu quan sát để chấm Điểm Rang Mộc (0–100) và nhận diện phụ gia độn.',
            'Paste the ingredient list from any coffee bag or check sensory signs to score purity (0–100) and spot hidden fillers.'
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
            <label className="block text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('1. Dán thành phần trên bao bì (hoặc nhập nhanh)', '1. Paste Ingredients from Packaging')}
            </label>
            <textarea
              rows={3}
              value={labelText}
              onChange={(e) => setLabelText(e.target.value)}
              placeholder={t(
                'VD: Cà phê (60%), đậu nành rang, bơ thực vật, hương liệu cà phê tổng hợp, màu caramel...',
                'e.g., Coffee (60%), roasted soybean, margarine, artificial coffee flavor, caramel color...'
              )}
              className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#00552B]"
            />
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => setLabelText('Cà phê hạt Robusta & Arabica 100% nguyên chất rang mộc')}
                className="px-2.5 py-1 rounded-lg border border-emerald-500/35 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/10 cursor-pointer"
              >
                {t('Thử mẫu: Rang Mộc 100%', 'Sample: 100% Pure Roast')}
              </button>
              <button
                type="button"
                onClick={() => setLabelText('Cà phê, đậu nành, bắp rang, bơ thực vật, hương liệu tổng hợp, muối, màu caramel E150d')}
                className="px-2.5 py-1 rounded-lg border border-rose-500/35 text-rose-700 dark:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
              >
                {t('Thử mẫu: Cà phê tẩm độn ngoài chợ', 'Sample: Adulterated Market Bag')}
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('2. Hoặc chọn nhanh các chất / dấu hiệu thấy trên bao bì', '2. Or Toggle Common Additives Found')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ADDITIVE_FLAGS.map((flag) => {
                const active = detectedFlags.some((d) => d.id === flag.id);
                return (
                  <button
                    key={flag.id}
                    type="button"
                    onClick={() => toggleFlag(flag.id)}
                    className={`text-left p-3 rounded-xl border text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-400 text-rose-900 dark:text-rose-200 font-semibold'
                        : 'border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span>{flag.labelVi}</span>
                      <span className="font-mono text-[10.5px] text-rose-600 dark:text-rose-300">-{flag.penalty}đ</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('3. Tự kiểm chứng tại nhà trong 30 giây (Không cần thiết bị)', '3. 30-Second Home Purity Tests')}
            </h2>
            <div className="space-y-2.5">
              {HOME_TESTS.map((test) => {
                const failed = failedHomeTests.includes(test.id);
                return (
                  <div key={test.id} className="p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-[#003D25] dark:text-[#C6A667]">{test.titleVi}</p>
                      <button
                        type="button"
                        onClick={() => toggleFailedTest(test.id)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                          failed
                            ? 'bg-rose-600 text-white'
                            : 'bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15'
                        }`}
                      >
                        {failed ? t('Có dấu hiệu pha tạp!', 'Failed Test') : t('Đánh dấu bất thường', 'Flag Abnormal')}
                      </button>
                    </div>
                    <p className="text-[#202020]/80 dark:text-[#F1EFEA]/80">{test.stepVi}</p>
                    <p className="text-emerald-800 dark:text-emerald-300">✓ {test.pureVi}</p>
                    <p className="text-rose-700 dark:text-rose-300">✕ {test.adulteratedVi}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-[116px]">
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#202020]/55 dark:text-[#F1EFEA]/55">
                  {t('Chỉ số Rang Mộc Nguyên Chất', 'Pure Roast Score')}
                </p>
                <p
                  className={`text-4xl font-mono font-extrabold tabular-nums mt-1 ${
                    purityScore >= 85
                      ? 'text-[#00552B] dark:text-emerald-400'
                      : purityScore >= 55
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {purityScore}/100
                </p>
              </div>
              <div
                className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
                  purityScore >= 85
                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                    : purityScore >= 55
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                      : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                }`}
              >
                {purityScore >= 85 ? <ShieldCheck className="w-7 h-7" /> : <ShieldAlert className="w-7 h-7" />}
              </div>
            </div>

            <div className="h-2.5 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  purityScore >= 85 ? 'bg-[#00552B]' : purityScore >= 55 ? 'bg-amber-500' : 'bg-rose-600'
                }`}
                style={{ width: `${purityScore}%` }}
              />
            </div>

            {detectedFlags.length === 0 && failedHomeTests.length === 0 ? (
              <p className="text-xs text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl p-3">
                {t(
                  'Không phát hiện phụ gia tẩm độn! Cà phê đạt chuẩn rang mộc sạch, an toàn uống mỗi ngày.',
                  'No adulterants detected! Clean pure-roasted coffee safe for daily enjoyment.'
                )}
              </p>
            ) : (
              <div className="space-y-2">
                {detectedFlags.map((flag) => (
                  <div key={flag.id} className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/40 text-xs space-y-0.5">
                    <p className="font-bold text-rose-800 dark:text-rose-200 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      {flag.labelVi}
                    </p>
                    <p className="text-rose-900/80 dark:text-rose-200/80 leading-relaxed">{flag.impactVi}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Viral 9:16 Purity Story Card + Voucher ROARSACH30 */}
            <div className="rounded-2xl bg-[#003D25] text-white p-4 border border-[#C6A667]/35 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#C6A667] font-bold">
                    {t('THẺ KIỂM ĐỊNH 9:16 + MÃ 30.000₫', '9:16 PURITY CARD + 30K VOUCHER')}
                  </p>
                  <p className="text-xs text-emerald-100/90 mt-0.5 leading-snug">
                    {t(
                      'Tải thẻ điểm Rang Mộc 9:16 kèm QR chia sẻ cho bạn bè & tự động mở khóa mã ROARSACH30 (-30K).',
                      'Download your 9:16 Pure Roast Score card with QR and unlock ROARSACH30 (-30K).'
                    )}
                  </p>
                </div>
                <Ticket className="w-5 h-5 text-[#C6A667] shrink-0 mt-0.5" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleExportPurityStory}
                  disabled={exportingPurityStory}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d6b676] text-[#111111] text-xs font-bold cursor-pointer transition-colors disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {exportingPurityStory
                      ? t('Đang xuất ảnh...', 'Exporting...')
                      : t('Tải Thẻ 9:16 + Mã 30K', 'Export 9:16 + 30K Code')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleSharePurityResult}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5 text-[#C6A667]" />
                  <span>{t('Gửi bạn bè cùng test', 'Challenge Friends')}</span>
                </button>
              </div>
              {unlockedPurityVoucher && (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/15 text-[11px]">
                  <span className="text-emerald-200 font-semibold">
                    ✓ {t('Đã mở khóa', 'Unlocked')} <strong className="font-mono text-[#E5C98B]">ROARSACH30</strong>
                  </span>
                  <Link
                    to={localePath('/mua-ngay')}
                    className="inline-flex items-center gap-1 font-bold text-[#C6A667] hover:underline"
                  >
                    {t('Đổi cà phê sạch ngay', 'Shop Pure Roast')} <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              )}
            </div>
          </div>

          {pureProducts.length > 0 && (
            <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#00552B]/25 dark:border-[#C6A667]/30 p-4 space-y-3">
              <p className="text-xs font-bold text-[#003D25] dark:text-[#C6A667] flex items-center gap-1.5">
                <Leaf className="w-4 h-4" />
                {t('Đổi sang ROAR Rang Mộc 100% — Không tẩm bơ, không hương liệu', 'Switch to 100% Pure-Roasted ROAR Coffee')}
              </p>
              <div className="space-y-2">
                {pureProducts.map((p) => {
                  const v = p.variants?.[0];
                  const priceVnd = v?.priceVnd || p.price_vnd;
                  const priceUsd = v?.priceUsd || p.price_usd;
                  return (
                    <div key={p.id} className="flex items-center gap-3 p-2 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
                      <div className="w-11 h-12 rounded-lg overflow-hidden shrink-0">
                        <MediaImage imageKey={p.image_key} alt={p.name_vi} className="w-full h-full object-cover" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <Link to={localePath(`/product/${p.slug}`)} className="text-xs font-semibold truncate block hover:text-[#00552B]">
                          {lang === 'en' ? p.name_en : p.name_vi}
                        </Link>
                        <p className="text-[11px] font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                          {formatPrice(priceVnd, priceUsd)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          addToCart({
                            productId: p.id,
                            slug: p.slug,
                            sku: v?.sku || p.sku,
                            nameVi: p.name_vi,
                            nameEn: p.name_en,
                            variantLabel: v?.label || 'Standard',
                            unitPriceVnd: priceVnd,
                            unitPriceUsd: priceUsd,
                            baseUnitPriceVnd: priceVnd,
                            baseUnitPriceUsd: priceUsd,
                            category: p.category,
                            quantity: 1,
                            imageKey: v?.imageKey || p.image_key,
                          });
                          setCartOpen(true);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#00552B] text-white text-[11px] font-semibold cursor-pointer shrink-0"
                      >
                        {t('Thử ngay', 'Try Now')}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* SEO-Indexable FAQ Section matching FAQPage JSON-LD */}
      <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="text-base sm:text-lg font-serif font-bold text-[#003D25] dark:text-[#C6A667] flex items-center gap-2">
            <HelpCircle className="w-4 h-4 shrink-0" />
            {t('Giải đáp nhanh về Cách Nhận Biết Cà Phê Sạch Rang Mộc', 'Pure-Roasted Clean Coffee FAQ')}
          </h2>
          <Link
            to={localePath('/mua-ngay')}
            className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1"
          >
            {t('Trải nghiệm ROAR Rang Mộc 100%', 'Try 100% Pure-Roasted ROAR')} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs leading-relaxed">
          <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] space-y-1.5">
            <h3 className="font-bold text-[#202020] dark:text-white">
              {t('Làm sao phân biệt cà phê nguyên chất và cà phê độn đậu nành, bắp?', 'How can I tell pure coffee from soybean or corn fillers?')}
            </h3>
            <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75">
              {t(
                'Bột cà phê rang mộc nguyên chất tơi nhẹ, nổi lâu trên mặt nước lạnh và tan màu chậm. Cà phê độn tinh bột bắp/đậu nành nặng hơn, chìm nhanh và làm nước chuyển đen kịt ngay lập tức.',
                'Pure roasted coffee grounds are light and float on cold water before slowly tinting it. Corn or soybean fillers sink quickly and turn the water pitch black.'
              )}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] space-y-1.5">
            <h3 className="font-bold text-[#202020] dark:text-white">
              {t('Tại sao cà phê rang mộc thật có màu nâu cánh gián chứ không đen đặc?', 'Why is pure roasted coffee amber-brown instead of pitch black?')}
            </h3>
            <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75">
              {t(
                'Hạt cà phê rang chuẩn không tẩm màu Caramel E150d luôn cho chiết xuất màu nâu hổ phách đến nâu cánh gián trong trẻo khi tan đá, vị đắng dịu hậu ngọt tự nhiên không gắt cổ.',
                'Without caramel E150d coloring, pure coffee brews a clear amber to chestnut brown over ice with a clean finish.'
              )}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] space-y-1.5">
            <h3 className="font-bold text-[#202020] dark:text-white">
              {t('Bọt cà phê đánh đường dày lâu tan có phải cà phê ngon không?', 'Is thick, long-lasting foam a sign of quality coffee?')}
            </h3>
            <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75">
              {t(
                'Không hẳn. Bọt cà phê rang mộc thật mỏng, màu nâu đồng đều và xẹp nhanh sau 1–2 phút. Lớp bọt dày trắng đục ánh cầu vồng bám chặt thành ly thường là dấu hiệu của chất tạo bọt.',
                'Pure coffee produces a fine brown foam that settles within 1–2 minutes. Thick, soapy, rainbow-tinted foam that lingers often indicates foaming additives.'
              )}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

/* ============================================================================
 * 3. TRAVEL COFFEE KIT & ALTITUDE BREW ADJUSTER (/ca-phe-du-lich)
 * ============================================================================ */

const DESTINATIONS = [
  { id: 'hcm_hn', label: 'TP.HCM / Hà Nội / Biển (10m)', altitudeM: 10 },
  { id: 'bmt', label: 'Buôn Ma Thuột / Pleiku (550m)', altitudeM: 550 },
  { id: 'mangden', label: 'Măng Đen / Gia Nghĩa (1,200m)', altitudeM: 1200 },
  { id: 'dalat', label: 'Đà Lạt / Cầu Đất (1,500m)', altitudeM: 1500 },
  { id: 'sapa', label: 'Sapa / Y Tý / Hà Giang (1,650m)', altitudeM: 1650 },
  { id: 'fansipan', label: 'Đỉnh Núi / Trekking Cao (2,800m+)', altitudeM: 2800 },
];

export const TravelCoffeeKitPage: React.FC = () => {
  const { t, lang, localePath } = useI18n();
  const { addToCart, setCartOpen, formatPrice, showToast } = useStore();
  const [days, setDays] = useState(4);
  const [people, setPeople] = useState(2);
  const [cupsPerDay, setCupsPerDay] = useState(2);
  const [altitudeM, setAltitudeM] = useState(1500);
  const [style, setStyle] = useState<'drip_bag' | 'instant' | 'camping_phin'>('drip_bag');
  const [checkedItems, setCheckedItems] = useState<string[]>(['kettle']);
  const [travelCatalog, setTravelCatalog] = useState<Product[]>([]);

  useEffect(() => {
    fetchProductsWithFallback(new URLSearchParams())
      .then((list) =>
        setTravelCatalog(
          (list || []).filter(
            (p) => p.status === 'active' && (p.category === 'drip_bag' || p.category === 'instant' || p.category === 'roasted')
          )
        )
      )
      .catch(() => {});
  }, []);

  const totalCups = days * people * cupsPerDay;
  // Physical boiling point drops ~1°C per 300m elevation
  const boilingPointC = Number(Math.max(85, 100 - altitudeM / 300).toFixed(1));
  const needsAltitudeBoost = altitudeM >= 1000;
  const recommendedGrams = totalCups * (style === 'camping_phin' ? 20 : 12);
  const dripBoxesNeeded = Math.max(1, Math.ceil(totalCups / 10));

  const matchedProduct = useMemo(() => {
    const targetCat = style === 'drip_bag' ? 'drip_bag' : style === 'instant' ? 'instant' : 'roasted';
    return travelCatalog.find((p) => p.category === targetCat) || travelCatalog[0] || null;
  }, [travelCatalog, style]);

  const checklist = useMemo(() => {
    const base = [
      { id: 'coffee', text: `${totalCups} khẩu phần cà phê (~${recommendedGrams}g · ${dripBoxesNeeded} hộp/túi ROAR)` },
      { id: 'kettle', text: 'Bình giữ nhiệt / Ca đun nước nóng (ưu tiên bình giữ nhiệt 500ml trở lên)' },
      { id: 'water', text: `Nước tinh khiết đóng chai (${Math.ceil(totalCups * 0.25)} lít cho cả chuyến)` },
    ];
    if (style === 'camping_phin') {
      base.push(
        { id: 'phin', text: 'Phin nhôm ROAR + Ly inox chịu nhiệt + Thìa khuấy' },
        { id: 'milk', text: 'Sữa đặc tuýp nhỏ gọn hoặc đường gói ăn kiêng' }
      );
    } else if (style === 'drip_bag') {
      base.push({ id: 'cup', text: 'Ly sứ/giấy cao thành (>8.5cm) để treo tai phin giấy không chạm nước' });
    }
    return base;
  }, [totalCups, recommendedGrams, dripBoxesNeeded, style]);

  const handleAddTravelPack = () => {
    if (!matchedProduct) return;
    const v = matchedProduct.variants?.[0];
    const priceVnd = v?.priceVnd || matchedProduct.price_vnd;
    const priceUsd = v?.priceUsd || matchedProduct.price_usd;
    const qty = style === 'camping_phin' ? Math.max(1, Math.ceil(recommendedGrams / 250)) : dripBoxesNeeded;
    addToCart({
      productId: matchedProduct.id,
      slug: matchedProduct.slug,
      sku: v?.sku || matchedProduct.sku,
      nameVi: matchedProduct.name_vi,
      nameEn: matchedProduct.name_en,
      variantLabel: v?.label || 'Standard',
      unitPriceVnd: priceVnd,
      unitPriceUsd: priceUsd,
      baseUnitPriceVnd: priceVnd,
      baseUnitPriceUsd: priceUsd,
      category: matchedProduct.category,
      quantity: qty,
      imageKey: v?.imageKey || matchedProduct.image_key,
    });
    showToast(t(`Đã thêm ${qty} hộp/gói đủ ${totalCups} ly cho chuyến đi!`, `Added ${qty} pack(s) for ${totalCups} travel cups!`));
    setCartOpen(true);
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <div className="rounded-3xl bg-[#003D25] text-white p-6 sm:p-8 border border-[#C6A667]/30 space-y-2">
        <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
          ROAR TRAVEL PACK · ALTITUDE BREW ADJUSTER
        </p>
        <h1 className="text-2xl sm:text-3xl font-serif font-bold">
          {t('Trợ Lý Gói Cà Phê Du Lịch & Điều Chỉnh Độ Cao', 'Travel Coffee Kit & Altitude Brew Adjuster')}
        </h1>
        <p className="text-xs sm:text-sm text-emerald-100/90 max-w-2xl leading-relaxed">
          {t(
            'Lên Đà Lạt, Măng Đen, Sapa nước sôi ở nhiệt độ thấp hơn 100°C dễ làm cà phê bị chua nhạt. Tính chính xác số gói mang theo và cách bù chiết xuất chuẩn vị.',
            'High-altitude destinations boil water below 100°C, risking under-extracted coffee. Calculate your exact travel pack and brew compensation.'
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              {t('Thông số chuyến đi / công tác', 'Trip Parameters')}
            </h2>

            <div className="grid grid-cols-3 gap-3">
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75">{t('Số ngày đi', 'Days')}</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={days}
                  onChange={(e) => setDays(Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
                  className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 font-mono font-bold tabular-nums"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75">{t('Số người uống', 'People')}</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={people}
                  onChange={(e) => setPeople(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                  className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 font-mono font-bold tabular-nums"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75">{t('Ly / người / ngày', 'Cups / Day')}</span>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={cupsPerDay}
                  onChange={(e) => setCupsPerDay(Math.max(1, Math.min(5, Number(e.target.value) || 1)))}
                  className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 font-mono font-bold tabular-nums"
                />
              </label>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75 flex items-center gap-1.5">
                <Mountain className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                {t('Chọn điểm đến / Độ cao so với mực nước biển', 'Destination / Elevation')}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {DESTINATIONS.map((dest) => (
                  <button
                    key={dest.id}
                    type="button"
                    onClick={() => setAltitudeM(dest.altitudeM)}
                    className={`text-left px-3 py-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                      altitudeM === dest.altitudeM
                        ? 'bg-[#00552B] text-white border-[#00552B] font-semibold'
                        : 'border-[#202020]/12 dark:border-white/15 hover:border-[#00552B]'
                    }`}
                  >
                    {dest.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75">
                {t('Phong cách pha tiện mang theo', 'Travel Brew Style')}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'drip_bag', vi: 'Phin Giấy 60s', en: 'Drip Bag 60s' },
                  { id: 'instant', vi: 'Hòa Tan Gold', en: 'Instant Gold' },
                  { id: 'camping_phin', vi: 'Phin Cắm Trại', en: 'Camp Phin' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStyle(opt.id as 'drip_bag' | 'instant' | 'camping_phin')}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                      style === opt.id
                        ? 'bg-[#C6A667] text-[#111111] border-[#C6A667]'
                        : 'border-[#202020]/12 dark:border-white/15'
                    }`}
                  >
                    {t(opt.vi, opt.en)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-2">
              <Package className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              {t('Checklist Đồ Pha Mang Theo (Đánh dấu khi đã xếp vali)', 'Interactive Travel Packing Checklist')}
            </h2>
            <div className="space-y-2">
              {checklist.map((item) => {
                const done = checkedItems.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      setCheckedItems((prev) =>
                        prev.includes(item.id) ? prev.filter((x) => x !== item.id) : [...prev, item.id]
                      )
                    }
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs flex items-center gap-2.5 cursor-pointer transition-colors ${
                      done
                        ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-400/50 line-through opacity-75'
                        : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10'
                    }`}
                  >
                    <span className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${done ? 'bg-[#00552B] text-white' : 'border border-[#202020]/30'}`}>
                      {done && <Check className="w-3 h-3" />}
                    </span>
                    <span>{item.text}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-[116px]">
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4 shadow-sm">
            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div className="p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
                <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 flex items-center gap-1">
                  <Thermometer className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                  {t('Điểm sôi nước thực tế', 'Local Boiling Point')}
                </p>
                <p className="text-2xl font-mono font-extrabold text-[#00552B] dark:text-[#C6A667] mt-1">
                  {boilingPointC}°C
                </p>
                <p className="text-[10.5px] text-[#202020]/55 dark:text-[#F1EFEA]/55">
                  {t(`Tại độ cao ${altitudeM.toLocaleString('vi-VN')}m`, `At ${altitudeM.toLocaleString('en-US')}m elevation`)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
                <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                  {t('Tổng sản lượng chuyến', 'Total Trip Volume')}
                </p>
                <p className="text-2xl font-mono font-extrabold text-[#202020] dark:text-white mt-1">
                  {totalCups} {t('ly', 'cups')}
                </p>
                <p className="text-[10.5px] text-[#202020]/55 dark:text-[#F1EFEA]/55">
                  ≈ {recommendedGrams}g {t('cà phê', 'coffee')}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[#00552B]/8 dark:bg-[#C6A667]/12 border border-[#00552B]/20 dark:border-[#C6A667]/30 p-3.5 text-xs space-y-1.5">
              <p className="font-bold text-[#003D25] dark:text-[#C6A667] flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" />
                {t('Khuyến nghị hiệu chỉnh chiết xuất theo độ cao', 'Altitude Brew Compensation')}
              </p>
              {needsAltitudeBoost ? (
                <ul className="space-y-1 text-[#202020]/85 dark:text-[#F1EFEA]/85 list-disc pl-4">
                  <li>{t(`Rót ngay khi nước vừa sôi (${boilingPointC}°C), KHÔNG chờ nguội 30 giây như ở đồng bằng.`, `Pour immediately off boil (${boilingPointC}°C); do not cool 30s.`)}</li>
                  <li>{t('Tăng thời gian ủ (bloom) thêm +15 giây và tráng nóng ly trước khi pha.', 'Extend bloom by +15s and pre-warm your travel mug.')}</li>
                  <li>{t('Nếu pha Phin/Pour-Over: Xay mịn hơn 1–2 click hoặc tăng liều cà phê +10%.', 'Grind 1–2 clicks finer or increase dose by +10% to prevent sourness.')}</li>
                </ul>
              ) : (
                <p className="text-[#202020]/80 dark:text-[#F1EFEA]/80">
                  {t(
                    'Độ cao chuẩn mực nước biển (nước sôi ~99–100°C). Chờ 20–30 giây sau khi sôi để đạt nhiệt độ vàng 92–94°C.',
                    'Near sea-level boiling (~99–100°C). Rest kettle 20–30s off boil to hit the 92–94°C sweet spot.'
                  )}
                </p>
              )}
            </div>

            {matchedProduct && (
              <div className="pt-2 border-t border-[#202020]/10 dark:border-white/10 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-14 h-16 rounded-xl overflow-hidden shrink-0 bg-[#F8F5EF]">
                    <MediaImage imageKey={matchedProduct.image_key} alt={matchedProduct.name_vi} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10.5px] font-mono uppercase text-[#00552B] dark:text-[#C6A667]">
                      {t('Đề xuất gói mang đi chuẩn nhất', 'Recommended Travel Pack')}
                    </p>
                    <p className="text-sm font-bold text-[#202020] dark:text-white truncate">
                      {lang === 'en' ? matchedProduct.name_en : matchedProduct.name_vi}
                    </p>
                    <p className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                      {formatPrice(matchedProduct.variants?.[0]?.priceVnd || matchedProduct.price_vnd)} / {t('hộp/gói', 'pack')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleAddTravelPack}
                  className="w-full py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    {t(
                      `Thêm trọn bộ cho ${totalCups} ly vào giỏ (1 chạm)`,
                      `Add Complete ${totalCups}-Cup Travel Pack`
                    )}
                  </span>
                </button>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4 flex items-center justify-between gap-3 text-xs">
            <span className="inline-flex items-center gap-2 text-[#202020]/80 dark:text-[#F1EFEA]/80">
              <MapPin className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              {t('Cần kiểm tra thời gian pha chi tiết từng bước?', 'Need a step-by-step pour timer?')}
            </span>
            <Link to={localePath('/dong-ho-pha-che')} className="font-bold text-[#00552B] dark:text-[#C6A667] hover:underline shrink-0">
              {t('Mở Đồng Hồ →', 'Open Timer →')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
