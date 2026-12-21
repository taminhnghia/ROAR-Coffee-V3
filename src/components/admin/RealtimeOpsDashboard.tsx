import React, { useCallback, useEffect, useMemo, useState } from 'react';
import * as XLSX from '../../lib/spreadsheetService';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Bell,
  Boxes,
  Calendar,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  PackageCheck,
  Plus,
  RefreshCw,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  TrendingUp,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';
import { formatVndNumber } from '../../lib/currencyFormat';
import { printOpsRevenueInventoryReport, printSupplierPurchaseOrderPdf } from '../../lib/printDocuments';

interface SmartReorderItem {
  productId: number;
  sku: string;
  nameVi: string;
  nameEn: string;
  variantLabel: string;
  category: string;
  currentStock: number;
  threshold: number;
  sold7d: number;
  dailyVelocity: number;
  daysOfSupply: number;
  suggestedReorderQty: number;
  unitPriceVnd: number;
  estCostVnd: number;
  urgency: 'critical' | 'warning' | 'watch' | 'healthy';
}

interface SmartReorderPayload {
  summary: {
    criticalCount: number;
    warningCount: number;
    watchCount: number;
    totalSuggestedUnits: number;
    totalEstPoCostVnd: number;
    upcomingSubscriptionsCount: number;
  };
  items: SmartReorderItem[];
  dueSubscriptions: Array<{
    id: number;
    product_name_vi: string;
    product_name_en: string;
    variant_label: string;
    grind_type: string;
    quantity: number;
    frequency_days: number;
    next_delivery_date: string;
    full_name?: string;
    phone?: string;
    email?: string;
  }>;
}

type PeriodPreset = 'today' | '7d' | '30d' | 'month' | 'quarter' | 'custom';
type Granularity = 'day' | 'week' | 'month';

interface SkuStockRow {
  productId: number;
  sku: string;
  variantSku: string | null;
  productNameVi: string;
  productNameEn: string;
  variantLabel: string;
  category: string;
  stock: number;
  lowStockThreshold: number;
  unitPriceVnd: number;
  stockValueVnd: number;
  stockState: 'out' | 'low' | 'healthy';
}

interface OpsAnalyticsPayload {
  period: { preset: string; from: string; to: string; granularity: string };
  kpis: {
    periodRevenue: number;
    periodOrders: number;
    periodAov: number;
    today: { revenue: number; orders: number };
    last7d: { revenue: number; orders: number };
    last30d: { revenue: number; orders: number };
    totalStockUnits: number;
    totalStockValueVnd: number;
    totalTrackedSkus: number;
    healthySkus: number;
    lowStockSkus: number;
    outOfStockSkus: number;
  };
  timeSeries: Array<{ label: string; revenue: number; orders: number }>;
  categoryBreakdown: Array<{ category: string; revenue: number; units: number; orders: number }>;
  topProducts: Array<{ sku: string; nameVi: string; nameEn: string; category: string; units: number; revenue: number }>;
  stockHealth: Array<{ key: string; labelVi: string; labelEn: string; count: number }>;
  lowStockAlerts: SkuStockRow[];
  skuStockRows: SkuStockRow[];
  orders: any[];
  inventoryLogs: any[];
}

const CATEGORY_LABELS: Record<string, { vi: string; en: string; color: string }> = {
  roasted: { vi: 'Cà phê Rang xay', en: 'Roasted Coffee', color: '#00552B' },
  roasted_beans: { vi: 'Cà phê Hạt rang', en: 'Roasted Beans', color: '#0F766E' },
  drip_bag: { vi: 'Cà phê Phin giấy', en: 'Drip Bag', color: '#C6A667' },
  instant: { vi: 'Cà phê Hòa tan', en: 'Instant Coffee', color: '#D97706' },
  nuts_snacks_cacao: { vi: 'Hạt, Đồ ăn nhẹ & Cacao', en: 'Nuts, Snacks & Cacao', color: '#15803D' },
  pepper: { vi: 'Tiêu Tây Nguyên', en: 'Highland Pepper', color: '#7C3AED' },
  green_bean: { vi: 'Nhân xanh B2B', en: 'Green Coffee', color: '#2563EB' },
  gift_voucher: { vi: 'Quà tặng & Voucher', en: 'Gifts & Vouchers', color: '#DB2777' },
};

const STOCK_HEALTH_COLORS: Record<string, string> = {
  healthy: '#00552B',
  low: '#D97706',
  out: '#DC2626',
};

const REASON_LABELS_VI: Record<string, string> = {
  initial_seed: 'Khởi tạo kho ban đầu',
  restock: 'Nhập kho',
  order_deduct: 'Xuất bán đơn hàng',
  order_cancel_restock: 'Hoàn kho hủy/trả đơn',
  audit_adjust: 'Điều chỉnh kiểm kê',
  damaged: 'Xuất hao hụt / Hàng mẫu',
};

function fmtVndShort(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(Math.round(n));
}

export const RealtimeOpsDashboard: React.FC<{ onDataMutated?: () => void }> = ({ onDataMutated }) => {
  const { lang, t } = useI18n();
  const { apiFetch, showToast, settings } = useStore();

  const [preset, setPreset] = useState<PeriodPreset>('30d');
  const [granularity, setGranularity] = useState<Granularity>('day');
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const monthAgoStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 29);
    return d.toISOString().slice(0, 10);
  }, []);
  const [fromDate, setFromDate] = useState(monthAgoStr);
  const [toDate, setToDate] = useState(todayStr);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<OpsAnalyticsPayload | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');

  // Inventory table filters
  const [skuSearch, setSkuSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [stateFilter, setStateFilter] = useState<'all' | 'low' | 'out' | 'healthy'>('all');
  const [busySku, setBusySku] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  // Stock adjust modal
  const [adjustRow, setAdjustRow] = useState<SkuStockRow | null>(null);
  const [exactQtyDraft, setExactQtyDraft] = useState('');
  const [thresholdDraft, setThresholdDraft] = useState('10');
  const [reasonDraft, setReasonDraft] = useState<'restock' | 'audit_adjust' | 'damaged'>('restock');
  const [noteDraft, setNoteDraft] = useState('');
  const [restockAlerts, setRestockAlerts] = useState<any[]>([]);
  const [notifyingAlertId, setNotifyingAlertId] = useState<number | null>(null);
  const [smartReorder, setSmartReorder] = useState<SmartReorderPayload | null>(null);
  const [poQtyOverrides, setPoQtyOverrides] = useState<Record<string, number>>({});
  const [supplierNameDraft, setSupplierNameDraft] = useState('');

  const loadAnalytics = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.set('preset', preset);
      qs.set('granularity', granularity);
      if (preset === 'custom') {
        if (fromDate) qs.set('from', fromDate);
        if (toDate) qs.set('to', toDate);
      }
      const [res, alertsRes, reorderRes] = await Promise.all([
        apiFetch(`/api/admin/ops/analytics?${qs.toString()}`),
        apiFetch('/api/admin/restock-alerts').catch(() => null),
        apiFetch('/api/admin/ops/smart-reorder').catch(() => null),
      ]);
      if (res.ok) {
        const json = (await res.json()) as OpsAnalyticsPayload;
        setData(json);
        setLastSyncedAt(new Date().toLocaleTimeString(lang === 'en' ? 'en-US' : 'vi-VN'));
      }
      if (alertsRes && alertsRes.ok) {
        const aJson = await alertsRes.json().catch(() => ({}));
        setRestockAlerts(Array.isArray(aJson?.alerts) ? aJson.alerts : []);
      }
      if (reorderRes && reorderRes.ok) {
        const rJson = (await reorderRes.json().catch(() => null)) as SmartReorderPayload | null;
        if (rJson && Array.isArray(rJson.items)) {
          setSmartReorder(rJson);
        }
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [apiFetch, preset, granularity, fromDate, toDate, lang]);

  const handleMarkAlertNotified = async (alertId: number) => {
    setNotifyingAlertId(alertId);
    try {
      const res = await apiFetch(`/api/admin/restock-alerts/${alertId}/notify`, { method: 'POST' });
      if (res.ok) {
        setRestockAlerts((prev) =>
          prev.map((a) => (a.id === alertId ? { ...a, status: 'notified', notified_at: new Date().toISOString() } : a))
        );
        showToast(t('Đã đánh dấu đã báo khách về hàng!', 'Marked restock alert as notified!'));
      }
    } finally {
      setNotifyingAlertId(null);
    }
  };

  useEffect(() => {
    loadAnalytics(false);
  }, [loadAnalytics]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      loadAnalytics(true);
    }, 30000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, loadAnalytics]);

  const periodLabel = useMemo(() => {
    const map: Record<PeriodPreset, [string, string]> = {
      today: ['Hôm nay', 'Today'],
      '7d': ['7 ngày gần nhất', 'Last 7 Days'],
      '30d': ['30 ngày gần nhất', 'Last 30 Days'],
      month: ['Tháng hiện tại', 'Current Month'],
      quarter: ['Quý hiện tại', 'Current Quarter'],
      custom: ['Khoảng ngày tùy chọn', 'Custom Range'],
    };
    const [vi, en] = map[preset];
    return lang === 'en' ? en : vi;
  }, [preset, lang]);

  const categoryChartData = useMemo(() => {
    if (!data) return [];
    return data.categoryBreakdown.map((c) => {
      const meta = CATEGORY_LABELS[c.category] || { vi: c.category, en: c.category, color: '#00552B' };
      return {
        ...c,
        label: lang === 'en' ? meta.en : meta.vi,
        color: meta.color,
      };
    });
  }, [data, lang]);

  const topProductsChartData = useMemo(() => {
    if (!data) return [];
    return data.topProducts.slice(0, 8).map((p) => ({
      ...p,
      shortName: (lang === 'en' ? p.nameEn : p.nameVi).slice(0, 24),
    }));
  }, [data, lang]);

  const filteredStockRows = useMemo(() => {
    if (!data) return [];
    const q = skuSearch.trim().toLowerCase();
    return data.skuStockRows.filter((row) => {
      if (catFilter !== 'all' && row.category !== catFilter) return false;
      if (stateFilter !== 'all' && row.stockState !== stateFilter) return false;
      if (!q) return true;
      return `${row.sku} ${row.productNameVi} ${row.productNameEn} ${row.variantLabel}`.toLowerCase().includes(q);
    });
  }, [data, skuSearch, catFilter, stateFilter]);

  const handleQuickRestock = async (row: SkuStockRow, delta = 20) => {
    setBusySku(row.sku);
    try {
      const res = await apiFetch('/api/admin/inventory/adjust', {
        method: 'POST',
        body: JSON.stringify({
          productId: row.productId,
          variantSku: row.variantSku || undefined,
          delta,
          reason: 'restock',
          note: `Nhập nhanh +${delta} từ Trung tâm Vận hành`,
        }),
      });
      if (res.ok) {
        showToast(t(`Đã nhập thêm +${delta} cho ${row.sku}`, `Added +${delta} to ${row.sku}`));
        await loadAnalytics(true);
        onDataMutated?.();
      }
    } finally {
      setBusySku(null);
    }
  };

  const handleBulkRestock = async () => {
    setBulkBusy(true);
    try {
      const res = await apiFetch('/api/admin/inventory/bulk-restock', {
        method: 'POST',
        body: JSON.stringify({ addQty: 30 }),
      });
      if (res.ok) {
        const d = await res.json();
        showToast(
          t(
            `Đã nhập bổ sung +30 đơn vị cho ${d.restockedSkus || 0} SKU sắp hết/hết hàng.`,
            `Restocked +30 units across ${d.restockedSkus || 0} low/out-of-stock SKUs.`
          )
        );
        await loadAnalytics(true);
        onDataMutated?.();
      }
    } finally {
      setBulkBusy(false);
    }
  };

  const openAdjustModal = (row: SkuStockRow) => {
    setAdjustRow(row);
    setExactQtyDraft(String(row.stock));
    setThresholdDraft(String(row.lowStockThreshold));
    setReasonDraft('restock');
    setNoteDraft('');
  };

  const submitAdjustModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustRow) return;
    setBusySku(adjustRow.sku);
    try {
      const res = await apiFetch('/api/admin/inventory/adjust', {
        method: 'POST',
        body: JSON.stringify({
          productId: adjustRow.productId,
          variantSku: adjustRow.variantSku || undefined,
          exactQty: Number(exactQtyDraft),
          lowStockThreshold: Number(thresholdDraft),
          reason: reasonDraft,
          note: noteDraft.trim() || 'Điều chỉnh tồn kho & ngưỡng cảnh báo',
        }),
      });
      if (res.ok) {
        showToast(t(`Đã cập nhật tồn kho ${adjustRow.sku}`, `Updated stock for ${adjustRow.sku}`));
        setAdjustRow(null);
        await loadAnalytics(true);
        onDataMutated?.();
      }
    } finally {
      setBusySku(null);
    }
  };

  const handleExportPdf = () => {
    if (!data) return;
    printOpsRevenueInventoryReport({
      lang,
      periodLabel,
      fromDate: data.period.from,
      toDate: data.period.to,
      kpis: data.kpis,
      timeSeries: data.timeSeries,
      categoryBreakdown: categoryChartData.map((c) => ({
        category: c.category,
        label: c.label,
        revenue: c.revenue,
        units: c.units,
        orders: c.orders,
      })),
      topProducts: data.topProducts,
      lowStockAlerts: data.lowStockAlerts,
      companySettings: settings,
    });
  };

  const handleExportExcel = () => {
    if (!data) return;
    const wb = XLSX.utils.book_new();

    // Sheet 1: Tong_Quan_Doanh_Thu
    const summaryRows: Array<Record<string, string | number>> = [
      { 'Chỉ tiêu': 'Kỳ báo cáo', 'Giá trị': `${periodLabel} (${data.period.from} → ${data.period.to})` },
      { 'Chỉ tiêu': 'Doanh thu kỳ báo cáo (VND)', 'Giá trị': data.kpis.periodRevenue },
      { 'Chỉ tiêu': 'Số đơn hàng trong kỳ', 'Giá trị': data.kpis.periodOrders },
      { 'Chỉ tiêu': 'Giá trị đơn trung bình AOV (VND)', 'Giá trị': data.kpis.periodAov },
      { 'Chỉ tiêu': 'Doanh thu hôm nay (VND)', 'Giá trị': data.kpis.today.revenue },
      { 'Chỉ tiêu': 'Doanh thu 7 ngày (VND)', 'Giá trị': data.kpis.last7d.revenue },
      { 'Chỉ tiêu': 'Doanh thu 30 ngày (VND)', 'Giá trị': data.kpis.last30d.revenue },
      { 'Chỉ tiêu': 'Tổng đơn vị tồn kho', 'Giá trị': data.kpis.totalStockUnits },
      { 'Chỉ tiêu': 'Tổng giá trị tồn kho (VND)', 'Giá trị': data.kpis.totalStockValueVnd },
      { 'Chỉ tiêu': 'Tổng SKU đang theo dõi', 'Giá trị': data.kpis.totalTrackedSkus },
      { 'Chỉ tiêu': 'SKU Sắp hết hàng', 'Giá trị': data.kpis.lowStockSkus },
      { 'Chỉ tiêu': 'SKU Đã hết hàng', 'Giá trị': data.kpis.outOfStockSkus },
      { 'Chỉ tiêu': '', 'Giá trị': '' },
      { 'Chỉ tiêu': '--- DOANH THU THEO DANH MỤC ---', 'Giá trị': '' },
      ...categoryChartData.map((c) => ({
        'Chỉ tiêu': c.label,
        'Giá trị': c.revenue,
        'Số lượng bán': c.units,
      })),
    ];
    const ws1 = XLSX.utils.json_to_sheet(summaryRows);
    XLSX.utils.book_append_sheet(wb, ws1, 'Tong_Quan_Doanh_Thu');

    // Sheet 2: Chi_Tiet_Don_Hang
    const orderRows = (data.orders || []).map((o: any, idx: number) => ({
      STT: idx + 1,
      'Mã đơn hàng': o.order_number || '',
      'Ngày tạo': o.created_at || '',
      'Khách hàng': o.customer_name || '',
      Email: o.customer_email || '',
      'Điện thoại': o.customer_phone || '',
      'Trạng thái đơn': o.order_status || '',
      'Thanh toán': o.payment_status || '',
      'Phương thức': o.payment_method || '',
      'Tạm tính (VND)': Number(o.subtotal || 0),
      'Giảm giá (VND)': Number(o.discount_amount || 0),
      'Phí ship (VND)': Number(o.shipping_fee || 0),
      'Tổng thanh toán (VND)': Number(o.total || 0),
    }));
    const ws2 = XLSX.utils.json_to_sheet(
      orderRows.length > 0 ? orderRows : [{ 'Thông báo': 'Chưa có đơn hàng trong kỳ báo cáo' }]
    );
    XLSX.utils.book_append_sheet(wb, ws2, 'Chi_Tiet_Don_Hang');

    // Sheet 3: Ton_Kho_Canh_Bao
    const stockRows = data.skuStockRows.map((r, idx) => ({
      STT: idx + 1,
      'Mã SKU': r.sku,
      'Tên sản phẩm': r.productNameVi,
      'Biến thể / Quy cách': r.variantLabel || 'Mặc định',
      'Danh mục': CATEGORY_LABELS[r.category]?.vi || r.category,
      'Tồn hiện tại': r.stock,
      'Ngưỡng cảnh báo': r.lowStockThreshold,
      'Trạng thái': r.stockState === 'out' ? 'Hết hàng' : r.stockState === 'low' ? 'Sắp hết' : 'An toàn',
      'Đơn giá (VND)': r.unitPriceVnd,
      'Giá trị tồn (VND)': r.stockValueVnd,
    }));
    const ws3 = XLSX.utils.json_to_sheet(stockRows);
    XLSX.utils.book_append_sheet(wb, ws3, 'Ton_Kho_Canh_Bao');

    // Sheet 4: Nhat_Ky_Nhap_Xuat
    const logRows = (data.inventoryLogs || []).map((lg: any, idx: number) => ({
      STT: idx + 1,
      'Thời gian': lg.created_at || '',
      'Mã SKU': lg.sku || '',
      'Sản phẩm': lg.product_name || '',
      'Tồn trước': Number(lg.previous_qty || 0),
      'Chênh lệch': Number(lg.delta || 0),
      'Tồn sau': Number(lg.new_qty || 0),
      'Lý do': REASON_LABELS_VI[lg.reason] || lg.reason || '',
      'Ghi chú': lg.note || '',
      'Người thực hiện': lg.actor_email || '',
    }));
    const ws4 = XLSX.utils.json_to_sheet(
      logRows.length > 0 ? logRows : [{ 'Thông báo': 'Chưa có biến động kho' }]
    );
    XLSX.utils.book_append_sheet(wb, ws4, 'Nhat_Ky_Nhap_Xuat');

    XLSX.writeFile(wb, `ROAR-Ops-Report-${data.period.from}-to-${data.period.to}.xlsx`);
    showToast(t('Đã xuất file Excel 4 sheet thành công!', 'Exported 4-sheet Excel report successfully!'));
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls Bar */}
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
              {t('Trung tâm Vận hành Thời gian thực', 'Real-Time Operations & Analytics Center')}
            </p>
            <h2 className="text-lg sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Quản lý Tồn kho & Thống kê Doanh thu ROAR COFFEE®', 'ROAR COFFEE® Inventory & Revenue Operations')}
            </h2>
            {lastSyncedAt && (
              <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5 tabular-nums">
                {t(`Đồng bộ gần nhất lúc ${lastSyncedAt}`, `Last synced at ${lastSyncedAt}`)}
                {data ? ` · ${data.period.from} → ${data.period.to}` : ''}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                autoRefresh
                  ? 'border-[#00552B] bg-[#00552B]/10 text-[#00552B] dark:border-[#C6A667] dark:bg-[#C6A667]/15 dark:text-[#C6A667]'
                  : 'border-[#202020]/15 dark:border-white/15 text-[#202020]/70 dark:text-[#F1EFEA]/70'
              }`}
            >
              {autoRefresh ? t('Tự đồng bộ 30s: BẬT', 'Auto-sync 30s: ON') : t('Tự đồng bộ: TẮT', 'Auto-sync: OFF')}
            </button>
            <button
              type="button"
              onClick={() => loadAnalytics(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1512] text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{t('Làm mới', 'Refresh')}</span>
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={!data}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] text-xs font-semibold hover:bg-[#00552B]/10 disabled:opacity-50 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{t('Xuất PDF', 'Export PDF')}</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={!data}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{t('Xuất Excel (.xlsx)', 'Export Excel (.xlsx)')}</span>
            </button>
          </div>
        </div>

        {/* Period & Granularity Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#202020]/8 dark:border-white/10">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['today', 'Hôm nay', 'Today'],
                ['7d', '7 ngày', '7 Days'],
                ['30d', '30 ngày', '30 Days'],
                ['month', 'Tháng này', 'This Month'],
                ['quarter', 'Quý này', 'This Quarter'],
                ['custom', 'Tùy chọn', 'Custom'],
              ] as Array<[PeriodPreset, string, string]>
            ).map(([id, vi, en]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPreset(id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  preset === id
                    ? 'bg-[#00552B] text-white'
                    : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:bg-[#00552B]/10'
                }`}
              >
                {t(vi, en)}
              </button>
            ))}

            {preset === 'custom' && (
              <div className="flex items-center gap-1.5 ml-1">
                <Calendar className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="px-2 py-1 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1512] text-xs"
                />
                <span className="text-xs opacity-60">→</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="px-2 py-1 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1512] text-xs"
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 bg-[#F8F5EF] dark:bg-[#0E1512] p-1 rounded-lg text-xs">
            {(
              [
                ['day', 'Theo ngày', 'Daily'],
                ['week', 'Theo tuần', 'Weekly'],
                ['month', 'Theo tháng', 'Monthly'],
              ] as Array<[Granularity, string, string]>
            ).map(([g, vi, en]) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                  granularity === g
                    ? 'bg-white dark:bg-[#16221C] text-[#00552B] dark:text-[#C6A667] shadow-xs'
                    : 'text-[#202020]/70 dark:text-[#F1EFEA]/70'
                }`}
              >
                {t(vi, en)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 6 Real-Time KPI Cards */}
      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#202020]/60 dark:text-[#F1EFEA]/60">
                <span>{t('Doanh thu kỳ', 'Period Revenue')}</span>
                <TrendingUp className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
              </div>
              <p className="text-lg sm:text-xl font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {formatVndNumber(data.kpis.periodRevenue)} ₫
              </p>
              <p className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55 tabular-nums">
                {t('Hôm nay:', 'Today:')} {formatVndNumber(data.kpis.today.revenue)} ₫
              </p>
            </div>

            <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#202020]/60 dark:text-[#F1EFEA]/60">
                <span>{t('Số đơn hàng', 'Total Orders')}</span>
                <ShoppingCart className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
              </div>
              <p className="text-lg sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA] tabular-nums">
                {formatVndNumber(data.kpis.periodOrders)}
              </p>
              <p className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55 tabular-nums">
                {t(`7 ngày: ${data.kpis.last7d.orders} · 30 ngày: ${data.kpis.last30d.orders}`, `7d: ${data.kpis.last7d.orders} · 30d: ${data.kpis.last30d.orders}`)}
              </p>
            </div>

            <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#202020]/60 dark:text-[#F1EFEA]/60">
                <span>{t('Giá trị đơn TB (AOV)', 'Avg Order Value')}</span>
                <PackageCheck className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
              </div>
              <p className="text-lg sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA] tabular-nums">
                {formatVndNumber(data.kpis.periodAov)} ₫
              </p>
              <p className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55 tabular-nums">
                {t('30 ngày:', '30d:')} {formatVndNumber(data.kpis.last30d.revenue)} ₫
              </p>
            </div>

            <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#202020]/60 dark:text-[#F1EFEA]/60">
                <span>{t('Giá trị tồn kho', 'Inventory Value')}</span>
                <Boxes className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
              </div>
              <p className="text-lg sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA] tabular-nums">
                {formatVndNumber(data.kpis.totalStockValueVnd)} ₫
              </p>
              <p className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55 tabular-nums">
                {formatVndNumber(data.kpis.totalStockUnits)} {t('đơn vị', 'units')} · {data.kpis.totalTrackedSkus} SKU
              </p>
            </div>

            <div className="bg-amber-50/80 dark:bg-amber-950/25 rounded-xl border border-amber-300/70 dark:border-amber-700/40 p-4 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                <span>{t('SKU Sắp hết', 'Low Stock')}</span>
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              </div>
              <p className="text-lg sm:text-xl font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                {formatVndNumber(data.kpis.lowStockSkus)}
              </p>
              <p className="text-[10px] text-amber-800/75 dark:text-amber-300/75">
                {t('Chạm ngưỡng nhập hàng', 'At or below threshold')}
              </p>
            </div>

            <div className="bg-red-50/80 dark:bg-red-950/25 rounded-xl border border-red-300/70 dark:border-red-700/40 p-4 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-red-800 dark:text-red-300">
                <span>{t('SKU Hết hàng', 'Out of Stock')}</span>
                <AlertTriangle className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
              </div>
              <p className="text-lg sm:text-xl font-bold text-red-700 dark:text-red-300 tabular-nums">
                {formatVndNumber(data.kpis.outOfStockSkus)}
              </p>
              <p className="text-[10px] text-red-800/75 dark:text-red-300/75">
                {t('Cần nhập gấp ngay', 'Immediate restock needed')}
              </p>
            </div>
          </div>

          {/* Prominent Low-Stock / Out-of-Stock Alert Panel */}
          {data.lowStockAlerts.length > 0 && (
            <section className="rounded-2xl border-2 border-amber-400/70 dark:border-amber-600/50 bg-amber-50/70 dark:bg-amber-950/20 p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-amber-950 dark:text-amber-200">
                      {t(
                        `Cảnh báo Tồn kho: ${data.lowStockAlerts.length} SKU cần nhập hàng gấp`,
                        `Inventory Alert: ${data.lowStockAlerts.length} SKUs Need Urgent Restock`
                      )}
                    </h3>
                    <p className="text-xs text-amber-900/75 dark:text-amber-200/75">
                      {t(
                        'Các sản phẩm / biến thể đang bằng 0 hoặc thấp hơn ngưỡng an toàn đã cấu hình.',
                        'Products or variant SKUs currently at zero or below configured minimum thresholds.'
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={handleBulkRestock}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{bulkBusy ? t('Đang nhập...', 'Restocking...') : t('Nhập hàng loạt (+30/SKU)', 'Bulk Restock (+30/SKU)')}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                {data.lowStockAlerts.slice(0, 9).map((al) => (
                  <div
                    key={`${al.productId}-${al.sku}`}
                    className="flex items-center justify-between gap-2.5 p-3 rounded-xl bg-white dark:bg-[#16221C] border border-amber-300/60 dark:border-amber-700/40"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-mono font-bold text-[#00552B] dark:text-[#C6A667] truncate">
                        {al.sku}
                        <span
                          className={`ml-2 px-1.5 py-0.5 rounded text-[10px] font-sans ${
                            al.stockState === 'out'
                              ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                          }`}
                        >
                          {al.stockState === 'out' ? t('Hết hàng', 'Out') : t('Sắp hết', 'Low')}
                        </span>
                      </p>
                      <p className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] truncate">
                        {lang === 'en' ? al.productNameEn : al.productNameVi}
                        {al.variantLabel ? ` · ${al.variantLabel}` : ''}
                      </p>
                      <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 tabular-nums">
                        {t(`Tồn: ${al.stock} / Ngưỡng: ≤ ${al.lowStockThreshold}`, `Stock: ${al.stock} / Min: ≤ ${al.lowStockThreshold}`)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={busySku === al.sku}
                        onClick={() => handleQuickRestock(al, 20)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-semibold cursor-pointer"
                      >
                        +20
                      </button>
                      <button
                        type="button"
                        onClick={() => openAdjustModal(al)}
                        className="p-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] cursor-pointer"
                        title={t('Điều chỉnh tồn & ngưỡng', 'Adjust stock & threshold')}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 4 Interactive Recharts Visualizations */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Chart 1: Revenue & Orders over Time */}
            <div className="xl:col-span-7 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Doanh thu & Số đơn hàng theo thời gian', 'Revenue & Orders Over Time')}
                </h3>
                <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                  {periodLabel} ({data.period.from} → {data.period.to})
                </p>
              </div>
              <div className="h-[260px] w-full">
                {data.timeSeries.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={data.timeSeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis yAxisId="rev" tickFormatter={fmtVndShort} tick={{ fontSize: 11 }} width={52} />
                      <YAxis yAxisId="ord" orientation="right" allowDecimals={false} tick={{ fontSize: 11 }} width={34} />
                      <Tooltip
                        formatter={(value: any, name: any) =>
                          name === 'revenue' || String(name).includes('Doanh thu')
                            ? [`${formatVndNumber(Number(value || 0))} ₫`, t('Doanh thu', 'Revenue')]
                            : [formatVndNumber(Number(value || 0)), t('Số đơn', 'Orders')]
                        }
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar
                        yAxisId="rev"
                        dataKey="revenue"
                        name={t('Doanh thu (VND)', 'Revenue (VND)')}
                        fill="#00552B"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={36}
                      />
                      <Line
                        yAxisId="ord"
                        type="monotone"
                        dataKey="orders"
                        name={t('Số đơn hàng', 'Orders')}
                        stroke="#C6A667"
                        strokeWidth={2.5}
                        dot={{ r: 3 }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55">
                    {t('Chưa có giao dịch phát sinh trong khoảng thời gian đã chọn.', 'No orders recorded in this date range yet.')}
                  </div>
                )}
              </div>
            </div>

            {/* Chart 2: Stock Health Distribution */}
            <div className="xl:col-span-5 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Phân bổ Trạng thái Tồn kho (SKU)', 'Stock Health Distribution (SKUs)')}
                </h3>
                <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                  {t(`Tổng ${data.kpis.totalTrackedSkus} SKU sản phẩm & biến thể`, `${data.kpis.totalTrackedSkus} tracked product & variant SKUs`)}
                </p>
              </div>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.stockHealth.map((s) => ({
                        ...s,
                        name: lang === 'en' ? s.labelEn : s.labelVi,
                      }))}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="48%"
                      innerRadius={56}
                      outerRadius={90}
                      paddingAngle={3}
                    >
                      {data.stockHealth.map((entry) => (
                        <Cell key={entry.key} fill={STOCK_HEALTH_COLORS[entry.key] || '#00552B'} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: any) => [`${val} SKU`, t('Số lượng', 'Count')]} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 3: Revenue Share by Category */}
            <div className="xl:col-span-6 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Tỷ trọng Doanh thu theo Danh mục', 'Revenue Share by Category')}
                </h3>
                <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                  {t('Bao gồm danh mục Hạt, Đồ ăn nhẹ & Cacao mới', 'Includes Nuts, Snacks & Cacao category')}
                </p>
              </div>
              <div className="h-[250px] w-full">
                {categoryChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={categoryChartData} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                      <XAxis type="number" tickFormatter={fmtVndShort} tick={{ fontSize: 11 }} />
                      <YAxis type="category" dataKey="label" width={135} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(val: any) => [`${formatVndNumber(Number(val || 0))} ₫`, t('Doanh thu', 'Revenue')]} />
                      <Bar dataKey="revenue" radius={[0, 6, 6, 0]} maxBarSize={26}>
                        {categoryChartData.map((entry) => (
                          <Cell key={entry.category} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55">
                    {t('Chưa có doanh thu danh mục trong kỳ này.', 'No category sales in this period yet.')}
                  </div>
                )}
              </div>
            </div>

            {/* Chart 4: Top Selling Products / Variants */}
            <div className="xl:col-span-6 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Top Sản phẩm / Biến thể Bán chạy', 'Top Selling Products & Variants')}
                </h3>
                <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                  {t('Xếp hạng theo doanh thu thực thu trong kỳ', 'Ranked by net revenue in selected period')}
                </p>
              </div>
              <div className="h-[250px] w-full">
                {topProductsChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topProductsChartData} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                      <XAxis type="number" tickFormatter={fmtVndShort} tick={{ fontSize: 11 }} />
                      <YAxis type="category" dataKey="shortName" width={145} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(val: any) => [`${formatVndNumber(Number(val || 0))} ₫`, t('Doanh thu', 'Revenue')]} />
                      <Bar dataKey="revenue" fill="#C6A667" radius={[0, 6, 6, 0]} maxBarSize={24} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55">
                    {t('Chưa có sản phẩm bán ra trong kỳ này.', 'No product sales in this period yet.')}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Granular SKU & Variant Inventory Ledger */}
          <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Sổ Tồn kho Chi tiết theo Sản phẩm & Biến thể SKU', 'Granular Product & Variant SKU Inventory')}
                </h3>
                <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                  {t(
                    'Hỗ trợ nhập/xuất kho, chỉnh kiểm kê và cài ngưỡng cảnh báo riêng cho từng SKU biến thể.',
                    'Adjust stock-in/out, audit inventory, and configure minimum thresholds per variant SKU.'
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#202020]/45 dark:text-[#F1EFEA]/45 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={skuSearch}
                    onChange={(e) => setSkuSearch(e.target.value)}
                    placeholder={t('Tìm SKU, tên sản phẩm...', 'Search SKU or product...')}
                    className="pl-8 pr-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF]/60 dark:bg-[#0E1512] text-xs w-52"
                  />
                </div>
                <select
                  value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1512] text-xs"
                >
                  <option value="all">{t('Tất cả danh mục', 'All Categories')}</option>
                  {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {lang === 'en' ? v.en : v.vi}
                    </option>
                  ))}
                </select>
                <select
                  value={stateFilter}
                  onChange={(e) => setStateFilter(e.target.value as any)}
                  className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1512] text-xs"
                >
                  <option value="all">{t('Mọi trạng thái', 'All States')}</option>
                  <option value="low">{t('Sắp hết', 'Low Stock')}</option>
                  <option value="out">{t('Hết hàng', 'Out of Stock')}</option>
                  <option value="healthy">{t('An toàn', 'Healthy')}</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#202020]/10 dark:border-white/10 text-left text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
                    <th className="py-2 pr-3">SKU</th>
                    <th className="py-2 pr-3">{t('Sản phẩm & Quy cách', 'Product & Variant')}</th>
                    <th className="py-2 pr-3">{t('Danh mục', 'Category')}</th>
                    <th className="py-2 pr-3 text-right">{t('Tồn kho', 'Stock')}</th>
                    <th className="py-2 pr-3 text-right">{t('Ngưỡng', 'Min')}</th>
                    <th className="py-2 pr-3 text-right">{t('Giá trị tồn', 'Stock Value')}</th>
                    <th className="py-2 pr-3">{t('Trạng thái', 'Status')}</th>
                    <th className="py-2 text-right">{t('Thao tác', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#202020]/6 dark:divide-white/8">
                  {filteredStockRows.slice(0, 80).map((row) => {
                    const catMeta = CATEGORY_LABELS[row.category];
                    return (
                      <tr key={`${row.productId}-${row.sku}`} className="hover:bg-[#F8F5EF]/50 dark:hover:bg-white/5">
                        <td className="py-2.5 pr-3 font-mono font-semibold text-[#00552B] dark:text-[#C6A667] whitespace-nowrap">
                          {row.sku}
                        </td>
                        <td className="py-2.5 pr-3">
                          <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                            {lang === 'en' ? row.productNameEn : row.productNameVi}
                          </span>
                          {row.variantLabel && (
                            <span className="ml-1.5 text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
                              ({row.variantLabel})
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap text-[#202020]/70 dark:text-[#F1EFEA]/70">
                          {catMeta ? (lang === 'en' ? catMeta.en : catMeta.vi) : row.category}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono font-bold tabular-nums">{row.stock}</td>
                        <td className="py-2.5 pr-3 text-right font-mono text-[#202020]/60 dark:text-[#F1EFEA]/60 tabular-nums">
                          ≤ {row.lowStockThreshold}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {formatVndNumber(row.stockValueVnd)} ₫
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              row.stockState === 'out'
                                ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                                : row.stockState === 'low'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                            }`}
                          >
                            {row.stockState === 'out'
                              ? t('Hết hàng', 'Out')
                              : row.stockState === 'low'
                                ? t('Sắp hết', 'Low')
                                : t('An toàn', 'Healthy')}
                          </span>
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busySku === row.sku}
                              onClick={() => handleQuickRestock(row, 10)}
                              className="px-2 py-1 rounded bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] font-semibold hover:bg-[#00552B] hover:text-white cursor-pointer"
                            >
                              +10
                            </button>
                            <button
                              type="button"
                              onClick={() => openAdjustModal(row)}
                              className="px-2 py-1 rounded border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] cursor-pointer"
                            >
                              {t('Điều chỉnh', 'Adjust')}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Inventory Audit Logs */}
          <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
                {t('Nhật ký Biến động Kho (inventory_logs)', 'Inventory Movement Audit Ledger')}
              </h3>
              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('Tải đầy đủ qua Excel', 'Download full log in Excel')}</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#202020]/10 dark:border-white/10 text-left text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
                    <th className="py-2 pr-3">{t('Thời gian', 'Time')}</th>
                    <th className="py-2 pr-3">SKU</th>
                    <th className="py-2 pr-3">{t('Sản phẩm', 'Product')}</th>
                    <th className="py-2 pr-3 text-right">{t('Trước → Sau', 'Prev → New')}</th>
                    <th className="py-2 pr-3 text-right">{t('Chênh lệch', 'Delta')}</th>
                    <th className="py-2 pr-3">{t('Lý do & Ghi chú', 'Reason & Note')}</th>
                    <th className="py-2">{t('Người thực hiện', 'Actor')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#202020]/6 dark:divide-white/8">
                  {(data.inventoryLogs || []).slice(0, 40).map((lg: any) => (
                    <tr key={lg.id} className="hover:bg-[#F8F5EF]/40 dark:hover:bg-white/5">
                      <td className="py-2 pr-3 font-mono text-[11px] whitespace-nowrap opacity-75">{lg.created_at}</td>
                      <td className="py-2 pr-3 font-mono font-semibold text-[#00552B] dark:text-[#C6A667] whitespace-nowrap">
                        {lg.sku}
                      </td>
                      <td className="py-2 pr-3">{lg.product_name}</td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {lg.previous_qty} → <strong>{lg.new_qty}</strong>
                      </td>
                      <td
                        className={`py-2 pr-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                          Number(lg.delta) >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {Number(lg.delta) >= 0 ? `+${lg.delta}` : lg.delta}
                      </td>
                      <td className="py-2 pr-3">
                        <span className="font-semibold">{REASON_LABELS_VI[lg.reason] || lg.reason}</span>
                        {lg.note ? <span className="opacity-70"> · {lg.note}</span> : null}
                      </td>
                      <td className="py-2 text-[11px] opacity-75">{lg.actor_email || 'system'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Customer Restock & Fresh Batch Alerts Queue */}
          <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-1.5">
                  <Bell className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                  <span>{t('Yêu cầu Báo Hàng / Mẻ Rang Mới từ Khách hàng', 'Customer Restock & Fresh Batch Alert Queue')}</span>
                </h3>
                <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                  {t(
                    `${restockAlerts.filter((a) => a.status === 'pending').length} yêu cầu đang chờ báo hàng · Tổng ${restockAlerts.length} đăng ký`,
                    `${restockAlerts.filter((a) => a.status === 'pending').length} pending alerts · ${restockAlerts.length} total`
                  )}
                </p>
              </div>
            </div>
            {restockAlerts.length === 0 ? (
              <p className="text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55 py-4">
                {t('Chưa có khách hàng nào đăng ký nhắc hàng về.', 'No customer restock requests yet.')}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-[#202020]/10 dark:border-white/10 text-[10px] uppercase tracking-wider text-[#202020]/60 dark:text-[#F1EFEA]/60">
                    <tr>
                      <th className="py-2 pr-3">{t('Thời gian', 'Time')}</th>
                      <th className="py-2 pr-3">SKU</th>
                      <th className="py-2 pr-3">{t('Sản phẩm', 'Product')}</th>
                      <th className="py-2 pr-3">{t('Liên hệ khách', 'Customer Contact')}</th>
                      <th className="py-2 pr-3 text-right">{t('Tồn hiện tại', 'Current Stock')}</th>
                      <th className="py-2 text-right">{t('Trạng thái', 'Status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#202020]/6 dark:divide-white/8">
                    {restockAlerts.slice(0, 25).map((al) => (
                      <tr key={al.id} className="hover:bg-[#F8F5EF]/40 dark:hover:bg-white/5">
                        <td className="py-2 pr-3 font-mono text-[11px] whitespace-nowrap opacity-75">{al.created_at}</td>
                        <td className="py-2 pr-3 font-mono font-semibold text-[#00552B] dark:text-[#C6A667] whitespace-nowrap">
                          {al.sku}
                        </td>
                        <td className="py-2 pr-3">
                          <span className="font-medium">{al.product_name}</span>
                          {al.variant_label ? <span className="opacity-65"> · {al.variant_label}</span> : null}
                        </td>
                        <td className="py-2 pr-3 whitespace-nowrap">
                          {[al.contact_phone, al.contact_email].filter(Boolean).join(' · ') || t('Khách lẻ', 'Guest')}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono tabular-nums">{Number(al.current_inventory ?? 0)}</td>
                        <td className="py-2 text-right whitespace-nowrap">
                          {al.status === 'notified' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {t('Đã báo khách', 'Notified')}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={notifyingAlertId === al.id}
                              onClick={() => handleMarkAlertNotified(al.id)}
                              className="px-2.5 py-1 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              {t('Đánh dấu đã báo', 'Mark Notified')}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Smart Reorder Forecasting & Active Subscriptions Dispatch Queue */}
          {smartReorder && (
            <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
              {/* Left 8 cols: Smart Reorder Forecast + Supplier PO PDF */}
              <div className="xl:col-span-8 bg-white dark:bg-[#16221C] rounded-2xl border border-[#00552B]/20 dark:border-[#C6A667]/25 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                      <h3 className="text-sm sm:text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
                        {t('Dự báo Nhập hàng Thông minh & Xuất Phiếu PO NCC', 'Smart Reorder Forecast & Supplier PO PDF')}
                      </h3>
                    </div>
                    <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
                      {t(
                        'Tính tốc độ bán 7 ngày, số ngày còn đủ bán (DOS) và đề xuất số lượng đặt nhập cho 21 ngày tồn kho an toàn.',
                        'Calculates 7-day sales velocity, Days of Supply (DOS), and suggested 21-day target reorder quantities.'
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={supplierNameDraft}
                      onChange={(e) => setSupplierNameDraft(e.target.value)}
                      placeholder={t('Tên Nhà cung cấp (tùy chọn)', 'Supplier name (optional)')}
                      className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#FAF9F6] dark:bg-[#0E1512] text-xs w-44"
                    />
                    <button
                      type="button"
                      disabled={smartReorder.items.length === 0}
                      onClick={() => {
                        const poItems = smartReorder.items.map((it) => ({
                          sku: it.sku,
                          nameVi: it.nameVi,
                          nameEn: it.nameEn,
                          variantLabel: it.variantLabel,
                          currentStock: it.currentStock,
                          dailyVelocity: it.dailyVelocity,
                          daysOfSupply: it.daysOfSupply,
                          orderQty: poQtyOverrides[it.sku] ?? it.suggestedReorderQty,
                          estUnitCostVnd: it.estCostVnd,
                        }));
                        printSupplierPurchaseOrderPdf({
                          lang,
                          supplierName: supplierNameDraft,
                          items: poItems,
                          companySettings: settings,
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-45 text-white text-xs font-semibold cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>{t('Xuất Phiếu PO (PDF)', 'Export Supplier PO PDF')}</span>
                    </button>
                  </div>
                </div>

                {/* Summary Badges */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs tabular-nums">
                  <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/25 border border-red-200 dark:border-red-900/40">
                    <p className="text-[10px] uppercase font-semibold text-red-700 dark:text-red-300">{t('Khẩn cấp (≤3 ngày)', 'Critical (≤3d)')}</p>
                    <p className="text-base font-bold text-red-700 dark:text-red-300">{smartReorder.summary.criticalCount} SKU</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900/40">
                    <p className="text-[10px] uppercase font-semibold text-amber-800 dark:text-amber-300">{t('Cần nhập sớm', 'Warning (≤7d)')}</p>
                    <p className="text-base font-bold text-amber-800 dark:text-amber-300">{smartReorder.summary.warningCount} SKU</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10">
                    <p className="text-[10px] uppercase font-semibold opacity-65">{t('SL đề xuất nhập', 'Suggested Units')}</p>
                    <p className="text-base font-bold text-[#00552B] dark:text-[#C6A667]">
                      {formatVndNumber(smartReorder.summary.totalSuggestedUnits)}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10">
                    <p className="text-[10px] uppercase font-semibold opacity-65">{t('Dự toán vốn nhập', 'Est. PO Cost')}</p>
                    <p className="text-base font-bold text-[#00552B] dark:text-[#C6A667]">
                      {formatVndNumber(smartReorder.summary.totalEstPoCostVnd)}₫
                    </p>
                  </div>
                </div>

                {smartReorder.items.length === 0 ? (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold py-5 text-center">
                    {t('Tất cả SKU đều đủ tồn kho an toàn trên 14 ngày bán.', 'All SKUs have healthy inventory cover (>14 days).')}
                  </p>
                ) : (
                  <div className="overflow-x-auto max-h-[310px] overflow-y-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead className="sticky top-0 bg-white dark:bg-[#16221C] z-10">
                        <tr className="border-b border-[#202020]/10 dark:border-white/10 text-left text-[10px] uppercase text-[#202020]/60 dark:text-[#F1EFEA]/60">
                          <th className="py-2 pr-2">SKU</th>
                          <th className="py-2 pr-2">{t('Sản phẩm', 'Product')}</th>
                          <th className="py-2 pr-2 text-right">{t('Tồn', 'Stk')}</th>
                          <th className="py-2 pr-2 text-right">{t('Bán 7N', '7d Sold')}</th>
                          <th className="py-2 pr-2 text-right">{t('Đủ bán', 'DOS')}</th>
                          <th className="py-2 text-right">{t('SL Đặt PO', 'PO Qty')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#202020]/6 dark:divide-white/8">
                        {smartReorder.items.slice(0, 25).map((it) => {
                          const qtyVal = poQtyOverrides[it.sku] ?? it.suggestedReorderQty;
                          return (
                            <tr key={it.sku} className="hover:bg-[#F8F5EF]/50 dark:hover:bg-white/5">
                              <td className="py-2 pr-2 font-mono font-bold text-[#00552B] dark:text-[#C6A667] whitespace-nowrap">
                                {it.sku}
                              </td>
                              <td className="py-2 pr-2">
                                <span className="font-semibold">{lang === 'en' ? it.nameEn : it.nameVi}</span>
                                {it.variantLabel && <span className="opacity-65"> · {it.variantLabel}</span>}
                              </td>
                              <td className="py-2 pr-2 text-right font-mono font-bold tabular-nums">{it.currentStock}</td>
                              <td className="py-2 pr-2 text-right font-mono tabular-nums opacity-75">{it.sold7d}</td>
                              <td className="py-2 pr-2 text-right whitespace-nowrap">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                                    it.urgency === 'critical'
                                      ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                                      : it.urgency === 'warning'
                                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                                        : 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300'
                                  }`}
                                >
                                  {it.daysOfSupply >= 999 ? t('Theo ngưỡng', 'Min rule') : `${it.daysOfSupply} ${t('ngày', 'd')}`}
                                </span>
                              </td>
                              <td className="py-2 text-right">
                                <input
                                  type="number"
                                  min={0}
                                  max={5000}
                                  value={qtyVal}
                                  onChange={(e) =>
                                    setPoQtyOverrides((prev) => ({
                                      ...prev,
                                      [it.sku]: Math.max(0, Math.round(Number(e.target.value || 0))),
                                    }))
                                  }
                                  className="w-16 px-2 py-1 rounded border border-[#202020]/15 dark:border-white/15 bg-[#FAF9F6] dark:bg-[#0E1512] text-right font-mono font-bold tabular-nums"
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Right 4 cols: Active Subscriptions Due Next 14 Days */}
              <div className="xl:col-span-4 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                    <span>{t('Lịch Rang & Giao Định Kỳ (14 ngày tới)', 'Upcoming Subscription Queue (14d)')}</span>
                  </h3>
                  <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5">
                    {t(
                      `${smartReorder.dueSubscriptions.length} gói Subscribe & Save cần chuẩn bị rang & đóng gói.`,
                      `${smartReorder.dueSubscriptions.length} active recurring deliveries scheduled soon.`
                    )}
                  </p>
                </div>

                {smartReorder.dueSubscriptions.length === 0 ? (
                  <p className="text-xs opacity-60 py-8 text-center">
                    {t('Chưa có lịch giao định kỳ đến hạn trong 14 ngày tới.', 'No subscriptions due within 14 days.')}
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                    {smartReorder.dueSubscriptions.map((sub) => (
                      <div
                        key={sub.id}
                        className="p-3 rounded-xl bg-[#FAF9F6] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 space-y-1 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#00552B] dark:text-[#C6A667] font-mono">
                            {sub.next_delivery_date}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[10px] font-bold">
                            ×{sub.quantity} · {sub.frequency_days}d
                          </span>
                        </div>
                        <p className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                          {lang === 'en' ? sub.product_name_en : sub.product_name_vi}
                        </p>
                        <p className="text-[11px] opacity-70">
                          {sub.variant_label} · {sub.grind_type}
                        </p>
                        <p className="text-[11px] opacity-75 truncate">
                          {sub.full_name || sub.email || t('Hội viên ROAR', 'ROAR Member')}
                          {sub.phone ? ` · ${sub.phone}` : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}
        </>
      )}

      {/* Adjust Stock & Threshold Modal */}
      {adjustRow && (
        <div className="fixed inset-0 z-[90] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={submitAdjustModal}
            className="w-full max-w-md bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/15 dark:border-white/15 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{adjustRow.sku}</p>
                <h4 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {lang === 'en' ? adjustRow.productNameEn : adjustRow.productNameVi}
                  {adjustRow.variantLabel ? ` (${adjustRow.variantLabel})` : ''}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setAdjustRow(null)}
                className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="font-semibold">{t('Số lượng tồn mới', 'New Exact Stock')}</span>
                <input
                  type="number"
                  min={0}
                  required
                  value={exactQtyDraft}
                  onChange={(e) => setExactQtyDraft(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF]/50 dark:bg-[#0E1512] font-mono tabular-nums"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-semibold">{t('Ngưỡng cảnh báo tối thiểu', 'Low-Stock Threshold')}</span>
                <input
                  type="number"
                  min={1}
                  max={5000}
                  required
                  value={thresholdDraft}
                  onChange={(e) => setThresholdDraft(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF]/50 dark:bg-[#0E1512] font-mono tabular-nums"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold">{t('Lý do điều chỉnh', 'Adjustment Reason')}</span>
              <select
                value={reasonDraft}
                onChange={(e) => setReasonDraft(e.target.value as any)}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1512]"
              >
                <option value="restock">{t('Nhập kho bổ sung', 'Restock / Purchase In')}</option>
                <option value="audit_adjust">{t('Điều chỉnh kiểm kê thực tế', 'Stock Audit Adjustment')}</option>
                <option value="damaged">{t('Xuất hao hụt / Hàng mẫu', 'Damaged / Sample Out')}</option>
              </select>
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold">{t('Ghi chú nghiệp vụ', 'Operational Note')}</span>
              <input
                type="text"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder={t('VD: Nhập lô mới từ xưởng Tây Nguyên...', 'e.g., Fresh batch received from roastery...')}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1512]"
              />
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjustRow(null)}
                className="px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
              >
                {t('Hủy', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={busySku === adjustRow.sku}
                className="px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {t('Lưu biến động kho', 'Save Stock Update')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
