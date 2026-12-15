import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  BookOpenCheck,
  GitBranch,
  Layers,
  Plus,
  Scale,
  ShoppingBag,
  ShoppingCart,
  Stamp,
  Truck,
} from 'lucide-react';
import type {
  ErpRfqRecord,
  ErpSalesOrder,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import {
  resolvePurchaseOrderGraph,
  resolveSalesOrderGraph,
} from './erpOrderLinkResolver';
import type { ErpDetailTarget } from './ErpRecordDetailDrawer';

interface ErpOrderTraceabilityPanelProps {
  mode: 'so' | 'po';
  salesOrder?: ErpSalesOrder;
  purchaseOrder?: ErpRfqRecord;
  state: ErpSuiteState;
  busy: boolean;
  onSelectTarget: (next: ErpDetailTarget) => void;
  onNavigateModule: (sub: ErpSubModuleId) => void;
  onCreateLinkedPoFromSo?: (so: ErpSalesOrder) => void;
  onCreateLinkedSoFromPo?: (po: ErpRfqRecord) => void;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

export const ErpOrderTraceabilityPanel: React.FC<ErpOrderTraceabilityPanelProps> = ({
  mode,
  salesOrder,
  purchaseOrder,
  state,
  busy,
  onSelectTarget,
  onNavigateModule,
  onCreateLinkedPoFromSo,
  onCreateLinkedSoFromPo,
}) => {
  const graph =
    mode === 'so' && salesOrder
      ? resolveSalesOrderGraph(state, salesOrder)
      : mode === 'po' && purchaseOrder
        ? resolvePurchaseOrderGraph(state, purchaseOrder)
        : null;

  if (!graph) return null;

  const totalDocs =
    graph.purchaseOrders.length +
    graph.salesOrders.length +
    graph.transfers.length +
    graph.debts.length +
    graph.journals.length +
    graph.cashTransactions.length +
    graph.approvals.length;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-3 dark:border-slate-800 dark:bg-slate-950/60">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-slate-700 dark:text-slate-300 shrink-0" />
          <div>
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              Chuỗi Chứng từ Phát sinh & Liên kết 4 chiều (Mua · Bán · Kho · Kế toán)
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {totalDocs} chứng từ liên thông · Bấm vào bất kỳ phiếu nào để mở chi tiết và quay lại (Link Back)
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {mode === 'so' && salesOrder && onCreateLinkedPoFromSo && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onCreateLinkedPoFromSo(salesOrder)}
              className="inline-flex h-7.5 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-45 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Plus className="h-3 w-3" />
              Tạo PO mua bù liên kết
            </button>
          )}
          {mode === 'po' && purchaseOrder && onCreateLinkedSoFromPo && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onCreateLinkedSoFromPo(purchaseOrder)}
              className="inline-flex h-7.5 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-45 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Plus className="h-3 w-3" />
              Tạo SO bán từ PO này
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {/* Pillar 1: Mua hàng & Bán hàng */}
        <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>1. Mua hàng (PO) ↔ Bán hàng (SO)</span>
            <span className="font-mono-num tabular-nums">
              {graph.purchaseOrders.length} PO · {graph.salesOrders.length} SO
            </span>
          </div>

          <div className="space-y-1.5">
            {graph.salesOrders.map((s) => {
              const isCurrent = mode === 'so' && salesOrder?.id === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectTarget({ type: 'so', id: s.id })}
                  className={`flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                    isCurrent
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                      : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <ShoppingCart className="h-3.5 w-3.5 shrink-0 opacity-80" />
                    <span className="font-mono-num font-bold shrink-0">{s.code}</span>
                    <span className="truncate opacity-80">{s.customerName}</span>
                  </span>
                  <span className="font-mono-num text-[11px] font-semibold tabular-nums shrink-0">
                    {fmtVnd(s.totalVnd)}
                  </span>
                </button>
              );
            })}

            {graph.purchaseOrders.map((p) => {
              const isCurrent = mode === 'po' && purchaseOrder?.id === p.id;
              const poVal = p.totalVnd || p.poQty * p.poUnitPriceVnd;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectTarget({ type: 'rfq', id: p.id })}
                  className={`flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                    isCurrent
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                      : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <ShoppingBag className="h-3.5 w-3.5 shrink-0 opacity-80" />
                    <span className="font-mono-num font-bold shrink-0">{p.code}</span>
                    <span className="truncate opacity-80">
                      {p.vendorName || p.itemName}
                    </span>
                  </span>
                  <span className="font-mono-num text-[11px] font-semibold tabular-nums shrink-0">
                    {fmtVnd(poVal)}
                  </span>
                </button>
              );
            })}

            {mode === 'so' && graph.purchaseOrders.length === 0 && (
              <div className="text-[11px] text-slate-400">
                Chưa có Đơn Mua (PO) liên kết riêng. Bấm &quot;Tạo PO mua bù liên kết&quot; để gắn luồng Mua ↔ Bán.
              </div>
            )}
            {mode === 'po' && graph.salesOrders.length === 0 && (
              <div className="text-[11px] text-slate-400">
                Đơn Mua nhập kho chung (chưa gắn Đơn Bán SO). Có thể tạo SO bán thẳng từ PO này.
              </div>
            )}
          </div>
        </div>

        {/* Pillar 2: Kho vận (Phiếu Nhập/Xuất WMS & Thẻ kho) */}
        <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>2. Kho vận (WMS & Thẻ kho XNT)</span>
            <span className="font-mono-num tabular-nums">
              {graph.transfers.length} phiếu · {graph.stockMoves.length} thẻ kho
            </span>
          </div>

          <div className="space-y-1.5">
            {graph.transfers.length === 0 ? (
              <div className="text-[11px] text-slate-400">
                Chưa phát sinh phiếu kho. Xác nhận đơn hàng để hệ thống tự đẩy phiếu sang WMS.
              </div>
            ) : (
              graph.transfers.map((tr) => (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => onSelectTarget({ type: 'transfer', id: tr.id })}
                  className="flex w-full items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-left text-xs text-slate-800 hover:bg-slate-100 cursor-pointer dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    {tr.direction === 'inbound_po' ? (
                      <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <ArrowUpRight className="h-3.5 w-3.5 text-sky-600 shrink-0" />
                    )}
                    <span className="font-mono-num font-bold shrink-0">{tr.code}</span>
                    <span className="truncate text-slate-500 dark:text-slate-400">
                      {tr.warehouseName}
                    </span>
                  </span>
                  <span
                    className={`text-[11px] font-semibold shrink-0 ${
                      tr.status === 'done'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {tr.status === 'done' ? 'Đã ghi thẻ kho' : 'Chờ thủ kho'}
                  </span>
                </button>
              ))
            )}
            {graph.stockMoves.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigateModule('warehouse_wms')}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
              >
                <Layers className="h-3 w-3" />
                Xem {graph.stockMoves.length} dòng biến động Thẻ kho XNT →
              </button>
            )}
          </div>
        </div>

        {/* Pillar 3: Công nợ AR 131 / AP 331 & Sổ quỹ Thu/Chi */}
        <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>3. Công nợ (131 / 331) & Phiếu Thu-Chi</span>
            <span className="font-mono-num tabular-nums">
              {graph.debts.length} nợ · {graph.cashTransactions.length} quỹ
            </span>
          </div>

          <div className="space-y-1.5">
            {graph.debts.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => onSelectTarget({ type: 'debt', id: d.id })}
                className="flex w-full items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-left text-xs text-slate-800 hover:bg-slate-100 cursor-pointer dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <Scale className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                  <span className="font-mono-num font-bold shrink-0">{d.code}</span>
                  <span className="truncate text-slate-500">TK {d.accountCode}</span>
                </span>
                <span
                  className={`font-mono-num text-[11px] font-semibold tabular-nums shrink-0 ${
                    d.remainingAmountVnd <= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {d.remainingAmountVnd <= 0 ? 'Đã tất toán' : `Còn ${fmtVnd(d.remainingAmountVnd)}`}
                </span>
              </button>
            ))}

            {graph.cashTransactions.map((tx) => (
              <button
                key={tx.id}
                type="button"
                onClick={() => onSelectTarget({ type: 'cash', id: tx.id })}
                className="flex w-full items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-left text-xs text-slate-800 hover:bg-slate-100 cursor-pointer dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <Banknote className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <span className="font-mono-num font-bold shrink-0">{tx.code}</span>
                  <span className="truncate text-slate-500">{tx.vaultName}</span>
                </span>
                <span
                  className={`font-mono-num text-[11px] font-semibold tabular-nums shrink-0 ${
                    tx.direction === 'in'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {tx.direction === 'in' ? '+' : '-'}
                  {fmtVnd(tx.amountVnd)}
                </span>
              </button>
            ))}

            {graph.debts.length === 0 && graph.cashTransactions.length === 0 && (
              <div className="text-[11px] text-slate-400">
                Chưa phát sinh phiếu công nợ / thu chi quỹ cho chứng từ này.
              </div>
            )}
          </div>
        </div>

        {/* Pillar 4: Bút toán Sổ cái GL & Phê duyệt */}
        <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>4. Bút toán Kế toán (GL) & Phê duyệt</span>
            <span className="font-mono-num tabular-nums">
              {graph.journals.length} GL · {graph.approvals.length} duyệt
            </span>
          </div>

          <div className="space-y-1.5">
            {graph.journals.slice(0, 6).map((je) => (
              <button
                key={je.id}
                type="button"
                onClick={() => onSelectTarget({ type: 'journal', id: je.id })}
                className="flex w-full items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-left text-xs text-slate-800 hover:bg-slate-100 cursor-pointer dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <BookOpenCheck className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                  <span className="font-mono-num font-bold shrink-0">{je.code}</span>
                  <span className="truncate text-slate-500">{je.description}</span>
                </span>
                <span className="font-mono-num text-[11px] font-semibold tabular-nums shrink-0">
                  {fmtVnd(je.totalVnd)}
                </span>
              </button>
            ))}

            {graph.approvals.map((apr) => (
              <button
                key={apr.id}
                type="button"
                onClick={() => onSelectTarget({ type: 'approval', id: apr.id })}
                className="flex w-full items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-left text-xs text-slate-800 hover:bg-slate-100 cursor-pointer dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <Stamp className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                  <span className="font-mono-num font-bold shrink-0">{apr.code}</span>
                  <span className="truncate text-slate-500">{apr.title}</span>
                </span>
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                  {apr.status === 'approved' ? 'Đã duyệt' : apr.status === 'rejected' ? 'Từ chối' : 'Chờ duyệt'}
                </span>
              </button>
            ))}

            {graph.journals.length === 0 && graph.approvals.length === 0 && (
              <div className="text-[11px] text-slate-400">
                Bút toán Nợ/Có sẽ tự động sinh khi xác nhận đơn, xuất/nhập kho hoặc thu/chi tiền.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer quick jump bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Truck className="h-3 w-3" />
          Liên thông dữ liệu thời gian thực giữa Mua · Bán · Kho WMS · Kế toán TT200
        </span>
        <button
          type="button"
          onClick={() => onNavigateModule('accounting_gl')}
          className="font-medium text-slate-700 underline decoration-slate-300 hover:text-slate-950 cursor-pointer dark:text-slate-300 dark:hover:text-white"
        >
          Mở Sổ cái Tổng hợp →
        </button>
      </div>
    </div>
  );
};
