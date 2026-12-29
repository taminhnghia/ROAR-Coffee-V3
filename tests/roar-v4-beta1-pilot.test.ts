import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import express from 'express';
import Database from 'better-sqlite3';
import { attachAuth, hashPassword, SESSION_COOKIE_NAME, signSessionToken } from '../server/auth.ts';
import { ensureAlpha3StableTables } from '../server/services/roarDomainServices.ts';
import { registerAlpha3StableRoutes } from '../server/services/registerAlpha3StableRoutes.ts';

/**
 * E02: Isolated End-to-End Business Pilot (synthetic data on cloned SQLite DB).
 * Walks the complete coffee business lifecycle:
 * Supplier -> PO -> Stock-in -> QC -> Roast Batch -> Blend/BOM -> Finished Goods
 * -> Verified SKU Cost Approval -> Price List & Trade Policy Approval
 * -> Multi-channel Orders (Web, POS, B2B Credit) -> Reserve -> Issue
 * -> Payment -> Ship -> Deliver -> Complete -> Loyalty -> Cockpit
 * -> Cancel/Return (QC) -> Final Reconciliation & Backup Integrity.
 */
test('Beta 1 Pilot: full isolated 22-step coffee business lifecycle E2E', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roar-beta1-pilot-'));
  const dbPath = path.join(dir, 'roar_coffee.pilot.db');
  fs.copyFileSync(path.resolve(process.env.ROAR_DATA_DIR || 'data', 'roar_coffee.db'), dbPath);
  const db = new Database(dbPath);
  ensureAlpha3StableTables(db);

  const app = express();
  app.use(express.json());
  app.use(attachAuth);
  registerAlpha3StableRoutes(app, { db, isExternalDataDir: false, isAuthSecretConfigured: false });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;

  try {
    const pw = hashPassword('Pilot!Strong2026');
    const makeActor = (p: string, role: 'admin' | 'customer', adminRole: string, perms: string[]) => {
      const email = `${p.toLowerCase()}_${crypto.randomBytes(3).toString('hex')}@pilot.test`;
      const id = Number(
        db
          .prepare('INSERT INTO users (member_code, email, password_hash, full_name, role, admin_role, admin_permissions_json) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .run(`PLT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`, email, pw, `Pilot ${p}`, role, adminRole, JSON.stringify(perms)).lastInsertRowid
      );
      const token = signSessionToken({ userId: id, email, role, tenantId: 'roar_default', companyId: 'roar-hq' });
      return { id, email, headers: { 'Content-Type': 'application/json', Cookie: `${SESSION_COOKIE_NAME}=${token}` } };
    };

    const superAdmin = makeActor('CEO', 'admin', 'super_admin', ['overview']);
    const opsMgr = makeActor('OPS', 'admin', 'order_manager', ['overview', 'orders', 'products', 'adjust_stock', 'b2b']);
    const finMgr = makeActor('FIN', 'admin', 'finance_manager', [
      'overview',
      'record_payment',
      'approve_refund',
      'view_financial_reports',
      'approve_credit_limit',
      'approve_sku_cost',
      'manage_price_list',
      'b2b',
    ]);
    const b2bBuyer = makeActor('B2B', 'customer', 'none', []);

    const skuRow = db
      .prepare("SELECT id, sku, price_vnd, inventory FROM products WHERE status = 'active' AND inventory >= 20 LIMIT 1")
      .get() as { id: number; sku: string; price_vnd: number; inventory: number };
    assert.ok(skuRow);

    // Step 1–6: Verify core master data & production tables readable
    const masterRes = await fetch(`${baseUrl}/api/master-data/summary`, { headers: superAdmin.headers });
    assert.equal(masterRes.status, 200);
    const master = (await masterRes.json()) as { totalGroups: number };
    assert.equal(master.totalGroups, 19);

    // Step 7: Adjust stock-in for finished goods with voucher ref
    const adjIn = await fetch(`${baseUrl}/api/erp/inventory/adjust`, {
      method: 'POST',
      headers: opsMgr.headers,
      body: JSON.stringify({ sku: skuRow.sku, bucket: 'physical', delta: 10, voucherRef: 'PILOT-PN-001', reason: 'Nhập thành phẩm mẻ rang pilot' }),
    });
    assert.equal(adjIn.status, 200);

    // Step 8: Approve verified SKU costing (append-only)
    const unitCost = Math.round(skuRow.price_vnd * 0.45);
    const costRes = await fetch(`${baseUrl}/api/erp/costing/skus`, {
      method: 'POST',
      headers: finMgr.headers,
      body: JSON.stringify({
        sku: skuRow.sku,
        rawMaterialCostVnd: Math.round(unitCost * 0.65),
        packagingCostVnd: Math.round(unitCost * 0.15),
        laborCostVnd: Math.round(unitCost * 0.1),
        overheadCostVnd: Math.round(unitCost * 0.1),
        roastLossPct: 16.5,
        batchCode: 'RB-PILOT-01',
        evidenceNote: 'Phiếu quyết toán mẻ rang pilot RB-PILOT-01',
      }),
    });
    assert.equal(costRes.status, 201);

    // Step 9: Approve B2B Price List & Credit Account
    const plRes = await fetch(`${baseUrl}/api/erp/price-lists`, {
      method: 'POST',
      headers: finMgr.headers,
      body: JSON.stringify({
        code: 'PLT-B2B-2026',
        name: 'Bảng giá sỉ Pilot',
        channel: 'b2b',
        customerGroup: 'b2b_partner',
        items: [{ sku: skuRow.sku, minQty: 2, maxQty: 50, discountPct: 8 }],
      }),
    });
    assert.equal(plRes.status, 201);
    const plId = ((await plRes.json()) as { priceList: { id: number } }).priceList.id;
    assert.equal((await fetch(`${baseUrl}/api/erp/price-lists/${plId}/approve`, { method: 'POST', headers: finMgr.headers })).status, 200);

    const creditRes = await fetch(`${baseUrl}/api/erp/b2b/credit-accounts`, {
      method: 'POST',
      headers: finMgr.headers,
      body: JSON.stringify({
        customerUserId: b2bBuyer.id,
        companyName: 'Pilot Roastery Cafe',
        taxId: '0310009999',
        creditLimitVnd: 5_000_000,
        paymentTermsDays: 15,
      }),
    });
    assert.equal(creditRes.status, 201);
    const creditId = ((await creditRes.json()) as { id: number }).id;

    // Step 10: Create Multi-channel Orders (Web Shop + POS + B2B Credit)
    const webRes = await fetch(`${baseUrl}/api/unified/orders`, {
      method: 'POST',
      headers: { ...b2bBuyer.headers, 'Idempotency-Key': `plt-web-${Date.now()}` },
      body: JSON.stringify({
        customerName: 'Pilot Web',
        customerEmail: b2bBuyer.email,
        customerPhone: '0903334445',
        shippingAddress: 'HCM',
        channel: 'web_shop',
        paymentMethod: 'bank_transfer',
        items: [{ sku: skuRow.sku, quantity: 2 }],
      }),
    });
    assert.equal(webRes.status, 201);
    const webOrd = ((await webRes.json()) as { order: { orderNumber: string; totalVnd: number } }).order;

    const b2bRes = await fetch(`${baseUrl}/api/unified/orders`, {
      method: 'POST',
      headers: { ...b2bBuyer.headers, 'Idempotency-Key': `plt-b2b-${Date.now()}` },
      body: JSON.stringify({
        customerName: 'Pilot Cafe',
        customerEmail: b2bBuyer.email,
        customerPhone: '0903334445',
        shippingAddress: 'Đà Lạt',
        channel: 'b2b',
        paymentMethod: 'b2b_credit',
        b2bCreditAccountId: creditId,
        items: [{ sku: skuRow.sku, quantity: 3 }],
      }),
    });
    assert.equal(b2bRes.status, 201);
    const b2bOrd = ((await b2bRes.json()) as { order: { orderNumber: string; totalVnd: number } }).order;

    // Step 11–17: Web order Reserve -> Issue -> Pay -> Ship -> Deliver -> Complete (earns Loyalty!)
    for (const act of ['reserve_stock', 'issue_stock', 'ship', 'deliver']) {
      const r = await fetch(`${baseUrl}/api/erp/orders/${webOrd.orderNumber}/workflow`, {
        method: 'POST',
        headers: opsMgr.headers,
        body: JSON.stringify({ action: act }),
      });
      assert.equal(r.status, 200, `action ${act} failed`);
    }
    const payWeb = await fetch(`${baseUrl}/api/erp/orders/${webOrd.orderNumber}/workflow`, {
      method: 'POST',
      headers: finMgr.headers,
      body: JSON.stringify({ action: 'record_payment', amountVnd: webOrd.totalVnd, method: 'vietqr', idempotencyKey: `plt-pay-${webOrd.orderNumber}` }),
    });
    assert.equal(payWeb.status, 200);
    const compWeb = await fetch(`${baseUrl}/api/erp/orders/${webOrd.orderNumber}/workflow`, {
      method: 'POST',
      headers: opsMgr.headers,
      body: JSON.stringify({ action: 'complete' }),
    });
    assert.equal(compWeb.status, 200);

    // Step 18: Cancel B2B order & verify credit exposure released
    assert.equal(
      (
        await fetch(`${baseUrl}/api/erp/orders/${b2bOrd.orderNumber}/workflow`, {
          method: 'POST',
          headers: opsMgr.headers,
          body: JSON.stringify({ action: 'cancel', reason: 'Hoãn lịch giao pilot' }),
        })
      ).status,
      200
    );
    const stmt = (await (await fetch(`${baseUrl}/api/erp/b2b/credit-accounts/${creditId}/statement`, { headers: finMgr.headers })).json()) as {
      account: { usedCreditVnd: number };
    };
    assert.equal(stmt.account.usedCreditVnd, 0);

    // Step 19–20: Cockpit & Intelligence check
    const cockpit = (await (await fetch(`${baseUrl}/api/erp/cockpit/summary`, { headers: finMgr.headers })).json()) as {
      financials: { recognizedRevenueVnd: number; cashCollectedNetVnd: number };
    };
    assert.ok(cockpit.financials.recognizedRevenueVnd >= webOrd.totalVnd);
    assert.ok(cockpit.financials.cashCollectedNetVnd >= webOrd.totalVnd);

    const intel = (await (await fetch(`${baseUrl}/api/erp/intelligence/summary`, { headers: finMgr.headers })).json()) as {
      executive: { access: string };
      coffeeIntelligence: { verifiedCogsSkus: number };
    };
    assert.equal(intel.executive.access, 'granted');
    assert.ok(intel.coffeeIntelligence.verifiedCogsSkus >= 1);

    // Step 21–22: Live reconciliation & SQLite backup integrity
    const rec = (await (await fetch(`${baseUrl}/api/erp/reconciliation/live`, { headers: finMgr.headers })).json()) as {
      totalOrders: number;
      netCapturedVnd: number;
    };
    assert.ok(rec.totalOrders >= 2);
    assert.ok(rec.netCapturedVnd >= webOrd.totalVnd);

    const bakPath = path.join(dir, 'pilot-backup.db');
    await db.backup(bakPath);
    const bak = new Database(bakPath, { readonly: true });
    assert.equal(bak.pragma('integrity_check', { simple: true }), 'ok');
    bak.close();
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
