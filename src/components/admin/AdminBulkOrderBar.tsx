import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckSquare,
  Download,
  FileSpreadsheet,
  Layers,
  Loader2,
  Printer,
  Square,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { localizeOrderStatus, localizePaymentStatus, localizeVariantLabel } from '../../lib/i18nHelpers';
import { publishErpRealtimeLocalEvent } from '../../nexo-erp/utils/erpRealtimeClient';

export interface BulkOrderItem {
  id?: number;
  sku?: string;
  product_name_vi?: string;
  product_name_en?: string;
  variant_label?: string;
  quantity?: number;
  unit?: string;
  unit_price_vnd?: number;
  line_total_vnd?: number;
}

export interface BulkOrderRecord {
  id: number;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  shipping_address: string;
  payment_method: string;
  payment_status: string;
  order_status: string;
  total: number;
  tracking_code?: string;
  notes?: string;
  created_at?: string;
  require_invoice?: number | boolean;
  invoice_company_name?: string;
  invoice_tax_id?: string;
  items?: BulkOrderItem[];
}

interface AdminBulkOrderBarProps {
  filteredOrders: BulkOrderRecord[];
  selectedIds: Set<number>;
  onChangeSelectedIds: (next: Set<number>) => void;
  onReload: () => Promise<void> | void;
  apiFetch: (input: string, init?: RequestInit) => Promise<Response>;
  showToast: (msg: string) => void;
}

const BULK_STATUS_OPTIONS = [
  { value: 'Pending', vi: 'Chờ duyệt', en: 'Pending' },
  { value: 'Confirmed', vi: 'Đã duyệt', en: 'Confirmed' },
  { value: 'Processing', vi: 'Đang đóng gói', en: 'Processing' },
  { value: 'Shipping', vi: 'Đang giao hàng', en: 'Shipping' },
  { value: 'Completed', vi: 'Hoàn thành', en: 'Completed' },
  { value: 'Cancelled', vi: 'Đã hủy', en: 'Cancelled' },
  { value: 'Returned', vi: 'Hoàn trả', en: 'Returned' },
] as const;

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? '').replace(/\r?\n/g, ' ');
  if (/[",]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function estimateOrderWeightGrams(order: BulkOrderRecord): number {
  const items = Array.isArray(order.items) ? order.items : [];
  if (items.length === 0) return 500;
  let totalGrams = 0;
  for (const item of items) {
    const qty = Math.max(1, Number(item.quantity || 1));
    const variantText = String(item.variant_label || '').toLowerCase();
    if (item.unit === 'kg' || variantText.includes('1kg')) {
      totalGrams += qty * 1050;
    } else if (variantText.includes('500g')) {
      totalGrams += qty * 540;
    } else if (variantText.includes('250g')) {
      totalGrams += qty * 280;
    } else if (variantText.includes('200g')) {
      totalGrams += qty * 230;
    } else {
      totalGrams += qty * 300;
    }
  }
  return Math.max(200, totalGrams);
}

export const AdminBulkOrderBar: React.FC<AdminBulkOrderBarProps> = ({
  filteredOrders,
  selectedIds,
  onChangeSelectedIds,
  onReload,
  apiFetch,
  showToast,
}) => {
  const { lang, t } = useI18n();
  const [targetStatus, setTargetStatus] = useState<string>('Confirmed');
  const [bulkNote, setBulkNote] = useState('');
  const [applying, setApplying] = useState(false);
  const [packingModalOpen, setPackingModalOpen] = useState(false);

  const selectedOrders = useMemo(
    () => filteredOrders.filter((o) => selectedIds.has(o.id)),
    [filteredOrders, selectedIds]
  );

  const allVisibleSelected =
    filteredOrders.length > 0 && filteredOrders.every((o) => selectedIds.has(o.id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      const next = new Set(selectedIds);
      for (const o of filteredOrders) next.delete(o.id);
      onChangeSelectedIds(next);
    } else {
      const next = new Set(selectedIds);
      for (const o of filteredOrders) next.add(o.id);
      onChangeSelectedIds(next);
    }
  };

  const handleBulkUpdateStatus = async () => {
    if (selectedOrders.length === 0 || applying) return;
    setApplying(true);
    try {
      const res = await apiFetch('/api/admin/orders/bulk-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderIds: selectedOrders.map((o) => o.id),
          orderStatus: targetStatus,
          note: bulkNote.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data?.error || t('Không thể cập nhật trạng thái hàng loạt.', 'Bulk status update failed.'));
        return;
      }
      showToast(
        t(
          `Đã cập nhật ${data.updatedCount || selectedOrders.length} đơn sang "${localizeOrderStatus(targetStatus, 'vi')}"!`,
          `Updated ${data.updatedCount || selectedOrders.length} orders to "${localizeOrderStatus(targetStatus, 'en')}"!`
        )
      );
      publishErpRealtimeLocalEvent({
        type: 'order:web_to_erp',
        source: 'web',
        status: targetStatus,
        summary: `Cập nhật hàng loạt ${data.updatedCount || selectedOrders.length} đơn sang ${targetStatus}`,
      });
      setBulkNote('');
      onChangeSelectedIds(new Set());
      await onReload();
    } catch {
      showToast(t('Lỗi kết nối khi cập nhật hàng loạt.', 'Network error during bulk update.'));
    } finally {
      setApplying(false);
    }
  };

  const handleExportCarrierCsv = () => {
    const list = selectedOrders.length > 0 ? selectedOrders : filteredOrders;
    if (list.length === 0) return;
    const headers = [
      'Ma Don Hang',
      'Nguoi Nhan',
      'So Dien Thoai',
      'Dia Chi Giao Hang',
      'Thu Ho COD (VND)',
      'Tong Don (VND)',
      'Thanh Toan',
      'Trang Thai Don',
      'Danh Sach San Pham (SKU x SL)',
      'Khoi Luong Uoc Tinh (g)',
      'Ma Van Don',
      'Ghi Chu Giao Hang',
    ];
    const rows = list.map((o) => {
      const isCodUnpaid =
        String(o.payment_method || '').toLowerCase() === 'cod' && o.payment_status !== 'paid';
      const codAmount = isCodUnpaid ? Math.max(0, Number(o.total || 0)) : 0;
      const itemsText = (o.items || [])
        .map((it) => `${it.sku || ''} ${it.product_name_vi || ''} (${it.variant_label || ''}) x${it.quantity || 1}`)
        .join(' | ');
      return [
        o.order_number,
        o.customer_name,
        `'${String(o.customer_phone || '').trim()}`,
        o.shipping_address,
        codAmount,
        Math.max(0, Number(o.total || 0)),
        localizePaymentStatus(o.payment_status, 'vi'),
        localizeOrderStatus(o.order_status, 'vi'),
        itemsText,
        estimateOrderWeightGrams(o),
        o.tracking_code || '',
        o.notes || '',
      ]
        .map(escapeCsvCell)
        .join(',');
    });
    const csvContent = `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\r\n')}\r\n`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    link.href = url;
    link.download = `ROAR-VanDon-GHN-GHTK-${list.length}Don-${stamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(
      t(
        `Đã xuất CSV vận đơn GHN/GHTK cho ${list.length} đơn hàng!`,
        `Exported GHN/GHTK shipping CSV for ${list.length} orders!`
      )
    );
  };

  const batchSlipModal =
    packingModalOpen && selectedOrders.length > 0 ? (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('In Phiếu Đóng Gói Hàng Loạt', 'Batch Packing Slips')}
        className="fixed inset-0 z-[130] bg-black/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5 overflow-y-auto print:static print:bg-white print:p-0"
        onClick={() => setPackingModalOpen(false)}
      >
        <div
          className="w-full max-w-4xl bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92dvh] flex flex-col print:max-h-none print:shadow-none print:border-0 print:rounded-none"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Modal Toolbar (hidden when printing) */}
          <div className="px-5 py-3.5 bg-[#003D25] text-white flex flex-wrap items-center justify-between gap-2 print:hidden">
            <div className="flex items-center gap-2">
              <Printer className="w-4 h-4 text-[#F3D79B]" />
              <span className="text-sm font-bold">
                {t(
                  `Phiếu Đóng Gói Kho Hàng Loạt (${selectedOrders.length} đơn)`,
                  `Batch Warehouse Packing Slips (${selectedOrders.length} orders)`
                )}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#b59454] text-[#111111] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t('In ngay / Lưu PDF (A4/A5)', 'Print Now / Save PDF')}</span>
              </button>
              <button
                type="button"
                onClick={() => setPackingModalOpen(false)}
                aria-label={t('Đóng', 'Close')}
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Printable Slips List */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-slate-50 print:bg-white print:p-0 print:overflow-visible">
            {selectedOrders.map((o, idx) => {
              const isGiftHidePrice = Boolean(o.notes && o.notes.includes('Ẩn giá trên phiếu'));
              const isCodUnpaid =
                String(o.payment_method || '').toLowerCase() === 'cod' && o.payment_status !== 'paid';
              return (
                <section
                  key={o.id}
                  className="bg-white rounded-xl border-2 border-slate-300 p-5 space-y-4 break-inside-avoid print:rounded-none print:border print:border-slate-800 print:page-break-after-always"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
                    <div>
                      <p className="text-[10px] font-mono uppercase tracking-widest text-[#00552B] font-bold">
                        ROAR COFFEE® · PHIẾU ĐÓNG GÓI KHO ({idx + 1}/{selectedOrders.length})
                      </p>
                      <h3 className="text-lg font-black font-mono text-slate-900 mt-0.5">{o.order_number}</h3>
                      <p className="text-[11px] text-slate-500">
                        {t('Ngày tạo:', 'Created:')} {String(o.created_at || '').slice(0, 16)} ·{' '}
                        {t('Khối lượng dự kiến:', 'Est. weight:')} ~{estimateOrderWeightGrams(o)}g
                      </p>
                    </div>
                    <div className="text-right space-y-1">
                      <span className="inline-block px-2.5 py-1 rounded bg-slate-900 text-white font-mono text-xs font-bold uppercase">
                        {o.payment_method}
                      </span>
                      {o.tracking_code && (
                        <p className="text-xs font-mono font-bold text-[#00552B]">
                          Vận đơn: {o.tracking_code}
                        </p>
                      )}
                      {isGiftHidePrice && (
                        <p className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                          ★ ĐƠN QUÀ TẶNG — KHÔNG HIỆN GIÁ
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-3 rounded-lg border border-slate-200">
                    <div>
                      <p className="text-[10px] uppercase font-bold text-slate-500">
                        {t('Người nhận hàng', 'Recipient')}
                      </p>
                      <p className="font-bold text-slate-900 text-sm">{o.customer_name}</p>
                      <p className="font-mono font-semibold text-slate-700">{o.customer_phone}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase font-bold text-slate-500">
                        {t('Địa chỉ giao hàng', 'Delivery Address')}
                      </p>
                      <p className="text-slate-800 leading-snug">{o.shipping_address}</p>
                    </div>
                  </div>

                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b-2 border-slate-300 text-left text-[11px] uppercase text-slate-500">
                        <th className="py-1.5 pr-2 w-8 text-center">✓</th>
                        <th className="py-1.5 pr-2">SKU</th>
                        <th className="py-1.5 pr-2">{t('Sản phẩm & Quy cách', 'Product & Variant')}</th>
                        <th className="py-1.5 text-right">{t('SL', 'Qty')}</th>
                        {!isGiftHidePrice && (
                          <th className="py-1.5 pl-3 text-right">{t('Thành tiền', 'Subtotal')}</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {(o.items || []).map((it, i) => (
                        <tr key={it.id ?? i}>
                          <td className="py-2 pr-2 text-center font-mono text-base">☐</td>
                          <td className="py-2 pr-2 font-mono font-bold text-slate-700 whitespace-nowrap">
                            {it.sku || '-'}
                          </td>
                          <td className="py-2 pr-2">
                            <p className="font-semibold text-slate-900">
                              {lang === 'en' ? it.product_name_en || it.product_name_vi : it.product_name_vi}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {localizeVariantLabel(it.variant_label || '', lang)}
                            </p>
                          </td>
                          <td className="py-2 text-right font-mono font-black text-sm tabular-nums">
                            {it.unit === 'kg' ? `${it.quantity} kg` : `×${it.quantity || 1}`}
                          </td>
                          {!isGiftHidePrice && (
                            <td className="py-2 pl-3 text-right font-mono tabular-nums whitespace-nowrap">
                              {Number(it.line_total_vnd || 0).toLocaleString('vi-VN')} ₫
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {o.notes && (
                    <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-950">
                      <span className="font-bold">{t('Ghi chú đóng gói / Quà tặng:', 'Packing / Gift Note:')} </span>
                      {o.notes}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 text-xs">
                    <span className="text-slate-600">
                      {t('Nhân viên soạn hàng ký tên:', 'Packed & Checked by:')} ________________________
                    </span>
                    <div className="text-right">
                      {isGiftHidePrice ? (
                        <span className="font-bold text-[#00552B]">
                          {t('Đơn quà tặng đã thanh toán / Ẩn giá', 'Gift Order · Price Hidden')}
                        </span>
                      ) : (
                        <span className="font-mono font-black text-base text-slate-900">
                          {isCodUnpaid
                            ? `THU HỘ COD: ${Number(o.total || 0).toLocaleString('vi-VN')} ₫`
                            : `TỔNG ĐƠN (${localizePaymentStatus(o.payment_status, 'vi')}): ${Number(o.total || 0).toLocaleString('vi-VN')} ₫`}
                        </span>
                      )}
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </div>
    ) : null;

  return (
    <>
      <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-3 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleSelectAllVisible}
            disabled={filteredOrders.length === 0}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#1E2E27] hover:bg-slate-100 dark:hover:bg-[#253A31] text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            {allVisibleSelected ? (
              <CheckSquare className="w-3.5 h-3.5 text-[#00552B] dark:text-[#6EE7A8]" />
            ) : (
              <Square className="w-3.5 h-3.5" />
            )}
            <span>
              {allVisibleSelected
                ? t(`Bỏ chọn ${filteredOrders.length} đơn đang hiện`, `Deselect ${filteredOrders.length} Shown`)
                : t(`Chọn tất cả đang hiện (${filteredOrders.length})`, `Select All Shown (${filteredOrders.length})`)}
            </span>
          </button>

          {selectedOrders.length > 0 ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#00552B]/10 dark:bg-[#00552B]/35 text-[#00552B] dark:text-[#6EE7A8] font-bold">
              <Layers className="w-3.5 h-3.5" />
              <span>
                {t(`Đã chọn ${selectedOrders.length} đơn`, `${selectedOrders.length} Selected`)}
              </span>
              <button
                type="button"
                onClick={() => onChangeSelectedIds(new Set())}
                className="ml-1 underline opacity-75 hover:opacity-100 cursor-pointer"
              >
                {t('Xóa chọn', 'Clear')}
              </button>
            </span>
          ) : (
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('Tích chọn nhiều đơn để đổi trạng thái hàng loạt hoặc in phiếu đóng gói kho.', 'Tick multiple orders for bulk status updates or batch packing slips.')}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedOrders.length > 0 && (
            <>
              <select
                value={targetStatus}
                onChange={(e) => setTargetStatus(e.target.value)}
                aria-label={t('Trạng thái hàng loạt', 'Bulk target status')}
                className="border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#23362E] font-semibold dark:text-slate-50"
              >
                {BULK_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    → {lang === 'en' ? opt.en : opt.vi}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={bulkNote}
                onChange={(e) => setBulkNote(e.target.value)}
                placeholder={t('Ghi chú xử lý (tùy chọn)...', 'Bulk note (optional)...')}
                className="w-40 border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#23362E] text-xs dark:text-slate-50"
              />
              <button
                type="button"
                disabled={applying}
                onClick={() => void handleBulkUpdateStatus()}
                className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {applying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Layers className="w-3.5 h-3.5" />}
                <span>{t(`Đổi ${selectedOrders.length} đơn`, `Apply (${selectedOrders.length})`)}</span>
              </button>
              <button
                type="button"
                onClick={() => setPackingModalOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#b59454] text-[#111111] font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t(`In ${selectedOrders.length} Phiếu Đóng Gói`, `Print ${selectedOrders.length} Slips`)}</span>
              </button>
            </>
          )}

          <button
            type="button"
            disabled={filteredOrders.length === 0}
            onClick={handleExportCarrierCsv}
            className="px-3 py-1.5 rounded-lg border border-[#00552B]/35 dark:border-[#6EE7A8]/35 bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 text-[#00552B] dark:text-[#6EE7A8] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            {selectedOrders.length > 0 ? (
              <Download className="w-3.5 h-3.5" />
            ) : (
              <FileSpreadsheet className="w-3.5 h-3.5" />
            )}
            <span>
              {selectedOrders.length > 0
                ? t(`Xuất CSV GHN/GHTK (${selectedOrders.length} đơn)`, `Export Shipping CSV (${selectedOrders.length})`)
                : t(`Xuất CSV GHN/GHTK (${filteredOrders.length} đơn)`, `Export Shipping CSV (${filteredOrders.length})`)}
            </span>
          </button>
        </div>
      </div>

      {batchSlipModal && typeof document !== 'undefined' ? createPortal(batchSlipModal, document.body) : null}
    </>
  );
};
