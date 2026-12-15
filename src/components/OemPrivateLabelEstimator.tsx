import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calculator, Check, Copy, Factory, Package, TrendingUp } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

type RoastLevel = 'light' | 'medium' | 'dark';
type BagFormat = 'kraft_valve' | 'matte_foil_zip' | 'reserve_tin';
type LabelFormat = 'decal' | 'direct_print';

const ROAST_LOSS: Record<RoastLevel, { pct: number; labelVi: string; labelEn: string }> = {
  light: { pct: 15, labelVi: 'Rang Sáng (Hao hụt 15%)', labelEn: 'Light Roast (15% Loss)' },
  medium: { pct: 18, labelVi: 'Rang Vừa (Hao hụt 18%)', labelEn: 'Medium Roast (18% Loss)' },
  dark: { pct: 21, labelVi: 'Rang Đậm (Hao hụt 21%)', labelEn: 'Dark Roast (21% Loss)' },
};

const BAG_COSTS: Record<BagFormat, { costVnd: number; labelVi: string; labelEn: string }> = {
  kraft_valve: { costVnd: 5800, labelVi: 'Túi Kraft Van 1 Chiều (5.8K/túi)', labelEn: 'Kraft 1-Way Valve Bag' },
  matte_foil_zip: { costVnd: 8500, labelVi: 'Túi Nhám Đen Ép Kim Zip (8.5K/túi)', labelEn: 'Matte Foil Zip Bag' },
  reserve_tin: { costVnd: 29000, labelVi: 'Hộp Thiếc Reserve Quà Tặng (29K/hộp)', labelEn: 'Premium Reserve Tin' },
};

const LABEL_COSTS: Record<LabelFormat, { costVnd: number; labelVi: string; labelEn: string }> = {
  decal: { costVnd: 2200, labelVi: 'Tem Decal Chống Nước (2.2K)', labelEn: 'Waterproof Decal Label' },
  direct_print: { costVnd: 4500, labelVi: 'In Lụa / KTS Trực Tiếp Lên Túi (4.5K)', labelEn: 'Direct Print On Bag' },
};

export const OemPrivateLabelEstimator: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const isVi = lang === 'vi';
  const { showToast } = useStore();

  const [monthlyKg, setMonthlyKg] = useState<number>(100);
  const [arabicaPct, setArabicaPct] = useState<number>(30); // remaining is Fine Robusta
  const [roastLevel, setRoastLevel] = useState<RoastLevel>('medium');
  const [packGrams, setPackGrams] = useState<250 | 500 | 1000>(500);
  const [bagFormat, setBagFormat] = useState<BagFormat>('matte_foil_zip');
  const [labelFormat, setLabelFormat] = useState<LabelFormat>('decal');
  const [targetRetailPerBag, setTargetRetailPerBag] = useState<number>(215000);
  const [copiedQuote, setCopiedQuote] = useState(false);

  const metrics = useMemo(() => {
    const robustaPct = 100 - arabicaPct;
    // Reference Vietnam green bean pricing (VND/kg)
    const greenRobustaVnd = 128000;
    const greenArabicaVnd = 198000;
    const blendedGreenPerKg = Math.round((robustaPct * greenRobustaVnd + arabicaPct * greenArabicaVnd) / 100);

    // Yield after roast loss
    const lossPct = ROAST_LOSS[roastLevel].pct;
    const greenRequiredKg = monthlyKg / (1 - lossPct / 100);
    const greenCostPerRoastedKg = Math.round(blendedGreenPerKg / (1 - lossPct / 100));

    // Tiered ROAR OEM Roasting + QC + Nitrogen Flush Service Fee (VND/kg roasted)
    const roastingFeePerKg =
      monthlyKg >= 500 ? 22000 : monthlyKg >= 200 ? 28000 : monthlyKg >= 100 ? 34000 : 42000;

    const bagsPerKg = 1000 / packGrams;
    const totalBags = Math.round(monthlyKg * bagsPerKg);

    const bagUnitCost = BAG_COSTS[bagFormat].costVnd + LABEL_COSTS[labelFormat].costVnd + 1800; // +1800 labor/seal/carton
    const packagingPerKg = Math.round(bagUnitCost * bagsPerKg);

    const totalCostPerKg = greenCostPerRoastedKg + roastingFeePerKg + packagingPerKg;
    const landedCostPerBag = Math.round(totalCostPerKg / bagsPerKg);
    const totalMonthlyInvestment = totalCostPerKg * monthlyKg;

    const profitPerBag = targetRetailPerBag - landedCostPerBag;
    const marginPct = targetRetailPerBag > 0 ? Math.round((profitPerBag / targetRetailPerBag) * 100) : 0;
    const monthlyGrossProfit = profitPerBag * totalBags;

    return {
      robustaPct,
      blendedGreenPerKg,
      greenRequiredKg: Math.round(greenRequiredKg),
      greenCostPerRoastedKg,
      roastingFeePerKg,
      packagingPerKg,
      totalBags,
      totalCostPerKg,
      landedCostPerBag,
      totalMonthlyInvestment,
      profitPerBag,
      marginPct,
      monthlyGrossProfit,
    };
  }, [arabicaPct, bagFormat, labelFormat, monthlyKg, packGrams, roastLevel, targetRetailPerBag]);

  const handleCopyQuote = () => {
    const text = [
      `🏭 DỰ TOÁN RANG GIA CÔNG OEM — ROAR COFFEE® VIETNAM`,
      `• Sản lượng mục tiêu: ${monthlyKg} kg thành phẩm/tháng (${metrics.totalBags} gói ${packGrams}g)`,
      `• Công thức phối: ${metrics.robustaPct}% Fine Robusta + ${arabicaPct}% Arabica Cầu Đất (${ROAST_LOSS[roastLevel].labelVi})`,
      `• Nhân xanh cần nhập: ~${metrics.greenRequiredKg} kg (bình quân ${metrics.blendedGreenPerKg.toLocaleString('vi-VN')}₫/kg)`,
      `• Phí rang chuẩn profile + QC + thổi Nitơ: ${metrics.roastingFeePerKg.toLocaleString('vi-VN')}₫/kg`,
      `• Bao bì & tem (${BAG_COSTS[bagFormat].labelVi}): ${metrics.packagingPerKg.toLocaleString('vi-VN')}₫/kg`,
      `---`,
      `✅ GIÁ THÀNH PHẨM TRỌN GÓI: ${metrics.totalCostPerKg.toLocaleString('vi-VN')}₫/kg (${metrics.landedCostPerBag.toLocaleString('vi-VN')}₫ / gói ${packGrams}g)`,
      `💰 Lợi nhuận gộp dự kiến (giá bán ${targetRetailPerBag.toLocaleString('vi-VN')}₫/gói): ${metrics.marginPct}% (~${metrics.monthlyGrossProfit.toLocaleString('vi-VN')}₫/tháng)`,
    ].join('\n');
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedQuote(true);
    showToast(t('Đã chép bảng dự toán OEM — dán gửi Zalo/Email ngay!', 'Copied OEM cost estimate!'));
    window.setTimeout(() => setCopiedQuote(false), 2200);
  };

  return (
    <section className="space-y-6">
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* LEFT: OEM Production Configurator */}
        <div className="lg:col-span-7 p-6 sm:p-8 space-y-5 border-b lg:border-b-0 lg:border-r border-[#202020]/10 dark:border-white/10">
          <div className="space-y-1.5">
            <p className="text-xs font-mono font-semibold uppercase tracking-[0.15em] text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
              <Factory className="w-3.5 h-3.5" />
              <span>{t('Trợ Lý Định Giá Rang Gia Công & Đóng Gói OEM (B2B)', 'Private Label OEM Roasting & Packaging Cost Estimator')}</span>
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Tính Chuẩn Giá Vốn Thành Phẩm Thương Hiệu Riêng Trong 30 Giây', 'Estimate Landed Private-Label Coffee Cost in 30 Seconds')}
            </h2>
          </div>

          {/* Monthly Volume Slider */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-semibold">{t('Sản lượng rang gia công / tháng', 'Monthly Roasted Volume')}</span>
              <span className="font-mono font-extrabold text-sm text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {monthlyKg} kg ({metrics.totalBags.toLocaleString('vi-VN')} {t('gói', 'bags')})
              </span>
            </div>
            <input
              type="range"
              min={20}
              max={1000}
              step={10}
              value={monthlyKg}
              onChange={(e) => setMonthlyKg(Number(e.target.value))}
              className="w-full accent-[#00552B] cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono opacity-60">
              <span>20kg (MOQ)</span>
              <span>100kg (-19% phí rang)</span>
              <span>500kg+ (Giá xưởng)</span>
              <span>1.000kg</span>
            </div>
          </div>

          {/* Arabica / Robusta Blend Slider */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-semibold">{t('Tỷ lệ phối trộn nhân xanh', 'Green Bean Blend Ratio')}</span>
              <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {metrics.robustaPct}% Robusta · {arabicaPct}% Arabica
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={10}
              value={arabicaPct}
              onChange={(e) => setArabicaPct(Number(e.target.value))}
              className="w-full accent-[#00552B] cursor-pointer"
            />
          </div>

          {/* Roast Level & Pack Size */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5">
              <label className="block font-semibold opacity-75">{t('Mức độ rang (Tính hao hụt ẩm)', 'Roast Level (Moisture Loss)')}</label>
              <select
                value={roastLevel}
                onChange={(e) => setRoastLevel(e.target.value as RoastLevel)}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-semibold"
              >
                {(Object.keys(ROAST_LOSS) as RoastLevel[]).map((k) => (
                  <option key={k} value={k}>
                    {isVi ? ROAST_LOSS[k].labelVi : ROAST_LOSS[k].labelEn}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block font-semibold opacity-75">{t('Quy cách đóng gói mỗi túi', 'Bag Weight Format')}</label>
              <div className="grid grid-cols-3 gap-1.5">
                {([250, 500, 1000] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      setPackGrams(g);
                      setTargetRetailPerBag(g === 250 ? 125000 : g === 500 ? 215000 : 395000);
                    }}
                    className={`py-2 rounded-lg border font-mono font-bold cursor-pointer ${
                      packGrams === g
                        ? 'bg-[#00552B] text-white border-[#00552B]'
                        : 'bg-[#FAF7F0] dark:bg-[#0E1512] border-[#202020]/15 dark:border-white/15'
                    }`}
                  >
                    {g === 1000 ? '1kg' : `${g}g`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Packaging & Labeling */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5">
              <label className="block font-semibold opacity-75">{t('Chất liệu bao bì OEM', 'Packaging Material')}</label>
              <select
                value={bagFormat}
                onChange={(e) => setBagFormat(e.target.value as BagFormat)}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-semibold"
              >
                {(Object.keys(BAG_COSTS) as BagFormat[]).map((k) => (
                  <option key={k} value={k}>
                    {isVi ? BAG_COSTS[k].labelVi : BAG_COSTS[k].labelEn}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block font-semibold opacity-75">{t('Công nghệ in nhãn thương hiệu', 'Branding / Label Print')}</label>
              <select
                value={labelFormat}
                onChange={(e) => setLabelFormat(e.target.value as LabelFormat)}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-semibold"
              >
                {(Object.keys(LABEL_COSTS) as LabelFormat[]).map((k) => (
                  <option key={k} value={k}>
                    {isVi ? LABEL_COSTS[k].labelVi : LABEL_COSTS[k].labelEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Target Selling Price */}
          <div className="pt-2 border-t border-[#202020]/10 dark:border-white/10 text-xs space-y-1.5">
            <div className="flex justify-between">
              <label className="font-semibold">{t(`Giá bán dự kiến của thương hiệu bạn (1 gói ${packGrams}g)`, `Your Target Selling Price (per ${packGrams}g bag)`)}</label>
              <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {targetRetailPerBag.toLocaleString('vi-VN')} ₫
              </span>
            </div>
            <input
              type="range"
              min={60000}
              max={650000}
              step={5000}
              value={targetRetailPerBag}
              onChange={(e) => setTargetRetailPerBag(Number(e.target.value))}
              className="w-full accent-[#C6A667] cursor-pointer"
            />
          </div>
        </div>

        {/* RIGHT: Cost Breakdown & Margin Dashboard */}
        <div className="lg:col-span-5 bg-gradient-to-br from-[#00311D] via-[#004425] to-[#0B1D14] text-[#F8F5EF] p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <p className="text-[11px] font-mono uppercase tracking-[0.15em] text-[#C6A667] inline-flex items-center gap-1.5">
              <Calculator className="w-3.5 h-3.5" />
              <span>{t('CẤU TRÚC GIÁ THÀNH OEM TRỌN GÓI', 'LANDED OEM COST STRUCTURE')}</span>
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-black/25 border border-[#C6A667]/35 p-3.5">
                <span className="text-[10px] font-mono uppercase text-[#C6A667] block">
                  {t(`Giá vốn / gói ${packGrams}g`, `Cost / ${packGrams}g Bag`)}
                </span>
                <p className="text-2xl font-mono font-extrabold text-[#E7C983] tabular-nums mt-0.5">
                  {metrics.landedCostPerBag.toLocaleString('vi-VN')}₫
                </p>
              </div>
              <div className="rounded-xl bg-black/25 border border-white/15 p-3.5">
                <span className="text-[10px] font-mono uppercase text-[#C6A667] block">
                  {t('Biên lợi nhuận gộp', 'Gross Profit Margin')}
                </span>
                <p className={`text-2xl font-mono font-extrabold tabular-nums mt-0.5 ${metrics.marginPct >= 30 ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {metrics.marginPct}%
                </p>
              </div>
            </div>

            {/* Line-item breakdown per KG */}
            <div className="rounded-xl bg-black/25 border border-white/12 p-4 space-y-2.5 text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="opacity-75">{t(`Nhân xanh sau hao hụt (${metrics.greenRequiredKg}kg nhân)`, `Green coffee post-roast (${metrics.greenRequiredKg}kg green)`)}</span>
                <span className="font-mono font-bold">{metrics.greenCostPerRoastedKg.toLocaleString('vi-VN')}₫/kg</span>
              </div>
              <div className="flex justify-between">
                <span className="opacity-75">{t('Phí rang profile + QC + Nitơ', 'Roasting + QC + N2 Flush')}</span>
                <span className="font-mono font-bold">{metrics.roastingFeePerKg.toLocaleString('vi-VN')}₫/kg</span>
              </div>
              <div className="flex justify-between">
                <span className="opacity-75">{t('Bao bì + Tem nhãn + Đóng gói', 'Bags + Labels + Packing')}</span>
                <span className="font-mono font-bold">{metrics.packagingPerKg.toLocaleString('vi-VN')}₫/kg</span>
              </div>
              <div className="flex justify-between pt-2.5 border-t border-white/15 text-sm font-bold text-[#E7C983]">
                <span>{t('Tổng giá vốn 1kg thành phẩm', 'Total Landed Cost / KG')}</span>
                <span className="font-mono">{metrics.totalCostPerKg.toLocaleString('vi-VN')}₫</span>
              </div>
            </div>

            <div className="rounded-xl bg-black/20 border border-white/12 p-3.5 space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="inline-flex items-center gap-1.5 opacity-80">
                  <Package className="w-3.5 h-3.5 text-[#C6A667]" />
                  {t('Vốn đầu tư lô hàng tháng', 'Monthly Batch Investment')}
                </span>
                <span className="font-mono font-bold">{(metrics.totalMonthlyInvestment / 1_000_000).toFixed(1)} tr ₫</span>
              </div>
              <div className="flex justify-between">
                <span className="inline-flex items-center gap-1.5 opacity-80">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-300" />
                  {t('Lợi nhuận gộp dự kiến / tháng', 'Projected Monthly Gross Profit')}
                </span>
                <span className="font-mono font-bold text-emerald-300">
                  +{(Math.max(0, metrics.monthlyGrossProfit) / 1_000_000).toFixed(1)} tr ₫
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleCopyQuote}
              className="w-full py-2.5 px-4 rounded-xl bg-[#C6A667] hover:bg-[#b59556] text-[#111111] font-extrabold text-xs inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              {copiedQuote ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedQuote ? t('Đã chép dự toán OEM!', 'Copied OEM Estimate!') : t('Chép bảng dự toán gửi Zalo / Sếp', 'Copy OEM Estimate Summary')}</span>
            </button>
            <Link
              to={localePath('/oem-studio')}
              className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <span>{t('Thiết kế mẫu bao bì 3D tại OEM Studio', 'Design 3D Packaging in OEM Studio')}</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#C6A667]" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};
