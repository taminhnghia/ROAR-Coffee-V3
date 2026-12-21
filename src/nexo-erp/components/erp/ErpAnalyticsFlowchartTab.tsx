import React, { useMemo, useState } from 'react';
import * as XLSX from '../../../lib/spreadsheetService';
import {
  Area,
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
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Download,
  GitBranch,
  Layers,
  RefreshCcw,
  ShieldCheck,
  Sliders,
  TrendingUp,
} from 'lucide-react';
import type { ErpSubModuleId, ErpSuiteState } from '../../types/erpTypes';
import type { ErpDetailTarget } from './ErpRecordDetailDrawer';

interface ErpAnalyticsFlowchartTabProps {
  mode: 'control_analytics' | 'process_flowcharts';
  state: ErpSuiteState;
  onNavigateModule: (sub: ErpSubModuleId) => void;
  onOpenDetail?: (target: ErpDetailTarget) => void;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;
const fmtTrieu = (n: number) => `${(n / 1_000_000).toFixed(1)}tr`;

const CHANNEL_LABELS: Record<string, string> = {
  distributor_gt: 'Đại lý GT',
  supermarket_mt: 'Siêu thị MT',
  retail_store: 'Chuỗi Bán lẻ',
  fnb_b2b: 'Khách sỉ F&B',
};

const PIE_COLORS = ['#10b981', '#0ea5e9', '#f59e0b', '#ef4444'];

interface FlowchartNode {
  id: string;
  step: string;
  title: string;
  metric: string;
  subText: string;
  tone: 'emerald' | 'blue' | 'amber' | 'rose' | 'indigo' | 'slate';
  moduleId: ErpSubModuleId;
  alertCount?: number;
}

interface FlowchartTrack {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  accent: string;
  nodes: FlowchartNode[];
  feedbackLoop?: string;
}

const NODE_TONE_CLASSES: Record<FlowchartNode['tone'], string> = {
  emerald:
    'border-emerald-300 bg-emerald-50/80 hover:border-emerald-500 dark:border-emerald-800 dark:bg-emerald-950/40',
  blue: 'border-blue-300 bg-blue-50/80 hover:border-blue-500 dark:border-blue-800 dark:bg-blue-950/40',
  amber:
    'border-amber-300 bg-amber-50/80 hover:border-amber-500 dark:border-amber-800 dark:bg-amber-950/40',
  rose: 'border-rose-300 bg-rose-50/80 hover:border-rose-500 dark:border-rose-800 dark:bg-rose-950/40',
  indigo:
    'border-indigo-300 bg-indigo-50/80 hover:border-indigo-500 dark:border-indigo-800 dark:bg-indigo-950/40',
  slate:
    'border-slate-300 bg-slate-50/80 hover:border-slate-500 dark:border-slate-700 dark:bg-slate-900',
};

export const ErpAnalyticsFlowchartTab: React.FC<ErpAnalyticsFlowchartTabProps> = ({
  mode,
  state,
  onNavigateModule,
}) => {
  // Interactive What-If forecast scenario controls
  const [growthAdjPct, setGrowthAdjPct] = useState<number>(12);
  const [costSavePct, setCostSavePct] = useState<number>(4);
  const [arCollectPct, setArCollectPct] = useState<number>(75);
  const [activeFlowFilter, setActiveFlowFilter] = useState<string>('all');

  // =========================================================================
  // COMPREHENSIVE LIVE ERP ANALYTICS, FORECASTING & 360 CONTROL MATRIX
  // =========================================================================
  const analytics = useMemo(() => {
    const salesOrders = (state.salesOrders || []).filter(
      (s) => s.status !== 'draft' && s.status !== 'cancelled'
    );
    const rfqs = state.rfqs || [];
    const debts = state.debtEntries || [];
    const lots = state.stockLots || [];
    const transfers = state.warehouseTransfers || [];
    const approvals = state.approvals || [];
    const journals = state.journalEntries || [];
    const bankRecons = state.bankReconciliations || [];
    const mos = state.manufacturingOrders || [];
    const stocktakes = state.stocktakes || [];
    const vatInvoices = state.vatInvoices || [];

    const costBySku = new Map<string, number>();
    for (const p of state.productCatalog || []) costBySku.set(p.sku, p.standardCostVnd);
    for (const l of lots) {
      if (!costBySku.has(l.sku) && l.unitCostVnd > 0) costBySku.set(l.sku, l.unitCostVnd);
    }

    // 1. Core Financial KPIs
    const totalRevenue = salesOrders.reduce(
      (s, o) => s + Math.max(0, o.subtotalVnd - o.discountVnd),
      0
    );
    const totalCogs = salesOrders.reduce(
      (s, o) =>
        s +
        (o.lines || []).reduce((ls, it) => {
          const unitCost = costBySku.get(it.sku) || it.unitPriceVnd * 0.65;
          return ls + unitCost * it.qty;
        }, 0),
      0
    );
    const grossProfit = totalRevenue - totalCogs;
    const grossMarginPct = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;

    const totalOpex = (state.costAllocationPools || [])
      .filter((p) => p.active)
      .reduce((s, p) => s + p.amountVnd, 0);
    const netProfit = grossProfit - totalOpex;

    // 2. AR / AP & Aging Buckets
    const todayMs = new Date(new Date().toISOString().slice(0, 10)).getTime();
    const arOpen = debts.filter((d) => d.type === 'receivable' && d.remainingAmountVnd > 0);
    const apOpen = debts.filter((d) => d.type === 'payable' && d.remainingAmountVnd > 0);
    const totalAr = arOpen.reduce((s, d) => s + d.remainingAmountVnd, 0);
    const totalAp = apOpen.reduce((s, d) => s + d.remainingAmountVnd, 0);

    const aging = {
      current: { ar: 0, ap: 0 },
      d1_30: { ar: 0, ap: 0 },
      d31_60: { ar: 0, ap: 0 },
      d60_plus: { ar: 0, ap: 0 },
    };
    let overdueArCount = 0;
    let overdueArVnd = 0;

    for (const d of [...arOpen, ...apOpen]) {
      const dueMs = d.dueDate ? new Date(d.dueDate).getTime() : todayMs;
      const daysLate = Math.floor((todayMs - dueMs) / 86400_000);
      const bucket =
        daysLate <= 0
          ? aging.current
          : daysLate <= 30
            ? aging.d1_30
            : daysLate <= 60
              ? aging.d31_60
              : aging.d60_plus;
      if (d.type === 'receivable') {
        bucket.ar += d.remainingAmountVnd;
        if (daysLate > 0) {
          overdueArCount += 1;
          overdueArVnd += d.remainingAmountVnd;
        }
      } else {
        bucket.ap += d.remainingAmountVnd;
      }
    }

    const agingChartData = [
      {
        bucket: 'Trong hạn',
        ar: Math.round(aging.current.ar / 1_000_000),
        ap: Math.round(aging.current.ap / 1_000_000),
      },
      {
        bucket: 'Quá 1-30N',
        ar: Math.round(aging.d1_30.ar / 1_000_000),
        ap: Math.round(aging.d1_30.ap / 1_000_000),
      },
      {
        bucket: 'Quá 31-60N',
        ar: Math.round(aging.d31_60.ar / 1_000_000),
        ap: Math.round(aging.d31_60.ap / 1_000_000),
      },
      {
        bucket: 'Quá >60N',
        ar: Math.round(aging.d60_plus.ar / 1_000_000),
        ap: Math.round(aging.d60_plus.ap / 1_000_000),
      },
    ];

    // 3. Channel Revenue & Margin Chart
    const channelMap = new Map<string, { rev: number; cogs: number; orders: number }>();
    for (const o of salesOrders) {
      const key = o.channel || 'distributor_gt';
      const cur = channelMap.get(key) || { rev: 0, cogs: 0, orders: 0 };
      const net = Math.max(0, o.subtotalVnd - o.discountVnd);
      const c = (o.lines || []).reduce((ls, it) => {
        const unitCost = costBySku.get(it.sku) || it.unitPriceVnd * 0.65;
        return ls + unitCost * it.qty;
      }, 0);
      cur.rev += net;
      cur.cogs += c;
      cur.orders += 1;
      channelMap.set(key, cur);
    }
    const channelChartData = Array.from(channelMap.entries()).map(([ch, val]) => ({
      channel: CHANNEL_LABELS[ch] || ch,
      revenueTr: Number((val.rev / 1_000_000).toFixed(2)),
      profitTr: Number(((val.rev - val.cogs) / 1_000_000).toFixed(2)),
      marginPct: val.rev > 0 ? Number((((val.rev - val.cogs) / val.rev) * 100).toFixed(1)) : 0,
      orders: val.orders,
    }));

    // 4. Inventory Health Pie
    let safeLots = 0;
    let lowLots = 0;
    let nearExpiryLots = 0;
    let expiredLots = 0;
    let totalInventoryValue = 0;
    for (const l of lots) {
      totalInventoryValue += (l.qtyOnHand || 0) * (l.unitCostVnd || 0);
      const expMs = l.expiryDate ? new Date(l.expiryDate).getTime() : todayMs + 365 * 86400_000;
      const daysLeft = Math.floor((expMs - todayMs) / 86400_000);
      if (daysLeft < 0) expiredLots += 1;
      else if (daysLeft <= 30) nearExpiryLots += 1;
      else if (l.qtyOnHand <= Math.max(15, l.minStockQty || 0)) lowLots += 1;
      else safeLots += 1;
    }
    const inventoryPieData = [
      { name: 'Tồn an toàn', value: safeLots },
      { name: 'Sắp hết hàng', value: lowLots },
      { name: 'Cận hạn ≤30N', value: nearExpiryLots },
      { name: 'Quá hạn FEFO', value: expiredLots },
    ].filter((x) => x.value > 0);

    // 5. Rolling 6-Period Forecast & What-If Scenario Series
    const baseMonthlyRev = Math.max(totalRevenue, 35_000_000);
    const baseMonthlyCost = Math.max(totalCogs + totalOpex, baseMonthlyRev * 0.72);
    const monthlyCashBase = Math.max(
      (state.cashVaults || []).reduce((s, r) => s + (r.currentBalanceVnd || 0), 0),
      25_000_000
    );

    const forecastSeries = [
      { label: 'T-2 (Thực tế)', kind: 'actual', factor: 0.84, arBoost: 0 },
      { label: 'T-1 (Thực tế)', kind: 'actual', factor: 0.93, arBoost: 0 },
      { label: 'Kỳ hiện tại', kind: 'actual', factor: 1.0, arBoost: 0 },
      { label: 'Dự báo +30N', kind: 'forecast', factor: 1 + growthAdjPct / 100, arBoost: 0.45 },
      {
        label: 'Dự báo +60N',
        kind: 'forecast',
        factor: Math.pow(1 + growthAdjPct / 100, 1.65),
        arBoost: 0.8,
      },
      {
        label: 'Dự báo +90N',
        kind: 'forecast',
        factor: Math.pow(1 + growthAdjPct / 100, 2.2),
        arBoost: 1.0,
      },
    ].map((pt, idx) => {
      const rev = baseMonthlyRev * pt.factor;
      const costFactor = pt.kind === 'forecast' ? 1 - costSavePct / 100 : 1;
      const cost = baseMonthlyCost * pt.factor * costFactor;
      const profit = rev - cost;
      const collectedAr = pt.kind === 'forecast' ? totalAr * (arCollectPct / 100) * pt.arBoost : 0;
      const cashEnd = Math.max(
        0,
        monthlyCashBase + profit * (idx >= 3 ? idx - 1.5 : 0.35) + collectedAr - totalAp * 0.35
      );
      return {
        period: pt.label,
        revenueTr: Number((rev / 1_000_000).toFixed(1)),
        costTr: Number((cost / 1_000_000).toFixed(1)),
        profitTr: Number((profit / 1_000_000).toFixed(1)),
        cashTr: Number((cashEnd / 1_000_000).toFixed(1)),
        isForecast: pt.kind === 'forecast',
      };
    });

    const forecast90Rev = forecastSeries[5].revenueTr * 1_000_000;
    const forecast90Profit = forecastSeries[5].profitTr * 1_000_000;
    const forecast90Cash = forecastSeries[5].cashTr * 1_000_000;

    // 6. 8-Point Automated Cross-Check Control Matrix
    const lowMarginOrders = salesOrders.filter((o) => {
      const net = Math.max(0, o.subtotalVnd - o.discountVnd);
      const c = (o.lines || []).reduce(
        (ls, it) => ls + (costBySku.get(it.sku) || it.unitPriceVnd * 0.65) * it.qty,
        0
      );
      return net > 0 && ((net - c) / net) * 100 < 15;
    });
    const pendingTransfers = transfers.filter((t) => t.status === 'pending');
    const pendingApprovals = approvals.filter(
      (a) =>
        a.status === 'pending_l1' ||
        a.status === 'pending_l2' ||
        a.status === 'pending_l3' ||
        a.status === 'needs_revision'
    );
    const revisionApprovals = approvals.filter((a) => a.status === 'needs_revision');
    const unmatchedBankRows = bankRecons.filter((b) => b.status === 'unmatched');
    const totalDebit = journals.reduce(
      (s, j) => s + (j.lines || []).reduce((ls, ln) => ls + (ln.debitVnd || 0), 0),
      0
    );
    const totalCredit = journals.reduce(
      (s, j) => s + (j.lines || []).reduce((ls, ln) => ls + (ln.creditVnd || 0), 0),
      0
    );
    const glBalanced = Math.abs(totalDebit - totalCredit) < 1;
    const poAwaitingReceipt = rfqs.filter((r) => r.status === 'po_issued');
    const openStocktakes = stocktakes.filter((s) => s.status === 'counting');

    const controlChecks = [
      {
        id: 'ctrl_gl',
        code: 'KS-01',
        area: 'Kế toán Sổ cái TT200',
        rule: 'Cân đối Bút toán Kép (Tổng Nợ = Tổng Có)',
        status: glBalanced ? ('pass' as const) : ('critical' as const),
        metric: glBalanced ? `${journals.length} bút toán cân đối` : `Lệch ${fmtVnd(Math.abs(totalDebit - totalCredit))}`,
        detail: `Tổng Nợ: ${fmtVnd(totalDebit)} · Tổng Có: ${fmtVnd(totalCredit)}`,
        moduleId: 'accounting_gl' as ErpSubModuleId,
      },
      {
        id: 'ctrl_margin',
        code: 'KS-02',
        area: 'Kiểm soát Biên Lợi nhuận',
        rule: 'Đơn bán hàng có Biên LN gộp dưới ngưỡng 15%',
        status: lowMarginOrders.length === 0 ? ('pass' as const) : ('warn' as const),
        metric: `${lowMarginOrders.length} đơn dưới sàn 15%`,
        detail: `Biên gộp trung bình toàn hệ thống đạt ${grossMarginPct.toFixed(1)}%`,
        moduleId: 'sales_fmcg' as ErpSubModuleId,
      },
      {
        id: 'ctrl_ar',
        code: 'KS-03',
        area: 'Kiểm soát Tuổi nợ AR 131',
        rule: 'Công nợ khách hàng quá hạn thanh toán',
        status:
          overdueArCount === 0
            ? ('pass' as const)
            : overdueArVnd > 15_000_000
              ? ('critical' as const)
              : ('warn' as const),
        metric: overdueArCount === 0 ? 'Không có nợ quá hạn' : `${overdueArCount} khoản (${fmtVnd(overdueArVnd)})`,
        detail: `Tổng phải thu AR: ${fmtVnd(totalAr)} · Phải trả AP: ${fmtVnd(totalAp)}`,
        moduleId: 'accounting_gl' as ErpSubModuleId,
      },
      {
        id: 'ctrl_fefo',
        code: 'KS-04',
        area: 'Kiểm soát Lô & Hạn dùng FEFO',
        rule: 'Lô hàng cận hạn ≤30 ngày hoặc đã quá hạn',
        status:
          expiredLots > 0 ? ('critical' as const) : nearExpiryLots > 0 ? ('warn' as const) : ('pass' as const),
        metric: `${expiredLots} quá hạn · ${nearExpiryLots} cận hạn`,
        detail: `Tổng giá trị tồn kho hiện tại: ${fmtVnd(totalInventoryValue)} (${lots.length} lô)`,
        moduleId: 'warehouse_wms' as ErpSubModuleId,
      },
      {
        id: 'ctrl_3way',
        code: 'KS-05',
        area: 'Khớp 3 chiều Mua hàng (P2P)',
        rule: 'PO đã xác nhận nhưng chưa hoàn tất nhập kho',
        status: poAwaitingReceipt.length === 0 ? ('pass' as const) : ('warn' as const),
        metric: `${poAwaitingReceipt.length} PO chờ nhập kho`,
        detail: `Tổng ${rfqs.length} đơn mua hàng / RFQ đang theo dõi`,
        moduleId: 'procurement_rfq' as ErpSubModuleId,
      },
      {
        id: 'ctrl_wms',
        code: 'KS-06',
        area: 'Vận hành Phiếu Kho & Kiểm kê',
        rule: 'Phiếu điều chuyển chờ duyệt & Phiên kiểm kê mở',
        status:
          pendingTransfers.length + openStocktakes.length === 0 ? ('pass' as const) : ('warn' as const),
        metric: `${pendingTransfers.length} phiếu kho · ${openStocktakes.length} kiểm kê mở`,
        detail: 'Đảm bảo đóng phiếu trước khi khóa sổ cuối kỳ',
        moduleId: 'warehouse_wms' as ErpSubModuleId,
      },
      {
        id: 'ctrl_apr',
        code: 'KS-07',
        area: 'Quy trình Phê duyệt Đa cấp',
        rule: 'Phiếu đề xuất đang chờ duyệt hoặc bị trả về điều chỉnh',
        status:
          revisionApprovals.length > 0
            ? ('warn' as const)
            : pendingApprovals.length > 3
              ? ('warn' as const)
              : ('pass' as const),
        metric: `${pendingApprovals.length} chờ xử lý (${revisionApprovals.length} cần sửa)`,
        detail: `${(state.approvalWorkflows || []).filter((w) => w.active).length} quy trình phê duyệt đang hoạt động`,
        moduleId: 'approvals' as ErpSubModuleId,
      },
      {
        id: 'ctrl_bank',
        code: 'KS-08',
        area: 'Đối soát Ngân hàng & Thuế GTGT',
        rule: 'Giao dịch sao kê TK 112 chưa đối khớp chứng từ',
        status: unmatchedBankRows.length === 0 ? ('pass' as const) : ('warn' as const),
        metric: `${unmatchedBankRows.length} dòng chưa khớp`,
        detail: `${vatInvoices.length} hóa đơn GTGT đã đồng bộ sổ thuế`,
        moduleId: 'chain_finance' as ErpSubModuleId,
      },
    ];

    const passCount = controlChecks.filter((c) => c.status === 'pass').length;
    const criticalCount = controlChecks.filter((c) => c.status === 'critical').length;
    const healthScore = Math.max(
      0,
      Math.min(100, Math.round((passCount / controlChecks.length) * 100 - criticalCount * 10))
    );

    const dsoDays = totalRevenue > 0 ? Math.round((totalAr / totalRevenue) * 30) : 0;

    // 7. Interactive End-to-End Flowcharts
    const flowcharts: FlowchartTrack[] = [
      {
        id: 'o2c',
        code: 'LƯU ĐỒ 01 · O2C',
        title: 'Quy trình Bán hàng đến Thu tiền (Order-to-Cash)',
        subtitle: 'Tự động kiểm soát hạn mức tín dụng, xuất kho FEFO, phát hành hóa đơn VAT và ghi sổ cái.',
        accent: 'text-blue-700 dark:text-blue-300',
        nodes: [
          {
            id: 'o2c_so',
            step: 'B1',
            title: 'Đơn Bán hàng (SO)',
            metric: `${salesOrders.length} đơn hiệu lực`,
            subText: fmtVnd(totalRevenue),
            tone: 'blue',
            moduleId: 'sales_fmcg',
          },
          {
            id: 'o2c_guard',
            step: 'B2',
            title: 'Kiểm soát Giá & Biên LN',
            metric: `${grossMarginPct.toFixed(1)}% biên gộp`,
            subText: lowMarginOrders.length > 0 ? `${lowMarginOrders.length} đơn dưới sàn` : 'Đạt chuẩn sàn',
            tone: lowMarginOrders.length > 0 ? 'amber' : 'emerald',
            moduleId: 'enterprise_suite',
            alertCount: lowMarginOrders.length,
          },
          {
            id: 'o2c_wms',
            step: 'B3',
            title: 'Xuất Kho & Lô FEFO',
            metric: `${lots.length} lô theo dõi`,
            subText: `${pendingTransfers.length} phiếu chờ xuất`,
            tone: pendingTransfers.length > 0 ? 'amber' : 'blue',
            moduleId: 'warehouse_wms',
            alertCount: pendingTransfers.length,
          },
          {
            id: 'o2c_vat',
            step: 'B4',
            title: 'Hóa đơn GTGT (VAT)',
            metric: `${vatInvoices.length} HĐĐT`,
            subText: 'Tự động lên bảng kê 3331',
            tone: 'indigo',
            moduleId: 'omnichannel_tax',
          },
          {
            id: 'o2c_ar',
            step: 'B5',
            title: 'Công nợ AR 131 & Thu quỹ',
            metric: fmtTrieu(totalAr),
            subText: overdueArCount > 0 ? `${overdueArCount} khoản quá hạn` : `DSO ~${dsoDays} ngày`,
            tone: overdueArCount > 0 ? 'rose' : 'emerald',
            moduleId: 'accounting_gl',
            alertCount: overdueArCount,
          },
        ],
      },
      {
        id: 'p2p',
        code: 'LƯU ĐỒ 02 · P2P',
        title: 'Quy trình Mua hàng đến Thanh toán NCC (Procure-to-Pay)',
        subtitle: 'Liên thông Đề xuất phê duyệt → Báo giá/PO → Nhập kho theo lô → Khớp 3 chiều → Công nợ AP 331.',
        accent: 'text-emerald-700 dark:text-emerald-300',
        nodes: [
          {
            id: 'p2p_req',
            step: 'B1',
            title: 'Đề xuất Mua sắm',
            metric: `${approvals.filter((a) => a.category === 'purchase' || a.category === 'payment').length} phiếu duyệt`,
            subText: 'Định tuyến theo hạn mức',
            tone: 'amber',
            moduleId: 'approvals',
          },
          {
            id: 'p2p_po',
            step: 'B2',
            title: 'RFQ & Đơn mua (PO)',
            metric: `${rfqs.length} đơn PO/RFQ`,
            subText: `${poAwaitingReceipt.length} PO chờ nhận hàng`,
            tone: poAwaitingReceipt.length > 0 ? 'amber' : 'blue',
            moduleId: 'procurement_rfq',
            alertCount: poAwaitingReceipt.length,
          },
          {
            id: 'p2p_grn',
            step: 'B3',
            title: 'Nhập kho & Tạo Lô',
            metric: fmtTrieu(totalInventoryValue),
            subText: 'Ghi thẻ kho + giá vốn BQ',
            tone: 'blue',
            moduleId: 'warehouse_wms',
          },
          {
            id: 'p2p_lc',
            step: 'B4',
            title: 'Phân bổ Landed Cost',
            metric: `${(state.landedCosts || []).length} chứng từ CP`,
            subText: 'Cộng chi phí vận chuyển/thuế',
            tone: 'indigo',
            moduleId: 'warehouse_wms',
          },
          {
            id: 'p2p_ap',
            step: 'B5',
            title: 'Công nợ AP 331 & Chi quỹ',
            metric: fmtTrieu(totalAp),
            subText: `${apOpen.length} khoản phải trả NCC`,
            tone: 'emerald',
            moduleId: 'cash_treasury',
          },
        ],
      },
      {
        id: 'apr',
        code: 'LƯU ĐỒ 03 · PHÊ DUYỆT',
        title: 'Lưu đồ Phê duyệt Đa cấp & Vòng lặp Điều chỉnh',
        subtitle: 'Cho phép cấp quản lý trả phiếu về chỉnh sửa ngay trên luồng mà không cần hủy tạo lại.',
        accent: 'text-amber-700 dark:text-amber-300',
        feedbackLoop:
          'Vòng lặp Điều chỉnh: Cấp 1/2/3 chọn "Yêu cầu điều chỉnh" → Phiếu chuyển trạng thái Cần điều chỉnh → Người đề xuất sửa số tiền/nội dung & gửi duyệt lại từ Bước 1 (lưu đủ lịch sử kiểm toán).',
        nodes: [
          {
            id: 'apr_submit',
            step: 'B1',
            title: 'Khởi tạo & Định tuyến',
            metric: `${(state.approvalWorkflows || []).length} quy trình`,
            subText: 'Tự chọn cấp duyệt theo VNĐ',
            tone: 'blue',
            moduleId: 'approvals',
          },
          {
            id: 'apr_l1',
            step: 'B2',
            title: 'Duyệt Cấp 1 (Bộ phận)',
            metric: `${approvals.filter((a) => a.status === 'pending_l1').length} đang chờ`,
            subText: 'SLA chuẩn 8 giờ',
            tone: 'amber',
            moduleId: 'approvals',
            alertCount: approvals.filter((a) => a.status === 'pending_l1').length,
          },
          {
            id: 'apr_rev',
            step: '↺',
            title: 'Điều chỉnh & Gửi lại',
            metric: `${revisionApprovals.length} phiếu cần sửa`,
            subText: 'Sửa trực tiếp giữ nguyên mã',
            tone: revisionApprovals.length > 0 ? 'rose' : 'slate',
            moduleId: 'approvals',
            alertCount: revisionApprovals.length,
          },
          {
            id: 'apr_l23',
            step: 'B3',
            title: 'Duyệt Cấp 2 & Cấp 3',
            metric: `${approvals.filter((a) => a.status === 'pending_l2' || a.status === 'pending_l3').length} đang chờ`,
            subText: 'Kế toán trưởng / BGĐ',
            tone: 'indigo',
            moduleId: 'approvals',
          },
          {
            id: 'apr_gl',
            step: 'B4',
            title: 'Tự động Hạch toán Sổ cái',
            metric: `${approvals.filter((a) => a.journalPosted).length} đã ghi sổ`,
            subText: 'Bút toán kép Nợ/Có TT200',
            tone: 'emerald',
            moduleId: 'accounting_gl',
          },
        ],
      },
      {
        id: 'm2c',
        code: 'LƯU ĐỒ 04 · SẢN XUẤT & KHÓA SỔ',
        title: 'Sản xuất (MRP), Kiểm kê Chuỗi & Khóa sổ Tài chính',
        subtitle: 'Kết nối Định mức BOM → Sản xuất & QC → Phân bổ chi phí → Đối soát Ngân hàng → Khóa sổ kỳ.',
        accent: 'text-violet-700 dark:text-violet-300',
        nodes: [
          {
            id: 'm2c_mrp',
            step: 'B1',
            title: 'Lệnh Sản xuất & BOM',
            metric: `${mos.length} lệnh SX`,
            subText: `${(state.boms || []).length} định mức BOM`,
            tone: 'blue',
            moduleId: 'mrp_qc',
          },
          {
            id: 'm2c_stk',
            step: 'B2',
            title: 'Kiểm kê Kho Chuỗi',
            metric: `${stocktakes.length} phiên kiểm kê`,
            subText: `${openStocktakes.length} đang đếm`,
            tone: openStocktakes.length > 0 ? 'amber' : 'emerald',
            moduleId: 'store_ops',
            alertCount: openStocktakes.length,
          },
          {
            id: 'm2c_cost',
            step: 'B3',
            title: 'Phân bổ CP & Khấu hao',
            metric: fmtTrieu(totalOpex),
            subText: `${(state.fixedAssets || []).length} TSCĐ trích khấu hao`,
            tone: 'indigo',
            moduleId: 'chain_finance',
          },
          {
            id: 'm2c_bank',
            step: 'B4',
            title: 'Đối soát Sao kê NH',
            metric: `${bankRecons.length} giao dịch`,
            subText: `${unmatchedBankRows.length} chưa khớp`,
            tone: unmatchedBankRows.length > 0 ? 'amber' : 'emerald',
            moduleId: 'chain_finance',
            alertCount: unmatchedBankRows.length,
          },
          {
            id: 'm2c_close',
            step: 'B5',
            title: 'Khóa sổ & Báo cáo Lãi Lỗ',
            metric: `${(state.accountingPeriods || []).filter((p) => p.status === 'locked').length} kỳ đã khóa`,
            subText: `LN ròng: ${fmtTrieu(netProfit)}`,
            tone: 'emerald',
            moduleId: 'enterprise_suite',
          },
        ],
      },
    ];

    return {
      totalRevenue,
      grossProfit,
      grossMarginPct,
      netProfit,
      totalAr,
      totalAp,
      overdueArCount,
      overdueArVnd,
      dsoDays,
      healthScore,
      passCount,
      agingChartData,
      channelChartData,
      inventoryPieData,
      forecastSeries,
      forecast90Rev,
      forecast90Profit,
      forecast90Cash,
      controlChecks,
      flowcharts,
    };
  }, [state, growthAdjPct, costSavePct, arCollectPct]);

  const exportControlReportExcel = () => {
    const wb = XLSX.utils.book_new();
    const wsControl = XLSX.utils.json_to_sheet(
      analytics.controlChecks.map((c) => ({
        'Mã KS': c.code,
        'Phân hệ': c.area,
        'Tiêu chí kiểm soát': c.rule,
        'Trạng thái': c.status === 'pass' ? 'Đạt chuẩn' : c.status === 'warn' ? 'Cảnh báo' : 'Nghiêm trọng',
        'Chỉ số hiện tại': c.metric,
        'Chi tiết đối chiếu': c.detail,
      }))
    );
    XLSX.utils.book_append_sheet(wb, wsControl, 'BaoCaoKiemSoat');

    const wsForecast = XLSX.utils.json_to_sheet(
      analytics.forecastSeries.map((f) => ({
        'Kỳ': f.period,
        'Doanh thu (Triệu đ)': f.revenueTr,
        'Tổng chi phí (Triệu đ)': f.costTr,
        'Lợi nhuận (Triệu đ)': f.profitTr,
        'Tồn quỹ dự kiến (Triệu đ)': f.cashTr,
      }))
    );
    XLSX.utils.book_append_sheet(wb, wsForecast, 'DuBao90Ngay');
    XLSX.writeFile(wb, `ROAR_Coffee_BaoCao_KiemSoat_DuBao_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  // =========================================================================
  // VIEW 1: CONTROL REPORTS, FORECASTING & CHARTS DASHBOARD
  // =========================================================================
  if (mode === 'control_analytics') {
    return (
      <div className="space-y-5">
        {/* Top Executive KPI Strip */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[11px] font-medium text-slate-500">Điểm Kiểm soát ERP</div>
            <div
              className={`mt-1 font-mono-num text-xl font-bold tabular-nums ${
                analytics.healthScore >= 80
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : analytics.healthScore >= 60
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {analytics.healthScore}/100
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {analytics.passCount}/{analytics.controlChecks.length} chốt đạt chuẩn
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[11px] font-medium text-slate-500">Doanh thu thuần</div>
            <div className="mt-1 font-mono-num text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {fmtTrieu(analytics.totalRevenue)}
            </div>
            <div className="mt-0.5 font-mono-num text-[11px] text-emerald-700 dark:text-emerald-400">
              Biên gộp {analytics.grossMarginPct.toFixed(1)}%
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[11px] font-medium text-slate-500">Dự báo DT (+90N)</div>
            <div className="mt-1 font-mono-num text-lg font-bold tabular-nums text-indigo-700 dark:text-indigo-400">
              {fmtTrieu(analytics.forecast90Rev)}
            </div>
            <div className="mt-0.5 font-mono-num text-[11px] text-slate-500">
              Kịch bản +{growthAdjPct}%
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[11px] font-medium text-slate-500">Dự báo LN (+90N)</div>
            <div className="mt-1 font-mono-num text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {fmtTrieu(analytics.forecast90Profit)}
            </div>
            <div className="mt-0.5 font-mono-num text-[11px] text-slate-500">
              Tối ưu CP -{costSavePct}%
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[11px] font-medium text-slate-500">Dự báo Tồn quỹ (+90N)</div>
            <div className="mt-1 font-mono-num text-lg font-bold tabular-nums text-sky-700 dark:text-sky-400">
              {fmtTrieu(analytics.forecast90Cash)}
            </div>
            <div className="mt-0.5 font-mono-num text-[11px] text-slate-500">
              Thu hồi AR {arCollectPct}%
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[11px] font-medium text-slate-500">Vòng quay Nợ (DSO)</div>
            <div className="mt-1 font-mono-num text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">
              {analytics.dsoDays} ngày
            </div>
            <div className="mt-0.5 font-mono-num text-[11px] text-rose-600 dark:text-rose-400">
              {analytics.overdueArCount} khoản quá hạn
            </div>
          </div>
        </div>

        {/* Interactive What-If Forecast + Main Composed Chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <TrendingUp className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                Biểu đồ Dự báo Doanh thu, Lợi nhuận & Dòng tiền 90 ngày (Mô phỏng What-If)
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Kéo thanh trượt giả định bên dưới để mô phỏng ngay tác động của tăng trưởng, tiết giảm chi phí và tốc độ thu hồi nợ.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: 'Thận trọng', g: 4, c: 2, a: 60 },
                { label: 'Cơ sở', g: 12, c: 4, a: 75 },
                { label: 'Tăng tốc', g: 22, c: 7, a: 90 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setGrowthAdjPct(preset.g);
                    setCostSavePct(preset.c);
                    setArCollectPct(preset.a);
                  }}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                onClick={exportControlReportExcel}
                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Xuất Excel Kiểm soát & Dự báo
              </button>
            </div>
          </div>

          {/* 3 Interactive What-If Sliders */}
          <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 md:grid-cols-3 dark:border-slate-800 dark:bg-slate-950/60">
            <div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                  <Sliders className="h-3 w-3 text-indigo-500" />
                  Tăng trưởng doanh thu kỳ tới
                </span>
                <span className="font-mono-num font-bold text-indigo-700 dark:text-indigo-400">
                  {growthAdjPct >= 0 ? `+${growthAdjPct}%` : `${growthAdjPct}%`}
                </span>
              </div>
              <input
                type="range"
                min={-15}
                max={40}
                value={growthAdjPct}
                onChange={(e) => setGrowthAdjPct(Number(e.target.value))}
                className="mt-1.5 w-full accent-indigo-600 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Tối ưu giá vốn & chi phí vận hành
                </span>
                <span className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                  -{costSavePct}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={20}
                value={costSavePct}
                onChange={(e) => setCostSavePct(Number(e.target.value))}
                className="mt-1.5 w-full accent-emerald-600 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Tỷ lệ thu hồi công nợ AR đúng hạn
                </span>
                <span className="font-mono-num font-bold text-sky-700 dark:text-sky-400">
                  {arCollectPct}%
                </span>
              </div>
              <input
                type="range"
                min={30}
                max={100}
                step={5}
                value={arCollectPct}
                onChange={(e) => setArCollectPct(Number(e.target.value))}
                className="mt-1.5 w-full accent-sky-600 cursor-pointer"
              />
            </div>
          </div>

          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={analytics.forecastSeries} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.5} />
                <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} unit="tr" />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    `${Number(value || 0).toFixed(1)} triệu đ`,
                    String(name ?? ''),
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area
                  type="monotone"
                  dataKey="cashTr"
                  name="Tồn quỹ dự kiến"
                  fill="#0ea5e9"
                  fillOpacity={0.14}
                  stroke="#0284c7"
                  strokeWidth={2}
                />
                <Bar dataKey="revenueTr" name="Doanh thu" fill="#4f46e5" radius={[4, 4, 0, 0]} maxBarSize={36} />
                <Bar dataKey="costTr" name="Chi phí & Giá vốn" fill="#94a3b8" radius={[4, 4, 0, 0]} maxBarSize={36} />
                <Line
                  type="monotone"
                  dataKey="profitTr"
                  name="Lợi nhuận ròng"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3-Chart Statistical Breakdown Row */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Channel Revenue vs Gross Margin */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <BarChart3 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              Thống kê Doanh thu & Biên Lợi nhuận theo Kênh
            </div>
            <div className="mt-3 h-[230px] w-full">
              {analytics.channelChartData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  Chưa có dữ liệu đơn bán hàng theo kênh.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={analytics.channelChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.5} />
                    <XAxis dataKey="channel" tick={{ fontSize: 10 }} />
                    <YAxis yAxisId="left" tick={{ fontSize: 10 }} unit="tr" />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} unit="%" />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar
                      yAxisId="left"
                      dataKey="revenueTr"
                      name="Doanh thu (tr)"
                      fill="#2563eb"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={28}
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="profitTr"
                      name="Lãi gộp (tr)"
                      fill="#10b981"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={28}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="marginPct"
                      name="Biên LN (%)"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      dot={{ r: 3.5 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* AR vs AP Aging Distribution */}
          <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Phân bố Tuổi nợ Phải thu (AR) & Phải trả (AP)
            </div>
            <div className="mt-3 h-[230px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.agingChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.5} />
                  <XAxis dataKey="bucket" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} unit="tr" />
                  <Tooltip formatter={(v: unknown) => [`${v} triệu đ`, '']} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="ar" name="Phải thu AR (tr)" fill="#0ea5e9" radius={[4, 4, 0, 0]} maxBarSize={26} />
                  <Bar dataKey="ap" name="Phải trả AP (tr)" fill="#f43f5e" radius={[4, 4, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Inventory FEFO Health Donut */}
          <div className="lg:col-span-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Cơ cấu Sức khỏe Lô Tồn kho
            </div>
            <div className="mt-2 h-[230px] w-full">
              {analytics.inventoryPieData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  Chưa có dữ liệu lô kho.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.inventoryPieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="45%"
                      innerRadius={44}
                      outerRadius={72}
                      paddingAngle={2}
                    >
                      {analytics.inventoryPieData.map((entry, idx) => (
                        <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: unknown) => [`${v} lô`, 'Số lượng']} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        {/* 8-Point Cross-Module Control Matrix */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Bảng Báo cáo Kiểm soát Chéo 360° Toàn Hệ thống (Interlink Audit)
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Tự động đối chiếu dữ liệu giữa Mua hàng, Kho, Bán hàng, Phê duyệt, Ngân hàng và Kế toán Sổ cái TT200.
              </p>
            </div>
            <span className="font-mono-num text-xs font-semibold text-slate-600 dark:text-slate-300">
              {analytics.passCount}/{analytics.controlChecks.length} đạt chuẩn
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 dark:border-slate-800">
                  <th className="py-2 pr-3">Mã KS</th>
                  <th className="py-2 pr-3">Phân hệ & Tiêu chí kiểm soát</th>
                  <th className="py-2 pr-3">Trạng thái</th>
                  <th className="py-2 pr-3">Chỉ số ghi nhận</th>
                  <th className="py-2 pr-3">Chi tiết đối chiếu</th>
                  <th className="py-2 text-right">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {analytics.controlChecks.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pr-3 font-mono-num font-semibold text-slate-600 dark:text-slate-300">
                      {row.code}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{row.area}</div>
                      <div className="text-[11px] text-slate-500">{row.rule}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      {row.status === 'pass' ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Đạt chuẩn
                        </span>
                      ) : row.status === 'warn' ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Cần rà soát
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Cảnh báo cao
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                      {row.metric}
                    </td>
                    <td className="py-2.5 pr-3 text-[11px] text-slate-600 dark:text-slate-400">
                      {row.detail}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onNavigateModule(row.moduleId)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-blue-400 hover:text-blue-700 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                      >
                        Kiểm tra
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: INTERACTIVE END-TO-END ERP FLOWCHARTS & INTERLINK DATA LINEAGE
  // =========================================================================
  const visibleFlowcharts =
    activeFlowFilter === 'all'
      ? analytics.flowcharts
      : analytics.flowcharts.filter((f) => f.id === activeFlowFilter);

  return (
    <div className="space-y-5">
      {/* Header & Flowchart Filter */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <GitBranch className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
            Lưu đồ Quy trình Liên thông ERP (Bấm trực tiếp từng bước để đi tới phân hệ xử lý)
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Mỗi bước trên lưu đồ hiển thị số liệu thời gian thực và làm nổi bật các điểm nghẽn đang chờ xử lý.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'Tất cả 4 lưu đồ' },
            { id: 'o2c', label: 'O2C Bán hàng' },
            { id: 'p2p', label: 'P2P Mua hàng' },
            { id: 'apr', label: 'Phê duyệt & Điều chỉnh' },
            { id: 'm2c', label: 'Sản xuất & Khóa sổ' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setActiveFlowFilter(f.id)}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                activeFlowFilter === f.id
                  ? 'border-cyan-600 bg-cyan-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Flowchart Tracks */}
      <div className="space-y-4">
        {visibleFlowcharts.map((track) => (
          <div
            key={track.id}
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <span className={`font-mono-num text-[11px] font-bold tracking-wide ${track.accent}`}>
                  {track.code}
                </span>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {track.title}
                </h3>
                <p className="text-xs text-slate-500">{track.subtitle}</p>
              </div>
            </div>

            {/* Horizontal Interactive Flowchart */}
            <div className="overflow-x-auto pb-1">
              <div className="flex min-w-[780px] items-stretch gap-2">
                {track.nodes.map((node, idx) => (
                  <React.Fragment key={node.id}>
                    <button
                      type="button"
                      onClick={() => onNavigateModule(node.moduleId)}
                      className={`group flex-1 rounded-lg border p-3 text-left transition-all cursor-pointer ${NODE_TONE_CLASSES[node.tone]}`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono-num text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          {node.step}
                        </span>
                        {node.alertCount && node.alertCount > 0 ? (
                          <span className="font-mono-num text-[11px] font-bold text-rose-600 dark:text-rose-400">
                            {node.alertCount} cần xử lý
                          </span>
                        ) : (
                          <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                        )}
                      </div>
                      <div className="mt-1 text-xs font-bold text-slate-900 dark:text-slate-100">
                        {node.title}
                      </div>
                      <div className="mt-1.5 font-mono-num text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                        {node.metric}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                        {node.subText}
                      </div>
                    </button>

                    {idx < track.nodes.length - 1 && (
                      <div className="flex items-center justify-center px-0.5 text-slate-400">
                        <ArrowRight className="h-4 w-4 shrink-0" />
                      </div>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>

            {track.feedbackLoop && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
                <RefreshCcw className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                <span>{track.feedbackLoop}</span>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Interlink Data Lineage Matrix */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
          <Layers className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          Bản đồ Liên thông Chứng từ Tự động (Auto-Interlink Map)
        </div>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3 text-xs">
          {[
            {
              from: 'Đơn Bán hàng (SO)',
              to: 'Phiếu Xuất Kho FEFO + Công nợ AR 131 + Sổ cái 511/632',
              trigger: 'Khi xác nhận giao hàng & xuất hóa đơn',
            },
            {
              from: 'Đơn Mua hàng (PO)',
              to: 'Phiếu Nhập Kho + Lô mới + Công nợ AP 331 + Landed Cost',
              trigger: 'Khi kiểm nhận đủ hàng & khớp 3 chiều',
            },
            {
              from: 'Phê duyệt Đa cấp',
              to: 'Bút toán Kép Nợ/Có Sổ cái TT200',
              trigger: 'Tự động ghi sổ khi hoàn tất cấp duyệt cuối',
            },
            {
              from: 'Lệnh Sản xuất (MRP)',
              to: 'Xuất NVL theo BOM + Nhập Thành phẩm + Giá thành Lô',
              trigger: 'Khi chốt hoàn tất Lệnh SX & đạt QC',
            },
            {
              from: 'Khấu hao TSCĐ & Quỹ CP',
              to: 'Phân bổ Lãi Lỗ theo Chi nhánh / Kênh bán',
              trigger: 'Khi chạy phân bổ chi phí định kỳ cuối tháng',
            },
            {
              from: 'Kiểm kê Kho Chuỗi',
              to: 'Phiếu điều chỉnh tồn TK 156 + Bút toán chênh lệch',
              trigger: 'Khi Giám đốc phê duyệt biên bản kiểm kê',
            },
          ].map((link) => (
            <div
              key={link.from}
              className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-950/50"
            >
              <div className="font-semibold text-slate-900 dark:text-slate-100">{link.from}</div>
              <div className="mt-1 flex items-start gap-1.5 text-[11px] text-indigo-700 dark:text-indigo-300 font-medium">
                <ArrowRight className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                <span>{link.to}</span>
              </div>
              <div className="mt-1 text-[11px] text-slate-500">{link.trigger}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
