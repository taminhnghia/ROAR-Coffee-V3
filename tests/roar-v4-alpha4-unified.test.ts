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
  attachAuth,
  hashPassword,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '../server/auth.ts';
import {
  ensureAlpha3StableTables,
  getManagementCockpitSummary,
  getUnifiedInventoryPositions,
} from '../server/services/roarDomainServices.ts';
import { registerAlpha3StableRoutes } from '../server/services/registerAlpha3StableRoutes.ts';
import {
  appendSafeSheet,
  createSafeWorkbook,
  exportWorkbookToXlsxBuffer,
  jsonToSafeSheet,
  parseSpreadsheetBuffer,
  safeSheetToJson,
} from '../src/lib/spreadsheetService.ts';

function cloneDb(): { dir: string; dbPath: string; db: Database.Database } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roar-alpha4-unified-'));
  const dbPath = path.join(dir, 'roar_coffee.test.db');
  fs.copyFileSync(path.resolve(process.env.ROAR_DATA_DIR || 'data', 'roar_coffee.db'), dbPath);
  const db = new Database(dbPath);
  ensureAlpha3StableTables(db);
  return { dir, dbPath, db };
}

function createServerForDb(db: Database.Database) {
  const app = express();
  app.use(express.json());
  app.use(attachAuth);
  registerAlpha3StableRoutes(app, {
    db,
    isExternalDataDir: false,
    isAuthSecretConfigured: false,
  });
  const server = http.createServer(app);
  return { app, server };
}

function cleanup(dir: string, db: Database.Database) {
  try {
    db.close();
  } catch {
    // ignore
  }
  fs.rmSync(dir, { recursive: true, force: true });
}

test('Alpha 4 Unified Operations: real HTTP end-to-end matrix (idempotency 409, concurrency, restart replay, payment guards, B2B credit, partial return QC, SoD RBAC, cockpit COGS honesty)', async () => {
  const { dir, dbPath, db } = cloneDb();
  let { server } = createServerForDb(db);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  let baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;

  try {
    const pwHash = hashPassword('Alpha4!Strong2026');
    const makeUser = (prefix: string, role: string, adminRole: string, perms: string[]) => {
      const code = `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const email = `${prefix.toLowerCase()}_${crypto.randomBytes(3).toString('hex')}@roarcoffee.test`;
      const id = Number(
        db
          .prepare(
            `INSERT INTO users (member_code, email, password_hash, full_name, role, admin_role, admin_permissions_json)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          )
          .run(code, email, pwHash, `User ${prefix}`, role, adminRole, JSON.stringify(perms)).lastInsertRowid
      );
      const token = signSessionToken({ userId: id, email, role: role as 'admin' | 'customer' });
      return { id, email, token, headers: { 'Content-Type': 'application/json', Cookie: `${SESSION_COOKIE_NAME}=${token}` } };
    };

    const custA = makeUser('CA', 'customer', 'none', []);
    const custB = makeUser('CB', 'customer', 'none', []);
    const orderMgr = makeUser('OM', 'admin', 'order_manager', ['overview', 'orders', 'products', 'b2b']);
    const financeMgr = makeUser('FM', 'admin', 'finance_manager', [
      'overview',
      'record_payment',
      'approve_refund',
      'view_financial_reports',
      'adjust_stock',
      'approve_credit_limit',
      'approve_sku_cost',
      'b2b',
    ]);
    const superAdmin = makeUser('SA', 'admin', 'super_admin', ['overview']);

    const prod = db
      .prepare("SELECT id, sku, price_vnd, inventory FROM products WHERE status = 'active' AND inventory >= 10 LIMIT 1")
      .get() as { id: number; sku: string; price_vnd: number; inventory: number };
    assert.ok(prod, 'Need an active product with inventory >= 10');
    const startStock = Number(prod.inventory);

    // 1. Pricing quote matches unified checkout total
    const quoteRes = await fetch(`${baseUrl}/api/pricing/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channel: 'web_shop',
        items: [
          { sku: prod.sku, quantity: 1 },
          { sku: prod.sku, quantity: 1 },
        ],
      }),
    });
    assert.equal(quoteRes.status, 200);
    const quoteData = (await quoteRes.json()) as { quote: { totalVnd: number; subtotalVnd: number; items: Array<{ quantity: number }> } };
    assert.equal(quoteData.quote.items.length, 1, 'duplicate SKU lines must aggregate');
    assert.equal(quoteData.quote.items[0].quantity, 2);

    // 2. Insufficient stock rejection (including mixed productId + sku referencing same product!)
    const overStockRes = await fetch(`${baseUrl}/api/unified/orders`, {
      method: 'POST',
      headers: { ...custA.headers, 'Idempotency-Key': `over-${Date.now()}` },
      body: JSON.stringify({
        customerName: 'Khách A',
        customerEmail: custA.email,
        customerPhone: '0901112223',
        shippingAddress: 'HCM',
        paymentMethod: 'bank_transfer',
        items: [
          { productId: prod.id, quantity: startStock },
          { sku: prod.sku, quantity: 1 },
        ],
      }),
    });
    assert.equal(overStockRes.status, 400);

    // 3. Valid unified checkout + concurrent duplicate submission creates ONLY 1 order
    const idemKey = `uni-${Date.now()}-conc`;
    const checkoutBody = {
      customerName: 'Khách A',
      customerEmail: custA.email,
      customerPhone: '0901112223',
      shippingAddress: 'Quận 1, TP.HCM',
      channel: 'web_shop',
      paymentMethod: 'bank_transfer',
      reserveImmediately: true,
      items: [{ sku: prod.sku, quantity: 2 }],
    };

    const [r1, r2] = await Promise.all([
      fetch(`${baseUrl}/api/unified/orders`, {
        method: 'POST',
        headers: { ...custA.headers, 'Idempotency-Key': idemKey },
        body: JSON.stringify(checkoutBody),
      }),
      fetch(`${baseUrl}/api/unified/orders`, {
        method: 'POST',
        headers: { ...custA.headers, 'Idempotency-Key': idemKey },
        body: JSON.stringify(checkoutBody),
      }),
    ]);
    assert.equal(r1.status, 201);
    assert.equal(r2.status, 201);
    const j1 = (await r1.json()) as { order: { orderNumber: string; totalVnd: number }; idempotentReplay: boolean };
    const j2 = (await r2.json()) as { order: { orderNumber: string; totalVnd: number }; idempotentReplay: boolean };
    assert.equal(j1.order.orderNumber, j2.order.orderNumber, 'concurrent identical calls must return same orderNumber');
    assert.equal(j1.order.totalVnd, quoteData.quote.totalVnd, 'checkout total must match pricing quote');
    assert.ok(j1.idempotentReplay !== j2.idempotentReplay, 'exactly one concurrent call should be a replay');
    const orderNumber = j1.order.orderNumber;

    // 4. Same idempotency key with DIFFERENT customer MUST return 409 (zero data leak!)
    const crossOwnerRes = await fetch(`${baseUrl}/api/unified/orders`, {
      method: 'POST',
      headers: { ...custB.headers, 'Idempotency-Key': idemKey },
      body: JSON.stringify({ ...checkoutBody, customerEmail: custB.email }),
    });
    assert.equal(crossOwnerRes.status, 409, 'reusing idempotency key across customers must return 409');

    // 5. Same idempotency key with DIFFERENT payload MUST return 409
    const diffPayloadRes = await fetch(`${baseUrl}/api/unified/orders`, {
      method: 'POST',
      headers: { ...custA.headers, 'Idempotency-Key': idemKey },
      body: JSON.stringify({ ...checkoutBody, items: [{ sku: prod.sku, quantity: 3 }] }),
    });
    assert.equal(diffPayloadRes.status, 409, 'reusing idempotency key with different payload must return 409');

    // 6. Restart survival: close server & DB, reopen from disk, replay returns same orderNumber!
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
    const reopenedDb = new Database(dbPath);
    const restarted = createServerForDb(reopenedDb);
    server = restarted.server;
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;

    try {
      const replayAfterRestart = await fetch(`${baseUrl}/api/unified/orders`, {
        method: 'POST',
        headers: { ...custA.headers, 'Idempotency-Key': idemKey },
        body: JSON.stringify(checkoutBody),
      });
      assert.equal(replayAfterRestart.status, 201);
      assert.equal(replayAfterRestart.headers.get('x-idempotent-replay'), 'true');
      const replayJson = (await replayAfterRestart.json()) as { order: { orderNumber: string }; idempotentReplay: boolean };
      assert.equal(replayJson.order.orderNumber, orderNumber);
      assert.equal(replayJson.idempotentReplay, true);

      // 7. RBAC Segregation of Duties & Cross-company scope block
      assert.equal(
        (await fetch(`${baseUrl}/api/erp/cockpit/summary`, { headers: orderMgr.headers })).status,
        403,
        'order_manager must not access financial cockpit'
      );
      assert.equal(
        (
          await fetch(`${baseUrl}/api/erp/inventory/adjust`, {
            method: 'POST',
            headers: orderMgr.headers,
            body: JSON.stringify({ sku: prod.sku, bucket: 'physical', delta: 1, voucherRef: 'ADJ-1', reason: 'test' }),
          })
        ).status,
        403,
        'order_manager must not adjust stock without adjust_stock permission'
      );
      assert.equal(
        (
          await fetch(`${baseUrl}/api/erp/orders/${orderNumber}/workflow`, {
            method: 'POST',
            headers: { ...orderMgr.headers, 'X-Company-Id': 'other-company' },
            body: JSON.stringify({ action: 'issue_stock' }),
          })
        ).status,
        403,
        'cross-company header mismatch must be rejected 403'
      );

      // 8. Cannot complete unpaid non-credit order (409)
      assert.equal(
        (
          await fetch(`${baseUrl}/api/erp/orders/${orderNumber}/workflow`, {
            method: 'POST',
            headers: orderMgr.headers,
            body: JSON.stringify({ action: 'issue_stock' }),
          })
        ).status,
        200
      );
      assert.equal(
        (
          await fetch(`${baseUrl}/api/erp/orders/${orderNumber}/workflow`, {
            method: 'POST',
            headers: orderMgr.headers,
            body: JSON.stringify({ action: 'ship' }),
          })
        ).status,
        200
      );
      assert.equal(
        (
          await fetch(`${baseUrl}/api/erp/orders/${orderNumber}/workflow`, {
            method: 'POST',
            headers: orderMgr.headers,
            body: JSON.stringify({ action: 'deliver' }),
          })
        ).status,
        200
      );
      const unpaidComplete = await fetch(`${baseUrl}/api/erp/orders/${orderNumber}/workflow`, {
        method: 'POST',
        headers: orderMgr.headers,
        body: JSON.stringify({ action: 'complete' }),
      });
      assert.equal(unpaidComplete.status, 409, 'unpaid prepaid order must not complete');

      // 9. Partial payment + overpayment block (409) + final payment
      const half = Math.floor(j1.order.totalVnd / 2);
      const rest = j1.order.totalVnd - half;
      const p1 = await fetch(`${baseUrl}/api/erp/orders/${orderNumber}/workflow`, {
        method: 'POST',
        headers: financeMgr.headers,
        body: JSON.stringify({ action: 'record_payment', amountVnd: half, method: 'vietqr', idempotencyKey: `p1-${orderNumber}` }),
      });
      assert.equal(p1.status, 200);
      assert.equal(((await p1.json()) as { paymentStatus: string }).paymentStatus, 'partial');

      const overPay = await fetch(`${baseUrl}/api/erp/orders/${orderNumber}/workflow`, {
        method: 'POST',
        headers: financeMgr.headers,
        body: JSON.stringify({ action: 'record_payment', amountVnd: rest + 5000, method: 'vietqr', idempotencyKey: `p-over-${orderNumber}` }),
      });
      assert.equal(overPay.status, 409, 'overpayment must be blocked unless explicitly allowed');

      const p2 = await fetch(`${baseUrl}/api/erp/orders/${orderNumber}/workflow`, {
        method: 'POST',
        headers: financeMgr.headers,
        body: JSON.stringify({ action: 'record_payment', amountVnd: rest, method: 'bank_transfer', idempotencyKey: `p2-${orderNumber}` }),
      });
      assert.equal(p2.status, 200);
      assert.equal(((await p2.json()) as { paymentStatus: string }).paymentStatus, 'paid');

      // Now complete succeeds
      assert.equal(
        (
          await fetch(`${baseUrl}/api/erp/orders/${orderNumber}/workflow`, {
            method: 'POST',
            headers: orderMgr.headers,
            body: JSON.stringify({ action: 'complete' }),
          })
        ).status,
        200
      );

      // 10. Partial return with QC='quarantine' + partial refund
      const partRet = await fetch(`${baseUrl}/api/erp/orders/${orderNumber}/workflow`, {
        method: 'POST',
        headers: orderMgr.headers,
        body: JSON.stringify({ action: 'partial_return', qcDisposition: 'quarantine', returnQuantity: 1, reason: 'Kiểm tra bao bì' }),
      });
      assert.equal(partRet.status, 200);
      const positions = getUnifiedInventoryPositions(reopenedDb, { sku: prod.sku });
      assert.equal(positions[0].quarantineStock, 1, 'returned unit must route to quarantine bucket');

      const refundRes = await fetch(`${baseUrl}/api/erp/orders/${orderNumber}/workflow`, {
        method: 'POST',
        headers: financeMgr.headers,
        body: JSON.stringify({ action: 'approve_refund', amountVnd: half, idempotencyKey: `ref-${orderNumber}`, reason: 'Hoàn 1 phần' }),
      });
      assert.equal(refundRes.status, 200);
      const refundJson = (await refundRes.json()) as { paymentStatus: string };
      assert.equal(refundJson.paymentStatus, 'partially_refunded');

      // 11. B2B credit sale + limit enforcement + release on cancel + payment blocked on cancelled order (409)
      const creditCreate = await fetch(`${baseUrl}/api/erp/b2b/credit-accounts`, {
        method: 'POST',
        headers: financeMgr.headers,
        body: JSON.stringify({
          customerUserId: custA.id,
          companyName: 'Roastery Partner Co.',
          taxId: '0319998887',
          creditLimitVnd: j1.order.totalVnd + 100_000,
          paymentTermsDays: 30,
        }),
      });
      assert.equal(creditCreate.status, 201);
      const creditId = ((await creditCreate.json()) as { id: number }).id;

      const b2bOrderRes = await fetch(`${baseUrl}/api/unified/orders`, {
        method: 'POST',
        headers: { ...custA.headers, 'Idempotency-Key': `b2b-${Date.now()}` },
        body: JSON.stringify({
          customerName: 'Partner Co.',
          customerEmail: custA.email,
          customerPhone: '0909888777',
          shippingAddress: 'Đà Nẵng',
          channel: 'b2b',
          customerRole: 'b2b_partner',
          paymentMethod: 'b2b_credit',
          b2bCreditAccountId: creditId,
          items: [{ sku: prod.sku, quantity: 2 }],
        }),
      });
      const b2bOrderJson = (await b2bOrderRes.json()) as { order?: { orderNumber: string; totalVnd: number }; error?: string };
      assert.equal(b2bOrderRes.status, 201, `b2bOrder failed: ${b2bOrderJson.error}`);
      const b2bOrderNum = b2bOrderJson.order!.orderNumber;

      // Second B2B order exceeds remaining credit -> rejected
      const b2bOverLimit = await fetch(`${baseUrl}/api/unified/orders`, {
        method: 'POST',
        headers: { ...custA.headers, 'Idempotency-Key': `b2b-over-${Date.now()}` },
        body: JSON.stringify({
          customerName: 'Partner Co.',
          customerEmail: custA.email,
          customerPhone: '0909888777',
          shippingAddress: 'Đà Nẵng',
          channel: 'b2b',
          customerRole: 'b2b_partner',
          paymentMethod: 'b2b_credit',
          b2bCreditAccountId: creditId,
          items: [{ sku: prod.sku, quantity: 2 }],
        }),
      });
      assert.equal(b2bOverLimit.status, 400);

      // Cancel B2B order -> releases credit
      assert.equal(
        (
          await fetch(`${baseUrl}/api/erp/orders/${b2bOrderNum}/workflow`, {
            method: 'POST',
            headers: orderMgr.headers,
            body: JSON.stringify({ action: 'cancel', reason: 'Khách đổi lịch' }),
          })
        ).status,
        200
      );
      const creditRow = reopenedDb.prepare('SELECT used_credit_vnd FROM roar_b2b_credit_accounts WHERE id = ?').get(creditId) as { used_credit_vnd: number };
      assert.equal(creditRow.used_credit_vnd, 0, 'cancelling B2B credit order must release credit exposure');

      // Payment on CANCELLED order MUST be blocked (409)
      const payCancelled = await fetch(`${baseUrl}/api/erp/orders/${b2bOrderNum}/workflow`, {
        method: 'POST',
        headers: financeMgr.headers,
        body: JSON.stringify({ action: 'record_payment', amountVnd: 10000, method: 'cash', idempotencyKey: `pc-${Date.now()}` }),
      });
      assert.equal(payCancelled.status, 409, 'cannot record payment on cancelled order');

      // 12. Cockpit financial honesty: COGS is NULL when unverified, never inferred!
      const cockpitRes = await fetch(`${baseUrl}/api/erp/cockpit/summary`, { headers: superAdmin.headers });
      assert.equal(cockpitRes.status, 200);
      const cockpit = getManagementCockpitSummary(reopenedDb);
      assert.equal(cockpit.financials.verifiedCogsVnd, null);
      assert.equal(cockpit.financials.cogsDisplayLabel, 'Chưa có dữ liệu giá vốn');
      assert.equal(cockpit.financials.grossProfitVnd, null);

      // Record verified SKU cost (append-only)
      const costPost = await fetch(`${baseUrl}/api/erp/costing/skus`, {
        method: 'POST',
        headers: financeMgr.headers,
        body: JSON.stringify({ sku: prod.sku, unitCostVnd: 120000, batchCode: 'RB-2026-01', evidenceNote: 'Hóa đơn rang mẻ 01' }),
      });
      assert.equal(costPost.status, 201);

      // 13. Backup integrity check
      const backupPath = path.join(dir, 'backup.db');
      await reopenedDb.backup(backupPath);
      const bak = new Database(backupPath, { readonly: true });
      assert.equal(bak.pragma('integrity_check', { simple: true }), 'ok');
      bak.close();

      // 14. ExcelJS round-trip smoke check
      const wb = createSafeWorkbook();
      appendSafeSheet(wb, jsonToSafeSheet([{ sku: prod.sku, note: 'Rang mộc Việt Nam', delta: -5 }]), 'Check');
      const buf = await exportWorkbookToXlsxBuffer(wb);
      const parsed = await parseSpreadsheetBuffer(buf);
      const rows = safeSheetToJson<Record<string, unknown>>(parsed.Sheets[parsed.SheetNames[0]]);
      assert.equal(rows[0].delta, -5);
    } finally {
      reopenedDb.close();
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    cleanup(dir, db);
  }
});

test('Vercel First policy: serverless operating-mode, health, and gift-card APIs stay honest and leak no secrets', async () => {
  const healthMod = await import('../api/health.ts');
  const giftMod = await import('../api/gift/digital-cards.ts');

  const call = async (fn: (req: any, res: any) => unknown, method: string, url: string, body?: unknown) => {
    let out = '';
    const res = {
      statusCode: 200,
      setHeader() {},
      end(chunk?: string | Buffer) {
        if (chunk) out += chunk.toString();
      },
    };
    await fn({ method, url, headers: { host: 'roarcoffee.vn' }, body, on() {} }, res);
    return { status: res.statusCode, json: JSON.parse(out) as Record<string, unknown> };
  };

  const health = await call(healthMod.default, 'GET', '/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.json.commercialTransactionsAllowed, false);

  const mode = await call(healthMod.default, 'GET', '/api/health?view=operating-mode');
  assert.equal(mode.status, 200);
  assert.equal(mode.json.mode, 'preview');
  assert.equal(mode.json.deploymentPlatform, 'vercel');
  assert.equal(mode.json.serverlessEphemeralWarning, true);
  assert.equal(mode.json.commercialTransactionsAllowed, false);
  assert.equal(mode.json.AUTH_SECRET, undefined);

  const gift = await call(giftMod.default, 'POST', '/api/gift/digital-cards?action=issue', {
    recipientName: 'Khách Preview',
    amountVnd: 200000,
  });
  assert.equal(gift.status, 201);
  assert.equal(gift.json.previewMode, true);
  assert.equal(gift.json.persistent, false);
  assert.equal(gift.json.hasPaymentValue, false);
  assert.equal(gift.json.commercialTransaction, false);
});
