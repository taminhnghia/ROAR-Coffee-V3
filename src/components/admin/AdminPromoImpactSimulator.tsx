import React, { useMemo, useState } from 'react';
import { AlertTriangle, Calculator, CheckCircle2, TrendingUp } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';

interface AdminPromoImpactSimulatorProps {
  products: any[];
}

type PromoMode = 'percent' | 'fixed' | 'b2g1' | 'freeship';

function fmtVnd(n: number): string {
  return `${Math.round(n).toLocaleString('vi-VN')}đ`;
}

export const AdminPromoImpactSimulator: React.FC<AdminPromoImpactSimulatorProps> = ({ products }) => {
  const { t } = useI18n();
  const firstProd = products?.[0];

  const [selectedId, setSelectedId] = useState<string>(firstProd ? String(firstProd.id) : '');
  const [priceVnd, setPriceVnd] = useState<number>(Number(firstProd?.price_vnd || firstProd?.price || 245000));
  const [cogsVnd, setCogsVnd] = useState<number>(
    Math.round(Number(firstProd?.price_vnd || firstProd?.price || 245000) * 0.48)
  );
  const [promoMode, setPromoMode] = useState<PromoMode>('percent');
  const [discountPct, setDiscountPct] = useState<number>(15);
  const [fixedVoucherVnd, setFixedVoucherVnd] = useState<number>(30000);
  const [freeshipCostVnd, setFreeshipCostVnd] = useState<number>(28000);
  const [baselineOrders, setBaselineOrders] = useState<number>(120);

  const handleSelectProduct = (id: string) => {
    setSelectedId(id);
    const p = products.find((item) => String(item.id) === id);
    if (!p) return;
    const pr = Number(p.price_vnd || p.price || 245000);
    setPriceVnd(pr);
    setCogsVnd(Math.round(pr * 0.48));
  };

  const sim = useMemo(() => {
    const oldProfitUnit = priceVnd - cogsVnd;
    const oldMarginPct = priceVnd > 0 ? (oldProfitUnit / priceVnd) * 100 : 0;

    let effectivePrice = priceVnd;
    let effectiveCogs = cogsVnd;
    let promoLabel = '';

    if (promoMode === 'percent') {
      effectivePrice = priceVnd * (1 - discountPct / 100);
      promoLabel = `Giảm ${discountPct}%`;
    } else if (promoMode === 'fixed') {
      effectivePrice = Math.max(0, priceVnd - fixedVoucherVnd);
      promoLabel = `Voucher -${fmtVnd(fixedVoucherVnd)}`;
    } else if (promoMode === 'freeship') {
      effectivePrice = priceVnd;
      effectiveCogs = cogsVnd + freeshipCostVnd;
      promoLabel = `Trợ giá Freeship ${fmtVnd(freeshipCostVnd)}`;
    } else {
      // Buy 2 Get 1 Free -> effective price per unit is 2/3 of retail
      effectivePrice = (priceVnd * 2) / 3;
      promoLabel = 'Mua 2 Tặng 1 (~33.3%)';
    }

    const newProfitUnit = effectivePrice - effectiveCogs;
    const newMarginPct = effectivePrice > 0 ? (newProfitUnit / effectivePrice) * 100 : 0;
    const requiredLiftPct =
      newProfitUnit > 0 && oldProfitUnit > 0 ? ((oldProfitUnit / newProfitUnit) - 1) * 100 : Infinity;
    const requiredOrders = Number.isFinite(requiredLiftPct)
      ? Math.ceil(baselineOrders * (1 + requiredLiftPct / 100))
      : 0;

    const status: 'safe' | 'caution' | 'danger' =
      newProfitUnit <= 0 ? 'danger' : requiredLiftPct <= 45 ? 'safe' : 'caution';

    const quickBenchmarks = [10, 15, 20, 25].map((pct) => {
      const np = priceVnd * (1 - pct / 100) - cogsVnd;
      const lift = np > 0 && oldProfitUnit > 0 ? ((oldProfitUnit / np) - 1) * 100 : Infinity;
      return { pct, newProfit: np, lift };
    });

    return {
      promoLabel,
      oldProfitUnit,
      oldMarginPct,
      effectivePrice,
      newProfitUnit,
      newMarginPct,
      requiredLiftPct,
      requiredOrders,
      status,
      quickBenchmarks,
    };
  }, [priceVnd, cogsVnd, promoMode, discountPct, fixedVoucherVnd, freeshipCostVnd, baselineOrders]);

  return (
    <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Calculator className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            {t('Máy Tính Điểm Hòa Vốn Khuyến Mãi & Flash Sale (Chống Bán Nhiều Mà Lỗ)', 'Promo & Flash Sale Profit Break-Even Simulator')}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t(
              'Kiểm tra trước khi tung mã giảm giá: hệ thống tính chính xác cần tăng thêm bao nhiêu % sản lượng đơn hàng để tổng lợi nhuận không bị sụt giảm.',
              'Check before publishing any voucher: calculates exact unit volume lift required so total net profit does not shrink.'
            )}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
        <div className="md:col-span-4 space-y-1">
          <label className="font-semibold text-slate-600 dark:text-slate-300">Sản phẩm kiểm tra</label>
          <select
            value={selectedId}
            onChange={(e) => handleSelectProduct(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] px-3 py-2 font-semibold"
          >
            {products.map((p) => (
              <option key={p.id} value={String(p.id)}>
                {p.name_vi || p.name} ({fmtVnd(Number(p.price_vnd || p.price || 0))})
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2 space-y-1">
          <label className="font-semibold text-slate-600 dark:text-slate-300">Giá gốc (đ)</label>
          <input
            type="number"
            step={5000}
            value={priceVnd}
            onChange={(e) => setPriceVnd(Math.max(0, Number(e.target.value) || 0))}
            className="w-full rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] px-2.5 py-2 font-mono font-bold tabular-nums"
          />
        </div>
        <div className="md:col-span-2 space-y-1">
          <label className="font-semibold text-slate-600 dark:text-slate-300">Giá vốn + đóng gói</label>
          <input
            type="number"
            step={5000}
            value={cogsVnd}
            onChange={(e) => setCogsVnd(Math.max(0, Number(e.target.value) || 0))}
            className="w-full rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] px-2.5 py-2 font-mono font-bold tabular-nums"
          />
        </div>
        <div className="md:col-span-2 space-y-1">
          <label className="font-semibold text-slate-600 dark:text-slate-300">Kiểu ưu đãi</label>
          <select
            value={promoMode}
            onChange={(e) => setPromoMode(e.target.value as PromoMode)}
            className="w-full rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] px-2.5 py-2 font-semibold"
          >
            <option value="percent">Giảm theo %</option>
            <option value="fixed">Trừ tiền mặt</option>
            <option value="freeship">Tặng Freeship</option>
            <option value="b2g1">Mua 2 Tặng 1</option>
          </select>
        </div>
        <div className="md:col-span-2 space-y-1">
          <label className="font-semibold text-slate-600 dark:text-slate-300">
            {promoMode === 'percent'
              ? 'Mức giảm (%)'
              : promoMode === 'fixed'
              ? 'Số tiền giảm (đ)'
              : promoMode === 'freeship'
              ? 'Phí ship trợ giá (đ)'
              : 'Đơn gốc/tháng'}
          </label>
          {promoMode === 'percent' ? (
            <input
              type="number"
              min={1}
              max={60}
              value={discountPct}
              onChange={(e) => setDiscountPct(Math.max(1, Math.min(60, Number(e.target.value) || 10)))}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] px-2.5 py-2 font-mono font-bold tabular-nums"
            />
          ) : promoMode === 'fixed' ? (
            <input
              type="number"
              step={5000}
              value={fixedVoucherVnd}
              onChange={(e) => setFixedVoucherVnd(Math.max(0, Number(e.target.value) || 0))}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] px-2.5 py-2 font-mono font-bold tabular-nums"
            />
          ) : promoMode === 'freeship' ? (
            <input
              type="number"
              step={2000}
              value={freeshipCostVnd}
              onChange={(e) => setFreeshipCostVnd(Math.max(0, Number(e.target.value) || 0))}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] px-2.5 py-2 font-mono font-bold tabular-nums"
            />
          ) : (
            <input
              type="number"
              min={10}
              value={baselineOrders}
              onChange={(e) => setBaselineOrders(Math.max(1, Number(e.target.value) || 100))}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] px-2.5 py-2 font-mono font-bold tabular-nums"
            />
          )}
        </div>
      </div>

      {/* Results KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="rounded-xl bg-slate-50 dark:bg-[#0E1512] border border-slate-200 dark:border-[#24382F] p-3.5">
          <div className="text-[11px] text-slate-500">Lãi gộp gốc / đơn</div>
          <div className="text-base font-mono font-extrabold tabular-nums text-slate-900 dark:text-white mt-0.5">
            {fmtVnd(sim.oldProfitUnit)}
          </div>
          <div className="text-[11px] text-slate-500">Biên gốc: {sim.oldMarginPct.toFixed(1)}%</div>
        </div>
        <div className="rounded-xl bg-slate-50 dark:bg-[#0E1512] border border-slate-200 dark:border-[#24382F] p-3.5">
          <div className="text-[11px] text-slate-500">Lãi sau {sim.promoLabel}</div>
          <div
            className={`text-base font-mono font-extrabold tabular-nums mt-0.5 ${
              sim.newProfitUnit > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {fmtVnd(sim.newProfitUnit)}
          </div>
          <div className="text-[11px] text-slate-500">Biên mới: {sim.newMarginPct.toFixed(1)}%</div>
        </div>
        <div className="rounded-xl bg-slate-50 dark:bg-[#0E1512] border border-slate-200 dark:border-[#24382F] p-3.5">
          <div className="text-[11px] text-slate-500">Cần tăng sản lượng để hòa lãi</div>
          <div className="text-base font-mono font-extrabold tabular-nums text-[#00552B] dark:text-[#C6A667] mt-0.5">
            {Number.isFinite(sim.requiredLiftPct) ? `+${sim.requiredLiftPct.toFixed(0)}% đơn` : 'Không thể hòa vốn'}
          </div>
          <div className="text-[11px] text-slate-500">
            {Number.isFinite(sim.requiredLiftPct) ? `${baselineOrders} → ${sim.requiredOrders} đơn/tháng` : 'Lỗ trên mỗi đơn bán'}
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 dark:bg-[#0E1512] border border-slate-200 dark:border-[#24382F] p-3.5 flex flex-col justify-center">
          <div
            className={`flex items-start gap-1.5 font-bold leading-snug ${
              sim.status === 'safe'
                ? 'text-emerald-700 dark:text-emerald-400'
                : sim.status === 'caution'
                ? 'text-amber-700 dark:text-amber-300'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {sim.status === 'safe' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : sim.status === 'caution' ? (
              <TrendingUp className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>
              {sim.status === 'safe'
                ? 'Khả thi cao — biên lợi nhuận đủ an toàn để chạy voucher.'
                : sim.status === 'caution'
                ? 'Cần áp điều kiện đơn tối thiểu (Combo 2–3 túi) để bù biên.'
                : 'Cảnh báo lỗ — giảm mức chiết khấu hoặc đổi sang quà tặng kèm!'}
            </span>
          </div>
        </div>
      </div>

      {/* Quick 4-tier % comparison strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px] font-mono tabular-nums">
        {sim.quickBenchmarks.map((b) => (
          <div
            key={b.pct}
            className="rounded-lg border border-slate-200 dark:border-[#24382F] px-3 py-2 flex items-center justify-between bg-slate-50/60 dark:bg-[#0E1512]"
          >
            <span className="font-bold">Giảm -{b.pct}%:</span>
            <span className={b.lift > 70 ? 'text-rose-600 dark:text-rose-400 font-bold' : 'text-[#00552B] dark:text-[#C6A667] font-bold'}>
              {Number.isFinite(b.lift) ? `cần +${b.lift.toFixed(0)}% đơn` : 'Lỗ'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
