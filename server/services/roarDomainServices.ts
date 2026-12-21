/**
 * ROAR DOS 4.0 Alpha 4 — Unified Business Operations Domain Services
 *
 * Implements Functional-First, Unified, Low-Cost, Non-Destructive operations
 * directly on the existing single-file SQLite database:
 * - Canonical Order State Machine (compatible with legacy SQLite CHECK constraint)
 * - Scoped, conflict-detecting transactional Order Idempotency (owner + tenant + company + channel + hash)
 * - Unified Payment Engine (cash, cod, bank_transfer, vietqr, wallet, points, b2b_credit, mixed, partial, refund)
 * - Unified Inventory & WMS Engine (physical, reserved, available, in_transit, damaged, quarantine, returned)
 * - Standardized Coffee Units (g, kg, pack, box, carton, gift_set)
 * - Append-only Verified SKU Costing History (never infers COGS from retail price)
 * - B2B Credit Accounts & Credit Limit enforcement
 * - 19-group Coffee Business Master Data & Production/Costing summary
 * - 10-group Management Cockpit with strict financial metric separation
 */

import crypto from 'node:crypto';
import type Database from 'better-sqlite3';

export type OperatingMode = 'preview' | 'demo' | 'operating';

export type CanonicalOrderStatus =
  | 'Draft'
  | 'Pending'
  | 'Confirmed'
  | 'Reserved'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Completed'
  | 'Cancelled'
  | 'Returned'
  | 'Partially Returned'
  | 'Refunded'
  | 'Partially Refunded';

export type LegacyOrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipping'
  | 'Completed'
  | 'Cancelled'
  | 'Returned';

export type OrderSourceChannel =
  | 'web_shop'
  | 'pos'
  | 'b2b'
  | 'gift_studio'
  | 'sales_exec'
  | 'distributor'
  | 'affiliate'
  | 'erp_sales_order'
  | 'excel_import'
  | 'api';

export type UnifiedPaymentMethod =
  | 'cash'
  | 'cod'
  | 'bank_transfer'
  | 'vietqr'
  | 'wallet'
  | 'points'
  | 'b2b_credit'
  | 'mixed';

export type CoffeeUnitOfMeasure = 'g' | 'kg' | 'pack' | 'box' | 'carton' | 'gift_set';

export type QcDisposition = 'restock' | 'quarantine' | 'damaged';

export const GRANULAR_OPERATIONS_PERMISSIONS = [
  'confirm_order',
  'reserve_inventory',
  'issue_inventory',
  'record_payment',
  'approve_refund',
  'complete_order',
  'adjust_stock',
  'view_financial_reports',
  'approve_credit_limit',
  'approve_sku_cost',
  'manage_price_list',
  'approve_promotion',
] as const;

export type GranularOperationsPermission = (typeof GRANULAR_OPERATIONS_PERMISSIONS)[number];

export const ORDER_TRANSITIONS: Record<CanonicalOrderStatus, readonly CanonicalOrderStatus[]> = {
  Draft: ['Pending', 'Cancelled'],
  Pending: ['Confirmed', 'Reserved', 'Cancelled'],
  Confirmed: ['Reserved', 'Processing', 'Cancelled'],
  Reserved: ['Processing', 'Cancelled'],
  Processing: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered', 'Returned', 'Partially Returned'],
  Delivered: ['Completed', 'Returned', 'Partially Returned'],
  Completed: ['Returned', 'Partially Returned', 'Refunded', 'Partially Refunded'],
  Cancelled: ['Refunded', 'Partially Refunded'],
  Returned: ['Refunded', 'Partially Refunded'],
  'Partially Returned': ['Completed', 'Returned', 'Partially Refunded', 'Refunded'],
  'Partially Refunded': ['Refunded', 'Completed', 'Returned'],
  Refunded: [],
};

export function mapCanonicalToLegacyStatus(status: CanonicalOrderStatus): LegacyOrderStatus {
  switch (status) {
    case 'Draft':
    case 'Pending':
      return 'Pending';
    case 'Confirmed':
    case 'Reserved':
      return 'Confirmed';
    case 'Processing':
      return 'Processing';
    case 'Shipped':
    case 'Delivered':
      return 'Shipping';
    case 'Completed':
    case 'Partially Refunded':
      return 'Completed';
    case 'Cancelled':
    case 'Refunded':
      return 'Cancelled';
    case 'Returned':
    case 'Partially Returned':
      return 'Returned';
  }
}

export function normalizeLegacyToCanonical(status: string): CanonicalOrderStatus {
  switch (status) {
    case 'Draft':
    case 'Pending':
    case 'Confirmed':
    case 'Reserved':
    case 'Processing':
    case 'Shipped':
    case 'Delivered':
    case 'Completed':
    case 'Cancelled':
    case 'Returned':
    case 'Partially Returned':
    case 'Refunded':
    case 'Partially Refunded':
      return status;
    case 'Shipping':
      return 'Shipped';
    default:
      return 'Pending';
  }
}

export function canTransitionOrder(from: CanonicalOrderStatus, to: CanonicalOrderStatus): boolean {
  if (from === to) return true;
  return ORDER_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertOrderTransition(from: CanonicalOrderStatus, to: CanonicalOrderStatus): void {
  if (!canTransitionOrder(from, to)) {
    throw new Error(`Chuyển trạng thái không hợp lệ: "${from}" → "${to}".`);
  }
}

export interface OperatingModeStatus {
  mode: OperatingMode;
  deploymentPlatform: 'node_express' | 'vercel';
  labelVi: string;
  descriptionVi: string;
  isProductionEnv: boolean;
  hasStrongAuthSecret: boolean;
  demoSwitchDisabled: boolean;
  persistentStorageConfigured: boolean;
  storageVerifiedWritable: boolean;
  storageEngine: 'sqlite_single_file' | 'firestore_and_static_snapshot';
  serverlessEphemeralWarning: boolean;
  commercialTransactionsAllowed: boolean;
  deferredServicesActive: false;
  backendReachable: true;
  checkedAt: string;
}

export function getOperatingModeStatus(options?: {
  isExternalDataDir?: boolean;
  isAuthSecretConfigured?: boolean;
  storageVerifiedWritable?: boolean;
}): OperatingModeStatus {
  const isProd = process.env.NODE_ENV === 'production';
  const authSecretOk =
    typeof options?.isAuthSecretConfigured === 'boolean'
      ? options.isAuthSecretConfigured
      : String(process.env.AUTH_SECRET || '').trim().length >= 32;
  const demoSwitchDisabled =
    String(process.env.ROAR_ERP_DISABLE_DEMO_SWITCH || '').trim().toLowerCase() === 'true';
  const externalDir =
    typeof options?.isExternalDataDir === 'boolean'
      ? options.isExternalDataDir
      : Boolean(String(process.env.ROAR_DATA_DIR || '').trim());
  const isVercelServerless = Boolean(process.env.VERCEL);
  const storageWritable = Boolean(options?.storageVerifiedWritable && externalDir && !isVercelServerless);

  let mode: OperatingMode = 'preview';
  let labelVi = 'Preview Mode (Dùng thử / Phát triển)';
  let descriptionVi =
    'Ứng dụng đang chạy ở môi trường phát triển hoặc chưa xác minh đầy đủ ổ đĩa bền vững và secret sản xuất. Không dùng để ghi nhận giao dịch thật.';

  if (!demoSwitchDisabled) {
    mode = isProd ? 'demo' : 'preview';
    if (isProd) {
      labelVi = 'Demo Mode (Đang bật chuyển đổi tài khoản demo)';
      descriptionVi =
        'ROAR_ERP_DISABLE_DEMO_SWITCH chưa đặt thành true. Chỉ phục vụ trình diễn nội bộ; không dùng với dữ liệu kinh doanh thực tế.';
    }
  } else if (isProd && authSecretOk && storageWritable) {
    mode = 'operating';
    labelVi = 'Operating Mode (Vận hành thực tế)';
    descriptionVi =
      'Đã xác minh AUTH_SECRET mạnh, khóa demo switch và lưu trữ SQLite bền vững có quyền ghi.';
  } else if (isProd) {
    mode = 'preview';
    labelVi = 'Preview Mode (Chưa xác minh đủ lưu trữ bền vững)';
    descriptionVi =
      'Chưa đủ bằng chứng lưu trữ bền vững có quyền ghi hoặc chạy trên serverless filesystem tạm. Giao dịch thật cần được khóa.';
  }

  return {
    mode,
    deploymentPlatform: isVercelServerless ? 'vercel' : 'node_express',
    labelVi,
    descriptionVi,
    isProductionEnv: isProd,
    hasStrongAuthSecret: authSecretOk,
    demoSwitchDisabled,
    persistentStorageConfigured: externalDir && !isVercelServerless,
    storageVerifiedWritable: storageWritable,
    storageEngine: isVercelServerless ? 'firestore_and_static_snapshot' : 'sqlite_single_file',
    serverlessEphemeralWarning: isVercelServerless || (!storageWritable && isProd),
    commercialTransactionsAllowed: mode === 'operating' && storageWritable && !isVercelServerless,
    deferredServicesActive: false,
    backendReachable: true,
    checkedAt: new Date().toISOString(),
  };
}

export class ConflictError extends Error {
  readonly statusCode = 409;
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export class ForbiddenScopeError extends Error {
  readonly statusCode = 403;
  constructor(message: string) {
    super(message);
    this.name = 'ForbiddenScopeError';
  }
}

/**
 * Ensures all Alpha 3 Stable & Alpha 4 Unified non-destructive tables exist.
 * Never drops, truncates, or modifies existing product prices, recipes, stock, or COGS.
 */
export function ensureAlpha3StableTables(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS roar_domain_outbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id TEXT NOT NULL UNIQUE,
      event_type TEXT NOT NULL,
      aggregate_type TEXT NOT NULL,
      aggregate_id TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'processed', 'failed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_roar_outbox_status ON roar_domain_outbox(status, created_at);

    CREATE TABLE IF NOT EXISTS roar_order_idempotency (
      idempotency_key TEXT PRIMARY KEY,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      total_vnd INTEGER NOT NULL,
      owner_scope TEXT NOT NULL DEFAULT '',
      tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
      company_id TEXT NOT NULL DEFAULT 'roar-hq',
      channel TEXT NOT NULL DEFAULT 'web_shop',
      request_hash TEXT NOT NULL DEFAULT '',
      response_json TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roar_order_lifecycle (
      order_number TEXT PRIMARY KEY,
      canonical_status TEXT NOT NULL DEFAULT 'Pending',
      source_channel TEXT NOT NULL DEFAULT 'web_shop',
      tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
      company_id TEXT NOT NULL DEFAULT 'roar-hq',
      branch_id TEXT NOT NULL DEFAULT 'branch-hq',
      warehouse_id TEXT NOT NULL DEFAULT 'wh-main',
      payment_policy TEXT NOT NULL DEFAULT 'prepaid' CHECK(payment_policy IN ('prepaid', 'cod', 'b2b_credit')),
      b2b_credit_account_id INTEGER,
      returned_qty_total INTEGER NOT NULL DEFAULT 0,
      ordered_qty_total INTEGER NOT NULL DEFAULT 0,
      refunded_vnd_total INTEGER NOT NULL DEFAULT 0,
      overpayment_vnd INTEGER NOT NULL DEFAULT 0,
      version INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roar_order_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL,
      from_status TEXT NOT NULL,
      to_status TEXT NOT NULL,
      action TEXT NOT NULL,
      actor_email TEXT NOT NULL DEFAULT 'system',
      reason TEXT NOT NULL DEFAULT '',
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_roar_order_events_num ON roar_order_events(order_number, created_at);

    CREATE TABLE IF NOT EXISTS roar_inventory_reservations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reservation_key TEXT NOT NULL UNIQUE,
      order_number TEXT NOT NULL,
      product_id INTEGER NOT NULL REFERENCES products(id),
      sku TEXT NOT NULL,
      warehouse_id TEXT NOT NULL DEFAULT 'wh-main',
      branch_id TEXT NOT NULL DEFAULT 'branch-hq',
      unit_of_measure TEXT NOT NULL DEFAULT 'pack',
      quantity INTEGER NOT NULL CHECK(quantity > 0),
      status TEXT NOT NULL DEFAULT 'reserved' CHECK(status IN ('reserved', 'issued', 'released')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_roar_res_order ON roar_inventory_reservations(order_number, status);
    CREATE INDEX IF NOT EXISTS idx_roar_res_prod ON roar_inventory_reservations(product_id, status);

    CREATE TABLE IF NOT EXISTS roar_inventory_positions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id),
      sku TEXT NOT NULL,
      warehouse_id TEXT NOT NULL DEFAULT 'wh-main',
      branch_id TEXT NOT NULL DEFAULT 'branch-hq',
      unit_of_measure TEXT NOT NULL DEFAULT 'pack',
      in_transit_qty INTEGER NOT NULL DEFAULT 0 CHECK(in_transit_qty >= 0),
      damaged_qty INTEGER NOT NULL DEFAULT 0 CHECK(damaged_qty >= 0),
      quarantine_qty INTEGER NOT NULL DEFAULT 0 CHECK(quarantine_qty >= 0),
      returned_qty INTEGER NOT NULL DEFAULT 0 CHECK(returned_qty >= 0),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(product_id, warehouse_id, unit_of_measure)
    );

    CREATE TABLE IF NOT EXISTS roar_inventory_adjustments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id),
      sku TEXT NOT NULL,
      warehouse_id TEXT NOT NULL DEFAULT 'wh-main',
      branch_id TEXT NOT NULL DEFAULT 'branch-hq',
      bucket TEXT NOT NULL CHECK(bucket IN ('physical', 'in_transit', 'damaged', 'quarantine', 'returned')),
      delta INTEGER NOT NULL,
      unit_of_measure TEXT NOT NULL DEFAULT 'pack',
      voucher_ref TEXT NOT NULL,
      reason TEXT NOT NULL DEFAULT '',
      actor_email TEXT NOT NULL DEFAULT 'system',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roar_payment_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      idempotency_key TEXT NOT NULL UNIQUE,
      order_number TEXT NOT NULL,
      amount_vnd INTEGER NOT NULL CHECK(amount_vnd > 0),
      currency TEXT NOT NULL DEFAULT 'VND',
      method TEXT NOT NULL,
      direction TEXT NOT NULL DEFAULT 'capture' CHECK(direction IN ('capture', 'refund')),
      reference_code TEXT NOT NULL DEFAULT '',
      confirmed_by TEXT NOT NULL DEFAULT '',
      actor_email TEXT NOT NULL DEFAULT 'system',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_roar_pay_order ON roar_payment_ledger(order_number);

    CREATE TABLE IF NOT EXISTS roar_loyalty_order_guards (
      guard_key TEXT PRIMARY KEY,
      order_number TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      action TEXT NOT NULL CHECK(action IN ('earn', 'reverse')),
      points INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roar_sku_cost_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id),
      sku TEXT NOT NULL,
      unit_cost_vnd INTEGER NOT NULL CHECK(unit_cost_vnd >= 0),
      raw_material_cost_vnd INTEGER NOT NULL DEFAULT 0,
      packaging_cost_vnd INTEGER NOT NULL DEFAULT 0,
      labor_cost_vnd INTEGER NOT NULL DEFAULT 0,
      overhead_cost_vnd INTEGER NOT NULL DEFAULT 0,
      roast_loss_pct REAL NOT NULL DEFAULT 0,
      batch_code TEXT NOT NULL DEFAULT '',
      effective_from TEXT NOT NULL DEFAULT (datetime('now')),
      evidence_note TEXT NOT NULL,
      actor_email TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_roar_cost_sku ON roar_sku_cost_history(sku, id);

    CREATE TABLE IF NOT EXISTS roar_b2b_credit_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_user_id INTEGER,
      company_name TEXT NOT NULL,
      tax_id TEXT NOT NULL DEFAULT '',
      tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
      company_id TEXT NOT NULL DEFAULT 'roar-hq',
      credit_limit_vnd INTEGER NOT NULL CHECK(credit_limit_vnd >= 0),
      used_credit_vnd INTEGER NOT NULL DEFAULT 0 CHECK(used_credit_vnd >= 0),
      payment_terms_days INTEGER NOT NULL DEFAULT 30,
      status TEXT NOT NULL DEFAULT 'approved' CHECK(status IN ('pending', 'approved', 'suspended')),
      approved_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roar_operating_expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      amount_vnd INTEGER NOT NULL CHECK(amount_vnd >= 0),
      branch_id TEXT NOT NULL DEFAULT 'branch-hq',
      period_month TEXT NOT NULL,
      voucher_ref TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      actor_email TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roar_price_lists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      channel TEXT NOT NULL DEFAULT 'all',
      customer_group TEXT NOT NULL DEFAULT 'customer',
      tenant_id TEXT NOT NULL DEFAULT 'roar_default',
      company_id TEXT NOT NULL DEFAULT 'roar-hq',
      currency TEXT NOT NULL DEFAULT 'VND',
      status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'approved', 'archived')),
      effective_from TEXT NOT NULL DEFAULT '',
      effective_to TEXT NOT NULL DEFAULT '',
      version INTEGER NOT NULL DEFAULT 1,
      approved_by TEXT NOT NULL DEFAULT '',
      approved_at TEXT NOT NULL DEFAULT '',
      created_by TEXT NOT NULL DEFAULT 'system',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roar_price_list_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      price_list_id INTEGER NOT NULL REFERENCES roar_price_lists(id),
      sku TEXT NOT NULL,
      min_qty INTEGER NOT NULL DEFAULT 1 CHECK(min_qty >= 1),
      max_qty INTEGER,
      unit_price_vnd INTEGER CHECK(unit_price_vnd IS NULL OR unit_price_vnd >= 0),
      discount_pct REAL NOT NULL DEFAULT 0 CHECK(discount_pct >= 0 AND discount_pct <= 100),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_roar_pli_lookup ON roar_price_list_items(price_list_id, sku, min_qty);

    CREATE TABLE IF NOT EXISTS roar_trade_policies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      customer_group TEXT NOT NULL,
      channel TEXT NOT NULL DEFAULT 'all',
      tenant_id TEXT NOT NULL DEFAULT 'roar_default',
      company_id TEXT NOT NULL DEFAULT 'roar-hq',
      discount_pct REAL NOT NULL DEFAULT 0 CHECK(discount_pct >= 0 AND discount_pct <= 100),
      status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'approved', 'suspended')),
      effective_from TEXT NOT NULL DEFAULT '',
      effective_to TEXT NOT NULL DEFAULT '',
      approved_by TEXT NOT NULL DEFAULT '',
      approved_at TEXT NOT NULL DEFAULT '',
      created_by TEXT NOT NULL DEFAULT 'system',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roar_credit_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      credit_note_number TEXT NOT NULL UNIQUE,
      b2b_credit_account_id INTEGER NOT NULL REFERENCES roar_b2b_credit_accounts(id),
      order_number TEXT NOT NULL DEFAULT '',
      amount_vnd INTEGER NOT NULL CHECK(amount_vnd > 0),
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'issued' CHECK(status IN ('issued', 'applied', 'voided')),
      tenant_id TEXT NOT NULL DEFAULT 'roar_default',
      company_id TEXT NOT NULL DEFAULT 'roar-hq',
      actor_email TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roar_aop_targets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      period_month TEXT NOT NULL,
      branch_id TEXT NOT NULL DEFAULT 'branch-hq',
      channel TEXT NOT NULL DEFAULT 'all',
      revenue_target_vnd INTEGER NOT NULL CHECK(revenue_target_vnd >= 0),
      gross_margin_target_pct REAL,
      opex_budget_vnd INTEGER NOT NULL DEFAULT 0 CHECK(opex_budget_vnd >= 0),
      actor_email TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(period_month, branch_id, channel)
    );
  `);

  // Non-destructive column upgrades for pre-existing Alpha 3 Stable / Alpha 4 tables
  const ensureColumn = (table: string, col: string, defSql: string) => {
    const cols = db.prepare(`PRAGMA table_info("${table}")`).all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === col)) {
      db.exec(`ALTER TABLE "${table}" ADD COLUMN ${col} ${defSql}`);
    }
  };
  ensureColumn('roar_order_idempotency', 'owner_scope', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('roar_order_idempotency', 'tenant_id', "TEXT NOT NULL DEFAULT 'roar_default'");
  ensureColumn('roar_order_idempotency', 'company_id', "TEXT NOT NULL DEFAULT 'roar-hq'");
  ensureColumn('roar_order_idempotency', 'channel', "TEXT NOT NULL DEFAULT 'web_shop'");
  ensureColumn('roar_order_idempotency', 'request_hash', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('roar_order_idempotency', 'response_json', "TEXT NOT NULL DEFAULT ''");

  ensureColumn('roar_inventory_reservations', 'warehouse_id', "TEXT NOT NULL DEFAULT 'wh-main'");
  ensureColumn('roar_inventory_reservations', 'branch_id', "TEXT NOT NULL DEFAULT 'branch-hq'");
  ensureColumn('roar_inventory_reservations', 'unit_of_measure', "TEXT NOT NULL DEFAULT 'pack'");

  ensureColumn('roar_payment_ledger', 'currency', "TEXT NOT NULL DEFAULT 'VND'");
  ensureColumn('roar_payment_ledger', 'confirmed_by', "TEXT NOT NULL DEFAULT ''");

  ensureColumn('roar_b2b_credit_accounts', 'credit_hold', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('roar_b2b_credit_accounts', 'credit_hold_reason', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('roar_b2b_credit_accounts', 'updated_by', "TEXT NOT NULL DEFAULT ''");

  ensureColumn('roar_order_lifecycle', 'due_date', "TEXT NOT NULL DEFAULT ''");
}

function tableExists(db: Database.Database, name: string): boolean {
  const row = db
    .prepare("SELECT 1 AS ok FROM sqlite_master WHERE type='table' AND name = ?")
    .get(name) as { ok?: number } | undefined;
  return row?.ok === 1;
}

function safeCount(db: Database.Database, table: string): number {
  if (!tableExists(db, table)) return 0;
  try {
    const row = db.prepare(`SELECT COUNT(*) AS c FROM "${table}"`).get() as { c?: number };
    return Number(row?.c || 0);
  } catch {
    return 0;
  }
}

export function computeCanonicalRequestHash(payload: unknown): string {
  const normalize = (val: unknown): unknown => {
    if (Array.isArray(val)) return val.map(normalize);
    if (val && typeof val === 'object') {
      const rec = val as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(rec).sort()) {
        if (rec[k] !== undefined) out[k] = normalize(rec[k]);
      }
      return out;
    }
    return val;
  };
  return crypto.createHash('sha256').update(JSON.stringify(normalize(payload))).digest('hex');
}

export function emitDomainOutboxEvent(
  db: Database.Database,
  params: {
    eventType: string;
    aggregateType: string;
    aggregateId: string;
    payload: Record<string, unknown>;
    eventId?: string;
  }
): { eventId: string; duplicate: boolean } {
  const eventId = params.eventId || `evt_${crypto.randomUUID()}`;
  const info = db
    .prepare(
      `INSERT OR IGNORE INTO roar_domain_outbox (event_id, event_type, aggregate_type, aggregate_id, payload_json)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(eventId, params.eventType, params.aggregateType, params.aggregateId, JSON.stringify(params.payload || {}));
  return { eventId, duplicate: info.changes === 0 };
}

function recordOrderEvent(
  db: Database.Database,
  orderNumber: string,
  fromStatus: string,
  toStatus: string,
  action: string,
  actorEmail: string,
  reason = '',
  metadata: Record<string, unknown> = {}
) {
  db.prepare(
    `INSERT INTO roar_order_events (order_number, from_status, to_status, action, actor_email, reason, metadata_json)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(orderNumber, fromStatus, toStatus, action, actorEmail, reason, JSON.stringify(metadata));
}

export function getOrCreateOrderLifecycle(
  db: Database.Database,
  orderNumber: string
): {
  orderNumber: string;
  canonicalStatus: CanonicalOrderStatus;
  sourceChannel: string;
  tenantId: string;
  companyId: string;
  branchId: string;
  warehouseId: string;
  paymentPolicy: 'prepaid' | 'cod' | 'b2b_credit';
  b2bCreditAccountId: number | null;
  returnedQtyTotal: number;
  orderedQtyTotal: number;
  refundedVndTotal: number;
  overpaymentVnd: number;
  version: number;
} {
  ensureAlpha3StableTables(db);
  const existing = db.prepare('SELECT * FROM roar_order_lifecycle WHERE order_number = ?').get(orderNumber) as
    | Record<string, unknown>
    | undefined;
  if (existing) {
    return {
      orderNumber: String(existing.order_number),
      canonicalStatus: normalizeLegacyToCanonical(String(existing.canonical_status)),
      sourceChannel: String(existing.source_channel),
      tenantId: String(existing.tenant_id),
      companyId: String(existing.company_id),
      branchId: String(existing.branch_id),
      warehouseId: String(existing.warehouse_id),
      paymentPolicy: String(existing.payment_policy) as 'prepaid' | 'cod' | 'b2b_credit',
      b2bCreditAccountId: existing.b2b_credit_account_id ? Number(existing.b2b_credit_account_id) : null,
      returnedQtyTotal: Number(existing.returned_qty_total || 0),
      orderedQtyTotal: Number(existing.ordered_qty_total || 0),
      refundedVndTotal: Number(existing.refunded_vnd_total || 0),
      overpaymentVnd: Number(existing.overpayment_vnd || 0),
      version: Number(existing.version || 1),
    };
  }
  const order = db.prepare('SELECT id, order_status, payment_method FROM orders WHERE order_number = ?').get(orderNumber) as
    | { id: number; order_status: string; payment_method: string }
    | undefined;
  if (!order) throw new Error('Không tìm thấy đơn hàng.');
  const qtyRow = db
    .prepare('SELECT COALESCE(SUM(quantity), 0) AS q FROM order_items WHERE order_id = ?')
    .get(order.id) as { q?: number };
  const canonical = normalizeLegacyToCanonical(order.order_status);
  const policy =
    order.payment_method === 'cod' ? 'cod' : order.payment_method === 'b2b_credit' ? 'b2b_credit' : 'prepaid';
  db.prepare(
    `INSERT OR IGNORE INTO roar_order_lifecycle (order_number, canonical_status, payment_policy, ordered_qty_total)
     VALUES (?, ?, ?, ?)`
  ).run(orderNumber, canonical, policy, Number(qtyRow?.q || 0));
  return {
    orderNumber,
    canonicalStatus: canonical,
    sourceChannel: 'web_shop',
    tenantId: 'roar-vn',
    companyId: 'roar-hq',
    branchId: 'branch-hq',
    warehouseId: 'wh-main',
    paymentPolicy: policy,
    b2bCreditAccountId: null,
    returnedQtyTotal: 0,
    orderedQtyTotal: Number(qtyRow?.q || 0),
    refundedVndTotal: 0,
    overpaymentVnd: 0,
    version: 1,
  };
}

export function getLatestVerifiedUnitCostVnd(db: Database.Database, sku: string): number | null {
  ensureAlpha3StableTables(db);
  const row = db
    .prepare('SELECT unit_cost_vnd FROM roar_sku_cost_history WHERE sku = ? ORDER BY id DESC LIMIT 1')
    .get(sku) as { unit_cost_vnd?: number } | undefined;
  return typeof row?.unit_cost_vnd === 'number' ? row.unit_cost_vnd : null;
}

export function recordVerifiedSkuCost(
  db: Database.Database,
  input: {
    sku: string;
    rawMaterialCostVnd?: number;
    packagingCostVnd?: number;
    laborCostVnd?: number;
    overheadCostVnd?: number;
    unitCostVnd?: number;
    roastLossPct?: number;
    batchCode?: string;
    evidenceNote: string;
    actorEmail: string;
  }
) {
  ensureAlpha3StableTables(db);
  const prod = db.prepare('SELECT id, sku FROM products WHERE sku = ?').get(input.sku) as
    | { id: number; sku: string }
    | undefined;
  if (!prod) throw new Error(`Không tìm thấy SKU "${input.sku}".`);
  const evidence = String(input.evidenceNote || '').trim();
  if (!evidence) {
    throw new Error('Bắt buộc ghi rõ nguồn chứng từ/ghi chú xác minh giá vốn.');
  }
  const raw = Math.max(0, Math.round(Number(input.rawMaterialCostVnd || 0)));
  const pkg = Math.max(0, Math.round(Number(input.packagingCostVnd || 0)));
  const labor = Math.max(0, Math.round(Number(input.laborCostVnd || 0)));
  const overhead = Math.max(0, Math.round(Number(input.overheadCostVnd || 0)));
  const unitCost =
    input.unitCostVnd !== undefined && input.unitCostVnd !== null
      ? Math.round(Number(input.unitCostVnd))
      : raw + pkg + labor + overhead;
  if (!Number.isFinite(unitCost) || unitCost < 0) {
    throw new Error('Giá vốn SKU không hợp lệ.');
  }
  const info = db
    .prepare(
      `INSERT INTO roar_sku_cost_history (
        product_id, sku, unit_cost_vnd, raw_material_cost_vnd, packaging_cost_vnd,
        labor_cost_vnd, overhead_cost_vnd, roast_loss_pct, batch_code, evidence_note, actor_email
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      prod.id,
      prod.sku,
      unitCost,
      raw,
      pkg,
      labor,
      overhead,
      Math.max(0, Number(input.roastLossPct || 0)),
      String(input.batchCode || ''),
      evidence,
      input.actorEmail
    );
  return {
    id: Number(info.lastInsertRowid),
    sku: prod.sku,
    unitCostVnd: unitCost,
    batchCode: String(input.batchCode || ''),
    evidenceNote: evidence,
  };
}

export function getMasterDataSummary(db: Database.Database): {
  totalGroups: number;
  groups: Array<{
    group: string;
    primaryTable: string;
    recordCount: number;
    ownerModule: string;
    notes: string;
  }>;
  generatedAt: string;
} {
  ensureAlpha3StableTables(db);
  const spec = [
    { group: 'Hạt cà phê nhân xanh', primaryTable: 'products', ownerModule: 'Coffee Master Data', notes: 'Lọc theo category=green_bean (27 SKU cấu hình)' },
    { group: 'Arabica, Robusta, Culi', primaryTable: 'products', ownerModule: 'Coffee Master Data', notes: 'Phân loại qua products.coffee_type' },
    { group: 'Vùng trồng & nhà cung cấp', primaryTable: 'suppliers', ownerModule: 'Procurement / Origin', notes: 'suppliers + products.origin_region' },
    { group: 'Kích thước sàng S14/S16/S18', primaryTable: 'products', ownerModule: 'Quality / Grading', notes: 'products.screen_size & grading_spec' },
    { group: 'Phương pháp sơ chế', primaryTable: 'products', ownerModule: 'Coffee Master Data', notes: 'Natural / Honey / Washed / CBU qua processing_method' },
    { group: 'Roast Profile', primaryTable: 'roast_batches', ownerModule: 'Production / Roastery', notes: 'roast_batches + products.roast_profile_vi' },
    { group: 'Blend Formula', primaryTable: 'roar_cafe_menu_recipes', ownerModule: 'Production / R&D', notes: 'Công thức phối trộn & định lượng không tự ghi đè' },
    { group: 'Raw Material', primaryTable: 'roar_cafe_materials', ownerModule: 'WMS / Production', notes: 'Nguyên vật liệu đầu vào' },
    { group: 'Packaging Material', primaryTable: 'roar_cafe_materials', ownerModule: 'WMS / Production', notes: 'Bao bì & nhãn mác đóng gói' },
    { group: 'BOM', primaryTable: 'roar_cafe_menu_recipes', ownerModule: 'Production', notes: 'Định mức nguyên liệu trên thành phẩm' },
    { group: 'Production Batch', primaryTable: 'erp_roast_batches', ownerModule: 'Production / Roastery', notes: 'Theo dõi mẻ rang & hao hụt thực tế' },
    { group: 'Finished Goods', primaryTable: 'products', ownerModule: 'Catalog / WMS', notes: 'Rang xay, hạt rang, phin giấy, hòa tan, quà tặng' },
    { group: 'Product Variant', primaryTable: 'products', ownerModule: 'Catalog', notes: 'variants_json theo SKU cha' },
    { group: 'Shelf Life & Lot/Batch', primaryTable: 'fefo_warehouse_lots', ownerModule: 'WMS / FEFO', notes: 'Hạn sử dụng & mã lô nhập/xuất' },
    { group: 'Quality Inspection (QC)', primaryTable: 'roast_qc_sheets', ownerModule: 'QA / QC', notes: 'Biên bản kiểm định mẻ rang & hoàn hàng' },
    { group: 'Warehouse', primaryTable: 'roar_inventory_positions', ownerModule: 'WMS', notes: 'physical / reserved / available / in_transit / damaged / quarantine / returned' },
    { group: 'Price List', primaryTable: 'products', ownerModule: 'Unified Pricing Engine', notes: 'price_vnd + pricing_tiers_json — không tự ghi đè giá' },
    { group: 'Customer & Sales Channel', primaryTable: 'users', ownerModule: 'CRM / Omnichannel', notes: 'users + socialflow_channels + roar_b2b_credit_accounts' },
    { group: 'Costing (COGS Verified)', primaryTable: 'roar_sku_cost_history', ownerModule: 'Finance / Costing', notes: 'Lịch sử giá vốn xác minh append-only — không suy diễn %' },
  ];
  const groups = spec.map((s) => ({ ...s, recordCount: safeCount(db, s.primaryTable) }));
  return { totalGroups: groups.length, groups, generatedAt: new Date().toISOString() };
}

export interface ConsistencyReport {
  ok: boolean;
  negativeInventoryProducts: number;
  missingPriceActiveProducts: number;
  duplicateSkuCount: number;
  orphanOrderItems: number;
  verifiedCogsSkuCount: number;
  activeProductCount: number;
  cogsCoverageNote: string;
  negativeWalletUsers: number;
  negativeLoyaltyUsers: number;
  unbalancedOrdersPaidWithoutLedger: number;
  checkedAt: string;
}

export function getMasterDataConsistency(db: Database.Database): ConsistencyReport {
  ensureAlpha3StableTables(db);
  const negativeInventoryProducts = Number(
    (db.prepare('SELECT COUNT(*) AS c FROM products WHERE inventory < 0').get() as { c?: number })?.c || 0
  );
  const missingPriceActiveProducts = Number(
    (
      db
        .prepare("SELECT COUNT(*) AS c FROM products WHERE status = 'active' AND (price_vnd IS NULL OR price_vnd <= 0)")
        .get() as { c?: number }
    )?.c || 0
  );
  const duplicateSkuCount = Number(
    (
      db
        .prepare('SELECT COUNT(*) AS c FROM (SELECT sku FROM products GROUP BY sku HAVING COUNT(*) > 1)')
        .get() as { c?: number }
    )?.c || 0
  );
  const orphanOrderItems = Number(
    (
      db
        .prepare('SELECT COUNT(*) AS c FROM order_items oi LEFT JOIN orders o ON o.id = oi.order_id WHERE o.id IS NULL')
        .get() as { c?: number }
    )?.c || 0
  );
  const activeProductCount = Number(
    (db.prepare("SELECT COUNT(*) AS c FROM products WHERE status = 'active'").get() as { c?: number })?.c || 0
  );
  const verifiedCogsSkuCount = Number(
    (db.prepare('SELECT COUNT(DISTINCT sku) AS c FROM roar_sku_cost_history').get() as { c?: number })?.c || 0
  );
  const negativeWalletUsers = Number(
    (db.prepare('SELECT COUNT(*) AS c FROM users WHERE wallet_balance_vnd < 0').get() as { c?: number })?.c || 0
  );
  const negativeLoyaltyUsers = Number(
    (
      db
        .prepare('SELECT COUNT(*) AS c FROM (SELECT user_id, SUM(points) AS bal FROM points_ledger GROUP BY user_id HAVING bal < 0)')
        .get() as { c?: number }
    )?.c || 0
  );
  const unbalancedOrdersPaidWithoutLedger = Number(
    (
      db
        .prepare(
          "SELECT COUNT(*) AS c FROM orders o WHERE o.payment_status = 'paid' AND NOT EXISTS (SELECT 1 FROM roar_payment_ledger p WHERE p.order_number = o.order_number AND p.direction = 'capture')"
        )
        .get() as { c?: number }
    )?.c || 0
  );

  const ok =
    negativeInventoryProducts === 0 &&
    duplicateSkuCount === 0 &&
    orphanOrderItems === 0 &&
    negativeWalletUsers === 0 &&
    negativeLoyaltyUsers === 0;

  return {
    ok,
    negativeInventoryProducts,
    missingPriceActiveProducts,
    duplicateSkuCount,
    orphanOrderItems,
    verifiedCogsSkuCount,
    activeProductCount,
    cogsCoverageNote:
      verifiedCogsSkuCount === 0
        ? 'Chưa có dữ liệu giá vốn xác minh (0 SKU). Hệ thống không tự suy diễn giá vốn hay lợi nhuận.'
        : `Đã xác minh giá vốn cho ${verifiedCogsSkuCount}/${activeProductCount} SKU đang hoạt động.`,
    negativeWalletUsers,
    negativeLoyaltyUsers,
    unbalancedOrdersPaidWithoutLedger,
    checkedAt: new Date().toISOString(),
  };
}

export function getReservedQuantityForProduct(db: Database.Database, productId: number): number {
  const row = db
    .prepare(
      "SELECT COALESCE(SUM(quantity), 0) AS q FROM roar_inventory_reservations WHERE product_id = ? AND status = 'reserved'"
    )
    .get(productId) as { q?: number } | undefined;
  return Number(row?.q || 0);
}

/**
 * Unified Pricing Service shared across Shop, Checkout, POS, B2B, and ERP.
 * Aggregates duplicate SKUs, enforces sellable status, channel tier discounts, vouchers, and shipping policy.
 * Never leaks COGS in public quotes.
 */
export function calculateAuthoritativeOrderQuote(
  db: Database.Database,
  input: {
    items: Array<{ sku?: string; productId?: number; quantity: number; variantLabel?: string; unit?: CoffeeUnitOfMeasure }>;
    voucherCode?: string;
    channel?: OrderSourceChannel;
    customerRole?: 'customer' | 'b2b_partner' | 'distributor' | 'horeca';
    tenantId?: string;
    companyId?: string;
    freeShippingThresholdVnd?: number;
    defaultShippingFeeVnd?: number;
  }
): {
  currency: 'VND';
  channel: OrderSourceChannel;
  items: Array<{
    productId: number;
    sku: string;
    nameVi: string;
    nameEn: string;
    variantLabel: string;
    unit: CoffeeUnitOfMeasure;
    unitPriceVnd: number;
    baseUnitPriceVnd: number;
    quantity: number;
    lineTotalVnd: number;
    priceSource: string;
    physicalStock: number;
    reservedStock: number;
    availableStock: number;
  }>;
  subtotalVnd: number;
  channelDiscountVnd: number;
  voucherDiscountVnd: number;
  discountVnd: number;
  shippingFeeVnd: number;
  totalVnd: number;
  appliedVoucher: string | null;
  appliedPolicyCode: string | null;
  appliedPriceListCode: string | null;
  pricingSource: 'base_catalog' | 'approved_price_list' | 'approved_trade_policy' | 'approved_price_list_and_policy';
  cogsStatus: 'unknown_not_inferred';
} {
  ensureAlpha3StableTables(db);
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new Error('Giỏ hàng phải có ít nhất 1 sản phẩm.');
  }

  const channel: OrderSourceChannel = input.channel || 'web_shop';
  const aggregated = new Map<string, { productId?: number; sku?: string; variantLabel: string; unit: CoffeeUnitOfMeasure; quantity: number }>();

  for (const raw of input.items) {
    const qty = Math.floor(Number(raw.quantity));
    if (!Number.isFinite(qty) || qty <= 0 || qty > 10000) {
      throw new Error('Số lượng sản phẩm không hợp lệ.');
    }
    const key = `${raw.productId || ''}|${String(raw.sku || '').trim()}|${String(raw.variantLabel || '').trim()}|${raw.unit || 'pack'}`;
    const prev = aggregated.get(key);
    if (prev) {
      prev.quantity += qty;
    } else {
      aggregated.set(key, {
        productId: raw.productId ? Number(raw.productId) : undefined,
        sku: raw.sku ? String(raw.sku).trim() : undefined,
        variantLabel: String(raw.variantLabel || 'Standard').trim() || 'Standard',
        unit: (raw.unit || 'pack') as CoffeeUnitOfMeasure,
        quantity: qty,
      });
    }
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const tenantId = String(input.tenantId || 'roar_default').trim();
  const companyId = String(input.companyId || 'roar-hq').trim();
  const customerGroup = input.customerRole || 'customer';

  // Lookup active, approved, date-valid Price List (never uses hardcoded discount percentages!)
  const approvedPriceList = db
    .prepare(
      `SELECT id, code FROM roar_price_lists
       WHERE status = 'approved'
         AND tenant_id = ? AND company_id = ?
         AND (channel = ? OR channel = 'all')
         AND (customer_group = ? OR customer_group = 'all')
         AND (effective_from = '' OR effective_from <= ?)
         AND (effective_to = '' OR effective_to >= ?)
       ORDER BY
         CASE WHEN channel = ? THEN 0 ELSE 1 END,
         CASE WHEN customer_group = ? THEN 0 ELSE 1 END,
         version DESC, id DESC
       LIMIT 1`
    )
    .get(tenantId, companyId, channel, customerGroup, todayIso, todayIso, channel, customerGroup) as
    | { id: number; code: string }
    | undefined;

  const items: Array<{
    productId: number;
    sku: string;
    nameVi: string;
    nameEn: string;
    variantLabel: string;
    unit: CoffeeUnitOfMeasure;
    unitPriceVnd: number;
    baseUnitPriceVnd: number;
    quantity: number;
    lineTotalVnd: number;
    priceSource: string;
    physicalStock: number;
    reservedStock: number;
    availableStock: number;
  }> = [];

  let subtotalVnd = 0;
  let usedApprovedPriceList = false;
  for (const agg of aggregated.values()) {
    const product = (
      agg.productId
        ? db.prepare('SELECT id, sku, name_vi, name_en, price_vnd, inventory, status FROM products WHERE id = ?').get(agg.productId)
        : agg.sku
          ? db.prepare('SELECT id, sku, name_vi, name_en, price_vnd, inventory, status FROM products WHERE sku = ?').get(agg.sku)
          : null
    ) as
      | { id: number; sku: string; name_vi: string; name_en: string; price_vnd: number; inventory: number; status: string }
      | undefined;

    if (!product) {
      throw new Error(`Không tìm thấy sản phẩm (${agg.sku || agg.productId}).`);
    }
    if (product.status === 'draft' || product.status === 'out_of_stock') {
      throw new Error(`Sản phẩm ${product.sku} hiện không mở bán (${product.status}).`);
    }
    const baseUnitPriceVnd = Number(product.price_vnd || 0);
    if (!Number.isFinite(baseUnitPriceVnd) || baseUnitPriceVnd < 0) {
      throw new Error(`Sản phẩm ${product.sku} chưa có giá bán hợp lệ.`);
    }

    let unitPriceVnd = baseUnitPriceVnd;
    let priceSource = 'base_catalog';
    if (approvedPriceList) {
      const tier = db
        .prepare(
          `SELECT unit_price_vnd, discount_pct FROM roar_price_list_items
           WHERE price_list_id = ? AND sku = ? AND min_qty <= ?
             AND (max_qty IS NULL OR max_qty >= ?)
           ORDER BY min_qty DESC, id DESC LIMIT 1`
        )
        .get(approvedPriceList.id, product.sku, agg.quantity, agg.quantity) as
        | { unit_price_vnd: number | null; discount_pct: number }
        | undefined;
      if (tier) {
        if (typeof tier.unit_price_vnd === 'number' && Number.isFinite(tier.unit_price_vnd)) {
          unitPriceVnd = Math.round(tier.unit_price_vnd);
        } else if (Number(tier.discount_pct || 0) > 0) {
          unitPriceVnd = Math.round(baseUnitPriceVnd * (1 - Number(tier.discount_pct) / 100));
        }
        priceSource = `price_list:${approvedPriceList.code}`;
        usedApprovedPriceList = true;
      }
    }

    const physicalStock = Number(product.inventory || 0);
    const reservedStock = getReservedQuantityForProduct(db, product.id);
    const availableStock = Math.max(0, physicalStock - reservedStock);
    const lineTotalVnd = unitPriceVnd * agg.quantity;
    subtotalVnd += lineTotalVnd;
    items.push({
      productId: product.id,
      sku: product.sku,
      nameVi: product.name_vi,
      nameEn: product.name_en,
      variantLabel: agg.variantLabel,
      unit: agg.unit,
      unitPriceVnd,
      baseUnitPriceVnd,
      quantity: agg.quantity,
      lineTotalVnd,
      priceSource,
      physicalStock,
      reservedStock,
      availableStock,
    });
  }

  // Approved, versioned Trade Policy discount ONLY (zero hardcoded 10%/5%/7% discounts!)
  const approvedPolicy = db
    .prepare(
      `SELECT code, discount_pct FROM roar_trade_policies
       WHERE status = 'approved'
         AND tenant_id = ? AND company_id = ?
         AND (customer_group = ? OR customer_group = 'all')
         AND (channel = ? OR channel = 'all')
         AND (effective_from = '' OR effective_from <= ?)
         AND (effective_to = '' OR effective_to >= ?)
       ORDER BY
         CASE WHEN channel = ? THEN 0 ELSE 1 END,
         CASE WHEN customer_group = ? THEN 0 ELSE 1 END,
         id DESC
       LIMIT 1`
    )
    .get(tenantId, companyId, customerGroup, channel, todayIso, todayIso, channel, customerGroup) as
    | { code: string; discount_pct: number }
    | undefined;

  const channelDiscountRate = approvedPolicy ? Math.min(1, Math.max(0, Number(approvedPolicy.discount_pct || 0) / 100)) : 0;
  const channelDiscountVnd = Math.round(subtotalVnd * channelDiscountRate);
  const appliedPolicyCode = approvedPolicy && channelDiscountVnd > 0 ? approvedPolicy.code : null;
  const appliedPriceListCode = usedApprovedPriceList && approvedPriceList ? approvedPriceList.code : null;

  let voucherDiscountVnd = 0;
  let appliedVoucher: string | null = null;
  let freeShip = false;

  const voucher = String(input.voucherCode || '').trim().toUpperCase();
  if (voucher && tableExists(db, 'promotions')) {
    const promo = db
      .prepare('SELECT * FROM promotions WHERE UPPER(code) = ? AND active = 1')
      .get(voucher) as
      | {
          code: string;
          discount_type: 'percent' | 'fixed' | 'free_shipping';
          discount_value: number;
          max_discount: number;
          min_order_value: number;
          usage_limit: number;
          used_count: number;
          start_date: string;
          end_date: string;
          combinable: number;
        }
      | undefined;
    const inDateWindow =
      (!promo?.start_date || promo.start_date.slice(0, 10) <= todayIso) &&
      (!promo?.end_date || promo.end_date.slice(0, 10) >= todayIso);
    if (promo && inDateWindow && subtotalVnd >= Number(promo.min_order_value || 0) && promo.used_count < promo.usage_limit) {
      if (channelDiscountVnd === 0 || promo.combinable === 1) {
        appliedVoucher = promo.code;
        if (promo.discount_type === 'percent') {
          const rawDisc = Math.round(((subtotalVnd - channelDiscountVnd) * Number(promo.discount_value || 0)) / 100);
          const cap = Number(promo.max_discount || 0);
          voucherDiscountVnd = cap > 0 ? Math.min(rawDisc, cap) : rawDisc;
        } else if (promo.discount_type === 'fixed') {
          voucherDiscountVnd = Math.min(subtotalVnd - channelDiscountVnd, Number(promo.discount_value || 0));
        } else if (promo.discount_type === 'free_shipping') {
          freeShip = true;
        }
      }
    }
  }

  const discountVnd = Math.min(subtotalVnd, channelDiscountVnd + voucherDiscountVnd);
  const netAfterDiscount = Math.max(0, subtotalVnd - discountVnd);
  const freeThreshold = Number(input.freeShippingThresholdVnd ?? 500_000);
  const baseShippingFee = Number(input.defaultShippingFeeVnd ?? 30_000);
  const shippingFeeVnd = channel === 'pos' || freeShip || netAfterDiscount >= freeThreshold ? 0 : baseShippingFee;
  const totalVnd = netAfterDiscount + shippingFeeVnd;

  const pricingSource =
    appliedPriceListCode && appliedPolicyCode
      ? 'approved_price_list_and_policy'
      : appliedPriceListCode
        ? 'approved_price_list'
        : appliedPolicyCode
          ? 'approved_trade_policy'
          : 'base_catalog';

  return {
    currency: 'VND',
    channel,
    items,
    subtotalVnd,
    channelDiscountVnd,
    voucherDiscountVnd,
    discountVnd,
    shippingFeeVnd,
    totalVnd,
    appliedVoucher,
    appliedPolicyCode,
    appliedPriceListCode,
    pricingSource,
    cogsStatus: 'unknown_not_inferred',
  };
}

/**
 * Unified Order Engine (single entry point for Shop, POS, B2B, Gift Studio, Sales Exec, Distributor, Affiliate, Excel Import, API).
 * Atomic SQLite transaction with scoped, conflict-detecting idempotency!
 */
export function createUnifiedOrder(
  db: Database.Database,
  input: {
    idempotencyKey: string;
    ownerScope: string;
    tenantId?: string;
    companyId?: string;
    branchId?: string;
    warehouseId?: string;
    channel?: OrderSourceChannel;
    userId?: number | null;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    shippingAddress: string;
    customerRole?: 'customer' | 'b2b_partner' | 'distributor' | 'horeca';
    items: Array<{ sku?: string; productId?: number; quantity: number; variantLabel?: string; unit?: CoffeeUnitOfMeasure }>;
    voucherCode?: string;
    paymentMethod: UnifiedPaymentMethod;
    b2bCreditAccountId?: number;
    reserveImmediately?: boolean;
    isAuthorizedAdmin?: boolean;
    notes?: string;
    actorEmail?: string;
  }
): {
  ok: true;
  idempotentReplay: boolean;
  order: {
    orderNumber: string;
    canonicalStatus: CanonicalOrderStatus;
    legacyStatus: LegacyOrderStatus;
    paymentStatus: string;
    channel: OrderSourceChannel;
    subtotalVnd: number;
    discountVnd: number;
    shippingFeeVnd: number;
    totalVnd: number;
    items: Array<{ productId: number; sku: string; quantity: number; unitPriceVnd: number; lineTotalVnd: number }>;
  };
} {
  ensureAlpha3StableTables(db);
  const idemKey = String(input.idempotencyKey || '').trim();
  if (!idemKey) throw new Error('Thiếu idempotencyKey khi tạo đơn hàng.');
  const ownerScope = String(input.ownerScope || '').trim();
  if (!ownerScope) throw new Error('Thiếu định danh chủ sở hữu phiên/khách hàng.');
  if (!input.customerName || !input.customerEmail || !input.customerPhone || !input.shippingAddress) {
    throw new Error('Thiếu thông tin khách hàng hoặc địa chỉ giao hàng.');
  }

  const tenantId = String(input.tenantId || 'roar_default').trim();
  const companyId = String(input.companyId || 'roar-hq').trim();
  const branchId = String(input.branchId || 'branch-hq').trim();
  const warehouseId = String(input.warehouseId || 'wh-main').trim();
  const channel: OrderSourceChannel = input.channel || 'web_shop';

  const requestHash = computeCanonicalRequestHash({
    ownerScope,
    tenantId,
    companyId,
    branchId,
    warehouseId,
    channel,
    customerEmail: input.customerEmail.trim().toLowerCase(),
    customerPhone: input.customerPhone.trim(),
    paymentMethod: input.paymentMethod,
    voucherCode: String(input.voucherCode || '').trim().toUpperCase(),
    items: [...input.items]
      .map((i) => ({ productId: i.productId || 0, sku: i.sku || '', quantity: Number(i.quantity), variantLabel: i.variantLabel || 'Standard', unit: i.unit || 'pack' }))
      .sort((a, b) => `${a.productId}:${a.sku}`.localeCompare(`${b.productId}:${b.sku}`)),
  });

  const tx = db.transaction(() => {
    const existingIdem = db
      .prepare('SELECT * FROM roar_order_idempotency WHERE idempotency_key = ?')
      .get(idemKey) as Record<string, unknown> | undefined;

    if (existingIdem) {
      if (
        String(existingIdem.owner_scope) !== ownerScope ||
        String(existingIdem.tenant_id) !== tenantId ||
        String(existingIdem.company_id) !== companyId
      ) {
        throw new ConflictError('Idempotency key đã được sử dụng bởi phiên/khách hàng hoặc công ty khác.');
      }
      if (String(existingIdem.request_hash) !== requestHash) {
        throw new ConflictError('Idempotency key đã được sử dụng với nội dung đơn hàng khác.');
      }
      if (existingIdem.response_json) {
        const parsed = JSON.parse(String(existingIdem.response_json));
        return { ...parsed, idempotentReplay: true };
      }
      throw new ConflictError('Đơn hàng trùng lặp đang được xử lý.');
    }

    const quote = calculateAuthoritativeOrderQuote(db, {
      items: input.items,
      voucherCode: input.voucherCode,
      channel,
      customerRole: input.customerRole,
      tenantId,
      companyId,
    });

    // Validate stock across aggregated productId quantities BEFORE inserting order
    const qtyByProduct = new Map<number, { sku: string; qty: number; availableStock: number }>();
    for (const line of quote.items) {
      const prev = qtyByProduct.get(line.productId);
      if (prev) prev.qty += line.quantity;
      else qtyByProduct.set(line.productId, { sku: line.sku, qty: line.quantity, availableStock: line.availableStock });
    }
    for (const entry of qtyByProduct.values()) {
      if (entry.availableStock < entry.qty) {
        throw new Error(
          `Không đủ tồn kho khả dụng cho ${entry.sku} (cần ${entry.qty}, còn khả dụng ${entry.availableStock}).`
        );
      }
    }

    // Validate B2B credit ownership, hold, status & limit if paymentMethod === 'b2b_credit'
    let paymentPolicy: 'prepaid' | 'cod' | 'b2b_credit' =
      input.paymentMethod === 'cod' ? 'cod' : input.paymentMethod === 'b2b_credit' ? 'b2b_credit' : 'prepaid';
    let b2bDueDate = '';
    if (paymentPolicy === 'b2b_credit') {
      if (!input.b2bCreditAccountId) {
        throw new Error('Đơn B2B công nợ bắt buộc chọn tài khoản hạn mức tín dụng đã duyệt.');
      }
      const creditAcc = db
        .prepare('SELECT * FROM roar_b2b_credit_accounts WHERE id = ? AND tenant_id = ? AND company_id = ?')
        .get(input.b2bCreditAccountId, tenantId, companyId) as
        | {
            id: number;
            customer_user_id: number | null;
            status: string;
            credit_hold: number;
            credit_hold_reason: string;
            credit_limit_vnd: number;
            used_credit_vnd: number;
            payment_terms_days: number;
          }
        | undefined;
      if (!creditAcc || creditAcc.status !== 'approved') {
        throw new Error('Tài khoản công nợ B2B không tồn tại hoặc chưa được phê duyệt.');
      }
      if (!input.isAuthorizedAdmin) {
        if (!input.userId || !creditAcc.customer_user_id || Number(creditAcc.customer_user_id) !== Number(input.userId)) {
          throw new ForbiddenScopeError('Không có quyền sử dụng tài khoản công nợ B2B này.');
        }
      }
      if (Number(creditAcc.credit_hold || 0) === 1) {
        throw new ConflictError(
          `Tài khoản công nợ B2B đang bị tạm khóa (Credit Hold)${creditAcc.credit_hold_reason ? `: ${creditAcc.credit_hold_reason}` : '.'}`
        );
      }
      const remaining = creditAcc.credit_limit_vnd - creditAcc.used_credit_vnd;
      if (remaining < quote.totalVnd) {
        throw new Error(`Vượt hạn mức công nợ B2B (còn ${remaining.toLocaleString('vi-VN')}₫, cần ${quote.totalVnd.toLocaleString('vi-VN')}₫).`);
      }
      const termsDays = Math.max(0, Number(creditAcc.payment_terms_days || 30));
      b2bDueDate = new Date(Date.now() + termsDays * 86400_000).toISOString().slice(0, 10);
      db.prepare("UPDATE roar_b2b_credit_accounts SET used_credit_vnd = used_credit_vnd + ?, updated_at = datetime('now') WHERE id = ?").run(
        quote.totalVnd,
        creditAcc.id
      );
    }

    const prefix = channel === 'b2b' ? 'ROAR-B2B' : channel === 'pos' ? 'ROAR-POS' : 'ROAR-UNI';
    const orderNumber = `${prefix}-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const initialCanonical: CanonicalOrderStatus = input.reserveImmediately ? 'Reserved' : 'Pending';
    const initialLegacy = mapCanonicalToLegacyStatus(initialCanonical);
    const totalQty = quote.items.reduce((s, l) => s + l.quantity, 0);

    const insOrder = db
      .prepare(
        `INSERT INTO orders (
          order_number, user_id, customer_name, customer_email, customer_phone, shipping_address,
          currency, subtotal, discount_amount, shipping_fee, total, voucher_code,
          payment_method, payment_status, order_status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, 'VND', ?, ?, ?, ?, ?, ?, 'awaiting_payment', ?, ?)`
      )
      .run(
        orderNumber,
        input.userId || null,
        input.customerName.trim(),
        input.customerEmail.trim().toLowerCase(),
        input.customerPhone.trim(),
        input.shippingAddress.trim(),
        quote.subtotalVnd,
        quote.discountVnd,
        quote.shippingFeeVnd,
        quote.totalVnd,
        quote.appliedVoucher || '',
        input.paymentMethod,
        initialLegacy,
        String(input.notes || '')
      );
    const orderId = Number(insOrder.lastInsertRowid);

    const insItem = db.prepare(
      `INSERT INTO order_items (order_id, product_id, sku, product_name_vi, product_name_en, variant_label, quantity, unit_price_vnd, line_total_vnd)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const line of quote.items) {
      insItem.run(orderId, line.productId, line.sku, line.nameVi, line.nameEn, line.variantLabel, line.quantity, line.unitPriceVnd, line.lineTotalVnd);
      if (input.reserveImmediately) {
        db.prepare(
          `INSERT INTO roar_inventory_reservations (reservation_key, order_number, product_id, sku, warehouse_id, branch_id, unit_of_measure, quantity, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'reserved')`
        ).run(`res:${orderNumber}:${line.productId}`, orderNumber, line.productId, line.sku, warehouseId, branchId, line.unit, line.quantity);
      }
    }

    db.prepare(
      `INSERT INTO roar_order_lifecycle (
        order_number, canonical_status, source_channel, tenant_id, company_id, branch_id, warehouse_id,
        payment_policy, b2b_credit_account_id, ordered_qty_total, due_date
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(orderNumber, initialCanonical, channel, tenantId, companyId, branchId, warehouseId, paymentPolicy, input.b2bCreditAccountId || null, totalQty, b2bDueDate);

    recordOrderEvent(db, orderNumber, 'Draft', initialCanonical, 'create_order', input.actorEmail || input.customerEmail, '', {
      channel,
      paymentMethod: input.paymentMethod,
      totalVnd: quote.totalVnd,
    });

    emitDomainOutboxEvent(db, {
      eventId: `evt:order_created:${orderNumber}`,
      eventType: 'order.created',
      aggregateType: 'order',
      aggregateId: orderNumber,
      payload: { channel, totalVnd: quote.totalVnd, paymentMethod: input.paymentMethod },
    });

    const resultPayload = {
      ok: true as const,
      idempotentReplay: false,
      order: {
        orderNumber,
        canonicalStatus: initialCanonical,
        legacyStatus: initialLegacy,
        paymentStatus: 'awaiting_payment',
        channel,
        subtotalVnd: quote.subtotalVnd,
        discountVnd: quote.discountVnd,
        shippingFeeVnd: quote.shippingFeeVnd,
        totalVnd: quote.totalVnd,
        items: quote.items.map((l) => ({
          productId: l.productId,
          sku: l.sku,
          quantity: l.quantity,
          unitPriceVnd: l.unitPriceVnd,
          lineTotalVnd: l.lineTotalVnd,
        })),
      },
    };

    // Persist idempotency inside the SAME transaction — failures roll back the entire order!
    db.prepare(
      `INSERT INTO roar_order_idempotency (
        idempotency_key, order_number, user_id, total_vnd, owner_scope, tenant_id, company_id, channel, request_hash, response_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      idemKey,
      orderNumber,
      input.userId || null,
      quote.totalVnd,
      ownerScope,
      tenantId,
      companyId,
      channel,
      requestHash,
      JSON.stringify(resultPayload)
    );

    return resultPayload;
  });

  return tx();
}

export function transitionOrderLifecycle(
  db: Database.Database,
  params: {
    orderNumber: string;
    targetStatus: CanonicalOrderStatus;
    action: string;
    actorEmail: string;
    reason?: string;
  }
) {
  const lc = getOrCreateOrderLifecycle(db, params.orderNumber);
  assertOrderTransition(lc.canonicalStatus, params.targetStatus);
  const legacy = mapCanonicalToLegacyStatus(params.targetStatus);
  db.prepare(
    "UPDATE roar_order_lifecycle SET canonical_status = ?, version = version + 1, updated_at = datetime('now') WHERE order_number = ?"
  ).run(params.targetStatus, params.orderNumber);
  db.prepare("UPDATE orders SET order_status = ?, updated_at = datetime('now') WHERE order_number = ?").run(
    legacy,
    params.orderNumber
  );
  recordOrderEvent(db, params.orderNumber, lc.canonicalStatus, params.targetStatus, params.action, params.actorEmail, params.reason || '');
  return { from: lc.canonicalStatus, to: params.targetStatus, legacyStatus: legacy };
}

export function reserveOrderInventory(
  db: Database.Database,
  orderNumber: string,
  actorEmail: string
): { orderNumber: string; reservedLines: number; alreadyReserved: boolean } {
  ensureAlpha3StableTables(db);
  const run = db.transaction(() => {
    const order = db.prepare('SELECT id, order_number, order_status FROM orders WHERE order_number = ?').get(orderNumber) as
      | { id: number; order_number: string; order_status: string }
      | undefined;
    if (!order) throw new Error('Không tìm thấy đơn hàng.');
    const lc = getOrCreateOrderLifecycle(db, orderNumber);
    if (['Cancelled', 'Returned', 'Refunded'].includes(lc.canonicalStatus)) {
      throw new ConflictError('Không thể giữ hàng cho đơn đã hủy hoặc hoàn.');
    }

    const items = db
      .prepare('SELECT product_id, sku, quantity FROM order_items WHERE order_id = ?')
      .all(order.id) as Array<{ product_id: number; sku: string; quantity: number }>;
    if (items.length === 0) throw new Error('Đơn hàng không có sản phẩm.');

    let created = 0;
    for (const item of items) {
      const key = `res:${orderNumber}:${item.product_id}`;
      const existing = db
        .prepare('SELECT id, status FROM roar_inventory_reservations WHERE reservation_key = ?')
        .get(key) as { id: number; status: string } | undefined;
      if (existing && (existing.status === 'reserved' || existing.status === 'issued')) continue;

      const prod = db.prepare('SELECT id, sku, inventory FROM products WHERE id = ?').get(item.product_id) as
        | { id: number; sku: string; inventory: number }
        | undefined;
      if (!prod) throw new Error(`Không tìm thấy SKU ${item.sku}.`);

      const available = Number(prod.inventory || 0) - getReservedQuantityForProduct(db, item.product_id);
      if (available < item.quantity) {
        throw new Error(`Không đủ tồn kho khả dụng cho ${item.sku} (cần ${item.quantity}, còn ${available}).`);
      }

      if (existing && existing.status === 'released') {
        db.prepare(
          "UPDATE roar_inventory_reservations SET status = 'reserved', quantity = ?, updated_at = datetime('now') WHERE id = ?"
        ).run(item.quantity, existing.id);
      } else {
        db.prepare(
          `INSERT INTO roar_inventory_reservations (reservation_key, order_number, product_id, sku, warehouse_id, branch_id, quantity, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'reserved')`
        ).run(key, orderNumber, item.product_id, item.sku, lc.warehouseId, lc.branchId, item.quantity);
      }
      created++;
    }

    if (created > 0) {
      if (lc.canonicalStatus === 'Pending' || lc.canonicalStatus === 'Confirmed') {
        transitionOrderLifecycle(db, { orderNumber, targetStatus: 'Reserved', action: 'reserve_stock', actorEmail });
      }
      emitDomainOutboxEvent(db, {
        eventId: `evt:stock_reserved:${orderNumber}`,
        eventType: 'inventory.reserved',
        aggregateType: 'order',
        aggregateId: orderNumber,
        payload: { reservedLines: created, actorEmail },
      });
    }

    return { orderNumber, reservedLines: created, alreadyReserved: created === 0 };
  });

  return run();
}

export function issueOrderInventory(
  db: Database.Database,
  orderNumber: string,
  actorEmail: string
): { orderNumber: string; issuedLines: number; alreadyIssued: boolean } {
  ensureAlpha3StableTables(db);
  const run = db.transaction(() => {
    const order = db.prepare('SELECT id, order_number, order_status FROM orders WHERE order_number = ?').get(orderNumber) as
      | { id: number; order_number: string; order_status: string }
      | undefined;
    if (!order) throw new Error('Không tìm thấy đơn hàng.');
    const lc = getOrCreateOrderLifecycle(db, orderNumber);
    if (['Cancelled', 'Returned', 'Refunded'].includes(lc.canonicalStatus)) {
      throw new ConflictError('Không thể xuất kho cho đơn đã hủy/hoàn.');
    }

    const items = db
      .prepare('SELECT product_id, sku, product_name_vi, quantity FROM order_items WHERE order_id = ?')
      .all(order.id) as Array<{ product_id: number; sku: string; product_name_vi: string; quantity: number }>;
    if (items.length === 0) throw new Error('Đơn hàng không có sản phẩm.');

    let issued = 0;
    for (const item of items) {
      const key = `res:${orderNumber}:${item.product_id}`;
      const existing = db
        .prepare('SELECT id, status FROM roar_inventory_reservations WHERE reservation_key = ?')
        .get(key) as { id: number; status: string } | undefined;
      if (existing?.status === 'issued') continue;

      const prod = db
        .prepare('SELECT id, sku, name_vi, inventory FROM products WHERE id = ?')
        .get(item.product_id) as { id: number; sku: string; name_vi: string; inventory: number } | undefined;
      if (!prod) throw new Error(`Không tìm thấy SKU ${item.sku}.`);

      const prevQty = Number(prod.inventory || 0);
      if (prevQty < item.quantity) {
        throw new Error(`Không đủ tồn kho để xuất cho ${item.sku} (cần ${item.quantity}, còn ${prevQty}).`);
      }
      const newQty = prevQty - item.quantity;

      db.prepare('UPDATE products SET inventory = ? WHERE id = ?').run(newQty, item.product_id);
      db.prepare(
        `INSERT INTO inventory_logs (product_id, sku, product_name, delta, previous_qty, new_qty, reason, note, actor_email)
         VALUES (?, ?, ?, ?, ?, ?, 'order_issue', ?, ?)`
      ).run(item.product_id, prod.sku, prod.name_vi || item.product_name_vi, -item.quantity, prevQty, newQty, `Xuất kho đơn ${orderNumber}`, actorEmail);

      if (existing) {
        db.prepare("UPDATE roar_inventory_reservations SET status = 'issued', updated_at = datetime('now') WHERE id = ?").run(existing.id);
      } else {
        db.prepare(
          `INSERT INTO roar_inventory_reservations (reservation_key, order_number, product_id, sku, warehouse_id, branch_id, quantity, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'issued')`
        ).run(key, orderNumber, item.product_id, item.sku, lc.warehouseId, lc.branchId, item.quantity);
      }
      issued++;
    }

    if (issued > 0) {
      if (['Pending', 'Confirmed', 'Reserved'].includes(lc.canonicalStatus)) {
        transitionOrderLifecycle(db, { orderNumber, targetStatus: 'Processing', action: 'issue_stock', actorEmail });
      }
      emitDomainOutboxEvent(db, {
        eventId: `evt:stock_issued:${orderNumber}`,
        eventType: 'inventory.issued',
        aggregateType: 'order',
        aggregateId: orderNumber,
        payload: { issuedLines: issued, actorEmail },
      });
    }

    return { orderNumber, issuedLines: issued, alreadyIssued: issued === 0 };
  });

  return run();
}

export function getOrderPaymentSummary(db: Database.Database, orderNumber: string) {
  const order = db.prepare('SELECT total, payment_status FROM orders WHERE order_number = ?').get(orderNumber) as
    | { total: number; payment_status: string }
    | undefined;
  if (!order) throw new Error('Không tìm thấy đơn hàng.');
  const agg = db
    .prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN direction='capture' THEN amount_vnd ELSE 0 END), 0) AS captured,
        COALESCE(SUM(CASE WHEN direction='refund' THEN amount_vnd ELSE 0 END), 0) AS refunded
       FROM roar_payment_ledger WHERE order_number = ?`
    )
    .get(orderNumber) as { captured?: number; refunded?: number };
  const capturedVnd = Number(agg?.captured || 0);
  const refundedVnd = Number(agg?.refunded || 0);
  const netPaidVnd = capturedVnd - refundedVnd;
  const orderTotalVnd = Number(order.total || 0);
  return {
    orderTotalVnd,
    capturedVnd,
    refundedVnd,
    netPaidVnd,
    balanceDueVnd: Math.max(0, orderTotalVnd - netPaidVnd),
    overpaymentVnd: Math.max(0, netPaidVnd - orderTotalVnd),
    paymentStatus: order.payment_status,
  };
}

export function recordOrderPayment(
  db: Database.Database,
  params: {
    orderNumber: string;
    amountVnd: number;
    currency?: string;
    method: string;
    idempotencyKey: string;
    referenceCode?: string;
    allowOverpayment?: boolean;
    actorEmail: string;
  }
): {
  orderNumber: string;
  duplicate: boolean;
  totalPaidVnd: number;
  balanceDueVnd: number;
  overpaymentVnd: number;
  paymentStatus: string;
} {
  ensureAlpha3StableTables(db);
  const amount = Math.round(Number(params.amountVnd));
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Số tiền thanh toán phải lớn hơn 0.');
  const currency = String(params.currency || 'VND').toUpperCase();
  if (currency !== 'VND') throw new Error('Hiện chỉ hỗ trợ ghi nhận thanh toán theo đơn vị VND.');
  const key = String(params.idempotencyKey || '').trim();
  if (!key) throw new Error('Thiếu idempotencyKey thanh toán.');

  const run = db.transaction(() => {
    const order = db
      .prepare('SELECT id, order_number, total, payment_status FROM orders WHERE order_number = ?')
      .get(params.orderNumber) as
      | { id: number; order_number: string; total: number; payment_status: string }
      | undefined;
    if (!order) throw new Error('Không tìm thấy đơn hàng.');
    const lc = getOrCreateOrderLifecycle(db, params.orderNumber);

    // Block normal payment capture on Cancelled / Returned / Refunded orders
    if (['Cancelled', 'Returned', 'Refunded'].includes(lc.canonicalStatus)) {
      throw new ConflictError(`Không được ghi nhận thanh toán cho đơn ở trạng thái "${lc.canonicalStatus}".`);
    }

    const existing = db.prepare('SELECT * FROM roar_payment_ledger WHERE idempotency_key = ?').get(key) as
      | Record<string, unknown>
      | undefined;
    if (existing) {
      if (String(existing.order_number) !== params.orderNumber || Number(existing.amount_vnd) !== amount) {
        throw new ConflictError('Payment idempotency key đã được sử dụng cho giao dịch khác.');
      }
      const sum = getOrderPaymentSummary(db, params.orderNumber);
      return {
        orderNumber: params.orderNumber,
        duplicate: true,
        totalPaidVnd: sum.netPaidVnd,
        balanceDueVnd: sum.balanceDueVnd,
        overpaymentVnd: sum.overpaymentVnd,
        paymentStatus: sum.paymentStatus,
      };
    }

    const before = getOrderPaymentSummary(db, params.orderNumber);
    if (!params.allowOverpayment && before.netPaidVnd + amount > before.orderTotalVnd) {
      throw new ConflictError(
        `Số tiền thanh toán vượt công nợ còn lại (còn phải thu ${before.balanceDueVnd.toLocaleString('vi-VN')}₫).`
      );
    }

    db.prepare(
      `INSERT INTO roar_payment_ledger (idempotency_key, order_number, amount_vnd, currency, method, direction, reference_code, confirmed_by, actor_email)
       VALUES (?, ?, ?, 'VND', ?, 'capture', ?, ?, ?)`
    ).run(key, params.orderNumber, amount, params.method || 'bank_transfer', params.referenceCode || '', params.actorEmail, params.actorEmail);

    const after = getOrderPaymentSummary(db, params.orderNumber);
    const paymentStatus = after.netPaidVnd >= after.orderTotalVnd ? 'paid' : after.netPaidVnd > 0 ? 'partial' : 'awaiting_payment';

    db.prepare("UPDATE orders SET payment_status = ?, updated_at = datetime('now') WHERE order_number = ?").run(
      paymentStatus,
      params.orderNumber
    );
    db.prepare("UPDATE roar_order_lifecycle SET overpayment_vnd = ?, updated_at = datetime('now') WHERE order_number = ?").run(
      after.overpaymentVnd,
      params.orderNumber
    );

    // If this order was on B2B credit, reduce used credit accordingly
    if (lc.paymentPolicy === 'b2b_credit' && lc.b2bCreditAccountId) {
      db.prepare(
        "UPDATE roar_b2b_credit_accounts SET used_credit_vnd = MAX(0, used_credit_vnd - ?), updated_at = datetime('now') WHERE id = ?"
      ).run(Math.min(amount, before.balanceDueVnd), lc.b2bCreditAccountId);
    }

    recordOrderEvent(db, params.orderNumber, lc.canonicalStatus, lc.canonicalStatus, 'record_payment', params.actorEmail, params.referenceCode || '', {
      amountVnd: amount,
      method: params.method,
      paymentStatus,
    });
    emitDomainOutboxEvent(db, {
      eventId: `evt:payment:${key}`,
      eventType: 'payment.captured',
      aggregateType: 'order',
      aggregateId: params.orderNumber,
      payload: { amountVnd: amount, method: params.method, paymentStatus, actorEmail: params.actorEmail },
    });

    return {
      orderNumber: params.orderNumber,
      duplicate: false,
      totalPaidVnd: after.netPaidVnd,
      balanceDueVnd: after.balanceDueVnd,
      overpaymentVnd: after.overpaymentVnd,
      paymentStatus,
    };
  });

  return run();
}

export function approveOrderRefund(
  db: Database.Database,
  params: {
    orderNumber: string;
    amountVnd: number;
    idempotencyKey: string;
    reason: string;
    actorEmail: string;
  }
) {
  ensureAlpha3StableTables(db);
  const amount = Math.round(Number(params.amountVnd));
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Số tiền hoàn phải lớn hơn 0.');
  const key = String(params.idempotencyKey || '').trim();
  if (!key) throw new Error('Thiếu idempotencyKey hoàn tiền.');

  const run = db.transaction(() => {
    const lc = getOrCreateOrderLifecycle(db, params.orderNumber);
    const existing = db.prepare('SELECT * FROM roar_payment_ledger WHERE idempotency_key = ?').get(key) as
      | Record<string, unknown>
      | undefined;
    if (existing) {
      if (String(existing.order_number) !== params.orderNumber || Number(existing.amount_vnd) !== amount) {
        throw new ConflictError('Refund idempotency key đã được sử dụng cho giao dịch khác.');
      }
      return { orderNumber: params.orderNumber, duplicate: true, ...getOrderPaymentSummary(db, params.orderNumber), refundAmountVnd: amount };
    }

    const before = getOrderPaymentSummary(db, params.orderNumber);
    if (amount > before.netPaidVnd) {
      throw new ConflictError(`Không thể hoàn ${amount.toLocaleString('vi-VN')}₫ (thực thu ròng còn ${before.netPaidVnd.toLocaleString('vi-VN')}₫).`);
    }

    db.prepare(
      `INSERT INTO roar_payment_ledger (idempotency_key, order_number, amount_vnd, currency, method, direction, reference_code, confirmed_by, actor_email)
       VALUES (?, ?, ?, 'VND', 'refund', 'refund', ?, ?, ?)`
    ).run(key, params.orderNumber, amount, params.reason || 'Refund', params.actorEmail, params.actorEmail);

    const after = getOrderPaymentSummary(db, params.orderNumber);
    const targetStatus: CanonicalOrderStatus = after.netPaidVnd === 0 ? 'Refunded' : 'Partially Refunded';
    const paymentStatus = after.netPaidVnd === 0 ? 'refunded' : 'partially_refunded';

    db.prepare("UPDATE orders SET payment_status = ?, updated_at = datetime('now') WHERE order_number = ?").run(
      paymentStatus,
      params.orderNumber
    );
    db.prepare("UPDATE roar_order_lifecycle SET refunded_vnd_total = ?, updated_at = datetime('now') WHERE order_number = ?").run(
      after.refundedVnd,
      params.orderNumber
    );

    if (canTransitionOrder(lc.canonicalStatus, targetStatus)) {
      transitionOrderLifecycle(db, {
        orderNumber: params.orderNumber,
        targetStatus,
        action: 'approve_refund',
        actorEmail: params.actorEmail,
        reason: params.reason,
      });
    }

    emitDomainOutboxEvent(db, {
      eventId: `evt:refund:${key}`,
      eventType: 'payment.refunded',
      aggregateType: 'order',
      aggregateId: params.orderNumber,
      payload: { amountVnd: amount, reason: params.reason, actorEmail: params.actorEmail },
    });

    return { orderNumber: params.orderNumber, duplicate: false, ...after, paymentStatus, refundAmountVnd: amount };
  });

  return run();
}

export function awardOrderLoyaltyPoints(
  db: Database.Database,
  orderNumber: string
): { awarded: boolean; points: number; duplicate: boolean } {
  ensureAlpha3StableTables(db);
  const run = db.transaction(() => {
    const order = db
      .prepare('SELECT id, user_id, total, order_number FROM orders WHERE order_number = ?')
      .get(orderNumber) as { id: number; user_id: number | null; total: number; order_number: string } | undefined;
    if (!order || !order.user_id) return { awarded: false, points: 0, duplicate: false };
    const points = Math.max(0, Math.floor(Number(order.total || 0) / 10_000));
    if (points <= 0) return { awarded: false, points: 0, duplicate: false };

    const guard = db
      .prepare(
        `INSERT OR IGNORE INTO roar_loyalty_order_guards (guard_key, order_number, user_id, action, points)
         VALUES (?, ?, ?, 'earn', ?)`
      )
      .run(`earn:${orderNumber}`, orderNumber, order.user_id, points);
    if (guard.changes === 0) return { awarded: false, points, duplicate: true };

    db.prepare(
      `INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en, source)
       VALUES (?, ?, 'earn_available', ?, ?, ?, 'order_complete')`
    ).run(
      order.user_id,
      order.id,
      points,
      `Tích điểm hoàn tất đơn ${orderNumber}`,
      `Earned loyalty points for order ${orderNumber}`
    );
    db.prepare("UPDATE orders SET points_awarded = ?, updated_at = datetime('now') WHERE order_number = ?").run(
      points,
      orderNumber
    );
    emitDomainOutboxEvent(db, {
      eventId: `evt:loyalty_earn:${orderNumber}`,
      eventType: 'loyalty.points_awarded',
      aggregateType: 'order',
      aggregateId: orderNumber,
      payload: { userId: order.user_id, points },
    });

    return { awarded: true, points, duplicate: false };
  });

  return run();
}

export function completeOrderIfEligible(db: Database.Database, orderNumber: string, actorEmail: string) {
  ensureAlpha3StableTables(db);
  const run = db.transaction(() => {
    const order = db.prepare('SELECT order_number, payment_status, total FROM orders WHERE order_number = ?').get(orderNumber) as
      | { order_number: string; payment_status: string; total: number }
      | undefined;
    if (!order) throw new Error('Không tìm thấy đơn hàng.');
    const lc = getOrCreateOrderLifecycle(db, orderNumber);

    if (['Cancelled', 'Returned', 'Refunded'].includes(lc.canonicalStatus)) {
      throw new ConflictError(`Không thể hoàn tất đơn ở trạng thái "${lc.canonicalStatus}".`);
    }

    const paySum = getOrderPaymentSummary(db, orderNumber);
    const isPaymentEligible =
      lc.paymentPolicy === 'b2b_credit' ||
      paySum.netPaidVnd >= paySum.orderTotalVnd ||
      order.payment_status === 'paid';
    if (!isPaymentEligible) {
      throw new ConflictError(
        `Chưa đủ điều kiện hoàn tất đơn: còn phải thu ${paySum.balanceDueVnd.toLocaleString('vi-VN')}₫ (chính sách: ${lc.paymentPolicy}).`
      );
    }

    if (lc.canonicalStatus !== 'Completed') {
      assertOrderTransition(lc.canonicalStatus, 'Completed');
      transitionOrderLifecycle(db, {
        orderNumber,
        targetStatus: 'Completed',
        action: 'complete',
        actorEmail,
      });
    }

    const loyalty = awardOrderLoyaltyPoints(db, orderNumber);
    emitDomainOutboxEvent(db, {
      eventId: `evt:order_completed:${orderNumber}`,
      eventType: 'order.completed',
      aggregateType: 'order',
      aggregateId: orderNumber,
      payload: { actorEmail, loyalty },
    });

    return { orderNumber, orderStatus: 'Completed' as CanonicalOrderStatus, loyalty };
  });

  return run();
}

export function cancelOrReturnOrder(
  db: Database.Database,
  params: {
    orderNumber: string;
    targetStatus: 'Cancelled' | 'Returned' | 'Partially Returned';
    reason: string;
    qcDisposition?: QcDisposition;
    returnQuantity?: number;
    actorEmail: string;
    autoRefund?: boolean;
  }
) {
  ensureAlpha3StableTables(db);
  const qc: QcDisposition = params.qcDisposition || 'restock';

  const run = db.transaction(() => {
    const order = db
      .prepare('SELECT id, user_id, order_number, order_status, points_awarded FROM orders WHERE order_number = ?')
      .get(params.orderNumber) as
      | { id: number; user_id: number | null; order_number: string; order_status: string; points_awarded: number }
      | undefined;
    if (!order) throw new Error('Không tìm thấy đơn hàng.');
    const lc = getOrCreateOrderLifecycle(db, params.orderNumber);
    assertOrderTransition(lc.canonicalStatus, params.targetStatus);

    const resRows = db
      .prepare('SELECT * FROM roar_inventory_reservations WHERE order_number = ?')
      .all(params.orderNumber) as Array<{
      id: number;
      product_id: number;
      sku: string;
      warehouse_id: string;
      branch_id: string;
      unit_of_measure: string;
      quantity: number;
      status: string;
    }>;

    let restoredLines = 0;
    let releasedReservations = 0;
    let quarantineOrDamagedLines = 0;
    let totalReturnedNow = 0;

    for (const resRow of resRows) {
      if (resRow.status === 'reserved') {
        db.prepare("UPDATE roar_inventory_reservations SET status = 'released', updated_at = datetime('now') WHERE id = ?").run(resRow.id);
        releasedReservations++;
      } else if (resRow.status === 'issued') {
        const qtyToReturn =
          params.targetStatus === 'Partially Returned' && params.returnQuantity
            ? Math.min(resRow.quantity, Math.max(1, Math.floor(params.returnQuantity)))
            : resRow.quantity;
        totalReturnedNow += qtyToReturn;

        if (qc === 'restock') {
          const prod = db.prepare('SELECT id, sku, name_vi, inventory FROM products WHERE id = ?').get(resRow.product_id) as
            | { id: number; sku: string; name_vi: string; inventory: number }
            | undefined;
          if (prod) {
            const prevQty = Number(prod.inventory || 0);
            const newQty = prevQty + qtyToReturn;
            db.prepare('UPDATE products SET inventory = ? WHERE id = ?').run(newQty, resRow.product_id);
            db.prepare(
              `INSERT INTO inventory_logs (product_id, sku, product_name, delta, previous_qty, new_qty, reason, note, actor_email)
               VALUES (?, ?, ?, ?, ?, ?, 'order_return_restore', ?, ?)`
            ).run(resRow.product_id, prod.sku, prod.name_vi, qtyToReturn, prevQty, newQty, `Hoàn kho (QC=restock) đơn ${params.orderNumber}: ${params.reason}`, params.actorEmail);
            restoredLines++;
          }
        } else {
          db.prepare(
            `INSERT INTO roar_inventory_positions (product_id, sku, warehouse_id, branch_id, unit_of_measure, ${qc === 'quarantine' ? 'quarantine_qty' : 'damaged_qty'}, returned_qty)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(product_id, warehouse_id, unit_of_measure) DO UPDATE SET
               ${qc === 'quarantine' ? 'quarantine_qty = quarantine_qty + excluded.quarantine_qty' : 'damaged_qty = damaged_qty + excluded.damaged_qty'},
               returned_qty = returned_qty + excluded.returned_qty,
               updated_at = datetime('now')`
          ).run(resRow.product_id, resRow.sku, resRow.warehouse_id, resRow.branch_id, resRow.unit_of_measure, qtyToReturn, qtyToReturn);
          db.prepare(
            `INSERT INTO roar_inventory_adjustments (product_id, sku, warehouse_id, branch_id, bucket, delta, unit_of_measure, voucher_ref, reason, actor_email)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(resRow.product_id, resRow.sku, resRow.warehouse_id, resRow.branch_id, qc, qtyToReturn, resRow.unit_of_measure, params.orderNumber, params.reason || qc, params.actorEmail);
          quarantineOrDamagedLines++;
        }

        if (params.targetStatus !== 'Partially Returned') {
          db.prepare("UPDATE roar_inventory_reservations SET status = 'released', updated_at = datetime('now') WHERE id = ?").run(resRow.id);
        }
      }
    }

    // Release B2B credit exposure on full cancellation
    if (params.targetStatus === 'Cancelled' && lc.paymentPolicy === 'b2b_credit' && lc.b2bCreditAccountId) {
      const paySum = getOrderPaymentSummary(db, params.orderNumber);
      if (paySum.balanceDueVnd > 0) {
        db.prepare(
          "UPDATE roar_b2b_credit_accounts SET used_credit_vnd = MAX(0, used_credit_vnd - ?), updated_at = datetime('now') WHERE id = ?"
        ).run(paySum.balanceDueVnd, lc.b2bCreditAccountId);
      }
    }

    let reversedPoints = 0;
    if (params.targetStatus !== 'Partially Returned' && order.user_id && Number(order.points_awarded || 0) > 0) {
      const revGuard = db
        .prepare(
          `INSERT OR IGNORE INTO roar_loyalty_order_guards (guard_key, order_number, user_id, action, points)
           VALUES (?, ?, ?, 'reverse', ?)`
        )
        .run(`reverse:${params.orderNumber}`, params.orderNumber, order.user_id, Number(order.points_awarded));
      if (revGuard.changes > 0) {
        reversedPoints = Number(order.points_awarded);
        db.prepare(
          `INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en, source)
           VALUES (?, ?, 'reverse', ?, ?, ?, 'order_cancel_return')`
        ).run(
          order.user_id,
          order.id,
          -reversedPoints,
          `Thu hồi điểm (${params.targetStatus}) đơn ${params.orderNumber}`,
          `Reversed loyalty points (${params.targetStatus}) for order ${params.orderNumber}`
        );
      }
    }

    let refundedVnd = 0;
    if (params.autoRefund !== false && params.targetStatus !== 'Partially Returned') {
      const paidNet = getOrderPaymentSummary(db, params.orderNumber).netPaidVnd;
      if (paidNet > 0) {
        const refIns = db
          .prepare(
            `INSERT OR IGNORE INTO roar_payment_ledger (idempotency_key, order_number, amount_vnd, currency, method, direction, reference_code, confirmed_by, actor_email)
             VALUES (?, ?, ?, 'VND', 'refund', 'refund', ?, ?, ?)`
          )
          .run(`refund:${params.orderNumber}`, params.orderNumber, paidNet, params.reason || params.targetStatus, params.actorEmail, params.actorEmail);
        if (refIns.changes > 0) {
          refundedVnd = paidNet;
          db.prepare("UPDATE orders SET payment_status = 'refunded', updated_at = datetime('now') WHERE order_number = ?").run(params.orderNumber);
        }
      }
    }

    db.prepare(
      "UPDATE roar_order_lifecycle SET returned_qty_total = returned_qty_total + ?, refunded_vnd_total = refunded_vnd_total + ?, updated_at = datetime('now') WHERE order_number = ?"
    ).run(totalReturnedNow, refundedVnd, params.orderNumber);

    transitionOrderLifecycle(db, {
      orderNumber: params.orderNumber,
      targetStatus: params.targetStatus,
      action: params.targetStatus === 'Cancelled' ? 'cancel' : 'return',
      actorEmail: params.actorEmail,
      reason: params.reason,
    });

    emitDomainOutboxEvent(db, {
      eventId: `evt:${params.targetStatus.toLowerCase().replace(/\s+/g, '_')}:${params.orderNumber}:${Date.now()}`,
      eventType: `order.${params.targetStatus.toLowerCase().replace(/\s+/g, '_')}`,
      aggregateType: 'order',
      aggregateId: params.orderNumber,
      payload: { restoredLines, releasedReservations, quarantineOrDamagedLines, reversedPoints, refundedVnd, qcDisposition: qc },
    });

    return {
      orderNumber: params.orderNumber,
      targetStatus: params.targetStatus,
      qcDisposition: qc,
      restoredLines,
      releasedReservations,
      quarantineOrDamagedLines,
      reversedPoints,
      refundedVnd,
    };
  });

  return run();
}

export function getUnifiedInventoryPositions(
  db: Database.Database,
  filter?: { sku?: string; warehouseId?: string; branchId?: string }
) {
  ensureAlpha3StableTables(db);
  const where: string[] = [];
  const args: unknown[] = [];
  if (filter?.sku) {
    where.push('p.sku = ?');
    args.push(filter.sku);
  }
  const products = db
    .prepare(
      `SELECT p.id, p.sku, p.name_vi, p.category, p.status, p.inventory AS physical_stock
       FROM products p ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY p.sku LIMIT 250`
    )
    .all(...args) as Array<{ id: number; sku: string; name_vi: string; category: string; status: string; physical_stock: number }>;

  return products.map((p) => {
    const reservedStock = getReservedQuantityForProduct(db, p.id);
    const pos = db
      .prepare(
        `SELECT COALESCE(SUM(in_transit_qty),0) AS in_transit, COALESCE(SUM(damaged_qty),0) AS damaged,
                COALESCE(SUM(quarantine_qty),0) AS quarantine, COALESCE(SUM(returned_qty),0) AS returned
         FROM roar_inventory_positions WHERE product_id = ? ${filter?.warehouseId ? 'AND warehouse_id = ?' : ''}`
      )
      .get(...(filter?.warehouseId ? [p.id, filter.warehouseId] : [p.id])) as {
      in_transit: number;
      damaged: number;
      quarantine: number;
      returned: number;
    };
    const physical = Number(p.physical_stock || 0);
    return {
      productId: p.id,
      sku: p.sku,
      nameVi: p.name_vi,
      category: p.category,
      status: p.status,
      physicalStock: physical,
      reservedStock,
      availableStock: Math.max(0, physical - reservedStock),
      inTransitStock: Number(pos?.in_transit || 0),
      damagedStock: Number(pos?.damaged || 0),
      quarantineStock: Number(pos?.quarantine || 0),
      returnedStock: Number(pos?.returned || 0),
      unitOfMeasure: 'pack' as CoffeeUnitOfMeasure,
    };
  });
}

export function adjustInventoryPosition(
  db: Database.Database,
  input: {
    sku: string;
    warehouseId?: string;
    branchId?: string;
    bucket: 'physical' | 'in_transit' | 'damaged' | 'quarantine' | 'returned';
    delta: number;
    unitOfMeasure?: CoffeeUnitOfMeasure;
    voucherRef: string;
    reason: string;
    actorEmail: string;
  }
) {
  ensureAlpha3StableTables(db);
  const delta = Math.round(Number(input.delta));
  if (!Number.isFinite(delta) || delta === 0) throw new Error('Số lượng điều chỉnh phải khác 0.');
  if (!String(input.voucherRef || '').trim()) throw new Error('Bắt buộc có số chứng từ điều chỉnh kho.');

  const run = db.transaction(() => {
    const prod = db.prepare('SELECT id, sku, name_vi, inventory FROM products WHERE sku = ?').get(input.sku) as
      | { id: number; sku: string; name_vi: string; inventory: number }
      | undefined;
    if (!prod) throw new Error(`Không tìm thấy SKU "${input.sku}".`);
    const warehouseId = input.warehouseId || 'wh-main';
    const branchId = input.branchId || 'branch-hq';
    const unit = input.unitOfMeasure || 'pack';

    if (input.bucket === 'physical') {
      const nextQty = Number(prod.inventory || 0) + delta;
      if (nextQty < 0) throw new Error(`Không cho phép xuất kho âm cho ${prod.sku} (hiện còn ${prod.inventory}).`);
      db.prepare('UPDATE products SET inventory = ? WHERE id = ?').run(nextQty, prod.id);
      db.prepare(
        `INSERT INTO inventory_logs (product_id, sku, product_name, delta, previous_qty, new_qty, reason, note, actor_email)
         VALUES (?, ?, ?, ?, ?, ?, 'stock_adjustment', ?, ?)`
      ).run(prod.id, prod.sku, prod.name_vi, delta, prod.inventory, nextQty, `${input.voucherRef}: ${input.reason}`, input.actorEmail);
    } else {
      const col =
        input.bucket === 'in_transit'
          ? 'in_transit_qty'
          : input.bucket === 'damaged'
            ? 'damaged_qty'
            : input.bucket === 'quarantine'
              ? 'quarantine_qty'
              : 'returned_qty';
      const existing = db
        .prepare(`SELECT ${col} AS q FROM roar_inventory_positions WHERE product_id = ? AND warehouse_id = ? AND unit_of_measure = ?`)
        .get(prod.id, warehouseId, unit) as { q?: number } | undefined;
      const nextQty = Number(existing?.q || 0) + delta;
      if (nextQty < 0) throw new Error(`Số lượng ${input.bucket} không được âm.`);
      db.prepare(
        `INSERT INTO roar_inventory_positions (product_id, sku, warehouse_id, branch_id, unit_of_measure, ${col})
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(product_id, warehouse_id, unit_of_measure) DO UPDATE SET ${col} = excluded.${col}, updated_at = datetime('now')`
      ).run(prod.id, prod.sku, warehouseId, branchId, unit, nextQty);
    }

    db.prepare(
      `INSERT INTO roar_inventory_adjustments (product_id, sku, warehouse_id, branch_id, bucket, delta, unit_of_measure, voucher_ref, reason, actor_email)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(prod.id, prod.sku, warehouseId, branchId, input.bucket, delta, unit, input.voucherRef, input.reason, input.actorEmail);

    return { ok: true, sku: prod.sku, bucket: input.bucket, delta, voucherRef: input.voucherRef };
  });

  return run();
}

export function getLiveReconciliationSummary(db: Database.Database) {
  ensureAlpha3StableTables(db);
  const orderStats = db
    .prepare(
      `SELECT
        COUNT(*) AS totalOrders,
        COALESCE(SUM(CASE WHEN order_status = 'Completed' THEN 1 ELSE 0 END), 0) AS completedOrders,
        COALESCE(SUM(CASE WHEN order_status IN ('Cancelled','Returned') THEN 1 ELSE 0 END), 0) AS cancelledOrReturnedOrders,
        COALESCE(SUM(CASE WHEN order_status NOT IN ('Cancelled','Returned') THEN total ELSE 0 END), 0) AS grossOrderValueVnd,
        COALESCE(SUM(CASE WHEN order_status = 'Completed' THEN total ELSE 0 END), 0) AS recognizedRevenueVnd
       FROM orders`
    )
    .get() as Record<string, number>;

  const payStats = db
    .prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN direction='capture' THEN amount_vnd ELSE 0 END), 0) AS captured,
        COALESCE(SUM(CASE WHEN direction='refund' THEN amount_vnd ELSE 0 END), 0) AS refunded
       FROM roar_payment_ledger`
    )
    .get() as { captured?: number; refunded?: number };

  const arVnd = Number(
    (db.prepare('SELECT COALESCE(SUM(credit_limit_vnd * 0 + used_credit_vnd), 0) AS ar FROM roar_b2b_credit_accounts').get() as { ar?: number })?.ar || 0
  );
  const loyaltyNetLiabilityPoints = Number(
    (db.prepare('SELECT COALESCE(SUM(points), 0) AS p FROM points_ledger').get() as { p?: number })?.p || 0
  );
  const activeReservations = Number(
    (db.prepare("SELECT COUNT(*) AS c FROM roar_inventory_reservations WHERE status = 'reserved'").get() as { c?: number })?.c || 0
  );
  const outboxPendingCount = Number(
    (db.prepare("SELECT COUNT(*) AS c FROM roar_domain_outbox WHERE status = 'pending'").get() as { c?: number })?.c || 0
  );
  const verifiedCogsSkus = Number(
    (db.prepare('SELECT COUNT(DISTINCT sku) AS c FROM roar_sku_cost_history').get() as { c?: number })?.c || 0
  );

  return {
    totalOrders: Number(orderStats?.totalOrders || 0),
    completedOrders: Number(orderStats?.completedOrders || 0),
    cancelledOrReturnedOrders: Number(orderStats?.cancelledOrReturnedOrders || 0),
    grossOrderValueVnd: Number(orderStats?.grossOrderValueVnd || 0),
    grossRevenueVnd: Number(orderStats?.recognizedRevenueVnd || 0),
    recognizedRevenueVnd: Number(orderStats?.recognizedRevenueVnd || 0),
    netCapturedVnd: Number(payStats?.captured || 0) - Number(payStats?.refunded || 0),
    totalRefundedVnd: Number(payStats?.refunded || 0),
    accountsReceivableVnd: arVnd,
    loyaltyNetLiabilityPoints,
    activeReservations,
    outboxPendingCount,
    verifiedCogsSkus,
    cogsStatus: verifiedCogsSkus > 0 ? 'partial_or_verified' : 'unknown_not_inferred',
    generatedAt: new Date().toISOString(),
  };
}

export function getProductionAndCostingSummary(db: Database.Database) {
  ensureAlpha3StableTables(db);
  const costRows = db
    .prepare(
      `SELECT h.* FROM roar_sku_cost_history h
       INNER JOIN (SELECT sku, MAX(id) AS max_id FROM roar_sku_cost_history GROUP BY sku) latest
       ON h.id = latest.max_id`
    )
    .all() as Array<Record<string, unknown>>;
  const costBySku = new Map<string, Record<string, unknown>>();
  for (const r of costRows) costBySku.set(String(r.sku), r);

  const products = db
    .prepare("SELECT id, sku, name_vi, category, price_vnd, inventory FROM products WHERE status = 'active' ORDER BY sku LIMIT 200")
    .all() as Array<{ id: number; sku: string; name_vi: string; category: string; price_vnd: number; inventory: number }>;

  return {
    batchesCount: safeCount(db, 'erp_roast_batches') + safeCount(db, 'roast_batches'),
    qcSheetsCount: safeCount(db, 'roast_qc_sheets'),
    fefoLotsCount: safeCount(db, 'fefo_warehouse_lots'),
    materialsCount: safeCount(db, 'roar_cafe_materials'),
    recipesCount: safeCount(db, 'roar_cafe_menu_recipes'),
    purchaseOrdersCount: safeCount(db, 'purchase_orders'),
    suppliersCount: safeCount(db, 'suppliers'),
    skuCosting: products.map((p) => {
      const c = costBySku.get(p.sku);
      return {
        sku: p.sku,
        nameVi: p.name_vi,
        category: p.category,
        retailPriceVnd: Number(p.price_vnd || 0),
        inventory: Number(p.inventory || 0),
        verifiedUnitCostVnd: c ? Number(c.unit_cost_vnd) : null,
        cogsLabel: c ? `${Number(c.unit_cost_vnd).toLocaleString('vi-VN')}₫` : 'Chưa có dữ liệu giá vốn',
        grossMarginPct:
          c && Number(p.price_vnd) > 0
            ? Number((((Number(p.price_vnd) - Number(c.unit_cost_vnd)) / Number(p.price_vnd)) * 100).toFixed(1))
            : null,
        batchCode: c ? String(c.batch_code || '') : '',
        evidenceNote: c ? String(c.evidence_note || '') : '',
      };
    }),
    generatedAt: new Date().toISOString(),
  };
}

/**
 * 10-Group Management Cockpit with STRICT separation between Gross Order Value,
 * Completed Orders, Recognized Revenue, Cash Collected, Refunded, AR, Verified COGS, Gross Profit,
 * Operating Expenses, and Net Profit (never fabricates profit when COGS is missing).
 */
export function getManagementCockpitSummary(
  db: Database.Database,
  filters?: { fromDate?: string; toDate?: string; branchId?: string; warehouseId?: string; channel?: string }
) {
  ensureAlpha3StableTables(db);
  const rec = getLiveReconciliationSummary(db);
  const prod = getProductionAndCostingSummary(db);
  const consistency = getMasterDataConsistency(db);

  // Compute Verified COGS ONLY for completed order items that actually have verified cost records
  const completedItems = db
    .prepare(
      `SELECT oi.sku, oi.quantity, oi.line_total_vnd
       FROM order_items oi
       INNER JOIN orders o ON o.id = oi.order_id
       LEFT JOIN roar_order_lifecycle lc ON lc.order_number = o.order_number
       WHERE o.order_status = 'Completed'
         ${filters?.channel ? 'AND lc.source_channel = ?' : ''}
         ${filters?.branchId ? 'AND lc.branch_id = ?' : ''}
         ${filters?.fromDate ? 'AND o.created_at >= ?' : ''}
         ${filters?.toDate ? 'AND o.created_at <= ?' : ''}`
    )
    .all(
      ...[
        ...(filters?.channel ? [filters.channel] : []),
        ...(filters?.branchId ? [filters.branchId] : []),
        ...(filters?.fromDate ? [filters.fromDate] : []),
        ...(filters?.toDate ? [filters.toDate] : []),
      ]
    ) as Array<{ sku: string; quantity: number; line_total_vnd: number }>;

  let verifiedCogsVnd = 0;
  let itemsWithVerifiedCost = 0;
  for (const it of completedItems) {
    const unitCost = getLatestVerifiedUnitCostVnd(db, it.sku);
    if (unitCost !== null) {
      verifiedCogsVnd += unitCost * Number(it.quantity || 0);
      itemsWithVerifiedCost++;
    }
  }
  const hasCompleteCogs = completedItems.length > 0 && itemsWithVerifiedCost === completedItems.length;
  const operatingExpenseVnd = Number(
    (db.prepare('SELECT COALESCE(SUM(amount_vnd), 0) AS s FROM roar_operating_expenses').get() as { s?: number })?.s || 0
  );

  return {
    filters: filters || {},
    financials: {
      grossOrderValueVnd: rec.grossOrderValueVnd,
      completedOrdersCount: rec.completedOrders,
      recognizedRevenueVnd: rec.recognizedRevenueVnd,
      cashCollectedNetVnd: rec.netCapturedVnd,
      refundedVnd: rec.totalRefundedVnd,
      accountsReceivableVnd: rec.accountsReceivableVnd,
      verifiedCogsVnd: hasCompleteCogs ? verifiedCogsVnd : null,
      cogsDisplayLabel: hasCompleteCogs
        ? `${verifiedCogsVnd.toLocaleString('vi-VN')}₫`
        : 'Chưa có dữ liệu giá vốn',
      grossProfitVnd: hasCompleteCogs ? rec.recognizedRevenueVnd - verifiedCogsVnd : null,
      operatingExpenseVnd,
      netProfitVnd: hasCompleteCogs ? rec.recognizedRevenueVnd - verifiedCogsVnd - operatingExpenseVnd : null,
    },
    groups: {
      sales: { totalOrders: rec.totalOrders, completedOrders: rec.completedOrders, cancelledOrReturned: rec.cancelledOrReturnedOrders },
      customers: { totalUsers: safeCount(db, 'users'), loyaltyNetPoints: rec.loyaltyNetLiabilityPoints },
      marketing: { activePromotions: safeCount(db, 'promotions'), socialflowChannels: safeCount(db, 'socialflow_channels') },
      inventory: {
        activeSkus: consistency.activeProductCount,
        activeReservations: rec.activeReservations,
        negativeInventory: consistency.negativeInventoryProducts,
      },
      production: {
        roastBatches: prod.batchesCount,
        qcSheets: prod.qcSheetsCount,
        fefoLots: prod.fefoLotsCount,
        verifiedCogsSkus: consistency.verifiedCogsSkuCount,
      },
      procurement: { suppliers: prod.suppliersCount, purchaseOrders: prod.purchaseOrdersCount },
      finance: {
        recognizedRevenueVnd: rec.recognizedRevenueVnd,
        netCashCollectedVnd: rec.netCapturedVnd,
        refundedVnd: rec.totalRefundedVnd,
        accountsReceivableVnd: rec.accountsReceivableVnd,
      },
      hr: { erpStaffAccounts: safeCount(db, 'users') },
      digitalEcosystem: { journalArticles: safeCount(db, 'journal_posts'), outboxPending: rec.outboxPendingCount },
      systemHealth: { ok: consistency.ok, duplicateSkus: consistency.duplicateSkuCount, orphanOrderItems: consistency.orphanOrderItems },
    },
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Registers orders created by legacy POST /api/orders into the canonical lifecycle,
 * order event log, and transactional outbox inside the caller's transaction (B01 parity).
 */
export function registerOrderInCanonicalLifecycle(
  db: Database.Database,
  params: {
    orderNumber: string;
    initialStatus?: string;
    sourceChannel?: OrderSourceChannel;
    tenantId?: string;
    companyId?: string;
    branchId?: string;
    warehouseId?: string;
    paymentPolicy?: 'prepaid' | 'cod' | 'b2b_credit';
    orderedQtyTotal?: number;
    totalVnd?: number;
    paymentMethod?: string;
    actorEmail?: string;
    eventMetadata?: Record<string, unknown>;
  }
): void {
  ensureAlpha3StableTables(db);
  const canonical = normalizeLegacyToCanonical(params.initialStatus || 'Pending');
  const channel: OrderSourceChannel = params.sourceChannel || 'web_shop';
  const tenantId = params.tenantId || 'roar_default';
  const companyId = params.companyId || 'roar-hq';
  const branchId = params.branchId || 'branch-hq';
  const warehouseId = params.warehouseId || 'wh-main';
  const policy = params.paymentPolicy || (params.paymentMethod === 'cod' ? 'cod' : params.paymentMethod === 'b2b_credit' ? 'b2b_credit' : 'prepaid');

  db.prepare(
    `INSERT OR IGNORE INTO roar_order_lifecycle (
      order_number, canonical_status, source_channel, tenant_id, company_id, branch_id, warehouse_id,
      payment_policy, ordered_qty_total
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(params.orderNumber, canonical, channel, tenantId, companyId, branchId, warehouseId, policy, Number(params.orderedQtyTotal || 0));

  recordOrderEvent(
    db,
    params.orderNumber,
    'Draft',
    canonical,
    'create_order_web',
    params.actorEmail || 'customer',
    '',
    {
      channel,
      paymentMethod: params.paymentMethod || policy,
      totalVnd: Number(params.totalVnd || 0),
      ...(params.eventMetadata || {}),
    }
  );

  emitDomainOutboxEvent(db, {
    eventId: `evt:order_created:${params.orderNumber}`,
    eventType: 'order.created',
    aggregateType: 'order',
    aggregateId: params.orderNumber,
    payload: {
      channel,
      source: 'legacy_checkout_unified_lifecycle',
      totalVnd: Number(params.totalVnd || 0),
      paymentMethod: params.paymentMethod || policy,
    },
  });
}

// ============================================================
// B03: Approved & Versioned Price Lists & Trade Policies
// ============================================================
export function createPriceListDraft(
  db: Database.Database,
  input: {
    code: string;
    name: string;
    channel?: string;
    customerGroup?: string;
    tenantId?: string;
    companyId?: string;
    effectiveFrom?: string;
    effectiveTo?: string;
    items: Array<{ sku: string; minQty?: number; maxQty?: number | null; unitPriceVnd?: number | null; discountPct?: number }>;
    actorEmail: string;
  }
) {
  ensureAlpha3StableTables(db);
  const code = String(input.code || '').trim().toUpperCase();
  const name = String(input.name || '').trim();
  if (!code || !name) throw new Error('Mã và tên bảng giá là bắt buộc.');
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new Error('Bảng giá phải có ít nhất 1 dòng SKU.');
  }
  const tx = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO roar_price_lists (code, name, channel, customer_group, tenant_id, company_id, effective_from, effective_to, status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?)`
      )
      .run(
        code,
        name,
        String(input.channel || 'all'),
        String(input.customerGroup || 'all'),
        String(input.tenantId || 'roar_default'),
        String(input.companyId || 'roar-hq'),
        String(input.effectiveFrom || ''),
        String(input.effectiveTo || ''),
        input.actorEmail
      );
    const plId = Number(info.lastInsertRowid);
    const insItem = db.prepare(
      `INSERT INTO roar_price_list_items (price_list_id, sku, min_qty, max_qty, unit_price_vnd, discount_pct)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const row of input.items) {
      const sku = String(row.sku || '').trim();
      const minQty = Math.max(1, Math.floor(Number(row.minQty || 1)));
      const maxQty = row.maxQty === null || row.maxQty === undefined ? null : Math.max(minQty, Math.floor(Number(row.maxQty)));
      const unitPrice = row.unitPriceVnd === null || row.unitPriceVnd === undefined ? null : Math.max(0, Math.round(Number(row.unitPriceVnd)));
      const discPct = Math.min(100, Math.max(0, Number(row.discountPct || 0)));
      if (!sku) throw new Error('SKU trong bảng giá không được trống.');
      insItem.run(plId, sku, minQty, maxQty, unitPrice, discPct);
    }
    return { id: plId, code, name, status: 'draft' as const, itemCount: input.items.length };
  });
  return tx();
}

export function approvePriceList(
  db: Database.Database,
  params: { priceListId: number; tenantId: string; companyId: string; isSuperAdmin: boolean; actorEmail: string }
) {
  ensureAlpha3StableTables(db);
  const pl = db.prepare('SELECT * FROM roar_price_lists WHERE id = ?').get(params.priceListId) as Record<string, unknown> | undefined;
  if (!pl) throw new Error('Không tìm thấy bảng giá.');
  if (!params.isSuperAdmin && (String(pl.tenant_id) !== params.tenantId || String(pl.company_id) !== params.companyId)) {
    throw new ForbiddenScopeError('Không có quyền phê duyệt bảng giá thuộc công ty khác.');
  }
  db.prepare(
    "UPDATE roar_price_lists SET status = 'approved', approved_by = ?, approved_at = datetime('now'), updated_at = datetime('now') WHERE id = ?"
  ).run(params.actorEmail, params.priceListId);
  return { id: params.priceListId, code: String(pl.code), status: 'approved' as const, approvedBy: params.actorEmail };
}

export function createAndOptionallyApproveTradePolicy(
  db: Database.Database,
  input: {
    code: string;
    name: string;
    customerGroup: string;
    channel?: string;
    discountPct: number;
    effectiveFrom?: string;
    effectiveTo?: string;
    tenantId: string;
    companyId: string;
    approveNow?: boolean;
    actorEmail: string;
  }
) {
  ensureAlpha3StableTables(db);
  const code = String(input.code || '').trim().toUpperCase();
  const name = String(input.name || '').trim();
  const pct = Number(input.discountPct);
  if (!code || !name) throw new Error('Mã và tên chính sách thương mại là bắt buộc.');
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) throw new Error('Tỷ lệ chiết khấu phải từ 0% đến 100%.');
  const status = input.approveNow ? 'approved' : 'draft';
  const info = db
    .prepare(
      `INSERT INTO roar_trade_policies (
        code, name, customer_group, channel, tenant_id, company_id, discount_pct, status,
        effective_from, effective_to, approved_by, approved_at, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      code,
      name,
      String(input.customerGroup || 'b2b_partner'),
      String(input.channel || 'all'),
      input.tenantId,
      input.companyId,
      pct,
      status,
      String(input.effectiveFrom || ''),
      String(input.effectiveTo || ''),
      input.approveNow ? input.actorEmail : '',
      input.approveNow ? new Date().toISOString() : '',
      input.actorEmail
    );
  return { id: Number(info.lastInsertRowid), code, name, discountPct: pct, status };
}

// ============================================================
// B04: B2B Credit Hold, Credit Notes, Aging & Statement
// ============================================================
export function setB2bCreditHold(
  db: Database.Database,
  params: {
    accountId: number;
    hold: boolean;
    reason: string;
    tenantId: string;
    companyId: string;
    isSuperAdmin: boolean;
    actorEmail: string;
  }
) {
  ensureAlpha3StableTables(db);
  const acc = db.prepare('SELECT * FROM roar_b2b_credit_accounts WHERE id = ?').get(params.accountId) as
    | Record<string, unknown>
    | undefined;
  if (!acc) throw new Error('Không tìm thấy tài khoản công nợ B2B.');
  if (!params.isSuperAdmin && (String(acc.tenant_id) !== params.tenantId || String(acc.company_id) !== params.companyId)) {
    throw new ForbiddenScopeError('Không có quyền khóa/mở hạn mức của công ty khác.');
  }
  db.prepare(
    "UPDATE roar_b2b_credit_accounts SET credit_hold = ?, credit_hold_reason = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(params.hold ? 1 : 0, String(params.reason || ''), params.actorEmail, params.accountId);
  return { id: params.accountId, creditHold: params.hold, reason: String(params.reason || '') };
}

export function issueB2bCreditNote(
  db: Database.Database,
  params: {
    accountId: number;
    orderNumber?: string;
    amountVnd: number;
    reason: string;
    tenantId: string;
    companyId: string;
    isSuperAdmin: boolean;
    actorEmail: string;
  }
) {
  ensureAlpha3StableTables(db);
  const amount = Math.round(Number(params.amountVnd));
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Giá trị Credit Note phải lớn hơn 0.');
  const reason = String(params.reason || '').trim();
  if (!reason) throw new Error('Bắt buộc nhập lý do phát hành Credit Note.');

  const tx = db.transaction(() => {
    const acc = db.prepare('SELECT * FROM roar_b2b_credit_accounts WHERE id = ?').get(params.accountId) as
      | Record<string, unknown>
      | undefined;
    if (!acc) throw new Error('Không tìm thấy tài khoản công nợ B2B.');
    if (!params.isSuperAdmin && (String(acc.tenant_id) !== params.tenantId || String(acc.company_id) !== params.companyId)) {
      throw new ForbiddenScopeError('Không có quyền phát hành Credit Note cho công ty khác.');
    }
    const creditNoteNumber = `CN-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    db.prepare(
      `INSERT INTO roar_credit_notes (
        credit_note_number, b2b_credit_account_id, order_number, amount_vnd, reason, status, tenant_id, company_id, actor_email
      ) VALUES (?, ?, ?, ?, ?, 'applied', ?, ?, ?)`
    ).run(
      creditNoteNumber,
      params.accountId,
      String(params.orderNumber || ''),
      amount,
      reason,
      String(acc.tenant_id),
      String(acc.company_id),
      params.actorEmail
    );
    db.prepare(
      "UPDATE roar_b2b_credit_accounts SET used_credit_vnd = MAX(0, used_credit_vnd - ?), updated_by = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(amount, params.actorEmail, params.accountId);

    const updated = db
      .prepare('SELECT credit_limit_vnd, used_credit_vnd FROM roar_b2b_credit_accounts WHERE id = ?')
      .get(params.accountId) as { credit_limit_vnd: number; used_credit_vnd: number };
    return {
      creditNoteNumber,
      accountId: params.accountId,
      amountVnd: amount,
      reason,
      remainingCreditVnd: Math.max(0, updated.credit_limit_vnd - updated.used_credit_vnd),
      usedCreditVnd: updated.used_credit_vnd,
    };
  });
  return tx();
}

export function getB2bCreditAgingAndStatement(
  db: Database.Database,
  params: { accountId: number; tenantId: string; companyId: string; isSuperAdmin: boolean }
) {
  ensureAlpha3StableTables(db);
  const acc = db.prepare('SELECT * FROM roar_b2b_credit_accounts WHERE id = ?').get(params.accountId) as
    | Record<string, unknown>
    | undefined;
  if (!acc) throw new Error('Không tìm thấy tài khoản công nợ B2B.');
  if (!params.isSuperAdmin && (String(acc.tenant_id) !== params.tenantId || String(acc.company_id) !== params.companyId)) {
    throw new ForbiddenScopeError('Không có quyền xem sao kê công nợ của công ty khác.');
  }
  const orders = db
    .prepare(
      `SELECT o.order_number, o.total, o.payment_status, o.order_status, o.created_at,
              lc.canonical_status, lc.due_date
       FROM roar_order_lifecycle lc
       INNER JOIN orders o ON o.order_number = lc.order_number
       WHERE lc.b2b_credit_account_id = ?
       ORDER BY o.id DESC LIMIT 100`
    )
    .all(params.accountId) as Array<{
    order_number: string;
    total: number;
    payment_status: string;
    order_status: string;
    created_at: string;
    canonical_status: string;
    due_date: string;
  }>;

  const creditNotes = db
    .prepare('SELECT * FROM roar_credit_notes WHERE b2b_credit_account_id = ? ORDER BY id DESC LIMIT 50')
    .all(params.accountId);

  const nowMs = Date.now();
  const agingBuckets = { currentNotDueVnd: 0, overdue1To30Vnd: 0, overdue31To60Vnd: 0, overdue61PlusVnd: 0 };
  for (const ord of orders) {
    if (['Cancelled', 'Returned', 'Refunded'].includes(ord.canonical_status)) continue;
    const pay = getOrderPaymentSummary(db, ord.order_number);
    if (pay.balanceDueVnd <= 0) continue;
    if (!ord.due_date) {
      agingBuckets.currentNotDueVnd += pay.balanceDueVnd;
      continue;
    }
    const daysOverdue = Math.floor((nowMs - new Date(ord.due_date).getTime()) / 86400_000);
    if (daysOverdue <= 0) agingBuckets.currentNotDueVnd += pay.balanceDueVnd;
    else if (daysOverdue <= 30) agingBuckets.overdue1To30Vnd += pay.balanceDueVnd;
    else if (daysOverdue <= 60) agingBuckets.overdue31To60Vnd += pay.balanceDueVnd;
    else agingBuckets.overdue61PlusVnd += pay.balanceDueVnd;
  }

  return {
    account: {
      id: Number(acc.id),
      companyName: String(acc.company_name),
      taxId: String(acc.tax_id || ''),
      creditLimitVnd: Number(acc.credit_limit_vnd || 0),
      usedCreditVnd: Number(acc.used_credit_vnd || 0),
      remainingCreditVnd: Math.max(0, Number(acc.credit_limit_vnd || 0) - Number(acc.used_credit_vnd || 0)),
      paymentTermsDays: Number(acc.payment_terms_days || 30),
      status: String(acc.status),
      creditHold: Number(acc.credit_hold || 0) === 1,
      creditHoldReason: String(acc.credit_hold_reason || ''),
    },
    agingBuckets,
    orders,
    creditNotes,
    generatedAt: new Date().toISOString(),
  };
}

// ============================================================
// D02 / D03 / D04: Role-Scoped Intelligence & AOP Summary
// ============================================================
export function getExecutiveIntelligenceSummary(
  db: Database.Database,
  options: { hasFinanceAccess: boolean; hasCogsAccess: boolean }
) {
  ensureAlpha3StableTables(db);
  const currentMonth = new Date().toISOString().slice(0, 7);
  const cockpit = options.hasFinanceAccess ? getManagementCockpitSummary(db) : null;
  const prod = getProductionAndCostingSummary(db);
  const consistency = getMasterDataConsistency(db);
  const aop = db
    .prepare('SELECT * FROM roar_aop_targets WHERE period_month = ? ORDER BY id DESC LIMIT 1')
    .get(currentMonth) as
    | { period_month: string; revenue_target_vnd: number; gross_margin_target_pct: number | null; opex_budget_vnd: number }
    | undefined;

  const actualRevenueVnd = cockpit ? cockpit.financials.recognizedRevenueVnd : null;
  const budgetRevenueVnd = aop ? Number(aop.revenue_target_vnd) : null;
  const varianceRevenueVnd =
    actualRevenueVnd !== null && budgetRevenueVnd !== null ? actualRevenueVnd - budgetRevenueVnd : null;

  return {
    periodMonth: currentMonth,
    executive: options.hasFinanceAccess
      ? {
          access: 'granted',
          aopConfigured: Boolean(aop),
          aopStatusLabel: aop ? 'Đã cấu hình kế hoạch AOP' : 'Chưa có kế hoạch AOP/Budget trong cơ sở dữ liệu',
          revenueTargetVnd: budgetRevenueVnd,
          actualRecognizedRevenueVnd: actualRevenueVnd,
          revenueVarianceVnd: varianceRevenueVnd,
          opexBudgetVnd: aop ? Number(aop.opex_budget_vnd) : null,
          actualOpexVnd: cockpit ? cockpit.financials.operatingExpenseVnd : null,
          cogsVnd: options.hasCogsAccess ? cockpit?.financials.verifiedCogsVnd ?? null : null,
          cogsLabel: options.hasCogsAccess
            ? cockpit?.financials.cogsDisplayLabel || 'Chưa có dữ liệu giá vốn'
            : 'Bị ẩn theo phân quyền RBAC',
          sourceType: 'actual' as const,
          forecastNote: 'Chưa có dữ liệu dự báo doanh thu đã kiểm định (không tự suy diễn KPI).',
        }
      : {
          access: 'restricted',
          note: 'Tài khoản chưa được cấp quyền view_financial_reports nên không hiển thị số liệu tài chính/AOP.',
        },
    coffeeIntelligence: {
      sourceType: 'actual' as const,
      roastBatchesCount: prod.batchesCount,
      qcSheetsCount: prod.qcSheetsCount,
      fefoLotsCount: prod.fefoLotsCount,
      materialsCount: prod.materialsCount,
      recipesAndBomCount: prod.recipesCount,
      suppliersCount: prod.suppliersCount,
      purchaseOrdersCount: prod.purchaseOrdersCount,
      verifiedCogsSkus: consistency.verifiedCogsSkuCount,
      activeSkus: consistency.activeProductCount,
      greenBeanForecastNote:
        'Dữ liệu giá thị trường cà phê là nguồn tham khảo (forecast/assumption) — tách biệt hoàn toàn với giá vốn thực tế trong roar_sku_cost_history.',
    },
    marketingIntelligence: {
      sourceType: 'actual' as const,
      promotionsCount: safeCount(db, 'promotions'),
      socialflowChannelsCount: safeCount(db, 'socialflow_channels'),
      journalArticlesCount: safeCount(db, 'journal_posts'),
      registeredUsersCount: safeCount(db, 'users'),
      autoPublishEnabled: false,
      paidAdsAutomationEnabled: false,
      policyNote: 'AI chỉ đề xuất nội dung/kịch bản ở chế độ nháp; không tự động đăng bài hoặc chạy quảng cáo trả phí.',
    },
    generatedAt: new Date().toISOString(),
  };
}
