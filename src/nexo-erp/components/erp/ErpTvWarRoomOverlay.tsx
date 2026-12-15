import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Maximize2,
  Package,
  RefreshCw,
  ShoppingCart,
  Tv,
  Wallet,
  X,
} from 'lucide-react';
import type { ErpSuiteState } from '../../types/erpTypes';

interface ErpTvWarRoomOverlayProps {
  open: boolean;
  onClose: () => void;
  state: ErpSuiteState | null;
  onRefreshState?: () => void;
}

function fmtVnd(n: number): string {
  return `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;
}

export const ErpTvWarRoomOverlay: React.FC<ErpTvWarRoomOverlayProps> = ({
  open,
  onClose,
  state,
  onRefreshState,
}) => {
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    if (!open) return;
    const t = window.setInterval(() => setClock(new Date()), 1000);
    const autoRefresh = window.setInterval(() => {
      onRefreshState?.();
    }, 30_000);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearInterval(t);
      window.clearInterval(autoRefresh);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, onRefreshState]);

  const metrics = useMemo(() => {
    const salesOrders = (state?.salesOrders || []).filter((o) => o.status !== 'cancelled');
    const totalRevenue = salesOrders.reduce((s, o) => s + Number(o.totalVnd || 0), 0);
    const cashTotal = (state?.cashVaults || []).reduce((s, v) => s + Number(v.currentBalanceVnd || 0), 0);
    const arOpen = (state?.debtEntries || [])
      .filter((d) => d.type === 'receivable' && d.remainingAmountVnd > 0)
      .reduce((s, d) => s + Number(d.remainingAmountVnd || 0), 0);
    const stockValue = (state?.stockLots || []).reduce(
      (s, l) => s + Math.max(0, l.qtyOnHand) * Number(l.unitCostVnd || 0),
      0
    );
    const lowStockLots = (state?.stockLots || [])
      .filter((l) => l.qtyOnHand <= Math.max(5, l.minStockQty || 10))
      .sort((a, b) => a.qtyOnHand - b.qtyOnHand)
      .slice(0, 6);
    const latestOrders = salesOrders.slice(0, 6);
    const activeWarehouses = (state?.warehouses || []).filter((w) => w.active !== false).length;
    const vatInCount = (state?.purchaseVatInvoices || []).length;
    const vatOutCount = (state?.vatInvoices || []).filter((v) => v.status === 'issued').length;
    return {
      totalRevenue,
      orderCount: salesOrders.length,
      cashTotal,
      arOpen,
      stockValue,
      lowStockLots,
      latestOrders,
      activeWarehouses,
      vatInCount,
      vatOutCount,
    };
  }, [state]);

  if (!open) return null;

  const toggleBrowserFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen?.();
    }
  };

  return (
    <div className="fixed inset-0 z-[130] flex flex-col bg-slate-950 text-slate-100 overflow-y-auto">
      {/* Top War Room Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-6 py-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
            <Tv className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-bold tracking-widest uppercase text-amber-400">
              ROAR COFFEE® · EXECUTIVE TV WAR ROOM
            </div>
            <div className="text-sm font-semibold text-white">
              Trung tâm Giám sát Điều hành Trực tiếp (Tự động làm mới 30s)
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right tabular-nums">
            <div className="text-lg font-extrabold text-white">
              {clock.toLocaleTimeString('vi-VN', { hour12: false })}
            </div>
            <div className="text-[11px] text-slate-400">
              {clock.toLocaleDateString('vi-VN', {
                weekday: 'long',
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
              })}
            </div>
          </div>
          {onRefreshState && (
            <button
              type="button"
              onClick={onRefreshState}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Làm mới</span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleBrowserFullscreen}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span>Toàn màn hình</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            <X className="h-4 w-4" />
            <span>Thoát</span>
          </button>
        </div>
      </div>

      {/* Main 16:9 Grid */}
      <div className="flex-1 p-6 space-y-5">
        {/* 4 Headline KPIs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
              <span>Tổng Doanh Thu Đơn Hàng</span>
              <ShoppingCart className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 text-2xl font-black text-emerald-400 tabular-nums">
              {fmtVnd(metrics.totalRevenue)}
            </div>
            <div className="mt-1 text-xs text-slate-400 tabular-nums">
              {metrics.orderCount} đơn bán hàng đang hiệu lực
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
              <span>Tổng Quỹ Tiền & Ngân Hàng</span>
              <Wallet className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 text-2xl font-black text-amber-400 tabular-nums">
              {fmtVnd(metrics.cashTotal)}
            </div>
            <div className="mt-1 text-xs text-slate-400 tabular-nums">
              Phải thu mở (AR): {fmtVnd(metrics.arOpen)}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
              <span>Giá Trị Tồn Kho Hiện Hành</span>
              <Package className="h-4 w-4 text-sky-400" />
            </div>
            <div className="mt-2 text-2xl font-black text-sky-400 tabular-nums">
              {fmtVnd(metrics.stockValue)}
            </div>
            <div className="mt-1 text-xs text-slate-400 tabular-nums">
              {(state?.productCatalog || []).length} SKU danh mục · {metrics.activeWarehouses} kho hoạt động
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
              <span>Chứng Từ Thuế GTGT</span>
              <Building2 className="h-4 w-4 text-indigo-400" />
            </div>
            <div className="mt-2 text-2xl font-black text-indigo-400 tabular-nums">
              {metrics.vatOutCount} Ra · {metrics.vatInCount} Vào
            </div>
            <div className="mt-1 text-xs text-slate-400">
              Đã đồng bộ chuẩn NĐ123 & Quyết toán 01/GTGT
            </div>
          </div>
        </div>

        {/* Lower Split: Live Orders + Low Stock Radar */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-300">
              Đơn Hàng Bán Mới Nhất
            </h3>
            <div className="mt-3 divide-y divide-slate-800">
              {metrics.latestOrders.map((ord) => (
                <div key={ord.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">
                      {ord.code} — {ord.customerName}
                    </div>
                    <div className="text-xs text-slate-400">
                      {(ord.createdAt || ord.dueDate || '').slice(0, 10)} · Kênh: {ord.channel || 'B2B'}
                    </div>
                  </div>
                  <div className="text-right tabular-nums shrink-0">
                    <div className="font-extrabold text-emerald-400">{fmtVnd(ord.totalVnd)}</div>
                    <div className="text-[11px] uppercase text-slate-400">{ord.status}</div>
                  </div>
                </div>
              ))}
              {metrics.latestOrders.length === 0 && (
                <div className="py-8 text-center text-xs text-slate-500">
                  Chưa có đơn bán hàng mới trong kỳ.
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-rose-400">
              <AlertTriangle className="h-4 w-4" />
              <span>Radar Cảnh Báo Tồn Kho Thấp</span>
            </div>
            <div className="mt-3 divide-y divide-slate-800">
              {metrics.lowStockLots.map((lot) => (
                <div key={lot.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{lot.productName}</div>
                    <div className="text-xs text-slate-400">
                      {lot.sku} · {lot.warehouseName}
                    </div>
                  </div>
                  <div className="text-right tabular-nums shrink-0">
                    <div className="font-extrabold text-rose-400">
                      Còn {lot.qtyOnHand} {lot.unit}
                    </div>
                    <div className="text-[11px] text-slate-500">Min: {lot.minStockQty}</div>
                  </div>
                </div>
              ))}
              {metrics.lowStockLots.length === 0 && (
                <div className="py-8 text-center text-xs text-emerald-400">
                  Tất cả lô hàng đều đạt định mức tồn kho an toàn.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
