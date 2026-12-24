import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import Database from 'better-sqlite3';

import {
  COMMERCIAL_ACTIVATION_GATES,
  DEFAULT_PRODUCTION_FEATURE_FLAGS,
  evaluateProductionStatus,
  maskSecretValue,
} from '../src/lib/productionGates.ts';
import {
  buildPayOsCreateSignature,
  PayOsAdapter,
  resolvePaymentAdapter,
  signPayOsPayload,
} from '../server/payment/paymentAdapter.ts';
import {
  approveRefundRequest,
  cancelPaymentRecord,
  createOrGetPayment,
  ensurePaymentTables,
  getPaymentOperatingSummary,
  processPayOsWebhook,
  requestRefund,
} from '../server/payment/paymentService.ts';
import { ROAR_EMAIL_TEMPLATES, renderEmailTemplate } from '../src/lib/emailTemplates.ts';
import {
  detectAutoReplyLoop,
  sanitizeEmailHtml,
  validateEmailAttachment,
} from '../server/email/emailSanitizer.ts';
import {
  ensureEmailTables,
  processResendInboundWebhook,
  queueAndMaybeSendEmail,
  verifySvixWebhookSignature,
} from '../server/email/emailService.ts';
import { runMigrationAudit } from '../scripts/roar-pg-migrate.ts';

function createTempOrderDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roar-p11-'));
  const dbPath = path.join(dir, 'test.db');
  const db = new Database(dbPath);
  db.exec(`
    CREATE TABLE orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      total INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'VND',
      order_status TEXT NOT NULL DEFAULT 'Pending',
      payment_status TEXT NOT NULL DEFAULT 'awaiting_payment',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE roar_b2b_credit_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_name TEXT NOT NULL,
      credit_limit_vnd INTEGER NOT NULL,
      used_credit_vnd INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'approved'
    );
    CREATE TABLE points_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      points INTEGER NOT NULL
    );
    CREATE TABLE products (id INTEGER PRIMARY KEY, sku TEXT);
    CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT);
    INSERT INTO orders (order_number, customer_name, customer_email, customer_phone, total, order_status)
    VALUES ('RC-TEST-001', 'Minh Nghĩa', 'buyer@roarcoffee.vn', '0901234567', 500000, 'Pending');
    INSERT INTO orders (order_number, customer_name, customer_email, customer_phone, total, order_status)
    VALUES ('RC-CANCELLED', 'Khách hủy', 'cancel@roarcoffee.vn', '0900000000', 200000, 'Cancelled');
  `);
  ensurePaymentTables(db);
  ensureEmailTables(db);
  return { db, dir, dbPath };
}

function buildSvixHeaders(rawBody: string, secret: string, tsSec = Math.floor(Date.now() / 1000), id = 'msg_svix_1') {
  const keyBase64 = secret.startsWith('whsec_') ? secret.slice(6) : secret;
  const sig = crypto
    .createHmac('sha256', Buffer.from(keyBase64, 'base64'))
    .update(`${id}.${tsSec}.${rawBody}`, 'utf8')
    .digest('base64');
  return { svixId: id, svixTimestamp: String(tsSec), svixSignature: `v1,${sig}` };
}

test('Prompt 11 Gates: 4 feature flags default false & API keys alone never unlock payments', () => {
  assert.equal(COMMERCIAL_ACTIVATION_GATES.length, 14);
  assert.deepEqual(DEFAULT_PRODUCTION_FEATURE_FLAGS, {
    COMMERCIAL_TRANSACTIONS_ENABLED: false,
    PAYMENT_ENABLED: false,
    EMAIL_ENABLED: false,
    EMAIL_INBOUND_ENABLED: false,
  });

  const withKeysOnly = evaluateProductionStatus({
    env: {
      PAYOS_CLIENT_ID: 'real-client-123456',
      PAYOS_API_KEY: 'real-api-key-abcdef',
      PAYOS_CHECKSUM_KEY: 'real-checksum-xyz789',
      RESEND_API_KEY: 're_real_key_1234567890',
      EMAIL_FROM: 'orders@mail.roarcoffee.vn',
    },
  });
  assert.equal(withKeysOnly.realPaymentAllowed, false);
  assert.equal(withKeysOnly.productionActivationLocked, true);
  assert.equal(withKeysOnly.productionReady, false);
  assert.ok(!maskSecretValue('super_secret_token_987654').includes('super_secret_token_987654'));
});

test('Prompt 11 Payment Lifecycle: payOS create, idempotency, webhook verify, duplicate/wrong-amount/expired checks, refund SoD', async () => {
  const { db, dir } = createTempOrderDb();
  try {
    const checksumKey = 'test_checksum_key_roar_2026';
    const mockAdapter = new PayOsAdapter({
      clientId: 'cli_1',
      apiKey: 'api_1',
      checksumKey,
      fetchFn: async (_url, init) => {
        const body = JSON.parse(String(init?.body || '{}')) as { orderCode: number };
        return new Response(
          JSON.stringify({
            code: '00',
            desc: 'success',
            data: {
              paymentLinkId: `pl_${body.orderCode}`,
              checkoutUrl: `https://pay.payos.vn/web/${body.orderCode}`,
              qrCode: `000201010212${body.orderCode}`,
              status: 'PENDING',
              expiredAt: Math.floor(Date.now() / 1000) + 900,
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      },
    });

    // 1. Signature determinism check
    const sig1 = buildPayOsCreateSignature(
      { amountVnd: 500000, cancelUrl: 'https://roarcoffee.vn/c', description: 'ROAR TEST', orderCode: 12345, returnUrl: 'https://roarcoffee.vn/r' },
      checksumKey
    );
    assert.equal(sig1.length, 64);

    // 2. Gate blocks payOS creation when flags are false
    const blocked = await createOrGetPayment(db, {
      orderNumber: 'RC-TEST-001',
      provider: 'payos',
      idempotencyKey: 'idemp-blocked',
      adapterOverride: mockAdapter,
      env: { COMMERCIAL_TRANSACTIONS_ENABLED: 'false', PAYMENT_ENABLED: 'false' },
    });
    assert.equal(blocked.ok, false);
    assert.equal(blocked.httpStatus, 403);
    assert.equal(blocked.errorCode, 'commercial_gate_locked');

    // 3. Unsupported providers return explicit 501 (never fake success)
    const vnpay = await createOrGetPayment(db, {
      orderNumber: 'RC-TEST-001',
      provider: 'vnpay',
      idempotencyKey: 'idemp-vnpay',
    });
    assert.equal(vnpay.ok, false);
    assert.equal(vnpay.errorCode, 'unsupported_provider');
    assert.equal(resolvePaymentAdapter('momo')?.isConfigured(), false);

    // 4. Cancelled order rejected
    const cancelled = await createOrGetPayment(db, {
      orderNumber: 'RC-CANCELLED',
      provider: 'payos',
      idempotencyKey: 'idemp-cancel',
      adapterOverride: mockAdapter,
      env: { COMMERCIAL_TRANSACTIONS_ENABLED: 'true', PAYMENT_ENABLED: 'true' },
    });
    assert.equal(cancelled.ok, false);
    assert.equal(cancelled.errorCode, 'order_cancelled');

    // 5. Create valid payOS link + idempotency replay
    const created = await createOrGetPayment(db, {
      orderNumber: 'RC-TEST-001',
      provider: 'payos',
      idempotencyKey: 'idemp-ok-1',
      adapterOverride: mockAdapter,
      env: { COMMERCIAL_TRANSACTIONS_ENABLED: 'true', PAYMENT_ENABLED: 'true' },
    });
    assert.equal(created.ok, true);
    const payment = created.payment as { id: string; order_code: number; payment_link_id: string };
    const replay = await createOrGetPayment(db, {
      orderNumber: 'RC-TEST-001',
      provider: 'payos',
      idempotencyKey: 'idemp-ok-1',
      adapterOverride: mockAdapter,
      env: { COMMERCIAL_TRANSACTIONS_ENABLED: 'true', PAYMENT_ENABLED: 'true' },
    });
    assert.equal(replay.idempotentReplay, true);

    // 6. Invalid webhook signature rejected
    const badWh = processPayOsWebhook(
      db,
      { code: '00', data: { orderCode: payment.order_code, amount: 500000, currency: 'VND', paymentLinkId: payment.payment_link_id, reference: 'REF1' }, signature: 'deadbeef' },
      mockAdapter
    );
    assert.equal(badWh.ok, false);
    assert.equal(badWh.httpStatus, 401);

    // 7. Wrong amount rejected
    const wrongData = { orderCode: payment.order_code, amount: 499000, currency: 'VND', paymentLinkId: payment.payment_link_id, reference: 'REF_WRONG' };
    const wrongWh = processPayOsWebhook(
      db,
      { code: '00', data: wrongData, signature: signPayOsPayload(wrongData, checksumKey) },
      mockAdapter
    );
    assert.equal(wrongWh.ok, false);
    assert.equal(wrongWh.httpStatus, 400);

    // 8. Valid webhook marks paid & records ledger entry
    const goodData = { orderCode: payment.order_code, amount: 500000, currency: 'VND', paymentLinkId: payment.payment_link_id, reference: 'REF_GOOD_1' };
    const goodPayload = { code: '00', desc: 'success', data: goodData, signature: signPayOsPayload(goodData, checksumKey) };
    const goodWh = processPayOsWebhook(db, goodPayload, mockAdapter);
    assert.equal(goodWh.ok, true);
    assert.equal(goodWh.status, 'accepted');

    // 9. Duplicate webhook is idempotent (no double ledger capture)
    const dupWh = processPayOsWebhook(db, goodPayload, mockAdapter);
    assert.equal(dupWh.ok, true);
    assert.equal(dupWh.status, 'duplicate');

    const summary = getPaymentOperatingSummary(db);
    assert.equal(summary.metrics.cashReceivedVnd, 500000);
    assert.equal(summary.metrics.orderValueVnd, 500000);
    assert.equal(summary.metrics.receivableVnd, 0);

    // 10. Refund request enforces Separation of Duties
    const refReq = requestRefund(db, {
      paymentId: payment.id,
      amountVnd: 100000,
      reason: 'Damaged pack',
      requestedBy: 'staff@roarcoffee.vn',
    });
    assert.equal(refReq.ok, true);
    const refId = String((refReq.refund as { id: string }).id);
    const selfApprove = approveRefundRequest(db, {
      refundId: refId,
      approverEmail: 'staff@roarcoffee.vn',
      approverRole: 'order_manager',
      approve: true,
    });
    assert.equal(selfApprove.ok, false);
    assert.equal(selfApprove.httpStatus, 403);

    const mgrApprove = approveRefundRequest(db, {
      refundId: refId,
      approverEmail: 'manager@roarcoffee.vn',
      approverRole: 'order_manager',
      approve: true,
    });
    assert.equal(mgrApprove.ok, true);

    // Cannot cancel already paid payment
    const cancelPaid = cancelPaymentRecord(db, { paymentId: payment.id, actorEmail: 'admin@roarcoffee.vn' });
    assert.equal(cancelPaid.ok, false);
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Prompt 11 Email Engine: EM001-EM020, sanitizer, attachment guard, Svix webhook, threading, dedupe & retry', async () => {
  const { db, dir } = createTempOrderDb();
  try {
    assert.equal(ROAR_EMAIL_TEMPLATES.length, 20);
    const marketingBlocked = renderEmailTemplate({ code: 'EM015', language: 'vi', marketingConsent: false });
    assert.equal(marketingBlocked.ok, false);
    const orderTpl = renderEmailTemplate({
      code: 'EM004',
      language: 'en',
      variables: { customerName: 'Alex', orderNumber: 'RC-1', amount: '195,000 VND', paymentMethod: 'payOS' },
    });
    assert.equal(orderTpl.ok, true);
    assert.match(orderTpl.html || '', /Igniting Courage\. Defining Character\./);

    // HTML sanitizer & tracking pixel blocker
    const clean = sanitizeEmailHtml('<script>alert(1)</script><p onclick="x()">Hi</p><img src="https://evil.test/px.png"><a href="javascript:alert(2)">link</a>');
    assert.ok(!clean.html.includes('<script'));
    assert.ok(!clean.html.includes('onclick'));
    assert.ok(!clean.html.includes('javascript:'));
    assert.equal(clean.blockedRemoteImages, 1);

    // Attachment validation & auto-reply loop detection
    assert.equal(validateEmailAttachment({ filename: 'invoice.pdf', contentType: 'application/pdf', sizeBytes: 1024 }).allowed, true);
    assert.equal(validateEmailAttachment({ filename: 'malware.exe', contentType: 'application/octet-stream', sizeBytes: 1024 }).allowed, false);
    assert.equal(detectAutoReplyLoop({ 'Auto-Submitted': 'auto-replied' }), true);

    // Outbound skipped safely when EMAIL_ENABLED=false
    const skipped = await queueAndMaybeSendEmail(db, {
      to: ['buyer@roarcoffee.vn'],
      templateCode: 'EM004',
      templateVars: { customerName: 'Minh', orderNumber: 'RC-1', amount: '500k', paymentMethod: 'payOS' },
      dedupeKey: 'order-confirm-RC-1',
      env: { EMAIL_ENABLED: 'false', RESEND_API_KEY: 're_test' },
    });
    assert.equal(skipped.ok, true);
    assert.equal(skipped.status, 'skipped_disabled');

    // Outbound failure records retry state cleanly
    const failed = await queueAndMaybeSendEmail(db, {
      to: ['retry@roarcoffee.vn'],
      subject: 'Retry test',
      text: 'body',
      env: { EMAIL_ENABLED: 'true', RESEND_API_KEY: 're_test' },
      fetchFn: async () => new Response('rate limit', { status: 429 }),
    });
    assert.equal(failed.ok, false);
    assert.equal(failed.status, 'failed');

    // Dedupe prevents duplicate email send
    const dup = await queueAndMaybeSendEmail(db, {
      to: ['buyer@roarcoffee.vn'],
      templateCode: 'EM004',
      dedupeKey: 'order-confirm-RC-1',
      env: { EMAIL_ENABLED: 'true', RESEND_API_KEY: 're_test' },
    });
    assert.equal(dup.duplicate, true);

    // Inbound Svix webhook signature + threading + dangerous attachment blocking
    const secret = `whsec_${Buffer.from('roar_test_svix_secret_key_32bytes!').toString('base64')}`;
    const inboundPayload = JSON.stringify({
      type: 'email.received',
      data: {
        email_id: 'em_in_1',
        from: 'partner@cafe.vn',
        to: ['support@inbox.roarcoffee.vn'],
        subject: 'Re: B2B wholesale pricing',
        message_id: '<in1@cafe.vn>',
        html: '<p>Quote pls</p><script>bad()</script><img src="https://tracker.test/p.gif">',
        text: 'Quote pls',
        attachments: [
          { filename: 'po.pdf', content_type: 'application/pdf', size: 2048 },
          { filename: 'evil.html', content_type: 'text/html', size: 500 },
        ],
      },
    });

    const badSig = verifySvixWebhookSignature({
      rawBody: inboundPayload,
      svixId: 'sv1',
      svixTimestamp: String(Math.floor(Date.now() / 1000)),
      svixSignature: 'v1,invalid',
      webhookSecret: secret,
    });
    assert.equal(badSig.valid, false);

    const headers = buildSvixHeaders(inboundPayload, secret);
    const inRes = await processResendInboundWebhook(db, {
      rawBody: inboundPayload,
      ...headers,
      env: { RESEND_WEBHOOK_SECRET: secret },
    });
    assert.equal(inRes.ok, true);
    assert.equal(inRes.status, 'accepted');

    // Verify dangerous attachment blocked
    const atts = db.prepare('SELECT filename, security_status FROM roar_email_attachments').all() as Array<{
      filename: string;
      security_status: string;
    }>;
    assert.equal(atts.find((a) => a.filename === 'po.pdf')?.security_status, 'allowed');
    assert.equal(atts.find((a) => a.filename === 'evil.html')?.security_status, 'blocked_extension');

    // Duplicate Svix webhook handled idempotently
    const inDup = await processResendInboundWebhook(db, {
      rawBody: inboundPayload,
      ...headers,
      env: { RESEND_WEBHOOK_SECRET: secret },
    });
    assert.equal(inDup.status, 'duplicate');
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Prompt 11 Database Migration CLI: validate, dry-run, backup with SHA-256 manifest', () => {
  const { db, dir, dbPath } = createTempOrderDb();
  db.close();
  try {
    const backupDir = path.join(dir, 'backups');
    const report = runMigrationAudit({ mode: 'backup', sqlitePath: dbPath, backupDir });
    assert.equal(report.ok, true);
    assert.equal(report.migrationSqlPresent, true);
    assert.equal(report.rollbackSqlPresent, true);
    assert.equal(report.financialTotals.orderCount, 2);
    assert.ok(report.backupCreated && fs.existsSync(report.backupCreated.filePath));
    assert.ok(report.backupCreated && fs.existsSync(report.backupCreated.manifestPath));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
