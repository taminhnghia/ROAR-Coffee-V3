/**
 * ROAR DOS 4.0 Alpha 3 Stable — Real SQLite Domain Services
 *
 * Implements Functional-First, Low-Cost, Non-Destructive business integrity
 * directly on the existing SQLite database (no PostgreSQL/Redis required):
 * - Operating Mode detection (preview / demo / operating)
 * - Master Data Hub & Single Source of Truth across all 19 groups
 * - Transactional Inventory reserve / release / issue / return-restore
 * - Idempotent Payment Ledger & Revenue Reconciliation
 * - Append-only Loyalty Ledger sync (prevents duplicate award/reversal)
 * - Idempotent Domain Outbox events
 * - Server-authoritative Pricing Engine
 */

import crypto from 'node:crypto';
import type Database from 'better-sqlite3';

export type OperatingMode = 'preview' | 'demo' | 'operating';

export interface OperatingModeStatus {
  mode: OperatingMode;
  labelVi: string;
  descriptionVi: string;
  isProductionEnv: boolean;
  hasStrongAuthSecret: boolean;
  demoSwitchDisabled: boolean;
  persistentStorageConfigured: boolean;
  storageEngine: 'sqlite_single_file';
  serverlessEphemeralWarning: boolean;
  deferredServicesActive: false;
  checkedAt: string;
}

export function getOperatingModeStatus(options?: {
  isExternalDataDir?: boolean;
  isAuthSecretConfigured?: boolean;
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

  let mode: OperatingMode = 'preview';
  let labelVi = 'Preview Mode (Dùng thử / Phát triển)';
  let descriptionVi =
    'Ứng dụng đang chạy ở môi trường phát triển hoặc chưa cấu hình đầy đủ ổ đĩa bền vững và secret sản xuất. Không dùng để ghi nhận giao dịch thật.';

  if (!demoSwitchDisabled) {
    mode = isProd ? 'demo' : 'preview';
    if (isProd) {
      labelVi = 'Demo Mode (Bật chuyển đổi tài khoản demo)';
      descriptionVi =
        'ROAR_ERP_DISABLE_DEMO_SWITCH chưa đặt thành true. Chỉ phục vụ trình diễn nội bộ; không dùng với dữ liệu kinh doanh thực tế.';
    }
  } else if (isProd && authSecretOk && externalDir && !isVercelServerless) {
    mode = 'operating';
    labelVi = 'Operating Mode (Vận hành thực tế)';
    descriptionVi =
      'Đã bật đầy đủ bảo mật AUTH_SECRET, khóa demo switch và lưu trữ SQLite trên ổ đĩa bền vững.';
  } else if (isProd) {
    mode = 'preview';
    labelVi = 'Preview Mode (Chưa đủ điều kiện lưu trữ bền vững)';
    descriptionVi =
      'Thiếu ổ đĩa bền vững ROAR_DATA_DIR, AUTH_SECRET (>= 32 ký tự), hoặc đang chạy trên serverless filesystem tạm. Vui lòng hoàn tất cấu hình trước khi vận hành thật.';
  }

  return {
    mode,
    labelVi,
    descriptionVi,
    isProductionEnv: isProd,
    hasStrongAuthSecret: authSecretOk,
    demoSwitchDisabled,
    persistentStorageConfigured: externalDir && !isVercelServerless,
    storageEngine: 'sqlite_single_file',
    serverlessEphemeralWarning: isVercelServerless || (!externalDir && isProd),
    deferredServicesActive: false,
    checkedAt: new Date().toISOString(),
  };
}

/**
 * Ensures lightweight, non-destructive Alpha 3 Stable integrity tables exist.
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
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roar_inventory_reservations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reservation_key TEXT NOT NULL UNIQUE,
      order_number TEXT NOT NULL,
      product_id INTEGER NOT NULL REFERENCES products(id),
      sku TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK(quantity > 0),
      status TEXT NOT NULL DEFAULT 'reserved' CHECK(status IN ('reserved', 'issued', 'released')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_roar_res_order ON roar_inventory_reservations(order_number, status);
    CREATE INDEX IF NOT EXISTS idx_roar_res_prod ON roar_inventory_reservations(product_id, status);

    CREATE TABLE IF NOT EXISTS roar_payment_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      idempotency_key TEXT NOT NULL UNIQUE,
      order_number TEXT NOT NULL,
      amount_vnd INTEGER NOT NULL CHECK(amount_vnd > 0),
      method TEXT NOT NULL,
      direction TEXT NOT NULL DEFAULT 'capture' CHECK(direction IN ('capture', 'refund')),
      reference_code TEXT NOT NULL DEFAULT '',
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
  `);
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

export interface MasterDataSourceEntry {
  group: string;
  primaryTable: string;
  recordCount: number;
  ownerModule: string;
  notes: string;
}

export function getMasterDataSummary(db: Database.Database): {
  totalGroups: number;
  groups: MasterDataSourceEntry[];
  generatedAt: string;
} {
  const spec: Array<Omit<MasterDataSourceEntry, 'recordCount'>> = [
    { group: 'Product', primaryTable: 'products', ownerModule: 'CMS/ERP Catalog', notes: 'Nguồn chính cho cả Website, Shop, POS & Báo cáo' },
    { group: 'SKU', primaryTable: 'products', ownerModule: 'CMS/ERP Catalog', notes: 'Ràng buộc UNIQUE trên products.sku' },
    { group: 'Product Variant', primaryTable: 'products', ownerModule: 'CMS/ERP Catalog', notes: 'variants_json đồng bộ chuẩn theo SKU cha' },
    { group: 'Price List', primaryTable: 'products', ownerModule: 'Pricing Engine', notes: 'price_vnd + pricing_tiers_json — không tự ghi đè giá hiện có' },
    { group: 'Customer', primaryTable: 'users', ownerModule: 'CRM / Auth', notes: 'Khách hàng thành viên & B2B trên users (role=customer)' },
    { group: 'Supplier', primaryTable: 'suppliers', ownerModule: 'Procurement / ERP', notes: 'Danh bạ nhà cung cấp nhân xanh & bao bì' },
    { group: 'Warehouse', primaryTable: 'fefo_warehouse_lots', ownerModule: 'WMS / Kho', notes: 'Lô kho FEFO; kho chi nhánh tại roar_cafe_store_inventory' },
    { group: 'Inventory', primaryTable: 'inventory_logs', ownerModule: 'WMS / Kho', notes: 'Nhật ký biến động + giữ chỗ roar_inventory_reservations' },
    { group: 'Sales Order', primaryTable: 'orders', ownerModule: 'OMS / Web / ERP', notes: 'Một bảng orders duy nhất + order_items + chống trùng idempotency' },
    { group: 'Purchase Order', primaryTable: 'purchase_orders', ownerModule: 'Procurement / ERP', notes: 'Đơn mua hàng nhà cung cấp' },
    { group: 'Payment', primaryTable: 'roar_payment_ledger', ownerModule: 'Finance / Treasury', notes: 'Sổ thu/hoàn tiền bất biến chống ghi nhận trùng' },
    { group: 'Promotion', primaryTable: 'promotions', ownerModule: 'Marketing / Pricing', notes: 'Mã giảm giá kiểm tra giới hạn & giá trị đơn tối thiểu trên server' },
    { group: 'Loyalty', primaryTable: 'points_ledger', ownerModule: 'CRM / Membership', notes: 'Sổ cái điểm append-only + guard chống cộng/trừ trùng đơn' },
    { group: 'Sales Channel', primaryTable: 'socialflow_channels', ownerModule: 'Omnichannel', notes: 'Web, POS, B2B & SocialFlow channels' },
    { group: 'Company', primaryTable: 'erp_workspace_state', ownerModule: 'ERP Governance', notes: 'Thông tin pháp nhân/đa công ty (chế độ single-SQLite)' },
    { group: 'Branch', primaryTable: 'cafe_chain_branches', ownerModule: 'Cafe Chain / POS', notes: 'Chi nhánh & cửa hàng vận hành' },
    { group: 'User', primaryTable: 'users', ownerModule: 'Auth / Security', notes: 'Hash scrypt an toàn; không lưu mật khẩu plaintext' },
    { group: 'Role', primaryTable: 'users', ownerModule: 'RBAC / Security', notes: 'role + admin_role (deny-by-default)' },
    { group: 'Permission', primaryTable: 'users', ownerModule: 'RBAC / Security', notes: 'admin_permissions_json; không tự động nâng quyền super_admin' },
  ];

  const groups: MasterDataSourceEntry[] = spec.map((s) => ({
    ...s,
    recordCount: safeCount(db, s.primaryTable),
  }));

  return {
    totalGroups: groups.length,
    groups,
    generatedAt: new Date().toISOString(),
  };
}

export interface ConsistencyReport {
  ok: boolean;
  negativeInventoryProducts: number;
  missingPriceActiveProducts: number;
  duplicateSkuCount: number;
  orphanOrderItems: number;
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
        .prepare(
          'SELECT COUNT(*) AS c FROM order_items oi LEFT JOIN orders o ON o.id = oi.order_id WHERE o.id IS NULL'
        )
        .get() as { c?: number }
    )?.c || 0
  );
  const negativeWalletUsers = Number(
    (db.prepare('SELECT COUNT(*) AS c FROM users WHERE wallet_balance_vnd < 0').get() as { c?: number })?.c || 0
  );
  const negativeLoyaltyUsers = Number(
    (
      db
        .prepare(
          'SELECT COUNT(*) AS c FROM (SELECT user_id, SUM(points) AS bal FROM points_ledger GROUP BY user_id HAVING bal < 0)'
        )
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
    cogsCoverageNote:
      'Bảng products SQLite hiện chưa lưu trường giá vốn chuẩn hóa (COGS). Hệ thống giữ nguyên nguyên tắc không tự suy diễn giá vốn khi chưa có dữ liệu thực.',
    negativeWalletUsers,
    negativeLoyaltyUsers,
    unbalancedOrdersPaidWithoutLedger,
    checkedAt: new Date().toISOString(),
  };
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

export function calculateAuthoritativeOrderQuote(
  db: Database.Database,
  input: {
    items: Array<{ sku?: string; productId?: number; quantity: number }>;
    voucherCode?: string;
  }
): {
  currency: 'VND';
  items: Array<{
    productId: number;
    sku: string;
    nameVi: string;
    unitPriceVnd: number;
    quantity: number;
    lineTotalVnd: number;
    availableInventory: number;
  }>;
  subtotalVnd: number;
  discountVnd: number;
  shippingFeeVnd: number;
  totalVnd: number;
  appliedVoucher: string | null;
  cogsStatus: 'unknown_not_inferred';
} {
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new Error('Giỏ hàng phải có ít nhất 1 sản phẩm.');
  }
  const items: Array<{
    productId: number;
    sku: string;
    nameVi: string;
    unitPriceVnd: number;
    quantity: number;
    lineTotalVnd: number;
    availableInventory: number;
  }> = [];
  let subtotalVnd = 0;

  for (const raw of input.items) {
    const qty = Math.floor(Number(raw.quantity));
    if (!Number.isFinite(qty) || qty <= 0 || qty > 10000) {
      throw new Error('Số lượng sản phẩm không hợp lệ.');
    }
    const product = (
      raw.productId
        ? db.prepare('SELECT id, sku, name_vi, price_vnd, inventory, status FROM products WHERE id = ?').get(raw.productId)
        : raw.sku
          ? db.prepare('SELECT id, sku, name_vi, price_vnd, inventory, status FROM products WHERE sku = ?').get(String(raw.sku))
          : null
    ) as
      | { id: number; sku: string; name_vi: string; price_vnd: number; inventory: number; status: string }
      | undefined;

    if (!product) {
      throw new Error(`Không tìm thấy sản phẩm (${raw.sku || raw.productId}).`);
    }
    const unitPriceVnd = Number(product.price_vnd || 0);
    if (!Number.isFinite(unitPriceVnd) || unitPriceVnd < 0) {
      throw new Error(`Sản phẩm ${product.sku} chưa có giá bán hợp lệ.`);
    }
    const lineTotalVnd = unitPriceVnd * qty;
    subtotalVnd += lineTotalVnd;
    items.push({
      productId: product.id,
      sku: product.sku,
      nameVi: product.name_vi,
      unitPriceVnd,
      quantity: qty,
      lineTotalVnd,
      availableInventory: Number(product.inventory || 0),
    });
  }

  let discountVnd = 0;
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
        }
      | undefined;
    if (promo && subtotalVnd >= Number(promo.min_order_value || 0) && promo.used_count < promo.usage_limit) {
      appliedVoucher = promo.code;
      if (promo.discount_type === 'percent') {
        const rawDisc = Math.round((subtotalVnd * Number(promo.discount_value || 0)) / 100);
        const cap = Number(promo.max_discount || 0);
        discountVnd = cap > 0 ? Math.min(rawDisc, cap) : rawDisc;
      } else if (promo.discount_type === 'fixed') {
        discountVnd = Math.min(subtotalVnd, Number(promo.discount_value || 0));
      } else if (promo.discount_type === 'free_shipping') {
        freeShip = true;
      }
    }
  }

  const shippingFeeVnd = freeShip || subtotalVnd >= 500_000 ? 0 : 30_000;
  const totalVnd = Math.max(0, subtotalVnd - discountVnd + shippingFeeVnd);

  return {
    currency: 'VND',
    items,
    subtotalVnd,
    discountVnd,
    shippingFeeVnd,
    totalVnd,
    appliedVoucher,
    cogsStatus: 'unknown_not_inferred',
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
    if (order.order_status === 'Cancelled' || order.order_status === 'Returned') {
      throw new Error('Không thể giữ hàng cho đơn đã hủy/hoàn.');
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
      if (existing && (existing.status === 'reserved' || existing.status === 'issued')) {
        continue;
      }

      const prod = db.prepare('SELECT id, sku, inventory FROM products WHERE id = ?').get(item.product_id) as
        | { id: number; sku: string; inventory: number }
        | undefined;
      if (!prod) throw new Error(`Không tìm thấy SKU ${item.sku}.`);

      const alreadyReserved = getReservedQuantityForProduct(db, item.product_id);
      const available = Number(prod.inventory || 0) - alreadyReserved;
      if (available < item.quantity) {
        throw new Error(`Không đủ tồn kho khả dụng cho ${item.sku} (cần ${item.quantity}, còn ${available}).`);
      }

      if (existing && existing.status === 'released') {
        db.prepare(
          "UPDATE roar_inventory_reservations SET status = 'reserved', quantity = ?, updated_at = datetime('now') WHERE id = ?"
        ).run(item.quantity, existing.id);
      } else {
        db.prepare(
          `INSERT INTO roar_inventory_reservations (reservation_key, order_number, product_id, sku, quantity, status)
           VALUES (?, ?, ?, ?, ?, 'reserved')`
        ).run(key, orderNumber, item.product_id, item.sku, item.quantity);
      }
      created++;
    }

    if (created > 0) {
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
    if (order.order_status === 'Cancelled' || order.order_status === 'Returned') {
      throw new Error('Không thể xuất kho cho đơn đã hủy/hoàn.');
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
      if (existing?.status === 'issued') {
        continue;
      }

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
        db.prepare(
          "UPDATE roar_inventory_reservations SET status = 'issued', updated_at = datetime('now') WHERE id = ?"
        ).run(existing.id);
      } else {
        db.prepare(
          `INSERT INTO roar_inventory_reservations (reservation_key, order_number, product_id, sku, quantity, status)
           VALUES (?, ?, ?, ?, ?, 'issued')`
        ).run(key, orderNumber, item.product_id, item.sku, item.quantity);
      }
      issued++;
    }

    if (issued > 0) {
      db.prepare("UPDATE orders SET order_status = 'Processing', updated_at = datetime('now') WHERE order_number = ? AND order_status IN ('Pending', 'Confirmed')").run(orderNumber);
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

export function recordOrderPayment(
  db: Database.Database,
  params: {
    orderNumber: string;
    amountVnd: number;
    method: string;
    idempotencyKey: string;
    referenceCode?: string;
    actorEmail: string;
  }
): { orderNumber: string; duplicate: boolean; totalPaidVnd: number; paymentStatus: string } {
  ensureAlpha3StableTables(db);
  const amount = Math.round(Number(params.amountVnd));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Số tiền thanh toán phải lớn hơn 0.');
  }
  const key = String(params.idempotencyKey || '').trim();
  if (!key) {
    throw new Error('Thiếu idempotencyKey thanh toán.');
  }

  const run = db.transaction(() => {
    const order = db
      .prepare('SELECT id, order_number, total, payment_status FROM orders WHERE order_number = ?')
      .get(params.orderNumber) as
      | { id: number; order_number: string; total: number; payment_status: string }
      | undefined;
    if (!order) throw new Error('Không tìm thấy đơn hàng.');

    const insert = db
      .prepare(
        `INSERT OR IGNORE INTO roar_payment_ledger (idempotency_key, order_number, amount_vnd, method, direction, reference_code, actor_email)
         VALUES (?, ?, ?, ?, 'capture', ?, ?)`
      )
      .run(key, params.orderNumber, amount, params.method || 'bank_transfer', params.referenceCode || '', params.actorEmail);

    const paidRow = db
      .prepare(
        "SELECT COALESCE(SUM(CASE WHEN direction='capture' THEN amount_vnd ELSE -amount_vnd END), 0) AS net FROM roar_payment_ledger WHERE order_number = ?"
      )
      .get(params.orderNumber) as { net?: number };
    const totalPaidVnd = Number(paidRow?.net || 0);
    const paymentStatus = totalPaidVnd >= Number(order.total || 0) ? 'paid' : totalPaidVnd > 0 ? 'partial' : 'awaiting_payment';

    if (insert.changes > 0) {
      db.prepare("UPDATE orders SET payment_status = ?, updated_at = datetime('now') WHERE order_number = ?").run(
        paymentStatus,
        params.orderNumber
      );
      emitDomainOutboxEvent(db, {
        eventId: `evt:payment:${key}`,
        eventType: 'payment.captured',
        aggregateType: 'order',
        aggregateId: params.orderNumber,
        payload: { amountVnd: amount, method: params.method, totalPaidVnd, paymentStatus, actorEmail: params.actorEmail },
      });
    }

    return { orderNumber: params.orderNumber, duplicate: insert.changes === 0, totalPaidVnd, paymentStatus };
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
    if (!order || !order.user_id) {
      return { awarded: false, points: 0, duplicate: false };
    }
    const points = Math.max(0, Math.floor(Number(order.total || 0) / 10_000));
    if (points <= 0) {
      return { awarded: false, points: 0, duplicate: false };
    }

    const guardKey = `earn:${orderNumber}`;
    const guard = db
      .prepare(
        `INSERT OR IGNORE INTO roar_loyalty_order_guards (guard_key, order_number, user_id, action, points)
         VALUES (?, ?, ?, 'earn', ?)`
      )
      .run(guardKey, orderNumber, order.user_id, points);
    if (guard.changes === 0) {
      return { awarded: false, points, duplicate: true };
    }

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

export function cancelOrReturnOrder(
  db: Database.Database,
  params: {
    orderNumber: string;
    targetStatus: 'Cancelled' | 'Returned';
    reason: string;
    actorEmail: string;
  }
): {
  orderNumber: string;
  targetStatus: 'Cancelled' | 'Returned';
  restoredLines: number;
  releasedReservations: number;
  reversedPoints: number;
  refundedVnd: number;
} {
  ensureAlpha3StableTables(db);
  const run = db.transaction(() => {
    const order = db
      .prepare('SELECT id, user_id, order_number, order_status, points_awarded FROM orders WHERE order_number = ?')
      .get(params.orderNumber) as
      | { id: number; user_id: number | null; order_number: string; order_status: string; points_awarded: number }
      | undefined;
    if (!order) throw new Error('Không tìm thấy đơn hàng.');

    const resRows = db
      .prepare('SELECT * FROM roar_inventory_reservations WHERE order_number = ?')
      .all(params.orderNumber) as Array<{
      id: number;
      product_id: number;
      sku: string;
      quantity: number;
      status: string;
    }>;

    let restoredLines = 0;
    let releasedReservations = 0;

    for (const resRow of resRows) {
      if (resRow.status === 'reserved') {
        db.prepare(
          "UPDATE roar_inventory_reservations SET status = 'released', updated_at = datetime('now') WHERE id = ?"
        ).run(resRow.id);
        releasedReservations++;
      } else if (resRow.status === 'issued') {
        const prod = db.prepare('SELECT id, sku, name_vi, inventory FROM products WHERE id = ?').get(resRow.product_id) as
          | { id: number; sku: string; name_vi: string; inventory: number }
          | undefined;
        if (prod) {
          const prevQty = Number(prod.inventory || 0);
          const newQty = prevQty + resRow.quantity;
          db.prepare('UPDATE products SET inventory = ? WHERE id = ?').run(newQty, resRow.product_id);
          db.prepare(
            `INSERT INTO inventory_logs (product_id, sku, product_name, delta, previous_qty, new_qty, reason, note, actor_email)
             VALUES (?, ?, ?, ?, ?, ?, 'order_return_restore', ?, ?)`
          ).run(
            resRow.product_id,
            prod.sku,
            prod.name_vi,
            resRow.quantity,
            prevQty,
            newQty,
            `Hoàn tồn kho (${params.targetStatus}) đơn ${params.orderNumber}: ${params.reason || ''}`,
            params.actorEmail
          );
          restoredLines++;
        }
        db.prepare(
          "UPDATE roar_inventory_reservations SET status = 'released', updated_at = datetime('now') WHERE id = ?"
        ).run(resRow.id);
      }
    }

    let reversedPoints = 0;
    if (order.user_id && Number(order.points_awarded || 0) > 0) {
      const revKey = `reverse:${params.orderNumber}`;
      const revGuard = db
        .prepare(
          `INSERT OR IGNORE INTO roar_loyalty_order_guards (guard_key, order_number, user_id, action, points)
           VALUES (?, ?, ?, 'reverse', ?)`
        )
        .run(revKey, params.orderNumber, order.user_id, Number(order.points_awarded));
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

    const paidNet = Number(
      (
        db
          .prepare(
            "SELECT COALESCE(SUM(CASE WHEN direction='capture' THEN amount_vnd ELSE -amount_vnd END), 0) AS net FROM roar_payment_ledger WHERE order_number = ?"
          )
          .get(params.orderNumber) as { net?: number }
      )?.net || 0
    );
    let refundedVnd = 0;
    if (paidNet > 0) {
      const refundKey = `refund:${params.orderNumber}`;
      const refIns = db
        .prepare(
          `INSERT OR IGNORE INTO roar_payment_ledger (idempotency_key, order_number, amount_vnd, method, direction, reference_code, actor_email)
           VALUES (?, ?, ?, 'refund', 'refund', ?, ?)`
        )
        .run(refundKey, params.orderNumber, paidNet, params.reason || params.targetStatus, params.actorEmail);
      if (refIns.changes > 0) refundedVnd = paidNet;
    }

    db.prepare(
      "UPDATE orders SET order_status = ?, payment_status = CASE WHEN ? > 0 THEN 'refunded' ELSE payment_status END, updated_at = datetime('now') WHERE order_number = ?"
    ).run(params.targetStatus, refundedVnd, params.orderNumber);

    emitDomainOutboxEvent(db, {
      eventId: `evt:${params.targetStatus.toLowerCase()}:${params.orderNumber}`,
      eventType: `order.${params.targetStatus.toLowerCase()}`,
      aggregateType: 'order',
      aggregateId: params.orderNumber,
      payload: { restoredLines, releasedReservations, reversedPoints, refundedVnd, reason: params.reason, actorEmail: params.actorEmail },
    });

    return {
      orderNumber: params.orderNumber,
      targetStatus: params.targetStatus,
      restoredLines,
      releasedReservations,
      reversedPoints,
      refundedVnd,
    };
  });

  return run();
}

export function getLiveReconciliationSummary(db: Database.Database): {
  totalOrders: number;
  completedOrders: number;
  cancelledOrReturnedOrders: number;
  grossRevenueVnd: number;
  netCapturedVnd: number;
  totalRefundedVnd: number;
  loyaltyNetLiabilityPoints: number;
  activeReservations: number;
  outboxPendingCount: number;
  cogsStatus: 'unknown_not_inferred';
  generatedAt: string;
} {
  ensureAlpha3StableTables(db);
  const orderStats = db
    .prepare(
      `SELECT
        COUNT(*) AS totalOrders,
        COALESCE(SUM(CASE WHEN order_status = 'Completed' THEN 1 ELSE 0 END), 0) AS completedOrders,
        COALESCE(SUM(CASE WHEN order_status IN ('Cancelled','Returned') THEN 1 ELSE 0 END), 0) AS cancelledOrReturnedOrders,
        COALESCE(SUM(CASE WHEN order_status NOT IN ('Cancelled','Returned') THEN total ELSE 0 END), 0) AS grossRevenueVnd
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

  const loyaltyNetLiabilityPoints = Number(
    (db.prepare('SELECT COALESCE(SUM(points), 0) AS p FROM points_ledger').get() as { p?: number })?.p || 0
  );
  const activeReservations = Number(
    (
      db.prepare("SELECT COUNT(*) AS c FROM roar_inventory_reservations WHERE status = 'reserved'").get() as {
        c?: number;
      }
    )?.c || 0
  );
  const outboxPendingCount = Number(
    (db.prepare("SELECT COUNT(*) AS c FROM roar_domain_outbox WHERE status = 'pending'").get() as { c?: number })?.c ||
      0
  );

  return {
    totalOrders: Number(orderStats?.totalOrders || 0),
    completedOrders: Number(orderStats?.completedOrders || 0),
    cancelledOrReturnedOrders: Number(orderStats?.cancelledOrReturnedOrders || 0),
    grossRevenueVnd: Number(orderStats?.grossRevenueVnd || 0),
    netCapturedVnd: Number(payStats?.captured || 0) - Number(payStats?.refunded || 0),
    totalRefundedVnd: Number(payStats?.refunded || 0),
    loyaltyNetLiabilityPoints,
    activeReservations,
    outboxPendingCount,
    cogsStatus: 'unknown_not_inferred',
    generatedAt: new Date().toISOString(),
  };
}
