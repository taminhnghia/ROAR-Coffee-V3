import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  Camera,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  Clock,
  Coffee,
  Copy,
  Download,
  Package,
  Plus,
  Printer,
  RotateCcw,
  ShoppingCart,
  Square,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';
import { printThermalOrderReceipt, VndNumberInput, type ThermalPaperFormat } from './fnbPrintUtils';

export interface PoweredByRoarFooterProps {
  dark?: boolean;
  light?: boolean;
  compact?: boolean;
  subtitle?: string;
}

export const PoweredByRoarFooter: React.FC<PoweredByRoarFooterProps> = ({
  dark = false,
  light = false,
  compact = false,
  subtitle = 'F&B Partner Suite',
}) => {
  const surfaceClass = dark
    ? 'bg-gradient-to-r from-[#071C11]/75 via-[#0B2618]/65 to-[#071C11]/75 border-[#C6A667]/30 text-[#F8F5EF]'
    : light
      ? 'bg-gradient-to-r from-[#FAF6EC] via-[#FFFFFF] to-[#F6F0E2] border-[#C6A667]/40 text-[#202020] shadow-[0_2px_10px_rgba(0,61,37,0.05)]'
      : 'bg-gradient-to-r from-[#FAF7EF] via-white to-[#F6F1E5] dark:from-[#0E1E16] dark:via-[#12261C] dark:to-[#0C1912] border-[#C6A667]/35 dark:border-[#C6A667]/25 text-[#202020] dark:text-[#F1EFEA] shadow-[0_2px_10px_rgba(0,61,37,0.05)] dark:shadow-none';

  const kickerClass = dark
    ? 'text-[#E6D5B3]/70'
    : light
      ? 'text-[#202020]/55'
      : 'text-[#202020]/55 dark:text-[#E6D5B3]/65';

  const brandWordmarkClass = dark
    ? 'text-[#EAD092]'
    : light
      ? 'text-[#004A25]'
      : 'text-[#004A25] dark:text-[#EAD092]';

  const taglineClass = dark
    ? 'text-[#C6A667]/85'
    : light
      ? 'text-[#7A6234]'
      : 'text-[#7A6234] dark:text-[#C6A667]/80';

  const domainClass = dark
    ? 'text-[#F8F5EF] hover:text-[#EAD092]'
    : light
      ? 'text-[#004A25] hover:text-[#003D25]'
      : 'text-[#004A25] dark:text-[#EAD092] hover:opacity-80';

  const suiteTextClass = dark
    ? 'text-[#E6D5B3]/75'
    : light
      ? 'text-[#202020]/60'
      : 'text-[#202020]/60 dark:text-[#F1EFEA]/65';

  return (
    <div
      className={`relative overflow-hidden rounded-xl border transition-colors ${surfaceClass} ${
        compact ? 'px-3.5 py-2.5' : 'px-4 sm:px-5 py-3.5'
      }`}
    >
      {/* Subtle champagne-gold embossed top highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#C6A667]/70 to-transparent"
      />

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {/* Left: Framed Emblem + Vertical Hairline + Editorial Wordmark */}
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/favicon.svg"
            alt="ROAR Coffee Official Emblem"
            referrerPolicy="no-referrer"
            className={`${
              compact ? 'w-7 h-7 rounded-md' : 'w-9 h-9 rounded-lg'
            } object-contain shrink-0 ring-1 ring-[#C6A667]/50 shadow-[0_2px_6px_rgba(0,61,37,0.14)]`}
          />

          <span
            aria-hidden="true"
            className={`w-px shrink-0 bg-[#C6A667]/35 ${compact ? 'h-5' : 'h-7'}`}
          />

          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5 flex-wrap leading-none">
              <span className={`text-[10px] font-medium tracking-[0.12em] ${kickerClass}`}>
                Powered by
              </span>
              <span
                className={`${
                  compact ? 'text-xs' : 'text-[13px] sm:text-sm'
                } font-extrabold tracking-[0.07em] ${brandWordmarkClass}`}
              >
                ROAR COFFEE
                <sup className="ml-0.5 text-[9px] font-bold text-[#C6A667]">®</sup>
              </span>
            </div>
            {!compact && (
              <p className={`mt-1 text-[10.5px] font-medium tracking-[0.03em] truncate ${taglineClass}`}>
                Igniting Courage · Defining Character
              </p>
            )}
          </div>
        </div>

        {/* Right: Clean Editorial Suite Metadata & Domain */}
        <div
          className={`flex items-center gap-2 shrink-0 ${
            compact ? 'text-[10.5px]' : 'text-xs'
          }`}
        >
          <span className={`font-medium tracking-[0.02em] ${suiteTextClass}`}>{subtitle}</span>
          <span aria-hidden="true" className="text-[7px] text-[#C6A667] select-none">
            ◆
          </span>
          <a
            href="https://roarcoffee.vn"
            target="_blank"
            rel="noopener noreferrer"
            className={`font-bold tracking-[0.04em] transition-opacity ${domainClass}`}
          >
            roarcoffee.vn
          </a>
        </div>
      </div>
    </div>
  );
};

function downloadCsv(filename: string, rows: Array<Array<string | number>>) {
  const csv = rows
    .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ============================================================================
// TOOL 1: PAR-LEVEL & INGREDIENT REORDER PLANNER (/du-bao-nguyen-lieu)
// ============================================================================
const PAR_STORAGE_KEY = 'roar_fnb_par_planner_v1';

interface ParState {
  cafeName: string;
  phinCupsDay: number;
  espressoCupsDay: number;
  coldBrewCupsDay: number;
  teaCupsDay: number;
  safetyDays: number;
  orderCycleDays: number;
  stockBeansKg: number;
  stockMilkLiters: number;
  stockCondensedCans: number;
  stockCupsPcs: number;
  beanPriceKg: number;
  milkPriceLiter: number;
}

const DEFAULT_PAR: ParState = {
  cafeName: 'ROAR Partner Cafe',
  phinCupsDay: 55,
  espressoCupsDay: 70,
  coldBrewCupsDay: 20,
  teaCupsDay: 40,
  safetyDays: 3,
  orderCycleDays: 7,
  stockBeansKg: 9.5,
  stockMilkLiters: 24,
  stockCondensedCans: 18,
  stockCupsPcs: 650,
  beanPriceKg: 265000,
  milkPriceLiter: 32000,
};

export const ParLevelReorderPlanner: React.FC = () => {
  const { t, localePath } = useI18n();
  const { showToast } = useStore();
  const [st, setSt] = useState<ParState>(() => {
    try {
      const raw = localStorage.getItem(PAR_STORAGE_KEY);
      return raw ? { ...DEFAULT_PAR, ...JSON.parse(raw) } : DEFAULT_PAR;
    } catch {
      return DEFAULT_PAR;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(PAR_STORAGE_KEY, JSON.stringify(st));
    } catch {
      // ignore
    }
  }, [st]);

  const calc = useMemo(() => {
    const totalCupsDay = st.phinCupsDay + st.espressoCupsDay + st.coldBrewCupsDay + st.teaCupsDay;
    // Standard doses: Phin 25g, Espresso 18g, Cold Brew 20g
    const beansKgDay = (st.phinCupsDay * 25 + st.espressoCupsDay * 18 + st.coldBrewCupsDay * 20) / 1000;
    // Milk: ~65% espresso drinks use 160ml milk + 30% phin/bac xiu use 70ml
    const milkLitersDay = (st.espressoCupsDay * 0.65 * 160 + st.phinCupsDay * 0.3 * 70) / 1000;
    // Condensed milk (380g ~ 300ml/can): Phin milk 25ml + Bac xiu 20ml
    const condensedCansDay = (st.phinCupsDay * 25 + st.espressoCupsDay * 6) / 300;
    const cupsDay = totalCupsDay * 1.03; // 3% wastage buffer

    const targetDays = st.orderCycleDays + st.safetyDays;
    const rows = [
      {
        key: 'beans',
        name: t('Cà phê hạt/bột rang mộc ROAR', 'ROAR Fresh Roasted Coffee Beans'),
        unit: 'kg',
        dailyUse: beansKgDay,
        currentStock: st.stockBeansKg,
        parLevel: beansKgDay * targetDays,
        suggestedOrder: Math.max(0, Math.ceil((beansKgDay * targetDays - st.stockBeansKg) * 2) / 2),
        daysLeft: beansKgDay > 0 ? st.stockBeansKg / beansKgDay : 99,
        unitCost: st.beanPriceKg,
      },
      {
        key: 'milk',
        name: t('Sữa tươi thanh trùng / tiệt trùng', 'Fresh Barista Milk'),
        unit: t('lít', 'L'),
        dailyUse: milkLitersDay,
        currentStock: st.stockMilkLiters,
        parLevel: milkLitersDay * targetDays,
        suggestedOrder: Math.max(0, Math.ceil(milkLitersDay * targetDays - st.stockMilkLiters)),
        daysLeft: milkLitersDay > 0 ? st.stockMilkLiters / milkLitersDay : 99,
        unitCost: st.milkPriceLiter,
      },
      {
        key: 'condensed',
        name: t('Sữa đặc pha chế (lon 380g)', 'Condensed Milk (380g cans)'),
        unit: t('lon', 'cans'),
        dailyUse: condensedCansDay,
        currentStock: st.stockCondensedCans,
        parLevel: condensedCansDay * targetDays,
        suggestedOrder: Math.max(0, Math.ceil(condensedCansDay * targetDays - st.stockCondensedCans)),
        daysLeft: condensedCansDay > 0 ? st.stockCondensedCans / condensedCansDay : 99,
        unitCost: 23000,
      },
      {
        key: 'cups',
        name: t('Ly nhựa/giấy + Nắp + Ống hút', 'Cups + Lids + Straws'),
        unit: t('bộ', 'sets'),
        dailyUse: cupsDay,
        currentStock: st.stockCupsPcs,
        parLevel: cupsDay * targetDays,
        suggestedOrder: Math.max(0, Math.ceil((cupsDay * targetDays - st.stockCupsPcs) / 50) * 50),
        daysLeft: cupsDay > 0 ? st.stockCupsPcs / cupsDay : 99,
        unitCost: 1350,
      },
    ];

    const totalOrderBudget = rows.reduce((s, r) => s + r.suggestedOrder * r.unitCost, 0);
    const monthlyBeansKg = Math.round(beansKgDay * 30 * 10) / 10;

    return { totalCupsDay, beansKgDay, monthlyBeansKg, rows, totalOrderBudget };
  }, [st, t]);

  const handleExportPo = () => {
    downloadCsv(`ROAR-PO-${st.cafeName.replace(/\s+/g, '-')}.csv`, [
      ['Nguyên liệu', 'Tiêu hao/ngày', 'Tồn hiện tại', 'Mức Par đề xuất', 'Số lượng cần nhập', 'Đơn vị', 'Dự toán (VND)'],
      ...calc.rows.map((r) => [
        r.name,
        r.dailyUse.toFixed(2),
        r.currentStock,
        r.parLevel.toFixed(1),
        r.suggestedOrder,
        r.unit,
        Math.round(r.suggestedOrder * r.unitCost),
      ]),
    ]);
    showToast(t('Đã xuất file Excel/CSV phiếu dự trù nhập hàng!', 'Exported CSV restock purchase order!'));
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Inputs */}
        <div className="lg:col-span-5 print:hidden bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Package className="w-4 h-4 text-[#00552B] dark:text-[#E6C987]" />
              {t('Sản Lượng Bán & Tồn Kho Hiện Tại', 'Daily Cup Volume & Current Stock')}
            </h3>
            <button
              type="button"
              onClick={() => setSt(DEFAULT_PAR)}
              className="text-[11px] opacity-65 hover:opacity-100 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>

          <input
            type="text"
            value={st.cafeName}
            onChange={(e) => setSt({ ...st, cafeName: e.target.value })}
            placeholder={t('Tên quán của bạn', 'Your cafe name')}
            className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-bold"
          />

          <div className="grid grid-cols-2 gap-2.5">
            {[
              { key: 'phinCupsDay', label: t('Cà phê Phin (ly/ngày)', 'Phin Coffee / day') },
              { key: 'espressoCupsDay', label: t('Espresso/Latte (ly/ngày)', 'Espresso/Latte / day') },
              { key: 'coldBrewCupsDay', label: t('Cold Brew (ly/ngày)', 'Cold Brew / day') },
              { key: 'teaCupsDay', label: t('Trà / Món khác (ly/ngày)', 'Tea / Other / day') },
            ].map((f) => (
              <div key={f.key}>
                <label className="block text-[10px] opacity-70 mb-0.5">{f.label}</label>
                <input
                  type="number"
                  min={0}
                  value={(st as any)[f.key]}
                  onChange={(e) => setSt({ ...st, [f.key]: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono font-bold text-right"
                />
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-[#202020]/10 dark:border-white/10 grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] opacity-70 mb-0.5">{t('Chu kỳ đặt hàng (ngày)', 'Order Cycle (days)')}</label>
              <input
                type="number"
                min={1}
                max={30}
                value={st.orderCycleDays}
                onChange={(e) => setSt({ ...st, orderCycleDays: Math.max(1, Number(e.target.value) || 7) })}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-right"
              />
            </div>
            <div>
              <label className="block text-[10px] opacity-70 mb-0.5">{t('Tồn an toàn (ngày dự phòng)', 'Safety Buffer (days)')}</label>
              <input
                type="number"
                min={1}
                max={14}
                value={st.safetyDays}
                onChange={(e) => setSt({ ...st, safetyDays: Math.max(1, Number(e.target.value) || 3) })}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-right"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-[#202020]/10 dark:border-white/10 space-y-2">
            <p className="text-[11px] font-bold text-[#00552B] dark:text-[#E6C987]">
              {t('Tồn kho thực tế đang có tại quán:', 'Current On-Hand Stock:')}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] opacity-70 mb-0.5">{t('Hạt cà phê tồn (kg)', 'Coffee Beans (kg)')}</label>
                <input
                  type="number"
                  step={0.5}
                  min={0}
                  value={st.stockBeansKg}
                  onChange={(e) => setSt({ ...st, stockBeansKg: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-right"
                />
              </div>
              <div>
                <label className="block text-[10px] opacity-70 mb-0.5">{t('Sữa tươi tồn (lít)', 'Fresh Milk (L)')}</label>
                <input
                  type="number"
                  min={0}
                  value={st.stockMilkLiters}
                  onChange={(e) => setSt({ ...st, stockMilkLiters: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-right"
                />
              </div>
              <div>
                <label className="block text-[10px] opacity-70 mb-0.5">{t('Sữa đặc tồn (lon)', 'Condensed Milk (cans)')}</label>
                <input
                  type="number"
                  min={0}
                  value={st.stockCondensedCans}
                  onChange={(e) => setSt({ ...st, stockCondensedCans: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-right"
                />
              </div>
              <div>
                <label className="block text-[10px] opacity-70 mb-0.5">{t('Ly + Nắp tồn (bộ)', 'Cups & Lids (sets)')}</label>
                <input
                  type="number"
                  step={50}
                  min={0}
                  value={st.stockCupsPcs}
                  onChange={(e) => setSt({ ...st, stockCupsPcs: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-right"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Output PO Sheet */}
        <div className="lg:col-span-7 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#202020]/10 dark:border-white/10 pb-4">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#00552B] dark:text-[#E6C987] font-bold">
                PAR-LEVEL RESTOCK PLAN · {st.cafeName}
              </p>
              <h3 className="text-lg font-bold mt-0.5">
                {t('Phiếu Dự Báo Tồn Kho & Đề Xuất Nhập Hàng', 'Inventory Runway & Restock Forecast')}
              </h3>
            </div>
            <div className="print:hidden flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportPo}
                className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> {t('In Phiếu PO', 'Print PO')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: t('Sản lượng/ngày', 'Cups / Day'), value: `${calc.totalCupsDay} ly` },
              { label: t('Tiêu hao hạt/ngày', 'Beans / Day'), value: `${calc.beansKgDay.toFixed(2)} kg` },
              { label: t('Nhu cầu hạt/tháng', 'Monthly Beans'), value: `${calc.monthlyBeansKg} kg` },
              {
                label: t('Dự toán đợt nhập này', 'Restock Budget'),
                value: `${calc.totalOrderBudget.toLocaleString('vi-VN')}₫`,
              },
            ].map((k) => (
              <div key={k.label} className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-3 border border-[#202020]/8 dark:border-white/8">
                <p className="text-[10px] opacity-65">{k.label}</p>
                <p className="font-mono font-bold text-sm sm:text-base text-[#00552B] dark:text-[#E6C987] tabular-nums mt-0.5">
                  {k.value}
                </p>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F5EF] dark:bg-[#0E1512] text-[11px]">
                <tr>
                  <th className="px-3 py-2.5">{t('Nguyên liệu', 'Item')}</th>
                  <th className="px-3 py-2.5 text-right">{t('Dùng/ngày', 'Use/day')}</th>
                  <th className="px-3 py-2.5 text-right">{t('Còn đủ', 'Runway')}</th>
                  <th className="px-3 py-2.5 text-right">{t('Cần nhập thêm', 'Order Qty')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
                {calc.rows.map((r) => {
                  const urgent = r.daysLeft <= st.safetyDays;
                  const warn = !urgent && r.daysLeft <= st.safetyDays + 3;
                  return (
                    <tr key={r.key}>
                      <td className="px-3 py-2.5">
                        <p className="font-bold">{r.name}</p>
                        <p className="text-[10px] opacity-65 tabular-nums">
                          {t('Tồn:', 'Stock:')} {r.currentStock} {r.unit} · Par: {r.parLevel.toFixed(1)} {r.unit}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {r.dailyUse.toFixed(2)} {r.unit}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                            urgent
                              ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                              : warn
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'bg-[#00552B]/15 text-[#00552B] dark:text-[#7CE0A6]'
                          }`}
                        >
                          {urgent && <AlertTriangle className="w-3 h-3" />}
                          {r.daysLeft >= 90 ? '∞' : `${r.daysLeft.toFixed(1)}d`}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-[#00552B] dark:text-[#E6C987]">
                        {r.suggestedOrder > 0 ? `+${r.suggestedOrder} ${r.unit}` : t('Đủ kho ✓', 'OK ✓')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="print:hidden flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold opacity-70">{t('In phiếu đặt nguyên liệu (PO):', 'Print PO Slip:')}</span>
            {(['a4', 'k80', 'k58'] as ThermalPaperFormat[]).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() =>
                  printThermalOrderReceipt({
                    format: fmt,
                    shopName: st.cafeName || 'ROAR Partner Café',
                    docTitle: t('PHIẾU ĐỀ XUẤT NHẬP NGUYÊN LIỆU (PO)', 'INGREDIENT REORDER PO'),
                    docCode: `PO-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}`,
                    metaLines: [
                      { label: t('Chu kỳ đặt', 'Order Cycle'), value: `${st.orderCycleDays} ngày (+${st.safetyDays}d an toàn)` },
                      { label: t('Sản lượng', 'Volume'), value: `${calc.totalCupsDay} ly/ngày` },
                    ],
                    items: calc.rows.map((r) => ({
                      name: r.name,
                      note: `Tồn ${r.currentStock} ${r.unit} · Còn ~${r.daysLeft >= 90 ? '∞' : r.daysLeft.toFixed(1)} ngày`,
                      qtyText: r.suggestedOrder > 0 ? `+${r.suggestedOrder} ${r.unit}` : 'Đủ kho',
                      totalText: r.suggestedOrder > 0 && r.unitCost > 0 ? `${Math.round(r.suggestedOrder * r.unitCost).toLocaleString('vi-VN')}₫` : '—',
                    })),
                    totalLabel: t('DỰ TOÁN NHẬP KHO', 'EST. PO BUDGET'),
                    totalValue: `${Math.round(calc.totalOrderBudget).toLocaleString('vi-VN')}₫`,
                  })
                }
                className="px-3 py-1.5 rounded-lg border border-[#00552B]/25 dark:border-[#C6A667]/35 text-[11px] font-bold text-[#00552B] dark:text-[#EAD092] hover:bg-[#00552B]/5 inline-flex items-center gap-1 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                {fmt === 'a4' ? 'In Khổ A4' : `In Nhiệt ${fmt.toUpperCase()}`}
              </button>
            ))}
          </div>

          <div className="print:hidden rounded-xl bg-gradient-to-r from-[#0F241A] to-[#193B2A] text-[#F8F5EF] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-[#E6C987]">
                {t('Đặt bổ sung hạt rang mới ROAR theo đúng sản lượng đề xuất', 'Restock freshly roasted ROAR beans in 1 click')}
              </p>
              <p className="text-[11px] text-[#F8F5EF]/80">
                {t(
                  `Gợi ý đặt ${Math.max(5, calc.rows[0].suggestedOrder)} kg hạt rang sỉ 5 bậc giá tại trang Đặt Nhanh 1 Trang.`,
                  `Recommended order: ${Math.max(5, calc.rows[0].suggestedOrder)} kg wholesale roasted beans.`
                )}
              </p>
            </div>
            <Link
              to={localePath('/dat-nhanh')}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] text-xs font-extrabold shrink-0"
            >
              <ShoppingCart className="w-3.5 h-3.5" /> {t('Đặt Hạt Ngay Trên ROAR', 'Order Beans on ROAR')}
            </Link>
          </div>

          <PoweredByRoarFooter />
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// TOOL 2: SHIFT CHECKLIST & BAR INVENTORY RECONCILIATION (/checklist-giao-ca)
// ============================================================================
const CHECKLIST_STORAGE_KEY = 'roar_fnb_shift_checklist_v1';

interface ShiftTask {
  id: string;
  phase: 'open' | 'handover' | 'close';
  text: string;
  done: boolean;
}

interface ShiftHandoverLog {
  id: string;
  timestamp: string;
  staffName: string;
  phase: 'open' | 'handover' | 'close';
  completedPct: number;
  beanVarianceG: number;
  cashDiffVnd: number;
}

const DEFAULT_TASKS: ShiftTask[] = [
  { id: 't1', phase: 'open', text: 'Bật máy pha Espresso trước 20 phút, kiểm tra áp suất 9 bar & nhiệt 93°C', done: false },
  { id: 't2', phase: 'open', text: 'Hiệu chỉnh cỡ xay sáng (Dial-In), nếm thử 1 shot chuẩn trước khi mở cửa', done: false },
  { id: 't3', phase: 'open', text: 'Kiểm tra hạn sử dụng sữa tươi, sữa đặc, đá viên, ly/nắp & tiền lẻ đầu ca', done: false },
  { id: 't4', phase: 'open', text: 'Bật nhạc, kiểm tra Wi-Fi quán, lau sạch bàn ghế & kiểm tra biển QR tại bàn', done: false },
  { id: 't5', phase: 'handover', text: 'Cân tồn hạt cà phê trong phễu & túi đang mở, bàn giao số lượng sữa tươi', done: false },
  { id: 't6', phase: 'handover', text: 'Chốt doanh thu tiền mặt & chuyển khoản giữa ca, kiểm đếm quỹ két', done: false },
  { id: 't7', phase: 'handover', text: 'Vệ sinh vòi đánh sữa, xả nước grouphead & bổ sung đầy đá/ly cho ca sau', done: false },
  { id: 't8', phase: 'close', text: 'Backflush máy pha bằng bột vệ sinh chuyên dụng, ngâm tay pha & lưới lọc', done: false },
  { id: 't9', phase: 'close', text: 'Hút bụi/quét sạch phễu máy xay, đậy kín túi hạt ROAR tránh ẩm & bay mùi', done: false },
  { id: 't10', phase: 'close', text: 'Kiểm kê hao hụt cuối ngày, tắt nguồn máy pha/điều hòa & khóa két tiền', done: false },
];

export const ShiftChecklistInventoryTool: React.FC = () => {
  const { t } = useI18n();
  const { showToast } = useStore();
  const [phase, setPhase] = useState<'open' | 'handover' | 'close'>('open');
  const [staffName, setStaffName] = useState('Barista Ca Sáng');
  const [newTaskText, setNewTaskText] = useState('');

  // Bean & Cash reconciliation
  const [beansStartG, setBeansStartG] = useState(2000);
  const [beansAddedG, setBeansAddedG] = useState(500);
  const [beansEndG, setBeansEndG] = useState(1120);
  const [cupsSoldShift, setCupsSoldShift] = useState(65);
  const [avgDoseG, setAvgDoseG] = useState(20);

  const [cashFloatVnd, setCashFloatVnd] = useState(1000000);
  const [cashSalesVnd, setCashSalesVnd] = useState(2450000);
  const [pettyExpenseVnd, setPettyExpenseVnd] = useState(150000);
  const [actualCashVnd, setActualCashVnd] = useState(3300000);

  const [tasks, setTasks] = useState<ShiftTask[]>(() => {
    try {
      const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.tasks) && parsed.tasks.length) return parsed.tasks;
      }
    } catch {
      // ignore
    }
    return DEFAULT_TASKS;
  });

  const [logs, setLogs] = useState<ShiftHandoverLog[]>(() => {
    try {
      const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.logs)) return parsed.logs;
      }
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify({ tasks, logs }));
    } catch {
      // ignore
    }
  }, [tasks, logs]);

  const phaseTasks = useMemo(() => tasks.filter((x) => x.phase === phase), [tasks, phase]);
  const doneCount = phaseTasks.filter((x) => x.done).length;
  const pct = phaseTasks.length > 0 ? Math.round((doneCount / phaseTasks.length) * 100) : 0;

  const actualBeansUsedG = Math.max(0, beansStartG + beansAddedG - beansEndG);
  const theoreticalBeansG = cupsSoldShift * avgDoseG;
  const beanVarianceG = actualBeansUsedG - theoreticalBeansG;
  const beanVariancePct = theoreticalBeansG > 0 ? Math.round((beanVarianceG / theoreticalBeansG) * 1000) / 10 : 0;

  const expectedCashVnd = cashFloatVnd + cashSalesVnd - pettyExpenseVnd;
  const cashDiffVnd = actualCashVnd - expectedCashVnd;

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskText.trim()) return;
    setTasks((prev) => [...prev, { id: `t-${Date.now()}`, phase, text: newTaskText.trim(), done: false }]);
    setNewTaskText('');
  };

  const handleSaveLog = () => {
    const entry: ShiftHandoverLog = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toLocaleString('vi-VN'),
      staffName: staffName.trim() || 'Barista',
      phase,
      completedPct: pct,
      beanVarianceG,
      cashDiffVnd,
    };
    setLogs((prev) => [entry, ...prev].slice(0, 20));
    showToast(t('Đã lưu biên bản kiểm kê & giao ca!', 'Saved shift handover record!'));
  };

  const phaseLabelVi = phase === 'open' ? 'MỞ CA SÁNG' : phase === 'handover' ? 'GIAO CA GIỮA NGÀY' : 'ĐÓNG CA TỐI';

  const handleCopyShiftZalo = async () => {
    const nowStr = new Date().toLocaleString('vi-VN');
    const unchecked = phaseTasks.filter((x) => !x.done).map((x) => `- [ ] ${x.text}`).join('\n');
    const summary = [
      `[BÁO CÁO ${phaseLabelVi} · ROAR PARTNER BAR]`,
      `Nhân sự: ${staffName.trim() || 'Barista'} | Thời gian: ${nowStr}`,
      `Checklist quầy bar: ${doneCount}/${phaseTasks.length} (${pct}%)`,
      `Kiểm kê hạt: Thực dùng ${actualBeansUsedG}g vs Lý thuyết ${theoreticalBeansG}g (Lệch ${beanVarianceG > 0 ? `+${beanVarianceG}` : beanVarianceG}g / ${beanVariancePct}%)`,
      `Chốt két tiền mặt: Thực đếm ${actualCashVnd.toLocaleString('vi-VN')}₫ vs Phải có ${expectedCashVnd.toLocaleString('vi-VN')}₫ (${cashDiffVnd === 0 ? 'KHỚP 100%' : `${cashDiffVnd > 0 ? 'Thừa +' : 'Thiếu -'}${Math.abs(cashDiffVnd).toLocaleString('vi-VN')}₫`})`,
      unchecked ? `Việc chưa tick:\n${unchecked}` : 'Tất cả đầu việc ca đã hoàn tất ✓',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(summary);
      showToast(t('Đã chép báo cáo bàn giao ca gửi Zalo!', 'Copied shift handover report for Zalo!'));
    } catch {
      showToast(t('Không thể sao chép tự động.', 'Unable to copy automatically.'));
    }
  };

  const handleExportShiftPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background
    ctx.fillStyle = '#091A13';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle gold frame
    ctx.strokeStyle = 'rgba(198,166,103,0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);

    // Header
    ctx.fillStyle = '#E6C987';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('ROAR PARTNER BAR · SHIFT HANDOVER REPORT', 72, 92);

    ctx.fillStyle = '#F8F5EF';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(`BIÊN BẢN ${phaseLabelVi}`, 72, 146);

    const nowStr = new Date().toLocaleString('vi-VN');
    ctx.fillStyle = '#B8C7BF';
    ctx.font = '22px sans-serif';
    ctx.fillText(`Nhân sự phụ trách: ${staffName.trim() || 'Barista'}   ·   ${nowStr}`, 72, 188);

    // Progress card
    ctx.fillStyle = '#11291F';
    ctx.fillRect(72, 218, 936, 118);
    ctx.strokeStyle = 'rgba(198,166,103,0.3)';
    ctx.lineWidth = 2;
    ctx.strokeRect(72, 218, 936, 118);

    ctx.fillStyle = '#E6C987';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`TIẾN ĐỘ CHECKLIST QUẦY BAR: ${doneCount}/${phaseTasks.length} (${pct}%)`, 102, 262);

    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(102, 282, 876, 24);
    ctx.fillStyle = pct >= 100 ? '#34D399' : '#C6A667';
    ctx.fillRect(102, 282, Math.round((876 * pct) / 100), 24);

    // Checklist items
    let y = 382;
    ctx.fillStyle = '#E6C987';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('CHI TIẾT ĐẦU VIỆC SOP TRONG CA', 72, y);
    y += 34;

    phaseTasks.slice(0, 9).forEach((item) => {
      ctx.fillStyle = item.done ? '#34D399' : '#F59E0B';
      ctx.font = 'bold 22px monospace';
      ctx.fillText(item.done ? '[✓]' : '[ ]', 72, y);

      ctx.fillStyle = item.done ? '#DCE7E1' : '#F8F5EF';
      ctx.font = '21px sans-serif';
      const clipped = item.text.length > 64 ? `${item.text.slice(0, 62)}…` : item.text;
      ctx.fillText(clipped, 128, y);
      y += 40;
    });

    // Audit cards at bottom
    const auditY = Math.max(y + 24, 790);
    // Bean Variance Box
    ctx.fillStyle = '#11291F';
    ctx.fillRect(72, auditY, 452, 250);
    ctx.strokeStyle = 'rgba(198,166,103,0.35)';
    ctx.strokeRect(72, auditY, 452, 250);

    ctx.fillStyle = '#E6C987';
    ctx.font = 'bold 21px sans-serif';
    ctx.fillText('1. KIỂM KÊ HẠT CÀ PHÊ', 98, auditY + 42);
    ctx.fillStyle = '#F8F5EF';
    ctx.font = '20px sans-serif';
    ctx.fillText(`Thực dùng: ${actualBeansUsedG.toLocaleString('vi-VN')} g`, 98, auditY + 90);
    ctx.fillText(`Lý thuyết (${cupsSoldShift} ly): ${theoreticalBeansG.toLocaleString('vi-VN')} g`, 98, auditY + 130);
    ctx.fillStyle = Math.abs(beanVariancePct) > 8 ? '#F87171' : '#34D399';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(
      `Chênh lệch: ${beanVarianceG > 0 ? `+${beanVarianceG}` : beanVarianceG}g (${beanVariancePct}%)`,
      98,
      auditY + 190
    );

    // Cash Reconciliation Box
    ctx.fillStyle = '#11291F';
    ctx.fillRect(556, auditY, 452, 250);
    ctx.strokeStyle = 'rgba(198,166,103,0.35)';
    ctx.strokeRect(556, auditY, 452, 250);

    ctx.fillStyle = '#E6C987';
    ctx.font = 'bold 21px sans-serif';
    ctx.fillText('2. ĐỐI SOÁT KÉT TIỀN MẶT', 582, auditY + 42);
    ctx.fillStyle = '#F8F5EF';
    ctx.font = '20px sans-serif';
    ctx.fillText(`Phải có: ${expectedCashVnd.toLocaleString('vi-VN')} ₫`, 582, auditY + 90);
    ctx.fillText(`Thực đếm: ${actualCashVnd.toLocaleString('vi-VN')} ₫`, 582, auditY + 130);
    ctx.fillStyle = cashDiffVnd === 0 ? '#34D399' : '#FBBF24';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(
      cashDiffVnd === 0
        ? 'TRẠNG THÁI: KHỚP 100% ✓'
        : `${cashDiffVnd > 0 ? 'THỪA +' : 'THIẾU -'}${Math.abs(cashDiffVnd).toLocaleString('vi-VN')} ₫`,
      582,
      auditY + 190
    );

    // Footer & Signature
    ctx.fillStyle = '#9BB0A5';
    ctx.font = '19px sans-serif';
    ctx.fillText('Xác nhận Ca giao: ______________________     Xác nhận Ca nhận: ______________________', 72, 1185);

    ctx.fillStyle = '#E6C987';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('ROAR COFFEE® · F&B OPERATIONS SUITE · roarcoffee.vn', 72, 1265);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `ROAR-Ban-Giao-Ca-${phase}-${new Date().toISOString().slice(0, 10)}.png`;
    a.click();
    showToast(t('Đã tải ảnh PNG Báo Cáo Bàn Giao Ca sẵn sàng gửi Zalo!', 'Exported Shift Handover PNG for Zalo!'));
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Interactive Checklist */}
        <div className="lg:col-span-6 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <ClipboardCheck className="w-4 h-4 text-[#00552B] dark:text-[#E6C987]" />
              {t('Checklist Vận Hành Quầy Bar', 'Bar Shift Operations Checklist')}
            </h3>
            <button
              type="button"
              onClick={() => setTasks((prev) => prev.map((x) => (x.phase === phase ? { ...x, done: false } : x)))}
              className="text-[11px] opacity-65 hover:opacity-100 inline-flex items-center gap-1 cursor-pointer print:hidden"
            >
              <RotateCcw className="w-3 h-3" /> {t('Bỏ tick ca này', 'Reset shift')}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5 print:hidden">
            {(
              [
                ['open', t('Mở Ca Sáng', 'Opening')],
                ['handover', t('Giao Ca', 'Handover')],
                ['close', t('Đóng Ca Tối', 'Closing')],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPhase(k)}
                className={`py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  phase === k
                    ? 'bg-[#00552B] text-white'
                    : 'bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Progress Bar */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>{t('Tiến độ hoàn thành ca', 'Shift Completion')}</span>
              <span className="font-mono text-[#00552B] dark:text-[#E6C987]">
                {doneCount}/{phaseTasks.length} ({pct}%)
              </span>
            </div>
            <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
              <div className="h-full bg-[#00552B] dark:bg-[#C6A667] transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>

          <div className="space-y-2">
            {phaseTasks.map((task) => (
              <div
                key={task.id}
                className={`rounded-xl border p-3 flex items-start justify-between gap-2.5 transition-colors ${
                  task.done
                    ? 'border-[#00552B]/30 bg-[#00552B]/8 dark:bg-[#00552B]/20'
                    : 'border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF]/60 dark:bg-[#0E1512]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setTasks((prev) => prev.map((x) => (x.id === task.id ? { ...x, done: !x.done } : x)))}
                  className="flex items-start gap-2.5 text-left flex-1 cursor-pointer"
                >
                  {task.done ? (
                    <CheckSquare className="w-4 h-4 text-[#00552B] dark:text-[#7CE0A6] shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-4 h-4 opacity-45 shrink-0 mt-0.5" />
                  )}
                  <span className={`text-xs leading-relaxed ${task.done ? 'line-through opacity-65' : 'font-medium'}`}>
                    {task.text}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setTasks((prev) => prev.filter((x) => x.id !== task.id))}
                  className="print:hidden p-1 opacity-40 hover:opacity-100 hover:text-red-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddTask} className="flex gap-2 print:hidden">
            <input
              type="text"
              value={newTaskText}
              onChange={(e) => setNewTaskText(e.target.value)}
              placeholder={t('Thêm đầu việc riêng của quán...', 'Add custom shift task...')}
              className="flex-1 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
            />
            <button type="submit" className="px-3.5 py-2 rounded-lg bg-[#00552B] text-white text-xs font-bold cursor-pointer">
              + {t('Thêm', 'Add')}
            </button>
          </form>
        </div>

        {/* Right: Bean Variance & Cash Drawer Reconciliation */}
        <div className="lg:col-span-6 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Coffee className="w-4 h-4 text-[#00552B] dark:text-[#E6C987]" />
              {t('Kiểm Kê Hao Hụt Hạt & Chốt Quỹ Két Ca', 'Bean Variance & Cash Drawer Audit')}
            </h3>
            <button
              type="button"
              onClick={() => window.print()}
              className="print:hidden px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> {t('In Biên Bản', 'Print')}
            </button>
          </div>

          <div>
            <label className="block text-[10px] opacity-70 mb-0.5">{t('Nhân viên phụ trách ca', 'Staff on Shift')}</label>
            <input
              type="text"
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-bold"
            />
          </div>

          {/* Bean Variance Box */}
          <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-3.5 border border-[#202020]/8 dark:border-white/8 space-y-2.5">
            <p className="font-bold text-[#00552B] dark:text-[#E6C987]">{t('1. Kiểm Kê Hạt Cà Phê (gram)', '1. Coffee Bean Variance (g)')}</p>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] opacity-65">{t('Đầu ca (g)', 'Start (g)')}</label>
                <input type="number" value={beansStartG} onChange={(e) => setBeansStartG(Number(e.target.value) || 0)} className="w-full px-2 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono text-right" />
              </div>
              <div>
                <label className="block text-[10px] opacity-65">{t('Mở thêm (g)', 'Added (g)')}</label>
                <input type="number" value={beansAddedG} onChange={(e) => setBeansAddedG(Number(e.target.value) || 0)} className="w-full px-2 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono text-right" />
              </div>
              <div>
                <label className="block text-[10px] opacity-65">{t('Cuối ca (g)', 'End (g)')}</label>
                <input type="number" value={beansEndG} onChange={(e) => setBeansEndG(Number(e.target.value) || 0)} className="w-full px-2 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono text-right" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] opacity-65">{t('Số ly cà phê đã bán', 'Coffee Cups Sold')}</label>
                <input type="number" value={cupsSoldShift} onChange={(e) => setCupsSoldShift(Number(e.target.value) || 0)} className="w-full px-2 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono text-right" />
              </div>
              <div>
                <label className="block text-[10px] opacity-65">{t('Định lượng TB (g/ly)', 'Avg Dose (g/cup)')}</label>
                <input type="number" value={avgDoseG} onChange={(e) => setAvgDoseG(Number(e.target.value) || 18)} className="w-full px-2 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono text-right" />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#202020]/10 dark:border-white/10">
              <span>
                {t('Thực dùng:', 'Actual:')} <strong className="font-mono">{actualBeansUsedG}g</strong> ·{' '}
                {t('Lý thuyết:', 'Expected:')} <strong className="font-mono">{theoreticalBeansG}g</strong>
              </span>
              <span
                className={`px-2 py-0.5 rounded font-mono font-bold ${
                  Math.abs(beanVariancePct) > 8
                    ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                    : 'bg-[#00552B]/15 text-[#00552B] dark:text-[#7CE0A6]'
                }`}
              >
                {t('Chênh lệch:', 'Diff:')} {beanVarianceG > 0 ? `+${beanVarianceG}g` : `${beanVarianceG}g`} ({beanVariancePct}%)
              </span>
            </div>
          </div>

          {/* Cash Drawer Box */}
          <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-3.5 border border-[#202020]/8 dark:border-white/8 space-y-2.5">
            <p className="font-bold text-[#00552B] dark:text-[#E6C987]">{t('2. Đối Soát Quỹ Tiền Mặt Trong Két (₫)', '2. Cash Drawer Reconciliation (VND)')}</p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] opacity-65">{t('Tiền quỹ đầu ca', 'Opening Float')}</label>
                <VndNumberInput value={cashFloatVnd} onChangeValue={setCashFloatVnd} className="w-full px-2 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono text-right tabular-nums" />
              </div>
              <div>
                <label className="block text-[10px] opacity-65">{t('Doanh thu tiền mặt', 'Cash Sales')}</label>
                <VndNumberInput value={cashSalesVnd} onChangeValue={setCashSalesVnd} className="w-full px-2 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono text-right tabular-nums" />
              </div>
              <div>
                <label className="block text-[10px] opacity-65">{t('Chi mua vặt (đá, sữa...)', 'Petty Cash Out')}</label>
                <VndNumberInput value={pettyExpenseVnd} onChangeValue={setPettyExpenseVnd} className="w-full px-2 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono text-right tabular-nums" />
              </div>
              <div>
                <label className="block text-[10px] opacity-65">{t('Tiền kiểm đếm thực tế', 'Actual Counted Cash')}</label>
                <VndNumberInput value={actualCashVnd} onChangeValue={setActualCashVnd} className="w-full px-2 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono text-right font-bold tabular-nums" />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#202020]/10 dark:border-white/10">
              <span>
                {t('Phải có:', 'Expected:')} <strong className="font-mono">{expectedCashVnd.toLocaleString('vi-VN')}₫</strong>
              </span>
              <span
                className={`px-2 py-0.5 rounded font-mono font-bold ${
                  cashDiffVnd === 0
                    ? 'bg-[#00552B]/15 text-[#00552B] dark:text-[#7CE0A6]'
                    : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                }`}
              >
                {cashDiffVnd === 0
                  ? t('Khớp quỹ 100% ✓', 'Balanced ✓')
                  : `${cashDiffVnd > 0 ? t('Thừa', 'Over') : t('Thiếu', 'Short')} ${Math.abs(cashDiffVnd).toLocaleString('vi-VN')}₫`}
              </span>
            </div>
          </div>

          <div className="print:hidden flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSaveLog}
              className="flex-1 min-w-[180px] py-2.5 px-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4 text-[#E6C987]" /> {t('Lưu Biên Bản Ca', 'Save Shift Log')}
            </button>
            <button
              type="button"
              onClick={handleExportShiftPng}
              className="px-3 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#b59454] text-[#091A13] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5" /> {t('Xuất Ảnh PNG (Zalo)', 'Export PNG')}
            </button>
            <button
              type="button"
              onClick={handleCopyShiftZalo}
              className="px-3 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap hover:border-[#00552B]"
            >
              <Copy className="w-3.5 h-3.5" /> {t('Chép Zalo', 'Copy Text')}
            </button>
            {(['k80', 'k58'] as ThermalPaperFormat[]).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() =>
                  printThermalOrderReceipt({
                    format: fmt,
                    shopName: 'ROAR Partner Bar',
                    docTitle: t('BIÊN BẢN BÀN GIAO CA', 'SHIFT HANDOVER SLIP'),
                    metaLines: [
                      { label: 'Nhân sự', value: staffName },
                      { label: 'Ca', value: phase === 'open' ? 'Mở ca' : phase === 'handover' ? 'Giao ca' : 'Đóng ca' },
                      { label: 'Checklist', value: `${pct}% hoàn thành` },
                    ],
                    items: [
                      { name: 'Hạt tiêu hao thực tế', qtyText: `${actualBeansUsedG}g`, note: `Chuẩn POS: ${theoreticalBeansG}g · Lệch ${beanVarianceG > 0 ? `+${beanVarianceG}` : beanVarianceG}g (${beanVariancePct}%)` },
                      { name: 'Quỹ tiền đầu ca', qtyText: `${cashFloatVnd.toLocaleString('vi-VN')}₫` },
                      { name: 'Doanh thu tiền mặt', qtyText: `${cashSalesVnd.toLocaleString('vi-VN')}₫` },
                      { name: 'Chi mua vặt', qtyText: `-${pettyExpenseVnd.toLocaleString('vi-VN')}₫` },
                      { name: 'Tiền kiểm đếm thực tế', qtyText: `${actualCashVnd.toLocaleString('vi-VN')}₫` },
                    ],
                    totalLabel: 'CHÊNH LỆCH KÉT',
                    totalValue: cashDiffVnd === 0 ? 'KHỚP 100%' : `${cashDiffVnd > 0 ? '+' : ''}${cashDiffVnd.toLocaleString('vi-VN')}₫`,
                    footerNote: 'Ký xác nhận: Ca giao ............. / Ca nhận .............',
                  })
                }
                className="px-3 py-2.5 rounded-xl border border-[#00552B]/25 dark:border-[#C6A667]/35 text-[11px] font-bold text-[#00552B] dark:text-[#EAD092] inline-flex items-center gap-1 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Bill {fmt.toUpperCase()}
              </button>
            ))}
          </div>

          {logs.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-[#202020]/10 dark:border-white/10">
              <p className="text-[11px] font-bold opacity-75">{t('Lịch sử bàn giao gần đây:', 'Recent Handover Logs:')}</p>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {logs.slice(0, 6).map((l) => (
                  <div key={l.id} className="flex items-center justify-between gap-2 text-[11px] bg-[#F8F5EF] dark:bg-[#0E1512] px-2.5 py-1.5 rounded-lg">
                    <span className="truncate">
                      <strong>{l.staffName}</strong> ({l.phase}) · {l.timestamp}
                    </span>
                    <span className="font-mono shrink-0">
                      {l.completedPct}% · Hạt {l.beanVarianceG >= 0 ? `+${l.beanVarianceG}` : l.beanVarianceG}g · Quỹ {l.cashDiffVnd === 0 ? 'OK' : `${l.cashDiffVnd.toLocaleString('vi-VN')}₫`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <PoweredByRoarFooter />
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// TOOL 3: STAFF SHIFT SCHEDULER & PAYROLL MINI-TOOL (/lich-ca-tinh-luong)
// ============================================================================
const PAYROLL_STORAGE_KEY = 'roar_fnb_shift_payroll_v1';
const DAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;
type ShiftCode = '' | 'S' | 'C' | 'T' | 'F';

const SHIFT_HOURS: Record<ShiftCode, number> = {
  '': 0,
  S: 5, // Sáng 06:30 - 11:30
  C: 5, // Chiều 11:30 - 16:30
  T: 5.5, // Tối 16:30 - 22:00
  F: 8, // Full-time 8h
};

const SHIFT_CYCLE: ShiftCode[] = ['', 'S', 'C', 'T', 'F'];

interface StaffMember {
  id: string;
  name: string;
  role: string;
  hourlyRate: number;
  allowanceMonth: number;
  bonusMonth: number;
  shifts: [ShiftCode, ShiftCode, ShiftCode, ShiftCode, ShiftCode, ShiftCode, ShiftCode];
}

const DEFAULT_STAFF: StaffMember[] = [
  { id: 's1', name: 'Nguyễn Minh Khoa', role: 'Barista Trưởng', hourlyRate: 35000, allowanceMonth: 800000, bonusMonth: 500000, shifts: ['F', 'F', 'F', 'F', 'F', 'F', ''] },
  { id: 's2', name: 'Trần Thảo Vy', role: 'Barista Part-time', hourlyRate: 26000, allowanceMonth: 300000, bonusMonth: 200000, shifts: ['S', 'S', '', 'S', 'S', 'S', 'S'] },
  { id: 's3', name: 'Lê Hoàng Nam', role: 'Thu ngân / Phục vụ', hourlyRate: 25000, allowanceMonth: 300000, bonusMonth: 200000, shifts: ['', 'T', 'T', 'T', 'T', 'T', 'T'] },
  { id: 's4', name: 'Phạm Gia Hân', role: 'Phục vụ Ca Chiều', hourlyRate: 24000, allowanceMonth: 250000, bonusMonth: 150000, shifts: ['C', 'C', 'C', '', 'C', 'C', 'C'] },
];

export const StaffShiftPayrollTool: React.FC = () => {
  const { t } = useI18n();
  const { showToast } = useStore();
  const [targetMonthlyRev, setTargetMonthlyRev] = useState(120000000);
  const [staff, setStaff] = useState<StaffMember[]>(() => {
    try {
      const raw = localStorage.getItem(PAYROLL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_STAFF;
  });

  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('Barista Part-time');
  const [newRate, setNewRate] = useState('26000');

  useEffect(() => {
    try {
      localStorage.setItem(PAYROLL_STORAGE_KEY, JSON.stringify(staff));
    } catch {
      // ignore
    }
  }, [staff]);

  const toggleCell = (staffId: string, dayIdx: number) => {
    setStaff((prev) =>
      prev.map((m) => {
        if (m.id !== staffId) return m;
        const nextShifts = [...m.shifts] as StaffMember['shifts'];
        const cur = nextShifts[dayIdx];
        const next = SHIFT_CYCLE[(SHIFT_CYCLE.indexOf(cur) + 1) % SHIFT_CYCLE.length];
        nextShifts[dayIdx] = next;
        return { ...m, shifts: nextShifts };
      })
    );
  };

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setStaff((prev) => [
      ...prev,
      {
        id: `s-${Date.now()}`,
        name: newName.trim(),
        role: newRole.trim() || 'Nhân viên',
        hourlyRate: Math.max(15000, Number(newRate) || 25000),
        allowanceMonth: 250000,
        bonusMonth: 0,
        shifts: ['S', '', 'S', '', 'S', 'S', ''],
      },
    ]);
    setNewName('');
    showToast(t('Đã thêm nhân sự vào bảng phân ca!', 'Added staff member to shift schedule!'));
  };

  const rows = useMemo(
    () =>
      staff.map((m) => {
        const weekHours = m.shifts.reduce((s, code) => s + SHIFT_HOURS[code], 0);
        const monthHours = Math.round(weekHours * 4.33 * 10) / 10;
        const basePay = Math.round(monthHours * m.hourlyRate);
        const totalPay = basePay + m.allowanceMonth + m.bonusMonth;
        return { ...m, weekHours, monthHours, basePay, totalPay };
      }),
    [staff]
  );

  const totalPayroll = rows.reduce((s, r) => s + r.totalPay, 0);
  const totalWeekHours = rows.reduce((s, r) => s + r.weekHours, 0);
  const laborPct = targetMonthlyRev > 0 ? Math.round((totalPayroll / targetMonthlyRev) * 1000) / 10 : 0;

  const handleExportPayroll = () => {
    downloadCsv('ROAR-Bang-Chia-Ca-Tinh-Luong.csv', [
      ['Nhân viên', 'Vị trí', ...DAYS, 'Giờ/tuần', 'Giờ/tháng', 'Lương/giờ', 'Phụ cấp', 'Thưởng', 'Thực nhận tháng (VND)'],
      ...rows.map((r) => [
        r.name,
        r.role,
        ...r.shifts.map((s) => s || 'Off'),
        r.weekHours,
        r.monthHours,
        r.hourlyRate,
        r.allowanceMonth,
        r.bonusMonth,
        r.totalPay,
      ]),
    ]);
    showToast(t('Đã xuất file Excel/CSV lịch ca & bảng lương!', 'Exported shift & payroll CSV!'));
  };

  const handleExportSchedulePng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1400;
    canvas.height = 900;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background
    ctx.fillStyle = '#091A13';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = 'rgba(198,166,103,0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);

    // Header
    ctx.fillStyle = '#E6C987';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('ROAR F&B PARTNER SUITE · WEEKLY SHIFT SCHEDULE', 60, 78);

    ctx.fillStyle = '#F8F5EF';
    ctx.font = 'bold 36px sans-serif';
    ctx.fillText('BẢNG LỊCH PHÂN CA TUẦN NHÂN SỰ QUÁN', 60, 126);

    ctx.fillStyle = '#A6B9AF';
    ctx.font = '18px sans-serif';
    ctx.fillText(
      `Ngày xuất: ${new Date().toLocaleDateString('vi-VN')}  ·  Tổng giờ tuần: ${totalWeekHours}h  ·  Quỹ lương dự kiến: ${totalPayroll.toLocaleString('vi-VN')}₫ (${laborPct}% DT)`,
      60,
      162
    );

    // Table Header
    const startX = 60;
    const tableY = 196;
    const nameColW = 300;
    const dayColW = 104;
    const hrsColW = 110;
    const payColW = 188;
    const rowH = 66;

    ctx.fillStyle = '#143326';
    ctx.fillRect(startX, tableY, 1280, 52);

    ctx.fillStyle = '#E6C987';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('NHÂN VIÊN / VỊ TRÍ', startX + 16, tableY + 33);
    DAYS.forEach((d, idx) => {
      ctx.fillText(d, startX + nameColW + idx * dayColW + 34, tableY + 33);
    });
    ctx.fillText('GIỜ/TUẦN', startX + nameColW + 7 * dayColW + 10, tableY + 33);
    ctx.fillText('LƯƠNG DỰ KIẾN', startX + nameColW + 7 * dayColW + hrsColW + 12, tableY + 33);

    const shiftColors: Record<string, { bg: string; fg: string; label: string }> = {
      S: { bg: '#065F46', fg: '#ECFDF5', label: 'S (5h)' },
      C: { bg: '#1D4ED8', fg: '#EFF6FF', label: 'C (5h)' },
      T: { bg: '#7C3AED', fg: '#F5F3FF', label: 'T (5.5h)' },
      F: { bg: '#C6A667', fg: '#091A13', label: 'F (8h)' },
      '': { bg: 'rgba(255,255,255,0.06)', fg: '#6B7F74', label: 'Off' },
    };

    rows.slice(0, 8).forEach((r, rowIdx) => {
      const y = tableY + 52 + rowIdx * rowH;
      ctx.fillStyle = rowIdx % 2 === 0 ? '#0E231A' : '#11291F';
      ctx.fillRect(startX, y, 1280, rowH);

      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.strokeRect(startX, y, 1280, rowH);

      ctx.fillStyle = '#F8F5EF';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(r.name.slice(0, 24), startX + 16, y + 28);
      ctx.fillStyle = '#9BB0A5';
      ctx.font = '14px sans-serif';
      ctx.fillText(r.role.slice(0, 28), startX + 16, y + 50);

      r.shifts.forEach((code, dIdx) => {
        const cx = startX + nameColW + dIdx * dayColW + 8;
        const cy = y + 14;
        const st = shiftColors[code] || shiftColors[''];
        ctx.fillStyle = st.bg;
        ctx.fillRect(cx, cy, dayColW - 16, 38);
        ctx.fillStyle = st.fg;
        ctx.font = 'bold 16px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(st.label, cx + (dayColW - 16) / 2, cy + 25);
        ctx.textAlign = 'left';
      });

      ctx.fillStyle = '#E6C987';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(`${r.weekHours}h`, startX + nameColW + 7 * dayColW + 24, y + 40);

      ctx.fillStyle = '#7CE0A6';
      ctx.font = 'bold 17px monospace';
      ctx.fillText(
        `${r.totalPay.toLocaleString('vi-VN')}₫`,
        startX + nameColW + 7 * dayColW + hrsColW + 12,
        y + 40
      );
    });

    // Legend & Footer
    ctx.fillStyle = '#D7E2DC';
    ctx.font = '16px sans-serif';
    ctx.fillText(
      'Chú thích ca:  S = Ca Sáng (5h)   ·   C = Ca Chiều (5h)   ·   T = Ca Tối (5.5h)   ·   F = Full-time (8h)   ·   Off = Nghỉ',
      60,
      815
    );
    ctx.fillStyle = '#E6C987';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText('ROAR COFFEE® · BẢNG CHIA CA NHÂN SỰ SẴN SÀNG GỬI NHÓM ZALO · roarcoffee.vn', 60, 850);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `ROAR-Lich-Ca-Tuan-${new Date().toISOString().slice(0, 10)}.png`;
    a.click();
    showToast(t('Đã tải ảnh PNG Lịch Ca Tuần sẵn sàng gửi nhóm Zalo!', 'Downloaded Weekly Shift PNG for Zalo!'));
  };

  return (
    <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-bold flex items-center gap-2">
            <Users className="w-4 h-4 text-[#00552B] dark:text-[#E6C987]" />
            {t('Lịch Chia Ca Tuần & Bảng Tính Lương Nhân Viên', 'Weekly Shift Scheduler & Monthly Payroll')}
          </h3>
          <p className="text-xs opacity-70 mt-0.5">
            {t(
              'Bấm vào từng ô ngày để đổi ca nhanh: S (Sáng 5h) → C (Chiều 5h) → T (Tối 5.5h) → F (Full 8h) → Nghỉ.',
              'Click any day cell to cycle shifts: S (5h AM) → C (5h PM) → T (5.5h Eve) → F (8h Full) → Off.'
            )}
          </p>
        </div>
        <div className="print:hidden flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportSchedulePng}
            className="px-3 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#b59454] text-[#091A13] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Camera className="w-3.5 h-3.5" /> {t('Tải Lịch Ca PNG (Zalo)', 'Export Schedule PNG')}
          </button>
          <button
            type="button"
            onClick={handleExportPayroll}
            className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" /> {t('In Lịch Ca / Bảng Lương', 'Print Schedule')}
          </button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-3 border border-[#202020]/8 dark:border-white/8">
          <p className="text-[10px] opacity-65 flex items-center gap-1"><Clock className="w-3 h-3" /> {t('Tổng giờ công / tuần', 'Weekly Hours')}</p>
          <p className="font-mono font-bold text-base text-[#00552B] dark:text-[#E6C987] mt-0.5">{totalWeekHours}h</p>
        </div>
        <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-3 border border-[#202020]/8 dark:border-white/8">
          <p className="text-[10px] opacity-65 flex items-center gap-1"><Wallet className="w-3 h-3" /> {t('Tổng quỹ lương / tháng', 'Est. Monthly Payroll')}</p>
          <p className="font-mono font-bold text-base text-[#00552B] dark:text-[#E6C987] mt-0.5">{totalPayroll.toLocaleString('vi-VN')}₫</p>
        </div>
        <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-3 border border-[#202020]/8 dark:border-white/8">
          <label className="block text-[10px] opacity-65 mb-0.5">{t('Doanh thu mục tiêu/tháng', 'Monthly Revenue Target')}</label>
          <VndNumberInput
            value={targetMonthlyRev}
            onChangeValue={(v) => setTargetMonthlyRev(Math.max(1000000, v || 100000000))}
            className="w-full px-2 py-1 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono font-bold text-right tabular-nums"
          />
        </div>
        <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-3 border border-[#202020]/8 dark:border-white/8">
          <p className="text-[10px] opacity-65">{t('Tỷ lệ chi phí nhân sự / DT', 'Labor Cost % of Rev')}</p>
          <p
            className={`font-mono font-bold text-base mt-0.5 ${
              laborPct > 22 ? 'text-red-600 dark:text-red-400' : 'text-[#00552B] dark:text-[#7CE0A6]'
            }`}
          >
            {laborPct}% {laborPct <= 22 ? '✓ Chuẩn' : '⚠ Cao (>22%)'}
          </p>
        </div>
      </div>

      {/* Shift Grid Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F8F5EF] dark:bg-[#0E1512] text-[11px]">
            <tr>
              <th className="px-3 py-2.5 min-w-[150px]">{t('Nhân sự', 'Staff')}</th>
              {DAYS.map((d) => (
                <th key={d} className="px-1.5 py-2.5 text-center">
                  {d}
                </th>
              ))}
              <th className="px-2.5 py-2.5 text-right">{t('Giờ/tháng', 'Hrs/mo')}</th>
              <th className="px-2.5 py-2.5 text-right">{t('Lương/h', 'Rate/h')}</th>
              <th className="px-2.5 py-2.5 text-right">{t('Phụ cấp+Thưởng', 'Allow+Bonus')}</th>
              <th className="px-3 py-2.5 text-right">{t('Thực nhận', 'Net Pay')}</th>
              <th className="px-2 py-2.5 print:hidden"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-3 py-2.5">
                  <p className="font-bold">{r.name}</p>
                  <p className="text-[10px] opacity-65">{r.role}</p>
                </td>
                {r.shifts.map((code, idx) => (
                  <td key={idx} className="px-1 py-2 text-center">
                    <button
                      type="button"
                      onClick={() => toggleCell(r.id, idx)}
                      className={`w-8 h-8 rounded-lg font-mono text-xs font-extrabold cursor-pointer transition-colors ${
                        code === 'F'
                          ? 'bg-[#00552B] text-white'
                          : code === 'S'
                            ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/35'
                            : code === 'C'
                              ? 'bg-sky-500/20 text-sky-800 dark:text-sky-200 border border-sky-500/35'
                              : code === 'T'
                                ? 'bg-purple-500/20 text-purple-800 dark:text-purple-200 border border-purple-500/35'
                                : 'bg-black/5 dark:bg-white/5 opacity-45'
                      }`}
                    >
                      {code || '—'}
                    </button>
                  </td>
                ))}
                <td className="px-2.5 py-2.5 text-right font-mono tabular-nums">{r.monthHours}h</td>
                <td className="px-2.5 py-2.5 text-right font-mono tabular-nums">
                  <VndNumberInput
                    value={r.hourlyRate}
                    onChangeValue={(v) =>
                      setStaff((prev) =>
                        prev.map((x) => (x.id === r.id ? { ...x, hourlyRate: Math.max(0, v) } : x))
                      )
                    }
                    className="w-24 px-1.5 py-1 rounded border border-[#202020]/15 dark:border-white/15 bg-transparent text-right font-mono tabular-nums"
                  />
                </td>
                <td className="px-2.5 py-2.5 text-right font-mono tabular-nums">
                  <VndNumberInput
                    value={r.allowanceMonth + r.bonusMonth}
                    onChangeValue={(v) =>
                      setStaff((prev) =>
                        prev.map((x) =>
                          x.id === r.id ? { ...x, allowanceMonth: Math.max(0, v), bonusMonth: 0 } : x
                        )
                      )
                    }
                    className="w-28 px-1.5 py-1 rounded border border-[#202020]/15 dark:border-white/15 bg-transparent text-right font-mono tabular-nums"
                  />
                </td>
                <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-[#00552B] dark:text-[#E6C987]">
                  {r.totalPay.toLocaleString('vi-VN')}₫
                </td>
                <td className="px-2 py-2.5 print:hidden">
                  <button
                    type="button"
                    onClick={() => setStaff((prev) => prev.filter((x) => x.id !== r.id))}
                    className="p-1 opacity-45 hover:opacity-100 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Staff Bar */}
      <form onSubmit={handleAddStaff} className="print:hidden flex flex-wrap gap-2 pt-2 border-t border-[#202020]/10 dark:border-white/10 text-xs">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder={t('Họ tên nhân viên mới...', 'New staff member name...')}
          className="flex-1 min-w-[160px] px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
        />
        <input
          type="text"
          value={newRole}
          onChange={(e) => setNewRole(e.target.value)}
          placeholder={t('Chức vụ (Barista / Thu ngân)', 'Role')}
          className="w-40 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
        />
        <VndNumberInput
          value={Number(newRate) || 0}
          onChangeValue={(v) => setNewRate(String(v))}
          placeholder="26.000"
          className="w-28 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-right tabular-nums"
        />
        <button type="submit" className="px-4 py-2 rounded-lg bg-[#00552B] text-white font-bold inline-flex items-center gap-1 cursor-pointer">
          <Plus className="w-3.5 h-3.5" /> {t('Thêm nhân sự', 'Add Staff')}
        </button>
      </form>

      <PoweredByRoarFooter />
    </div>
  );
};
