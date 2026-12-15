import React, { useMemo, useState } from 'react';
import {
  Barcode,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Coffee,
  Plus,
  Printer,
  ScanBarcode,
  ScanLine,
  ShieldCheck,
  Thermometer,
} from 'lucide-react';
import type {
  ErpSopChecklist,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import {
  printBarcodeLabelsDocument,
  printCupLabelsDocument,
  type PrintableBarcodeLabelItem,
  type PrintableCupLabelItem,
} from '../../utils/erpPrintDocuments';
import { CompactTabBar } from '../ui/CompactTabBar';
import {
  ErpFastBarcodeScannerModal,
  type ScanResultFeedback,
} from './ErpFastBarcodeScannerModal';
import { ErpEmployeeLink } from './ErpEmployeeLink';

interface ErpStoreOpsPanelProps {
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule: (sub: ErpSubModuleId) => void;
}

type StoreOpsTab = 'stocktake' | 'labels' | 'sop_audit';

function fmtVnd(n: number): string {
  return `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;
}

function daysUntil(dateStr?: string): number | null {
  if (!dateStr) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const exp = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(exp.getTime())) return null;
  return Math.round((exp.getTime() - now.getTime()) / 86400_000);
}

const SHIFT_TYPE_LABELS: Record<ErpSopChecklist['shiftType'], string> = {
  open_shift: 'Mở ca sáng (Opening)',
  food_safety: 'Vệ sinh ATTP & Chuỗi lạnh',
  close_shift: 'Đóng ca & Kiểm quỹ (Closing)',
};

export const ErpStoreOpsPanel: React.FC<ErpStoreOpsPanelProps> = ({
  state,
  onStateChange,
  onNavigateModule,
}) => {
  const [activeTab, setActiveTab] = useState<StoreOpsTab>('stocktake');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Stocktake state
  const warehouses = state.warehouses || [];
  const stocktakes = state.stocktakes || [];
  const [newStWhId, setNewStWhId] = useState(warehouses[1]?.id || warehouses[0]?.id || 'wh_store_q1');
  const [newStNote, setNewStNote] = useState('');
  const [selectedStId, setSelectedStId] = useState<string>(stocktakes[0]?.id || '');
  const [scanInput, setScanInput] = useState('');
  const [scannerModalOpen, setScannerModalOpen] = useState(false);

  // Label Printer state
  const stockLots = state.stockLots || [];
  const [labelMode, setLabelMode] = useState<'sku_expiry' | 'fnb_cup'>('sku_expiry');
  const [selectedLotIds, setSelectedLotIds] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    if (stockLots[0]) init[stockLots[0].id] = 3;
    return init;
  });
  const [clearanceDiscountPct, setClearanceDiscountPct] = useState<number>(30);
  const [cupDraft, setCupDraft] = useState({
    orderCode: 'POS-882',
    tableOrChannel: 'Bàn 04 / Mang về',
    drinkName: 'Matcha Latte Kem Cheese',
    size: 'L',
    sugar: '70%',
    ice: 'Ít đá',
    toppings: 'Trân châu trắng, Kem cheese',
    note: 'Ít ngọt hơn bình thường',
    copies: 2,
  });
  const [cupQueue, setCupQueue] = useState<PrintableCupLabelItem[]>([
    {
      orderCode: 'KDS-001',
      tableOrChannel: 'Bàn T1-02',
      drinkName: 'Cà phê Latte Hạnh Nhân',
      size: 'M',
      sugar: '50%',
      ice: 'Đá vừa',
      toppings: 'Shot Espresso thêm',
      note: 'Tách riêng đá',
      printedAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  // SOP Checklist state
  const sopChecklists = state.sopChecklists || [];
  const [sopBranchId, setSopBranchId] = useState(warehouses[2]?.id || warehouses[0]?.id || 'wh_fnb_td');
  const [sopShiftType, setSopShiftType] = useState<ErpSopChecklist['shiftType']>('open_shift');
  const [sopNote, setSopNote] = useState('');

  const activeStocktake = useMemo(
    () => stocktakes.find((s) => s.id === selectedStId) || stocktakes[0] || null,
    [stocktakes, selectedStId]
  );

  const openStocktakeCount = stocktakes.filter((s) => s.status === 'counting').length;
  const avgSopScore = useMemo(() => {
    if (sopChecklists.length === 0) return 0;
    return Math.round(sopChecklists.reduce((s, c) => s + c.scorePct, 0) / sopChecklists.length);
  }, [sopChecklists]);

  const nearExpiryLots = useMemo(
    () =>
      stockLots.filter((l) => {
        const d = daysUntil(l.expiryDate);
        return l.qtyOnHand > 0 && d !== null && d <= 45;
      }),
    [stockLots]
  );

  const callApi = async (url: string, method: string, payload: unknown, okMsg: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string; stocktake?: { id: string } }>(res);
      if (!res.ok || !data?.state) {
        setFeedback({ kind: 'err', text: data?.error || errorText || 'Không thể thực hiện thao tác.' });
        return null;
      }
      onStateChange(data.state);
      setFeedback({ kind: 'ok', text: okMsg });
      return data;
    } catch {
      setFeedback({ kind: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleCreateStocktake = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await callApi(
      '/api/erp/store-ops/stocktakes',
      'POST',
      { warehouseId: newStWhId, note: newStNote },
      'Đã mở phiên kiểm kê kho mới kèm toàn bộ danh sách lô tồn.'
    );
    if (res?.stocktake?.id) {
      setSelectedStId(res.stocktake.id);
      setNewStNote('');
    }
  };

  const handleFastStocktakeScan = async (
    rawCode: string,
    stepQty = 1
  ): Promise<ScanResultFeedback> => {
    if (!activeStocktake) {
      return {
        ok: false,
        code: rawCode,
        label: 'Chưa chọn phiên kiểm kê nào đang mở',
      };
    }
    const q = rawCode.trim().toUpperCase();
    // Resolve catalog barcode -> SKU if scanned an EAN/UPC product barcode
    const catalogMatch = (state.productCatalog || []).find(
      (p) =>
        (p.barcode && p.barcode.toUpperCase() === q) ||
        p.sku.toUpperCase() === q
    );
    const resolvedSku = catalogMatch?.sku.toUpperCase() || q;
    const matchedLine = activeStocktake.lines.find(
      (l) =>
        l.sku.toUpperCase() === resolvedSku ||
        l.lotCode.toUpperCase() === q ||
        l.sku.toUpperCase() === q
    );

    if (!matchedLine) {
      return {
        ok: false,
        code: rawCode,
        label: 'Mã không có trong danh sách lô kiểm kê của kho này',
        detail: catalogMatch
          ? `Tìm thấy SKU ${catalogMatch.sku} (${catalogMatch.name}) nhưng kho này hiện chưa có lô tồn.`
          : 'Kiểm tra lại mã vạch / SKU / Mã Lô.',
      };
    }

    const nextCount = matchedLine.countedQty + stepQty;
    const ok = await callApi(
      `/api/erp/store-ops/stocktakes/${activeStocktake.id}`,
      'PATCH',
      { lotId: matchedLine.lotId, countedQty: nextCount },
      `Đã quét +${stepQty} · ${matchedLine.sku} (${matchedLine.productName}) → Thực đếm: ${nextCount} ${matchedLine.unit}`
    );
    if (!ok) {
      return {
        ok: false,
        code: matchedLine.sku,
        label: 'Lỗi cập nhật số đếm lên máy chủ',
      };
    }
    const diff = nextCount - matchedLine.systemQty;
    return {
      ok: true,
      code: matchedLine.sku,
      label: `${matchedLine.productName} (+${stepQty})`,
      detail: `Thực đếm: ${nextCount} / Sổ sách: ${matchedLine.systemQty} ${matchedLine.unit} (Lệch: ${
        diff > 0 ? `+${diff}` : diff
      })`,
    };
  };

  const handleScanSku = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStocktake || !scanInput.trim()) return;
    const res = await handleFastStocktakeScan(scanInput.trim(), 1);
    if (res.ok) setScanInput('');
  };

  const handleUpdateCounted = async (lotId: string, countedQty: number) => {
    if (!activeStocktake) return;
    await callApi(
      `/api/erp/store-ops/stocktakes/${activeStocktake.id}`,
      'PATCH',
      { lotId, countedQty },
      'Đã cập nhật số đếm thực tế.'
    );
  };

  const handleApproveStocktake = async () => {
    if (!activeStocktake) return;
    await callApi(
      `/api/erp/store-ops/stocktakes/${activeStocktake.id}/approve`,
      'POST',
      {},
      `Đã duyệt chốt kiểm kê ${activeStocktake.code}, cân bằng tồn kho và hạch toán TK 1381/3381.`
    );
  };

  const handleSelectAllNearExpiry = () => {
    const next: Record<string, number> = {};
    for (const lot of nearExpiryLots) {
      next[lot.id] = Math.min(10, Math.max(1, lot.qtyOnHand));
    }
    setSelectedLotIds(next);
    setFeedback({
      kind: 'ok',
      text: `Đã chọn ${nearExpiryLots.length} lô cận date (≤ 45 ngày) sẵn sàng in tem giảm giá ${clearanceDiscountPct}%.`,
    });
  };

  const handlePrintSkuLabels = () => {
    const items: PrintableBarcodeLabelItem[] = [];
    for (const lot of stockLots) {
      const copies = selectedLotIds[lot.id];
      if (!copies || copies <= 0) continue;
      const d = daysUntil(lot.expiryDate);
      const isNear = d !== null && d <= 45;
      const basePrice = Math.round(lot.unitCostVnd * 1.45);
      const finalPrice = isNear
        ? Math.round(basePrice * (1 - clearanceDiscountPct / 100))
        : basePrice;
      items.push({
        sku: lot.sku,
        productName: lot.productName,
        priceVnd: finalPrice,
        lotCode: lot.lotNumber,
        expiryDate: lot.expiryDate,
        discountBadge: isNear ? `CẬN DATE -${clearanceDiscountPct}%` : undefined,
        copies,
      });
    }
    if (items.length === 0) {
      setFeedback({ kind: 'err', text: 'Vui lòng chọn ít nhất 1 lô hàng cần in tem.' });
      return;
    }
    printBarcodeLabelsDocument(items);
  };

  const handleAddCupLabel = (e: React.FormEvent) => {
    e.preventDefault();
    const nowTime = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    const copies = Math.max(1, Math.min(12, cupDraft.copies));
    const added: PrintableCupLabelItem[] = Array.from({ length: copies }).map(() => ({
      orderCode: cupDraft.orderCode || 'POS-001',
      tableOrChannel: cupDraft.tableOrChannel || 'Tại quầy',
      drinkName: cupDraft.drinkName || 'Trà sữa NEXO',
      size: cupDraft.size,
      sugar: cupDraft.sugar,
      ice: cupDraft.ice,
      toppings: cupDraft.toppings,
      note: cupDraft.note,
      printedAt: nowTime,
    }));
    setCupQueue((prev) => [...added, ...prev].slice(0, 40));
  };

  const handleCreateSop = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await callApi(
      '/api/erp/store-ops/sop-checklists',
      'POST',
      { branchId: sopBranchId, shiftType: sopShiftType, note: sopNote },
      'Đã tạo bảng checklist ca làm mới.'
    );
    if (ok) setSopNote('');
  };

  const handleSopAction = async (
    id: string,
    payload: Record<string, unknown>,
    msg: string
  ) => {
    await callApi(`/api/erp/store-ops/sop-checklists/${id}`, 'PATCH', payload, msg);
  };

  return (
    <div className="space-y-5">
      {/* KPI Overview Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Phiên kiểm kê đang mở</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {openStocktakeCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Tổng {stocktakes.length} phiếu · Đối chiếu sổ sách vs thực tế
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Chênh lệch kiểm kê hiện hành</div>
          <div
            className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
              (activeStocktake?.netVarianceVnd || 0) < 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {fmtVnd(activeStocktake?.netVarianceVnd || 0)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Tự hạch toán TK 1381 (thiếu) / TK 3381 (thừa)
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Lô cận date cần dán tem xả</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">
            {nearExpiryLots.length} lô
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Hạn sử dụng ≤ 45 ngày · In tem mã vạch 1 chạm
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Điểm tuân thủ SOP & ATTP</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {avgSopScore}%
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {sopChecklists.length} biên bản ca mở/đóng & tủ lạnh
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

      <CompactTabBar<StoreOpsTab>
        activeId={activeTab}
        onChange={setActiveTab}
        items={[
          { id: 'stocktake', label: 'Kiểm kê Kho thực tế (Cycle Count)', shortLabel: 'Kiểm kê kho', count: openStocktakeCount || undefined },
          { id: 'labels', label: 'In Tem Mã vạch, Cận Date & Tem Ly F&B', shortLabel: 'In Tem nhãn', count: nearExpiryLots.length || undefined },
          { id: 'sop_audit', label: 'Checklist Mở/Đóng ca & ATTP (SOP)', shortLabel: 'SOP & ATTP', count: sopChecklists.length },
        ]}
      />

      {/* TAB 1: CYCLE COUNT STOCKTAKE */}
      {activeTab === 'stocktake' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateStocktake}
            className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 md:grid-cols-12 dark:border-slate-800 dark:bg-slate-900/50"
          >
            <div className="md:col-span-4">
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Chọn kho / chi nhánh kiểm kê
              </label>
              <select
                value={newStWhId}
                onChange={(e) => setNewStWhId(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-5">
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Ghi chú đợt kiểm kê
              </label>
              <input
                type="text"
                value={newStNote}
                onChange={(e) => setNewStNote(e.target.value)}
                placeholder="VD: Kiểm kê định kỳ cuối tuần / Kiểm đột xuất quầy bar"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div className="flex items-end md:col-span-3">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-white dark:text-slate-900 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Mở phiên kiểm kê
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Session list */}
            <div className="space-y-2 lg:col-span-4">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Danh sách phiếu kiểm kê ({stocktakes.length})
              </div>
              <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                {stocktakes.map((st) => {
                  const active = activeStocktake?.id === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setSelectedStId(st.id)}
                      className={`w-full px-3.5 py-3 text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold">{st.code}</span>
                        <span
                          className={`text-[11px] font-medium ${
                            active
                              ? 'opacity-90'
                              : st.status === 'approved'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {st.status === 'approved' ? 'Đã chốt cân bằng' : 'Đang đếm kho'}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs font-medium truncate">{st.warehouseName}</div>
                      <div className={`mt-1 text-[11px] font-mono tabular-nums ${active ? 'opacity-80' : 'text-slate-500 dark:text-slate-400'}`}>
                        {st.date} · {st.lines.length} lô · Lệch: {fmtVnd(st.netVarianceVnd)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Stocktake detail */}
            <div className="space-y-3 lg:col-span-8">
              {activeStocktake ? (
                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {activeStocktake.code} — {activeStocktake.warehouseName}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Người đếm:{' '}
                        <ErpEmployeeLink name={activeStocktake.countedBy} className="text-xs" /> ·
                        Ngày {activeStocktake.date}
                        {activeStocktake.journalCode ? ` · Bút toán ${activeStocktake.journalCode}` : ''}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {activeStocktake.status === 'counting' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setScannerModalOpen(true)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-pointer whitespace-nowrap"
                          >
                            <Camera className="h-3.5 w-3.5" />
                            Quét Máy quét / Điện thoại
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={handleApproveStocktake}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Duyệt & Cân bằng kho (1381/3381)
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavigateModule('accounting_gl')}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                        >
                          Xem Sổ cái kế toán
                        </button>
                      )}
                    </div>
                  </div>

                  {activeStocktake.status === 'counting' && (
                    <form onSubmit={handleScanSku} className="mt-3 flex flex-wrap gap-2">
                      <div className="relative flex-1 min-w-[220px]">
                        <ScanLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600" />
                        <input
                          type="text"
                          value={scanInput}
                          onChange={(e) => setScanInput(e.target.value)}
                          placeholder="Bấm cò máy quét USB/Bluetooth (Barcode / SKU / Mã Lô) rồi Enter để cộng +1..."
                          className="h-9 w-full rounded-lg border border-emerald-300 bg-slate-50 pl-9 pr-3 font-mono text-xs text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-emerald-800 dark:bg-slate-950 dark:text-slate-100"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={busy || !scanInput.trim()}
                        className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap"
                      >
                        Quét +1
                      </button>
                      <button
                        type="button"
                        onClick={() => setScannerModalOpen(true)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-emerald-700 dark:hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
                      >
                        <ScanBarcode className="h-3.5 w-3.5" />
                        Mở Camera / Máy quét Liên tục
                      </button>
                    </form>
                  )}

                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                          <th className="py-2 pr-2 font-medium">SKU / Sản phẩm</th>
                          <th className="py-2 px-2 font-medium">Lô & HSD</th>
                          <th className="py-2 px-2 text-right font-medium">Sổ sách</th>
                          <th className="py-2 px-2 text-right font-medium">Thực đếm</th>
                          <th className="py-2 px-2 text-right font-medium">Chênh lệch</th>
                          <th className="py-2 pl-2 text-right font-medium">Giá trị lệch</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {activeStocktake.lines.map((line) => (
                          <tr key={line.lotId}>
                            <td className="py-2.5 pr-2">
                              <div className="font-medium text-slate-900 dark:text-white">{line.productName}</div>
                              <div className="font-mono text-[11px] text-slate-500">{line.sku}</div>
                            </td>
                            <td className="py-2.5 px-2 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                              <div>{line.lotCode}</div>
                              <div>HSD: {line.expiryDate || '—'}</div>
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                              {line.systemQty} {line.unit}
                            </td>
                            <td className="py-2.5 px-2 text-right">
                              {activeStocktake.status === 'counting' ? (
                                <input
                                  type="number"
                                  min={0}
                                  defaultValue={line.countedQty}
                                  onBlur={(e) => {
                                    const v = Number(e.target.value);
                                    if (Number.isFinite(v) && v !== line.countedQty) {
                                      handleUpdateCounted(line.lotId, v);
                                    }
                                  }}
                                  className="h-8 w-20 rounded-md border border-slate-200 bg-slate-50 px-2 text-right font-mono text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                                />
                              ) : (
                                <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                                  {line.countedQty} {line.unit}
                                </span>
                              )}
                            </td>
                            <td
                              className={`py-2.5 px-2 text-right font-mono font-semibold tabular-nums ${
                                line.diffQty < 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : line.diffQty > 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-slate-400'
                              }`}
                            >
                              {line.diffQty > 0 ? `+${line.diffQty}` : line.diffQty}
                            </td>
                            <td
                              className={`py-2.5 pl-2 text-right font-mono tabular-nums ${
                                line.varianceVnd < 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : line.varianceVnd > 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-slate-400'
                              }`}
                            >
                              {fmtVnd(line.varianceVnd)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                  Chưa có phiếu kiểm kê nào. Hãy mở phiên kiểm kê đầu tiên ở phía trên.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BARCODE / NEAR-EXPIRY / F&B CUP LABEL PRINTER */}
      {activeTab === 'labels' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setLabelMode('sku_expiry')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  labelMode === 'sku_expiry'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Barcode className="h-3.5 w-3.5" />
                Tem Mã vạch SKU & Tem Cận Date
              </button>
              <button
                type="button"
                onClick={() => setLabelMode('fnb_cup')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  labelMode === 'fnb_cup'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Coffee className="h-3.5 w-3.5" />
                Tem Dán Ly Đồ uống F&B (50x30mm)
              </button>
            </div>

            {labelMode === 'sku_expiry' ? (
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                  <span>Giảm giá cận date:</span>
                  <input
                    type="number"
                    min={5}
                    max={80}
                    value={clearanceDiscountPct}
                    onChange={(e) => setClearanceDiscountPct(Number(e.target.value) || 20)}
                    className="h-8 w-16 rounded-md border border-slate-200 bg-white px-2 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <span>%</span>
                </label>
                <button
                  type="button"
                  onClick={handleSelectAllNearExpiry}
                  className="h-9 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-medium text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300 cursor-pointer whitespace-nowrap"
                >
                  Chọn tất cả lô cận date ({nearExpiryLots.length})
                </button>
                <button
                  type="button"
                  onClick={handlePrintSkuLabels}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 cursor-pointer whitespace-nowrap"
                >
                  <Printer className="h-3.5 w-3.5" />
                  In tờ tem mã vạch
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={cupQueue.length === 0}
                onClick={() => printCupLabelsDocument(cupQueue)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-white dark:text-slate-900 cursor-pointer whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5" />
                In hàng đợi {cupQueue.length} tem ly
              </button>
            )}
          </div>

          {labelMode === 'sku_expiry' ? (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="py-2.5 pl-3.5 font-medium">SKU / Sản phẩm</th>
                    <th className="py-2.5 px-2 font-medium">Kho & Lô</th>
                    <th className="py-2.5 px-2 font-medium">Hạn sử dụng</th>
                    <th className="py-2.5 px-2 text-right font-medium">Giá in tem</th>
                    <th className="py-2.5 pr-3.5 text-right font-medium">Số lượng tem in</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {stockLots.slice(0, 24).map((lot) => {
                    const d = daysUntil(lot.expiryDate);
                    const isNear = d !== null && d <= 45;
                    const basePrice = Math.round(lot.unitCostVnd * 1.45);
                    const printPrice = isNear
                      ? Math.round(basePrice * (1 - clearanceDiscountPct / 100))
                      : basePrice;
                    const copies = selectedLotIds[lot.id] || 0;
                    return (
                      <tr key={lot.id} className={copies > 0 ? 'bg-slate-50/80 dark:bg-slate-800/30' : ''}>
                        <td className="py-2.5 pl-3.5">
                          <div className="font-medium text-slate-900 dark:text-white">{lot.productName}</div>
                          <div className="font-mono text-[11px] text-slate-500">{lot.sku}</div>
                        </td>
                        <td className="py-2.5 px-2 text-slate-600 dark:text-slate-400">
                          <div>{lot.warehouseName}</div>
                          <div className="font-mono text-[11px]">{lot.lotNumber} · Tồn {lot.qtyOnHand}</div>
                        </td>
                        <td className="py-2.5 px-2 font-mono text-[11px]">
                          <span className={isNear ? 'font-semibold text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-400'}>
                            {lot.expiryDate || '—'}
                            {d !== null ? ` (${d <= 0 ? 'Hết hạn' : `còn ${d} ngày`})` : ''}
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                          <div className="font-semibold text-slate-900 dark:text-white">{fmtVnd(printPrice)}</div>
                          {isNear && (
                            <div className="text-[10px] text-rose-600 dark:text-rose-400">
                              Giảm {clearanceDiscountPct}% từ {fmtVnd(basePrice)}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 pr-3.5 text-right">
                          <input
                            type="number"
                            min={0}
                            max={40}
                            value={copies}
                            onChange={(e) => {
                              const n = Math.max(0, Math.min(40, Number(e.target.value) || 0));
                              setSelectedLotIds((prev) => ({ ...prev, [lot.id]: n }));
                            }}
                            className="h-8 w-20 rounded-md border border-slate-200 bg-white px-2 text-right font-mono text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <form
                onSubmit={handleAddCupLabel}
                className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Soạn tem dán ly pha chế
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-500">Mã đơn</label>
                    <input
                      type="text"
                      value={cupDraft.orderCode}
                      onChange={(e) => setCupDraft({ ...cupDraft, orderCode: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-500">Bàn / Kênh</label>
                    <input
                      type="text"
                      value={cupDraft.tableOrChannel}
                      onChange={(e) => setCupDraft({ ...cupDraft, tableOrChannel: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Tên món đồ uống</label>
                  <input
                    type="text"
                    value={cupDraft.drinkName}
                    onChange={(e) => setCupDraft({ ...cupDraft, drinkName: e.target.value })}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-500">Size</label>
                    <select
                      value={cupDraft.size}
                      onChange={(e) => setCupDraft({ ...cupDraft, size: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="S">Size S</option>
                      <option value="M">Size M</option>
                      <option value="L">Size L</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-500">Mức đường</label>
                    <select
                      value={cupDraft.sugar}
                      onChange={(e) => setCupDraft({ ...cupDraft, sugar: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="0%">0% Đường</option>
                      <option value="30%">30% Đường</option>
                      <option value="50%">50% Đường</option>
                      <option value="70%">70% Đường</option>
                      <option value="100%">100% Đường</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-500">Mức đá</label>
                    <select
                      value={cupDraft.ice}
                      onChange={(e) => setCupDraft({ ...cupDraft, ice: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="Không đá">Không đá</option>
                      <option value="Ít đá">Ít đá</option>
                      <option value="Đá vừa">Đá vừa</option>
                      <option value="Đá riêng">Đá riêng</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Topping</label>
                  <input
                    type="text"
                    value={cupDraft.toppings}
                    onChange={(e) => setCupDraft({ ...cupDraft, toppings: e.target.value })}
                    placeholder="Trân châu trắng, thạch dừa, kem cheese..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="mb-1 block text-[11px] text-slate-500">Ghi chú pha chế</label>
                    <input
                      type="text"
                      value={cupDraft.note}
                      onChange={(e) => setCupDraft({ ...cupDraft, note: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-500">Số ly</label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={cupDraft.copies}
                      onChange={(e) => setCupDraft({ ...cupDraft, copies: Number(e.target.value) || 1 })}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm vào hàng đợi in tem ly
                </button>
              </form>

              <div className="space-y-2.5 lg:col-span-7">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Xem trước hàng đợi tem ly ({cupQueue.length} tem)
                  </div>
                  {cupQueue.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCupQueue([])}
                      className="text-[11px] text-rose-600 hover:underline cursor-pointer"
                    >
                      Xóa hết hàng đợi
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {cupQueue.map((c, idx) => (
                    <div
                      key={`${c.orderCode}-${idx}`}
                      className="rounded-xl border border-dashed border-slate-300 bg-white p-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      <div className="flex items-center justify-between border-b border-slate-100 pb-1.5 text-[11px] text-slate-500 dark:border-slate-800">
                        <span className="font-mono font-semibold text-slate-900 dark:text-white">
                          {c.orderCode} ({idx + 1}/{cupQueue.length})
                        </span>
                        <span>{c.tableOrChannel} · {c.printedAt}</span>
                      </div>
                      <div className="mt-2 font-semibold text-slate-900 dark:text-white">
                        {c.drinkName} ({c.size})
                      </div>
                      <div className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                        Đường {c.sugar} · {c.ice}
                      </div>
                      {c.toppings && (
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          Topping: {c.toppings}
                        </div>
                      )}
                      {c.note && (
                        <div className="mt-0.5 text-[11px] italic text-slate-500">
                          Ghi chú: {c.note}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: STORE SOP & FOOD SAFETY AUDIT */}
      {activeTab === 'sop_audit' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateSop}
            className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 md:grid-cols-12 dark:border-slate-800 dark:bg-slate-900/50"
          >
            <div className="md:col-span-3">
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Chi nhánh thực hiện
              </label>
              <select
                value={sopBranchId}
                onChange={(e) => setSopBranchId(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-3">
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Mẫu checklist SOP
              </label>
              <select
                value={sopShiftType}
                onChange={(e) => setSopShiftType(e.target.value as ErpSopChecklist['shiftType'])}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="open_shift">Mở ca sáng (Opening)</option>
                <option value="food_safety">Vệ sinh ATTP & Nhiệt độ tủ lạnh</option>
                <option value="close_shift">Đóng ca & Kiểm quỹ (Closing)</option>
              </select>
            </div>
            <div className="md:col-span-4">
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Ghi chú ca trực
              </label>
              <input
                type="text"
                value={sopNote}
                onChange={(e) => setSopNote(e.target.value)}
                placeholder="VD: Ca sáng thứ 4 — kiểm tra tủ sữa tươi & máy pha"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="flex items-end md:col-span-2">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-white dark:text-slate-900 cursor-pointer whitespace-nowrap"
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                Tạo checklist
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {sopChecklists.map((cl) => (
              <div
                key={cl.id}
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {cl.code} · {SHIFT_TYPE_LABELS[cl.shiftType]}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {cl.branchName} · {cl.date} · {cl.staffName}
                    </div>
                  </div>
                  <div className="text-right">
                    <div
                      className={`font-mono text-lg font-bold tabular-nums ${
                        cl.scorePct >= 90
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : cl.scorePct >= 70
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {cl.scorePct}%
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {cl.status === 'verified'
                        ? `Đã nghiệm thu (${cl.verifiedBy})`
                        : cl.status === 'submitted'
                          ? 'Chờ Quản lý nghiệm thu'
                          : 'Đang kiểm tra'}
                    </div>
                  </div>
                </div>

                <div className="mt-3 space-y-2">
                  {cl.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-2.5 rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/40"
                    >
                      <button
                        type="button"
                        disabled={busy || cl.status === 'verified'}
                        onClick={() =>
                          handleSopAction(
                            cl.id,
                            { action: 'toggle_item', itemId: item.id },
                            'Đã cập nhật hạng mục checklist SOP.'
                          )
                        }
                        className="flex flex-1 items-start gap-2.5 text-left cursor-pointer disabled:cursor-default"
                      >
                        <span
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            item.checked
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900'
                          }`}
                        >
                          {item.checked && <Check className="h-3 w-3" />}
                        </span>
                        <span
                          className={`text-xs ${
                            item.checked
                              ? 'text-slate-500 line-through dark:text-slate-400'
                              : 'text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {item.label}
                        </span>
                      </button>

                      {item.category === 'cold_chain' && (
                        <div className="flex items-center gap-1 shrink-0">
                          <Thermometer className="h-3.5 w-3.5 text-sky-500" />
                          <input
                            type="text"
                            defaultValue={item.readingValue || ''}
                            disabled={cl.status === 'verified'}
                            onBlur={(e) => {
                              if (e.target.value !== (item.readingValue || '')) {
                                handleSopAction(
                                  cl.id,
                                  { action: 'update_reading', itemId: item.id, readingValue: e.target.value },
                                  'Đã lưu nhiệt độ chuỗi lạnh.'
                                );
                              }
                            }}
                            placeholder="°C"
                            className="h-7 w-16 rounded border border-slate-200 bg-white px-1.5 text-right font-mono text-[11px] dark:border-slate-700 dark:bg-slate-900"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  {cl.status === 'in_progress' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleSopAction(cl.id, { action: 'submit' }, `Đã nộp biên bản ${cl.code} chờ Quản lý nghiệm thu.`)
                      }
                      className="h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 cursor-pointer"
                    >
                      Nộp báo cáo ca
                    </button>
                  )}
                  {cl.status !== 'verified' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleSopAction(
                          cl.id,
                          { action: 'verify' },
                          `Đã nghiệm thu biên bản SOP ${cl.code} (${cl.scorePct}%).`
                        )
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-medium text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Quản lý nghiệm thu
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Dual-Mode Stocktake Fast Scanner (USB/Bluetooth Barcode Gun + Mobile Camera) */}
      <ErpFastBarcodeScannerModal
        open={scannerModalOpen}
        title={`Quét Kiểm kê Kho · ${activeStocktake?.code || ''}`}
        subtitle={
          activeStocktake
            ? `${activeStocktake.warehouseName} · Quét Barcode sản phẩm, mã SKU hoặc mã Lô để tự động cộng dồn thực đếm`
            : 'Mở một phiên kiểm kê kho trước khi quét'
        }
        placeholder="Bấm cò máy quét mã vạch (EAN-13 / SKU / Mã Lô) rồi Enter..."
        allowStepMultiplier
        onClose={() => setScannerModalOpen(false)}
        onScanCode={(code, step) => handleFastStocktakeScan(code, step)}
      />
    </div>
  );
};
