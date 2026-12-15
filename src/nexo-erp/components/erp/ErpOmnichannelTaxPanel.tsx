import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Bike,
  CheckCircle2,
  ChefHat,
  FileSpreadsheet,
  FileText,
  Plus,
  Printer,
  QrCode,
  Send,
  XCircle,
} from 'lucide-react';
import type {
  ErpDeliveryOrder,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import {
  printTableQrDocument,
  printVatInvoiceDocument,
} from '../../utils/erpPrintDocuments';
import {
  downloadVatInvoiceXmlNd123,
  exportVatDeclaration01GtgtExcel,
} from '../../utils/erpTaxXmlExport';
import { CompactTabBar } from '../ui/CompactTabBar';

interface ErpOmnichannelTaxPanelProps {
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule: (sub: ErpSubModuleId) => void;
}

type OmniTab = 'table_qr' | 'delivery_hub' | 'vat_einvoice';

function fmtVnd(n: number): string {
  return `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;
}

const CHANNEL_LABEL: Record<ErpDeliveryOrder['channel'], string> = {
  grabfood: 'GrabFood',
  shopeefood: 'ShopeeFood',
  befood: 'BeFood',
  web_app: 'Web / App Riêng',
};

const DELIVERY_STATUS_LABEL: Record<ErpDeliveryOrder['status'], string> = {
  new: 'Đơn mới chờ xác nhận',
  preparing: 'Đang pha chế (Bếp KDS)',
  driver_pickup: 'Tài xế đang nhận hàng',
  completed: 'Đã giao — Đã đẩy đối soát',
  cancelled: 'Đã hủy',
};

export const ErpOmnichannelTaxPanel: React.FC<ErpOmnichannelTaxPanelProps> = ({
  state,
  onStateChange,
  onNavigateModule,
}) => {
  const [activeTab, setActiveTab] = useState<OmniTab>('table_qr');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const warehouses = state.warehouses || [];
  const tables = state.restaurantTables || [];
  const menuItems = state.restaurantMenu || [];
  const deliveryOrders = state.deliveryOrders || [];
  const vatInvoices = state.vatInvoices || [];

  // Tab 1: Table QR Order state
  const [qrBranchId, setQrBranchId] = useState('wh_fnb_td');
  const [selectedTableId, setSelectedTableId] = useState(tables[0]?.id || '');
  const [qrCart, setQrCart] = useState<
    Array<{ dishName: string; unitPriceVnd: number; qty: number; modifiers: string }>
  >([]);
  const [qrModifier, setQrModifier] = useState('Đường 70% · Ít đá');
  const [qrNote, setQrNote] = useState('');

  // Tab 2: Delivery Hub form
  const [delChannel, setDelChannel] = useState<ErpDeliveryOrder['channel']>('grabfood');
  const [delCustomer, setDelCustomer] = useState('');
  const [delPhone, setDelPhone] = useState('');
  const [delAddress, setDelAddress] = useState('');
  const [delItemName, setDelItemName] = useState(menuItems[0]?.name || 'Cà phê Latte Hạnh Nhân');
  const [delQty, setDelQty] = useState(2);
  const [delPrice, setDelPrice] = useState(menuItems[0]?.priceVnd || 59_000);
  const [delCommPct, setDelCommPct] = useState(20);

  // Tab 3: VAT e-Invoice form & Tax Summary
  const [vatSourceCode, setVatSourceCode] = useState('');
  const [vatBuyerName, setVatBuyerName] = useState('');
  const [vatTaxCode, setVatTaxCode] = useState('');
  const [vatAddress, setVatAddress] = useState('');
  const [vatDesc, setVatDesc] = useState('Cung ứng cà phê & nguyên liệu pha chế chuỗi');
  const [vatQty, setVatQty] = useState(10);
  const [vatUnitPrice, setVatUnitPrice] = useState(185_000);
  const [vatRatePct, setVatRatePct] = useState<0 | 5 | 8 | 10>(8);
  const [vatPeriodFilter, setVatPeriodFilter] = useState(new Date().toISOString().slice(0, 7));

  const callApi = async (url: string, method: string, payload: unknown, okMsg: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok || !data?.state) {
        setFeedback({ kind: 'err', text: data?.error || errorText || 'Không thể thực hiện thao tác.' });
        return false;
      }
      onStateChange(data.state);
      setFeedback({ kind: 'ok', text: okMsg });
      return true;
    } catch {
      setFeedback({ kind: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  // Tax Summary (Input VAT 1331 from PO RFQs vs Output VAT 3331 from issued VAT Invoices)
  const taxSummary = useMemo(() => {
    const issued = vatInvoices.filter((v) => v.status === 'issued' && v.period === vatPeriodFilter);
    const outputSubtotal = issued.reduce((s, v) => s + v.subtotalVnd, 0);
    const outputVat3331 = issued.reduce((s, v) => s + v.vatAmountVnd, 0);
    // Estimate deductible Input VAT 1331 from received/confirmed POs in same period (8%)
    const periodPos = (state.rfqs || []).filter(
      (r) => r.status === 'received' || r.status === 'po_issued' || r.status === 'matched_paid'
    );
    const inputSubtotal = periodPos.reduce((s, r) => s + r.poQty * r.poUnitPriceVnd, 0);
    const inputVat1331 = Math.round(inputSubtotal * 0.08);
    const netPayable = outputVat3331 - inputVat1331;
    return { issued, outputSubtotal, outputVat3331, inputSubtotal, inputVat1331, netPayable };
  }, [vatInvoices, vatPeriodFilter, state.rfqs]);

  const activeDeliveryCount = deliveryOrders.filter(
    (d) => d.status === 'new' || d.status === 'preparing' || d.status === 'driver_pickup'
  ).length;
  const totalDeliveryNet = deliveryOrders
    .filter((d) => d.status !== 'cancelled')
    .reduce((s, d) => s + d.netPayoutVnd, 0);

  const handleAddQrDish = (dishName: string, unitPriceVnd: number) => {
    setQrCart((prev) => {
      const idx = prev.findIndex((x) => x.dishName === dishName && x.modifiers === qrModifier);
      if (idx >= 0) {
        return prev.map((x, i) => (i === idx ? { ...x, qty: x.qty + 1 } : x));
      }
      return [...prev, { dishName, unitPriceVnd, qty: 1, modifiers: qrModifier }];
    });
  };

  const handleSubmitQrOrder = async () => {
    if (qrCart.length === 0) return;
    const ok = await callApi(
      '/api/erp/omni/table-order',
      'POST',
      {
        branchId: qrBranchId,
        tableId: selectedTableId,
        items: qrCart,
        note: qrNote,
      },
      'Đã gửi đơn đặt QR tại bàn thẳng vào Bếp KDS và cập nhật hóa đơn bàn.'
    );
    if (ok) {
      setQrCart([]);
      setQrNote('');
    }
  };

  const handleCreateDeliveryOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await callApi(
      '/api/erp/omni/delivery-orders',
      'POST',
      {
        channel: delChannel,
        branchId: 'wh_fnb_td',
        customerName: delCustomer || 'Khách đặt giao hàng',
        customerPhone: delPhone || '0909 111 222',
        deliveryAddress: delAddress || 'Nội thành TP.HCM',
        commissionPct: delCommPct,
        autoPushKds: true,
        lines: [{ sku: 'FNB-DEL', itemName: delItemName, qty: delQty, unitPriceVnd: delPrice }],
      },
      `Đã tiếp nhận đơn ${CHANNEL_LABEL[delChannel]} và tự động đẩy Bếp KDS.`
    );
    if (ok) {
      setDelCustomer('');
      setDelPhone('');
      setDelAddress('');
    }
  };

  const handleLoadFromSo = (soCode: string) => {
    setVatSourceCode(soCode);
    const so = (state.salesOrders || []).find((s) => s.code === soCode);
    if (!so) return;
    setVatBuyerName(so.customerName);
    const first = so.lines[0];
    if (first) {
      setVatDesc(first.productName);
      setVatQty(first.qty);
      setVatUnitPrice(first.unitPriceVnd);
    }
  };

  const handleIssueVat = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await callApi(
      '/api/erp/omni/vat-invoices',
      'POST',
      {
        sourceDocCode: vatSourceCode || undefined,
        sourceType: vatSourceCode ? 'sales_order' : 'manual',
        buyerName: vatBuyerName,
        buyerTaxCode: vatTaxCode,
        buyerAddress: vatAddress || 'TP. Hồ Chí Minh',
        vatRatePct,
        lines: [
          {
            sku: vatSourceCode || 'NEXO-VAT',
            description: vatDesc,
            unit: 'đơn vị',
            qty: vatQty,
            unitPriceVnd: vatUnitPrice,
          },
        ],
      },
      'Đã phát hành Hóa đơn Điện tử VAT, cấp mã CQT và ghi nhận thuế đầu ra TK 3331.'
    );
    if (ok) {
      setVatBuyerName('');
      setVatTaxCode('');
      setVatAddress('');
      setVatSourceCode('');
    }
  };

  const handleExportVatExcel = () => {
    const rows = taxSummary.issued.map((inv, idx) => ({
      STT: idx + 1,
      'Ký hiệu': inv.serialNo,
      'Số hóa đơn': inv.invoiceNumber,
      'Ngày lập': inv.issueDate,
      'Mã CQT': inv.cqtCode,
      'Đơn vị mua': inv.buyerName,
      'Mã số thuế': inv.buyerTaxCode,
      'Doanh thu chưa thuế (VNĐ)': inv.subtotalVnd,
      'Thuế suất (%)': inv.vatRatePct,
      'Thuế GTGT 3331 (VNĐ)': inv.vatAmountVnd,
      'Tổng thanh toán (VNĐ)': inv.totalVnd,
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, `BangKeVAT_${vatPeriodFilter}`);
    XLSX.writeFile(wb, `NEXO_BangKe_ThueGTGT_${vatPeriodFilter}.xlsx`);
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Bàn sẵn sàng QR Order</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {tables.length} bàn
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Đẩy món trực tiếp vào Bếp KDS theo thời gian thực
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Đơn Sàn giao hàng đang xử lý</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">
            {activeDeliveryCount} đơn
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Thực nhận sau hoa hồng: {fmtVnd(totalDeliveryNet)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Thuế GTGT Đầu ra (TK 3331)</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {fmtVnd(taxSummary.outputVat3331)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {taxSummary.issued.length} HĐĐT đã cấp mã CQT kỳ {vatPeriodFilter}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Thuế GTGT dự kiến phải nộp</div>
          <div
            className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
              taxSummary.netPayable > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {fmtVnd(Math.max(0, taxSummary.netPayable))}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Khấu trừ đầu vào 1331: {fmtVnd(taxSummary.inputVat1331)}
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="ml-3 text-[11px] underline cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      <CompactTabBar<OmniTab>
        activeId={activeTab}
        onChange={setActiveTab}
        items={[
          { id: 'table_qr', label: 'Đặt món QR tại bàn → Bếp KDS', shortLabel: 'QR tại bàn', count: tables.length },
          { id: 'delivery_hub', label: 'Trung tâm Đơn Giao đồ ăn (Grab/Shopee/Be)', shortLabel: 'Delivery Hub', count: activeDeliveryCount || undefined },
          { id: 'vat_einvoice', label: 'Hóa đơn Điện tử VAT & Tờ khai GTGT', shortLabel: 'HĐĐT VAT', count: vatInvoices.length },
        ]}
      />

      {/* TAB 1: TABLE QR SELF-ORDERING */}
      {activeTab === 'table_qr' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <select
                value={qrBranchId}
                onChange={(e) => setQrBranchId(e.target.value)}
                className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const whName = warehouses.find((w) => w.id === qrBranchId)?.name || 'Chi nhánh F&B';
                  printTableQrDocument(
                    whName,
                    tables.map((t) => ({ code: t.id, name: t.name, zone: t.zone, seats: t.seats }))
                  );
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 cursor-pointer whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5" />
                In thẻ QR tất cả bàn
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {tables.map((t) => {
                const selected = t.id === selectedTableId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTableId(t.id)}
                    className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-slate-100 dark:text-slate-900'
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">{t.name}</span>
                      <QrCode className="h-4 w-4 opacity-70" />
                    </div>
                    <div className={`mt-1 text-[11px] ${selected ? 'opacity-80' : 'text-slate-500 dark:text-slate-400'}`}>
                      {t.zone} · {t.seats} ghế
                    </div>
                    <div className={`mt-1.5 font-mono text-[11px] font-semibold tabular-nums ${selected ? 'text-amber-300 dark:text-amber-700' : t.status === 'occupied' ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                      {t.status === 'occupied'
                        ? `Đang phục vụ · ${fmtVnd((t.items || []).reduce((s, it) => s + it.qty * it.unitPriceVnd, 0))}`
                        : 'Bàn trống'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  Giao diện gọi món QR — {tables.find((t) => t.id === selectedTableId)?.name || 'Chọn bàn'}
                </div>
                <div className="text-[11px] text-slate-500">
                  Chọn món + tùy chọn đường/đá/topping rồi bấm gửi để đẩy thẳng sang màn hình Bếp KDS
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateModule('chain_ops')}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <ChefHat className="h-3.5 w-3.5" />
                Mở Bếp KDS
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-slate-500">Tùy chọn nhanh:</span>
              {['Đường 70% · Ít đá', 'Đường 50% · Không đá', 'Đường 100% · Thêm kem cheese', 'Ít ngọt · Tách riêng đá'].map(
                (mod) => (
                  <button
                    key={mod}
                    type="button"
                    onClick={() => setQrModifier(mod)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      qrModifier === mod
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {mod}
                  </button>
                )
              )}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {menuItems.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleAddQrDish(m.name, m.priceVnd)}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left hover:border-slate-400 dark:border-slate-800 dark:hover:border-slate-600 cursor-pointer"
                >
                  <div className="min-w-0 pr-2">
                    <div className="truncate text-xs font-medium text-slate-900 dark:text-white">{m.name}</div>
                    <div className="text-[11px] text-slate-500">{m.category}</div>
                  </div>
                  <div className="shrink-0 font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                    {fmtVnd(m.priceVnd)}
                  </div>
                </button>
              ))}
            </div>

            {/* Cart summary */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Giỏ món chuẩn bị gửi Bếp ({qrCart.reduce((s, i) => s + i.qty, 0)} món)
              </div>
              {qrCart.length === 0 ? (
                <div className="py-3 text-center text-[11px] text-slate-400">
                  Bấm vào các món phía trên để thêm vào đơn gọi QR.
                </div>
              ) : (
                <div className="mt-2 space-y-1.5">
                  {qrCart.map((it, idx) => (
                    <div key={`${it.dishName}-${idx}`} className="flex items-center justify-between text-xs">
                      <div>
                        <span className="font-medium text-slate-900 dark:text-white">
                          {it.qty}x {it.dishName}
                        </span>
                        <span className="ml-1.5 text-[11px] text-slate-500">({it.modifiers})</span>
                      </div>
                      <div className="flex items-center gap-2 font-mono tabular-nums">
                        <span>{fmtVnd(it.qty * it.unitPriceVnd)}</span>
                        <button
                          type="button"
                          onClick={() => setQrCart((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-rose-500 hover:underline text-[11px] cursor-pointer"
                        >
                          Xóa
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="mt-2 flex flex-col gap-2 border-t border-slate-200 pt-2.5 sm:flex-row dark:border-slate-800">
                    <input
                      type="text"
                      value={qrNote}
                      onChange={(e) => setQrNote(e.target.value)}
                      placeholder="Ghi chú gửi bếp (VD: Làm nhanh bàn khách VIP)..."
                      className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleSubmitQrOrder}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Đẩy thẳng Bếp KDS · {fmtVnd(qrCart.reduce((s, i) => s + i.qty * i.unitPriceVnd, 0))}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DELIVERY HUB */}
      {activeTab === 'delivery_hub' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateDeliveryOrder}
            className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 md:grid-cols-12 dark:border-slate-800 dark:bg-slate-900/50"
          >
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] text-slate-500">Kênh giao hàng</label>
              <select
                value={delChannel}
                onChange={(e) => {
                  const ch = e.target.value as ErpDeliveryOrder['channel'];
                  setDelChannel(ch);
                  setDelCommPct(ch === 'grabfood' ? 20 : ch === 'shopeefood' ? 18 : ch === 'befood' ? 17 : 0);
                }}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="grabfood">GrabFood (20%)</option>
                <option value="shopeefood">ShopeeFood (18%)</option>
                <option value="befood">BeFood (17%)</option>
                <option value="web_app">Web / App (0%)</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] text-slate-500">Tên khách hàng</label>
              <input
                type="text"
                value={delCustomer}
                onChange={(e) => setDelCustomer(e.target.value)}
                placeholder="Nguyễn Văn An"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="md:col-span-3">
              <label className="mb-1 block text-[11px] text-slate-500">Món chính</label>
              <input
                type="text"
                value={delItemName}
                onChange={(e) => setDelItemName(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="md:col-span-1">
              <label className="mb-1 block text-[11px] text-slate-500">SL</label>
              <input
                type="number"
                min={1}
                value={delQty}
                onChange={(e) => setDelQty(Number(e.target.value) || 1)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] text-slate-500">Đơn giá (VNĐ)</label>
              <input
                type="number"
                min={1000}
                step={1000}
                value={delPrice}
                onChange={(e) => setDelPrice(Number(e.target.value) || 0)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="flex items-end md:col-span-2">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Nhận đơn sàn
              </button>
            </div>
          </form>

          <div className="space-y-3">
            {deliveryOrders.map((o) => (
              <div
                key={o.id}
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                      <span>{CHANNEL_LABEL[o.channel]}</span>
                      <span className="font-mono text-xs text-slate-500">#{o.externalOrderCode}</span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="font-mono text-xs">{o.code}</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      Khách: {o.customerName} ({o.customerPhone}) · {o.deliveryAddress}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      {o.lines.map((l) => `${l.qty}x ${l.itemName}`).join(' · ')}
                      {o.driverName ? ` · Tài xế: ${o.driverName} (${o.driverPlate || '—'})` : ''}
                      {o.kdsTicketCode ? ` · KDS: ${o.kdsTicketCode}` : ''}
                      {o.reconCode ? ` · Đối soát: ${o.reconCode}` : ''}
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-xs text-slate-500">
                      Tổng đơn: {fmtVnd(o.grossTotalVnd)} · Hoa hồng ({o.commissionPct}%): -{fmtVnd(o.commissionFeeVnd)}
                    </div>
                    <div className="mt-0.5 text-sm font-bold text-emerald-700 dark:text-emerald-400">
                      Thực nhận: {fmtVnd(o.netPayoutVnd)}
                    </div>
                    <div className="mt-1 text-[11px] font-sans font-medium text-slate-600 dark:text-slate-300">
                      {DELIVERY_STATUS_LABEL[o.status]}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  {o.status === 'new' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        callApi(
                          `/api/erp/omni/delivery-orders/${o.id}/status`,
                          'PATCH',
                          { status: 'preparing' },
                          `Đã xác nhận đơn ${o.code} và đẩy thẳng sang Bếp KDS.`
                        )
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 cursor-pointer"
                    >
                      <ChefHat className="h-3.5 w-3.5" />
                      Nhận đơn → Đẩy KDS
                    </button>
                  )}
                  {o.status === 'preparing' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        callApi(
                          `/api/erp/omni/delivery-orders/${o.id}/status`,
                          'PATCH',
                          { status: 'driver_pickup' },
                          `Đã bàn giao đơn ${o.code} cho tài xế.`
                        )
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-amber-600 px-3 text-xs font-medium text-white hover:bg-amber-700 cursor-pointer"
                    >
                      <Bike className="h-3.5 w-3.5" />
                      Giao tài xế
                    </button>
                  )}
                  {(o.status === 'preparing' || o.status === 'driver_pickup') && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        callApi(
                          `/api/erp/omni/delivery-orders/${o.id}/status`,
                          'PATCH',
                          { status: 'completed' },
                          `Hoàn tất đơn ${o.code} — Đã trừ kho FEFO & sinh dòng chờ đối soát sàn.`
                        )
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-medium text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Hoàn tất → Đẩy Đối soát Sàn
                    </button>
                  )}
                  {o.status === 'completed' && (
                    <button
                      type="button"
                      onClick={() => onNavigateModule('chain_finance')}
                      className="h-8 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      Mở Đối soát Sàn
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: ELECTRONIC VAT INVOICE & TAX RETURN */}
      {activeTab === 'vat_einvoice' && (
        <div className="space-y-4">
          <form
            onSubmit={handleIssueVat}
            className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Phát hành Hóa đơn Điện tử VAT (Tự cấp mã CQT & hạch toán TK 3331)
              </div>
              <select
                value={vatSourceCode}
                onChange={(e) => handleLoadFromSo(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="">-- Lấy nhanh từ Đơn hàng SO --</option>
                {(state.salesOrders || []).map((so) => (
                  <option key={so.id} value={so.code}>
                    {so.code} — {so.customerName} ({fmtVnd(so.totalVnd)})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
              <div className="md:col-span-4">
                <label className="mb-1 block text-[11px] text-slate-500">Đơn vị mua hàng *</label>
                <input
                  type="text"
                  required
                  value={vatBuyerName}
                  onChange={(e) => setVatBuyerName(e.target.value)}
                  placeholder="Công ty TNHH Thương mại ABC"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="md:col-span-3">
                <label className="mb-1 block text-[11px] text-slate-500">Mã số thuế (MST) *</label>
                <input
                  type="text"
                  required
                  value={vatTaxCode}
                  onChange={(e) => setVatTaxCode(e.target.value)}
                  placeholder="0316889911"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="md:col-span-5">
                <label className="mb-1 block text-[11px] text-slate-500">Địa chỉ xuất hóa đơn</label>
                <input
                  type="text"
                  value={vatAddress}
                  onChange={(e) => setVatAddress(e.target.value)}
                  placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/TP"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="md:col-span-4">
                <label className="mb-1 block text-[11px] text-slate-500">Nội dung hàng hóa / dịch vụ</label>
                <input
                  type="text"
                  value={vatDesc}
                  onChange={(e) => setVatDesc(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-[11px] text-slate-500">Số lượng</label>
                <input
                  type="number"
                  min={1}
                  value={vatQty}
                  onChange={(e) => setVatQty(Number(e.target.value) || 1)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-[11px] text-slate-500">Đơn giá chưa VAT</label>
                <input
                  type="number"
                  min={1000}
                  step={1000}
                  value={vatUnitPrice}
                  onChange={(e) => setVatUnitPrice(Number(e.target.value) || 0)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-[11px] text-slate-500">Thuế suất GTGT</label>
                <select
                  value={vatRatePct}
                  onChange={(e) => setVatRatePct(Number(e.target.value) as 0 | 5 | 8 | 10)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value={0}>0% (KCT/XK)</option>
                  <option value={5}>5%</option>
                  <option value={8}>8% (Giảm thuế)</option>
                  <option value={10}>10% (Chuẩn)</option>
                </select>
              </div>
              <div className="flex items-end md:col-span-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 cursor-pointer whitespace-nowrap"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Phát hành HĐĐT
                </button>
              </div>
            </div>
          </form>

          {/* VAT Tax Ledger Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">Kỳ kê khai thuế GTGT:</span>
              <input
                type="month"
                value={vatPeriodFilter}
                onChange={(e) => setVatPeriodFilter(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportVatExcel}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                Xuất Bảng kê Thuế GTGT (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => exportVatDeclaration01GtgtExcel(state, vatPeriodFilter)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Tờ khai 01/GTGT (TT80)
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pl-3.5 font-medium">Ký hiệu / Số HĐ</th>
                  <th className="py-2.5 px-2 font-medium">Đơn vị mua / MST</th>
                  <th className="py-2.5 px-2 font-medium">Mã CQT</th>
                  <th className="py-2.5 px-2 text-right font-medium">Trước thuế</th>
                  <th className="py-2.5 px-2 text-right font-medium">VAT</th>
                  <th className="py-2.5 px-2 text-right font-medium">Tổng cộng</th>
                  <th className="py-2.5 pr-3.5 text-right font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {vatInvoices.map((inv) => (
                  <tr key={inv.id} className={inv.status === 'cancelled' ? 'opacity-55' : ''}>
                    <td className="py-2.5 pl-3.5 font-mono">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {inv.serialNo} / {inv.invoiceNumber}
                      </div>
                      <div className="text-[11px] text-slate-500">{inv.issueDate}</div>
                    </td>
                    <td className="py-2.5 px-2">
                      <div className="font-medium text-slate-900 dark:text-white">{inv.buyerName}</div>
                      <div className="font-mono text-[11px] text-slate-500">MST: {inv.buyerTaxCode}</div>
                    </td>
                    <td className="py-2.5 px-2 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                      <div>{inv.cqtCode}</div>
                      <div className={inv.status === 'cancelled' ? 'text-rose-600' : 'text-emerald-600'}>
                        {inv.status === 'cancelled' ? 'Đã hủy' : 'Đã cấp mã CQT'}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{fmtVnd(inv.subtotalVnd)}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                      {fmtVnd(inv.vatAmountVnd)} ({inv.vatRatePct}%)
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                      {fmtVnd(inv.totalVnd)}
                    </td>
                    <td className="py-2.5 pr-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => printVatInvoiceDocument(inv)}
                          className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                        >
                          <Printer className="h-3 w-3" />
                          In HĐĐT
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadVatInvoiceXmlNd123(inv)}
                          className="inline-flex h-7 items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300 cursor-pointer whitespace-nowrap"
                        >
                          XML NĐ123
                        </button>
                        {inv.status === 'issued' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              callApi(
                                `/api/erp/omni/vat-invoices/${inv.id}/cancel`,
                                'POST',
                                {},
                                `Đã hủy Hóa đơn VAT ${inv.serialNo}/${inv.invoiceNumber}.`
                              )
                            }
                            className="inline-flex h-7 items-center gap-1 rounded border border-rose-200 px-2 text-[11px] font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400 cursor-pointer"
                          >
                            <XCircle className="h-3 w-3" />
                            Hủy
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
