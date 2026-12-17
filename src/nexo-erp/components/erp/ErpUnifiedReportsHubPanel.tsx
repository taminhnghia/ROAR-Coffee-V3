import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Briefcase,
  Building2,
  ClipboardCheck,
  Factory,
  FileSpreadsheet,
  FileText,
  Filter,
  Package,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingBag,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import type { ErpSubModuleId, ErpSuiteState } from '../../types/erpTypes';
import {
  buildUnifiedReportDataset,
  exportUnifiedMasterWorkbookExcel,
  fmtVndCompact,
  printUnifiedExecutiveReport,
  type SalesGroupingDimension,
  type UnifiedContractRow,
  type UnifiedReportFilters,
  type UnifiedReportTabId,
} from '../../utils/erpUnifiedReportEngine';
import { ErpOdooDashboardsPanel } from './ErpOdooDashboardsPanel';
import type { ErpDetailTarget } from './ErpRecordDetailDrawer';

interface ErpUnifiedReportsHubPanelProps {
  state: ErpSuiteState;
  onNavigateModule?: (sub: ErpSubModuleId) => void;
  onOpenDetail?: (target: ErpDetailTarget) => void;
  onRefreshState?: () => void;
}

type DatePresetId = 'all' | 'today' | '7d' | '30d' | 'month' | 'quarter';

const REPORT_TABS: Array<{
  id: UnifiedReportTabId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  sourceModule: ErpSubModuleId;
}> = [
  { id: 'executive', label: 'Tổng hợp Điều hành 360°', shortLabel: 'Tổng hợp 360°', icon: BarChart3, sourceModule: 'enterprise_suite' },
  { id: 'sales', label: 'Bán hàng Đa chiều', shortLabel: 'Bán hàng', icon: ShoppingBag, sourceModule: 'sales_fmcg' },
  { id: 'inventory', label: 'Kho vận, Tồn kho & XNT', shortLabel: 'Kho & Tồn', icon: Package, sourceModule: 'warehouse_wms' },
  { id: 'procurement', label: 'Mua hàng & Nhà cung cấp', shortLabel: 'Mua hàng', icon: Briefcase, sourceModule: 'procurement_rfq' },
  { id: 'routes_delivery', label: 'Đi tuyến DMS, Giao vận & COD', shortLabel: 'Đi tuyến & COD', icon: Truck, sourceModule: 'dms_franchise' },
  { id: 'contracts', label: 'Quản lý Hợp đồng & Ký số', shortLabel: 'Hợp đồng', icon: FileText, sourceModule: 'esign' },
  { id: 'finance_cash', label: 'Thu chi, Quỹ 111/112 & Công nợ', shortLabel: 'Thu chi & Quỹ', icon: Wallet, sourceModule: 'cash_treasury' },
  { id: 'production_ops', label: 'Sản xuất, Xưởng rang, QC & Bảo trì', shortLabel: 'SX & QC', icon: Factory, sourceModule: 'mrp_qc' },
  { id: 'hr_mkt_gov', label: 'Nhân sự, Marketing & Phê duyệt', shortLabel: 'HR & MKT', icon: Users, sourceModule: 'hrm_suite' },
];

const SALES_DIMENSIONS: Array<{ id: SalesGroupingDimension; label: string }> = [
  { id: 'branch', label: 'Theo Chi nhánh / Kho' },
  { id: 'employee', label: 'Theo Nhân viên' },
  { id: 'route', label: 'Theo Tuyến DMS' },
  { id: 'region', label: 'Theo Địa bàn' },
  { id: 'channel', label: 'Theo Kênh bán' },
  { id: 'product', label: 'Theo Sản phẩm / SKU' },
  { id: 'customer', label: 'Theo Khách hàng' },
];

const DATE_PRESETS: Array<{ id: DatePresetId; label: string }> = [
  { id: 'all', label: 'Toàn bộ' },
  { id: 'today', label: 'Hôm nay' },
  { id: '7d', label: '7 ngày' },
  { id: '30d', label: '30 ngày' },
  { id: 'month', label: 'Tháng này' },
  { id: 'quarter', label: 'Quý này' },
];

function computePresetDates(preset: DatePresetId): { dateFrom: string; dateTo: string } {
  const now = new Date();
  const toIso = (d: Date) => d.toISOString().slice(0, 10);
  const today = toIso(now);
  if (preset === 'all') return { dateFrom: '', dateTo: '' };
  if (preset === 'today') return { dateFrom: today, dateTo: today };
  if (preset === '7d') {
    const start = new Date(now.getTime() - 6 * 86400_000);
    return { dateFrom: toIso(start), dateTo: today };
  }
  if (preset === '30d') {
    const start = new Date(now.getTime() - 29 * 86400_000);
    return { dateFrom: toIso(start), dateTo: today };
  }
  if (preset === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { dateFrom: toIso(start), dateTo: today };
  }
  const qMonth = Math.floor(now.getMonth() / 3) * 3;
  const start = new Date(now.getFullYear(), qMonth, 1);
  return { dateFrom: toIso(start), dateTo: today };
}

function fmtShortVnd(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(2)} tỷ`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)} tr`;
  return `${Math.round(n).toLocaleString('vi-VN')} đ`;
}

export const ErpUnifiedReportsHubPanel: React.FC<ErpUnifiedReportsHubPanelProps> = ({
  state,
  onNavigateModule,
  onOpenDetail,
  onRefreshState,
}) => {
  const [hubMode, setHubMode] = useState<'odoo_bi' | 'pivot_360'>('odoo_bi');
  const [activeTab, setActiveTab] = useState<UnifiedReportTabId>('executive');
  const [salesDimension, setSalesDimension] = useState<SalesGroupingDimension>('branch');
  const [datePreset, setDatePreset] = useState<DatePresetId>('all');
  const [filters, setFilters] = useState<UnifiedReportFilters>({
    dateFrom: '',
    dateTo: '',
    branch: 'all',
    region: 'all',
    employee: 'all',
    channel: 'all',
    search: '',
  });
  const [invRiskFilter, setInvRiskFilter] = useState<'all' | 'attention' | 'low' | 'expiry'>('all');
  const [routeKindFilter, setRouteKindFilter] = useState<'all' | 'dms_route' | 'delivery_trip'>('all');
  const [contractCatFilter, setContractCatFilter] = useState<'all' | UnifiedContractRow['category']>('all');

  const dataset = useMemo(() => buildUnifiedReportDataset(state, filters), [state, filters]);

  const activeTabMeta = useMemo(
    () => REPORT_TABS.find((t) => t.id === activeTab) || REPORT_TABS[0],
    [activeTab]
  );

  const hasActiveFilters = Boolean(
    filters.dateFrom ||
      filters.dateTo ||
      filters.branch !== 'all' ||
      filters.region !== 'all' ||
      filters.employee !== 'all' ||
      filters.channel !== 'all' ||
      filters.search.trim()
  );

  const applyPreset = (preset: DatePresetId) => {
    setDatePreset(preset);
    const { dateFrom, dateTo } = computePresetDates(preset);
    setFilters((prev) => ({ ...prev, dateFrom, dateTo }));
  };

  const resetFilters = () => {
    setDatePreset('all');
    setFilters({
      dateFrom: '',
      dateTo: '',
      branch: 'all',
      region: 'all',
      employee: 'all',
      channel: 'all',
      search: '',
    });
  };

  const filteredInventoryRows = useMemo(() => {
    return dataset.inventoryRows.filter((row) => {
      if (invRiskFilter === 'attention') return row.riskLabel !== 'Ổn định';
      if (invRiskFilter === 'low') return row.riskLabel === 'Hết hàng' || row.riskLabel === 'Sắp hết';
      if (invRiskFilter === 'expiry') return row.riskLabel === 'Quá hạn' || row.riskLabel === 'Cận date';
      return true;
    });
  }, [dataset.inventoryRows, invRiskFilter]);

  const filteredRouteRows = useMemo(() => {
    if (routeKindFilter === 'all') return dataset.routeDeliveryRows;
    return dataset.routeDeliveryRows.filter((r) => r.kind === routeKindFilter);
  }, [dataset.routeDeliveryRows, routeKindFilter]);

  const filteredContractRows = useMemo(() => {
    if (contractCatFilter === 'all') return dataset.contractRows;
    return dataset.contractRows.filter((c) => c.category === contractCatFilter);
  }, [dataset.contractRows, contractCatFilter]);

  const currentSalesRows = dataset.salesByDimension[salesDimension] || [];

  const periodSummaryText =
    filters.dateFrom || filters.dateTo
      ? `${filters.dateFrom || 'Đầu kỳ'} → ${filters.dateTo || 'Hôm nay'}`
      : 'Toàn thời gian';

  const totalTrackedRecords = dataset.domainScoreboard.reduce((s, d) => s + d.recordCount, 0);

  return (
    <div className="space-y-4 text-slate-900 dark:text-slate-100">
      {/* Header Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 shrink-0 text-[#00552B] dark:text-emerald-400" />
            <h2 className="truncate text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Trung tâm Báo cáo Tổng hợp 360° — ROAR Coffee
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Kỳ phân tích: <span className="font-medium text-slate-700 dark:text-slate-300">{periodSummaryText}</span>
            {' · '}
            <span className="tabular-nums font-medium text-slate-700 dark:text-slate-300">
              {totalTrackedRecords.toLocaleString('vi-VN')}
            </span>{' '}
            bản ghi vận hành hợp nhất (Website ROAR, POS, Kho WMS, Mua hàng, Đi tuyến, Hợp đồng, Thu chi)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => setHubMode('odoo_bi')}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                hubMode === 'odoo_bi'
                  ? 'bg-[#00552B] text-white dark:bg-emerald-600'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              Báo cáo Tổng quan Odoo (31 BI)
            </button>
            <button
              type="button"
              onClick={() => setHubMode('pivot_360')}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                hubMode === 'pivot_360'
                  ? 'bg-[#00552B] text-white dark:bg-emerald-600'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              Pivot 10 Sheet &amp; In CIP
            </button>
          </div>
          {onRefreshState && (
            <button
              type="button"
              onClick={onRefreshState}
              title="Làm mới dữ liệu báo cáo realtime"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Làm mới</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => printUnifiedExecutiveReport(dataset, activeTab, salesDimension, filters)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Printer className="h-3.5 w-3.5" />
            In / Xuất PDF
          </button>
          <button
            type="button"
            onClick={() => exportUnifiedMasterWorkbookExcel(dataset, salesDimension, filters)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00552B] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#004422] dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Xuất Excel 360° (10 Sheet)
          </button>
        </div>
      </div>

      {hubMode === 'odoo_bi' ? (
        <ErpOdooDashboardsPanel
          state={state}
          onNavigateModule={onNavigateModule}
          onOpenDetail={onOpenDetail}
          onRefreshState={onRefreshState}
        />
      ) : (
        <>
      {/* Unified Cross-Filter Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 mr-1">
              <Filter className="h-3.5 w-3.5" />
              Kỳ báo cáo:
            </span>
            {DATE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  datePreset === p.id
                    ? 'bg-[#00552B] text-white dark:bg-emerald-600'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs">
              <input
                type="date"
                value={filters.dateFrom}
                onChange={(e) => {
                  setDatePreset('all');
                  setFilters((f) => ({ ...f, dateFrom: e.target.value }));
                }}
                aria-label="Từ ngày"
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <span className="text-slate-400">→</span>
              <input
                type="date"
                value={filters.dateTo}
                onChange={(e) => {
                  setDatePreset('all');
                  setFilters((f) => ({ ...f, dateTo: e.target.value }));
                }}
                aria-label="Đến ngày"
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3 w-3" />
                Đặt lại lọc
              </button>
            )}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Chi nhánh / Kho
            </label>
            <select
              value={filters.branch}
              onChange={(e) => setFilters((f) => ({ ...f, branch: e.target.value }))}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="all">Tất cả Chi nhánh / Kho</option>
              {dataset.filterOptions.branches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Địa bàn / Khu vực
            </label>
            <select
              value={filters.region}
              onChange={(e) => setFilters((f) => ({ ...f, region: e.target.value }))}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="all">Tất cả Địa bàn</option>
              {dataset.filterOptions.regions.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Nhân viên / Thu ngân
            </label>
            <select
              value={filters.employee}
              onChange={(e) => setFilters((f) => ({ ...f, employee: e.target.value }))}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="all">Tất cả Nhân sự</option>
              {dataset.filterOptions.employees.map((emp) => (
                <option key={emp} value={emp}>
                  {emp}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Kênh bán hàng
            </label>
            <select
              value={filters.channel}
              onChange={(e) => setFilters((f) => ({ ...f, channel: e.target.value }))}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="all">Tất cả Kênh (Web, POS, GT, MT, F&B)</option>
              {dataset.filterOptions.channels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Tìm kiếm nhanh
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                placeholder="Mã đơn, SKU, khách, NCC..."
                className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs text-slate-800 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 9-Pillar Horizontal Navigation Strip */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-1 min-w-max">
          {REPORT_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#00552B] text-white dark:bg-emerald-600'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {tab.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: EXECUTIVE 360° OVERVIEW */}
      {activeTab === 'executive' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <KpiMetricTile
              label="Doanh thu thuần"
              value={fmtShortVnd(dataset.kpis.totalRevenueVnd)}
              sub={`${dataset.kpis.totalOrdersCount} đơn · Lãi gộp ${dataset.kpis.grossMarginPct.toFixed(1)}%`}
              accent="emerald"
              onClick={() => setActiveTab('sales')}
            />
            <KpiMetricTile
              label="Giá trị tồn kho"
              value={fmtShortVnd(dataset.kpis.totalInventoryValueVnd)}
              sub={`${dataset.inventoryStats.totalSkus} SKU · ${dataset.kpis.lowStockOrExpiryCount} cần xử lý`}
              accent={dataset.kpis.lowStockOrExpiryCount > 0 ? 'amber' : 'default'}
              onClick={() => setActiveTab('inventory')}
            />
            <KpiMetricTile
              label="Quỹ 111 & NH 112"
              value={fmtShortVnd(dataset.kpis.totalCashBankVnd)}
              sub={`Thu ${fmtShortVnd(dataset.financeStats.periodCashInVnd)} · Chi ${fmtShortVnd(dataset.financeStats.periodCashOutVnd)}`}
              accent="emerald"
              onClick={() => setActiveTab('finance_cash')}
            />
            <KpiMetricTile
              label="Công nợ AR / AP"
              value={fmtShortVnd(dataset.kpis.totalArRemainingVnd)}
              sub={`Quá hạn ${fmtShortVnd(dataset.kpis.totalArOverdueVnd)} · AP ${fmtShortVnd(dataset.kpis.totalApRemainingVnd)}`}
              accent={dataset.kpis.totalArOverdueVnd > 0 ? 'rose' : 'default'}
              onClick={() => setActiveTab('finance_cash')}
            />
            <KpiMetricTile
              label="Mua hàng PO & COD"
              value={fmtShortVnd(dataset.kpis.totalProcurementVnd)}
              sub={`OTIF ${dataset.procurementStats.avgFillRatePct.toFixed(0)}% · COD thu ${fmtShortVnd(dataset.kpis.totalCodCollectedVnd)}`}
              accent="default"
              onClick={() => setActiveTab('procurement')}
            />
            <KpiMetricTile
              label="Hợp đồng & Phê duyệt"
              value={`${dataset.kpis.totalActiveContracts} HĐ`}
              sub={`${dataset.kpis.totalPendingApprovals} phiếu chờ duyệt · Hủy ${fmtShortVnd(dataset.kpis.totalWastageLossVnd)}`}
              accent={dataset.kpis.totalPendingApprovals > 0 ? 'amber' : 'default'}
              onClick={() => setActiveTab('contracts')}
            />
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Bảng tổng hợp toàn bộ hoạt động doanh nghiệp
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Chọn từng dòng để mở báo cáo chi tiết hoặc đi thẳng tới phân hệ nghiệp vụ gốc
                </p>
              </div>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                {dataset.domainScoreboard.length} phân hệ
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Phân hệ Hoạt động</th>
                    <th className="px-4 py-2.5">Chỉ tiêu trọng tâm</th>
                    <th className="px-4 py-2.5 text-right">Giá trị hiện tại</th>
                    <th className="px-4 py-2.5">Diễn giải chi tiết</th>
                    <th className="px-4 py-2.5 text-right">Bản ghi</th>
                    <th className="px-4 py-2.5 text-right">Truy cập</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {dataset.domainScoreboard.map((row) => {
                    const tabInfo = REPORT_TABS.find((t) => t.id === row.tab);
                    return (
                      <tr
                        key={row.tab}
                        onClick={() => setActiveTab(row.tab)}
                        className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">{row.domain}</td>
                        <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{row.primaryMetricLabel}</td>
                        <td className="px-4 py-2.5 text-right font-bold tabular-nums text-[#00552B] dark:text-emerald-400">
                          {row.primaryMetricValue}
                        </td>
                        <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400">{row.secondaryDetail}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                          {row.recordCount.toLocaleString('vi-VN')}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveTab(row.tab);
                              }}
                              className="font-semibold text-[#00552B] hover:underline dark:text-emerald-400"
                            >
                              Xem báo cáo
                            </button>
                            {onNavigateModule && tabInfo && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onNavigateModule(tabInfo.sourceModule);
                                }}
                                title="Mở phân hệ nghiệp vụ gốc"
                                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                              >
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <SnapshotRankTable
              title="Top Chi nhánh / Kho theo Doanh thu"
              subtitle="Tổng hợp đơn Website, POS, SO & App giao hàng"
              rows={dataset.salesByDimension.branch.slice(0, 5)}
              onViewAll={() => {
                setSalesDimension('branch');
                setActiveTab('sales');
              }}
            />
            <SnapshotRankTable
              title="Top Nhân viên / Thu ngân theo Doanh số"
              subtitle="Hiệu suất chốt đơn và biên lợi nhuận gộp"
              rows={dataset.salesByDimension.employee.slice(0, 5)}
              onViewAll={() => {
                setSalesDimension('employee');
                setActiveTab('sales');
              }}
            />
          </div>
        </div>
      )}

      {/* TAB 2: MULTI-DIMENSIONAL SALES REPORT */}
      {activeTab === 'sales' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <KpiMetricTile
              label="Doanh thu thuần"
              value={fmtShortVnd(dataset.kpis.totalRevenueVnd)}
              sub={`Giảm giá ${fmtShortVnd(dataset.salesOverview.totalDiscountVnd)}`}
              accent="emerald"
            />
            <KpiMetricTile
              label="Tổng đơn hàng"
              value={dataset.kpis.totalOrdersCount.toLocaleString('vi-VN')}
              sub={`Web ${dataset.salesOverview.websiteOrderCount} · SO ${dataset.salesOverview.soCount} · POS ${dataset.salesOverview.posCount}`}
            />
            <KpiMetricTile
              label="Giá trị TB / đơn"
              value={fmtShortVnd(dataset.salesOverview.avgOrderValueVnd)}
              sub={`App giao đồ ăn: ${dataset.salesOverview.deliveryAppCount} đơn`}
            />
            <KpiMetricTile
              label="Lãi gộp ước tính"
              value={fmtShortVnd(dataset.kpis.totalGrossProfitVnd)}
              sub={`Biên LN gộp: ${dataset.kpis.grossMarginPct.toFixed(1)}%`}
              accent="emerald"
            />
            <KpiMetricTile
              label="Báo giá chuyển đổi"
              value={`${dataset.salesOverview.quotationConvertedCount}/${dataset.salesOverview.quotationCount}`}
              sub={
                dataset.salesOverview.quotationCount > 0
                  ? `Tỷ lệ chốt ${((dataset.salesOverview.quotationConvertedCount / dataset.salesOverview.quotationCount) * 100).toFixed(0)}%`
                  : 'Chưa có báo giá'
              }
            />
            <KpiMetricTile
              label="Hàng bán trả lại"
              value={fmtShortVnd(dataset.salesOverview.salesReturnVnd)}
              sub="Credit Note & hoàn trả"
              accent={dataset.salesOverview.salesReturnVnd > 0 ? 'rose' : 'default'}
            />
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {SALES_DIMENSIONS.map((dim) => (
                  <button
                    key={dim.id}
                    type="button"
                    onClick={() => setSalesDimension(dim.id)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      salesDimension === dim.id
                        ? 'bg-[#00552B] text-white dark:bg-emerald-600'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {dim.label}
                  </button>
                ))}
              </div>
              {onNavigateModule && (
                <button
                  type="button"
                  onClick={() => onNavigateModule('sales_fmcg')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#00552B] hover:underline dark:text-emerald-400 shrink-0"
                >
                  Mở Bán hàng SO
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Tiêu chí ({SALES_DIMENSIONS.find((d) => d.id === salesDimension)?.label})</th>
                    <th className="px-3 py-2.5 text-right">Số đơn</th>
                    <th className="px-3 py-2.5 text-right">SL bán</th>
                    <th className="px-3 py-2.5 text-right">Doanh thu thuần</th>
                    <th className="px-3 py-2.5 text-right">Giá vốn (COGS)</th>
                    <th className="px-3 py-2.5 text-right">Lãi gộp</th>
                    <th className="px-3 py-2.5 text-right">Biên LN</th>
                    <th className="px-3 py-2.5 text-right">Đã thu / Còn nợ</th>
                    <th className="px-4 py-2.5 text-right">Tỷ trọng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {currentSalesRows.length === 0 ? (
                    <EmptyTableRow colSpan={9} message="Chưa có dữ liệu bán hàng phù hợp với bộ lọc hiện tại." />
                  ) : (
                    currentSalesRows.map((row) => (
                      <tr key={row.key} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900 dark:text-white">{row.label}</div>
                          {row.subLabel && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">{row.subLabel}</div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
                          {row.orderCount.toLocaleString('vi-VN')}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
                          {row.qtySold.toLocaleString('vi-VN')}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold tabular-nums text-slate-900 dark:text-white">
                          {fmtVndCompact(row.netRevenueVnd)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-400">
                          {fmtVndCompact(row.estimatedCogsVnd)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-[#00552B] dark:text-emerald-400">
                          {fmtVndCompact(row.grossProfitVnd)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
                          {row.grossMarginPct.toFixed(1)}%
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          <span className="text-emerald-700 dark:text-emerald-400">{fmtShortVnd(row.paidVnd)}</span>
                          <span className="text-slate-400"> / </span>
                          <span className={row.unpaidVnd > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-slate-400'}>
                            {fmtShortVnd(row.unpaidVnd)}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                              <div
                                className="h-full rounded-full bg-[#00552B] dark:bg-emerald-500"
                                style={{ width: `${Math.min(100, Math.max(2, row.sharePct))}%` }}
                              />
                            </div>
                            <span className="w-10 text-right tabular-nums font-medium text-slate-700 dark:text-slate-300">
                              {row.sharePct.toFixed(1)}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: INVENTORY, STOCK & XNT FEFO */}
      {activeTab === 'inventory' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <KpiMetricTile
              label="Tổng giá trị tồn kho"
              value={fmtShortVnd(dataset.inventoryStats.totalValueVnd)}
              sub={`${dataset.inventoryStats.totalSkus} mã SKU · ${dataset.inventoryStats.totalUnitsOnHand.toLocaleString('vi-VN')} ĐVT`}
              accent="emerald"
            />
            <KpiMetricTile
              label="Nhập kho trong kỳ"
              value={dataset.inventoryStats.totalInQty.toLocaleString('vi-VN')}
              sub={`Điều chuyển chi nhánh: ${dataset.inventoryStats.branchTransferCount} phiếu`}
            />
            <KpiMetricTile
              label="Xuất kho trong kỳ"
              value={dataset.inventoryStats.totalOutQty.toLocaleString('vi-VN')}
              sub="Xuất bán SO & tiêu hao định lượng"
            />
            <KpiMetricTile
              label="Sắp hết / Hết hàng"
              value={`${dataset.inventoryStats.lowStockCount} SKU`}
              sub="Dưới định mức tồn tối thiểu"
              accent={dataset.inventoryStats.lowStockCount > 0 ? 'amber' : 'default'}
            />
            <KpiMetricTile
              label="Cận date / Quá hạn"
              value={`${dataset.inventoryStats.nearExpiryCount} SKU`}
              sub="Hạn sử dụng ≤ 30 ngày (FEFO)"
              accent={dataset.inventoryStats.nearExpiryCount > 0 ? 'rose' : 'default'}
            />
            <KpiMetricTile
              label="Hao hụt & Kiểm kê"
              value={fmtShortVnd(dataset.inventoryStats.totalWastageVnd)}
              sub={`${dataset.inventoryStats.stocktakeCount} đợt kiểm · Lệch ${fmtShortVnd(dataset.inventoryStats.stocktakeNetVarianceVnd)}`}
              accent={dataset.inventoryStats.totalWastageVnd > 0 ? 'rose' : 'default'}
            />
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: `Tất cả (${dataset.inventoryRows.length})` },
                    { id: 'attention', label: 'Cần xử lý' },
                    { id: 'low', label: 'Sắp hết / Hết' },
                    { id: 'expiry', label: 'Cận / Quá hạn' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setInvRiskFilter(item.id)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      invRiskFilter === item.id
                        ? 'bg-[#00552B] text-white dark:bg-emerald-600'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {onNavigateModule && (
                <button
                  type="button"
                  onClick={() => onNavigateModule('warehouse_wms')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#00552B] hover:underline dark:text-emerald-400"
                >
                  Mở Kho vận WMS
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Mã SKU / Sản phẩm</th>
                    <th className="px-3 py-2.5">Kho lưu trữ</th>
                    <th className="px-3 py-2.5 text-right">Tồn hiện tại</th>
                    <th className="px-3 py-2.5 text-right">Min định mức</th>
                    <th className="px-3 py-2.5 text-right">Nhập kỳ</th>
                    <th className="px-3 py-2.5 text-right">Xuất kỳ</th>
                    <th className="px-3 py-2.5 text-right">Hao hụt</th>
                    <th className="px-3 py-2.5 text-right">Giá trị tồn</th>
                    <th className="px-3 py-2.5">HSD gần nhất</th>
                    <th className="px-4 py-2.5 text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredInventoryRows.length === 0 ? (
                    <EmptyTableRow colSpan={10} message="Không có bản ghi tồn kho phù hợp bộ lọc." />
                  ) : (
                    filteredInventoryRows.map((row) => (
                      <tr key={`${row.sku}_${row.warehouseName}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900 dark:text-white">{row.productName}</div>
                          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{row.sku}</div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">{row.warehouseName}</td>
                        <td className="px-3 py-2.5 text-right font-bold tabular-nums text-slate-900 dark:text-white">
                          {row.qtyOnHand.toLocaleString('vi-VN')} <span className="font-normal text-slate-500">{row.unit}</span>
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-500 dark:text-slate-400">
                          {row.minStockQty.toLocaleString('vi-VN')}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700 dark:text-emerald-400">
                          +{row.qtyInPeriod.toLocaleString('vi-VN')}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
                          -{row.qtyOutPeriod.toLocaleString('vi-VN')}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-rose-600 dark:text-rose-400">
                          {row.wastageQty > 0 ? `-${row.wastageQty.toLocaleString('vi-VN')}` : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                          {fmtVndCompact(row.inventoryValueVnd)}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums text-slate-600 dark:text-slate-300">
                          {row.nearestExpiry || '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold">
                          <span
                            className={
                              row.riskLabel === 'Quá hạn' || row.riskLabel === 'Hết hàng'
                                ? 'text-rose-600 dark:text-rose-400'
                                : row.riskLabel === 'Cận date' || row.riskLabel === 'Sắp hết'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }
                          >
                            {row.riskLabel}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PROCUREMENT & VENDORS */}
      {activeTab === 'procurement' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <KpiMetricTile
              label="Tổng giá trị PO"
              value={fmtShortVnd(dataset.procurementStats.totalPoVnd)}
              sub={`${dataset.procurementStats.poCount} đơn đặt mua`}
              accent="emerald"
            />
            <KpiMetricTile
              label="Giá trị thực nhập"
              value={fmtShortVnd(dataset.procurementStats.totalReceivedVnd)}
              sub="Khớp phiếu nhập kho GRN"
            />
            <KpiMetricTile
              label="Tỷ lệ giao đủ (OTIF)"
              value={`${dataset.procurementStats.avgFillRatePct.toFixed(1)}%`}
              sub="SL thực nhập / SL đặt mua"
              accent={dataset.procurementStats.avgFillRatePct >= 90 ? 'emerald' : 'amber'}
            />
            <KpiMetricTile
              label="Chi phí mua hàng"
              value={fmtShortVnd(dataset.procurementStats.totalLandedCostVnd)}
              sub="Vận chuyển, bốc xếp, hải quan"
            />
            <KpiMetricTile
              label="Trả hàng NCC"
              value={fmtShortVnd(dataset.procurementStats.totalPurchaseReturnVnd)}
              sub="Phiếu xuất trả lỗi chất lượng"
              accent={dataset.procurementStats.totalPurchaseReturnVnd > 0 ? 'rose' : 'default'}
            />
            <KpiMetricTile
              label="Yêu cầu mua (PR)"
              value={`${dataset.procurementStats.prPendingCount} chờ duyệt`}
              sub="Cần chuyển thành RFQ / PO"
              accent={dataset.procurementStats.prPendingCount > 0 ? 'amber' : 'default'}
            />
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Báo cáo Hiệu suất Nhà cung cấp & Đối khớp 3 chiều (PO – GRN – Hóa đơn)
              </h3>
              {onNavigateModule && (
                <button
                  type="button"
                  onClick={() => onNavigateModule('procurement_rfq')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#00552B] hover:underline dark:text-emerald-400"
                >
                  Mở Mua hàng & RFQ
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Nhà cung cấp</th>
                    <th className="px-3 py-2.5 text-right">Số PO</th>
                    <th className="px-3 py-2.5 text-right">SL Đặt / Nhập</th>
                    <th className="px-3 py-2.5 text-right">Tỷ lệ giao đủ</th>
                    <th className="px-3 py-2.5 text-right">Giá trị PO</th>
                    <th className="px-3 py-2.5 text-right">Thực nhập</th>
                    <th className="px-3 py-2.5 text-right">Trả hàng NCC</th>
                    <th className="px-3 py-2.5 text-right">Khớp 3 chiều</th>
                    <th className="px-4 py-2.5 text-right">Công nợ AP 331</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {dataset.procurementRows.length === 0 ? (
                    <EmptyTableRow colSpan={9} message="Chưa có dữ liệu đơn mua hàng trong kỳ lọc." />
                  ) : (
                    dataset.procurementRows.map((p) => (
                      <tr key={p.vendorName} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">{p.vendorName}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{p.poCount}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                          {p.orderedQty.toLocaleString('vi-VN')} / {p.receivedQty.toLocaleString('vi-VN')}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                              <div
                                className="h-full rounded-full bg-[#00552B] dark:bg-emerald-500"
                                style={{ width: `${Math.min(100, Math.max(2, p.fillRatePct))}%` }}
                              />
                            </div>
                            <span className="w-10 text-right tabular-nums font-semibold">
                              {p.fillRatePct.toFixed(0)}%
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold tabular-nums">{fmtVndCompact(p.totalPoValueVnd)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700 dark:text-emerald-400">
                          {fmtVndCompact(p.actualReceivedVnd)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-rose-600 dark:text-rose-400">
                          {p.returnValueVnd > 0 ? fmtVndCompact(p.returnValueVnd) : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                          {p.matchedCount}/{p.poCount}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                          {fmtVndCompact(p.apRemainingVnd)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: DMS ROUTES, DELIVERY & COD RECONCILIATION */}
      {activeTab === 'routes_delivery' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <KpiMetricTile
              label="Tuyến DMS thị trường"
              value={`${dataset.routeStats.dmsRouteCount} tuyến`}
              sub={`Viếng thăm ${dataset.routeStats.dmsCheckedInVisits}/${dataset.routeStats.dmsTotalVisits} điểm`}
              accent="emerald"
            />
            <KpiMetricTile
              label="Doanh số đi tuyến DMS"
              value={fmtShortVnd(dataset.routeStats.dmsOrderValueVnd)}
              sub="Đơn chốt trực tiếp tại điểm bán"
            />
            <KpiMetricTile
              label="Chuyến giao vận"
              value={`${dataset.routeStats.tripCount} chuyến`}
              sub={`Cự ly ${dataset.routeStats.totalDistanceKm.toLocaleString('vi-VN')} km · Xăng ${fmtShortVnd(dataset.routeStats.totalFuelCostVnd)}`}
            />
            <KpiMetricTile
              label="COD cần thu"
              value={fmtShortVnd(dataset.routeStats.codExpectedVnd)}
              sub="Tổng tiền thu hộ theo đơn"
            />
            <KpiMetricTile
              label="COD đã thu thực tế"
              value={fmtShortVnd(dataset.routeStats.codCollectedVnd)}
              sub={`Đã nộp Admin: ${fmtShortVnd(dataset.routeStats.codRemittedVnd)}`}
              accent="emerald"
            />
            <KpiMetricTile
              label="COD chờ nộp Admin"
              value={fmtShortVnd(dataset.routeStats.codPendingRemitVnd)}
              sub="Tài xế đang giữ / chờ đối soát"
              accent={dataset.routeStats.codPendingRemitVnd > 0 ? 'amber' : 'default'}
            />
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: `Tất cả (${dataset.routeDeliveryRows.length})` },
                    { id: 'dms_route', label: 'Tuyến Sales DMS' },
                    { id: 'delivery_trip', label: 'Chuyến giao vận & COD' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setRouteKindFilter(item.id)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      routeKindFilter === item.id
                        ? 'bg-[#00552B] text-white dark:bg-emerald-600'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {onNavigateModule && (
                <button
                  type="button"
                  onClick={() => onNavigateModule('dms_franchise')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#00552B] hover:underline dark:text-emerald-400"
                >
                  Mở DMS & Giao vận
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Mã & Tên tuyến / Chuyến</th>
                    <th className="px-3 py-2.5">Phân loại</th>
                    <th className="px-3 py-2.5">Nhân sự / Tài xế</th>
                    <th className="px-3 py-2.5">Địa bàn / Kho</th>
                    <th className="px-3 py-2.5 text-right">Điểm đạt</th>
                    <th className="px-3 py-2.5 text-right">Cự ly</th>
                    <th className="px-3 py-2.5 text-right">Doanh số / COD</th>
                    <th className="px-3 py-2.5 text-right">Thực thu / Đã nộp</th>
                    <th className="px-4 py-2.5 text-right">Chênh lệch</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredRouteRows.length === 0 ? (
                    <EmptyTableRow colSpan={9} message="Chưa có dữ liệu tuyến DMS hoặc chuyến giao vận trong kỳ lọc." />
                  ) : (
                    filteredRouteRows.map((r) => (
                      <tr key={`${r.kind}_${r.code}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900 dark:text-white">{r.name}</div>
                          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {r.code} · {r.date}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                          {r.kind === 'dms_route' ? 'Tuyến DMS' : 'Chuyến giao xe'}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-slate-800 dark:text-slate-200">{r.staffName}</td>
                        <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">{r.regionOrHub}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {r.completedStops}/{r.plannedStops} ({r.completionPct.toFixed(0)}%)
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                          {r.distanceKm > 0 ? `${r.distanceKm} km` : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                          {fmtVndCompact(r.orderOrCodExpectedVnd)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700 dark:text-emerald-400">
                          {fmtShortVnd(r.codCollectedVnd)} / {fmtShortVnd(r.codRemittedVnd)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                          <span className={r.varianceVnd > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500'}>
                            {r.varianceVnd > 0 ? fmtVndCompact(r.varianceVnd) : 'Khớp'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: CONTRACTS, FRANCHISE, E-SIGN & HR */}
      {activeTab === 'contracts' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <KpiMetricTile
              label="Tổng hồ sơ Hợp đồng"
              value={dataset.contractStats.total.toLocaleString('vi-VN')}
              sub="Tập trung toàn doanh nghiệp"
              accent="emerald"
            />
            <KpiMetricTile
              label="Nhượng quyền / Đại lý"
              value={`${dataset.contractStats.franchiseCount} đối tác`}
              sub={`Tổng hạn mức ${fmtShortVnd(dataset.contractStats.totalCreditLimitVnd)}`}
            />
            <KpiMetricTile
              label="Ký số SHA-256 hoàn tất"
              value={`${dataset.contractStats.esignSignedCount} chứng từ`}
              sub="Đã ký tay & niêm phong"
              accent="emerald"
            />
            <KpiMetricTile
              label="Chờ ký / Đang trình"
              value={`${dataset.contractStats.esignPendingCount} chứng từ`}
              sub="Cần đối tác hoặc lãnh đạo ký"
              accent={dataset.contractStats.esignPendingCount > 0 ? 'amber' : 'default'}
            />
            <KpiMetricTile
              label="Hợp đồng Lao động"
              value={`${dataset.contractStats.hrActiveCount} nhân sự`}
              sub="Đang có hiệu lực"
            />
            <KpiMetricTile
              label="Cho thuê thiết bị"
              value={`${dataset.contractStats.rentalCount} lịch`}
              sub="Máy pha cà phê & tài sản"
            />
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    'all',
                    'Nhượng quyền / Đại lý',
                    'Ký số điện tử',
                    'Hợp đồng Lao động',
                    'Cho thuê thiết bị',
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setContractCatFilter(cat)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      contractCatFilter === cat
                        ? 'bg-[#00552B] text-white dark:bg-emerald-600'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {cat === 'all' ? `Tất cả (${dataset.contractRows.length})` : cat}
                  </button>
                ))}
              </div>
              {onNavigateModule && (
                <button
                  type="button"
                  onClick={() => onNavigateModule('esign')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#00552B] hover:underline dark:text-emerald-400"
                >
                  Mở Ký điện tử
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Mã HĐ</th>
                    <th className="px-3 py-2.5">Nhóm Hợp đồng</th>
                    <th className="px-3 py-2.5">Tiêu đề & Đối tác</th>
                    <th className="px-3 py-2.5">Địa bàn / Phòng ban</th>
                    <th className="px-3 py-2.5 text-right">Giá trị / Hạn mức</th>
                    <th className="px-3 py-2.5">Hiệu lực</th>
                    <th className="px-4 py-2.5 text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredContractRows.length === 0 ? (
                    <EmptyTableRow colSpan={7} message="Chưa có hồ sơ hợp đồng phù hợp bộ lọc." />
                  ) : (
                    filteredContractRows.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-2.5 font-mono font-semibold text-slate-800 dark:text-slate-200">{c.code}</td>
                        <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">{c.category}</td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900 dark:text-white">{c.title}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{c.counterparty}</div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">{c.regionOrDept}</td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                          {c.valueOrLimitVnd > 0 ? fmtVndCompact(c.valueOrLimitVnd) : '—'}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums text-slate-600 dark:text-slate-300">
                          {c.startDate || '—'} → {c.endDate || '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold">
                          <span className={c.isAttention ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}>
                            {c.statusLabel}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: FINANCE, CASH 111/112, AR/AP, VAT & BUDGET */}
      {activeTab === 'finance_cash' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <KpiMetricTile
              label="Tiền mặt (TK 111)"
              value={fmtShortVnd(dataset.financeStats.cash111Vnd)}
              sub={`Chờ nộp chuỗi: ${fmtShortVnd(dataset.financeStats.pendingRemittancesVnd)}`}
              accent="emerald"
            />
            <KpiMetricTile
              label="Ngân hàng (TK 112)"
              value={fmtShortVnd(dataset.financeStats.bank112Vnd)}
              sub={`Tổng tiền: ${fmtShortVnd(dataset.kpis.totalCashBankVnd)}`}
              accent="emerald"
            />
            <KpiMetricTile
              label="Thu / Chi trong kỳ"
              value={fmtShortVnd(dataset.financeStats.periodCashInVnd - dataset.financeStats.periodCashOutVnd)}
              sub={`Thu ${fmtShortVnd(dataset.financeStats.periodCashInVnd)} · Chi ${fmtShortVnd(dataset.financeStats.periodCashOutVnd)}`}
            />
            <KpiMetricTile
              label="Phải thu AR (TK 131)"
              value={fmtShortVnd(dataset.financeStats.arTotalRemainingVnd)}
              sub={`Quá hạn: ${fmtShortVnd(dataset.financeStats.arOverdueVnd)}`}
              accent={dataset.financeStats.arOverdueVnd > 0 ? 'rose' : 'default'}
            />
            <KpiMetricTile
              label="Phải trả AP (TK 331)"
              value={fmtShortVnd(dataset.financeStats.apTotalRemainingVnd)}
              sub={`Bút toán GL: ${dataset.financeStats.journalCount}`}
            />
            <KpiMetricTile
              label="VAT Đầu ra / Đầu vào"
              value={fmtShortVnd(dataset.financeStats.vatOutputVnd - dataset.financeStats.vatInputVnd)}
              sub={`Ra ${fmtShortVnd(dataset.financeStats.vatOutputVnd)} · Vào ${fmtShortVnd(dataset.financeStats.vatInputVnd)}`}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
              <span>
                Ngân sách kế hoạch:{' '}
                <strong className="tabular-nums text-slate-900 dark:text-white">
                  {fmtVndCompact(dataset.financeStats.budgetPlannedVnd)}
                </strong>
              </span>
              <span>
                Thực chi ngân sách:{' '}
                <strong className="tabular-nums text-slate-900 dark:text-white">
                  {fmtVndCompact(dataset.financeStats.budgetActualVnd)}
                </strong>
              </span>
              <span>
                Giá trị còn lại TSCĐ (211/214):{' '}
                <strong className="tabular-nums text-slate-900 dark:text-white">
                  {fmtVndCompact(dataset.financeStats.fixedAssetNbvVnd)}
                </strong>
              </span>
            </div>
            {onNavigateModule && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigateModule('cash_treasury')}
                  className="inline-flex items-center gap-1 font-semibold text-[#00552B] hover:underline dark:text-emerald-400"
                >
                  Mở Quỹ & Thu chi
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateModule('accounting_gl')}
                  className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:underline dark:text-slate-300"
                >
                  Sổ cái Kế toán GL
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Sổ tổng hợp Két tiền mặt chi nhánh (TK 111) & Tài khoản Ngân hàng (TK 112)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Mã & Tên Quỹ / Ngân hàng</th>
                    <th className="px-3 py-2.5">Tài khoản</th>
                    <th className="px-3 py-2.5">Người phụ trách</th>
                    <th className="px-3 py-2.5 text-right">Đầu kỳ</th>
                    <th className="px-3 py-2.5 text-right">Thu trong kỳ</th>
                    <th className="px-3 py-2.5 text-right">Chi trong kỳ</th>
                    <th className="px-3 py-2.5 text-right">Tồn hiện tại</th>
                    <th className="px-4 py-2.5 text-right">Kiểm soát hạn mức</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {dataset.vaultRows.length === 0 ? (
                    <EmptyTableRow colSpan={8} message="Chưa có két tiền mặt hoặc tài khoản ngân hàng được khai báo." />
                  ) : (
                    dataset.vaultRows.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900 dark:text-white">{v.name}</div>
                          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{v.code}</div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-600 dark:text-slate-300">{v.accountCode}</td>
                        <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">{v.custodian}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-400">
                          {fmtVndCompact(v.openingVnd)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700 dark:text-emerald-400">
                          +{fmtVndCompact(v.cashInVnd)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-rose-600 dark:text-rose-400">
                          -{fmtVndCompact(v.cashOutVnd)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold tabular-nums text-slate-900 dark:text-white">
                          {fmtVndCompact(v.currentBalanceVnd)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold">
                          <span className={v.overLimit ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}>
                            {v.overLimit ? 'Vượt hạn mức két' : 'An toàn'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 8: PRODUCTION, ROASTERY MRP, QC & MAINTENANCE */}
      {activeTab === 'production_ops' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <KpiMetricTile
              label="Lệnh SX / Xưởng rang"
              value={`${dataset.productionStats.moDoneCount}/${dataset.productionStats.moCount}`}
              sub="Hoàn tất / Tổng lệnh MO"
              accent="emerald"
            />
            <KpiMetricTile
              label="Sản lượng thực đạt"
              value={dataset.productionStats.producedQty.toLocaleString('vi-VN')}
              sub={`Kế hoạch ${dataset.productionStats.plannedQty.toLocaleString('vi-VN')} · Phế phẩm ${dataset.productionStats.scrapQty}`}
            />
            <KpiMetricTile
              label="Tổng giá thành SX"
              value={fmtShortVnd(dataset.productionStats.totalManufacturingCostVnd)}
              sub="NVL + Nhân công + Chi phí chung"
            />
            <KpiMetricTile
              label="Kiểm soát chất lượng QC"
              value={`${dataset.productionStats.qcPassRatePct.toFixed(1)}%`}
              sub={`${dataset.productionStats.qcCount} phiếu kiểm định`}
              accent={dataset.productionStats.qcPassRatePct >= 95 ? 'emerald' : 'amber'}
            />
            <KpiMetricTile
              label="Bảo trì thiết bị mở"
              value={`${dataset.productionStats.maintenanceOpenCount} phiếu`}
              sub={`Chi phí dự kiến ${fmtShortVnd(dataset.productionStats.maintenanceEstCostVnd)}`}
              accent={dataset.productionStats.maintenanceOpenCount > 0 ? 'amber' : 'default'}
            />
            <KpiMetricTile
              label="Hao hụt / Hủy hàng"
              value={fmtShortVnd(dataset.productionStats.wastageLossVnd)}
              sub="Thiệt hại NVL & thành phẩm"
              accent={dataset.productionStats.wastageLossVnd > 0 ? 'rose' : 'default'}
            />
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Chi tiết Lệnh Sản xuất / Xưởng rang (MRP)
              </h3>
              {onNavigateModule && (
                <button
                  type="button"
                  onClick={() => onNavigateModule('mrp_qc')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#00552B] hover:underline dark:text-emerald-400"
                >
                  Mở Sản xuất & QC
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Mã MO</th>
                    <th className="px-3 py-2.5">Thành phẩm</th>
                    <th className="px-3 py-2.5">Phụ trách</th>
                    <th className="px-3 py-2.5 text-right">Kế hoạch</th>
                    <th className="px-3 py-2.5 text-right">Đạt / Phế phẩm</th>
                    <th className="px-3 py-2.5 text-right">Tổng giá thành</th>
                    <th className="px-4 py-2.5 text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(state.manufacturingOrders || []).length === 0 ? (
                    <EmptyTableRow colSpan={7} message="Chưa có lệnh sản xuất nào được khởi tạo." />
                  ) : (
                    (state.manufacturingOrders || []).slice(0, 30).map((mo) => (
                      <tr key={mo.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-2.5 font-mono font-semibold text-slate-800 dark:text-slate-200">{mo.code}</td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900 dark:text-white">{mo.productName}</div>
                          <div className="font-mono text-[11px] text-slate-500">{mo.productSku}</div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">{mo.assignee}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{mo.plannedQty.toLocaleString('vi-VN')}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            {mo.producedQty.toLocaleString('vi-VN')}
                          </span>
                          <span className="text-slate-400"> / </span>
                          <span className={mo.scrapQty > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'}>
                            {mo.scrapQty}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                          {fmtVndCompact(mo.totalCostVnd)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-slate-700 dark:text-slate-300">
                          {mo.status === 'done'
                            ? 'Hoàn tất'
                            : mo.status === 'qc_pending'
                            ? 'Chờ QC'
                            : mo.status === 'in_progress'
                            ? 'Đang SX'
                            : 'Nháp'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 9: HR, QR/GPS ATTENDANCE, MARKETING ROI & GOVERNANCE */}
      {activeTab === 'hr_mkt_gov' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#00552B] dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Nhân sự & Chấm công QR/GPS</h3>
              </div>
              {onNavigateModule && (
                <button
                  type="button"
                  onClick={() => onNavigateModule('hrm_suite')}
                  className="text-xs font-semibold text-[#00552B] hover:underline dark:text-emerald-400"
                >
                  Mở HRM
                </button>
              )}
            </div>
            <dl className="mt-3 divide-y divide-slate-100 text-xs dark:divide-slate-800">
              <StatDetailRow label="Tổng hồ sơ nhân sự" value={`${dataset.hrMktGovStats.employeeCount} nhân sự`} />
              <StatDetailRow label="Lượt chấm công trong kỳ" value={`${dataset.hrMktGovStats.attendanceRecordsCount} lượt`} />
              <StatDetailRow label="Tỷ lệ đi làm đúng giờ" value={`${dataset.hrMktGovStats.attendanceOnTimePct.toFixed(1)}%`} />
              <StatDetailRow label="Số lượt đi muộn" value={`${dataset.hrMktGovStats.attendanceLateCount} lượt`} />
              <StatDetailRow label="Tổng giờ công ghi nhận" value={`${dataset.hrMktGovStats.totalWorkedHours.toFixed(1)} giờ`} />
              <StatDetailRow label="Đơn nghỉ phép chờ duyệt" value={`${dataset.hrMktGovStats.leavePendingCount} đơn`} />
            </dl>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#00552B] dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Marketing ROI & Phễu Lead CRM</h3>
              </div>
              {onNavigateModule && (
                <button
                  type="button"
                  onClick={() => onNavigateModule('marketing_campaigns')}
                  className="text-xs font-semibold text-[#00552B] hover:underline dark:text-emerald-400"
                >
                  Mở MKT
                </button>
              )}
            </div>
            <dl className="mt-3 divide-y divide-slate-100 text-xs dark:divide-slate-800">
              <StatDetailRow label="Chiến dịch Marketing" value={`${dataset.hrMktGovStats.mktCampaignCount} chiến dịch`} />
              <StatDetailRow label="Tổng ngân sách phân bổ" value={fmtVndCompact(dataset.hrMktGovStats.mktBudgetVnd)} />
              <StatDetailRow label="Chi tiêu thực tế" value={fmtVndCompact(dataset.hrMktGovStats.mktSpentVnd)} />
              <StatDetailRow label="Doanh thu quy đổi" value={fmtVndCompact(dataset.hrMktGovStats.mktRevenueVnd)} />
              <StatDetailRow label="Hiệu quả ROAS" value={`${dataset.hrMktGovStats.mktRoas.toFixed(2)}x`} />
              <StatDetailRow
                label="Phễu Lead chốt thắng"
                value={`${dataset.hrMktGovStats.leadsWon}/${dataset.hrMktGovStats.leadsTotal} (${fmtShortVnd(dataset.hrMktGovStats.leadsPipelineVnd)})`}
              />
            </dl>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-[#00552B] dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Phê duyệt Đa cấp & Kiểm toán</h3>
              </div>
              {onNavigateModule && (
                <button
                  type="button"
                  onClick={() => onNavigateModule('approvals')}
                  className="text-xs font-semibold text-[#00552B] hover:underline dark:text-emerald-400"
                >
                  Mở Phê duyệt
                </button>
              )}
            </div>
            <dl className="mt-3 divide-y divide-slate-100 text-xs dark:divide-slate-800">
              <StatDetailRow label="Phiếu đang chờ duyệt" value={`${dataset.hrMktGovStats.approvalsPending} phiếu`} />
              <StatDetailRow label="Tổng giá trị đã phê duyệt" value={fmtVndCompact(dataset.hrMktGovStats.approvalsApprovedVnd)} />
              <StatDetailRow label="Nhật ký kiểm toán (Audit Diff)" value={`${dataset.hrMktGovStats.auditDiffCount} bản ghi`} />
              <StatDetailRow label="Đơn hàng Website đồng bộ ERP" value={`${dataset.salesOverview.websiteOrderCount} đơn`} />
              <StatDetailRow label="Chứng từ ký số SHA-256" value={`${dataset.contractStats.esignSignedCount} đã ký`} />
              <StatDetailRow label="Bút toán Sổ cái GL" value={`${dataset.financeStats.journalCount} bút toán`} />
            </dl>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <span>
          Báo cáo đang xem: <strong className="text-slate-700 dark:text-slate-300">{activeTabMeta.label}</strong> · Chuẩn thương hiệu ROAR COFFEE® ERP
        </span>
        {onNavigateModule && (
          <button
            type="button"
            onClick={() => onNavigateModule(activeTabMeta.sourceModule)}
            className="inline-flex items-center gap-1 font-semibold text-[#00552B] hover:underline dark:text-emerald-400"
          >
            Đi tới phân hệ nguồn
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
        </>
      )}
    </div>
  );
};

const KpiMetricTile: React.FC<{
  label: string;
  value: string;
  sub: string;
  accent?: 'default' | 'emerald' | 'amber' | 'rose';
  onClick?: () => void;
}> = ({ label, value, sub, accent = 'default', onClick }) => {
  const valueTone =
    accent === 'emerald'
      ? 'text-[#00552B] dark:text-emerald-400'
      : accent === 'amber'
      ? 'text-amber-700 dark:text-amber-400'
      : accent === 'rose'
      ? 'text-rose-600 dark:text-rose-400'
      : 'text-slate-900 dark:text-white';

  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`rounded-xl border border-slate-200 bg-white p-3.5 text-left dark:border-slate-800 dark:bg-slate-900 ${
        onClick ? 'transition-colors hover:border-slate-300 hover:bg-slate-50 dark:hover:border-slate-700 dark:hover:bg-slate-800/60' : ''
      }`}
    >
      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">{label}</div>
      <div className={`mt-1 text-lg font-bold tracking-tight tabular-nums ${valueTone}`}>{value}</div>
      <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">{sub}</div>
    </Tag>
  );
};

const SnapshotRankTable: React.FC<{
  title: string;
  subtitle: string;
  rows: Array<{
    key: string;
    label: string;
    orderCount: number;
    netRevenueVnd: number;
    grossMarginPct: number;
    sharePct: number;
  }>;
  onViewAll: () => void;
}> = ({ title, subtitle, rows, onViewAll }) => (
  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
    <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
      <div>
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</p>
      </div>
      <button
        type="button"
        onClick={onViewAll}
        className="text-xs font-semibold text-[#00552B] hover:underline dark:text-emerald-400"
      >
        Xem đầy đủ
      </button>
    </div>
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
          <tr>
            <th className="px-4 py-2">Tên</th>
            <th className="px-3 py-2 text-right">Đơn</th>
            <th className="px-3 py-2 text-right">Doanh thu</th>
            <th className="px-4 py-2 text-right">Tỷ trọng</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.length === 0 ? (
            <EmptyTableRow colSpan={4} message="Chưa có dữ liệu trong kỳ lọc." />
          ) : (
            rows.map((r) => (
              <tr key={r.key} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="px-4 py-2 font-medium text-slate-900 dark:text-white truncate max-w-[180px]">{r.label}</td>
                <td className="px-3 py-2 text-right tabular-nums text-slate-600 dark:text-slate-300">{r.orderCount}</td>
                <td className="px-3 py-2 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                  {fmtShortVnd(r.netRevenueVnd)}
                </td>
                <td className="px-4 py-2 text-right tabular-nums text-slate-600 dark:text-slate-300">
                  {r.sharePct.toFixed(1)}%
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  </div>
);

const StatDetailRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex items-center justify-between py-2">
    <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
    <dd className="font-semibold tabular-nums text-slate-900 dark:text-white">{value}</dd>
  </div>
);

const EmptyTableRow: React.FC<{ colSpan: number; message: string }> = ({ colSpan, message }) => (
  <tr>
    <td colSpan={colSpan} className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
      {message}
    </td>
  </tr>
);
