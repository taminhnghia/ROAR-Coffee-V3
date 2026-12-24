/**
 * ROAR DOS 4.0 — Persistent Payment Service & Reconciliation Engine
 *
 * Security & Integrity Guarantees:
 * - Never trusts payment amounts sent from the browser: always loads `orders.total` server-side.
 * - Enforces COMMERCIAL_TRANSACTIONS_ENABLED + PAYMENT_ENABLED gates on real payOS link creation.
 * - Enforces webhook HMAC-SHA256 signature verification, orderCode, amount, currency,
 *   and paymentLinkId cross-checks before marking any payment paid.
 * - Handles duplicate/replay webhooks idempotently via UNIQUE(provider, event_id).
 * - Never marks an order Paid from a `returnUrl` query parameter.
 * - Refunds ALWAYS require approval (`pending_approval`) — never auto-refund without support.
 * - Separates Order Value, Cash Received, Revenue Recognized, Receivable, and Refund cleanly.
 */

import crypto from 'node:crypto';
import type Database from 'better-sqlite3';
import { readProductionFeatureFlags } from '../../src/lib/productionGates.ts';
import {
  type PaymentProviderAdapter,
  type PaymentProviderKey,
  PayOsAdapter,
  resolvePaymentAdapter,
} from './paymentAdapter.ts';

export type PaymentRecordStatus =
  | 'pending'
  | 'processing'
  | 'paid'
  | 'partially_paid'
  | 'failed'
  | 'expired'
  | 'cancelled'
  | 'refund_pending'
  | 'refunded';

export function ensurePaymentTables(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS roar_payments (
      id TEXT PRIMARY KEY,
      order_number TEXT NOT NULL,
      order_code INTEGER UNIQUE,
      tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
      company_id TEXT NOT NULL DEFAULT 'roar-hq',
      customer_email TEXT NOT NULL DEFAULT '',
      provider TEXT NOT NULL CHECK(provider IN ('payos','cod','manual_bank_transfer','b2b_credit','vnpay','momo')),
      payment_link_id TEXT UNIQUE,
      idempotency_key TEXT NOT NULL UNIQUE,
      currency TEXT NOT NULL DEFAULT 'VND',
      order_value_vnd INTEGER NOT NULL CHECK(order_value_vnd >= 0),
      requested_amount_vnd INTEGER NOT NULL CHECK(requested_amount_vnd >= 0),
      paid_amount_vnd INTEGER NOT NULL DEFAULT 0 CHECK(paid_amount_vnd >= 0),
      refunded_amount_vnd INTEGER NOT NULL DEFAULT 0 CHECK(refunded_amount_vnd >= 0),
      is_partial INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL CHECK(status IN ('pending','processing','paid','partially_paid','failed','expired','cancelled','refund_pending','refunded')),
      checkout_url TEXT NOT NULL DEFAULT '',
      qr_code TEXT NOT NULL DEFAULT '',
      bank_reference TEXT NOT NULL DEFAULT '',
      expires_at TEXT,
      paid_at TEXT,
      cancelled_at TEXT,
      failure_reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_roar_payments_order ON roar_payments(order_number);
    CREATE INDEX IF NOT EXISTS idx_roar_payments_status ON roar_payments(status, provider);

    CREATE TABLE IF NOT EXISTS roar_payment_webhook_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider TEXT NOT NULL,
      event_id TEXT NOT NULL,
      order_code INTEGER,
      payment_link_id TEXT NOT NULL DEFAULT '',
      signature_valid INTEGER NOT NULL DEFAULT 0,
      processing_status TEXT NOT NULL CHECK(processing_status IN ('accepted','duplicate','rejected','error')),
      reject_reason TEXT NOT NULL DEFAULT '',
      payload_json TEXT NOT NULL DEFAULT '{}',
      received_at TEXT NOT NULL DEFAULT (datetime('now')),
      processed_at TEXT,
      UNIQUE(provider, event_id)
    );

    CREATE TABLE IF NOT EXISTS roar_refund_requests (
      id TEXT PRIMARY KEY,
      payment_id TEXT NOT NULL REFERENCES roar_payments(id),
      order_number TEXT NOT NULL,
      amount_vnd INTEGER NOT NULL CHECK(amount_vnd > 0),
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending_approval' CHECK(status IN ('pending_approval','approved','rejected','executed_manual','cancelled')),
      requested_by TEXT NOT NULL,
      approved_by TEXT NOT NULL DEFAULT '',
      approved_at TEXT,
      execution_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roar_payment_disputes (
      id TEXT PRIMARY KEY,
      payment_id TEXT NOT NULL REFERENCES roar_payments(id),
      order_number TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','investigating','resolved_merchant','resolved_customer','closed')),
      assigned_to TEXT NOT NULL DEFAULT '',
      resolution_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roar_production_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
      company_id TEXT NOT NULL DEFAULT 'roar-hq',
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL DEFAULT '',
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL DEFAULT '',
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roar_payment_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      idempotency_key TEXT NOT NULL UNIQUE,
      order_number TEXT NOT NULL,
      amount_vnd INTEGER NOT NULL CHECK(amount_vnd > 0),
      currency TEXT NOT NULL DEFAULT 'VND',
      method TEXT NOT NULL,
      direction TEXT NOT NULL DEFAULT 'capture' CHECK(direction IN ('capture','refund')),
      reference_code TEXT NOT NULL DEFAULT '',
      confirmed_by TEXT NOT NULL DEFAULT '',
      actor_email TEXT NOT NULL DEFAULT 'system',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

function writePaymentAudit(
  db: Database.Database,
  opts: { actorEmail: string; actorRole?: string; action: string; entityType: string; entityId: string; details?: unknown }
): void {
  db.prepare(
    `INSERT INTO roar_production_audit_logs (actor_email, actor_role, action, entity_type, entity_id, details_json)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    opts.actorEmail,
    opts.actorRole || '',
    opts.action,
    opts.entityType,
    opts.entityId,
    JSON.stringify(opts.details ?? {})
  );
}

function generateUniqueOrderCode(): number {
  const ts = Math.floor(Date.now() / 1000); // ~1.7e9
  const rand = crypto.randomInt(100, 999);
  return Number(`${ts}${rand}`); // fits comfortably inside JS safe integer & payOS int64
}

export interface CreatePaymentParams {
  orderNumber: string;
  provider: PaymentProviderKey;
  idempotencyKey: string;
  /** Optional partial payment amount. Must be > 0 and <= remaining order balance. */
  partialAmountVnd?: number;
  actorEmail?: string;
  returnUrl?: string;
  cancelUrl?: string;
  /** Optional injection for tests */
  adapterOverride?: PaymentProviderAdapter;
  env?: Record<string, string | undefined>;
}

export async function createOrGetPayment(
  db: Database.Database,
  params: CreatePaymentParams
): Promise<{
  ok: boolean;
  httpStatus: number;
  idempotentReplay?: boolean;
  payment?: Record<string, unknown>;
  errorCode?: string;
  error?: string;
}> {
  ensurePaymentTables(db);
  const idempKey = String(params.idempotencyKey || '').trim();
  const orderNumber = String(params.orderNumber || '').trim();
  if (!idempKey || !orderNumber) {
    return { ok: false, httpStatus: 400, errorCode: 'invalid_request', error: 'orderNumber and idempotencyKey are required' };
  }

  // Idempotency return if already created
  const existing = db.prepare('SELECT * FROM roar_payments WHERE idempotency_key = ?').get(idempKey) as
    | Record<string, unknown>
    | undefined;
  if (existing) {
    return { ok: true, httpStatus: 200, idempotentReplay: true, payment: existing };
  }

  // Server-side order lookup — NEVER trust client amount
  const order = db
    .prepare('SELECT id, order_number, total, currency, customer_name, customer_email, customer_phone, order_status, payment_status FROM orders WHERE order_number = ?')
    .get(orderNumber) as
    | {
        id: number;
        order_number: string;
        total: number;
        currency: string;
        customer_name: string;
        customer_email: string;
        customer_phone: string;
        order_status: string;
        payment_status: string;
      }
    | undefined;

  if (!order) {
    return { ok: false, httpStatus: 404, errorCode: 'order_not_found', error: `Order ${orderNumber} not found` };
  }
  if (order.order_status === 'Cancelled' || order.order_status === 'Returned') {
    return {
      ok: false,
      httpStatus: 409,
      errorCode: 'order_cancelled',
      error: `Cannot create payment for ${order.order_status} order.`,
    };
  }
  if (order.payment_status === 'paid') {
    return { ok: false, httpStatus: 409, errorCode: 'already_paid', error: 'Order is already paid.' };
  }

  const paidSoFarRow = db
    .prepare(
      `SELECT COALESCE(SUM(CASE WHEN direction='capture' THEN amount_vnd ELSE -amount_vnd END), 0) AS net_paid
       FROM roar_payment_ledger WHERE order_number = ?`
    )
    .get(orderNumber) as { net_paid: number };
  const remainingVnd = Math.max(0, Math.round(order.total) - Math.round(paidSoFarRow?.net_paid || 0));
  if (remainingVnd <= 0) {
    return { ok: false, httpStatus: 409, errorCode: 'nothing_due', error: 'Order has zero remaining balance.' };
  }

  const isPartial =
    typeof params.partialAmountVnd === 'number' &&
    Number.isFinite(params.partialAmountVnd) &&
    params.partialAmountVnd > 0 &&
    Math.round(params.partialAmountVnd) < remainingVnd;

  const requestedAmount = isPartial ? Math.round(params.partialAmountVnd!) : remainingVnd;
  if (
    typeof params.partialAmountVnd === 'number' &&
    (!Number.isFinite(params.partialAmountVnd) || params.partialAmountVnd <= 0 || Math.round(params.partialAmountVnd) > remainingVnd)
  ) {
    return {
      ok: false,
      httpStatus: 400,
      errorCode: 'invalid_amount',
      error: `Partial amount must be between 1 and ${remainingVnd} VND.`,
    };
  }

  // Unsupported providers fail explicitly
  if (params.provider === 'vnpay' || params.provider === 'momo') {
    return {
      ok: false,
      httpStatus: 501,
      errorCode: 'unsupported_provider',
      error: `${params.provider.toUpperCase()} is not supported yet.`,
    };
  }

  const env = params.env ?? process.env;
  const flags = readProductionFeatureFlags(env);

  // Real payOS creation MUST pass commercial activation gates
  if (params.provider === 'payos') {
    if (!flags.COMMERCIAL_TRANSACTIONS_ENABLED || !flags.PAYMENT_ENABLED) {
      return {
        ok: false,
        httpStatus: 403,
        errorCode: 'commercial_gate_locked',
        error: 'Real payOS payments are locked (COMMERCIAL_TRANSACTIONS_ENABLED / PAYMENT_ENABLED must be enabled after owner acceptance).',
      };
    }

    const adapter = params.adapterOverride ?? resolvePaymentAdapter('payos');
    if (!adapter || !adapter.isConfigured()) {
      return {
        ok: false,
        httpStatus: 503,
        errorCode: 'payos_not_configured',
        error: 'payOS server credentials are missing.',
      };
    }

    const orderCode = generateUniqueOrderCode();
    const baseUrl = String(env.APP_URL || env.PUBLIC_APP_URL || 'https://roarcoffee.vn').replace(/\/+$/, '');
    const linkRes = await adapter.createPaymentLink({
      orderCode,
      amountVnd: requestedAmount,
      description: `ROAR ${order.order_number}`.slice(0, 25),
      returnUrl: params.returnUrl || `${baseUrl}/order-lookup?order=${encodeURIComponent(order.order_number)}&state=returned`,
      cancelUrl: params.cancelUrl || `${baseUrl}/order-lookup?order=${encodeURIComponent(order.order_number)}&state=cancelled`,
      buyerName: order.customer_name,
      buyerEmail: order.customer_email,
      buyerPhone: order.customer_phone,
    });

    if (!linkRes.ok) {
      return {
        ok: false,
        httpStatus: 502,
        errorCode: linkRes.errorCode || 'payos_error',
        error: linkRes.error || 'Failed to create payOS payment link',
      };
    }

    const paymentId = `PAY-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
    db.prepare(
      `INSERT INTO roar_payments (
        id, order_number, order_code, customer_email, provider, payment_link_id, idempotency_key,
        currency, order_value_vnd, requested_amount_vnd, paid_amount_vnd, is_partial,
        status, checkout_url, qr_code, expires_at
      ) VALUES (?, ?, ?, ?, 'payos', ?, ?, ?, ?, ?, 0, ?, 'pending', ?, ?, ?)`
    ).run(
      paymentId,
      order.order_number,
      orderCode,
      order.customer_email,
      linkRes.paymentLinkId || null,
      idempKey,
      order.currency || 'VND',
      Math.round(order.total),
      requestedAmount,
      isPartial ? 1 : 0,
      linkRes.checkoutUrl || '',
      linkRes.qrCode || '',
      linkRes.expiresAtIso || null
    );

    writePaymentAudit(db, {
      actorEmail: params.actorEmail || order.customer_email || 'customer',
      action: 'payment_link_created',
      entityType: 'payment',
      entityId: paymentId,
      details: { orderNumber: order.order_number, orderCode, requestedAmount, isPartial },
    });

    const created = db.prepare('SELECT * FROM roar_payments WHERE id = ?').get(paymentId) as Record<string, unknown>;
    return { ok: true, httpStatus: 201, payment: created };
  }

  // Offline / Manual / Credit methods (COD, Manual Bank Transfer, B2B Credit)
  if (params.provider === 'b2b_credit') {
    const creditAccount = db
      .prepare(
        `SELECT id, credit_limit_vnd, used_credit_vnd, status FROM roar_b2b_credit_accounts
         WHERE status = 'approved' AND company_name != '' AND (credit_limit_vnd - used_credit_vnd) >= ?
         LIMIT 1`
      )
      .get(requestedAmount) as { id: number; credit_limit_vnd: number; used_credit_vnd: number } | undefined;
    if (!creditAccount) {
      return {
        ok: false,
        httpStatus: 409,
        errorCode: 'insufficient_credit_limit',
        error: 'No approved B2B credit account with sufficient available credit for this order.',
      };
    }
  }

  const paymentId = `PAY-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
  db.prepare(
    `INSERT INTO roar_payments (
      id, order_number, order_code, customer_email, provider, idempotency_key,
      currency, order_value_vnd, requested_amount_vnd, paid_amount_vnd, is_partial, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'pending')`
  ).run(
    paymentId,
    order.order_number,
    generateUniqueOrderCode(),
    order.customer_email,
    params.provider,
    idempKey,
    order.currency || 'VND',
    Math.round(order.total),
    requestedAmount,
    isPartial ? 1 : 0
  );

  writePaymentAudit(db, {
    actorEmail: params.actorEmail || order.customer_email || 'system',
    action: `payment_created_${params.provider}`,
    entityType: 'payment',
    entityId: paymentId,
    details: { orderNumber: order.order_number, requestedAmount, isPartial },
  });

  const created = db.prepare('SELECT * FROM roar_payments WHERE id = ?').get(paymentId) as Record<string, unknown>;
  return { ok: true, httpStatus: 201, payment: created };
}

/**
 * Handles payOS webhook durably and idempotently.
 * Returns 200 only AFTER durable DB persistence completes inside a transaction.
 */
export function processPayOsWebhook(
  db: Database.Database,
  payload: Record<string, unknown>,
  adapter: PaymentProviderAdapter = new PayOsAdapter()
): {
  ok: boolean;
  httpStatus: number;
  status: 'accepted' | 'duplicate' | 'rejected' | 'error';
  orderNumber?: string;
  paymentId?: string;
  reason?: string;
} {
  ensurePaymentTables(db);
  const verification = adapter.verifyWebhook(payload);
  const dataObj = payload.data && typeof payload.data === 'object' ? (payload.data as Record<string, unknown>) : {};
  const fallbackEventKey = crypto
    .createHash('sha256')
    .update(JSON.stringify({ orderCode: dataObj.orderCode, reference: dataObj.reference, amount: dataObj.amount, code: payload.code }))
    .digest('hex')
    .slice(0, 32);
  const eventId = String(dataObj.reference || fallbackEventKey);

  if (!verification.valid) {
    db.prepare(
      `INSERT OR IGNORE INTO roar_payment_webhook_events
       (provider, event_id, order_code, payment_link_id, signature_valid, processing_status, reject_reason, payload_json)
       VALUES ('payos', ?, ?, ?, 0, 'rejected', ?, ?)`
    ).run(
      `rej-${eventId}-${Date.now()}`,
      Number.isFinite(Number(dataObj.orderCode)) ? Number(dataObj.orderCode) : null,
      String(dataObj.paymentLinkId || ''),
      verification.reason || 'Invalid signature',
      JSON.stringify(payload)
    );
    return { ok: false, httpStatus: 401, status: 'rejected', reason: verification.reason || 'Invalid signature' };
  }

  // Deduplication check
  const prior = db
    .prepare("SELECT processing_status FROM roar_payment_webhook_events WHERE provider = 'payos' AND event_id = ?")
    .get(eventId) as { processing_status: string } | undefined;
  if (prior) {
    return { ok: true, httpStatus: 200, status: 'duplicate', reason: 'Event already processed' };
  }

  const payment = db
    .prepare('SELECT * FROM roar_payments WHERE order_code = ?')
    .get(verification.orderCode!) as
    | {
        id: string;
        order_number: string;
        order_value_vnd: number;
        requested_amount_vnd: number;
        paid_amount_vnd: number;
        currency: string;
        payment_link_id: string | null;
        status: PaymentRecordStatus;
      }
    | undefined;

  if (!payment) {
    db.prepare(
      `INSERT INTO roar_payment_webhook_events
       (provider, event_id, order_code, payment_link_id, signature_valid, processing_status, reject_reason, payload_json)
       VALUES ('payos', ?, ?, ?, 1, 'rejected', 'order_code_not_found', ?)`
    ).run(eventId, verification.orderCode!, verification.paymentLinkId || '', JSON.stringify(payload));
    return { ok: false, httpStatus: 404, status: 'rejected', reason: 'Unknown orderCode' };
  }

  if (payment.payment_link_id && verification.paymentLinkId && payment.payment_link_id !== verification.paymentLinkId) {
    db.prepare(
      `INSERT INTO roar_payment_webhook_events
       (provider, event_id, order_code, payment_link_id, signature_valid, processing_status, reject_reason, payload_json)
       VALUES ('payos', ?, ?, ?, 1, 'rejected', 'payment_link_id_mismatch', ?)`
    ).run(eventId, verification.orderCode!, verification.paymentLinkId, JSON.stringify(payload));
    return { ok: false, httpStatus: 400, status: 'rejected', reason: 'paymentLinkId mismatch' };
  }

  if (payment.currency.toUpperCase() !== (verification.currency || 'VND').toUpperCase()) {
    db.prepare(
      `INSERT INTO roar_payment_webhook_events
       (provider, event_id, order_code, payment_link_id, signature_valid, processing_status, reject_reason, payload_json)
       VALUES ('payos', ?, ?, ?, 1, 'rejected', 'currency_mismatch', ?)`
    ).run(eventId, verification.orderCode!, verification.paymentLinkId || '', JSON.stringify(payload));
    return { ok: false, httpStatus: 400, status: 'rejected', reason: 'Currency mismatch' };
  }

  if (Math.round(payment.requested_amount_vnd) !== Math.round(verification.amount!)) {
    db.prepare(
      `INSERT INTO roar_payment_webhook_events
       (provider, event_id, order_code, payment_link_id, signature_valid, processing_status, reject_reason, payload_json)
       VALUES ('payos', ?, ?, ?, 1, 'rejected', 'amount_mismatch', ?)`
    ).run(eventId, verification.orderCode!, verification.paymentLinkId || '', JSON.stringify(payload));
    return {
      ok: false,
      httpStatus: 400,
      status: 'rejected',
      reason: `Amount mismatch: expected ${payment.requested_amount_vnd}, got ${verification.amount}`,
    };
  }

  if (payment.status === 'cancelled' || payment.status === 'expired') {
    db.prepare(
      `INSERT INTO roar_payment_webhook_events
       (provider, event_id, order_code, payment_link_id, signature_valid, processing_status, reject_reason, payload_json)
       VALUES ('payos', ?, ?, ?, 1, 'rejected', ?, ?)`
    ).run(eventId, verification.orderCode!, verification.paymentLinkId || '', `payment_${payment.status}`, JSON.stringify(payload));
    return { ok: false, httpStatus: 409, status: 'rejected', reason: `Payment already ${payment.status}` };
  }

  const isSuccessCode = verification.code === '00';
  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO roar_payment_webhook_events
       (provider, event_id, order_code, payment_link_id, signature_valid, processing_status, payload_json, processed_at)
       VALUES ('payos', ?, ?, ?, 1, 'accepted', ?, datetime('now'))`
    ).run(eventId, verification.orderCode!, verification.paymentLinkId || '', JSON.stringify(payload));

    if (isSuccessCode) {
      const ledgerIdemp = `payos-wh-${eventId}`;
      db.prepare(
        `INSERT OR IGNORE INTO roar_payment_ledger
         (idempotency_key, order_number, amount_vnd, currency, method, direction, reference_code, confirmed_by, actor_email)
         VALUES (?, ?, ?, ?, 'payos', 'capture', ?, 'payos_webhook', 'webhook@payos')`
      ).run(ledgerIdemp, payment.order_number, verification.amount!, verification.currency || 'VND', verification.reference || eventId);

      const newPaid = payment.paid_amount_vnd + verification.amount!;
      const nextStatus: PaymentRecordStatus =
        newPaid >= payment.order_value_vnd ? 'paid' : 'partially_paid';

      db.prepare(
        `UPDATE roar_payments
         SET paid_amount_vnd = ?, status = ?, bank_reference = ?, paid_at = datetime('now'), updated_at = datetime('now')
         WHERE id = ?`
      ).run(newPaid, nextStatus, verification.reference || eventId, payment.id);

      db.prepare(
        `UPDATE orders
         SET payment_status = ?, updated_at = datetime('now')
         WHERE order_number = ?`
      ).run(nextStatus, payment.order_number);

      writePaymentAudit(db, {
        actorEmail: 'webhook@payos',
        action: 'payment_webhook_captured',
        entityType: 'payment',
        entityId: payment.id,
        details: { orderNumber: payment.order_number, amount: verification.amount, reference: verification.reference, nextStatus },
      });
    } else {
      db.prepare(
        `UPDATE roar_payments SET status = 'failed', failure_reason = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(verification.desc || `payOS code ${verification.code}`, payment.id);
    }
  });

  try {
    tx();
    return { ok: true, httpStatus: 200, status: 'accepted', orderNumber: payment.order_number, paymentId: payment.id };
  } catch (err: unknown) {
    return {
      ok: false,
      httpStatus: 500,
      status: 'error',
      reason: err instanceof Error ? err.message : 'Durable persistence failed',
    };
  }
}

export function requestRefund(
  db: Database.Database,
  opts: { paymentId: string; amountVnd: number; reason: string; requestedBy: string }
): { ok: boolean; httpStatus: number; refund?: Record<string, unknown>; error?: string } {
  ensurePaymentTables(db);
  const payment = db.prepare('SELECT * FROM roar_payments WHERE id = ?').get(opts.paymentId) as
    | { id: string; order_number: string; paid_amount_vnd: number; refunded_amount_vnd: number; status: string }
    | undefined;
  if (!payment) return { ok: false, httpStatus: 404, error: 'Payment not found' };

  const refundable = payment.paid_amount_vnd - payment.refunded_amount_vnd;
  const amount = Math.round(opts.amountVnd);
  if (amount <= 0 || amount > refundable) {
    return { ok: false, httpStatus: 400, error: `Refund amount must be between 1 and ${refundable} VND.` };
  }

  const refundId = `REF-${crypto.randomUUID().slice(0, 10).toUpperCase()}`;
  db.prepare(
    `INSERT INTO roar_refund_requests (id, payment_id, order_number, amount_vnd, reason, status, requested_by)
     VALUES (?, ?, ?, ?, ?, 'pending_approval', ?)`
  ).run(refundId, payment.id, payment.order_number, amount, opts.reason.slice(0, 500), opts.requestedBy);

  writePaymentAudit(db, {
    actorEmail: opts.requestedBy,
    action: 'refund_requested',
    entityType: 'refund',
    entityId: refundId,
    details: { paymentId: payment.id, orderNumber: payment.order_number, amount },
  });

  const refund = db.prepare('SELECT * FROM roar_refund_requests WHERE id = ?').get(refundId) as Record<string, unknown>;
  return { ok: true, httpStatus: 201, refund };
}

export function approveRefundRequest(
  db: Database.Database,
  opts: { refundId: string; approverEmail: string; approverRole: string; approve: boolean; note?: string }
): { ok: boolean; httpStatus: number; error?: string } {
  ensurePaymentTables(db);
  const ref = db.prepare('SELECT * FROM roar_refund_requests WHERE id = ?').get(opts.refundId) as
    | { id: string; payment_id: string; order_number: string; amount_vnd: number; status: string; requested_by: string }
    | undefined;
  if (!ref) return { ok: false, httpStatus: 404, error: 'Refund request not found' };
  if (ref.status !== 'pending_approval') return { ok: false, httpStatus: 409, error: `Refund already ${ref.status}` };
  // Separation of duties: approver cannot be requester unless super_admin explicitly overrides
  if (ref.requested_by.toLowerCase() === opts.approverEmail.toLowerCase() && opts.approverRole !== 'super_admin') {
    return { ok: false, httpStatus: 403, error: 'Separation of duties: requester cannot approve own refund.' };
  }

  const nextStatus = opts.approve ? 'approved' : 'rejected';
  db.prepare(
    `UPDATE roar_refund_requests
     SET status = ?, approved_by = ?, approved_at = datetime('now'), execution_note = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(nextStatus, opts.approverEmail, opts.note || '', ref.id);

  writePaymentAudit(db, {
    actorEmail: opts.approverEmail,
    actorRole: opts.approverRole,
    action: opts.approve ? 'refund_approved' : 'refund_rejected',
    entityType: 'refund',
    entityId: ref.id,
    details: { orderNumber: ref.order_number, amount: ref.amount_vnd, note: opts.note || '' },
  });
  return { ok: true, httpStatus: 200 };
}

export function cancelPaymentRecord(
  db: Database.Database,
  opts: { paymentId: string; actorEmail: string; reason?: string }
): { ok: boolean; httpStatus: number; error?: string } {
  ensurePaymentTables(db);
  const payment = db.prepare('SELECT * FROM roar_payments WHERE id = ?').get(opts.paymentId) as
    | { id: string; status: string; order_number: string }
    | undefined;
  if (!payment) return { ok: false, httpStatus: 404, error: 'Payment not found' };
  if (payment.status === 'paid' || payment.status === 'refunded') {
    return { ok: false, httpStatus: 409, error: `Cannot cancel payment with status ${payment.status}` };
  }
  db.prepare(
    `UPDATE roar_payments SET status = 'cancelled', cancelled_at = datetime('now'), failure_reason = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(opts.reason || 'Cancelled', payment.id);
  writePaymentAudit(db, {
    actorEmail: opts.actorEmail,
    action: 'payment_cancelled',
    entityType: 'payment',
    entityId: payment.id,
    details: { orderNumber: payment.order_number, reason: opts.reason || '' },
  });
  return { ok: true, httpStatus: 200 };
}

/**
 * Separates Order Value, Cash Received, Revenue Recognized, Receivable, and Refund explicitly.
 */
export function getPaymentOperatingSummary(db: Database.Database) {
  ensurePaymentTables(db);
  const orderAgg = db
    .prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN order_status NOT IN ('Cancelled') THEN total ELSE 0 END), 0) AS order_value_vnd,
        COALESCE(SUM(CASE WHEN order_status = 'Completed' THEN total ELSE 0 END), 0) AS revenue_recognized_vnd,
        COUNT(*) AS total_orders
       FROM orders`
    )
    .get() as { order_value_vnd: number; revenue_recognized_vnd: number; total_orders: number };

  const ledgerAgg = db
    .prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN direction = 'capture' THEN amount_vnd ELSE 0 END), 0) AS cash_received_vnd,
        COALESCE(SUM(CASE WHEN direction = 'refund' THEN amount_vnd ELSE 0 END), 0) AS refunded_vnd
       FROM roar_payment_ledger`
    )
    .get() as { cash_received_vnd: number; refunded_vnd: number };

  const statusCounts = db
    .prepare(`SELECT status, COUNT(*) AS cnt, COALESCE(SUM(requested_amount_vnd), 0) AS amount_vnd FROM roar_payments GROUP BY status`)
    .all() as Array<{ status: string; cnt: number; amount_vnd: number }>;

  const orderValueVnd = Number(orderAgg?.order_value_vnd || 0);
  const revenueRecognizedVnd = Number(orderAgg?.revenue_recognized_vnd || 0);
  const cashReceivedVnd = Number(ledgerAgg?.cash_received_vnd || 0);
  const refundedVnd = Number(ledgerAgg?.refunded_vnd || 0);
  const receivableVnd = Math.max(0, orderValueVnd - (cashReceivedVnd - refundedVnd));

  const recentPayments = db
    .prepare('SELECT * FROM roar_payments ORDER BY created_at DESC LIMIT 100')
    .all();
  const recentLedger = db
    .prepare('SELECT * FROM roar_payment_ledger ORDER BY created_at DESC LIMIT 100')
    .all();
  const refundRequests = db
    .prepare('SELECT * FROM roar_refund_requests ORDER BY created_at DESC LIMIT 100')
    .all();
  const disputes = db
    .prepare('SELECT * FROM roar_payment_disputes ORDER BY created_at DESC LIMIT 100')
    .all();
  const auditTrail = db
    .prepare("SELECT * FROM roar_production_audit_logs WHERE entity_type IN ('payment','refund','dispute') ORDER BY created_at DESC LIMIT 100")
    .all();

  return {
    metrics: {
      orderValueVnd,
      cashReceivedVnd,
      revenueRecognizedVnd,
      receivableVnd,
      refundedVnd,
      netCashVnd: cashReceivedVnd - refundedVnd,
      totalOrders: Number(orderAgg?.total_orders || 0),
    },
    statusCounts,
    recentPayments,
    recentLedger,
    refundRequests,
    disputes,
    auditTrail,
  };
}
