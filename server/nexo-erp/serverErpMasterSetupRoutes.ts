import crypto from 'node:crypto';
import type express from 'express';
import type {
  ErpAttendanceLocation,
  ErpBusinessBranch,
  ErpBusinessBranchType,
  ErpCashVault,
  ErpEmployeeContract,
  ErpEmployeeProfile,
  ErpGlAccount,
  ErpMasterSetupConfig,
  ErpMasterSetupVariables,
  ErpModuleSetupBinding,
  ErpProductMaster,
  ErpProductSalesChannel,
  ErpStockLot,
  ErpSubModuleId,
  ErpSuiteState,
  ErpWarehouseLocation,
  ErpWarehouseTier,
} from '../../src/nexo-erp/types/erpTypes.ts';
import type { StoredMemberLike } from './serverErpRbacDemoRoutes.ts';
import {
  requireErpSetupPermission,
  syncProductsToPosFnbMenu,
} from './serverErpRbacHelper.ts';

export interface ErpMasterSetupDeps {
  erpSuiteStateFile: string;
  posChainProFile: string;
  extraStateFiles: string[];
  readJsonFile: <T>(filePath: string, fallback: T) => T;
  writeJsonFile: (filePath: string, data: unknown) => void;
  requireMemberSession: (req: express.Request, res: express.Response) => {
    payload: {
      sub: string;
      userId: string;
      username: string;
      role: 'manager' | 'staff';
      fullName: string;
      email: string;
      isSuperAdmin: boolean;
      activeRoleId?: string;
    };
  } | null;
  requireManagerSession: (req: express.Request, res: express.Response) => {
    payload: {
      sub: string;
      userId: string;
      username: string;
      role: 'manager' | 'staff';
      fullName: string;
      email: string;
      isSuperAdmin: boolean;
      activeRoleId?: string;
    };
  } | null;
  readMembers: () => StoredMemberLike[];
  writeMembers: (items: StoredMemberLike[]) => void;
  hashMemberPassword: (password: string) => { salt: string; hash: string };
}

const uid = (prefix: string) => `${prefix}_${crypto.randomBytes(5).toString('hex')}`;

const clampStr = (v: unknown, max = 180): string =>
  String(v ?? '')
    .trim()
    .slice(0, max);

const clampNum = (v: unknown, min = 0, max = 1e15): number => {
  const n = Number(v);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
};

const isSafeLogoUrl = (raw: string): boolean => {
  if (!raw) return true;
  if (raw.startsWith('/')) return !raw.startsWith('//');
  if (raw.startsWith('https://') || raw.startsWith('http://')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,[a-zA-Z0-9+/=]+$/.test(raw)) {
    return raw.length <= 2_500_000;
  }
  return false;
};

const VALID_WAREHOUSE_TIERS: ErpWarehouseTier[] = [
  'central_hub',
  'dispatch_hub',
  'distribution_wh',
  'dropshipping_hub',
];

const VALID_SUB_MODULE_IDS: ErpSubModuleId[] = [
  'system_setup',
  'sales_fmcg',
  'warehouse_wms',
  'cash_treasury',
  'chain_ops',
  'retail_loyalty',
  'chain_finance',
  'store_ops',
  'omnichannel_tax',
  'dms_franchise',
  'power_governance',
  'enterprise_suite',
  'nexo_tier1_suite',
  'nexo_frontier_suite',
  'nexo_apex_suite',
  'nexo_horizon_suite',
  'mrp_qc',
  'accounting_gl',
  'procurement_rfq',
  'hrm_suite',
  'pos_restaurant',
  'rental',
  'fleet',
  'timesheet_budget',
  'discuss',
  'knowledge_lms',
  'events_surveys',
  'approvals',
  'esign',
  'maintenance',
  'planning_referrals',
  'docs_sheets_esg',
  'studio',
  'marketing_campaigns',
  'marketing_trade_promo',
  'marketing_content_social',
  'marketing_crm_leads',
];

const VALID_BRANCH_TYPES: ErpBusinessBranchType[] = [
  'headquarters',
  'regional_branch',
  'sales_office',
  'retail_store',
  'showroom_flagship',
  'roastery_factory',
  'distribution_station',
  'franchise_outlet',
];

export function getZeroGlAccounts(): ErpGlAccount[] {
  return [
    { code: '111', name: 'Tiền mặt tại quỹ / Két chi nhánh', type: 'asset', openingDebitVnd: 0, openingCreditVnd: 0 },
    { code: '112', name: 'Tiền gửi ngân hàng', type: 'asset', openingDebitVnd: 0, openingCreditVnd: 0 },
    { code: '131', name: 'Phải thu của khách hàng', type: 'asset', openingDebitVnd: 0, openingCreditVnd: 0 },
    { code: '1331', name: 'Thuế GTGT được khấu trừ', type: 'asset', openingDebitVnd: 0, openingCreditVnd: 0 },
    { code: '152', name: 'Nguyên liệu, vật liệu', type: 'asset', openingDebitVnd: 0, openingCreditVnd: 0 },
    { code: '155', name: 'Thành phẩm', type: 'asset', openingDebitVnd: 0, openingCreditVnd: 0 },
    { code: '156', name: 'Hàng hóa tồn kho', type: 'asset', openingDebitVnd: 0, openingCreditVnd: 0 },
    { code: '211', name: 'Tài sản cố định hữu hình', type: 'asset', openingDebitVnd: 0, openingCreditVnd: 0 },
    { code: '331', name: 'Phải trả cho người bán', type: 'liability', openingDebitVnd: 0, openingCreditVnd: 0 },
    { code: '3331', name: 'Thuế GTGT phải nộp (đầu ra)', type: 'liability', openingDebitVnd: 0, openingCreditVnd: 0 },
    { code: '334', name: 'Phải trả người lao động', type: 'liability', openingDebitVnd: 0, openingCreditVnd: 0 },
    { code: '411', name: 'Vốn đầu tư của chủ sở hữu', type: 'equity', openingDebitVnd: 0, openingCreditVnd: 0 },
    { code: '421', name: 'Lợi nhuận sau thuế chưa phân phối', type: 'equity', openingDebitVnd: 0, openingCreditVnd: 0 },
    { code: '511', name: 'Doanh thu bán hàng và cung cấp dịch vụ', type: 'revenue', openingDebitVnd: 0, openingCreditVnd: 0 },
    { code: '632', name: 'Giá vốn hàng bán', type: 'expense', openingDebitVnd: 0, openingCreditVnd: 0 },
    { code: '641', name: 'Chi phí bán hàng', type: 'expense', openingDebitVnd: 0, openingCreditVnd: 0 },
    { code: '642', name: 'Chi phí quản lý doanh nghiệp', type: 'expense', openingDebitVnd: 0, openingCreditVnd: 0 },
    { code: '811', name: 'Chi phí khác (Hủy hàng / hao hụt)', type: 'expense', openingDebitVnd: 0, openingCreditVnd: 0 },
  ];
}

export function getDefaultMasterSetupConfig(): ErpMasterSetupConfig {
  const now = new Date().toISOString();
  const year = now.slice(0, 4);
  const variables: ErpMasterSetupVariables = {
    companyName: 'CÔNG TY CỔ PHẦN ROAR COFFEE® VIỆT NAM',
    companyShortName: 'ROAR COFFEE®',
    companyLogoUrl: '',
    taxCode: '0318889990',
    hotline: '1900 8866',
    email: 'erp@roarcoffee.vn',
    address: 'TP. Hồ Chí Minh, Việt Nam',
    website: 'https://roarcoffee.vn',
    currency: 'VND',
    defaultVatPct: 8,
    accountingStandard: 'TT200',
    fiscalYearStart: `${year}-01-01`,
    inventoryMethod: 'FEFO',
    defaultMinStockQty: 10,
    nearExpiryAlertDays: 45,
    autoApprovalLimitVnd: 20_000_000,
    docPrefixes: {
      salesOrder: 'SO-',
      purchaseOrder: 'PO-',
      stockIn: 'NK-',
      stockOut: 'XK-',
      cashReceipt: 'PT-',
      cashPayment: 'PC-',
      journal: 'GL-',
    },
    updatedAt: now,
  };

  const defaultBinding = (
    moduleId: ErpSubModuleId,
    docPrefix: string,
    extra: Partial<ErpModuleSetupBinding> = {}
  ): ErpModuleSetupBinding => ({
    moduleId,
    enabled: true,
    defaultVatPct: 8,
    stockValuationMethod: 'FEFO',
    autoPostJournal: true,
    autoDeductStock: true,
    requireApprovalAboveVnd: 20_000_000,
    docPrefix,
    updatedAt: now,
    ...extra,
  });

  return {
    variables,
    moduleBindings: {
      sales_fmcg: defaultBinding('sales_fmcg', 'SO-', { notes: 'Kết nối kho xuất mặc định & tài khoản thu tiền bán hàng.' }),
      procurement_rfq: defaultBinding('procurement_rfq', 'PO-', { notes: 'Kết nối kho trung tâm nhập hàng & tài khoản chi NCC.' }),
      warehouse_wms: defaultBinding('warehouse_wms', 'WMS-', { notes: 'Điều phối tồn kho 4 cấp: Trung tâm → Điều phối → Phân phối → Dropshipping.' }),
      cash_treasury: defaultBinding('cash_treasury', 'PT-', { notes: 'Liên kết két tiền mặt (111) & tài khoản ngân hàng (112).' }),
      accounting_gl: defaultBinding('accounting_gl', 'GL-', { notes: 'Chuẩn hạch toán TT200/TT133 tự động từ các phân hệ.' }),
      pos_restaurant: defaultBinding('pos_restaurant', 'POS-', { notes: 'Kết nối kho cửa hàng, két quầy thu ngân & tài khoản VietQR.' }),
      chain_ops: defaultBinding('chain_ops', 'OPS-', { notes: 'Điều chuyển nội bộ giữa các cấp kho & kiểm soát hao hụt.' }),
      retail_loyalty: defaultBinding('retail_loyalty', 'RET-', { notes: 'Bán lẻ đa điểm, tích điểm & khuyến mãi đồng bộ giá bán.' }),
      chain_finance: defaultBinding('chain_finance', 'FIN-', { notes: 'P&L hợp nhất, tài sản cố định & đối soát ngân hàng.' }),
      store_ops: defaultBinding('store_ops', 'SOP-', { notes: 'Kiểm kê định kỳ theo kho & checklist vận hành ca.' }),
      omnichannel_tax: defaultBinding('omnichannel_tax', 'VAT-', { notes: 'Đơn đa kênh, Hub Dropshipping & phát hành hóa đơn VAT.' }),
      dms_franchise: defaultBinding('dms_franchise', 'DMS-', { notes: 'Tuyến phân phối đại lý gắn với kho phân phối khu vực.' }),
      mrp_qc: defaultBinding('mrp_qc', 'MO-', { notes: 'Kho NVL đầu vào & kho thành phẩm trung tâm sau QC.' }),
      hrm_suite: defaultBinding('hrm_suite', 'HR-', { notes: 'Đồng bộ nhân sự, hợp đồng & tài khoản ngân hàng chi lương.' }),
      fleet: defaultBinding('fleet', 'FLT-', { notes: 'Chuyến giao nhận xuất phát từ kho điều phối & thu hộ COD.' }),
      approvals: defaultBinding('approvals', 'APR-', { notes: 'Phê duyệt đa cấp theo hạn mức thiết lập tại Master Setup.' }),
      marketing_campaigns: defaultBinding('marketing_campaigns', 'MKT-', { notes: 'Chiến dịch quảng cáo đa kênh, ngân sách MKT & ROI theo chi nhánh.' }),
      marketing_trade_promo: defaultBinding('marketing_trade_promo', 'TRD-', { notes: 'Chương trình Trade MKT, Voucher, POSM & Chiết khấu điểm bán.' }),
      marketing_content_social: defaultBinding('marketing_content_social', 'CNT-', { notes: 'Kế hoạch nội dung, Livestream, Brand Assets & Social.' }),
      marketing_crm_leads: defaultBinding('marketing_crm_leads', 'CRM-', { notes: 'Phễu Lead B2B, HORECA, Affiliate & Đối tác Dropshipping.' }),
    },
    lastZeroResetAt: now,
    updatedAt: now,
  };
}

export function createZeroErpSuiteState(): ErpSuiteState {
  const now = new Date().toISOString();
  return {
    zeroInitialized: true,
    stateVersion: 1,
    masterSetup: getDefaultMasterSetupConfig(),
    boms: [],
    manufacturingOrders: [],
    qcChecks: [],
    glAccounts: getZeroGlAccounts(),
    journalEntries: [],
    rfqs: [],
    leaveRequests: [],
    employeeContracts: [],
    candidates: [],
    appraisals: [],
    restaurantTables: [],
    restaurantMenu: [],
    rentals: [],
    fleetVehicles: [],
    fleetLogs: [],
    timesheets: [],
    budgets: [],
    discussChannels: [],
    discussMessages: [],
    knowledgeArticles: [],
    lmsCourses: [],
    events: [],
    surveys: [],
    approvals: [],
    approvalWorkflows: [],
    esignDocs: [],
    maintenanceEquipment: [],
    maintenanceRequests: [],
    shiftPlans: [],
    referrals: [],
    workspaceDocs: [],
    spreadsheets: [],
    esgMetrics: [],
    studioApps: [],
    activityLogs: [],
    recordNotes: [],
    scheduledActivities: [],
    warehouses: [],
    stockLots: [],
    stockMoves: [],
    warehouseTransfers: [],
    salesOrders: [],
    debtEntries: [],
    fnbRecipes: [],
    cashVaults: [],
    cashTransactions: [],
    cashShifts: [],
    storeRemittances: [],
    kdsTickets: [],
    branchTransfers: [],
    wastageRecords: [],
    loyaltyMembers: [],
    giftVouchers: [],
    promoRules: [],
    retailReceipts: [],
    reorderRules: [],
    fixedAssets: [],
    bankReconciliations: [],
    automationRules: [],
    stocktakes: [],
    sopChecklists: [],
    deliveryOrders: [],
    vatInvoices: [],
    dmsRoutes: [],
    franchiseContracts: [],
    branchScopes: [],
    accountingPeriods: [
      {
        id: 'period_initial',
        period: now.slice(0, 7),
        label: `Kỳ ${now.slice(5, 7)}/${now.slice(0, 4)}`,
        status: 'open',
      },
    ],
    purchaseRequisitions: [],
    vendorPricelists: [],
    purchaseReturns: [],
    landedCosts: [],
    salesQuotations: [],
    salesPricelists: [],
    salesReturns: [],
    salesCommissionRules: [],
    warehouseBins: [],
    uomConversions: [],
    stockReservations: [],
    wavePicks: [],
    paymentRuns: [],
    prepaidExpenses: [],
    employeeAdvances: [],
    periodClosings: [],
    productCatalog: [],
    channelPriceConfigs: [],
    orderTemplates: [],
    orderDeposits: [],
    costAllocationPools: [],
    marginTargetRules: [],
    rebatePrograms: [],
    guardrailRules: [],
    lotRecalls: [],
    budgetControlPlans: [],
    auditDiffLogs: [],
    rolePermissions: [],
    deliveryTrips: [],
    adminCodRemittances: [],
    debtReminders: [],
    branchCashAudits: [],
    employeeProfiles: [],
    marketingCampaigns: [],
    marketingTradePrograms: [],
    marketingContents: [],
    marketingLeads: [],
    attendanceLocations: [],
    attendanceRecords: [],
    businessBranches: [],
  };
}

export function createZeroPosChainProState() {
  return {
    zeroInitialized: true,
    activeBranchId: '',
    branches: [],
    floorTables: [],
    fnbMenu: [],
    fnbModifiers: [],
    fnbRecipes: [],
    orders: [],
    kdsTickets: [],
    shifts: [],
    cashMovements: [],
    stockItems: [],
    customers: [],
    vouchers: [],
    auditLogs: [],
    hasCustomPin: false,
    updatedAt: new Date().toISOString(),
  };
}

export function hydrateMasterSetupState(raw: ErpSuiteState): ErpSuiteState {
  const defaults = getDefaultMasterSetupConfig();
  const existing = raw.masterSetup;
  return {
    ...raw,
    masterSetup: {
      variables: {
        ...defaults.variables,
        ...(existing?.variables || {}),
        docPrefixes: {
          ...defaults.variables.docPrefixes,
          ...(existing?.variables?.docPrefixes || {}),
        },
      },
      moduleBindings: {
        ...defaults.moduleBindings,
        ...(existing?.moduleBindings || {}),
      },
      lastZeroResetAt: existing?.lastZeroResetAt || defaults.lastZeroResetAt,
      updatedAt: existing?.updatedAt || defaults.updatedAt,
    },
  };
}

function tierToLegacyWarehouseType(tier: ErpWarehouseTier): ErpWarehouseLocation['type'] {
  if (tier === 'central_hub' || tier === 'dispatch_hub') return 'central_dc';
  if (tier === 'dropshipping_hub') return 'fnb_outlet';
  return 'retail_store';
}

export function registerErpMasterSetupRoutes(
  app: express.Express,
  deps: ErpMasterSetupDeps
): void {
  const readState = (): ErpSuiteState => {
    const fallback = createZeroErpSuiteState();
    const loaded = deps.readJsonFile<Partial<ErpSuiteState>>(deps.erpSuiteStateFile, fallback);
    return hydrateMasterSetupState({
      ...fallback,
      ...loaded,
    });
  };

  const saveState = (next: ErpSuiteState): ErpSuiteState => {
    next.stateVersion = (next.stateVersion || 1) + 1;
    if (next.masterSetup) {
      next.masterSetup.updatedAt = new Date().toISOString();
    }
    deps.writeJsonFile(deps.erpSuiteStateFile, next);
    return next;
  };

  // 1. GET Master Setup Summary
  app.get('/api/erp/setup/summary', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readState();
    const cashAccounts = (state.cashVaults || []).filter((v) => v.accountCode === '111');
    const bankAccounts = (state.cashVaults || []).filter((v) => v.accountCode === '112');
    res.json({
      ok: true,
      zeroInitialized: Boolean(state.zeroInitialized),
      masterSetup: state.masterSetup,
      counts: {
        products: (state.productCatalog || []).length,
        stockLots: (state.stockLots || []).length,
        warehouses: (state.warehouses || []).length,
        centralHubs: (state.warehouses || []).filter((w) => w.tier === 'central_hub').length,
        dispatchHubs: (state.warehouses || []).filter((w) => w.tier === 'dispatch_hub').length,
        distributionWhs: (state.warehouses || []).filter((w) => w.tier === 'distribution_wh').length,
        dropshippingHubs: (state.warehouses || []).filter((w) => w.tier === 'dropshipping_hub').length,
        employees: (state.employeeProfiles || []).length,
        cashAccounts: cashAccounts.length,
        bankAccounts: bankAccounts.length,
        salesOrders: (state.salesOrders || []).length,
        purchaseOrders: (state.rfqs || []).length,
      },
    });
  });

  // 2. POST Reset ALL ERP + POS data cleanly to 0
  app.post('/api/erp/setup/reset-zero', (req, res) => {
    const prev = readState();
    const authz = requireErpSetupPermission(
      req,
      res,
      deps.requireMemberSession,
      prev,
      'delete_config'
    );
    if (!authz) return;
    const preserveSetup = Boolean(req.body?.preserveSetup);
    const fresh = createZeroErpSuiteState();
    if (preserveSetup && prev.masterSetup) {
      fresh.masterSetup = {
        ...prev.masterSetup,
        lastZeroResetAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      fresh.warehouses = prev.warehouses || [];
      fresh.productCatalog = prev.productCatalog || [];
      fresh.businessBranches = prev.businessBranches || [];
      fresh.cashVaults = (prev.cashVaults || []).map((v) => ({
        ...v,
        openingBalanceVnd: 0,
        currentBalanceVnd: 0,
      }));
      fresh.employeeProfiles = prev.employeeProfiles || [];
      fresh.employeeContracts = prev.employeeContracts || [];
    }
    saveState(fresh);
    deps.writeJsonFile(deps.posChainProFile, createZeroPosChainProState());
    if (preserveSetup && (fresh.productCatalog || []).length > 0) {
      syncProductsToPosFnbMenu(
        fresh.productCatalog || [],
        deps.posChainProFile,
        deps.readJsonFile,
        deps.writeJsonFile
      );
    }
    for (const extraFile of deps.extraStateFiles) {
      deps.writeJsonFile(extraFile, { zeroInitialized: true, updatedAt: new Date().toISOString() });
    }
    res.json({ ok: true, state: fresh });
  });

  // 3. PUT Global Company & System Variables
  app.put('/api/erp/setup/variables', (req, res) => {
    const state = readState();
    const authz = requireErpSetupPermission(
      req,
      res,
      deps.requireMemberSession,
      state,
      'edit_config'
    );
    if (!authz) return;
    const body = req.body ?? {};
    const prevVars = state.masterSetup!.variables;
    const logoUrl =
      body.companyLogoUrl !== undefined
        ? String(body.companyLogoUrl || '').trim()
        : prevVars.companyLogoUrl || '';

    if (logoUrl && !isSafeLogoUrl(logoUrl)) {
      res.status(400).json({ error: 'URL Logo không hợp lệ. Chỉ chấp nhận ảnh https://, /assets hoặc ảnh tải lên.' });
      return;
    }

    const currency = body.currency === 'USD' ? 'USD' : 'VND';
    const accountingStandard = body.accountingStandard === 'TT133' ? 'TT133' : 'TT200';
    const inventoryMethod =
      body.inventoryMethod === 'FIFO' || body.inventoryMethod === 'AVG'
        ? body.inventoryMethod
        : 'FEFO';

    const rawPrefixes = body.docPrefixes && typeof body.docPrefixes === 'object' ? body.docPrefixes : {};
    const nextVars: ErpMasterSetupVariables = {
      companyName: clampStr(body.companyName ?? prevVars.companyName, 160) || prevVars.companyName,
      companyShortName:
        clampStr(body.companyShortName ?? prevVars.companyShortName, 80) || prevVars.companyShortName,
      companyLogoUrl: logoUrl,
      taxCode: clampStr(body.taxCode ?? prevVars.taxCode, 40),
      hotline: clampStr(body.hotline ?? prevVars.hotline, 40),
      email: clampStr(body.email ?? prevVars.email, 120),
      address: clampStr(body.address ?? prevVars.address, 240),
      website: clampStr(body.website ?? prevVars.website, 120),
      currency,
      defaultVatPct: clampNum(body.defaultVatPct ?? prevVars.defaultVatPct, 0, 30),
      accountingStandard,
      fiscalYearStart: clampStr(body.fiscalYearStart ?? prevVars.fiscalYearStart, 20) || prevVars.fiscalYearStart,
      inventoryMethod,
      defaultMinStockQty: Math.round(clampNum(body.defaultMinStockQty ?? prevVars.defaultMinStockQty, 0, 1_000_000)),
      nearExpiryAlertDays: Math.round(clampNum(body.nearExpiryAlertDays ?? prevVars.nearExpiryAlertDays, 1, 3650)),
      autoApprovalLimitVnd: Math.round(
        clampNum(body.autoApprovalLimitVnd ?? prevVars.autoApprovalLimitVnd, 0, 1e13)
      ),
      docPrefixes: {
        salesOrder: clampStr(rawPrefixes.salesOrder ?? prevVars.docPrefixes.salesOrder, 16) || 'SO-',
        purchaseOrder: clampStr(rawPrefixes.purchaseOrder ?? prevVars.docPrefixes.purchaseOrder, 16) || 'PO-',
        stockIn: clampStr(rawPrefixes.stockIn ?? prevVars.docPrefixes.stockIn, 16) || 'NK-',
        stockOut: clampStr(rawPrefixes.stockOut ?? prevVars.docPrefixes.stockOut, 16) || 'XK-',
        cashReceipt: clampStr(rawPrefixes.cashReceipt ?? prevVars.docPrefixes.cashReceipt, 16) || 'PT-',
        cashPayment: clampStr(rawPrefixes.cashPayment ?? prevVars.docPrefixes.cashPayment, 16) || 'PC-',
        journal: clampStr(rawPrefixes.journal ?? prevVars.docPrefixes.journal, 16) || 'GL-',
      },
      updatedAt: new Date().toISOString(),
    };

    state.masterSetup!.variables = nextVars;
    saveState(state);
    res.json({ ok: true, state });
  });

  // 4. POST / BULK-CHANNELS / DELETE Products & Multi-Channel POS FnB + POS Retail + ERP B2B Setup
  const VALID_SALES_CHANNELS: ErpProductSalesChannel[] = ['erp_fmcg', 'pos_fnb', 'pos_retail'];
  const normalizeSalesChannels = (raw: unknown, fallback?: ErpProductSalesChannel[]): ErpProductSalesChannel[] => {
    if (Array.isArray(raw)) {
      const cleaned = Array.from(
        new Set(
          raw.filter((c): c is ErpProductSalesChannel =>
            VALID_SALES_CHANNELS.includes(c as ErpProductSalesChannel)
          )
        )
      );
      return cleaned.length > 0 ? cleaned : ['erp_fmcg'];
    }
    return fallback && fallback.length > 0 ? fallback : ['erp_fmcg'];
  };

  app.post('/api/erp/setup/products', (req, res) => {
    const state = readState();
    const authz = requireErpSetupPermission(
      req,
      res,
      deps.requireMemberSession,
      state,
      'edit_products'
    );
    if (!authz) return;
    const body = req.body ?? {};
    const name = clampStr(body.name, 160);
    const sku = clampStr(body.sku, 48).toUpperCase();
    if (!name || !sku) {
      res.status(400).json({ error: 'Vui lòng nhập đầy đủ Mã SKU và Tên sản phẩm.' });
      return;
    }

    const now = new Date().toISOString();
    const catalog = [...(state.productCatalog || [])];
    const requestedId = clampStr(body.id, 60);
    const id = requestedId || uid('prd');
    const byIdIdx = requestedId ? catalog.findIndex((p) => p.id === requestedId) : -1;
    const existingIdx =
      byIdIdx >= 0 ? byIdIdx : catalog.findIndex((p) => p.sku.toUpperCase() === sku);
    const prevProduct = existingIdx >= 0 ? catalog[existingIdx] : undefined;

    const standardCostVnd = Math.round(clampNum(body.standardCostVnd, 0, 1e12));
    const baseListPriceVnd = Math.round(clampNum(body.baseListPriceVnd, 0, 1e12));
    const rawVat = clampNum(
      body.defaultVatPct ?? state.masterSetup?.variables.defaultVatPct ?? 8,
      0,
      30
    );
    const defaultVatPct: 0 | 5 | 8 | 10 =
      rawVat === 0 ? 0 : rawVat === 5 ? 5 : rawVat === 10 ? 10 : 8;
    const minStockQty = Math.round(
      clampNum(body.minStockQty ?? state.masterSetup?.variables.defaultMinStockQty ?? 10, 0, 1_000_000)
    );
    const shelfLifeDays = Math.round(clampNum(body.shelfLifeDays ?? 365, 1, 3650));
    const unit = clampStr(body.unit, 32) || 'Gói';
    const validCategories: ErpStockLot['category'][] = [
      'fmcg_dry',
      'fmcg_beverage',
      'fnb_fresh',
      'packaging',
      'retail_goods',
    ];
    const category: ErpStockLot['category'] = validCategories.includes(body.category)
      ? body.category
      : 'fmcg_dry';

    const salesChannels = normalizeSalesChannels(body.salesChannels, prevProduct?.salesChannels);
    const posFnbPriceRaw =
      body.posFnbPriceVnd !== undefined && body.posFnbPriceVnd !== '' && body.posFnbPriceVnd !== null
        ? Math.round(clampNum(body.posFnbPriceVnd, 0, 1e12))
        : undefined;
    const posRetailPriceRaw =
      body.posRetailPriceVnd !== undefined &&
      body.posRetailPriceVnd !== '' &&
      body.posRetailPriceVnd !== null
        ? Math.round(clampNum(body.posRetailPriceVnd, 0, 1e12))
        : undefined;
    const validFnbCategories: Array<NonNullable<ErpProductMaster['posFnbCategory']>> = [
      'Món chính',
      'Khai vị',
      'Đồ uống',
      'Tráng miệng',
      'Combo',
    ];
    const posFnbCategory = validFnbCategories.includes(body.posFnbCategory)
      ? (body.posFnbCategory as ErpProductMaster['posFnbCategory'])
      : prevProduct?.posFnbCategory || 'Đồ uống';
    const validFnbStations: Array<NonNullable<ErpProductMaster['posFnbStation']>> = [
      'bar',
      'hot_kitchen',
      'dessert',
    ];
    const posFnbStation = validFnbStations.includes(body.posFnbStation)
      ? (body.posFnbStation as ErpProductMaster['posFnbStation'])
      : prevProduct?.posFnbStation || 'bar';
    const posFnbPrepMinutes = Math.round(
      clampNum(body.posFnbPrepMinutes ?? prevProduct?.posFnbPrepMinutes ?? 4, 1, 120)
    );

    const product: ErpProductMaster = {
      ...(prevProduct || {}),
      id: prevProduct ? prevProduct.id : id,
      sku,
      barcode: clampStr(body.barcode, 64),
      name,
      brand:
        clampStr(body.brand, 80) ||
        prevProduct?.brand ||
        state.masterSetup?.variables.companyShortName ||
        'ROAR COFFEE®',
      catalogGroup: clampStr(body.catalogGroup, 64) || prevProduct?.catalogGroup || 'Sản phẩm chính',
      catalogStatus: 'active',
      productType: body.productType === 'service' ? 'service' : 'storable_lot',
      category,
      unit,
      standardCostVnd,
      baseListPriceVnd,
      defaultVatPct,
      minStockQty,
      shelfLifeDays,
      trackLots: body.trackLots !== false,
      defaultVendor: clampStr(body.defaultVendor, 120) || prevProduct?.defaultVendor || '',
      description:
        body.description !== undefined
          ? clampStr(body.description, 400) || undefined
          : prevProduct?.description,
      salesChannels,
      posFnbPriceVnd: posFnbPriceRaw && posFnbPriceRaw > 0 ? posFnbPriceRaw : undefined,
      posFnbCategory,
      posFnbStation,
      posFnbPrepMinutes,
      posFnbModifiersText:
        body.posFnbModifiersText !== undefined
          ? clampStr(body.posFnbModifiersText, 240) || undefined
          : prevProduct?.posFnbModifiersText,
      posRetailPriceVnd: posRetailPriceRaw && posRetailPriceRaw > 0 ? posRetailPriceRaw : undefined,
      posRetailCategory:
        body.posRetailCategory !== undefined
          ? clampStr(body.posRetailCategory, 80) || undefined
          : prevProduct?.posRetailCategory,
      posRetailShelfTag:
        body.posRetailShelfTag !== undefined
          ? clampStr(body.posRetailShelfTag, 60) || undefined
          : prevProduct?.posRetailShelfTag,
      active: body.active !== false,
      createdAt: prevProduct ? prevProduct.createdAt : now,
      updatedAt: now,
    };

    if (existingIdx >= 0) {
      catalog[existingIdx] = product;
    } else {
      catalog.unshift(product);
    }
    state.productCatalog = catalog;

    // Optional initial opening stock lot for selected warehouse
    const openingQty = Math.round(clampNum(body.openingQty, 0, 10_000_000));
    const warehouseId = clampStr(body.warehouseId, 60);
    if (openingQty > 0) {
      const targetWh =
        (state.warehouses || []).find((w) => w.id === warehouseId) || (state.warehouses || [])[0];
      if (targetWh) {
        const lots = [...(state.stockLots || [])];
        const expDate = new Date(Date.now() + shelfLifeDays * 86_400_000).toISOString().slice(0, 10);
        const lot: ErpStockLot = {
          id: uid('lot'),
          sku,
          productName: name,
          category,
          unit,
          warehouseId: targetWh.id,
          warehouseName: targetWh.name,
          lotNumber: `INIT-${sku}-${now.slice(2, 10).replace(/-/g, '')}`,
          mfgDate: now.slice(0, 10),
          expiryDate: expDate,
          nearExpiryDays: state.masterSetup?.variables.nearExpiryAlertDays || 45,
          openingQty,
          qtyOnHand: openingQty,
          unitCostVnd: standardCostVnd,
          minStockQty,
          sourceRef: 'Khởi tạo tồn đầu kỳ (Master Setup)',
          updatedAt: now,
        };
        lots.unshift(lot);
        state.stockLots = lots;
      }
    }

    saveState(state);
    const syncedFnbCount = syncProductsToPosFnbMenu(
      state.productCatalog,
      deps.posChainProFile,
      deps.readJsonFile,
      deps.writeJsonFile
    );
    res.json({ ok: true, product, syncedFnbCount, state });
  });

  // Bulk-link or toggle multi-channel distribution (ERP B2B / POS FnB / POS Retail / All 3 channels)
  app.post('/api/erp/setup/products/bulk-channels', (req, res) => {
    const state = readState();
    const authz = requireErpSetupPermission(
      req,
      res,
      deps.requireMemberSession,
      state,
      'edit_products'
    );
    if (!authz) return;

    const body = req.body ?? {};
    const productIds = Array.isArray(body.productIds)
      ? body.productIds.map((x: unknown) => clampStr(x, 80)).filter(Boolean)
      : [];
    const mode: 'set' | 'add' | 'remove' =
      body.mode === 'add' || body.mode === 'remove' ? body.mode : 'set';
    const targetChannels: ErpProductSalesChannel[] = Array.isArray(body.salesChannels)
      ? Array.from(
          new Set(
            body.salesChannels.filter((c: unknown): c is ErpProductSalesChannel =>
              VALID_SALES_CHANNELS.includes(c as ErpProductSalesChannel)
            )
          )
        )
      : [];

    if (productIds.length === 0 || targetChannels.length === 0) {
      res.status(400).json({
        error: 'Vui lòng chọn ít nhất 1 sản phẩm và 1 kênh bán hàng (ERP / POS F&B / POS Bán lẻ).',
      });
      return;
    }

    const idSet = new Set(productIds);
    const now = new Date().toISOString();
    let updatedCount = 0;

    state.productCatalog = (state.productCatalog || []).map((p) => {
      if (!idSet.has(p.id)) return p;
      const current: ErpProductSalesChannel[] =
        Array.isArray(p.salesChannels) && p.salesChannels.length > 0
          ? p.salesChannels
          : ['erp_fmcg'];
      let nextChannels: ErpProductSalesChannel[];
      if (mode === 'add') {
        nextChannels = Array.from(new Set([...current, ...targetChannels]));
      } else if (mode === 'remove') {
        nextChannels = current.filter((c) => !targetChannels.includes(c));
        if (nextChannels.length === 0) nextChannels = ['erp_fmcg'];
      } else {
        nextChannels = [...targetChannels];
      }
      updatedCount += 1;
      return {
        ...p,
        salesChannels: nextChannels,
        posFnbCategory: p.posFnbCategory || (nextChannels.includes('pos_fnb') ? 'Đồ uống' : undefined),
        posFnbStation: p.posFnbStation || (nextChannels.includes('pos_fnb') ? 'bar' : undefined),
        posRetailCategory:
          p.posRetailCategory ||
          (nextChannels.includes('pos_retail') ? p.catalogGroup || 'Hàng bán lẻ' : undefined),
        updatedAt: now,
      };
    });

    saveState(state);
    const syncedFnbCount = syncProductsToPosFnbMenu(
      state.productCatalog || [],
      deps.posChainProFile,
      deps.readJsonFile,
      deps.writeJsonFile
    );
    res.json({ ok: true, updatedCount, syncedFnbCount, state });
  });

  // Batch import products from standard Excel template (upserts by SKU + syncs POS FnB & POS Retail)
  app.post('/api/erp/setup/products/import-excel', (req, res) => {
    const state = readState();
    const authz = requireErpSetupPermission(
      req,
      res,
      deps.requireMemberSession,
      state,
      'edit_products'
    );
    if (!authz) return;

    const body = req.body ?? {};
    const rawItems = Array.isArray(body.items) ? body.items.slice(0, 2000) : [];
    if (rawItems.length === 0) {
      res.status(400).json({
        error: 'Danh sách sản phẩm nhập từ file Excel đang trống. Vui lòng kiểm tra lại form chuẩn.',
      });
      return;
    }

    const validCategories: ErpStockLot['category'][] = [
      'fmcg_dry',
      'fmcg_beverage',
      'fnb_fresh',
      'packaging',
      'retail_goods',
    ];
    const validFnbCategories: Array<NonNullable<ErpProductMaster['posFnbCategory']>> = [
      'Món chính',
      'Khai vị',
      'Đồ uống',
      'Tráng miệng',
      'Combo',
    ];
    const validFnbStations: Array<NonNullable<ErpProductMaster['posFnbStation']>> = [
      'bar',
      'hot_kitchen',
      'dessert',
    ];

    const now = new Date().toISOString();
    const catalog = [...(state.productCatalog || [])];
    const skuIndexMap = new Map<string, number>();
    catalog.forEach((p, idx) => skuIndexMap.set(p.sku.toUpperCase(), idx));

    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    for (const item of rawItems) {
      if (!item || typeof item !== 'object') {
        skippedCount += 1;
        continue;
      }
      const sku = clampStr(item.sku, 48).toUpperCase();
      const name = clampStr(item.name, 160);
      if (!sku || !name) {
        skippedCount += 1;
        continue;
      }

      const existingIdx = skuIndexMap.get(sku);
      const prev = existingIdx !== undefined ? catalog[existingIdx] : undefined;

      const standardCostVnd = Math.round(clampNum(item.standardCostVnd ?? prev?.standardCostVnd ?? 0, 0, 1e12));
      const baseListPriceVnd = Math.round(clampNum(item.baseListPriceVnd ?? prev?.baseListPriceVnd ?? 0, 0, 1e12));
      const rawVat = clampNum(
        item.defaultVatPct ?? prev?.defaultVatPct ?? state.masterSetup?.variables.defaultVatPct ?? 8,
        0,
        30
      );
      const defaultVatPct: 0 | 5 | 8 | 10 =
        rawVat === 0 ? 0 : rawVat === 5 ? 5 : rawVat === 10 ? 10 : 8;
      const minStockQty = Math.round(
        clampNum(item.minStockQty ?? prev?.minStockQty ?? state.masterSetup?.variables.defaultMinStockQty ?? 10, 0, 1_000_000)
      );
      const shelfLifeDays = Math.round(clampNum(item.shelfLifeDays ?? prev?.shelfLifeDays ?? 365, 1, 3650));
      const unit = clampStr(item.unit, 32) || prev?.unit || 'Gói';
      const category: ErpStockLot['category'] = validCategories.includes(item.category)
        ? item.category
        : prev?.category || 'fmcg_dry';

      const salesChannels = normalizeSalesChannels(item.salesChannels, prev?.salesChannels);
      const posFnbPriceRaw =
        item.posFnbPriceVnd !== undefined && item.posFnbPriceVnd !== '' && item.posFnbPriceVnd !== null
          ? Math.round(clampNum(item.posFnbPriceVnd, 0, 1e12))
          : prev?.posFnbPriceVnd;
      const posRetailPriceRaw =
        item.posRetailPriceVnd !== undefined &&
        item.posRetailPriceVnd !== '' &&
        item.posRetailPriceVnd !== null
          ? Math.round(clampNum(item.posRetailPriceVnd, 0, 1e12))
          : prev?.posRetailPriceVnd;
      const posFnbCategory = validFnbCategories.includes(item.posFnbCategory)
        ? (item.posFnbCategory as ErpProductMaster['posFnbCategory'])
        : prev?.posFnbCategory || 'Đồ uống';
      const posFnbStation = validFnbStations.includes(item.posFnbStation)
        ? (item.posFnbStation as ErpProductMaster['posFnbStation'])
        : prev?.posFnbStation || 'bar';
      const posFnbPrepMinutes = Math.round(
        clampNum(item.posFnbPrepMinutes ?? prev?.posFnbPrepMinutes ?? 4, 1, 120)
      );

      const nextProd: ErpProductMaster = {
        ...(prev || {}),
        id: prev ? prev.id : uid('prd'),
        sku,
        barcode: item.barcode !== undefined ? clampStr(item.barcode, 64) : prev?.barcode || '',
        name,
        brand:
          clampStr(item.brand, 80) ||
          prev?.brand ||
          state.masterSetup?.variables.companyShortName ||
          'ROAR COFFEE®',
        catalogGroup: clampStr(item.catalogGroup, 64) || prev?.catalogGroup || 'Sản phẩm chính',
        catalogStatus: 'active',
        productType: item.productType === 'service' ? 'service' : prev?.productType || 'storable_lot',
        category,
        unit,
        standardCostVnd,
        baseListPriceVnd,
        defaultVatPct,
        minStockQty,
        shelfLifeDays,
        trackLots: item.trackLots !== false,
        defaultVendor: clampStr(item.defaultVendor, 120) || prev?.defaultVendor || '',
        description:
          item.description !== undefined
            ? clampStr(item.description, 400) || undefined
            : prev?.description,
        salesChannels,
        posFnbPriceVnd: posFnbPriceRaw && posFnbPriceRaw > 0 ? posFnbPriceRaw : undefined,
        posFnbCategory,
        posFnbStation,
        posFnbPrepMinutes,
        posFnbModifiersText:
          item.posFnbModifiersText !== undefined
            ? clampStr(item.posFnbModifiersText, 240) || undefined
            : prev?.posFnbModifiersText,
        posRetailPriceVnd: posRetailPriceRaw && posRetailPriceRaw > 0 ? posRetailPriceRaw : undefined,
        posRetailCategory:
          item.posRetailCategory !== undefined
            ? clampStr(item.posRetailCategory, 80) || undefined
            : prev?.posRetailCategory,
        posRetailShelfTag:
          item.posRetailShelfTag !== undefined
            ? clampStr(item.posRetailShelfTag, 60) || undefined
            : prev?.posRetailShelfTag,
        active: item.active !== false,
        createdAt: prev ? prev.createdAt : now,
        updatedAt: now,
      };

      if (existingIdx !== undefined) {
        catalog[existingIdx] = nextProd;
        updatedCount += 1;
      } else {
        catalog.push(nextProd);
        skuIndexMap.set(sku, catalog.length - 1);
        createdCount += 1;
      }
    }

    state.productCatalog = catalog;
    saveState(state);
    const syncedFnbCount = syncProductsToPosFnbMenu(
      state.productCatalog,
      deps.posChainProFile,
      deps.readJsonFile,
      deps.writeJsonFile
    );
    res.json({
      ok: true,
      createdCount,
      updatedCount,
      skippedCount,
      syncedFnbCount,
      totalCatalog: catalog.length,
      state,
    });
  });

  app.delete('/api/erp/setup/products/:id', (req, res) => {
    const state = readState();
    const authz = requireErpSetupPermission(
      req,
      res,
      deps.requireMemberSession,
      state,
      'delete_products'
    );
    if (!authz) return;
    const id = clampStr(req.params.id, 80);
    const target = (state.productCatalog || []).find((p) => p.id === id);
    state.productCatalog = (state.productCatalog || []).filter((p) => p.id !== id);
    if (target) {
      state.stockLots = (state.stockLots || []).filter((l) => l.sku !== target.sku);
    }
    saveState(state);
    syncProductsToPosFnbMenu(
      state.productCatalog,
      deps.posChainProFile,
      deps.readJsonFile,
      deps.writeJsonFile
    );
    res.json({ ok: true, state });
  });

  // 5. POST / DELETE Multi-Tier Warehouses (Central -> Dispatch -> Distribution -> Dropshipping Hub)
  app.post('/api/erp/setup/warehouses', (req, res) => {
    const state = readState();
    const authz = requireErpSetupPermission(
      req,
      res,
      deps.requireMemberSession,
      state,
      'edit_config'
    );
    if (!authz) return;
    const { session } = authz;
    const body = req.body ?? {};
    const name = clampStr(body.name, 140);
    const code = clampStr(body.code, 40).toUpperCase();
    if (!name || !code) {
      res.status(400).json({ error: 'Vui lòng nhập Mã kho và Tên kho hàng.' });
      return;
    }

    const tier: ErpWarehouseTier = VALID_WAREHOUSE_TIERS.includes(body.tier)
      ? body.tier
      : 'central_hub';

    const now = new Date().toISOString();
    const warehouses = [...(state.warehouses || [])];
    const requestedId = clampStr(body.id, 60);
    const id = requestedId || uid('wh');
    const byIdIdx = requestedId ? warehouses.findIndex((w) => w.id === requestedId) : -1;
    const existingIdx =
      byIdIdx >= 0 ? byIdIdx : warehouses.findIndex((w) => w.code.toUpperCase() === code);
    const targetId = existingIdx >= 0 ? warehouses[existingIdx].id : id;

    let parentWarehouseId = clampStr(body.parentWarehouseId, 60) || undefined;
    let parentWarehouseName: string | undefined;
    if (tier === 'central_hub') {
      parentWarehouseId = undefined;
    } else if (parentWarehouseId) {
      if (parentWarehouseId === targetId) {
        res.status(400).json({ error: 'Kho không thể chọn chính mình làm kho cấp trên.' });
        return;
      }
      const parent = warehouses.find((w) => w.id === parentWarehouseId);
      if (parent) {
        parentWarehouseName = parent.name;
      } else {
        parentWarehouseId = undefined;
      }
    }

    const wh: ErpWarehouseLocation = {
      id: targetId,
      code,
      name,
      type: tierToLegacyWarehouseType(tier),
      tier,
      parentWarehouseId,
      parentWarehouseName,
      region: clampStr(body.region, 80) || 'Miền Nam',
      address: clampStr(body.address, 240) || 'TP. Hồ Chí Minh',
      managerName: clampStr(body.managerName, 100) || session.payload.fullName,
      managerPhone: clampStr(body.managerPhone, 30) || undefined,
      capacityUnits: Math.round(clampNum(body.capacityUnits ?? 5000, 0, 100_000_000)),
      autoReplenishFromParent: body.autoReplenishFromParent !== false,
      dropshipPartnerName:
        tier === 'dropshipping_hub' ? clampStr(body.dropshipPartnerName, 120) || undefined : undefined,
      active: body.active !== false,
      createdAt: existingIdx >= 0 ? warehouses[existingIdx].createdAt || now : now,
    };

    if (existingIdx >= 0) {
      warehouses[existingIdx] = wh;
    } else {
      warehouses.push(wh);
    }

    // Keep child parentWarehouseName synchronized when parent renamed
    state.warehouses = warehouses.map((w) =>
      w.parentWarehouseId === wh.id ? { ...w, parentWarehouseName: wh.name } : w
    );

    // Auto-bind first central/dispatch warehouse to core modules if not bound yet
    const bindings = state.masterSetup!.moduleBindings;
    if (tier === 'central_hub') {
      if (bindings.procurement_rfq && !bindings.procurement_rfq.defaultWarehouseId) {
        bindings.procurement_rfq.defaultWarehouseId = wh.id;
      }
      if (bindings.warehouse_wms && !bindings.warehouse_wms.defaultWarehouseId) {
        bindings.warehouse_wms.defaultWarehouseId = wh.id;
      }
      if (bindings.mrp_qc && !bindings.mrp_qc.defaultWarehouseId) {
        bindings.mrp_qc.defaultWarehouseId = wh.id;
      }
    }
    if (tier === 'distribution_wh' || tier === 'dispatch_hub') {
      if (bindings.sales_fmcg && !bindings.sales_fmcg.defaultWarehouseId) {
        bindings.sales_fmcg.defaultWarehouseId = wh.id;
      }
      if (bindings.dms_franchise && !bindings.dms_franchise.defaultWarehouseId) {
        bindings.dms_franchise.defaultWarehouseId = wh.id;
      }
    }
    if (tier === 'dropshipping_hub') {
      if (bindings.omnichannel_tax && !bindings.omnichannel_tax.defaultWarehouseId) {
        bindings.omnichannel_tax.defaultWarehouseId = wh.id;
      }
    }

    saveState(state);
    res.json({ ok: true, warehouse: wh, state });
  });

  app.delete('/api/erp/setup/warehouses/:id', (req, res) => {
    const state = readState();
    const authz = requireErpSetupPermission(
      req,
      res,
      deps.requireMemberSession,
      state,
      'delete_config'
    );
    if (!authz) return;
    const id = clampStr(req.params.id, 80);
    state.warehouses = (state.warehouses || [])
      .filter((w) => w.id !== id)
      .map((w) =>
        w.parentWarehouseId === id
          ? { ...w, parentWarehouseId: undefined, parentWarehouseName: undefined }
          : w
      );
    // Clear dangling references in moduleBindings
    const bindings = state.masterSetup?.moduleBindings || {};
    for (const key of Object.keys(bindings) as ErpSubModuleId[]) {
      const b = bindings[key];
      if (!b) continue;
      if (b.defaultWarehouseId === id) b.defaultWarehouseId = undefined;
      if (b.secondaryWarehouseId === id) b.secondaryWarehouseId = undefined;
    }
    saveState(state);
    res.json({ ok: true, state });
  });

  // 6. POST / DELETE Employee Accounts & HR Profiles
  app.post('/api/erp/setup/employees', (req, res) => {
    const state = readState();
    const authz = requireErpSetupPermission(
      req,
      res,
      deps.requireMemberSession,
      state,
      'edit_config'
    );
    if (!authz) return;
    const body = req.body ?? {};
    const fullName = clampStr(body.fullName, 120);
    const employeeCode = clampStr(body.employeeCode, 32).toUpperCase();
    const workEmail = clampStr(body.workEmail, 120).toLowerCase();
    if (!fullName || !employeeCode) {
      res.status(400).json({ error: 'Vui lòng nhập Mã nhân viên và Họ tên.' });
      return;
    }

    const now = new Date().toISOString();
    const profiles = [...(state.employeeProfiles || [])];
    const requestedId = clampStr(body.id, 60);
    const id = requestedId || uid('emp');
    const byIdIdx = requestedId ? profiles.findIndex((e) => e.id === requestedId) : -1;
    const existingIdx =
      byIdIdx >= 0
        ? byIdIdx
        : profiles.findIndex((e) => e.employeeCode.toUpperCase() === employeeCode);
    const baseSalaryVnd = Math.round(clampNum(body.baseSalaryVnd ?? 0, 0, 1e10));
    const departmentId = clampStr(body.departmentId, 40) || 'sales';
    const departmentName = clampStr(body.departmentName, 100) || 'Khối Kinh doanh';
    const jobTitle = clampStr(body.jobTitle, 100) || 'Chuyên viên';
    const workLocation = clampStr(body.workLocation, 140) || 'Trụ sở chính';
    const rbacRoleId = clampStr(body.rbacRoleId, 60) || 'sales_executive';
    const username =
      clampStr(body.username, 60).toLowerCase() ||
      (workEmail ? workEmail.split('@')[0] : employeeCode.toLowerCase());

    const profile: ErpEmployeeProfile = {
      ...(existingIdx >= 0 ? profiles[existingIdx] : {}),
      id: existingIdx >= 0 ? profiles[existingIdx].id : id,
      employeeCode,
      linkedUsername: username,
      rbacRoleId,
      fullName,
      workEmail: workEmail || `${username}@roarcoffee.vn`,
      workPhone: clampStr(body.workPhone, 30),
      departmentId,
      departmentName,
      jobTitle,
      managerName: clampStr(body.managerName, 100) || 'Ban Giám Đốc',
      workLocation,
      contractType:
        body.contractType === 'probation' ||
        body.contractType === 'fixed_12m' ||
        body.contractType === 'fixed_36m' ||
        body.contractType === 'collaborator'
          ? body.contractType
          : 'indefinite',
      hireDate: clampStr(body.hireDate, 20) || now.slice(0, 10),
      employmentStatus: body.employmentStatus === 'probation' ? 'probation' : 'active',
      gender: body.gender === 'female' ? 'female' : body.gender === 'other' ? 'other' : 'male',
      dateOfBirth: clampStr(body.dateOfBirth, 20) || '1995-01-01',
      nationality: 'Việt Nam',
      nationalId: clampStr(body.nationalId, 30),
      nationalIdIssueDate: '',
      nationalIdIssuePlace: '',
      personalTaxCode: clampStr(body.personalTaxCode, 30),
      socialInsuranceNo: clampStr(body.socialInsuranceNo, 30),
      healthInsuranceNo: '',
      maritalStatus: 'single',
      dependentsCount: 0,
      hometown: '',
      permanentAddress: '',
      currentAddress: '',
      emergencyContactName: '',
      emergencyContactPhone: '',
      emergencyContactRelation: '',
      educationLevel: 'bachelor',
      major: '',
      university: '',
      graduationYear: '',
      certifications: [],
      driverLicenseClass: 'none',
      bankName: clampStr(body.bankName, 80),
      bankAccountNo: clampStr(body.bankAccountNo, 50),
      bankAccountHolder: fullName.toUpperCase(),
      bankBranch: '',
      baseSalaryVnd,
      positionAllowanceVnd: Math.round(clampNum(body.positionAllowanceVnd ?? 0, 0, 1e9)),
      mealAllowanceVnd: 0,
      transportPhoneAllowanceVnd: 0,
      insuranceSalaryVnd: baseSalaryVnd,
      annualLeaveDays: 12,
      benefits: [],
      syncSource: 'hr_manual',
      lastSyncedAt: now,
      updatedAt: now,
    };

    if (existingIdx >= 0) {
      profiles[existingIdx] = profile;
    } else {
      profiles.unshift(profile);
    }
    state.employeeProfiles = profiles;

    // Keep HRM employeeContracts synced
    const contracts = [...(state.employeeContracts || [])];
    const cIdx = contracts.findIndex((c) => c.employeeCode === employeeCode);
    const contract: ErpEmployeeContract = {
      id: cIdx >= 0 ? contracts[cIdx].id : uid('ctr'),
      employeeCode,
      fullName,
      department: departmentName,
      title: jobTitle,
      managerName: profile.managerName,
      contractType: profile.contractType === 'probation' ? 'probation' : 'indefinite',
      startDate: profile.hireDate,
      endDate: '',
      baseSalaryVnd,
      annualLeaveQuota: 12,
      annualLeaveUsed: 0,
      status: 'active',
    };
    if (cIdx >= 0) contracts[cIdx] = contract;
    else contracts.unshift(contract);
    state.employeeContracts = contracts;

    // Optional login credential provisioning (hashed with scrypt!)
    const loginPassword = String(body.loginPassword || '').trim();
    if (loginPassword.length >= 6) {
      const members = deps.readMembers();
      const { salt, hash } = deps.hashMemberPassword(loginPassword);
      const mIdx = members.findIndex(
        (m) => m.email.toLowerCase() === profile.workEmail.toLowerCase() || m.username.toLowerCase() === username
      );
      const memberRole: 'manager' | 'staff' =
        body.memberRole === 'manager' || rbacRoleId === 'ceo' || rbacRoleId === 'cfo'
          ? 'manager'
          : 'staff';
      const memberRecord: StoredMemberLike = {
        id: mIdx >= 0 ? members[mIdx].id : uid('mbr'),
        username,
        fullName,
        email: profile.workEmail,
        phone: profile.workPhone,
        role: memberRole,
        isSuperAdmin: rbacRoleId === 'ceo' || rbacRoleId === 'system_admin',
        squadCode: departmentId.toUpperCase(),
        passwordSalt: salt,
        passwordHash: hash,
        language: mIdx >= 0 ? members[mIdx].language : 'vi',
        theme: mIdx >= 0 ? members[mIdx].theme : 'light',
        voiceReminderEnabled: mIdx >= 0 ? members[mIdx].voiceReminderEnabled : false,
        active: true,
        createdAt: mIdx >= 0 ? members[mIdx].createdAt : now,
        updatedAt: now,
      };
      if (mIdx >= 0) members[mIdx] = memberRecord;
      else members.push(memberRecord);
      deps.writeMembers(members);
    }

    saveState(state);
    res.json({ ok: true, employee: profile, state });
  });

  app.delete('/api/erp/setup/employees/:id', (req, res) => {
    const state = readState();
    const authz = requireErpSetupPermission(
      req,
      res,
      deps.requireMemberSession,
      state,
      'delete_config'
    );
    if (!authz) return;
    const id = clampStr(req.params.id, 80);
    const target = (state.employeeProfiles || []).find((e) => e.id === id);
    state.employeeProfiles = (state.employeeProfiles || []).filter((e) => e.id !== id);
    if (target) {
      state.employeeContracts = (state.employeeContracts || []).filter(
        (c) => c.employeeCode !== target.employeeCode
      );
    }
    saveState(state);
    res.json({ ok: true, state });
  });

  // 7. POST / DELETE Cash Vaults (111) & Bank Accounts (112)
  app.post('/api/erp/setup/accounts', (req, res) => {
    const state = readState();
    const authz = requireErpSetupPermission(
      req,
      res,
      deps.requireMemberSession,
      state,
      'edit_config'
    );
    if (!authz) return;
    const { session } = authz;
    const body = req.body ?? {};
    const name = clampStr(body.name, 140);
    const code = clampStr(body.code, 40).toUpperCase();
    const accountCode: '111' | '112' = body.accountCode === '112' ? '112' : '111';
    if (!name || !code) {
      res.status(400).json({ error: 'Vui lòng nhập Mã tài khoản và Tên quỹ/ngân hàng.' });
      return;
    }

    const now = new Date().toISOString();
    const vaults = [...(state.cashVaults || [])];
    const requestedId = clampStr(body.id, 60);
    const id = requestedId || uid(accountCode === '112' ? 'bank' : 'cash');
    const byIdIdx = requestedId ? vaults.findIndex((v) => v.id === requestedId) : -1;
    const existingIdx =
      byIdIdx >= 0 ? byIdIdx : vaults.findIndex((v) => v.code.toUpperCase() === code);
    const openingBalanceVnd = Math.round(clampNum(body.openingBalanceVnd ?? 0, 0, 1e14));
    const floatLimitVnd = Math.round(clampNum(body.floatLimitVnd ?? 0, 0, 1e14));
    const warehouseId = clampStr(body.warehouseId, 60) || undefined;
    const linkedWh = warehouseId
      ? (state.warehouses || []).find((w) => w.id === warehouseId)
      : undefined;

    const branchType: ErpCashVault['branchType'] =
      accountCode === '112'
        ? 'bank_account'
        : body.branchType === 'retail_drawer' || body.branchType === 'fnb_drawer'
          ? body.branchType
          : 'hq_safe';

    const vault: ErpCashVault = {
      id: existingIdx >= 0 ? vaults[existingIdx].id : id,
      code,
      name,
      branchType,
      warehouseId: linkedWh?.id,
      warehouseName: linkedWh?.name,
      accountCode,
      custodianName: clampStr(body.custodianName, 100) || session.payload.fullName,
      openingBalanceVnd,
      currentBalanceVnd:
        existingIdx >= 0
          ? vaults[existingIdx].currentBalanceVnd -
            vaults[existingIdx].openingBalanceVnd +
            openingBalanceVnd
          : openingBalanceVnd,
      floatLimitVnd,
      bankName: accountCode === '112' ? clampStr(body.bankName, 100) : undefined,
      bankAccountNo: accountCode === '112' ? clampStr(body.bankAccountNo, 60) : undefined,
      bankAccountHolder:
        accountCode === '112'
          ? clampStr(body.bankAccountHolder, 120) || state.masterSetup?.variables.companyName
          : undefined,
      bankBranch: accountCode === '112' ? clampStr(body.bankBranch, 100) : undefined,
      vietQrEnabled: accountCode === '112' ? body.vietQrEnabled !== false : false,
      active: body.active !== false,
      updatedAt: now,
    };

    if (existingIdx >= 0) {
      vaults[existingIdx] = vault;
    } else {
      vaults.push(vault);
    }
    state.cashVaults = vaults;

    // Synchronize GL 111 / 112 opening debit balances from Master Setup vaults
    const total111 = vaults
      .filter((v) => v.accountCode === '111')
      .reduce((s, v) => s + (v.openingBalanceVnd || 0), 0);
    const total112 = vaults
      .filter((v) => v.accountCode === '112')
      .reduce((s, v) => s + (v.openingBalanceVnd || 0), 0);
    state.glAccounts = (state.glAccounts || getZeroGlAccounts()).map((acc) => {
      if (acc.code === '111') return { ...acc, openingDebitVnd: total111 };
      if (acc.code === '112') return { ...acc, openingDebitVnd: total112 };
      return acc;
    });

    // Auto-bind first cash / bank account to core modules if unbound
    const bindings = state.masterSetup!.moduleBindings;
    if (accountCode === '111') {
      if (bindings.cash_treasury && !bindings.cash_treasury.defaultCashVaultId) {
        bindings.cash_treasury.defaultCashVaultId = vault.id;
      }
      if (bindings.pos_restaurant && !bindings.pos_restaurant.defaultCashVaultId) {
        bindings.pos_restaurant.defaultCashVaultId = vault.id;
      }
    } else {
      if (bindings.sales_fmcg && !bindings.sales_fmcg.defaultBankVaultId) {
        bindings.sales_fmcg.defaultBankVaultId = vault.id;
      }
      if (bindings.procurement_rfq && !bindings.procurement_rfq.defaultBankVaultId) {
        bindings.procurement_rfq.defaultBankVaultId = vault.id;
      }
      if (bindings.cash_treasury && !bindings.cash_treasury.defaultBankVaultId) {
        bindings.cash_treasury.defaultBankVaultId = vault.id;
      }
      if (bindings.pos_restaurant && !bindings.pos_restaurant.defaultBankVaultId) {
        bindings.pos_restaurant.defaultBankVaultId = vault.id;
      }
      if (bindings.hrm_suite && !bindings.hrm_suite.defaultBankVaultId) {
        bindings.hrm_suite.defaultBankVaultId = vault.id;
      }
    }

    saveState(state);
    res.json({ ok: true, account: vault, state });
  });

  app.delete('/api/erp/setup/accounts/:id', (req, res) => {
    const state = readState();
    const authz = requireErpSetupPermission(
      req,
      res,
      deps.requireMemberSession,
      state,
      'delete_config'
    );
    if (!authz) return;
    const id = clampStr(req.params.id, 80);
    state.cashVaults = (state.cashVaults || []).filter((v) => v.id !== id);
    const bindings = state.masterSetup?.moduleBindings || {};
    for (const key of Object.keys(bindings) as ErpSubModuleId[]) {
      const b = bindings[key];
      if (!b) continue;
      if (b.defaultCashVaultId === id) b.defaultCashVaultId = undefined;
      if (b.defaultBankVaultId === id) b.defaultBankVaultId = undefined;
    }
    saveState(state);
    res.json({ ok: true, state });
  });

  // 8. PUT / DELETE Per-Module Linked Settings (Connects every module to Master Setup!)
  app.put('/api/erp/setup/module-bindings/:moduleId', (req, res) => {
    const state = readState();
    const authz = requireErpSetupPermission(
      req,
      res,
      deps.requireMemberSession,
      state,
      'edit_config'
    );
    if (!authz) return;
    const moduleId = clampStr(req.params.moduleId, 60) as ErpSubModuleId;
    if (!VALID_SUB_MODULE_IDS.includes(moduleId)) {
      res.status(400).json({ error: 'Mã phân hệ không hợp lệ.' });
      return;
    }

    const body = req.body ?? {};
    const prev = state.masterSetup!.moduleBindings[moduleId];
    const now = new Date().toISOString();

    const nextBinding: ErpModuleSetupBinding = {
      moduleId,
      enabled: body.enabled !== false,
      defaultBranchId: clampStr(body.defaultBranchId, 60) || undefined,
      defaultWarehouseId: clampStr(body.defaultWarehouseId, 60) || undefined,
      secondaryWarehouseId: clampStr(body.secondaryWarehouseId, 60) || undefined,
      defaultCashVaultId: clampStr(body.defaultCashVaultId, 60) || undefined,
      defaultBankVaultId: clampStr(body.defaultBankVaultId, 60) || undefined,
      defaultOwnerEmployeeCode: clampStr(body.defaultOwnerEmployeeCode, 40) || undefined,
      defaultVatPct:
        body.defaultVatPct !== undefined && body.defaultVatPct !== ''
          ? clampNum(body.defaultVatPct, 0, 30)
          : prev?.defaultVatPct ?? state.masterSetup!.variables.defaultVatPct,
      stockValuationMethod:
        body.stockValuationMethod === 'FIFO' ||
        body.stockValuationMethod === 'AVG' ||
        body.stockValuationMethod === 'FEFO'
          ? body.stockValuationMethod
          : prev?.stockValuationMethod ?? state.masterSetup!.variables.inventoryMethod,
      autoPostJournal: body.autoPostJournal !== undefined ? Boolean(body.autoPostJournal) : prev?.autoPostJournal ?? true,
      autoDeductStock: body.autoDeductStock !== undefined ? Boolean(body.autoDeductStock) : prev?.autoDeductStock ?? true,
      requireApprovalAboveVnd:
        body.requireApprovalAboveVnd !== undefined && body.requireApprovalAboveVnd !== ''
          ? Math.round(clampNum(body.requireApprovalAboveVnd, 0, 1e13))
          : prev?.requireApprovalAboveVnd ?? state.masterSetup!.variables.autoApprovalLimitVnd,
      docPrefix: clampStr(body.docPrefix ?? prev?.docPrefix ?? '', 20) || undefined,
      notes: clampStr(body.notes ?? prev?.notes ?? '', 300) || undefined,
      updatedAt: now,
    };

    state.masterSetup!.moduleBindings[moduleId] = nextBinding;
    saveState(state);
    res.json({ ok: true, binding: nextBinding, state });
  });

  app.delete('/api/erp/setup/module-bindings/:moduleId', (req, res) => {
    const state = readState();
    const authz = requireErpSetupPermission(
      req,
      res,
      deps.requireMemberSession,
      state,
      'delete_config'
    );
    if (!authz) return;
    const moduleId = clampStr(req.params.moduleId, 60) as ErpSubModuleId;
    if (!VALID_SUB_MODULE_IDS.includes(moduleId)) {
      res.status(400).json({ error: 'Mã phân hệ không hợp lệ.' });
      return;
    }
    const defaultCfg = getDefaultMasterSetupConfig();
    state.masterSetup!.moduleBindings[moduleId] = defaultCfg.moduleBindings[moduleId] || {
      moduleId,
      enabled: true,
      defaultVatPct: state.masterSetup!.variables.defaultVatPct,
      stockValuationMethod: state.masterSetup!.variables.inventoryMethod,
      autoPostJournal: true,
      autoDeductStock: true,
      requireApprovalAboveVnd: state.masterSetup!.variables.autoApprovalLimitVnd,
      updatedAt: new Date().toISOString(),
    };
    saveState(state);
    res.json({ ok: true, binding: state.masterSetup!.moduleBindings[moduleId], state });
  });

  // 9. POST / DELETE Company Branches & Business Locations (Chi nhánh, VPĐD, Cửa hàng, Xưởng, ĐĐKD)
  app.post('/api/erp/setup/branches', (req, res) => {
    const state = readState();
    const authz = requireErpSetupPermission(
      req,
      res,
      deps.requireMemberSession,
      state,
      'edit_config'
    );
    if (!authz) return;
    const { session } = authz;
    const body = req.body ?? {};
    const code = clampStr(body.code, 40).toUpperCase();
    const name = clampStr(body.name, 160);
    if (!code || !name) {
      res.status(400).json({ error: 'Vui lòng nhập Mã chi nhánh/ĐĐKD và Tên chi nhánh.' });
      return;
    }

    const branchType: ErpBusinessBranchType = VALID_BRANCH_TYPES.includes(body.branchType)
      ? body.branchType
      : 'regional_branch';
    const now = new Date().toISOString();
    const branches = [...(state.businessBranches || [])];
    const requestedId = clampStr(body.id, 60);
    const byIdIdx = requestedId ? branches.findIndex((b) => b.id === requestedId) : -1;
    const existingIdx =
      byIdIdx >= 0 ? byIdIdx : branches.findIndex((b) => b.code.toUpperCase() === code);
    const id = existingIdx >= 0 ? branches[existingIdx].id : uid('br');

    const parentBranchId = clampStr(body.parentBranchId, 60) || undefined;
    const parentBranch = parentBranchId
      ? branches.find((b) => b.id === parentBranchId && b.id !== id)
      : undefined;

    const linkedWarehouseId = clampStr(body.linkedWarehouseId, 60) || undefined;
    const linkedWh = linkedWarehouseId
      ? (state.warehouses || []).find((w) => w.id === linkedWarehouseId)
      : undefined;

    const linkedCashVaultId = clampStr(body.linkedCashVaultId, 60) || undefined;
    const linkedCash = linkedCashVaultId
      ? (state.cashVaults || []).find((v) => v.id === linkedCashVaultId && v.accountCode === '111')
      : undefined;

    const linkedBankVaultId = clampStr(body.linkedBankVaultId, 60) || undefined;
    const linkedBank = linkedBankVaultId
      ? (state.cashVaults || []).find((v) => v.id === linkedBankVaultId && v.accountCode === '112')
      : undefined;

    const latRaw = body.latitude !== undefined && body.latitude !== '' ? Number(body.latitude) : NaN;
    const lngRaw = body.longitude !== undefined && body.longitude !== '' ? Number(body.longitude) : NaN;
    const hasCoords =
      Number.isFinite(latRaw) &&
      Number.isFinite(lngRaw) &&
      latRaw >= -90 &&
      latRaw <= 90 &&
      lngRaw >= -180 &&
      lngRaw <= 180;
    const geofenceRadiusMeters = Math.round(clampNum(body.geofenceRadiusMeters ?? 150, 20, 5000));
    const syncAttendanceLocation = body.syncAttendanceLocation !== false;

    let linkedAttendanceLocationId =
      existingIdx >= 0 ? branches[existingIdx].linkedAttendanceLocationId : undefined;

    // Auto-sync GPS/QR Attendance Location when branch has coordinates
    if (syncAttendanceLocation && hasCoords) {
      const attLocs = [...(state.attendanceLocations || [])];
      const attIdx = attLocs.findIndex(
        (l) =>
          (linkedAttendanceLocationId && l.id === linkedAttendanceLocationId) ||
          l.code.toUpperCase() === code
      );
      const attLocId = attIdx >= 0 ? attLocs[attIdx].id : uid('attloc');
      const attLoc: ErpAttendanceLocation = {
        id: attLocId,
        code,
        name,
        address: clampStr(body.address, 260) || clampStr(body.province, 80),
        warehouseId: linkedWh?.id,
        latitude: Number(latRaw.toFixed(6)),
        longitude: Number(lngRaw.toFixed(6)),
        radiusMeters: geofenceRadiusMeters,
        shiftStartTime: attIdx >= 0 ? attLocs[attIdx].shiftStartTime : '08:30',
        shiftEndTime: attIdx >= 0 ? attLocs[attIdx].shiftEndTime : '17:30',
        allowQr: true,
        allowGps: true,
        qrSecret:
          attIdx >= 0
            ? attLocs[attIdx].qrSecret
            : crypto.randomBytes(16).toString('hex'),
        active: body.status !== 'closed' && body.status !== 'paused',
        createdAt: attIdx >= 0 ? attLocs[attIdx].createdAt : now,
      };
      if (attIdx >= 0) attLocs[attIdx] = attLoc;
      else attLocs.unshift(attLoc);
      state.attendanceLocations = attLocs;
      linkedAttendanceLocationId = attLocId;
    }

    const status: ErpBusinessBranch['status'] =
      body.status === 'setup' || body.status === 'paused' || body.status === 'closed'
        ? body.status
        : 'active';

    const branch: ErpBusinessBranch = {
      id,
      code,
      name,
      branchType,
      parentBranchId: parentBranch?.id,
      parentBranchName: parentBranch?.name,
      region: clampStr(body.region, 60) || 'Miền Nam',
      province: clampStr(body.province, 80) || 'TP. Hồ Chí Minh',
      address: clampStr(body.address, 260),
      taxSubCode: clampStr(body.taxSubCode, 40) || undefined,
      businessLicenseNo: clampStr(body.businessLicenseNo, 60) || undefined,
      phone: clampStr(body.phone, 40),
      email: clampStr(body.email, 120) || undefined,
      managerName: clampStr(body.managerName, 100) || session.payload.fullName,
      managerEmployeeCode: clampStr(body.managerEmployeeCode, 40) || undefined,
      linkedWarehouseId: linkedWh?.id,
      linkedWarehouseName: linkedWh?.name,
      linkedCashVaultId: linkedCash?.id,
      linkedCashVaultName: linkedCash?.name,
      linkedBankVaultId: linkedBank?.id,
      linkedBankVaultName: linkedBank?.name,
      latitude: hasCoords ? Number(latRaw.toFixed(6)) : undefined,
      longitude: hasCoords ? Number(lngRaw.toFixed(6)) : undefined,
      geofenceRadiusMeters: hasCoords ? geofenceRadiusMeters : undefined,
      operatingHours: clampStr(body.operatingHours, 60) || '08:00 - 17:30',
      status,
      syncAttendanceLocation,
      linkedAttendanceLocationId,
      note: clampStr(body.note, 300) || undefined,
      createdAt: existingIdx >= 0 ? branches[existingIdx].createdAt : now,
      updatedAt: now,
    };

    if (existingIdx >= 0) branches[existingIdx] = branch;
    else branches.push(branch);
    state.businessBranches = branches;

    // Also keep branchScopes in sync for Power Governance / Branch RBAC
    const scopes = [...(state.branchScopes || [])];
    const scopeId = `bscope_${branch.id}`;
    const scopeIdx = scopes.findIndex((s) => s.id === scopeId);
    const allowedWarehouseIds = branch.linkedWarehouseId ? [branch.linkedWarehouseId] : [];
    const allowedVaultIds = [branch.linkedCashVaultId, branch.linkedBankVaultId].filter(
      (v): v is string => Boolean(v)
    );
    const scopeRecord = {
      id: scopeId,
      memberLabel: `${branch.code} · ${branch.name} (${branch.managerName})`,
      roleScope:
        branch.branchType === 'headquarters'
          ? ('chain_admin' as const)
          : ('store_manager' as const),
      allowedWarehouseIds,
      allowedVaultIds,
      canApproveStocktake: true,
      canIssueVat: branch.branchType === 'headquarters' || branch.branchType === 'regional_branch',
      canOverrideCreditLimit: branch.branchType === 'headquarters',
      active: branch.status === 'active',
      updatedBy: session.payload.fullName || session.payload.username || 'Quản trị viên',
      updatedAt: now,
    };
    if (scopeIdx >= 0) scopes[scopeIdx] = scopeRecord;
    else scopes.push(scopeRecord);
    state.branchScopes = scopes;

    // Auto-bind first active branch to core modules if unbound
    const bindings = state.masterSetup!.moduleBindings;
    for (const key of Object.keys(bindings) as ErpSubModuleId[]) {
      const b = bindings[key];
      if (b && !b.defaultBranchId) {
        b.defaultBranchId = branch.id;
      }
    }

    saveState(state);
    res.json({ ok: true, branch, state });
  });

  app.delete('/api/erp/setup/branches/:id', (req, res) => {
    const state = readState();
    const authz = requireErpSetupPermission(
      req,
      res,
      deps.requireMemberSession,
      state,
      'delete_config'
    );
    if (!authz) return;
    const id = clampStr(req.params.id, 80);
    const target = (state.businessBranches || []).find((b) => b.id === id);
    state.businessBranches = (state.businessBranches || [])
      .filter((b) => b.id !== id)
      .map((b) =>
        b.parentBranchId === id
          ? { ...b, parentBranchId: undefined, parentBranchName: undefined }
          : b
      );
    state.branchScopes = (state.branchScopes || []).filter(
      (s) => s.id !== id && s.id !== `bscope_${id}`
    );
    if (target?.linkedAttendanceLocationId) {
      state.attendanceLocations = (state.attendanceLocations || []).filter(
        (l) => l.id !== target.linkedAttendanceLocationId
      );
    }
    const bindings = state.masterSetup?.moduleBindings || {};
    for (const key of Object.keys(bindings) as ErpSubModuleId[]) {
      const b = bindings[key];
      if (b && b.defaultBranchId === id) b.defaultBranchId = undefined;
    }
    saveState(state);
    res.json({ ok: true, state });
  });
}
