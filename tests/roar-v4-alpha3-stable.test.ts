import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import express from 'express';
import Database from 'better-sqlite3';
import {
  APP_TAGLINE,
  APP_VERSION,
} from '../src/lib/appVersion.ts';
import {
  appendSafeSheet,
  createSafeWorkbook,
  exportWorkbookToXlsxBuffer,
  jsonToSafeSheet,
  parseSpreadsheetBuffer,
  safeSheetToJson,
} from '../src/lib/spreadsheetService.ts';
import {
  attachAuth,
  hashPassword,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
} from '../server/auth.ts';
import {
  awardOrderLoyaltyPoints,
  calculateAuthoritativeOrderQuote,
  cancelOrReturnOrder,
  ensureAlpha3StableTables,
  getLiveReconciliationSummary,
  getMasterDataConsistency,
  getMasterDataSummary,
  getOperatingModeStatus,
  issueOrderInventory,
  recordOrderPayment,
  reserveOrderInventory,
} from '../server/services/roarDomainServices.ts';
import { registerAlpha3StableRoutes } from '../server/services/registerAlpha3StableRoutes.ts';

function cloneLiveDbToTemp(): { dir: string; dbPath: string; db: Database.Database } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roar-alpha3-stable-'));
  const src = path.resolve(process.env.ROAR_DATA_DIR || 'data', 'roar_coffee.db');
  const dbPath = path.join(dir, 'roar_coffee.test.db');
  fs.copyFileSync(src, dbPath);
  const db = new Database(dbPath);
  ensureAlpha3StableTables(db);
  return { dir, dbPath, db };
}

function cleanupTemp(dir: string, db: Database.Database) {
  try {
    db.close();
  } catch {
    // ignore
  }
  fs.rmSync(dir, { recursive: true, force: true });
}

test('Version sync: package.json and appVersion.ts match 4.0.0-rc.8-production-verified-candidate and xlsx is removed', () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8')) as {
    version: string;
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  assert.equal(pkg.version, '4.0.0-rc.8-production-verified-candidate');
  assert.equal(APP_VERSION, '4.0.0-rc.8-production-verified-candidate');
  assert.equal(APP_TAGLINE, 'ROAR Coffee – Khơi bản lĩnh. Đậm chất riêng.');
  assert.equal(pkg.dependencies?.xlsx, undefined, 'vulnerable xlsx must be removed');
  assert.equal(pkg.devDependencies?.xlsx, undefined);
  assert.ok(pkg.dependencies?.exceljs, 'exceljs must be installed');
});

test('CI/CD hygiene: Bun workflow matches single bun.lock without conflicting lockfiles', () => {
  const wf = fs.readFileSync(path.resolve('.github/workflows/roar-dos-ci.yml'), 'utf8');
  assert.ok(wf.includes('oven-sh/setup-bun@v2'), 'CI must setup Bun');
  assert.ok(wf.includes('bun install --frozen-lockfile'), 'CI must install with frozen bun.lock');
  assert.ok(!wf.includes("cache: 'npm'"), 'CI must not use npm cache without package-lock.json');
  assert.ok(fs.existsSync(path.resolve('bun.lock')), 'bun.lock must exist');
  assert.equal(fs.existsSync(path.resolve('package-lock.json')), false, 'no conflicting package-lock.json');
});

test('ExcelJS engine: round-trips Vietnamese Unicode, preserves negative numbers, neutralizes formulas, rejects bad files', async () => {
  const wb = createSafeWorkbook();
  const ws = jsonToSafeSheet([
    {
      sku: 'ROAR-TEST-01',
      name: 'Cà phê Rang Mộc Đắk Lắk – Đậm chất riêng',
      delta: -12,
      price: 245000,
      note: '=HYPERLINK("https://evil.example","Click")',
    },
  ]);
  appendSafeSheet(wb, ws, 'SanPham');

  const buf = await exportWorkbookToXlsxBuffer(wb);
  assert.ok(buf.byteLength > 500, 'exported .xlsx buffer must be non-empty PKZIP');

  const parsed = await parseSpreadsheetBuffer(buf);
  const rows = safeSheetToJson<Record<string, unknown>>(parsed.Sheets[parsed.SheetNames[0]]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].sku, 'ROAR-TEST-01');
  assert.equal(rows[0].name, 'Cà phê Rang Mộc Đắk Lắk – Đậm chất riêng');
  assert.equal(rows[0].delta, -12, 'negative numeric values must be preserved');
  assert.equal(rows[0].price, 245000);
  assert.ok(String(rows[0].note).startsWith("'="), 'formula injection string must be neutralized');

  // Legacy OLE2 .xls signature must be rejected
  const ole2 = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0x00, 0x01, 0x02, 0x03]);
  await assert.rejects(() => parseSpreadsheetBuffer(ole2), /\.xls/);

  // Random binary executable must be rejected
  const badBin = new Uint8Array([0x7f, 0x45, 0x4c, 0x46, 0x00, 0x00, 0x01, 0x00]);
  await assert.rejects(() => parseSpreadsheetBuffer(badBin), /Chữ ký file không hợp lệ/);
});

test('Operating Mode detection clearly distinguishes preview, demo, and operating modes', () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevDisableDemo = process.env.ROAR_ERP_DISABLE_DEMO_SWITCH;
  try {
    process.env.NODE_ENV = 'development';
    process.env.ROAR_ERP_DISABLE_DEMO_SWITCH = 'false';
    const preview = getOperatingModeStatus({ isExternalDataDir: false, isAuthSecretConfigured: false });
    assert.equal(preview.mode, 'preview');
    assert.equal(preview.deferredServicesActive, false);

    process.env.NODE_ENV = 'production';
    process.env.ROAR_ERP_DISABLE_DEMO_SWITCH = 'false';
    const demo = getOperatingModeStatus({ isExternalDataDir: true, isAuthSecretConfigured: true });
    assert.equal(demo.mode, 'demo');

    process.env.NODE_ENV = 'production';
    process.env.ROAR_ERP_DISABLE_DEMO_SWITCH = 'true';
    const operating = getOperatingModeStatus({
      isExternalDataDir: true,
      isAuthSecretConfigured: true,
      storageVerifiedWritable: true,
    });
    assert.equal(operating.mode, 'operating');
    assert.equal(operating.serverlessEphemeralWarning, false);

    // Production without persistent disk must NOT falsely claim operating mode
    const prodNoDisk = getOperatingModeStatus({ isExternalDataDir: false, isAuthSecretConfigured: true });
    assert.equal(prodNoDisk.mode, 'preview');
    assert.equal(prodNoDisk.serverlessEphemeralWarning, true);
  } finally {
    process.env.NODE_ENV = prevNodeEnv;
    if (prevDisableDemo === undefined) delete process.env.ROAR_ERP_DISABLE_DEMO_SWITCH;
    else process.env.ROAR_ERP_DISABLE_DEMO_SWITCH = prevDisableDemo;
  }
});

test('E2E 12-Step Business Flow via REAL Express HTTP API + isolated cloned SQLite DB', async () => {
  const { dir, db } = cloneLiveDbToTemp();
  const app = express();
  app.use(express.json());
  app.use(attachAuth);
  registerAlpha3StableRoutes(app, {
    db,
    isExternalDataDir: false,
    isAuthSecretConfigured: false,
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Verify customer password hashing & user creation (isolated DB)
    const testEmail = `e2e_${crypto.randomBytes(4).toString('hex')}@roarcoffee.test`;
    const pwHash = hashPassword('StrongPass!2026');
    assert.equal(verifyPassword('StrongPass!2026', pwHash), true);
    assert.equal(verifyPassword('WrongPass', pwHash), false);
    const memberCode = `E2E-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const userRes = db
      .prepare(
        `INSERT INTO users (member_code, email, password_hash, full_name, role, admin_role, admin_permissions_json)
         VALUES (?, ?, ?, 'Khách Test E2E', 'customer', 'none', '[]')`
      )
      .run(memberCode, testEmail, pwHash);
    const customerId = Number(userRes.lastInsertRowid);

    // Prepare real RBAC DB rows & tokens (order_manager with 'orders', content_editor without 'orders', customer)
    const mgrCode = `MGR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const mgrEmail = `mgr_${crypto.randomBytes(3).toString('hex')}@roarcoffee.test`;
    const mgrId = Number(
      db
        .prepare(
          `INSERT INTO users (member_code, email, password_hash, full_name, role, admin_role, admin_permissions_json)
           VALUES (?, ?, ?, 'Ops Manager', 'admin', 'order_manager', ?)`
        )
        .run(mgrCode, mgrEmail, pwHash, JSON.stringify(['overview', 'orders'])).lastInsertRowid
    );
    const edCode = `ED-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const edEmail = `ed_${crypto.randomBytes(3).toString('hex')}@roarcoffee.test`;
    const edId = Number(
      db
        .prepare(
          `INSERT INTO users (member_code, email, password_hash, full_name, role, admin_role, admin_permissions_json)
           VALUES (?, ?, ?, 'Content Editor', 'admin', 'content_editor', ?)`
        )
        .run(edCode, edEmail, pwHash, JSON.stringify(['overview', 'media'])).lastInsertRowid
    );

    // Separate finance_manager user for Segregation of Duties (Alpha 4)
    const finCode = `FIN-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const finEmail = `fin_${crypto.randomBytes(3).toString('hex')}@roarcoffee.test`;
    const finId = Number(
      db
        .prepare(
          `INSERT INTO users (member_code, email, password_hash, full_name, role, admin_role, admin_permissions_json)
           VALUES (?, ?, ?, 'Finance Manager', 'admin', 'finance_manager', ?)`
        )
        .run(
          finCode,
          finEmail,
          pwHash,
          JSON.stringify(['overview', 'record_payment', 'approve_refund', 'view_financial_reports'])
        ).lastInsertRowid
    );

    const adminToken = signSessionToken({
      userId: mgrId,
      email: mgrEmail,
      role: 'admin',
    });
    const financeToken = signSessionToken({
      userId: finId,
      email: finEmail,
      role: 'admin',
    });
    const customerToken = signSessionToken({
      userId: customerId,
      email: testEmail,
      role: 'customer',
    });

    // Verify public operating-mode endpoint exposes no secrets
    const modeRes = await fetch(`${baseUrl}/api/system/operating-mode`);
    assert.equal(modeRes.status, 200);
    const modeJson = (await modeRes.json()) as Record<string, unknown>;
    assert.ok(['preview', 'demo', 'operating'].includes(String(modeJson.mode)));
    assert.equal(modeJson.AUTH_SECRET, undefined);

    // Verify RBAC: unauthenticated & customer tokens MUST get 401/403 on admin routes
    assert.equal((await fetch(`${baseUrl}/api/master-data/summary`)).status, 401);
    assert.equal((await fetch(`${baseUrl}/api/erp/reconciliation/live`)).status, 401);
    assert.equal(
      (
        await fetch(`${baseUrl}/api/erp/orders/ROAR-TEST/workflow`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: `${SESSION_COOKIE_NAME}=${customerToken}`,
          },
          body: JSON.stringify({ action: 'confirm' }),
        })
      ).status,
      403
    );

    // Verify least-privilege RBAC: admin lacking 'orders' permission MUST get 403
    const editorToken = signSessionToken({
      userId: edId,
      email: edEmail,
      role: 'admin',
    });
    assert.equal(
      (
        await fetch(`${baseUrl}/api/erp/orders/ROAR-TEST/workflow`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: `${SESSION_COOKIE_NAME}=${editorToken}`,
          },
          body: JSON.stringify({ action: 'confirm' }),
        })
      ).status,
      403
    );

    // 2. View real product & calculate server-authoritative pricing
    const product = db
      .prepare("SELECT id, sku, name_vi, name_en, price_vnd, inventory FROM products WHERE status = 'active' AND inventory >= 5 LIMIT 1")
      .get() as { id: number; sku: string; name_vi: string; name_en: string; price_vnd: number; inventory: number };
    assert.ok(product, 'must have an active product with inventory >= 5');
    const initialStock = Number(product.inventory);

    const quoteRes = await fetch(`${baseUrl}/api/pricing/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [{ sku: product.sku, quantity: 2 }] }),
    });
    assert.equal(quoteRes.status, 200);
    const quoteJson = (await quoteRes.json()) as {
      ok: boolean;
      quote: ReturnType<typeof calculateAuthoritativeOrderQuote>;
    };
    assert.equal(quoteJson.ok, true);
    assert.equal(quoteJson.quote.subtotalVnd, product.price_vnd * 2);
    assert.equal(quoteJson.quote.cogsStatus, 'unknown_not_inferred');

    // 3-4. Create order with SQLite idempotency record (prevents duplicate order)
    const orderNumber = `ROAR-E2E-${Date.now()}`;
    const orderIns = db
      .prepare(
        `INSERT INTO orders (order_number, user_id, customer_name, customer_email, customer_phone, shipping_address, subtotal, shipping_fee, total, payment_method, payment_status, order_status)
         VALUES (?, ?, 'Khách Test E2E', ?, '0900000001', 'TP. Hồ Chí Minh', ?, ?, ?, 'bank_transfer', 'awaiting_payment', 'Pending')`
      )
      .run(
        orderNumber,
        customerId,
        testEmail,
        quoteJson.quote.subtotalVnd,
        quoteJson.quote.shippingFeeVnd,
        quoteJson.quote.totalVnd
      );
    const orderId = Number(orderIns.lastInsertRowid);
    db.prepare(
      `INSERT INTO order_items (order_id, product_id, sku, product_name_vi, product_name_en, variant_label, quantity, unit_price_vnd, line_total_vnd)
       VALUES (?, ?, ?, ?, ?, '250g', 2, ?, ?)`
    ).run(orderId, product.id, product.sku, product.name_vi, product.name_en, product.price_vnd, quoteJson.quote.subtotalVnd);

    const idemKey = `hdr:e2e-${orderNumber}`;
    db.prepare('INSERT INTO roar_order_idempotency (idempotency_key, order_number, user_id, total_vnd) VALUES (?, ?, ?, ?)').run(
      idemKey,
      orderNumber,
      customerId,
      quoteJson.quote.totalVnd
    );
    const dupOrderAttempt = db
      .prepare('INSERT OR IGNORE INTO roar_order_idempotency (idempotency_key, order_number, user_id, total_vnd) VALUES (?, ?, ?, ?)')
      .run(idemKey, `${orderNumber}-DUP`, customerId, quoteJson.quote.totalVnd);
    assert.equal(dupOrderAttempt.changes, 0, 'duplicate order idempotency key must be blocked');

    const adminHeaders = {
      'Content-Type': 'application/json',
      Cookie: `${SESSION_COOKIE_NAME}=${adminToken}`,
    };
    const financeHeaders = {
      'Content-Type': 'application/json',
      Cookie: `${SESSION_COOKIE_NAME}=${financeToken}`,
    };

    // 5-6. ERP receives & manager confirms order
    const confirmRes = await fetch(`${baseUrl}/api/erp/orders/${orderNumber}/workflow`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ action: 'confirm' }),
    });
    assert.equal(confirmRes.status, 200);
    assert.equal(((await confirmRes.json()) as { orderStatus: string }).orderStatus, 'Confirmed');

    // 7. Reserve & issue stock + verify duplicate stock deduction is blocked
    const r1 = reserveOrderInventory(db, orderNumber, 'ops@roarcoffee.test');
    assert.equal(r1.reservedLines, 1);
    const r2 = reserveOrderInventory(db, orderNumber, 'ops@roarcoffee.test');
    assert.equal(r2.alreadyReserved, true);

    const issRes = await fetch(`${baseUrl}/api/erp/orders/${orderNumber}/workflow`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ action: 'issue_stock' }),
    });
    assert.equal(issRes.status, 200);
    const issBody = (await issRes.json()) as { issuedLines: number; alreadyIssued: boolean };
    assert.equal(issBody.issuedLines, 1);

    const issDup = issueOrderInventory(db, orderNumber, 'ops@roarcoffee.test');
    assert.equal(issDup.alreadyIssued, true, 'duplicate stock issue must be blocked');
    const stockAfterIssue = Number(
      (db.prepare('SELECT inventory FROM products WHERE id = ?').get(product.id) as { inventory: number }).inventory
    );
    assert.equal(stockAfterIssue, initialStock - 2);

    // 8-9. Segregation of Duties: order_manager CANNOT record_payment; finance_manager CAN!
    const payKey = `pay:${orderNumber}:1`;
    const deniedPayRes = await fetch(`${baseUrl}/api/erp/orders/${orderNumber}/workflow`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        action: 'record_payment',
        amountVnd: quoteJson.quote.totalVnd,
        method: 'bank_transfer',
        idempotencyKey: payKey,
        referenceCode: 'VIETQR-E2E-01',
      }),
    });
    assert.equal(deniedPayRes.status, 403, 'order_manager must be denied record_payment under SoD');

    const payRes = await fetch(`${baseUrl}/api/erp/orders/${orderNumber}/workflow`, {
      method: 'POST',
      headers: financeHeaders,
      body: JSON.stringify({
        action: 'record_payment',
        amountVnd: quoteJson.quote.totalVnd,
        method: 'bank_transfer',
        idempotencyKey: payKey,
        referenceCode: 'VIETQR-E2E-01',
      }),
    });
    assert.equal(payRes.status, 200);
    const payBody = (await payRes.json()) as { paymentStatus: string; duplicate: boolean };
    assert.equal(payBody.paymentStatus, 'paid');
    assert.equal(payBody.duplicate, false);

    const payDup = recordOrderPayment(db, {
      orderNumber,
      amountVnd: quoteJson.quote.totalVnd,
      method: 'bank_transfer',
      idempotencyKey: payKey,
      actorEmail: 'fin@roarcoffee.test',
    });
    assert.equal(payDup.duplicate, true, 'duplicate payment must be blocked');
    assert.equal(payDup.totalPaidVnd, quoteJson.quote.totalVnd);

    // 10. Advance canonical lifecycle Processing -> Shipped -> Delivered -> Completed
    assert.equal(
      (
        await fetch(`${baseUrl}/api/erp/orders/${orderNumber}/workflow`, {
          method: 'POST',
          headers: adminHeaders,
          body: JSON.stringify({ action: 'ship' }),
        })
      ).status,
      200
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/erp/orders/${orderNumber}/workflow`, {
          method: 'POST',
          headers: adminHeaders,
          body: JSON.stringify({ action: 'deliver' }),
        })
      ).status,
      200
    );

    const compRes = await fetch(`${baseUrl}/api/erp/orders/${orderNumber}/workflow`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ action: 'complete' }),
    });
    assert.equal(compRes.status, 200);
    const compBody = (await compRes.json()) as { loyalty: { awarded: boolean; points: number; duplicate: boolean } };
    assert.equal(compBody.loyalty.awarded, true);
    assert.ok(compBody.loyalty.points > 0);

    const loyaltyDup = awardOrderLoyaltyPoints(db, orderNumber);
    assert.equal(loyaltyDup.duplicate, true, 'duplicate loyalty award must be blocked');

    // 11. Dashboard reconciliation & Master Data 19-group summary reflect the order (SoD enforced)
    const mdSummary = getMasterDataSummary(db);
    assert.equal(mdSummary.totalGroups, 19);
    assert.equal((await fetch(`${baseUrl}/api/erp/reconciliation/live`, { headers: adminHeaders })).status, 403);
    const recRes = await fetch(`${baseUrl}/api/erp/reconciliation/live`, { headers: financeHeaders });
    assert.equal(recRes.status, 200);
    const rec = getLiveReconciliationSummary(db);
    assert.ok(rec.netCapturedVnd >= quoteJson.quote.totalVnd);
    assert.ok(rec.outboxPendingCount >= 4);

    // 12. Return order restores stock, reverses loyalty, and records refund cleanly
    const ret = cancelOrReturnOrder(db, {
      orderNumber,
      targetStatus: 'Returned',
      reason: 'E2E return verification',
      actorEmail: 'ops@roarcoffee.test',
    });
    assert.equal(ret.restoredLines, 1);
    assert.equal(ret.reversedPoints, compBody.loyalty.points);
    assert.equal(ret.refundedVnd, quoteJson.quote.totalVnd);

    const stockRestored = Number(
      (db.prepare('SELECT inventory FROM products WHERE id = ?').get(product.id) as { inventory: number }).inventory
    );
    assert.equal(stockRestored, initialStock, 'stock must be fully restored after return');

    const consistency = getMasterDataConsistency(db);
    assert.equal(consistency.ok, true);
    assert.equal(consistency.negativeInventoryProducts, 0);
    assert.equal(consistency.duplicateSkuCount, 0);
    assert.equal(consistency.orphanOrderItems, 0);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    cleanupTemp(dir, db);
  }
});
