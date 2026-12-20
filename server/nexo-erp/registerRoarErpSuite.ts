import crypto from 'node:crypto';
import fs from 'node:fs';
import type http from 'node:http';
import path from 'node:path';
import type express from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  type AuthedRequest,
  parseCookies,
  registerSessionRevocationChecker,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from '../auth.ts';
import { ACTIVE_DATA_DIR, db as roarDb } from '../db.ts';
import type {
  ErpCashTransaction,
  ErpDebtEntry,
  ErpLoyaltyMember,
  ErpMarketingLead,
  ErpProductMaster,
  ErpProductType,
  ErpPromoRule,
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
import { registerCustomerFlowRoutes } from './serverCustomerFlowRoutes.ts';
import { registerCustomerOpsWave3Routes } from './serverCustomerOpsWave3Routes.ts';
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
const ERP_SSE_TICKET_TTL_MS = 1000 * 60; // 60s single-use ticket

function hashErpSecret(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function ensureErpAuthTables(): void {
  roarDb.exec(`
    CREATE TABLE IF NOT EXISTS erp_sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      email TEXT,
      role TEXT NOT NULL,
      tenant_id TEXT DEFAULT 'roar_coffee',
      payload_json TEXT NOT NULL,
      device_meta TEXT DEFAULT '',
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      revoked_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_erp_sessions_user ON erp_sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_erp_sessions_expires ON erp_sessions(expires_at);

    CREATE TABLE IF NOT EXISTS erp_sse_tickets (
      ticket_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      tenant_id TEXT DEFAULT 'roar_coffee',
      payload_json TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      used_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_erp_sse_tickets_expires ON erp_sse_tickets(expires_at);

    CREATE TABLE IF NOT EXISTS revoked_session_jtis (
      jti TEXT PRIMARY KEY,
      revoked_at INTEGER NOT NULL,
      reason TEXT DEFAULT ''
    );
  `);
}

ensureErpAuthTables();

registerSessionRevocationChecker((jti, _userId) => {
  if (!jti) return false;
  try {
    const row = roarDb
      .prepare('SELECT jti FROM revoked_session_jtis WHERE jti = ?')
      .get(jti) as { jti: string } | undefined;
    return Boolean(row);
  } catch {
    return false;
  }
});

const jsonReadCache = new Map<string, { mtimeMs: number; size: number; raw: string }>();

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) {
      jsonReadCache.delete(filePath);
      return fallback;
    }
    const st = fs.statSync(filePath);
    const cached = jsonReadCache.get(filePath);
    if (cached && cached.mtimeMs === st.mtimeMs && cached.size === st.size) {
      return JSON.parse(cached.raw) as T;
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.trim()) return fallback;
    jsonReadCache.set(filePath, { mtimeMs: st.mtimeMs, size: st.size, raw });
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
  const raw = JSON.stringify(data);
  const nonce = crypto.randomBytes(4).toString('hex');
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${nonce}.tmp`;
  fs.writeFileSync(tmpPath, raw, 'utf8');
  fs.renameSync(tmpPath, filePath);
  try {
    const st = fs.statSync(filePath);
    jsonReadCache.set(filePath, { mtimeMs: st.mtimeMs, size: st.size, raw });
  } catch {
    jsonReadCache.delete(filePath);
  }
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

function issueErpToken(payload: UnifiedErpSessionPayload, deviceMeta = ''): string {
  const token = `roar_erp_${crypto.randomBytes(24).toString('hex')}`;
  const now = Date.now();
  const expiresAt = now + ERP_TOKEN_TTL_MS;
  const tokenHash = hashErpSecret(token);

  erpTokenStore.set(tokenHash, { payload, expiresAt });
  try {
    roarDb
      .prepare(
        `INSERT OR REPLACE INTO erp_sessions
         (token_hash, user_id, email, role, tenant_id, payload_json, device_meta, created_at, expires_at, revoked_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`
      )
      .run(
        tokenHash,
        payload.userId,
        payload.email || '',
        payload.role,
        'roar_coffee',
        JSON.stringify(payload),
        deviceMeta.slice(0, 240),
        now,
        expiresAt
      );
    roarDb.prepare('DELETE FROM erp_sessions WHERE expires_at <= ?').run(now);
  } catch {
    // Keep memory store available if SQLite is momentarily busy
  }

  if (erpTokenStore.size > 500) {
    for (const [k, rec] of erpTokenStore.entries()) {
      if (rec.expiresAt <= now) erpTokenStore.delete(k);
    }
  }
  return token;
}

function revokeErpToken(token: string): void {
  if (!token) return;
  const tokenHash = hashErpSecret(token);
  erpTokenStore.delete(tokenHash);
  try {
    roarDb
      .prepare('UPDATE erp_sessions SET revoked_at = ? WHERE token_hash = ?')
      .run(Date.now(), tokenHash);
  } catch {
    // Ignore cleanup error
  }
}

function verifyAuthToken(token: string): UnifiedErpSessionPayload | null {
  if (!token) return null;
  const now = Date.now();
  const tokenHash = hashErpSecret(token);

  // Check persistent SQLite store first so revocations & restarts are authoritative
  try {
    const row = roarDb
      .prepare('SELECT payload_json, expires_at, revoked_at FROM erp_sessions WHERE token_hash = ?')
      .get(tokenHash) as { payload_json: string; expires_at: number; revoked_at: number | null } | undefined;
    if (row) {
      if (row.revoked_at || row.expires_at <= now) {
        erpTokenStore.delete(tokenHash);
        return null;
      }
      const parsed = JSON.parse(row.payload_json) as UnifiedErpSessionPayload;
      erpTokenStore.set(tokenHash, { payload: parsed, expiresAt: row.expires_at });
      return parsed;
    }
  } catch {
    // Fall back to in-memory cache on transient read error
  }

  const rec = erpTokenStore.get(tokenHash);
  if (!rec) return null;
  if (rec.expiresAt <= now) {
    erpTokenStore.delete(tokenHash);
    return null;
  }
  return rec.payload;
}

function issueSseTicket(payload: UnifiedErpSessionPayload): { ticket: string; expiresAt: number } {
  const ticket = `sse_${crypto.randomBytes(24).toString('base64url')}`;
  const now = Date.now();
  const expiresAt = now + ERP_SSE_TICKET_TTL_MS;
  const ticketHash = hashErpSecret(ticket);
  roarDb
    .prepare(
      `INSERT INTO erp_sse_tickets (ticket_hash, user_id, tenant_id, payload_json, created_at, expires_at, used_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL)`
    )
    .run(ticketHash, payload.userId, 'roar_coffee', JSON.stringify(payload), now, expiresAt);
  roarDb.prepare('DELETE FROM erp_sse_tickets WHERE expires_at <= ?').run(now);
  return { ticket, expiresAt };
}

function consumeSseTicket(ticket: string): UnifiedErpSessionPayload | null {
  if (!ticket || ticket.length < 16) return null;
  const now = Date.now();
  const ticketHash = hashErpSecret(ticket);
  const txn = roarDb.transaction(() => {
    const row = roarDb
      .prepare('SELECT payload_json, expires_at, used_at FROM erp_sse_tickets WHERE ticket_hash = ?')
      .get(ticketHash) as { payload_json: string; expires_at: number; used_at: number | null } | undefined;
    if (!row || row.used_at !== null || row.expires_at <= now) {
      return null;
    }
    const upd = roarDb
      .prepare('UPDATE erp_sse_tickets SET used_at = ? WHERE ticket_hash = ? AND used_at IS NULL')
      .run(now, ticketHash);
    if (upd.changes !== 1) return null;
    return JSON.parse(row.payload_json) as UnifiedErpSessionPayload;
  });
  try {
    return txn();
  } catch {
    return null;
  }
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
  // Never accept long-lived bearer tokens via URL query string
  const bearer = extractBearerToken(req);
  if (bearer) {
    const payload = verifyAuthToken(bearer);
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
      const isSuper = dbUser.admin_role === 'super_admin';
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
      'SELECT id, slug, sku, barcode, category, sub_category, name_vi, name_en, price_vnd, price_usd, low_stock_threshold, origin_region, image_key, status FROM products ORDER BY id ASC'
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
    image_key?: string;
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
    const realImageKey = String(rp.image_key || '').trim() || undefined;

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
        imageUrl: realImageKey || prev.imageUrl,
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
        imageUrl: realImageKey,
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
  const catalogList = Array.isArray(latest?.productCatalog) ? latest.productCatalog : [];
  const missingRealPhotos =
    catalogList.length > 0 && catalogList.some((p) => !String(p.imageUrl || '').trim());
  if (
    latest &&
    latest.zeroInitialized === true &&
    ((!latest.roarProductsSeeded && catalogList.length === 0) || missingRealPhotos)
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
      "SELECT COUNT(*) as total, SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as activeCount, SUM(CASE WHEN inventory <= COALESCE(low_stock_threshold, 10) THEN 1 ELSE 0 END) as lowStockCount, SUM(CASE WHEN TRIM(COALESCE(image_key, '')) <> '' THEN 1 ELSE 0 END) as withImageCount FROM products"
    )
    .get() as { total: number; activeCount: number; lowStockCount: number; withImageCount: number } | undefined;

  const orderCountRow = roarDb
    .prepare(
      "SELECT COUNT(*) as total, COALESCE(SUM(total), 0) as revenueVnd, SUM(CASE WHEN payment_status IN ('paid', 'paid_wallet') THEN 1 ELSE 0 END) as paidCount FROM orders"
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

  let corporateQuotesTotal = 0;
  try {
    const qRow = roarDb.prepare('SELECT COUNT(*) as total FROM corporate_gift_quotes').get() as { total: number } | undefined;
    corporateQuotesTotal = Number(qRow?.total || 0);
  } catch {
    corporateQuotesTotal = 0;
  }

  let activePromosTotal = 0;
  try {
    const pRow = roarDb.prepare('SELECT COUNT(*) as total FROM promotions WHERE active = 1').get() as { total: number } | undefined;
    activePromosTotal = Number(pRow?.total || 0);
  } catch {
    activePromosTotal = 0;
  }

  const fullState = loadHydratedErpState();
  const catalogItems = fullState.productCatalog || [];
  const catalogWithImages = catalogItems.filter((p) => Boolean(String(p.imageUrl || '').trim())).length;
  const totalCashBalanceVnd = (fullState.cashVaults || []).reduce(
    (sum, v) => sum + Number(v.currentBalanceVnd || 0),
    0
  );

  return {
    roarStorefront: {
      totalProducts: Number(productCountRow?.total || 0),
      productsWithImages: Number(productCountRow?.withImageCount || 0),
      activeProducts: Number(productCountRow?.activeCount || 0),
      lowStockProducts: Number(productCountRow?.lowStockCount || 0),
      totalOrders: Number(orderCountRow?.total || 0),
      paidOrders: Number(orderCountRow?.paidCount || 0),
      totalRevenueVnd: Number(orderCountRow?.revenueVnd || 0),
      totalUsers: Number(userCountRow?.total || 0),
      b2bPartners: Number(userCountRow?.b2bCount || 0),
      b2bInquiries: Number(b2bCountRow?.total || 0),
      corporateQuotes: corporateQuotesTotal,
      activePromotions: activePromosTotal,
    },
    erpSuite: {
      catalogItems: catalogItems.length,
      catalogWithImages,
      stockLots: (fullState.stockLots || []).length,
      salesOrders: (fullState.salesOrders || []).length,
      warehouses: (fullState.warehouses || []).length,
      employees: (fullState.employeeProfiles || fullState.employeeContracts || []).length,
      cashVaults: (fullState.cashVaults || []).length,
      totalCashBalanceVnd,
      boms: (fullState.boms || []).length,
      manufacturingOrders: (fullState.manufacturingOrders || []).length,
      loyaltyMembers: (fullState.loyaltyMembers || []).length,
      marketingLeads: (fullState.marketingLeads || []).length,
      promoRules: (fullState.promoRules || []).length,
    },
  };
}

export function getErpBusinessSnapshotForAi() {
  try {
    const summary = getRoarBridgeSummary();
    const state = loadHydratedErpState();
    const totalStockQty = (state.stockLots || []).reduce((s, l) => s + Math.max(0, Number(l.qtyOnHand || 0)), 0);
    const openArVnd = (state.debtEntries || [])
      .filter((d) => d.type === 'receivable' && d.status !== 'paid')
      .reduce((s, d) => s + Number(d.remainingAmountVnd || 0), 0);
    const erpSalesRevenueVnd = (state.salesOrders || [])
      .filter((o) => o.status !== 'cancelled')
      .reduce((s, o) => s + Number(o.totalVnd || 0), 0);
    const posRevenueVnd = (state.retailReceipts || [])
      .filter((r) => r.status !== 'returned')
      .reduce((s, r) => s + Number(r.totalVnd || 0), 0);
    return {
      ...summary,
      erpMetrics: {
        totalStockQty,
        openArVnd,
        erpSalesRevenueVnd,
        posRevenueVnd,
        warehouseNames: (state.warehouses || []).map((w) => w.name).slice(0, 6),
      },
    };
  } catch {
    return null;
  }
}

function mapRoarTierToErpLoyaltyTier(tierRaw?: string, spendVnd = 0): ErpLoyaltyMember['tier'] {
  const t = String(tierRaw || '').toLowerCase();
  if (t.includes('black') || t.includes('diamond') || t.includes('vip') || spendVnd >= 10_000_000) return 'diamond';
  if (t.includes('gold') || t.includes('vàng') || spendVnd >= 3_000_000) return 'gold';
  return 'silver';
}

function mapB2bTypeToLeadType(inquiryType?: string): ErpMarketingLead['leadType'] {
  const t = String(inquiryType || '').toLowerCase();
  if (t.includes('horeca') || t.includes('sample')) return 'horeca_cafe';
  if (t.includes('corporate') || t.includes('gift')) return 'retail_vip';
  return 'b2b_distributor';
}

function mapB2bStatusToLeadStage(status?: string): ErpMarketingLead['stage'] {
  const s = String(status || '').toLowerCase();
  if (s === 'quoted') return 'proposal';
  if (s === 'reviewing') return 'contacted';
  if (s === 'closed') return 'won';
  return 'new';
}

function syncRoarCoffeeSqliteIntoErp(actorName = 'ROAR Bridge Sync'): {
  productsSynced: number;
  lotsSynced: number;
  ordersSynced: number;
  loyaltySynced: number;
  leadsSynced: number;
  promosSynced: number;
  cashSynced: number;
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
      'SELECT id, slug, sku, barcode, category, sub_category, name_vi, name_en, price_vnd, price_usd, inventory, low_stock_threshold, origin_region, image_key, status FROM products ORDER BY id ASC'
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
    image_key?: string;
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
    const unit = mapRoarUnitByCategory(rp.category);
    const groupLabel = mapRoarCatalogGroupLabel(rp.category);
    const realImageKey = String(rp.image_key || '').trim() || undefined;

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
        imageUrl: realImageKey || prev.imageUrl,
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
        imageUrl: realImageKey,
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
        productName: rp.name_vi || stockLots[lotIdx].productName,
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

  // 2. Sync Storefront Orders -> ERP Sales Orders + AR Debt + Cash/Bank Receipts
  const salesOrders = [...(state.salesOrders || [])];
  const debts: ErpDebtEntry[] = [...(state.debtEntries || [])];
  const cashVaults = [...(state.cashVaults || [])];
  const cashTransactions: ErpCashTransaction[] = [...(state.cashTransactions || [])];

  const roarOrders = roarDb
    .prepare(
      'SELECT id, order_number, customer_name, customer_phone, shipping_address, subtotal, discount_amount, total, payment_method, payment_status, order_status, notes, created_at FROM orders ORDER BY id DESC LIMIT 150'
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
    payment_method?: string;
    payment_status: string;
    order_status: string;
    notes?: string;
    created_at: string;
  }>;

  const itemsStmt = roarDb.prepare(
    'SELECT id, sku, product_name_vi, quantity, unit_price_vnd, line_total_vnd FROM order_items WHERE order_id = ?'
  );

  let ordersSynced = 0;
  let cashSynced = 0;
  for (const ro of roarOrders) {
    const code = String(ro.order_number || `ROAR-ORD-${ro.id}`).toUpperCase();
    const mappedStatus = mapRoarOrderStatusToErp(ro.order_status);
    const mappedDelivery = mapRoarDeliveryStatusToErp(ro.order_status);
    const mappedPayment: ErpSalesOrder['paymentStatus'] =
      ro.payment_status === 'paid' || ro.payment_status === 'paid_wallet' ? 'paid' : 'unpaid';
    const orderDateIso = (ro.created_at || now).slice(0, 10);
    const totalVnd = Math.max(0, Number(ro.total || 0));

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
    } else {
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
                  unitPriceVnd: totalVnd,
                  discountPct: 0,
                  lineTotalVnd: totalVnd,
                },
              ],
        subtotalVnd: Number(ro.subtotal || totalVnd),
        discountVnd: Number(ro.discount_amount || 0),
        totalVnd,
        status: mappedStatus,
        deliveryStatus: mappedDelivery,
        paymentStatus: mappedPayment,
        salesRep: 'Website ROAR Coffee',
        note: ro.notes || `Đồng bộ tự động từ Website ROAR Coffee #${code}`,
        createdAt: ro.created_at || now,
      };

      salesOrders.unshift(so);
      ordersSynced++;
    }

    // Reconcile AR Debt Entry (TK 131) & Cash/Bank Receipt for non-cancelled orders
    if (mappedStatus !== 'cancelled' && totalVnd > 0) {
      const existingDebt = debts.find(
        (d) => d.type === 'receivable' && String(d.sourceDocCode || '').toUpperCase() === code
      );
      if (!existingDebt) {
        debts.unshift({
          id: `debt_web_${ro.id}`,
          code: `AR-WEB-${String(ro.id).padStart(4, '0')}`,
          type: 'receivable',
          accountCode: '131',
          partnerName: ro.customer_name || 'Khách hàng Website',
          partnerChannel: 'Website ROAR Coffee',
          sourceDocCode: code,
          sourceModule: 'sales_fmcg',
          issueDate: orderDateIso,
          dueDate: orderDateIso,
          totalAmountVnd: totalVnd,
          paidAmountVnd: mappedPayment === 'paid' ? totalVnd : 0,
          remainingAmountVnd: mappedPayment === 'paid' ? 0 : totalVnd,
          status: mappedPayment === 'paid' ? 'paid' : 'open',
          payments: [],
          createdAt: ro.created_at || now,
        });
      } else if (mappedPayment === 'paid' && existingDebt.remainingAmountVnd > 0) {
        existingDebt.paidAmountVnd = existingDebt.totalAmountVnd;
        existingDebt.remainingAmountVnd = 0;
        existingDebt.status = 'paid';
      }

      if (mappedPayment === 'paid') {
        const txAlready = cashTransactions.some(
          (tx) => String(tx.linkedDocCode || '').toUpperCase() === code
        );
        if (!txAlready) {
          const isCash = String(ro.payment_method || '').toLowerCase() === 'cod';
          const targetVault =
            cashVaults.find((v) => (isCash ? v.accountCode === '111' : v.accountCode === '112')) ||
            cashVaults[0];
          if (targetVault) {
            targetVault.currentBalanceVnd = Number(targetVault.currentBalanceVnd || 0) + totalVnd;
            targetVault.updatedAt = now;
            cashTransactions.unshift({
              id: `ctx_web_${ro.id}`,
              code: `PT-WEB-${String(ro.id).padStart(4, '0')}`,
              date: orderDateIso,
              vaultId: targetVault.id,
              vaultName: targetVault.name,
              direction: 'in',
              category: 'receipt_sales',
              amountVnd: totalVnd,
              balanceAfterVnd: targetVault.currentBalanceVnd,
              counterpartyName: ro.customer_name || 'Khách hàng Website',
              linkedDocCode: code,
              paymentMethod: isCash ? 'cash' : 'bank',
              description: `Thu tiền đơn Website #${code} (${ro.payment_method || 'bank'})`,
              actorName,
              createdAt: ro.created_at || now,
            });
            cashSynced++;
          }
        }
      }
    }
  }

  // 3. Sync Website Members -> ERP Loyalty Members
  const loyaltyMembers: ErpLoyaltyMember[] = [...(state.loyaltyMembers || [])];
  const memberByCode = new Map<string, number>();
  loyaltyMembers.forEach((m, idx) => memberByCode.set(String(m.code || '').toUpperCase(), idx));

  const webUsers = roarDb
    .prepare(
      `SELECT u.id, u.full_name, u.phone, u.email, u.member_code, u.tier, u.created_at,
        COALESCE((SELECT SUM(points) FROM points_ledger pl WHERE pl.user_id = u.id AND pl.entry_type IN ('earn_available', 'redeem', 'reverse', 'expire', 'admin_adjustment')), 0) as pts,
        COALESCE((SELECT SUM(total) FROM orders o WHERE o.user_id = u.id AND o.order_status <> 'Cancelled'), 0) as spend_vnd,
        COALESCE((SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id AND o.order_status <> 'Cancelled'), 0) as order_cnt,
        COALESCE((SELECT MAX(created_at) FROM orders o WHERE o.user_id = u.id), u.created_at) as last_visit
       FROM users u WHERE u.role <> 'admin' ORDER BY u.id DESC LIMIT 200`
    )
    .all() as Array<{
    id: number;
    full_name: string;
    phone?: string;
    email?: string;
    member_code?: string;
    tier?: string;
    created_at: string;
    pts: number;
    spend_vnd: number;
    order_cnt: number;
    last_visit: string;
  }>;

  let loyaltySynced = 0;
  for (const u of webUsers) {
    const code = String(u.member_code || `ROAR-MEM-${u.id}`).toUpperCase();
    const spend = Math.max(0, Number(u.spend_vnd || 0));
    const pts = Math.max(0, Number(u.pts || 0));
    const tier = mapRoarTierToErpLoyaltyTier(u.tier, spend);
    const idx = memberByCode.get(code);
    if (idx !== undefined) {
      loyaltyMembers[idx] = {
        ...loyaltyMembers[idx],
        fullName: u.full_name || loyaltyMembers[idx].fullName,
        phone: u.phone || u.email || loyaltyMembers[idx].phone,
        tier,
        pointsBalance: Math.max(loyaltyMembers[idx].pointsBalance, pts),
        lifetimeSpendVnd: Math.max(loyaltyMembers[idx].lifetimeSpendVnd, spend),
        visitCount: Math.max(loyaltyMembers[idx].visitCount, Number(u.order_cnt || 0)),
        lastVisitAt: u.last_visit || loyaltyMembers[idx].lastVisitAt,
      };
    } else {
      memberByCode.set(code, loyaltyMembers.length);
      loyaltyMembers.push({
        id: `loy_web_${u.id}`,
        code,
        fullName: u.full_name || u.email || code,
        phone: u.phone || u.email || 'Chưa cập nhật SĐT',
        tier,
        pointsBalance: pts,
        lifetimeSpendVnd: spend,
        visitCount: Math.max(1, Number(u.order_cnt || 0)),
        lastVisitAt: u.last_visit || u.created_at || now,
        createdAt: u.created_at || now,
      });
    }
    loyaltySynced++;
  }

  // 4. Sync Website B2B Inquiries & Corporate Gift Quotes -> ERP CRM / Marketing Leads
  const marketingLeads: ErpMarketingLead[] = [...(state.marketingLeads || [])];
  const leadByCode = new Map<string, number>();
  marketingLeads.forEach((l, idx) => leadByCode.set(String(l.code || '').toUpperCase(), idx));

  let leadsSynced = 0;
  try {
    const b2bRows = roarDb
      .prepare(
        'SELECT id, inquiry_type, company_name, contact_name, email, phone, estimated_volume, message, status, created_at FROM b2b_inquiries ORDER BY id DESC LIMIT 100'
      )
      .all() as Array<{
      id: number;
      inquiry_type: string;
      company_name?: string;
      contact_name: string;
      email?: string;
      phone: string;
      estimated_volume?: string;
      message?: string;
      status?: string;
      created_at: string;
    }>;

    for (const row of b2bRows) {
      const code = `WEB-B2B-${String(row.id).padStart(4, '0')}`;
      if (leadByCode.has(code)) continue;
      leadByCode.set(code, marketingLeads.length);
      marketingLeads.unshift({
        id: `lead_web_b2b_${row.id}`,
        code,
        fullName: row.contact_name || 'Khách B2B Website',
        phone: row.phone || '',
        email: row.email || undefined,
        companyName: row.company_name || undefined,
        leadType: mapB2bTypeToLeadType(row.inquiry_type),
        sourceChannel: `Website (${row.inquiry_type})`,
        stage: mapB2bStatusToLeadStage(row.status),
        expectedValueVnd: row.inquiry_type === 'export_inquiry' ? 120_000_000 : 25_000_000,
        ownerName: 'Phòng Kinh doanh B2B ROAR',
        notes: [row.estimated_volume ? `Sản lượng dự kiến: ${row.estimated_volume}` : '', row.message || '']
          .filter(Boolean)
          .join(' · ')
          .slice(0, 400),
        createdAt: row.created_at || now,
      });
      leadsSynced++;
    }
  } catch {
    // non-fatal
  }

  try {
    const giftRows = roarDb
      .prepare(
        'SELECT id, quote_code, company_name, contact_name, phone, email, quantity, final_total_vnd, greeting_note, created_at FROM corporate_gift_quotes ORDER BY id DESC LIMIT 60'
      )
      .all() as Array<{
      id: number;
      quote_code: string;
      company_name: string;
      contact_name: string;
      phone: string;
      email?: string;
      quantity: number;
      final_total_vnd: number;
      greeting_note?: string;
      created_at: string;
    }>;

    for (const g of giftRows) {
      const code = String(g.quote_code || `WEB-GIFT-${g.id}`).toUpperCase();
      if (leadByCode.has(code)) continue;
      leadByCode.set(code, marketingLeads.length);
      marketingLeads.unshift({
        id: `lead_web_gift_${g.id}`,
        code,
        fullName: g.contact_name || g.company_name || 'Quà tặng DN',
        phone: g.phone || '',
        email: g.email || undefined,
        companyName: g.company_name || undefined,
        leadType: 'retail_vip',
        sourceChannel: 'Website Quà tặng Doanh nghiệp',
        stage: 'proposal',
        expectedValueVnd: Math.max(0, Number(g.final_total_vnd || 0)),
        ownerName: 'Phòng Quà tặng Doanh nghiệp',
        notes: `Báo giá ${g.quantity} hộp quà · ${g.greeting_note || 'Đồng bộ từ Website'}`,
        createdAt: g.created_at || now,
      });
      leadsSynced++;
    }
  } catch {
    // non-fatal
  }

  // 5. Sync Active Website Promotions -> ERP Promo Rules
  const promoRules: ErpPromoRule[] = [...(state.promoRules || [])];
  const promoByCode = new Map<string, number>();
  promoRules.forEach((pr, idx) => promoByCode.set(String(pr.code || '').toUpperCase(), idx));

  let promosSynced = 0;
  try {
    const webPromos = roarDb
      .prepare(
        'SELECT id, code, title_vi, discount_type, discount_value, min_order_value, used_count, active FROM promotions ORDER BY id ASC'
      )
      .all() as Array<{
      id: number;
      code: string;
      title_vi: string;
      discount_type: string;
      discount_value: number;
      min_order_value: number;
      used_count: number;
      active: number;
    }>;

    for (const wp of webPromos) {
      const code = String(wp.code || '').trim().toUpperCase();
      if (!code) continue;
      const isPct = wp.discount_type === 'percent';
      const idx = promoByCode.get(code);
      const nextRule: ErpPromoRule = {
        id: idx !== undefined ? promoRules[idx].id : `promo_web_${wp.id}`,
        code,
        name: wp.title_vi || code,
        branchId: 'all',
        branchName: 'Toàn hệ thống (Website & POS)',
        channel: 'all',
        ruleType: isPct ? 'order_discount_pct' : 'combo_fixed',
        discountPct: isPct ? Number(wp.discount_value || 0) : 0,
        fixedDiscountVnd: isPct ? 0 : Number(wp.discount_value || 0),
        minOrderVnd: Number(wp.min_order_value || 0),
        active: Boolean(wp.active),
        usageCount: Number(wp.used_count || 0),
        createdAt: idx !== undefined ? promoRules[idx].createdAt : now,
      };
      if (idx !== undefined) {
        promoRules[idx] = nextRule;
      } else {
        promoByCode.set(code, promoRules.length);
        promoRules.push(nextRule);
      }
      promosSynced++;
    }
  } catch {
    // non-fatal
  }

  state.productCatalog = catalog;
  state.stockLots = stockLots;
  state.salesOrders = salesOrders.slice(0, 600);
  state.debtEntries = debts.slice(0, 600);
  state.cashVaults = cashVaults;
  state.cashTransactions = cashTransactions.slice(0, 800);
  state.loyaltyMembers = loyaltyMembers.slice(0, 500);
  state.marketingLeads = marketingLeads.slice(0, 400);
  state.promoRules = promoRules;
  state.activityLogs = [
    {
      id: `act_bridge_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      module: 'enterprise_suite' as const,
      recordCode: 'BRIDGE-SYNC',
      actorName,
      summary: `Đồng bộ toàn diện Website → ERP: ${productsSynced} SP (có ảnh thật), ${ordersSynced} đơn hàng, ${loyaltySynced} thành viên, ${leadsSynced} lead B2B/quà tặng, ${promosSynced} khuyến mãi.`,
      createdAt: now,
    },
    ...(state.activityLogs || []),
  ].slice(0, 150);
  state.stateVersion = (state.stateVersion || 1) + 1;
  writeJsonFile(ERP_SUITE_STATE_FILE, state);

  broadcastErpRealtimeEvent({
    type: 'bridge:synced',
    source: 'web',
    actor: actorName,
    summary: `Đồng bộ Website → ERP hoàn tất: ${productsSynced} SP, ${ordersSynced} đơn, ${loyaltySynced} thành viên, ${leadsSynced} lead.`,
  });

  return {
    productsSynced,
    lotsSynced,
    ordersSynced,
    loyaltySynced,
    leadsSynced,
    promosSynced,
    cashSynced,
    syncedAt: now,
  };
}

function syncErpCatalogStockToWebsite(actorName = 'ROAR ERP Push'): {
  updatedProducts: number;
  priceUpdated: number;
  stockUpdated: number;
  imageUpdated: number;
  syncedAt: string;
} {
  const now = new Date().toISOString();
  const state = loadHydratedErpState();
  const catalog = state.productCatalog || [];
  const stockLots = state.stockLots || [];

  const todayIso = now.slice(0, 10);
  const stockQtyBySku = new Map<string, number>();
  for (const lot of stockLots) {
    if (lot.expiryDate && lot.expiryDate < todayIso) continue;
    const sku = String(lot.sku || '').trim().toUpperCase();
    stockQtyBySku.set(sku, (stockQtyBySku.get(sku) || 0) + Math.max(0, Number(lot.qtyOnHand || 0)));
  }

  const findProductStmt = roarDb.prepare(
    'SELECT id, sku, name_vi, price_vnd, inventory, status, image_key FROM products WHERE UPPER(sku) = ?'
  );
  const updateProductStmt = roarDb.prepare(
    'UPDATE products SET price_vnd = ?, inventory = ?, status = ?, image_key = ? WHERE id = ?'
  );
  const insertInvLogStmt = roarDb.prepare(
    'INSERT INTO inventory_logs (product_id, change_amount, previous_stock, new_stock, reason) VALUES (?, ?, ?, ?, ?)'
  );

  let updatedProducts = 0;
  let priceUpdated = 0;
  let stockUpdated = 0;
  let imageUpdated = 0;

  for (const prod of catalog) {
    const sku = String(prod.sku || '').trim().toUpperCase();
    if (!sku) continue;
    const webProd = findProductStmt.get(sku) as
      | {
          id: number;
          sku: string;
          name_vi: string;
          price_vnd: number;
          inventory: number;
          status: string;
          image_key: string;
        }
      | undefined;
    if (!webProd) continue;

    const nextPrice =
      Number(prod.baseListPriceVnd || 0) > 0 ? Math.round(Number(prod.baseListPriceVnd)) : webProd.price_vnd;
    const hasLotStock = stockQtyBySku.has(sku);
    const nextStock = hasLotStock ? Math.round(stockQtyBySku.get(sku) || 0) : webProd.inventory;
    const nextStatus = !prod.active ? 'draft' : nextStock <= 0 ? 'out_of_stock' : 'active';
    const nextImage = String(prod.imageUrl || '').trim() || webProd.image_key;

    const priceDiff = nextPrice !== webProd.price_vnd;
    const stockDiff = nextStock !== webProd.inventory;
    const imageDiff = nextImage !== webProd.image_key;
    const statusDiff = nextStatus !== webProd.status;

    if (priceDiff || stockDiff || imageDiff || statusDiff) {
      updateProductStmt.run(nextPrice, nextStock, nextStatus, nextImage, webProd.id);
      updatedProducts++;
      if (priceDiff) priceUpdated++;
      if (imageDiff) imageUpdated++;
      if (stockDiff) {
        stockUpdated++;
        try {
          insertInvLogStmt.run(
            webProd.id,
            nextStock - webProd.inventory,
            webProd.inventory,
            nextStock,
            `Đồng bộ tồn kho từ ERP (${actorName})`
          );
        } catch {
          // ignore non-critical inventory log errors
        }
      }
    }
  }

  state.activityLogs = [
    {
      id: `act_push_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      module: 'warehouse_wms' as const,
      recordCode: 'ERP-TO-WEB',
      actorName,
      summary: `Đẩy dữ liệu ERP → Website: cập nhật ${updatedProducts} SP (${priceUpdated} giá niêm yết, ${stockUpdated} tồn kho, ${imageUpdated} ảnh).`,
      createdAt: now,
    },
    ...(state.activityLogs || []),
  ].slice(0, 150);
  state.stateVersion = (state.stateVersion || 1) + 1;
  writeJsonFile(ERP_SUITE_STATE_FILE, state);

  broadcastErpRealtimeEvent({
    type: 'bridge:synced',
    source: 'erp',
    actor: actorName,
    summary: `Đã đẩy ${updatedProducts} sản phẩm từ ERP ra Website (${priceUpdated} giá, ${stockUpdated} tồn kho).`,
  });

  return { updatedProducts, priceUpdated, stockUpdated, imageUpdated, syncedAt: now };
}

export function syncWebsiteLeadToErpRealtime(lead: {
  code: string;
  fullName: string;
  phone: string;
  email?: string;
  companyName?: string;
  sourceChannel: string;
  inquiryType?: string;
  expectedValueVnd?: number;
  notes?: string;
}): void {
  try {
    const now = new Date().toISOString();
    const state = loadHydratedErpState();
    const leads = [...(state.marketingLeads || [])];
    const code = String(lead.code || `WEB-LEAD-${Date.now().toString().slice(-5)}`).toUpperCase();
    if (leads.some((l) => String(l.code || '').toUpperCase() === code)) return;

    leads.unshift({
      id: `lead_rt_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      code,
      fullName: lead.fullName || 'Khách hàng Website',
      phone: lead.phone || '',
      email: lead.email || undefined,
      companyName: lead.companyName || undefined,
      leadType: mapB2bTypeToLeadType(lead.inquiryType),
      sourceChannel: lead.sourceChannel || 'Website ROAR Coffee',
      stage: 'new',
      expectedValueVnd: Number(lead.expectedValueVnd || 25_000_000),
      ownerName: 'Phòng Kinh doanh B2B ROAR',
      notes: String(lead.notes || '').slice(0, 400),
      createdAt: now,
    });

    state.marketingLeads = leads.slice(0, 400);
    state.activityLogs = [
      {
        id: `act_lead_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
        module: 'marketing_crm_leads' as const,
        recordCode: code,
        actorName: 'Website ROAR Coffee',
        summary: `Lead B2B mới từ Website: ${lead.fullName}${lead.companyName ? ` (${lead.companyName})` : ''} · ${lead.sourceChannel}.`,
        createdAt: now,
      },
      ...(state.activityLogs || []),
    ].slice(0, 150);
    state.stateVersion = (state.stateVersion || 1) + 1;
    writeJsonFile(ERP_SUITE_STATE_FILE, state);

    broadcastErpRealtimeEvent({
      type: 'bridge:synced',
      source: 'web',
      actor: 'Website ROAR Coffee',
      summary: `Đồng bộ realtime Lead mới ${code}: ${lead.fullName}.`,
    });
  } catch {
    // non-fatal realtime lead sync
  }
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
  setImmediate(() => {
    try {
      ensureZeroBaselineOnBoot();
    } catch (err) {
      console.error('[ROAR ERP boot baseline error]', err);
    }
  });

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
      const isSuper = roarUser.admin_role === 'super_admin';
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

    // C) Optional company-role demo login — strictly requires explicit ROAR_ERP_DEMO_PASSWORD env var (zero hardcoded secrets)
    const companySpec = findCompanyAccountByIdentifier(identifier);
    const configuredDemoPass = String(process.env.ROAR_ERP_DEMO_PASSWORD || '').trim();
    const demoSwitchDisabled = process.env.ROAR_ERP_DISABLE_DEMO_SWITCH === 'true';
    const matchesDemoPass = Boolean(
      configuredDemoPass &&
      !demoSwitchDisabled &&
      password.length === configuredDemoPass.length &&
      crypto.timingSafeEqual(Buffer.from(password), Buffer.from(configuredDemoPass))
    );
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
    const isProd = process.env.NODE_ENV === 'production';
    const demoExplicitlyEnabled = process.env.ROAR_ERP_ENABLE_DEMO_SWITCH === 'true';
    const demoDisabled = process.env.ROAR_ERP_DISABLE_DEMO_SWITCH === 'true';
    if (demoDisabled || (isProd && !demoExplicitlyEnabled)) {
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
    const token = issueErpToken(payload, String(req.headers['user-agent'] || ''));
    res.json({ ok: true, token, user: payload, roleSpec: spec });
  });

  app.post('/api/erp/auth/logout', (req, res) => {
    const bearer = extractBearerToken(req);
    if (bearer) revokeErpToken(bearer);
    const cookies = parseCookies(req.headers.cookie);
    const rawCookie = cookies[SESSION_COOKIE_NAME];
    if (rawCookie) {
      const parsed = verifySessionToken(rawCookie);
      if (parsed?.jti) {
        try {
          roarDb
            .prepare('INSERT OR REPLACE INTO revoked_session_jtis (jti, revoked_at, reason) VALUES (?, ?, ?)')
            .run(parsed.jti, Date.now(), 'logout');
        } catch {
          // ignore
        }
      }
    }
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
    const session = requireManagerSession(req, res);
    if (!session) return;
    try {
      const report = syncRoarCoffeeSqliteIntoErp(session.payload.fullName || 'ROAR ERP Manager');
      res.json({ ok: true, report, summary: getRoarBridgeSummary() });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Đồng bộ ROAR Coffee vào ERP thất bại.',
      });
    }
  });

  app.post('/api/erp/roar-bridge/push-to-website', (req, res) => {
    const session = requireManagerSession(req, res);
    if (!session) return;
    try {
      const report = syncErpCatalogStockToWebsite(session.payload.fullName || 'ROAR ERP Manager');
      res.json({ ok: true, report, summary: getRoarBridgeSummary() });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Đẩy dữ liệu ERP ra Website thất bại.',
      });
    }
  });

  // 2a. Unified Live Partner Directory (Website Members + Online Customers + B2B Leads + ERP Vendors)
  app.get('/api/erp/partner-directory', (req, res) => {
    if (!requireMemberSession(req, res)) return;
    try {
      const members = (
        roarDb
          .prepare(
            `SELECT id, full_name, email, phone, role, member_code, company_name, city, tier
             FROM users
             WHERE TRIM(COALESCE(full_name, '')) <> ''
             ORDER BY id DESC LIMIT 300`
          )
          .all() as Array<Record<string, any>>
      ).map((u) => ({
        id: `web_user_${u.id}`,
        name: String(u.full_name || '').trim(),
        phone: String(u.phone || '').trim(),
        email: String(u.email || '').trim(),
        code: String(u.member_code || `MEM-${u.id}`).trim(),
        companyName: String(u.company_name || '').trim(),
        address: String(u.city || '').trim(),
        tier: String(u.tier || 'Bronze').trim(),
        role: String(u.role || 'customer').trim(),
        source: u.role === 'b2b_partner' ? ('b2b_member' as const) : ('web_member' as const),
      }));

      const webCustomersRaw = roarDb
        .prepare(
          `SELECT customer_name, customer_phone, shipping_address, COUNT(*) as order_count, COALESCE(SUM(total), 0) as total_vnd
           FROM orders
           WHERE TRIM(COALESCE(customer_name, '')) <> ''
           GROUP BY LOWER(TRIM(customer_name))
           ORDER BY MAX(id) DESC LIMIT 200`
        )
        .all() as Array<Record<string, any>>;

      const webCustomers = webCustomersRaw.map((o, idx) => ({
        id: `web_order_cust_${idx}`,
        name: String(o.customer_name || '').trim(),
        phone: String(o.customer_phone || '').trim(),
        email: '',
        code: '',
        companyName: '',
        address: String(o.shipping_address || '').trim(),
        orderCount: Number(o.order_count || 0),
        totalVnd: Number(o.total_vnd || 0),
        source: 'web_customer' as const,
      }));

      let b2bLeads: Array<Record<string, any>> = [];
      try {
        b2bLeads = (
          roarDb
            .prepare(
              `SELECT id, company_name, contact_name, phone, email, inquiry_type
               FROM b2b_inquiries
               ORDER BY id DESC LIMIT 120`
            )
            .all() as Array<Record<string, any>>
        )
          .filter((b) => String(b.company_name || b.contact_name || '').trim())
          .map((b) => ({
            id: `b2b_inq_${b.id}`,
            name: String(b.company_name || b.contact_name || '').trim(),
            phone: String(b.phone || '').trim(),
            email: String(b.email || '').trim(),
            code: `B2B-${b.id}`,
            companyName: String(b.company_name || '').trim(),
            address: '',
            source: 'b2b_lead' as const,
          }));
      } catch {
        b2bLeads = [];
      }

      res.json({
        ok: true,
        members,
        webCustomers,
        b2bLeads,
        counts: {
          members: members.length,
          webCustomers: webCustomers.length,
          b2bLeads: b2bLeads.length,
        },
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Không thể tải danh bạ Khách hàng & Thành viên.',
      });
    }
  });

  // 2b-alerts. Realtime Web <-> ERP Smart Operational Alerts
  app.get('/api/erp/smart-alerts', (req, res) => {
    if (!requireMemberSession(req, res)) return;
    try {
      const todayIso = new Date().toISOString().slice(0, 10);
      const state = loadHydratedErpState();
      const alerts: Array<{
        id: string;
        severity: 'critical' | 'warning' | 'info' | 'success';
        title: string;
        detail: string;
        metric: string;
        targetModule: string;
        ctaLabel: string;
      }> = [];

      // 1. Low-stock products on Website Storefront
      const lowStockRows = roarDb
        .prepare(
          `SELECT sku, name_vi, inventory, COALESCE(low_stock_threshold, 10) as threshold
           FROM products
           WHERE status = 'active' AND inventory <= COALESCE(low_stock_threshold, 10)
           ORDER BY inventory ASC LIMIT 8`
        )
        .all() as Array<{ sku: string; name_vi: string; inventory: number; threshold: number }>;

      if (lowStockRows.length > 0) {
        const preview = lowStockRows
          .slice(0, 3)
          .map((r) => `${r.name_vi} (${r.inventory})`)
          .join(', ');
        alerts.push({
          id: 'alert_low_stock_web',
          severity: lowStockRows.some((r) => Number(r.inventory) <= 0) ? 'critical' : 'warning',
          title: `${lowStockRows.length} sản phẩm Website sắp hết / tồn kho thấp`,
          detail: `Cần nhập bổ sung hoặc đẩy tồn kho ERP → Web: ${preview}${lowStockRows.length > 3 ? '…' : ''}`,
          metric: `${lowStockRows.length} SKU`,
          targetModule: 'warehouse_wms',
          ctaLabel: 'Mở Kho WMS',
        });
      }

      // 2. Pending / Unfulfilled Online Orders
      const pendingOrders = roarDb
        .prepare(
          `SELECT COUNT(*) as cnt, COALESCE(SUM(total), 0) as total_vnd
           FROM orders
           WHERE LOWER(COALESCE(order_status, '')) IN ('pending', 'processing', 'new', 'confirmed')`
        )
        .get() as { cnt: number; total_vnd: number };

      if (Number(pendingOrders?.cnt || 0) > 0) {
        alerts.push({
          id: 'alert_pending_orders',
          severity: 'warning',
          title: `${pendingOrders.cnt} đơn hàng Online đang chờ xử lý / xuất kho`,
          detail: `Tổng giá trị ${Math.round(Number(pendingOrders.total_vnd || 0)).toLocaleString('vi-VN')} đ. Đồng bộ và duyệt xuất FEFO ngay.`,
          metric: `${pendingOrders.cnt} đơn`,
          targetModule: 'sales_fmcg',
          ctaLabel: 'Xem Đơn Bán (SO)',
        });
      }

      // 3. New B2B Inquiries & Corporate Gift Quotes
      let openB2b = 0;
      try {
        const b2bRow = roarDb
          .prepare(`SELECT COUNT(*) as cnt FROM b2b_inquiries WHERE LOWER(COALESCE(status, 'new')) IN ('new', 'pending', 'open')`)
          .get() as { cnt: number };
        openB2b = Number(b2bRow?.cnt || 0);
      } catch {
        openB2b = 0;
      }
      if (openB2b > 0) {
        alerts.push({
          id: 'alert_open_b2b',
          severity: 'info',
          title: `${openB2b} yêu cầu báo giá B2B / Đại lý mới từ Website`,
          detail: 'Khách hàng sỉ / xuất khẩu đang chờ bộ phận Sales liên hệ báo giá.',
          metric: `${openB2b} lead`,
          targetModule: 'marketing_crm_leads',
          ctaLabel: 'Mở CRM & Leads',
        });
      }

      // 4. Overdue ERP AR/AP Debts
      const overdueDebts = (state.debtEntries || []).filter(
        (d) => Number(d.remainingAmountVnd || 0) > 0 && d.dueDate && d.dueDate < todayIso
      );
      if (overdueDebts.length > 0) {
        const overdueTotal = overdueDebts.reduce((s, d) => s + Number(d.remainingAmountVnd || 0), 0);
        alerts.push({
          id: 'alert_overdue_debts',
          severity: 'critical',
          title: `${overdueDebts.length} khoản công nợ đến/quá hạn thanh toán`,
          detail: `Tổng dư nợ quá hạn ${Math.round(overdueTotal).toLocaleString('vi-VN')} đ cần đối soát thu chi.`,
          metric: `${overdueDebts.length} khoản`,
          targetModule: 'accounting_gl',
          ctaLabel: 'Mở Kế toán GL',
        });
      }

      // 5. Live Revenue & Members Pulse
      const pulse = roarDb
        .prepare(
          `SELECT COUNT(*) as total_orders, COALESCE(SUM(total), 0) as total_rev
           FROM orders WHERE LOWER(COALESCE(order_status, '')) <> 'cancelled'`
        )
        .get() as { total_orders: number; total_rev: number };
      const memberCount = (roarDb.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number })?.c || 0;

      alerts.push({
        id: 'alert_live_pulse',
        severity: 'success',
        title: `Nhịp đồng bộ Web ↔ ERP đang hoạt động`,
        detail: `${pulse.total_orders || 0} đơn Web (${Math.round(Number(pulse.total_rev || 0)).toLocaleString('vi-VN')} đ) · ${memberCount} thành viên · ${(state.salesOrders || []).length} đơn SO ERP.`,
        metric: `${memberCount} TV`,
        targetModule: 'enterprise_suite',
        ctaLabel: 'Tổng quan CEO',
      });

      const urgentCount = alerts.filter((a) => a.severity === 'critical' || a.severity === 'warning').length;
      res.json({
        ok: true,
        updatedAt: new Date().toISOString(),
        urgentCount,
        alerts,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Không thể tổng hợp cảnh báo thông minh ERP.',
      });
    }
  });

  // 2c. 1-Click Quick-Save New Customer / Member / Vendor into ERP Directory
  app.post('/api/erp/partner-directory/quick-add', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    try {
      const name = String(req.body?.name || '').trim();
      const phone = String(req.body?.phone || '').trim();
      const email = String(req.body?.email || '').trim();
      const address = String(req.body?.address || '').trim();
      const type = String(req.body?.type || 'customer').trim() as 'customer' | 'vendor' | 'member';

      if (!name || name.length < 2) {
        res.status(400).json({ error: 'Vui lòng nhập tên Khách hàng / Thành viên / NCC (tối thiểu 2 ký tự).' });
        return;
      }

      const state = loadHydratedErpState();
      const nowIso = new Date().toISOString();
      const code = `${type === 'vendor' ? 'NCC' : 'KH'}-${Date.now().toString().slice(-6)}`;

      if (type === 'vendor') {
        const list = Array.isArray(state.vendorPricelists) ? [...state.vendorPricelists] : [];
        const exists = list.some((v) => v.vendorName?.toLowerCase() === name.toLowerCase());
        if (!exists) {
          list.unshift({
            id: `vp_quick_${Date.now()}`,
            code,
            vendorName: name,
            sku: 'NVL-COFFEE',
            productName: 'Nguyên liệu / Hàng hóa NCC mới',
            unit: 'kg',
            minQty: 1,
            contractPriceVnd: 0,
            leadTimeDays: 3,
            validFrom: nowIso.slice(0, 10),
            validTo: `${new Date().getFullYear() + 1}-12-31`,
            active: true,
            note: [phone && `SĐT: ${phone}`, email && `Email: ${email}`, address && `Đ/c: ${address}`]
              .filter(Boolean)
              .join(' · '),
          });
          state.vendorPricelists = list;
          writeJsonFile(ERP_SUITE_STATE_FILE, state);
        }
        res.json({
          ok: true,
          partner: {
            id: `erp_vendor_new_${Date.now()}`,
            name,
            phone,
            email,
            address,
            code,
            source: 'erp_vendor',
          },
        });
        return;
      }

      const members = Array.isArray(state.loyaltyMembers) ? [...state.loyaltyMembers] : [];
      const existing = members.find(
        (m) =>
          m.fullName.toLowerCase() === name.toLowerCase() &&
          (!phone || (m.phone || '').replace(/\s+/g, '') === phone.replace(/\s+/g, ''))
      );
      let memberId = existing?.id || `lm_quick_${Date.now()}`;
      if (!existing) {
        members.unshift({
          id: memberId,
          code,
          fullName: name,
          phone: phone || 'Chưa cập nhật',
          tier: 'silver',
          pointsBalance: 0,
          lifetimeSpendVnd: 0,
          visitCount: 0,
          lastVisitAt: nowIso,
          createdAt: nowIso,
        });
        state.loyaltyMembers = members;
        writeJsonFile(ERP_SUITE_STATE_FILE, state);
      }

      res.json({
        ok: true,
        partner: {
          id: memberId,
          name,
          phone,
          email,
          address,
          code,
          tier: 'Bronze',
          source: type === 'member' ? 'loyalty' : 'erp_customer',
        },
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Không thể lưu đối tác vào danh bạ ERP.',
      });
    }
  });

  // 2d. Daily Web <-> ERP Automated Reconciliation Report
  app.get('/api/erp/daily-reconciliation', (req, res) => {
    if (!requireMemberSession(req, res)) return;
    try {
      const rawDate = String(req.query?.date || '').trim();
      const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : new Date().toISOString().slice(0, 10);
      const state = loadHydratedErpState();

      const webOrdersOnDate = roarDb
        .prepare(
          `SELECT id, order_number, customer_name, customer_phone, total, payment_method, payment_status, order_status, created_at
           FROM orders
           WHERE substr(COALESCE(created_at, ''), 1, 10) = ?
           ORDER BY id DESC LIMIT 200`
        )
        .all(targetDate) as Array<Record<string, any>>;

      const webAllSummary = roarDb
        .prepare(
          `SELECT COUNT(*) as total_orders,
                  COALESCE(SUM(CASE WHEN LOWER(COALESCE(order_status, '')) <> 'cancelled' THEN total ELSE 0 END), 0) as total_revenue,
                  SUM(CASE WHEN payment_status IN ('paid', 'paid_wallet') THEN 1 ELSE 0 END) as paid_orders
           FROM orders`
        )
        .get() as { total_orders: number; total_revenue: number; paid_orders: number };

      const webDayRevenue = webOrdersOnDate
        .filter((o) => String(o.order_status || '').toLowerCase() !== 'cancelled')
        .reduce((s, o) => s + Number(o.total || 0), 0);
      const webDayPaid = webOrdersOnDate.filter((o) =>
        ['paid', 'paid_wallet'].includes(String(o.payment_status || '').toLowerCase())
      ).length;

      const erpSalesOrders = state.salesOrders || [];
      const erpSoOnDate = erpSalesOrders.filter((so) => String(so.createdAt || '').slice(0, 10) === targetDate);
      const erpDayRevenue = erpSoOnDate.reduce((s, so) => s + Number(so.totalVnd || 0), 0);
      const erpAllRevenue = erpSalesOrders.reduce((s, so) => s + Number(so.totalVnd || 0), 0);

      const arRemainingVnd = (state.debtEntries || [])
        .filter((d) => d.type === 'receivable' && Number(d.remainingAmountVnd || 0) > 0)
        .reduce((s, d) => s + Number(d.remainingAmountVnd || 0), 0);
      const apRemainingVnd = (state.debtEntries || [])
        .filter((d) => d.type === 'payable' && Number(d.remainingAmountVnd || 0) > 0)
        .reduce((s, d) => s + Number(d.remainingAmountVnd || 0), 0);
      const cashBalanceVnd = (state.cashVaults || []).reduce((s, v) => s + Number(v.currentBalanceVnd || 0), 0);

      // Compare Web product inventory vs ERP stockLots qty by SKU
      const erpQtyBySku = new Map<string, number>();
      for (const lot of state.stockLots || []) {
        const key = String(lot.sku || '').trim().toUpperCase();
        if (!key) continue;
        erpQtyBySku.set(key, (erpQtyBySku.get(key) || 0) + Number(lot.qtyOnHand || 0));
      }

      const webProducts = roarDb
        .prepare(`SELECT sku, name_vi, inventory, price_vnd, status FROM products WHERE status = 'active' ORDER BY id ASC`)
        .all() as Array<{ sku: string; name_vi: string; inventory: number; price_vnd: number; status: string }>;

      const stockDiscrepancies = webProducts
        .map((p) => {
          const skuKey = String(p.sku || '').trim().toUpperCase();
          const webQty = Number(p.inventory || 0);
          const erpQty = Number(erpQtyBySku.get(skuKey) || 0);
          return {
            sku: p.sku,
            name: p.name_vi,
            webQty,
            erpQty,
            diff: erpQty - webQty,
            unitPriceVnd: Number(p.price_vnd || 0),
          };
        })
        .filter((row) => row.diff !== 0)
        .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
        .slice(0, 40);

      res.json({
        ok: true,
        date: targetDate,
        generatedAt: new Date().toISOString(),
        summary: {
          webDayOrders: webOrdersOnDate.length,
          webDayPaidOrders: webDayPaid,
          webDayRevenueVnd: Math.round(webDayRevenue),
          webAllOrders: Number(webAllSummary?.total_orders || 0),
          webAllPaidOrders: Number(webAllSummary?.paid_orders || 0),
          webAllRevenueVnd: Math.round(Number(webAllSummary?.total_revenue || 0)),
          erpDaySalesOrders: erpSoOnDate.length,
          erpDayRevenueVnd: Math.round(erpDayRevenue),
          erpAllSalesOrders: erpSalesOrders.length,
          erpAllRevenueVnd: Math.round(erpAllRevenue),
          arRemainingVnd: Math.round(arRemainingVnd),
          apRemainingVnd: Math.round(apRemainingVnd),
          cashBalanceVnd: Math.round(cashBalanceVnd),
          stockMismatchCount: stockDiscrepancies.length,
          activeWebSkus: webProducts.length,
        },
        stockDiscrepancies,
        webOrdersOnDate: webOrdersOnDate.map((o) => ({
          orderNumber: String(o.order_number || ''),
          customerName: String(o.customer_name || ''),
          customerPhone: String(o.customer_phone || ''),
          totalVnd: Number(o.total || 0),
          paymentMethod: String(o.payment_method || ''),
          paymentStatus: String(o.payment_status || ''),
          orderStatus: String(o.order_status || ''),
          createdAt: String(o.created_at || ''),
        })),
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Không thể tạo báo cáo đối soát cuối ngày.',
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

  // 2.5 Realtime Website <-> ERP SSE Stream (short-lived single-use ticket auth) & Direct Order Sync Endpoints
  app.post('/api/erp/realtime/ticket', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const issued = issueSseTicket(session.payload);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.json({ ok: true, ticket: issued.ticket, expiresAt: issued.expiresAt, ttlMs: ERP_SSE_TICKET_TTL_MS });
  });

  app.get('/api/erp/realtime/stream', (req, res) => {
    // Reject long-lived ?token= query parameters explicitly
    if (typeof req.query?.token === 'string' && req.query.token.trim().length > 0) {
      res.status(401).json({
        error: 'Không chấp nhận bearer token trên URL. Vui lòng tạo single-use ticket qua POST /api/erp/realtime/ticket.',
      });
      return;
    }

    let session = resolveErpSession(req);
    if (!session && typeof req.query?.ticket === 'string') {
      const ticketPayload = consumeSseTicket(req.query.ticket.trim());
      if (ticketPayload) {
        session = { payload: ticketPayload };
      }
    }
    if (!session) {
      res.status(401).json({ error: 'Yêu cầu đăng nhập ROAR Admin hoặc ticket SSE hợp lệ để kết nối đồng bộ realtime.' });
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
  app.post('/api/erp/discuss/ensure-defaults', (req, res) => {
    if (!requireMemberSession(req, res)) return;
    try {
      const state = loadHydratedErpState();
      const nowIso = new Date().toISOString();
      const defaults = [
        { id: 'ch_general', slug: 'thong-bao-chung', name: 'Thông báo chung', description: 'Tin nội bộ toàn công ty ROAR COFFEE & lịch họp giao ban' },
        { id: 'ch_sales', slug: 'kinh-doanh-b2b', name: 'Phòng Kinh doanh B2B', description: 'Chốt đơn đại lý, báo giá quán café & điều phối mẫu thử' },
        { id: 'ch_ops', slug: 'kho-rang-xay', name: 'Kho & Xưởng Rang xay', description: 'Cập nhật mẻ rang, tồn kho SKU & lịch giao hàng' },
        { id: 'ch_finance', slug: 'tai-chinh-ke-toan', name: 'Tài chính - Kế toán', description: 'Đối soát công nợ 131/331, duyệt chi & hóa đơn VAT' },
      ];
      const existing = Array.isArray(state.discussChannels) ? [...state.discussChannels] : [];
      let added = 0;
      for (const ch of defaults) {
        if (!existing.some((e) => e.id === ch.id || e.slug === ch.slug)) {
          existing.push(ch);
          added++;
        }
      }
      state.discussChannels = existing;
      if (added > 0 && (!state.discussMessages || state.discussMessages.length === 0)) {
        state.discussMessages = [
          {
            id: `dm_welcome_${Date.now()}`,
            channelId: 'ch_general',
            senderName: 'Ban Giám đốc ROAR',
            senderRole: 'Quản trị',
            content: 'Chào mừng đội ngũ đến với kênh Thảo luận & Họp Video trực tuyến ROAR Meet! Bấm "Họp Video" hoặc tạo phòng họp nhanh ở thanh phía trên để trao đổi trực tiếp.',
            referenceTag: 'HOP-VIDEO',
            createdAt: nowIso,
          },
        ];
      }
      writeJsonFile(ERP_SUITE_STATE_FILE, state);
      res.json({ ok: true, added, state });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Không thể khởi tạo kênh thảo luận.' });
    }
  });

  app.post('/api/erp/discuss/meetings/ai-summarize', async (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      res.status(503).json({
        error: 'GEMINI_API_KEY chưa được thiết lập trên máy chủ. Vui lòng kiểm tra trong Settings > Secrets.',
      });
      return;
    }
    try {
      const roomName = String(req.body?.roomName || 'Cuộc họp ROAR Meet').trim().slice(0, 120);
      const roomId = String(req.body?.roomId || '').trim().slice(0, 64);
      const notes = String(req.body?.notes || '').trim().slice(0, 12000);
      const chatMessages = Array.isArray(req.body?.chatMessages)
        ? req.body.chatMessages
            .slice(-40)
            .map((m: { senderName?: string; content?: string }) =>
              `${String(m?.senderName || 'Thành viên').slice(0, 50)}: ${String(m?.content || '').slice(0, 300)}`
            )
            .join('\n')
        : '';
      const transcript = Array.isArray(req.body?.transcript)
        ? req.body.transcript
            .slice(-80)
            .map((t: { speakerName?: string; text?: string }) =>
              `${String(t?.speakerName || 'Thành viên').slice(0, 50)}: ${String(t?.text || '').slice(0, 300)}`
            )
            .join('\n')
        : '';
      const attendees = Array.isArray(req.body?.attendees)
        ? req.body.attendees.slice(0, 30).map((a: unknown) => String(a || '').slice(0, 60)).filter(Boolean).join(', ')
        : '';

      if (!notes && !chatMessages && !transcript) {
        res.status(400).json({ error: 'Vui lòng nhập ghi chú, bật phụ đề nói hoặc có tin nhắn trao đổi trước khi tóm tắt.' });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const todayStr = new Date().toISOString().slice(0, 10);
      const prompt = [
        `Hãy tóm tắt biên bản cuộc họp và trích xuất các đầu việc cần thực hiện (Action Items) bằng tiếng Việt rõ ràng, súc tích cho hệ thống ROAR COFFEE ERP.`,
        `Phòng họp: ${roomName} (${roomId})`,
        `Ngày họp: ${todayStr}`,
        attendees ? `Thành viên tham dự: ${attendees}` : '',
        notes ? `Ghi chú họp:\n${notes}` : '',
        transcript ? `Phụ đề lời nói trực tiếp (Speech-to-Text):\n${transcript}` : '',
        chatMessages ? `Trao đổi chat trong cuộc họp:\n${chatMessages}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'Bạn là thư ký điều hành của ROAR COFFEE ERP. Hãy trả về JSON thuần theo đúng schema: summary (tóm tắt 2-4 câu ngắn gọn), decisions (danh sách các quyết định chính đã chốt), và actionItems (danh sách đầu việc cụ thể gồm title, assigneeName, dueDate dạng YYYY-MM-DD, priority là high|medium|low). Không bịa thông tin không có trong ghi chú/chat; nếu thiếu ngày hạn chót hãy đề xuất +2 ngày so với ngày họp.',
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              decisions: { type: 'array', items: { type: 'string' } },
              actionItems: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    assigneeName: { type: 'string' },
                    dueDate: { type: 'string' },
                    priority: { type: 'string' },
                  },
                  required: ['title', 'assigneeName', 'dueDate', 'priority'],
                },
              },
            },
            required: ['summary', 'decisions', 'actionItems'],
          },
        },
      });

      const rawJson = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(rawJson) as {
        summary?: string;
        decisions?: string[];
        actionItems?: Array<{ title?: string; assigneeName?: string; dueDate?: string; priority?: string }>;
      };

      const defaultDue = new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10);
      res.json({
        ok: true,
        summary: String(parsed.summary || '').trim(),
        decisions: Array.isArray(parsed.decisions)
          ? parsed.decisions.map((d) => String(d || '').trim()).filter(Boolean).slice(0, 10)
          : [],
        actionItems: Array.isArray(parsed.actionItems)
          ? parsed.actionItems
              .map((a) => ({
                title: String(a?.title || '').trim().slice(0, 220),
                assigneeName: String(a?.assigneeName || '').trim().slice(0, 80) || session.payload.fullName || 'Chưa phân công',
                dueDate: /^\d{4}-\d{2}-\d{2}$/.test(String(a?.dueDate || ''))
                  ? String(a.dueDate)
                  : defaultDue,
                priority: a?.priority === 'high' || a?.priority === 'low' ? a.priority : 'medium',
              }))
              .filter((a) => Boolean(a.title))
              .slice(0, 12)
          : [],
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Không thể tạo tóm tắt biên bản bằng AI lúc này.',
      });
    }
  });

  app.post('/api/erp/discuss/meetings/commit-actions', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    try {
      const roomId = String(req.body?.roomId || 'roar_meet').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'roar_meet';
      const roomName = String(req.body?.roomName || roomId).trim().slice(0, 100);
      const items = Array.isArray(req.body?.items) ? req.body.items : [];
      if (items.length === 0) {
        res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 đầu việc để chuyển vào ERP.' });
        return;
      }

      const state = loadHydratedErpState();
      const nowIso = new Date().toISOString();
      const defaultDue = new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10);
      const recordCode = `HOP-${roomId.slice(-6).toUpperCase()}`;
      const actor = session.payload.fullName || 'Thành viên ROAR';
      const existing = Array.isArray(state.scheduledActivities) ? [...state.scheduledActivities] : [];
      const created: typeof existing = [];

      for (const raw of items.slice(0, 15)) {
        const title = String(raw?.title || '').trim().slice(0, 220);
        if (!title) continue;
        const assigneeName = String(raw?.assigneeName || '').trim().slice(0, 80) || actor;
        const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(String(raw?.dueDate || ''))
          ? String(raw.dueDate)
          : defaultDue;
        const act = {
          id: `sact_meet_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          module: 'discuss' as const,
          recordId: `meet:${roomId}`,
          recordCode,
          activityType: 'todo' as const,
          summary: `[${roomName}] ${title}`,
          dueDate,
          assigneeName,
          status: 'open' as const,
          createdBy: actor,
          createdAt: nowIso,
        };
        created.push(act);
      }

      if (created.length === 0) {
        res.status(400).json({ error: 'Danh sách đầu việc không hợp lệ.' });
        return;
      }

      state.scheduledActivities = [...created, ...existing].slice(0, 500);
      state.activityLogs = [
        {
          id: `log_meet_${Date.now().toString(36)}`,
          module: 'discuss' as const,
          recordCode,
          actorName: actor,
          summary: `Chuyển ${created.length} đầu việc từ cuộc họp "${roomName}" vào danh sách Công việc ERP`,
          createdAt: nowIso,
        },
        ...(Array.isArray(state.activityLogs) ? state.activityLogs : []),
      ].slice(0, 400);

      writeJsonFile(ERP_SUITE_STATE_FILE, state);
      res.status(201).json({ ok: true, count: created.length, created, state });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Không thể lưu đầu việc vào ERP.' });
    }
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

  registerCustomerFlowRoutes(app, {
    dataDir: ERP_DATA_DIR,
    erpSuiteStateFile: ERP_SUITE_STATE_FILE,
    roarDb,
    readJsonFile,
    writeJsonFile,
    loadHydratedErpState,
    requireMemberSession: (req, res) => {
      const s = requireMemberSession(req, res);
      if (!s) return null;
      return {
        sub: s.payload.sub,
        role: s.payload.role,
        fullName: s.payload.fullName,
        email: s.payload.email,
      };
    },
    requireManagerSession: (req, res) => {
      const s = requireManagerSession(req, res);
      if (!s) return null;
      return {
        sub: s.payload.sub,
        role: s.payload.role,
        fullName: s.payload.fullName,
        email: s.payload.email,
      };
    },
  });

  registerCustomerOpsWave3Routes(app, {
    dataDir: ERP_DATA_DIR,
    erpSuiteStateFile: ERP_SUITE_STATE_FILE,
    roarDb,
    readJsonFile,
    writeJsonFile,
    loadHydratedErpState,
    requireMemberSession: (req, res) => {
      const s = requireMemberSession(req, res);
      if (!s) return null;
      return {
        sub: s.payload.sub,
        role: s.payload.role,
        fullName: s.payload.fullName,
        email: s.payload.email,
      };
    },
    requireManagerSession: (req, res) => {
      const s = requireManagerSession(req, res);
      if (!s) return null;
      return {
        sub: s.payload.sub,
        role: s.payload.role,
        fullName: s.payload.fullName,
        email: s.payload.email,
      };
    },
  });

  if (httpServer) {
    attachMeetWebSocketServer(httpServer, {
      requireMemberSession,
      verifyAuthToken,
      verifyUpgradeRequest: (req) => {
        try {
          const cookies = parseCookies(req.headers.cookie);
          const sessionCookie = cookies[SESSION_COOKIE_NAME];
          const session = verifySessionToken(sessionCookie);
          if (!session || session.role !== 'admin') return null;
          const dbUser = roarDb
            .prepare('SELECT id, email, full_name, role, admin_role FROM users WHERE id = ?')
            .get(session.userId) as
            | { id: number; email: string; full_name?: string; role: string; admin_role?: string }
            | undefined;
          if (!dbUser || dbUser.role !== 'admin') return null;
          return {
            sub: `roar_user_${dbUser.id}`,
            role: 'manager',
            fullName: dbUser.full_name || 'ROAR Coffee Admin',
            email: dbUser.email,
          };
        } catch {
          return null;
        }
      },
    });
  }
}
