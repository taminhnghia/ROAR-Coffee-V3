import type {
  ErpMasterSetupVariables,
  ErpSubModuleId,
  ErpSuiteState,
  ErpWarehouseTier,
} from '../types/erpTypes';
import type { EffectiveErpRbac } from './erpRbacContext';

export interface CorporateReportColumn {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
  format?: 'text' | 'vnd' | 'number' | 'date';
}

export interface CorporateReportKpi {
  label: string;
  value: string;
  sub?: string;
}

export interface CorporateModuleReportData {
  moduleId: ErpSubModuleId;
  reportCode: string;
  reportTitle: string;
  subtitle: string;
  generatedAt: string;
  dateFrom: string;
  dateTo: string;
  kpis: CorporateReportKpi[];
  columns: CorporateReportColumn[];
  rows: Array<Record<string, string | number>>;
  totals?: Record<string, string | number>;
}

export const WAREHOUSE_TIER_LABELS: Record<ErpWarehouseTier, string> = {
  central_hub: 'Cấp 1 · Kho Trung tâm',
  dispatch_hub: 'Cấp 2 · Kho Điều phối',
  distribution_wh: 'Cấp 3 · Kho Phân phối',
  dropshipping_hub: 'Cấp 4 · Hub Dropshipping',
};

export const fmtVndReport = (n: unknown): string => {
  const num = Number(n || 0);
  if (!Number.isFinite(num)) return '0 đ';
  return `${Math.round(num).toLocaleString('vi-VN')} đ`;
};

export const fmtNumberReport = (n: unknown): string => {
  const num = Number(n || 0);
  if (!Number.isFinite(num)) return '0';
  return num.toLocaleString('vi-VN');
};

/**
 * Generates a crisp embedded SVG data URI for the default ROAR COFFEE® corporate logo
 * so every exported PDF and Excel file always displays a clean high-resolution emblem.
 */
export function getDefaultCompanyLogoDataUri(shortName = 'ROAR COFFEE®'): string {
  const safeShort = shortName.replace(/[<>&"']/g, '').slice(0, 18) || 'ROAR COFFEE';
  const initials = safeShort
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] || '')
    .join('')
    .toUpperCase() || 'RC';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
    <rect x="4" y="4" width="120" height="120" rx="22" fill="#00552B"/>
    <rect x="12" y="12" width="104" height="104" rx="16" fill="none" stroke="#C6A667" stroke-width="3"/>
    <text x="64" y="68" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="42" fill="#FFFFFF" letter-spacing="2">${initials}</text>
    <text x="64" y="96" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="11" fill="#C6A667" letter-spacing="1.5">ENTERPRISE ERP</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function resolveCompanyVariables(state: ErpSuiteState | null): ErpMasterSetupVariables {
  const vars = state?.masterSetup?.variables;
  const now = new Date().toISOString();
  return {
    companyName: vars?.companyName || 'CÔNG TY CỔ PHẦN ROAR COFFEE® VIỆT NAM',
    companyShortName: vars?.companyShortName || 'ROAR COFFEE®',
    companyLogoUrl: vars?.companyLogoUrl || '',
    taxCode: vars?.taxCode || '0318889990',
    hotline: vars?.hotline || '1900 8866',
    email: vars?.email || 'erp@roarcoffee.vn',
    address: vars?.address || 'TP. Hồ Chí Minh, Việt Nam',
    website: vars?.website || 'https://roarcoffee.vn',
    currency: vars?.currency || 'VND',
    defaultVatPct: vars?.defaultVatPct ?? 8,
    accountingStandard: vars?.accountingStandard || 'TT200',
    fiscalYearStart: vars?.fiscalYearStart || `${now.slice(0, 4)}-01-01`,
    inventoryMethod: vars?.inventoryMethod || 'FEFO',
    defaultMinStockQty: vars?.defaultMinStockQty ?? 10,
    nearExpiryAlertDays: vars?.nearExpiryAlertDays ?? 45,
    autoApprovalLimitVnd: vars?.autoApprovalLimitVnd ?? 20_000_000,
    docPrefixes: vars?.docPrefixes || {
      salesOrder: 'SO-',
      purchaseOrder: 'PO-',
      stockIn: 'NK-',
      stockOut: 'XK-',
      cashReceipt: 'PT-',
      cashPayment: 'PC-',
      journal: 'GL-',
    },
    updatedAt: vars?.updatedAt || now,
  };
}

const inDateRange = (rawDate: string | undefined, from: string, to: string): boolean => {
  if (!rawDate) return true;
  const d = String(rawDate).slice(0, 10);
  if (from && d < from) return false;
  if (to && d > to) return false;
  return true;
};

export function buildModuleCorporateReport(
  moduleId: ErpSubModuleId,
  moduleLabel: string,
  state: ErpSuiteState | null,
  rbac: EffectiveErpRbac,
  opts: { dateFrom?: string; dateTo?: string; search?: string } = {}
): CorporateModuleReportData {
  const now = new Date().toISOString();
  const dateFrom = opts.dateFrom || '';
  const dateTo = opts.dateTo || '';
  const q = (opts.search || '').trim().toLowerCase();
  const canViewCost = rbac.canViewCostAndMargin;

  const filterRows = (rows: Array<Record<string, string | number>>) => {
    if (!q) return rows;
    return rows.filter((r) =>
      Object.values(r).some((val) => String(val ?? '').toLowerCase().includes(q))
    );
  };

  const binding = state?.masterSetup?.moduleBindings?.[moduleId];
  const boundWh = binding?.defaultWarehouseId
    ? (state?.warehouses || []).find((w) => w.id === binding.defaultWarehouseId)
    : undefined;
  const boundBank = binding?.defaultBankVaultId
    ? (state?.cashVaults || []).find((v) => v.id === binding.defaultBankVaultId)
    : undefined;
  const setupLinkSubtitle = [
    boundWh ? `Kho mặc định: ${boundWh.name}` : null,
    boundBank ? `TK NH: ${boundBank.name}` : null,
    `Chuẩn: ${state?.masterSetup?.variables.accountingStandard || 'TT200'}`,
  ]
    .filter(Boolean)
    .join(' · ');

  switch (moduleId) {
    case 'system_setup': {
      const branches = state?.businessBranches || [];
      const warehouses = state?.warehouses || [];
      const products = state?.productCatalog || [];
      const vaults = state?.cashVaults || [];
      const employees = state?.employeeProfiles || [];
      const rows = filterRows([
        ...branches.map((b) => ({
          group: 'Chi nhánh / ĐĐKD',
          code: b.code,
          name: b.name,
          detail: `${b.branchType} · ${b.address || b.province || '—'}`,
          owner: b.managerName || b.phone || '—',
          value: b.geofenceRadiusMeters || 0,
        })),
        ...warehouses.map((w) => ({
          group: 'Kho hàng',
          code: w.code,
          name: w.name,
          detail: w.tier ? WAREHOUSE_TIER_LABELS[w.tier] : w.type,
          owner: w.managerName || '—',
          value: w.capacityUnits || 0,
        })),
        ...products.map((p) => ({
          group: 'Sản phẩm SKU',
          code: p.sku,
          name: p.name,
          detail: `${p.unit} · VAT ${p.defaultVatPct}%`,
          owner: p.brand || '—',
          value: p.baseListPriceVnd || 0,
        })),
        ...vaults.map((v) => ({
          group: v.accountCode === '112' ? 'TK Ngân hàng' : 'Két Tiền mặt',
          code: v.code,
          name: v.name,
          detail: v.bankAccountNo ? `${v.bankName || ''} · ${v.bankAccountNo}` : `TK ${v.accountCode}`,
          owner: v.custodianName || '—',
          value: v.currentBalanceVnd || 0,
        })),
        ...employees.map((e) => ({
          group: 'Nhân sự',
          code: e.employeeCode,
          name: e.fullName,
          detail: `${e.jobTitle} · ${e.departmentName}`,
          owner: e.workEmail || '—',
          value: canViewCost ? e.baseSalaryVnd || 0 : 0,
        })),
      ]);
      return {
        moduleId,
        reportCode: 'BC-SETUP-01',
        reportTitle: 'BÁO CÁO TỔNG HỢP KHỞI TẠO & DANH MỤC GỐC (MASTER SETUP)',
        subtitle: `Tổng hợp chi nhánh, kho đa cấp, sản phẩm, nhân sự và quỹ tiền · ${setupLinkSubtitle}`,
        generatedAt: now,
        dateFrom,
        dateTo,
        kpis: [
          { label: 'Chi nhánh & ĐĐKD', value: fmtNumberReport(branches.length), sub: 'Trụ sở · VP · Kho · Cửa hàng' },
          { label: 'Kho đa cấp', value: fmtNumberReport(warehouses.length), sub: 'Trung tâm → Dropshipping' },
          { label: 'Sản phẩm SKU', value: fmtNumberReport(products.length), sub: 'Danh mục gốc' },
          { label: 'Quỹ & Nhân sự', value: `${fmtNumberReport(vaults.length)} / ${fmtNumberReport(employees.length)}`, sub: 'Quỹ 111-112 / NV' },
        ],
        columns: [
          { key: 'group', label: 'Nhóm danh mục' },
          { key: 'code', label: 'Mã' },
          { key: 'name', label: 'Tên hiển thị' },
          { key: 'detail', label: 'Phân loại / Chi tiết' },
          { key: 'owner', label: 'Phụ trách / Liên hệ' },
          { key: 'value', label: 'Giá trị / Sức chứa', align: 'right', format: 'number' },
        ],
        rows,
      };
    }

    case 'sales_fmcg': {
      const orders = (state?.salesOrders || []).filter((o) => inDateRange(o.createdAt, dateFrom, dateTo));
      const rows = filterRows(
        orders.map((o) => ({
          code: o.code,
          date: String(o.createdAt || '').slice(0, 10),
          customer: o.customerName,
          channel: o.channel,
          warehouse: o.warehouseName || '—',
          status: o.status,
          payment: o.paymentStatus,
          subtotal: o.subtotalVnd || 0,
          discount: o.discountVnd || 0,
          total: o.totalVnd || 0,
        }))
      );
      const totalRev = rows.reduce((s, r) => s + Number(r.total || 0), 0);
      const totalDisc = rows.reduce((s, r) => s + Number(r.discount || 0), 0);
      const paidCount = orders.filter((o) => o.paymentStatus === 'paid').length;
      return {
        moduleId,
        reportCode: 'BC-BH-SO',
        reportTitle: 'BÁO CÁO DOANH THU & ĐƠN BÁN HÀNG (SALES ORDER)',
        subtitle: setupLinkSubtitle,
        generatedAt: now,
        dateFrom,
        dateTo,
        kpis: [
          { label: 'Tổng đơn SO', value: fmtNumberReport(rows.length), sub: 'Trong kỳ báo cáo' },
          { label: 'Tổng doanh thu', value: fmtVndReport(totalRev), sub: 'Giá trị sau chiết khấu' },
          { label: 'Tổng chiết khấu', value: fmtVndReport(totalDisc), sub: 'Giảm giá đơn hàng' },
          { label: 'Đã thanh toán', value: fmtNumberReport(paidCount), sub: 'Đơn hoàn tất công nợ' },
        ],
        columns: [
          { key: 'code', label: 'Mã đơn SO' },
          { key: 'date', label: 'Ngày lập', align: 'center', format: 'date' },
          { key: 'customer', label: 'Khách hàng' },
          { key: 'warehouse', label: 'Kho xuất' },
          { key: 'status', label: 'Trạng thái', align: 'center' },
          { key: 'payment', label: 'Thanh toán', align: 'center' },
          { key: 'discount', label: 'Chiết khấu', align: 'right', format: 'vnd' },
          { key: 'total', label: 'Thành tiền', align: 'right', format: 'vnd' },
        ],
        rows,
        totals: { code: 'TỔNG CỘNG', discount: totalDisc, total: totalRev },
      };
    }

    case 'warehouse_wms': {
      const lots = state?.stockLots || [];
      const warehouses = state?.warehouses || [];
      const whMap = new Map(warehouses.map((w) => [w.id, w]));
      const rows = filterRows(
        lots.map((l) => {
          const wh = whMap.get(l.warehouseId);
          const stockVal = canViewCost ? (l.qtyOnHand || 0) * (l.unitCostVnd || 0) : 0;
          return {
            sku: l.sku,
            name: l.productName,
            warehouse: l.warehouseName,
            tier: wh?.tier ? WAREHOUSE_TIER_LABELS[wh.tier] : 'Kho tiêu chuẩn',
            lot: l.lotNumber,
            expiry: l.expiryDate,
            qty: l.qtyOnHand || 0,
            unit: l.unit,
            unitCost: canViewCost ? l.unitCostVnd || 0 : 0,
            value: stockVal,
          };
        })
      );
      const totalQty = rows.reduce((s, r) => s + Number(r.qty || 0), 0);
      const totalVal = rows.reduce((s, r) => s + Number(r.value || 0), 0);
      return {
        moduleId,
        reportCode: 'BC-KHO-WMS',
        reportTitle: 'BÁO CÁO TỒN KHO ĐA CẤP & LÔ HẠN SỬ DỤNG (WMS FEFO)',
        subtitle: `${warehouses.length} kho phân cấp · ${setupLinkSubtitle}`,
        generatedAt: now,
        dateFrom,
        dateTo,
        kpis: [
          { label: 'Tổng số kho', value: fmtNumberReport(warehouses.length), sub: 'Đa cấp 4 tầng' },
          { label: 'Tổng lô hàng', value: fmtNumberReport(rows.length), sub: 'Theo dõi FEFO' },
          { label: 'Tổng tồn kho', value: fmtNumberReport(totalQty), sub: 'Đơn vị tồn' },
          {
            label: 'Giá trị tồn kho',
            value: canViewCost ? fmtVndReport(totalVal) : 'Ẩn theo RBAC',
            sub: 'Theo giá vốn',
          },
        ],
        columns: [
          { key: 'sku', label: 'Mã SKU' },
          { key: 'name', label: 'Tên hàng hóa' },
          { key: 'warehouse', label: 'Kho lưu trữ' },
          { key: 'tier', label: 'Cấp độ kho' },
          { key: 'lot', label: 'Số lô' },
          { key: 'expiry', label: 'Hạn SD', align: 'center', format: 'date' },
          { key: 'qty', label: 'Tồn thực tế', align: 'right', format: 'number' },
          ...(canViewCost
            ? ([
                { key: 'unitCost', label: 'Đơn giá vốn', align: 'right', format: 'vnd' },
                { key: 'value', label: 'Giá trị tồn', align: 'right', format: 'vnd' },
              ] as CorporateReportColumn[])
            : []),
        ],
        rows,
        totals: {
          sku: 'TỔNG CỘNG',
          qty: totalQty,
          ...(canViewCost ? { value: totalVal } : {}),
        },
      };
    }

    case 'procurement_rfq': {
      const rfqs = (state?.rfqs || []).filter((r) => inDateRange(r.createdAt, dateFrom, dateTo));
      const rows = filterRows(
        rfqs.map((r) => ({
          code: r.code,
          date: String(r.createdAt || '').slice(0, 10),
          vendor: r.vendorName || '—',
          item: r.itemName,
          warehouse: r.warehouseName || '—',
          qty: r.poQty || r.requestedQty || 0,
          received: r.receivedQty || 0,
          status: r.status,
          total: r.totalVnd || (r.poQty || 0) * (r.poUnitPriceVnd || 0),
        }))
      );
      const totalPo = rows.reduce((s, r) => s + Number(r.total || 0), 0);
      return {
        moduleId,
        reportCode: 'BC-MH-PO',
        reportTitle: 'BÁO CÁO MUA HÀNG & ĐỐI CHIẾU 3 CHIỀU (PROCUREMENT PO)',
        subtitle: setupLinkSubtitle,
        generatedAt: now,
        dateFrom,
        dateTo,
        kpis: [
          { label: 'Tổng đơn PO/RFQ', value: fmtNumberReport(rows.length), sub: 'Hồ sơ mua hàng' },
          { label: 'Tổng giá trị mua', value: fmtVndReport(totalPo), sub: 'Bao gồm VAT' },
          {
            label: 'Đã khớp 3 chiều',
            value: fmtNumberReport(rfqs.filter((r) => r.threeWayStatus === 'matched').length),
            sub: 'PO - Kho - HĐ',
          },
          {
            label: 'Chờ nhận hàng',
            value: fmtNumberReport(rfqs.filter((r) => r.status === 'po_issued').length),
            sub: 'Đang giao về kho',
          },
        ],
        columns: [
          { key: 'code', label: 'Mã PO/RFQ' },
          { key: 'date', label: 'Ngày lập', align: 'center', format: 'date' },
          { key: 'vendor', label: 'Nhà cung cấp' },
          { key: 'item', label: 'Mặt hàng chính' },
          { key: 'warehouse', label: 'Kho nhập' },
          { key: 'qty', label: 'SL đặt', align: 'right', format: 'number' },
          { key: 'received', label: 'SL nhận', align: 'right', format: 'number' },
          { key: 'total', label: 'Tổng tiền', align: 'right', format: 'vnd' },
        ],
        rows,
        totals: { code: 'TỔNG CỘNG', total: totalPo },
      };
    }

    case 'cash_treasury': {
      const vaults = state?.cashVaults || [];
      const txns = (state?.cashTransactions || []).filter((t) => inDateRange(t.date, dateFrom, dateTo));
      const cashBal = vaults
        .filter((v) => v.accountCode === '111')
        .reduce((s, v) => s + (v.currentBalanceVnd || 0), 0);
      const bankBal = vaults
        .filter((v) => v.accountCode === '112')
        .reduce((s, v) => s + (v.currentBalanceVnd || 0), 0);
      const totalIn = txns.filter((t) => t.direction === 'in').reduce((s, t) => s + (t.amountVnd || 0), 0);
      const totalOut = txns.filter((t) => t.direction === 'out').reduce((s, t) => s + (t.amountVnd || 0), 0);
      const rows = filterRows(
        txns.length > 0
          ? txns.map((t) => ({
              code: t.code,
              date: t.date,
              vault: t.vaultName,
              type: t.direction === 'in' ? 'Thu tiền' : 'Chi tiền',
              counterparty: t.counterpartyName,
              desc: t.description,
              inAmt: t.direction === 'in' ? t.amountVnd : 0,
              outAmt: t.direction === 'out' ? t.amountVnd : 0,
              balance: t.balanceAfterVnd || 0,
            }))
          : vaults.map((v) => ({
              code: v.code,
              date: String(v.updatedAt || now).slice(0, 10),
              vault: v.name,
              type: v.accountCode === '112' ? 'TK Ngân hàng (112)' : 'Két Tiền mặt (111)',
              counterparty: v.custodianName,
              desc: v.bankAccountNo ? `${v.bankName || ''} · ${v.bankAccountNo}` : 'Số dư tồn quỹ hiện tại',
              inAmt: v.openingBalanceVnd || 0,
              outAmt: 0,
              balance: v.currentBalanceVnd || 0,
            }))
      );
      return {
        moduleId,
        reportCode: 'BC-QUY-NH',
        reportTitle: 'BÁO CÁO QUỸ TIỀN MẶT (111) & TIỀN GỬI NGÂN HÀNG (112)',
        subtitle: setupLinkSubtitle,
        generatedAt: now,
        dateFrom,
        dateTo,
        kpis: [
          { label: 'Tồn quỹ Tiền mặt (111)', value: fmtVndReport(cashBal), sub: `${vaults.filter((v) => v.accountCode === '111').length} két quỹ` },
          { label: 'Số dư Ngân hàng (112)', value: fmtVndReport(bankBal), sub: `${vaults.filter((v) => v.accountCode === '112').length} tài khoản NH` },
          { label: 'Tổng Thu trong kỳ', value: fmtVndReport(totalIn), sub: `${txns.filter((t) => t.direction === 'in').length} phiếu thu` },
          { label: 'Tổng Chi trong kỳ', value: fmtVndReport(totalOut), sub: `${txns.filter((t) => t.direction === 'out').length} phiếu chi` },
        ],
        columns: [
          { key: 'code', label: 'Mã chứng từ / TK' },
          { key: 'date', label: 'Ngày', align: 'center', format: 'date' },
          { key: 'vault', label: 'Két / Ngân hàng' },
          { key: 'type', label: 'Phân loại' },
          { key: 'counterparty', label: 'Đối tượng / Thủ quỹ' },
          { key: 'desc', label: 'Diễn giải' },
          { key: 'inAmt', label: 'Thu / Đầu kỳ', align: 'right', format: 'vnd' },
          { key: 'outAmt', label: 'Chi', align: 'right', format: 'vnd' },
          { key: 'balance', label: 'Số dư', align: 'right', format: 'vnd' },
        ],
        rows,
        totals: {
          code: 'TỔNG CỘNG',
          inAmt: totalIn,
          outAmt: totalOut,
          balance: cashBal + bankBal,
        },
      };
    }

    case 'accounting_gl': {
      const entries = (state?.journalEntries || []).filter((j) => inDateRange(j.date, dateFrom, dateTo));
      const accounts = state?.glAccounts || [];
      const totalTurnover = entries.reduce((s, j) => s + (j.totalVnd || 0), 0);
      const rows = filterRows(
        entries.length > 0
          ? entries.map((j) => ({
              code: j.code,
              date: j.date,
              ref: j.reference,
              source: j.source,
              desc: j.description,
              debit: j.totalVnd || 0,
              credit: j.totalVnd || 0,
            }))
          : accounts.map((a) => ({
              code: a.code,
              date: now.slice(0, 10),
              ref: a.type.toUpperCase(),
              source: state?.masterSetup?.variables.accountingStandard || 'TT200',
              desc: a.name,
              debit: a.openingDebitVnd || 0,
              credit: a.openingCreditVnd || 0,
            }))
      );
      return {
        moduleId,
        reportCode: 'BC-KT-GL',
        reportTitle: `BÁO CÁO SỔ CÁI & BÚT TOÁN KẾ TOÁN (${state?.masterSetup?.variables.accountingStandard || 'TT200'})`,
        subtitle: setupLinkSubtitle,
        generatedAt: now,
        dateFrom,
        dateTo,
        kpis: [
          { label: 'Hệ thống TK', value: fmtNumberReport(accounts.length), sub: 'Chuẩn kế toán VN' },
          { label: 'Số bút toán', value: fmtNumberReport(entries.length), sub: 'Phát sinh trong kỳ' },
          { label: 'Tổng phát sinh Nợ', value: fmtVndReport(totalTurnover), sub: 'Cân đối Nợ = Có' },
          { label: 'Tổng phát sinh Có', value: fmtVndReport(totalTurnover), sub: 'Đã ghi sổ cái' },
        ],
        columns: [
          { key: 'code', label: 'Số CT / Mã TK' },
          { key: 'date', label: 'Ngày', align: 'center', format: 'date' },
          { key: 'ref', label: 'Tham chiếu / Loại' },
          { key: 'source', label: 'Nguồn' },
          { key: 'desc', label: 'Diễn giải / Tên tài khoản' },
          { key: 'debit', label: 'Phát sinh Nợ', align: 'right', format: 'vnd' },
          { key: 'credit', label: 'Phát sinh Có', align: 'right', format: 'vnd' },
        ],
        rows,
        totals: { code: 'TỔNG CỘNG', debit: totalTurnover, credit: totalTurnover },
      };
    }

    case 'hrm_suite': {
      const profiles = state?.employeeProfiles || [];
      const leaves = state?.leaveRequests || [];
      const totalPayroll = canViewCost
        ? profiles.reduce((s, p) => s + (p.baseSalaryVnd || 0) + (p.positionAllowanceVnd || 0), 0)
        : 0;
      const rows = filterRows(
        profiles.map((p) => ({
          code: p.employeeCode,
          name: p.fullName,
          dept: p.departmentName,
          title: p.jobTitle,
          location: p.workLocation || '—',
          status: p.employmentStatus,
          salary: canViewCost ? p.baseSalaryVnd || 0 : 0,
        }))
      );
      return {
        moduleId,
        reportCode: 'BC-NS-HRM',
        reportTitle: 'BÁO CÁO NHÂN SỰ, HỢP ĐỒNG & QUỸ LƯƠNG (HRM)',
        subtitle: setupLinkSubtitle,
        generatedAt: now,
        dateFrom,
        dateTo,
        kpis: [
          { label: 'Tổng nhân sự', value: fmtNumberReport(profiles.length), sub: 'Đang làm việc' },
          { label: 'Đơn nghỉ phép', value: fmtNumberReport(leaves.length), sub: 'Tổng phát sinh' },
          {
            label: 'Quỹ lương cơ bản',
            value: canViewCost ? fmtVndReport(totalPayroll) : 'Ẩn theo RBAC',
            sub: 'Ước tính tháng',
          },
          { label: 'Hợp đồng', value: fmtNumberReport((state?.employeeContracts || []).length), sub: 'Đã lập hồ sơ' },
        ],
        columns: [
          { key: 'code', label: 'Mã NV' },
          { key: 'name', label: 'Họ và tên' },
          { key: 'dept', label: 'Phòng ban' },
          { key: 'title', label: 'Chức danh' },
          { key: 'location', label: 'Địa điểm / Kho' },
          { key: 'status', label: 'Trạng thái', align: 'center' },
          ...(canViewCost
            ? ([{ key: 'salary', label: 'Lương cơ bản', align: 'right', format: 'vnd' }] as CorporateReportColumn[])
            : []),
        ],
        rows,
        totals: { code: 'TỔNG CỘNG', ...(canViewCost ? { salary: totalPayroll } : {}) },
      };
    }

    case 'marketing_campaigns': {
      const campaigns = (state?.marketingCampaigns || []).filter((c) =>
        inDateRange(c.startDate || c.createdAt, dateFrom, dateTo)
      );
      const rows = filterRows(
        campaigns.map((c) => ({
          code: c.code,
          name: c.name,
          channel: c.channel,
          owner: c.ownerName || '—',
          status: c.status,
          budget: c.budgetVnd || 0,
          spent: c.spentVnd || 0,
          leads: c.leadsCount || 0,
          revenue: c.revenueAttributedVnd || 0,
        }))
      );
      const totalBudget = rows.reduce((s, r) => s + Number(r.budget || 0), 0);
      const totalSpent = rows.reduce((s, r) => s + Number(r.spent || 0), 0);
      const totalRev = rows.reduce((s, r) => s + Number(r.revenue || 0), 0);
      const roas = totalSpent > 0 ? `${(totalRev / totalSpent).toFixed(2)}x` : '0.00x';
      return {
        moduleId,
        reportCode: 'BC-MKT-CD',
        reportTitle: 'BÁO CÁO HIỆU QUẢ CHIẾN DỊCH MARKETING & ROAS',
        subtitle: setupLinkSubtitle,
        generatedAt: now,
        dateFrom,
        dateTo,
        kpis: [
          { label: 'Tổng chiến dịch', value: fmtNumberReport(rows.length), sub: 'Trong kỳ báo cáo' },
          { label: 'Ngân sách kế hoạch', value: fmtVndReport(totalBudget), sub: 'Đã phân bổ' },
          { label: 'Chi tiêu thực tế', value: fmtVndReport(totalSpent), sub: 'Tổng chi phí Ads' },
          { label: 'Doanh thu / ROAS', value: `${fmtVndReport(totalRev)} (${roas})`, sub: 'Ghi nhận chuyển đổi' },
        ],
        columns: [
          { key: 'code', label: 'Mã CD' },
          { key: 'name', label: 'Tên chiến dịch' },
          { key: 'channel', label: 'Kênh' },
          { key: 'owner', label: 'Phụ trách' },
          { key: 'status', label: 'Trạng thái', align: 'center' },
          { key: 'budget', label: 'Ngân sách', align: 'right', format: 'vnd' },
          { key: 'spent', label: 'Đã chi', align: 'right', format: 'vnd' },
          { key: 'leads', label: 'Lead', align: 'right', format: 'number' },
          { key: 'revenue', label: 'Doanh thu', align: 'right', format: 'vnd' },
        ],
        rows,
        totals: { code: 'TỔNG CỘNG', budget: totalBudget, spent: totalSpent, revenue: totalRev },
      };
    }

    case 'marketing_trade_promo': {
      const programs = (state?.marketingTradePrograms || []).filter((p) =>
        inDateRange(p.startDate || p.createdAt, dateFrom, dateTo)
      );
      const rows = filterRows(
        programs.map((p) => ({
          code: p.code,
          name: p.name,
          channel: p.targetChannel,
          type: p.programType,
          owner: p.ownerName || '—',
          outlets: p.targetOutlets || 0,
          budget: p.budgetVnd || 0,
          spent: p.usedVnd || 0,
          status: p.status,
        }))
      );
      const totalBudget = rows.reduce((s, r) => s + Number(r.budget || 0), 0);
      const totalSpent = rows.reduce((s, r) => s + Number(r.spent || 0), 0);
      const totalOutlets = rows.reduce((s, r) => s + Number(r.outlets || 0), 0);
      return {
        moduleId,
        reportCode: 'BC-MKT-TRADE',
        reportTitle: 'BÁO CÁO CHƯƠNG TRÌNH TRADE MARKETING & POSM',
        subtitle: setupLinkSubtitle,
        generatedAt: now,
        dateFrom,
        dateTo,
        kpis: [
          { label: 'Chương trình Trade', value: fmtNumberReport(rows.length), sub: 'GT · MT · HoReCa' },
          { label: 'Điểm bán phủ', value: fmtNumberReport(totalOutlets), sub: 'Outlets mục tiêu' },
          { label: 'Ngân sách Trade', value: fmtVndReport(totalBudget), sub: 'POSM & chiết khấu' },
          { label: 'Thực chi Trade', value: fmtVndReport(totalSpent), sub: 'Đã quyết toán' },
        ],
        columns: [
          { key: 'code', label: 'Mã CT' },
          { key: 'name', label: 'Tên chương trình' },
          { key: 'channel', label: 'Kênh' },
          { key: 'type', label: 'Hình thức' },
          { key: 'owner', label: 'Phụ trách' },
          { key: 'outlets', label: 'Điểm bán', align: 'right', format: 'number' },
          { key: 'budget', label: 'Ngân sách', align: 'right', format: 'vnd' },
          { key: 'spent', label: 'Đã chi', align: 'right', format: 'vnd' },
        ],
        rows,
        totals: { code: 'TỔNG CỘNG', outlets: totalOutlets, budget: totalBudget, spent: totalSpent },
      };
    }

    case 'marketing_content_social': {
      const items = (state?.marketingContents || []).filter((i) =>
        inDateRange(i.publishDate || i.createdAt, dateFrom, dateTo)
      );
      const rows = filterRows(
        items.map((i) => ({
          date: i.publishDate || String(i.createdAt || '').slice(0, 10),
          title: i.title,
          platform: i.platform,
          format: i.contentType,
          owner: i.assigneeName || '—',
          status: i.status,
          views: i.viewsCount || 0,
          engagements: i.engagementCount || 0,
        }))
      );
      const totalViews = rows.reduce((s, r) => s + Number(r.views || 0), 0);
      const totalEng = rows.reduce((s, r) => s + Number(r.engagements || 0), 0);
      return {
        moduleId,
        reportCode: 'BC-MKT-SOCIAL',
        reportTitle: 'BÁO CÁO KẾ HOẠCH NỘI DUNG & HIỆU QUẢ SOCIAL MEDIA',
        subtitle: setupLinkSubtitle,
        generatedAt: now,
        dateFrom,
        dateTo,
        kpis: [
          { label: 'Tổng nội dung', value: fmtNumberReport(rows.length), sub: 'Bài viết / Video' },
          { label: 'Đã xuất bản', value: fmtNumberReport(items.filter((i) => i.status === 'published').length), sub: 'Hoàn tất đăng tải' },
          { label: 'Tổng lượt xem', value: fmtNumberReport(totalViews), sub: 'Đa nền tảng' },
          { label: 'Tổng tương tác', value: fmtNumberReport(totalEng), sub: 'Like · Comment · Share' },
        ],
        columns: [
          { key: 'date', label: 'Ngày đăng', align: 'center', format: 'date' },
          { key: 'title', label: 'Tiêu đề nội dung' },
          { key: 'platform', label: 'Nền tảng' },
          { key: 'format', label: 'Định dạng' },
          { key: 'owner', label: 'Thực hiện' },
          { key: 'status', label: 'Trạng thái', align: 'center' },
          { key: 'views', label: 'Lượt xem', align: 'right', format: 'number' },
          { key: 'engagements', label: 'Tương tác', align: 'right', format: 'number' },
        ],
        rows,
        totals: { title: 'TỔNG CỘNG', views: totalViews, engagements: totalEng },
      };
    }

    case 'marketing_crm_leads': {
      const leads = (state?.marketingLeads || []).filter((l) =>
        inDateRange(l.createdAt, dateFrom, dateTo)
      );
      const rows = filterRows(
        leads.map((l) => ({
          code: l.code,
          name: l.fullName,
          company: l.companyName || '—',
          phone: l.phone || '—',
          source: l.sourceChannel || '—',
          assignee: l.ownerName || '—',
          stage: l.stage,
          value: l.expectedValueVnd || 0,
        }))
      );
      const totalVal = rows.reduce((s, r) => s + Number(r.value || 0), 0);
      const wonCount = leads.filter((l) => l.stage === 'won').length;
      return {
        moduleId,
        reportCode: 'BC-MKT-LEAD',
        reportTitle: 'BÁO CÁO PHỄU LEAD MARKETING & CHUYỂN ĐỔI SALES',
        subtitle: setupLinkSubtitle,
        generatedAt: now,
        dateFrom,
        dateTo,
        kpis: [
          { label: 'Tổng số Lead', value: fmtNumberReport(rows.length), sub: 'Trong kỳ báo cáo' },
          { label: 'Đã chốt thành công', value: fmtNumberReport(wonCount), sub: 'Chuyển đổi khách hàng' },
          { label: 'Tỷ lệ chuyển đổi', value: rows.length > 0 ? `${Math.round((wonCount / rows.length) * 100)}%` : '0%', sub: 'Won / Tổng Lead' },
          { label: 'Giá trị cơ hội', value: fmtVndReport(totalVal), sub: 'Ước tính đơn hàng' },
        ],
        columns: [
          { key: 'code', label: 'Mã Lead' },
          { key: 'name', label: 'Khách hàng' },
          { key: 'company', label: 'Cửa hàng / ĐL' },
          { key: 'phone', label: 'Điện thoại' },
          { key: 'source', label: 'Nguồn' },
          { key: 'assignee', label: 'Sales phụ trách' },
          { key: 'stage', label: 'Giai đoạn', align: 'center' },
          { key: 'value', label: 'Giá trị ước tính', align: 'right', format: 'vnd' },
        ],
        rows,
        totals: { code: 'TỔNG CỘNG', value: totalVal },
      };
    }

    case 'timesheet_budget': {
      const records = (state?.attendanceRecords || []).filter((r) =>
        inDateRange(r.date || r.checkInAt, dateFrom, dateTo)
      );
      const locations = state?.attendanceLocations || [];
      const rows = filterRows(
        records.map((r) => ({
          date: r.date,
          employee: r.employeeName,
          location: r.locationName,
          method: r.method === 'qr' ? 'QR Code' : 'GPS',
          checkIn: r.checkInAt ? new Date(r.checkInAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '—',
          checkOut: r.checkOutAt ? new Date(r.checkOutAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '—',
          distance: r.distanceMeters ?? 0,
          hours: r.workedHours ?? 0,
          status: r.status,
        }))
      );
      const totalHours = rows.reduce((s, r) => s + Number(r.hours || 0), 0);
      return {
        moduleId,
        reportCode: 'BC-CC-QRGPS',
        reportTitle: 'BÁO CÁO CHẤM CÔNG QR CODE / GPS & NGÂN SÁCH GIỜ CÔNG',
        subtitle: `${locations.length} địa điểm làm việc · ${setupLinkSubtitle}`,
        generatedAt: now,
        dateFrom,
        dateTo,
        kpis: [
          { label: 'Lượt chấm công', value: fmtNumberReport(rows.length), sub: 'QR / GPS xác thực' },
          { label: 'Điểm làm việc', value: fmtNumberReport(locations.length), sub: 'Vùng định vị Geofence' },
          { label: 'Tổng giờ làm việc', value: `${totalHours.toFixed(1)} giờ`, sub: 'Đã tính Check-in/Out' },
          { label: 'Gói ngân sách', value: fmtNumberReport((state?.budgets || []).length), sub: 'Kiểm soát phòng ban' },
        ],
        columns: [
          { key: 'date', label: 'Ngày', align: 'center', format: 'date' },
          { key: 'employee', label: 'Nhân viên' },
          { key: 'location', label: 'Địa điểm làm việc' },
          { key: 'method', label: 'Phương thức', align: 'center' },
          { key: 'checkIn', label: 'Giờ vào', align: 'center' },
          { key: 'checkOut', label: 'Giờ ra', align: 'center' },
          { key: 'distance', label: 'Khoảng cách (m)', align: 'right', format: 'number' },
          { key: 'hours', label: 'Số giờ', align: 'right', format: 'number' },
        ],
        rows,
        totals: { employee: 'TỔNG CỘNG', hours: Number(totalHours.toFixed(2)) },
      };
    }

    default: {
      const salesTotal = (state?.salesOrders || []).reduce((s, o) => s + (o.totalVnd || 0), 0);
      const poTotal = (state?.rfqs || []).reduce((s, r) => s + (r.totalVnd || 0), 0);
      const cashTotal = (state?.cashVaults || []).reduce((s, v) => s + (v.currentBalanceVnd || 0), 0);
      const stockQty = (state?.stockLots || []).reduce((s, l) => s + (l.qtyOnHand || 0), 0);
      const summaryRows = filterRows([
        { metric: 'Danh mục sản phẩm SKU', unit: 'SKU', qty: (state?.productCatalog || []).length, amount: 0 },
        { metric: 'Hệ thống Kho hàng đa cấp', unit: 'Kho', qty: (state?.warehouses || []).length, amount: 0 },
        { metric: 'Tổng tồn kho hiện tại', unit: 'Đơn vị', qty: stockQty, amount: 0 },
        { metric: 'Đơn bán hàng (SO)', unit: 'Đơn', qty: (state?.salesOrders || []).length, amount: salesTotal },
        { metric: 'Đơn mua hàng (PO/RFQ)', unit: 'Đơn', qty: (state?.rfqs || []).length, amount: poTotal },
        { metric: 'Tài khoản Quỹ & Ngân hàng', unit: 'TK', qty: (state?.cashVaults || []).length, amount: cashTotal },
        { metric: 'Tài khoản Nhân sự công ty', unit: 'NV', qty: (state?.employeeProfiles || []).length, amount: 0 },
        { metric: 'Bút toán Sổ cái GL', unit: 'CT', qty: (state?.journalEntries || []).length, amount: 0 },
        { metric: 'Phiếu Phê duyệt nội bộ', unit: 'Phiếu', qty: (state?.approvals || []).length, amount: 0 },
      ]);
      return {
        moduleId,
        reportCode: `BC-${moduleId.slice(0, 6).toUpperCase()}`,
        reportTitle: `BÁO CÁO QUẢN TRỊ PHÂN HỆ — ${moduleLabel.toUpperCase()}`,
        subtitle: setupLinkSubtitle,
        generatedAt: now,
        dateFrom,
        dateTo,
        kpis: [
          { label: 'Doanh số SO', value: fmtVndReport(salesTotal), sub: `${(state?.salesOrders || []).length} đơn hàng` },
          { label: 'Giá trị Mua PO', value: fmtVndReport(poTotal), sub: `${(state?.rfqs || []).length} hồ sơ mua` },
          { label: 'Tổng Quỹ & NH', value: fmtVndReport(cashTotal), sub: `${(state?.cashVaults || []).length} tài khoản` },
          { label: 'Tổng tồn kho', value: fmtNumberReport(stockQty), sub: `${(state?.warehouses || []).length} kho đa cấp` },
        ],
        columns: [
          { key: 'metric', label: 'Chỉ tiêu vận hành' },
          { key: 'unit', label: 'Đơn vị', align: 'center' },
          { key: 'qty', label: 'Số lượng', align: 'right', format: 'number' },
          { key: 'amount', label: 'Giá trị (VND)', align: 'right', format: 'vnd' },
        ],
        rows: summaryRows,
      };
    }
  }
}

const escapeHtml = (v: unknown): string =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function formatCellForExport(val: unknown, col: CorporateReportColumn): string {
  if (val === undefined || val === null || val === '') return '—';
  if (col.format === 'vnd') return fmtVndReport(val);
  if (col.format === 'number') return fmtNumberReport(val);
  return String(val);
}

/**
 * Exports a richly styled corporate Excel workbook (.xls) with embedded Company Logo,
 * ROAR Forest Green (#00552B) headers, Champagne Gold (#C6A667) accent bars, KPI summary,
 * formatted data table, total footer, and Vietnamese 3-column signature block.
 */
export function exportCorporateExcelReport(
  report: CorporateModuleReportData,
  companyVars: ErpMasterSetupVariables,
  preparedBy: string
): void {
  const logoSrc =
    companyVars.companyLogoUrl || getDefaultCompanyLogoDataUri(companyVars.companyShortName);
  const colSpan = Math.max(report.columns.length, 4);
  const todayFormatted = new Date().toLocaleDateString('vi-VN');
  const periodLabel =
    report.dateFrom || report.dateTo
      ? `Kỳ báo cáo: ${report.dateFrom || 'Đầu kỳ'} đến ${report.dateTo || 'Hiện tại'}`
      : `Ngày lập báo cáo: ${todayFormatted}`;

  const kpiCells = report.kpis
    .map(
      (k) => `
      <td colspan="${Math.max(1, Math.floor(colSpan / report.kpis.length))}" style="border:1px solid #D6E0DA;background:#F8FAF9;padding:8px 10px;">
        <div style="font-size:10px;color:#5A6B61;font-weight:600;">${escapeHtml(k.label)}</div>
        <div style="font-size:14px;color:#00552B;font-weight:700;margin-top:2px;">${escapeHtml(k.value)}</div>
        ${k.sub ? `<div style="font-size:9px;color:#7A8A80;">${escapeHtml(k.sub)}</div>` : ''}
      </td>`
    )
    .join('');

  const headerCells = report.columns
    .map(
      (col) =>
        `<th style="background:#00552B;color:#FFFFFF;font-weight:700;font-size:11px;padding:8px 10px;border:1px solid #004221;text-align:${
          col.align || 'left'
        };">${escapeHtml(col.label)}</th>`
    )
    .join('');

  const bodyRows =
    report.rows.length > 0
      ? report.rows
          .map((row, idx) => {
            const bg = idx % 2 === 1 ? '#F8FAF9' : '#FFFFFF';
            const cells = report.columns
              .map(
                (col) =>
                  `<td style="background:${bg};border:1px solid #DCE4DF;padding:6px 10px;font-size:11px;color:#1E293B;text-align:${
                    col.align || 'left'
                  };">${escapeHtml(formatCellForExport(row[col.key], col))}</td>`
              )
              .join('');
            return `<tr>${cells}</tr>`;
          })
          .join('')
      : `<tr><td colspan="${report.columns.length}" style="border:1px solid #DCE4DF;padding:16px;text-align:center;color:#64748B;font-style:italic;">Chưa có dữ liệu phát sinh trong kỳ báo cáo (Tất cả chỉ số = 0).</td></tr>`;

  const totalRow = report.totals
    ? `<tr>${report.columns
        .map((col, idx) => {
          const val = report.totals?.[col.key];
          const text =
            idx === 0 && !val
              ? 'TỔNG CỘNG'
              : val !== undefined
                ? formatCellForExport(val, col)
                : '';
          return `<td style="background:#EBF4EF;border:1px solid #00552B;padding:8px 10px;font-size:11px;font-weight:700;color:#00552B;text-align:${
            col.align || 'left'
          };">${escapeHtml(text)}</td>`;
        })
        .join('')}</tr>`
    : '';

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="UTF-8" />
  <style>
    body { font-family: Arial, 'Segoe UI', sans-serif; color: #1E293B; }
    table { border-collapse: collapse; width: 100%; }
  </style>
</head>
<body>
  <table>
    <tr>
      <td rowspan="3" style="width:88px;text-align:center;vertical-align:middle;padding:8px;border-bottom:3px solid #C6A667;">
        <img src="${logoSrc}" width="64" height="64" alt="Logo" />
      </td>
      <td colspan="${Math.max(1, colSpan - 2)}" style="font-size:14px;font-weight:700;color:#00552B;padding:4px 8px;">
        ${escapeHtml(companyVars.companyName)}
      </td>
      <td style="text-align:right;font-size:10px;color:#475569;padding:4px 8px;">
        Mẫu số: <strong>${escapeHtml(report.reportCode)}</strong>
      </td>
    </tr>
    <tr>
      <td colspan="${Math.max(1, colSpan - 2)}" style="font-size:10px;color:#475569;padding:2px 8px;">
        MST: ${escapeHtml(companyVars.taxCode)} · ĐC: ${escapeHtml(companyVars.address)}
      </td>
      <td style="text-align:right;font-size:10px;color:#475569;padding:2px 8px;">
        Hotline: ${escapeHtml(companyVars.hotline)}
      </td>
    </tr>
    <tr>
      <td colspan="${Math.max(1, colSpan - 1)}" style="font-size:10px;color:#64748B;padding:2px 8px 8px;border-bottom:3px solid #C6A667;">
        Email: ${escapeHtml(companyVars.email)} · ${escapeHtml(report.subtitle)}
      </td>
    </tr>
    <tr><td colspan="${colSpan}" style="height:10px;"></td></tr>
    <tr>
      <td colspan="${colSpan}" style="text-align:center;font-size:16px;font-weight:700;color:#00552B;padding:6px 0;">
        ${escapeHtml(report.reportTitle)}
      </td>
    </tr>
    <tr>
      <td colspan="${colSpan}" style="text-align:center;font-size:11px;color:#475569;padding-bottom:10px;">
        ${escapeHtml(periodLabel)} · Người lập: ${escapeHtml(preparedBy)}
      </td>
    </tr>
    <tr>${kpiCells}</tr>
    <tr><td colspan="${colSpan}" style="height:12px;"></td></tr>
    <tr>${headerCells}</tr>
    ${bodyRows}
    ${totalRow}
    <tr><td colspan="${colSpan}" style="height:20px;"></td></tr>
    <tr>
      <td colspan="${Math.max(1, Math.floor(colSpan / 3))}" style="text-align:center;font-size:11px;font-weight:700;">NGƯỜI LẬP BIỂU</td>
      <td colspan="${Math.max(1, Math.floor(colSpan / 3))}" style="text-align:center;font-size:11px;font-weight:700;">KẾ TOÁN TRƯỞNG / TRƯỞNG BỘ PHẬN</td>
      <td colspan="${Math.max(1, colSpan - 2 * Math.floor(colSpan / 3))}" style="text-align:center;font-size:11px;font-weight:700;">TỔNG GIÁM ĐỐC</td>
    </tr>
    <tr>
      <td colspan="${Math.max(1, Math.floor(colSpan / 3))}" style="text-align:center;font-size:10px;color:#64748B;font-style:italic;">(Ký, ghi rõ họ tên)</td>
      <td colspan="${Math.max(1, Math.floor(colSpan / 3))}" style="text-align:center;font-size:10px;color:#64748B;font-style:italic;">(Ký, ghi rõ họ tên)</td>
      <td colspan="${Math.max(1, colSpan - 2 * Math.floor(colSpan / 3))}" style="text-align:center;font-size:10px;color:#64748B;font-style:italic;">(Ký, đóng dấu)</td>
    </tr>
  </table>
</body>
</html>`;

  const blob = new Blob(['\uFEFF', html], {
    type: 'application/vnd.ms-excel;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  a.href = url;
  a.download = `${report.reportCode}_${dateStamp}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Exports the rendered Corporate A4 Report DOM node to a crisp multi-page PDF with
 * full Vietnamese typography, embedded Company Logo, corporate headers, and signature block.
 */
export async function exportCorporatePdfReport(
  element: HTMLElement,
  reportCode: string,
  landscape = false
): Promise<void> {
  const [h2cMod, jspdfMod] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ]);
  const html2canvasFn =
    (h2cMod as unknown as { default?: typeof import('html2canvas')['default'] })?.default ??
    (h2cMod as unknown as typeof import('html2canvas')['default']) ??
    (window as unknown as { html2canvas?: typeof import('html2canvas')['default'] }).html2canvas;
  const JsPdfCtor =
    (jspdfMod as unknown as { jsPDF?: typeof import('jspdf')['jsPDF']; default?: typeof import('jspdf')['jsPDF'] })?.jsPDF ??
    (jspdfMod as unknown as { default?: typeof import('jspdf')['jsPDF'] })?.default;
  if (typeof html2canvasFn !== 'function' || typeof JsPdfCtor !== 'function') {
    throw new Error('Không thể nạp bộ xuất PDF (html2canvas/jsPDF).');
  }

  const canvas = await html2canvasFn(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#FFFFFF',
    logging: false,
  });

  const imgData = canvas.toDataURL('image/png');
  const pdf = new JsPdfCtor({
    orientation: landscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 8;
  const usableWidth = pageWidth - margin * 2;
  const usableHeight = pageHeight - margin * 2;
  const imgHeight = (canvas.height * usableWidth) / canvas.width;

  let remainingHeight = imgHeight;
  let positionY = margin;

  pdf.addImage(imgData, 'PNG', margin, positionY, usableWidth, imgHeight);
  remainingHeight -= usableHeight;

  while (remainingHeight > 1) {
    pdf.addPage();
    positionY = margin - (imgHeight - remainingHeight);
    pdf.addImage(imgData, 'PNG', margin, positionY, usableWidth, imgHeight);
    remainingHeight -= usableHeight;
  }

  const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  pdf.save(`${reportCode}_${dateStamp}.pdf`);
}
