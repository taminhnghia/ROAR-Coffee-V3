import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Coffee,
  Printer,
  RotateCcw,
  Square,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

interface RecipeIngredient {
  nameVi: string;
  nameEn: string;
  qtyLabel: string;
  costVnd: number;
  isCoffee?: boolean;
  coffeeGrams?: number;
}

interface DrinkRecipe {
  id: string;
  nameVi: string;
  nameEn: string;
  category: 'phin' | 'espresso' | 'coldbrew' | 'signature';
  suggestedPriceVnd: number;
  roarBeanVi: string;
  prepSeconds: string;
  stepsVi: string[];
  ingredients: RecipeIngredient[];
}

const DRINK_RECIPES: DrinkRecipe[] = [
  {
    id: 'phin_sua_da',
    nameVi: 'Cà Phê Phin Sữa Đá Sài Gòn',
    nameEn: 'Saigon Phin Milk Coffee',
    category: 'phin',
    suggestedPriceVnd: 35000,
    roarBeanVi: 'ROAR Fine Robusta Honey (Xay Phin)',
    prepSeconds: '4–5 phút',
    stepsVi: [
      'Tráng phin nhôm bằng nước sôi 95°C, cho 25g bột vào lắc phẳng.',
      'Ủ (bloom) 25ml nước 94°C trong 45 giây cho nở đều.',
      'Châm tiếp 55ml nước 94°C, thu 45ml cốt cà phê đậm sánh.',
      'Đánh đều với 35ml sữa đặc, rót lên ly đầy đá viên già.',
    ],
    ingredients: [
      { nameVi: 'Cà phê ROAR rang mộc', nameEn: 'ROAR Roasted Coffee', qtyLabel: '25g', costVnd: 0, isCoffee: true, coffeeGrams: 25 },
      { nameVi: 'Sữa đặc có đường', nameEn: 'Condensed Milk', qtyLabel: '35ml', costVnd: 2600 },
      { nameVi: 'Đá viên tinh khiết + Ly/Ống hút', nameEn: 'Ice + Cup/Straw', qtyLabel: '1 bộ', costVnd: 2200 },
    ],
  },
  {
    id: 'double_espresso',
    nameVi: 'Double Espresso Chuẩn Ý',
    nameEn: 'Classic Double Espresso',
    category: 'espresso',
    suggestedPriceVnd: 42000,
    roarBeanVi: 'ROAR Signature Reserve Blend 70/30',
    prepSeconds: '28–30 giây',
    stepsVi: [
      'Cân chính xác 18g hạt, xay mịn đồng đều, phân bổ WDT và nén lực 15kg.',
      'Xả nước đầu group 2 giây, lắp tay pha ngay lập tức.',
      'Chiết xuất ở 9 bar · 93°C, thu 36g espresso (tỷ lệ 1:2) trong 28 giây.',
      'Phục vụ kèm 1 ly nước lọc ấm tráng miệng.',
    ],
    ingredients: [
      { nameVi: 'Cà phê ROAR Espresso Blend', nameEn: 'ROAR Espresso Blend', qtyLabel: '18g', costVnd: 0, isCoffee: true, coffeeGrams: 18 },
      { nameVi: 'Nước lọc chuẩn khoáng + Ly sứ/mang đi', nameEn: 'Mineral Water + Cup', qtyLabel: '1 phần', costVnd: 1800 },
    ],
  },
  {
    id: 'bac_xiu_roar',
    nameVi: 'Bạc Xỉu 3 Tầng ROAR',
    nameEn: 'ROAR 3-Layer Bac Xiu',
    category: 'signature',
    suggestedPriceVnd: 45000,
    roarBeanVi: 'ROAR Signature Blend 70/30',
    prepSeconds: '60 giây',
    stepsVi: [
      'Rót 30ml sữa đặc vào đáy ly, thêm đá đến 80% ly.',
      'Rót nhẹ 100ml sữa tươi thanh trùng không đường tạo tầng trắng.',
      'Đánh bọt 30ml cốt cà phê (hoặc single espresso) rồi rót chậm lên trên cùng.',
    ],
    ingredients: [
      { nameVi: 'Cà phê ROAR rang mộc', nameEn: 'ROAR Roasted Coffee', qtyLabel: '18g', costVnd: 0, isCoffee: true, coffeeGrams: 18 },
      { nameVi: 'Sữa tươi thanh trùng', nameEn: 'Fresh Milk', qtyLabel: '100ml', costVnd: 3400 },
      { nameVi: 'Sữa đặc có đường', nameEn: 'Condensed Milk', qtyLabel: '30ml', costVnd: 2200 },
      { nameVi: 'Ly mang đi + Đá viên', nameEn: 'Cup + Ice', qtyLabel: '1 bộ', costVnd: 2400 },
    ],
  },
  {
    id: 'ca_phe_muoi',
    nameVi: 'Cà Phê Muối Kem Béo Huế',
    nameEn: 'Hue Salted Cream Coffee',
    category: 'signature',
    suggestedPriceVnd: 48000,
    roarBeanVi: 'ROAR Fine Robusta Honey',
    prepSeconds: '90 giây',
    stepsVi: [
      'Đánh sẵn kem muối (Rich lùn + Whipping + sữa đặc + 1.5g muối hồng) độ sánh vừa.',
      'Pha 40ml cốt phin (hoặc double ristretto) khuấy với 15ml sữa đặc và đá.',
      'Rót 45ml kem muối béo phủ bề mặt, rắc nhẹ bột cacao nguyên chất.',
    ],
    ingredients: [
      { nameVi: 'Cà phê ROAR rang mộc', nameEn: 'ROAR Roasted Coffee', qtyLabel: '22g', costVnd: 0, isCoffee: true, coffeeGrams: 22 },
      { nameVi: 'Hỗn hợp kem muối béo', nameEn: 'Salted Cream Base', qtyLabel: '45ml', costVnd: 4800 },
      { nameVi: 'Sữa đặc + Bột cacao + Ly/Đá', nameEn: 'Condensed Milk + Cocoa + Cup', qtyLabel: '1 phần', costVnd: 3600 },
    ],
  },
  {
    id: 'coldbrew_cam_sa',
    nameVi: 'Cold Brew Cam Vàng & Sả Tươi',
    nameEn: 'Orange Lemongrass Cold Brew',
    category: 'coldbrew',
    suggestedPriceVnd: 55000,
    roarBeanVi: 'Arabica Cầu Đất Specialty Washed',
    prepSeconds: '45 giây (ủ sẵn 14h)',
    stepsVi: [
      'Ủ sẵn Cold Brew tỷ lệ 1:10 (100g bột thô : 1000ml nước mát) trong 14 giờ ở 4°C.',
      'Lắc đều 90ml cốt Cold Brew + 35ml nước cam tươi + 15ml syrup sả gừng.',
      'Rót ra ly đá khối lớn, trang trí 1 lát cam vàng sấy & nhánh sả tươi.',
    ],
    ingredients: [
      { nameVi: 'Arabica Cầu Đất (10g/ly ủ sẵn)', nameEn: 'Cau Dat Arabica Cold Brew', qtyLabel: '12g', costVnd: 0, isCoffee: true, coffeeGrams: 12 },
      { nameVi: 'Cam vàng tươi + Syrup sả', nameEn: 'Fresh Orange + Lemongrass Syrup', qtyLabel: '50ml', costVnd: 5200 },
      { nameVi: 'Cam sấy trang trí + Ly/Đá', nameEn: 'Dried Orange + Cup/Ice', qtyLabel: '1 bộ', costVnd: 2800 },
    ],
  },
  {
    id: 'cappuccino',
    nameVi: 'Cappuccino / Flat White',
    nameEn: 'Cappuccino / Flat White',
    category: 'espresso',
    suggestedPriceVnd: 52000,
    roarBeanVi: 'ROAR Signature Reserve Blend 70/30',
    prepSeconds: '75 giây',
    stepsVi: [
      'Chiết xuất 1 shot double espresso 36g vào tách sứ 180ml đã làm ấm.',
      'Đánh nóng 140ml sữa tươi thanh trùng ở 60–65°C tạo microfoam mịn mượt.',
      'Rót latte art chuẩn hình tim / rosetta, bề mặt bóng không bọt khí to.',
    ],
    ingredients: [
      { nameVi: 'Cà phê ROAR Espresso Blend', nameEn: 'ROAR Espresso Blend', qtyLabel: '18g', costVnd: 0, isCoffee: true, coffeeGrams: 18 },
      { nameVi: 'Sữa tươi thanh trùng béo 3.5%', nameEn: 'Whole Fresh Milk', qtyLabel: '140ml', costVnd: 4900 },
      { nameVi: 'Điện/Nước/Hao hụt ly', nameEn: 'Utilities & Packaging', qtyLabel: '1 phần', costVnd: 2000 },
    ],
  },
];

const SHIFT_CHECKLISTS = {
  opening: [
    'Bật máy pha Espresso trước 20 phút, kiểm tra áp suất nồi hơi (1.1–1.2 bar) và nhiệt độ 93°C.',
    'Kiểm tra máy xay, xả bỏ 5g bột cũ qua đêm và test thử 1 shot Dial-in (18g in → 36g out / 27–30s).',
    'Kiểm tra hạn sử dụng sữa tươi, kem muối, cốt Cold Brew ủ trong tủ mát (2–4°C).',
    'Chuẩn bị đủ ly, nắp, ống hút, khăn lau vòi đánh sữa riêng biệt (khăn xanh) & khăn mặt quầy.',
    'Cập nhật bảng giá & số tồn hạt bán lẻ tại quầy trưng bày ROAR.',
  ],
  closing: [
    'Vệ sinh họng pha bằng bột tẩy chuyên dụng (Backflush 5 lần) và ngâm tay pha, lưới lọc 15 phút.',
    'Xả sạch vòi hơi đánh sữa, lau khô thân máy và tắt nguồn/van cấp nước an toàn.',
    'Hút sạch vụn bột trong hộc máy xay, đậy kín túi hạt rang còn dư bằng kẹp khóa van 1 chiều.',
    'Vệ sinh toàn bộ bình ủ Cold Brew, khay đá, bề mặt quầy inox và bồn rửa.',
    'Chốt số liệu bán hàng, kiểm kho nguyên liệu sắp hết để gửi đơn đặt hạt ROAR cho ca hôm sau.',
  ],
};

export const BaristaSopCostingKit: React.FC = () => {
  const { lang, t } = useI18n();
  const { formatPrice } = useStore();
  const [activeTab, setActiveTab] = useState<'costing' | 'sop'>('costing');
  const [beanCostPerKg, setBeanCostPerKg] = useState(295000); // Wholesale ROAR price/kg
  const [selectedRecipeId, setSelectedRecipeId] = useState(DRINK_RECIPES[0].id);
  const [customSellPrices, setCustomSellPrices] = useState<Record<string, number>>({});
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  const selectedRecipe = useMemo(
    () => DRINK_RECIPES.find((r) => r.id === selectedRecipeId) || DRINK_RECIPES[0],
    [selectedRecipeId]
  );

  const calcRecipe = (r: DrinkRecipe) => {
    const totalCost = r.ingredients.reduce((sum, ing) => {
      if (ing.isCoffee && ing.coffeeGrams) {
        return sum + Math.round((beanCostPerKg / 1000) * ing.coffeeGrams);
      }
      return sum + ing.costVnd;
    }, 0);
    const sellPrice = customSellPrices[r.id] ?? r.suggestedPriceVnd;
    const profit = sellPrice - totalCost;
    const marginPct = sellPrice > 0 ? Math.round((profit / sellPrice) * 1000) / 10 : 0;
    const cogsPct = sellPrice > 0 ? Math.round((totalCost / sellPrice) * 1000) / 10 : 0;
    return { totalCost, sellPrice, profit, marginPct, cogsPct };
  };

  const activeCalc = calcRecipe(selectedRecipe);

  const toggleCheck = (key: string) => {
    setCheckedItems((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const totalChecklistCount = SHIFT_CHECKLISTS.opening.length + SHIFT_CHECKLISTS.closing.length;
  const doneChecklistCount = Object.values(checkedItems).filter(Boolean).length;

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EFEAE0] dark:bg-white/10">
          <button
            type="button"
            onClick={() => setActiveTab('costing')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
              activeTab === 'costing'
                ? 'bg-white dark:bg-[#17261F] text-[#00552B] dark:text-[#C6A667] shadow-xs'
                : 'text-[#202020]/70 dark:text-white/70'
            }`}
          >
            {t('Bộ Công Thức & Tính Cost Ly (6 Món Chủ Lực)', 'Menu Recipes & Cup Costing')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sop')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
              activeTab === 'sop'
                ? 'bg-white dark:bg-[#17261F] text-[#00552B] dark:text-[#C6A667] shadow-xs'
                : 'text-[#202020]/70 dark:text-white/70'
            }`}
          >
            {t(`Checklist Mở Ca / Đóng Ca (${doneChecklistCount}/${totalChecklistCount})`, `Shift SOP Checklist (${doneChecklistCount}/${totalChecklistCount})`)}
          </button>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111111] dark:bg-[#C6A667] text-white dark:text-[#111111] text-xs font-semibold cursor-pointer whitespace-nowrap"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>{t('In Bộ SOP Quán', 'Print Barista SOP')}</span>
        </button>
      </div>

      {activeTab === 'costing' ? (
        <div className="space-y-6">
          {/* Global Wholesale Bean Price Control */}
          <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
            <div>
              <p className="text-xs font-bold text-[#111111] dark:text-white">
                {t('Giá nhập hạt cà phê rang mộc ROAR (VND / 1kg)', 'ROAR Roasted Bean Wholesale Cost (VND / kg)')}
              </p>
              <p className="text-xs text-[#202020]/65 dark:text-white/65">
                {t('Điều chỉnh giá nhập theo sản lượng quán để hệ thống cập nhật ngay giá vốn và biên lợi nhuận toàn menu.', 'Adjust bean cost per kg to recalculate COGS and gross margin across every recipe.')}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                type="number"
                step={5000}
                min={100000}
                max={1200000}
                value={beanCostPerKg}
                onChange={(e) => setBeanCostPerKg(Math.max(100000, Number(e.target.value) || 295000))}
                className="w-36 px-3 py-2 rounded-lg border border-[#202020]/20 dark:border-white/20 bg-transparent text-sm font-mono font-bold tabular-nums text-right"
              />
              <span className="text-xs font-mono text-[#202020]/60 dark:text-white/60">đ/kg</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Recipe Selector List */}
            <div className="lg:col-span-5 space-y-2.5 print:hidden">
              {DRINK_RECIPES.map((r) => {
                const c = calcRecipe(r);
                const selected = r.id === selectedRecipe.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedRecipeId(r.id)}
                    className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#00552B] bg-[#00552B]/6 dark:border-[#C6A667] dark:bg-[#C6A667]/10'
                        : 'border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] hover:border-[#00552B]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#111111] dark:text-white">
                        {lang === 'en' ? r.nameEn : r.nameVi}
                      </span>
                      <span className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                        {c.marginPct}% {t('lãi gộp', 'margin')}
                      </span>
                    </div>
                    <p className="text-xs font-mono tabular-nums text-[#202020]/65 dark:text-white/65 mt-1">
                      Cost: {formatPrice(c.totalCost)} · {t('Bán', 'Sell')}: {formatPrice(c.sellPrice)} · {t('Lãi', 'Profit')}: {formatPrice(c.profit)}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Selected Recipe Detail & Cost Card */}
            <div className="lg:col-span-7 rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#202020]/10 dark:border-white/10">
                <div>
                  <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                    <Coffee className="w-3.5 h-3.5" />
                    <span>{selectedRecipe.roarBeanVi} · {selectedRecipe.prepSeconds}</span>
                  </p>
                  <h3 className="text-lg sm:text-xl font-bold text-[#111111] dark:text-white mt-0.5">
                    {lang === 'en' ? selectedRecipe.nameEn : selectedRecipe.nameVi}
                  </h3>
                </div>
                <div className="flex items-center gap-2 shrink-0 print:hidden">
                  <label className="text-xs text-[#202020]/65 dark:text-white/65">{t('Giá bán/ly:', 'Menu Price:')}</label>
                  <input
                    type="number"
                    step={1000}
                    min={10000}
                    value={activeCalc.sellPrice}
                    onChange={(e) =>
                      setCustomSellPrices((prev) => ({
                        ...prev,
                        [selectedRecipe.id]: Math.max(10000, Number(e.target.value) || selectedRecipe.suggestedPriceVnd),
                      }))
                    }
                    className="w-28 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono font-bold text-right"
                  />
                </div>
              </div>

              {/* Unit Economics Strip */}
              <div className="grid grid-cols-3 gap-3 pb-4 border-b border-[#202020]/10 dark:border-white/10">
                <div>
                  <p className="text-xs text-[#202020]/60 dark:text-white/60">{t('Giá vốn (COGS / ly)', 'Cost per Cup')}</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                    {formatPrice(activeCalc.totalCost)} ({activeCalc.cogsPct}%)
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#202020]/60 dark:text-white/60">{t('Lãi gộp / ly', 'Gross Profit / Cup')}</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-[#00552B] dark:text-[#C6A667]">
                    {formatPrice(activeCalc.profit)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#202020]/60 dark:text-white/60">{t('Biên lợi nhuận gộp', 'Gross Margin')}</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-[#111111] dark:text-white">
                    {activeCalc.marginPct}%
                  </p>
                </div>
              </div>

              {/* Ingredients Table */}
              <div>
                <p className="text-xs font-bold text-[#111111] dark:text-white mb-2">
                  {t('Định lượng nguyên liệu & Giá vốn chi tiết', 'Standard Recipe & Cost Breakdown')}
                </p>
                <table className="w-full text-xs text-left">
                  <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
                    {selectedRecipe.ingredients.map((ing, idx) => {
                      const cost =
                        ing.isCoffee && ing.coffeeGrams
                          ? Math.round((beanCostPerKg / 1000) * ing.coffeeGrams)
                          : ing.costVnd;
                      return (
                        <tr key={idx}>
                          <td className="py-2 pr-3 font-medium text-[#111111] dark:text-white">
                            {lang === 'en' ? ing.nameEn : ing.nameVi}
                          </td>
                          <td className="py-2 pr-3 font-mono text-[#202020]/65 dark:text-white/65">{ing.qtyLabel}</td>
                          <td className="py-2 text-right font-mono font-semibold tabular-nums">{formatPrice(cost)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Barista Steps */}
              <div className="pt-3 border-t border-[#202020]/10 dark:border-white/10">
                <p className="text-xs font-bold text-[#111111] dark:text-white mb-2">
                  {t('Quy trình thao tác chuẩn Barista (SOP)', 'Standard Barista Preparation Steps')}
                </p>
                <ol className="space-y-1.5 text-xs text-[#202020]/80 dark:text-white/80 list-decimal list-inside leading-relaxed">
                  {selectedRecipe.stepsVi.map((st, idx) => (
                    <li key={idx}>{st}</li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Shift SOP Checklist */
        <div className="space-y-4">
          <div className="flex items-center justify-between print:hidden">
            <p className="text-xs text-[#202020]/70 dark:text-white/70">
              {t('Tích hoàn thành từng hạng mục hoặc in bản cứng dán tại quầy pha chế.', 'Check off each shift item or print a laminated copy for your bar.')}
            </p>
            <button
              type="button"
              onClick={() => setCheckedItems({})}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('Đặt lại ca mới', 'Reset Shift')}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {(['opening', 'closing'] as const).map((shift) => (
              <div
                key={shift}
                className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] p-5 space-y-3"
              >
                <h3 className="text-sm font-bold text-[#00552B] dark:text-[#C6A667]">
                  {shift === 'opening'
                    ? t('01. Checklist Mở Ca Quầy Bar (Opening Shift)', '01. Opening Bar Shift Checklist')
                    : t('02. Checklist Đóng Ca & Vệ Sinh Máy (Closing Shift)', '02. Closing Shift & Machine Cleaning')}
                </h3>
                <ul className="space-y-2.5">
                  {SHIFT_CHECKLISTS[shift].map((item, idx) => {
                    const key = `${shift}-${idx}`;
                    const done = Boolean(checkedItems[key]);
                    return (
                      <li key={key}>
                        <button
                          type="button"
                          onClick={() => toggleCheck(key)}
                          className={`w-full flex items-start gap-2.5 text-left text-xs leading-relaxed p-2.5 rounded-xl border transition-colors cursor-pointer ${
                            done
                              ? 'border-[#00552B]/30 bg-[#00552B]/6 text-[#202020]/55 dark:text-white/55 line-through'
                              : 'border-[#202020]/10 dark:border-white/10 text-[#111111] dark:text-white hover:border-[#00552B]/40'
                          }`}
                        >
                          {done ? (
                            <CheckSquare className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-4 h-4 text-[#202020]/40 dark:text-white/40 shrink-0 mt-0.5" />
                          )}
                          <span>{item}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
