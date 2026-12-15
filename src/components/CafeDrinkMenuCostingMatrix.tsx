import React, { useMemo, useState } from 'react';
import { Coffee, Download, Plus, Trash2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

interface DrinkRow {
  id: string;
  name: string;
  coffeeGrams: number;
  milkSyrupVnd: number;
  cupIceVnd: number;
  sellPriceVnd: number;
}

const DEFAULT_DRINKS: DrinkRow[] = [
  { id: 'd1', name: 'Cà Phê Đen Đá (Phin)', coffeeGrams: 24, milkSyrupVnd: 500, cupIceVnd: 2200, sellPriceVnd: 25000 },
  { id: 'd2', name: 'Cà Phê Sữa Đá Sài Gòn', coffeeGrams: 24, milkSyrupVnd: 3200, cupIceVnd: 2200, sellPriceVnd: 29000 },
  { id: 'd3', name: 'Bạc Xỉu 3 Tầng', coffeeGrams: 18, milkSyrupVnd: 4800, cupIceVnd: 2400, sellPriceVnd: 35000 },
  { id: 'd4', name: 'Cà Phê Muối Kem Béo', coffeeGrams: 22, milkSyrupVnd: 5400, cupIceVnd: 2500, sellPriceVnd: 38000 },
  { id: 'd5', name: 'Espresso / Americano Máy', coffeeGrams: 18, milkSyrupVnd: 400, cupIceVnd: 2200, sellPriceVnd: 35000 },
  { id: 'd6', name: 'Latte / Cappuccino Sữa Tươi', coffeeGrams: 18, milkSyrupVnd: 6500, cupIceVnd: 2600, sellPriceVnd: 45000 },
];

function fmtVnd(n: number): string {
  return `${Math.round(n).toLocaleString('vi-VN')}đ`;
}

export const CafeDrinkMenuCostingMatrix: React.FC = () => {
  const { t } = useI18n();
  const { showToast } = useStore();

  const [beanPricePerKg, setBeanPricePerKg] = useState(215000);
  const [monthlyFixedCost, setMonthlyFixedCost] = useState(32000000);
  const [drinks, setDrinks] = useState<DrinkRow[]>(DEFAULT_DRINKS);

  const calculated = useMemo(() => {
    const rows = drinks.map((d) => {
      const beanCost = (beanPricePerKg / 1000) * d.coffeeGrams;
      const totalCogs = beanCost + d.milkSyrupVnd + d.cupIceVnd;
      const grossProfit = d.sellPriceVnd - totalCogs;
      const costPct = d.sellPriceVnd > 0 ? (totalCogs / d.sellPriceVnd) * 100 : 0;
      return { ...d, beanCost, totalCogs, grossProfit, costPct };
    });

    const avgGrossProfit =
      rows.length > 0 ? rows.reduce((s, r) => s + r.grossProfit, 0) / rows.length : 0;
    const avgCostPct =
      rows.length > 0 ? rows.reduce((s, r) => s + r.costPct, 0) / rows.length : 0;
    const breakEvenCupsMonth =
      avgGrossProfit > 0 ? Math.ceil(monthlyFixedCost / avgGrossProfit) : 0;
    const breakEvenCupsDay = Math.ceil(breakEvenCupsMonth / 30);

    return { rows, avgGrossProfit, avgCostPct, breakEvenCupsMonth, breakEvenCupsDay };
  }, [drinks, beanPricePerKg, monthlyFixedCost]);

  const updateRow = (id: string, patch: Partial<DrinkRow>) => {
    setDrinks((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const addDrink = () => {
    setDrinks((prev) => [
      ...prev,
      {
        id: `d-${Date.now()}`,
        name: 'Cold Brew Cam Sả',
        coffeeGrams: 22,
        milkSyrupVnd: 5500,
        cupIceVnd: 2600,
        sellPriceVnd: 45000,
      },
    ]);
  };

  const exportCostSheetPng = () => {
    const canvas = document.createElement('canvas');
    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#003D25');
    grad.addColorStop(1, '#091410');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#C6A667';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText('ROAR COFFEE® HORECA · BẢNG DỰ TOÁN COST MENU & HÒA VỐN', 64, 92);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 42px system-ui, sans-serif';
    ctx.fillText('COST NGUYÊN LIỆU TỪNG MÓN QUÁN CAFÉ', 64, 152);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 22px monospace';
    ctx.fillText(
      `Giá hạt sỉ: ${fmtVnd(beanPricePerKg)}/kg · Chi phí cố định: ${fmtVnd(monthlyFixedCost)}/tháng`,
      64,
      198
    );

    // KPI Summary Row
    const kpis = [
      { label: 'COST TRUNG BÌNH', val: `${calculated.avgCostPct.toFixed(1)}%` },
      { label: 'LÃI GỘP TB / LY', val: fmtVnd(calculated.avgGrossProfit) },
      { label: 'HÒA VỐN / NGÀY', val: `${calculated.breakEvenCupsDay} ly/ngày` },
    ];
    kpis.forEach((k, i) => {
      const bx = 64 + i * 324;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(bx, 234, 304, 112);
      ctx.fillStyle = '#C6A667';
      ctx.font = '700 18px system-ui, sans-serif';
      ctx.fillText(k.label, bx + 20, 272);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 32px monospace';
      ctx.fillText(k.val, bx + 20, 322);
    });

    // Table Header
    let y = 408;
    ctx.fillStyle = '#C6A667';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText('MÓN MENU', 64, y);
    ctx.fillText('COST/LY', 510, y);
    ctx.fillText('% COST', 665, y);
    ctx.fillText('GIÁ BÁN', 785, y);
    ctx.fillText('LÃI GỘP', 925, y);
    y += 18;
    ctx.fillStyle = 'rgba(198,166,103,0.4)';
    ctx.fillRect(64, y, W - 128, 2);
    y += 42;

    calculated.rows.slice(0, 10).forEach((row) => {
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(64, y - 30, W - 128, 66);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 23px system-ui, sans-serif';
      ctx.fillText(row.name.slice(0, 26), 80, y + 6);

      ctx.fillStyle = '#E2E8F0';
      ctx.font = '600 21px monospace';
      ctx.fillText(fmtVnd(row.totalCogs), 510, y + 6);
      ctx.fillText(`${row.costPct.toFixed(1)}%`, 665, y + 6);
      ctx.fillText(fmtVnd(row.sellPriceVnd), 785, y + 6);

      ctx.fillStyle = '#6EE7B7';
      ctx.font = '800 22px monospace';
      ctx.fillText(fmtVnd(row.grossProfit), 925, y + 6);
      y += 78;
    });

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 20px monospace';
    ctx.fillText('Xuất từ Hệ thống Dự Toán B2B ROAR COFFEE® · roarcoffee.vn/bao-gia-si', 64, H - 56);

    const a = document.createElement('a');
    a.download = `ROAR-Cafe-Menu-Costing-${new Date().toISOString().slice(0, 10)}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
    showToast(t('Đã xuất ảnh Bảng Cost Menu Quán (PNG 1080×1350)!', 'Exported Café Menu Costing Sheet PNG!'));
  };

  return (
    <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
            <Coffee className="w-3.5 h-3.5" />
            <span>{t('MA TRẬN COST TỪNG MÓN MENU & ĐIỂM HÒA VỐN QUÁN', 'DRINK-BY-DRINK MENU COSTING & BREAK-EVEN MATRIX')}</span>
          </p>
          <h2 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA] mt-0.5">
            {t('Tính Giá Vốn Từng Ly, % Cost & Số Ly Hòa Vốn Mỗi Ngày', 'Compute Per-Cup COGS, Cost % & Daily Break-Even Cups')}
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={addDrink}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            {t('Thêm món menu', 'Add Drink')}
          </button>
          <button
            type="button"
            onClick={exportCostSheetPng}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#C6A667]" />
            {t('Xuất Bảng Cost PNG', 'Export Cost Sheet PNG')}
          </button>
        </div>
      </div>

      {/* Global Parameters & Live Break-even KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch">
        <div className="md:col-span-3 rounded-xl bg-[#FAF8F4] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3.5 space-y-1">
          <label className="text-[11px] font-semibold text-[#202020]/65 dark:text-[#F1EFEA]/65">
            {t('Giá hạt sỉ ROAR (VNĐ/kg)', 'Wholesale Bean Price (VND/kg)')}
          </label>
          <input
            type="number"
            step={5000}
            value={beanPricePerKg}
            onChange={(e) => setBeanPricePerKg(Math.max(50000, Number(e.target.value) || 0))}
            className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] px-2.5 py-1.5 text-sm font-mono font-bold tabular-nums"
          />
        </div>
        <div className="md:col-span-3 rounded-xl bg-[#FAF8F4] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3.5 space-y-1">
          <label className="text-[11px] font-semibold text-[#202020]/65 dark:text-[#F1EFEA]/65">
            {t('Chi phí cố định/tháng (Mặt bằng + NV)', 'Monthly Fixed Costs (Rent + Staff)')}
          </label>
          <input
            type="number"
            step={1000000}
            value={monthlyFixedCost}
            onChange={(e) => setMonthlyFixedCost(Math.max(0, Number(e.target.value) || 0))}
            className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] px-2.5 py-1.5 text-sm font-mono font-bold tabular-nums"
          />
        </div>
        <div className="md:col-span-2 rounded-xl bg-[#FAF8F4] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3.5 flex flex-col justify-center">
          <span className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">{t('% Cost TB Menu', 'Avg Menu Cost %')}</span>
          <span className="text-lg font-mono font-extrabold tabular-nums text-[#00552B] dark:text-[#C6A667]">
            {calculated.avgCostPct.toFixed(1)}%
          </span>
        </div>
        <div className="md:col-span-2 rounded-xl bg-[#FAF8F4] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3.5 flex flex-col justify-center">
          <span className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">{t('Lãi gộp TB / ly', 'Avg Gross / Cup')}</span>
          <span className="text-lg font-mono font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
            {fmtVnd(calculated.avgGrossProfit)}
          </span>
        </div>
        <div className="md:col-span-2 rounded-xl bg-[#003D25] text-white p-3.5 flex flex-col justify-center">
          <span className="text-[11px] text-[#E6CB8A]">{t('Điểm hòa vốn', 'Break-Even')}</span>
          <span className="text-lg font-mono font-extrabold tabular-nums">
            {calculated.breakEvenCupsDay} {t('ly/ngày', 'cups/d')}
          </span>
        </div>
      </div>

      {/* Editable Table */}
      <div className="overflow-x-auto -mx-2 px-2">
        <table className="w-full min-w-[780px] text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#202020]/12 dark:border-white/12 text-[#202020]/65 dark:text-[#F1EFEA]/65">
              <th className="py-2 pr-2 font-semibold">{t('Tên món', 'Drink Name')}</th>
              <th className="py-2 px-2 font-mono text-right">{t('Hạt (g)', 'Bean (g)')}</th>
              <th className="py-2 px-2 font-mono text-right">{t('Sữa/Syrup', 'Milk/Syrup')}</th>
              <th className="py-2 px-2 font-mono text-right">{t('Ly/Đá', 'Cup/Ice')}</th>
              <th className="py-2 px-2 font-mono text-right">{t('Giá bán', 'Sell Price')}</th>
              <th className="py-2 px-2 font-mono text-right">{t('COGS/ly', 'COGS')}</th>
              <th className="py-2 px-2 font-mono text-right">% Cost</th>
              <th className="py-2 pl-2 font-mono text-right">{t('Lãi gộp/ly', 'Gross Profit')}</th>
              <th className="py-2 pl-1 w-8"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
            {calculated.rows.map((row) => (
              <tr key={row.id}>
                <td className="py-2 pr-2">
                  <input
                    value={row.name}
                    onChange={(e) => updateRow(row.id, { name: e.target.value })}
                    className="w-full rounded-md border border-[#202020]/12 dark:border-white/12 bg-transparent px-2 py-1 font-semibold"
                  />
                </td>
                <td className="py-2 px-2 text-right">
                  <input
                    type="number"
                    min={5}
                    max={60}
                    value={row.coffeeGrams}
                    onChange={(e) => updateRow(row.id, { coffeeGrams: Number(e.target.value) || 0 })}
                    className="w-16 text-right rounded-md border border-[#202020]/12 dark:border-white/12 bg-transparent px-1.5 py-1 font-mono tabular-nums"
                  />
                </td>
                <td className="py-2 px-2 text-right">
                  <input
                    type="number"
                    step={500}
                    value={row.milkSyrupVnd}
                    onChange={(e) => updateRow(row.id, { milkSyrupVnd: Number(e.target.value) || 0 })}
                    className="w-20 text-right rounded-md border border-[#202020]/12 dark:border-white/12 bg-transparent px-1.5 py-1 font-mono tabular-nums"
                  />
                </td>
                <td className="py-2 px-2 text-right">
                  <input
                    type="number"
                    step={200}
                    value={row.cupIceVnd}
                    onChange={(e) => updateRow(row.id, { cupIceVnd: Number(e.target.value) || 0 })}
                    className="w-20 text-right rounded-md border border-[#202020]/12 dark:border-white/12 bg-transparent px-1.5 py-1 font-mono tabular-nums"
                  />
                </td>
                <td className="py-2 px-2 text-right">
                  <input
                    type="number"
                    step={1000}
                    value={row.sellPriceVnd}
                    onChange={(e) => updateRow(row.id, { sellPriceVnd: Number(e.target.value) || 0 })}
                    className="w-22 text-right rounded-md border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#0E1512] px-1.5 py-1 font-mono font-bold tabular-nums"
                  />
                </td>
                <td className="py-2 px-2 text-right font-mono tabular-nums">{fmtVnd(row.totalCogs)}</td>
                <td
                  className={`py-2 px-2 text-right font-mono font-bold tabular-nums ${
                    row.costPct <= 30
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : row.costPct <= 40
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {row.costPct.toFixed(1)}%
                </td>
                <td className="py-2 pl-2 text-right font-mono font-extrabold tabular-nums text-[#00552B] dark:text-[#C6A667]">
                  {fmtVnd(row.grossProfit)}
                </td>
                <td className="py-2 pl-1 text-right">
                  <button
                    type="button"
                    onClick={() => setDrinks((prev) => prev.filter((x) => x.id !== row.id))}
                    className="text-rose-500 hover:bg-rose-500/10 p-1 rounded cursor-pointer"
                    aria-label="Delete drink row"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
