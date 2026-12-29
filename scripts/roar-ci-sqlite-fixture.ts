/**
 * ROAR DOS 4.0 — Deterministic Synthetic SQLite CI Fixture Builder
 *
 * Uses the REAL application schema and migrations from server/db.ts plus all
 * schema-initializing route registrars inside an isolated ROAR_DATA_DIR
 * (never touches public/roar-snapshot.json or repo data/).
 *
 * Usage:
 *   ROAR_DATA_DIR=/tmp/roar-ci-db npm run db:ci-fixture
 */

import fs from 'node:fs';
import path from 'node:path';
import express, { type RequestHandler } from 'express';

async function main(): Promise<void> {
  const rawDir = String(process.env.ROAR_DATA_DIR || '').trim();
  if (!rawDir) {
    console.error('[db:ci-fixture] ROAR_DATA_DIR must be set to an isolated temporary directory.');
    process.exit(1);
  }
  const targetDir = path.resolve(rawDir);
  const repoDataDir = path.resolve(process.cwd(), 'data');
  if (targetDir === repoDataDir || targetDir.startsWith(repoDataDir + path.sep)) {
    console.error('[db:ci-fixture] Refusing to write synthetic CI fixture into repository data/ directory.');
    process.exit(1);
  }

  fs.mkdirSync(targetDir, { recursive: true });
  process.env.ROAR_DATA_DIR = targetDir;
  process.env.ROAR_CI_SYNTHETIC_FIXTURE = 'true';

  const { db, initDatabase } = await import('../server/db.ts');
  let exitCode = 0;
  try {
    initDatabase();

    // Register all schema-initializing backend modules onto a disposable Express app
    // (never listens on a port) so the isolated CI database has the complete 200+ table
    // schema expected by AC18 backup/restore and E2E business lifecycle tests.
    const app = express();
    const noopAuth: RequestHandler = (_req, _res, next) => next();
    const noopRequirePerm = () => noopAuth;
    const noopLogAudit = () => undefined;
    const noopSync = () => undefined;
    const noopNotify = () => undefined;
    const noopPoints = () => ({ available: 0, pending: 0, totalEarned: 0, redeemed: 0, reversed: 0, expired: 0, expiringSoon: 0 });
    const noopVnDate = () => new Date().toISOString().slice(0, 10);

    const [
      { registerMarketPricesRoutes },
      { registerVisitAnalyticsRoutes },
      { registerBaristaLensRoutes },
      { registerRecoveryEngineRoutes },
      { registerLogisticsZnsRoutes },
      { registerMultiBranchRoutes },
      { registerRoarCafeChainRoutes },
      { registerGrowthExpansionRoutes },
      { registerEcosystemExpansionRoutes },
      { registerViralEngagementRoutes, registerAffiliateRoutes },
      { registerRoarEnterpriseRoutes },
      { registerRoarProSuiteRoutes },
      { registerRoarSpecialtySuiteRoutes },
      { registerOpsPosRoutes },
      { registerCommunityRoutes },
      { registerEcosystemNewRoutes },
      { registerCommunityCommerceRoutes },
      { registerEngagementRoutes },
      { registerRoarGiftRoutes },
      { registerSocialFlowRoutes },
      { ensureAlpha3StableTables },
    ] = await Promise.all([
      import('../server/marketPrices.ts'),
      import('../server/analyticsVisits.ts'),
      import('../server/baristaLensRoutes.ts'),
      import('../server/recoveryEngineRoutes.ts'),
      import('../server/logisticsZnsRoutes.ts'),
      import('../server/multiBranchRoutes.ts'),
      import('../server/roarCafeChainRoutes.ts'),
      import('../server/growthExpansionRoutes.ts'),
      import('../server/ecosystemExpansionRoutes.ts'),
      import('../serverViralEngagementRoutes.ts').then(async (v) => ({
        registerViralEngagementRoutes: v.registerViralEngagementRoutes,
        registerAffiliateRoutes: (await import('../serverAffiliateRoutes.ts')).registerAffiliateRoutes,
      })),
      import('../src/server/roarEnterpriseRoutes.ts'),
      import('../src/server/roarProSuiteRoutes.ts'),
      import('../src/server/roarSpecialtySuiteRoutes.ts'),
      import('../serverOpsPosRoutes.ts'),
      import('../serverCommunityRoutes.ts'),
      import('../serverEcosystemNewRoutes.ts'),
      import('../src/server/communityCommerceRoutes.ts'),
      import('../serverEngagementRoutes.ts'),
      import('../src/server/roarGiftRoutes.ts'),
      import('../src/server/socialflowRoutes.ts'),
      import('../server/services/roarDomainServices.ts'),
    ]);

    registerMarketPricesRoutes(app, db, { isProd: false, requirePermission: noopRequirePerm });
    registerVisitAnalyticsRoutes(app, db);
    registerBaristaLensRoutes(app, db);
    registerRecoveryEngineRoutes({ app, db, requireOrdersPermission: noopAuth, logAudit: noopLogAudit });
    const znsCtrl = registerLogisticsZnsRoutes({ app, db, requireOrdersPermission: noopAuth, logAudit: noopLogAudit });
    registerMultiBranchRoutes({ app, db, requireAuth: noopAuth, logAudit: noopLogAudit });
    registerRoarCafeChainRoutes({
      app,
      db,
      requireAuth: noopAuth,
      requireOrdersPermission: noopAuth,
      logAudit: noopLogAudit,
    });
    registerGrowthExpansionRoutes({
      app,
      db,
      requireOrdersPermission: noopAuth,
      getLogisticsZnsCtrl: () => znsCtrl,
      logAudit: noopLogAudit,
    });
    registerEcosystemExpansionRoutes({ app, db, requireOrdersPermission: noopAuth, logAudit: noopLogAudit });
    registerViralEngagementRoutes(app, db, {
      requireAuth: noopAuth,
      getVietnamDateStr: noopVnDate,
      getPointsSummary: noopPoints,
      syncUserTierInDb: noopSync,
      createUserNotification: noopNotify,
    });
    registerAffiliateRoutes(app, db, { requireAuth: noopAuth, createUserNotification: noopNotify });
    registerRoarEnterpriseRoutes(app, db, { requirePermission: noopRequirePerm });
    registerRoarProSuiteRoutes(app, db, { requireAuth: noopAuth, requirePermission: noopRequirePerm });
    registerRoarSpecialtySuiteRoutes(app, db, { requireAuth: noopAuth, requirePermission: noopRequirePerm });
    registerOpsPosRoutes(app, db, {
      requirePermission: noopRequirePerm,
      getPointsSummary: noopPoints,
      syncUserTierInDb: noopSync,
      createUserNotification: noopNotify,
      scheduleSnapshotSync: noopSync,
    });
    registerCommunityRoutes(app, db, {
      requireAuth: noopAuth,
      createUserNotification: noopNotify,
      scheduleSnapshotSync: noopSync,
    });
    registerEcosystemNewRoutes(app, db, {
      requireAuth: noopAuth,
      requirePermission: noopRequirePerm,
      createUserNotification: noopNotify,
    });
    registerCommunityCommerceRoutes({
      app,
      db,
      requireAuth: noopAuth,
      createUserNotification: noopNotify,
      scheduleSnapshotSync: noopSync,
    });
    registerEngagementRoutes(app, db, {
      requireAuth: noopAuth,
      createUserNotification: noopNotify,
      scheduleSnapshotSync: noopSync,
    });
    registerRoarGiftRoutes(app, db, { requireAuth: noopAuth, requirePermission: noopRequirePerm });
    registerSocialFlowRoutes(app, db, {
      requirePermission: noopRequirePerm,
      logAudit: noopLogAudit,
      scheduleSnapshotSync: noopSync,
    });
    ensureAlpha3StableTables(db);

    // Ensure deterministic synthetic customer, product, order, order item, wallet & points ledger
    // exist without duplicating if the fixture script is executed twice.
    const synthUserEmail = 'ci-synthetic@example.invalid';
    db.prepare(
      `INSERT OR IGNORE INTO users (
        full_name, email, phone, password_hash, role, member_code, tier, wallet_balance_vnd
      ) VALUES (?, ?, ?, ?, 'customer', ?, 'ROAR Member', ?)`
    ).run('CI Synthetic Customer', synthUserEmail, '0900000000', 'synthetic_non_login_hash', 'CI-MEMBER-001', 250000);

    const userRow = db.prepare('SELECT id FROM users WHERE email = ? LIMIT 1').get(synthUserEmail) as { id: number };
    const synthProdSlug = 'ci-synthetic-roar-coffee';
    db.prepare(
      `INSERT OR IGNORE INTO products (
        slug, sku, barcode, category, name_vi, name_en, description_vi, description_en,
        coffee_type, price_vnd, price_usd, inventory, status, is_demo_data
      ) VALUES (?, ?, ?, 'roasted', ?, ?, ?, ?, 'Robusta', 185000, 7.5, 50, 'active', 1)`
    ).run(
      synthProdSlug,
      'CI-SYNTH-SKU-001',
      '8930000000001',
      'Cà phê mẫu CI',
      'CI Synthetic Coffee',
      'Sản phẩm tổng hợp phục vụ kiểm thử CI.',
      'Synthetic product for CI verification.'
    );
    const prodRow = db
      .prepare('SELECT id, sku, name_vi, name_en, price_vnd FROM products WHERE slug = ? LIMIT 1')
      .get(synthProdSlug) as {
      id: number;
      sku: string;
      name_vi: string;
      name_en: string;
      price_vnd: number;
    };

    const synthOrderNumber = 'CI-ORD-SYNTH-001';
    const existingOrder = db
      .prepare('SELECT id FROM orders WHERE order_number = ? LIMIT 1')
      .get(synthOrderNumber) as { id: number } | undefined;
    if (!existingOrder) {
      const res = db
        .prepare(
          `INSERT INTO orders (
            order_number, user_id, customer_name, customer_email, customer_phone, shipping_address,
            subtotal, discount_amount, shipping_fee, total, payment_method, payment_status, order_status
          ) VALUES (?, ?, 'CI Synthetic Customer', ?, '0900000000', '123 CI Test St', ?, 0, 0, ?, 'cod', 'awaiting_payment', 'Pending')`
        )
        .run(synthOrderNumber, userRow.id, synthUserEmail, prodRow.price_vnd * 2, prodRow.price_vnd * 2);
      const orderId = Number(res.lastInsertRowid);
      db.prepare(
        `INSERT INTO order_items (
          order_id, product_id, sku, product_name_vi, product_name_en, variant_label, quantity, unit_price_vnd, line_total_vnd
        ) VALUES (?, ?, ?, ?, ?, '500g', 2, ?, ?)`
      ).run(orderId, prodRow.id, prodRow.sku, prodRow.name_vi, prodRow.name_en, prodRow.price_vnd, prodRow.price_vnd * 2);

      db.prepare(
        `INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en)
         VALUES (?, ?, 'earn_available', 37, 'Điểm mẫu kiểm thử CI', 'CI synthetic loyalty points')`
      ).run(userRow.id, orderId);
    }

    const summary = {
      ok: true,
      dbPath: path.join(targetDir, 'roar_coffee.db'),
      tables: (
        db.prepare("SELECT COUNT(*) AS c FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get() as {
          c: number;
        }
      ).c,
      products: (db.prepare('SELECT COUNT(*) AS c FROM products').get() as { c: number }).c,
      users: (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c,
      orders: (db.prepare('SELECT COUNT(*) AS c FROM orders').get() as { c: number }).c,
      orderItems: (db.prepare('SELECT COUNT(*) AS c FROM order_items').get() as { c: number }).c,
      pointsLedger: (db.prepare('SELECT COUNT(*) AS c FROM points_ledger').get() as { c: number }).c,
      syntheticOnly: true,
    };
    console.log(JSON.stringify(summary, null, 2));
  } catch (err) {
    exitCode = 1;
    console.error('[db:ci-fixture] Failed:', err);
  } finally {
    try {
      db.close();
    } catch {
      // ignore close errors
    }
    process.exit(exitCode);
  }
}

void main();
