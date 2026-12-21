import React, { useMemo, useState } from 'react';
import * as XLSX from '../../../lib/spreadsheetService';
import {
  AlertTriangle,
  Download,
  ExternalLink,
  RefreshCw,
  Save,
} from 'lucide-react';
import type {
  ErpChannelPriceConfig,
  ErpPricingChannelKey,
  ErpSalesOrder,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import type { ErpDetailTarget } from './ErpRecordDetailDrawer';

interface ErpChannelPricingMarginTabProps {
  viewMode: 'channel_pricing' | 'margin_analytics';
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule?: (sub: ErpSubModuleId) => void;
  onOpenDetail?: (target: ErpDetailTarget) => void;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

export function computeClientChannelPrice(
  costVnd: number,
  listPriceVnd: number,
  cfg: Pick<ErpChannelPriceConfig, 'pricingMode' | 'ratePct'>
): number {
  const cost = Math.max(0, costVnd);
  const list = Math.max(0, listPriceVnd);
  const rate = Math.max(0, Math.min(95, cfg.ratePct || 0));
  if (cfg.pricingMode === 'markup_on_cost') {
    return Math.round((cost * (1 + rate / 100)) / 500) * 500;
  }
  if (cfg.pricingMode === 'target_margin') {
    const denom = Math.max(0.05, 1 - rate / 100);
    return Math.round((cost / denom) / 500) * 500;
  }
  return Math.round((list * (1 - rate / 100)) / 500) * 500;
}

const MODE_LABELS: Record<ErpChannelPriceConfig['pricingMode'], string> = {
  markup_on_cost: 'Markup trên giá vốn (+%)',
  target_margin: 'Biên lợi nhuận mục tiêu (%)',
  discount_from_list: 'Chiết khấu từ giá niêm yết (-%)',
};

const SO_CHANNEL_LABELS: Record<ErpSalesOrder['channel'], string> = {
  distributor_gt: 'Đại lý / Kênh GT',
  supermarket_mt: 'Siêu thị / Kênh MT',
  retail_store: 'Chuỗi Cửa hàng Bán lẻ',
  fnb_b2b: 'Khách sỉ F&B / Horeca',
};

export const ErpChannelPricingMarginTab: React.FC<ErpChannelPricingMarginTabProps> = ({
  viewMode,
  state,
  onStateChange,
  onNavigateModule,
  onOpenDetail,
}) => {
  const configs = state.channelPriceConfigs || [];
  const catalog = (state.productCatalog || []).filter((p) => p.active);
  const salesOrders = state.salesOrders || [];
  const stockLots = state.stockLots || [];

  const [drafts, setDrafts] = useState<
    Record<
      string,
      {
        pricingMode: ErpChannelPriceConfig['pricingMode'];
        ratePct: number;
        minMarginFloorPct: number;
        maxDiscountPct: number;
        defaultPaymentTerms: ErpChannelPriceConfig['defaultPaymentTerms'];
      }
    >
  >({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [marginSubView, setMarginSubView] = useState<'orders' | 'channels' | 'skus'>('orders');

  const getDraft = (cfg: ErpChannelPriceConfig) =>
    drafts[cfg.channel] || {
      pricingMode: cfg.pricingMode,
      ratePct: cfg.ratePct,
      minMarginFloorPct: cfg.minMarginFloorPct,
      maxDiscountPct: cfg.maxDiscountPct,
      defaultPaymentTerms: cfg.defaultPaymentTerms,
    };

  const setField = (
    cfg: ErpChannelPriceConfig,
    patch: Partial<{
      pricingMode: ErpChannelPriceConfig['pricingMode'];
      ratePct: number;
      minMarginFloorPct: number;
      maxDiscountPct: number;
      defaultPaymentTerms: ErpChannelPriceConfig['defaultPaymentTerms'];
    }>
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [cfg.channel]: { ...getDraft(cfg), ...patch },
    }));
  };

  const saveChannelConfig = async (cfg: ErpChannelPriceConfig) => {
    const d = getDraft(cfg);
    setBusyKey(`save_${cfg.channel}`);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/pricing/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: cfg.channel,
          label: cfg.label,
          customerSegment: cfg.customerSegment,
          ...d,
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Không lưu được cấu hình giá kênh.' });
        return;
      }
      if (data?.state) onStateChange(data.state);
      setNotice({ type: 'ok', text: `Đã lưu cấu hình tỷ lệ giá & biên sàn cho "${cfg.label}".` });
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
    } finally {
      setBusyKey(null);
    }
  };

  const syncToPricelists = async (channel: ErpPricingChannelKey, label: string) => {
    setBusyKey(`sync_${channel}`);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/pricing/sync-pricelists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel }),
      });
      const { data, errorText } = await safeReadApiJson<{
        state?: ErpSuiteState;
        syncedCount?: number;
        error?: string;
      }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Không đồng bộ được bảng giá.' });
        return;
      }
      if (data?.state) onStateChange(data.state);
      setNotice({
        type: 'ok',
        text: `Đã đồng bộ tự động ${data?.syncedCount || 0} mức giá của "${label}" sang Bảng giá Bán hàng.`,
      });
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
    } finally {
      setBusyKey(null);
    }
  };

  // Lookup unit cost per SKU from stockLots -> productCatalog
  const unitCostBySku = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of state.productCatalog || []) {
      map.set(p.sku.toUpperCase(), p.standardCostVnd);
    }
    for (const lot of stockLots) {
      if (lot.qtyOnHand > 0 && lot.unitCostVnd > 0) {
        map.set(lot.sku.toUpperCase(), lot.unitCostVnd);
      }
    }
    return map;
  }, [state.productCatalog, stockLots]);

  // Margin analytics computed from active (non-cancelled) Sales Orders
  const marginData = useMemo(() => {
    const activeSos = salesOrders.filter((s) => s.status !== 'cancelled');
    const orderRows = activeSos.map((so) => {
      const netRev = Math.max(0, so.subtotalVnd - so.discountVnd);
      let estCogs = 0;
      for (const l of so.lines) {
        const unitCost = unitCostBySku.get(l.sku.toUpperCase()) || Math.round(l.unitPriceVnd * 0.65);
        estCogs += (l.qty + (l.bonusQty || 0)) * unitCost;
      }
      const grossProfit = netRev - estCogs;
      const grossMarginPct = netRev > 0 ? (grossProfit / netRev) * 100 : 0;
      const cfg = configs.find((c) => c.channel === so.channel);
      const floorPct = cfg?.minMarginFloorPct ?? 18;
      return {
        so,
        netRev,
        estCogs,
        grossProfit,
        grossMarginPct,
        floorPct,
        belowFloor: grossMarginPct < floorPct,
      };
    });

    const channelMap = new Map<
      string,
      { channel: ErpSalesOrder['channel']; label: string; orders: number; netRev: number; cogs: number; floorPct: number }
    >();
    const skuMap = new Map<
      string,
      { sku: string; productName: string; unit: string; qtySold: number; bonusQty: number; netRev: number; cogs: number }
    >();

    for (const r of orderRows) {
      const chCur = channelMap.get(r.so.channel) || {
        channel: r.so.channel,
        label: SO_CHANNEL_LABELS[r.so.channel] || r.so.channel,
        orders: 0,
        netRev: 0,
        cogs: 0,
        floorPct: r.floorPct,
      };
      chCur.orders += 1;
      chCur.netRev += r.netRev;
      chCur.cogs += r.estCogs;
      channelMap.set(r.so.channel, chCur);

      for (const l of r.so.lines) {
        const k = l.sku.toUpperCase();
        const unitCost = unitCostBySku.get(k) || Math.round(l.unitPriceVnd * 0.65);
        const cur = skuMap.get(k) || {
          sku: l.sku,
          productName: l.productName,
          unit: l.unit,
          qtySold: 0,
          bonusQty: 0,
          netRev: 0,
          cogs: 0,
        };
        cur.qtySold += l.qty;
        cur.bonusQty += l.bonusQty || 0;
        cur.netRev += l.lineTotalVnd;
        cur.cogs += (l.qty + (l.bonusQty || 0)) * unitCost;
        skuMap.set(k, cur);
      }
    }

    const totalNetRev = orderRows.reduce((s, r) => s + r.netRev, 0);
    const totalCogs = orderRows.reduce((s, r) => s + r.estCogs, 0);
    const totalGrossProfit = totalNetRev - totalCogs;
    const avgMarginPct = totalNetRev > 0 ? (totalGrossProfit / totalNetRev) * 100 : 0;
    const belowFloorCount = orderRows.filter((r) => r.belowFloor).length;

    return {
      orderRows,
      channelRows: Array.from(channelMap.values()),
      skuRows: Array.from(skuMap.values()).sort((a, b) => b.netRev - a.netRev),
      totalNetRev,
      totalCogs,
      totalGrossProfit,
      avgMarginPct,
      belowFloorCount,
    };
  }, [salesOrders, unitCostBySku, configs]);

  const exportMarginExcel = () => {
    const wb = XLSX.utils.book_new();
    const wsOrders = XLSX.utils.json_to_sheet(
      marginData.orderRows.map((r) => ({
        'Mã SO': r.so.code,
        'Khách hàng': r.so.customerName,
        'Kênh bán': SO_CHANNEL_LABELS[r.so.channel] || r.so.channel,
        'Doanh thu thuần (VNĐ)': r.netRev,
        'Chiết khấu (VNĐ)': r.so.discountVnd,
        'Giá vốn ước tính (VNĐ)': r.estCogs,
        'Lợi nhuận gộp (VNĐ)': r.grossProfit,
        'Biên LN gộp (%)': Number(r.grossMarginPct.toFixed(1)),
        'Biên sàn kênh (%)': r.floorPct,
        'Đánh giá': r.belowFloor ? 'Dưới biên sàn' : 'Đạt chuẩn',
      }))
    );
    XLSX.utils.book_append_sheet(wb, wsOrders, 'BienLoiNhuan_DonHang');
    const wsSkus = XLSX.utils.json_to_sheet(
      marginData.skuRows.map((s) => {
        const gp = s.netRev - s.cogs;
        const pct = s.netRev > 0 ? (gp / s.netRev) * 100 : 0;
        return {
          'Mã SKU': s.sku,
          'Tên sản phẩm': s.productName,
          'SL Bán': s.qtySold,
          'SL Tặng KM': s.bonusQty,
          'Doanh thu thuần (VNĐ)': s.netRev,
          'Giá vốn (VNĐ)': s.cogs,
          'Lợi nhuận gộp (VNĐ)': gp,
          'Biên LN gộp (%)': Number(pct.toFixed(1)),
        };
      })
    );
    XLSX.utils.book_append_sheet(wb, wsSkus, 'BienLoiNhuan_SKU');
    XLSX.writeFile(wb, `ROAR_Coffee_BienLoiNhuan_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  if (viewMode === 'margin_analytics') {
    return (
      <div className="space-y-4">
        {/* Top KPI Strip */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500 dark:text-slate-400">Doanh thu thuần (Chưa VAT)</div>
            <div className="mt-1 font-mono-num text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {fmtVnd(marginData.totalNetRev)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500 dark:text-slate-400">Tổng Giá vốn (COGS + Hàng KM)</div>
            <div className="mt-1 font-mono-num text-xl font-semibold tabular-nums text-slate-700 dark:text-slate-300">
              {fmtVnd(marginData.totalCogs)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500 dark:text-slate-400">Lợi nhuận gộp thực tế</div>
            <div className="mt-1 font-mono-num text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {fmtVnd(marginData.totalGrossProfit)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500 dark:text-slate-400">Biên LN gộp bình quân</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono-num text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                {marginData.avgMarginPct.toFixed(1)}%
              </span>
              {marginData.belowFloorCount > 0 && (
                <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                  · {marginData.belowFloorCount} đơn dưới sàn
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                { id: 'orders', label: `Theo Đơn hàng (${marginData.orderRows.length})` },
                { id: 'channels', label: `Theo Kênh bán (${marginData.channelRows.length})` },
                { id: 'skus', label: `Theo Sản phẩm (${marginData.skuRows.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setMarginSubView(t.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  marginSubView === t.id
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={exportMarginExcel}
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            Xuất Excel Biên LN
          </button>
        </div>

        {/* Margin Tables */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          {marginSubView === 'orders' && (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                  <th className="px-3.5 py-2.5 font-medium">Mã SO & Khách hàng</th>
                  <th className="px-3 py-2.5 font-medium">Kênh bán</th>
                  <th className="px-3 py-2.5 text-right font-medium">Doanh thu thuần</th>
                  <th className="px-3 py-2.5 text-right font-medium">Giá vốn (COGS)</th>
                  <th className="px-3 py-2.5 text-right font-medium">Lợi nhuận gộp</th>
                  <th className="px-3 py-2.5 text-right font-medium">Biên thực / Sàn</th>
                  <th className="px-3 py-2.5 text-right font-medium">Liên kết chéo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {marginData.orderRows.map((r) => (
                  <tr key={r.so.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="px-3.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => onOpenDetail?.({ type: 'so', id: r.so.id })}
                        className="font-mono-num font-semibold text-sky-700 underline decoration-sky-300 hover:text-sky-900 cursor-pointer dark:text-sky-400"
                      >
                        {r.so.code}
                      </button>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{r.so.customerName}</div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">
                      {SO_CHANNEL_LABELS[r.so.channel] || r.so.channel}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">{fmtVnd(r.netRev)}</td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums text-slate-600 dark:text-slate-400">
                      {fmtVnd(r.estCogs)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {fmtVnd(r.grossProfit)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">
                      <span
                        className={`font-semibold ${
                          r.belowFloor
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {r.grossMarginPct.toFixed(1)}%
                      </span>
                      <span className="ml-1 text-[11px] text-slate-400">/ {r.floorPct}%</span>
                      {r.belowFloor && (
                        <div className="text-[10px] font-medium text-rose-600 dark:text-rose-400">
                          Dưới biên sàn
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[11px]">
                      <div className="inline-flex items-center gap-2">
                        {r.so.warehouseTransferCode && (
                          <button
                            type="button"
                            onClick={() => {
                              const tr = (state.warehouseTransfers || []).find(
                                (t) => t.code === r.so.warehouseTransferCode
                              );
                              if (tr) onOpenDetail?.({ type: 'transfer', id: tr.id });
                              else onNavigateModule?.('warehouse_wms');
                            }}
                            className="font-mono-num text-slate-600 underline hover:text-slate-900 cursor-pointer dark:text-slate-300"
                          >
                            {r.so.warehouseTransferCode}
                          </button>
                        )}
                        {r.so.arCode && (
                          <button
                            type="button"
                            onClick={() => onNavigateModule?.('accounting_gl')}
                            className="font-mono-num text-amber-700 underline hover:text-amber-900 cursor-pointer dark:text-amber-400"
                          >
                            {r.so.arCode}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {marginSubView === 'channels' && (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                  <th className="px-3.5 py-2.5 font-medium">Kênh phân phối</th>
                  <th className="px-3 py-2.5 text-right font-medium">Số đơn SO</th>
                  <th className="px-3 py-2.5 text-right font-medium">Doanh thu thuần</th>
                  <th className="px-3 py-2.5 text-right font-medium">Giá vốn COGS</th>
                  <th className="px-3 py-2.5 text-right font-medium">Lợi nhuận gộp</th>
                  <th className="px-3 py-2.5 text-right font-medium">Biên thực / Sàn kênh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {marginData.channelRows.map((ch) => {
                  const gp = ch.netRev - ch.cogs;
                  const pct = ch.netRev > 0 ? (gp / ch.netRev) * 100 : 0;
                  return (
                    <tr key={ch.channel}>
                      <td className="px-3.5 py-3 font-semibold text-slate-900 dark:text-slate-100">{ch.label}</td>
                      <td className="px-3 py-3 text-right font-mono-num tabular-nums">{ch.orders}</td>
                      <td className="px-3 py-3 text-right font-mono-num tabular-nums">{fmtVnd(ch.netRev)}</td>
                      <td className="px-3 py-3 text-right font-mono-num tabular-nums text-slate-500">
                        {fmtVnd(ch.cogs)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-num font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {fmtVnd(gp)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-num tabular-nums">
                        <span
                          className={`font-semibold ${
                            pct < ch.floorPct
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {pct.toFixed(1)}%
                        </span>
                        <span className="ml-1 text-[11px] text-slate-400">/ Sàn {ch.floorPct}%</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {marginSubView === 'skus' && (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                  <th className="px-3.5 py-2.5 font-medium">SKU & Sản phẩm</th>
                  <th className="px-3 py-2.5 text-right font-medium">SL Bán (+ KM)</th>
                  <th className="px-3 py-2.5 text-right font-medium">Doanh thu thuần</th>
                  <th className="px-3 py-2.5 text-right font-medium">Giá vốn (gồm KM)</th>
                  <th className="px-3 py-2.5 text-right font-medium">Lợi nhuận gộp</th>
                  <th className="px-3 py-2.5 text-right font-medium">Biên LN gộp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {marginData.skuRows.map((s) => {
                  const gp = s.netRev - s.cogs;
                  const pct = s.netRev > 0 ? (gp / s.netRev) * 100 : 0;
                  return (
                    <tr key={s.sku}>
                      <td className="px-3.5 py-2.5">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{s.productName}</div>
                        <div className="font-mono-num text-[11px] text-slate-500">{s.sku}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">
                        {s.qtySold.toLocaleString('vi-VN')}
                        {s.bonusQty > 0 ? ` (+${s.bonusQty} KM)` : ''} {s.unit}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">{fmtVnd(s.netRev)}</td>
                      <td className="px-3 py-2.5 text-right font-mono-num tabular-nums text-slate-500">
                        {fmtVnd(s.cogs)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-num font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {fmtVnd(gp)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-num font-semibold tabular-nums">
                        <span
                          className={
                            pct >= 25
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : pct >= 15
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-rose-600 dark:text-rose-400'
                          }
                        >
                          {pct.toFixed(1)}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  }

  // CHANNEL PRICING & MARGIN MATRIX VIEW
  return (
    <div className="space-y-5">
      {notice && (
        <div
          className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs ${
            notice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="ml-3 text-[11px] underline cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      {/* Channel Rule Editor Table */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Thiết lập Công thức Giá, Tỷ lệ & Biên lợi nhuận Sàn theo Loại khách hàng / Kênh bán
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Chọn cách tính giá (Markup trên giá vốn, Biên LN mục tiêu, hoặc Chiết khấu giá niêm yết) rồi bấm Đồng bộ lên Bảng giá Bán hàng.
            </p>
          </div>
          {onNavigateModule && (
            <button
              type="button"
              onClick={() => onNavigateModule('warehouse_wms')}
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
            >
              Sửa giá vốn / niêm yết tại Danh mục SP <ExternalLink className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                <th className="px-3.5 py-2.5 font-medium">Kênh / Loại Khách hàng</th>
                <th className="px-3 py-2.5 font-medium">Công thức tính giá</th>
                <th className="px-3 py-2.5 text-right font-medium">Tỷ lệ (%)</th>
                <th className="px-3 py-2.5 text-right font-medium">Biên LN sàn (%)</th>
                <th className="px-3 py-2.5 text-right font-medium">CK tối đa (%)</th>
                <th className="px-3 py-2.5 font-medium">Hạn thanh toán</th>
                <th className="px-3.5 py-2.5 text-right font-medium">Lưu & Đồng bộ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {configs.map((cfg) => {
                const d = getDraft(cfg);
                return (
                  <tr key={cfg.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                    <td className="px-3.5 py-3">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{cfg.label}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{cfg.customerSegment}</div>
                    </td>
                    <td className="px-3 py-3">
                      <select
                        value={d.pricingMode}
                        onChange={(e) =>
                          setField(cfg, {
                            pricingMode: e.target.value as ErpChannelPriceConfig['pricingMode'],
                          })
                        }
                        className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      >
                        {(Object.keys(MODE_LABELS) as ErpChannelPriceConfig['pricingMode'][]).map((m) => (
                          <option key={m} value={m}>
                            {MODE_LABELS[m]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <input
                        type="number"
                        min={0}
                        max={90}
                        step={0.5}
                        value={d.ratePct}
                        onChange={(e) => setField(cfg, { ratePct: Number(e.target.value) })}
                        className="h-8 w-20 rounded-lg border border-slate-200 bg-white px-2 text-right font-mono-num text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </td>
                    <td className="px-3 py-3 text-right">
                      <input
                        type="number"
                        min={0}
                        max={80}
                        step={0.5}
                        value={d.minMarginFloorPct}
                        onChange={(e) => setField(cfg, { minMarginFloorPct: Number(e.target.value) })}
                        className="h-8 w-20 rounded-lg border border-slate-200 bg-white px-2 text-right font-mono-num text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </td>
                    <td className="px-3 py-3 text-right">
                      <input
                        type="number"
                        min={0}
                        max={60}
                        step={0.5}
                        value={d.maxDiscountPct}
                        onChange={(e) => setField(cfg, { maxDiscountPct: Number(e.target.value) })}
                        className="h-8 w-20 rounded-lg border border-slate-200 bg-white px-2 text-right font-mono-num text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </td>
                    <td className="px-3 py-3">
                      <select
                        value={d.defaultPaymentTerms}
                        onChange={(e) =>
                          setField(cfg, {
                            defaultPaymentTerms: e.target
                              .value as ErpChannelPriceConfig['defaultPaymentTerms'],
                          })
                        }
                        className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      >
                        <option value="immediate">Thanh toán ngay</option>
                        <option value="net_7">Net 7 ngày</option>
                        <option value="net_15">Net 15 ngày</option>
                        <option value="net_30">Net 30 ngày</option>
                      </select>
                    </td>
                    <td className="px-3.5 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyKey === `save_${cfg.channel}`}
                          onClick={() => saveChannelConfig(cfg)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-2.5 text-[11px] font-semibold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                        >
                          <Save className="h-3 w-3" />
                          Lưu
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `sync_${cfg.channel}`}
                          onClick={() => syncToPricelists(cfg.channel, cfg.label)}
                          title="Áp dụng tỷ lệ kênh này đồng bộ lên Bảng giá Bán hàng"
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Đồng bộ giá
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Pricing Matrix: Product x Channel */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Ma trận Giá bán & Biên lợi nhuận tức thời (Sản phẩm × Từng Kênh)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tự động tính giá bán, lãi gộp (VNĐ) và cảnh báo đỏ nếu biên lợi nhuận thấp hơn biên sàn đã cài đặt.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                <th className="px-3.5 py-2.5 font-medium">Sản phẩm / Giá vốn</th>
                {configs.map((c) => (
                  <th key={c.id} className="px-2.5 py-2.5 text-right font-medium whitespace-nowrap">
                    <div>{c.label.split('(')[0].trim()}</div>
                    <div className="font-mono-num text-[10px] font-normal text-slate-400">
                      Sàn {getDraft(c).minMarginFloorPct}%
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {catalog.map((prod) => (
                <tr key={prod.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/25">
                  <td className="px-3.5 py-2.5">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">{prod.name}</div>
                    <div className="font-mono-num text-[11px] text-slate-500">
                      {prod.sku} · Vốn {fmtVnd(prod.standardCostVnd)} · Niêm yết {fmtVnd(prod.baseListPriceVnd)}
                    </div>
                  </td>
                  {configs.map((cfg) => {
                    const d = getDraft(cfg);
                    const price = computeClientChannelPrice(prod.standardCostVnd, prod.baseListPriceVnd, d);
                    const gp = price - prod.standardCostVnd;
                    const marginPct = price > 0 ? (gp / price) * 100 : 0;
                    const below = marginPct < d.minMarginFloorPct;
                    return (
                      <td
                        key={cfg.id}
                        className={`px-2.5 py-2.5 text-right font-mono-num tabular-nums ${
                          below ? 'bg-rose-50/60 dark:bg-rose-950/25' : ''
                        }`}
                      >
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{fmtVnd(price)}</div>
                        <div
                          className={`text-[11px] ${
                            below
                              ? 'font-semibold text-rose-600 dark:text-rose-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {marginPct.toFixed(1)}%
                          {below && <AlertTriangle className="ml-1 inline h-3 w-3" />}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
