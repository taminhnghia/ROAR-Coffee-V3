import React, { useMemo, useState } from 'react';
import * as XLSX from '../../../lib/spreadsheetService';
import {
  ArrowUpRight,
  Calendar,
  ChevronRight,
  ExternalLink,
  FileSpreadsheet,
  Filter,
  LayoutGrid,
  Link2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { ErpSubModuleId, ErpSuiteState } from '../../types/erpTypes';
import type { ErpDetailTarget } from './ErpRecordDetailDrawer';
import { resolveTargetByCode } from './erpOrderLinkResolver';
import { openEmployeeProfileModal } from '../../utils/erpEmployeeOrgChart';
import {
  OdooAreaChart,
  OdooBarChart,
  OdooBenchmarkGauge,
  OdooDonutChart,
  OdooFinancialSummaryCard,
  OdooFunnelChart,
  OdooKpiCard,
  OdooPyramidChart,
  OdooRankingTable,
  OdooTreemap,
  type AreaPoint,
  type BarDatum,
  type RankingRow,
} from './OdooChartPrimitives';

export interface ErpOdooDashboardsPanelProps {
  state: ErpSuiteState;
  onNavigateModule?: (sub: ErpSubModuleId) => void;
  onOpenDetail?: (target: ErpDetailTarget) => void;
  onRefreshState?: () => void;
}

type OdooDashboardId =
  | 'sales_overview'
  | 'sales_products'
  | 'sales_pos'
  | 'sales_pos_restaurant'
  | 'sales_rental'
  | 'sub_overview'
  | 'sub_mrr_progress'
  | 'sub_retention'
  | 'sub_salespeople'
  | 'crm_leads'
  | 'crm_pipeline'
  | 'fin_accounting'
  | 'fin_invoicing'
  | 'fin_benchmarks'
  | 'fin_expenses'
  | 'log_daily_ops'
  | 'log_ops_analysis'
  | 'log_inventory_metrics'
  | 'log_purchasing'
  | 'log_manufacturing'
  | 'srv_projects'
  | 'srv_timesheets'
  | 'srv_helpdesk'
  | 'srv_phone'
  | 'mkt_events'
  | 'mkt_email'
  | 'web_livechat'
  | 'web_livechat_ongoing'
  | 'web_ecommerce'
  | 'hr_payroll'
  | 'hr_employee';

interface OdooSidebarGroup {
  groupTitle: string;
  items: Array<{
    id: OdooDashboardId;
    label: string;
    sourceModule: ErpSubModuleId;
    relatedModules: Array<{ id: ErpSubModuleId; label: string }>;
  }>;
}

const ODOO_SIDEBAR_GROUPS: OdooSidebarGroup[] = [
  {
    groupTitle: 'BÁN HÀNG',
    items: [
      {
        id: 'sales_overview',
        label: 'Bán hàng',
        sourceModule: 'sales_fmcg',
        relatedModules: [
          { id: 'sales_fmcg', label: 'Đơn Bán SO' },
          { id: 'omnichannel_tax', label: 'HĐĐT VAT' },
          { id: 'cash_treasury', label: 'Thu tiền & Quỹ' },
        ],
      },
      {
        id: 'sales_products',
        label: 'Sản phẩm',
        sourceModule: 'sales_fmcg',
        relatedModules: [
          { id: 'sales_fmcg', label: 'Đơn Bán SO' },
          { id: 'warehouse_wms', label: 'Kho WMS' },
          { id: 'system_setup', label: 'Danh mục SKU' },
        ],
      },
      {
        id: 'sales_pos',
        label: 'POS',
        sourceModule: 'retail_loyalty',
        relatedModules: [
          { id: 'retail_loyalty', label: 'POS & Loyalty' },
          { id: 'cash_treasury', label: 'Ca Thu ngân' },
        ],
      },
      {
        id: 'sales_pos_restaurant',
        label: 'POS - Nhà hàng',
        sourceModule: 'pos_restaurant',
        relatedModules: [
          { id: 'pos_restaurant', label: 'POS Nhà hàng' },
          { id: 'chain_ops', label: 'Bếp KDS & Chuỗi' },
        ],
      },
      {
        id: 'sales_rental',
        label: 'Cho thuê',
        sourceModule: 'rental',
        relatedModules: [
          { id: 'rental', label: 'Cho thuê Thiết bị' },
          { id: 'maintenance', label: 'Bảo trì Tài sản' },
        ],
      },
    ],
  },
  {
    groupTitle: 'GÓI ĐĂNG KÝ',
    items: [
      {
        id: 'sub_overview',
        label: 'Gói đăng ký',
        sourceModule: 'dms_franchise',
        relatedModules: [
          { id: 'dms_franchise', label: 'HĐ Nhượng quyền & Định kỳ' },
          { id: 'retail_loyalty', label: 'Hội viên Loyalty' },
        ],
      },
      {
        id: 'sub_mrr_progress',
        label: 'Tiến triển MRR',
        sourceModule: 'dms_franchise',
        relatedModules: [
          { id: 'dms_franchise', label: 'HĐ Nhượng quyền' },
          { id: 'sales_fmcg', label: 'Đơn Bán SO' },
        ],
      },
      {
        id: 'sub_retention',
        label: 'Tỷ lệ giữ chân',
        sourceModule: 'retail_loyalty',
        relatedModules: [
          { id: 'retail_loyalty', label: 'Hội viên Loyalty' },
          { id: 'dms_franchise', label: 'Đối tác Định kỳ' },
        ],
      },
      {
        id: 'sub_salespeople',
        label: 'Chuyên viên sales',
        sourceModule: 'sales_fmcg',
        relatedModules: [
          { id: 'sales_fmcg', label: 'Đơn Bán SO' },
          { id: 'dms_franchise', label: 'HĐ Nhượng quyền' },
        ],
      },
    ],
  },
  {
    groupTitle: 'CRM',
    items: [
      {
        id: 'crm_leads',
        label: 'Lead',
        sourceModule: 'marketing_crm_leads',
        relatedModules: [
          { id: 'marketing_crm_leads', label: 'Phễu Lead CRM' },
          { id: 'marketing_campaigns', label: 'Chiến dịch MKT' },
        ],
      },
      {
        id: 'crm_pipeline',
        label: 'Quy trình',
        sourceModule: 'marketing_crm_leads',
        relatedModules: [
          { id: 'marketing_crm_leads', label: 'Phễu CRM' },
          { id: 'sales_fmcg', label: 'Báo giá & SO' },
        ],
      },
    ],
  },
  {
    groupTitle: 'TÀI CHÍNH',
    items: [
      {
        id: 'fin_accounting',
        label: 'Kế toán',
        sourceModule: 'accounting_gl',
        relatedModules: [
          { id: 'accounting_gl', label: 'Sổ cái GL TT200' },
          { id: 'cash_treasury', label: 'Quỹ Tiền 111/112' },
          { id: 'chain_finance', label: 'Tài sản & Tài chính' },
        ],
      },
      {
        id: 'fin_invoicing',
        label: 'Xuất hóa đơn',
        sourceModule: 'omnichannel_tax',
        relatedModules: [
          { id: 'omnichannel_tax', label: 'HĐĐT VAT NĐ123' },
          { id: 'accounting_gl', label: 'Công nợ AR 131' },
        ],
      },
      {
        id: 'fin_benchmarks',
        label: 'Tiêu chuẩn',
        sourceModule: 'accounting_gl',
        relatedModules: [
          { id: 'accounting_gl', label: 'Sổ cái GL' },
          { id: 'cash_treasury', label: 'Ngân quỹ' },
          { id: 'warehouse_wms', label: 'Giá trị Tồn kho' },
        ],
      },
      {
        id: 'fin_expenses',
        label: 'Chi phí',
        sourceModule: 'cash_treasury',
        relatedModules: [
          { id: 'cash_treasury', label: 'Phiếu Chi Quỹ' },
          { id: 'approvals', label: 'Phê duyệt Chi phí' },
          { id: 'accounting_gl', label: 'Sổ cái GL' },
        ],
      },
    ],
  },
  {
    groupTitle: 'LOGISTICS',
    items: [
      {
        id: 'log_daily_ops',
        label: 'Hoạt động hàng ngày',
        sourceModule: 'warehouse_wms',
        relatedModules: [
          { id: 'warehouse_wms', label: 'Phiếu Xuất/Nhập Kho' },
          { id: 'omnichannel_tax', label: 'Đơn Giao vận' },
        ],
      },
      {
        id: 'log_ops_analysis',
        label: 'Phân tích nghiệp vụ',
        sourceModule: 'warehouse_wms',
        relatedModules: [
          { id: 'warehouse_wms', label: 'Dịch chuyển Kho' },
          { id: 'store_ops', label: 'Kiểm kê Kho' },
        ],
      },
      {
        id: 'log_inventory_metrics',
        label: 'Số liệu kho',
        sourceModule: 'warehouse_wms',
        relatedModules: [
          { id: 'warehouse_wms', label: 'Lô Tồn kho FEFO' },
          { id: 'roastery_pro_ops', label: 'Kiểm kê QR' },
        ],
      },
      {
        id: 'log_purchasing',
        label: 'Phân tích mua hàng',
        sourceModule: 'procurement_rfq',
        relatedModules: [
          { id: 'procurement_rfq', label: 'Mua hàng RFQ/PO' },
          { id: 'accounting_gl', label: 'Công nợ AP 331' },
        ],
      },
      {
        id: 'log_manufacturing',
        label: 'Sản xuất',
        sourceModule: 'mrp_qc',
        relatedModules: [
          { id: 'mrp_qc', label: 'Lệnh Sản xuất MRP & QC' },
          { id: 'roastery_pro_ops', label: 'Xưởng Rang Pro' },
        ],
      },
    ],
  },
  {
    groupTitle: 'DỊCH VỤ',
    items: [
      {
        id: 'srv_projects',
        label: 'Dự án',
        sourceModule: 'timesheet_budget',
        relatedModules: [
          { id: 'timesheet_budget', label: 'Timesheet & Ngân sách' },
          { id: 'approvals', label: 'Phê duyệt Dự án' },
        ],
      },
      {
        id: 'srv_timesheets',
        label: 'Bảng chấm công',
        sourceModule: 'timesheet_budget',
        relatedModules: [
          { id: 'timesheet_budget', label: 'Bảng công & QR/GPS' },
          { id: 'hrm_suite', label: 'Nhân sự HRM' },
        ],
      },
      {
        id: 'srv_helpdesk',
        label: 'Hỗ trợ',
        sourceModule: 'maintenance',
        relatedModules: [
          { id: 'maintenance', label: 'Phiếu Sự cố / Bảo trì' },
          { id: 'approvals', label: 'Yêu cầu Nội bộ' },
        ],
      },
      {
        id: 'srv_phone',
        label: 'Phone',
        sourceModule: 'discuss',
        relatedModules: [
          { id: 'discuss', label: 'Thảo luận & Tổng đài' },
          { id: 'marketing_crm_leads', label: 'Lead CRM' },
        ],
      },
    ],
  },
  {
    groupTitle: 'MARKETING',
    items: [
      {
        id: 'mkt_events',
        label: 'Sự kiện',
        sourceModule: 'events_surveys',
        relatedModules: [
          { id: 'events_surveys', label: 'Sự kiện & Khảo sát' },
          { id: 'marketing_campaigns', label: 'Chiến dịch MKT' },
        ],
      },
      {
        id: 'mkt_email',
        label: 'Marketing qua email',
        sourceModule: 'marketing_campaigns',
        relatedModules: [
          { id: 'marketing_campaigns', label: 'Chiến dịch MKT' },
          { id: 'marketing_crm_leads', label: 'Phễu Lead' },
        ],
      },
    ],
  },
  {
    groupTitle: 'TRANG WEB',
    items: [
      {
        id: 'web_livechat',
        label: 'Live Chat',
        sourceModule: 'discuss',
        relatedModules: [
          { id: 'discuss', label: 'Kênh Thảo luận' },
          { id: 'marketing_crm_leads', label: 'Khách hàng CRM' },
        ],
      },
      {
        id: 'web_livechat_ongoing',
        label: 'Live Chat - Ongoing',
        sourceModule: 'discuss',
        relatedModules: [{ id: 'discuss', label: 'Phòng Chat Trực tuyến' }],
      },
      {
        id: 'web_ecommerce',
        label: 'Thương mại điện tử',
        sourceModule: 'roastery_pro_ops',
        relatedModules: [
          { id: 'roastery_pro_ops', label: 'Đồng bộ Đơn Web↔ERP' },
          { id: 'omnichannel_tax', label: 'Đơn Giao vận Omnichannel' },
          { id: 'sales_fmcg', label: 'Đơn Bán SO' },
        ],
      },
    ],
  },
  {
    groupTitle: 'NHÂN SỰ',
    items: [
      {
        id: 'hr_payroll',
        label: 'Bảng lương',
        sourceModule: 'hrm_suite',
        relatedModules: [
          { id: 'hrm_suite', label: 'Bảng lương HRM' },
          { id: 'accounting_gl', label: 'Bút toán Lương 6421' },
        ],
      },
      {
        id: 'hr_employee',
        label: 'Employee',
        sourceModule: 'hrm_suite',
        relatedModules: [
          { id: 'hrm_suite', label: 'Hồ sơ Nhân sự HRM' },
          { id: 'timesheet_budget', label: 'Chấm công' },
        ],
      },
    ],
  },
];

type PeriodFilter = '30d' | '90d' | 'year' | 'all';

const fmtM = (vnd: number): string => {
  const abs = Math.abs(vnd);
  const sign = vnd < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(2)} tỷ`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)} tr`;
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}k`;
  return `${sign}${Math.round(abs)}`;
};

const fmtFullVnd = (vnd: number) => `${Math.round(vnd).toLocaleString('vi-VN')} đ`;

function parseDateMs(raw?: string): number {
  if (!raw) return 0;
  const ms = Date.parse(raw);
  return Number.isNaN(ms) ? 0 : ms;
}

function getPeriodBounds(period: PeriodFilter): { startMs: number; prevStartMs: number; nowMs: number } {
  const nowMs = Date.now();
  if (period === 'all') return { startMs: 0, prevStartMs: 0, nowMs };
  const days = period === '30d' ? 30 : period === '90d' ? 90 : 365;
  const span = days * 86400_000;
  return { startMs: nowMs - span, prevStartMs: nowMs - span * 2, nowMs };
}

function filterByPeriod<T>(
  list: T[] | undefined,
  getDate: (item: T) => string | undefined,
  period: PeriodFilter
): { current: T[]; previous: T[] } {
  const arr = list || [];
  if (period === 'all') return { current: arr, previous: [] };
  const { startMs, prevStartMs } = getPeriodBounds(period);
  const current: T[] = [];
  const previous: T[] = [];
  for (const item of arr) {
    const ms = parseDateMs(getDate(item));
    if (!ms || ms >= startMs) {
      current.push(item);
    } else if (ms >= prevStartMs && ms < startMs) {
      previous.push(item);
    }
  }
  return { current, previous };
}

function formatDelta(current: number, previous: number, recordCount: number): { text: string; positive: boolean | null } {
  if (previous > 0) {
    const pct = ((current - previous) / previous) * 100;
    const sign = pct >= 0 ? '+' : '';
    return {
      text: `${sign}${pct.toFixed(1)}% so với kỳ trước`,
      positive: pct >= 0,
    };
  }
  return {
    text: `${recordCount.toLocaleString('vi-VN')} bản ghi thực tế`,
    positive: null,
  };
}

function buildTimeSeries<T>(
  items: T[],
  getDate: (item: T) => string | undefined,
  getVal: (item: T) => number,
  getVal2?: (item: T) => number
): AreaPoint[] {
  const map = new Map<string, { v1: number; v2: number }>();
  for (const item of items) {
    const raw = (getDate(item) || '').slice(0, 10);
    const key = raw.length >= 7 ? raw.slice(0, 10) : 'Hiện tại';
    const cur = map.get(key) || { v1: 0, v2: 0 };
    cur.v1 += getVal(item) || 0;
    if (getVal2) cur.v2 += getVal2(item) || 0;
    map.set(key, cur);
  }
  return Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-14)
    .map(([k, v]) => ({
      label: k.length === 10 ? `${k.slice(8, 10)}/${k.slice(5, 7)}` : k,
      value: v.v1,
      ...(getVal2 ? { value2: v.v2 } : {}),
    }));
}

type CustomKpiWidgetId =
  | 'rev_total'
  | 'cash_vault'
  | 'ar_total'
  | 'ap_total'
  | 'stock_val'
  | 'low_stock'
  | 'pos_rev'
  | 'mo_active'
  | 'hr_headcount'
  | 'approval_pending';

type CustomChartWidgetId =
  | 'sales_trend'
  | 'channel_donut'
  | 'cashflow_bar'
  | 'top_products'
  | 'top_customers'
  | 'ar_table';

interface SavedCustomBiView {
  id: string;
  name: string;
  period: PeriodFilter;
  warehouse: string;
  channel: string;
  salesRep: string;
  kpis: CustomKpiWidgetId[];
  charts: CustomChartWidgetId[];
  updatedAt: string;
}

const CUSTOM_BI_STORAGE_KEY = 'roar_odoo_custom_bi_views_v1';

const CUSTOM_KPI_CATALOG: Array<{ id: CustomKpiWidgetId; label: string }> = [
  { id: 'rev_total', label: 'Doanh thu Hợp nhất' },
  { id: 'cash_vault', label: 'Số dư Quỹ 111/112' },
  { id: 'ar_total', label: 'Phải thu Khách hàng (AR)' },
  { id: 'ap_total', label: 'Phải trả NCC (AP)' },
  { id: 'stock_val', label: 'Giá trị Tồn kho' },
  { id: 'low_stock', label: 'Lô Tồn dưới ngưỡng' },
  { id: 'pos_rev', label: 'Doanh thu Quầy POS' },
  { id: 'mo_active', label: 'Lệnh Sản xuất / Rang' },
  { id: 'hr_headcount', label: 'Tổng Nhân sự' },
  { id: 'approval_pending', label: 'Phiếu chờ Phê duyệt' },
];

const CUSTOM_CHART_CATALOG: Array<{ id: CustomChartWidgetId; label: string }> = [
  { id: 'sales_trend', label: 'Biểu đồ Doanh thu theo ngày' },
  { id: 'channel_donut', label: 'Cơ cấu Doanh thu theo Kênh' },
  { id: 'cashflow_bar', label: 'Dòng tiền Thu / Chi thực tế' },
  { id: 'top_products', label: 'Top Sản phẩm bán chạy' },
  { id: 'top_customers', label: 'Top Khách hàng (Click mở SO)' },
  { id: 'ar_table', label: 'Công nợ Phải thu (Click mở AR)' },
];

const DEFAULT_CUSTOM_VIEWS: SavedCustomBiView[] = [
  {
    id: 'ceo-morning',
    name: 'Giao ban Sáng CEO',
    period: '30d',
    warehouse: 'all',
    channel: 'all',
    salesRep: 'all',
    kpis: ['rev_total', 'cash_vault', 'ar_total', 'stock_val'],
    charts: ['sales_trend', 'channel_donut', 'top_customers', 'ar_table'],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'ops-wms-debt',
    name: 'Kiểm soát Kho & Công nợ B2B',
    period: '90d',
    warehouse: 'all',
    channel: 'all',
    salesRep: 'all',
    kpis: ['stock_val', 'low_stock', 'ar_total', 'ap_total', 'mo_active'],
    charts: ['cashflow_bar', 'top_products', 'ar_table'],
    updatedAt: new Date().toISOString(),
  },
];

function loadSavedCustomBiViews(): SavedCustomBiView[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_BI_STORAGE_KEY);
    if (!raw) return DEFAULT_CUSTOM_VIEWS;
    const parsed = JSON.parse(raw) as SavedCustomBiView[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_CUSTOM_VIEWS;
  } catch {
    return DEFAULT_CUSTOM_VIEWS;
  }
}

export const ErpOdooDashboardsPanel: React.FC<ErpOdooDashboardsPanelProps> = ({
  state,
  onNavigateModule,
  onOpenDetail,
  onRefreshState,
}) => {
  const [activeId, setActiveId] = useState<OdooDashboardId>('sales_overview');
  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [sidebarSearch, setSidebarSearch] = useState('');

  // Interactive Multi-Dimensional Cross-Filter State
  const [crossWarehouse, setCrossWarehouse] = useState<string>('all');
  const [crossChannel, setCrossChannel] = useState<string>('all');
  const [crossSalesRep, setCrossSalesRep] = useState<string>('all');
  const [crossQuery, setCrossQuery] = useState<string>('');

  // Custom BI Builder State
  const [customMode, setCustomMode] = useState<boolean>(false);
  const [savedViews, setSavedViews] = useState<SavedCustomBiView[]>(() => loadSavedCustomBiViews());
  const [activeViewId, setActiveViewId] = useState<string>(() => loadSavedCustomBiViews()[0]?.id || 'ceo-morning');
  const [builderOpen, setBuilderOpen] = useState<boolean>(false);
  const [draftViewName, setDraftViewName] = useState<string>('');
  const [draftKpis, setDraftKpis] = useState<CustomKpiWidgetId[]>(['rev_total', 'cash_vault', 'ar_total', 'stock_val']);
  const [draftCharts, setDraftCharts] = useState<CustomChartWidgetId[]>(['sales_trend', 'channel_donut', 'top_products', 'ar_table']);

  const persistViews = (next: SavedCustomBiView[]) => {
    setSavedViews(next);
    try {
      window.localStorage.setItem(CUSTOM_BI_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota
    }
  };

  const activeCustomView = useMemo(
    () => savedViews.find((v) => v.id === activeViewId) || savedViews[0] || DEFAULT_CUSTOM_VIEWS[0],
    [savedViews, activeViewId]
  );

  const hasCrossFilters =
    crossWarehouse !== 'all' || crossChannel !== 'all' || crossSalesRep !== 'all' || crossQuery.trim().length > 0;

  const resetCrossFilters = () => {
    setCrossWarehouse('all');
    setCrossChannel('all');
    setCrossSalesRep('all');
    setCrossQuery('');
  };

  const crossFilterOptions = useMemo(() => {
    const whSet = new Set<string>();
    (state.warehouses || []).forEach((w) => w.name && whSet.add(w.name));
    (state.salesOrders || []).forEach((o) => o.warehouseName && whSet.add(o.warehouseName));
    (state.stockLots || []).forEach((l) => l.warehouseName && whSet.add(l.warehouseName));

    const repSet = new Set<string>();
    (state.salesOrders || []).forEach((o) => o.salesRep && repSet.add(o.salesRep));
    (state.retailReceipts || []).forEach((r) => r.cashierName && repSet.add(r.cashierName));

    return {
      warehouses: Array.from(whSet).sort((a, b) => a.localeCompare(b, 'vi')),
      salesReps: Array.from(repSet).sort((a, b) => a.localeCompare(b, 'vi')),
    };
  }, [state.warehouses, state.salesOrders, state.stockLots, state.retailReceipts]);

  const goModule = (mod: ErpSubModuleId) => {
    onNavigateModule?.(mod);
  };

  const openDoc = (target: ErpDetailTarget, fallbackModule: ErpSubModuleId) => {
    if (onOpenDetail) {
      onOpenDetail(target);
    } else {
      onNavigateModule?.(fallbackModule);
    }
  };

  const openDocByCode = (code: string | undefined, fallbackModule: ErpSubModuleId) => {
    if (code && onOpenDetail) {
      const resolved = resolveTargetByCode(state, code);
      if (resolved) {
        onOpenDetail(resolved.target);
        return;
      }
    }
    onNavigateModule?.(fallbackModule);
  };

  const activeMeta = useMemo(() => {
    for (const g of ODOO_SIDEBAR_GROUPS) {
      const found = g.items.find((i) => i.id === activeId);
      if (found) return { groupTitle: g.groupTitle, ...found };
    }
    return { groupTitle: 'BÁN HÀNG', ...ODOO_SIDEBAR_GROUPS[0].items[0] };
  }, [activeId]);

  const filteredGroups = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase();
    if (!q) return ODOO_SIDEBAR_GROUPS;
    return ODOO_SIDEBAR_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter(
        (i) => i.label.toLowerCase().includes(q) || g.groupTitle.toLowerCase().includes(q)
      ),
    })).filter((g) => g.items.length > 0);
  }, [sidebarSearch]);

  // 100% REAL LIVE DATA AGGREGATIONS FROM ErpSuiteState WITH LIVE CROSS-FILTERING (ZERO FAKE NUMBERS!)
  const live = useMemo(() => {
    const qNorm = crossQuery.trim().toLowerCase();

    const filteredSos = (state.salesOrders || []).filter((o) => {
      if (o.status === 'cancelled') return false;
      if (crossWarehouse !== 'all' && o.warehouseName !== crossWarehouse) return false;
      if (crossChannel !== 'all' && o.channel !== crossChannel) return false;
      if (crossSalesRep !== 'all' && (o.salesRep || '') !== crossSalesRep) return false;
      if (qNorm) {
        const hay = `${o.code} ${o.customerName} ${o.salesRep || ''} ${(o.lines || []).map((l) => `${l.sku} ${l.productName}`).join(' ')}`.toLowerCase();
        if (!hay.includes(qNorm)) return false;
      }
      return true;
    });

    const filteredPos = (state.retailReceipts || []).filter((r) => {
      if (r.status === 'returned') return false;
      if (crossWarehouse !== 'all' && r.warehouseName !== crossWarehouse) return false;
      if (crossChannel !== 'all' && crossChannel !== 'retail_store') return false;
      if (crossSalesRep !== 'all' && (r.cashierName || '') !== crossSalesRep) return false;
      if (qNorm) {
        const hay = `${r.code} ${r.customerName || ''} ${r.cashierName || ''} ${(r.lines || []).map((i) => `${i.sku} ${i.productName}`).join(' ')}`.toLowerCase();
        if (!hay.includes(qNorm)) return false;
      }
      return true;
    });

    const filteredStockLots = (state.stockLots || []).filter((l) => {
      if (crossWarehouse !== 'all' && l.warehouseName !== crossWarehouse) return false;
      if (qNorm && !`${l.sku} ${l.productName} ${l.lotNumber} ${l.warehouseName}`.toLowerCase().includes(qNorm)) return false;
      return true;
    });

    const filteredCashTx = (state.cashTransactions || []).filter((t) => {
      if (qNorm && !`${t.code} ${t.counterpartyName} ${t.description}`.toLowerCase().includes(qNorm)) return false;
      return true;
    });

    const filteredDebts = (state.debtEntries || []).filter((d) => {
      if (qNorm && !`${d.code} ${d.partnerName} ${d.sourceDocCode}`.toLowerCase().includes(qNorm)) return false;
      return true;
    });

    const soSlice = filterByPeriod(filteredSos, (o) => o.createdAt, period);
    const quoteSlice = filterByPeriod(state.salesQuotations, (q) => q.createdAt, period);
    const posSlice = filterByPeriod(filteredPos, (r) => r.date || r.createdAt, period);
    const rentalSlice = filterByPeriod(
      (state.rentals || []).filter((r) => r.status !== 'cancelled'),
      (r) => r.createdAt || r.startDate,
      period
    );
    const leadSlice = filterByPeriod(state.marketingLeads, (l) => l.createdAt, period);
    const vatSlice = filterByPeriod(state.vatInvoices, (v) => v.issueDate, period);
    const cashTxSlice = filterByPeriod(filteredCashTx, (t) => t.date || t.createdAt, period);
    const journalSlice = filterByPeriod(state.journalEntries, (j) => j.date || j.createdAt, period);
    const rfqSlice = filterByPeriod(state.rfqs, (r) => r.createdAt, period);
    const moSlice = filterByPeriod(state.manufacturingOrders, (m) => m.createdAt, period);
    const stockMoveSlice = filterByPeriod(
      (state.stockMoves || []).filter((m) => crossWarehouse === 'all' || m.warehouseName === crossWarehouse),
      (m) => m.date,
      period
    );
    const transferSlice = filterByPeriod(
      (state.warehouseTransfers || []).filter((t) => crossWarehouse === 'all' || t.warehouseName === crossWarehouse),
      (t) => t.scheduledDate,
      period
    );
    const tsSlice = filterByPeriod(state.timesheets, (t) => t.date, period);
    const deliverySlice = filterByPeriod(state.deliveryOrders, (d) => d.createdAt, period);
    const campaignSlice = filterByPeriod(state.marketingCampaigns, (c) => c.startDate, period);
    const approvalSlice = filterByPeriod(state.approvals, (a) => a.createdAt, period);
    const maintSlice = filterByPeriod(state.maintenanceRequests, (m) => m.createdAt, period);
    const msgSlice = filterByPeriod(state.discussMessages, (m) => m.createdAt, period);

    const salesRev = soSlice.current.reduce((s, o) => s + (o.totalVnd || 0), 0);
    const prevSalesRev = soSlice.previous.reduce((s, o) => s + (o.totalVnd || 0), 0);
    const avgOrderVal = soSlice.current.length > 0 ? Math.round(salesRev / soSlice.current.length) : 0;

    // Product aggregation from real SO lines + POS lines
    const prodMap = new Map<string, { qty: number; rev: number; firstSoId?: string; firstSoCode?: string }>();
    soSlice.current.forEach((o) => {
      (o.lines || []).forEach((ln) => {
        const cur = prodMap.get(ln.productName) || { qty: 0, rev: 0, firstSoId: o.id, firstSoCode: o.code };
        cur.qty += ln.qty || 0;
        cur.rev += ln.lineTotalVnd || 0;
        prodMap.set(ln.productName, cur);
      });
    });
    const topProducts = Array.from(prodMap.entries())
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.rev - a.rev);

    // Customers from real SOs
    const custMap = new Map<string, { orders: number; rev: number; latestSoId: string; latestSoCode: string }>();
    soSlice.current.forEach((o) => {
      const cur = custMap.get(o.customerName) || { orders: 0, rev: 0, latestSoId: o.id, latestSoCode: o.code };
      cur.orders += 1;
      cur.rev += o.totalVnd || 0;
      custMap.set(o.customerName, cur);
    });
    const topCustomers = Array.from(custMap.entries())
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.rev - a.rev);

    // Sales reps from real SOs
    const repMap = new Map<string, { orders: number; rev: number; latestSoId: string }>();
    soSlice.current.forEach((o) => {
      const rep = o.salesRep || 'Chưa phân công';
      const cur = repMap.get(rep) || { orders: 0, rev: 0, latestSoId: o.id };
      cur.orders += 1;
      cur.rev += o.totalVnd || 0;
      repMap.set(rep, cur);
    });
    const topSalespeople = Array.from(repMap.entries())
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.rev - a.rev);

    // Channels from real SOs
    const CHANNEL_LABEL: Record<string, string> = {
      distributor_gt: 'Đại lý / NPP GT',
      supermarket_mt: 'Siêu thị / Chuỗi MT',
      retail_store: 'Bán lẻ & Website',
      fnb_b2b: 'HoReCa / F&B B2B',
    };
    const channelMap = new Map<string, { orders: number; rev: number }>();
    soSlice.current.forEach((o) => {
      const lbl = CHANNEL_LABEL[o.channel] || o.channel;
      const cur = channelMap.get(lbl) || { orders: 0, rev: 0 };
      cur.orders += 1;
      cur.rev += o.totalVnd || 0;
      channelMap.set(lbl, cur);
    });
    const channelBreakdown = Array.from(channelMap.entries())
      .map(([label, v]) => ({ label, ...v }))
      .sort((a, b) => b.rev - a.rev);

    // POS
    const posRev = posSlice.current.reduce((s, r) => s + (r.totalVnd || 0), 0);
    const prevPosRev = posSlice.previous.reduce((s, r) => s + (r.totalVnd || 0), 0);
    const posCogs = posSlice.current.reduce((s, r) => s + (r.totalCogsVnd || 0), 0);

    // Restaurant Tables
    const tables = state.restaurantTables || [];
    const occupiedTables = tables.filter((t) => t.status !== 'available');
    const tableCurrentRev = tables.reduce(
      (s, t) => s + (t.items || []).reduce((x, it) => x + it.qty * it.unitPriceVnd, 0),
      0
    );
    const totalGuests = tables.reduce((s, t) => s + (t.guestCount || 0), 0);

    // Finance (Real Cash Vaults, AR/AP Debts, Journals, Fixed Assets)
    const vaults = state.cashVaults || [];
    const totalCashVaults = vaults.reduce((s, v) => s + (v.currentBalanceVnd || 0), 0);
    const cashInPeriod = cashTxSlice.current
      .filter((t) => t.direction === 'in')
      .reduce((s, t) => s + (t.amountVnd || 0), 0);
    const cashOutPeriod = cashTxSlice.current
      .filter((t) => t.direction === 'out')
      .reduce((s, t) => s + (t.amountVnd || 0), 0);

    const debts = filteredDebts;
    const arDebts = debts.filter((d) => d.type === 'receivable');
    const apDebts = debts.filter((d) => d.type === 'payable');
    const totalArRemaining = arDebts.reduce((s, d) => s + (d.remainingAmountVnd || 0), 0);
    const totalApRemaining = apDebts.reduce((s, d) => s + (d.remainingAmountVnd || 0), 0);

    // GL Revenue & Expense from real journal entries
    let glRevenue = 0;
    let glCogs = 0;
    let glOpex = 0;
    journalSlice.current.forEach((je) => {
      (je.lines || []).forEach((ln) => {
        if (ln.accountCode.startsWith('511') || ln.accountCode.startsWith('515')) {
          glRevenue += (ln.creditVnd || 0) - (ln.debitVnd || 0);
        } else if (ln.accountCode.startsWith('632')) {
          glCogs += (ln.debitVnd || 0) - (ln.creditVnd || 0);
        } else if (ln.accountCode.startsWith('641') || ln.accountCode.startsWith('642') || ln.accountCode.startsWith('635')) {
          glOpex += (ln.debitVnd || 0) - (ln.creditVnd || 0);
        }
      });
    });

    const totalRevenueCombined = !hasCrossFilters && glRevenue > 0 ? glRevenue : salesRev + posRev;
    const totalCogsCombined = !hasCrossFilters && glCogs > 0 ? glCogs : posCogs;
    const totalExpenseCombined = glOpex + totalCogsCombined > 0 ? glOpex + totalCogsCombined : cashOutPeriod;
    const grossProfit = totalRevenueCombined - totalCogsCombined;
    const netProfit = totalRevenueCombined - totalExpenseCombined;

    // Stock / Inventory (Cross-filtered by warehouse/query)
    const stockLots = filteredStockLots;
    const totalStockValue = stockLots.reduce((s, l) => s + (l.qtyOnHand || 0) * (l.unitCostVnd || 0), 0);
    const totalStockQty = stockLots.reduce((s, l) => s + (l.qtyOnHand || 0), 0);
    const reservedQty = (state.stockReservations || []).reduce((s, r) => s + (r.reservedQty || 0), 0);
    const negativeLots = stockLots.filter((l) => l.qtyOnHand < 0);
    const lowLots = stockLots.filter((l) => l.qtyOnHand <= l.minStockQty);

    // Fixed assets
    const fixedAssetsValue = (state.fixedAssets || []).reduce(
      (s, a) => s + Math.max(0, (a.originalCostVnd || 0) - (a.accumulatedDeprVnd || 0)),
      0
    );

    // Purchasing
    const purchasedTotal = rfqSlice.current.reduce(
      (s, r) => s + (r.totalVnd || r.actualReceivedTotalVnd || (r.poQty || 0) * (r.poUnitPriceVnd || 0)),
      0
    );
    const prevPurchasedTotal = rfqSlice.previous.reduce(
      (s, r) => s + (r.totalVnd || (r.poQty || 0) * (r.poUnitPriceVnd || 0)),
      0
    );

    // Manufacturing
    const moProducedQty = moSlice.current.reduce((s, m) => s + (m.producedQty || 0), 0);
    const moPlannedQty = moSlice.current.reduce((s, m) => s + (m.plannedQty || 0), 0);
    const moScrapQty = moSlice.current.reduce((s, m) => s + (m.scrapQty || 0), 0);
    const moTotalCost = moSlice.current.reduce((s, m) => s + (m.totalCostVnd || 0), 0);

    // HRM (real contracts + employeeProfiles)
    const contracts = state.employeeContracts || [];
    const profiles = state.employeeProfiles || [];
    const activeContracts = contracts.filter((c) => c.status !== 'ended');
    const activeProfiles = profiles.filter((p) => p.employmentStatus !== 'resigned');
    const headcount = activeContracts.length > 0 ? activeContracts.length : activeProfiles.length;
    const monthlyBaseSalary =
      activeContracts.length > 0
        ? activeContracts.reduce((s, c) => s + (c.baseSalaryVnd || 0), 0)
        : activeProfiles.reduce((s, p) => s + (p.baseSalaryVnd || 0), 0);
    const monthlyEmployerCost = Math.round(monthlyBaseSalary * 1.215);
    const monthlyNetPaid = Math.round(monthlyBaseSalary * 0.855);

    // Timesheets
    const billableHours = tsSlice.current.filter((t) => t.billable).reduce((s, t) => s + (t.hours || 0), 0);
    const nonBillableHours = tsSlice.current.filter((t) => !t.billable).reduce((s, t) => s + (t.hours || 0), 0);

    return {
      soSlice,
      quoteSlice,
      posSlice,
      rentalSlice,
      leadSlice,
      vatSlice,
      cashTxSlice,
      journalSlice,
      rfqSlice,
      moSlice,
      stockMoveSlice,
      transferSlice,
      tsSlice,
      deliverySlice,
      campaignSlice,
      approvalSlice,
      maintSlice,
      msgSlice,
      salesRev,
      prevSalesRev,
      avgOrderVal,
      topProducts,
      topCustomers,
      topSalespeople,
      channelBreakdown,
      posRev,
      prevPosRev,
      posCogs,
      tables,
      occupiedTables,
      tableCurrentRev,
      totalGuests,
      vaults,
      totalCashVaults,
      cashInPeriod,
      cashOutPeriod,
      debts,
      arDebts,
      apDebts,
      totalArRemaining,
      totalApRemaining,
      totalRevenueCombined,
      totalCogsCombined,
      totalExpenseCombined,
      grossProfit,
      netProfit,
      stockLots,
      totalStockValue,
      totalStockQty,
      reservedQty,
      negativeLots,
      lowLots,
      fixedAssetsValue,
      purchasedTotal,
      prevPurchasedTotal,
      moProducedQty,
      moPlannedQty,
      moScrapQty,
      moTotalCost,
      contracts,
      profiles,
      activeContracts,
      activeProfiles,
      headcount,
      monthlyBaseSalary,
      monthlyEmployerCost,
      monthlyNetPaid,
      billableHours,
      nonBillableHours,
    };
  }, [state, period, crossWarehouse, crossChannel, crossSalesRep, crossQuery, hasCrossFilters]);

  const handleSaveCustomView = () => {
    const cleanName = draftViewName.trim() || `Góc nhìn CEO #${savedViews.length + 1}`;
    const newView: SavedCustomBiView = {
      id: `bi-view-${Date.now()}`,
      name: cleanName,
      period,
      warehouse: crossWarehouse,
      channel: crossChannel,
      salesRep: crossSalesRep,
      kpis: draftKpis.length > 0 ? draftKpis : ['rev_total', 'cash_vault'],
      charts: draftCharts.length > 0 ? draftCharts : ['sales_trend'],
      updatedAt: new Date().toISOString(),
    };
    persistViews([newView, ...savedViews]);
    setActiveViewId(newView.id);
    setDraftViewName('');
    setBuilderOpen(false);
    setCustomMode(true);
  };

  const handleLoadSavedView = (v: SavedCustomBiView) => {
    setActiveViewId(v.id);
    setPeriod(v.period);
    setCrossWarehouse(v.warehouse);
    setCrossChannel(v.channel);
    setCrossSalesRep(v.salesRep);
    setCustomMode(true);
  };

  const handleDeleteSavedView = (id: string) => {
    if (savedViews.length <= 1) return;
    const next = savedViews.filter((v) => v.id !== id);
    persistViews(next);
    if (activeViewId === id && next[0]) {
      setActiveViewId(next[0].id);
    }
  };

  const renderCustomKpiCard = (id: CustomKpiWidgetId) => {
    switch (id) {
      case 'rev_total':
        return (
          <OdooKpiCard
            key={id}
            label="Doanh thu Hợp nhất"
            value={fmtM(live.totalRevenueCombined)}
            deltaText={`${live.soSlice.current.length} SO + ${live.posSlice.current.length} POS`}
            valueTone="emerald"
            onClick={() => goModule('sales_fmcg')}
          />
        );
      case 'cash_vault':
        return (
          <OdooKpiCard
            key={id}
            label="Số dư Quỹ 111/112"
            value={fmtM(live.totalCashVaults)}
            deltaText={`${live.vaults.length} quỹ & TK NH`}
            valueTone="sky"
            onClick={() => goModule('cash_treasury')}
          />
        );
      case 'ar_total':
        return (
          <OdooKpiCard
            key={id}
            label="Phải thu Khách hàng (AR)"
            value={fmtM(live.totalArRemaining)}
            deltaText={`${live.arDebts.filter((d) => d.remainingAmountVnd > 0).length} khoản mở`}
            valueTone={live.totalArRemaining > 0 ? 'amber' : 'emerald'}
            onClick={() => goModule('cash_treasury')}
          />
        );
      case 'ap_total':
        return (
          <OdooKpiCard
            key={id}
            label="Phải trả NCC (AP)"
            value={fmtM(live.totalApRemaining)}
            deltaText={`${live.apDebts.filter((d) => d.remainingAmountVnd > 0).length} khoản mở`}
            valueTone="slate"
            onClick={() => goModule('procurement_rfq')}
          />
        );
      case 'stock_val':
        return (
          <OdooKpiCard
            key={id}
            label="Giá trị Tồn kho"
            value={fmtM(live.totalStockValue)}
            deltaText={`${live.stockLots.length} lô · ${live.totalStockQty.toLocaleString('vi-VN')} đv`}
            valueTone="slate"
            onClick={() => goModule('warehouse_wms')}
          />
        );
      case 'low_stock':
        return (
          <OdooKpiCard
            key={id}
            label="Lô Tồn dưới ngưỡng"
            value={String(live.lowLots.length)}
            deltaText={live.lowLots.length > 0 ? 'Cần nhập/rang bù ngay' : 'Tồn kho an toàn'}
            valueTone={live.lowLots.length > 0 ? 'rose' : 'emerald'}
            onClick={() => goModule('executive_pro')}
          />
        );
      case 'pos_rev':
        return (
          <OdooKpiCard
            key={id}
            label="Doanh thu Quầy POS"
            value={fmtM(live.posRev)}
            deltaText={`${live.posSlice.current.length} bill`}
            valueTone="emerald"
            onClick={() => goModule('retail_loyalty')}
          />
        );
      case 'mo_active':
        return (
          <OdooKpiCard
            key={id}
            label="Lệnh Sản xuất / Rang"
            value={String(live.moSlice.current.length)}
            deltaText={`Đã SX ${live.moProducedQty.toLocaleString('vi-VN')} / ${live.moPlannedQty.toLocaleString('vi-VN')}`}
            valueTone="sky"
            onClick={() => goModule('mrp_qc')}
          />
        );
      case 'hr_headcount':
        return (
          <OdooKpiCard
            key={id}
            label="Tổng Nhân sự"
            value={String(live.headcount)}
            deltaText={`Quỹ lương ${fmtM(live.monthlyBaseSalary)}/th`}
            valueTone="slate"
            onClick={() => goModule('hrm_suite')}
          />
        );
      case 'approval_pending': {
        const pendingCnt = live.approvalSlice.current.filter(
          (a) => a.status === 'pending_l1' || a.status === 'pending_l2' || a.status === 'pending_l3'
        ).length;
        return (
          <OdooKpiCard
            key={id}
            label="Phiếu chờ Phê duyệt"
            value={String(pendingCnt)}
            deltaText={`Tổng ${live.approvalSlice.current.length} tờ trình`}
            valueTone={pendingCnt > 0 ? 'amber' : 'emerald'}
            onClick={() => goModule('approvals')}
          />
        );
      }
    }
  };

  const renderCustomChartWidget = (id: CustomChartWidgetId) => {
    switch (id) {
      case 'sales_trend':
        return (
          <OdooAreaChart
            key={id}
            title="Xu hướng Doanh thu Hợp nhất theo Ngày (Live Cross-Filter)"
            series1Name="Đơn B2B / SO"
            series2Name="Quầy POS"
            valueFormatter={fmtM}
            onHeaderAction={() => goModule('sales_fmcg')}
            data={buildTimeSeries(
              [
                ...live.soSlice.current.map((o) => ({ d: o.createdAt, s: o.totalVnd || 0, p: 0 })),
                ...live.posSlice.current.map((r) => ({ d: r.date || r.createdAt, s: 0, p: r.totalVnd || 0 })),
              ],
              (x) => x.d,
              (x) => x.s,
              (x) => x.p
            )}
          />
        );
      case 'channel_donut':
        return (
          <OdooDonutChart
            key={id}
            title="Cơ cấu Doanh thu theo Kênh bán (Click để lọc chéo)"
            valueFormatter={fmtM}
            onHeaderAction={() => goModule('sales_fmcg')}
            slices={live.channelBreakdown.map((c) => ({
              label: c.label,
              value: c.rev,
              onClick: () => {
                const revMap: Record<string, string> = {
                  'Đại lý / NPP GT': 'distributor_gt',
                  'Siêu thị / Chuỗi MT': 'supermarket_mt',
                  'Bán lẻ & Website': 'retail_store',
                  'HoReCa / F&B B2B': 'fnb_b2b',
                };
                const mapped = revMap[c.label];
                if (mapped) setCrossChannel(crossChannel === mapped ? 'all' : mapped);
              },
            }))}
          />
        );
      case 'cashflow_bar':
        return (
          <OdooBarChart
            key={id}
            title="Dòng tiền Thu / Chi thực tế theo Ngày"
            seriesNames={['Tiền Thu', 'Tiền Chi']}
            valueFormatter={fmtM}
            onHeaderAction={() => goModule('cash_treasury')}
            data={buildTimeSeries(
              live.cashTxSlice.current,
              (t) => t.date || t.createdAt,
              (t) => (t.direction === 'in' ? t.amountVnd || 0 : 0),
              (t) => (t.direction === 'out' ? t.amountVnd || 0 : 0)
            )}
          />
        );
      case 'top_products':
        return (
          <OdooRankingTable
            key={id}
            title="Top Sản phẩm Bán chạy (Click mở SO gốc)"
            headers={['Sản phẩm', 'SL', 'Doanh thu']}
            onHeaderAction={() => goModule('sales_fmcg')}
            rows={live.topProducts.slice(0, 8).map((p) => ({
              docCode: p.firstSoCode,
              name: p.name,
              col2: p.qty.toLocaleString('vi-VN'),
              col3: fmtFullVnd(p.rev),
              barValue: p.rev,
              onClick: () =>
                p.firstSoId ? openDoc({ type: 'so', id: p.firstSoId }, 'sales_fmcg') : goModule('sales_fmcg'),
            }))}
          />
        );
      case 'top_customers':
        return (
          <OdooRankingTable
            key={id}
            title="Top Khách hàng (Click mở Đơn hàng gần nhất)"
            headers={['Khách hàng', 'Đơn', 'Doanh số']}
            onHeaderAction={() => goModule('sales_fmcg')}
            rows={live.topCustomers.slice(0, 8).map((c) => ({
              docCode: c.latestSoCode,
              name: c.name,
              col2: String(c.orders),
              col3: fmtFullVnd(c.rev),
              barValue: c.rev,
              onClick: () => openDoc({ type: 'so', id: c.latestSoId }, 'sales_fmcg'),
            }))}
          />
        );
      case 'ar_table':
        return (
          <OdooRankingTable
            key={id}
            title="Công nợ Phải thu Đang mở (Click mở Chứng từ AR)"
            headers={['Mã CN · Khách hàng', 'Hạn TT', 'Còn phải thu']}
            onHeaderAction={() => goModule('cash_treasury')}
            rows={live.arDebts
              .filter((d) => d.remainingAmountVnd > 0)
              .sort((a, b) => b.remainingAmountVnd - a.remainingAmountVnd)
              .slice(0, 8)
              .map((d) => ({
                docCode: d.code,
                name: `${d.partnerName} (${d.sourceDocCode})`,
                col2: d.dueDate,
                col3: fmtFullVnd(d.remainingAmountVnd),
                barValue: d.remainingAmountVnd,
                onClick: () => openDoc({ type: 'debt', id: d.id }, 'cash_treasury'),
              }))}
          />
        );
    }
  };

  const renderCustomBiWorkspace = () => {
    const view = activeCustomView;
    return (
      <div className="space-y-4">
        {/* Saved Views Selector + Create New Button */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200 mr-1">
              Góc nhìn CEO đã lưu:
            </span>
            {savedViews.map((v) => {
              const active = v.id === view.id;
              return (
                <div
                  key={v.id}
                  className={`inline-flex items-center rounded-lg border text-xs transition-colors ${
                    active
                      ? 'border-[#00552B] bg-[#00552B] text-white dark:border-emerald-500 dark:bg-emerald-600'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleLoadSavedView(v)}
                    className="px-2.5 py-1.5 font-semibold whitespace-nowrap cursor-pointer"
                  >
                    {v.name}
                  </button>
                  {savedViews.length > 1 && (
                    <button
                      type="button"
                      title="Xóa góc nhìn này"
                      onClick={() => handleDeleteSavedView(v.id)}
                      className="pr-2 pl-0.5 py-1.5 opacity-75 hover:opacity-100 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setBuilderOpen((v) => !v)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap cursor-pointer dark:bg-slate-100 dark:text-slate-900"
          >
            {builderOpen ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            <span>{builderOpen ? 'Đóng trình dựng' : 'Tạo Góc nhìn mới'}</span>
          </button>
        </div>

        {/* Custom BI Builder Drawer */}
        {builderOpen && (
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Bộ dựng Báo cáo Tuỳ biến (Custom Executive BI Builder)
                </h4>
                <p className="text-[11px] text-slate-500">
                  Chọn các thẻ KPI và Biểu đồ thật cần theo dõi — góc nhìn sẽ lưu kèm bộ lọc chéo hiện tại.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={draftViewName}
                  onChange={(e) => setDraftViewName(e.target.value)}
                  placeholder="Tên góc nhìn (VD: Theo dõi B2B Miền Nam)..."
                  className="h-8 w-64 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="button"
                  onClick={handleSaveCustomView}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#00552B] px-3 text-xs font-semibold text-white hover:bg-[#004422] whitespace-nowrap cursor-pointer dark:bg-emerald-600"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Lưu Góc nhìn</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">
                  1. Chọn Thẻ KPI Realtime ({draftKpis.length} đã chọn)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CUSTOM_KPI_CATALOG.map((k) => {
                    const checked = draftKpis.includes(k.id);
                    return (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() =>
                          setDraftKpis((prev) =>
                            checked ? prev.filter((x) => x !== k.id) : [...prev, k.id]
                          )
                        }
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                          checked
                            ? 'border-[#00552B] bg-emerald-50 text-[#00552B] dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400'
                        }`}
                      >
                        {checked ? '✓ ' : '+ '}
                        {k.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">
                  2. Chọn Biểu đồ &amp; Bảng Drill-Down ({draftCharts.length} đã chọn)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CUSTOM_CHART_CATALOG.map((c) => {
                    const checked = draftCharts.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() =>
                          setDraftCharts((prev) =>
                            checked ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                          )
                        }
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                          checked
                            ? 'border-sky-600 bg-sky-50 text-sky-800 dark:border-sky-500 dark:bg-sky-950/50 dark:text-sky-300'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400'
                        }`}
                      >
                        {checked ? '✓ ' : '+ '}
                        {c.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Active Custom View KPI Grid */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {view.kpis.map((kpiId) => renderCustomKpiCard(kpiId))}
        </div>

        {/* Active Custom View Charts Grid */}
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {view.charts.map((chartId) => renderCustomChartWidget(chartId))}
        </div>
      </div>
    );
  };

  const handleExportActiveDashboardExcel = () => {
    const rows = [
      { 'Nhóm Odoo': activeMeta.groupTitle, 'Báo cáo': activeMeta.label, 'Kỳ lọc': period, 'Cập nhật': new Date().toLocaleString('vi-VN') },
      { 'Chỉ tiêu thực tế': 'Doanh thu Bán hàng (SO)', 'Giá trị': live.salesRev, 'Số bản ghi': live.soSlice.current.length },
      { 'Chỉ tiêu thực tế': 'Doanh thu POS bán lẻ', 'Giá trị': live.posRev, 'Số bản ghi': live.posSlice.current.length },
      { 'Chỉ tiêu thực tế': 'Tổng Quỹ Tiền mặt & NH (111/112)', 'Giá trị': live.totalCashVaults, 'Số bản ghi': live.vaults.length },
      { 'Chỉ tiêu thực tế': 'Công nợ Phải thu (AR 131)', 'Giá trị': live.totalArRemaining, 'Số bản ghi': live.arDebts.length },
      { 'Chỉ tiêu thực tế': 'Công nợ Phải trả (AP 331)', 'Giá trị': live.totalApRemaining, 'Số bản ghi': live.apDebts.length },
      { 'Chỉ tiêu thực tế': 'Giá trị Tồn kho thực tế', 'Giá trị': live.totalStockValue, 'Số bản ghi': live.stockLots.length },
      { 'Chỉ tiêu thực tế': 'Tổng Mua hàng (RFQ/PO)', 'Giá trị': live.purchasedTotal, 'Số bản ghi': live.rfqSlice.current.length },
      { 'Chỉ tiêu thực tế': 'Nhân sự hoạt động (FTE)', 'Giá trị': live.headcount, 'Số bản ghi': live.contracts.length || live.profiles.length },
      { 'Chỉ tiêu thực tế': 'Chi phí Lương DN / tháng', 'Giá trị': live.monthlyEmployerCost, 'Số bản ghi': live.headcount },
    ];
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Odoo_Live_BI');
    XLSX.writeFile(wb, `ROAR_Odoo_Live_${activeId}_${period}.xlsx`);
  };

  // Render active Odoo Dashboard with 100% REAL DATA + INTERLINK CLICK DRILL-DOWN
  const renderDashboardContent = () => {
    switch (activeId) {
      // ===================== 1. BÁN HÀNG =====================
      case 'sales_overview': {
        const revDelta = formatDelta(live.salesRev, live.prevSalesRev, live.soSlice.current.length);
        const ordDelta = formatDelta(live.soSlice.current.length, live.soSlice.previous.length, live.soSlice.current.length);
        const quoteDelta = formatDelta(live.quoteSlice.current.length, live.quoteSlice.previous.length, live.quoteSlice.current.length);
        const trendData = buildTimeSeries(live.soSlice.current, (o) => o.createdAt, (o) => o.totalVnd || 0);

        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <OdooKpiCard
                label="Báo giá (Quotations)"
                value={String(live.quoteSlice.current.length)}
                deltaText={quoteDelta.text}
                deltaPositive={quoteDelta.positive}
                valueTone="slate"
                onClick={() => goModule('sales_fmcg')}
              />
              <OdooKpiCard
                label="Đơn hàng SO (Orders)"
                value={String(live.soSlice.current.length)}
                deltaText={ordDelta.text}
                deltaPositive={ordDelta.positive}
                valueTone="slate"
                onClick={() => goModule('sales_fmcg')}
              />
              <OdooKpiCard
                label="Doanh thu SO (Revenue)"
                value={fmtM(live.salesRev)}
                deltaText={revDelta.text}
                deltaPositive={revDelta.positive}
                valueTone="emerald"
                onClick={() => goModule('sales_fmcg')}
              />
              <OdooKpiCard
                label="Giá trị đơn TB (Avg Order)"
                value={fmtM(live.avgOrderVal)}
                deltaText={`${live.topCustomers.length} khách hàng phát sinh`}
                valueTone="slate"
                onClick={() => goModule('sales_fmcg')}
              />
            </div>

            <OdooAreaChart
              title="Diễn biến Doanh thu Bán hàng Realtime (theo Ngày tạo SO)"
              yLabel="VNĐ"
              valueFormatter={fmtM}
              series1Name="Doanh thu SO thực"
              data={trendData}
              onHeaderAction={() => goModule('sales_fmcg')}
              headerActionLabel="Mở Đơn Bán SO"
            />

            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              <OdooRankingTable
                title="Đơn hàng Bán gần nhất (Bấm để xem Chi tiết Chứng từ)"
                headers={['Mã SO · Khách hàng', 'Trạng thái', 'Tổng tiền']}
                onHeaderAction={() => goModule('sales_fmcg')}
                headerActionLabel="Tất cả Đơn SO"
                rows={live.soSlice.current.slice(0, 8).map((o) => ({
                  docCode: o.code,
                  name: o.customerName,
                  col2: o.status,
                  col3: fmtFullVnd(o.totalVnd),
                  barValue: o.totalVnd,
                  onClick: () => openDoc({ type: 'so', id: o.id }, 'sales_fmcg'),
                }))}
              />
              <OdooTreemap
                title="Cơ cấu Doanh thu theo Kênh bán (Channel)"
                onHeaderAction={() => goModule('sales_fmcg')}
                headerActionLabel="Phân tích Kênh"
                items={live.channelBreakdown.map((c) => ({
                  label: c.label,
                  value: c.rev,
                  formatted: fmtM(c.rev),
                  onClick: () => goModule('sales_fmcg'),
                }))}
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              <OdooRankingTable
                title="Top Sản phẩm theo Doanh thu (Top Products)"
                headers={['Sản phẩm', 'SL bán', 'Doanh thu']}
                onHeaderAction={() => goModule('sales_fmcg')}
                rows={live.topProducts.slice(0, 8).map((p) => ({
                  name: p.name,
                  col2: p.qty.toLocaleString('vi-VN'),
                  col3: fmtFullVnd(p.rev),
                  barValue: p.rev,
                  onClick: () =>
                    p.firstSoId
                      ? openDoc({ type: 'so', id: p.firstSoId }, 'sales_fmcg')
                      : goModule('sales_fmcg'),
                }))}
              />
              <OdooRankingTable
                title="Top Khách hàng (Top Customers)"
                headers={['Khách hàng', 'Số đơn', 'Doanh thu']}
                onHeaderAction={() => goModule('sales_fmcg')}
                rows={live.topCustomers.slice(0, 8).map((c) => ({
                  docCode: c.latestSoCode,
                  name: c.name,
                  col2: String(c.orders),
                  col3: fmtFullVnd(c.rev),
                  barValue: c.rev,
                  onClick: () => openDoc({ type: 'so', id: c.latestSoId }, 'sales_fmcg'),
                }))}
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              <OdooRankingTable
                title="Top Nhân viên Kinh doanh (Top Salesperson)"
                headers={['Chuyên viên', 'Đơn SO', 'Doanh thu']}
                onHeaderAction={() => goModule('sales_fmcg')}
                rows={live.topSalespeople.slice(0, 6).map((r) => ({
                  name: r.name,
                  col2: String(r.orders),
                  col3: fmtFullVnd(r.rev),
                  barValue: r.rev,
                  onClick: () => openEmployeeProfileModal({ name: r.name }),
                }))}
              />
              <OdooRankingTable
                title="Phân bổ theo Kênh bán (Top Channels)"
                headers={['Kênh', 'Đơn SO', 'Doanh thu']}
                onHeaderAction={() => goModule('dms_franchise')}
                rows={live.channelBreakdown.map((c) => ({
                  name: c.label,
                  col2: String(c.orders),
                  col3: fmtFullVnd(c.rev),
                  barValue: c.rev,
                  onClick: () => goModule('sales_fmcg'),
                }))}
              />
            </div>
          </div>
        );
      }

      case 'sales_products': {
        const bestProd = live.topProducts[0];
        const totalUnits = live.topProducts.reduce((s, p) => s + p.qty, 0);
        const catMap = new Map<string, number>();
        live.stockLots.forEach((l) => {
          catMap.set(l.category, (catMap.get(l.category) || 0) + l.qtyOnHand * l.unitCostVnd);
        });
        const bestCat = Array.from(catMap.entries()).sort((a, b) => b[1] - a[1])[0];

        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <OdooKpiCard
                label="Sản phẩm Bán chạy nhất (Best Seller)"
                value={bestProd ? bestProd.name : 'Chưa có đơn bán'}
                subValue={bestProd ? `${bestProd.qty.toLocaleString('vi-VN')} đơn vị · ${fmtM(bestProd.rev)}` : 'Tạo đơn SO để theo dõi'}
                valueTone="slate"
                onClick={() =>
                  bestProd?.firstSoId
                    ? openDoc({ type: 'so', id: bestProd.firstSoId }, 'sales_fmcg')
                    : goModule('sales_fmcg')
                }
              />
              <OdooKpiCard
                label="Nhóm hàng Dẫn đầu (Best Category)"
                value={bestCat ? bestCat[0] : `${(state.productCatalog || []).length} SKU danh mục`}
                subValue={`${totalUnits.toLocaleString('vi-VN')} tổng đơn vị đã bán`}
                valueTone="slate"
                onClick={() => goModule('warehouse_wms')}
              />
            </div>
            <OdooBarChart
              title="Doanh thu thực tế theo Sản phẩm (Revenue by Product)"
              seriesNames={['Doanh thu SO']}
              valueFormatter={fmtM}
              onHeaderAction={() => goModule('sales_fmcg')}
              data={live.topProducts.slice(0, 10).map((p) => ({
                label: p.name,
                value: p.rev,
                onClick: () =>
                  p.firstSoId ? openDoc({ type: 'so', id: p.firstSoId }, 'sales_fmcg') : goModule('sales_fmcg'),
              }))}
            />
            <OdooBarChart
              title="Số lượng bán ra theo Sản phẩm (Qty Sold)"
              seriesNames={['Số lượng']}
              onHeaderAction={() => goModule('sales_fmcg')}
              data={live.topProducts.slice(0, 10).map((p) => ({
                label: p.name,
                value: p.qty,
                onClick: () => goModule('sales_fmcg'),
              }))}
            />
            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              <OdooRankingTable
                title="Best Selling Products (Click mở Đơn hàng liên quan)"
                headers={['Sản phẩm', 'SL bán', 'Doanh thu']}
                onHeaderAction={() => goModule('sales_fmcg')}
                rows={live.topProducts.slice(0, 10).map((p) => ({
                  docCode: p.firstSoCode,
                  name: p.name,
                  col2: p.qty.toLocaleString('vi-VN'),
                  col3: fmtFullVnd(p.rev),
                  barValue: p.rev,
                  onClick: () =>
                    p.firstSoId ? openDoc({ type: 'so', id: p.firstSoId }, 'sales_fmcg') : goModule('sales_fmcg'),
                }))}
              />
              <OdooTreemap
                title="Giá trị Tồn kho theo Danh mục (WMS)"
                onHeaderAction={() => goModule('warehouse_wms')}
                items={Array.from(catMap.entries()).map(([label, value]) => ({
                  label,
                  value,
                  formatted: fmtM(value),
                  onClick: () => goModule('warehouse_wms'),
                }))}
              />
            </div>
          </div>
        );
      }

      case 'sales_pos': {
        const receipts = live.posSlice.current;
        const avgPos = receipts.length > 0 ? Math.round(live.posRev / receipts.length) : 0;
        const posDelta = formatDelta(live.posRev, live.prevPosRev, receipts.length);
        const posTrend = buildTimeSeries(receipts, (r) => r.date || r.createdAt, (r) => r.totalVnd || 0);

        const branchMap = new Map<string, { orders: number; rev: number }>();
        const cashierMap = new Map<string, { orders: number; rev: number }>();
        const posProdMap = new Map<string, { qty: number; rev: number }>();
        receipts.forEach((r) => {
          const b = branchMap.get(r.warehouseName) || { orders: 0, rev: 0 };
          b.orders += 1;
          b.rev += r.totalVnd || 0;
          branchMap.set(r.warehouseName, b);

          const c = cashierMap.get(r.cashierName || 'Thu ngân POS') || { orders: 0, rev: 0 };
          c.orders += 1;
          c.rev += r.totalVnd || 0;
          cashierMap.set(r.cashierName || 'Thu ngân POS', c);

          (r.lines || []).forEach((ln) => {
            const p = posProdMap.get(ln.productName) || { qty: 0, rev: 0 };
            p.qty += ln.qty || 0;
            p.rev += ln.lineTotalVnd || 0;
            posProdMap.set(ln.productName, p);
          });
        });

        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <OdooKpiCard label="Hóa đơn POS (Orders)" value={String(receipts.length)} deltaText={posDelta.text} valueTone="slate" onClick={() => goModule('retail_loyalty')} />
              <OdooKpiCard label="Doanh thu POS (Revenue)" value={fmtM(live.posRev)} deltaText={`Giá vốn: ${fmtM(live.posCogs)}`} valueTone="emerald" onClick={() => goModule('retail_loyalty')} />
              <OdooKpiCard label="Hóa đơn TB (Average Order)" value={fmtM(avgPos)} deltaText={`${(state.cashShifts || []).length} ca thu ngân`} valueTone="slate" onClick={() => goModule('cash_treasury')} />
            </div>

            <OdooAreaChart
              title="Doanh thu POS theo Ngày (Realtime Receipts)"
              valueFormatter={fmtM}
              series1Name="Doanh thu POS"
              data={posTrend}
              onHeaderAction={() => goModule('retail_loyalty')}
              headerActionLabel="Mở Quầy POS"
            />

            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              <OdooRankingTable
                title="Hóa đơn POS gần nhất (Top Orders — Bấm mở Bút toán)"
                headers={['Mã Bill · Khách hàng', 'Thu ngân', 'Tổng tiền']}
                onHeaderAction={() => goModule('retail_loyalty')}
                rows={receipts.slice(0, 8).map((r) => ({
                  docCode: r.code,
                  name: `${r.customerName} (${r.warehouseName})`,
                  col2: r.cashierName,
                  col3: fmtFullVnd(r.totalVnd),
                  barValue: r.totalVnd,
                  onClick: () => openDocByCode(r.journalCode || r.code, 'retail_loyalty'),
                }))}
              />
              <OdooDonutChart
                title="Tỷ trọng Doanh thu theo Điểm bán POS"
                valueFormatter={fmtM}
                onHeaderAction={() => goModule('retail_loyalty')}
                slices={Array.from(branchMap.entries()).map(([label, v]) => ({
                  label,
                  value: v.rev,
                  onClick: () => goModule('retail_loyalty'),
                }))}
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              <OdooRankingTable
                title="Top Thu ngân (Top Responsibles)"
                headers={['Thu ngân', 'Số Bill', 'Doanh thu']}
                onHeaderAction={() => goModule('cash_treasury')}
                rows={Array.from(cashierMap.entries())
                  .sort((a, b) => b[1].rev - a[1].rev)
                  .map(([name, v]) => ({
                    name,
                    col2: String(v.orders),
                    col3: fmtFullVnd(v.rev),
                    barValue: v.rev,
                    onClick: () => openEmployeeProfileModal({ name }),
                  }))}
              />
              <OdooRankingTable
                title="Top Sản phẩm POS (Top Products)"
                headers={['Sản phẩm', 'SL', 'Doanh thu']}
                onHeaderAction={() => goModule('retail_loyalty')}
                rows={Array.from(posProdMap.entries())
                  .sort((a, b) => b[1].rev - a[1].rev)
                  .slice(0, 8)
                  .map(([name, v]) => ({
                    name,
                    col2: String(v.qty),
                    col3: fmtFullVnd(v.rev),
                    barValue: v.rev,
                    onClick: () => goModule('retail_loyalty'),
                  }))}
              />
            </div>
          </div>
        );
      }

      case 'sales_pos_restaurant': {
        const tables = live.tables;
        const kdsTickets = state.kdsTickets || [];
        const restJournals = live.journalSlice.current.filter((j) => j.source === 'restaurant');
        const settledRestRev = restJournals.reduce((s, j) => s + (j.totalVnd || 0), 0);
        const totalRestRev = settledRestRev + live.tableCurrentRev;
        const avgPerGuest = live.totalGuests > 0 ? Math.round(totalRestRev / live.totalGuests) : 0;

        const itemMap = new Map<string, { qty: number; rev: number }>();
        tables.forEach((t) => {
          (t.items || []).forEach((it) => {
            const cur = itemMap.get(it.name) || { qty: 0, rev: 0 };
            cur.qty += it.qty;
            cur.rev += it.qty * it.unitPriceVnd;
            itemMap.set(it.name, cur);
          });
        });

        const zoneMap = new Map<string, number>();
        tables.forEach((t) => {
          const rev = (t.items || []).reduce((s, it) => s + it.qty * it.unitPriceVnd, 0);
          zoneMap.set(t.zone, (zoneMap.get(t.zone) || 0) + rev);
        });

        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <OdooKpiCard label="Doanh thu F&B (Đã chốt + Đang phục vụ)" value={fmtM(totalRestRev)} valueTone="emerald" onClick={() => goModule('pos_restaurant')} />
              <OdooKpiCard label="Bàn Đang phục vụ" value={`${live.occupiedTables.length}/${tables.length}`} valueTone="sky" onClick={() => goModule('pos_restaurant')} />
              <OdooKpiCard label="Phiếu Bếp KDS" value={String(kdsTickets.length)} valueTone="amber" onClick={() => goModule('chain_ops')} />
              <OdooKpiCard label="Khách đang ngồi (Guests)" value={String(live.totalGuests)} valueTone="slate" onClick={() => goModule('pos_restaurant')} />
              <OdooKpiCard label="TB / Khách (Avg/Guest)" value={fmtM(avgPerGuest)} valueTone="slate" onClick={() => goModule('pos_restaurant')} />
            </div>

            <OdooBarChart
              title="Doanh thu theo Bàn đang hoạt động & Khu vực"
              seriesNames={['Doanh thu (VNĐ)']}
              valueFormatter={fmtM}
              onHeaderAction={() => goModule('pos_restaurant')}
              headerActionLabel="Mở Sơ đồ Bàn"
              data={tables
                .map((t) => ({
                  label: t.name,
                  value: (t.items || []).reduce((s, it) => s + it.qty * it.unitPriceVnd, 0),
                  onClick: () => goModule('pos_restaurant'),
                }))
                .filter((d) => d.value > 0)}
            />

            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              <OdooRankingTable
                title="Món F&B đang gọi trên bàn (Live Orders)"
                headers={['Tên món', 'SL', 'Thành tiền']}
                onHeaderAction={() => goModule('pos_restaurant')}
                rows={Array.from(itemMap.entries())
                  .sort((a, b) => b[1].rev - a[1].rev)
                  .map(([name, v]) => ({
                    name,
                    col2: String(v.qty),
                    col3: fmtFullVnd(v.rev),
                    barValue: v.rev,
                    onClick: () => goModule('pos_restaurant'),
                  }))}
              />
              <OdooRankingTable
                title="Bút toán Doanh thu Nhà hàng đã chốt Sổ cái"
                headers={['Mã Bút toán · Diễn giải', 'Ngày', 'Giá trị']}
                onHeaderAction={() => goModule('accounting_gl')}
                rows={restJournals.slice(0, 8).map((je) => ({
                  docCode: je.code,
                  name: je.description,
                  col2: je.date,
                  col3: fmtFullVnd(je.totalVnd),
                  barValue: je.totalVnd,
                  onClick: () => openDoc({ type: 'journal', id: je.id }, 'accounting_gl'),
                }))}
              />
            </div>
          </div>
        );
      }

      case 'sales_rental': {
        const rentals = live.rentalSlice.current;
        const rentalRev = rentals.reduce((s, r) => s + (r.totalRentalVnd || 0), 0);
        const totalDeposit = rentals.reduce((s, r) => s + (r.depositVnd || 0), 0);
        const activeCount = rentals.filter((r) => r.status === 'checked_out' || r.status === 'reserved').length;

        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <OdooKpiCard label="Đang cho thuê / Đặt cọc" value={String(activeCount)} deltaText={`Tổng ${rentals.length} hợp đồng`} valueTone="slate" onClick={() => goModule('rental')} />
              <OdooKpiCard label="Tổng Doanh thu Cho thuê" value={fmtM(rentalRev)} deltaText="Dữ liệu thực từ phân hệ Rental" valueTone="emerald" onClick={() => goModule('rental')} />
              <OdooKpiCard label="Tổng Tiền cọc giữ hộ" value={fmtM(totalDeposit)} valueTone="sky" onClick={() => goModule('rental')} />
            </div>

            <OdooAreaChart
              title="Doanh thu Cho thuê Thiết bị theo Ngày"
              valueFormatter={fmtM}
              series1Name="Giá trị HĐ thuê"
              onHeaderAction={() => goModule('rental')}
              data={buildTimeSeries(rentals, (r) => r.startDate || r.createdAt, (r) => r.totalRentalVnd || 0)}
            />

            <OdooRankingTable
              title="Danh sách Hợp đồng Cho thuê (Rental Bookings)"
              headers={['Mã HĐ · Thiết bị & Khách hàng', 'Trạng thái', 'Giá trị thuê']}
              onHeaderAction={() => goModule('rental')}
              rows={rentals.map((r) => ({
                docCode: r.code,
                name: `${r.assetName} — ${r.customerName}`,
                col2: r.status,
                col3: fmtFullVnd(r.totalRentalVnd),
                barValue: r.totalRentalVnd,
                onClick: () => goModule('rental'),
              }))}
            />
          </div>
        );
      }

      // ===================== 2. GÓI ĐĂNG KÝ / NHƯỢNG QUYỀN =====================
      case 'sub_overview':
      case 'sub_mrr_progress':
      case 'sub_retention':
      case 'sub_salespeople': {
        const franchise = state.franchiseContracts || [];
        const loyalty = state.loyaltyMembers || [];
        const activeFranchise = franchise.filter((f) => !f.creditLocked);
        const mrrTotal = franchise.reduce(
          (s, f) => s + Math.round((f.monthlyReportedRevenueVnd || 0) * ((f.royaltyPct || 5) / 100)),
          0
        );
        const totalReportedRev = franchise.reduce((s, f) => s + (f.monthlyReportedRevenueVnd || 0), 0);
        const retentionPct =
          franchise.length > 0 ? Math.round((activeFranchise.length / franchise.length) * 100) : 0;

        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <OdooKpiCard label="Phí Định kỳ / Royalty MRR" value={fmtM(mrrTotal)} subValue={`ARR: ${fmtM(mrrTotal * 12)}`} valueTone="emerald" onClick={() => goModule('dms_franchise')} />
              <OdooKpiCard label="HĐ Đối tác / Nhượng quyền" value={`${activeFranchise.length}/${franchise.length}`} valueTone="slate" onClick={() => goModule('dms_franchise')} />
              <OdooKpiCard label="Tỷ lệ Duy trì Hợp đồng" value={`${retentionPct}%`} valueTone="emerald" onClick={() => goModule('dms_franchise')} />
              <OdooKpiCard label="Hội viên Loyalty" value={String(loyalty.length)} subValue={`DT đối tác: ${fmtM(totalReportedRev)}`} valueTone="sky" onClick={() => goModule('retail_loyalty')} />
            </div>

            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              <OdooBarChart
                title="Doanh thu Tháng & Phí Royalty theo Đối tác"
                seriesNames={['Doanh thu báo cáo', 'Phí Royalty MRR']}
                valueFormatter={fmtM}
                onHeaderAction={() => goModule('dms_franchise')}
                data={franchise.slice(0, 8).map((f) => ({
                  label: f.partnerName,
                  value: f.monthlyReportedRevenueVnd || 0,
                  value2: Math.round((f.monthlyReportedRevenueVnd || 0) * ((f.royaltyPct || 5) / 100)),
                  onClick: () => goModule('dms_franchise'),
                }))}
              />
              <OdooDonutChart
                title="Phân loại Hợp đồng Đối tác (Franchise / GT / MT)"
                valueFormatter={fmtM}
                onHeaderAction={() => goModule('dms_franchise')}
                slices={[
                  {
                    label: 'Nhượng quyền (Franchise)',
                    value: franchise
                      .filter((f) => f.partnerType === 'franchise')
                      .reduce((s, f) => s + (f.monthlyReportedRevenueVnd || 0), 0),
                  },
                  {
                    label: 'NPP GT',
                    value: franchise
                      .filter((f) => f.partnerType === 'distributor_gt')
                      .reduce((s, f) => s + (f.monthlyReportedRevenueVnd || 0), 0),
                  },
                  {
                    label: 'Key Account MT',
                    value: franchise
                      .filter((f) => f.partnerType === 'key_account_mt')
                      .reduce((s, f) => s + (f.monthlyReportedRevenueVnd || 0), 0),
                  },
                ]}
              />
            </div>

            <OdooRankingTable
              title="Danh sách Hợp đồng Định kỳ & Nhượng quyền (Click mở DMS/Franchise)"
              headers={['Mã HĐ · Đối tác', 'Khu vực / Loại', 'Doanh thu tháng']}
              onHeaderAction={() => goModule('dms_franchise')}
              rows={franchise.map((f) => ({
                docCode: f.code,
                name: f.partnerName,
                col2: `${f.branchOrRegion} · ${f.royaltyPct}%`,
                col3: fmtFullVnd(f.monthlyReportedRevenueVnd),
                barValue: f.monthlyReportedRevenueVnd,
                onClick: () => goModule('dms_franchise'),
              }))}
            />
          </div>
        );
      }

      // ===================== 3. CRM =====================
      case 'crm_leads':
      case 'crm_pipeline': {
        const leads = live.leadSlice.current;
        const wonLeads = leads.filter((l) => l.stage === 'won');
        const lostLeads = leads.filter((l) => l.stage === 'lost');
        const openLeads = leads.filter((l) => l.stage !== 'won' && l.stage !== 'lost');
        const expectedVal = leads.reduce((s, l) => s + (l.expectedValueVnd || 0), 0);
        const wonVal = wonLeads.reduce((s, l) => s + (l.expectedValueVnd || 0), 0);
        const closeRate = leads.length > 0 ? Math.round((wonLeads.length / leads.length) * 100) : 0;

        const stageCounts = [
          { label: 'Mới (New)', count: leads.filter((l) => l.stage === 'new').length },
          { label: 'Đã liên hệ (Contacted)', count: leads.filter((l) => l.stage === 'contacted').length },
          { label: 'Gửi mẫu (Sampling)', count: leads.filter((l) => l.stage === 'sampling').length },
          { label: 'Báo giá (Proposal)', count: leads.filter((l) => l.stage === 'proposal').length },
          { label: 'Chốt thành công (Won)', count: wonLeads.length },
        ];

        const sourceMap = new Map<string, { count: number; val: number }>();
        const ownerMap = new Map<string, { count: number; val: number }>();
        leads.forEach((l) => {
          const s = sourceMap.get(l.sourceChannel || 'Trực tiếp') || { count: 0, val: 0 };
          s.count += 1;
          s.val += l.expectedValueVnd || 0;
          sourceMap.set(l.sourceChannel || 'Trực tiếp', s);

          const o = ownerMap.get(l.ownerName || 'Chưa giao') || { count: 0, val: 0 };
          o.count += 1;
          o.val += l.expectedValueVnd || 0;
          ownerMap.set(l.ownerName || 'Chưa giao', o);
        });

        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <OdooKpiCard label="Tỷ lệ Chốt (Close Rate)" value={`${closeRate}%`} deltaText={`${wonLeads.length}/${leads.length} lead`} valueTone="emerald" onClick={() => goModule('marketing_crm_leads')} />
              <OdooKpiCard label="Tổng Giá trị Phễu (Expected)" value={fmtM(expectedVal)} valueTone="emerald" onClick={() => goModule('marketing_crm_leads')} />
              <OdooKpiCard label="Giá trị Đã chốt (Won)" value={fmtM(wonVal)} valueTone="emerald" onClick={() => goModule('marketing_crm_leads')} />
              <OdooKpiCard label="Cơ hội Đang mở (Open)" value={String(openLeads.length)} valueTone="sky" onClick={() => goModule('marketing_crm_leads')} />
              <OdooKpiCard label="Mất cơ hội (Lost)" value={String(lostLeads.length)} valueTone="rose" onClick={() => goModule('marketing_crm_leads')} />
            </div>

            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              <OdooFunnelChart
                title="Phễu Chuyển đổi CRM Thực tế (Conversion Funnel)"
                onHeaderAction={() => goModule('marketing_crm_leads')}
                stages={stageCounts.map((st) => ({
                  label: st.label,
                  value: st.count,
                  formatted: `${st.count} leads`,
                  onClick: () => goModule('marketing_crm_leads'),
                }))}
              />
              <OdooAreaChart
                title="Lượng Lead tạo mới theo Thời gian"
                series1Name="Giá trị dự kiến"
                valueFormatter={fmtM}
                onHeaderAction={() => goModule('marketing_crm_leads')}
                data={buildTimeSeries(leads, (l) => l.createdAt, (l) => l.expectedValueVnd || 0)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              <OdooRankingTable
                title="Top Kênh Nguồn Lead (Top Mediums)"
                headers={['Kênh', '# Leads', 'Giá trị dự kiến']}
                onHeaderAction={() => goModule('marketing_crm_leads')}
                rows={Array.from(sourceMap.entries())
                  .sort((a, b) => b[1].val - a[1].val)
                  .map(([name, v]) => ({
                    name,
                    col2: String(v.count),
                    col3: fmtFullVnd(v.val),
                    barValue: v.val,
                    onClick: () => goModule('marketing_crm_leads'),
                  }))}
              />
              <OdooRankingTable
                title="Danh sách Cơ hội CRM Giá trị Cao"
                headers={['Mã Lead · Khách hàng', 'Giai đoạn', 'Giá trị dự kiến']}
                onHeaderAction={() => goModule('marketing_crm_leads')}
                rows={[...leads]
                  .sort((a, b) => b.expectedValueVnd - a.expectedValueVnd)
                  .slice(0, 8)
                  .map((l) => ({
                    docCode: l.code,
                    name: l.companyName ? `${l.fullName} (${l.companyName})` : l.fullName,
                    col2: l.stage,
                    col3: fmtFullVnd(l.expectedValueVnd),
                    barValue: l.expectedValueVnd,
                    onClick: () => goModule('marketing_crm_leads'),
                  }))}
              />
            </div>
          </div>
        );
      }

      // ===================== 4. TÀI CHÍNH =====================
      case 'fin_accounting': {
        const cashFlowSeries = buildTimeSeries(
          live.cashTxSlice.current,
          (t) => t.date || t.createdAt,
          (t) => (t.direction === 'in' ? t.amountVnd || 0 : 0),
          (t) => (t.direction === 'out' ? t.amountVnd || 0 : 0)
        );
        const cash111 = live.vaults
          .filter((v) => v.accountCode === '111')
          .reduce((s, v) => s + (v.currentBalanceVnd || 0), 0);
        const bank112 = live.vaults
          .filter((v) => v.accountCode === '112')
          .reduce((s, v) => s + (v.currentBalanceVnd || 0), 0);
        const currentAssets = live.totalCashVaults + live.totalArRemaining + live.totalStockValue;
        const grossMargin =
          live.totalRevenueCombined > 0
            ? ((live.grossProfit / live.totalRevenueCombined) * 100).toFixed(1)
            : '0.0';
        const netMargin =
          live.totalRevenueCombined > 0
            ? ((live.netProfit / live.totalRevenueCombined) * 100).toFixed(1)
            : '0.0';

        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <OdooKpiCard label="Doanh thu Thực (Income)" value={fmtM(live.totalRevenueCombined)} deltaText={`${live.journalSlice.current.length} bút toán GL`} valueTone="emerald" onClick={() => goModule('accounting_gl')} />
              <OdooKpiCard label="Phải thu Khách hàng (AR 131)" value={fmtM(live.totalArRemaining)} deltaText={`${live.arDebts.length} hồ sơ nợ`} valueTone="sky" onClick={() => goModule('accounting_gl')} />
              <OdooKpiCard label="Chi phí & Giá vốn (Expense)" value={fmtM(live.totalExpenseCombined)} deltaText={`Chi quỹ: ${fmtM(live.cashOutPeriod)}`} valueTone="amber" onClick={() => goModule('cash_treasury')} />
              <OdooKpiCard label="Phải trả NCC (AP 331)" value={fmtM(live.totalApRemaining)} deltaText={`${live.apDebts.length} hồ sơ NCC`} valueTone="rose" onClick={() => goModule('accounting_gl')} />
            </div>

            <OdooAreaChart
              title="Dòng tiền Thực Thu - Thực Chi Realtime (Sổ Quỹ 111/112)"
              valueFormatter={fmtM}
              series1Name="Tiền Thu (Inflow)"
              series2Name="Tiền Chi (Outflow)"
              data={cashFlowSeries}
              onHeaderAction={() => goModule('cash_treasury')}
              headerActionLabel="Mở Ngân quỹ"
            />

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
              <OdooFinancialSummaryCard
                title="Quỹ Tiền & Ngân hàng (Cash 111/112)"
                currentColLabel="Số dư hiện tại"
                priorColLabel="Thu kỳ này"
                onHeaderAction={() => goModule('cash_treasury')}
                rows={[
                  { label: 'Tiền mặt tại quỹ (TK 111)', current: fmtM(cash111), prior: fmtM(live.cashInPeriod) },
                  { label: 'Tiền gửi Ngân hàng (TK 112)', current: fmtM(bank112), prior: `${live.vaults.length} quỹ` },
                  { label: 'Tổng Tiền khả dụng', current: fmtM(live.totalCashVaults), prior: fmtM(live.cashInPeriod - live.cashOutPeriod), bold: true },
                ]}
              />
              <OdooFinancialSummaryCard
                title="Kết quả Kinh doanh (P&L Realtime)"
                currentColLabel="Thực tế kỳ này"
                priorColLabel="Biên %"
                onHeaderAction={() => goModule('accounting_gl')}
                rows={[
                  { label: 'Doanh thu thuần (511)', current: fmtM(live.totalRevenueCombined), prior: '100%' },
                  { label: 'Giá vốn hàng bán (632)', current: fmtM(live.totalCogsCombined), prior: live.totalRevenueCombined > 0 ? `${Math.round((live.totalCogsCombined / live.totalRevenueCombined) * 100)}%` : '0%' },
                  { label: 'Lợi nhuận Gộp', current: fmtM(live.grossProfit), prior: `${grossMargin}%`, bold: true },
                  { label: 'Lợi nhuận Ròng ước tính', current: fmtM(live.netProfit), prior: `${netMargin}%`, bold: true },
                ]}
              />
              <OdooFinancialSummaryCard
                title="Tài sản & Công nợ (Balance Snapshot)"
                currentColLabel="Giá trị hiện tại"
                priorColLabel="Nguồn gốc"
                onHeaderAction={() => goModule('chain_finance')}
                rows={[
                  { label: 'Tài sản Ngắn hạn (Tiền+AR+Kho)', current: fmtM(currentAssets), prior: 'Realtime' },
                  { label: 'Tài sản Cố định (Giá trị còn lại)', current: fmtM(live.fixedAssetsValue), prior: `${(state.fixedAssets || []).length} TSCĐ` },
                  { label: 'Nợ Phải trả NCC (TK 331)', current: fmtM(live.totalApRemaining), prior: `${live.apDebts.length} phiếu` },
                  { label: 'Vốn Lưu động ròng', current: fmtM(currentAssets - live.totalApRemaining), prior: 'TSNH - NNH', bold: true },
                ]}
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              <OdooRankingTable
                title="Bút toán Sổ cái gần nhất (Click mở Chi tiết Bút toán)"
                headers={['Mã JE · Diễn giải', 'Ngày', 'Phát sinh']}
                onHeaderAction={() => goModule('accounting_gl')}
                rows={live.journalSlice.current.slice(0, 8).map((je) => ({
                  docCode: je.code,
                  name: je.description,
                  col2: je.date,
                  col3: fmtFullVnd(je.totalVnd),
                  barValue: je.totalVnd,
                  onClick: () => openDoc({ type: 'journal', id: je.id }, 'accounting_gl'),
                }))}
              />
              <OdooRankingTable
                title="Công nợ Phải thu / Phải trả nổi bật (Click mở Hồ sơ Nợ)"
                headers={['Mã CN · Đối tác', 'Loại · Trạng thái', 'Còn lại']}
                onHeaderAction={() => goModule('accounting_gl')}
                rows={[...live.debts]
                  .sort((a, b) => b.remainingAmountVnd - a.remainingAmountVnd)
                  .slice(0, 8)
                  .map((d) => ({
                    docCode: d.code,
                    name: d.partnerName,
                    col2: `${d.type === 'receivable' ? 'AR 131' : 'AP 331'} · ${d.status}`,
                    col3: fmtFullVnd(d.remainingAmountVnd),
                    barValue: d.remainingAmountVnd,
                    onClick: () => openDoc({ type: 'debt', id: d.id }, 'accounting_gl'),
                  }))}
              />
            </div>
          </div>
        );
      }

      case 'fin_invoicing': {
        const invList = live.vatSlice.current;
        const totalInv = invList.reduce((s, v) => s + (v.subtotalVnd + v.vatAmountVnd), 0);
        const avgInv = invList.length > 0 ? Math.round(totalInv / invList.length) : 0;
        const totalVatTax = invList.reduce((s, v) => s + (v.vatAmountVnd || 0), 0);

        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <OdooKpiCard label="Tổng Hóa đơn VAT (Invoiced)" value={fmtM(totalInv)} deltaText={`${invList.length} hóa đơn NĐ123`} valueTone="emerald" onClick={() => goModule('omnichannel_tax')} />
              <OdooKpiCard label="Giá trị HĐ TB (Avg Invoice)" value={fmtM(avgInv)} valueTone="slate" onClick={() => goModule('omnichannel_tax')} />
              <OdooKpiCard label="Tổng Thuế GTGT đầu ra" value={fmtM(totalVatTax)} valueTone="sky" onClick={() => goModule('omnichannel_tax')} />
            </div>

            <OdooAreaChart
              title="Hóa đơn VAT Điện tử phát hành theo Ngày"
              valueFormatter={fmtM}
              series1Name="Tổng thanh toán HĐ"
              onHeaderAction={() => goModule('omnichannel_tax')}
              data={buildTimeSeries(invList, (v) => v.issueDate, (v) => v.subtotalVnd + v.vatAmountVnd)}
            />

            <OdooRankingTable
              title="Danh sách Hóa đơn Điện tử VAT (Click mở Chứng từ gốc)"
              headers={['Số HĐ · Người mua', 'Ngày phát hành', 'Tổng thanh toán']}
              onHeaderAction={() => goModule('omnichannel_tax')}
              rows={invList.slice(0, 12).map((inv) => ({
                docCode: inv.invoiceNumber,
                name: inv.buyerName,
                col2: `${inv.issueDate} · VAT ${inv.vatRatePct}%`,
                col3: fmtFullVnd(inv.subtotalVnd + inv.vatAmountVnd),
                barValue: inv.subtotalVnd + inv.vatAmountVnd,
                onClick: () => openDocByCode(inv.sourceDocCode, 'omnichannel_tax'),
              }))}
            />
          </div>
        );
      }

      case 'fin_benchmarks': {
        const rev = live.totalRevenueCombined;
        const grossPct = rev > 0 ? (live.grossProfit / rev) * 100 : 0;
        const netPct = rev > 0 ? (live.netProfit / rev) * 100 : 0;
        const currentAssets = live.totalCashVaults + live.totalArRemaining + live.totalStockValue;
        const currentLiab = Math.max(1, live.totalApRemaining);
        const currentRatio = live.totalApRemaining > 0 ? currentAssets / currentLiab : currentAssets > 0 ? 5 : 0;
        const quickRatio =
          live.totalApRemaining > 0
            ? (live.totalCashVaults + live.totalArRemaining) / currentLiab
            : live.totalCashVaults > 0
              ? 4
              : 0;
        const workingCapital = currentAssets - live.totalApRemaining;
        const debtorDays = rev > 0 ? Math.round((live.totalArRemaining / rev) * 365) : 0;
        const payableDays =
          live.totalCogsCombined > 0 ? Math.round((live.totalApRemaining / live.totalCogsCombined) * 365) : 0;
        const cashFlowRatio = live.totalApRemaining > 0 ? live.cashInPeriod / currentLiab : live.cashInPeriod > 0 ? 3 : 0;
        const equityApprox = Math.max(1, currentAssets + live.fixedAssetsValue - live.totalApRemaining);
        const debtToEquity = live.totalApRemaining / equityApprox;

        return (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            <OdooBenchmarkGauge
              title="Biên Lợi nhuận Gộp"
              valueText={`${grossPct.toFixed(1)}%`}
              pct={Math.min(100, Math.max(0, grossPct))}
              status={grossPct >= 35 ? 'good' : grossPct > 0 ? 'warn' : 'bad'}
              formula="(Doanh thu - Giá vốn) / DT"
              benchmarkNote={`LN gộp thực: ${fmtM(live.grossProfit)}`}
              onClick={() => goModule('accounting_gl')}
            />
            <OdooBenchmarkGauge
              title="Biên Lợi nhuận Ròng"
              valueText={`${netPct.toFixed(1)}%`}
              pct={Math.min(100, Math.max(0, netPct * 2))}
              status={netPct >= 15 ? 'good' : netPct > 0 ? 'warn' : 'bad'}
              formula="LN Ròng / Doanh thu"
              benchmarkNote={`LN ròng thực: ${fmtM(live.netProfit)}`}
              onClick={() => goModule('accounting_gl')}
            />
            <OdooBenchmarkGauge
              title="Thanh toán Hiện hành"
              valueText={`${currentRatio.toFixed(2)}x`}
              pct={Math.min(100, currentRatio * 25)}
              status={currentRatio >= 1.5 ? 'good' : currentRatio >= 1 ? 'warn' : 'bad'}
              formula="TS Ngắn hạn / Nợ Ngắn hạn"
              benchmarkNote={`TSNH: ${fmtM(currentAssets)}`}
              onClick={() => goModule('cash_treasury')}
            />
            <OdooBenchmarkGauge
              title="Thanh toán Nhanh (Quick)"
              valueText={`${quickRatio.toFixed(2)}x`}
              pct={Math.min(100, quickRatio * 30)}
              status={quickRatio >= 1 ? 'good' : quickRatio >= 0.5 ? 'warn' : 'bad'}
              formula="(Tiền + AR) / AP"
              benchmarkNote={`Tiền+AR: ${fmtM(live.totalCashVaults + live.totalArRemaining)}`}
              onClick={() => goModule('cash_treasury')}
            />
            <OdooBenchmarkGauge
              title="Nợ / Vốn CSH (D/E)"
              valueText={`${debtToEquity.toFixed(2)}x`}
              pct={Math.max(5, 100 - debtToEquity * 50)}
              status={debtToEquity <= 0.8 ? 'good' : debtToEquity <= 1.5 ? 'warn' : 'bad'}
              formula="Nợ phải trả / Vốn ròng"
              benchmarkNote="An toàn tài chính: < 1.0x"
              onClick={() => goModule('accounting_gl')}
            />
            <OdooBenchmarkGauge
              title="Vốn Lưu động Ròng"
              valueText={fmtM(workingCapital)}
              pct={workingCapital > 0 ? 85 : 15}
              status={workingCapital > 0 ? 'good' : 'bad'}
              formula="TS Ngắn hạn - Nợ Phải trả"
              benchmarkNote="Tính realtime từ Quỹ+AR+Kho-AP"
              onClick={() => goModule('cash_treasury')}
            />
            <OdooBenchmarkGauge
              title="Tỷ lệ Dòng tiền Thu"
              valueText={`${cashFlowRatio.toFixed(2)}x`}
              pct={Math.min(100, cashFlowRatio * 35)}
              status={cashFlowRatio >= 1 ? 'good' : 'warn'}
              formula="Tiền Thu kỳ / Nợ AP"
              benchmarkNote={`Thu quỹ: ${fmtM(live.cashInPeriod)}`}
              onClick={() => goModule('cash_treasury')}
            />
            <OdooBenchmarkGauge
              title="Kỳ thu tiền BQ (DSO)"
              valueText={`${debtorDays} ngày`}
              pct={Math.max(10, 100 - debtorDays)}
              status={debtorDays <= 30 ? 'good' : debtorDays <= 60 ? 'warn' : 'bad'}
              formula="(AR 131 / Doanh thu) × 365"
              benchmarkNote={`AR tồn: ${fmtM(live.totalArRemaining)}`}
              onClick={() => goModule('accounting_gl')}
            />
            <OdooBenchmarkGauge
              title="Kỳ trả nợ BQ (DPO)"
              valueText={`${payableDays} ngày`}
              pct={Math.min(100, Math.max(15, payableDays * 2))}
              status="good"
              formula="(AP 331 / Giá vốn) × 365"
              benchmarkNote={`AP tồn: ${fmtM(live.totalApRemaining)}`}
              onClick={() => goModule('procurement_rfq')}
            />
            <OdooBenchmarkGauge
              title="Vòng quay Tồn kho"
              valueText={
                live.totalStockValue > 0
                  ? `${(live.totalCogsCombined / live.totalStockValue).toFixed(2)}x`
                  : '0.00x'
              }
              pct={
                live.totalStockValue > 0
                  ? Math.min(100, (live.totalCogsCombined / live.totalStockValue) * 25)
                  : 0
              }
              status="good"
              formula="Giá vốn / Giá trị Tồn kho"
              benchmarkNote={`Tồn kho: ${fmtM(live.totalStockValue)}`}
              onClick={() => goModule('warehouse_wms')}
            />
          </div>
        );
      }

      case 'fin_expenses': {
        const cashOuts = live.cashTxSlice.current.filter((t) => t.direction === 'out');
        const expenseApprovals = live.approvalSlice.current.filter(
          (a) => a.category === 'expense' || a.category === 'payment' || a.category === 'travel'
        );
        const pendingExpenseVal = expenseApprovals
          .filter((a) => a.status === 'pending_l1' || a.status === 'pending_l2' || a.status === 'pending_l3')
          .reduce((s, a) => s + (a.amountVnd || 0), 0);
        const approvedExpenseVal = expenseApprovals
          .filter((a) => a.status === 'approved')
          .reduce((s, a) => s + (a.amountVnd || 0), 0);

        const catMap = new Map<string, number>();
        cashOuts.forEach((c) => {
          catMap.set(c.category, (catMap.get(c.category) || 0) + (c.amountVnd || 0));
        });

        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <OdooKpiCard label="Tổng Tiền Chi thực tế" value={fmtM(live.cashOutPeriod)} deltaText={`${cashOuts.length} phiếu chi`} valueTone="slate" onClick={() => goModule('cash_treasury')} />
              <OdooKpiCard label="Đề nghị Chi chờ duyệt" value={fmtM(pendingExpenseVal)} valueTone="amber" onClick={() => goModule('approvals')} />
              <OdooKpiCard label="Chi phí đã phê duyệt" value={fmtM(approvedExpenseVal)} valueTone="emerald" onClick={() => goModule('approvals')} />
              <OdooKpiCard label="Tạm ứng nhân sự (141)" value={fmtM((state.employeeAdvances || []).reduce((s, a) => s + (a.advanceAmountVnd || 0), 0))} valueTone="sky" onClick={() => goModule('accounting_gl')} />
            </div>

            <OdooBarChart
              title="Chi tiền theo Ngày (Phiếu Chi thực tế)"
              seriesNames={['Tiền chi (VNĐ)']}
              valueFormatter={fmtM}
              onHeaderAction={() => goModule('cash_treasury')}
              data={buildTimeSeries(cashOuts, (c) => c.date || c.createdAt, (c) => c.amountVnd || 0)}
            />

            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              <OdooRankingTable
                title="Phiếu Chi gần nhất (Click mở Chứng từ Quỹ)"
                headers={['Mã PC · Đối tượng / Nội dung', 'Ngày', 'Số tiền']}
                onHeaderAction={() => goModule('cash_treasury')}
                rows={cashOuts.slice(0, 8).map((c) => ({
                  docCode: c.code,
                  name: `${c.counterpartyName} — ${c.description}`,
                  col2: c.date,
                  col3: fmtFullVnd(c.amountVnd),
                  barValue: c.amountVnd,
                  onClick: () => openDoc({ type: 'cash', id: c.id }, 'cash_treasury'),
                }))}
              />
              <OdooTreemap
                title="Cơ cấu Khoản Chi theo Hạng mục"
                onHeaderAction={() => goModule('cash_treasury')}
                items={Array.from(catMap.entries()).map(([label, value]) => ({
                  label,
                  value,
                  formatted: fmtM(value),
                  onClick: () => goModule('cash_treasury'),
                }))}
              />
            </div>
          </div>
        );
      }

      // ===================== 5. LOGISTICS =====================
      case 'log_daily_ops': {
        const transfers = live.transferSlice.current;
        const pendingOut = transfers.filter((t) => t.direction === 'outbound_so' && t.status === 'pending');
        const pendingIn = transfers.filter((t) => t.direction === 'inbound_po' && t.status === 'pending');
        const pendingInt = transfers.filter((t) => t.direction === 'internal_transfer' && t.status === 'pending');

        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <OdooKpiCard label="Phiếu Xuất bán chờ xử lý" value={String(pendingOut.length)} deltaText={`Tổng ${transfers.filter((t) => t.direction === 'outbound_so').length} phiếu xuất`} valueTone={pendingOut.length > 0 ? 'amber' : 'emerald'} onClick={() => goModule('warehouse_wms')} />
              <OdooKpiCard label="Phiếu Nhập mua chờ xử lý" value={String(pendingIn.length)} deltaText={`Tổng ${transfers.filter((t) => t.direction === 'inbound_po').length} phiếu nhập`} valueTone={pendingIn.length > 0 ? 'amber' : 'emerald'} onClick={() => goModule('warehouse_wms')} />
              <OdooKpiCard label="Chuyển kho nội bộ chờ duyệt" value={String(pendingInt.length)} deltaText={`Tổng ${transfers.filter((t) => t.direction === 'internal_transfer').length} phiếu chuyển`} valueTone="sky" onClick={() => goModule('warehouse_wms')} />
            </div>

            <OdooRankingTable
              title="Danh sách Phiếu Vận hành Kho (Click mở Chi tiết Phiếu Kho)"
              headers={['Mã Phiếu · Đối tác & Chứng từ nguồn', 'Trạng thái', 'Kho']}
              onHeaderAction={() => goModule('warehouse_wms')}
              rows={transfers.slice(0, 12).map((tr) => ({
                docCode: tr.code,
                name: `${tr.partnerName} (${tr.sourceDocCode})`,
                col2: `${tr.direction} · ${tr.status}`,
                col3: tr.warehouseName,
                barValue: tr.status === 'done' ? 100 : 60,
                onClick: () => openDoc({ type: 'transfer', id: tr.id }, 'warehouse_wms'),
              }))}
            />
          </div>
        );
      }

      case 'log_ops_analysis': {
        const moves = live.stockMoveSlice.current;
        const transfers = live.transferSlice.current;
        const doneTransfers = transfers.filter((t) => t.status === 'done').length;
        const fillRate = transfers.length > 0 ? Math.round((doneTransfers / transfers.length) * 100) : 0;
        const scrapMoves = moves.filter((m) => m.type === 'scrap_expiry').length;

        const moveByType = new Map<string, number>();
        moves.forEach((m) => {
          const movedQty = Math.abs((m.qtyIn || 0) + (m.qtyOut || 0));
          moveByType.set(m.type, (moveByType.get(m.type) || 0) + (movedQty || 1));
        });

        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <OdooKpiCard label="Tỷ lệ Hoàn tất Phiếu Kho" value={`${fillRate}%`} deltaText={`${doneTransfers}/${transfers.length} phiếu`} valueTone="emerald" onClick={() => goModule('warehouse_wms')} />
              <OdooKpiCard label="Tổng Dịch chuyển Tồn kho" value={String(moves.length)} valueTone="slate" onClick={() => goModule('warehouse_wms')} />
              <OdooKpiCard label="Hủy / Hao hụt HSD (Scrap)" value={String(scrapMoves)} valueTone={scrapMoves > 0 ? 'rose' : 'emerald'} onClick={() => goModule('chain_ops')} />
            </div>

            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              <OdooDonutChart
                title="Dịch chuyển Kho theo Loại nghiệp vụ (Stock Moves)"
                onHeaderAction={() => goModule('warehouse_wms')}
                slices={Array.from(moveByType.entries()).map(([label, value]) => ({
                  label,
                  value,
                  onClick: () => goModule('warehouse_wms'),
                }))}
              />
              <OdooAreaChart
                title="Biến động Số lượng Nhập/Xuất theo Ngày"
                series1Name="SL dịch chuyển"
                onHeaderAction={() => goModule('warehouse_wms')}
                data={buildTimeSeries(moves, (m) => m.date, (m) => Math.abs((m.qtyIn || 0) + (m.qtyOut || 0)))}
              />
            </div>
          </div>
        );
      }

      case 'log_inventory_metrics': {
        const reservedPct =
          live.totalStockQty > 0 ? ((live.reservedQty / live.totalStockQty) * 100).toFixed(1) : '0.0';
        const whMap = new Map<string, number>();
        live.stockLots.forEach((l) => {
          whMap.set(l.warehouseName, (whMap.get(l.warehouseName) || 0) + l.qtyOnHand * l.unitCostVnd);
        });

        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <OdooKpiCard label="Tổng Giá trị Tồn kho" value={fmtM(live.totalStockValue)} deltaText={`${live.stockLots.length} lô FEFO`} valueTone="emerald" onClick={() => goModule('warehouse_wms')} />
              <OdooKpiCard label="Tổng Số lượng Tồn" value={live.totalStockQty.toLocaleString('vi-VN')} valueTone="slate" onClick={() => goModule('warehouse_wms')} />
              <OdooKpiCard label="Tỷ lệ Đã giữ chỗ (Reserved)" value={`${reservedPct}%`} subValue={`${live.reservedQty} đơn vị`} valueTone="sky" onClick={() => goModule('warehouse_wms')} />
              <OdooKpiCard label="Tồn âm / Dưới định mức" value={`${live.negativeLots.length} / ${live.lowLots.length}`} valueTone={live.lowLots.length > 0 ? 'amber' : 'emerald'} onClick={() => goModule('warehouse_wms')} />
            </div>

            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              <OdooBarChart
                title="Giá trị Tồn kho theo Kho Chi nhánh"
                seriesNames={['Giá trị tồn (VNĐ)']}
                valueFormatter={fmtM}
                onHeaderAction={() => goModule('warehouse_wms')}
                data={Array.from(whMap.entries()).map(([label, value]) => ({
                  label,
                  value,
                  onClick: () => goModule('warehouse_wms'),
                }))}
              />
              <OdooRankingTable
                title="Top Lô hàng Tồn kho Giá trị Cao (Click xem Chứng từ gốc)"
                headers={['Lô / SKU · Sản phẩm', 'Tồn thực tế', 'Giá trị tồn']}
                onHeaderAction={() => goModule('warehouse_wms')}
                rows={[...live.stockLots]
                  .sort((a, b) => b.qtyOnHand * b.unitCostVnd - a.qtyOnHand * a.unitCostVnd)
                  .slice(0, 8)
                  .map((l) => ({
                    docCode: l.sku,
                    name: `${l.productName} (${l.lotNumber})`,
                    col2: `${l.qtyOnHand} ${l.unit}`,
                    col3: fmtFullVnd(l.qtyOnHand * l.unitCostVnd),
                    barValue: l.qtyOnHand * l.unitCostVnd,
                    onClick: () => openDocByCode(l.sourceRef, 'warehouse_wms'),
                  }))}
              />
            </div>
          </div>
        );
      }

      case 'log_purchasing': {
        const rfqs = live.rfqSlice.current;
        const avgPo = rfqs.length > 0 ? Math.round(live.purchasedTotal / rfqs.length) : 0;
        const matchedCount = rfqs.filter((r) => r.threeWayStatus === 'matched' || r.status === 'matched_paid').length;
        const matchPct = rfqs.length > 0 ? Math.round((matchedCount / rfqs.length) * 100) : 0;

        const vendorMap = new Map<string, { count: number; total: number; firstId: string }>();
        rfqs.forEach((r) => {
          const vName = r.vendorName || r.quotes.find((q) => q.selected)?.vendorName || 'NCC chưa chọn';
          const val = r.totalVnd || (r.poQty || 0) * (r.poUnitPriceVnd || 0);
          const cur = vendorMap.get(vName) || { count: 0, total: 0, firstId: r.id };
          cur.count += 1;
          cur.total += val;
          vendorMap.set(vName, cur);
        });

        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <OdooKpiCard label="Tổng Giá trị Mua hàng (PO)" value={fmtM(live.purchasedTotal)} deltaText={formatDelta(live.purchasedTotal, live.prevPurchasedTotal, rfqs.length).text} valueTone="emerald" onClick={() => goModule('procurement_rfq')} />
              <OdooKpiCard label="Giá trị Đơn Mua TB" value={fmtM(avgPo)} valueTone="slate" onClick={() => goModule('procurement_rfq')} />
              <OdooKpiCard label="Số Đơn RFQ / PO" value={String(rfqs.length)} valueTone="slate" onClick={() => goModule('procurement_rfq')} />
              <OdooKpiCard label="Khớp 3 Chiều (3-Way Match)" value={`${matchPct}%`} deltaText={`${matchedCount}/${rfqs.length} PO`} valueTone="emerald" onClick={() => goModule('procurement_rfq')} />
            </div>

            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              <OdooRankingTable
                title="Top Nhà cung cấp (Click mở PO gần nhất)"
                headers={['Nhà cung cấp', 'Số PO', 'Tổng giá trị']}
                onHeaderAction={() => goModule('procurement_rfq')}
                rows={Array.from(vendorMap.entries())
                  .sort((a, b) => b[1].total - a[1].total)
                  .map(([name, v]) => ({
                    name,
                    col2: String(v.count),
                    col3: fmtFullVnd(v.total),
                    barValue: v.total,
                    onClick: () => openDoc({ type: 'rfq', id: v.firstId }, 'procurement_rfq'),
                  }))}
              />
              <OdooRankingTable
                title="Đơn Mua hàng PO gần nhất (Click mở Chi tiết PO)"
                headers={['Mã PO · Mặt hàng', 'Trạng thái', 'Tổng tiền']}
                onHeaderAction={() => goModule('procurement_rfq')}
                rows={rfqs.slice(0, 8).map((r) => {
                  const val = r.totalVnd || (r.poQty || 0) * (r.poUnitPriceVnd || 0);
                  return {
                    docCode: r.code,
                    name: `${r.itemName} (${r.vendorName || 'RFQ'})`,
                    col2: r.status,
                    col3: fmtFullVnd(val),
                    barValue: val,
                    onClick: () => openDoc({ type: 'rfq', id: r.id }, 'procurement_rfq'),
                  };
                })}
              />
            </div>
          </div>
        );
      }

      case 'log_manufacturing': {
        const mos = live.moSlice.current;
        const yieldPct =
          live.moPlannedQty > 0 ? Math.round((live.moProducedQty / live.moPlannedQty) * 100) : 0;
        const scrapPct =
          live.moProducedQty + live.moScrapQty > 0
            ? ((live.moScrapQty / (live.moProducedQty + live.moScrapQty)) * 100).toFixed(1)
            : '0.0';

        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <OdooKpiCard label="Lệnh Sản xuất (MOs)" value={String(mos.length)} deltaText={`${(state.boms || []).length} định mức BoM`} valueTone="slate" onClick={() => goModule('mrp_qc')} />
              <OdooKpiCard label="Sản lượng Thực đạt" value={live.moProducedQty.toLocaleString('vi-VN')} deltaText={`Kế hoạch: ${live.moPlannedQty.toLocaleString('vi-VN')}`} valueTone="emerald" onClick={() => goModule('mrp_qc')} />
              <OdooKpiCard label="Tỷ lệ Đạt Kế hoạch (Yield)" value={`${yieldPct}%`} valueTone="emerald" onClick={() => goModule('mrp_qc')} />
              <OdooKpiCard label="Hao hụt / Phế phẩm (Scrap)" value={`${scrapPct}%`} subValue={`Tổng giá thành: ${fmtM(live.moTotalCost)}`} valueTone="amber" onClick={() => goModule('roastery_pro_ops')} />
            </div>

            <OdooBarChart
              title="Sản lượng Hoàn thành vs Kế hoạch theo Lệnh SX (Click mở Chi tiết MO)"
              seriesNames={['Thực đạt', 'Hao hụt']}
              stacked
              onHeaderAction={() => goModule('mrp_qc')}
              data={mos.slice(0, 10).map((m) => ({
                label: m.code,
                value: m.producedQty || 0,
                value2: m.scrapQty || 0,
                onClick: () => openDoc({ type: 'mo', id: m.id }, 'mrp_qc'),
              }))}
            />

            <OdooRankingTable
              title="Danh sách Lệnh Sản xuất / Mẻ rang (Click mở Chi tiết MO)"
              headers={['Mã MO · Thành phẩm', 'Tiến độ', 'Tổng giá thành']}
              onHeaderAction={() => goModule('mrp_qc')}
              rows={mos.slice(0, 10).map((m) => ({
                docCode: m.code,
                name: m.productName,
                col2: `${m.producedQty}/${m.plannedQty} (${m.status})`,
                col3: fmtFullVnd(m.totalCostVnd),
                barValue: m.totalCostVnd,
                onClick: () => openDoc({ type: 'mo', id: m.id }, 'mrp_qc'),
              }))}
            />
          </div>
        );
      }

      // ===================== 6. DỊCH VỤ =====================
      case 'srv_projects':
      case 'srv_timesheets':
      case 'srv_helpdesk':
      case 'srv_phone': {
        if (activeId === 'srv_helpdesk') {
          const reqs = live.maintSlice.current;
          const done = reqs.filter((r) => r.stage === 'done').length;
          const open = reqs.length - done;
          return (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <OdooKpiCard label="Tổng Phiếu Sự cố / Bảo trì" value={String(reqs.length)} valueTone="slate" onClick={() => goModule('maintenance')} />
                <OdooKpiCard label="Đang mở / Xử lý" value={String(open)} valueTone={open > 0 ? 'amber' : 'emerald'} onClick={() => goModule('maintenance')} />
                <OdooKpiCard label="Đã hoàn tất" value={String(done)} valueTone="emerald" onClick={() => goModule('maintenance')} />
              </div>
              <OdooRankingTable
                title="Phiếu Bảo trì & Hỗ trợ Kỹ thuật (Click mở Chi tiết)"
                headers={['Mã phiếu · Thiết bị', 'Giai đoạn', 'Ưu tiên']}
                onHeaderAction={() => goModule('maintenance')}
                rows={reqs.slice(0, 10).map((r) => ({
                  docCode: r.code,
                  name: `${r.equipmentName} — ${r.issueSummary}`,
                  col2: r.stage,
                  col3: r.priority,
                  barValue: r.priority === 'urgent' ? 100 : r.priority === 'normal' ? 65 : 35,
                  onClick: () => openDoc({ type: 'maintenance', id: r.id }, 'maintenance'),
                }))}
              />
            </div>
          );
        }

        if (activeId === 'srv_phone') {
          const msgs = live.msgSlice.current;
          const channels = state.discussChannels || [];
          return (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <OdooKpiCard label="Kênh Liên lạc & Hội thoại" value={String(channels.length)} valueTone="slate" onClick={() => goModule('discuss')} />
                <OdooKpiCard label="Tổng Lượt Trao đổi (Messages)" value={String(msgs.length)} valueTone="emerald" onClick={() => goModule('discuss')} />
                <OdooKpiCard label="Lead có SĐT Liên hệ" value={String(live.leadSlice.current.length)} valueTone="sky" onClick={() => goModule('marketing_crm_leads')} />
              </div>
              <OdooRankingTable
                title="Hoạt động Liên lạc gần nhất (Discuss)"
                headers={['Người gửi · Nội dung', 'Vai trò', 'Thời gian']}
                onHeaderAction={() => goModule('discuss')}
                rows={msgs.slice(0, 10).map((m) => ({
                  name: `${m.senderName}: ${m.content}`,
                  col2: m.senderRole,
                  col3: (m.createdAt || '').slice(0, 10),
                  barValue: 70,
                  onClick: () => goModule('discuss'),
                }))}
              />
            </div>
          );
        }

        // Projects & Timesheets
        const tsList = live.tsSlice.current;
        const totalH = live.billableHours + live.nonBillableHours;
        const billPct = totalH > 0 ? Math.round((live.billableHours / totalH) * 100) : 0;
        const projMap = new Map<string, number>();
        const empHoursMap = new Map<string, number>();
        tsList.forEach((t) => {
          projMap.set(t.projectName, (projMap.get(t.projectName) || 0) + (t.hours || 0));
          empHoursMap.set(t.employeeName, (empHoursMap.get(t.employeeName) || 0) + (t.hours || 0));
        });

        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <OdooKpiCard label="Tỷ lệ Billable %" value={`${billPct}%`} valueTone="emerald" onClick={() => goModule('timesheet_budget')} />
              <OdooKpiCard label="Giờ Billable" value={`${live.billableHours.toFixed(1)}h`} valueTone="emerald" onClick={() => goModule('timesheet_budget')} />
              <OdooKpiCard label="Giờ Nội bộ" value={`${live.nonBillableHours.toFixed(1)}h`} valueTone="slate" onClick={() => goModule('timesheet_budget')} />
              <OdooKpiCard label="Tổng Số giờ (Total)" value={`${totalH.toFixed(1)}h`} deltaText={`${tsList.length} bản ghi công`} valueTone="slate" onClick={() => goModule('timesheet_budget')} />
            </div>

            <OdooAreaChart
              title="Số giờ Chấm công thực tế theo Ngày"
              series1Name="Giờ công"
              valueFormatter={(v) => `${v.toFixed(1)}h`}
              onHeaderAction={() => goModule('timesheet_budget')}
              data={buildTimeSeries(tsList, (t) => t.date, (t) => t.hours || 0)}
            />

            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              <OdooRankingTable
                title="Top Dự án theo Số giờ"
                headers={['Dự án', 'Tỷ trọng', 'Tổng giờ']}
                onHeaderAction={() => goModule('timesheet_budget')}
                rows={Array.from(projMap.entries())
                  .sort((a, b) => b[1] - a[1])
                  .map(([name, h]) => ({
                    name,
                    col2: totalH > 0 ? `${Math.round((h / totalH) * 100)}%` : '0%',
                    col3: `${h.toFixed(1)}h`,
                    barValue: h,
                    onClick: () => goModule('timesheet_budget'),
                  }))}
              />
              <OdooRankingTable
                title="Top Nhân sự theo Số giờ (Click xem Hồ sơ 360°)"
                headers={['Nhân sự', 'Tỷ trọng', 'Tổng giờ']}
                onHeaderAction={() => goModule('hrm_suite')}
                rows={Array.from(empHoursMap.entries())
                  .sort((a, b) => b[1] - a[1])
                  .map(([name, h]) => ({
                    name,
                    col2: totalH > 0 ? `${Math.round((h / totalH) * 100)}%` : '0%',
                    col3: `${h.toFixed(1)}h`,
                    barValue: h,
                    onClick: () => openEmployeeProfileModal({ name }),
                  }))}
              />
            </div>
          </div>
        );
      }

      // ===================== 7. MARKETING =====================
      case 'mkt_events': {
        const events = state.events || [];
        const totalAttendees = events.reduce((s, e) => s + (e.attendees?.length || 0), 0);
        const totalEvRev = events.reduce(
          (s, e) => s + (e.attendees?.length || 0) * (e.ticketPriceVnd || 0),
          0
        );
        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <OdooKpiCard label="Tổng Sự kiện / Workshop" value={String(events.length)} valueTone="slate" onClick={() => goModule('events_surveys')} />
              <OdooKpiCard label="Doanh thu Vé Sự kiện" value={fmtM(totalEvRev)} valueTone="emerald" onClick={() => goModule('events_surveys')} />
              <OdooKpiCard label="Tổng Người tham dự" value={String(totalAttendees)} valueTone="sky" onClick={() => goModule('events_surveys')} />
            </div>
            <OdooBarChart
              title="Sức chứa vs Khách đăng ký theo Sự kiện"
              seriesNames={['Sức chứa', 'Đã đăng ký']}
              onHeaderAction={() => goModule('events_surveys')}
              data={events.map((e) => ({
                label: e.title,
                value: e.capacity || 0,
                value2: e.attendees?.length || 0,
                onClick: () => goModule('events_surveys'),
              }))}
            />
          </div>
        );
      }

      case 'mkt_email': {
        const camps = live.campaignSlice.current;
        const budget = camps.reduce((s, c) => s + (c.budgetVnd || 0), 0);
        const spent = camps.reduce((s, c) => s + (c.spentVnd || 0), 0);
        const rev = camps.reduce((s, c) => s + (c.revenueAttributedVnd || 0), 0);
        const leadsCount = camps.reduce((s, c) => s + (c.leadsCount || 0), 0);
        const roas = spent > 0 ? (rev / spent).toFixed(2) : '0.00';

        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <OdooKpiCard label="Chiến dịch Marketing" value={String(camps.length)} valueTone="slate" onClick={() => goModule('marketing_campaigns')} />
              <OdooKpiCard label="Ngân sách / Đã chi" value={fmtM(spent)} subValue={`NS: ${fmtM(budget)}`} valueTone="amber" onClick={() => goModule('marketing_campaigns')} />
              <OdooKpiCard label="Doanh thu Quy đổi" value={fmtM(rev)} valueTone="emerald" onClick={() => goModule('marketing_campaigns')} />
              <OdooKpiCard label="Leads Mang về" value={String(leadsCount)} valueTone="sky" onClick={() => goModule('marketing_crm_leads')} />
              <OdooKpiCard label="Hiệu quả ROAS" value={`${roas}x`} valueTone="emerald" onClick={() => goModule('marketing_campaigns')} />
            </div>
            <OdooRankingTable
              title="Hiệu quả Chiến dịch Marketing (Click mở Marketing Campaigns)"
              headers={['Mã CD · Tên chiến dịch', 'Leads / Chi tiêu', 'Doanh thu']}
              onHeaderAction={() => goModule('marketing_campaigns')}
              rows={camps.map((c) => ({
                docCode: c.code,
                name: c.name,
                col2: `${c.leadsCount} leads · ${fmtM(c.spentVnd)}`,
                col3: fmtFullVnd(c.revenueAttributedVnd),
                barValue: c.revenueAttributedVnd,
                onClick: () => goModule('marketing_campaigns'),
              }))}
            />
          </div>
        );
      }

      // ===================== 8. TRANG WEB =====================
      case 'web_livechat':
      case 'web_livechat_ongoing': {
        const channels = state.discussChannels || [];
        const msgs = live.msgSlice.current;
        const senderMap = new Map<string, number>();
        msgs.forEach((m) => senderMap.set(m.senderName, (senderMap.get(m.senderName) || 0) + 1));

        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <OdooKpiCard label="Phòng Thảo luận / Chat" value={String(channels.length)} valueTone="sky" onClick={() => goModule('discuss')} />
              <OdooKpiCard label="Tổng Tin nhắn trong kỳ" value={String(msgs.length)} valueTone="emerald" onClick={() => goModule('discuss')} />
              <OdooKpiCard label="Thành viên tham gia" value={String(senderMap.size)} valueTone="slate" onClick={() => goModule('discuss')} />
            </div>
            <OdooRankingTable
              title="Top Nhân sự Phản hồi Chat (Click mở Thảo luận)"
              headers={['Nhân sự', 'Tỷ trọng', 'Số tin nhắn']}
              onHeaderAction={() => goModule('discuss')}
              rows={Array.from(senderMap.entries())
                .sort((a, b) => b[1] - a[1])
                .map(([name, count]) => ({
                  name,
                  col2: msgs.length > 0 ? `${Math.round((count / msgs.length) * 100)}%` : '0%',
                  col3: String(count),
                  barValue: count,
                  onClick: () => goModule('discuss'),
                }))}
            />
          </div>
        );
      }

      case 'web_ecommerce': {
        const deliveries = live.deliverySlice.current;
        const webSos = live.soSlice.current.filter(
          (o) => o.channel === 'retail_store' || o.code.startsWith('WEB') || (o.note || '').toLowerCase().includes('web')
        );
        const delivGross = deliveries.reduce((s, d) => s + (d.grossTotalVnd || 0), 0);
        const delivNet = deliveries.reduce((s, d) => s + (d.netPayoutVnd || 0), 0);
        const webSoRev = webSos.reduce((s, o) => s + (o.totalVnd || 0), 0);
        const combinedEcomRev = delivGross + webSoRev;

        const chMap = new Map<string, number>();
        deliveries.forEach((d) => chMap.set(d.channel, (chMap.get(d.channel) || 0) + (d.grossTotalVnd || 0)));
        if (webSoRev > 0) chMap.set('Website Roarcoffee.vn (SO)', (chMap.get('Website Roarcoffee.vn (SO)') || 0) + webSoRev);

        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <OdooKpiCard label="Đơn Web & Sàn Omnichannel" value={String(deliveries.length + webSos.length)} valueTone="slate" onClick={() => goModule('roastery_pro_ops')} />
              <OdooKpiCard label="Tổng Doanh thu TMĐT" value={fmtM(combinedEcomRev)} valueTone="emerald" onClick={() => goModule('roastery_pro_ops')} />
              <OdooKpiCard label="Thực nhận sau phí Sàn" value={fmtM(delivNet + webSoRev)} valueTone="sky" onClick={() => goModule('omnichannel_tax')} />
              <OdooKpiCard label="Phí chiết khấu Sàn" value={fmtM(delivGross - delivNet)} valueTone="amber" onClick={() => goModule('omnichannel_tax')} />
            </div>

            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              <OdooTreemap
                title="Doanh thu theo Kênh TMĐT / Giao đồ uống"
                onHeaderAction={() => goModule('omnichannel_tax')}
                items={Array.from(chMap.entries()).map(([label, value]) => ({
                  label,
                  value,
                  formatted: fmtM(value),
                  onClick: () => goModule('omnichannel_tax'),
                }))}
              />
              <OdooRankingTable
                title="Đơn hàng Web / Sàn gần nhất (Click mở Chi tiết)"
                headers={['Mã Đơn · Khách hàng', 'Kênh', 'Giá trị']}
                onHeaderAction={() => goModule('roastery_pro_ops')}
                rows={[
                  ...webSos.slice(0, 5).map((o) => ({
                    docCode: o.code,
                    name: o.customerName,
                    col2: 'Website SO',
                    col3: fmtFullVnd(o.totalVnd),
                    barValue: o.totalVnd,
                    onClick: () => openDoc({ type: 'so', id: o.id }, 'sales_fmcg'),
                  })),
                  ...deliveries.slice(0, 5).map((d) => ({
                    docCode: d.code,
                    name: d.customerName,
                    col2: d.channel,
                    col3: fmtFullVnd(d.grossTotalVnd),
                    barValue: d.grossTotalVnd,
                    onClick: () => goModule('omnichannel_tax'),
                  })),
                ]}
              />
            </div>
          </div>
        );
      }

      // ===================== 9. NHÂN SỰ =====================
      case 'hr_payroll': {
        const avgEmployer = live.headcount > 0 ? Math.round(live.monthlyEmployerCost / live.headcount) : 0;
        const avgNet = live.headcount > 0 ? Math.round(live.monthlyNetPaid / live.headcount) : 0;
        const payrollJournals = live.journalSlice.current.filter((j) => j.source === 'payroll');

        // Salary by real department
        const deptSalMap = new Map<string, { count: number; total: number }>();
        const empList =
          live.activeContracts.length > 0
            ? live.activeContracts.map((c) => ({ dept: c.department, sal: c.baseSalaryVnd || 0 }))
            : live.activeProfiles.map((p) => ({ dept: p.departmentName, sal: p.baseSalaryVnd || 0 }));
        empList.forEach((e) => {
          const cur = deptSalMap.get(e.dept || 'Khác') || { count: 0, total: 0 };
          cur.count += 1;
          cur.total += e.sal;
          deptSalMap.set(e.dept || 'Khác', cur);
        });

        const deptBars: BarDatum[] = Array.from(deptSalMap.entries()).map(([label, v]) => ({
          label,
          value: Math.round(v.total / Math.max(1, v.count)),
          value2: Math.round((v.total / Math.max(1, v.count)) * 0.855),
          onClick: () => goModule('hrm_suite'),
        }));

        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <OdooKpiCard label="CP Lương DN / tháng" value={fmtM(live.monthlyEmployerCost)} valueTone="emerald" onClick={() => goModule('hrm_suite')} />
              <OdooKpiCard label="Tổng Thực lĩnh (Net)" value={fmtM(live.monthlyNetPaid)} valueTone="emerald" onClick={() => goModule('hrm_suite')} />
              <OdooKpiCard label="Nhân sự Hoạt động (FTE)" value={String(live.headcount)} valueTone="slate" onClick={() => goModule('hrm_suite')} />
              <OdooKpiCard label="CP Lương TB / NV" value={fmtM(avgEmployer)} valueTone="slate" onClick={() => goModule('hrm_suite')} />
              <OdooKpiCard label="Thực lĩnh TB / NV" value={fmtM(avgNet)} valueTone="slate" onClick={() => goModule('hrm_suite')} />
            </div>

            <OdooBarChart
              title="Phân tích Mức lương Trung bình theo Phòng ban (Gross vs Net)"
              seriesNames={['Lương cơ bản TB', 'Thực lĩnh Net TB']}
              valueFormatter={fmtM}
              onHeaderAction={() => goModule('hrm_suite')}
              headerActionLabel="Mở Bảng lương HRM"
              data={deptBars}
            />

            <OdooRankingTable
              title="Bút toán Hạch toán Bảng lương đã ghi Sổ cái (Click mở Bút toán GL)"
              headers={['Mã Bút toán · Kỳ lương', 'Ngày ghi sổ', 'Tổng chi phí']}
              onHeaderAction={() => goModule('hrm_suite')}
              rows={payrollJournals.map((je) => ({
                docCode: je.code,
                name: je.description,
                col2: je.date,
                col3: fmtFullVnd(je.totalVnd),
                barValue: je.totalVnd,
                onClick: () => openDoc({ type: 'journal', id: je.id }, 'accounting_gl'),
              }))}
            />
          </div>
        );
      }

      case 'hr_employee': {
        const profiles = live.profiles;
        const contracts = live.contracts;
        const appraisals = state.appraisals || [];
        const pendingLeaves = (state.leaveRequests || []).filter((l) => l.status === 'pending').length;

        const deptCountMap = new Map<string, number>();
        if (contracts.length > 0) {
          contracts.forEach((c) => deptCountMap.set(c.department, (deptCountMap.get(c.department) || 0) + 1));
        } else {
          profiles.forEach((p) => deptCountMap.set(p.departmentName, (deptCountMap.get(p.departmentName) || 0) + 1));
        }

        const totalRecords = contracts.length > 0 ? contracts.length : profiles.length;
        const endedRecords =
          contracts.length > 0
            ? contracts.filter((c) => c.status === 'ended').length
            : profiles.filter((p) => p.employmentStatus === 'resigned').length;
        const turnoverPct = totalRecords > 0 ? ((endedRecords / totalRecords) * 100).toFixed(1) : '0.0';

        // Real Age & Gender Pyramid from state.employeeProfiles
        const ageBuckets = [
          { label: 'Trên 45 tuổi', min: 45, max: 120, male: 0, female: 0 },
          { label: '35 — 44 tuổi', min: 35, max: 44, male: 0, female: 0 },
          { label: '28 — 34 tuổi', min: 28, max: 34, male: 0, female: 0 },
          { label: '22 — 27 tuổi', min: 22, max: 27, male: 0, female: 0 },
          { label: 'Dưới 22 tuổi', min: 0, max: 21, male: 0, female: 0 },
        ];
        const curYear = new Date().getFullYear();
        profiles.forEach((p) => {
          const y = parseInt((p.dateOfBirth || '').slice(0, 4), 10);
          const age = !Number.isNaN(y) && y > 1940 ? curYear - y : 29;
          const bucket = ageBuckets.find((b) => age >= b.min && age <= b.max) || ageBuckets[2];
          if (p.gender === 'female') bucket.female += 1;
          else bucket.male += 1;
        });

        const apprHigh = appraisals.filter((a) => a.overallScore >= 90).length;
        const apprGood = appraisals.filter((a) => a.overallScore >= 80 && a.overallScore < 90).length;
        const apprMid = appraisals.filter((a) => a.overallScore < 80).length;

        const empRows: RankingRow[] =
          contracts.length > 0
            ? contracts.slice(0, 10).map((c) => ({
                docCode: c.employeeCode,
                name: `${c.fullName} — ${c.title}`,
                col2: c.department,
                col3: fmtFullVnd(c.baseSalaryVnd),
                barValue: c.baseSalaryVnd,
                onClick: () => openEmployeeProfileModal({ employeeCode: c.employeeCode, name: c.fullName }),
              }))
            : profiles.slice(0, 10).map((p) => ({
                docCode: p.employeeCode,
                name: `${p.fullName} — ${p.jobTitle}`,
                col2: p.departmentName,
                col3: fmtFullVnd(p.baseSalaryVnd),
                barValue: p.baseSalaryVnd,
                onClick: () => openEmployeeProfileModal({ employeeCode: p.employeeCode, name: p.fullName }),
              }));

        return (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <OdooKpiCard label="Tổng Nhân sự Hoạt động" value={String(live.headcount)} deltaText={`${deptCountMap.size} phòng ban`} valueTone="emerald" onClick={() => goModule('hrm_suite')} />
              <OdooKpiCard label="Đơn Nghỉ phép chờ duyệt" value={String(pendingLeaves)} valueTone={pendingLeaves > 0 ? 'amber' : 'emerald'} onClick={() => goModule('hrm_suite')} />
              <OdooKpiCard label="Phiếu Đánh giá KPI" value={String(appraisals.length)} valueTone="sky" onClick={() => goModule('hrm_suite')} />
              <OdooKpiCard label="Tỷ lệ Nghỉ việc (Turnover)" value={`${turnoverPct}%`} deltaText={`${endedRecords}/${totalRecords} hồ sơ`} valueTone="slate" onClick={() => goModule('hrm_suite')} />
            </div>

            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              <OdooPyramidChart
                title="Tháp Nhân sự Thực tế (theo Ngày sinh & Giới tính Hồ sơ)"
                leftLabel="Nam"
                rightLabel="Nữ"
                onHeaderAction={() => goModule('hrm_suite')}
                rows={ageBuckets.map((b) => ({ label: b.label, leftVal: b.male, rightVal: b.female }))}
              />
              <OdooDonutChart
                title="Xếp loại Đánh giá KPI Thực tế (Appraisal Rating)"
                donut={false}
                onHeaderAction={() => goModule('hrm_suite')}
                slices={[
                  { label: 'Xuất sắc (≥90đ)', value: apprHigh },
                  { label: 'Tốt (80-89đ)', value: apprGood },
                  { label: 'Khá / Cần cải thiện (<80đ)', value: apprMid },
                ]}
              />
            </div>

            <OdooRankingTable
              title="Danh bạ Nhân sự Thực tế (Click mở Hồ sơ 360° Nhân viên)"
              headers={['Mã NV · Họ tên & Chức danh', 'Phòng ban', 'Lương cơ bản']}
              onHeaderAction={() => goModule('hrm_suite')}
              rows={empRows}
            />
          </div>
        );
      }

      default:
        return null;
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#F8F9FA] dark:border-slate-800 dark:bg-slate-950">
      {/* Odoo Top Sub-Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] font-bold tracking-wide text-slate-400 uppercase">
            {activeMeta.groupTitle}
          </span>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300 shrink-0" />
          <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
            {activeMeta.label}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Chọn báo cáo Odoo"
            value={activeId}
            onChange={(e) => setActiveId(e.target.value as OdooDashboardId)}
            className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-medium text-slate-800 lg:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {ODOO_SIDEBAR_GROUPS.map((g) => (
              <optgroup key={g.groupTitle} label={g.groupTitle}>
                {g.items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-950">
            <Calendar className="ml-1.5 h-3.5 w-3.5 text-slate-400 hidden sm:block" />
            {(
              [
                { id: '30d', label: '30 ngày' },
                { id: '90d', label: 'Quý này' },
                { id: 'year', label: 'Năm nay' },
                { id: 'all', label: 'Tất cả' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  period === p.id
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {onRefreshState && (
            <button
              type="button"
              onClick={onRefreshState}
              title="Đồng bộ số liệu realtime ngay"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          )}

          {onNavigateModule && (
            <button
              type="button"
              onClick={() => goModule(activeMeta.sourceModule)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <span>Mở phân hệ nguồn</span>
              <ExternalLink className="h-3 w-3" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setCustomMode((v) => !v)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              customMode
                ? 'border-[#00552B] bg-[#00552B] text-white dark:border-emerald-500 dark:bg-emerald-600'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>{customMode ? 'Về 31 Báo cáo Chuẩn' : 'BI Tuỳ biến CEO'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportActiveDashboardExcel}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#00552B] px-3 text-xs font-semibold text-white hover:bg-[#004422] whitespace-nowrap cursor-pointer dark:bg-emerald-600"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Xuất Excel</span>
          </button>
        </div>
      </div>

      {/* Live Multi-Dimensional Cross-Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-4 py-2 text-xs dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <Filter className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            Lọc chéo đa chiều:
          </span>

          <select
            aria-label="Lọc theo Kho / Chi nhánh"
            value={crossWarehouse}
            onChange={(e) => setCrossWarehouse(e.target.value)}
            className="h-7 rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="all">Tất cả Kho / Chi nhánh</option>
            {crossFilterOptions.warehouses.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc theo Kênh bán"
            value={crossChannel}
            onChange={(e) => setCrossChannel(e.target.value)}
            className="h-7 rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="all">Tất cả Kênh bán</option>
            <option value="distributor_gt">Đại lý / NPP GT</option>
            <option value="supermarket_mt">Siêu thị / Chuỗi MT</option>
            <option value="retail_store">Bán lẻ &amp; Website</option>
            <option value="fnb_b2b">HoReCa / F&amp;B B2B</option>
          </select>

          <select
            aria-label="Lọc theo Nhân viên"
            value={crossSalesRep}
            onChange={(e) => setCrossSalesRep(e.target.value)}
            className="h-7 rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="all">Tất cả Nhân viên</option>
            {crossFilterOptions.salesReps.map((rep) => (
              <option key={rep} value={rep}>
                {rep}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={crossQuery}
            onChange={(e) => setCrossQuery(e.target.value)}
            placeholder="Lọc nhanh KH / SKU / Mã CT..."
            className="h-7 w-44 rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] text-slate-800 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />

          {hasCrossFilters && (
            <button
              type="button"
              onClick={resetCrossFilters}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Xóa lọc chéo</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 font-semibold text-slate-500 dark:text-slate-400">
            <Link2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            Nguồn:
          </span>
          {activeMeta.relatedModules.map((rm) => (
            <button
              key={rm.id}
              type="button"
              onClick={() => goModule(rm.id)}
              className="inline-flex items-center gap-0.5 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:border-sky-400 hover:text-sky-700 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:text-sky-300"
            >
              <span>{rm.label}</span>
              <ArrowUpRight className="h-2.5 w-2.5" />
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: Odoo Left Categorized Sidebar + BI Canvas */}
      <div className="flex min-h-[70vh]">
        <aside className="hidden lg:flex w-[216px] shrink-0 flex-col border-r border-slate-200 bg-white py-3 px-2.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={sidebarSearch}
              onChange={(e) => setSidebarSearch(e.target.value)}
              placeholder="Tìm báo cáo..."
              className="h-7 w-full rounded-md border border-slate-200 bg-slate-50 pl-7 pr-2 text-[11px] text-slate-800 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <nav className="flex-1 space-y-3.5 overflow-y-auto pr-0.5">
            {filteredGroups.map((group) => (
              <div key={group.groupTitle}>
                <div className="px-2 pb-1 text-[10px] font-extrabold tracking-wider text-slate-800 dark:text-slate-300 uppercase">
                  {group.groupTitle}
                </div>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const isActive = !customMode && item.id === activeId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setCustomMode(false);
                          setActiveId(item.id);
                        }}
                        className={`w-full rounded-md px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer truncate ${
                          isActive
                            ? 'bg-sky-50 font-semibold text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                            : 'font-normal text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </aside>

        <main className="flex-1 min-w-0 p-3.5 sm:p-5 overflow-x-hidden">
          {customMode ? renderCustomBiWorkspace() : renderDashboardContent()}
        </main>
      </div>
    </div>
  );
};
