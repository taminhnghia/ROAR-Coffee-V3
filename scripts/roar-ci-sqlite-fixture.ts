/**
 * ROAR DOS 4.0 — Deterministic Synthetic SQLite CI Fixture Builder
 *
 * Uses the REAL application schema and migrations from server/db.ts inside an
 * isolated ROAR_DATA_DIR (never touches public/roar-snapshot.json or repo data/).
 *
 * Usage:
 *   ROAR_DATA_DIR=/tmp/roar-ci-db npm run db:ci-fixture
 */

import fs from 'node:fs';
import path from 'node:path';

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
  try {
    initDatabase();

    // Ensure at least one synthetic product, customer, order, order item, wallet & points ledger record exist
    // without duplicating if the fixture script is run twice.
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
    const prodRow = db.prepare('SELECT id, sku, name_vi, name_en, price_vnd FROM products WHERE slug = ? LIMIT 1').get(synthProdSlug) as {
      id: number;
      sku: string;
      name_vi: string;
      name_en: string;
      price_vnd: number;
    };

    const synthOrderNumber = 'CI-ORD-SYNTH-001';
    const existingOrder = db.prepare('SELECT id FROM orders WHERE order_number = ? LIMIT 1').get(synthOrderNumber) as { id: number } | undefined;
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
      products: (db.prepare('SELECT COUNT(*) AS c FROM products').get() as { c: number }).c,
      users: (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c,
      orders: (db.prepare('SELECT COUNT(*) AS c FROM orders').get() as { c: number }).c,
      orderItems: (db.prepare('SELECT COUNT(*) AS c FROM order_items').get() as { c: number }).c,
      pointsLedger: (db.prepare('SELECT COUNT(*) AS c FROM points_ledger').get() as { c: number }).c,
      syntheticOnly: true,
    };
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    db.close();
  }
}

main().catch((err) => {
  console.error('[db:ci-fixture] Failed:', err);
  process.exit(1);
});
