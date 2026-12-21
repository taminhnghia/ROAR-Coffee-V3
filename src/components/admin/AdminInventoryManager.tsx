import React, { useCallback, useEffect, useMemo, useState } from 'react';
import * as XLSX from '../../lib/spreadsheetService';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Boxes,
  Check,
  Download,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';
import { resolveMediaUrl } from '../../lib/media';
import { formatVndNumber } from '../../lib/currencyFormat';

interface InventoryProductRow {
  id: number;
  slug: string;
  sku: string;
  name_vi: string;
  name_en: string;
  category: string;
  price_vnd: number;
  inventory: number;
  low_stock_threshold: number;
  status: string;
  image_key: string;
  sold30d: number;
  daysOfSupply: number | null;
  stockState: 'out' | 'low' | 'healthy';
}

interface InventoryLogRow {
  id: number;
  product_id: number;
  sku: string;
  product_name: string;
  delta: number;
  previous_qty: number;
  new_qty: number;
  reason: string;
  note: string;
  actor_email: string;
  created_at: string;
}

interface AdminInventoryManagerProps {
  onStockChanged?: () => Promise<void> | void;
}

const CATEGORY_VI_MAP: Record<string, string> = {
  roasted: 'Cà phê Rang xay',
  roasted_beans: 'Cà phê Hạt rang (kg)',
  drip_bag: 'Cà phê phin giấy',
  green_bean: 'Cà phê Nhân xanh B2B',
  instant: 'Cà phê Hòa tan',
  nuts_snacks_cacao: 'Hạt, Đồ ăn nhẹ & Cacao',
  pepper: 'Tiêu Tây Nguyên',
  gift_voucher: 'Gift Voucher & Quà tặng',
};

const REASON_VI_MAP: Record<string, string> = {
  initial_seed: 'Khởi tạo kho ban đầu',
  restock: 'Nhập kho',
  order_deduct: 'Xuất bán đơn hàng',
  order_cancel_restock: 'Hoàn kho hủy đơn',
  order: 'Xuất bán đơn hàng',
  audit_adjust: 'Kiểm kê điều chỉnh',
  damaged: 'Xuất hao hụt / Hàng mẫu',
};

export const AdminInventoryManager: React.FC<AdminInventoryManagerProps> = ({ onStockChanged }) => {
  const { lang, t } = useI18n();
  const { apiFetch, showToast } = useStore();

  const [loading, setLoading] = useState(true);
  const [kpis, setKpis] = useState({
    totalSkus: 0,
    totalUnits: 0,
    totalStockValueVnd: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
  });
  const [items, setItems] = useState<InventoryProductRow[]>([]);
  const [logs, setLogs] = useState<InventoryLogRow[]>([]);

  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState<'all' | 'low' | 'out' | 'healthy'>('all');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  // Excel Export Panel state
  const [exportOpen, setExportOpen] = useState(false);
  const [exportScope, setExportScope] = useState<'all' | 'filtered'>('all');
  const [costRatioPct, setCostRatioPct] = useState<number>(60);
  const [exporting, setExporting] = useState(false);

  // Detailed Adjust Modal
  const [adjustTarget, setAdjustTarget] = useState<InventoryProductRow | null>(null);
  const [exactQty, setExactQty] = useState('');
  const [thresholdDraft, setThresholdDraft] = useState('15');
  const [reasonDraft, setReasonDraft] = useState<'restock' | 'audit_adjust' | 'damaged'>('restock');
  const [noteDraft, setNoteDraft] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/admin/inventory/overview');
      if (res.ok) {
        const d = await res.json();
        if (d.kpis) setKpis(d.kpis);
        setItems(Array.isArray(d.items) ? d.items : []);
        setLogs(Array.isArray(d.logs) ? d.logs : []);
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (stateFilter !== 'all' && it.stockState !== stateFilter) return false;
      if (!q) return true;
      return `${it.sku} ${it.name_vi} ${it.name_en} ${it.category}`.toLowerCase().includes(q);
    });
  }, [items, search, stateFilter]);

  // Aggregate inbound / outbound movement per SKU from inventory logs
  const movementByProductId = useMemo(() => {
    const map = new Map<number, { inQty: number; outQty: number; logCount: number }>();
    for (const lg of logs) {
      const prev = map.get(lg.product_id) || { inQty: 0, outQty: 0, logCount: 0 };
      const delta = Number(lg.delta || 0);
      if (delta > 0) prev.inQty += delta;
      else if (delta < 0) prev.outQty += Math.abs(delta);
      prev.logCount += 1;
      map.set(lg.product_id, prev);
    }
    return map;
  }, [logs]);

  const handleExportInventoryExcel = (format: 'xlsx' | 'csv' = 'xlsx') => {
    const targetItems = exportScope === 'filtered' ? filtered : items;
    if (targetItems.length === 0) {
      showToast(t('Không có dữ liệu tồn kho để xuất báo cáo.', 'No inventory items to export.'));
      return;
    }

    setExporting(true);
    try {
      const ratio = Math.max(0, Math.min(100, Number(costRatioPct) || 60)) / 100;
      const itemById = new Map(items.map((it) => [it.id, it]));
      const targetIds = new Set(targetItems.map((it) => it.id));
      const targetLogs = exportScope === 'filtered' ? logs.filter((lg) => targetIds.has(lg.product_id)) : logs;

      const totalStockUnits = targetItems.reduce((s, it) => s + Number(it.inventory || 0), 0);
      const totalRetailValuation = targetItems.reduce(
        (s, it) => s + Number(it.inventory || 0) * Number(it.price_vnd || 0),
        0
      );
      const totalCostValuation = Math.round(totalRetailValuation * ratio);

      let sumBegin = 0;
      let sumIn = 0;
      let sumOut = 0;
      let sumSold30d = 0;

      // Sheet 2: Detailed Xuất - Nhập - Tồn & Định giá tồn kho
      const xntRows = targetItems.map((it, idx) => {
        const mv = movementByProductId.get(it.id) || { inQty: 0, outQty: 0, logCount: 0 };
        const endQty = Number(it.inventory || 0);
        // Include 30d sales if outbound log was not captured separately
        const outQty = Math.max(mv.outQty, Number(it.sold30d || 0));
        const inQty = mv.inQty;
        const beginQty = Math.max(0, endQty - inQty + outQty);
        const unitPrice = Number(it.price_vnd || 0);
        const retailVal = endQty * unitPrice;
        const costVal = Math.round(retailVal * ratio);
        const sharePct = totalRetailValuation > 0 ? Number(((retailVal / totalRetailValuation) * 100).toFixed(2)) : 0;

        sumBegin += beginQty;
        sumIn += inQty;
        sumOut += outQty;
        sumSold30d += Number(it.sold30d || 0);

        const stateLabel =
          it.stockState === 'out'
            ? t('Hết hàng', 'Out of Stock')
            : it.stockState === 'low'
              ? t('Sắp hết', 'Low Stock')
              : t('Ổn định', 'Healthy');

        return {
          [t('STT', 'No.')]: idx + 1,
          [t('Mã SKU', 'SKU')]: it.sku,
          [t('Tên sản phẩm', 'Product Name')]: lang === 'en' ? it.name_en : it.name_vi,
          [t('Danh mục', 'Category')]: CATEGORY_VI_MAP[it.category] || it.category,
          [t('Trạng thái tồn', 'Stock Status')]: stateLabel,
          [t('Tồn đầu kỳ', 'Opening Stock')]: beginQty,
          [t('Nhập kho (+)', 'Stock In (+)')]: inQty,
          [t('Xuất kho (-)', 'Stock Out (-)')]: outQty,
          [t('Tồn cuối kỳ', 'Closing Stock')]: endQty,
          [t('Bán 30 ngày', '30d Sold')]: Number(it.sold30d || 0),
          [t('Ngưỡng cảnh báo', 'Low Alert ≤')]: Number(it.low_stock_threshold || 0),
          [t('Đơn giá niêm yết (VND)', 'Unit Price (VND)')]: unitPrice,
          [t('Định giá theo giá bán (VND)', 'Retail Valuation (VND)')]: retailVal,
          [t(`Định giá vốn ước tính ${Math.round(ratio * 100)}% (VND)`, `Est. Cost Valuation ${Math.round(ratio * 100)}% (VND)`)]: costVal,
          [t('Tỷ trọng giá trị (%)', 'Value Share (%)')]: sharePct,
        };
      });

      // Append grand total row to XNT sheet
      xntRows.push({
        [t('STT', 'No.')]: '' as any,
        [t('Mã SKU', 'SKU')]: t('TỔNG CỘNG', 'TOTAL'),
        [t('Tên sản phẩm', 'Product Name')]: `${targetItems.length} SKU`,
        [t('Danh mục', 'Category')]: '',
        [t('Trạng thái tồn', 'Stock Status')]: '',
        [t('Tồn đầu kỳ', 'Opening Stock')]: sumBegin,
        [t('Nhập kho (+)', 'Stock In (+)')]: sumIn,
        [t('Xuất kho (-)', 'Stock Out (-)')]: sumOut,
        [t('Tồn cuối kỳ', 'Closing Stock')]: totalStockUnits,
        [t('Bán 30 ngày', '30d Sold')]: sumSold30d,
        [t('Ngưỡng cảnh báo', 'Low Alert ≤')]: '' as any,
        [t('Đơn giá niêm yết (VND)', 'Unit Price (VND)')]: '' as any,
        [t('Định giá theo giá bán (VND)', 'Retail Valuation (VND)')]: totalRetailValuation,
        [t(`Định giá vốn ước tính ${Math.round(ratio * 100)}% (VND)`, `Est. Cost Valuation ${Math.round(ratio * 100)}% (VND)`)]: totalCostValuation,
        [t('Tỷ trọng giá trị (%)', 'Value Share (%)')]: totalRetailValuation > 0 ? 100 : 0,
      });

      const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');

      if (format === 'csv') {
        const wsCsv = XLSX.utils.json_to_sheet(xntRows);
        const csvStr = XLSX.utils.sheet_to_csv(wsCsv);
        const blob = new Blob(['\uFEFF' + csvStr], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ROAR_Xuat_Nhap_Ton_Dinh_Gia_${dateStamp}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast(t('Đã xuất file CSV Xuất - Nhập - Tồn & Định giá kho!', 'Exported Inventory XNT & Valuation CSV!'));
        return;
      }

      // Sheet 1: Executive Summary + Category Valuation Breakdown
      const categoryMap = new Map<string, { skus: number; units: number; retailVal: number; costVal: number }>();
      for (const it of targetItems) {
        const catName = CATEGORY_VI_MAP[it.category] || it.category || 'Khác';
        const prev = categoryMap.get(catName) || { skus: 0, units: 0, retailVal: 0, costVal: 0 };
        const qty = Number(it.inventory || 0);
        const val = qty * Number(it.price_vnd || 0);
        prev.skus += 1;
        prev.units += qty;
        prev.retailVal += val;
        prev.costVal += Math.round(val * ratio);
        categoryMap.set(catName, prev);
      }

      const lowCnt = targetItems.filter((it) => it.stockState === 'low').length;
      const outCnt = targetItems.filter((it) => it.stockState === 'out').length;

      const summaryRows: Array<Record<string, any>> = [
        { [t('Chỉ tiêu báo cáo', 'Report Metric')]: t('Đơn vị lập báo cáo', 'Entity'), [t('Giá trị', 'Value')]: 'ROAR COFFEE® — Admin CMS', [t('Ghi chú', 'Notes')]: '' },
        { [t('Chỉ tiêu báo cáo', 'Report Metric')]: t('Thời điểm xuất báo cáo', 'Exported At'), [t('Giá trị', 'Value')]: new Date().toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN'), [t('Ghi chú', 'Notes')]: '' },
        { [t('Chỉ tiêu báo cáo', 'Report Metric')]: t('Phạm vi dữ liệu', 'Scope'), [t('Giá trị', 'Value')]: exportScope === 'filtered' ? t('Theo bộ lọc hiện tại', 'Current Filtered View') : t('Toàn bộ kho hàng', 'Full Warehouse'), [t('Ghi chú', 'Notes')]: `${targetItems.length} SKU` },
        { [t('Chỉ tiêu báo cáo', 'Report Metric')]: t('Tổng số lượng tồn cuối kỳ', 'Total Closing Units'), [t('Giá trị', 'Value')]: totalStockUnits, [t('Ghi chú', 'Notes')]: `${formatVndNumber(totalStockUnits)} ${t('đơn vị', 'units')}` },
        { [t('Chỉ tiêu báo cáo', 'Report Metric')]: t('Tổng nhập kho trong kỳ (+)', 'Total Stock In (+)'), [t('Giá trị', 'Value')]: sumIn, [t('Ghi chú', 'Notes')]: `+${formatVndNumber(sumIn)}` },
        { [t('Chỉ tiêu báo cáo', 'Report Metric')]: t('Tổng xuất kho / bán trong kỳ (-)', 'Total Stock Out (-)'), [t('Giá trị', 'Value')]: sumOut, [t('Ghi chú', 'Notes')]: `-${formatVndNumber(sumOut)}` },
        { [t('Chỉ tiêu báo cáo', 'Report Metric')]: t('Tổng định giá tồn kho (Giá niêm yết VND)', 'Total Inventory Value (Retail VND)'), [t('Giá trị', 'Value')]: totalRetailValuation, [t('Ghi chú', 'Notes')]: `${formatVndNumber(totalRetailValuation)}₫` },
        { [t('Chỉ tiêu báo cáo', 'Report Metric')]: t(`Tổng định giá vốn ước tính (${Math.round(ratio * 100)}% giá bán)`, `Est. Cost Basis Valuation (${Math.round(ratio * 100)}%)`), [t('Giá trị', 'Value')]: totalCostValuation, [t('Ghi chú', 'Notes')]: `${formatVndNumber(totalCostValuation)}₫` },
        { [t('Chỉ tiêu báo cáo', 'Report Metric')]: t('SKU sắp hết hàng (Cảnh báo)', 'Low-Stock SKUs'), [t('Giá trị', 'Value')]: lowCnt, [t('Ghi chú', 'Notes')]: '' },
        { [t('Chỉ tiêu báo cáo', 'Report Metric')]: t('SKU hết hàng (= 0)', 'Out-of-Stock SKUs'), [t('Giá trị', 'Value')]: outCnt, [t('Ghi chú', 'Notes')]: '' },
        { [t('Chỉ tiêu báo cáo', 'Report Metric')]: '', [t('Giá trị', 'Value')]: '', [t('Ghi chú', 'Notes')]: '' },
        { [t('Chỉ tiêu báo cáo', 'Report Metric')]: t('PHÂN BỔ ĐỊNH GIÁ TỒN KHO THEO DANH MỤC', 'INVENTORY VALUATION BY CATEGORY'), [t('Giá trị', 'Value')]: t('Giá trị niêm yết (VND)', 'Retail Value (VND)'), [t('Ghi chú', 'Notes')]: t('Số SKU · Tồn kho · Tỷ trọng', 'SKUs · Units · Share') },
        ...Array.from(categoryMap.entries())
          .sort((a, b) => b[1].retailVal - a[1].retailVal)
          .map(([catName, stat]) => {
            const pct = totalRetailValuation > 0 ? ((stat.retailVal / totalRetailValuation) * 100).toFixed(1) : '0.0';
            return {
              [t('Chỉ tiêu báo cáo', 'Report Metric')]: catName,
              [t('Giá trị', 'Value')]: stat.retailVal,
              [t('Ghi chú', 'Notes')]: `${stat.skus} SKU · ${formatVndNumber(stat.units)} đv · ${pct}% · Vốn ~${formatVndNumber(stat.costVal)}₫`,
            };
          }),
      ];

      // Sheet 3: Sổ chi tiết phiếu Xuất / Nhập / Kiểm kê
      const logRows =
        targetLogs.length > 0
          ? targetLogs.map((lg, idx) => {
              const prod = itemById.get(lg.product_id);
              const unitPrice = Number(prod?.price_vnd || 0);
              const delta = Number(lg.delta || 0);
              return {
                [t('STT', 'No.')]: idx + 1,
                [t('Thời gian', 'Timestamp')]: lg.created_at,
                [t('Mã SKU', 'SKU')]: lg.sku,
                [t('Tên sản phẩm', 'Product Name')]: lg.product_name,
                [t('Loại phiếu', 'Movement Type')]:
                  REASON_VI_MAP[lg.reason] || (delta >= 0 ? t('Nhập kho', 'Stock In') : t('Xuất kho', 'Stock Out')),
                [t('Biến động (+/-)', 'Delta (+/-)')]: delta,
                [t('Tồn trước', 'Previous Qty')]: Number(lg.previous_qty || 0),
                [t('Tồn sau', 'New Qty')]: Number(lg.new_qty || 0),
                [t('Đơn giá (VND)', 'Unit Price (VND)')]: unitPrice,
                [t('Giá trị biến động (VND)', 'Movement Value (VND)')]: delta * unitPrice,
                [t('Ghi chú', 'Note')]: lg.note || '',
                [t('Người thực hiện', 'Actor')]: lg.actor_email || '',
              };
            })
          : [
              {
                [t('STT', 'No.')]: 1,
                [t('Thời gian', 'Timestamp')]: '',
                [t('Mã SKU', 'SKU')]: '',
                [t('Tên sản phẩm', 'Product Name')]: t('Chưa có phiếu xuất/nhập kho trong kỳ', 'No stock movement logs yet'),
                [t('Loại phiếu', 'Movement Type')]: '',
                [t('Biến động (+/-)', 'Delta (+/-)')]: 0,
                [t('Tồn trước', 'Previous Qty')]: 0,
                [t('Tồn sau', 'New Qty')]: 0,
                [t('Đơn giá (VND)', 'Unit Price (VND)')]: 0,
                [t('Giá trị biến động (VND)', 'Movement Value (VND)')]: 0,
                [t('Ghi chú', 'Note')]: '',
                [t('Người thực hiện', 'Actor')]: '',
              },
            ];

      const wb = XLSX.utils.book_new();
      const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
      wsSummary['!cols'] = [{ wch: 44 }, { wch: 24 }, { wch: 42 }];

      const wsXnt = XLSX.utils.json_to_sheet(xntRows);
      wsXnt['!cols'] = [
        { wch: 6 },
        { wch: 18 },
        { wch: 36 },
        { wch: 22 },
        { wch: 14 },
        { wch: 12 },
        { wch: 13 },
        { wch: 13 },
        { wch: 13 },
        { wch: 12 },
        { wch: 14 },
        { wch: 18 },
        { wch: 22 },
        { wch: 24 },
        { wch: 15 },
      ];

      const wsLogs = XLSX.utils.json_to_sheet(logRows);
      wsLogs['!cols'] = [
        { wch: 6 },
        { wch: 20 },
        { wch: 18 },
        { wch: 34 },
        { wch: 20 },
        { wch: 14 },
        { wch: 12 },
        { wch: 12 },
        { wch: 16 },
        { wch: 20 },
        { wch: 32 },
        { wch: 24 },
      ];

      XLSX.utils.book_append_sheet(wb, wsSummary, 'Tong_Quan_Dinh_Gia');
      XLSX.utils.book_append_sheet(wb, wsXnt, 'Xuat_Nhap_Ton');
      XLSX.utils.book_append_sheet(wb, wsLogs, 'Chi_Tiet_Phieu_Kho');

      XLSX.writeFile(wb, `ROAR_Bao_Cao_Xuat_Nhap_Ton_Dinh_Gia_${dateStamp}.xlsx`);
      showToast(
        t(
          `Đã xuất Excel 3 sheet Xuất-Nhập-Tồn & Định giá (${targetItems.length} SKU · ${formatVndNumber(totalRetailValuation)}₫)!`,
          `Exported 3-sheet XNT & Valuation Excel (${targetItems.length} SKUs)!`
        )
      );
    } catch {
      showToast(t('Không thể xuất file Excel kho lúc này.', 'Failed to export inventory Excel file.'));
    } finally {
      setExporting(false);
    }
  };

  const handleQuickDelta = async (item: InventoryProductRow, delta: number) => {
    setBusyId(item.id);
    try {
      const res = await apiFetch('/api/admin/inventory/adjust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: item.id,
          delta,
          reason: delta > 0 ? 'restock' : 'audit_adjust',
          note: delta > 0 ? `Nhập nhanh +${delta} đơn vị` : `Điều chỉnh nhanh ${delta} đơn vị`,
        }),
      });
      if (res.ok) {
        showToast(t(`Đã cập nhật tồn kho ${item.sku}`, `Updated stock for ${item.sku}`));
        await loadOverview();
        await onStockChanged?.();
      }
    } finally {
      setBusyId(null);
    }
  };

  const openAdjustModal = (item: InventoryProductRow) => {
    setAdjustTarget(item);
    setExactQty(String(item.inventory));
    setThresholdDraft(String(item.low_stock_threshold));
    setReasonDraft('restock');
    setNoteDraft('');
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setBusyId(adjustTarget.id);
    try {
      const res = await apiFetch('/api/admin/inventory/adjust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: adjustTarget.id,
          exactQty: Number(exactQty),
          lowStockThreshold: Number(thresholdDraft),
          reason: reasonDraft,
          note: noteDraft.trim() || 'Kiểm kê & cập nhật tồn kho',
        }),
      });
      if (res.ok) {
        showToast(t(`Đã lưu tồn kho & ngưỡng cảnh báo cho ${adjustTarget.sku}`, `Saved inventory settings for ${adjustTarget.sku}`));
        setAdjustTarget(null);
        await loadOverview();
        await onStockChanged?.();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleBulkRestock = async () => {
    setBulkBusy(true);
    try {
      const res = await apiFetch('/api/admin/inventory/bulk-restock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ addQty: 50 }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(
          t(
            `Đã nhập bổ sung +${d.addQty} đơn vị cho ${d.restockedCount} sản phẩm sắp hết hàng!`,
            `Restocked +${d.addQty} units across ${d.restockedCount} low-stock SKUs!`
          )
        );
        await loadOverview();
        await onStockChanged?.();
      }
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-4">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{t('Tổng mã SKU', 'Total SKUs')}</p>
          <p className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-50 mt-1 tabular-nums">{kpis.totalSkus}</p>
        </div>
        <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-4">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{t('Tổng số lượng tồn', 'Total Units in Stock')}</p>
          <p className="text-2xl font-bold font-mono text-[#00552B] dark:text-[#6EE7A8] mt-1 tabular-nums">
            {formatVndNumber(kpis.totalUnits)}
          </p>
        </div>
        <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-4">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{t('Định giá tồn kho (Giá bán)', 'Est. Inventory Value')}</p>
          <p className="text-xl font-bold font-mono text-slate-900 dark:text-slate-50 mt-1 tabular-nums">
            {formatVndNumber(kpis.totalStockValueVnd)}₫
          </p>
        </div>
        <div className="bg-white dark:bg-[#16221D] rounded-xl border border-amber-200 dark:border-amber-700/60 p-4">
          <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">{t('Sắp hết hàng (Cảnh báo)', 'Low Stock Alerts')}</p>
          <p className="text-2xl font-bold font-mono text-amber-700 dark:text-amber-300 mt-1 tabular-nums">{kpis.lowStockCount}</p>
        </div>
        <div className="bg-white dark:bg-[#16221D] rounded-xl border border-red-200 dark:border-red-700/60 p-4">
          <p className="text-[11px] font-semibold text-red-700 dark:text-red-300">{t('Hết hàng (= 0)', 'Out of Stock')}</p>
          <p className="text-2xl font-bold font-mono text-red-700 dark:text-red-300 mt-1 tabular-nums">{kpis.outOfStockCount}</p>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-4 space-y-3 text-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('Tìm SKU, tên sản phẩm...', 'Search SKU, product...')}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#3E5C4E] dark:bg-[#23362E] dark:text-slate-50"
              />
            </div>
            {[
              { id: 'all', vi: 'Tất cả', en: 'All' },
              { id: 'low', vi: `Sắp hết (${kpis.lowStockCount})`, en: `Low (${kpis.lowStockCount})` },
              { id: 'out', vi: `Hết hàng (${kpis.outOfStockCount})`, en: `Out (${kpis.outOfStockCount})` },
              { id: 'healthy', vi: 'Ổn định', en: 'Healthy' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStateFilter(tab.id as any)}
                className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                  stateFilter === tab.id ? 'bg-[#00552B] text-white' : 'bg-slate-100 dark:bg-[#22342C] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#2D453A]'
                }`}
              >
                {lang === 'en' ? tab.en : tab.vi}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exporting || loading}
              onClick={() => handleExportInventoryExcel('xlsx')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C6A667] hover:bg-[#b59454] text-[#111111] font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{exporting ? t('Đang xuất...', 'Exporting...') : t('Xuất Excel XNT & Định giá', 'Export XNT & Valuation Excel')}</span>
            </button>
            <button
              type="button"
              onClick={() => setExportOpen((v) => !v)}
              className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg border font-semibold cursor-pointer whitespace-nowrap ${
                exportOpen ? 'border-[#00552B] bg-[#00552B]/5 text-[#00552B] dark:text-[#6EE7A8]' : 'border-slate-200 dark:border-[#2C4238] hover:bg-slate-50 dark:hover:bg-[#1E2E27] dark:bg-[#1D2D26] text-slate-700 dark:text-slate-200'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{t('Tùy chọn báo cáo', 'Report Options')}</span>
            </button>
            {(kpis.lowStockCount > 0 || kpis.outOfStockCount > 0) && (
              <button
                type="button"
                disabled={bulkBusy}
                onClick={handleBulkRestock}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{bulkBusy ? t('Đang nhập kho...', 'Restocking...') : t('Nhập nhanh +50 SKU sắp hết', 'Bulk Restock (+50)')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={loadOverview}
              className="p-2 rounded-lg border border-slate-200 dark:border-[#2C4238] hover:bg-slate-50 dark:hover:bg-[#1E2E27] dark:bg-[#1D2D26] cursor-pointer"
              title={t('Làm mới dữ liệu kho', 'Refresh inventory')}
            >
              <RefreshCw className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
            </button>
          </div>
        </div>

        {/* Expandable Inventory Excel Export Options */}
        {exportOpen && (
          <div className="pt-3 border-t border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#1D2D26]/70 -mx-4 -mb-4 p-4 rounded-b-xl flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  {t('Phạm vi xuất báo cáo', 'Export Scope')}
                </label>
                <select
                  value={exportScope}
                  onChange={(e) => setExportScope(e.target.value as 'all' | 'filtered')}
                  className="border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-1.5 bg-white dark:bg-[#23362E] font-medium dark:text-slate-50"
                >
                  <option value="all">{t(`Toàn bộ kho (${items.length} SKU)`, `Full Warehouse (${items.length} SKUs)`)}</option>
                  <option value="filtered">{t(`Theo bộ lọc hiện tại (${filtered.length} SKU)`, `Filtered View (${filtered.length} SKUs)`)}</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  {t('Tỷ lệ giá vốn ước tính (% giá bán)', 'Est. Cost Basis (% of Retail)')}
                </label>
                <input
                  type="number"
                  min={10}
                  max={100}
                  value={costRatioPct}
                  onChange={(e) => setCostRatioPct(Math.max(10, Math.min(100, Number(e.target.value || 60))))}
                  className="w-28 border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-1.5 bg-white dark:bg-[#23362E] font-mono font-bold tabular-nums dark:text-slate-50"
                />
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md">
                {t(
                  'File Excel gồm 3 sheet chuẩn kế toán kho: Tổng quan & Định giá theo danh mục, Báo cáo Xuất-Nhập-Tồn từng SKU (có dòng Tổng cộng) và Sổ chi tiết phiếu kho.',
                  '3-sheet workbook: Valuation Overview & Category Breakdown, Per-SKU Stock Movement (XNT) with totals, and Chronological Stock Audit Ledger.'
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={exporting}
                onClick={() => handleExportInventoryExcel('xlsx')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>{t('Tải Excel (.xlsx)', 'Download .xlsx')}</span>
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={() => handleExportInventoryExcel('csv')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#3E5C4E] bg-white dark:bg-[#16221D] hover:bg-slate-100 dark:hover:bg-[#253930] text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('Tải CSV', 'Download .csv')}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Split: Stock Table + Audit Logs */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-8 bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] overflow-hidden text-xs">
          {loading ? (
            <div className="p-10 text-center text-slate-400">{t('Đang tải dữ liệu kho...', 'Loading inventory...')}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50 dark:bg-[#1D2D26] border-b border-slate-200 dark:border-[#2C4238] text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="p-3 text-left">{t('Sản phẩm & SKU', 'Product & SKU')}</th>
                    <th className="p-3 text-right">{t('Tồn kho', 'Stock')}</th>
                    <th className="p-3 text-right">{t('Định giá tồn', 'Valuation')}</th>
                    <th className="p-3 text-right">{t('Bán 30 ngày', '30d Sold')}</th>
                    <th className="p-3 text-right">{t('Thao tác kho', 'Quick Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#263A31]">
                  {filtered.map((it) => {
                    const rowValuation = Number(it.inventory || 0) * Number(it.price_vnd || 0);
                    return (
                      <tr key={it.id} className="hover:bg-slate-50 dark:hover:bg-[#1E2E27] dark:bg-[#1D2D26]/70">
                        <td className="p-3">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={resolveMediaUrl(it.image_key)}
                              alt={it.name_vi}
                              className="w-10 h-10 rounded-lg object-cover border border-slate-200 dark:border-[#2C4238] shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 dark:text-slate-50 line-clamp-1">{it.name_vi}</p>
                              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                {it.sku} · {formatVndNumber(it.price_vnd)}₫
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="p-3 text-right font-mono font-bold tabular-nums">
                          <span
                            className={
                              it.stockState === 'out'
                                ? 'text-red-600'
                                : it.stockState === 'low'
                                  ? 'text-amber-700'
                                  : 'text-[#00552B]'
                            }
                          >
                            {formatVndNumber(it.inventory)}
                          </span>
                          <div className="text-[10px] font-normal text-slate-400">≤ {it.low_stock_threshold}</div>
                        </td>
                        <td className="p-3 text-right font-mono tabular-nums">
                          <div className="font-bold text-slate-900 dark:text-slate-50">{formatVndNumber(rowValuation)}₫</div>
                          <div className="text-[10px] text-slate-400">
                            {t('Vốn:', 'Cost:')} ~{formatVndNumber(Math.round((rowValuation * costRatioPct) / 100))}₫
                          </div>
                        </td>
                        <td className="p-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                          <div>{formatVndNumber(it.sold30d)}</div>
                          {it.daysOfSupply !== null && (
                            <div className="text-[10px] text-slate-400">~{it.daysOfSupply}d</div>
                          )}
                        </td>
                        <td className="p-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busyId === it.id}
                              onClick={() => handleQuickDelta(it, 10)}
                              className="px-2 py-1 rounded border border-emerald-200 dark:border-emerald-700/60 bg-emerald-50 dark:bg-emerald-950/55 text-emerald-800 dark:text-emerald-300 font-mono font-bold hover:bg-emerald-100 cursor-pointer"
                            >
                              +10
                            </button>
                            <button
                              type="button"
                              disabled={busyId === it.id}
                              onClick={() => handleQuickDelta(it, 50)}
                              className="px-2 py-1 rounded border border-emerald-200 dark:border-emerald-700/60 bg-emerald-50 dark:bg-emerald-950/55 text-emerald-800 dark:text-emerald-300 font-mono font-bold hover:bg-emerald-100 cursor-pointer"
                            >
                              +50
                            </button>
                            <button
                              type="button"
                              onClick={() => openAdjustModal(it)}
                              className="px-2.5 py-1 rounded border border-slate-200 dark:border-[#2C4238] hover:border-[#00552B] text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <SlidersHorizontal className="w-3 h-3" />
                              <span>{t('Kiểm kê', 'Adjust')}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Stock Movement Log */}
        <div className="xl:col-span-4 bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] overflow-hidden text-xs">
          <div className="p-4 border-b border-slate-100 dark:border-[#23352D] flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50 flex items-center gap-1.5">
              <Boxes className="w-4 h-4 text-[#00552B] dark:text-[#6EE7A8]" />
              {t('Nhật ký Xuất / Nhập Kho', 'Inventory Audit Trail')}
            </h3>
          </div>
          {logs.length === 0 ? (
            <div className="p-8 text-center text-slate-500 dark:text-slate-400">
              {t('Chưa có biến động xuất/nhập kho nào được ghi nhận.', 'No stock movements logged yet.')}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#263A31] max-h-[600px] overflow-y-auto">
              {logs.map((lg) => (
                <div key={lg.id} className="p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-slate-700 dark:text-slate-200">{lg.sku}</span>
                    <span
                      className={`inline-flex items-center gap-1 font-mono font-bold tabular-nums ${
                        lg.delta >= 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {lg.delta >= 0 ? <ArrowUpCircle className="w-3.5 h-3.5" /> : <ArrowDownCircle className="w-3.5 h-3.5" />}
                      {lg.delta > 0 ? `+${lg.delta}` : lg.delta} ({lg.previous_qty} → {lg.new_qty})
                    </span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-200 font-medium line-clamp-1">{lg.product_name}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{lg.note}</p>
                  <p className="text-[10px] font-mono text-slate-400">
                    {lg.created_at} · {lg.actor_email}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Adjust Stock Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveModal}
            className="bg-white dark:bg-[#16221D] rounded-2xl border border-slate-200 dark:border-[#2C4238] max-w-md w-full p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#23352D] pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">{t('Kiểm kê & Điều chỉnh Tồn kho', 'Adjust Stock & Alert Threshold')}</h3>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{adjustTarget.sku} · {adjustTarget.name_vi}</p>
              </div>
              <button type="button" onClick={() => setAdjustTarget(null)} className="p-1 text-slate-400 hover:text-slate-700 dark:text-slate-200 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Số lượng tồn mới', 'New Exact Stock')}</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={exactQty}
                  onChange={(e) => setExactQty(e.target.value)}
                  className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 font-mono font-bold dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Ngưỡng cảnh báo sắp hết', 'Low-Stock Alert ≤')}</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={thresholdDraft}
                  onChange={(e) => setThresholdDraft(e.target.value)}
                  className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 font-mono dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Lý do điều chỉnh', 'Adjustment Reason')}</label>
              <select
                value={reasonDraft}
                onChange={(e) => setReasonDraft(e.target.value as any)}
                className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 bg-white dark:bg-[#23362E] dark:text-slate-50"
              >
                <option value="restock">{t('Nhập hàng mới / Mẻ rang mới', 'Restock / Fresh Batch')}</option>
                <option value="audit_adjust">{t('Kiểm kê điều chỉnh tồn thực tế', 'Stock Audit Reconciliation')}</option>
                <option value="damaged">{t('Hao hụt / Hư hỏng / Hàng mẫu', 'Damaged / Sample Deduction')}</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Ghi chú phiếu kho', 'Inventory Note')}</label>
              <input
                type="text"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder={t('VD: Nhập lô rang Đắk Lắk ngày 26/11...', 'E.g. Fresh Dak Lak roast batch...')}
                className="w-full border border-slate-300 dark:border-[#3E5C4E] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] font-semibold cursor-pointer"
              >
                {t('Hủy', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={busyId === adjustTarget.id}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] text-white font-semibold cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                {t('Lưu phiếu kho', 'Save Stock')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

