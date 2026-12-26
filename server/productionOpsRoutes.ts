/**
 * ROAR DOS 4.0 — Express Routes for Payment Operating Center, ROAR Mail Center & Production Config Center
 *
 * Security invariants (Prompt 12):
 * - Unified server auth accepts existing `roar_session` OR verified Firebase RS256 Bearer ID tokens.
 * - Admin/ERP operational routes deny by default (HTTP 401/403).
 * - Customer payment create/status/cancel enforce order ownership and scoped idempotency keys.
 * - `POST /api/email/webhook` verifies Svix signatures over exact raw request bytes (`req.rawBody`).
 * - `returnUrl`/`cancelUrl` are restricted by strict origin allowlist.
 * - Never hardcodes `securityAuditVerified` or `e2eTestsPassed` to `true`.
 * - Never returns API keys or secrets in responses.
 */

import crypto from 'node:crypto';
import type express from 'express';
import type Database from 'better-sqlite3';
import { type AuthedRequest } from './auth.ts';
import {
  authenticateServerRequest,
  checkSimpleRateLimit,
  ROAR_MAIL_DEPARTMENTS,
  resolveDepartmentFromRecipient,
  type ServerCallerIdentity,
  validateSafeRedirectUrl,
} from './firebaseAuthVerifier.ts';
import { evaluateProductionStatus } from '../src/lib/productionGates.ts';
import { ROAR_EMAIL_TEMPLATES, renderEmailTemplate } from '../src/lib/emailTemplates.ts';
import { probeSupabaseConnectivity, probeSupabaseStorage } from './supabasePostgres.ts';
import { PayOsAdapter } from './payment/paymentAdapter.ts';
import {
  approveRefundRequest,
  cancelPaymentRecord,
  createOrGetPayment,
  ensurePaymentTables,
  getPaymentOperatingSummary,
  processPayOsWebhook,
  requestRefund,
} from './payment/paymentService.ts';
import {
  dispatchOutboxRow,
  ensureEmailTables,
  getThreadMessages,
  listMailThreads,
  processResendInboundWebhook,
  queueAndMaybeSendEmail,
} from './email/emailService.ts';

const ALLOWED_MAIL_FOLDERS = new Set(['inbox', 'sent', 'draft', 'outbox', 'archive', 'spam', 'failed']);
const VALID_DEPARTMENT_KEYS = new Set<string>(ROAR_MAIL_DEPARTMENTS.map((d) => d.key));

async function resolveCaller(req: AuthedRequest): Promise<ServerCallerIdentity | null> {
  if (req.authUser) {
    return {
      source: 'roar_session',
      userId: req.authUser.userId,
      email: req.authUser.email.toLowerCase(),
      role: req.authUser.role,
      tenantId: req.authUser.tenantId || 'roar-vn',
      companyId: req.authUser.companyId || 'roar-hq',
      emailVerified: true,
    };
  }
  return authenticateServerRequest(req);
}

async function requireAdminCaller(req: AuthedRequest, res: express.Response): Promise<ServerCallerIdentity | null> {
  const caller = await resolveCaller(req);
  if (!caller) {
    res.status(401).json({ ok: false, error: 'Authentication required' });
    return null;
  }
  if (caller.role !== 'admin') {
    res.status(403).json({ ok: false, error: 'Admin role required' });
    return null;
  }
  return caller;
}

function isAuthorizedCronSecret(req: express.Request): boolean {
  const expected = String(process.env.CRON_SECRET || '').trim();
  if (!expected) return false;
  const auth = String(req.headers.authorization || '').trim();
  if (!auth.startsWith('Bearer ')) return false;
  const token = auth.slice(7).trim();
  const a = Buffer.from(token, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function registerProductionOpsRoutes(app: express.Express, db: Database.Database): void {
  ensurePaymentTables(db);
  ensureEmailTables(db);

  // ---------------------------------------------------------------------------
  // 1. PRODUCTION CONFIGURATION CENTER & 15 INDEPENDENT VERIFICATION STATES
  // ---------------------------------------------------------------------------
  app.get('/api/production/status', async (req: AuthedRequest, res) => {
    const status = evaluateProductionStatus();
    const caller = await resolveCaller(req);
    if (!caller || caller.role !== 'admin') {
      res.json({
        ok: true,
        environment: status.environment,
        commercialTransactionsAllowed: status.commercialTransactionsAllowed,
        productionReady: status.productionReady,
        productionActivationLocked: status.productionActivationLocked,
        requiredGatePassedCount: status.requiredGatePassedCount,
        requiredGateTotalCount: status.requiredGateTotalCount,
      });
      return;
    }
    res.json({ ok: true, ...status });
  });

  app.post('/api/production/probe', async (req: AuthedRequest, res) => {
    const admin = await requireAdminCaller(req, res);
    if (!admin) return;
    const [dbProbe, storageProbe] = await Promise.all([
      probeSupabaseConnectivity(),
      probeSupabaseStorage(),
    ]);
    const payos = new PayOsAdapter();
    const status = evaluateProductionStatus({
      pgConnected: Boolean(dbProbe.readiness?.pgConnected),
      pgSchemaMigrated: Boolean(dbProbe.readiness?.schemaMigrated),
      dbTransactionVerified: Boolean(dbProbe.readiness?.transactionVerified),
      storageVerified: storageProbe.verified,
    });
    res.json({
      ok: true,
      probes: {
        database: dbProbe,
        storage: storageProbe,
        payosConfigured: payos.isConfigured(),
        resendConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
      },
      status,
    });
  });

  // ---------------------------------------------------------------------------
  // 2. PAYMENT OPERATING CENTER & PAYOS ENDPOINTS
  // ---------------------------------------------------------------------------
  app.get('/api/payment/status', async (req: AuthedRequest, res) => {
    const orderNumber = String(req.query.orderNumber || '').trim();
    const orderCodeRaw = req.query.orderCode ? Number(req.query.orderCode) : 0;
    const payos = new PayOsAdapter();
    if (!orderNumber && !orderCodeRaw) {
      res.json({
        ok: true,
        provider: 'payos',
        configured: payos.isConfigured(),
        paymentEnabled: process.env.PAYMENT_ENABLED === 'true',
        commercialEnabled: process.env.COMMERCIAL_TRANSACTIONS_ENABLED === 'true',
      });
      return;
    }

    const caller = await resolveCaller(req);
    if (!caller) {
      res.status(401).json({ ok: false, error: 'Authentication required to inspect order payments' });
      return;
    }

    const row = (
      orderNumber
        ? db
            .prepare(
              'SELECT id, order_number, order_code, customer_email, provider, status, currency, order_value_vnd, requested_amount_vnd, paid_amount_vnd, refunded_amount_vnd, expires_at, paid_at FROM roar_payments WHERE order_number = ? ORDER BY created_at DESC LIMIT 1'
            )
            .get(orderNumber)
        : db
            .prepare(
              'SELECT id, order_number, order_code, customer_email, provider, status, currency, order_value_vnd, requested_amount_vnd, paid_amount_vnd, refunded_amount_vnd, expires_at, paid_at FROM roar_payments WHERE order_code = ?'
            )
            .get(orderCodeRaw)
    ) as ({ customer_email?: string } & Record<string, unknown>) | undefined;

    if (!row) {
      res.status(404).json({ ok: false, error: 'Payment not found' });
      return;
    }
    if (caller.role !== 'admin' && String(row.customer_email || '').toLowerCase() !== caller.email) {
      res.status(403).json({ ok: false, error: 'Forbidden: payment belongs to another customer' });
      return;
    }
    res.json({ ok: true, payment: row });
  });

  app.post('/api/payment/create', async (req: AuthedRequest, res) => {
    const caller = await resolveCaller(req);
    if (!caller) {
      res.status(401).json({ ok: false, error: 'Authentication required to create a payment' });
      return;
    }

    const rl = checkSimpleRateLimit(`pay-create:${caller.email}`, 20, 60_000);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      res.status(429).json({ ok: false, error: 'Too many payment requests. Please retry shortly.' });
      return;
    }

    const body = (req.body || {}) as {
      orderNumber?: string;
      provider?: 'payos' | 'cod' | 'manual_bank_transfer' | 'b2b_credit' | 'vnpay' | 'momo';
      idempotencyKey?: string;
      partialAmountVnd?: number;
      returnUrl?: string;
      cancelUrl?: string;
    };
    const orderNumber = String(body.orderNumber || '').trim();
    const rawIdemp = String(body.idempotencyKey || '').trim();
    if (!orderNumber || !body.provider || !rawIdemp) {
      res.status(400).json({ ok: false, error: 'orderNumber, provider, and idempotencyKey are required' });
      return;
    }

    const orderRow = db
      .prepare('SELECT customer_email FROM orders WHERE order_number = ? LIMIT 1')
      .get(orderNumber) as { customer_email?: string } | undefined;
    if (!orderRow) {
      res.status(404).json({ ok: false, error: 'Order not found' });
      return;
    }
    if (caller.role !== 'admin' && String(orderRow.customer_email || '').toLowerCase() !== caller.email) {
      res.status(403).json({ ok: false, error: 'Forbidden: order belongs to another customer' });
      return;
    }

    const payloadDigest = crypto
      .createHash('sha256')
      .update(`${caller.tenantId}:${caller.email}:${orderNumber}:${body.provider}:${body.partialAmountVnd ?? 'full'}:${rawIdemp}`)
      .digest('hex')
      .slice(0, 40);

    const safeReturnUrl = validateSafeRedirectUrl(
      body.returnUrl,
      process.env.PAYOS_RETURN_URL || 'https://roarcoffee.vn/order-lookup'
    );
    const safeCancelUrl = validateSafeRedirectUrl(
      body.cancelUrl,
      process.env.PAYOS_CANCEL_URL || 'https://roarcoffee.vn/order-lookup'
    );

    const result = await createOrGetPayment(db, {
      orderNumber,
      provider: body.provider,
      idempotencyKey: `sc-${payloadDigest}`,
      partialAmountVnd: body.partialAmountVnd,
      actorEmail: caller.email,
      returnUrl: safeReturnUrl,
      cancelUrl: safeCancelUrl,
    });
    res.status(result.httpStatus).json(result);
  });

  app.post('/api/payment/webhook', (req, res) => {
    try {
      const payload = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const result = processPayOsWebhook(db, payload);
      res.status(result.httpStatus).json(result);
    } catch (err) {
      console.error('[ROAR Payment Webhook Error]', err instanceof Error ? err.message : err);
      res.status(503).json({ ok: false, status: 'retryable_error', error: 'Temporary persistence failure; please retry' });
    }
  });

  app.post('/api/payment/cancel', async (req: AuthedRequest, res) => {
    const caller = await resolveCaller(req);
    if (!caller) {
      res.status(401).json({ ok: false, error: 'Authentication required' });
      return;
    }
    const body = (req.body || {}) as { paymentId?: string; reason?: string };
    if (!body.paymentId) {
      res.status(400).json({ ok: false, error: 'paymentId is required' });
      return;
    }
    const payRow = db
      .prepare('SELECT customer_email FROM roar_payments WHERE id = ? LIMIT 1')
      .get(body.paymentId) as { customer_email?: string } | undefined;
    if (!payRow) {
      res.status(404).json({ ok: false, error: 'Payment not found' });
      return;
    }
    if (caller.role !== 'admin' && String(payRow.customer_email || '').toLowerCase() !== caller.email) {
      res.status(403).json({ ok: false, error: 'Forbidden: cannot cancel another customer payment' });
      return;
    }
    const result = cancelPaymentRecord(db, {
      paymentId: body.paymentId,
      actorEmail: caller.email,
      reason: body.reason,
    });
    res.status(result.httpStatus).json(result);
  });

  app.get('/api/erp/payments/dashboard', async (req: AuthedRequest, res) => {
    const admin = await requireAdminCaller(req, res);
    if (!admin) return;
    res.json({ ok: true, ...getPaymentOperatingSummary(db) });
  });

  app.post('/api/erp/payments/refunds', async (req: AuthedRequest, res) => {
    const admin = await requireAdminCaller(req, res);
    if (!admin) return;
    const body = (req.body || {}) as { paymentId?: string; amountVnd?: number; reason?: string };
    if (!body.paymentId || !body.amountVnd || !body.reason) {
      res.status(400).json({ ok: false, error: 'paymentId, amountVnd, and reason are required' });
      return;
    }
    const result = requestRefund(db, {
      paymentId: body.paymentId,
      amountVnd: Number(body.amountVnd),
      reason: String(body.reason),
      requestedBy: admin.email,
    });
    res.status(result.httpStatus).json(result);
  });

  app.post('/api/erp/payments/refunds/:id/decision', async (req: AuthedRequest, res) => {
    const admin = await requireAdminCaller(req, res);
    if (!admin) return;
    const body = (req.body || {}) as { approve?: boolean; note?: string };
    const dbRoleRow = admin.userId
      ? (db.prepare('SELECT admin_role FROM users WHERE id = ?').get(admin.userId) as { admin_role?: string } | undefined)
      : undefined;
    const approverRole = String(dbRoleRow?.admin_role || 'admin');
    const result = approveRefundRequest(db, {
      refundId: String(req.params.id),
      approverEmail: admin.email,
      approverRole,
      approve: Boolean(body.approve),
      note: body.note,
    });
    res.status(result.httpStatus).json(result);
  });

  // ---------------------------------------------------------------------------
  // 3. ROAR MAIL CENTER & EXACT RAW-BODY RESEND INBOUND WEBHOOK
  // ---------------------------------------------------------------------------
  app.post('/api/email/webhook', async (req, res) => {
    const rawBody = (req as unknown as { rawBody?: string }).rawBody;
    if (typeof rawBody !== 'string' || rawBody.length === 0) {
      res.status(400).json({
        ok: false,
        status: 'rejected',
        error: 'Exact raw request body bytes missing; refusing to verify re-serialized JSON.',
      });
      return;
    }
    try {
      const result = await processResendInboundWebhook(db, {
        rawBody,
        svixId: String(req.headers['svix-id'] || ''),
        svixTimestamp: String(req.headers['svix-timestamp'] || ''),
        svixSignature: String(req.headers['svix-signature'] || ''),
      });
      res.status(result.httpStatus).json(result);
    } catch (err) {
      console.error('[ROAR Email Webhook Error]', err instanceof Error ? err.message : err);
      res.status(503).json({ ok: false, status: 'retryable_error', error: 'Temporary email webhook persistence error' });
    }
  });

  app.get('/api/email/messages', async (req: AuthedRequest, res) => {
    const admin = await requireAdminCaller(req, res);
    if (!admin) return;
    const list = listMailThreads(db, {
      folder: typeof req.query.folder === 'string' ? req.query.folder : undefined,
      department: typeof req.query.department === 'string' ? req.query.department : undefined,
      assignedTo: typeof req.query.assignedTo === 'string' ? req.query.assignedTo : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
    });
    res.json({
      ok: true,
      emailEnabled: process.env.EMAIL_ENABLED === 'true',
      inboundEnabled: process.env.EMAIL_INBOUND_ENABLED === 'true',
      departments: ROAR_MAIL_DEPARTMENTS,
      ...list,
    });
  });

  app.get('/api/email/threads/:threadId', async (req: AuthedRequest, res) => {
    const admin = await requireAdminCaller(req, res);
    if (!admin) return;
    const detail = getThreadMessages(db, String(req.params.threadId));
    if (!detail) {
      res.status(404).json({ ok: false, error: 'Thread not found' });
      return;
    }
    res.json({ ok: true, ...detail });
  });

  app.post('/api/email/threads/:threadId/move', async (req: AuthedRequest, res) => {
    const admin = await requireAdminCaller(req, res);
    if (!admin) return;
    const folder = String((req.body as { folder?: string } | undefined)?.folder || '').trim();
    if (!ALLOWED_MAIL_FOLDERS.has(folder)) {
      res.status(400).json({ ok: false, error: 'Invalid target folder' });
      return;
    }
    const threadId = String(req.params.threadId);
    const info = db
      .prepare(`UPDATE roar_email_threads SET folder = ? WHERE id = ?`)
      .run(folder, threadId);
    if (info.changes === 0) {
      res.status(404).json({ ok: false, error: 'Thread not found' });
      return;
    }
    res.json({ ok: true, threadId, folder });
  });

  app.post('/api/email/threads/:threadId/reply', async (req: AuthedRequest, res) => {
    const admin = await requireAdminCaller(req, res);
    if (!admin) return;
    const threadId = String(req.params.threadId);
    const detail = getThreadMessages(db, threadId);
    if (!detail) {
      res.status(404).json({ ok: false, error: 'Thread not found' });
      return;
    }
    const lastMsg = detail.messages[detail.messages.length - 1];
    const body = (req.body || {}) as {
      to?: string[];
      subject?: string;
      text?: string;
      html?: string;
      department?: string;
      forward?: boolean;
    };
    const defaultRecipient = lastMsg
      ? String(lastMsg.direction === 'inbound' ? lastMsg.from_address : JSON.parse(String(lastMsg.to_addresses_json || '[]'))[0] || '')
      : '';
    const toList = Array.isArray(body.to) && body.to.length > 0 ? body.to : defaultRecipient ? [defaultRecipient] : [];
    const threadSubject = String((detail.thread as { subject?: string }).subject || '');
    const prefix = body.forward ? 'Fwd: ' : 'Re: ';
    const subject = body.subject?.trim() || (threadSubject.startsWith(prefix.trim()) ? threadSubject : `${prefix}${threadSubject}`);
    const dept =
      body.department && VALID_DEPARTMENT_KEYS.has(body.department)
        ? body.department
        : String((detail.thread as { department?: string }).department || resolveDepartmentFromRecipient(toList));

    const result = await queueAndMaybeSendEmail(db, {
      to: toList,
      subject,
      text: body.text,
      html: body.html,
      department: dept,
      assignedTo: admin.email,
      threadId: body.forward ? undefined : threadId,
      inReplyTo: body.forward ? undefined : String(lastMsg?.rfc_message_id || ''),
    });
    res.status(result.ok ? 200 : 400).json(result);
  });

  app.get('/api/email/templates', async (req: AuthedRequest, res) => {
    const admin = await requireAdminCaller(req, res);
    if (!admin) return;
    const lang = req.query.lang === 'en' ? 'en' : 'vi';
    res.json({
      ok: true,
      templates: ROAR_EMAIL_TEMPLATES.map((t) => ({
        ...t,
        preview: renderEmailTemplate({
          code: t.code,
          language: lang,
          marketingConsent: true,
          variables: {
            customerName: 'Minh Nghĩa',
            memberCode: 'ROAR-001',
            orderNumber: 'RC-2026-DEMO',
            amount: '390.000 ₫',
            paymentMethod: 'VietQR / payOS',
            companyName: 'ROAR Partner',
          },
        }),
      })),
    });
  });

  app.post('/api/email/send', async (req: AuthedRequest, res) => {
    const admin = await requireAdminCaller(req, res);
    if (!admin) return;
    const body = (req.body || {}) as {
      to?: string[];
      subject?: string;
      html?: string;
      text?: string;
      templateCode?: string;
      templateVars?: Record<string, string | number | undefined>;
      language?: 'vi' | 'en';
      marketingConsent?: boolean;
      department?: string;
      linkedEntityType?: string;
      linkedEntityId?: string;
      threadId?: string;
      inReplyTo?: string;
      dedupeKey?: string;
      saveAsDraft?: boolean;
      scheduledAtIso?: string;
    };
    const toList = Array.isArray(body.to) ? body.to : [];
    const department =
      body.department && VALID_DEPARTMENT_KEYS.has(body.department)
        ? body.department
        : resolveDepartmentFromRecipient(toList);

    const isFutureScheduled = Boolean(body.scheduledAtIso && new Date(body.scheduledAtIso).getTime() > Date.now() + 30_000);
    const shouldDispatchNow = !body.saveAsDraft && !isFutureScheduled;

    const result = await queueAndMaybeSendEmail(db, {
      to: toList,
      subject: body.subject,
      html: body.html,
      text: body.text,
      templateCode: body.templateCode,
      templateVars: body.templateVars,
      language: body.language,
      marketingConsent: body.marketingConsent,
      department,
      assignedTo: admin.email,
      linkedEntityType: body.linkedEntityType,
      linkedEntityId: body.linkedEntityId,
      threadId: body.threadId,
      inReplyTo: body.inReplyTo,
      dedupeKey: body.dedupeKey,
      scheduledAtIso: body.scheduledAtIso,
      dispatchNow: shouldDispatchNow,
    });

    if (result.ok && body.saveAsDraft && result.threadId && result.messageId) {
      db.prepare(`UPDATE roar_email_threads SET folder = 'draft' WHERE id = ?`).run(result.threadId);
      db.prepare(`UPDATE roar_email_messages SET delivery_status = 'draft' WHERE id = ?`).run(result.messageId);
      db.prepare(`UPDATE roar_email_outbox SET status = 'cancelled' WHERE message_id = ?`).run(result.messageId);
    } else if (result.ok && isFutureScheduled && result.messageId) {
      db.prepare(`UPDATE roar_email_messages SET delivery_status = 'scheduled' WHERE id = ?`).run(result.messageId);
    }

    res.status(result.ok ? 200 : 400).json(result);
  });

  const handleExpressEmailDrain = async (req: AuthedRequest, res: express.Response) => {
    if (req.method !== 'GET' && req.method !== 'POST') {
      res.status(405).json({ ok: false, error: 'Method not allowed' });
      return;
    }
    const cronOk = isAuthorizedCronSecret(req);
    if (!cronOk) {
      const admin = await requireAdminCaller(req, res);
      if (!admin) return;
    }

    if (process.env.EMAIL_ENABLED !== 'true' || !process.env.RESEND_API_KEY?.trim()) {
      res.status(200).json({
        ok: true,
        drained: 0,
        sent: 0,
        failed: 0,
        skipped: true,
        reason: 'EMAIL_ENABLED is false or RESEND_API_KEY is missing.',
      });
      return;
    }

    const dueRows = db
      .prepare(
        `SELECT id FROM roar_email_outbox
         WHERE status IN ('pending', 'failed')
           AND attempt_count < max_attempts
           AND scheduled_at <= datetime('now')
           AND (next_retry_at IS NULL OR next_retry_at <= datetime('now'))
         ORDER BY scheduled_at ASC
         LIMIT 20`
      )
      .all() as Array<{ id: string }>;

    let sent = 0;
    let failed = 0;
    for (const row of dueRows) {
      const outcome = await dispatchOutboxRow(db, row.id);
      if (outcome.status === 'sent') sent += 1;
      else if (outcome.status === 'failed') failed += 1;
    }
    res.json({ ok: true, drained: dueRows.length, sent, failed });
  };
  app.get('/api/email/drain', handleExpressEmailDrain);
  app.post('/api/email/drain', handleExpressEmailDrain);

  app.post('/api/payment/reconcile', async (req: AuthedRequest, res) => {
    const caller = await resolveCaller(req);
    if (!caller) {
      res.status(401).json({ ok: false, error: 'Authentication required' });
      return;
    }
    if (caller.role !== 'admin') {
      res.status(403).json({ ok: false, error: 'Admin access required to reconcile payments' });
      return;
    }
    res.status(503).json({
      ok: false,
      error: 'Live payOS reconciliation requires Supabase PostgreSQL (SUPABASE_DB_URL) and payOS credentials. Use /api/production/status to inspect readiness.',
      errorCode: 'postgresql_required',
    });
  });

  app.post('/api/checkout', async (req: AuthedRequest, res) => {
    const caller = await resolveCaller(req);
    if (!caller) {
      res.status(401).json({ ok: false, error: 'Authentication required to checkout' });
      return;
    }
    res.status(503).json({
      ok: false,
      error: 'Unified production checkout requires Supabase PostgreSQL and verified production acceptance gates. Use /api/production/status to inspect readiness.',
      errorCode: 'commercial_gate_locked',
    });
  });

  app.post('/api/email/reply', async (req: AuthedRequest, res) => {
    const caller = await resolveCaller(req);
    if (!caller) {
      res.status(401).json({ ok: false, error: 'Authentication required' });
      return;
    }
    if (caller.role !== 'admin') {
      res.status(403).json({ ok: false, error: 'Admin access required to reply to email threads' });
      return;
    }
    res.status(503).json({
      ok: false,
      error: 'Durable email reply routing requires Supabase PostgreSQL (SUPABASE_DB_URL) and Resend credentials. Use /api/email/send for local SQLite dev testing.',
      errorCode: 'postgresql_required',
    });
  });
}
