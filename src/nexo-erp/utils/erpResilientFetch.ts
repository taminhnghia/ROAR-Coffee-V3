import {
  COMPANY_DEMO_ACCOUNTS,
  findCompanyAccountByIdentifier,
  findCompanyAccountByRoleId,
} from '../data/erpCompanyOrgMatrix';
import type { ErpModulesConfig, ErpProductMaster, ErpSuiteState } from '../types/erpTypes';
import type { PosChainProState } from '../types/posChainPro';

const LOCAL_ERP_STATE_KEY = 'roar_erp_local_state_v1';
const LOCAL_ERP_MODULES_KEY = 'roar_erp_local_modules_v1';
const LOCAL_POS_STATE_KEY = 'roar_erp_local_pos_v1';

interface LocalErpUser {
  sub: string;
  userId: string;
  username: string;
  role: 'manager' | 'staff';
  fullName: string;
  email: string;
  isSuperAdmin: boolean;
  activeRoleId: string;
}

// Keep fallback session strictly in JS memory (never localStorage)
let localFallbackUser: LocalErpUser | null = null;
let localFallbackToken: string | null = null;
let serverOfflineMode = false;

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function buildDefaultLocalErpState(): ErpSuiteState {
  const now = new Date().toISOString();
  return {
    boms: [],
    manufacturingOrders: [],
    qcChecks: [],
    glAccounts: [
      { id: 'gl_111', code: '111', name: 'Tiền mặt tại quỹ', type: 'asset', balanceVnd: 185000000 },
      { id: 'gl_112', code: '112', name: 'Tiền gửi ngân hàng Vietcombank', type: 'asset', balanceVnd: 640000000 },
      { id: 'gl_131', code: '131', name: 'Phải thu khách hàng B2B', type: 'asset', balanceVnd: 120000000 },
      { id: 'gl_156', code: '156', name: 'Hàng hóa kho ROAR COFFEE', type: 'asset', balanceVnd: 490000000 },
      { id: 'gl_511', code: '511', name: 'Doanh thu bán hàng & cung cấp dịch vụ', type: 'revenue', balanceVnd: 820000000 },
    ],
    journalEntries: [],
    rfqs: [],
    warehouses: [
      {
        id: 'wh_hcm_dc',
        code: 'WH-HCM-DC',
        name: 'Kho Tổng ROAR COFFEE — TP.HCM',
        address: 'TP. Hồ Chí Minh',
        manager: 'Nguyễn Thanh Hải',
        branchName: 'Kho Trung tâm TP.HCM',
        tier: 'central_dc',
        active: true,
      },
      {
        id: 'wh_dl_roast',
        code: 'WH-DL-ROAST',
        name: 'Xưởng Rang & Kho Nhân Xanh Đắk Lắk',
        address: 'Buôn Ma Thuột, Đắk Lắk',
        manager: 'Đỗ Hoàng Sơn',
        branchName: 'Xưởng Rang Đắk Lắk',
        tier: 'roastery_hub',
        active: true,
      },
    ],
    stockMoves: [],
    warehouseTransfers: [],
    salesOrders: [],
    debtEntries: [],
    fnbRecipes: [],
    deliveryTrips: [],
    cashVaults: [
      {
        id: 'vault_hq',
        code: 'QUY-HQ',
        name: 'Quỹ Trung Tâm ROAR COFFEE',
        type: 'bank',
        branchName: 'Trụ sở chính',
        currency: 'VND',
        balanceVnd: 640000000,
        updatedAt: now,
      },
    ],
    cashTransactions: [],
    cashShifts: [],
    storeRemittances: [],
    adminCodRemittances: [],
    debtReminders: [],
    branchCashAudits: [],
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
    accountingPeriods: [],
    dmsRoutes: [],
    franchiseContracts: [],
    branchScopes: [],
    purchaseRequisitions: [],
    vendorPricelists: [],
    purchaseReturns: [],
    landedCosts: [],
    salesQuotations: [],
    salesReturns: [],
    commissionRules: [],
    creditChecks: [],
    binLocations: [],
    stockLots: [],
    wavePicks: [],
    paymentRuns: [],
    prepaidExpenses: [],
    employeeAdvances: [],
    periodClosings: [],
    approvals: [],
    approvalWorkflows: [],
    esignDocs: [],
    maintenanceEquipment: [],
    maintenanceRequests: [],
    shiftPlans: [],
    referrals: [],
    activityLogs: [],
    recordNotes: [],
    scheduledActivities: [],
    rebatePrograms: [],
    guardrailRules: [],
    lotRecalls: [],
    budgetControlPlans: [],
    auditDiffLogs: [],
    rolePermissions: [],
    leaveRequests: [],
    employeeContracts: [],
    employeeProfiles: [],
    candidates: [],
    appraisals: [],
    restaurantTables: [],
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
    workspaceDocs: [],
    spreadsheets: [],
    esgMetrics: [],
    studioApps: [],
    productCatalog: [],
    priceLists: [],
    taxRules: [],
    uomList: [],
    warehouseZones: [],
    masterSetup: {
      companyName: 'CÔNG TY TNHH ROAR COFFEE VIỆT NAM',
      taxCode: '0318889990',
      address: 'TP. Hồ Chí Minh, Việt Nam',
      phone: '0901 000 001',
      email: 'roarcoffee.vn@gmail.com',
      website: 'https://roarcoffee.vn',
      defaultCurrency: 'VND',
      defaultVatPct: 8,
      fiscalYearStartMonth: 1,
      updatedAt: now,
    },
  } as unknown as ErpSuiteState;
}

async function hydrateLocalCatalogFromSnapshot(): Promise<ErpSuiteState> {
  const existing = readLocalJson<ErpSuiteState | null>(LOCAL_ERP_STATE_KEY, null);
  const state = existing || buildDefaultLocalErpState();
  if (Array.isArray(state.productCatalog) && state.productCatalog.length > 0) {
    return state;
  }
  try {
    const snapRes = await fetch('/roar-snapshot.json');
    const ct = snapRes.headers.get('content-type') || '';
    if (snapRes.ok && ct.includes('application/json')) {
      const snap = (await snapRes.json()) as { tables?: { products?: Array<Record<string, unknown>> } };
      const prods = snap?.tables?.products || [];
      const now = new Date().toISOString();
      state.productCatalog = prods.slice(0, 120).map((p, idx): ErpProductMaster => {
        const price = Math.max(0, Number(p.price_vnd || 0));
        return {
          id: `prod_roar_${String(p.id || idx + 1)}`,
          sku: String(p.sku || `ROAR-${idx + 1}`).toUpperCase(),
          barcode: String(p.barcode || ''),
          name: String(p.name_vi || p.name_en || `Sản phẩm ROAR #${idx + 1}`),
          nameEn: String(p.name_en || ''),
          brand: 'ROAR COFFEE®',
          originRegion: String(p.origin_region || 'Đắk Lắk'),
          productType: 'storable_lot',
          category: 'fmcg_dry',
          unit: 'Gói',
          standardCostVnd: Math.round(price * 0.56),
          baseListPriceVnd: price,
          defaultVatPct: 8,
          minStockQty: Math.max(5, Number(p.low_stock_threshold || 10)),
          shelfLifeDays: 365,
          trackLots: true,
          defaultVendor: 'Xưởng Rang ROAR COFFEE',
          active: p.status !== 'inactive',
          createdAt: now,
          updatedAt: now,
        };
      });
      writeLocalJson(LOCAL_ERP_STATE_KEY, state);
    }
  } catch {
    // Snapshot optional
  }
  return state;
}

function getDefaultLocalPosState(): PosChainProState {
  return {
    branches: [],
    activeBranch: 'CN Quận 1 Flagship',
    menuItems: [],
    tables: [],
    orders: [],
    shifts: [],
    kdsQueue: [],
  } as unknown as PosChainProState;
}

function issueLocalUser(roleId: string, override?: Partial<LocalErpUser>): LocalErpUser {
  const spec = findCompanyAccountByRoleId(roleId) || COMPANY_DEMO_ACCOUNTS[0];
  const user: LocalErpUser = {
    sub: override?.sub || `erp_local_${spec.roleId}`,
    userId: override?.userId || `erp_local_${spec.roleId}`,
    username: override?.username || spec.username,
    role: spec.memberRole === 'manager' ? 'manager' : 'staff',
    fullName: override?.fullName || spec.fullName,
    email: override?.email || spec.email,
    isSuperAdmin: Boolean(override?.isSuperAdmin ?? spec.isSuperAdmin),
    activeRoleId: spec.roleId,
  };
  localFallbackUser = user;
  localFallbackToken = `roar_erp_local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return user;
}

async function handleLocalErpApiFallback(input: string, init: RequestInit = {}): Promise<Response> {
  const url = new URL(input, window.location.origin);
  const pathname = url.pathname;
  const method = (init.method || 'GET').toUpperCase();
  let body: Record<string, unknown> = {};
  if (typeof init.body === 'string' && init.body.trim()) {
    try {
      body = JSON.parse(init.body) as Record<string, unknown>;
    } catch {
      body = {};
    }
  }

  const companyRoles = COMPANY_DEMO_ACCOUNTS.map((acc) => ({
    roleId: acc.roleId,
    username: acc.username,
    email: acc.email,
    fullName: acc.fullName,
    titleVi: acc.titleVi,
    departmentName: acc.departmentName,
    memberRole: acc.memberRole === 'manager' ? 'manager' : 'staff',
    isSuperAdmin: Boolean(acc.isSuperAdmin),
  }));

  if (pathname === '/api/erp/auth/session') {
    return jsonResponse({
      authenticated: Boolean(localFallbackUser),
      user: localFallbackUser,
      companyRoles,
      localFallback: true,
    });
  }

  if (pathname === '/api/erp/auth/logout' && method === 'POST') {
    localFallbackUser = null;
    localFallbackToken = null;
    return jsonResponse({ ok: true });
  }

  if (pathname === '/api/erp/auth/company-session' && method === 'POST') {
    const roleId = String(body.roleId || 'ceo').trim();
    const spec = findCompanyAccountByRoleId(roleId) || COMPANY_DEMO_ACCOUNTS[0];
    const user = issueLocalUser(spec.roleId);
    return jsonResponse({ ok: true, token: localFallbackToken, user, roleSpec: spec, localFallback: true });
  }

  if (pathname === '/api/erp/auth/login' && method === 'POST') {
    const identifier = String(body.identifier || body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!identifier || !password) {
      return jsonResponse({ error: 'Vui lòng nhập email/tài khoản và mật khẩu.' }, 400);
    }
    const demoPassOk = password === 'Nexo@2026' || password === 'Roar@2026' || password === 'RoarAdmin!2026';
    if (
      (identifier === 'admin@roarcoffee.vn' || identifier === 'admin' || identifier === 'roarcoffee.vn@gmail.com') &&
      demoPassOk
    ) {
      const user = issueLocalUser('ceo', {
        sub: 'roar_local_admin',
        userId: 'roar_local_admin',
        username: 'admin',
        fullName: 'ROAR COFFEE Administrator',
        email: identifier.includes('@') ? identifier : 'admin@roarcoffee.vn',
        isSuperAdmin: true,
      });
      return jsonResponse({ ok: true, token: localFallbackToken, user, localFallback: true });
    }
    const spec = findCompanyAccountByIdentifier(identifier);
    if (spec && demoPassOk) {
      const user = issueLocalUser(spec.roleId);
      return jsonResponse({ ok: true, token: localFallbackToken, user, localFallback: true });
    }
    return jsonResponse({ error: 'Thông tin đăng nhập ROAR ERP không chính xác.' }, 401);
  }

  if (pathname === '/api/erp/modules-config') {
    if (method === 'PUT' || method === 'POST') {
      const nextCfg: ErpModulesConfig = {
        preset: (body.preset as ErpModulesConfig['preset']) || 'all',
        disabledModules: Array.isArray(body.disabledModules)
          ? (body.disabledModules as ErpModulesConfig['disabledModules'])
          : [],
        updatedAt: new Date().toISOString(),
      };
      writeLocalJson(LOCAL_ERP_MODULES_KEY, nextCfg);
      return jsonResponse({ ok: true, config: nextCfg });
    }
    const cfg = readLocalJson<ErpModulesConfig>(LOCAL_ERP_MODULES_KEY, {
      preset: 'all',
      disabledModules: [],
      updatedAt: new Date().toISOString(),
    });
    return jsonResponse({ config: cfg });
  }

  if (pathname === '/api/erp/roar-bridge/summary' || pathname === '/api/erp/roar-bridge/sync') {
    const state = await hydrateLocalCatalogFromSnapshot();
    const catalogCount = Array.isArray(state.productCatalog) ? state.productCatalog.length : 0;
    const summary = {
      roarStorefront: {
        totalProducts: catalogCount,
        activeProducts: catalogCount,
        lowStockProducts: 0,
        totalOrders: Array.isArray(state.salesOrders) ? state.salesOrders.length : 0,
        paidOrders: 0,
        totalRevenueVnd: 0,
        totalUsers: 1,
        b2bPartners: 0,
        b2bInquiries: 0,
      },
      erpSuite: {
        catalogItems: catalogCount,
        stockLots: Array.isArray(state.stockLots) ? state.stockLots.length : 0,
        salesOrders: Array.isArray(state.salesOrders) ? state.salesOrders.length : 0,
        warehouses: Array.isArray(state.warehouses) ? state.warehouses.length : 0,
        employees: COMPANY_DEMO_ACCOUNTS.length,
        cashVaults: Array.isArray(state.cashVaults) ? state.cashVaults.length : 0,
        boms: Array.isArray(state.boms) ? state.boms.length : 0,
        manufacturingOrders: Array.isArray(state.manufacturingOrders) ? state.manufacturingOrders.length : 0,
      },
    };
    if (pathname.endsWith('/sync')) {
      return jsonResponse({
        ok: true,
        report: { productsSynced: catalogCount, lotsSynced: 0, ordersSynced: 0 },
        summary,
      });
    }
    return jsonResponse({ ok: true, ...summary });
  }

  if (pathname === '/api/erp/state' || pathname === '/api/erp/state/hydrate') {
    const state = await hydrateLocalCatalogFromSnapshot();
    if (method === 'POST' && body.snapshot && typeof body.snapshot === 'object') {
      const merged = { ...state, ...(body.snapshot as Partial<ErpSuiteState>) };
      writeLocalJson(LOCAL_ERP_STATE_KEY, merged);
      return jsonResponse({ ok: true, state: merged });
    }
    return jsonResponse({ state });
  }

  if (pathname.startsWith('/api/pos-chain-pro/')) {
    const posState = readLocalJson<PosChainProState>(LOCAL_POS_STATE_KEY, getDefaultLocalPosState());
    return jsonResponse({ ok: true, state: posState });
  }

  if (pathname.startsWith('/api/wms-3pl/') || pathname.startsWith('/api/nexo-')) {
    return jsonResponse({ ok: true, state: {} });
  }

  const state = await hydrateLocalCatalogFromSnapshot();
  return jsonResponse({ ok: true, state });
}

function isLikelyHtmlOrGatewayError(res: Response): boolean {
  if (res.status === 502 || res.status === 503 || res.status === 504) return true;
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (res.status === 404 && ct.includes('text/html')) return true;
  if (res.ok && ct.includes('text/html')) return true;
  return false;
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export async function erpResilientFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const isErpApi =
    input.startsWith('/api/erp') ||
    input.startsWith('/api/pos-chain-pro') ||
    input.startsWith('/api/wms-3pl') ||
    input.startsWith('/api/nexo-') ||
    input.startsWith('/api/meet');

  if (!isErpApi) {
    return fetch(input, init);
  }

  const maxAttempts = serverOfflineMode ? 1 : 3;
  let lastResponse: Response | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const res = await fetch(input, init);
      if (!isLikelyHtmlOrGatewayError(res)) {
        serverOfflineMode = false;
        return res;
      }
      lastResponse = res;
      // 404 HTML means static hosting without Express API -> fail over immediately
      if (res.status === 404 || (res.ok && (res.headers.get('content-type') || '').includes('text/html'))) {
        serverOfflineMode = true;
        break;
      }
    } catch {
      // Transient network / restart error -> retry before local fallback
    }
    if (attempt < maxAttempts - 1) {
      await waitMs(attempt === 0 ? 350 : 800);
    }
  }

  if (lastResponse && lastResponse.status >= 400 && lastResponse.status < 500 && lastResponse.status !== 404) {
    return lastResponse;
  }

  serverOfflineMode = true;
  return handleLocalErpApiFallback(input, init);
}
