/**
 * ROAR DOS 4.0 — Consolidated Serverless Production Runtime (Vercel Function 12/12)
 *
 * Routes consolidated via `vercel.json` rewrites (keeps `api/` strictly <= 12 Hobby limit):
 *   - POST /api/payment/create     (authenticated customer/admin, order ownership, PG + payOS, gate-protected)
 *   - POST /api/payment/webhook    (HMAC-SHA256 verified, atomic PG commit BEFORE HTTP 200, recovery-safe)
 *   - GET  /api/payment/status     (authenticated ownership check; never marks Paid from returnUrl)
 *   - POST /api/payment/cancel     (authenticated ownership/admin check, cancels active link)
 *   - GET  /api/payment/dashboard  (admin-authenticated ERP Payment Center dashboard)
 *   - POST /api/email/webhook      (EXACT raw bytes Svix check, Resend API fetch, private Storage upload, atomic PG commit)
 *   - POST /api/email/send         (admin-authenticated, PG durable outbox, EM001-EM020 + consent check)
 *   - GET  /api/email/messages     (admin-authenticated, department/folder/search filters)
 *   - POST /api/email/drain        (CRON_SECRET or admin-authenticated durable outbox worker)
 *   - GET  /api/production/status  (public summary flags; full masked report for authenticated admin only)
 *   - POST /api/production/probe   (admin-authenticated real PG + Storage + payOS diagnostic probe)
 */

import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { evaluateProductionStatus, readProductionFeatureFlags } from '../src/lib/productionGates.ts';
import { ROAR_EMAIL_TEMPLATES, renderEmailTemplate, type EmailLanguage } from '../src/lib/emailTemplates.ts';
import { PayOsAdapter, signPayOsPayload } from '../server/payment/paymentAdapter.ts';
import { verifySvixWebhookSignature } from '../server/email/emailService.ts';
import { detectAutoReplyLoop, sanitizeEmailHtml, validateEmailAttachment } from '../server/email/emailSanitizer.ts';
import {
  getPgExecutor,
  isSupabasePostgresConfigured,
  probeSupabaseStorage,
  uploadToSupabaseStorage,
  verifyPostgresReadiness,
} from '../server/supabasePostgres.ts';
import { createPgRepositories } from '../server/repositories/pgRepositories.ts';
import {
  authenticateServerRequest,
  canAccessDepartment,
  isResourceOwner,
  resolveAllowedDepartments,
  resolveDepartmentFromRecipient,
  validateSafeRedirectUrl,
} from '../server/firebaseAuthVerifier.ts';

const ALLOWED_PAYMENT_PROVIDERS = new Set(['payos', 'cod', 'manual_bank_transfer', 'b2b_credit']);
const SUPPORTED_CURRENCIES = new Set(['VND']);

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

/**
 * Reads exact raw UTF-8 bytes from the incoming HTTP stream.
 * NEVER reconstructs payloads with `JSON.stringify(req.body)` for webhook signature verification.
 */
async function readExactRawBody(req: IncomingMessage, maxBytes = 512 * 1024): Promise<string> {
  const preRaw = (req as unknown as { rawBody?: string | Buffer }).rawBody;
  if (typeof preRaw === 'string') return preRaw;
  if (Buffer.isBuffer(preRaw)) return preRaw.toString('utf8');

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > maxBytes) {
        reject(new Error('Payload too large'));
        return;
      }
      chunks.push(buf);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function getHeader(req: IncomingMessage, name: string): string {
  const v = req.headers[name.toLowerCase()];
  return String(Array.isArray(v) ? v[0] : v || '').trim();
}

function getClientIp(req: IncomingMessage): string {
  const xff = getHeader(req, 'x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

function timingSafeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (!bufA.length || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function scopeIdempotencyKey(opts: {
  tenantId: string;
  actorEmail: string;
  orderNumber: string;
  provider: string;
  clientKey: string;
  partialAmountVnd?: number;
}): string {
  const payload = `${opts.tenantId}|${opts.actorEmail.toLowerCase()}|${opts.orderNumber}|${opts.provider}|${opts.partialAmountVnd ?? 'full'}|${opts.clientKey.trim()}`;
  return crypto.createHash('sha256').update(payload, 'utf8').digest('hex');
}

function generateOrderCode(): number {
  const ts = Math.floor(Date.now() / 1000);
  const rand = crypto.randomInt(100, 999);
  return Number(`${ts}${rand}`);
}

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const parsedUrl = new URL(req.url || '/api/production', 'https://roarcoffee.vn');
  const domain = parsedUrl.searchParams.get('domain') || '';
  const action = parsedUrl.searchParams.get('action') || '';
  const path = parsedUrl.pathname;
  const ip = getClientIp(req);

  const isRoute = (d: string, a: string, fallbackPath: string) =>
    (domain === d && action === a) || path === fallbackPath;

  // ---------------------------------------------------------------------------
  // 1. PRODUCTION STATUS (Public summary; full masked report for Admin only)
  // ---------------------------------------------------------------------------
  if (isRoute('production', 'status', '/api/production/status')) {
    if (req.method !== 'GET') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    const caller = await authenticateServerRequest(req);
    const pgConfigured = isSupabasePostgresConfigured();
    const readiness = pgConfigured ? await verifyPostgresReadiness() : null;
    const status = evaluateProductionStatus({
      pgConnected: readiness?.pgConnected ?? false,
      pgSchemaMigrated: readiness?.schemaMigrated ?? false,
      dbTransactionVerified: readiness?.transactionVerified ?? false,
      // Security & owner sign-off are NEVER hardcoded true
    });
    if (!caller || caller.role !== 'admin') {
      return sendJson(res, 200, {
        ok: true,
        environment: status.environment,
        commercialTransactionsAllowed: status.commercialTransactionsAllowed,
        productionReady: status.productionReady,
        productionActivationLocked: status.productionActivationLocked,
        requiredGatePassedCount: status.requiredGatePassedCount,
        requiredGateTotalCount: status.requiredGateTotalCount,
      });
    }
    return sendJson(res, 200, { ok: true, ...status });
  }

  // ---------------------------------------------------------------------------
  // 2. SAFE CONNECTIVITY PROBE (Admin Only — Real PG + Storage Checks)
  // ---------------------------------------------------------------------------
  if (isRoute('production', 'probe', '/api/production/probe')) {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    const caller = await authenticateServerRequest(req);
    if (!caller) return sendJson(res, 401, { ok: false, error: 'Authentication required' });
    if (caller.role !== 'admin') return sendJson(res, 403, { ok: false, error: 'Admin role required' });

    const [dbReadiness, storageProbe] = await Promise.all([
      verifyPostgresReadiness(),
      probeSupabaseStorage(),
    ]);
    const payos = new PayOsAdapter();
    const status = evaluateProductionStatus({
      pgConnected: dbReadiness.pgConnected,
      pgSchemaMigrated: dbReadiness.schemaMigrated,
      dbTransactionVerified: dbReadiness.transactionVerified,
      storageVerified: storageProbe.verified,
    });
    return sendJson(res, 200, {
      ok: true,
      probes: {
        postgres: dbReadiness,
        storage: storageProbe,
        payosConfigured: payos.isConfigured(),
        resendConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
      },
      status,
    });
  }

  // ---------------------------------------------------------------------------
  // 3. PAYMENT: STATUS (Authenticated ownership check)
  // ---------------------------------------------------------------------------
  if (isRoute('payment', 'status', '/api/payment/status')) {
    if (req.method !== 'GET') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    const orderNumber = parsedUrl.searchParams.get('orderNumber') || '';
    const orderCodeRaw = parsedUrl.searchParams.get('orderCode');
    const payos = new PayOsAdapter();

    if (!orderNumber && !orderCodeRaw) {
      const flags = readProductionFeatureFlags();
      return sendJson(res, 200, {
        ok: true,
        provider: 'payos',
        configured: payos.isConfigured(),
        paymentEnabled: flags.PAYMENT_ENABLED,
        commercialEnabled: flags.COMMERCIAL_TRANSACTIONS_ENABLED,
      });
    }

    const caller = await authenticateServerRequest(req);
    if (!caller) return sendJson(res, 401, { ok: false, error: 'Authentication required to inspect payment status' });

    const executor = getPgExecutor();
    if (!executor) {
      return sendJson(res, 503, {
        ok: false,
        errorCode: 'db_not_configured',
        error: 'PostgreSQL database is required for durable payment status lookup.',
      });
    }
    const repos = createPgRepositories(executor);
    const scope = { tenantId: caller.tenantId, companyId: caller.companyId };
    const payment = orderNumber
      ? await repos.payments.getByOrderNumber(orderNumber, scope)
      : await repos.payments.getByOrderCode(Number(orderCodeRaw), scope);

    if (!payment) return sendJson(res, 404, { ok: false, error: 'Payment not found' });
    if (!isResourceOwner(caller, payment)) {
      return sendJson(res, 403, { ok: false, error: 'Forbidden: payment belongs to another customer or tenant' });
    }

    return sendJson(res, 200, {
      ok: true,
      payment: {
        id: payment.id,
        orderNumber: payment.order_number,
        orderCode: Number(payment.order_code),
        provider: payment.provider,
        status: payment.status,
        currency: payment.currency,
        orderValueVnd: Number(payment.order_value_vnd),
        requestedAmountVnd: Number(payment.requested_amount_vnd),
        paidAmountVnd: Number(payment.paid_amount_vnd),
        refundedAmountVnd: Number(payment.refunded_amount_vnd),
        checkoutUrl: payment.checkout_url,
        qrCode: payment.qr_code,
        expiresAt: payment.expires_at,
        paidAt: payment.paid_at,
      },
    });
  }

  // ---------------------------------------------------------------------------
  // 4. PAYMENT: CREATE (Full Gates + Distributed Rate Limit + Durable Payment Intent)
  // ---------------------------------------------------------------------------
  if (isRoute('payment', 'create', '/api/payment/create')) {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });

    const caller = await authenticateServerRequest(req);
    if (!caller) return sendJson(res, 401, { ok: false, error: 'Authentication required' });

    const executor = getPgExecutor();
    if (!executor) {
      return sendJson(res, 503, {
        ok: false,
        errorCode: 'db_persistence_required',
        error: 'SUPABASE_DB_URL is required before creating production payments.',
      });
    }

    const repos = createPgRepositories(executor);
    const rl = await repos.rateLimit.check(`pay-create:${caller.tenantId}:${ip}:${caller.email}`, 20, 60).catch(() => ({
      allowed: false,
      retryAfterSec: 15,
    }));
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      return sendJson(res, 429, { ok: false, error: 'Rate limit exceeded or limiter unavailable' });
    }

    let body: {
      orderNumber?: string;
      provider?: string;
      idempotencyKey?: string;
      partialAmountVnd?: number;
      returnUrl?: string;
      cancelUrl?: string;
    };
    try {
      body = JSON.parse((await readExactRawBody(req, 64 * 1024)) || '{}');
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON payload' });
    }

    const orderNumber = String(body.orderNumber || '').trim();
    const provider = String(body.provider || 'payos').trim().toLowerCase();
    const clientKey = String(body.idempotencyKey || '').trim();
    if (!orderNumber || !clientKey) {
      return sendJson(res, 400, { ok: false, error: 'orderNumber and idempotencyKey are required' });
    }
    if (provider === 'vnpay' || provider === 'momo') {
      return sendJson(res, 501, { ok: false, errorCode: 'unsupported_provider', error: `${provider.toUpperCase()} is not supported.` });
    }
    if (!ALLOWED_PAYMENT_PROVIDERS.has(provider)) {
      return sendJson(res, 400, { ok: false, errorCode: 'invalid_provider', error: 'Unsupported payment provider name.' });
    }

    // FULL server-side production gate evaluation (Prompt 13 Sec 02)
    const readiness = await verifyPostgresReadiness();
    const gateReport = evaluateProductionStatus({
      pgConnected: readiness.pgConnected,
      pgSchemaMigrated: readiness.schemaMigrated,
      dbTransactionVerified: readiness.transactionVerified,
    });
    const dbReady = readiness.pgConnected && readiness.schemaMigrated && readiness.transactionVerified;

    if (provider === 'payos' && !gateReport.realPaymentAllowed) {
      return sendJson(res, 403, {
        ok: false,
        errorCode: 'commercial_gate_locked',
        error: 'Real payOS payments are locked until all mandatory production acceptance gates and owner approval are satisfied.',
        blockingReasons: gateReport.blockingReasons,
      });
    }
    if (provider !== 'payos' && (!gateReport.featureFlags.COMMERCIAL_TRANSACTIONS_ENABLED || !dbReady)) {
      return sendJson(res, 403, {
        ok: false,
        errorCode: 'commercial_gate_locked',
        error: `${provider} commercial checkout requires verified PostgreSQL persistence and COMMERCIAL_TRANSACTIONS_ENABLED=true.`,
      });
    }

    const scope = { tenantId: caller.tenantId, companyId: caller.companyId };
    const order = await repos.orders.getByNumber(orderNumber, scope);
    if (!order) return sendJson(res, 404, { ok: false, error: 'Order not found' });

    if (!SUPPORTED_CURRENCIES.has(String(order.currency || 'VND').toUpperCase())) {
      return sendJson(res, 400, { ok: false, errorCode: 'unsupported_currency', error: 'Only VND is supported for commercial payments.' });
    }
    if (!isResourceOwner(caller, order)) {
      return sendJson(res, 403, { ok: false, error: 'Forbidden: order belongs to another customer or tenant' });
    }
    if (order.order_status === 'Cancelled' || order.order_status === 'Returned') {
      return sendJson(res, 409, { ok: false, errorCode: 'order_cancelled', error: `Order is ${order.order_status}` });
    }
    if (order.payment_status === 'paid' || order.payment_status === 'overpaid') {
      return sendJson(res, 409, { ok: false, errorCode: 'already_paid', error: 'Order is already paid' });
    }

    const scopedKey = scopeIdempotencyKey({
      tenantId: scope.tenantId,
      actorEmail: caller.email,
      orderNumber,
      provider,
      clientKey,
      partialAmountVnd: body.partialAmountVnd,
    });

    const netPaid = await repos.payments.getNetPaidForOrder(orderNumber, scope);
    const remainingVnd = Math.max(0, Math.round(Number(order.total)) - Math.round(netPaid));
    if (remainingVnd <= 0) {
      return sendJson(res, 409, { ok: false, errorCode: 'nothing_due', error: 'Zero balance remaining' });
    }

    let requestedAmount = remainingVnd;
    let isPartial = false;
    if (typeof body.partialAmountVnd === 'number') {
      const p = Math.round(body.partialAmountVnd);
      if (!Number.isFinite(p) || p <= 0 || p > remainingVnd) {
        return sendJson(res, 400, { ok: false, errorCode: 'invalid_amount', error: `Amount must be between 1 and ${remainingVnd} VND.` });
      }
      if (p < remainingVnd) {
        requestedAmount = p;
        isPartial = true;
      }
    }

    const orderCode = generateOrderCode();
    const paymentId = `PAY-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;

    // STEP A: Durably reserve payment intent BEFORE external payOS call (prevents race conditions!)
    let reserved;
    try {
      reserved = await repos.payments.reservePaymentIntentAtomic({
        id: paymentId,
        orderNumber,
        orderCode,
        scope,
        customerId: order.customer_id,
        firebaseUid: order.firebase_uid || caller.firebaseUid || '',
        customerEmail: order.customer_email,
        provider: provider as 'payos' | 'cod' | 'manual_bank_transfer' | 'b2b_credit',
        idempotencyKey: scopedKey,
        currency: order.currency || 'VND',
        orderValueVnd: Math.round(Number(order.total)),
        requestedAmountVnd: requestedAmount,
        isPartial,
        actorEmail: caller.email,
      });
    } catch (err) {
      return sendJson(res, 409, {
        ok: false,
        errorCode: 'active_payment_exists',
        error: err instanceof Error ? err.message : 'Concurrent payment reservation conflict.',
      });
    }

    if (reserved.status === 'replay') {
      return sendJson(res, 200, { ok: true, idempotentReplay: true, payment: reserved.payment });
    }
    if (reserved.status === 'active_exists') {
      return sendJson(res, 409, {
        ok: false,
        errorCode: 'active_payment_exists',
        error: 'An active payment intent already exists for this order.',
        existingPaymentId: reserved.payment.id,
        checkoutUrl: reserved.payment.checkout_url,
      });
    }

    if (provider !== 'payos') {
      return sendJson(res, 201, { ok: true, payment: reserved.payment });
    }

    // STEP B: Call payOS AFTER durable intent reservation
    const payos = new PayOsAdapter();
    if (!payos.isConfigured()) {
      await repos.payments.markPaymentIntentFailedOrUnknown({
        paymentId,
        scope,
        nextStatus: 'failed',
        reason: 'payOS credentials missing',
      });
      return sendJson(res, 503, { ok: false, errorCode: 'payos_not_configured', error: 'payOS credentials missing.' });
    }
    const safeReturn = validateSafeRedirectUrl(
      body.returnUrl,
      `https://roarcoffee.vn/order-lookup?order=${encodeURIComponent(orderNumber)}&state=returned`
    );
    const safeCancel = validateSafeRedirectUrl(
      body.cancelUrl,
      `https://roarcoffee.vn/order-lookup?order=${encodeURIComponent(orderNumber)}&state=cancelled`
    );
    const link = await payos.createPaymentLink({
      orderCode,
      amountVnd: requestedAmount,
      description: `ROAR ${orderNumber}`.slice(0, 25),
      returnUrl: safeReturn,
      cancelUrl: safeCancel,
      buyerName: order.customer_name,
      buyerEmail: order.customer_email,
      buyerPhone: order.customer_phone,
    });
    if (!link.ok) {
      const isAmbiguousNetwork = link.errorCode === 'payos_network_error';
      await repos.payments.markPaymentIntentFailedOrUnknown({
        paymentId,
        scope,
        nextStatus: isAmbiguousNetwork ? 'provider_unknown' : 'failed',
        reason: link.error || 'payOS link creation error',
      });
      return sendJson(res, isAmbiguousNetwork ? 504 : 502, {
        ok: false,
        errorCode: link.errorCode || 'payos_error',
        error: link.error,
        paymentId,
        recoverable: isAmbiguousNetwork,
      });
    }

    // STEP C: Finalize intent without reverting if webhook arrived early
    try {
      const finalized = await repos.payments.finalizePaymentIntent({
        paymentId,
        scope,
        paymentLinkId: link.paymentLinkId ?? null,
        checkoutUrl: link.checkoutUrl || '',
        qrCode: link.qrCode || '',
        expiresAtIso: link.expiresAtIso ?? null,
      });
      return sendJson(res, 201, { ok: true, payment: finalized || reserved.payment });
    } catch {
      return sendJson(res, 503, {
        ok: false,
        errorCode: 'finalize_pending_reconciliation',
        error: 'Payment link created at payOS; DB finalization pending reconciliation.',
        paymentId,
        orderCode,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 5. PAYMENT: CANCEL (Owner or Admin)
  // ---------------------------------------------------------------------------
  if (isRoute('payment', 'cancel', '/api/payment/cancel')) {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    const caller = await authenticateServerRequest(req);
    if (!caller) return sendJson(res, 401, { ok: false, error: 'Authentication required' });

    const executor = getPgExecutor();
    if (!executor) return sendJson(res, 503, { ok: false, error: 'PostgreSQL database required' });

    let body: { paymentId?: string; reason?: string };
    try {
      body = JSON.parse((await readExactRawBody(req, 32 * 1024)) || '{}');
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON' });
    }
    if (!body.paymentId) return sendJson(res, 400, { ok: false, error: 'paymentId is required' });

    const scope = { tenantId: caller.tenantId, companyId: caller.companyId };
    const repos = createPgRepositories(executor);
    const existingPay = await repos.payments.getById(body.paymentId, scope);
    if (!existingPay) return sendJson(res, 404, { ok: false, error: 'Payment not found' });
    if (!isResourceOwner(caller, existingPay)) {
      return sendJson(res, 403, { ok: false, error: 'Forbidden: cannot cancel another customer or tenant payment' });
    }

    const result = await repos.payments.cancelPayment({
      paymentId: body.paymentId,
      actorEmail: caller.email,
      reason: String(body.reason || 'Cancelled'),
      scope,
    });
    if (result.ok && result.orderCode) {
      const payos = new PayOsAdapter();
      if (payos.isConfigured()) {
        await payos.cancelPaymentLink(result.orderCode, body.reason).catch(() => {});
      }
    }
    return sendJson(res, result.httpStatus, result);
  }

  // ---------------------------------------------------------------------------
  // 6. PAYMENT: DASHBOARD (Admin Only)
  // ---------------------------------------------------------------------------
  if (isRoute('payment', 'dashboard', '/api/payment/dashboard')) {
    if (req.method !== 'GET') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    const caller = await authenticateServerRequest(req);
    if (!caller) return sendJson(res, 401, { ok: false, error: 'Authentication required' });
    if (caller.role !== 'admin') return sendJson(res, 403, { ok: false, error: 'Admin role required' });
    const executor = getPgExecutor();
    if (!executor) return sendJson(res, 503, { ok: false, error: 'PostgreSQL database not configured' });
    const repos = createPgRepositories(executor);
    const summary = await repos.payments.getDashboardSummary({ tenantId: caller.tenantId, companyId: caller.companyId });
    return sendJson(res, 200, { ok: true, ...summary });
  }

  // ---------------------------------------------------------------------------
  // 7. PAYMENT: PAYOS WEBHOOK (Atomic PG commit BEFORE HTTP 200; recovery-safe!)
  //    Note: Intentionally stays operational even when PAYMENT_ENABLED=false so
  //    previously issued payment links still reconcile durably.
  // ---------------------------------------------------------------------------
  if (isRoute('payment', 'webhook', '/api/payment/webhook')) {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    const payos = new PayOsAdapter();
    let payload: Record<string, unknown>;
    try {
      const raw = await readExactRawBody(req, 128 * 1024);
      payload = (raw ? JSON.parse(raw) : {}) as Record<string, unknown>;
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON payload' });
    }

    const verification = payos.verifyWebhook(payload);
    if (!verification.valid) {
      return sendJson(res, 401, { ok: false, status: 'rejected', reason: verification.reason });
    }
    // Official signed payOS confirm-webhook test probe: acknowledge without touching real ledgers
    if (verification.isVerificationEvent) {
      return sendJson(res, 200, { ok: true, status: 'verification_acknowledged' });
    }

    const executor = getPgExecutor();
    if (!executor) {
      // Retryable 503 — NEVER return 200 without durable DB commit
      return sendJson(res, 503, {
        ok: false,
        retryable: true,
        error: 'Database unavailable for durable webhook commit.',
      });
    }

    const dataObj = (payload.data || {}) as Record<string, unknown>;
    const eventId =
      verification.reference ||
      crypto
        .createHash('sha256')
        .update(JSON.stringify({ orderCode: verification.orderCode, amount: verification.amount, sig: signPayOsPayload(dataObj, 'roar') }))
        .digest('hex')
        .slice(0, 32);

    try {
      const repos = createPgRepositories(executor);
      const result = await repos.payments.commitPayOsWebhookAtomic({
        provider: 'payos',
        eventId,
        orderCode: verification.orderCode!,
        paymentLinkId: verification.paymentLinkId || '',
        amountVnd: verification.amount!,
        currency: verification.currency || 'VND',
        reference: verification.reference || eventId,
        isSuccess: verification.code === '00',
        failureDesc: verification.desc || '',
        rawPayload: payload,
      });
      return sendJson(res, result.httpStatus, { ok: result.httpStatus < 400, ...result });
    } catch (err) {
      // Retryable 503 on DB error / rollback
      return sendJson(res, 503, {
        ok: false,
        retryable: true,
        error: err instanceof Error ? err.message : 'Transaction commit failed',
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 8. EMAIL: INBOUND WEBHOOK (EXACT raw bytes Svix + Resend fetch + private Storage + PG TX)
  // ---------------------------------------------------------------------------
  if (isRoute('email', 'webhook', '/api/email/webhook')) {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    let rawBody: string;
    try {
      rawBody = await readExactRawBody(req, 1024 * 1024);
    } catch {
      return sendJson(res, 413, { ok: false, error: 'Payload too large' });
    }

    const svixId = getHeader(req, 'svix-id');
    const svixTimestamp = getHeader(req, 'svix-timestamp');
    const svixSignature = getHeader(req, 'svix-signature');
    const check = verifySvixWebhookSignature({
      rawBody,
      svixId,
      svixTimestamp,
      svixSignature,
      webhookSecret: String(process.env.RESEND_WEBHOOK_SECRET || ''),
    });
    if (!check.valid) {
      return sendJson(res, 401, { ok: false, status: 'rejected', reason: check.reason });
    }

    const executor = getPgExecutor();
    if (!executor) {
      return sendJson(res, 503, {
        ok: false,
        retryable: true,
        error: 'Database unavailable for durable inbound email commit.',
      });
    }

    let event: { type?: string; data?: Record<string, unknown> };
    try {
      event = JSON.parse(rawBody);
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
    }

    const eventType = String(event.type || '');
    const data = event.data ?? {};
    const emailId = String(data.email_id || '');
    const apiKey = String(process.env.RESEND_API_KEY || '').trim();

    if (eventType === 'email.delivered' || eventType === 'email.bounced' || eventType === 'email.complained') {
      const mapped = eventType === 'email.delivered' ? 'delivered' : eventType === 'email.bounced' ? 'bounced' : 'complained';
      try {
        await executor.query(
          `INSERT INTO public.roar_email_events (event_id, event_type, provider_message_id, signature_valid, payload_json)
           VALUES ($1,$2,$3,TRUE,$4::jsonb) ON CONFLICT (event_id) DO NOTHING`,
          [svixId, eventType, emailId, rawBody]
        );
        if (emailId) {
          await executor.query(
            `UPDATE public.roar_email_messages SET delivery_status = $1 WHERE provider_message_id = $2`,
            [mapped, emailId]
          );
        }
        return sendJson(res, 200, { ok: true, status: 'updated' });
      } catch {
        return sendJson(res, 503, { ok: false, retryable: true, error: 'Failed to persist email lifecycle event' });
      }
    }

    if (eventType !== 'email.received') {
      return sendJson(res, 200, { ok: true, status: 'ignored' });
    }

    let htmlBody = String(data.html || '');
    let textBody = String(data.text || '');
    let headers: Record<string, string | undefined> = (data.headers as Record<string, string | undefined>) || {};
    let attachments: Array<{ id?: string; filename?: string; content_type?: string; size?: number; content?: string }> =
      Array.isArray(data.attachments) ? (data.attachments as Array<{ id?: string; filename?: string; content_type?: string; size?: number; content?: string }>) : [];

    // Fetch real inbound email content from Resend Receiving API
    if (!htmlBody && !textBody && emailId && apiKey) {
      try {
        const resFetch = await fetch(`https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}`, {
          headers: { Authorization: `Bearer ${apiKey}` },
          signal: AbortSignal.timeout(8000),
        });
        if (!resFetch.ok) {
          // Retryable failure so Resend retries delivery instead of losing email content
          return sendJson(res, 503, { ok: false, retryable: true, error: `Resend receiving fetch failed (HTTP ${resFetch.status})` });
        }
        const fetched = (await resFetch.json()) as Record<string, unknown>;
        htmlBody = String(fetched.html || '');
        textBody = String(fetched.text || '');
        if (fetched.headers && typeof fetched.headers === 'object') {
          headers = fetched.headers as Record<string, string | undefined>;
        }
        if (Array.isArray(fetched.attachments)) {
          attachments = fetched.attachments as typeof attachments;
        }
      } catch {
        return sendJson(res, 503, { ok: false, retryable: true, error: 'Resend receiving API timeout' });
      }
    }

    if (detectAutoReplyLoop(headers)) {
      return sendJson(res, 200, { ok: true, status: 'loop_ignored' });
    }

    const toAddresses = Array.isArray(data.to) ? data.to.map(String) : data.to ? [String(data.to)] : [];
    const department = resolveDepartmentFromRecipient(toAddresses);
    const subject = String(data.subject || '(No subject)');
    const isSpam = /\b(casino|viagra|crypto giveaway|urgent wire)\b/i.test(`${subject} ${textBody}`);
    const sanitized = sanitizeEmailHtml(htmlBody);

    const processedAtts: Array<{
      id: string;
      filename: string;
      contentType: string;
      sizeBytes: number;
      storagePath: string;
      securityStatus: string;
      sha256Hash: string;
    }> = [];

    for (const att of attachments.slice(0, 20)) {
      const filename = String(att.filename || 'attachment').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 140);
      const contentType = String(att.content_type || 'application/octet-stream').slice(0, 120);
      const rawBytes = att.content ? Buffer.from(att.content, 'base64') : null;
      const sizeBytes = rawBytes ? rawBytes.byteLength : Math.max(0, Math.round(Number(att.size || 0)));
      const check = validateEmailAttachment({ filename, contentType, sizeBytes });
      const attId = `ATT-${crypto.randomUUID().slice(0, 10).toUpperCase()}`;
      let storagePath = '';
      let sha256Hash = '';
      if (check.allowed && rawBytes) {
        sha256Hash = crypto.createHash('sha256').update(rawBytes).digest('hex');
        const targetPath = `inbound-emails/${department}/${new Date().toISOString().slice(0, 10)}/${attId}_${filename}`;
        const up = await uploadToSupabaseStorage({ objectPath: targetPath, body: rawBytes, contentType });
        if (up.ok) storagePath = up.path;
      }
      processedAtts.push({
        id: attId,
        filename,
        contentType,
        sizeBytes,
        storagePath,
        securityStatus: check.securityStatus,
        sha256Hash,
      });
    }

    try {
      const repos = createPgRepositories(executor);
      const committed = await repos.email.recordInboundEventAtomic({
        eventId: svixId,
        eventType,
        providerMessageId: emailId,
        rawBody,
        subject,
        department,
        fromAddress: String(data.from || 'unknown@sender.invalid'),
        toAddresses,
        rfcMessageId: String(data.message_id || headers['message-id'] || headers['Message-ID'] || ''),
        inReplyTo: String(headers['in-reply-to'] || headers['In-Reply-To'] || ''),
        referencesHeader: String(headers.references || headers.References || ''),
        textBody,
        sanitizedHtml: sanitized.html,
        isSpam,
        spamScore: isSpam ? 90 : 0,
        remoteImagesBlocked: sanitized.blockedRemoteImages,
        attachments: processedAtts,
      });
      return sendJson(res, 200, { ok: true, status: committed.duplicate ? 'duplicate' : 'accepted', ...committed });
    } catch (err) {
      return sendJson(res, 503, {
        ok: false,
        retryable: true,
        error: err instanceof Error ? err.message : 'Inbound email commit failed',
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 9. EMAIL: MESSAGES (Admin Only)
  // ---------------------------------------------------------------------------
  if (isRoute('email', 'messages', '/api/email/messages')) {
    if (req.method !== 'GET') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    const caller = await authenticateServerRequest(req);
    if (!caller) return sendJson(res, 401, { ok: false, error: 'Authentication required' });
    if (caller.role !== 'admin') return sendJson(res, 403, { ok: false, error: 'Admin role required' });
    const flags = readProductionFeatureFlags();
    const executor = getPgExecutor();
    if (!executor) {
      return sendJson(res, 200, {
        ok: true,
        emailEnabled: flags.EMAIL_ENABLED,
        inboundEnabled: flags.EMAIL_INBOUND_ENABLED,
        threads: [],
        outboxStats: [],
        templateCount: ROAR_EMAIL_TEMPLATES.length,
        storageMode: 'pg_not_configured',
      });
    }
    const requestedDept = parsedUrl.searchParams.get('department') || undefined;
    if (requestedDept && requestedDept !== 'all' && !canAccessDepartment(caller, requestedDept)) {
      return sendJson(res, 403, { ok: false, error: 'Forbidden: mailbox department not authorized for this account' });
    }
    const allowedDepts = resolveAllowedDepartments(caller);
    const repos = createPgRepositories(executor);
    const list = await repos.email.listThreads({
      scope: { tenantId: caller.tenantId, companyId: caller.companyId },
      folder: parsedUrl.searchParams.get('folder') || undefined,
      department: requestedDept,
      allowedDepartments: allowedDepts.length > 0 ? allowedDepts : undefined,
      search: parsedUrl.searchParams.get('search') || undefined,
    });
    return sendJson(res, 200, {
      ok: true,
      emailEnabled: flags.EMAIL_ENABLED,
      inboundEnabled: flags.EMAIL_INBOUND_ENABLED,
      ...list,
    });
  }

  // ---------------------------------------------------------------------------
  // 10. EMAIL: SEND (Admin Only — Durable PG Outbox + Resend Dispatch)
  // ---------------------------------------------------------------------------
  if (isRoute('email', 'send', '/api/email/send')) {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    const caller = await authenticateServerRequest(req);
    if (!caller) return sendJson(res, 401, { ok: false, error: 'Authentication required' });
    if (caller.role !== 'admin') return sendJson(res, 403, { ok: false, error: 'Admin role required' });

    const executor = getPgExecutor();
    if (!executor) {
      return sendJson(res, 503, { ok: false, error: 'PostgreSQL database required for durable email outbox.' });
    }

    let body: {
      to?: string[];
      subject?: string;
      text?: string;
      html?: string;
      templateCode?: string;
      templateVars?: Record<string, string | number | undefined>;
      language?: EmailLanguage;
      marketingConsent?: boolean;
      department?: string;
      dedupeKey?: string;
      scheduledAtIso?: string;
      asDraft?: boolean;
    };
    try {
      body = JSON.parse((await readExactRawBody(req, 256 * 1024)) || '{}');
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
    }

    const validTo = (body.to || []).map((e) => String(e).trim()).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
    if (validTo.length === 0) return sendJson(res, 400, { ok: false, error: 'Valid recipient email required' });

    let subject = String(body.subject || '').trim();
    let html = String(body.html || '');
    let text = String(body.text || '');
    if (body.templateCode) {
      const rendered = renderEmailTemplate({
        code: body.templateCode,
        language: body.language,
        variables: body.templateVars,
        marketingConsent: body.marketingConsent,
      });
      if (!rendered.ok) return sendJson(res, 400, { ok: false, error: rendered.error });
      subject = subject || rendered.subject || '';
      html = html || rendered.html || '';
      text = text || rendered.text || '';
    }
    if (!subject) return sendJson(res, 400, { ok: false, error: 'Subject is required' });

    const sanitized = sanitizeEmailHtml(html);
    const threadId = `THR-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
    const msgId = `MSG-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
    const outId = `OUT-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
    const dept = body.department || 'support';
    if (!canAccessDepartment(caller, dept)) {
      return sendJson(res, 403, { ok: false, error: 'Forbidden: cannot send from an unauthorized department mailbox' });
    }
    const folder = body.asDraft ? 'draft' : 'outbox';
    const msgStatus = body.asDraft ? 'draft' : body.scheduledAtIso ? 'scheduled' : 'queued';

    await executor.withTransaction!(async (tx) => {
      await tx.query(
        `INSERT INTO public.roar_email_threads (id, tenant_id, company_id, subject, department, assigned_to, folder, message_count)
         VALUES ($1,$2,$3,$4,$5,$6,$7,1)`,
        [threadId, caller.tenantId, caller.companyId, subject, dept, caller.email, folder]
      );
      await tx.query(
        `INSERT INTO public.roar_email_messages (
          id, thread_id, direction, from_address, to_addresses_json, reply_to, subject, text_body, sanitized_html,
          template_code, language, delivery_status, dedupe_key, remote_images_blocked
        ) VALUES ($1,$2,'outbound',$3,$4::jsonb,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [
          msgId,
          threadId,
          process.env.EMAIL_FROM || 'ROAR COFFEE <orders@mail.roarcoffee.vn>',
          JSON.stringify(validTo),
          process.env.EMAIL_REPLY_TO || 'support@inbox.roarcoffee.vn',
          subject,
          text,
          sanitized.html,
          body.templateCode || '',
          body.language === 'en' ? 'en' : 'vi',
          msgStatus,
          body.dedupeKey || null,
          sanitized.blockedRemoteImages,
        ]
      );
      if (!body.asDraft) {
        await tx.query(
          `INSERT INTO public.roar_email_outbox (id, message_id, dedupe_key, template_code, scheduled_at, status)
           VALUES ($1,$2,$3,$4,COALESCE($5::timestamptz, NOW()),'pending')`,
          [outId, msgId, body.dedupeKey || null, body.templateCode || '', body.scheduledAtIso || null]
        );
      }
    });

    return sendJson(res, 201, {
      ok: true,
      status: msgStatus,
      threadId,
      messageId: msgId,
      outboxId: body.asDraft ? undefined : outId,
      note: 'Queued durably in PostgreSQL; dispatched via /api/email/drain.',
    });
  }

  // ---------------------------------------------------------------------------
  // 11. EMAIL: DURABLE OUTBOX DRAIN WORKER (GET for Vercel Cron + POST for Manual/External)
  // ---------------------------------------------------------------------------
  if (isRoute('email', 'drain', '/api/email/drain')) {
    if (req.method !== 'GET' && req.method !== 'POST') {
      return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    }
    const cronSecret = String(process.env.CRON_SECRET || '').trim();
    const authHdr = getHeader(req, 'authorization');
    const bearer = authHdr.startsWith('Bearer ') ? authHdr.slice(7).trim() : '';
    const isCron = cronSecret.length >= 16 && timingSafeEquals(bearer, cronSecret);
    if (!isCron) {
      const caller = await authenticateServerRequest(req);
      if (!caller || caller.role !== 'admin') {
        return sendJson(res, 401, { ok: false, error: 'CRON_SECRET or Admin session required' });
      }
    }
    const flags = readProductionFeatureFlags();
    const apiKey = String(process.env.RESEND_API_KEY || '').trim();
    if (!flags.EMAIL_ENABLED || !apiKey) {
      return sendJson(res, 200, { ok: true, processed: 0, skipped: true, reason: 'EMAIL_ENABLED=false or RESEND_API_KEY missing' });
    }
    const executor = getPgExecutor();
    if (!executor) return sendJson(res, 503, { ok: false, error: 'PostgreSQL database required' });

    const repos = createPgRepositories(executor);
    const jobs = await repos.email.claimDueOutbox(20);
    let sent = 0;
    let failed = 0;

    for (const job of jobs) {
      const msgRes = await executor.query<{
        id: string;
        thread_id: string;
        from_address: string;
        to_addresses_json: string[] | string;
        reply_to: string;
        subject: string;
        sanitized_html: string;
        text_body: string;
      }>('SELECT * FROM public.roar_email_messages WHERE id = $1', [job.message_id]);
      const msg = msgRes.rows[0];
      if (!msg) continue;

      const toList = Array.isArray(msg.to_addresses_json) ? msg.to_addresses_json : JSON.parse(String(msg.to_addresses_json || '[]'));
      const nextAttempt = job.attempt_count + 1;
      try {
        const resSend = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': job.dedupe_key || job.id,
          },
          body: JSON.stringify({
            from: msg.from_address,
            to: toList,
            ...(msg.reply_to ? { reply_to: msg.reply_to } : {}),
            subject: msg.subject,
            html: msg.sanitized_html || undefined,
            text: msg.text_body || undefined,
          }),
          signal: AbortSignal.timeout(10_000),
        });
        if (!resSend.ok) {
          const errText = await resSend.text().catch(() => `HTTP ${resSend.status}`);
          const backoffMin = Math.min(60, Math.pow(2, nextAttempt));
          await executor.query(
            `UPDATE public.roar_email_outbox SET status='failed', attempt_count=$1, next_retry_at=NOW() + ($2 || ' minutes')::interval, last_error=$3, updated_at=NOW() WHERE id=$4`,
            [nextAttempt, String(backoffMin), errText.slice(0, 500), job.id]
          );
          await executor.query(`UPDATE public.roar_email_messages SET delivery_status='failed' WHERE id=$1`, [msg.id]);
          failed += 1;
        } else {
          const json = (await resSend.json().catch(() => ({}))) as { id?: string };
          await executor.query(
            `UPDATE public.roar_email_outbox SET status='sent', attempt_count=$1, last_error='', updated_at=NOW() WHERE id=$2`,
            [nextAttempt, job.id]
          );
          await executor.query(
            `UPDATE public.roar_email_messages SET delivery_status='sent', provider_message_id=$1 WHERE id=$2`,
            [json.id || '', msg.id]
          );
          await executor.query(`UPDATE public.roar_email_threads SET folder='sent' WHERE id=$1`, [msg.thread_id]);
          sent += 1;
        }
      } catch (err) {
        const backoffMin = Math.min(60, Math.pow(2, nextAttempt));
        await executor.query(
          `UPDATE public.roar_email_outbox SET status='failed', attempt_count=$1, next_retry_at=NOW() + ($2 || ' minutes')::interval, last_error=$3, updated_at=NOW() WHERE id=$4`,
          [nextAttempt, String(backoffMin), err instanceof Error ? err.message : 'Network error', job.id]
        );
        failed += 1;
      }
    }

    return sendJson(res, 200, { ok: true, processed: jobs.length, sent, failed });
  }

  return sendJson(res, 404, { ok: false, error: 'Unknown production route' });
}
