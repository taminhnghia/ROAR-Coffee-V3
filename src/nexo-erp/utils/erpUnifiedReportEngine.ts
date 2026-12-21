import * as XLSX from '../../lib/spreadsheetService';
import type { ErpSuiteState } from '../types/erpTypes';
import {
  ERP_PRINT_PREVIEW_EVENT,
  loadPrintBrandConfig,
  type ErpPrintPreviewPayload,
} from './erpPrintConfig';

export type UnifiedReportTabId =
  | 'executive'
  | 'sales'
  | 'inventory'
  | 'procurement'
  | 'routes_delivery'
  | 'contracts'
  | 'finance_cash'
  | 'production_ops'
  | 'hr_mkt_gov';

export type SalesGroupingDimension =
  | 'branch'
  | 'employee'
  | 'route'
  | 'region'
  | 'channel'
  | 'product'
  | 'customer';

export interface UnifiedReportFilters {
  dateFrom: string;
  dateTo: string;
  branch: string;
  region: string;
  employee: string;
  channel: string;
  search: string;
}

export interface SalesDimensionRow {
  key: string;
  label: string;
  subLabel?: string;
  orderCount: number;
  qtySold: number;
  grossRevenueVnd: number;
  discountVnd: number;
  netRevenueVnd: number;
  estimatedCogsVnd: number;
  grossProfitVnd: number;
  grossMarginPct: number;
  paidVnd: number;
  unpaidVnd: number;
  sharePct: number;
}

export interface InventorySkuSummaryRow {
  sku: string;
  productName: string;
  unit: string;
  warehouseName: string;
  qtyOnHand: number;
  minStockQty: number;
  avgUnitCostVnd: number;
  inventoryValueVnd: number;
  qtyInPeriod: number;
  qtyOutPeriod: number;
  wastageQty: number;
  nearestExpiry: string;
  riskLabel: 'Hết hàng' | 'Quá hạn' | 'Cận date' | 'Sắp hết' | 'Ổn định';
}

export interface ProcurementVendorRow {
  vendorName: string;
  poCount: number;
  orderedQty: number;
  receivedQty: number;
  fillRatePct: number;
  totalPoValueVnd: number;
  actualReceivedVnd: number;
  returnValueVnd: number;
  apRemainingVnd: number;
  matchedCount: number;
}

export interface RouteDeliveryRow {
  kind: 'dms_route' | 'delivery_trip';
  code: string;
  name: string;
  staffName: string;
  regionOrHub: string;
  date: string;
  plannedStops: number;
  completedStops: number;
  completionPct: number;
  distanceKm: number;
  orderOrCodExpectedVnd: number;
  codCollectedVnd: number;
  codRemittedVnd: number;
  varianceVnd: number;
  status: string;
}

export interface UnifiedContractRow {
  id: string;
  code: string;
  category: 'Nhượng quyền / Đại lý' | 'Ký số điện tử' | 'Hợp đồng Lao động' | 'Cho thuê thiết bị';
  title: string;
  counterparty: string;
  regionOrDept: string;
  valueOrLimitVnd: number;
  startDate: string;
  endDate: string;
  statusLabel: string;
  isAttention: boolean;
}

export interface VaultCashflowRow {
  id: string;
  code: string;
  name: string;
  accountCode: string;
  custodian: string;
  openingVnd: number;
  cashInVnd: number;
  cashOutVnd: number;
  netFlowVnd: number;
  currentBalanceVnd: number;
  floatLimitVnd: number;
  overLimit: boolean;
}

export interface UnifiedReportDataset {
  kpis: {
    totalRevenueVnd: number;
    totalOrdersCount: number;
    totalGrossProfitVnd: number;
    grossMarginPct: number;
    totalInventoryValueVnd: number;
    lowStockOrExpiryCount: number;
    totalCashBankVnd: number;
    totalArRemainingVnd: number;
    totalArOverdueVnd: number;
    totalApRemainingVnd: number;
    totalProcurementVnd: number;
    totalCodExpectedVnd: number;
    totalCodCollectedVnd: number;
    totalActiveContracts: number;
    totalPendingApprovals: number;
    totalWastageLossVnd: number;
  };
  filterOptions: {
    branches: string[];
    regions: string[];
    employees: string[];
    channels: Array<{ id: string; label: string }>;
  };
  salesByDimension: Record<SalesGroupingDimension, SalesDimensionRow[]>;
  salesOverview: {
    soCount: number;
    posCount: number;
    deliveryAppCount: number;
    websiteOrderCount: number;
    quotationCount: number;
    quotationConvertedCount: number;
    salesReturnVnd: number;
    totalDiscountVnd: number;
    avgOrderValueVnd: number;
  };
  inventoryRows: InventorySkuSummaryRow[];
  inventoryStats: {
    totalSkus: number;
    totalUnitsOnHand: number;
    totalValueVnd: number;
    totalInQty: number;
    totalOutQty: number;
    totalWastageVnd: number;
    nearExpiryCount: number;
    lowStockCount: number;
    stocktakeCount: number;
    stocktakeNetVarianceVnd: number;
    branchTransferCount: number;
  };
  procurementRows: ProcurementVendorRow[];
  procurementStats: {
    poCount: number;
    prPendingCount: number;
    totalPoVnd: number;
    totalReceivedVnd: number;
    totalLandedCostVnd: number;
    totalPurchaseReturnVnd: number;
    avgFillRatePct: number;
  };
  routeDeliveryRows: RouteDeliveryRow[];
  routeStats: {
    dmsRouteCount: number;
    dmsTotalVisits: number;
    dmsCheckedInVisits: number;
    dmsOrderValueVnd: number;
    tripCount: number;
    totalDistanceKm: number;
    totalFuelCostVnd: number;
    codExpectedVnd: number;
    codCollectedVnd: number;
    codRemittedVnd: number;
    codPendingRemitVnd: number;
  };
  contractRows: UnifiedContractRow[];
  contractStats: {
    total: number;
    franchiseCount: number;
    esignSignedCount: number;
    esignPendingCount: number;
    hrActiveCount: number;
    rentalCount: number;
    totalCreditLimitVnd: number;
  };
  vaultRows: VaultCashflowRow[];
  financeStats: {
    cash111Vnd: number;
    bank112Vnd: number;
    periodCashInVnd: number;
    periodCashOutVnd: number;
    pendingRemittancesVnd: number;
    arTotalRemainingVnd: number;
    arOverdueVnd: number;
    apTotalRemainingVnd: number;
    vatOutputVnd: number;
    vatInputVnd: number;
    journalCount: number;
    fixedAssetNbvVnd: number;
    budgetPlannedVnd: number;
    budgetActualVnd: number;
  };
  productionStats: {
    moCount: number;
    moDoneCount: number;
    plannedQty: number;
    producedQty: number;
    scrapQty: number;
    totalManufacturingCostVnd: number;
    qcCount: number;
    qcPassRatePct: number;
    maintenanceOpenCount: number;
    maintenanceEstCostVnd: number;
    wastageLossVnd: number;
  };
  hrMktGovStats: {
    employeeCount: number;
    attendanceRecordsCount: number;
    attendanceOnTimePct: number;
    attendanceLateCount: number;
    totalWorkedHours: number;
    leavePendingCount: number;
    mktCampaignCount: number;
    mktBudgetVnd: number;
    mktSpentVnd: number;
    mktRevenueVnd: number;
    mktRoas: number;
    leadsTotal: number;
    leadsWon: number;
    leadsPipelineVnd: number;
    approvalsPending: number;
    approvalsApprovedVnd: number;
    auditDiffCount: number;
  };
  domainScoreboard: Array<{
    tab: UnifiedReportTabId;
    domain: string;
    primaryMetricLabel: string;
    primaryMetricValue: string;
    secondaryDetail: string;
    recordCount: number;
  }>;
}

const CHANNEL_LABELS: Record<string, string> = {
  website_roar: 'Website ROAR Coffee (Online)',
  retail_store: 'Chuỗi Cửa hàng / Bán lẻ',
  pos_counter: 'Bán lẻ Quầy POS',
  distributor_gt: 'Đại lý / Kênh GT',
  supermarket_mt: 'Siêu thị / Kênh MT',
  fnb_b2b: 'Khách sỉ F&B / Horeca',
  delivery_app: 'App Giao đồ ăn (Grab/Shopee)',
};

export function fmtVndCompact(n: number): string {
  const val = Math.round(Number(n) || 0);
  return `${val.toLocaleString('vi-VN')} đ`;
}

function normDate(raw?: string): string {
  if (!raw) return '';
  return String(raw).slice(0, 10);
}

function inDateRange(raw: string | undefined, from: string, to: string): boolean {
  const d = normDate(raw);
  if (!d) return true;
  if (from && d < from) return false;
  if (to && d > to) return false;
  return true;
}

function normalizeText(raw?: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function resolveRegionFromText(
  address?: string,
  branchRegion?: string,
  fallback = 'TP. Hồ Chí Minh'
): string {
  if (branchRegion && branchRegion.trim()) return branchRegion.trim();
  const s = normalizeText(address);
  if (!s) return fallback;
  if (s.includes('ho chi minh') || s.includes('hcm') || s.includes('sai gon') || s.includes('thu duc') || s.includes('quan ')) {
    return 'TP. Hồ Chí Minh';
  }
  if (s.includes('ha noi') || s.includes('cau giay') || s.includes('hoan kiem') || s.includes('ba dinh')) {
    return 'Hà Nội';
  }
  if (s.includes('da nang') || s.includes('hue') || s.includes('quang nam') || s.includes('khanh hoa') || s.includes('nha trang')) {
    return 'Miền Trung & Đà Nẵng';
  }
  if (s.includes('lam dong') || s.includes('da lat') || s.includes('dak lak') || s.includes('buon ma thuot') || s.includes('gia lai') || s.includes('kon tum')) {
    return 'Tây Nguyên';
  }
  if (s.includes('binh duong') || s.includes('dong nai') || s.includes('vung tau') || s.includes('tay ninh')) {
    return 'Đông Nam Bộ';
  }
  if (s.includes('can tho') || s.includes('long an') || s.includes('tien giang') || s.includes('an giang') || s.includes('kien giang')) {
    return 'Đồng bằng Sông Cửu Long';
  }
  if (s.includes('hai phong') || s.includes('quang ninh') || s.includes('bac ninh')) {
    return 'Miền Bắc (Lân cận)';
  }
  return fallback;
}

interface UnifiedSaleRecord {
  id: string;
  code: string;
  date: string;
  branchName: string;
  regionName: string;
  employeeName: string;
  routeName: string;
  channelId: string;
  channelLabel: string;
  customerName: string;
  grossVnd: number;
  discountVnd: number;
  netVnd: number;
  cogsVnd: number;
  paidVnd: number;
  unpaidVnd: number;
  qtyTotal: number;
  lines: Array<{
    sku: string;
    productName: string;
    qty: number;
    revenueVnd: number;
    cogsVnd: number;
  }>;
}

export function buildUnifiedReportDataset(
  state: ErpSuiteState,
  filters: UnifiedReportFilters
): UnifiedReportDataset {
  const todayIso = new Date().toISOString().slice(0, 10);
  const in30DaysIso = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);
  const q = normalizeText(filters.search);

  // Unit cost lookup by SKU from stock lots + product catalog
  const unitCostBySku = new Map<string, number>();
  for (const p of state.productCatalog || []) {
    if (p.sku && p.standardCostVnd) {
      unitCostBySku.set(p.sku.toUpperCase(), Number(p.standardCostVnd));
    }
  }
  for (const lot of state.stockLots || []) {
    if (lot.sku && lot.unitCostVnd > 0) {
      unitCostBySku.set(lot.sku.toUpperCase(), Number(lot.unitCostVnd));
    }
  }

  // Warehouse/Branch region lookup
  const branchRegionByWh = new Map<string, string>();
  for (const wh of state.warehouses || []) {
    const reg = resolveRegionFromText(`${wh.name} ${wh.address || ''} ${wh.city || ''}`, wh.region);
    branchRegionByWh.set(wh.id, reg);
    branchRegionByWh.set(wh.name, reg);
  }

  // DMS route lookup by salesRep & customer
  const routeByRep = new Map<string, string>();
  const routeByOutlet = new Map<string, string>();
  for (const r of state.dmsRoutes || []) {
    if (r.salesRepName && !routeByRep.has(r.salesRepName)) {
      routeByRep.set(r.salesRepName, `${r.code} · ${r.routeName}`);
    }
    for (const v of r.visits || []) {
      if (v.outletName) {
        routeByOutlet.set(normalizeText(v.outletName), `${r.code} · ${r.routeName}`);
      }
    }
  }

  // Filter options sets
  const branchSet = new Set<string>();
  const regionSet = new Set<string>();
  const employeeSet = new Set<string>();
  for (const wh of state.warehouses || []) {
    branchSet.add(wh.name);
    regionSet.add(branchRegionByWh.get(wh.id) || 'TP. Hồ Chí Minh');
  }
  for (const emp of state.employeeProfiles || []) {
    if (emp.fullName) employeeSet.add(emp.fullName);
  }

  // 1. Collect all sales (SO + Website synced SO + Retail POS + Delivery Apps)
  const allSales: UnifiedSaleRecord[] = [];
  let soCount = 0;
  let posCount = 0;
  let deliveryAppCount = 0;
  let websiteOrderCount = 0;

  for (const so of state.salesOrders || []) {
    if (so.status === 'cancelled') continue;
    const d = normDate(so.createdAt || so.expectedDeliveryDate);
    if (!inDateRange(d, filters.dateFrom, filters.dateTo)) continue;

    const isWebsiteOrder =
      String(so.id || '').startsWith('so_roar_') ||
      normalizeText(so.salesRep).includes('website') ||
      normalizeText(so.salesRep).includes('storefront') ||
      normalizeText(so.note).includes('website');

    const channelId = isWebsiteOrder ? 'website_roar' : so.channel || 'retail_store';
    const branchName = so.warehouseName || 'Kho Trung Tâm ROAR Coffee';
    const regionName = resolveRegionFromText(
      so.deliveryAddress,
      branchRegionByWh.get(so.warehouseId) || branchRegionByWh.get(branchName)
    );
    const employeeName = so.salesRep || (isWebsiteOrder ? 'Website ROAR Coffee' : 'Kinh doanh ROAR');
    const routeName =
      routeByOutlet.get(normalizeText(so.customerName)) ||
      routeByRep.get(employeeName) ||
      (isWebsiteOrder ? 'Tuyến Giao Online Website' : `Tuyến ${regionName}`);

    branchSet.add(branchName);
    regionSet.add(regionName);
    employeeSet.add(employeeName);

    const lines = (so.lines || []).map((l) => {
      const sku = String(l.sku || 'ROAR-SKU').toUpperCase();
      const qty = Math.max(0, Number(l.qty || 0));
      const revenueVnd = Number(l.lineTotalVnd || qty * Number(l.unitPriceVnd || 0));
      const unitCost = unitCostBySku.get(sku) || Math.round(Number(l.unitPriceVnd || 0) * 0.55);
      return {
        sku,
        productName: l.productName || sku,
        qty,
        revenueVnd,
        cogsVnd: Math.round(unitCost * qty),
      };
    });

    const netVnd = Number(so.actualDeliveredTotalVnd || so.totalVnd || 0);
    const discountVnd = Number(so.discountVnd || 0);
    const grossVnd = Number(so.subtotalVnd || netVnd + discountVnd);
    const cogsVnd = lines.reduce((s, l) => s + l.cogsVnd, 0);
    const paidVnd =
      so.paymentStatus === 'paid'
        ? netVnd
        : so.paymentStatus === 'partial'
        ? Math.round(netVnd * 0.5)
        : 0;

    allSales.push({
      id: so.id,
      code: so.code,
      date: d,
      branchName,
      regionName,
      employeeName,
      routeName,
      channelId,
      channelLabel: CHANNEL_LABELS[channelId] || channelId,
      customerName: so.customerName || 'Khách lẻ',
      grossVnd,
      discountVnd,
      netVnd,
      cogsVnd,
      paidVnd,
      unpaidVnd: Math.max(0, netVnd - paidVnd),
      qtyTotal: lines.reduce((s, l) => s + l.qty, 0) || 1,
      lines,
    });
    soCount++;
    if (isWebsiteOrder) websiteOrderCount++;
  }

  for (const rcpt of state.retailReceipts || []) {
    if (rcpt.status === 'returned') continue;
    const d = normDate(rcpt.date || rcpt.createdAt);
    if (!inDateRange(d, filters.dateFrom, filters.dateTo)) continue;

    const branchName = rcpt.warehouseName || 'Cửa hàng ROAR Coffee';
    const regionName = resolveRegionFromText(
      branchName,
      branchRegionByWh.get(rcpt.warehouseId) || branchRegionByWh.get(branchName),
      'TP. Hồ Chí Minh'
    );
    const employeeName = rcpt.cashierName || 'Thu ngân POS';
    branchSet.add(branchName);
    regionSet.add(regionName);
    employeeSet.add(employeeName);

    const lines = (rcpt.lines || []).map((l) => {
      const sku = String(l.sku || 'POS-SKU').toUpperCase();
      const qty = Math.max(0, Number(l.qty || 0));
      const revenueVnd = Number(l.lineTotalVnd || qty * Number(l.unitPriceVnd || 0));
      const unitCost = unitCostBySku.get(sku) || Math.round(Number(l.unitPriceVnd || 0) * 0.52);
      return {
        sku,
        productName: l.productName || sku,
        qty,
        revenueVnd,
        cogsVnd: Math.round(unitCost * qty),
      };
    });

    const netVnd = Number(rcpt.totalVnd || 0);
    const discountVnd = Number(rcpt.discountVnd || 0);
    const grossVnd = Number(rcpt.subtotalVnd || netVnd + discountVnd);
    const cogsVnd = Number(rcpt.totalCogsVnd || 0) || lines.reduce((s, l) => s + l.cogsVnd, 0);

    allSales.push({
      id: rcpt.id,
      code: rcpt.code,
      date: d,
      branchName,
      regionName,
      employeeName,
      routeName: `Tại quầy POS · ${branchName}`,
      channelId: 'pos_counter',
      channelLabel: CHANNEL_LABELS.pos_counter,
      customerName: rcpt.customerName || 'Khách lẻ tại quầy',
      grossVnd,
      discountVnd,
      netVnd,
      cogsVnd,
      paidVnd: netVnd,
      unpaidVnd: 0,
      qtyTotal: lines.reduce((s, l) => s + l.qty, 0) || 1,
      lines,
    });
    posCount++;
  }

  for (const dord of state.deliveryOrders || []) {
    if (dord.status === 'cancelled') continue;
    const d = normDate(dord.createdAt);
    if (!inDateRange(d, filters.dateFrom, filters.dateTo)) continue;

    const branchName = dord.branchName || 'Chi nhánh ROAR Coffee';
    const regionName = resolveRegionFromText(
      dord.deliveryAddress || branchName,
      branchRegionByWh.get(dord.branchId) || branchRegionByWh.get(branchName),
      'TP. Hồ Chí Minh'
    );
    const employeeName = dord.driverName || `Đối tác ${dord.channel || 'App'}`;
    branchSet.add(branchName);
    regionSet.add(regionName);
    employeeSet.add(employeeName);

    const netVnd = Number(dord.netPayoutVnd || dord.grossTotalVnd || 0);
    const grossVnd = Number(dord.grossTotalVnd || netVnd);
    const discountVnd = Number(dord.commissionFeeVnd || 0);
    const lines = (dord.lines || []).map((l) => {
      const sku = String(l.sku || 'APP-SKU').toUpperCase();
      const qty = Math.max(0, Number(l.qty || 0));
      const rev = Number(l.unitPriceVnd || 0) * qty;
      return {
        sku,
        productName: l.itemName || sku,
        qty,
        revenueVnd: rev,
        cogsVnd: Math.round((unitCostBySku.get(sku) || Number(l.unitPriceVnd || 0) * 0.5) * qty),
      };
    });

    allSales.push({
      id: dord.id,
      code: dord.code,
      date: d,
      branchName,
      regionName,
      employeeName,
      routeName: `Tuyến App Delivery · ${branchName}`,
      channelId: 'delivery_app',
      channelLabel: CHANNEL_LABELS.delivery_app,
      customerName: dord.customerName || 'Khách App Giao đồ ăn',
      grossVnd,
      discountVnd,
      netVnd,
      cogsVnd: lines.reduce((s, l) => s + l.cogsVnd, 0),
      paidVnd: netVnd,
      unpaidVnd: 0,
      qtyTotal: lines.reduce((s, l) => s + l.qty, 0) || 1,
      lines,
    });
    deliveryAppCount++;
  }

  // Apply cross-filters to sales
  const filteredSales = allSales.filter((rec) => {
    if (filters.branch !== 'all' && filters.branch && rec.branchName !== filters.branch) return false;
    if (filters.region !== 'all' && filters.region && rec.regionName !== filters.region) return false;
    if (filters.employee !== 'all' && filters.employee && rec.employeeName !== filters.employee) return false;
    if (filters.channel !== 'all' && filters.channel && rec.channelId !== filters.channel) return false;
    if (q) {
      const hay = normalizeText(
        `${rec.code} ${rec.customerName} ${rec.branchName} ${rec.regionName} ${rec.employeeName} ${rec.routeName} ${rec.channelLabel} ${rec.lines.map((l) => `${l.sku} ${l.productName}`).join(' ')}`
      );
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const totalRevenueVnd = filteredSales.reduce((s, r) => s + r.netVnd, 0);
  const totalDiscountVnd = filteredSales.reduce((s, r) => s + r.discountVnd, 0);
  const totalCogsVnd = filteredSales.reduce((s, r) => s + r.cogsVnd, 0);
  const totalGrossProfitVnd = totalRevenueVnd - totalCogsVnd;
  const grossMarginPct = totalRevenueVnd > 0 ? (totalGrossProfitVnd / totalRevenueVnd) * 100 : 0;

  // Build 7-dimension sales pivot tables
  const aggregateDimension = (
    extractor: (r: UnifiedSaleRecord) => { key: string; label: string; subLabel?: string }
  ): SalesDimensionRow[] => {
    const map = new Map<string, SalesDimensionRow>();
    for (const rec of filteredSales) {
      const { key, label, subLabel } = extractor(rec);
      const prev = map.get(key) || {
        key,
        label,
        subLabel,
        orderCount: 0,
        qtySold: 0,
        grossRevenueVnd: 0,
        discountVnd: 0,
        netRevenueVnd: 0,
        estimatedCogsVnd: 0,
        grossProfitVnd: 0,
        grossMarginPct: 0,
        paidVnd: 0,
        unpaidVnd: 0,
        sharePct: 0,
      };
      prev.orderCount += 1;
      prev.qtySold += rec.qtyTotal;
      prev.grossRevenueVnd += rec.grossVnd;
      prev.discountVnd += rec.discountVnd;
      prev.netRevenueVnd += rec.netVnd;
      prev.estimatedCogsVnd += rec.cogsVnd;
      prev.grossProfitVnd = prev.netRevenueVnd - prev.estimatedCogsVnd;
      prev.paidVnd += rec.paidVnd;
      prev.unpaidVnd += rec.unpaidVnd;
      map.set(key, prev);
    }
    return Array.from(map.values())
      .map((row) => ({
        ...row,
        grossMarginPct: row.netRevenueVnd > 0 ? (row.grossProfitVnd / row.netRevenueVnd) * 100 : 0,
        sharePct: totalRevenueVnd > 0 ? (row.netRevenueVnd / totalRevenueVnd) * 100 : 0,
      }))
      .sort((a, b) => b.netRevenueVnd - a.netRevenueVnd);
  };

  // Product dimension aggregates line items directly
  const productMap = new Map<string, SalesDimensionRow>();
  for (const rec of filteredSales) {
    for (const line of rec.lines) {
      const key = line.sku;
      const prev = productMap.get(key) || {
        key,
        label: line.productName,
        subLabel: line.sku,
        orderCount: 0,
        qtySold: 0,
        grossRevenueVnd: 0,
        discountVnd: 0,
        netRevenueVnd: 0,
        estimatedCogsVnd: 0,
        grossProfitVnd: 0,
        grossMarginPct: 0,
        paidVnd: 0,
        unpaidVnd: 0,
        sharePct: 0,
      };
      prev.orderCount += 1;
      prev.qtySold += line.qty;
      prev.grossRevenueVnd += line.revenueVnd;
      prev.netRevenueVnd += line.revenueVnd;
      prev.estimatedCogsVnd += line.cogsVnd;
      prev.grossProfitVnd = prev.netRevenueVnd - prev.estimatedCogsVnd;
      prev.paidVnd += rec.unpaidVnd === 0 ? line.revenueVnd : 0;
      prev.unpaidVnd += rec.unpaidVnd > 0 ? line.revenueVnd : 0;
      productMap.set(key, prev);
    }
  }
  const productTotalRev = Array.from(productMap.values()).reduce((s, r) => s + r.netRevenueVnd, 0) || totalRevenueVnd;
  const productRows = Array.from(productMap.values())
    .map((row) => ({
      ...row,
      grossMarginPct: row.netRevenueVnd > 0 ? (row.grossProfitVnd / row.netRevenueVnd) * 100 : 0,
      sharePct: productTotalRev > 0 ? (row.netRevenueVnd / productTotalRev) * 100 : 0,
    }))
    .sort((a, b) => b.netRevenueVnd - a.netRevenueVnd);

  const salesByDimension: Record<SalesGroupingDimension, SalesDimensionRow[]> = {
    branch: aggregateDimension((r) => ({ key: r.branchName, label: r.branchName, subLabel: r.regionName })),
    employee: aggregateDimension((r) => ({ key: r.employeeName, label: r.employeeName, subLabel: r.branchName })),
    route: aggregateDimension((r) => ({ key: r.routeName, label: r.routeName, subLabel: r.regionName })),
    region: aggregateDimension((r) => ({ key: r.regionName, label: r.regionName })),
    channel: aggregateDimension((r) => ({ key: r.channelId, label: r.channelLabel })),
    product: productRows,
    customer: aggregateDimension((r) => ({ key: r.customerName, label: r.customerName, subLabel: r.regionName })),
  };

  const quotations = (state.salesQuotations || []).filter((qt) =>
    inDateRange(qt.createdAt, filters.dateFrom, filters.dateTo)
  );
  const salesReturns = (state.salesReturns || []).filter((sr) =>
    inDateRange(sr.createdAt, filters.dateFrom, filters.dateTo)
  );
  const salesReturnVnd = salesReturns.reduce((s, sr) => s + Number(sr.creditNoteVnd || 0), 0);

  // 2. Inventory, XNT & FEFO
  const inQtyByKey = new Map<string, number>();
  const outQtyByKey = new Map<string, number>();
  for (const mv of state.stockMoves || []) {
    if (!inDateRange(mv.date || mv.createdAt, filters.dateFrom, filters.dateTo)) continue;
    const k = `${String(mv.sku || '').toUpperCase()}__${mv.warehouseName || ''}`;
    inQtyByKey.set(k, (inQtyByKey.get(k) || 0) + Number(mv.qtyIn || 0));
    outQtyByKey.set(k, (outQtyByKey.get(k) || 0) + Number(mv.qtyOut || 0));
  }

  const wastageQtyByKey = new Map<string, number>();
  let totalWastageVnd = 0;
  for (const w of state.wastageRecords || []) {
    if (!inDateRange(w.date || w.createdAt, filters.dateFrom, filters.dateTo)) continue;
    const k = `${String(w.sku || '').toUpperCase()}__${w.warehouseName || ''}`;
    wastageQtyByKey.set(k, (wastageQtyByKey.get(k) || 0) + Number(w.qty || 0));
    totalWastageVnd += Number(w.totalLossVnd || 0);
  }

  const invAgg = new Map<string, InventorySkuSummaryRow>();
  for (const lot of state.stockLots || []) {
    const whName = lot.warehouseName || 'Kho Trung Tâm';
    if (filters.branch !== 'all' && filters.branch && whName !== filters.branch) continue;
    const reg = branchRegionByWh.get(lot.warehouseId) || branchRegionByWh.get(whName) || 'TP. Hồ Chí Minh';
    if (filters.region !== 'all' && filters.region && reg !== filters.region) continue;
    if (q && !normalizeText(`${lot.sku} ${lot.productName} ${whName} ${lot.lotNumber}`).includes(q)) continue;

    const sku = String(lot.sku || 'SKU').toUpperCase();
    const key = `${sku}__${whName}`;
    const prev = invAgg.get(key) || {
      sku,
      productName: lot.productName || sku,
      unit: lot.unit || 'ĐVT',
      warehouseName: whName,
      qtyOnHand: 0,
      minStockQty: Number(lot.minStockQty || 0),
      avgUnitCostVnd: Number(lot.unitCostVnd || 0),
      inventoryValueVnd: 0,
      qtyInPeriod: inQtyByKey.get(key) || 0,
      qtyOutPeriod: outQtyByKey.get(key) || 0,
      wastageQty: wastageQtyByKey.get(key) || 0,
      nearestExpiry: lot.expiryDate || '',
      riskLabel: 'Ổn định' as const,
    };
    const qOn = Number(lot.qtyOnHand || 0);
    prev.qtyOnHand += qOn;
    prev.inventoryValueVnd += qOn * Number(lot.unitCostVnd || 0);
    prev.minStockQty = Math.max(prev.minStockQty, Number(lot.minStockQty || 0));
    if (lot.expiryDate && qOn > 0 && (!prev.nearestExpiry || lot.expiryDate < prev.nearestExpiry)) {
      prev.nearestExpiry = lot.expiryDate;
    }
    invAgg.set(key, prev);
  }

  let lowStockCount = 0;
  let nearExpiryCount = 0;
  const inventoryRows: InventorySkuSummaryRow[] = Array.from(invAgg.values())
    .map((r) => {
      const avgCost = r.qtyOnHand > 0 ? r.inventoryValueVnd / r.qtyOnHand : r.avgUnitCostVnd;
      let riskLabel: InventorySkuSummaryRow['riskLabel'] = 'Ổn định';
      if (r.qtyOnHand <= 0) {
        riskLabel = 'Hết hàng';
        lowStockCount++;
      } else if (r.nearestExpiry && r.nearestExpiry < todayIso) {
        riskLabel = 'Quá hạn';
        nearExpiryCount++;
      } else if (r.nearestExpiry && r.nearestExpiry <= in30DaysIso) {
        riskLabel = 'Cận date';
        nearExpiryCount++;
      } else if (r.minStockQty > 0 && r.qtyOnHand <= r.minStockQty) {
        riskLabel = 'Sắp hết';
        lowStockCount++;
      }
      return { ...r, avgUnitCostVnd: avgCost, riskLabel };
    })
    .sort((a, b) => b.inventoryValueVnd - a.inventoryValueVnd);

  const stocktakes = (state.stocktakes || []).filter((st) =>
    inDateRange(st.date || st.createdAt, filters.dateFrom, filters.dateTo)
  );
  const stocktakeNetVarianceVnd = stocktakes.reduce((s, st) => s + Number(st.netVarianceVnd || 0), 0);
  const branchTransferCount = (state.warehouseTransfers || []).filter(
    (tr) => tr.direction === 'internal_transfer' && inDateRange(tr.createdAt, filters.dateFrom, filters.dateTo)
  ).length;

  const totalInventoryValueVnd = inventoryRows.reduce((s, r) => s + r.inventoryValueVnd, 0);
  const totalUnitsOnHand = inventoryRows.reduce((s, r) => s + r.qtyOnHand, 0);
  const totalInQty = inventoryRows.reduce((s, r) => s + r.qtyInPeriod, 0);
  const totalOutQty = inventoryRows.reduce((s, r) => s + r.qtyOutPeriod, 0);

  // 3. Procurement & Vendors
  const apByVendor = new Map<string, number>();
  for (const d of state.debtEntries || []) {
    if (d.type === 'payable' && d.remainingAmountVnd > 0) {
      apByVendor.set(d.partnerName, (apByVendor.get(d.partnerName) || 0) + Number(d.remainingAmountVnd));
    }
  }
  const returnByVendor = new Map<string, number>();
  let totalPurchaseReturnVnd = 0;
  for (const prt of state.purchaseReturns || []) {
    if (!inDateRange(prt.createdAt, filters.dateFrom, filters.dateTo)) continue;
    const v = Number(prt.totalDebitNoteVnd || 0);
    totalPurchaseReturnVnd += v;
    returnByVendor.set(prt.vendorName, (returnByVendor.get(prt.vendorName) || 0) + v);
  }

  const vendorMap = new Map<string, ProcurementVendorRow>();
  let totalPoVnd = 0;
  let totalReceivedVnd = 0;
  let poCount = 0;

  for (const rfq of state.rfqs || []) {
    if (!inDateRange(rfq.createdAt, filters.dateFrom, filters.dateTo)) continue;
    const vendorName = rfq.vendorName || rfq.quotes?.[0]?.vendorName || 'Nhà cung cấp chưa chọn';
    if (q && !normalizeText(`${rfq.code} ${vendorName} ${rfq.itemName}`).includes(q)) continue;

    const orderedQty =
      Array.isArray(rfq.lines) && rfq.lines.length > 0
        ? rfq.lines.reduce((s, l) => s + Number(l.qty || 0), 0)
        : Number(rfq.poQty || rfq.requestedQty || 0);
    const receivedQty = Number(rfq.receivedQty || 0);
    const poVal = Number(rfq.totalVnd || orderedQty * Number(rfq.poUnitPriceVnd || 0));
    const recVal = Number(rfq.actualReceivedTotalVnd || (receivedQty > 0 ? receivedQty * Number(rfq.poUnitPriceVnd || 0) : 0));

    poCount++;
    totalPoVnd += poVal;
    totalReceivedVnd += recVal;

    const prev = vendorMap.get(vendorName) || {
      vendorName,
      poCount: 0,
      orderedQty: 0,
      receivedQty: 0,
      fillRatePct: 0,
      totalPoValueVnd: 0,
      actualReceivedVnd: 0,
      returnValueVnd: returnByVendor.get(vendorName) || 0,
      apRemainingVnd: apByVendor.get(vendorName) || 0,
      matchedCount: 0,
    };
    prev.poCount += 1;
    prev.orderedQty += orderedQty;
    prev.receivedQty += receivedQty;
    prev.totalPoValueVnd += poVal;
    prev.actualReceivedVnd += recVal;
    if (rfq.status === 'matched_paid' || rfq.status === 'received') prev.matchedCount += 1;
    vendorMap.set(vendorName, prev);
  }

  const procurementRows = Array.from(vendorMap.values())
    .map((v) => ({
      ...v,
      fillRatePct: v.orderedQty > 0 ? Math.min(100, (v.receivedQty / v.orderedQty) * 100) : 0,
    }))
    .sort((a, b) => b.totalPoValueVnd - a.totalPoValueVnd);

  const totalLandedCostVnd = (state.landedCosts || [])
    .filter((lc) => inDateRange(lc.createdAt, filters.dateFrom, filters.dateTo))
    .reduce((s, lc) => s + Number(lc.totalCostVnd || 0), 0);
  const prPendingCount = (state.purchaseRequisitions || []).filter(
    (pr) => pr.status === 'pending'
  ).length;
  const sumOrdered = procurementRows.reduce((s, v) => s + v.orderedQty, 0);
  const sumReceived = procurementRows.reduce((s, v) => s + v.receivedQty, 0);
  const avgFillRatePct = sumOrdered > 0 ? Math.min(100, (sumReceived / sumOrdered) * 100) : 0;

  // 4. DMS Routes, Delivery & COD
  const routeDeliveryRows: RouteDeliveryRow[] = [];
  let dmsTotalVisits = 0;
  let dmsCheckedInVisits = 0;
  let dmsOrderValueVnd = 0;
  let dmsRouteCount = 0;

  for (const r of state.dmsRoutes || []) {
    if (!inDateRange(r.date || r.createdAt, filters.dateFrom, filters.dateTo)) continue;
    if (filters.employee !== 'all' && filters.employee && r.salesRepName !== filters.employee) continue;
    if (q && !normalizeText(`${r.code} ${r.routeName} ${r.salesRepName}`).includes(q)) continue;

    const visits = r.visits || [];
    const checkedIn = visits.filter((v) => v.status === 'checked_in' || v.status === 'ordered').length;
    const ordVal = visits.reduce((s, v) => s + Number(v.orderTotalVnd || 0), 0);
    dmsTotalVisits += visits.length;
    dmsCheckedInVisits += checkedIn;
    dmsOrderValueVnd += ordVal;
    dmsRouteCount++;

    routeDeliveryRows.push({
      kind: 'dms_route',
      code: r.code,
      name: r.routeName,
      staffName: r.salesRepName || 'Sales DMS',
      regionOrHub: r.dayOfWeek || 'Tuyến DMS',
      date: normDate(r.date || r.createdAt),
      plannedStops: visits.length,
      completedStops: checkedIn,
      completionPct: visits.length > 0 ? (checkedIn / visits.length) * 100 : 0,
      distanceKm: 0,
      orderOrCodExpectedVnd: ordVal,
      codCollectedVnd: ordVal,
      codRemittedVnd: ordVal,
      varianceVnd: 0,
      status: checkedIn >= visits.length && visits.length > 0 ? 'Hoàn thành tuyến' : 'Đang đi tuyến',
    });
  }

  let tripCount = 0;
  let totalDistanceKm = 0;
  let totalFuelCostVnd = 0;
  let codExpectedVnd = 0;
  let codCollectedVnd = 0;
  let codRemittedVnd = 0;

  for (const t of state.deliveryTrips || []) {
    if (!inDateRange(t.date || t.createdAt, filters.dateFrom, filters.dateTo)) continue;
    if (filters.employee !== 'all' && filters.employee && t.driverName !== filters.employee) continue;
    if (q && !normalizeText(`${t.code} ${t.driverName} ${t.originName} ${t.vehiclePlate}`).includes(q)) continue;

    const stops = t.stops || [];
    const deliveredStops = stops.filter((st) => st.status === 'delivered').length;
    const exp = Number(t.totalCodExpectedVnd || 0);
    const col = Number(t.totalCodCollectedVnd || 0);
    const rem = Number(t.codRemittedToAdminVnd || 0);

    tripCount++;
    totalDistanceKm += Number(t.totalDistanceKm || 0);
    totalFuelCostVnd += Number(t.estimatedFuelCostVnd || 0);
    codExpectedVnd += exp;
    codCollectedVnd += col;
    codRemittedVnd += rem;

    routeDeliveryRows.push({
      kind: 'delivery_trip',
      code: t.code,
      name: `Chuyến giao ${t.vehiclePlate || 'Xe nội bộ'} (${t.originName})`,
      staffName: t.driverName || 'Tài xế giao nhận',
      regionOrHub: t.originName,
      date: normDate(t.date || t.createdAt),
      plannedStops: stops.length,
      completedStops: deliveredStops,
      completionPct: stops.length > 0 ? (deliveredStops / stops.length) * 100 : 0,
      distanceKm: Number(t.totalDistanceKm || 0),
      orderOrCodExpectedVnd: exp,
      codCollectedVnd: col,
      codRemittedVnd: rem,
      varianceVnd: Math.max(0, col - rem),
      status:
        t.status === 'completed'
          ? 'Hoàn tất POD'
          : t.status === 'in_progress'
            ? 'Đang giao'
            : t.status === 'cancelled'
              ? 'Đã hủy'
              : 'Chờ xuất phát',
    });
  }

  // 5. Contracts & E-Sign
  const contractRows: UnifiedContractRow[] = [];
  let franchiseCount = 0;
  let totalCreditLimitVnd = 0;
  for (const fc of state.franchiseContracts || []) {
    franchiseCount++;
    totalCreditLimitVnd += Number(fc.creditLimitVnd || 0);
    contractRows.push({
      id: fc.id,
      code: fc.code,
      category: 'Nhượng quyền / Đại lý',
      title: `HĐ ${fc.partnerType === 'franchise' ? 'Nhượng quyền' : 'Đại lý Phân phối'} — ${fc.partnerName}`,
      counterparty: fc.partnerName,
      regionOrDept: fc.branchOrRegion || 'Toàn quốc',
      valueOrLimitVnd: Number(fc.creditLimitVnd || fc.rebateTargetVnd || 0),
      startDate: normDate(fc.createdAt),
      endDate: fc.lastSettledPeriod || 'Hiệu lực',
      statusLabel: fc.creditLocked ? 'Khóa hạn mức' : fc.status === 'active' ? 'Đang hiệu lực' : fc.status,
      isAttention: Boolean(fc.creditLocked || fc.status !== 'active'),
    });
  }

  let esignSignedCount = 0;
  let esignPendingCount = 0;
  for (const doc of state.esignDocs || []) {
    if (doc.status === 'signed') esignSignedCount++;
    else if (doc.status === 'pending') esignPendingCount++;
    contractRows.push({
      id: doc.id,
      code: doc.code,
      category: 'Ký số điện tử',
      title: doc.title,
      counterparty: doc.counterpartyName,
      regionOrDept: doc.docType || 'Văn bản ký số',
      valueOrLimitVnd: 0,
      startDate: normDate(doc.createdAt),
      endDate: normDate(doc.signedAt) || 'Chờ ký',
      statusLabel:
        doc.status === 'signed' ? 'Đã ký SHA-256' : doc.status === 'declined' ? 'Đã từ chối' : 'Chờ ký duyệt',
      isAttention: doc.status === 'pending' || doc.status === 'declined',
    });
  }

  let hrActiveCount = 0;
  for (const hc of state.employeeContracts || []) {
    if (hc.status === 'active') hrActiveCount++;
    contractRows.push({
      id: hc.employeeCode,
      code: hc.employeeCode,
      category: 'Hợp đồng Lao động',
      title: `${hc.fullName} — ${hc.title}`,
      counterparty: hc.fullName,
      regionOrDept: hc.department,
      valueOrLimitVnd: Number(hc.baseSalaryVnd || 0),
      startDate: normDate(hc.startDate),
      endDate: normDate(hc.endDate) || 'Không thời hạn',
      statusLabel: hc.status === 'active' ? 'Đang làm việc' : hc.status,
      isAttention: hc.status !== 'active',
    });
  }

  let rentalCount = 0;
  for (const rb of state.rentals || []) {
    rentalCount++;
    contractRows.push({
      id: rb.id,
      code: rb.code,
      category: 'Cho thuê thiết bị',
      title: `Cho thuê ${rb.assetName} (${rb.assetCode})`,
      counterparty: rb.customerName,
      regionOrDept: rb.customerPhone || 'Khách thuê',
      valueOrLimitVnd: Number(rb.totalRentalVnd || 0),
      startDate: normDate(rb.startDate),
      endDate: normDate(rb.endDate),
      statusLabel: rb.status,
      isAttention:
        rb.status === 'cancelled' ||
        (rb.status === 'checked_out' && Boolean(normDate(rb.endDate) && normDate(rb.endDate) < todayIso)),
    });
  }

  const filteredContracts = contractRows.filter((c) => {
    if (q && !normalizeText(`${c.code} ${c.title} ${c.counterparty} ${c.regionOrDept} ${c.category}`).includes(q)) {
      return false;
    }
    return true;
  });

  // 6. Cash, Treasury, Debt & Accounting
  const cashInByVault = new Map<string, number>();
  const cashOutByVault = new Map<string, number>();
  let periodCashInVnd = 0;
  let periodCashOutVnd = 0;

  for (const tx of state.cashTransactions || []) {
    if (!inDateRange(tx.date || tx.createdAt, filters.dateFrom, filters.dateTo)) continue;
    const amt = Number(tx.amountVnd || 0);
    if (tx.direction === 'in') {
      cashInByVault.set(tx.vaultId, (cashInByVault.get(tx.vaultId) || 0) + amt);
      periodCashInVnd += amt;
    } else {
      cashOutByVault.set(tx.vaultId, (cashOutByVault.get(tx.vaultId) || 0) + amt);
      periodCashOutVnd += amt;
    }
  }

  const vaultRows: VaultCashflowRow[] = (state.cashVaults || [])
    .filter((v) => !q || normalizeText(`${v.code} ${v.name} ${v.custodianName}`).includes(q))
    .map((v) => {
      const cIn = cashInByVault.get(v.id) || 0;
      const cOut = cashOutByVault.get(v.id) || 0;
      const bal = Number(v.currentBalanceVnd || 0);
      const lim = Number(v.floatLimitVnd || 0);
      return {
        id: v.id,
        code: v.code,
        name: v.name,
        accountCode: v.accountCode,
        custodian: v.custodianName || 'Thủ quỹ',
        openingVnd: Number(v.openingBalanceVnd || 0),
        cashInVnd: cIn,
        cashOutVnd: cOut,
        netFlowVnd: cIn - cOut,
        currentBalanceVnd: bal,
        floatLimitVnd: lim,
        overLimit: lim > 0 && bal > lim,
      };
    })
    .sort((a, b) => b.currentBalanceVnd - a.currentBalanceVnd);

  const cash111Vnd = (state.cashVaults || [])
    .filter((v) => v.accountCode === '111')
    .reduce((s, v) => s + Number(v.currentBalanceVnd || 0), 0);
  const bank112Vnd = (state.cashVaults || [])
    .filter((v) => v.accountCode === '112')
    .reduce((s, v) => s + Number(v.currentBalanceVnd || 0), 0);
  const pendingRemittancesVnd = (state.storeRemittances || [])
    .filter((rm) => rm.status === 'pending_confirm')
    .reduce((s, rm) => s + Number(rm.amountVnd || 0), 0);

  let arTotalRemainingVnd = 0;
  let arOverdueVnd = 0;
  let apTotalRemainingVnd = 0;
  for (const d of state.debtEntries || []) {
    const rem = Number(d.remainingAmountVnd || 0);
    if (d.type === 'receivable') {
      arTotalRemainingVnd += rem;
      if (rem > 0 && normDate(d.dueDate) && normDate(d.dueDate) < todayIso) {
        arOverdueVnd += rem;
      }
    } else {
      apTotalRemainingVnd += rem;
    }
  }

  const vatOutputVnd = (state.vatInvoices || [])
    .filter((v) => v.status === 'issued' && inDateRange(v.issueDate, filters.dateFrom, filters.dateTo))
    .reduce((s, v) => s + Number(v.vatAmountVnd || 0), 0);
  const vatInputVnd = (state.purchaseVatInvoices || [])
    .filter((v) => v.status !== 'rejected' && v.status !== 'cancelled' && inDateRange(v.invoiceDate, filters.dateFrom, filters.dateTo))
    .reduce((s, v) => s + Number(v.vatAmountVnd || 0), 0);

  const fixedAssetNbvVnd = (state.fixedAssets || []).reduce((s, a) => s + Number(a.netBookValueVnd || 0), 0);
  const budgetPlannedVnd = (state.budgets || []).reduce((s, b) => s + Number(b.plannedVnd || 0), 0);
  const budgetActualVnd = (state.budgets || []).reduce((s, b) => s + Number(b.actualVnd || 0), 0);

  // 7. Production, Roasting, QC & Maintenance
  const mos = (state.manufacturingOrders || []).filter((m) =>
    inDateRange(m.createdAt || m.dueDate, filters.dateFrom, filters.dateTo)
  );
  const qcList = state.qcChecks || [];
  const qcPassed = qcList.filter((qc) => qc.result === 'pass').length;
  const maintOpen = (state.maintenanceRequests || []).filter((mr) => mr.stage !== 'done');

  const productionStats = {
    moCount: mos.length,
    moDoneCount: mos.filter((m) => m.status === 'done').length,
    plannedQty: mos.reduce((s, m) => s + Number(m.plannedQty || 0), 0),
    producedQty: mos.reduce((s, m) => s + Number(m.producedQty || 0), 0),
    scrapQty: mos.reduce((s, m) => s + Number(m.scrapQty || 0), 0),
    totalManufacturingCostVnd: mos.reduce((s, m) => s + Number(m.totalCostVnd || 0), 0),
    qcCount: qcList.length,
    qcPassRatePct: qcList.length > 0 ? (qcPassed / qcList.length) * 100 : 100,
    maintenanceOpenCount: maintOpen.length,
    maintenanceEstCostVnd: maintOpen.reduce((s, m) => s + Number(m.estimatedCostVnd || 0), 0),
    wastageLossVnd: totalWastageVnd,
  };

  // 8. HR, Attendance, Marketing & Governance Approvals
  const attList = (state.attendanceRecords || []).filter((a) =>
    inDateRange(a.date || a.createdAt, filters.dateFrom, filters.dateTo)
  );
  const attOnTime = attList.filter((a) => a.status === 'on_time' || a.status === 'checked_out').length;
  const attLate = attList.filter((a) => a.status === 'late' || a.lateMinutes > 0).length;
  const totalWorkedHours = attList.reduce((s, a) => s + Number(a.workedHours || 0), 0);

  const mktCampaigns = state.marketingCampaigns || [];
  const mktBudgetVnd = mktCampaigns.reduce((s, c) => s + Number(c.budgetVnd || 0), 0);
  const mktSpentVnd = mktCampaigns.reduce((s, c) => s + Number(c.spentVnd || 0), 0);
  const mktRevenueVnd = mktCampaigns.reduce((s, c) => s + Number(c.revenueAttributedVnd || 0), 0);

  const leads = state.marketingLeads || [];
  const leadsWon = leads.filter((l) => l.stage === 'won').length;
  const leadsPipelineVnd = leads.reduce((s, l) => s + Number(l.expectedValueVnd || 0), 0);

  const approvals = state.approvals || [];
  const approvalsPending = approvals.filter((a) => String(a.status || '').startsWith('pending')).length;
  const approvalsApprovedVnd = approvals
    .filter((a) => a.status === 'approved')
    .reduce((s, a) => s + Number(a.amountVnd || 0), 0);

  const hrMktGovStats = {
    employeeCount: (state.employeeProfiles || state.employeeContracts || []).length,
    attendanceRecordsCount: attList.length,
    attendanceOnTimePct: attList.length > 0 ? (attOnTime / attList.length) * 100 : 100,
    attendanceLateCount: attLate,
    totalWorkedHours,
    leavePendingCount: (state.leaveRequests || []).filter((l) => l.status === 'pending').length,
    mktCampaignCount: mktCampaigns.length,
    mktBudgetVnd,
    mktSpentVnd,
    mktRevenueVnd,
    mktRoas: mktSpentVnd > 0 ? mktRevenueVnd / mktSpentVnd : 0,
    leadsTotal: leads.length,
    leadsWon,
    leadsPipelineVnd,
    approvalsPending,
    approvalsApprovedVnd,
    auditDiffCount: (state.auditDiffLogs || []).length,
  };

  const domainScoreboard: UnifiedReportDataset['domainScoreboard'] = [
    {
      tab: 'sales',
      domain: 'Bán hàng Đa kênh & Website ROAR',
      primaryMetricLabel: 'Doanh thu thuần',
      primaryMetricValue: fmtVndCompact(totalRevenueVnd),
      secondaryDetail: `${filteredSales.length} đơn (Website ${websiteOrderCount}, SO ${soCount}, POS ${posCount}) · Biên LN ${grossMarginPct.toFixed(1)}%`,
      recordCount: filteredSales.length,
    },
    {
      tab: 'inventory',
      domain: 'Kho vận, Tồn kho & XNT FEFO',
      primaryMetricLabel: 'Giá trị tồn kho',
      primaryMetricValue: fmtVndCompact(totalInventoryValueVnd),
      secondaryDetail: `${inventoryRows.length} SKU · Nhập +${totalInQty} / Xuất -${totalOutQty} · ${lowStockCount + nearExpiryCount} cảnh báo`,
      recordCount: inventoryRows.length,
    },
    {
      tab: 'procurement',
      domain: 'Mua hàng, Nhà cung cấp & 3-Way Match',
      primaryMetricLabel: 'Giá trị đơn mua PO',
      primaryMetricValue: fmtVndCompact(totalPoVnd),
      secondaryDetail: `${poCount} PO · OTIF ${avgFillRatePct.toFixed(0)}% · PR chờ duyệt: ${prPendingCount}`,
      recordCount: poCount,
    },
    {
      tab: 'routes_delivery',
      domain: 'Đi tuyến DMS, Giao vận & Đối soát COD',
      primaryMetricLabel: 'COD Thực thu / Cần thu',
      primaryMetricValue: `${fmtVndCompact(codCollectedVnd)}`,
      secondaryDetail: `${dmsRouteCount} tuyến DMS (${dmsCheckedInVisits}/${dmsTotalVisits} điểm) · ${tripCount} chuyến giao (${totalDistanceKm} km)`,
      recordCount: routeDeliveryRows.length,
    },
    {
      tab: 'contracts',
      domain: 'Quản lý Hợp đồng, Nhượng quyền & Ký số',
      primaryMetricLabel: 'Tổng hồ sơ Hợp đồng',
      primaryMetricValue: `${filteredContracts.length} hồ sơ`,
      secondaryDetail: `${franchiseCount} Nhượng quyền · ${esignSignedCount} Ký số SHA-256 · ${hrActiveCount} HĐLĐ`,
      recordCount: filteredContracts.length,
    },
    {
      tab: 'finance_cash',
      domain: 'Thu chi, Quỹ 111/112, Công nợ & Thuế VAT',
      primaryMetricLabel: 'Tổng Quỹ 111 & NH 112',
      primaryMetricValue: fmtVndCompact(cash111Vnd + bank112Vnd),
      secondaryDetail: `Thu ${fmtVndCompact(periodCashInVnd)} · Chi ${fmtVndCompact(periodCashOutVnd)} · AR ${fmtVndCompact(arTotalRemainingVnd)}`,
      recordCount: vaultRows.length + (state.cashTransactions || []).length,
    },
    {
      tab: 'production_ops',
      domain: 'Sản xuất, Xưởng rang MRP, QC & Bảo trì',
      primaryMetricLabel: 'Giá thành Lệnh SX',
      primaryMetricValue: fmtVndCompact(productionStats.totalManufacturingCostVnd),
      secondaryDetail: `${productionStats.moDoneCount}/${productionStats.moCount} MO xong · QC đạt ${productionStats.qcPassRatePct.toFixed(0)}% · ${productionStats.maintenanceOpenCount} bảo trì mở`,
      recordCount: productionStats.moCount + productionStats.qcCount + productionStats.maintenanceOpenCount,
    },
    {
      tab: 'hr_mkt_gov',
      domain: 'Nhân sự, Chấm công QR/GPS, Marketing & Phê duyệt',
      primaryMetricLabel: 'Hiệu quả MKT & Chấm công',
      primaryMetricValue: `ROAS ${hrMktGovStats.mktRoas.toFixed(2)}x`,
      secondaryDetail: `${hrMktGovStats.employeeCount} nhân sự (đúng giờ ${hrMktGovStats.attendanceOnTimePct.toFixed(0)}%) · ${approvalsPending} phiếu chờ duyệt`,
      recordCount: hrMktGovStats.attendanceRecordsCount + mktCampaigns.length + approvals.length,
    },
  ];

  return {
    kpis: {
      totalRevenueVnd,
      totalOrdersCount: filteredSales.length,
      totalGrossProfitVnd,
      grossMarginPct,
      totalInventoryValueVnd,
      lowStockOrExpiryCount: lowStockCount + nearExpiryCount,
      totalCashBankVnd: cash111Vnd + bank112Vnd,
      totalArRemainingVnd: arTotalRemainingVnd,
      totalArOverdueVnd: arOverdueVnd,
      totalApRemainingVnd: apTotalRemainingVnd,
      totalProcurementVnd: totalPoVnd,
      totalCodExpectedVnd: codExpectedVnd,
      totalCodCollectedVnd: codCollectedVnd,
      totalActiveContracts: filteredContracts.length,
      totalPendingApprovals: approvalsPending,
      totalWastageLossVnd: totalWastageVnd,
    },
    filterOptions: {
      branches: Array.from(branchSet).sort((a, b) => a.localeCompare(b, 'vi')),
      regions: Array.from(regionSet).sort((a, b) => a.localeCompare(b, 'vi')),
      employees: Array.from(employeeSet).sort((a, b) => a.localeCompare(b, 'vi')),
      channels: Object.entries(CHANNEL_LABELS).map(([id, label]) => ({ id, label })),
    },
    salesByDimension,
    salesOverview: {
      soCount,
      posCount,
      deliveryAppCount,
      websiteOrderCount,
      quotationCount: quotations.length,
      quotationConvertedCount: quotations.filter((qt) => qt.status === 'converted').length,
      salesReturnVnd,
      totalDiscountVnd,
      avgOrderValueVnd: filteredSales.length > 0 ? totalRevenueVnd / filteredSales.length : 0,
    },
    inventoryRows,
    inventoryStats: {
      totalSkus: inventoryRows.length,
      totalUnitsOnHand,
      totalValueVnd: totalInventoryValueVnd,
      totalInQty,
      totalOutQty,
      totalWastageVnd,
      nearExpiryCount,
      lowStockCount,
      stocktakeCount: stocktakes.length,
      stocktakeNetVarianceVnd,
      branchTransferCount,
    },
    procurementRows,
    procurementStats: {
      poCount,
      prPendingCount,
      totalPoVnd,
      totalReceivedVnd,
      totalLandedCostVnd,
      totalPurchaseReturnVnd,
      avgFillRatePct,
    },
    routeDeliveryRows,
    routeStats: {
      dmsRouteCount,
      dmsTotalVisits,
      dmsCheckedInVisits,
      dmsOrderValueVnd,
      tripCount,
      totalDistanceKm,
      totalFuelCostVnd,
      codExpectedVnd,
      codCollectedVnd,
      codRemittedVnd,
      codPendingRemitVnd: Math.max(0, codCollectedVnd - codRemittedVnd),
    },
    contractRows: filteredContracts,
    contractStats: {
      total: filteredContracts.length,
      franchiseCount,
      esignSignedCount,
      esignPendingCount,
      hrActiveCount,
      rentalCount,
      totalCreditLimitVnd,
    },
    vaultRows,
    financeStats: {
      cash111Vnd,
      bank112Vnd,
      periodCashInVnd,
      periodCashOutVnd,
      pendingRemittancesVnd,
      arTotalRemainingVnd,
      arOverdueVnd,
      apTotalRemainingVnd,
      vatOutputVnd,
      vatInputVnd,
      journalCount: (state.journalEntries || []).length,
      fixedAssetNbvVnd,
      budgetPlannedVnd,
      budgetActualVnd,
    },
    productionStats,
    hrMktGovStats,
    domainScoreboard,
  };
}

export function exportUnifiedMasterWorkbookExcel(
  dataset: UnifiedReportDataset,
  salesDimension: SalesGroupingDimension,
  filters: UnifiedReportFilters
): void {
  const wb = XLSX.utils.book_new();
  const stamp = new Date().toISOString().slice(0, 10);

  const summaryRows = dataset.domainScoreboard.map((d) => ({
    'Phân hệ': d.domain,
    'Chỉ tiêu trọng tâm': d.primaryMetricLabel,
    'Giá trị': d.primaryMetricValue,
    'Diễn giải chi tiết': d.secondaryDetail,
    'Số bản ghi': d.recordCount,
    'Kỳ lọc': filters.dateFrom || filters.dateTo ? `${filters.dateFrom || '...'} → ${filters.dateTo || stamp}` : 'Toàn bộ',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), '01_TongHop_360');

  const mapSales = (rows: SalesDimensionRow[], colName: string) =>
    rows.length > 0
      ? rows.map((r) => ({
          [colName]: r.label,
          'Phân nhóm phụ': r.subLabel || '',
          'Số đơn': r.orderCount,
          'SL bán': r.qtySold,
          'Doanh thu gộp (VNĐ)': Math.round(r.grossRevenueVnd),
          'Chiết khấu (VNĐ)': Math.round(r.discountVnd),
          'Doanh thu thuần (VNĐ)': Math.round(r.netRevenueVnd),
          'Giá vốn ước tính (VNĐ)': Math.round(r.estimatedCogsVnd),
          'Lãi gộp (VNĐ)': Math.round(r.grossProfitVnd),
          'Biên LN (%)': Number(r.grossMarginPct.toFixed(1)),
          'Đã thu (VNĐ)': Math.round(r.paidVnd),
          'Còn nợ (VNĐ)': Math.round(r.unpaidVnd),
          'Tỷ trọng (%)': Number(r.sharePct.toFixed(1)),
        }))
      : [{ 'Ghi chú': 'Chưa có dữ liệu bán hàng trong kỳ lọc' }];

  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(mapSales(dataset.salesByDimension.branch, 'Chi nhánh / Kho')), '02_BH_ChiNhanh');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(mapSales(dataset.salesByDimension.employee, 'Nhân viên / Thu ngân')), '03_BH_NhanVien');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(mapSales(dataset.salesByDimension.route, 'Tuyến bán hàng')), '04_BH_TheoTuyen');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(mapSales(dataset.salesByDimension.region, 'Địa bàn / Khu vực')), '05_BH_DiaBan');

  const invRows =
    dataset.inventoryRows.length > 0
      ? dataset.inventoryRows.map((r) => ({
          'SKU': r.sku,
          'Sản phẩm': r.productName,
          'Kho': r.warehouseName,
          'ĐVT': r.unit,
          'Tồn hiện tại': r.qtyOnHand,
          'Tồn tối thiểu': r.minStockQty,
          'Nhập kỳ': r.qtyInPeriod,
          'Xuất kỳ': r.qtyOutPeriod,
          'Hao hụt': r.wastageQty,
          'Đơn giá bình quân': Math.round(r.avgUnitCostVnd),
          'Giá trị tồn (VNĐ)': Math.round(r.inventoryValueVnd),
          'HSD gần nhất': r.nearestExpiry,
          'Cảnh báo': r.riskLabel,
        }))
      : [{ 'Ghi chú': 'Chưa có dữ liệu tồn kho' }];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(invRows), '06_Kho_TonKho_XNT');

  const procRows =
    dataset.procurementRows.length > 0
      ? dataset.procurementRows.map((p) => ({
          'Nhà cung cấp': p.vendorName,
          'Số PO': p.poCount,
          'SL đặt mua': p.orderedQty,
          'SL đã nhập': p.receivedQty,
          'Tỷ lệ giao đủ (%)': Number(p.fillRatePct.toFixed(1)),
          'Giá trị PO (VNĐ)': Math.round(p.totalPoValueVnd),
          'Thực nhập (VNĐ)': Math.round(p.actualReceivedVnd),
          'Trả hàng NCC (VNĐ)': Math.round(p.returnValueVnd),
          'Công nợ 331 còn lại': Math.round(p.apRemainingVnd),
        }))
      : [{ 'Ghi chú': 'Chưa có dữ liệu mua hàng' }];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(procRows), '07_MuaHang_NCC');

  const rtRows =
    dataset.routeDeliveryRows.length > 0
      ? dataset.routeDeliveryRows.map((r) => ({
          'Loại': r.kind === 'dms_route' ? 'Tuyến DMS' : 'Chuyến giao vận',
          'Mã': r.code,
          'Tên tuyến / Chuyến': r.name,
          'Nhân sự / Tài xế': r.staffName,
          'Địa bàn / Kho xuất': r.regionOrHub,
          'Ngày': r.date,
          'Hoàn thành / Kế hoạch': `${r.completedStops}/${r.plannedStops}`,
          'Cự ly (km)': r.distanceKm,
          'Doanh số / COD dự kiến': Math.round(r.orderOrCodExpectedVnd),
          'COD Thực thu': Math.round(r.codCollectedVnd),
          'Đã nộp Admin': Math.round(r.codRemittedVnd),
          'Chênh lệch COD': Math.round(r.varianceVnd),
          'Trạng thái': r.status,
        }))
      : [{ 'Ghi chú': 'Chưa có dữ liệu đi tuyến & giao vận' }];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rtRows), '08_DiTuyen_GiaoVan');

  const ctRows =
    dataset.contractRows.length > 0
      ? dataset.contractRows.map((c) => ({
          'Mã HĐ': c.code,
          'Nhóm Hợp đồng': c.category,
          'Tiêu đề': c.title,
          'Đối tác / Nhân sự': c.counterparty,
          'Địa bàn / Phòng ban': c.regionOrDept,
          'Giá trị / Hạn mức (VNĐ)': Math.round(c.valueOrLimitVnd),
          'Ngày hiệu lực': c.startDate,
          'Hết hạn / Ký': c.endDate,
          'Trạng thái': c.statusLabel,
        }))
      : [{ 'Ghi chú': 'Chưa có hồ sơ hợp đồng' }];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ctRows), '09_HopDong_KySo');

  const cashRows =
    dataset.vaultRows.length > 0
      ? dataset.vaultRows.map((v) => ({
          'Mã Quỹ': v.code,
          'Tên Quỹ / TK Ngân hàng': v.name,
          'TK Kế toán': v.accountCode,
          'Người phụ trách': v.custodian,
          'Số dư đầu kỳ': Math.round(v.openingVnd),
          'Thu trong kỳ': Math.round(v.cashInVnd),
          'Chi trong kỳ': Math.round(v.cashOutVnd),
          'Thu - Chi ròng': Math.round(v.netFlowVnd),
          'Tồn quỹ hiện tại': Math.round(v.currentBalanceVnd),
          'Hạn mức két': Math.round(v.floatLimitVnd),
          'Cảnh báo': v.overLimit ? 'Vượt hạn mức két' : 'An toàn',
        }))
      : [{ 'Ghi chú': 'Chưa có dữ liệu quỹ tiền mặt / ngân hàng' }];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(cashRows), '10_ThuChi_QuyTien');

  XLSX.writeFile(wb, `ROAR_Coffee_BaoCao_TongHop_360_${salesDimension}_${stamp}.xlsx`);
}

function escHtml(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function printUnifiedExecutiveReport(
  dataset: UnifiedReportDataset,
  activeTab: UnifiedReportTabId,
  salesDimension: SalesGroupingDimension,
  filters: UnifiedReportFilters
): void {
  if (typeof window === 'undefined') return;
  const brand = loadPrintBrandConfig();
  const stamp = new Date().toISOString().slice(0, 10);
  const periodLabel =
    filters.dateFrom || filters.dateTo
      ? `${filters.dateFrom || 'Đầu kỳ'} → ${filters.dateTo || stamp}`
      : 'Toàn bộ dữ liệu đến hiện tại';

  const tabTitleMap: Record<UnifiedReportTabId, string> = {
    executive: 'BÁO CÁO TỔNG HỢP ĐIỀU HÀNH TOÀN DOANH NGHIỆP (360°)',
    sales: `BÁO CÁO BÁN HÀNG ĐA CHIỀU (THEO ${salesDimension.toUpperCase()})`,
    inventory: 'BÁO CÁO KHO VẬN, TỒN KHO & NHẬP-XUẤT-TỒN (FEFO)',
    procurement: 'BÁO CÁO MUA HÀNG, NHÀ CUNG CẤP & ĐỐI KHỚP 3 CHIỀU',
    routes_delivery: 'BÁO CÁO ĐI TUYẾN DMS, GIAO VẬN & ĐỐI SOÁT COD',
    contracts: 'BÁO CÁO QUẢN LÝ HỢP ĐỒNG, NHƯỢNG QUYỀN & KÝ SỐ',
    finance_cash: 'BÁO CÁO THU CHI, QUỸ TIỀN MẶT (111), NGÂN HÀNG (112) & CÔNG NỢ',
    production_ops: 'BÁO CÁO SẢN XUẤT, XƯỞNG RANG, QC & BẢO TRÌ THIẾT BỊ',
    hr_mkt_gov: 'BÁO CÁO NHÂN SỰ, CHẤM CÔNG QR/GPS, MARKETING & PHÊ DUYỆT',
  };

  let tableHtml = '';
  if (activeTab === 'sales') {
    const rows = dataset.salesByDimension[salesDimension] || [];
    tableHtml = `
      <table>
        <thead>
          <tr><th>Tiêu chí phân tích</th><th class="num">Số đơn</th><th class="num">SL bán</th><th class="num">Doanh thu thuần</th><th class="num">Giá vốn</th><th class="num">Lãi gộp</th><th class="num">Biên LN</th><th class="num">Tỷ trọng</th></tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (r) =>
                `<tr><td><strong>${escHtml(r.label)}</strong>${r.subLabel ? `<br/><span style="font-size:10px;color:#64748b">${escHtml(r.subLabel)}</span>` : ''}</td><td class="num">${r.orderCount}</td><td class="num">${r.qtySold.toLocaleString('vi-VN')}</td><td class="num"><strong>${escHtml(fmtVndCompact(r.netRevenueVnd))}</strong></td><td class="num">${escHtml(fmtVndCompact(r.estimatedCogsVnd))}</td><td class="num">${escHtml(fmtVndCompact(r.grossProfitVnd))}</td><td class="num">${r.grossMarginPct.toFixed(1)}%</td><td class="num">${r.sharePct.toFixed(1)}%</td></tr>`
            )
            .join('') || '<tr><td colspan="8" style="text-align:center;color:#64748b;">Chưa có dữ liệu trong kỳ lọc.</td></tr>'}
        </tbody>
      </table>`;
  } else if (activeTab === 'inventory') {
    tableHtml = `
      <table>
        <thead>
          <tr><th>SKU / Sản phẩm</th><th>Kho</th><th class="num">Tồn hiện tại</th><th class="num">Nhập kỳ</th><th class="num">Xuất kỳ</th><th class="num">Giá trị tồn</th><th>HSD gần nhất</th><th>Trạng thái</th></tr>
        </thead>
        <tbody>
          ${dataset.inventoryRows
            .slice(0, 80)
            .map(
              (r) =>
                `<tr><td><strong>${escHtml(r.sku)}</strong> · ${escHtml(r.productName)}</td><td>${escHtml(r.warehouseName)}</td><td class="num">${r.qtyOnHand.toLocaleString('vi-VN')} ${escHtml(r.unit)}</td><td class="num">${r.qtyInPeriod.toLocaleString('vi-VN')}</td><td class="num">${r.qtyOutPeriod.toLocaleString('vi-VN')}</td><td class="num"><strong>${escHtml(fmtVndCompact(r.inventoryValueVnd))}</strong></td><td>${escHtml(r.nearestExpiry)}</td><td>${escHtml(r.riskLabel)}</td></tr>`
            )
            .join('') || '<tr><td colspan="8" style="text-align:center;color:#64748b;">Chưa có dữ liệu tồn kho.</td></tr>'}
        </tbody>
      </table>`;
  } else if (activeTab === 'procurement') {
    tableHtml = `
      <table>
        <thead>
          <tr><th>Nhà cung cấp</th><th class="num">Số PO</th><th class="num">SL đặt / Nhập</th><th class="num">Tỷ lệ giao</th><th class="num">Giá trị PO</th><th class="num">Thực nhập</th><th class="num">Công nợ 331</th></tr>
        </thead>
        <tbody>
          ${dataset.procurementRows
            .map(
              (p) =>
                `<tr><td><strong>${escHtml(p.vendorName)}</strong></td><td class="num">${p.poCount}</td><td class="num">${p.orderedQty.toLocaleString('vi-VN')} / ${p.receivedQty.toLocaleString('vi-VN')}</td><td class="num">${p.fillRatePct.toFixed(0)}%</td><td class="num"><strong>${escHtml(fmtVndCompact(p.totalPoValueVnd))}</strong></td><td class="num">${escHtml(fmtVndCompact(p.actualReceivedVnd))}</td><td class="num">${escHtml(fmtVndCompact(p.apRemainingVnd))}</td></tr>`
            )
            .join('') || '<tr><td colspan="7" style="text-align:center;color:#64748b;">Chưa có đơn mua hàng.</td></tr>'}
        </tbody>
      </table>`;
  } else if (activeTab === 'routes_delivery') {
    tableHtml = `
      <table>
        <thead>
          <tr><th>Mã</th><th>Tuyến / Chuyến giao</th><th>Nhân sự / Tài xế</th><th class="num">Điểm đạt</th><th class="num">Cự ly</th><th class="num">COD Dự kiến</th><th class="num">COD Thực thu</th><th class="num">Chênh lệch</th></tr>
        </thead>
        <tbody>
          ${dataset.routeDeliveryRows
            .map(
              (r) =>
                `<tr><td><strong>${escHtml(r.code)}</strong></td><td>${escHtml(r.name)}</td><td>${escHtml(r.staffName)}</td><td class="num">${r.completedStops}/${r.plannedStops}</td><td class="num">${r.distanceKm} km</td><td class="num">${escHtml(fmtVndCompact(r.orderOrCodExpectedVnd))}</td><td class="num"><strong>${escHtml(fmtVndCompact(r.codCollectedVnd))}</strong></td><td class="num">${escHtml(fmtVndCompact(r.varianceVnd))}</td></tr>`
            )
            .join('') || '<tr><td colspan="8" style="text-align:center;color:#64748b;">Chưa có tuyến DMS hoặc chuyến giao hàng.</td></tr>'}
        </tbody>
      </table>`;
  } else if (activeTab === 'contracts') {
    tableHtml = `
      <table>
        <thead>
          <tr><th>Mã HĐ</th><th>Nhóm</th><th>Tiêu đề & Đối tác</th><th>Địa bàn / Phòng ban</th><th class="num">Giá trị / Hạn mức</th><th>Hiệu lực</th><th>Trạng thái</th></tr>
        </thead>
        <tbody>
          ${dataset.contractRows
            .map(
              (c) =>
                `<tr><td><strong>${escHtml(c.code)}</strong></td><td>${escHtml(c.category)}</td><td>${escHtml(c.title)}</td><td>${escHtml(c.regionOrDept)}</td><td class="num">${escHtml(fmtVndCompact(c.valueOrLimitVnd))}</td><td>${escHtml(c.startDate)} → ${escHtml(c.endDate)}</td><td>${escHtml(c.statusLabel)}</td></tr>`
            )
            .join('') || '<tr><td colspan="7" style="text-align:center;color:#64748b;">Chưa có hồ sơ hợp đồng.</td></tr>'}
        </tbody>
      </table>`;
  } else if (activeTab === 'finance_cash') {
    tableHtml = `
      <table>
        <thead>
          <tr><th>Mã Quỹ / TK</th><th>Tên Quỹ / Ngân hàng</th><th>TK</th><th>Phụ trách</th><th class="num">Thu trong kỳ</th><th class="num">Chi trong kỳ</th><th class="num">Tồn hiện tại</th></tr>
        </thead>
        <tbody>
          ${dataset.vaultRows
            .map(
              (v) =>
                `<tr><td><strong>${escHtml(v.code)}</strong></td><td>${escHtml(v.name)}</td><td>${escHtml(v.accountCode)}</td><td>${escHtml(v.custodian)}</td><td class="num">${escHtml(fmtVndCompact(v.cashInVnd))}</td><td class="num">${escHtml(fmtVndCompact(v.cashOutVnd))}</td><td class="num"><strong>${escHtml(fmtVndCompact(v.currentBalanceVnd))}</strong></td></tr>`
            )
            .join('') || '<tr><td colspan="7" style="text-align:center;color:#64748b;">Chưa có quỹ tiền mặt / ngân hàng.</td></tr>'}
        </tbody>
      </table>`;
  } else {
    tableHtml = `
      <table>
        <thead>
          <tr><th>Phân hệ Hoạt động</th><th>Chỉ tiêu trọng tâm</th><th class="num">Giá trị ghi nhận</th><th>Tóm tắt chi tiết</th></tr>
        </thead>
        <tbody>
          ${dataset.domainScoreboard
            .map(
              (d) =>
                `<tr><td><strong>${escHtml(d.domain)}</strong></td><td>${escHtml(d.primaryMetricLabel)}</td><td class="num"><strong>${escHtml(d.primaryMetricValue)}</strong></td><td>${escHtml(d.secondaryDetail)}</td></tr>`
            )
            .join('')}
        </tbody>
      </table>`;
  }

  const bodyHtml = `
    <div class="doc-header">
      <div>
        <div class="brand">${escHtml(brand.companyName || 'CÔNG TY TNHH ROAR COFFEE VIỆT NAM')}</div>
        <div class="brand-sub">MST: ${escHtml(brand.taxCode || '0318889990')} · Hệ thống Quản trị Doanh nghiệp ROAR COFFEE® ERP</div>
      </div>
      <div class="meta-right">
        <div class="code-badge">BC-360-${stamp.replace(/-/g, '')}</div>
        <div>Kỳ báo cáo: <strong>${escHtml(periodLabel)}</strong></div>
        <div>Ngày xuất: <strong>${escHtml(new Date().toLocaleString('vi-VN'))}</strong></div>
      </div>
    </div>
    <h1>${escHtml(tabTitleMap[activeTab])}</h1>
    <div class="info-grid">
      <div class="info-row"><span class="info-label">Doanh thu thuần:</span><span class="info-val"><strong>${escHtml(fmtVndCompact(dataset.kpis.totalRevenueVnd))}</strong> (${dataset.kpis.totalOrdersCount} đơn)</span></div>
      <div class="info-row"><span class="info-label">Giá trị tồn kho:</span><span class="info-val"><strong>${escHtml(fmtVndCompact(dataset.kpis.totalInventoryValueVnd))}</strong></span></div>
      <div class="info-row"><span class="info-label">Tồn Quỹ 111 & NH 112:</span><span class="info-val"><strong>${escHtml(fmtVndCompact(dataset.kpis.totalCashBankVnd))}</strong></span></div>
      <div class="info-row"><span class="info-label">Công nợ AR 131 / AP 331:</span><span class="info-val">${escHtml(fmtVndCompact(dataset.kpis.totalArRemainingVnd))} / ${escHtml(fmtVndCompact(dataset.kpis.totalApRemainingVnd))}</span></div>
    </div>
    ${tableHtml}
    <div class="sig-grid">
      <div><strong>NGƯỜI LẬP BÁO CÁO</strong><div class="sig-box"></div></div>
      <div><strong>KẾ TOÁN TRƯỞNG / CFO</strong><div class="sig-box"></div></div>
      <div><strong>TỔNG GIÁM ĐỐC (CEO)</strong><div class="sig-box"></div></div>
    </div>
  `;

  const detail: ErpPrintPreviewPayload = {
    title: `ROAR_Coffee_BaoCao_${activeTab}_${stamp}`,
    bodyHtml,
    preferredSize: 'A4',
    docType: 'report',
  };
  window.dispatchEvent(new CustomEvent<ErpPrintPreviewPayload>(ERP_PRINT_PREVIEW_EVENT, { detail }));
}
