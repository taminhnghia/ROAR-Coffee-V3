import React, { useMemo, useState } from 'react';
import * as XLSX from '../../../lib/spreadsheetService';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CheckCircle2,
  Download,
  Package,
  Plus,
  Printer,
  ShoppingBag,
  Trash2,
  Warehouse,
} from 'lucide-react';
import type {
  ErpStockLot,
  ErpSubModuleId,
  ErpSuiteState,
  ErpWarehouseTransfer,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import {
  printBatchWarehouseTransfers,
  printWarehouseTransferDocument,
} from '../../utils/erpPrintDocuments';
import { CompactTabBar } from '../ui/CompactTabBar';
import { ErpWmsProTabs, type WmsProTabId } from './ErpWmsProTabs';
import { ErpProductCatalogTab } from './ErpProductCatalogTab';
import { ErpWms3plWavePanel } from './ErpWms3plWavePanel';
import { ErpWarehouseNetworkRoutesTab } from './ErpWarehouseNetworkRoutesTab';
import type { ErpDetailTarget } from './ErpRecordDetailDrawer';
import { ErpDocLink } from '../../utils/erpDirectLink';
import { resolveErpProductImage } from '../../utils/erpProductImage';

interface ErpWarehouseWmsPanelProps {
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule: (sub: ErpSubModuleId) => void;
  isManager: boolean;
  onOpenDetail?: (target: ErpDetailTarget) => void;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

function calcDaysUntil(dateStr: string): number {
  if (!dateStr) return 999;
  const target = new Date(dateStr + 'T00:00:00');
  const now = new Date();
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - todayMid.getTime()) / 86400_000);
}

type ExpiryStatus = 'expired' | 'critical' | 'near_expiry' | 'safe';

function classifyExpiry(lot: ErpStockLot): { status: ExpiryStatus; daysLeft: number } {
  const daysLeft = calcDaysUntil(lot.expiryDate);
  if (daysLeft <= 0) return { status: 'expired', daysLeft };
  if (daysLeft <= Math.min(15, lot.nearExpiryDays)) return { status: 'critical', daysLeft };
  if (daysLeft <= Math.max(lot.nearExpiryDays, 45)) return { status: 'near_expiry', daysLeft };
  return { status: 'safe', daysLeft };
}

export const ErpWarehouseWmsPanel: React.FC<ErpWarehouseWmsPanelProps> = ({
  state,
  onStateChange,
  onNavigateModule,
  isManager,
  onOpenDetail,
}) => {
  const [tab, setTab] = useState<
    'transfers' | 'network_routes' | 'catalog' | 'expiry' | 'xnt' | 'moves' | 'wms_3pl' | WmsProTabId
  >('transfers');
  const [selectedWhId, setSelectedWhId] = useState<string>('all');
  const [expiryFilter, setExpiryFilter] = useState<'all' | ExpiryStatus>('all');
  const [transferFilter, setTransferFilter] = useState<'all' | 'pending' | 'done'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTransferIds, setSelectedTransferIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const toggleSelectTransfer = (id: string) => {
    setSelectedTransferIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // Inline editable lot/expiry/actual qty drafts for ALL pending transfers (PO inbound, SO outbound, internal)
  const [receiptDrafts, setReceiptDrafts] = useState<
    Record<string, { lotNumber: string; mfgDate: string; expiryDate: string; doneQty: number }>
  >({});
  const [backorderByTransfer, setBackorderByTransfer] = useState<Record<string, boolean>>({});

  // Quick Internal Branch Transfer Form
  const [ckSku, setCkSku] = useState('FMCG-TRA-DAO-24');
  const [ckSrcWh, setCkSrcWh] = useState('wh_dc_hcm');
  const [ckDestWh, setCkDestWh] = useState('wh_store_q1');
  const [ckQty, setCkQty] = useState(15);

  // Add New Stock Lot Form
  const [lotSku, setLotSku] = useState('');
  const [lotName, setLotName] = useState('');
  const [lotWhId, setLotWhId] = useState('wh_dc_hcm');
  const [lotNo, setLotNo] = useState('');
  const [lotUnit, setLotUnit] = useState('thùng');
  const [lotQty, setLotQty] = useState(50);
  const [lotCost, setLotCost] = useState(150000);
  const [lotMfg, setLotMfg] = useState(new Date().toISOString().slice(0, 10));
  const [lotExp, setLotExp] = useState(
    new Date(Date.now() + 180 * 86400_000).toISOString().slice(0, 10)
  );
  const [lotMinStock, setLotMinStock] = useState(20);

  const warehouses = state.warehouses || [];
  const stockLots = state.stockLots || [];
  const stockMoves = state.stockMoves || [];
  const transfers = state.warehouseTransfers || [];
  const catalogBySku = useMemo(() => {
    const map = new Map<string, { imageUrl?: string; catalogGroupKey?: string; subCategory?: string }>();
    for (const p of state.productCatalog || []) {
      map.set(String(p.sku || '').toUpperCase(), {
        imageUrl: p.imageUrl,
        catalogGroupKey: p.catalogGroupKey,
        subCategory: p.subCategory,
      });
    }
    return map;
  }, [state.productCatalog]);

  const runMutation = async (
    url: string,
    method: 'POST' | 'PATCH',
    body: Record<string, unknown>,
    successMsg: string
  ): Promise<boolean> => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Thao tác kho không thành công.' });
        return false;
      }
      if (data?.state) onStateChange(data.state);
      setNotice({ type: 'ok', text: successMsg });
      return true;
    } catch {
      setNotice({ type: 'err', text: 'Không thể kết nối máy chủ ERP. Vui lòng thử lại.' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  // Metrics
  const activeLots = useMemo(() => stockLots.filter((l) => l.qtyOnHand > 0), [stockLots]);
  const pendingTransfers = useMemo(() => transfers.filter((t) => t.status === 'pending'), [transfers]);
  const expiredLots = useMemo(
    () => activeLots.filter((l) => classifyExpiry(l).status === 'expired'),
    [activeLots]
  );
  const nearExpiryLots = useMemo(
    () =>
      activeLots.filter((l) => {
        const s = classifyExpiry(l).status;
        return s === 'critical' || s === 'near_expiry';
      }),
    [activeLots]
  );
  const totalInventoryValue = useMemo(
    () => activeLots.reduce((s, l) => s + l.qtyOnHand * l.unitCostVnd, 0),
    [activeLots]
  );

  // Live valid (non-expired) available stock lookup per SKU for pre-shipment check
  const getValidStock = (sku: string, warehouseId?: string): { inWh: number; total: number } => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const key = sku.toUpperCase();
    let inWh = 0;
    let total = 0;
    for (const lot of stockLots) {
      if (lot.sku.toUpperCase() !== key) continue;
      if (lot.qtyOnHand <= 0) continue;
      if (lot.expiryDate && lot.expiryDate < todayIso) continue;
      total += lot.qtyOnHand;
      if (warehouseId && lot.warehouseId === warehouseId) {
        inWh += lot.qtyOnHand;
      }
    }
    return {
      inWh: Math.round(inWh * 1000) / 1000,
      total: Math.round(total * 1000) / 1000,
    };
  };

  // Unique SKU catalog for branch transfer selector
  const uniqueSkus = useMemo(() => {
    const map = new Map<string, { sku: string; productName: string; unit: string }>();
    for (const l of stockLots) {
      if (!map.has(l.sku)) {
        map.set(l.sku, { sku: l.sku, productName: l.productName, unit: l.unit });
      }
    }
    return Array.from(map.values());
  }, [stockLots]);

  // XNT (Xuất - Nhập - Tồn) Report Computation per (SKU, Warehouse)
  const xntRows = useMemo(() => {
    type Row = {
      key: string;
      sku: string;
      productName: string;
      warehouseId: string;
      warehouseName: string;
      unit: string;
      openingQty: number;
      inQty: number;
      outQty: number;
      closingQty: number;
      avgCostVnd: number;
      closingValueVnd: number;
      minStockQty: number;
      expiredQty: number;
    };
    const map = new Map<string, Row>();

    for (const lot of stockLots) {
      if (selectedWhId !== 'all' && lot.warehouseId !== selectedWhId) continue;
      const key = `${lot.sku}__${lot.warehouseId}`;
      const existing = map.get(key) || {
        key,
        sku: lot.sku,
        productName: lot.productName,
        warehouseId: lot.warehouseId,
        warehouseName: lot.warehouseName,
        unit: lot.unit,
        openingQty: 0,
        inQty: 0,
        outQty: 0,
        closingQty: 0,
        avgCostVnd: lot.unitCostVnd,
        closingValueVnd: 0,
        minStockQty: lot.minStockQty,
        expiredQty: 0,
      };
      existing.openingQty += lot.openingQty;
      existing.closingQty = Math.round((existing.closingQty + lot.qtyOnHand) * 1000) / 1000;
      existing.closingValueVnd += Math.round(lot.qtyOnHand * lot.unitCostVnd);
      existing.minStockQty = Math.max(existing.minStockQty, lot.minStockQty);
      if (lot.qtyOnHand > 0 && calcDaysUntil(lot.expiryDate) <= 0) {
        existing.expiredQty += lot.qtyOnHand;
      }
      map.set(key, existing);
    }

    for (const mv of stockMoves) {
      if (selectedWhId !== 'all' && mv.warehouseId !== selectedWhId) continue;
      const key = `${mv.sku}__${mv.warehouseId}`;
      const existing = map.get(key);
      if (existing) {
        existing.inQty = Math.round((existing.inQty + mv.qtyIn) * 1000) / 1000;
        existing.outQty = Math.round((existing.outQty + mv.qtyOut) * 1000) / 1000;
      }
    }

    const q = searchQuery.trim().toLowerCase();
    return Array.from(map.values())
      .map((r) => ({
        ...r,
        avgCostVnd: r.closingQty > 0 ? Math.round(r.closingValueVnd / r.closingQty) : r.avgCostVnd,
      }))
      .filter(
        (r) =>
          !q ||
          r.sku.toLowerCase().includes(q) ||
          r.productName.toLowerCase().includes(q) ||
          r.warehouseName.toLowerCase().includes(q)
      )
      .sort((a, b) => a.sku.localeCompare(b.sku));
  }, [stockLots, stockMoves, selectedWhId, searchQuery]);

  const exportXntExcel = () => {
    const rows = xntRows.map((r) => ({
      'Mã SKU': r.sku,
      'Tên sản phẩm': r.productName,
      'Kho / Chi nhánh': r.warehouseName,
      'ĐVT': r.unit,
      'Tồn đầu kỳ': r.openingQty,
      'Nhập trong kỳ': r.inQty,
      'Xuất trong kỳ': r.outQty,
      'Tồn cuối kỳ': r.closingQty,
      'Hết hạn cần hủy': r.expiredQty,
      'Đơn giá vốn BQ (VNĐ)': r.avgCostVnd,
      'Giá trị tồn cuối (VNĐ)': r.closingValueVnd,
      'Định mức tối thiểu': r.minStockQty,
      'Cảnh báo': r.closingQty - r.expiredQty < r.minStockQty ? 'Cần đặt bổ sung' : 'Đủ tồn kho',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'BaoCao_XuatNhapTon');
    XLSX.writeFile(wb, `ROAR_Coffee_BaoCao_XNT_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const filteredTransfers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transfers.filter((t) => {
      if (transferFilter !== 'all' && t.status !== transferFilter) return false;
      if (selectedWhId !== 'all' && t.warehouseId !== selectedWhId && t.destWarehouseId !== selectedWhId) {
        return false;
      }
      if (
        q &&
        !t.code.toLowerCase().includes(q) &&
        !t.sourceDocCode.toLowerCase().includes(q) &&
        !t.partnerName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [transfers, transferFilter, selectedWhId, searchQuery]);

  const filteredExpiryLots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeLots
      .filter((l) => {
        if (selectedWhId !== 'all' && l.warehouseId !== selectedWhId) return false;
        const { status } = classifyExpiry(l);
        if (expiryFilter !== 'all' && status !== expiryFilter) return false;
        if (
          q &&
          !l.sku.toLowerCase().includes(q) &&
          !l.productName.toLowerCase().includes(q) &&
          !l.lotNumber.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (a.expiryDate || '9999-12-31').localeCompare(b.expiryDate || '9999-12-31'));
  }, [activeLots, selectedWhId, expiryFilter, searchQuery]);

  const directionMeta: Record<
    ErpWarehouseTransfer['direction'],
    { label: string; tone: string; actionLabel: string }
  > = {
    inbound_po: {
      label: 'Nhập kho theo PO',
      tone: 'text-emerald-700 dark:text-emerald-400',
      actionLabel: 'Xác nhận Thực nhập · Ghi AP 331',
    },
    outbound_so: {
      label: 'Xuất kho theo SO (FEFO)',
      tone: 'text-sky-700 dark:text-sky-400',
      actionLabel: 'Xác nhận Thực xuất · Ghi DT & AR 131',
    },
    internal_transfer: {
      label: 'Điều chuyển Chi nhánh',
      tone: 'text-indigo-700 dark:text-indigo-400',
      actionLabel: 'Xác nhận Chuyển kho Chi nhánh',
    },
  };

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
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="ml-3 text-[11px] underline opacity-80 hover:opacity-100 cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Top 4 KPI Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Thông báo Nhập / Xuất chờ xử lý</div>
          <div className="mt-1 font-mono-num text-xl font-semibold tabular-nums text-sky-700 dark:text-sky-400">
            {pendingTransfers.length} phiếu
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Lô đã hết hạn (khóa xuất bán)</div>
          <div className="mt-1 font-mono-num text-xl font-semibold tabular-nums text-rose-600 dark:text-rose-400">
            {expiredLots.length} lô
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Lô cận date (ưu tiên FEFO)</div>
          <div className="mt-1 font-mono-num text-xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">
            {nearExpiryLots.length} lô
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Tổng giá trị Tồn kho toàn chuỗi</div>
          <div className="mt-1 font-mono-num text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {fmtVnd(totalInventoryValue)}
          </div>
        </div>
      </div>

      {/* Multi-Warehouse Filter Strip + Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedWhId}
            onChange={(e) => setSelectedWhId(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">Tất cả Kho & Chi nhánh ({warehouses.length})</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.code} — {w.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm SKU, số lô, mã PO/SO..."
            className="h-9 w-52 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <button
          type="button"
          onClick={exportXntExcel}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <Download className="h-3.5 w-3.5" />
          Xuất Excel Xuất – Nhập – Tồn
        </button>
      </div>

      <CompactTabBar
        variant="underline"
        activeId={tab}
        onChange={setTab}
        items={[
          {
            id: 'transfers',
            label: 'Thông báo Nhập / Xuất (PO & SO)',
            shortLabel: 'Nhập / Xuất',
            count: pendingTransfers.length,
          },
          {
            id: 'network_routes',
            label: 'Kho, Cửa hàng, Chi nhánh & Luồng kho',
            shortLabel: 'Kho & Luồng kho',
            count: warehouses.length,
          },
          {
            id: 'catalog',
            label: 'Danh mục SP (Lô / Tiêu dùng / Dịch vụ)',
            shortLabel: 'Sản phẩm & Lô',
            count: (state.productCatalog || []).length,
          },
          {
            id: 'expiry',
            label: 'Cảnh báo Hết hạn & Cận date (FEFO)',
            shortLabel: 'Hạn SD / Cận date',
            count: expiredLots.length + nearExpiryLots.length,
          },
          {
            id: 'xnt',
            label: 'Báo cáo Xuất – Nhập – Tồn (XNT)',
            shortLabel: 'Báo cáo XNT',
            count: xntRows.length,
          },
          {
            id: 'moves',
            label: 'Thẻ kho chi tiết',
            shortLabel: 'Thẻ kho',
            count: stockMoves.length,
          },
          {
            id: 'bins',
            label: 'Sơ đồ Kệ / Ô kho & Putaway',
            shortLabel: 'Kệ / Bin',
            count: (state.warehouseBins || []).length,
          },
          {
            id: 'uom',
            label: 'Đa ĐVT & Đóng gói / Xé lẻ',
            shortLabel: 'Đa ĐVT',
            count: (state.uomConversions || []).length,
          },
          {
            id: 'reserve_wave',
            label: 'Giữ chỗ (Reserve) & Soạn Wave',
            shortLabel: 'Reserve & Wave',
            count:
              (state.stockReservations || []).filter((r) => r.status === 'active').length +
              (state.wavePicks || []).filter((w) => w.status !== 'completed').length,
          },
          {
            id: 'trace_aging',
            label: 'Truy vết 2 chiều & Tuổi tồn kho',
            shortLabel: 'Truy vết & Aging',
          },
          {
            id: 'wms_3pl',
            label: 'Kho 3PL Đa chủ hàng, Wave FEFO & Days of Cover',
            shortLabel: '3PL & Wave FEFO',
          },
        ]}
      />

      {/* TAB: WAREHOUSE, STORE, BRANCH & STOCK ROUTES */}
      {tab === 'network_routes' && (
        <ErpWarehouseNetworkRoutesTab
          state={state}
          onStateChange={onStateChange}
          onSwitchToTransfers={() => setTab('transfers')}
          isManager={isManager}
        />
      )}

      {/* TAB: MASTER PRODUCT CATALOG & LOT MANAGER */}
      {tab === 'catalog' && (
        <ErpProductCatalogTab
          state={state}
          onStateChange={onStateChange}
          onNavigateModule={onNavigateModule}
          onOpenDetail={onOpenDetail}
        />
      )}

      {/* TAB 1: PO / SO WAREHOUSE TRANSFER QUEUE */}
      {tab === 'transfers' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Quick Internal Branch Replenishment Transfer */}
          <div className="lg:col-span-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <ArrowLeftRight className="h-4 w-4 text-slate-500" />
              Tạo Lệnh Điều chuyển Chuỗi Cửa hàng / F&B
            </div>
            <p className="text-xs text-slate-500">
              Cấp bổ sung hàng từ Kho Tổng sang Cửa hàng Bán lẻ hoặc Chi nhánh F&B theo thứ tự FEFO.
            </p>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">Sản phẩm / Nguyên liệu</label>
                <select
                  value={ckSku}
                  onChange={(e) => setCkSku(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {uniqueSkus.map((s) => (
                    <option key={s.sku} value={s.sku}>
                      {s.sku} — {s.productName} ({s.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">Từ Kho xuất</label>
                <select
                  value={ckSrcWh}
                  onChange={(e) => setCkSrcWh(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">Đến Chi nhánh nhận</label>
                <select
                  value={ckDestWh}
                  onChange={(e) => setCkDestWh(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">Số lượng điều chuyển</label>
                <input
                  type="number"
                  min={1}
                  value={ckQty}
                  onChange={(e) => setCkQty(Math.max(1, Number(e.target.value) || 1))}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <button
                type="button"
                disabled={busy || ckSrcWh === ckDestWh}
                onClick={() =>
                  runMutation(
                    '/api/erp/wms/transfers',
                    'POST',
                    {
                      sku: ckSku,
                      warehouseId: ckSrcWh,
                      destWarehouseId: ckDestWh,
                      qty: ckQty,
                    },
                    'Đã phát hành lệnh điều chuyển kho nội bộ cho chi nhánh.'
                  )
                }
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-45 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
              >
                <Plus className="h-3.5 w-3.5" />
                Phát hành Lệnh Chuyển kho
              </button>
            </div>
          </div>

          {/* Right: Live PO Inbound / SO Outbound Queue */}
          <div className="lg:col-span-8 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit dark:bg-slate-800">
                {(['all', 'pending', 'done'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setTransferFilter(st)}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      transferFilter === st
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                    }`}
                  >
                    {st === 'all' ? 'Tất cả' : st === 'pending' ? 'Chờ thủ kho xử lý' : 'Đã hoàn tất'}
                  </button>
                ))}
              </div>

              {filteredTransfers.length > 0 && (
                <div className="flex items-center gap-2 text-xs">
                  <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={
                        filteredTransfers.length > 0 &&
                        filteredTransfers.every((t) => selectedTransferIds.includes(t.id))
                      }
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedTransferIds(filteredTransfers.map((t) => t.id));
                        } else {
                          setSelectedTransferIds([]);
                        }
                      }}
                      className="rounded border-slate-300"
                    />
                    <span>Chọn tất cả</span>
                  </label>
                  {selectedTransferIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const chosen = filteredTransfers.filter((t) =>
                          selectedTransferIds.includes(t.id)
                        );
                        printBatchWarehouseTransfers(chosen);
                      }}
                      className="inline-flex h-7.5 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-[11px] font-semibold text-white hover:bg-slate-800 whitespace-nowrap cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      In hàng loạt ({selectedTransferIds.length})
                    </button>
                  )}
                </div>
              )}
            </div>

            {filteredTransfers.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                Không có phiếu nhập/xuất kho nào phù hợp bộ lọc.
              </div>
            ) : (
              filteredTransfers.map((tr) => {
                const meta = directionMeta[tr.direction];
                const isOutboundOrInternal =
                  tr.direction === 'outbound_so' || tr.direction === 'internal_transfer';
                const isPending = tr.status === 'pending';

                // Check linked order deposits (prepayments)
                const linkedDepositsTotal = (state.orderDeposits || [])
                  .filter(
                    (d) =>
                      (tr.sourceDocType === 'so' &&
                        d.docType === 'so' &&
                        (d.docId === tr.sourceDocId || d.docCode === tr.sourceDocCode)) ||
                      (tr.sourceDocType === 'po' &&
                        d.docType === 'po' &&
                        (d.docId === tr.sourceDocId || d.docCode === tr.sourceDocCode))
                  )
                  .reduce((s, d) => s + (d.amountVnd || 0), 0);

                // Pre-check available stock & short-shipment detection for pending transfers
                const lineChecks = tr.lines.map((l) => {
                  const hasDraft = receiptDrafts[l.id] !== undefined;
                  const effQty = hasDraft
                    ? receiptDrafts[l.id].doneQty
                    : tr.status === 'done'
                      ? l.doneQty
                      : l.demandQty;
                  const stock = isOutboundOrInternal
                    ? getValidStock(l.sku, tr.warehouseId)
                    : { inWh: 0, total: 0 };
                  const isShortStock = isPending && isOutboundOrInternal && effQty > stock.total + 0.0001;
                  const isPartial = isPending && effQty < l.demandQty;
                  return { line: l, effQty, stock, isShortStock, isPartial };
                });
                const shortStockItems = lineChecks.filter((c) => c.isShortStock);
                const hasAnyPartial = lineChecks.some((c) => c.isPartial);
                const totalEffQty = lineChecks.reduce((s, c) => s + c.effQty, 0);

                return (
                  <div
                    key={tr.id}
                    className={`rounded-lg border bg-white p-4 transition-colors dark:bg-slate-900 ${
                      selectedTransferIds.includes(tr.id)
                        ? 'border-sky-400 ring-1 ring-sky-200 dark:border-sky-600 dark:ring-sky-900/60'
                        : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <input
                            type="checkbox"
                            checked={selectedTransferIds.includes(tr.id)}
                            onChange={() => toggleSelectTransfer(tr.id)}
                            aria-label={`Chọn phiếu ${tr.code} để in hàng loạt`}
                            className="rounded border-slate-300 cursor-pointer"
                          />
                          <span className={`inline-flex items-center gap-1 font-semibold ${meta.tone}`}>
                            {tr.direction === 'inbound_po' ? (
                              <ArrowDownLeft className="h-3.5 w-3.5" />
                            ) : tr.direction === 'outbound_so' ? (
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowLeftRight className="h-3.5 w-3.5" />
                            )}
                            {meta.label}
                          </span>
                          <span className="text-slate-400">·</span>
                          <button
                            type="button"
                            onClick={() => onOpenDetail?.({ type: 'transfer', id: tr.id })}
                            className="font-mono-num font-bold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-sky-700 cursor-pointer dark:text-slate-100 dark:hover:text-sky-400"
                            title="Bấm xem thông tin chi tiết phiếu kho"
                          >
                            {tr.code}
                          </button>
                          {tr.priority === 'urgent' && (
                            <span className="font-semibold text-rose-600 dark:text-rose-400">
                              · Khẩn cấp
                            </span>
                          )}
                          {tr.status === 'cancelled' && (
                            <span className="font-semibold text-slate-500">· Đã hủy / Thay thế</span>
                          )}
                          <span className="text-slate-400">·</span>
                          <button
                            type="button"
                            onClick={() => {
                              if (tr.sourceDocType === 'so') {
                                const so = (state.salesOrders || []).find(
                                  (s) => s.id === tr.sourceDocId || s.code === tr.sourceDocCode
                                );
                                if (so && onOpenDetail) {
                                  onOpenDetail({ type: 'so', id: so.id });
                                  return;
                                }
                              }
                              if (tr.sourceDocType === 'po') {
                                const po = (state.rfqs || []).find(
                                  (r) => r.id === tr.sourceDocId || r.code === tr.sourceDocCode
                                );
                                if (po && onOpenDetail) {
                                  onOpenDetail({ type: 'rfq', id: po.id });
                                  return;
                                }
                              }
                              onNavigateModule(
                                tr.sourceDocType === 'po'
                                  ? 'procurement_rfq'
                                  : tr.sourceDocType === 'so'
                                    ? 'sales_fmcg'
                                    : 'warehouse_wms'
                              );
                            }}
                            className="font-mono-num text-slate-600 underline decoration-slate-300 hover:text-slate-900 cursor-pointer dark:text-slate-300"
                          >
                            CT gốc: {tr.sourceDocCode}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenDetail?.({ type: 'transfer', id: tr.id })}
                          className="mt-1 block text-left text-sm font-semibold text-slate-900 hover:underline cursor-pointer dark:text-slate-100"
                        >
                          {tr.partnerName}
                        </button>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                          <span>
                            Kho: {tr.warehouseName}
                            {tr.destWarehouseName ? ` → ${tr.destWarehouseName}` : ''} · Dự kiến:{' '}
                            <span className="font-mono-num">{tr.scheduledDate}</span>
                            {tr.carrierName ? ` · VC: ${tr.carrierName}` : ''}
                          </span>
                          {linkedDepositsTotal > 0 && (
                            <span className="font-mono-num font-semibold text-indigo-700 dark:text-indigo-400">
                              · {tr.sourceDocType === 'so' ? 'Khách đã cọc' : 'Đã tạm ứng NCC'}:{' '}
                              {fmtVnd(linkedDepositsTotal)}
                            </span>
                          )}
                          {tr.journalCode && (
                            <button
                              type="button"
                              onClick={() => {
                                const je = (state.journalEntries || []).find(
                                  (j) => j.code === tr.journalCode
                                );
                                if (je && onOpenDetail) {
                                  onOpenDetail({ type: 'journal', id: je.id });
                                } else {
                                  onNavigateModule('accounting_gl');
                                }
                              }}
                              className="font-mono-num font-semibold text-emerald-700 hover:underline cursor-pointer dark:text-emerald-400"
                            >
                              · Sổ cái: {tr.journalCode}
                            </button>
                          )}
                          {(() => {
                            const linkedDebt = (state.debtEntries || []).find(
                              (d) => d.sourceDocCode === tr.sourceDocCode
                            );
                            if (!linkedDebt) return null;
                            return (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenDetail
                                    ? onOpenDetail({ type: 'debt', id: linkedDebt.id })
                                    : onNavigateModule('accounting_gl')
                                }
                                className="font-mono-num font-semibold text-amber-700 hover:underline cursor-pointer dark:text-amber-400"
                              >
                                · Công nợ: {linkedDebt.code} (Còn {fmtVnd(linkedDebt.remainingAmountVnd)})
                              </button>
                            );
                          })()}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenDetail?.({ type: 'transfer', id: tr.id })}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <Package className="h-3.5 w-3.5" />
                          Chi tiết phiếu
                        </button>
                        <button
                          type="button"
                          onClick={() => printWarehouseTransferDocument(tr)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          In phiếu
                        </button>
                        {tr.status === 'done' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-4 w-4" />
                            Đã ghi thẻ kho
                          </span>
                        ) : tr.status === 'cancelled' ? (
                          <span className="text-xs font-medium text-slate-400">Đã hủy</span>
                        ) : (
                          <button
                            type="button"
                            disabled={busy || shortStockItems.length > 0 || totalEffQty <= 0}
                            title={
                              shortStockItems.length > 0
                                ? 'Không đủ tồn kho khả dụng — vui lòng điều chỉnh SL thực xuất khớp tồn thực tế'
                                : undefined
                            }
                            onClick={() => {
                              const payloadLines = tr.lines.map((l) => {
                                const d = receiptDrafts[l.id];
                                return d !== undefined
                                  ? {
                                      id: l.id,
                                      doneQty: d.doneQty,
                                      lotNumber: d.lotNumber,
                                      mfgDate: d.mfgDate,
                                      expiryDate: d.expiryDate,
                                    }
                                  : { id: l.id, doneQty: l.demandQty };
                              });
                              runMutation(
                                `/api/erp/wms/transfers/${tr.id}/validate`,
                                'POST',
                                {
                                  lines: payloadLines,
                                  createBackorder: Boolean(backorderByTransfer[tr.id]),
                                },
                                `Đã hoàn tất phiếu kho ${tr.code} theo SL thực tế, cập nhật XNT, công nợ & bút toán Kế toán.`
                              );
                            }}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-45 whitespace-nowrap cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {meta.actionLabel}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Pre-Shipment Stock Shortage Banner */}
                    {shortStockItems.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                        <div className="flex items-center gap-1.5">
                          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                          <span>
                            <strong>Thiếu tồn kho trước khi xuất:</strong>{' '}
                            {shortStockItems
                              .map((c) => `${c.line.sku} (cần ${c.effQty}, tồn còn hạn ${c.stock.total})`)
                              .join(' · ')}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const nextDrafts = { ...receiptDrafts };
                            for (const c of lineChecks) {
                              const prev = nextDrafts[c.line.id] || {
                                lotNumber: c.line.lotNumber || '',
                                mfgDate: c.line.mfgDate || new Date().toISOString().slice(0, 10),
                                expiryDate: c.line.expiryDate || '',
                                doneQty: c.line.demandQty,
                              };
                              nextDrafts[c.line.id] = {
                                ...prev,
                                doneQty: Math.min(c.line.demandQty, Math.floor(c.stock.total)),
                              };
                            }
                            setReceiptDrafts(nextDrafts);
                            setBackorderByTransfer((p) => ({ ...p, [tr.id]: true }));
                          }}
                          className="rounded-md bg-rose-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-800 cursor-pointer shrink-0"
                        >
                          Khớp theo tồn thực tế
                        </button>
                      </div>
                    )}

                    {/* Partial Quantity Backorder Option */}
                    {isPending && hasAnyPartial && (tr.direction === 'inbound_po' || tr.direction === 'outbound_so') && (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-1.5 text-[11px] text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-300">
                        <span>
                          SL thực hiện ít hơn SL đặt hàng — Công nợ ({tr.direction === 'outbound_so' ? 'AR 131' : 'AP 331'}) sẽ chỉ ghi nhận theo <strong>SL thực tế</strong> và tự cấn trừ tiền cọc.
                        </span>
                        <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer select-none shrink-0">
                          <input
                            type="checkbox"
                            checked={Boolean(backorderByTransfer[tr.id])}
                            onChange={(e) =>
                              setBackorderByTransfer((p) => ({ ...p, [tr.id]: e.target.checked }))
                            }
                            className="rounded border-amber-400"
                          />
                          Tách phiếu phần thiếu (Backorder)
                        </label>
                      </div>
                    )}

                    {/* Line items with editable Actual Qty for ALL pending transfers + Lot/HSD for PO Inbound */}
                    <div className="mt-3 overflow-x-auto rounded border border-slate-200 dark:border-slate-800">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-500 dark:bg-slate-950">
                          <tr>
                            <th className="px-2.5 py-1.5 font-medium">SKU / Hàng hóa</th>
                            <th className="px-2.5 py-1.5 font-medium">Số Lô (Lot)</th>
                            <th className="px-2.5 py-1.5 font-medium">Hạn SD (HSD)</th>
                            {isOutboundOrInternal && isPending && (
                              <th className="px-2.5 py-1.5 text-right font-medium">Tồn khả dụng</th>
                            )}
                            <th className="px-2.5 py-1.5 text-right font-medium">SL Đặt</th>
                            <th className="px-2.5 py-1.5 text-right font-medium">SL Thực tế</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                          {lineChecks.map(({ line: l, effQty, stock, isShortStock }) => {
                            const draft = receiptDrafts[l.id] || {
                              lotNumber: l.lotNumber || '',
                              mfgDate: l.mfgDate || new Date().toISOString().slice(0, 10),
                              expiryDate: l.expiryDate || '',
                              doneQty: l.doneQty > 0 ? l.doneQty : l.demandQty,
                            };
                            const lotEditable = isPending && tr.direction === 'inbound_po';
                            return (
                              <tr key={l.id} className={isShortStock ? 'bg-rose-50/50 dark:bg-rose-950/20' : ''}>
                                <td className="px-2.5 py-2">
                                  <span className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                                    {l.sku}
                                  </span>{' '}
                                  — {l.productName}
                                </td>
                                <td className="px-2.5 py-1.5">
                                  {lotEditable ? (
                                    <input
                                      type="text"
                                      value={draft.lotNumber}
                                      onChange={(e) =>
                                        setReceiptDrafts((p) => ({
                                          ...p,
                                          [l.id]: { ...draft, lotNumber: e.target.value },
                                        }))
                                      }
                                      className="h-7 w-28 rounded border border-slate-200 bg-white px-1.5 font-mono-num text-[11px] dark:border-slate-700 dark:bg-slate-950"
                                    />
                                  ) : (
                                    <span className="font-mono-num text-slate-600 dark:text-slate-400">
                                      {l.lotNumber || 'Tự động FEFO'}
                                    </span>
                                  )}
                                </td>
                                <td className="px-2.5 py-1.5">
                                  {lotEditable ? (
                                    <input
                                      type="date"
                                      value={draft.expiryDate}
                                      onChange={(e) =>
                                        setReceiptDrafts((p) => ({
                                          ...p,
                                          [l.id]: { ...draft, expiryDate: e.target.value },
                                        }))
                                      }
                                      className="h-7 rounded border border-slate-200 bg-white px-1.5 font-mono-num text-[11px] dark:border-slate-700 dark:bg-slate-950"
                                    />
                                  ) : (
                                    <span className="font-mono-num text-slate-600 dark:text-slate-400">
                                      {l.expiryDate || '—'}
                                    </span>
                                  )}
                                </td>
                                {isOutboundOrInternal && isPending && (
                                  <td className="px-2.5 py-2 text-right font-mono-num tabular-nums">
                                    <span
                                      className={
                                        isShortStock
                                          ? 'font-bold text-rose-600 dark:text-rose-400'
                                          : 'font-semibold text-emerald-700 dark:text-emerald-400'
                                      }
                                    >
                                      {stock.total.toLocaleString('vi-VN')} {l.unit}
                                    </span>
                                  </td>
                                )}
                                <td className="px-2.5 py-2 text-right font-mono-num tabular-nums">
                                  {l.demandQty.toLocaleString('vi-VN')} {l.unit}
                                </td>
                                <td className="px-2.5 py-1.5 text-right font-mono-num tabular-nums">
                                  {isPending ? (
                                    <input
                                      type="number"
                                      min={0}
                                      max={isOutboundOrInternal ? l.demandQty : undefined}
                                      value={effQty}
                                      onChange={(e) => {
                                        const raw = Math.max(0, Number(e.target.value) || 0);
                                        const bounded = isOutboundOrInternal
                                          ? Math.min(l.demandQty, raw)
                                          : raw;
                                        setReceiptDrafts((p) => ({
                                          ...p,
                                          [l.id]: { ...draft, doneQty: bounded },
                                        }));
                                      }}
                                      className={`h-7 w-20 rounded border px-1.5 text-right font-mono-num text-[11px] dark:bg-slate-950 ${
                                        isShortStock
                                          ? 'border-rose-400 bg-rose-50 text-rose-800 dark:border-rose-700 dark:text-rose-300'
                                          : 'border-slate-200 bg-white dark:border-slate-700'
                                      }`}
                                    />
                                  ) : (
                                    <span className="font-semibold">
                                      {l.doneQty.toLocaleString('vi-VN')} {l.unit}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: EXPIRY & NEAR-EXPIRY FEFO MONITOR */}
      {tab === 'expiry' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-2.5 text-xs">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Package className="h-4 w-4 text-slate-500" />
              Khai báo / Nhập Lô hàng & Hạn sử dụng
            </div>
            <input
              type="text"
              value={lotSku}
              onChange={(e) => setLotSku(e.target.value)}
              placeholder="Mã SKU (VD: FMCG-SUA-CHUA-12)"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="text"
              value={lotName}
              onChange={(e) => setLotName(e.target.value)}
              placeholder="Tên hàng hóa / Nguyên liệu F&B"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <select
              value={lotWhId}
              onChange={(e) => setLotWhId(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={lotNo}
                onChange={(e) => setLotNo(e.target.value)}
                placeholder="Số lô (VD: LOT-2612)"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="text"
                value={lotUnit}
                onChange={(e) => setLotUnit(e.target.value)}
                placeholder="ĐVT (thùng, hộp)"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-500">Ngày SX (NSX)</label>
                <input
                  type="date"
                  value={lotMfg}
                  onChange={(e) => setLotMfg(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-500">Hạn sử dụng (HSD)</label>
                <input
                  type="date"
                  value={lotExp}
                  onChange={(e) => setLotExp(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-500">Số lượng</label>
                <input
                  type="number"
                  min={1}
                  value={lotQty}
                  onChange={(e) => setLotQty(Number(e.target.value) || 1)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-500">Giá vốn (đ)</label>
                <input
                  type="number"
                  min={0}
                  value={lotCost}
                  onChange={(e) => setLotCost(Number(e.target.value) || 0)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-500">Tồn min</label>
                <input
                  type="number"
                  min={0}
                  value={lotMinStock}
                  onChange={(e) => setLotMinStock(Number(e.target.value) || 0)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const ok = await runMutation(
                  '/api/erp/wms/lots',
                  'POST',
                  {
                    sku: lotSku,
                    productName: lotName,
                    warehouseId: lotWhId,
                    lotNumber: lotNo,
                    unit: lotUnit,
                    qtyOnHand: lotQty,
                    unitCostVnd: lotCost,
                    mfgDate: lotMfg,
                    expiryDate: lotExp,
                    minStockQty: lotMinStock,
                  },
                  'Đã ghi nhận lô hàng mới vào hệ thống theo dõi hạn sử dụng FEFO.'
                );
                if (ok) {
                  setLotSku('');
                  setLotName('');
                  setLotNo('');
                }
              }}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
            >
              <Plus className="h-3.5 w-3.5" />
              Lưu Lô hàng & Hạn SD
            </button>
          </div>

          <div className="lg:col-span-8 space-y-3">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit dark:bg-slate-800">
              {(
                [
                  { id: 'all', label: 'Tất cả lô còn tồn' },
                  { id: 'expired', label: 'Đã hết hạn' },
                  { id: 'critical', label: 'Khẩn cấp ≤ 15 ngày' },
                  { id: 'near_expiry', label: 'Cận date ≤ 45 ngày' },
                  { id: 'safe', label: 'An toàn' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setExpiryFilter(f.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    expiryFilter === f.id
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">Sản phẩm / Lô</th>
                    <th className="px-3 py-2.5 font-semibold">Kho / Chi nhánh</th>
                    <th className="px-3 py-2.5 font-semibold">Hạn SD (HSD)</th>
                    <th className="px-3 py-2.5 font-semibold">Cảnh báo FEFO</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Tồn lô</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Xử lý</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredExpiryLots.map((lot) => {
                    const { status, daysLeft } = classifyExpiry(lot);
                    return (
                      <tr key={lot.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={resolveErpProductImage({
                                ...catalogBySku.get(lot.sku.toUpperCase()),
                                sku: lot.sku,
                                productName: lot.productName,
                                category: lot.category,
                              })}
                              alt={lot.productName}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="h-9 w-9 shrink-0 rounded-md border border-slate-200 bg-slate-50 object-cover dark:border-slate-700 dark:bg-slate-800"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                {lot.productName}
                              </div>
                              <div className="font-mono-num text-[11px] text-slate-500">
                                {lot.sku} · {lot.lotNumber} · NSX: {lot.mfgDate}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                          {lot.warehouseName}
                        </td>
                        <td className="px-3 py-2.5 font-mono-num font-semibold tabular-nums">
                          {lot.expiryDate}
                        </td>
                        <td className="px-3 py-2.5 font-semibold">
                          {status === 'expired' && (
                            <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Đã hết hạn ({Math.abs(daysLeft)} ngày)
                            </span>
                          )}
                          {status === 'critical' && (
                            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Khẩn cấp — còn {daysLeft} ngày
                            </span>
                          )}
                          {status === 'near_expiry' && (
                            <span className="text-sky-700 dark:text-sky-400">
                              Cận date — còn {daysLeft} ngày
                            </span>
                          )}
                          {status === 'safe' && (
                            <span className="text-emerald-700 dark:text-emerald-400">
                              An toàn — còn {daysLeft} ngày
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-num font-semibold tabular-nums">
                          {lot.qtyOnHand.toLocaleString('vi-VN')} {lot.unit}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {status === 'expired' && isManager ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runMutation(
                                  `/api/erp/wms/lots/${lot.id}/scrap`,
                                  'POST',
                                  {},
                                  `Đã xuất hủy lô hết hạn ${lot.lotNumber} và hạch toán TK 811/156.`
                                )
                              }
                              className="inline-flex h-7 items-center gap-1 rounded-md bg-rose-600 px-2.5 text-[11px] font-semibold text-white hover:bg-rose-700 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                              Xuất hủy (811/156)
                            </button>
                          ) : status === 'critical' || status === 'near_expiry' ? (
                            <button
                              type="button"
                              onClick={() => onNavigateModule('sales_fmcg')}
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                            >
                              Đẩy bán xả hàng
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">Ưu tiên FEFO</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: BÁO CÁO XUẤT - NHẬP - TỒN (XNT) */}
      {tab === 'xnt' && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2.5 font-semibold">SKU / Tên hàng hóa</th>
                <th className="px-3 py-2.5 font-semibold">Kho / Chi nhánh</th>
                <th className="px-3 py-2.5 text-right font-semibold">Tồn đầu kỳ</th>
                <th className="px-3 py-2.5 text-right font-semibold">Nhập kỳ</th>
                <th className="px-3 py-2.5 text-right font-semibold">Xuất kỳ</th>
                <th className="px-3 py-2.5 text-right font-semibold">Tồn cuối kỳ</th>
                <th className="px-3 py-2.5 text-right font-semibold">Giá trị tồn</th>
                <th className="px-3 py-2.5 text-right font-semibold">Cảnh báo tồn min</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {xntRows.map((r) => {
                const usableQty = Math.max(0, r.closingQty - r.expiredQty);
                const lowStock = usableQty < r.minStockQty;
                return (
                  <tr key={r.key} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={resolveErpProductImage({
                            ...catalogBySku.get(r.sku.toUpperCase()),
                            sku: r.sku,
                            productName: r.productName,
                          })}
                          alt={r.productName}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="h-9 w-9 shrink-0 rounded-md border border-slate-200 bg-slate-50 object-cover dark:border-slate-700 dark:bg-slate-800"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{r.productName}</div>
                          <div className="font-mono-num text-[11px] text-slate-500">
                            {r.sku} · ĐVT: {r.unit}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">{r.warehouseName}</td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">
                      {r.openingQty.toLocaleString('vi-VN')}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums text-emerald-700 dark:text-emerald-400">
                      +{r.inQty.toLocaleString('vi-VN')}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums text-rose-600 dark:text-rose-400">
                      -{r.outQty.toLocaleString('vi-VN')}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num font-bold tabular-nums text-slate-900 dark:text-white">
                      {r.closingQty.toLocaleString('vi-VN')}
                      {r.expiredQty > 0 && (
                        <div className="text-[10px] font-medium text-rose-600">
                          ({r.expiredQty} hết hạn)
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums font-medium">
                      {fmtVnd(r.closingValueVnd)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {lowStock ? (
                        <div className="flex flex-col items-end gap-1">
                          <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                            Thiếu tồn ({usableQty}/{r.minStockQty})
                          </span>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runMutation(
                                '/api/erp/wms/reorder-rfq',
                                'POST',
                                {
                                  sku: r.sku,
                                  productName: r.productName,
                                  qty: Math.max(r.minStockQty * 2 - usableQty, 20),
                                  unit: r.unit,
                                  unitCostVnd: r.avgCostVnd,
                                },
                                `Đã tạo Yêu cầu báo giá (RFQ) đặt bổ sung ${r.productName} sang phòng Mua hàng.`
                              )
                            }
                            className="inline-flex h-6.5 items-center gap-1 rounded border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                          >
                            <ShoppingBag className="h-3 w-3" />
                            Đặt mua (RFQ)
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                          Đủ tồn (Min {r.minStockQty})
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 4: STOCK MOVES AUDIT LEDGER */}
      {tab === 'moves' && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Ngày / Mã thẻ</th>
                <th className="px-3 py-2.5 font-semibold">Nghiệp vụ / CT gốc</th>
                <th className="px-3 py-2.5 font-semibold">Sản phẩm / Lô</th>
                <th className="px-3 py-2.5 font-semibold">Kho</th>
                <th className="px-3 py-2.5 text-right font-semibold">Nhập</th>
                <th className="px-3 py-2.5 text-right font-semibold">Xuất</th>
                <th className="px-3 py-2.5 text-right font-semibold">Giá trị vốn</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {stockMoves
                .filter((m) => selectedWhId === 'all' || m.warehouseId === selectedWhId)
                .map((m) => (
                  <tr key={m.id}>
                    <td className="px-3 py-2 font-mono-num">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">{m.code}</div>
                      <div className="text-[11px] text-slate-500">{m.date}</div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap items-center gap-1 font-medium text-slate-800 dark:text-slate-200">
                        <ErpDocLink code={m.referenceCode} fallbackModule="warehouse_wms" className="text-xs" />
                        <span>· {m.partnerName}</span>
                      </div>
                      <div className="text-[11px] text-slate-500">{m.note || m.type}</div>
                    </td>
                    <td className="px-3 py-2">
                      <div>{m.productName}</div>
                      <div className="font-mono-num text-[11px] text-slate-500">
                        {m.sku} · {m.lotNumber}
                        {m.expiryDate ? ` · HSD ${m.expiryDate}` : ''}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Warehouse className="h-3 w-3 opacity-60" />
                        {m.warehouseName}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right font-mono-num tabular-nums text-emerald-700 dark:text-emerald-400">
                      {m.qtyIn > 0 ? `+${m.qtyIn.toLocaleString('vi-VN')}` : '—'}
                    </td>
                    <td className="px-3 py-2 text-right font-mono-num tabular-nums text-rose-600 dark:text-rose-400">
                      {m.qtyOut > 0 ? `-${m.qtyOut.toLocaleString('vi-VN')}` : '—'}
                    </td>
                    <td className="px-3 py-2 text-right font-mono-num tabular-nums font-medium">
                      {fmtVnd(m.totalCostVnd)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {(tab === 'bins' || tab === 'uom' || tab === 'reserve_wave' || tab === 'trace_aging') && (
        <ErpWmsProTabs
          subTab={tab}
          state={state}
          onStateChange={onStateChange}
        />
      )}

      {tab === 'wms_3pl' && <ErpWms3plWavePanel />}
    </div>
  );
};

export default ErpWarehouseWmsPanel;
