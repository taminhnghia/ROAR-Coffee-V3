import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Check,
  Coffee,
  Copy,
  Download,
  Droplets,
  Eye,
  EyeOff,
  Flame,
  Plus,
  Shuffle,
  Thermometer,
  Trash2,
  Users,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { ContextualBeanBridgeBar } from '../components/ContextualBeanBridgeBar';

/* =========================================================================
 * 1. MILK STEAMING & PLANT-MILK PAIRING LAB (/chuan-hoa-sua-danh-bot)
 * ========================================================================= */

interface MilkSpec {
  id: string;
  nameVi: string;
  nameEn: string;
  category: 'dairy' | 'plant';
  idealTempC: string;
  curdleTempC: number;
  stretchSec: string;
  textureVi: string;
  textureEn: string;
  bestRoastVi: string;
  bestRoastEn: string;
  pricePerLiterVnd: number;
  tipVi: string;
  tipEn: string;
}

const MILK_SPECS: MilkSpec[] = [
  {
    id: 'whole_fresh',
    nameVi: 'Sữa Tươi Thanh Trùng Nguyên Kem',
    nameEn: 'Whole Pasteurized Dairy Milk',
    category: 'dairy',
    idealTempC: '60 – 65°C',
    curdleTempC: 72,
    stretchSec: '3 – 5 giây (vortex mượt)',
    textureVi: 'Microfoam bóng mịn, ngọt lactose tự nhiên — chuẩn Latte Art',
    textureEn: 'Glossy microfoam with natural lactose sweetness — ideal for Latte Art',
    bestRoastVi: 'ROAR Espresso Crema Blend / Robusta Honey (Rang vừa-đậm)',
    bestRoastEn: 'ROAR Espresso Crema Blend / Robusta Honey (Med-Dark)',
    pricePerLiterVnd: 39000,
    tipVi: 'Không đánh quá 68°C vì đường lactose sẽ cháy và mất vị ngọt béo thanh.',
    tipEn: 'Never steam above 68°C or lactose scorches and loses clean sweetness.',
  },
  {
    id: 'oat_barista',
    nameVi: 'Sữa Yến Mạch (Oat Barista Edition)',
    nameEn: 'Barista Oat Milk',
    category: 'plant',
    idealTempC: '55 – 60°C',
    curdleTempC: 65,
    stretchSec: '4 – 6 giây (xả hơi nhẹ)',
    textureVi: 'Béo ngũ cốc tự nhiên, cực hợp Arabica sáng vị & Cold Brew',
    textureEn: 'Creamy cereal sweetness, pairs naturally with bright Arabica & Cold Brew',
    bestRoastVi: 'ROAR Arabica Cầu Đất Washed / Honey (Rang sáng-vừa)',
    bestRoastEn: 'ROAR Cau Dat Arabica Washed / Honey (Light-Medium)',
    pricePerLiterVnd: 78000,
    tipVi: 'Lắc mạnh hộp lạnh trước khi rót và dừng đánh sớm hơn sữa bò ~5°C để tránh tách lớp.',
    tipEn: 'Shake cold carton well and stop steaming ~5°C earlier than dairy to avoid splitting.',
  },
  {
    id: 'almond_barista',
    nameVi: 'Sữa Hạnh Nhân (Almond Barista)',
    nameEn: 'Barista Almond Milk',
    category: 'plant',
    idealTempC: '52 – 58°C',
    curdleTempC: 62,
    stretchSec: '2 – 4 giây (nhẹ tay)',
    textureVi: 'Hương hạt bùi nhẹ, ít calo — hợp khách Eat-Clean / Keto',
    textureEn: 'Light nutty aroma, low-calorie — ideal for Eat-Clean & Keto',
    bestRoastVi: 'ROAR Rang Xay Hài Hòa / Culi Peaberry (ít chua)',
    bestRoastEn: 'ROAR Balanced Blend / Culi Peaberry (low acidity)',
    pricePerLiterVnd: 82000,
    tipVi: 'Tránh ghép với hạt rang quá sáng nhiều axit vì axit + nhiệt cao dễ làm sữa hạnh nhân kết tủa.',
    tipEn: 'Avoid very bright acidic light roasts since acid + high heat can curdle almond milk.',
  },
  {
    id: 'coconut_creamy',
    nameVi: 'Sữa Dừa / Cốt Dừa Pha Chế',
    nameEn: 'Barista Coconut Milk',
    category: 'plant',
    idealTempC: '55 – 60°C',
    curdleTempC: 66,
    stretchSec: '3 – 4 giây (bọt mịn vừa)',
    textureVi: 'Thơm béo nhiệt đới — cực hợp Cà Phê Cốt Dừa & Robusta đá xay',
    textureEn: 'Tropical richness — unbeatable with Robusta Coconut Iced Coffee',
    bestRoastVi: 'ROAR Fine Robusta Đắk Lắk / House Blend Đậm Gu',
    bestRoastEn: 'ROAR Dak Lak Fine Robusta / Bold House Blend',
    pricePerLiterVnd: 64000,
    tipVi: 'Với món đá, lắc cốt dừa với 10ml sữa đặc trước khi rót lên shot Robusta để tạo tầng đẹp.',
    tipEn: 'For iced builds, shake coconut cream with 10ml condensed milk before pouring over Robusta.',
  },
  {
    id: 'condensed_vn',
    nameVi: 'Sữa Đặc Có Đường (Phin & Bạc Xỉu)',
    nameEn: 'Vietnamese Sweetened Condensed Milk',
    category: 'dairy',
    idealTempC: 'Hòa tan trực tiếp ở 70 – 85°C',
    curdleTempC: 95,
    stretchSec: 'Khuấy đều khi cà phê còn nóng',
    textureVi: 'Sánh ngọt đậm đà, nâng trọn hậu sô-cô-la của cà phê Phin Việt',
    textureEn: 'Velvety caramel sweetness elevating dark chocolate notes of Phin brews',
    bestRoastVi: 'ROAR Robusta House Blend / Culi Đậm Gu Truyền Thống',
    bestRoastEn: 'ROAR Robusta House Blend / Classic Bold Culi',
    pricePerLiterVnd: 58000,
    tipVi: 'Tỷ lệ vàng Cà phê sữa đá: 25ml sữa đặc + 45ml cốt phin; Bạc xỉu: 30ml sữa đặc + 90ml sữa tươi + 25ml cốt.',
    tipEn: 'Golden ratio: 25ml condensed + 45ml phin extract; Bac Xiu: 30ml condensed + 90ml fresh milk + 25ml coffee.',
  },
  {
    id: 'soy_barista',
    nameVi: 'Sữa Đậu Nành Barista (Soy)',
    nameEn: 'Barista Soy Milk',
    category: 'plant',
    idealTempC: '55 – 60°C',
    curdleTempC: 65,
    stretchSec: '3 – 5 giây',
    textureVi: 'Giàu đạm thực vật, tạo bọt dày gần giống sữa bò nhất',
    textureEn: 'Protein-rich plant option producing dairy-like microfoam stability',
    bestRoastVi: 'ROAR Espresso House Blend (Medium-Dark)',
    bestRoastEn: 'ROAR Espresso House Blend (Medium-Dark)',
    pricePerLiterVnd: 52000,
    tipVi: 'Rót chậm một ít sữa ấm vào espresso để cân bằng nhiệt độ trước khi rót toàn bộ sữa để tránh vón.',
    tipEn: 'Temper espresso with a splash of warm soy milk before pouring the full pitcher to prevent curdling.',
  },
];

type CupSizeKey = 'S' | 'M' | 'L';
type DrinkStyleKey = 'hot_latte' | 'iced_latte' | 'bac_xiu' | 'salted_cream';

const CUP_SIZES: Record<CupSizeKey, { ml: number; label: string }> = {
  S: { ml: 250, label: 'Size S (250ml)' },
  M: { ml: 350, label: 'Size M (350ml)' },
  L: { ml: 500, label: 'Size L (500ml)' },
};

export const MilkSteamingLabPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { showToast } = useStore();
  const vi = lang === 'vi';

  const [milkId, setMilkId] = useState<string>('whole_fresh');
  const [size, setSize] = useState<CupSizeKey>('M');
  const [drinkStyle, setDrinkStyle] = useState<DrinkStyleKey>('iced_latte');
  const [dailyMilkCups, setDailyMilkCups] = useState<number>(65);
  const [copied, setCopied] = useState(false);

  const milk = useMemo(() => MILK_SPECS.find((m) => m.id === milkId) || MILK_SPECS[0], [milkId]);

  const recipe = useMemo(() => {
    const totalMl = CUP_SIZES[size].ml;
    if (drinkStyle === 'hot_latte') {
      const espMl = size === 'L' ? 60 : 36;
      const milkMl = totalMl - espMl - 30; // leave microfoam headroom
      return { espMl, milkMl, condensedMl: 0, iceG: 0, creamMl: 0 };
    }
    if (drinkStyle === 'bac_xiu') {
      const espMl = size === 'S' ? 25 : size === 'M' ? 30 : 40;
      const condensedMl = size === 'S' ? 25 : size === 'M' ? 35 : 45;
      const milkMl = size === 'S' ? 75 : size === 'M' ? 110 : 155;
      const iceG = Math.round(totalMl * 0.45);
      return { espMl, milkMl, condensedMl, iceG, creamMl: 0 };
    }
    if (drinkStyle === 'salted_cream') {
      const espMl = size === 'S' ? 35 : size === 'M' ? 45 : 60;
      const condensedMl = size === 'S' ? 20 : size === 'M' ? 25 : 35;
      const milkMl = size === 'S' ? 40 : size === 'M' ? 60 : 90;
      const creamMl = size === 'S' ? 35 : size === 'M' ? 45 : 60;
      const iceG = Math.round(totalMl * 0.45);
      return { espMl, milkMl, condensedMl, iceG, creamMl };
    }
    // iced_latte
    const espMl = size === 'L' ? 60 : 36;
    const milkMl = size === 'S' ? 115 : size === 'M' ? 155 : 210;
    const iceG = Math.round(totalMl * 0.42);
    return { espMl, milkMl, condensedMl: 0, iceG, creamMl: 0 };
  }, [size, drinkStyle]);

  const weeklyPlan = useMemo(() => {
    const litersWeek = (recipe.milkMl * dailyMilkCups * 7) / 1000;
    const cartons1L = Math.ceil(litersWeek * 1.08); // +8% waste buffer
    const weeklyCost = cartons1L * milk.pricePerLiterVnd;
    const milkCostPerCup = (recipe.milkMl / 1000) * milk.pricePerLiterVnd;
    return { litersWeek, cartons1L, weeklyCost, milkCostPerCup };
  }, [recipe.milkMl, dailyMilkCups, milk.pricePerLiterVnd]);

  const handleCopySpec = () => {
    const text = [
      `[ROAR BARISTA MILK SPEC · ${vi ? milk.nameVi : milk.nameEn}]`,
      `Nhiệt độ đánh sữa chuẩn: ${milk.idealTempC} (Ngưỡng tách lớp: >${milk.curdleTempC}°C)`,
      `Thời gian tạo bọt: ${milk.stretchSec}`,
      `Định lượng ${CUP_SIZES[size].label}: Espresso ${recipe.espMl}ml · Sữa ${recipe.milkMl}ml${recipe.condensedMl ? ` · Sữa đặc ${recipe.condensedMl}ml` : ''}${recipe.creamMl ? ` · Kem muối ${recipe.creamMl}ml` : ''}${recipe.iceG ? ` · Đá ${recipe.iceG}g` : ''}`,
      `Dự trù nhập tuần (${dailyMilkCups} ly/ngày): ${weeklyPlan.cartons1L} hộp 1L (~${Math.round(weeklyPlan.weeklyCost).toLocaleString('vi-VN')}đ/tuần)`,
      `Gợi ý hạt ghép chuẩn: ${vi ? milk.bestRoastVi : milk.bestRoastEn}`,
    ].join('\n');
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    showToast(t('Đã sao chép công thức đánh sữa & định lượng quầy bar!', 'Barista milk spec copied!'));
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#0A0F0C] text-[#1A1F1C] dark:text-[#F4F1EA] pb-20">
      <section className="bg-gradient-to-br from-[#0F261C] via-[#0A1A13] to-[#06100C] text-white py-10 px-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-mono text-[#C6A667] uppercase tracking-wider flex items-center gap-1.5">
              <Thermometer className="w-3.5 h-3.5" />
              <span>{t('MILK STEAMING & PLANT-MILK PAIRING LAB · QUẦY BAR', 'MILK STEAMING & PLANT-MILK BARISTA LAB')}</span>
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold">
              {t('Chuẩn Hóa Sữa, Nhiệt Độ Đánh Foam & Tỷ Lệ Size Ly', 'Milk Steaming Temperatures, Foam & Cup Ratio Lab')}
            </h1>
            <p className="text-sm text-white/75">
              {t(
                'Tra cứu nhiệt độ đánh bọt chống tách lớp cho sữa bò & sữa hạt (Oat, Hạnh nhân, Dừa, Đậu nành), định lượng ml từng size ly S/M/L và tự tính lượng thùng sữa nhập mỗi tuần.',
                'Compare dairy and plant-milk steaming limits to prevent curdling, dial in S/M/L cup ratios, and forecast weekly carton procurement.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopySpec}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-xs cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? t('Đã chép!', 'Copied!') : t('Chép Bảng Chuẩn Sữa', 'Copy Barista Spec')}</span>
          </button>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Milk selector */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Droplets className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <span>{t('1. Chọn dòng sữa pha chế', '1. Select Milk / Plant-Milk')}</span>
          </h2>
          <div className="space-y-2">
            {MILK_SPECS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMilkId(m.id)}
                className={`w-full rounded-xl border p-3.5 text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                  milkId === m.id
                    ? 'border-[#00552B] bg-[#00552B]/10 dark:border-[#C6A667] dark:bg-[#C6A667]/15'
                    : 'border-[#202020]/12 dark:border-white/10 hover:border-[#00552B]/40'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{vi ? m.nameVi : m.nameEn}</div>
                  <div className="text-[11px] text-[#202020]/60 dark:text-[#F4F1EA]/60">
                    {m.category === 'plant' ? t('Sữa thực vật · Plant-based', 'Plant-Based') : t('Sữa bò / Dairy', 'Dairy')} · ~{m.pricePerLiterVnd.toLocaleString('vi-VN')}đ/L
                  </div>
                </div>
                <span className="font-mono text-xs font-extrabold text-[#00552B] dark:text-[#C6A667] shrink-0">
                  {m.idealTempC}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Temperature Gauge, Cup Ratio & Weekly Procurement */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] font-bold">
                  {t('THÔNG SỐ ĐÁNH FOAM & CHỐNG TÁCH LỚP', 'STEAMING & ANTI-CURDLE TELEMETRY')}
                </p>
                <h2 className="font-serif text-2xl font-bold mt-0.5">{vi ? milk.nameVi : milk.nameEn}</h2>
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="text-[11px] text-rose-600 dark:text-rose-400 font-bold">
                  {t('Ngưỡng tách lớp:', 'Curdle limit:')} &gt;{milk.curdleTempC}°C
                </div>
                <div className="text-lg font-extrabold text-[#00552B] dark:text-[#C6A667]">{milk.idealTempC}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/10 dark:border-white/10 p-3.5">
                <div className="text-[11px] opacity-65">{t('Thời gian sục khí (Stretch)', 'Aeration Window')}</div>
                <div className="font-bold mt-1">{milk.stretchSec}</div>
              </div>
              <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/10 dark:border-white/10 p-3.5 sm:col-span-2">
                <div className="text-[11px] opacity-65">{t('Cấu trúc bọt & Hương vị', 'Texture & Flavor')}</div>
                <div className="font-semibold mt-1">{vi ? milk.textureVi : milk.textureEn}</div>
              </div>
            </div>

            <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50 p-3.5 text-xs text-amber-900 dark:text-amber-200">
              <strong>{t('Mẹo kỹ thuật Barista:', 'Barista Tip:')}</strong> {vi ? milk.tipVi : milk.tipEn}
            </div>

            {/* Cup Ratio Builder */}
            <div className="space-y-3 pt-2 border-t border-[#202020]/10 dark:border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                  {t('2. Định lượng công thức theo size ly', '2. Cup Size & Drink Formula')}
                </h3>
                <div className="inline-flex gap-1 p-1 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511]">
                  {(['S', 'M', 'L'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSize(sz)}
                      className={`px-2.5 py-1 rounded text-xs font-mono font-bold cursor-pointer ${
                        size === sz ? 'bg-[#00552B] text-white' : 'opacity-70'
                      }`}
                    >
                      {CUP_SIZES[sz].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'iced_latte' as const, label: 'Iced Latte' },
                  { id: 'hot_latte' as const, label: 'Hot Latte Art' },
                  { id: 'bac_xiu' as const, label: 'Bạc Xỉu 3 Tầng' },
                  { id: 'salted_cream' as const, label: 'Cà Phê Muối' },
                ].map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDrinkStyle(d.id)}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
                      drinkStyle === d.id
                        ? 'border-[#00552B] bg-[#00552B] text-white'
                        : 'border-[#202020]/12 dark:border-white/12'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono tabular-nums text-xs">
                <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] p-3 border border-[#202020]/10 dark:border-white/10">
                  <div className="text-[10.5px] opacity-65">Cốt Espresso / Phin</div>
                  <div className="text-base font-extrabold text-[#00552B] dark:text-[#C6A667] mt-0.5">{recipe.espMl} ml</div>
                </div>
                <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] p-3 border border-[#202020]/10 dark:border-white/10">
                  <div className="text-[10.5px] opacity-65">Sữa chính</div>
                  <div className="text-base font-extrabold mt-0.5">{recipe.milkMl} ml</div>
                </div>
                {recipe.condensedMl > 0 && (
                  <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] p-3 border border-[#202020]/10 dark:border-white/10">
                    <div className="text-[10.5px] opacity-65">Sữa đặc</div>
                    <div className="text-base font-extrabold mt-0.5">{recipe.condensedMl} ml</div>
                  </div>
                )}
                {recipe.creamMl > 0 && (
                  <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] p-3 border border-[#202020]/10 dark:border-white/10">
                    <div className="text-[10.5px] opacity-65">Kem muối béo</div>
                    <div className="text-base font-extrabold mt-0.5">{recipe.creamMl} ml</div>
                  </div>
                )}
                {recipe.iceG > 0 && (
                  <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] p-3 border border-[#202020]/10 dark:border-white/10">
                    <div className="text-[10.5px] opacity-65">Đá viên sạch</div>
                    <div className="text-base font-extrabold mt-0.5">{recipe.iceG} g</div>
                  </div>
                )}
              </div>
            </div>

            {/* Weekly Procurement Estimator */}
            <div className="rounded-xl bg-[#003D25] text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-[11px] font-mono text-[#C6A667] uppercase">
                  {t('DỰ TRÙ NHẬP SỮA TUẦN CHO QUÁN (+8% HAO HỤT)', 'WEEKLY MILK PROCUREMENT (+8% BUFFER)')}
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span>{t('Sản lượng món sữa/ngày:', 'Milk drinks/day:')}</span>
                  <input
                    type="number"
                    min={5}
                    max={1000}
                    value={dailyMilkCups}
                    onChange={(e) => setDailyMilkCups(Math.max(5, Number(e.target.value) || 20))}
                    className="w-20 rounded-lg bg-white/15 border border-white/25 px-2 py-1 font-mono font-bold text-center text-white"
                  />
                  <span>{t('ly', 'cups')}</span>
                </div>
              </div>
              <div className="text-left sm:text-right font-mono tabular-nums">
                <div className="text-xl font-extrabold text-[#C6A667]">
                  {weeklyPlan.cartons1L} hộp 1L / tuần
                </div>
                <div className="text-xs text-white/80">
                  ~{Math.round(weeklyPlan.weeklyCost).toLocaleString('vi-VN')}đ/tuần · {Math.round(weeklyPlan.milkCostPerCup).toLocaleString('vi-VN')}đ sữa/ly
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
              <span>
                <strong>{t('Hạt ROAR ghép ngon nhất:', 'Best ROAR Match:')}</strong> {vi ? milk.bestRoastVi : milk.bestRoastEn}
              </span>
              <Link to={localePath('/bao-gia-si')} className="font-bold text-[#00552B] dark:text-[#C6A667] hover:underline">
                {t('Xem bảng giá sỉ & tính cost menu →', 'Open Wholesale & Menu Costing →')}
              </Link>
            </div>
          </div>
        </div>
      </div>

      <ContextualBeanBridgeBar
        titleVi={`Dòng Hạt ROAR Phối Chuẩn Với ${milk.nameVi}`}
        titleEn={`Best ROAR Roasts For ${milk.nameEn}`}
        subtitleVi={milk.bestRoastVi}
        subtitleEn={milk.bestRoastEn}
        keywords={
          milk.id === 'oat' || milk.id === 'almond'
            ? ['espresso', 'gold', 'arabica', 'blend', 'rồng']
            : milk.id === 'condensed'
              ? ['robusta', 'culi', 'phin', 'đậm', 'sói']
              : ['espresso', 'blend', 'arabica', 'robusta', 'hổ']
        }
        grindHintVi={milk.id === 'condensed' ? 'Gợi ý xay Phin' : 'Gợi ý nguyên hạt hoặc xay Espresso'}
        grindHintEn={milk.id === 'condensed' ? 'Phin grind' : 'Whole bean or Espresso grind'}
      />
    </div>
  );
};

/* =========================================================================
 * 2. BLIND TASTING & TRIANGULATION PARTY KIT (/thu-nem-mu-ca-phe)
 * ========================================================================= */

interface BlindCup {
  code: 'A' | 'B' | 'C' | 'D';
  realBeanName: string;
  isOdd?: boolean;
}

interface GuestBallot {
  id: string;
  guestName: string;
  scores: Record<string, number>; // cup code -> 1..10
  favoriteCode: string;
  guessedOddCode: string;
}

const DEFAULT_ROAR_BEANS = [
  'ROAR Robusta Honey Đắk Lắk',
  'ROAR Arabica Cầu Đất Washed',
  'ROAR Culi Peaberry S18',
  'ROAR Fine Robusta Anaerobic',
];

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const BlindTastingPartyPage: React.FC = () => {
  const { lang, t } = useI18n();
  const { showToast } = useStore();
  const vi = lang === 'vi';

  const [mode, setMode] = useState<'flight' | 'triangulation'>('flight');
  const [beanInputs, setBeanInputs] = useState<string[]>(DEFAULT_ROAR_BEANS);
  const [cups, setCups] = useState<BlindCup[]>(() => {
    const shuffled = shuffleArray(DEFAULT_ROAR_BEANS);
    const codes: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
    return shuffled.map((name, i) => ({ code: codes[i], realBeanName: name }));
  });
  const [revealed, setRevealed] = useState(false);

  const [guestName, setGuestName] = useState('');
  const [draftScores, setDraftScores] = useState<Record<string, number>>({ A: 8, B: 8, C: 7, D: 8 });
  const [draftFav, setDraftFav] = useState('A');
  const [draftOddGuess, setDraftOddGuess] = useState('B');
  const [ballots, setBallots] = useState<GuestBallot[]>([]);

  const startNewRound = (nextMode: 'flight' | 'triangulation' = mode) => {
    setMode(nextMode);
    setRevealed(false);
    setBallots([]);
    const validBeans = beanInputs.map((b) => b.trim()).filter(Boolean);
    const pool = validBeans.length >= 2 ? validBeans : DEFAULT_ROAR_BEANS;

    if (nextMode === 'triangulation') {
      const pairBean = pool[0];
      const oddBean = pool[1] || DEFAULT_ROAR_BEANS[1];
      const tri = shuffleArray([
        { name: pairBean, isOdd: false },
        { name: pairBean, isOdd: false },
        { name: oddBean, isOdd: true },
      ]);
      const codes: Array<'A' | 'B' | 'C'> = ['A', 'B', 'C'];
      setCups(tri.map((item, i) => ({ code: codes[i], realBeanName: item.name, isOdd: item.isOdd })));
      setDraftScores({ A: 8, B: 8, C: 8 });
      setDraftFav('A');
      setDraftOddGuess('A');
    } else {
      const selected = pool.slice(0, 4);
      const shuffled = shuffleArray(selected);
      const codes: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
      setCups(shuffled.map((name, i) => ({ code: codes[i], realBeanName: name })));
      const initScores: Record<string, number> = {};
      shuffled.forEach((_, i) => {
        initScores[codes[i]] = 8;
      });
      setDraftScores(initScores);
      setDraftFav('A');
    }
    showToast(t('Đã xáo mã bí mật mới — sẵn sàng thử nếm mù!', 'Shuffled blind cup codes — ready to taste!'));
  };

  const addBallot = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = guestName.trim() || `Người thử #${ballots.length + 1}`;
    setBallots((prev) => [
      ...prev,
      {
        id: `b-${Date.now()}`,
        guestName: cleanName,
        scores: { ...draftScores },
        favoriteCode: draftFav,
        guessedOddCode: draftOddGuess,
      },
    ]);
    setGuestName('');
    showToast(t(`Đã lưu phiếu chấm mù của ${cleanName}!`, `Saved blind ballot for ${cleanName}!`));
  };

  const standings = useMemo(() => {
    return cups
      .map((cup) => {
        const scoreList = ballots.map((b) => b.scores[cup.code] || 0).filter((v) => v > 0);
        const avg = scoreList.length > 0 ? scoreList.reduce((a, b) => a + b, 0) / scoreList.length : 0;
        const favVotes = ballots.filter((b) => b.favoriteCode === cup.code).length;
        return { ...cup, avg, favVotes };
      })
      .sort((a, b) => b.avg - a.avg || b.favVotes - a.favVotes);
  }, [cups, ballots]);

  const oddCup = useMemo(() => cups.find((c) => c.isOdd), [cups]);

  const exportResultPng = () => {
    const canvas = document.createElement('canvas');
    const S = 1080;
    canvas.width = S;
    canvas.height = S;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, S, S);
    grad.addColorStop(0, '#003D25');
    grad.addColorStop(1, '#0A130E');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, S, S);

    ctx.strokeStyle = 'rgba(198,166,103,0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(42, 42, S - 84, S - 84);

    ctx.fillStyle = '#C6A667';
    ctx.font = '700 24px monospace';
    ctx.fillText('ROAR COFFEE® · BLIND TASTING SESSION RESULT', 78, 118);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 46px system-ui, sans-serif';
    ctx.fillText(
      mode === 'triangulation' ? 'KẾT QUẢ CUP TASTERS TRIANGULATION' : 'BẢNG XẾP HẠNG THỬ NẾM MÙ',
      78,
      188
    );

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 22px monospace';
    ctx.fillText(`${ballots.length} người tham gia · Ngày ${new Date().toLocaleDateString('vi-VN')}`, 78, 238);

    let y = 312;
    standings.forEach((st, idx) => {
      ctx.fillStyle = idx === 0 ? 'rgba(198,166,103,0.22)' : 'rgba(255,255,255,0.07)';
      ctx.fillRect(78, y, S - 156, 126);

      ctx.fillStyle = '#C6A667';
      ctx.font = '800 38px monospace';
      ctx.fillText(`#${idx + 1} · LY ${st.code}`, 108, y + 58);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 28px system-ui, sans-serif';
      ctx.fillText(st.realBeanName.slice(0, 36), 340, y + 54);

      ctx.fillStyle = '#A7F3D0';
      ctx.font = '600 22px monospace';
      ctx.fillText(
        `Điểm TB: ${st.avg.toFixed(1)}/10 · ${st.favVotes} phiếu thích nhất${st.isOdd ? ' · LY KHÁC BIỆT ★' : ''}`,
        340,
        y + 96
      );
      y += 146;
    });

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 20px monospace';
    ctx.fillText('Tổ chức thử nếm mù tại roarcoffee.vn/thu-nem-mu-ca-phe', 78, S - 72);

    const a = document.createElement('a');
    a.download = `ROAR-Blind-Tasting-${new Date().toISOString().slice(0, 10)}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
    showToast(t('Đã tải ảnh Kết Quả Thử Nếm Mù PNG!', 'Downloaded Blind Tasting Result PNG!'));
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#0A0F0C] text-[#1A1F1C] dark:text-[#F4F1EA] pb-20">
      <section className="bg-gradient-to-br from-[#0F261C] via-[#0A1A13] to-[#06100C] text-white py-10 px-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-mono text-[#C6A667] uppercase tracking-wider flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5" />
              <span>{t('BLIND TASTING & TRIANGULATION PARTY KIT', 'BLIND CUPPING & TRIANGULATION KIT')}</span>
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold">
              {t('Bộ Thử Nếm Mù Cà Phê Nhóm Bạn & Quán (Cup Tasters)', 'Blind Coffee Tasting & Triangulation Party Kit')}
            </h1>
            <p className="text-sm text-white/75">
              {t(
                'Ẩn danh tên các dòng hạt thành mã A/B/C/D để mọi người chấm điểm công tâm không thiên vị thương hiệu, rồi bấm "Mở Rèm" tiết lộ gu thật nào thắng cuộc!',
                'Secretly shuffle beans into A/B/C/D codes for unbiased group tasting or 2-same + 1-odd Cup Tasters triangulation, then reveal the true winners.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => startNewRound(mode)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
            >
              <Shuffle className="w-4 h-4 text-[#C6A667]" />
              <span>{t('Xáo mã vòng mới', 'Shuffle New Round')}</span>
            </button>
            <button
              type="button"
              onClick={() => setRevealed((r) => !r)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-extrabold text-xs cursor-pointer whitespace-nowrap"
            >
              {revealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span>{revealed ? t('Ẩn đáp án lại', 'Hide Answers') : t('Mở Rèm Tiết Lộ Đáp Án', 'Reveal Real Beans')}</span>
            </button>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Setup & Mode */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => startNewRound('flight')}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold cursor-pointer transition ${
                  mode === 'flight' ? 'bg-[#00552B] text-white' : 'bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/12 dark:border-white/12'
                }`}
              >
                {t('Thử mù 2–4 dòng hạt', 'Blind Flight (2–4 Beans)')}
              </button>
              <button
                type="button"
                onClick={() => startNewRound('triangulation')}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold cursor-pointer transition ${
                  mode === 'triangulation' ? 'bg-[#00552B] text-white' : 'bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/12 dark:border-white/12'
                }`}
              >
                {t('Cup Tasters (2 giống + 1 khác)', 'Triangulation (2+1 Odd)')}
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold">
                  {mode === 'triangulation'
                    ? t('Nhập 2 dòng hạt (Hạt #1 pha 2 ly · Hạt #2 pha 1 ly khác)', 'Enter 2 beans (Bean #1 × 2 cups · Bean #2 × 1 odd cup)')
                    : t('Danh sách hạt tham gia (Người host nhập rồi bấm Xáo mã)', 'Participating Beans (Host enters then shuffles)')}
                </span>
              </div>
              {(mode === 'triangulation' ? beanInputs.slice(0, 2) : beanInputs).map((val, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="text-xs font-mono opacity-60 w-5">#{idx + 1}</span>
                  <input
                    value={val}
                    onChange={(e) =>
                      setBeanInputs((prev) => prev.map((x, i) => (i === idx ? e.target.value : x)))
                    }
                    className="flex-1 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0D1511] px-3 py-1.5 text-xs font-semibold"
                  />
                </div>
              ))}
            </div>

            {/* Secret Cup Cards */}
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              {cups.map((cup) => (
                <div
                  key={cup.code}
                  className={`rounded-xl border p-3.5 text-center space-y-1 ${
                    revealed && cup.isOdd
                      ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/25'
                      : 'border-[#202020]/12 dark:border-white/12 bg-[#FAF8F4] dark:bg-[#0D1511]'
                  }`}
                >
                  <div className="text-lg font-mono font-extrabold text-[#00552B] dark:text-[#C6A667]">
                    LY {cup.code}
                  </div>
                  <div className="text-xs font-bold">
                    {revealed ? cup.realBeanName : t('??? (Đang ẩn danh)', '??? (Hidden)')}
                  </div>
                  {revealed && cup.isOdd && (
                    <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                      ★ {t('ĐÁP ÁN LY KHÁC BIỆT', 'THE ODD CUP')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Guest Voting Form + Live Leaderboard */}
        <div className="lg:col-span-7 space-y-5">
          <form
            onSubmit={addBallot}
            className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Users className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <span>{t('Phiếu Chấm Điểm Mù Của Từng Người Thử', 'Taster Blind Scorecard')}</span>
              </h2>
              <span className="text-xs font-mono opacity-65">{ballots.length} phiếu đã nộp</span>
            </div>

            <input
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder={t('Tên người thử (VD: Minh Anh, Bảo, Barista Tuấn...)', 'Taster name...')}
              className="w-full rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0D1511] px-3 py-2 text-xs font-semibold"
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {cups.map((cup) => (
                <label
                  key={cup.code}
                  className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#FAF8F4] dark:bg-[#0D1511] p-3 space-y-1.5 text-xs"
                >
                  <div className="flex justify-between font-mono font-bold">
                    <span>LY {cup.code}</span>
                    <span className="text-[#00552B] dark:text-[#C6A667]">{draftScores[cup.code] ?? 8}/10</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={draftScores[cup.code] ?? 8}
                    onChange={(e) => setDraftScores((prev) => ({ ...prev, [cup.code]: Number(e.target.value) }))}
                    className="w-full accent-[#00552B]"
                  />
                </label>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              {mode === 'triangulation' ? (
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-bold">{t('Đoán ly KHÁC BIỆT là:', 'Odd cup guess:')}</span>
                  {cups.map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => setDraftOddGuess(c.code)}
                      className={`px-3 py-1.5 rounded-lg font-mono font-bold cursor-pointer ${
                        draftOddGuess === c.code ? 'bg-[#00552B] text-white' : 'bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15'
                      }`}
                    >
                      {c.code}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-bold">{t('Ly thích nhất:', 'Favorite cup:')}</span>
                  {cups.map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => setDraftFav(c.code)}
                      className={`px-3 py-1.5 rounded-lg font-mono font-bold cursor-pointer ${
                        draftFav === c.code ? 'bg-[#00552B] text-white' : 'bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15'
                      }`}
                    >
                      {c.code}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                {t('Nộp phiếu chấm', 'Submit Ballot')}
              </button>
            </div>
          </form>

          {/* Results & Leaderboard */}
          <div className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#C6A667]" />
                <span>{t('Bảng Tổng Hợp Kết Quả Thử Nếm', 'Live Blind Tasting Standings')}</span>
              </h3>
              {revealed && ballots.length > 0 && (
                <button
                  type="button"
                  onClick={exportResultPng}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C6A667] text-[#111] text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t('Tải Kết Quả PNG', 'Download Result PNG')}
                </button>
              )}
            </div>

            {ballots.length === 0 ? (
              <p className="text-xs opacity-65 py-4 text-center">
                {t('Chưa có phiếu chấm nào. Nhập tên người thử và nộp phiếu phía trên để bắt đầu!', 'No ballots yet. Submit scores above to build the leaderboard.')}
              </p>
            ) : (
              <div className="space-y-3">
                {standings.map((st, idx) => (
                  <div
                    key={st.code}
                    className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#FAF8F4] dark:bg-[#0D1511] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-lg bg-[#00552B] text-[#C6A667] font-mono font-extrabold text-sm flex items-center justify-center">
                        {st.code}
                      </span>
                      <div>
                        <div className="text-xs font-bold">
                          #{idx + 1} · {revealed ? st.realBeanName : t(`Mẫu ẩn danh ${st.code}`, `Blind Sample ${st.code}`)}
                        </div>
                        <div className="text-[11px] opacity-65">
                          {st.favVotes} {t('phiếu bình chọn thích nhất', 'favorite votes')}
                        </div>
                      </div>
                    </div>
                    <div className="font-mono text-base font-extrabold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                      {st.avg.toFixed(1)}/10
                    </div>
                  </div>
                ))}

                {mode === 'triangulation' && revealed && oddCup && (
                  <div className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/25 p-3.5 space-y-1.5 text-xs">
                    <div className="font-bold text-emerald-900 dark:text-emerald-200">
                      {t(`Vinh danh Cup Tasters đoán đúng Ly khác biệt (${oddCup.code} — ${oddCup.realBeanName}):`, `Correct Triangulation Guesses (Cup ${oddCup.code}):`)}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {ballots.filter((b) => b.guessedOddCode === oddCup.code).length > 0 ? (
                        ballots
                          .filter((b) => b.guessedOddCode === oddCup.code)
                          .map((b) => (
                            <span key={b.id} className="px-2.5 py-1 rounded-md bg-emerald-600 text-white font-bold">
                              ★ {b.guestName}
                            </span>
                          ))
                      ) : (
                        <span className="opacity-75">{t('Chưa ai đoán đúng vòng này — thử vòng 2 ngay!', 'Nobody spotted the odd cup this round!')}</span>
                      )}
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-[#202020]/10 dark:border-white/10 space-y-1.5">
                  {ballots.map((b) => (
                    <div key={b.id} className="flex items-center justify-between text-xs py-1">
                      <span>
                        <strong>{b.guestName}</strong> · {mode === 'triangulation' ? `Đoán khác: Ly ${b.guessedOddCode}` : `Thích nhất: Ly ${b.favoriteCode}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setBallots((prev) => prev.filter((x) => x.id !== b.id))}
                        className="text-rose-500 p-1 cursor-pointer"
                        aria-label="Remove ballot"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <ContextualBeanBridgeBar
        titleVi="Bộ 3 Dòng Hạt Chuẩn Cho Tiệc Thử Nếm Mù Cuối Tuần"
        titleEn="Curated 3-Origin Flight For Your Blind Tasting Party"
        subtitleVi="Phối 1 Arabica Cầu Đất chua thanh + 1 Robusta Honey ngọt hậu + 1 Blend Espresso để nhóm bạn dễ nhận diện khác biệt rõ rệt."
        subtitleEn="Pair 1 crisp Cầu Đất Arabica + 1 sweet Robusta Honey + 1 Espresso Blend for an unforgettable blind triangulation session."
        keywords={['arabica', 'cầu đất', 'honey', 'robusta', 'reserve', 'signature']}
        grindHintVi="Đặt gói 250g thử nếm nhiều dòng"
        grindHintEn="250g tasting packs"
      />
    </div>
  );
};
