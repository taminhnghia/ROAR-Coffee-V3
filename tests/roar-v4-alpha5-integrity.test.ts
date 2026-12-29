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
import {
  ensureAlpha3StableTables,
  registerOrderInCanonicalLifecycle,
} from '../server/services/roarDomainServices.ts';
import { registerAlpha3StableRoutes } from '../server/services/registerAlpha3StableRoutes.ts';

function cloneDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roar-alpha5-integrity-'));
  const dbPath = path.join(dir, 'roar_coffee.test.db');
  fs.copyFileSync(path.resolve(process.env.ROAR_DATA_DIR || 'data', 'roar_coffee.db'), dbPath);
  const db = new Database(dbPath);
  ensureAlpha3StableTables(db);
  return { dir, dbPath, db };
}

function makeUser(db: Database.Database, prefix: string, role: 'admin' | 'customer', adminRole: string, perms: string[], companyId = 'roar-hq') {
  const pwHash = hashPassword('Alpha5!Strong2026');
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
  const token = signSessionToken({ userId: id, email, role, companyId, tenantId: 'roar_default' });
  return { id, email, token, headers: { 'Content-Type': 'application/json', Cookie: `${SESSION_COOKIE_NAME}=${token}` } };
}

test('Alpha 5 Integrity: B01–B05 (canonical parity, no spoofed role/tenant/credit, split SoD, approved price lists, zero hardcoded discounts, credit hold/statement/note)', async () => {
  const { dir, db } = cloneDb();
  const app = express();
  app.use(express.json());
  app.use(attachAuth);
  registerAlpha3StableRoutes(app, { db, isExternalDataDir: false, isAuthSecretConfigured: false });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;

  try {
    const custA = makeUser(db, 'CA', 'customer', 'none', []);
    const custB = makeUser(db, 'CB', 'customer', 'none', []);
    const viewerOnly = makeUser(db, 'VO', 'admin', 'finance_viewer', ['overview', 'view_financial_reports', 'adjust_stock', 'b2b']);
    const approver = makeUser(db, 'AP', 'admin', 'commercial_approver', [
      'overview',
      'orders',
      'approve_credit_limit',
      'approve_sku_cost',
      'manage_price_list',
      'approve_promotion',
      'b2b',
      'view_financial_reports',
    ]);
    const otherCompanyAdmin = makeUser(db, 'OC', 'admin', 'branch_mgr', ['overview', 'orders', 'b2b'], 'other-co');

    const prod = db
      .prepare("SELECT id, sku, price_vnd, inventory FROM products WHERE status = 'active' AND inventory >= 50 LIMIT 1")
      .get() as { id: number; sku: string; price_vnd: number; inventory: number };
    assert.ok(prod);

    // B01: registerOrderInCanonicalLifecycle records legacy orders into lifecycle + events + outbox
    const legacyOrdNum = `ROAR-WEB-TEST-${Date.now()}`;
    db.prepare(
      `INSERT INTO orders (order_number, customer_name, customer_email, customer_phone, shipping_address, currency, subtotal, total, payment_method, payment_status, order_status)
       VALUES (?, 'Legacy Test', ?, '0900000001', 'HCM', 'VND', ?, ?, 'cod', 'awaiting_payment', 'Pending')`
    ).run(legacyOrdNum, custA.email, prod.price_vnd, prod.price_vnd);
    registerOrderInCanonicalLifecycle(db, {
      orderNumber: legacyOrdNum,
      initialStatus: 'Pending',
      sourceChannel: 'web_shop',
      orderedQtyTotal: 1,
      totalVnd: prod.price_vnd,
      paymentMethod: 'cod',
      actorEmail: custA.email,
    });
    const lcRow = db.prepare('SELECT canonical_status FROM roar_order_lifecycle WHERE order_number = ?').get(legacyOrdNum) as { canonical_status: string } | undefined;
    assert.equal(lcRow?.canonical_status, 'Pending');
    const outboxRow = db.prepare('SELECT event_type FROM roar_domain_outbox WHERE aggregate_id = ?').get(legacyOrdNum) as { event_type: string } | undefined;
    assert.equal(outboxRow?.event_type, 'order.created');

    // B03: ZERO hardcoded 10% / 5% / 7% discounts when no approved policy exists!
    const distQuote = await fetch(`${baseUrl}/api/pricing/calculate`, {
      method: 'POST',
      headers: custA.headers,
      body: JSON.stringify({
        channel: 'distributor',
        customerRole: 'distributor',
        items: [{ sku: prod.sku, quantity: 2 }],
      }),
    });
    assert.equal(distQuote.status, 200);
    const dq = (await distQuote.json()) as { quote: { channelDiscountVnd: number; pricingSource: string; subtotalVnd: number } };
    assert.equal(dq.quote.channelDiscountVnd, 0, 'Must NOT apply hardcoded 10% distributor discount without approved policy');
    assert.equal(dq.quote.pricingSource, 'base_catalog');
    assert.equal(dq.quote.subtotalVnd, prod.price_vnd * 2);

    // Create draft price list with volume tier (5–19 qty) -> NOT applied until approved!
    const plDraft = await fetch(`${baseUrl}/api/erp/price-lists`, {
      method: 'POST',
      headers: approver.headers,
      body: JSON.stringify({
        code: 'PL-B2B-TEST',
        name: 'Bảng giá B2B thử nghiệm',
        channel: 'b2b',
        customerGroup: 'b2b_partner',
        items: [{ sku: prod.sku, minQty: 5, maxQty: 19, unitPriceVnd: Math.max(1000, prod.price_vnd - 15000) }],
      }),
    });
    assert.equal(plDraft.status, 201);
    const plId = ((await plDraft.json()) as { priceList: { id: number } }).priceList.id;

    // Approve price list (requires manage_price_list)
    assert.equal(
      (await fetch(`${baseUrl}/api/erp/price-lists/${plId}/approve`, { method: 'POST', headers: viewerOnly.headers })).status,
      403,
      'viewerOnly must NOT approve price list without manage_price_list'
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/erp/price-lists/${plId}/approve`, { method: 'POST', headers: approver.headers })).status,
      200
    );

    // Admin quoting b2b_partner for qty=5 gets approved price list tier
    const approvedQuote = await fetch(`${baseUrl}/api/pricing/calculate`, {
      method: 'POST',
      headers: approver.headers,
      body: JSON.stringify({
        channel: 'b2b',
        customerRole: 'b2b_partner',
        items: [{ sku: prod.sku, quantity: 5 }],
      }),
    });
    const aq = (await approvedQuote.json()) as { quote: { pricingSource: string; items: Array<{ unitPriceVnd: number }> } };
    assert.equal(aq.quote.pricingSource, 'approved_price_list');
    assert.equal(aq.quote.items[0].unitPriceVnd, Math.max(1000, prod.price_vnd - 15000));

    // Customer A tries to spoof distributor/b2b_partner role in checkout -> MUST get base catalog price!
    const spoofOrder = await fetch(`${baseUrl}/api/unified/orders`, {
      method: 'POST',
      headers: { ...custA.headers, 'Idempotency-Key': `spoof-${Date.now()}` },
      body: JSON.stringify({
        customerName: 'Spoofer A',
        customerEmail: custA.email,
        customerPhone: '0901111111',
        shippingAddress: 'HCM',
        channel: 'b2b',
        customerRole: 'b2b_partner',
        tenantId: 'other_tenant',
        companyId: 'other-co',
        paymentMethod: 'bank_transfer',
        items: [{ sku: prod.sku, quantity: 5 }],
      }),
    });
    assert.equal(spoofOrder.status, 201);
    const spoofJson = (await spoofOrder.json()) as { order: { orderNumber: string; subtotalVnd: number } };
    assert.equal(spoofJson.order.subtotalVnd, prod.price_vnd * 5, 'Client-spoofed role must NOT trigger B2B price list');
    const spoofLc = db.prepare('SELECT tenant_id, company_id FROM roar_order_lifecycle WHERE order_number = ?').get(spoofJson.order.orderNumber) as { tenant_id: string; company_id: string };
    assert.equal(spoofLc.tenant_id, 'roar_default', 'Client must NOT spoof tenantId');
    assert.equal(spoofLc.company_id, 'roar-hq', 'Client must NOT spoof companyId');

    // B02: Split granular SoD enforcement!
    assert.equal(
      (
        await fetch(`${baseUrl}/api/erp/b2b/credit-accounts`, {
          method: 'POST',
          headers: viewerOnly.headers,
          body: JSON.stringify({ companyName: 'Unauthorized', creditLimitVnd: 10000000 }),
        })
      ).status,
      403,
      'view_financial_reports must NOT imply approve_credit_limit'
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/erp/costing/skus`, {
          method: 'POST',
          headers: viewerOnly.headers,
          body: JSON.stringify({ sku: prod.sku, unitCostVnd: 100000, evidenceNote: 'nope' }),
        })
      ).status,
      403,
      'adjust_stock must NOT imply approve_sku_cost'
    );

    // Tenant/Company read isolation!
    const otherCoOrders = await fetch(`${baseUrl}/api/erp/orders/unified`, { headers: otherCompanyAdmin.headers });
    assert.equal(otherCoOrders.status, 200);
    const otherCoList = (await otherCoOrders.json()) as { orders: Array<{ company_id: string }> };
    assert.ok(otherCoList.orders.every((o) => o.company_id === 'other-co'), 'Cross-company read must be isolated');

    // B04: B2B credit ownership, hold, aging, credit note & statement!
    const accRes = await fetch(`${baseUrl}/api/erp/b2b/credit-accounts`, {
      method: 'POST',
      headers: approver.headers,
      body: JSON.stringify({
        customerUserId: custA.id,
        companyName: 'Alpha5 Coffee Buyer',
        taxId: '0301234567',
        creditLimitVnd: prod.price_vnd * 10,
        paymentTermsDays: 30,
      }),
    });
    assert.equal(accRes.status, 201);
    const accId = ((await accRes.json()) as { id: number }).id;

    // Customer B tries to spend Customer A's credit account -> 403 Forbidden!
    const hijackRes = await fetch(`${baseUrl}/api/unified/orders`, {
      method: 'POST',
      headers: { ...custB.headers, 'Idempotency-Key': `hijack-${Date.now()}` },
      body: JSON.stringify({
        customerName: 'Hijacker B',
        customerEmail: custB.email,
        customerPhone: '0902222222',
        shippingAddress: 'HN',
        channel: 'b2b',
        paymentMethod: 'b2b_credit',
        b2bCreditAccountId: accId,
        items: [{ sku: prod.sku, quantity: 1 }],
      }),
    });
    assert.equal(hijackRes.status, 403, 'Customer B must NOT use Customer A credit account');

    // Owner Customer A creates valid B2B credit order
    const okB2b = await fetch(`${baseUrl}/api/unified/orders`, {
      method: 'POST',
      headers: { ...custA.headers, 'Idempotency-Key': `own-${Date.now()}` },
      body: JSON.stringify({
        customerName: 'Buyer A',
        customerEmail: custA.email,
        customerPhone: '0901111111',
        shippingAddress: 'HCM',
        channel: 'b2b',
        paymentMethod: 'b2b_credit',
        b2bCreditAccountId: accId,
        items: [{ sku: prod.sku, quantity: 2 }],
      }),
    });
    assert.equal(okB2b.status, 201);

    // Put account on Credit Hold -> blocks further credit orders (409)
    assert.equal(
      (
        await fetch(`${baseUrl}/api/erp/b2b/credit-accounts/${accId}/hold`, {
          method: 'POST',
          headers: approver.headers,
          body: JSON.stringify({ hold: true, reason: 'Kiểm tra công nợ quá hạn' }),
        })
      ).status,
      200
    );
    const heldOrder = await fetch(`${baseUrl}/api/unified/orders`, {
      method: 'POST',
      headers: { ...custA.headers, 'Idempotency-Key': `held-${Date.now()}` },
      body: JSON.stringify({
        customerName: 'Buyer A',
        customerEmail: custA.email,
        customerPhone: '0901111111',
        shippingAddress: 'HCM',
        channel: 'b2b',
        paymentMethod: 'b2b_credit',
        b2bCreditAccountId: accId,
        items: [{ sku: prod.sku, quantity: 1 }],
      }),
    });
    assert.equal(heldOrder.status, 409, 'Credit hold must block new credit orders');

    // Issue Credit Note -> reduces used credit
    const cnRes = await fetch(`${baseUrl}/api/erp/b2b/credit-notes`, {
      method: 'POST',
      headers: approver.headers,
      body: JSON.stringify({ accountId: accId, amountVnd: 50000, reason: 'Hỗ trợ cước vận chuyển' }),
    });
    assert.equal(cnRes.status, 201);

    // Statement & Aging
    const stmtRes = await fetch(`${baseUrl}/api/erp/b2b/credit-accounts/${accId}/statement`, { headers: approver.headers });
    assert.equal(stmtRes.status, 200);
    const stmt = (await stmtRes.json()) as { account: { creditHold: boolean }; creditNotes: unknown[]; orders: unknown[] };
    assert.equal(stmt.account.creditHold, true);
    assert.equal(stmt.creditNotes.length, 1);
    assert.ok(stmt.orders.length >= 1);

    // C06 Health Center + D01–D04 Copilot honesty (no fake AI when GEMINI_API_KEY absent)
    const hcRes = await fetch(`${baseUrl}/api/system/health-center`, { headers: viewerOnly.headers });
    assert.equal(hcRes.status, 200);
    const hc = (await hcRes.json()) as { ok: boolean; commercialTransactionsAllowed: boolean; AUTH_SECRET?: unknown };
    assert.equal(hc.commercialTransactionsAllowed, false);
    assert.equal(hc.AUTH_SECRET, undefined);

    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const copilotRes = await fetch(`${baseUrl}/api/erp/intelligence/copilot`, {
        method: 'POST',
        headers: viewerOnly.headers,
        body: JSON.stringify({ question: 'Tình hình doanh thu tháng này?' }),
      });
      assert.equal(copilotRes.status, 200);
      const cp = (await copilotRes.json()) as { mode: string; aiConfigured: boolean };
      assert.equal(cp.mode, 'read_and_propose_only');
      assert.equal(cp.aiConfigured, false);
    } finally {
      if (prevKey) process.env.GEMINI_API_KEY = prevKey;
    }

    // B03 (hardened from alpha5 C04): Digital gift card 128-bit token separation & non-email-only auth
    const giftMod = await import('../api/gift/digital-cards.ts');
    const callFn = async (url: string, body: unknown) => {
      let out = '';
      const res = {
        statusCode: 200,
        setHeader() {},
        end(c?: string | Buffer) {
          if (c) out += c.toString();
        },
      };
      await giftMod.default(
        { method: 'POST', url, headers: { 'x-forwarded-for': '127.0.0.1' }, socket: { remoteAddress: '127.0.0.1' }, body, on() {} } as any,
        res as any
      );
      return { status: res.statusCode, json: JSON.parse(out) as Record<string, any> };
    };
    const issued = await callFn('/api/gift/digital-cards?action=issue', {
      recipientName: 'Minh',
      recipientEmail: 'minh.secret@example.com',
      amountVnd: 200000,
      voiceNoteData: 'data:audio/webm;base64,AAAA',
    });
    assert.equal(issued.status, 201);
    assert.equal(issued.json.hasPaymentValue, false);
    assert.equal(issued.json.tokenEntropyBits, 128);
    const code = issued.json.card.card_code;
    const token = issued.json.accessToken as string;
    assert.ok(token && token.length === 32);

    const publicLookup = await callFn('/api/gift/digital-cards?action=lookup', { cardCode: code });
    assert.equal(publicLookup.status, 200);
    assert.equal(publicLookup.json.tokenAuthorized, false);
    assert.equal(publicLookup.json.card.voice_note_data, undefined, 'Voice note must be redacted on unverified lookup');
    assert.equal(publicLookup.json.card.recipient_email, undefined, 'Email must be fully omitted on unverified lookup');
    assert.equal(publicLookup.json.card.sender_name, undefined, 'Sender name must be omitted on unverified lookup');
    assert.equal(publicLookup.json.card.recipient_name, undefined, 'Recipient name must be omitted on unverified lookup');
    assert.equal(publicLookup.json.card.message, undefined, 'Message must be omitted on unverified lookup');

    // Matching email alone MUST NOT bypass 128-bit accessToken auth
    const emailOnlyLookup = await callFn('/api/gift/digital-cards?action=lookup', {
      cardCode: code,
      verifyContact: 'minh.secret@example.com',
    });
    assert.equal(emailOnlyLookup.status, 200);
    assert.equal(emailOnlyLookup.json.tokenAuthorized, false);
    assert.equal(emailOnlyLookup.json.card.voice_note_data, undefined);

    const tokenLookup = await callFn('/api/gift/digital-cards?action=lookup', { cardCode: code, accessToken: token });
    assert.equal(tokenLookup.status, 200);
    assert.equal(tokenLookup.json.tokenAuthorized, true);
    assert.ok(tokenLookup.json.card.voice_note_data, 'Valid 128-bit accessToken unlocks voice note');

    const revoked = await callFn('/api/gift/digital-cards?action=revoke', { cardCode: code, accessToken: token });
    assert.equal(revoked.status, 200);
    assert.equal(revoked.json.status, 'revoked');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
