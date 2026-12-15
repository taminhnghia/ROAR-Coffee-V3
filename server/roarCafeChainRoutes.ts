import crypto from 'node:crypto';
import type express from 'express';
import type Database from 'better-sqlite3';
import type { AuthedRequest } from './auth';

export interface RoarCafeChainDeps {
  app: express.Express;
  db: Database.Database;
  requireAuth: express.RequestHandler;
  requireOrdersPermission: express.RequestHandler;
  logAudit: (
    userId: number | null,
    email: string,
    action: string,
    targetType: string,
    targetId: string | number,
    details: Record<string, unknown>
  ) => void;
}

export interface MaterialSeed {
  materialCode: string;
  nameVi: string;
  category: 'coffee' | 'dairy' | 'syrup' | 'packaging' | 'topping';
  baseUnit: 'g' | 'ml' | 'cái';
  packLabel: string;
  conversionFactor: number; // how many baseUnit inside 1 HQ order pack
  packPriceVnd: number;
  defaultMinStockBase: number;
  defaultInitialStockBase: number;
}

const DEFAULT_MATERIALS: MaterialSeed[] = [
  {
    materialCode: 'MAT-ESP-BLEND',
    nameVi: 'Hạt ROAR Espresso Blend (70R/30A)',
    category: 'coffee',
    baseUnit: 'g',
    packLabel: 'Túi 1kg',
    conversionFactor: 1000,
    packPriceVnd: 235000,
    defaultMinStockBase: 3000,
    defaultInitialStockBase: 8000,
  },
  {
    materialCode: 'MAT-PHIN-ROBUSTA',
    nameVi: 'Cà Phê Phin Fine Robusta Đắk Lắk',
    category: 'coffee',
    baseUnit: 'g',
    packLabel: 'Túi 1kg',
    conversionFactor: 1000,
    packPriceVnd: 210000,
    defaultMinStockBase: 3000,
    defaultInitialStockBase: 7000,
  },
  {
    materialCode: 'MAT-ARABICA-CD',
    nameVi: 'Arabica Cầu Đất (Cold Brew / Specialty)',
    category: 'coffee',
    baseUnit: 'g',
    packLabel: 'Túi 1kg',
    conversionFactor: 1000,
    packPriceVnd: 340000,
    defaultMinStockBase: 1500,
    defaultInitialStockBase: 3000,
  },
  {
    materialCode: 'MAT-CONDENSED-MILK',
    nameVi: 'Sữa Đặc Pha Chế Chuyên Dụng',
    category: 'dairy',
    baseUnit: 'ml',
    packLabel: 'Thùng 12 hộp (12L)',
    conversionFactor: 12000,
    packPriceVnd: 540000,
    defaultMinStockBase: 3000,
    defaultInitialStockBase: 9000,
  },
  {
    materialCode: 'MAT-FRESH-MILK',
    nameVi: 'Sữa Tươi Thanh Trùng Barista',
    category: 'dairy',
    baseUnit: 'ml',
    packLabel: 'Thùng 12 hộp (12L)',
    conversionFactor: 12000,
    packPriceVnd: 420000,
    defaultMinStockBase: 4000,
    defaultInitialStockBase: 12000,
  },
  {
    materialCode: 'MAT-SYRUP-SUGAR',
    nameVi: 'Nước Đường & Syrup Nền ROAR',
    category: 'syrup',
    baseUnit: 'ml',
    packLabel: 'Can 5 Lít',
    conversionFactor: 5000,
    packPriceVnd: 165000,
    defaultMinStockBase: 1500,
    defaultInitialStockBase: 5000,
  },
  {
    materialCode: 'MAT-MATCHA-POWDER',
    nameVi: 'Bột Matcha Uji Ceremonial',
    category: 'topping',
    baseUnit: 'g',
    packLabel: 'Gói 500g',
    conversionFactor: 500,
    packPriceVnd: 390000,
    defaultMinStockBase: 300,
    defaultInitialStockBase: 1000,
  },
  {
    materialCode: 'MAT-CUP-16OZ',
    nameVi: 'Ly Nhựa PET 16oz In Logo ROAR',
    category: 'packaging',
    baseUnit: 'cái',
    packLabel: 'Cây 50 ly',
    conversionFactor: 50,
    packPriceVnd: 65000,
    defaultMinStockBase: 150,
    defaultInitialStockBase: 400,
  },
  {
    materialCode: 'MAT-LID-STRAW',
    nameVi: 'Bộ Nắp Cầu + Ống Hút + Túi Mang Đi',
    category: 'packaging',
    baseUnit: 'cái',
    packLabel: 'Lốc 100 bộ',
    conversionFactor: 100,
    packPriceVnd: 58000,
    defaultMinStockBase: 150,
    defaultInitialStockBase: 400,
  },
];

interface DefaultDrinkRecipe {
  drinkCode: string;
  nameVi: string;
  category: string;
  sellPriceVnd: number;
  bom: Array<{ materialCode: string; qtyBase: number }>;
}

const DEFAULT_DRINK_RECIPES: DefaultDrinkRecipe[] = [
  {
    drinkCode: 'DRK-CFSD',
    nameVi: 'Cà Phê Sữa Đá ROAR',
    category: 'Cà phê Việt',
    sellPriceVnd: 29000,
    bom: [
      { materialCode: 'MAT-PHIN-ROBUSTA', qtyBase: 25 },
      { materialCode: 'MAT-CONDENSED-MILK', qtyBase: 40 },
      { materialCode: 'MAT-CUP-16OZ', qtyBase: 1 },
      { materialCode: 'MAT-LID-STRAW', qtyBase: 1 },
    ],
  },
  {
    drinkCode: 'DRK-CFDD',
    nameVi: 'Cà Phê Đen Đá Đậm Vị',
    category: 'Cà phê Việt',
    sellPriceVnd: 25000,
    bom: [
      { materialCode: 'MAT-PHIN-ROBUSTA', qtyBase: 25 },
      { materialCode: 'MAT-SYRUP-SUGAR', qtyBase: 15 },
      { materialCode: 'MAT-CUP-16OZ', qtyBase: 1 },
      { materialCode: 'MAT-LID-STRAW', qtyBase: 1 },
    ],
  },
  {
    drinkCode: 'DRK-BACXIU',
    nameVi: 'Bạc Xỉu Kem Sữa',
    category: 'Cà phê Việt',
    sellPriceVnd: 32000,
    bom: [
      { materialCode: 'MAT-PHIN-ROBUSTA', qtyBase: 15 },
      { materialCode: 'MAT-CONDENSED-MILK', qtyBase: 35 },
      { materialCode: 'MAT-FRESH-MILK', qtyBase: 90 },
      { materialCode: 'MAT-CUP-16OZ', qtyBase: 1 },
      { materialCode: 'MAT-LID-STRAW', qtyBase: 1 },
    ],
  },
  {
    drinkCode: 'DRK-LATTE',
    nameVi: 'Iced Espresso Latte',
    category: 'Espresso Bar',
    sellPriceVnd: 45000,
    bom: [
      { materialCode: 'MAT-ESP-BLEND', qtyBase: 18 },
      { materialCode: 'MAT-FRESH-MILK', qtyBase: 150 },
      { materialCode: 'MAT-SYRUP-SUGAR', qtyBase: 10 },
      { materialCode: 'MAT-CUP-16OZ', qtyBase: 1 },
      { materialCode: 'MAT-LID-STRAW', qtyBase: 1 },
    ],
  },
  {
    drinkCode: 'DRK-AMERICANO',
    nameVi: 'Iced Americano ROAR',
    category: 'Espresso Bar',
    sellPriceVnd: 39000,
    bom: [
      { materialCode: 'MAT-ESP-BLEND', qtyBase: 18 },
      { materialCode: 'MAT-SYRUP-SUGAR', qtyBase: 10 },
      { materialCode: 'MAT-CUP-16OZ', qtyBase: 1 },
      { materialCode: 'MAT-LID-STRAW', qtyBase: 1 },
    ],
  },
  {
    drinkCode: 'DRK-COLDBREW',
    nameVi: 'Cold Brew Cầu Đất',
    category: 'Specialty',
    sellPriceVnd: 49000,
    bom: [
      { materialCode: 'MAT-ARABICA-CD', qtyBase: 22 },
      { materialCode: 'MAT-SYRUP-SUGAR', qtyBase: 15 },
      { materialCode: 'MAT-CUP-16OZ', qtyBase: 1 },
      { materialCode: 'MAT-LID-STRAW', qtyBase: 1 },
    ],
  },
  {
    drinkCode: 'DRK-MATCHA',
    nameVi: 'Matcha Latte Uji',
    category: 'Non-Coffee',
    sellPriceVnd: 49000,
    bom: [
      { materialCode: 'MAT-MATCHA-POWDER', qtyBase: 6 },
      { materialCode: 'MAT-FRESH-MILK', qtyBase: 160 },
      { materialCode: 'MAT-SYRUP-SUGAR', qtyBase: 15 },
      { materialCode: 'MAT-CUP-16OZ', qtyBase: 1 },
      { materialCode: 'MAT-LID-STRAW', qtyBase: 1 },
    ],
  },
];

const VALID_STORE_TYPES = ['cafe', 'cart', 'kiosk'] as const;
const VALID_HQ_STATUSES = ['submitted', 'approved', 'preparing', 'shipped', 'delivered', 'cancelled'] as const;

export function registerRoarCafeChainRoutes({
  app,
  db,
  requireAuth,
  requireOrdersPermission,
  logAudit,
}: RoarCafeChainDeps): void {
  const requireChainManager: express.RequestHandler = (req, res, next) => {
    requireAuth(req, res, () => {
      const role = (req as AuthedRequest).authUser?.role;
      if (role !== 'admin' && role !== 'b2b_partner') {
        res.status(403).json({
          error: 'Chỉ Quản trị viên hoặc Đối tác Quản lý Chuỗi ROAR mới có quyền truy cập chức năng này.',
        });
        return;
      }
      next();
    });
  };

  db.exec(`
    CREATE TABLE IF NOT EXISTS roar_cafe_materials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      material_code TEXT NOT NULL UNIQUE,
      name_vi TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'coffee',
      base_unit TEXT NOT NULL DEFAULT 'g',
      pack_label TEXT NOT NULL DEFAULT 'Túi 1kg',
      conversion_factor REAL NOT NULL DEFAULT 1000,
      pack_price_vnd INTEGER NOT NULL DEFAULT 0,
      default_min_stock_base REAL NOT NULL DEFAULT 1000,
      default_initial_stock_base REAL NOT NULL DEFAULT 5000,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS roar_cafe_stores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER NOT NULL,
      store_code TEXT NOT NULL,
      store_name TEXT NOT NULL,
      store_type TEXT NOT NULL DEFAULT 'cafe',
      manager_name TEXT NOT NULL DEFAULT '',
      manager_phone TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      daily_cup_target INTEGER NOT NULL DEFAULT 150,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS roar_cafe_store_inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      material_id INTEGER NOT NULL,
      stock_base_qty REAL NOT NULL DEFAULT 0,
      min_stock_base REAL NOT NULL DEFAULT 1000,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(store_id, material_id),
      FOREIGN KEY (store_id) REFERENCES roar_cafe_stores(id) ON DELETE CASCADE,
      FOREIGN KEY (material_id) REFERENCES roar_cafe_materials(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS roar_cafe_menu_recipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER NOT NULL,
      drink_code TEXT NOT NULL,
      name_vi TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Cà phê Việt',
      sell_price_vnd INTEGER NOT NULL DEFAULT 30000,
      bom_json TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(owner_user_id, drink_code)
    );

    CREATE TABLE IF NOT EXISTS roar_cafe_sales_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER NOT NULL,
      store_id INTEGER NOT NULL,
      store_name TEXT NOT NULL,
      shift_label TEXT NOT NULL DEFAULT 'Ca trong ngày',
      total_cups INTEGER NOT NULL DEFAULT 0,
      total_revenue_vnd INTEGER NOT NULL DEFAULT 0,
      total_cogs_vnd INTEGER NOT NULL DEFAULT 0,
      drinks_json TEXT NOT NULL DEFAULT '[]',
      deducted_bom_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (store_id) REFERENCES roar_cafe_stores(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS roar_cafe_hq_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER NOT NULL,
      store_id INTEGER NOT NULL,
      store_code TEXT NOT NULL,
      store_name TEXT NOT NULL,
      store_type TEXT NOT NULL DEFAULT 'cafe',
      order_code TEXT NOT NULL UNIQUE,
      items_json TEXT NOT NULL DEFAULT '[]',
      total_packs INTEGER NOT NULL DEFAULT 0,
      total_vnd INTEGER NOT NULL DEFAULT 0,
      requested_delivery_date TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'submitted',
      inventory_credited INTEGER NOT NULL DEFAULT 0,
      tracking_code TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (store_id) REFERENCES roar_cafe_stores(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS roar_cafe_transfers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER NOT NULL,
      transfer_code TEXT NOT NULL UNIQUE,
      from_store_id INTEGER NOT NULL,
      from_store_name TEXT NOT NULL,
      to_store_id INTEGER NOT NULL,
      to_store_name TEXT NOT NULL,
      material_id INTEGER NOT NULL,
      material_name_vi TEXT NOT NULL,
      base_unit TEXT NOT NULL,
      qty_base REAL NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS roar_cafe_wastage_audits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER NOT NULL,
      store_id INTEGER NOT NULL,
      store_name TEXT NOT NULL,
      material_id INTEGER NOT NULL,
      material_name_vi TEXT NOT NULL,
      base_unit TEXT NOT NULL,
      theoretical_base REAL NOT NULL,
      actual_base REAL NOT NULL,
      variance_base REAL NOT NULL,
      variance_pct REAL NOT NULL,
      loss_vnd INTEGER NOT NULL DEFAULT 0,
      reason TEXT NOT NULL DEFAULT 'test_shot',
      notes TEXT NOT NULL DEFAULT '',
      alert_flag INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS roar_cafe_qr_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER NOT NULL,
      store_id INTEGER NOT NULL,
      store_code TEXT NOT NULL,
      store_name TEXT NOT NULL,
      order_code TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL DEFAULT 'Khách tại quầy',
      customer_note TEXT NOT NULL DEFAULT '',
      payment_method TEXT NOT NULL DEFAULT 'vietqr',
      items_json TEXT NOT NULL DEFAULT '[]',
      total_cups INTEGER NOT NULL DEFAULT 0,
      total_vnd INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      bom_deducted INTEGER NOT NULL DEFAULT 0,
      customer_phone TEXT NOT NULL DEFAULT '',
      redeem_free_drink INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS roar_cafe_stamp_cards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER NOT NULL,
      phone TEXT NOT NULL,
      customer_name TEXT NOT NULL DEFAULT 'Khách thân thiết',
      stamps_count INTEGER NOT NULL DEFAULT 0,
      free_drinks_available INTEGER NOT NULL DEFAULT 0,
      total_cups_lifetime INTEGER NOT NULL DEFAULT 0,
      total_free_redeemed INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(owner_user_id, phone)
    );

    CREATE TABLE IF NOT EXISTS roar_cafe_shift_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER NOT NULL,
      store_id INTEGER NOT NULL,
      store_name TEXT NOT NULL,
      report_code TEXT NOT NULL UNIQUE,
      shift_label TEXT NOT NULL DEFAULT 'Chốt ca cuối ngày',
      cash_expected_vnd INTEGER NOT NULL DEFAULT 0,
      cash_actual_vnd INTEGER NOT NULL DEFAULT 0,
      vietqr_expected_vnd INTEGER NOT NULL DEFAULT 0,
      cash_variance_vnd INTEGER NOT NULL DEFAULT 0,
      total_cups INTEGER NOT NULL DEFAULT 0,
      total_revenue_vnd INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Safe schema upgrade on pre-existing DBs
  const qrCols = db.prepare('PRAGMA table_info(roar_cafe_qr_orders)').all() as Array<{ name: string }>;
  if (!qrCols.some((c) => c.name === 'customer_phone')) {
    db.exec("ALTER TABLE roar_cafe_qr_orders ADD COLUMN customer_phone TEXT NOT NULL DEFAULT ''");
  }
  if (!qrCols.some((c) => c.name === 'redeem_free_drink')) {
    db.exec('ALTER TABLE roar_cafe_qr_orders ADD COLUMN redeem_free_drink INTEGER NOT NULL DEFAULT 0');
  }

  // Seed default HQ raw materials idempotently
  const seedMat = db.prepare(`
    INSERT OR IGNORE INTO roar_cafe_materials (
      material_code, name_vi, category, base_unit, pack_label,
      conversion_factor, pack_price_vnd, default_min_stock_base, default_initial_stock_base
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const m of DEFAULT_MATERIALS) {
    seedMat.run(
      m.materialCode,
      m.nameVi,
      m.category,
      m.baseUnit,
      m.packLabel,
      m.conversionFactor,
      m.packPriceVnd,
      m.defaultMinStockBase,
      m.defaultInitialStockBase
    );
  }

  function ensureOwnerDefaultRecipes(ownerId: number): void {
    const count = (
      db.prepare('SELECT COUNT(*) as c FROM roar_cafe_menu_recipes WHERE owner_user_id = ?').get(ownerId) as { c: number }
    ).c;
    if (count > 0) return;
    const materials = db.prepare('SELECT id, material_code FROM roar_cafe_materials WHERE is_active = 1').all() as Array<{
      id: number;
      material_code: string;
    }>;
    const matMap = new Map(materials.map((m) => [m.material_code, m.id]));
    const ins = db.prepare(`
      INSERT OR IGNORE INTO roar_cafe_menu_recipes (
        owner_user_id, drink_code, name_vi, category, sell_price_vnd, bom_json
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const r of DEFAULT_DRINK_RECIPES) {
      const resolvedBom = r.bom
        .map((b) => ({
          materialId: matMap.get(b.materialCode) || 0,
          materialCode: b.materialCode,
          qtyBase: b.qtyBase,
        }))
        .filter((b) => b.materialId > 0);
      ins.run(ownerId, r.drinkCode, r.nameVi, r.category, r.sellPriceVnd, JSON.stringify(resolvedBom));
    }
  }

  function seedInventoryForStore(storeId: number): void {
    const materials = db.prepare('SELECT * FROM roar_cafe_materials WHERE is_active = 1').all() as any[];
    const ins = db.prepare(`
      INSERT OR IGNORE INTO roar_cafe_store_inventory (store_id, material_id, stock_base_qty, min_stock_base)
      VALUES (?, ?, ?, ?)
    `);
    for (const m of materials) {
      ins.run(storeId, m.id, m.default_initial_stock_base, m.default_min_stock_base);
    }
  }

  // Helper: credit store inventory from an HQ order (idempotent via inventory_credited flag)
  function creditStoreInventoryFromHqOrder(orderId: number): boolean {
    const order = db.prepare('SELECT * FROM roar_cafe_hq_orders WHERE id = ?').get(orderId) as any;
    if (!order || order.inventory_credited) return false;
    let items: any[] = [];
    try {
      items = JSON.parse(order.items_json || '[]');
    } catch {
      items = [];
    }
    const tx = db.transaction(() => {
      const upsert = db.prepare(`
        INSERT INTO roar_cafe_store_inventory (store_id, material_id, stock_base_qty, min_stock_base, updated_at)
        VALUES (?, ?, ?, 1000, datetime('now'))
        ON CONFLICT(store_id, material_id) DO UPDATE SET
          stock_base_qty = stock_base_qty + excluded.stock_base_qty,
          updated_at = datetime('now')
      `);
      for (const item of items) {
        const materialId = Number(item.materialId || 0);
        const totalBaseQty = Number(item.totalBaseQty || 0);
        if (materialId > 0 && totalBaseQty > 0) {
          upsert.run(order.store_id, materialId, totalBaseQty);
        }
      }
      db.prepare("UPDATE roar_cafe_hq_orders SET inventory_credited = 1, updated_at = datetime('now') WHERE id = ?").run(orderId);
    });
    tx();
    return true;
  }

  // 1) Overview for authenticated F&B Chain Owner (stores, materials, recipes, inventory, sales logs, HQ orders)
  app.get('/api/roar-cafe/overview', requireChainManager, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    ensureOwnerDefaultRecipes(ownerId);

    const materials = db
      .prepare('SELECT * FROM roar_cafe_materials WHERE is_active = 1 ORDER BY id ASC')
      .all() as any[];
    const matById = new Map<number, any>(materials.map((m) => [m.id, m]));

    const stores = db
      .prepare('SELECT * FROM roar_cafe_stores WHERE owner_user_id = ? ORDER BY id ASC')
      .all(ownerId) as any[];

    const storeIds = stores.map((s) => s.id);
    const inventoryRows =
      storeIds.length > 0
        ? (db
            .prepare(
              `SELECT * FROM roar_cafe_store_inventory WHERE store_id IN (${storeIds.map(() => '?').join(',')})`
            )
            .all(...storeIds) as any[])
        : [];

    const invByStore: Record<number, any[]> = {};
    for (const row of inventoryRows) {
      const mat = matById.get(row.material_id);
      if (!mat) continue;
      if (!invByStore[row.store_id]) invByStore[row.store_id] = [];
      const stockBase = Number(row.stock_base_qty || 0);
      const minBase = Number(row.min_stock_base || mat.default_min_stock_base || 0);
      const deficitBase = Math.max(0, minBase * 2 - stockBase);
      const suggestedPacks =
        stockBase < minBase ? Math.max(1, Math.ceil(deficitBase / Math.max(1, Number(mat.conversion_factor)))) : 0;
      invByStore[row.store_id].push({
        id: row.id,
        storeId: row.store_id,
        materialId: mat.id,
        materialCode: mat.material_code,
        nameVi: mat.name_vi,
        category: mat.category,
        baseUnit: mat.base_unit,
        packLabel: mat.pack_label,
        conversionFactor: Number(mat.conversion_factor),
        packPriceVnd: Number(mat.pack_price_vnd),
        stockBaseQty: Number(stockBase.toFixed(1)),
        minStockBase: minBase,
        packsEquivalent: Number((stockBase / Math.max(1, Number(mat.conversion_factor))).toFixed(2)),
        isLowStock: stockBase < minBase,
        suggestedOrderPacks: suggestedPacks,
        updatedAt: row.updated_at,
      });
    }

    const rawRecipes = db
      .prepare('SELECT * FROM roar_cafe_menu_recipes WHERE owner_user_id = ? AND is_active = 1 ORDER BY id ASC')
      .all(ownerId) as any[];

    const recipes = rawRecipes.map((r) => {
      let bom: Array<{ materialId: number; materialCode: string; qtyBase: number }> = [];
      try {
        bom = JSON.parse(r.bom_json || '[]');
      } catch {
        bom = [];
      }
      let cogsVnd = 0;
      const enrichedBom = bom.map((b) => {
        const mat = matById.get(Number(b.materialId));
        const unitCost = mat ? Number(mat.pack_price_vnd) / Math.max(1, Number(mat.conversion_factor)) : 0;
        const lineCost = Math.round(unitCost * Number(b.qtyBase || 0));
        cogsVnd += lineCost;
        return {
          materialId: Number(b.materialId),
          materialCode: mat?.material_code || b.materialCode || '',
          nameVi: mat?.name_vi || b.materialCode || '',
          baseUnit: mat?.base_unit || 'g',
          qtyBase: Number(b.qtyBase || 0),
          lineCostVnd: lineCost,
        };
      });
      const marginPct =
        r.sell_price_vnd > 0 ? Math.round(((r.sell_price_vnd - cogsVnd) / r.sell_price_vnd) * 100) : 0;
      return {
        id: r.id,
        drinkCode: r.drink_code,
        nameVi: r.name_vi,
        category: r.category,
        sellPriceVnd: Number(r.sell_price_vnd || 0),
        cogsVnd,
        marginPct,
        bom: enrichedBom,
      };
    });

    const salesLogs = (
      db
        .prepare('SELECT * FROM roar_cafe_sales_logs WHERE owner_user_id = ? ORDER BY id DESC LIMIT 60')
        .all(ownerId) as any[]
    ).map((l) => {
      let drinks: any[] = [];
      let deductedBom: any[] = [];
      try {
        drinks = JSON.parse(l.drinks_json || '[]');
        deductedBom = JSON.parse(l.deducted_bom_json || '[]');
      } catch {
        // ignore
      }
      return { ...l, drinks, deductedBom };
    });

    const hqOrders = (
      db
        .prepare('SELECT * FROM roar_cafe_hq_orders WHERE owner_user_id = ? ORDER BY id DESC LIMIT 80')
        .all(ownerId) as any[]
    ).map((o) => {
      let items: any[] = [];
      try {
        items = JSON.parse(o.items_json || '[]');
      } catch {
        items = [];
      }
      return { ...o, items };
    });

    const transfers = db
      .prepare('SELECT * FROM roar_cafe_transfers WHERE owner_user_id = ? ORDER BY id DESC LIMIT 60')
      .all(ownerId) as any[];

    const wastageAudits = db
      .prepare('SELECT * FROM roar_cafe_wastage_audits WHERE owner_user_id = ? ORDER BY id DESC LIMIT 80')
      .all(ownerId) as any[];

    const qrOrders = (
      db
        .prepare('SELECT * FROM roar_cafe_qr_orders WHERE owner_user_id = ? ORDER BY id DESC LIMIT 60')
        .all(ownerId) as any[]
    ).map((q) => {
      let items: any[] = [];
      try {
        items = JSON.parse(q.items_json || '[]');
      } catch {
        items = [];
      }
      return { ...q, items };
    });

    const stampCards = db
      .prepare('SELECT * FROM roar_cafe_stamp_cards WHERE owner_user_id = ? ORDER BY updated_at DESC LIMIT 80')
      .all(ownerId) as any[];

    const shiftReports = db
      .prepare('SELECT * FROM roar_cafe_shift_reports WHERE owner_user_id = ? ORDER BY id DESC LIMIT 50')
      .all(ownerId) as any[];

    // Compute per-store burn rate & 7-day forecast + Chain P&L comparison ranking
    const burnByStoreMat: Record<string, number> = {};
    const salesAggByStore: Record<number, { cups: number; revenue: number; cogs: number; shifts: number }> = {};
    for (const log of salesLogs) {
      if (!salesAggByStore[log.store_id]) {
        salesAggByStore[log.store_id] = { cups: 0, revenue: 0, cogs: 0, shifts: 0 };
      }
      salesAggByStore[log.store_id].cups += Number(log.total_cups || 0);
      salesAggByStore[log.store_id].revenue += Number(log.total_revenue_vnd || 0);
      salesAggByStore[log.store_id].cogs += Number(log.total_cogs_vnd || 0);
      salesAggByStore[log.store_id].shifts += 1;
      for (const d of log.deductedBom || []) {
        const key = `${log.store_id}:${d.materialId}`;
        burnByStoreMat[key] = (burnByStoreMat[key] || 0) + Number(d.consumedBase || 0);
      }
    }

    const wastageByStore: Record<number, { lossVnd: number; alertCount: number }> = {};
    for (const a of wastageAudits) {
      if (!wastageByStore[a.store_id]) wastageByStore[a.store_id] = { lossVnd: 0, alertCount: 0 };
      wastageByStore[a.store_id].lossVnd += Number(a.loss_vnd || 0);
      if (a.alert_flag) wastageByStore[a.store_id].alertCount += 1;
    }

    const enrichedStores = stores.map((s) => {
      const agg = salesAggByStore[s.id] || { cups: 0, revenue: 0, cogs: 0, shifts: 0 };
      const activeDays = Math.max(1, Math.min(7, agg.shifts || 1));
      const invWithForecast = (invByStore[s.id] || []).map((item) => {
        const loggedBurn = burnByStoreMat[`${s.id}:${item.materialId}`] || 0;
        // Fallback estimated daily burn from store daily_cup_target if no shifts logged yet
        const fallbackDaily =
          item.category === 'packaging'
            ? Number(s.daily_cup_target || 100)
            : item.category === 'coffee'
            ? Number(s.daily_cup_target || 100) * 18
            : item.category === 'dairy'
            ? Number(s.daily_cup_target || 100) * 55
            : Number(s.daily_cup_target || 100) * 8;
        const dailyBurnBase = loggedBurn > 0 ? loggedBurn / activeDays : fallbackDaily;
        const daysOfCover =
          dailyBurnBase > 0 ? Number((item.stockBaseQty / dailyBurnBase).toFixed(1)) : 30;
        const need7dBase = Math.max(0, dailyBurnBase * 7 - item.stockBaseQty);
        const forecast7dPacks =
          need7dBase > 0 ? Math.ceil(need7dBase / Math.max(1, item.conversionFactor)) : 0;
        return {
          ...item,
          dailyBurnBase: Number(dailyBurnBase.toFixed(1)),
          daysOfCover,
          forecast7dPacks,
        };
      });
      return {
        ...s,
        inventory: invWithForecast,
        lowStockCount: invWithForecast.filter((i) => i.isLowStock).length,
      };
    });

    const storeRanking = enrichedStores
      .map((s) => {
        const agg = salesAggByStore[s.id] || { cups: 0, revenue: 0, cogs: 0, shifts: 0 };
        const w = wastageByStore[s.id] || { lossVnd: 0, alertCount: 0 };
        const grossProfit = agg.revenue - agg.cogs - w.lossVnd;
        const marginPct = agg.revenue > 0 ? Math.round((grossProfit / agg.revenue) * 100) : 0;
        const minCover = s.inventory.reduce((m: number, i: any) => Math.min(m, i.daysOfCover ?? 30), 30);
        return {
          storeId: s.id,
          storeCode: s.store_code,
          storeName: s.store_name,
          storeType: s.store_type,
          cupsSold: agg.cups,
          revenueVnd: agg.revenue,
          cogsVnd: agg.cogs,
          wastageLossVnd: w.lossVnd,
          wastageAlerts: w.alertCount,
          grossProfitVnd: grossProfit,
          marginPct,
          lowStockCount: s.lowStockCount,
          minDaysOfCover: minCover,
        };
      })
      .sort((a, b) => b.revenueVnd - a.revenueVnd);

    const lowStockAlertsCount = enrichedStores.reduce((acc, s) => acc + s.lowStockCount, 0);

    res.json({
      ok: true,
      materials,
      stores: enrichedStores,
      recipes,
      salesLogs,
      hqOrders,
      transfers,
      wastageAudits,
      qrOrders,
      stampCards,
      shiftReports,
      storeRanking,
      summary: {
        storeCount: stores.length,
        lowStockAlertsCount,
        totalCupsLogged: salesLogs.reduce((acc, s) => acc + Number(s.total_cups || 0), 0),
        totalRevenueLoggedVnd: salesLogs.reduce((acc, s) => acc + Number(s.total_revenue_vnd || 0), 0),
        pendingHqOrdersCount: hqOrders.filter((o) => !['delivered', 'cancelled'].includes(o.status)).length,
        pendingQrOrdersCount: qrOrders.filter((q) => q.status === 'pending').length,
        totalWastageLossVnd: wastageAudits.reduce((acc, a) => acc + Number(a.loss_vnd || 0), 0),
      },
    });
  });

  // 2) Create a new ROAR Café Store / Coffee Cart / Kiosk (auto-seeds starter inventory)
  app.post('/api/roar-cafe/stores', requireChainManager, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const body = req.body || {};
    const storeName = String(body.storeName || '').trim().slice(0, 110);
    if (!storeName) {
      res.status(400).json({ error: 'Vui lòng nhập tên cửa hàng / xe / kiosk.' });
      return;
    }

    const existingCount = (
      db.prepare('SELECT COUNT(*) as c FROM roar_cafe_stores WHERE owner_user_id = ?').get(ownerId) as { c: number }
    ).c;
    if (existingCount >= 50) {
      res.status(400).json({ error: 'Đã đạt giới hạn 50 điểm bán cho tài khoản.' });
      return;
    }

    const storeType = VALID_STORE_TYPES.includes(body.storeType) ? body.storeType : 'cafe';
    const prefix = storeType === 'cart' ? 'XE' : storeType === 'kiosk' ? 'KSK' : 'CAFE';
    const storeCode =
      String(body.storeCode || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '')
        .slice(0, 18) || `${prefix}-${String(existingCount + 1).padStart(2, '0')}`;
    const managerName = String(body.managerName || '').trim().slice(0, 80);
    const managerPhone = String(body.managerPhone || '').replace(/[^\d+\s-]/g, '').trim().slice(0, 24);
    const address = String(body.address || '').trim().slice(0, 220);
    const dailyCupTarget = Math.min(5000, Math.max(10, Math.round(Number(body.dailyCupTarget || 150))));

    const ins = db
      .prepare(`
        INSERT INTO roar_cafe_stores (
          owner_user_id, store_code, store_name, store_type, manager_name, manager_phone, address, daily_cup_target
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(ownerId, storeCode, storeName, storeType, managerName, managerPhone, address, dailyCupTarget);

    const storeId = Number(ins.lastInsertRowid);
    seedInventoryForStore(storeId);
    ensureOwnerDefaultRecipes(ownerId);

    logAudit(ownerId, req.authUser!.email, 'create_roar_cafe_store', 'roar_cafe_store', storeId, {
      storeCode,
      storeType,
      storeName,
    });

    res.status(201).json({ ok: true, id: storeId, storeCode });
  });

  // 3) Delete store strictly scoped to owner
  app.delete('/api/roar-cafe/stores/:id', requireChainManager, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const storeId = Number(req.params.id);
    const row = db
      .prepare('SELECT id FROM roar_cafe_stores WHERE id = ? AND owner_user_id = ?')
      .get(storeId, ownerId);
    if (!row) {
      res.status(404).json({ error: 'Không tìm thấy điểm bán.' });
      return;
    }
    db.prepare('DELETE FROM roar_cafe_stores WHERE id = ? AND owner_user_id = ?').run(storeId, ownerId);
    res.json({ ok: true });
  });

  // 4) Create or update a Drink BOM Recipe for the owner's chain
  app.post('/api/roar-cafe/recipes', requireChainManager, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const body = req.body || {};
    const nameVi = String(body.nameVi || '').trim().slice(0, 100);
    if (!nameVi) {
      res.status(400).json({ error: 'Vui lòng nhập tên món nước.' });
      return;
    }
    const category = String(body.category || 'Cà phê Việt').trim().slice(0, 50);
    const sellPriceVnd = Math.min(500000, Math.max(5000, Math.round(Number(body.sellPriceVnd || 35000))));
    const rawBom = Array.isArray(body.bom) ? body.bom : [];
    const validMaterials = new Set(
      (db.prepare('SELECT id FROM roar_cafe_materials WHERE is_active = 1').all() as Array<{ id: number }>).map((m) => m.id)
    );
    const cleanBom = rawBom
      .map((item: any) => ({
        materialId: Number(item?.materialId || 0),
        qtyBase: Math.min(5000, Math.max(0.1, Number(item?.qtyBase || 0))),
      }))
      .filter((item: any) => validMaterials.has(item.materialId) && item.qtyBase > 0);

    if (cleanBom.length === 0) {
      res.status(400).json({ error: 'Công thức BOM cần ít nhất 1 nguyên vật liệu.' });
      return;
    }

    if (body.id) {
      const existing = db
        .prepare('SELECT id FROM roar_cafe_menu_recipes WHERE id = ? AND owner_user_id = ?')
        .get(Number(body.id), ownerId);
      if (!existing) {
        res.status(404).json({ error: 'Không tìm thấy công thức món.' });
        return;
      }
      db.prepare(`
        UPDATE roar_cafe_menu_recipes
        SET name_vi = ?, category = ?, sell_price_vnd = ?, bom_json = ?, updated_at = datetime('now')
        WHERE id = ? AND owner_user_id = ?
      `).run(nameVi, category, sellPriceVnd, JSON.stringify(cleanBom), Number(body.id), ownerId);
      res.json({ ok: true, id: Number(body.id) });
      return;
    }

    const drinkCode = `DRK-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const ins = db
      .prepare(`
        INSERT INTO roar_cafe_menu_recipes (owner_user_id, drink_code, name_vi, category, sell_price_vnd, bom_json)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .run(ownerId, drinkCode, nameVi, category, sellPriceVnd, JSON.stringify(cleanBom));

    res.status(201).json({ ok: true, id: Number(ins.lastInsertRowid), drinkCode });
  });

  // 5) Manual stocktake / adjustment for a store's material inventory
  app.patch('/api/roar-cafe/stores/:id/inventory', requireChainManager, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const storeId = Number(req.params.id);
    const store = db
      .prepare('SELECT id FROM roar_cafe_stores WHERE id = ? AND owner_user_id = ?')
      .get(storeId, ownerId);
    if (!store) {
      res.status(404).json({ error: 'Không tìm thấy điểm bán thuộc tài khoản.' });
      return;
    }
    const materialId = Number(req.body?.materialId || 0);
    const stockBaseQty = Math.min(10000000, Math.max(0, Number(req.body?.stockBaseQty ?? 0)));
    const minStockBase = Math.min(1000000, Math.max(0, Number(req.body?.minStockBase ?? 1000)));
    const mat = db.prepare('SELECT id FROM roar_cafe_materials WHERE id = ?').get(materialId);
    if (!mat) {
      res.status(400).json({ error: 'Nguyên vật liệu không tồn tại.' });
      return;
    }
    db.prepare(`
      INSERT INTO roar_cafe_store_inventory (store_id, material_id, stock_base_qty, min_stock_base, updated_at)
      VALUES (?, ?, ?, ?, datetime('now'))
      ON CONFLICT(store_id, material_id) DO UPDATE SET
        stock_base_qty = excluded.stock_base_qty,
        min_stock_base = excluded.min_stock_base,
        updated_at = datetime('now')
    `).run(storeId, materialId, stockBaseQty, minStockBase);
    res.json({ ok: true });
  });

  // 6) Record Drink Sales → Explode BOM Recipes → Automatically Deduct Store Raw Material Inventory
  app.post('/api/roar-cafe/stores/:id/sales', requireChainManager, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const storeId = Number(req.params.id);
    const store = db
      .prepare('SELECT * FROM roar_cafe_stores WHERE id = ? AND owner_user_id = ?')
      .get(storeId, ownerId) as any;
    if (!store) {
      res.status(404).json({ error: 'Không tìm thấy điểm bán.' });
      return;
    }

    const body = req.body || {};
    const shiftLabel = String(body.shiftLabel || 'Chốt ca bán hàng').trim().slice(0, 60);
    const rawSales = Array.isArray(body.drinks) ? body.drinks : [];
    if (rawSales.length === 0 || rawSales.length > 50) {
      res.status(400).json({ error: 'Vui lòng nhập số lượng bán ít nhất 1 món.' });
      return;
    }

    const materials = db.prepare('SELECT * FROM roar_cafe_materials').all() as any[];
    const matById = new Map<number, any>(materials.map((m) => [m.id, m]));

    const recipeMap = new Map<number, any>(
      (db.prepare('SELECT * FROM roar_cafe_menu_recipes WHERE owner_user_id = ?').all(ownerId) as any[]).map((r) => [
        r.id,
        r,
      ])
    );

    const validatedDrinks: Array<{ recipeId: number; nameVi: string; qty: number; revenueVnd: number }> = [];
    const deductionMap = new Map<number, number>(); // materialId -> total base unit consumed
    let totalCups = 0;
    let totalRevenueVnd = 0;
    let totalCogsVnd = 0;

    for (const entry of rawSales) {
      const recipeId = Number(entry?.recipeId || 0);
      const qty = Math.min(5000, Math.max(0, Math.round(Number(entry?.qty || 0))));
      if (qty <= 0) continue;
      const recipe = recipeMap.get(recipeId);
      if (!recipe) continue;

      let bom: Array<{ materialId: number; qtyBase: number }> = [];
      try {
        bom = JSON.parse(recipe.bom_json || '[]');
      } catch {
        bom = [];
      }

      const lineRev = Number(recipe.sell_price_vnd || 0) * qty;
      totalCups += qty;
      totalRevenueVnd += lineRev;
      validatedDrinks.push({ recipeId, nameVi: recipe.name_vi, qty, revenueVnd: lineRev });

      for (const b of bom) {
        const matId = Number(b.materialId);
        const consumed = Number(b.qtyBase || 0) * qty;
        if (matId > 0 && consumed > 0) {
          deductionMap.set(matId, (deductionMap.get(matId) || 0) + consumed);
          const mat = matById.get(matId);
          if (mat) {
            totalCogsVnd += (Number(mat.pack_price_vnd) / Math.max(1, Number(mat.conversion_factor))) * consumed;
          }
        }
      }
    }

    if (validatedDrinks.length === 0) {
      res.status(400).json({ error: 'Không có món hợp lệ có số lượng > 0.' });
      return;
    }

    const deductedBomSummary: Array<{
      materialId: number;
      materialCode: string;
      nameVi: string;
      baseUnit: string;
      consumedBase: number;
      remainingBase: number;
    }> = [];

    const tx = db.transaction(() => {
      for (const [materialId, consumedBase] of deductionMap.entries()) {
        const mat = matById.get(materialId);
        const currentRow = db
          .prepare('SELECT stock_base_qty FROM roar_cafe_store_inventory WHERE store_id = ? AND material_id = ?')
          .get(storeId, materialId) as { stock_base_qty: number } | undefined;
        const currentQty = Number(currentRow?.stock_base_qty ?? 0);
        const nextQty = Math.max(0, Number((currentQty - consumedBase).toFixed(2)));

        if (currentRow) {
          db.prepare(
            "UPDATE roar_cafe_store_inventory SET stock_base_qty = ?, updated_at = datetime('now') WHERE store_id = ? AND material_id = ?"
          ).run(nextQty, storeId, materialId);
        } else {
          db.prepare(
            "INSERT INTO roar_cafe_store_inventory (store_id, material_id, stock_base_qty, min_stock_base) VALUES (?, ?, ?, ?)"
          ).run(storeId, materialId, nextQty, mat?.default_min_stock_base || 1000);
        }

        deductedBomSummary.push({
          materialId,
          materialCode: mat?.material_code || '',
          nameVi: mat?.name_vi || '',
          baseUnit: mat?.base_unit || 'g',
          consumedBase: Number(consumedBase.toFixed(1)),
          remainingBase: nextQty,
        });
      }

      db.prepare(`
        INSERT INTO roar_cafe_sales_logs (
          owner_user_id, store_id, store_name, shift_label, total_cups,
          total_revenue_vnd, total_cogs_vnd, drinks_json, deducted_bom_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        ownerId,
        storeId,
        store.store_name,
        shiftLabel,
        totalCups,
        totalRevenueVnd,
        Math.round(totalCogsVnd),
        JSON.stringify(validatedDrinks),
        JSON.stringify(deductedBomSummary)
      );
    });
    tx();

    logAudit(ownerId, req.authUser!.email, 'log_cafe_sales_bom', 'roar_cafe_store', storeId, {
      storeCode: store.store_code,
      totalCups,
      totalRevenueVnd,
    });

    res.status(201).json({
      ok: true,
      totalCups,
      totalRevenueVnd,
      totalCogsVnd: Math.round(totalCogsVnd),
      deductedBom: deductedBomSummary,
    });
  });

  // 7) Submit Converted Raw Material Supply Order from Store/Cart/Kiosk → Admin HQ
  app.post('/api/roar-cafe/stores/:id/hq-orders', requireChainManager, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const storeId = Number(req.params.id);
    const store = db
      .prepare('SELECT * FROM roar_cafe_stores WHERE id = ? AND owner_user_id = ?')
      .get(storeId, ownerId) as any;
    if (!store) {
      res.status(404).json({ error: 'Không tìm thấy điểm bán.' });
      return;
    }

    const body = req.body || {};
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0 || rawItems.length > 40) {
      res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 nguyên vật liệu để đặt về công ty.' });
      return;
    }

    const validatedItems: Array<{
      materialId: number;
      materialCode: string;
      nameVi: string;
      packLabel: string;
      baseUnit: string;
      conversionFactor: number;
      packQty: number;
      totalBaseQty: number;
      packPriceVnd: number;
      lineTotalVnd: number;
    }> = [];

    let totalPacks = 0;
    let totalVnd = 0;

    for (const entry of rawItems) {
      const materialId = Number(entry?.materialId || 0);
      const packQty = Math.min(500, Math.max(0, Math.round(Number(entry?.packQty || 0))));
      if (packQty <= 0) continue;
      const mat = db
        .prepare('SELECT * FROM roar_cafe_materials WHERE id = ? AND is_active = 1')
        .get(materialId) as any;
      if (!mat) continue;

      const conversionFactor = Number(mat.conversion_factor || 1);
      const packPriceVnd = Number(mat.pack_price_vnd || 0);
      const lineTotalVnd = packPriceVnd * packQty;
      const totalBaseQty = Number((conversionFactor * packQty).toFixed(1));

      totalPacks += packQty;
      totalVnd += lineTotalVnd;
      validatedItems.push({
        materialId: mat.id,
        materialCode: mat.material_code,
        nameVi: mat.name_vi,
        packLabel: mat.pack_label,
        baseUnit: mat.base_unit,
        conversionFactor,
        packQty,
        totalBaseQty,
        packPriceVnd,
        lineTotalVnd,
      });
    }

    if (validatedItems.length === 0) {
      res.status(400).json({ error: 'Số lượng đặt phải lớn hơn 0.' });
      return;
    }

    const orderCode = `HQ-${store.store_code}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const requestedDeliveryDate = String(body.requestedDeliveryDate || '').trim().slice(0, 24);
    const notes = String(body.notes || '').trim().slice(0, 300);

    const ins = db
      .prepare(`
        INSERT INTO roar_cafe_hq_orders (
          owner_user_id, store_id, store_code, store_name, store_type, order_code,
          items_json, total_packs, total_vnd, requested_delivery_date, notes, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted')
      `)
      .run(
        ownerId,
        store.id,
        store.store_code,
        store.store_name,
        store.store_type,
        orderCode,
        JSON.stringify(validatedItems),
        totalPacks,
        totalVnd,
        requestedDeliveryDate,
        notes
      );

    logAudit(ownerId, req.authUser!.email, 'create_roar_cafe_hq_order', 'roar_cafe_hq_order', Number(ins.lastInsertRowid), {
      orderCode,
      storeCode: store.store_code,
      totalPacks,
      totalVnd,
    });

    res.status(201).json({
      ok: true,
      id: Number(ins.lastInsertRowid),
      orderCode,
      totalPacks,
      totalVnd,
    });
  });

  // 8) Store owner confirms receipt of a shipped HQ order → automatically credits converted BOM units into store stock
  app.post('/api/roar-cafe/hq-orders/:id/confirm-received', requireChainManager, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const orderId = Number(req.params.id);
    const order = db
      .prepare('SELECT * FROM roar_cafe_hq_orders WHERE id = ? AND owner_user_id = ?')
      .get(orderId, ownerId) as any;
    if (!order) {
      res.status(404).json({ error: 'Không tìm thấy đơn hàng cung ứng.' });
      return;
    }
    if (order.status === 'cancelled') {
      res.status(400).json({ error: 'Đơn đã hủy không thể xác nhận nhập kho.' });
      return;
    }
    db.prepare("UPDATE roar_cafe_hq_orders SET status = 'delivered', updated_at = datetime('now') WHERE id = ?").run(orderId);
    const credited = creditStoreInventoryFromHqOrder(orderId);
    res.json({ ok: true, credited });
  });

  // ==================== ADMIN HQ FULFILLMENT & CHAIN PO APPROVAL ====================

  // 9) Admin overview of ALL ROAR Café Chain HQ Orders + Multi-Branch B2B POs
  app.get('/api/admin/chain-ops/overview', requireOrdersPermission, (_req, res) => {
    const hqOrders = (
      db
        .prepare(`
          SELECT o.*, u.full_name as owner_name, u.email as owner_email, s.manager_name, s.manager_phone, s.address as store_address
          FROM roar_cafe_hq_orders o
          LEFT JOIN users u ON u.id = o.owner_user_id
          LEFT JOIN roar_cafe_stores s ON s.id = o.store_id
          ORDER BY o.id DESC LIMIT 120
        `)
        .all() as any[]
    ).map((o) => {
      let items: any[] = [];
      try {
        items = JSON.parse(o.items_json || '[]');
      } catch {
        items = [];
      }
      return { ...o, items };
    });

    // Multi-branch B2B POs from cafe_branch_orders (if table exists)
    let branchOrders: any[] = [];
    try {
      branchOrders = (
        db
          .prepare(`
            SELECT o.*, u.full_name as owner_name, u.email as owner_email, b.manager_name, b.manager_phone, b.address as branch_address
            FROM cafe_branch_orders o
            LEFT JOIN users u ON u.id = o.owner_user_id
            LEFT JOIN cafe_chain_branches b ON b.id = o.branch_id
            ORDER BY o.id DESC LIMIT 120
          `)
          .all() as any[]
      ).map((o) => {
        let items: any[] = [];
        try {
          items = JSON.parse(o.items_json || '[]');
        } catch {
          items = [];
        }
        return { ...o, items };
      });
    } catch {
      branchOrders = [];
    }

    const totalStores = (db.prepare('SELECT COUNT(*) as c FROM roar_cafe_stores').get() as { c: number }).c;

    res.json({
      ok: true,
      hqOrders,
      branchOrders,
      stats: {
        totalStores,
        pendingHqOrders: hqOrders.filter((o) => !['delivered', 'cancelled'].includes(o.status)).length,
        hqRevenueVnd: hqOrders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + Number(o.total_vnd || 0), 0),
        pendingBranchPos: branchOrders.filter((o) => !['completed', 'cancelled'].includes(o.status)).length,
      },
    });
  });

  // 10) Admin updates ROAR Café HQ Order status (automatically credits store inventory when marked 'delivered')
  app.patch('/api/admin/chain-ops/hq-orders/:id', requireOrdersPermission, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const nextStatus = String(req.body?.status || '').trim();
    const trackingCode = String(req.body?.trackingCode || '').trim().slice(0, 64);

    if (!VALID_HQ_STATUSES.includes(nextStatus as any)) {
      res.status(400).json({ error: 'Trạng thái đơn cung ứng không hợp lệ.' });
      return;
    }

    const order = db.prepare('SELECT * FROM roar_cafe_hq_orders WHERE id = ?').get(id) as any;
    if (!order) {
      res.status(404).json({ error: 'Không tìm thấy đơn cung ứng.' });
      return;
    }

    db.prepare(
      "UPDATE roar_cafe_hq_orders SET status = ?, tracking_code = CASE WHEN ? != '' THEN ? ELSE tracking_code END, updated_at = datetime('now') WHERE id = ?"
    ).run(nextStatus, trackingCode, trackingCode, id);

    let inventoryCredited = false;
    if (nextStatus === 'delivered') {
      inventoryCredited = creditStoreInventoryFromHqOrder(id);
    }

    logAudit(req.authUser!.userId, req.authUser!.email, 'update_roar_cafe_hq_order', 'roar_cafe_hq_order', id, {
      orderCode: order.order_code,
      nextStatus,
      trackingCode,
      inventoryCredited,
    });

    res.json({ ok: true, id, status: nextStatus, inventoryCredited });
  });

  // 11) Admin updates Multi-Branch B2B PO status
  app.patch('/api/admin/chain-ops/branch-orders/:id', requireOrdersPermission, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const nextStatus = String(req.body?.status || '').trim();
    const allowed = ['submitted', 'roasting', 'shipped', 'completed', 'cancelled'];
    if (!allowed.includes(nextStatus)) {
      res.status(400).json({ error: 'Trạng thái PO không hợp lệ.' });
      return;
    }

    const row = db.prepare('SELECT * FROM cafe_branch_orders WHERE id = ?').get(id) as any;
    if (!row) {
      res.status(404).json({ error: 'Không tìm thấy PO chi nhánh.' });
      return;
    }

    db.prepare('UPDATE cafe_branch_orders SET status = ? WHERE id = ?').run(nextStatus, id);

    logAudit(req.authUser!.userId, req.authUser!.email, 'update_branch_po_status', 'cafe_branch_order', id, {
      poNumber: row.po_number,
      nextStatus,
    });

    res.json({ ok: true, id, status: nextStatus });
  });

  // ==================== 12. INTER-STORE STOCK TRANSFER ====================
  app.post('/api/roar-cafe/transfers', requireChainManager, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const body = req.body || {};
    const fromStoreId = Number(body.fromStoreId || 0);
    const toStoreId = Number(body.toStoreId || 0);
    const materialId = Number(body.materialId || 0);
    const qtyBase = Math.min(1000000, Math.max(1, Number(body.qtyBase || 0)));
    const notes = String(body.notes || '').trim().slice(0, 240);

    if (!fromStoreId || !toStoreId || fromStoreId === toStoreId) {
      res.status(400).json({ error: 'Vui lòng chọn 2 điểm bán xuất và nhận khác nhau.' });
      return;
    }

    const fromStore = db
      .prepare('SELECT * FROM roar_cafe_stores WHERE id = ? AND owner_user_id = ?')
      .get(fromStoreId, ownerId) as any;
    const toStore = db
      .prepare('SELECT * FROM roar_cafe_stores WHERE id = ? AND owner_user_id = ?')
      .get(toStoreId, ownerId) as any;
    if (!fromStore || !toStore) {
      res.status(404).json({ error: 'Điểm bán xuất hoặc nhận không thuộc tài khoản của bạn.' });
      return;
    }

    const mat = db.prepare('SELECT * FROM roar_cafe_materials WHERE id = ? AND is_active = 1').get(materialId) as any;
    if (!mat) {
      res.status(400).json({ error: 'Nguyên vật liệu không hợp lệ.' });
      return;
    }

    const sourceInv = db
      .prepare('SELECT stock_base_qty FROM roar_cafe_store_inventory WHERE store_id = ? AND material_id = ?')
      .get(fromStoreId, materialId) as { stock_base_qty: number } | undefined;
    const available = Number(sourceInv?.stock_base_qty || 0);
    if (qtyBase > available) {
      res.status(409).json({
        error: `${fromStore.store_name} chỉ còn ${available.toLocaleString('vi-VN')} ${mat.base_unit}, không đủ để điều chuyển.`,
      });
      return;
    }

    const transferCode = `TRF-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const tx = db.transaction(() => {
      db.prepare(
        "UPDATE roar_cafe_store_inventory SET stock_base_qty = MAX(0, stock_base_qty - ?), updated_at = datetime('now') WHERE store_id = ? AND material_id = ?"
      ).run(qtyBase, fromStoreId, materialId);

      db.prepare(`
        INSERT INTO roar_cafe_store_inventory (store_id, material_id, stock_base_qty, min_stock_base, updated_at)
        VALUES (?, ?, ?, ?, datetime('now'))
        ON CONFLICT(store_id, material_id) DO UPDATE SET
          stock_base_qty = stock_base_qty + excluded.stock_base_qty,
          updated_at = datetime('now')
      `).run(toStoreId, materialId, qtyBase, mat.default_min_stock_base || 1000);

      db.prepare(`
        INSERT INTO roar_cafe_transfers (
          owner_user_id, transfer_code, from_store_id, from_store_name, to_store_id, to_store_name,
          material_id, material_name_vi, base_unit, qty_base, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        ownerId,
        transferCode,
        fromStore.id,
        fromStore.store_name,
        toStore.id,
        toStore.store_name,
        mat.id,
        mat.name_vi,
        mat.base_unit,
        qtyBase,
        notes
      );
    });
    tx();

    logAudit(ownerId, req.authUser!.email, 'inter_store_transfer', 'roar_cafe_transfer', transferCode, {
      fromStoreId,
      toStoreId,
      materialId,
      qtyBase,
    });

    res.status(201).json({ ok: true, transferCode });
  });

  // ==================== 13. BOM VARIANCE & WASTAGE AUDIT ====================
  app.post('/api/roar-cafe/stores/:id/audit', requireChainManager, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const storeId = Number(req.params.id);
    const store = db
      .prepare('SELECT * FROM roar_cafe_stores WHERE id = ? AND owner_user_id = ?')
      .get(storeId, ownerId) as any;
    if (!store) {
      res.status(404).json({ error: 'Không tìm thấy điểm bán.' });
      return;
    }

    const body = req.body || {};
    const materialId = Number(body.materialId || 0);
    const actualBase = Math.min(10000000, Math.max(0, Number(body.actualBase ?? 0)));
    const reason = ['test_shot', 'spillage', 'expired', 'unexplained'].includes(String(body.reason || ''))
      ? String(body.reason)
      : 'test_shot';
    const notes = String(body.notes || '').trim().slice(0, 240);
    const applyToStock = body.applyToStock !== false;

    const mat = db.prepare('SELECT * FROM roar_cafe_materials WHERE id = ?').get(materialId) as any;
    if (!mat) {
      res.status(400).json({ error: 'Nguyên vật liệu không tồn tại.' });
      return;
    }

    const invRow = db
      .prepare('SELECT stock_base_qty FROM roar_cafe_store_inventory WHERE store_id = ? AND material_id = ?')
      .get(storeId, materialId) as { stock_base_qty: number } | undefined;
    const theoreticalBase = Number(invRow?.stock_base_qty ?? 0);
    const varianceBase = Number((actualBase - theoreticalBase).toFixed(1));
    const variancePct =
      theoreticalBase > 0 ? Number(((varianceBase / theoreticalBase) * 100).toFixed(1)) : 0;
    const unitCost = Number(mat.pack_price_vnd || 0) / Math.max(1, Number(mat.conversion_factor || 1));
    const lossVnd = varianceBase < 0 ? Math.round(Math.abs(varianceBase) * unitCost) : 0;
    const alertFlag = variancePct < -3 ? 1 : 0;

    const tx = db.transaction(() => {
      db.prepare(`
        INSERT INTO roar_cafe_wastage_audits (
          owner_user_id, store_id, store_name, material_id, material_name_vi, base_unit,
          theoretical_base, actual_base, variance_base, variance_pct, loss_vnd, reason, notes, alert_flag
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        ownerId,
        store.id,
        store.store_name,
        mat.id,
        mat.name_vi,
        mat.base_unit,
        theoreticalBase,
        actualBase,
        varianceBase,
        variancePct,
        lossVnd,
        reason,
        notes,
        alertFlag
      );

      if (applyToStock) {
        db.prepare(
          "UPDATE roar_cafe_store_inventory SET stock_base_qty = ?, updated_at = datetime('now') WHERE store_id = ? AND material_id = ?"
        ).run(actualBase, storeId, materialId);
      }
    });
    tx();

    res.status(201).json({
      ok: true,
      theoreticalBase,
      actualBase,
      varianceBase,
      variancePct,
      lossVnd,
      alertFlag: Boolean(alertFlag),
    });
  });

  // ==================== 14. PUBLIC QR SELF-ORDER → AUTO BOM DEDUCTION ====================

  // Safe public menu view for customers scanning the store/cart/kiosk QR code (no owner PII or stock exposed)
  app.get('/api/roar-cafe/public-store/:storeCode', (req, res) => {
    const storeCode = String(req.params.storeCode || '').trim().toUpperCase().slice(0, 24);
    const store = db
      .prepare("SELECT id, owner_user_id, store_code, store_name, store_type, address FROM roar_cafe_stores WHERE UPPER(store_code) = ? AND status = 'active' LIMIT 1")
      .get(storeCode) as any;
    if (!store) {
      res.status(404).json({ error: 'Không tìm thấy điểm bán ROAR Café cho mã QR này.' });
      return;
    }

    ensureOwnerDefaultRecipes(store.owner_user_id);
    const menu = db
      .prepare('SELECT id, drink_code, name_vi, category, sell_price_vnd FROM roar_cafe_menu_recipes WHERE owner_user_id = ? AND is_active = 1 ORDER BY id ASC')
      .all(store.owner_user_id);

    res.json({
      ok: true,
      store: {
        storeCode: store.store_code,
        storeName: store.store_name,
        storeType: store.store_type,
        address: store.address,
      },
      menu,
    });
  });

  // Public customer submits QR Self-Order (strict server-side price calculation from store owner's recipes)
  app.post('/api/roar-cafe/public-store/:storeCode/orders', (req, res) => {
    const storeCode = String(req.params.storeCode || '').trim().toUpperCase().slice(0, 24);
    const store = db
      .prepare("SELECT id, owner_user_id, store_code, store_name FROM roar_cafe_stores WHERE UPPER(store_code) = ? AND status = 'active' LIMIT 1")
      .get(storeCode) as any;
    if (!store) {
      res.status(404).json({ error: 'Điểm bán không tồn tại.' });
      return;
    }

    const body = req.body || {};
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0 || rawItems.length > 20) {
      res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 món.' });
      return;
    }

    const recipeMap = new Map<number, any>(
      (db.prepare('SELECT * FROM roar_cafe_menu_recipes WHERE owner_user_id = ? AND is_active = 1').all(store.owner_user_id) as any[]).map(
        (r) => [r.id, r]
      )
    );

    const validated: Array<{
      recipeId: number;
      nameVi: string;
      qty: number;
      unitPriceVnd: number;
      lineTotalVnd: number;
      iceLevel: string;
      sugarLevel: string;
    }> = [];
    let totalCups = 0;
    let totalVnd = 0;

    for (const entry of rawItems) {
      const recipeId = Number(entry?.recipeId || 0);
      const qty = Math.min(30, Math.max(1, Math.round(Number(entry?.qty || 1))));
      const recipe = recipeMap.get(recipeId);
      if (!recipe) continue;
      const unitPriceVnd = Number(recipe.sell_price_vnd || 0);
      const lineTotalVnd = unitPriceVnd * qty;
      totalCups += qty;
      totalVnd += lineTotalVnd;
      validated.push({
        recipeId,
        nameVi: recipe.name_vi,
        qty,
        unitPriceVnd,
        lineTotalVnd,
        iceLevel: String(entry?.iceLevel || 'Đá vừa').trim().slice(0, 30),
        sugarLevel: String(entry?.sugarLevel || '100% đường').trim().slice(0, 30),
      });
    }

    if (validated.length === 0) {
      res.status(400).json({ error: 'Món chọn không hợp lệ.' });
      return;
    }

    const customerName = String(body.customerName || 'Khách tại quầy').trim().slice(0, 80);
    const customerPhone = String(body.customerPhone || '').replace(/[^\d]/g, '').slice(0, 15);
    const rawCustomerNote = String(body.customerNote || '').trim().slice(0, 200);
    const pickupSlot = String(body.pickupSlot || 'Lấy ngay (3–5 phút)').trim().slice(0, 40);
    const memberPassCode = String(body.memberPassCode || '').trim().toUpperCase().slice(0, 32);
    const paymentMethod = body.paymentMethod === 'cash' ? 'cash' : 'vietqr';
    let redeemFreeDrink = Boolean(body.redeemFreeDrink) && customerPhone.length >= 9 ? 1 : 0;
    let memberDiscountPct = 0;
    let memberDiscountVnd = 0;
    let appliedPassLabel = '';

    // Apply Unified Charter Member/Neighbor Pass discount (RN26: -12%, RC26: -10%)
    if (memberPassCode) {
      let matchedCardType: 'roar_neighbor' | 'roar_club' | null = null;
      try {
        const cardRow = db
          .prepare("SELECT card_type FROM issued_member_cards WHERE UPPER(card_code) = ? AND status = 'active' LIMIT 1")
          .get(memberPassCode) as { card_type?: string } | undefined;
        if (cardRow?.card_type === 'roar_neighbor') matchedCardType = 'roar_neighbor';
        else if (cardRow?.card_type === 'roar_club') matchedCardType = 'roar_club';
      } catch {
        // table may not exist in older snapshots; fallback to prefix check
      }
      if (!matchedCardType) {
        if (memberPassCode.startsWith('RN26') || memberPassCode === 'ROARNEIGHBOR12') matchedCardType = 'roar_neighbor';
        else if (memberPassCode.startsWith('RC26') || memberPassCode === 'ROARCLUB10') matchedCardType = 'roar_club';
      }
      if (matchedCardType === 'roar_neighbor') {
        memberDiscountPct = 12;
        appliedPassLabel = `Thẻ Hàng Xóm ${memberPassCode} (-12%)`;
      } else if (matchedCardType === 'roar_club') {
        memberDiscountPct = 10;
        appliedPassLabel = `Thẻ Thành Viên ${memberPassCode} (-10%)`;
      }
      if (memberDiscountPct > 0) {
        memberDiscountVnd = Math.round((totalVnd * memberDiscountPct) / 100);
        totalVnd = Math.max(0, totalVnd - memberDiscountVnd);
      }
    }

    // Verify & atomically reserve 1 free stamp drink if eligible
    if (redeemFreeDrink && validated.length > 0) {
      const card = db
        .prepare('SELECT id, free_drinks_available FROM roar_cafe_stamp_cards WHERE owner_user_id = ? AND phone = ?')
        .get(store.owner_user_id, customerPhone) as { id: number; free_drinks_available: number } | undefined;
      if (card && card.free_drinks_available >= 1) {
        const discount = Math.min(...validated.map((v) => v.unitPriceVnd));
        totalVnd = Math.max(0, totalVnd - discount);
        db.prepare(
          "UPDATE roar_cafe_stamp_cards SET free_drinks_available = free_drinks_available - 1, total_free_redeemed = total_free_redeemed + 1, updated_at = datetime('now') WHERE id = ? AND free_drinks_available >= 1"
        ).run(card.id);
      } else {
        redeemFreeDrink = 0;
      }
    }

    const slotTag = pickupSlot && !pickupSlot.startsWith('Lấy ngay') ? `[Hẹn lấy: ${pickupSlot}]` : '';
    const customerNote = [slotTag, rawCustomerNote, appliedPassLabel].filter(Boolean).join(' · ').slice(0, 220);
    const orderCode = `QR-${store.store_code}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const ins = db
      .prepare(`
        INSERT INTO roar_cafe_qr_orders (
          owner_user_id, store_id, store_code, store_name, order_code, customer_name,
          customer_note, payment_method, items_json, total_cups, total_vnd, status,
          customer_phone, redeem_free_drink
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
      `)
      .run(
        store.owner_user_id,
        store.id,
        store.store_code,
        store.store_name,
        orderCode,
        customerName,
        customerNote,
        paymentMethod,
        JSON.stringify(validated),
        totalCups,
        totalVnd,
        customerPhone,
        redeemFreeDrink
      );

    res.status(201).json({
      ok: true,
      order: {
        id: Number(ins.lastInsertRowid),
        orderCode,
        storeName: store.store_name,
        totalCups,
        totalVnd,
        memberDiscountPct,
        memberDiscountVnd,
        appliedPassLabel,
        pickupSlot,
        status: 'pending',
        paymentMethod,
        redeemedFreeDrink: Boolean(redeemFreeDrink),
        items: validated,
      },
    });
  });

  // Public Live Order Status Polling for QR Self-Order Confirmation Ticket
  app.get('/api/roar-cafe/public-store/:storeCode/orders/:orderCode', (req, res) => {
    const storeCode = String(req.params.storeCode || '').trim().toUpperCase().slice(0, 24);
    const orderCode = String(req.params.orderCode || '').trim().toUpperCase().slice(0, 48);
    const row = db
      .prepare(
        'SELECT order_code, status, bom_deducted, total_cups, total_vnd, created_at FROM roar_cafe_qr_orders WHERE UPPER(store_code) = ? AND UPPER(order_code) = ? LIMIT 1'
      )
      .get(storeCode, orderCode) as any;
    if (!row) {
      res.status(404).json({ error: 'Không tìm thấy phiếu lấy nước.' });
      return;
    }
    res.json({
      ok: true,
      orderCode: row.order_code,
      status: row.bom_deducted ? 'completed' : row.status || 'pending',
      totalCups: Number(row.total_cups || 0),
      totalVnd: Number(row.total_vnd || 0),
      createdAt: row.created_at,
    });
  });

  // Public Stamp Card lookup for QR Self-Order (Buy 9 Get 1 Free)
  app.get('/api/roar-cafe/public-store/:storeCode/stamp-card', (req, res) => {
    const storeCode = String(req.params.storeCode || '').trim().toUpperCase().slice(0, 24);
    const phone = String(req.query.phone || '').replace(/[^\d]/g, '').slice(0, 15);
    if (phone.length < 9) {
      res.status(400).json({ error: 'Nhập số điện thoại hợp lệ (9–11 số) để tra cứu thẻ tích điểm.' });
      return;
    }
    const store = db
      .prepare("SELECT owner_user_id FROM roar_cafe_stores WHERE UPPER(store_code) = ? AND status = 'active' LIMIT 1")
      .get(storeCode) as { owner_user_id: number } | undefined;
    if (!store) {
      res.status(404).json({ error: 'Điểm bán không tồn tại.' });
      return;
    }
    const card = db
      .prepare(
        'SELECT phone, customer_name, stamps_count, free_drinks_available, total_cups_lifetime, total_free_redeemed FROM roar_cafe_stamp_cards WHERE owner_user_id = ? AND phone = ?'
      )
      .get(store.owner_user_id, phone) as any;
    res.json({
      ok: true,
      card: card || {
        phone,
        customer_name: 'Khách mới',
        stamps_count: 0,
        free_drinks_available: 0,
        total_cups_lifetime: 0,
        total_free_redeemed: 0,
      },
    });
  });

  // Store staff completes a QR Self-Order → automatically explodes BOM & deducts store inventory!
  app.post('/api/roar-cafe/qr-orders/:id/complete', requireChainManager, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const qrOrderId = Number(req.params.id);
    const qrOrder = db
      .prepare('SELECT * FROM roar_cafe_qr_orders WHERE id = ? AND owner_user_id = ?')
      .get(qrOrderId, ownerId) as any;
    if (!qrOrder) {
      res.status(404).json({ error: 'Không tìm thấy đơn QR tại quầy.' });
      return;
    }
    if (qrOrder.bom_deducted) {
      res.json({ ok: true, alreadyDeducted: true });
      return;
    }

    let items: any[] = [];
    try {
      items = JSON.parse(qrOrder.items_json || '[]');
    } catch {
      items = [];
    }

    const materials = db.prepare('SELECT * FROM roar_cafe_materials').all() as any[];
    const matById = new Map<number, any>(materials.map((m) => [m.id, m]));
    const recipeMap = new Map<number, any>(
      (db.prepare('SELECT * FROM roar_cafe_menu_recipes WHERE owner_user_id = ?').all(ownerId) as any[]).map((r) => [
        r.id,
        r,
      ])
    );

    const deductionMap = new Map<number, number>();
    let totalCogsVnd = 0;
    const drinksSummary: Array<{ recipeId: number; nameVi: string; qty: number; revenueVnd: number }> = [];

    for (const item of items) {
      const recipe = recipeMap.get(Number(item.recipeId));
      const qty = Number(item.qty || 1);
      if (!recipe || qty <= 0) continue;
      drinksSummary.push({
        recipeId: recipe.id,
        nameVi: recipe.name_vi,
        qty,
        revenueVnd: Number(item.lineTotalVnd || recipe.sell_price_vnd * qty),
      });
      let bom: Array<{ materialId: number; qtyBase: number }> = [];
      try {
        bom = JSON.parse(recipe.bom_json || '[]');
      } catch {
        bom = [];
      }
      for (const b of bom) {
        const consumed = Number(b.qtyBase || 0) * qty;
        if (b.materialId > 0 && consumed > 0) {
          deductionMap.set(b.materialId, (deductionMap.get(b.materialId) || 0) + consumed);
          const mat = matById.get(b.materialId);
          if (mat) {
            totalCogsVnd += (Number(mat.pack_price_vnd) / Math.max(1, Number(mat.conversion_factor))) * consumed;
          }
        }
      }
    }

    const deductedBomSummary: any[] = [];
    const tx = db.transaction(() => {
      for (const [materialId, consumedBase] of deductionMap.entries()) {
        const mat = matById.get(materialId);
        const cur = db
          .prepare('SELECT stock_base_qty FROM roar_cafe_store_inventory WHERE store_id = ? AND material_id = ?')
          .get(qrOrder.store_id, materialId) as { stock_base_qty: number } | undefined;
        const nextQty = Math.max(0, Number((Number(cur?.stock_base_qty || 0) - consumedBase).toFixed(2)));
        if (cur) {
          db.prepare(
            "UPDATE roar_cafe_store_inventory SET stock_base_qty = ?, updated_at = datetime('now') WHERE store_id = ? AND material_id = ?"
          ).run(nextQty, qrOrder.store_id, materialId);
        }
        deductedBomSummary.push({
          materialId,
          materialCode: mat?.material_code || '',
          nameVi: mat?.name_vi || '',
          baseUnit: mat?.base_unit || 'g',
          consumedBase: Number(consumedBase.toFixed(1)),
          remainingBase: nextQty,
        });
      }

      db.prepare(
        "UPDATE roar_cafe_qr_orders SET status = 'completed', bom_deducted = 1, completed_at = datetime('now') WHERE id = ?"
      ).run(qrOrderId);

      db.prepare(`
        INSERT INTO roar_cafe_sales_logs (
          owner_user_id, store_id, store_name, shift_label, total_cups,
          total_revenue_vnd, total_cogs_vnd, drinks_json, deducted_bom_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        ownerId,
        qrOrder.store_id,
        qrOrder.store_name,
        `QR Self-Order ${qrOrder.order_code}`,
        qrOrder.total_cups,
        qrOrder.total_vnd,
        Math.round(totalCogsVnd),
        JSON.stringify(drinksSummary),
        JSON.stringify(deductedBomSummary)
      );

      // Auto-credit Chain Café Stamp Card (Buy 9 Get 1 Free) when customer phone provided
      const phone = String(qrOrder.customer_phone || '').replace(/[^\d]/g, '').slice(0, 15);
      const earnedCups = Math.max(0, Number(qrOrder.total_cups || 0) - (qrOrder.redeem_free_drink ? 1 : 0));
      if (phone.length >= 9 && earnedCups > 0) {
        const existing = db
          .prepare('SELECT * FROM roar_cafe_stamp_cards WHERE owner_user_id = ? AND phone = ?')
          .get(ownerId, phone) as any;
        const nextTotalStamps = Number(existing?.stamps_count || 0) + earnedCups;
        const newlyEarnedFree = Math.floor(nextTotalStamps / 9);
        const remainderStamps = nextTotalStamps % 9;
        if (existing) {
          db.prepare(`
            UPDATE roar_cafe_stamp_cards
            SET customer_name = ?,
                stamps_count = ?,
                free_drinks_available = free_drinks_available + ?,
                total_cups_lifetime = total_cups_lifetime + ?,
                updated_at = datetime('now')
            WHERE id = ?
          `).run(
            qrOrder.customer_name || existing.customer_name,
            remainderStamps,
            newlyEarnedFree,
            earnedCups,
            existing.id
          );
        } else {
          db.prepare(`
            INSERT INTO roar_cafe_stamp_cards (
              owner_user_id, phone, customer_name, stamps_count, free_drinks_available, total_cups_lifetime
            ) VALUES (?, ?, ?, ?, ?, ?)
          `).run(ownerId, phone, qrOrder.customer_name || 'Khách thân thiết', remainderStamps, newlyEarnedFree, earnedCups);
        }
      }
    });
    tx();

    res.json({ ok: true, deductedBom: deductedBomSummary });
  });

  // ==================== 15. SHIFT Z-REPORT (CASH DRAWER & VIETQR RECONCILIATION) ====================
  app.post('/api/roar-cafe/stores/:id/shift-close', requireChainManager, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const storeId = Number(req.params.id);
    const store = db
      .prepare('SELECT * FROM roar_cafe_stores WHERE id = ? AND owner_user_id = ?')
      .get(storeId, ownerId) as any;
    if (!store) {
      res.status(404).json({ error: 'Không tìm thấy điểm bán.' });
      return;
    }

    const body = req.body || {};
    const shiftLabel = String(body.shiftLabel || 'Chốt ca thu ngân cuối ngày').trim().slice(0, 80);
    const cashActualVnd = Math.min(500000000, Math.max(0, Math.round(Number(body.cashActualVnd || 0))));
    const notes = String(body.notes || '').trim().slice(0, 260);

    // Aggregate today's completed QR orders by payment method + manual shift logs
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const qrToday = db
      .prepare(
        "SELECT payment_method, total_cups, total_vnd FROM roar_cafe_qr_orders WHERE store_id = ? AND owner_user_id = ? AND status = 'completed' AND substr(created_at, 1, 10) = ?"
      )
      .all(storeId, ownerId, todayPrefix) as Array<{ payment_method: string; total_cups: number; total_vnd: number }>;

    const salesToday = db
      .prepare(
        "SELECT shift_label, total_cups, total_revenue_vnd FROM roar_cafe_sales_logs WHERE store_id = ? AND owner_user_id = ? AND substr(created_at, 1, 10) = ?"
      )
      .all(storeId, ownerId, todayPrefix) as Array<{ shift_label: string; total_cups: number; total_revenue_vnd: number }>;

    let cashExpectedVnd = 0;
    let vietqrExpectedVnd = 0;
    let totalCups = 0;
    for (const q of qrToday) {
      totalCups += Number(q.total_cups || 0);
      if (q.payment_method === 'cash') cashExpectedVnd += Number(q.total_vnd || 0);
      else vietqrExpectedVnd += Number(q.total_vnd || 0);
    }
    // Include manual non-QR sales logs as expected cash unless user overrides
    for (const s of salesToday) {
      if (!String(s.shift_label || '').startsWith('QR Self-Order')) {
        totalCups += Number(s.total_cups || 0);
        cashExpectedVnd += Number(s.total_revenue_vnd || 0);
      }
    }

    const totalRevenueVnd = cashExpectedVnd + vietqrExpectedVnd;
    const cashVarianceVnd = cashActualVnd - cashExpectedVnd;
    const reportCode = `ZRP-${store.store_code}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    db.prepare(`
      INSERT INTO roar_cafe_shift_reports (
        owner_user_id, store_id, store_name, report_code, shift_label,
        cash_expected_vnd, cash_actual_vnd, vietqr_expected_vnd, cash_variance_vnd,
        total_cups, total_revenue_vnd, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      ownerId,
      store.id,
      store.store_name,
      reportCode,
      shiftLabel,
      cashExpectedVnd,
      cashActualVnd,
      vietqrExpectedVnd,
      cashVarianceVnd,
      totalCups,
      totalRevenueVnd,
      notes
    );

    logAudit(ownerId, req.authUser!.email, 'close_shift_z_report', 'roar_cafe_shift_report', reportCode, {
      storeId,
      cashExpectedVnd,
      cashActualVnd,
      vietqrExpectedVnd,
      cashVarianceVnd,
    });

    res.status(201).json({
      ok: true,
      report: {
        reportCode,
        storeName: store.store_name,
        shiftLabel,
        cashExpectedVnd,
        cashActualVnd,
        vietqrExpectedVnd,
        cashVarianceVnd,
        totalCups,
        totalRevenueVnd,
      },
    });
  });
}
