import React, { useMemo, useState } from 'react';
import { Download, FlaskConical, Plus, Trash2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface IngredientRow {
  id: string;
  name: string;
  qty: number;
  unit: 'ml' | 'g' | 'cái';
  costPerUnitVnd: number;
  kcalPerUnit: number;
  caffeineMg: number;
}

const PRESET_RECIPES: Array<{ label: string; title: string; season: string; rows: IngredientRow[] }> = [
  {
    label: 'Cà Phê Muối Kem Bơ Thu Đông',
    title: 'ROAR Salted Avocado Cream Coffee',
    season: 'Thu – Đông 2026',
    rows: [
      { id: 'r1', name: 'Cốt Espresso Fine Robusta ROAR', qty: 45, unit: 'ml', costPerUnitVnd: 160, kcalPerUnit: 0.2, caffeineMg: 125 },
      { id: 'r2', name: 'Sữa đặc có đường', qty: 25, unit: 'ml', costPerUnitVnd: 75, kcalPerUnit: 3.3, caffeineMg: 0 },
      { id: 'r3', name: 'Kem béo Richs + Muối hồng', qty: 35, unit: 'ml', costPerUnitVnd: 135, kcalPerUnit: 2.9, caffeineMg: 0 },
      { id: 'r4', name: 'Sữa tươi thanh trùng', qty: 60, unit: 'ml', costPerUnitVnd: 40, kcalPerUnit: 0.62, caffeineMg: 0 },
      { id: 'r5', name: 'Ly PET + Nắp + Ống hút + Đá', qty: 1, unit: 'cái', costPerUnitVnd: 2600, kcalPerUnit: 0, caffeineMg: 0 },
    ],
  },
  {
    label: 'Cold Brew Cam Sành Mật Ong Hè',
    title: 'ROAR Honey Mandarin Cold Brew',
    season: 'Xuân – Hè 2026',
    rows: [
      { id: 'c1', name: 'Cốt Cold Brew Arabica Cầu Đất (1:5)', qty: 100, unit: 'ml', costPerUnitVnd: 95, kcalPerUnit: 0.1, caffeineMg: 110 },
      { id: 'c2', name: 'Nước ép cam sành tươi', qty: 70, unit: 'ml', costPerUnitVnd: 70, kcalPerUnit: 0.45, caffeineMg: 0 },
      { id: 'c3', name: 'Mật ong hoa cà phê Tây Nguyên', qty: 18, unit: 'ml', costPerUnitVnd: 190, kcalPerUnit: 3.0, caffeineMg: 0 },
      { id: 'c4', name: 'Lát cam sấy trang trí', qty: 1, unit: 'cái', costPerUnitVnd: 1800, kcalPerUnit: 12, caffeineMg: 0 },
      { id: 'c5', name: 'Ly + Nắp + Ống hút + Đá', qty: 1, unit: 'cái', costPerUnitVnd: 2600, kcalPerUnit: 0, caffeineMg: 0 },
    ],
  },
];

export const SeasonalRdLabPage: React.FC = () => {
  const { lang } = useI18n();
  const vi = lang === 'vi';

  const [drinkName, setDrinkName] = useState(PRESET_RECIPES[0].title);
  const [seasonTag, setSeasonTag] = useState(PRESET_RECIPES[0].season);
  const [sellPriceVnd, setSellPriceVnd] = useState(55000);
  const [rows, setRows] = useState<IngredientRow[]>(PRESET_RECIPES[0].rows);

  const metrics = useMemo(() => {
    const totalCost = Math.round(rows.reduce((sum, r) => sum + r.qty * r.costPerUnitVnd, 0));
    const totalKcal = Math.round(rows.reduce((sum, r) => sum + r.qty * r.kcalPerUnit, 0));
    const totalCaffeine = Math.round(rows.reduce((sum, r) => sum + r.caffeineMg, 0));
    const foodCostPct = sellPriceVnd > 0 ? Number(((totalCost / sellPriceVnd) * 100).toFixed(1)) : 0;
    const grossProfit = sellPriceVnd - totalCost;
    const grossMarginPct = sellPriceVnd > 0 ? Number(((grossProfit / sellPriceVnd) * 100).toFixed(1)) : 0;

    const priceFor65 = Math.ceil(totalCost / 0.35 / 1000) * 1000;
    const priceFor70 = Math.ceil(totalCost / 0.30 / 1000) * 1000;
    const priceFor75 = Math.ceil(totalCost / 0.25 / 1000) * 1000;

    return { totalCost, totalKcal, totalCaffeine, foodCostPct, grossProfit, grossMarginPct, priceFor65, priceFor70, priceFor75 };
  }, [rows, sellPriceVnd]);

  const updateRow = (id: string, patch: Partial<IngredientRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const addRow = () => {
    setRows((prev) => [
      ...prev,
      { id: `ing-${Date.now()}`, name: 'Syrup / Topping mới', qty: 15, unit: 'ml', costPerUnitVnd: 120, kcalPerUnit: 2.5, caffeineMg: 0 },
    ]);
  };

  const removeRow = (id: string) => setRows((prev) => prev.filter((r) => r.id !== id));

  const downloadRecipeCardPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 840;
    canvas.height = 1120;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0D1E16';
    ctx.fillRect(0, 0, 840, 1120);

    // Gold inner frame
    ctx.strokeStyle = '#C6A667';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, 784, 1064);

    ctx.fillStyle = '#C6A667';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`ROAR BARISTA R&D RECIPE CARD · ${seasonTag.toUpperCase()}`, 60, 86);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 38px serif';
    ctx.fillText(drinkName.slice(0, 34), 60, 144);

    // KPI bar
    ctx.fillStyle = '#173125';
    ctx.fillRect(60, 178, 720, 96);
    ctx.fillStyle = '#E6C57F';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(`COGS: ${metrics.totalCost.toLocaleString('vi-VN')}d`, 84, 218);
    ctx.fillText(`SELL: ${sellPriceVnd.toLocaleString('vi-VN')}d`, 330, 218);
    ctx.fillText(`MARGIN: ${metrics.grossMarginPct}%`, 570, 218);

    ctx.fillStyle = '#A7F3D0';
    ctx.font = '18px monospace';
    ctx.fillText(`Food Cost: ${metrics.foodCostPct}%   |   Energy: ${metrics.totalKcal} kcal   |   Caffeine: ${metrics.totalCaffeine} mg`, 84, 256);

    // Ingredients Table
    ctx.fillStyle = '#C6A667';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('ĐỊNH LƯỢNG CHUẨN QUẦY BAR (BOM)', 60, 336);

    let y = 384;
    rows.slice(0, 10).forEach((r, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.02)';
      ctx.fillRect(60, y - 30, 720, 48);
      ctx.fillStyle = '#F8F5EF';
      ctx.font = '20px sans-serif';
      ctx.fillText(`${idx + 1}. ${r.name.slice(0, 38)}`, 76, y);
      ctx.fillStyle = '#E6C57F';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(`${r.qty} ${r.unit}`, 520, y);
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText(`${Math.round(r.qty * r.costPerUnitVnd).toLocaleString('vi-VN')}d`, 650, y);
      y += 54;
    });

    ctx.fillStyle = '#94A3B8';
    ctx.font = '16px monospace';
    ctx.fillText('ROAR COFFEE® Seasonal R&D Lab · Dán trực tiếp sau quầy pha chế', 60, 1048);

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `ROAR-Recipe-Card-${drinkName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    a.click();
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#0A0F0C] text-[#1A1F1C] dark:text-[#F4F1EA] pb-20">
      <section className="bg-gradient-to-br from-[#1A130D] via-[#271C12] to-[#110C08] text-white py-10 px-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-mono text-[#E6C57F]">
              {vi ? 'SEASONAL DRINK R&D LAB · F&B COSTING & BAR RECIPE CARD' : 'SEASONAL DRINK R&D LAB · F&B COSTING'}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold">
              {vi ? 'Phòng R&D Món Mới Theo Mùa & Thẻ Công Thức Quầy Bar' : 'Seasonal Drink R&D Costing & Bar Recipe Card Lab'}
            </h1>
            <p className="text-sm text-white/80">
              {vi
                ? 'Phối công thức signature từng ml từ nền hạt ROAR, tự tính Food Cost %, Calo/Caffeine, giá bán chuẩn lãi 65–75% và tải Thẻ Công Thức A5 PNG dán ngay sau máy pha.'
                : 'Build seasonal signature drinks per ml, compute real Food Cost %, kcal/caffeine, suggested 65–75% margin pricing, and export an A5 PNG bar card.'}
            </p>
          </div>
          <button
            type="button"
            onClick={downloadRecipeCardPng}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-xs cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{vi ? 'Tải Thẻ Công Thức PNG' : 'Export Recipe Card PNG'}</span>
          </button>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 mt-8 space-y-6">
        {/* Preset Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#202020]/70 dark:text-[#F4F1EA]/70">{vi ? 'Mẫu tham khảo nhanh:' : 'Quick presets:'}</span>
          {PRESET_RECIPES.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setDrinkName(p.title);
                setSeasonTag(p.season);
                setRows(p.rows);
              }}
              className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#131C17] border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] text-xs font-semibold cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 font-mono tabular-nums">
          <div className="rounded-xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-4">
            <div className="text-[11px] opacity-65">{vi ? 'Giá vốn ly (COGS)' : 'Drink COGS'}</div>
            <div className="text-xl font-extrabold text-[#00552B] dark:text-[#C6A667] mt-0.5">{metrics.totalCost.toLocaleString('vi-VN')}₫</div>
          </div>
          <div className="rounded-xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-4">
            <div className="text-[11px] opacity-65">Food Cost %</div>
            <div className={`text-xl font-extrabold mt-0.5 ${metrics.foodCostPct <= 30 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
              {metrics.foodCostPct}%
            </div>
          </div>
          <div className="rounded-xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-4">
            <div className="text-[11px] opacity-65">{vi ? 'Lãi gộp / ly' : 'Gross Profit'}</div>
            <div className="text-xl font-extrabold mt-0.5">{metrics.grossProfit.toLocaleString('vi-VN')}₫</div>
          </div>
          <div className="rounded-xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-4">
            <div className="text-[11px] opacity-65">{vi ? 'Năng lượng' : 'Calories'}</div>
            <div className="text-xl font-extrabold mt-0.5">{metrics.totalKcal} kcal</div>
          </div>
          <div className="rounded-xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-4 col-span-2 lg:col-span-1">
            <div className="text-[11px] opacity-65">Caffeine</div>
            <div className="text-xl font-extrabold mt-0.5">{metrics.totalCaffeine} mg</div>
          </div>
        </div>

        {/* Formula Builder */}
        <section className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">{vi ? 'Tên món mới' : 'Drink Name'}</label>
              <input value={drinkName} onChange={(e) => setDrinkName(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 font-semibold" />
            </div>
            <div>
              <label className="block font-semibold mb-1">{vi ? 'Chiến dịch mùa' : 'Season Label'}</label>
              <input value={seasonTag} onChange={(e) => setSeasonTag(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15" />
            </div>
            <div>
              <label className="block font-semibold mb-1">{vi ? 'Giá bán dự kiến (VNĐ)' : 'Target Menu Price (VND)'}</label>
              <input type="number" step="1000" min="15000" value={sellPriceVnd} onChange={(e) => setSellPriceVnd(Math.max(1000, Number(e.target.value)))} className="w-full px-3 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 font-mono font-bold" />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums bg-[#FAF8F4] dark:bg-[#0D1511] rounded-xl p-3 border border-[#202020]/8 dark:border-white/8">
            <FlaskConical className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <span>{vi ? 'Giá bán gợi ý:' : 'Suggested pricing:'}</span>
            <button type="button" onClick={() => setSellPriceVnd(metrics.priceFor65)} className="underline font-bold text-[#00552B] dark:text-[#C6A667] cursor-pointer">
              Lãi 65%: {metrics.priceFor65.toLocaleString('vi-VN')}₫
            </button>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={() => setSellPriceVnd(metrics.priceFor70)} className="underline font-bold text-[#00552B] dark:text-[#C6A667] cursor-pointer">
              Lãi 70%: {metrics.priceFor70.toLocaleString('vi-VN')}₫
            </button>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={() => setSellPriceVnd(metrics.priceFor75)} className="underline font-bold text-[#00552B] dark:text-[#C6A667] cursor-pointer">
              Lãi 75%: {metrics.priceFor75.toLocaleString('vi-VN')}₫
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-[#202020]/10 dark:border-white/10 text-[#202020]/60 dark:text-[#F4F1EA]/60">
                <tr>
                  <th className="py-2 pr-2">{vi ? 'Nguyên liệu' : 'Ingredient'}</th>
                  <th className="py-2 px-2 w-24">{vi ? 'Định lượng' : 'Qty'}</th>
                  <th className="py-2 px-2 w-20">{vi ? 'Đơn vị' : 'Unit'}</th>
                  <th className="py-2 px-2 w-28">{vi ? 'Đơn giá (₫)' : 'Unit Cost'}</th>
                  <th className="py-2 px-2 w-28 text-right">{vi ? 'Thành tiền' : 'Subtotal'}</th>
                  <th className="py-2 pl-2 w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202020]/6 dark:divide-white/6">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 pr-2">
                      <input value={r.name} onChange={(e) => updateRow(r.id, { name: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/12 dark:border-white/12" />
                    </td>
                    <td className="py-2 px-2">
                      <input type="number" min="0" value={r.qty} onChange={(e) => updateRow(r.id, { qty: Math.max(0, Number(e.target.value)) })} className="w-full px-2 py-1.5 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/12 dark:border-white/12 font-mono tabular-nums" />
                    </td>
                    <td className="py-2 px-2">
                      <select value={r.unit} onChange={(e) => updateRow(r.id, { unit: e.target.value as IngredientRow['unit'] })} className="w-full px-2 py-1.5 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/12 dark:border-white/12">
                        <option value="ml">ml</option>
                        <option value="g">g</option>
                        <option value="cái">cái</option>
                      </select>
                    </td>
                    <td className="py-2 px-2">
                      <input type="number" min="0" value={r.costPerUnitVnd} onChange={(e) => updateRow(r.id, { costPerUnitVnd: Math.max(0, Number(e.target.value)) })} className="w-full px-2 py-1.5 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/12 dark:border-white/12 font-mono tabular-nums" />
                    </td>
                    <td className="py-2 px-2 text-right font-mono font-bold tabular-nums">
                      {Math.round(r.qty * r.costPerUnitVnd).toLocaleString('vi-VN')}₫
                    </td>
                    <td className="py-2 pl-2 text-right">
                      <button type="button" onClick={() => removeRow(r.id)} className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg cursor-pointer" aria-label="Remove row">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button
            type="button"
            onClick={addRow}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-dashed border-[#00552B]/40 dark:border-[#C6A667]/40 text-xs font-bold text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{vi ? 'Thêm nguyên liệu / topping' : 'Add Ingredient'}</span>
          </button>
        </section>
      </div>
    </div>
  );
};
