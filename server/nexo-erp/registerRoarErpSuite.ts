import crypto from 'node:crypto';
import fs from 'node:fs';
import type http from 'node:http';
import path from 'node:path';
import type express from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  type AuthedRequest,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
} from '../auth.ts';
import { ACTIVE_DATA_DIR, db as roarDb } from '../db.ts';
import type {
  ErpProductMaster,
  ErpProductType,
  ErpSalesOrder,
  ErpSalesOrderLine,
  ErpStockLot,
  ErpSuiteState,
} from '../../src/nexo-erp/types/erpTypes.ts';
import {
  COMPANY_DEMO_ACCOUNTS,
  findCompanyAccountByIdentifier,
  findCompanyAccountByRoleId,
} from '../../src/nexo-erp/data/erpCompanyOrgMatrix.ts';
import {
  getDefaultErpSuiteState,
  registerErpRoutes,
} from './serverErpRoutes.ts';
import { registerErpExtendedRoutes } from './serverErpExtendedRoutes.ts';
import {
  requireErpSetupPermission,
  syncProductsToPosFnbMenu,
} from './serverErpRbacHelper.ts';
import {
  hydrateSupplyChainState,
  registerErpSupplyChainRoutes,
} from './serverErpSupplyChainRoutes.ts';
import { registerErpCashRoutes } from './serverErpCashRoutes.ts';
import { registerErpChainRetailRoutes } from './serverErpChainRetailRoutes.ts';
import { registerErpChainFinanceRoutes } from './serverErpChainFinanceRoutes.ts';
import { registerErpStoreOmniRoutes } from './serverErpStoreOmniRoutes.ts';
import { registerErpDmsGovRoutes } from './serverErpDmsGovRoutes.ts';
import { registerErpProcSalesProRoutes } from './serverErpProcSalesProRoutes.ts';
import { registerErpWmsAcctProRoutes } from './serverErpWmsAcctProRoutes.ts';
import {
  hydrateCatalogPricingState,
  registerErpCatalogPricingRoutes,
} from './serverErpCatalogPricingRoutes.ts';
import { registerErpEnterpriseRoutes } from './serverErpEnterpriseRoutes.ts';
import {
  registerErpRbacDemoRoutes,
  type StoredMemberLike,
} from './serverErpRbacDemoRoutes.ts';
import { registerErpDeliveryOpsRoutes } from './serverErpDeliveryOpsRoutes.ts';
import { registerErpHrProfileRoutes } from './serverErpHrProfileRoutes.ts';
import {
  attachMeetWebSocketServer,
  registerMeetHttpRoutes,
} from './serverMeetSignaling.ts';
import { registerPosChainProRoutes } from './serverPosChainProRoutes.ts';
import { registerWms3plRoutes } from './serverWms3plRoutes.ts';
import { registerNexoTier1Routes } from './serverNexoTier1Routes.ts';
import { registerNexoFrontierRoutes } from './serverNexoFrontierRoutes.ts';
import { registerNexoApexRoutes } from './serverNexoApexRoutes.ts';
import { registerNexoHorizonRoutes } from './serverNexoHorizonRoutes.ts';
import {
  createZeroErpSuiteState,
  createZeroPosChainProState,
  hydrateMasterSetupState,
  registerErpMasterSetupRoutes,
} from './serverErpMasterSetupRoutes.ts';
import { registerErpMarketingAttendanceRoutes } from './serverErpMarketingAttendanceRoutes.ts';
import {
  attachErpRealtimeClient,
  broadcastErpRealtimeEvent,
  getRealtimeClientCount,
  getRecentRealtimeEvents,
} from './erpRealtimeHub.ts';

export interface UnifiedErpSessionPayload {
  sub: string;
  userId: string;
  username: string;
  role: 'manager' | 'staff';
  fullName: string;
  email: string;
  isSuperAdmin: boolean;
  activeRoleId?: string;
}

export interface UnifiedErpSession {
  payload: UnifiedErpSessionPayload;
}

interface StoredErpTokenRecord {
  payload: UnifiedErpSessionPayload;
  expiresAt: number;
}

const ERP_DATA_DIR = path.join(ACTIVE_DATA_DIR, 'erp');
if (!fs.existsSync(ERP_DATA_DIR)) {
  fs.mkdirSync(ERP_DATA_DIR, { recursive: true });
}

const ERP_SUITE_STATE_FILE = path.join(ERP_DATA_DIR, 'erp-suite-state.json');
const ERP_MODULES_CONFIG_FILE = path.join(ERP_DATA_DIR, 'erp-modules-config.json');
const ERP_MEMBERS_FILE = path.join(ERP_DATA_DIR, 'erp-members.json');
const POS_CHAIN_PRO_FILE = path.join(ERP_DATA_DIR, 'pos-chain-pro-state.json');
const WMS_3PL_FILE = path.join(ERP_DATA_DIR, 'wms-3pl-state.json');
const NEXO_TIER1_FILE = path.join(ERP_DATA_DIR, 'nexo-tier1-state.json');
const NEXO_FRONTIER_FILE = path.join(ERP_DATA_DIR, 'nexo-frontier-state.json');
const NEXO_APEX_FILE = path.join(ERP_DATA_DIR, 'nexo-apex-state.json');
const NEXO_HORIZON_FILE = path.join(ERP_DATA_DIR, 'nexo-horizon-state.json');

const erpTokenStore = new Map<string, StoredErpTokenRecord>();
const ERP_TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7;

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.trim()) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonFile(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function hashMemberPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyMemberPassword(password: string, salt: string, storedHash: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const original = Buffer.from(storedHash, 'hex');
    if (derived.length !== original.length) return false;
    return crypto.timingSafeEqual(derived, original);
  } catch {
    return false;
  }
}

function readMembers(): StoredMemberLike[] {
  return readJsonFile<StoredMemberLike[]>(ERP_MEMBERS_FILE, []);
}

function writeMembers(items: StoredMemberLike[]): void {
  writeJsonFile(ERP_MEMBERS_FILE, items);
}

function toUnifiedRole(rawRole: string): 'manager' | 'staff' {
  return rawRole === 'manager' ? 'manager' : 'staff';
}

function issueErpToken(payload: UnifiedErpSessionPayload): string {
  const token = `roar_erp_${crypto.randomBytes(24).toString('hex')}`;
  erpTokenStore.set(token, {
    payload,
    expiresAt: Date.now() + ERP_TOKEN_TTL_MS,
  });
  if (erpTokenStore.size > 500) {
    const now = Date.now();
    for (const [k, rec] of erpTokenStore.entries()) {
      if (rec.expiresAt <= now) erpTokenStore.delete(k);
    }
  }
  return token;
}

function verifyAuthToken(token: string): UnifiedErpSessionPayload | null {
  if (!token) return null;
  const rec = erpTokenStore.get(token);
  if (!rec) return null;
  if (rec.expiresAt <= Date.now()) {
    erpTokenStore.delete(token);
    return null;
  }
  return rec.payload;
}

function extractBearerToken(req: express.Request): string | null {
  const header = String(req.headers.authorization || '').trim();
  if (header.toLowerCase().startsWith('bearer ')) {
    const tok = header.slice(7).trim();
    return tok || null;
  }
  return null;
}

function resolveErpSession(req: express.Request): UnifiedErpSession | null {
  const bearer = extractBearerToken(req);
  const queryToken = typeof req.query?.token === 'string' ? req.query.token.trim() : '';
  const candidateToken = bearer || queryToken;
  if (candidateToken) {
    const payload = verifyAuthToken(candidateToken);
    if (payload) {
      return { payload };
    }
  }

  const authedReq = req as AuthedRequest;
  if (authedReq.authUser && authedReq.authUser.role === 'admin') {
    const dbUser = roarDb
      .prepare('SELECT id, email, full_name, role, admin_role FROM users WHERE id = ?')
      .get(authedReq.authUser.userId) as
      | { id: number; email: string; full_name?: string; role: string; admin_role?: string }
      | undefined;

    if (dbUser && dbUser.role === 'admin') {
      const isSuper = !dbUser.admin_role || dbUser.admin_role === 'super_admin';
      const activeRoleHeader = String(req.headers['x-erp-active-role'] || '').trim();
      return {
        payload: {
          sub: `roar_user_${dbUser.id}`,
          userId: `roar_user_${dbUser.id}`,
          username: dbUser.email.split('@')[0] || 'admin',
          role: 'manager',
          fullName: dbUser.full_name || 'ROAR Coffee Admin',
          email: dbUser.email,
          isSuperAdmin: isSuper,
          activeRoleId: activeRoleHeader && findCompanyAccountByRoleId(activeRoleHeader) ? activeRoleHeader : 'ceo',
        },
      };
    }
  }

  return null;
}

function requireMemberSession(
  req: express.Request,
  res: express.Response
): UnifiedErpSession | null {
  const session = resolveErpSession(req);
  if (!session) {
    res.status(401).json({
      error: 'Phiên ROAR ERP chưa được xác thực. Vui lòng đăng nhập tài khoản công ty.',
    });
    return null;
  }
  return session;
}

function requireManagerSession(
  req: express.Request,
  res: express.Response
): UnifiedErpSession | null {
  const session = requireMemberSession(req, res);
  if (!session) return null;
  if (session.payload.role !== 'manager' && !session.payload.isSuperAdmin) {
    res.status(403).json({
      error: 'Tính năng này yêu cầu quyền Quản trị / Ban Giám Đốc ROAR ERP.',
    });
    return null;
  }
  return session;
}

function loadHydratedErpState(): ErpSuiteState {
  const saved = readJsonFile<Partial<ErpSuiteState>>(ERP_SUITE_STATE_FILE, {});
  const merged: ErpSuiteState = {
    ...getDefaultErpSuiteState(),
    ...saved,
  };
  const withSc = hydrateSupplyChainState(merged);
  return hydrateMasterSetupState(hydrateCatalogPricingState(withSc));
}

function mapRoarUnitByCategory(category: string): string {
  const c = String(category || '').toLowerCase();
  if (c === 'green_bean' || c === 'green_coffee') return 'kg';
  if (c === 'drip_bag' || c === 'instant') return 'Hộp';
  if (c === 'gift_voucher') return 'Bộ';
  if (c === 'nuts_snacks_cacao' || c === 'pepper') return 'Hũ / Gói';
  return 'Gói';
}

function mapRoarCatalogGroupLabel(category: string): string {
  const c = String(category || '').toLowerCase();
  if (c === 'roasted' || c === 'roasted_beans') return 'Cà phê Rang xay / Hạt';
  if (c === 'green_bean' || c === 'green_coffee') return 'Cà phê Nhân xanh';
  if (c === 'drip_bag') return 'Cà phê Phin giấy (Drip Bag)';
  if (c === 'instant') return 'Cà phê Hòa tan';
  if (c === 'nuts_snacks_cacao') return 'Hạt dinh dưỡng, Trái cây sấy & Cacao';
  if (c === 'pepper') return 'Tiêu & Gia vị Tây Nguyên';
  if (c === 'gift_voucher') return 'Quà tặng & Merchandise ROAR';
  return category || 'Sản phẩm ROAR Coffee';
}

function importRoarProductsOnlyIntoErp(): {
  importedCount: number;
  totalCatalog: number;
  state: ErpSuiteState;
} {
  const now = new Date().toISOString();
  const state = loadHydratedErpState();
  const catalog = [...(state.productCatalog || [])];
  const catalogBySku = new Map<string, number>();
  catalog.forEach((p, idx) => catalogBySku.set(String(p.sku || '').toUpperCase(), idx));

  const roarProducts = roarDb
    .prepare(
      'SELECT id, slug, sku, barcode, category, sub_category, name_vi, name_en, price_vnd, price_usd, low_stock_threshold, origin_region, status FROM products ORDER BY id ASC'
    )
    .all() as Array<{
    id: number;
    slug: string;
    sku: string;
    barcode?: string;
    category: string;
    sub_category?: string;
    name_vi: string;
    name_en?: string;
    price_vnd: number;
    price_usd?: number;
    low_stock_threshold?: number;
    origin_region?: string;
    status?: string;
  }>;

  let importedCount = 0;
  for (const rp of roarProducts) {
    const sku = String(rp.sku || `ROAR-${rp.id}`).trim().toUpperCase();
    const listPrice = Math.max(0, Number(rp.price_vnd || 0));
    const standardCost = Math.round(listPrice * 0.56);
    const minStockQty = Math.max(1, Number(rp.low_stock_threshold || 10));
    const erpCat = mapRoarCategoryToErpCategory(rp.category);
    const unit = mapRoarUnitByCategory(rp.category);
    const groupLabel = mapRoarCatalogGroupLabel(rp.category);

    const existingIdx = catalogBySku.get(sku);
    if (existingIdx !== undefined) {
      const prev = catalog[existingIdx];
      catalog[existingIdx] = {
        ...prev,
        name: rp.name_vi || prev.name,
        nameEn: rp.name_en || prev.nameEn,
        barcode: rp.barcode || prev.barcode,
        catalogGroup: groupLabel,
        catalogGroupKey: rp.category || prev.catalogGroupKey,
        subCategory: rp.sub_category || prev.subCategory,
        unit,
        baseListPriceVnd: listPrice || prev.baseListPriceVnd,
        standardCostVnd: standardCost || prev.standardCostVnd,
        priceUsd: rp.price_usd ?? prev.priceUsd,
        minStockQty,
        originRegion: rp.origin_region || prev.originRegion,
        active: rp.status !== 'archived' && rp.status !== 'draft',
        updatedAt: now,
      };
    } else {
      const newProduct: ErpProductMaster = {
        id: `prd_roar_${rp.id}`,
        sku,
        barcode: rp.barcode || `89353128${String(rp.id).padStart(5, '0')}`,
        name: rp.name_vi || rp.name_en || sku,
        nameEn: rp.name_en || undefined,
        brand: 'ROAR COFFEE®',
        catalogGroup: groupLabel,
        catalogGroupKey: rp.category || 'roasted',
        subCategory: rp.sub_category || undefined,
        originRegion: rp.origin_region || undefined,
        priceUsd: rp.price_usd || undefined,
        catalogStatus: 'active',
        productType: mapRoarCategoryToErpType(rp.category),
        category: erpCat,
        unit,
        standardCostVnd: standardCost,
        baseListPriceVnd: listPrice,
        defaultVatPct: 8,
        minStockQty,
        shelfLifeDays: 365,
        trackLots: true,
        defaultVendor: 'ROAR COFFEE® Roastery',
        description: rp.origin_region
          ? `Sản phẩm chính hãng ROAR COFFEE® · Xuất xứ: ${rp.origin_region}`
          : 'Sản phẩm chính hãng ROAR COFFEE®',
        active: rp.status !== 'archived' && rp.status !== 'draft',
        createdAt: now,
        updatedAt: now,
      };
      catalogBySku.set(sku, catalog.length);
      catalog.push(newProduct);
    }
    importedCount++;
  }

  state.productCatalog = catalog;
  (state as ErpSuiteState & { roarProductsSeeded?: boolean }).roarProductsSeeded = true;
  state.stateVersion = (state.stateVersion || 1) + 1;
  writeJsonFile(ERP_SUITE_STATE_FILE, state);

  return {
    importedCount,
    totalCatalog: catalog.length,
    state,
  };
}

function ensureZeroBaselineOnBoot(): void {
  const existing = readJsonFile<(Partial<ErpSuiteState> & { roarProductsSeeded?: boolean }) | null>(
    ERP_SUITE_STATE_FILE,
    null
  );
  if (!existing || existing.zeroInitialized !== true) {
    writeJsonFile(ERP_SUITE_STATE_FILE, createZeroErpSuiteState());
    writeJsonFile(POS_CHAIN_PRO_FILE, createZeroPosChainProState());
    for (const file of [WMS_3PL_FILE, NEXO_TIER1_FILE, NEXO_FRONTIER_FILE, NEXO_APEX_FILE, NEXO_HORIZON_FILE]) {
      writeJsonFile(file, { zeroInitialized: true, updatedAt: new Date().toISOString() });
    }
  }
  const latest = readJsonFile<(Partial<ErpSuiteState> & { roarProductsSeeded?: boolean }) | null>(
    ERP_SUITE_STATE_FILE,
    null
  );
  if (
    latest &&
    latest.zeroInitialized === true &&
    !latest.roarProductsSeeded &&
    (!Array.isArray(latest.productCatalog) || latest.productCatalog.length === 0)
  ) {
    importRoarProductsOnlyIntoErp();
  }
}

function mapRoarCategoryToErpType(category: string): ErpProductType {
  const c = String(category || '').toLowerCase();
  if (c.includes('gift') || c.includes('voucher') || c.includes('service')) return 'service';
  return 'storable_lot';
}

function mapRoarCategoryToErpCategory(
  category: string
): ErpStockLot['category'] {
  const c = String(category || '').toLowerCase();
  if (c.includes('instant') || c.includes('drip') || c.includes('beverage')) return 'fmcg_beverage';
  if (c.includes('gift') || c.includes('voucher')) return 'retail_goods';
  return 'fmcg_dry';
}

function mapRoarOrderStatusToErp(
  orderStatus: string
): ErpSalesOrder['status'] {
  const s = String(orderStatus || '').toLowerCase();
  if (s === 'cancelled' || s === 'canceled') return 'cancelled';
  if (s === 'delivered' || s === 'completed') return 'delivered';
  if (s === 'paid') return 'paid';
  if (s === 'confirmed' || s === 'processing' || s === 'shipping' || s === 'shipped') return 'confirmed';
  return 'draft';
}

function mapRoarDeliveryStatusToErp(
  orderStatus: string
): ErpSalesOrder['deliveryStatus'] {
  const s = String(orderStatus || '').toLowerCase();
  if (s === 'delivered' || s === 'completed') return 'delivered';
  if (s === 'shipping' || s === 'shipped') return 'dispatched';
  return 'pending';
}

function getRoarBridgeSummary() {
  const productCountRow = roarDb
    .prepare(
      "SELECT COUNT(*) as total, SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as activeCount, SUM(CASE WHEN inventory <= low_stock_threshold THEN 1 ELSE 0 END) as lowStockCount FROM products"
    )
    .get() as { total: number; activeCount: number; lowStockCount: number } | undefined;

  const orderCountRow = roarDb
    .prepare(
      "SELECT COUNT(*) as total, COALESCE(SUM(total), 0) as revenueVnd, SUM(CASE WHEN payment_status = 'paid' THEN 1 ELSE 0 END) as paidCount FROM orders"
    )
    .get() as { total: number; revenueVnd: number; paidCount: number } | undefined;

  const userCountRow = roarDb
    .prepare(
      "SELECT COUNT(*) as total, SUM(CASE WHEN role = 'b2b_partner' THEN 1 ELSE 0 END) as b2bCount FROM users"
    )
    .get() as { total: number; b2bCount: number } | undefined;

  const b2bCountRow = roarDb
    .prepare('SELECT COUNT(*) as total FROM b2b_inquiries')
    .get() as { total: number } | undefined;

  const fullState = loadHydratedErpState();

  return {
    roarStorefront: {
      totalProducts: Number(productCountRow?.total || 0),
      activeProducts: Number(productCountRow?.activeCount || 0),
      lowStockProducts: Number(productCountRow?.lowStockCount || 0),
      totalOrders: Number(orderCountRow?.total || 0),
      paidOrders: Number(orderCountRow?.paidCount || 0),
      totalRevenueVnd: Number(orderCountRow?.revenueVnd || 0),
      totalUsers: Number(userCountRow?.total || 0),
      b2bPartners: Number(userCountRow?.b2bCount || 0),
      b2bInquiries: Number(b2bCountRow?.total || 0),
    },
    erpSuite: {
      catalogItems: (fullState.productCatalog || []).length,
      stockLots: (fullState.stockLots || []).length,
      salesOrders: (fullState.salesOrders || []).length,
      warehouses: (fullState.warehouses || []).length,
      employees: (fullState.employeeProfiles || fullState.employeeContracts || []).length,
      cashVaults: (fullState.cashVaults || []).length,
      boms: (fullState.boms || []).length,
      manufacturingOrders: (fullState.manufacturingOrders || []).length,
    },
  };
}

function syncRoarCoffeeSqliteIntoErp(): {
  productsSynced: number;
  lotsSynced: number;
  ordersSynced: number;
  syncedAt: string;
} {
  const now = new Date().toISOString();
  const state = loadHydratedErpState();

  const catalog = [...(state.productCatalog || [])];
  const catalogBySku = new Map<string, number>();
  catalog.forEach((p, idx) => catalogBySku.set(String(p.sku || '').toUpperCase(), idx));

  const stockLots = [...(state.stockLots || [])];
  const lotBySku = new Map<string, number>();
  stockLots.forEach((l, idx) => lotBySku.set(String(l.sku || '').toUpperCase(), idx));

  const defaultWh = state.warehouses?.[0];
  const warehouseId = defaultWh?.id || 'wh_hcm_main';
  const warehouseName = defaultWh?.name || 'Kho Tổng ROAR Coffee HCM';

  const roarProducts = roarDb
    .prepare(
      'SELECT id, slug, sku, barcode, category, sub_category, name_vi, name_en, price_vnd, price_usd, inventory, low_stock_threshold, origin_region, status FROM products ORDER BY id ASC'
    )
    .all() as Array<{
    id: number;
    slug: string;
    sku: string;
    barcode?: string;
    category: string;
    sub_category?: string;
    name_vi: string;
    name_en?: string;
    price_vnd: number;
    price_usd?: number;
    inventory: number;
    low_stock_threshold?: number;
    origin_region?: string;
    status?: string;
  }>;

  let productsSynced = 0;
  let lotsSynced = 0;

  for (const rp of roarProducts) {
    const sku = String(rp.sku || `ROAR-${rp.id}`).trim().toUpperCase();
    const listPrice = Math.max(0, Number(rp.price_vnd || 0));
    const standardCost = Math.round(listPrice * 0.56);
    const qty = Math.max(0, Number(rp.inventory || 0));
    const minStockQty = Math.max(1, Number(rp.low_stock_threshold || 10));
    const erpCat = mapRoarCategoryToErpCategory(rp.category);
    const unit = rp.category === 'green_bean' || rp.category === 'green_coffee' ? 'kg' : 'Gói';

    const existingIdx = catalogBySku.get(sku);
    if (existingIdx !== undefined) {
      const prev = catalog[existingIdx];
      catalog[existingIdx] = {
        ...prev,
        name: rp.name_vi || prev.name,
        nameEn: rp.name_en || prev.nameEn,
        barcode: rp.barcode || prev.barcode,
        baseListPriceVnd: listPrice || prev.baseListPriceVnd,
        standardCostVnd: standardCost || prev.standardCostVnd,
        priceUsd: rp.price_usd ?? prev.priceUsd,
        minStockQty,
        originRegion: rp.origin_region || prev.originRegion,
        active: rp.status !== 'archived' && rp.status !== 'draft',
        updatedAt: now,
      };
    } else {
      const newProduct: ErpProductMaster = {
        id: `prd_roar_${rp.id}`,
        sku,
        barcode: rp.barcode || `89353128${String(rp.id).padStart(5, '0')}`,
        name: rp.name_vi || rp.name_en || sku,
        nameEn: rp.name_en || undefined,
        brand: 'ROAR COFFEE®',
        catalogGroup: rp.category || 'roasted',
        catalogGroupKey: rp.category || 'roasted',
        subCategory: rp.sub_category || undefined,
        originRegion: rp.origin_region || undefined,
        priceUsd: rp.price_usd || undefined,
        catalogStatus: 'active',
        productType: mapRoarCategoryToErpType(rp.category),
        category: erpCat,
        unit,
        standardCostVnd: standardCost,
        baseListPriceVnd: listPrice,
        defaultVatPct: 8,
        minStockQty,
        shelfLifeDays: 365,
        trackLots: true,
        defaultVendor: 'ROAR COFFEE® Roastery',
        description: rp.origin_region
          ? `Đồng bộ trực tiếp từ ROAR Storefront · Xuất xứ: ${rp.origin_region}`
          : 'Đồng bộ trực tiếp từ ROAR Coffee Storefront',
        active: rp.status !== 'archived' && rp.status !== 'draft',
        createdAt: now,
        updatedAt: now,
      };
      catalogBySku.set(sku, catalog.length);
      catalog.push(newProduct);
    }
    productsSynced++;

    const lotIdx = lotBySku.get(sku);
    if (lotIdx !== undefined) {
      stockLots[lotIdx] = {
        ...stockLots[lotIdx],
        qtyOnHand: qty,
        unitCostVnd: standardCost || stockLots[lotIdx].unitCostVnd,
        updatedAt: now,
      };
    } else {
      const exp = new Date(Date.now() + 300 * 86_400_000).toISOString().slice(0, 10);
      const newLot: ErpStockLot = {
        id: `lot_roar_${rp.id}`,
        sku,
        productName: rp.name_vi || sku,
        category: erpCat,
        unit,
        warehouseId,
        warehouseName,
        lotNumber: `ROAR-SYNC-${String(rp.id).padStart(3, '0')}`,
        mfgDate: now.slice(0, 10),
        expiryDate: exp,
        nearExpiryDays: 45,
        openingQty: qty,
        qtyOnHand: qty,
        unitCostVnd: standardCost,
        minStockQty,
        sourceRef: 'ROAR Storefront SQLite Sync',
        updatedAt: now,
      };
      lotBySku.set(sku, stockLots.length);
      stockLots.push(newLot);
      lotsSynced++;
    }
  }

  // Sync Storefront Orders -> ERP Sales Orders
  const salesOrders = [...(state.salesOrders || [])];
  const existingOrderCodes = new Set(salesOrders.map((o) => String(o.code || '').toUpperCase()));

  const roarOrders = roarDb
    .prepare(
      'SELECT id, order_number, customer_name, customer_phone, shipping_address, subtotal, discount_amount, total, payment_status, order_status, notes, created_at FROM orders ORDER BY id DESC LIMIT 100'
    )
    .all() as Array<{
    id: number;
    order_number: string;
    customer_name: string;
    customer_phone?: string;
    shipping_address?: string;
    subtotal: number;
    discount_amount: number;
    total: number;
    payment_status: string;
    order_status: string;
    notes?: string;
    created_at: string;
  }>;

  const itemsStmt = roarDb.prepare(
    'SELECT id, sku, product_name_vi, quantity, unit_price_vnd, line_total_vnd FROM order_items WHERE order_id = ?'
  );

  let ordersSynced = 0;
  for (const ro of roarOrders) {
    const code = String(ro.order_number || `ROAR-ORD-${ro.id}`).toUpperCase();
    const mappedStatus = mapRoarOrderStatusToErp(ro.order_status);
    const mappedDelivery = mapRoarDeliveryStatusToErp(ro.order_status);
    const mappedPayment: ErpSalesOrder['paymentStatus'] =
      ro.payment_status === 'paid' || ro.payment_status === 'paid_wallet' ? 'paid' : 'unpaid';

    const existingSo = salesOrders.find((o) => String(o.code || '').toUpperCase() === code);
    if (existingSo) {
      let changed = false;
      if (existingSo.status !== mappedStatus) {
        existingSo.status = mappedStatus;
        changed = true;
      }
      if (existingSo.deliveryStatus !== mappedDelivery) {
        existingSo.deliveryStatus = mappedDelivery;
        changed = true;
      }
      if (existingSo.paymentStatus !== mappedPayment) {
        existingSo.paymentStatus = mappedPayment;
        changed = true;
      }
      if (changed) ordersSynced++;
      continue;
    }

    const rawItems = itemsStmt.all(ro.id) as Array<{
      id: number;
      sku?: string;
      product_name_vi?: string;
      quantity: number;
      unit_price_vnd: number;
      line_total_vnd: number;
    }>;

    const lines: ErpSalesOrderLine[] = rawItems.map((it, idx) => ({
      id: `sol_roar_${ro.id}_${it.id || idx}`,
      sku: String(it.sku || 'ROAR-SKU').toUpperCase(),
      productName: it.product_name_vi || 'Sản phẩm ROAR Coffee',
      unit: 'Gói',
      qty: Math.max(1, Number(it.quantity || 1)),
      bonusQty: 0,
      unitPriceVnd: Number(it.unit_price_vnd || 0),
      discountPct: 0,
      lineTotalVnd: Number(it.line_total_vnd || 0),
    }));

    const orderDateIso = (ro.created_at || now).slice(0, 10);
    const so: ErpSalesOrder = {
      id: `so_roar_${ro.id}`,
      code,
      customerName: ro.customer_name || 'Khách hàng ROAR Storefront',
      customerPhone: ro.customer_phone || '',
      deliveryAddress: ro.shipping_address || 'TP. Hồ Chí Minh',
      expectedDeliveryDate: orderDateIso,
      channel: 'retail_store',
      warehouseId,
      warehouseName,
      paymentTerms: 'immediate',
      dueDate: orderDateIso,
      lines:
        lines.length > 0
          ? lines
          : [
              {
                id: `sol_roar_${ro.id}_0`,
                sku: 'ROAR-ORDER',
                productName: `Đơn hàng ${code}`,
                unit: 'Đơn',
                qty: 1,
                bonusQty: 0,
                unitPriceVnd: Number(ro.total || 0),
                discountPct: 0,
                lineTotalVnd: Number(ro.total || 0),
              },
            ],
      subtotalVnd: Number(ro.subtotal || ro.total || 0),
      discountVnd: Number(ro.discount_amount || 0),
      totalVnd: Number(ro.total || 0),
      status: mappedStatus,
      deliveryStatus: mappedDelivery,
      paymentStatus: mappedPayment,
      salesRep: 'Website ROAR Coffee',
      note: ro.notes || `Đồng bộ tự động từ Website ROAR Coffee #${code}`,
      createdAt: ro.created_at || now,
    };

    salesOrders.unshift(so);
    existingOrderCodes.add(code);
    ordersSynced++;
  }

  state.productCatalog = catalog;
  state.stockLots = stockLots;
  state.salesOrders = salesOrders;
  writeJsonFile(ERP_SUITE_STATE_FILE, state);

  return {
    productsSynced,
    lotsSynced,
    ordersSynced,
    syncedAt: now,
  };
}

function mapErpOrderStatusToRoarWebsite(so: ErpSalesOrder): {
  orderStatus: string;
  paymentStatus?: string;
} {
  if (so.status === 'cancelled') {
    return { orderStatus: 'Cancelled' };
  }
  if (so.status === 'paid' || (so.deliveryStatus === 'delivered' && so.paymentStatus === 'paid')) {
    return { orderStatus: 'Completed', paymentStatus: 'paid' };
  }
  if (so.deliveryStatus === 'delivered') {
    return { orderStatus: 'Completed', paymentStatus: so.paymentStatus === 'paid' ? 'paid' : undefined };
  }
  if (so.deliveryStatus === 'partial') {
    return { orderStatus: 'Shipping', paymentStatus: so.paymentStatus === 'paid' ? 'paid' : undefined };
  }
  if (so.status === 'confirmed') {
    return { orderStatus: 'Confirmed', paymentStatus: so.paymentStatus === 'paid' ? 'paid' : undefined };
  }
  return { orderStatus: 'Pending', paymentStatus: so.paymentStatus === 'paid' ? 'paid' : undefined };
}

export function syncWebsiteOrderToErpRealtime(
  orderIdOrNumber: number | string,
  actorNote = 'Website ROAR Coffee'
): { synced: boolean; orderCode?: string; salesOrderId?: string } {
  try {
    const isNum = typeof orderIdOrNumber === 'number' || /^\d+$/.test(String(orderIdOrNumber));
    const ro = (
      isNum
        ? roarDb
            .prepare(
              'SELECT id, order_number, customer_name, customer_phone, shipping_address, subtotal, discount_amount, total, payment_status, order_status, notes, created_at FROM orders WHERE id = ?'
            )
            .get(Number(orderIdOrNumber))
        : roarDb
            .prepare(
              'SELECT id, order_number, customer_name, customer_phone, shipping_address, subtotal, discount_amount, total, payment_status, order_status, notes, created_at FROM orders WHERE UPPER(order_number) = ?'
            )
            .get(String(orderIdOrNumber).trim().toUpperCase())
    ) as
      | {
          id: number;
          order_number: string;
          customer_name: string;
          customer_phone?: string;
          shipping_address?: string;
          subtotal: number;
          discount_amount: number;
          total: number;
          payment_status: string;
          order_status: string;
          notes?: string;
          created_at: string;
        }
      | undefined;

    if (!ro) return { synced: false };

    const now = new Date().toISOString();
    const state = loadHydratedErpState();
    const defaultWh = state.warehouses?.[0];
    const warehouseId = defaultWh?.id || 'wh_dc';
    const warehouseName = defaultWh?.name || 'Kho Trung Tâm ROAR Coffee';

    const code = String(ro.order_number || `ROAR-ORD-${ro.id}`).toUpperCase();
    const mappedStatus = mapRoarOrderStatusToErp(ro.order_status);
    const mappedDelivery = mapRoarDeliveryStatusToErp(ro.order_status);
    const mappedPayment: ErpSalesOrder['paymentStatus'] =
      ro.payment_status === 'paid' || ro.payment_status === 'paid_wallet' ? 'paid' : 'unpaid';

    const salesOrders = [...(state.salesOrders || [])];
    const existingIdx = salesOrders.findIndex(
      (o) => String(o.code || '').toUpperCase() === code || o.id === `so_roar_${ro.id}`
    );

    const rawItems = roarDb
      .prepare('SELECT id, sku, product_name_vi, quantity, unit_price_vnd, line_total_vnd FROM order_items WHERE order_id = ?')
      .all(ro.id) as Array<{
      id: number;
      sku?: string;
      product_name_vi?: string;
      quantity: number;
      unit_price_vnd: number;
      line_total_vnd: number;
    }>;

    const lines: ErpSalesOrderLine[] = rawItems.map((it, idx) => ({
      id: `sol_roar_${ro.id}_${it.id || idx}`,
      sku: String(it.sku || 'ROAR-SKU').toUpperCase(),
      productName: it.product_name_vi || 'Sản phẩm ROAR Coffee',
      unit: 'Gói',
      qty: Math.max(1, Number(it.quantity || 1)),
      bonusQty: 0,
      unitPriceVnd: Number(it.unit_price_vnd || 0),
      discountPct: 0,
      lineTotalVnd: Number(it.line_total_vnd || 0),
    }));

    const orderDateIso = (ro.created_at || now).slice(0, 10);
    let targetSo: ErpSalesOrder;
    const isNew = existingIdx < 0;

    if (isNew) {
      targetSo = {
        id: `so_roar_${ro.id}`,
        code,
        customerName: ro.customer_name || 'Khách hàng Website ROAR Coffee',
        customerPhone: ro.customer_phone || '',
        deliveryAddress: ro.shipping_address || 'TP. Hồ Chí Minh',
        expectedDeliveryDate: orderDateIso,
        channel: 'retail_store',
        warehouseId,
        warehouseName,
        paymentTerms: 'immediate',
        dueDate: orderDateIso,
        lines:
          lines.length > 0
            ? lines
            : [
                {
                  id: `sol_roar_${ro.id}_0`,
                  sku: 'ROAR-ORDER',
                  productName: `Đơn hàng Website ${code}`,
                  unit: 'Đơn',
                  qty: 1,
                  bonusQty: 0,
                  unitPriceVnd: Number(ro.total || 0),
                  discountPct: 0,
                  lineTotalVnd: Number(ro.total || 0),
                },
              ],
        subtotalVnd: Number(ro.subtotal || ro.total || 0),
        discountVnd: Number(ro.discount_amount || 0),
        totalVnd: Number(ro.total || 0),
        status: mappedStatus,
        deliveryStatus: mappedDelivery,
        paymentStatus: mappedPayment,
        salesRep: 'Website ROAR Coffee',
        note: ro.notes || `Đồng bộ realtime từ Website ROAR Coffee #${code}`,
        createdAt: ro.created_at || now,
      };
      salesOrders.unshift(targetSo);
    } else {
      targetSo = {
        ...salesOrders[existingIdx],
        status: mappedStatus,
        deliveryStatus: mappedDelivery,
        paymentStatus: mappedPayment,
        totalVnd: Number(ro.total || salesOrders[existingIdx].totalVnd || 0),
        note: ro.notes || salesOrders[existingIdx].note,
      };
      salesOrders[existingIdx] = targetSo;
    }

    const debts = [...(state.debtEntries || [])];
    if (mappedPayment === 'paid') {
      const linkedDebt = debts.find(
        (d) => d.type === 'receivable' && String(d.sourceDocCode || '').toUpperCase() === code
      );
      if (linkedDebt && linkedDebt.remainingAmountVnd > 0) {
        linkedDebt.paidAmountVnd = linkedDebt.totalAmountVnd;
        linkedDebt.remainingAmountVnd = 0;
        linkedDebt.status = 'paid';
      }
    }

    const logEntry = {
      id: `act_sync_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      module: 'sales_fmcg' as const,
      recordCode: code,
      actorName: actorNote,
      summary: isNew
        ? `Đồng bộ realtime đơn hàng mới #${code} từ Website ROAR Coffee (${Number(ro.total || 0).toLocaleString('vi-VN')} đ · ${ro.order_status}).`
        : `Cập nhật realtime đơn Website #${code} → ${ro.order_status} (Thanh toán: ${ro.payment_status}).`,
      createdAt: now,
    };

    state.salesOrders = salesOrders.slice(0, 600);
    state.debtEntries = debts;
    state.activityLogs = [logEntry, ...(state.activityLogs || [])].slice(0, 150);
    state.stateVersion = (state.stateVersion || 1) + 1;
    writeJsonFile(ERP_SUITE_STATE_FILE, state);

    broadcastErpRealtimeEvent({
      type: 'order:web_to_erp',
      source: 'web',
      orderCode: code,
      orderId: ro.id,
      salesOrderId: targetSo.id,
      status: ro.order_status,
      paymentStatus: ro.payment_status,
      actor: actorNote,
      summary: logEntry.summary,
    });

    return { synced: true, orderCode: code, salesOrderId: targetSo.id };
  } catch {
    return { synced: false };
  }
}

export function syncErpSalesOrderToWebsiteRealtime(
  so: ErpSalesOrder,
  actorNote = 'ROAR Coffee ERP'
): { synced: boolean; orderId?: number; orderNumber?: string } {
  try {
    const code = String(so.code || '').trim().toUpperCase();
    if (!code) return { synced: false };

    const existing = roarDb
      .prepare('SELECT id, order_number, order_status, payment_status FROM orders WHERE UPPER(order_number) = ?')
      .get(code) as { id: number; order_number: string; order_status: string; payment_status: string } | undefined;

    if (!existing) {
      broadcastErpRealtimeEvent({
        type: 'erp:state_updated',
        source: 'erp',
        orderCode: code,
        salesOrderId: so.id,
        status: so.status,
        paymentStatus: so.paymentStatus,
        actor: actorNote,
        summary: `Cập nhật đơn hàng ERP ${code} (${so.status} · ${so.deliveryStatus}).`,
      });
      return { synced: false };
    }

    const mapped = mapErpOrderStatusToRoarWebsite(so);
    const nextPayment = mapped.paymentStatus || existing.payment_status;

    if (existing.order_status !== mapped.orderStatus || existing.payment_status !== nextPayment) {
      roarDb
        .prepare("UPDATE orders SET order_status = ?, payment_status = ?, updated_at = datetime('now') WHERE id = ?")
        .run(mapped.orderStatus, nextPayment, existing.id);
    }

    broadcastErpRealtimeEvent({
      type: 'order:erp_to_web',
      source: 'erp',
      orderCode: existing.order_number,
      orderId: existing.id,
      salesOrderId: so.id,
      status: mapped.orderStatus,
      paymentStatus: nextPayment,
      actor: actorNote,
      summary: `Đồng bộ realtime từ ERP → Website: Đơn #${existing.order_number} cập nhật ${mapped.orderStatus} (${nextPayment}).`,
    });

    return { synced: true, orderId: existing.id, orderNumber: existing.order_number };
  } catch {
    return { synced: false };
  }
}

export function registerRoarErpSuite(
  app: express.Express,
  httpServer?: http.Server
): void {
  ensureZeroBaselineOnBoot();

  // 1. Unified ROAR ERP Auth & Company Session endpoints
  app.get('/api/erp/auth/session', (req, res) => {
    const session = resolveErpSession(req);
    const roles = COMPANY_DEMO_ACCOUNTS.map((acc) => ({
      roleId: acc.roleId,
      username: acc.username,
      email: acc.email,
      fullName: acc.fullName,
      titleVi: acc.titleVi,
      departmentName: acc.departmentName,
      memberRole: toUnifiedRole(acc.memberRole),
      isSuperAdmin: Boolean(acc.isSuperAdmin),
    }));
    if (!session) {
      res.json({ authenticated: false, user: null, companyRoles: roles });
      return;
    }
    res.json({
      authenticated: true,
      user: session.payload,
      companyRoles: roles,
    });
  });

  app.post('/api/erp/auth/login', (req, res) => {
    const identifier = String(req.body?.identifier || req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!identifier || !password) {
      res.status(400).json({ error: 'Vui lòng nhập email/tài khoản và mật khẩu.' });
      return;
    }

    // A) Try ROAR Coffee SQLite admin/staff accounts first
    const roarUser = roarDb
      .prepare('SELECT id, email, password_hash, full_name, role, admin_role FROM users WHERE lower(email) = ?')
      .get(identifier) as
      | {
          id: number;
          email: string;
          password_hash: string;
          full_name?: string;
          role: string;
          admin_role?: string;
        }
      | undefined;

    if (roarUser && roarUser.role === 'admin' && verifyPassword(password, roarUser.password_hash)) {
      const isSuper = !roarUser.admin_role || roarUser.admin_role === 'super_admin';
      const payload: UnifiedErpSessionPayload = {
        sub: `roar_user_${roarUser.id}`,
        userId: `roar_user_${roarUser.id}`,
        username: roarUser.email.split('@')[0] || 'admin',
        role: 'manager',
        fullName: roarUser.full_name || 'ROAR Coffee Admin',
        email: roarUser.email,
        isSuperAdmin: isSuper,
        activeRoleId: 'ceo',
      };
      const token = issueErpToken(payload);
      const roarCookieToken = signSessionToken({
        userId: roarUser.id,
        email: roarUser.email,
        role: 'admin',
      });
      const xfProto = req.headers['x-forwarded-proto'];
      const isHttps =
        (typeof xfProto === 'string' && xfProto.includes('https')) ||
        Boolean(req.secure || process.env.NODE_ENV === 'production');
      res.cookie(SESSION_COOKIE_NAME, roarCookieToken, {
        httpOnly: true,
        sameSite: isHttps ? 'none' : 'lax',
        secure: isHttps,
        maxAge: 1000 * 60 * 60 * 24 * 7,
        path: '/',
        ...(isHttps ? { partitioned: true } : {}),
      } as express.CookieOptions);
      res.json({ ok: true, token, user: payload });
      return;
    }

    // B) Try ERP provisioned members
    const members = readMembers();
    const foundMember = members.find(
      (m) => m.email.toLowerCase() === identifier || m.username.toLowerCase() === identifier
    );
    if (
      foundMember &&
      foundMember.active &&
      verifyMemberPassword(password, foundMember.passwordSalt, foundMember.passwordHash)
    ) {
      const matchedSpec = findCompanyAccountByIdentifier(identifier);
      const payload: UnifiedErpSessionPayload = {
        sub: foundMember.id,
        userId: foundMember.id,
        username: foundMember.username,
        role: toUnifiedRole(foundMember.role),
        fullName: foundMember.fullName,
        email: foundMember.email,
        isSuperAdmin: Boolean(foundMember.isSuperAdmin),
        activeRoleId: matchedSpec?.roleId || 'ceo',
      };
      const token = issueErpToken(payload);
      res.json({ ok: true, token, user: payload });
      return;
    }

    // C) Try built-in ROAR Company Role spec (or ROAR Admin email) with configured or default demo password
    const companySpec = findCompanyAccountByIdentifier(identifier);
    const configuredDemoPass = String(process.env.ROAR_ERP_DEMO_PASSWORD || '').trim();
    const demoSwitchDisabled = process.env.ROAR_ERP_DISABLE_DEMO_SWITCH === 'true';
    const matchesDemoPass = configuredDemoPass
      ? password === configuredDemoPass
      : !demoSwitchDisabled &&
        (password === 'Roar@2026' || password === 'RoarAdmin!2026' || password === 'Nexo@2026');
    if (
      matchesDemoPass &&
      (identifier === 'admin@roarcoffee.vn' || identifier === 'admin' || identifier === 'roarcoffee.vn@gmail.com')
    ) {
      const payload: UnifiedErpSessionPayload = {
        sub: roarUser ? `roar_user_${roarUser.id}` : 'roar_erp_admin',
        userId: roarUser ? `roar_user_${roarUser.id}` : 'roar_erp_admin',
        username: 'admin',
        role: 'manager',
        fullName: roarUser?.full_name || 'ROAR Coffee Admin',
        email: roarUser?.email || 'admin@roarcoffee.vn',
        isSuperAdmin: true,
        activeRoleId: 'ceo',
      };
      const token = issueErpToken(payload);
      res.json({ ok: true, token, user: payload });
      return;
    }
    if (companySpec && matchesDemoPass) {
      const payload: UnifiedErpSessionPayload = {
        sub: `erp_role_${companySpec.roleId}`,
        userId: `erp_role_${companySpec.roleId}`,
        username: companySpec.username,
        role: toUnifiedRole(companySpec.memberRole),
        fullName: companySpec.fullName,
        email: companySpec.email,
        isSuperAdmin: Boolean(companySpec.isSuperAdmin),
        activeRoleId: companySpec.roleId,
      };
      const token = issueErpToken(payload);
      res.json({ ok: true, token, user: payload });
      return;
    }

    res.status(401).json({ error: 'Thông tin đăng nhập ROAR ERP không chính xác.' });
  });

  app.post('/api/erp/auth/company-session', (req, res) => {
    if (process.env.ROAR_ERP_DISABLE_DEMO_SWITCH === 'true') {
      if (!requireManagerSession(req, res)) return;
    }
    const requestedRoleId = String(req.body?.roleId || 'ceo').trim();
    const spec =
      findCompanyAccountByRoleId(requestedRoleId) ||
      COMPANY_DEMO_ACCOUNTS[0];

    const payload: UnifiedErpSessionPayload = {
      sub: `erp_company_${spec.roleId}`,
      userId: `erp_company_${spec.roleId}`,
      username: spec.username,
      role: toUnifiedRole(spec.memberRole),
      fullName: spec.fullName,
      email: spec.email,
      isSuperAdmin: Boolean(spec.isSuperAdmin),
      activeRoleId: spec.roleId,
    };
    const token = issueErpToken(payload);
    res.json({ ok: true, token, user: payload, roleSpec: spec });
  });

  app.post('/api/erp/auth/logout', (req, res) => {
    const bearer = extractBearerToken(req);
    if (bearer) erpTokenStore.delete(bearer);
    res.json({ ok: true });
  });

  // 2. Live ROAR Coffee SQLite <-> ERP Data Bridge endpoints
  app.get('/api/erp/roar-bridge/summary', (req, res) => {
    if (!requireMemberSession(req, res)) return;
    try {
      res.json({ ok: true, ...getRoarBridgeSummary() });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Không thể đọc dữ liệu cầu nối ROAR Coffee.',
      });
    }
  });

  app.post('/api/erp/roar-bridge/sync', (req, res) => {
    if (!requireManagerSession(req, res)) return;
    try {
      const report = syncRoarCoffeeSqliteIntoErp();
      res.json({ ok: true, report, summary: getRoarBridgeSummary() });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Đồng bộ ROAR Coffee vào ERP thất bại.',
      });
    }
  });

  app.post('/api/erp/setup/import-roar-products', (req, res) => {
    const currentState = readJsonFile<Partial<ErpSuiteState>>(ERP_SUITE_STATE_FILE, {});
    const authz = requireErpSetupPermission(
      req,
      res,
      requireMemberSession,
      currentState,
      'edit_products'
    );
    if (!authz) return;
    try {
      const result = importRoarProductsOnlyIntoErp();
      syncProductsToPosFnbMenu(
        result.state.productCatalog || [],
        POS_CHAIN_PRO_FILE,
        readJsonFile,
        writeJsonFile
      );
      res.json({
        ok: true,
        importedCount: result.importedCount,
        totalCatalog: result.totalCatalog,
        state: result.state,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Không thể nạp danh mục sản phẩm ROAR Coffee.',
      });
    }
  });

  // 2b. Server-side Gemini Vision AI Invoice & Payment Slip Scanner
  app.post('/api/erp/ai/scan-document', async (req, res) => {
    if (!requireMemberSession(req, res)) return;
    const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      res.status(503).json({
        error: 'GEMINI_API_KEY chưa được thiết lập trên máy chủ. Vui lòng kiểm tra trong Settings > Secrets.',
      });
      return;
    }
    try {
      const dataUrl = String(req.body?.dataUrl || req.body?.imageBase64 || '').trim();
      const docType = String(req.body?.docType || 'invoice').trim();
      if (!dataUrl || dataUrl.length < 32) {
        res.status(400).json({ error: 'Vui lòng tải lên ảnh hóa đơn hoặc ủy nhiệm chi hợp lệ.' });
        return;
      }
      let mimeType = String(req.body?.mimeType || 'image/jpeg').trim().toLowerCase();
      let base64Data = dataUrl;
      const match = /^data:([^;]+);base64,(.+)$/i.exec(dataUrl);
      if (match) {
        mimeType = match[1].toLowerCase();
        base64Data = match[2];
      }
      const allowedMimes = new Set(['image/png', 'image/jpeg', 'image/webp', 'application/pdf']);
      if (!allowedMimes.has(mimeType)) {
        res.status(400).json({ error: 'Chỉ hỗ trợ PNG, JPG, WEBP hoặc PDF.' });
        return;
      }
      if (base64Data.length > 10_000_000) {
        res.status(413).json({ error: 'Tệp vượt quá giới hạn 7MB.' });
        return;
      }
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      const isPdf = mimeType === 'application/pdf';
      const promptText =
        docType === 'payment_slip'
          ? 'Trích xuất chính xác thông tin từ ủy nhiệm chi / biên lai chuyển khoản ngân hàng Việt Nam này cho hệ thống kế toán ROAR COFFEE ERP. Trả về JSON thuần theo schema.'
          : 'Trích xuất chính xác thông tin từ hóa đơn VAT / phiếu nhập hàng nhà cung cấp Việt Nam này cho hệ thống kế toán ROAR COFFEE ERP. Trả về JSON thuần theo schema.';

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction:
          'Bạn là trợ lý kế toán trưởng chuyên bóc tách hóa đơn GTGT và chứng từ ngân hàng Việt Nam (VND). Mọi số tiền trả về dạng số nguyên VND (không dấu phẩy). Nếu trường nào không có trong ảnh, trả về chuỗi rỗng hoặc 0.',
        input: [
          {
            type: isPdf ? 'document' : 'image',
            mime_type: mimeType,
            data: base64Data,
          },
          {
            type: 'text',
            text: promptText,
          },
        ],
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              documentKind: { type: 'string' },
              vendorOrSenderName: { type: 'string' },
              taxCode: { type: 'string' },
              documentNumber: { type: 'string' },
              documentDate: { type: 'string' },
              bankName: { type: 'string' },
              bankReference: { type: 'string' },
              subtotalVnd: { type: 'number' },
              vatPct: { type: 'number' },
              vatAmountVnd: { type: 'number' },
              totalAmountVnd: { type: 'number' },
              memo: { type: 'string' },
              confidencePct: { type: 'number' },
              lineItems: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    description: { type: 'string' },
                    qty: { type: 'number' },
                    unitPriceVnd: { type: 'number' },
                    amountVnd: { type: 'number' },
                  },
                  required: ['description', 'qty', 'unitPriceVnd', 'amountVnd'],
                },
              },
            },
            required: [
              'documentKind',
              'vendorOrSenderName',
              'documentNumber',
              'totalAmountVnd',
              'memo',
            ],
          },
        },
      });
      const rawText = (interaction.output_text || '').trim();
      const extracted = JSON.parse(rawText || '{}');
      res.json({ ok: true, extracted });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Lỗi phân tích chứng từ bằng AI.',
      });
    }
  });

  // 2.5 Realtime Website <-> ERP SSE Stream & Direct Order Sync Endpoints
  app.get('/api/erp/realtime/stream', (req, res) => {
    const session = resolveErpSession(req);
    if (!session) {
      res.status(401).json({ error: 'Yêu cầu đăng nhập ROAR Admin hoặc ERP để kết nối đồng bộ realtime.' });
      return;
    }
    attachErpRealtimeClient(req, res);
  });

  app.get('/api/erp/realtime/status', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    res.json({
      ok: true,
      connectedClients: getRealtimeClientCount(),
      recentEvents: getRecentRealtimeEvents(),
    });
  });

  app.patch('/api/erp/sales-orders/:id/status', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const state = loadHydratedErpState();
    const so = (state.salesOrders || []).find((s) => s.id === req.params.id || s.code === req.params.id);
    if (!so) {
      res.status(404).json({ error: 'Không tìm thấy đơn bán hàng (SO).' });
      return;
    }
    const body = (req.body || {}) as Partial<ErpSalesOrder>;
    const allowedStatuses = new Set(['draft', 'confirmed', 'delivered', 'paid', 'cancelled']);
    const allowedDelivery = new Set(['pending', 'partial', 'delivered']);
    const allowedPayment = new Set(['unpaid', 'partial', 'paid']);

    if (body.status && allowedStatuses.has(body.status)) {
      so.status = body.status;
    }
    if (body.deliveryStatus && allowedDelivery.has(body.deliveryStatus)) {
      so.deliveryStatus = body.deliveryStatus;
    }
    if (body.paymentStatus && allowedPayment.has(body.paymentStatus)) {
      so.paymentStatus = body.paymentStatus;
    }
    if (typeof body.note === 'string' && body.note.trim()) {
      so.note = body.note.trim().slice(0, 500);
    }

    const actor = session.payload.fullName || 'ROAR Coffee ERP';
    state.activityLogs = [
      {
        id: `act_so_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
        module: 'sales_fmcg' as const,
        recordCode: so.code,
        actorName: actor,
        summary: `Cập nhật trạng thái đơn ${so.code}: ${so.status} · Giao hàng: ${so.deliveryStatus} · TT: ${so.paymentStatus}.`,
        createdAt: new Date().toISOString(),
      },
      ...(state.activityLogs || []),
    ].slice(0, 150);
    state.stateVersion = (state.stateVersion || 1) + 1;
    writeJsonFile(ERP_SUITE_STATE_FILE, state);

    const webSync = syncErpSalesOrderToWebsiteRealtime(so, actor);
    res.json({ ok: true, salesOrder: so, webSync, state });
  });

  // 3. Register all 22 NEXO-ERP modular route suites
  const coreDeps = {
    erpSuiteStateFile: ERP_SUITE_STATE_FILE,
    erpModulesConfigFile: ERP_MODULES_CONFIG_FILE,
    readJsonFile,
    writeJsonFile,
    requireMemberSession,
    requireManagerSession,
    onSalesOrderChanged: (so: ErpSalesOrder, actor: string) => {
      syncErpSalesOrderToWebsiteRealtime(so, actor);
    },
  };

  registerErpRoutes(app, coreDeps);
  registerErpMasterSetupRoutes(app, {
    erpSuiteStateFile: ERP_SUITE_STATE_FILE,
    posChainProFile: POS_CHAIN_PRO_FILE,
    extraStateFiles: [
      WMS_3PL_FILE,
      NEXO_TIER1_FILE,
      NEXO_FRONTIER_FILE,
      NEXO_APEX_FILE,
      NEXO_HORIZON_FILE,
    ],
    readJsonFile,
    writeJsonFile,
    requireMemberSession,
    requireManagerSession,
    readMembers,
    writeMembers,
    hashMemberPassword,
  });
  registerErpMarketingAttendanceRoutes(app, coreDeps);
  registerErpExtendedRoutes(app, coreDeps);
  registerErpSupplyChainRoutes(app, coreDeps);
  registerErpCashRoutes(app, coreDeps);
  registerErpChainRetailRoutes(app, coreDeps);
  registerErpChainFinanceRoutes(app, coreDeps);
  registerErpStoreOmniRoutes(app, coreDeps);
  registerErpDmsGovRoutes(app, coreDeps);
  registerErpProcSalesProRoutes(app, coreDeps);
  registerErpWmsAcctProRoutes(app, coreDeps);
  registerErpCatalogPricingRoutes(app, coreDeps);
  registerErpEnterpriseRoutes(app, coreDeps);
  registerErpRbacDemoRoutes(app, {
    erpSuiteStateFile: ERP_SUITE_STATE_FILE,
    readJsonFile,
    writeJsonFile,
    requireMemberSession,
    requireManagerSession,
    readMembers,
    writeMembers,
    hashMemberPassword,
  });
  registerErpDeliveryOpsRoutes(app, coreDeps);
  registerErpHrProfileRoutes(app, {
    ...coreDeps,
    readMembers,
  });
  registerMeetHttpRoutes(app, {
    requireMemberSession,
    verifyAuthToken,
  });
  registerPosChainProRoutes(app, {
    posChainProFile: POS_CHAIN_PRO_FILE,
    readJsonFile,
    writeJsonFile,
    requireMemberSession,
    requireManagerSession,
  });
  registerWms3plRoutes(app, {
    wms3plFile: WMS_3PL_FILE,
    readJsonFile,
    writeJsonFile,
    requireMemberSession,
  });
  registerNexoTier1Routes(app, {
    stateFile: NEXO_TIER1_FILE,
    readJsonFile,
    writeJsonFile,
    requireMemberSession,
  });
  registerNexoFrontierRoutes(app, {
    stateFile: NEXO_FRONTIER_FILE,
    readJsonFile,
    writeJsonFile,
    requireMemberSession,
  });
  registerNexoApexRoutes(app, {
    stateFile: NEXO_APEX_FILE,
    readJsonFile,
    writeJsonFile,
    requireMemberSession,
  });
  registerNexoHorizonRoutes(app, {
    stateFile: NEXO_HORIZON_FILE,
    readJsonFile,
    writeJsonFile,
    requireMemberSession,
  });

  if (httpServer) {
    attachMeetWebSocketServer(httpServer, {
      requireMemberSession,
      verifyAuthToken,
    });
  }
}
