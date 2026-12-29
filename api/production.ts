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
  deleteFromSupabaseStorage,
  downloadFromSupabaseStorage,
  getPgExecutor,
  isSupabasePostgresConfigured,
  isSupabaseStorageConfigured,
  probeSupabaseStorage,
  readSupabaseConfig,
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
import {
  buildCanonicalEditorialSlug,
  EDITORIAL_WORKFLOW_STATES,
  EDITORIAL_WORKFLOW_TRANSITIONS,
  isSafeHttpReferenceUrl,
  normalizeBulletinDate,
  normalizeContractMonth,
  normalizeContractYear,
  normalizeEditorialStream,
  normalizeMarketObservations,
  normalizeOrdinal,
  normalizePriceValue,
} from '../shared/editorialStreams.ts';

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

interface OutboxJobRow {
  id: string;
  message_id: string;
  tenant_id: string;
  company_id: string;
  attempt_count: number;
  max_attempts: number;
  dedupe_key: string | null;
}

/**
 * Awaited durable outbox dispatcher (Prompt 14 Sec 06):
 * Uses processing lease + provider Idempotency-Key + bounded timeout.
 * NEVER uses fire-and-forget background tasks that serverless can kill before completion.
 */
async function dispatchClaimedOutboxJob(
  executor: NonNullable<ReturnType<typeof getPgExecutor>>,
  apiKey: string,
  job: OutboxJobRow
): Promise<'sent' | 'failed' | 'skipped'> {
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
  if (!msg) return 'skipped';

  const toList = Array.isArray(msg.to_addresses_json)
    ? msg.to_addresses_json
    : JSON.parse(String(msg.to_addresses_json || '[]'));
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
      signal: AbortSignal.timeout(8_000),
    });
    if (!resSend.ok) {
      const errText = await resSend.text().catch(() => `HTTP ${resSend.status}`);
      const backoffMin = Math.min(60, Math.pow(2, nextAttempt));
      await executor.query(
        `UPDATE public.roar_email_outbox SET status='failed', attempt_count=$1, next_retry_at=NOW() + ($2 || ' minutes')::interval, last_error=$3, lease_expires_at=NULL, updated_at=NOW() WHERE id=$4`,
        [nextAttempt, String(backoffMin), errText.slice(0, 500), job.id]
      );
      await executor.query(`UPDATE public.roar_email_messages SET delivery_status='failed' WHERE id=$1`, [msg.id]);
      return 'failed';
    }
    const json = (await resSend.json().catch(() => ({}))) as { id?: string };
    await executor.query(
      `UPDATE public.roar_email_outbox SET status='sent', attempt_count=$1, last_error='', lease_expires_at=NULL, updated_at=NOW() WHERE id=$2`,
      [nextAttempt, job.id]
    );
    await executor.query(
      `UPDATE public.roar_email_messages SET delivery_status='sent', provider_message_id=$1 WHERE id=$2`,
      [json.id || '', msg.id]
    );
    await executor.query(`UPDATE public.roar_email_threads SET folder='sent', last_message_at=NOW() WHERE id=$1`, [msg.thread_id]);
    return 'sent';
  } catch (err) {
    const backoffMin = Math.min(60, Math.pow(2, nextAttempt));
    await executor.query(
      `UPDATE public.roar_email_outbox SET status='failed', attempt_count=$1, next_retry_at=NOW() + ($2 || ' minutes')::interval, last_error=$3, lease_expires_at=NULL, updated_at=NOW() WHERE id=$4`,
      [nextAttempt, String(backoffMin), err instanceof Error ? err.message : 'Network error', job.id]
    );
    return 'failed';
  }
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
      editorialSchemaMigrated: readiness?.editorialSchemaMigrated ?? false,
      editorialTableReady: readiness?.editorialTableReady ?? false,
      editorialPublicViewReady: readiness?.editorialPublicViewReady ?? false,
      editorialMediaTableReady: readiness?.editorialMediaTableReady ?? false,
      editorialColumnPrivacyVerified: readiness?.editorialColumnPrivacyVerified ?? false,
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
      editorialSchemaMigrated: dbReadiness.editorialSchemaMigrated,
      editorialTableReady: dbReadiness.editorialTableReady,
      editorialPublicViewReady: dbReadiness.editorialPublicViewReady,
      editorialMediaTableReady: dbReadiness.editorialMediaTableReady,
      editorialColumnPrivacyVerified: dbReadiness.editorialColumnPrivacyVerified,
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
    if (provider !== 'payos' && (!gateReport.offlineCommercialAllowed || !dbReady)) {
      return sendJson(res, 403, {
        ok: false,
        errorCode: 'commercial_gate_locked',
        error: `${provider} commercial checkout is locked until all applicable production acceptance gates, verified PostgreSQL, and owner approval are satisfied.`,
        blockingReasons: gateReport.offlineBlockingReasons,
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
      const needsReconcile = reserved.payment.status === 'provider_unknown';
      return sendJson(res, 409, {
        ok: false,
        errorCode: needsReconcile ? 'provider_reconciliation_required' : 'active_payment_exists',
        error: needsReconcile
          ? 'A previous payOS payment attempt is in an uncertain state (provider_unknown). Reconcile via /api/payment/reconcile before retrying.'
          : 'An active payment intent already exists for this order.',
        existingPaymentId: reserved.payment.id,
        existingStatus: reserved.payment.status,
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
  // 6b. PAYMENT: RECONCILE PROVIDER_UNKNOWN INTENT (Admin Only)
  // ---------------------------------------------------------------------------
  if (isRoute('payment', 'reconcile', '/api/payment/reconcile')) {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    const caller = await authenticateServerRequest(req);
    if (!caller) return sendJson(res, 401, { ok: false, error: 'Authentication required' });
    if (caller.role !== 'admin') return sendJson(res, 403, { ok: false, error: 'Admin role required' });

    const executor = getPgExecutor();
    if (!executor) return sendJson(res, 503, { ok: false, error: 'PostgreSQL database required' });

    let body: { paymentId?: string };
    try {
      body = JSON.parse((await readExactRawBody(req, 16 * 1024)) || '{}');
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON' });
    }
    if (!body.paymentId) return sendJson(res, 400, { ok: false, error: 'paymentId is required' });

    const scope = { tenantId: caller.tenantId, companyId: caller.companyId };
    const repos = createPgRepositories(executor);
    const payment = await repos.payments.getById(body.paymentId, scope);
    if (!payment) return sendJson(res, 404, { ok: false, error: 'Payment not found' });
    if (payment.provider !== 'payos') {
      return sendJson(res, 400, { ok: false, error: 'Provider reconciliation applies to payOS intents only.' });
    }

    const payos = new PayOsAdapter();
    if (!payos.isConfigured()) {
      return sendJson(res, 503, { ok: false, errorCode: 'payos_not_configured', error: 'payOS credentials required to reconcile.' });
    }

    const providerStatus = await payos.getPaymentStatus(Number(payment.order_code));
    if (!providerStatus.ok) {
      return sendJson(res, 502, {
        ok: false,
        errorCode: 'provider_lookup_failed',
        error: providerStatus.error || 'Unable to query payOS status; keeping intent locked for safety.',
        currentStatus: payment.status,
      });
    }

    const remote = String(providerStatus.status || '').toUpperCase();
    if (remote === 'PAID') {
      const committed = await repos.payments.commitPayOsWebhookAtomic({
        provider: 'payos',
        eventId: `reconcile-paid-${payment.order_code}-${providerStatus.amountPaid ?? payment.requested_amount_vnd}`,
        orderCode: Number(payment.order_code),
        paymentLinkId: providerStatus.paymentLinkId || payment.payment_link_id || '',
        amountVnd: Math.round(Number(providerStatus.amountPaid ?? providerStatus.amount ?? payment.requested_amount_vnd)),
        currency: payment.currency || 'VND',
        reference: `RECONCILE-${payment.order_code}`,
        isSuccess: true,
        failureDesc: '',
        rawPayload: { source: 'admin_reconcile', providerStatus },
      });
      await repos.audit.append({
        scope,
        actorEmail: caller.email,
        actorRole: caller.role,
        action: 'payment_reconciled_paid',
        entityType: 'payment',
        entityId: payment.id,
        details: { orderCode: Number(payment.order_code), committedStatus: committed.status },
      });
      return sendJson(res, committed.httpStatus, { ok: committed.httpStatus < 400, remoteStatus: remote, ...committed });
    }

    let mappedStatus: 'pending' | 'cancelled' | 'expired' | null = null;
    if (remote === 'CANCELLED') {
      mappedStatus = 'cancelled';
    } else if (remote === 'EXPIRED') {
      mappedStatus = 'expired';
    } else if (remote === 'PENDING' || remote === 'PROCESSING') {
      mappedStatus = 'pending';
    }

    if (!mappedStatus) {
      await repos.audit.append({
        scope,
        actorEmail: caller.email,
        actorRole: caller.role,
        action: 'payment_reconcile_unrecognized_status',
        entityType: 'payment',
        entityId: payment.id,
        details: {
          orderCode: Number(payment.order_code),
          remoteStatus: remote || '(empty)',
          preservedStatus: payment.status,
        },
      });
      return sendJson(res, 409, {
        ok: false,
        errorCode: 'provider_status_unrecognized',
        error: `Unrecognized payOS status "${remote || '(empty)'}"; keeping payment intent locked as "${payment.status}" for manual verification.`,
        currentStatus: payment.status,
        remoteStatus: remote,
      });
    }

    const updated = await repos.payments.reconcileIntentWithProvider({
      paymentId: payment.id,
      scope,
      resolvedStatus: mappedStatus,
      paymentLinkId: providerStatus.paymentLinkId ?? null,
      reconciledBy: caller.email,
      note: `payOS remote status=${remote}`,
    });
    await repos.audit.append({
      scope,
      actorEmail: caller.email,
      actorRole: caller.role,
      action: 'payment_reconciled',
      entityType: 'payment',
      entityId: payment.id,
      details: { orderCode: Number(payment.order_code), remoteStatus: remote, resolvedStatus: mappedStatus },
    });
    return sendJson(res, 200, { ok: true, remoteStatus: remote, resolvedStatus: mappedStatus, payment: updated });
  }

  // ---------------------------------------------------------------------------
  // 6c. UNIFIED ATOMIC POSTGRESQL CHECKOUT (All Commercial Methods Gate-Locked)
  // ---------------------------------------------------------------------------
  if (isRoute('order', 'checkout', '/api/checkout')) {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    const caller = await authenticateServerRequest(req);
    if (!caller) return sendJson(res, 401, { ok: false, error: 'Authentication required' });

    const executor = getPgExecutor();
    if (!executor) {
      return sendJson(res, 503, {
        ok: false,
        errorCode: 'db_persistence_required',
        error: 'SUPABASE_DB_URL is required for unified PostgreSQL checkout.',
      });
    }
    const repos = createPgRepositories(executor);
    const rl = await repos.rateLimit.check(`checkout:${caller.tenantId}:${ip}:${caller.email}`, 15, 60).catch(() => ({
      allowed: false,
      retryAfterSec: 15,
    }));
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      return sendJson(res, 429, { ok: false, error: 'Rate limit exceeded' });
    }

    let body: {
      idempotencyKey?: string;
      customerName?: string;
      customerPhone?: string;
      shippingAddress?: string;
      paymentMethod?: string;
      warehouseId?: string;
      notes?: string;
      items?: Array<{ productId?: number; sku?: string; variantLabel?: string; quantity?: number }>;
    };
    try {
      body = JSON.parse((await readExactRawBody(req, 64 * 1024)) || '{}');
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON payload' });
    }

    const paymentMethod = String(body.paymentMethod || 'cod').trim().toLowerCase();
    if (!ALLOWED_PAYMENT_PROVIDERS.has(paymentMethod)) {
      return sendJson(res, 400, { ok: false, errorCode: 'invalid_provider', error: 'Unsupported payment method.' });
    }
    if (!body.idempotencyKey || !Array.isArray(body.items) || body.items.length === 0) {
      return sendJson(res, 400, { ok: false, error: 'idempotencyKey and non-empty items are required.' });
    }

    const readiness = await verifyPostgresReadiness();
    const gateReport = evaluateProductionStatus({
      pgConnected: readiness.pgConnected,
      pgSchemaMigrated: readiness.schemaMigrated,
      dbTransactionVerified: readiness.transactionVerified,
    });
    if (paymentMethod === 'payos' && !gateReport.realPaymentAllowed) {
      return sendJson(res, 403, {
        ok: false,
        errorCode: 'commercial_gate_locked',
        error: 'Real payOS checkout is locked until all mandatory acceptance gates and owner approval are complete.',
        blockingReasons: gateReport.blockingReasons,
      });
    }
    if (paymentMethod !== 'payos' && !gateReport.offlineCommercialAllowed) {
      return sendJson(res, 403, {
        ok: false,
        errorCode: 'commercial_gate_locked',
        error: `${paymentMethod} checkout is locked until all applicable commercial acceptance gates and owner approval are complete.`,
        blockingReasons: gateReport.offlineBlockingReasons,
      });
    }

    const orderNumber = `ROAR-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const orderCode = generateOrderCode();
    const paymentId = `PAY-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
    const scopedIdemp = scopeIdempotencyKey({
      tenantId: caller.tenantId,
      actorEmail: caller.email,
      orderNumber: 'checkout',
      provider: paymentMethod,
      clientKey: body.idempotencyKey,
    });
    const requestHash = crypto.createHash('sha256').update(JSON.stringify(body.items)).digest('hex');

    try {
      const result = await repos.checkout.createOrderAtomic({
        scope: { tenantId: caller.tenantId, companyId: caller.companyId },
        idempotencyKey: scopedIdemp,
        requestHash,
        orderNumber,
        orderCode,
        paymentId,
        firebaseUid: caller.firebaseUid || '',
        customerEmail: caller.email,
        customerName: String(body.customerName || caller.email).slice(0, 120),
        customerPhone: String(body.customerPhone || '').slice(0, 40),
        shippingAddress: String(body.shippingAddress || '').slice(0, 300),
        currency: 'VND',
        paymentMethod: paymentMethod as 'payos' | 'cod' | 'manual_bank_transfer' | 'b2b_credit',
        warehouseId: body.warehouseId ? String(body.warehouseId).slice(0, 40) : 'wh-main',
        notes: String(body.notes || '').slice(0, 400),
        items: body.items.map((it) => ({
          productId: Math.round(Number(it.productId || 0)),
          sku: String(it.sku || ''),
          variantLabel: String(it.variantLabel || ''),
          quantity: Math.max(1, Math.round(Number(it.quantity || 1))),
        })),
      });

      // Near-real-time awaited EM004 dispatch after durable DB commit
      let emailDeliveryStatus: 'sent' | 'failed' | 'queued' = 'queued';
      const outboxId = 'outboxId' in result ? String(result.outboxId || '') : '';
      const flags = readProductionFeatureFlags();
      const apiKey = String(process.env.RESEND_API_KEY || '').trim();
      if (!result.idempotentReplay && outboxId && flags.EMAIL_ENABLED && apiKey) {
        const claimed = await repos.email.claimOutboxById(outboxId, 'checkout-immediate').catch(() => null);
        if (claimed) {
          const outcome = await dispatchClaimedOutboxJob(executor, apiKey, claimed);
          if (outcome === 'sent') emailDeliveryStatus = 'sent';
          else if (outcome === 'failed') emailDeliveryStatus = 'failed';
        }
      }

      return sendJson(res, result.idempotentReplay ? 200 : 201, { ...result, emailDeliveryStatus });
    } catch (err) {
      return sendJson(res, 409, {
        ok: false,
        errorCode: 'checkout_failed',
        error: err instanceof Error ? err.message : 'Checkout transaction failed',
      });
    }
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
      // Best-effort awaited EM006 receipt delivery AFTER durable TX commit.
      // Never fails the webhook HTTP 200 if email delivery fails — outbox drain retries automatically.
      let emailReceiptStatus: 'sent' | 'failed' | 'queued' | undefined;
      if (result.status === 'accepted' && result.outboxId) {
        const flags = readProductionFeatureFlags();
        const apiKey = String(process.env.RESEND_API_KEY || '').trim();
        if (flags.EMAIL_ENABLED && apiKey) {
          const claimed = await repos.email.claimOutboxById(result.outboxId, 'webhook-immediate').catch(() => null);
          if (claimed) {
            const outcome = await dispatchClaimedOutboxJob(executor, apiKey, claimed);
            emailReceiptStatus = outcome === 'sent' ? 'sent' : outcome === 'failed' ? 'failed' : 'queued';
          }
        } else {
          emailReceiptStatus = 'queued';
        }
      }
      return sendJson(res, result.httpStatus, {
        ok: result.httpStatus < 400,
        ...result,
        ...(emailReceiptStatus ? { emailReceiptStatus } : {}),
      });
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

    let deliveryStatus: 'draft' | 'scheduled' | 'queued' | 'sent' | 'failed' = msgStatus;
    const flags = readProductionFeatureFlags();
    const apiKey = String(process.env.RESEND_API_KEY || '').trim();
    if (!body.asDraft && !body.scheduledAtIso && flags.EMAIL_ENABLED && apiKey) {
      const repos = createPgRepositories(executor);
      const claimed = await repos.email.claimOutboxById(outId, 'send-immediate').catch(() => null);
      if (claimed) {
        const outcome = await dispatchClaimedOutboxJob(executor, apiKey, claimed);
        if (outcome === 'sent') deliveryStatus = 'sent';
        else if (outcome === 'failed') deliveryStatus = 'failed';
      }
    }

    return sendJson(res, 201, {
      ok: true,
      status: deliveryStatus,
      threadId,
      messageId: msgId,
      outboxId: body.asDraft ? undefined : outId,
      note:
        deliveryStatus === 'sent'
          ? 'Committed to PostgreSQL and delivered immediately via Resend.'
          : 'Committed durably to PostgreSQL; pending recovery via /api/email/drain.',
    });
  }

  // ---------------------------------------------------------------------------
  // 10b. EMAIL: REPLY / FORWARD (Admin Only, Dept RBAC, Immediate Awaited Delivery)
  // ---------------------------------------------------------------------------
  if (isRoute('email', 'reply', '/api/email/reply')) {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    const caller = await authenticateServerRequest(req);
    if (!caller) return sendJson(res, 401, { ok: false, error: 'Authentication required' });
    if (caller.role !== 'admin') return sendJson(res, 403, { ok: false, error: 'Admin role required' });

    const executor = getPgExecutor();
    if (!executor) return sendJson(res, 503, { ok: false, error: 'PostgreSQL database required.' });

    let body: {
      threadId?: string;
      to?: string[];
      subject?: string;
      text?: string;
      html?: string;
      forward?: boolean;
      inReplyTo?: string;
    };
    try {
      body = JSON.parse((await readExactRawBody(req, 256 * 1024)) || '{}');
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
    }
    if (!body.threadId) return sendJson(res, 400, { ok: false, error: 'threadId is required' });

    const thRes = await executor.query<{ id: string; subject: string; department: string }>(
      `SELECT id, subject, department FROM public.roar_email_threads WHERE id = $1 AND tenant_id = $2 AND company_id = $3 LIMIT 1`,
      [body.threadId, caller.tenantId, caller.companyId]
    );
    const thread = thRes.rows[0];
    if (!thread) return sendJson(res, 404, { ok: false, error: 'Thread not found' });
    if (!canAccessDepartment(caller, thread.department)) {
      return sendJson(res, 403, { ok: false, error: 'Forbidden: mailbox department not authorized' });
    }

    const validTo = (body.to || []).map((e) => String(e).trim()).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
    if (validTo.length === 0) return sendJson(res, 400, { ok: false, error: 'Valid recipient email required' });

    const prefix = body.forward ? 'Fwd: ' : 'Re: ';
    const subject = String(body.subject || (thread.subject.startsWith(prefix.trim()) ? thread.subject : `${prefix}${thread.subject}`)).trim();
    const sanitized = sanitizeEmailHtml(String(body.html || ''));
    const targetThreadId = body.forward ? `THR-${crypto.randomUUID().slice(0, 12).toUpperCase()}` : thread.id;
    const msgId = `MSG-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
    const outId = `OUT-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;

    await executor.withTransaction!(async (tx) => {
      if (body.forward) {
        await tx.query(
          `INSERT INTO public.roar_email_threads (id, tenant_id, company_id, subject, department, assigned_to, folder, message_count)
           VALUES ($1,$2,$3,$4,$5,$6,'outbox',1)`,
          [targetThreadId, caller.tenantId, caller.companyId, subject, thread.department, caller.email]
        );
      }
      await tx.query(
        `INSERT INTO public.roar_email_messages (
          id, tenant_id, company_id, thread_id, direction, in_reply_to, from_address, to_addresses_json, reply_to, subject, text_body, sanitized_html, delivery_status, remote_images_blocked
        ) VALUES ($1,$2,$3,$4,'outbound',$5,$6,$7::jsonb,$8,$9,$10,$11,'queued',$12)`,
        [
          msgId,
          caller.tenantId,
          caller.companyId,
          targetThreadId,
          body.forward ? '' : String(body.inReplyTo || ''),
          process.env.EMAIL_FROM || 'ROAR COFFEE <orders@mail.roarcoffee.vn>',
          JSON.stringify(validTo),
          process.env.EMAIL_REPLY_TO || 'support@inbox.roarcoffee.vn',
          subject,
          String(body.text || ''),
          sanitized.html,
          sanitized.blockedRemoteImages,
        ]
      );
      await tx.query(
        `INSERT INTO public.roar_email_outbox (id, tenant_id, company_id, message_id, status) VALUES ($1,$2,$3,$4,'pending')`,
        [outId, caller.tenantId, caller.companyId, msgId]
      );
      if (!body.forward) {
        await tx.query(
          `UPDATE public.roar_email_threads SET message_count = message_count + 1, last_message_at = NOW() WHERE id = $1`,
          [targetThreadId]
        );
      }
    });

    let deliveryStatus: 'queued' | 'sent' | 'failed' = 'queued';
    const flags = readProductionFeatureFlags();
    const apiKey = String(process.env.RESEND_API_KEY || '').trim();
    if (flags.EMAIL_ENABLED && apiKey) {
      const repos = createPgRepositories(executor);
      const claimed = await repos.email.claimOutboxById(outId, 'reply-immediate').catch(() => null);
      if (claimed) {
        const outcome = await dispatchClaimedOutboxJob(executor, apiKey, claimed);
        if (outcome === 'sent') deliveryStatus = 'sent';
        else if (outcome === 'failed') deliveryStatus = 'failed';
      }
    }

    return sendJson(res, 201, { ok: true, status: deliveryStatus, threadId: targetThreadId, messageId: msgId, outboxId: outId });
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
      const outcome = await dispatchClaimedOutboxJob(executor, apiKey, job);
      if (outcome === 'sent') sent += 1;
      else if (outcome === 'failed') failed += 1;
    }

    return sendJson(res, 200, { ok: true, processed: jobs.length, sent, failed });
  }

  // ---------------------------------------------------------------------------
  // 12. DURABLE EDITORIAL & MARKET BULLETIN API (PostgreSQL-only, zero SQLite/tmp)
  // ---------------------------------------------------------------------------
  const isJournalDomain =
    domain === 'journal' ||
    path === '/api/journal' ||
    path.startsWith('/api/journal/') ||
    path === '/api/admin/journal' ||
    path.startsWith('/api/admin/journal/') ||
    path === '/sitemap-market.xml';

  if (isJournalDomain) {
    const parseEmailAllowlist = (envVal: string | undefined): Set<string> =>
      new Set(
        String(envVal || '')
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      );

    const resolveEditorialAuth = async () => {
      const caller = await authenticateServerRequest(req);
      if (!caller) {
        return { ok: false as const, status: 401, error: 'Authentication required' };
      }
      const email = String(caller.email || '').trim().toLowerCase();
      const superAdmins = parseEmailAllowlist(process.env.ROAR_FIREBASE_ADMIN_EMAILS);
      const publishers = parseEmailAllowlist(process.env.ROAR_EDITORIAL_PUBLISHERS);
      const editors = parseEmailAllowlist(process.env.ROAR_EDITORIAL_EDITORS);
      const isSuperAdmin = caller.role === 'admin' && email !== '' && superAdmins.has(email);
      const canPublish = isSuperAdmin || (caller.role === 'admin' && publishers.has(email));
      const canEdit = canPublish || (caller.role === 'admin' && editors.has(email));
      if (!canEdit) {
        return {
          ok: false as const,
          status: 403,
          error: 'Forbidden: editorial permission required',
        };
      }
      return { ok: true as const, caller, canEdit, canPublish };
    };

    const sanitizeCoverRef = (raw: unknown): string => {
      const s = String(raw || '').trim();
      if (!s) return 'hero_roar_coffee';
      if (/^[a-zA-Z0-9_-]{1,80}$/.test(s)) return s;
      if (s.startsWith('/uploads/') || s.startsWith('/assets/') || s.startsWith('/')) {
        if (s.startsWith('//') || s.includes('..') || /[<>"'\s]/.test(s)) return 'hero_roar_coffee';
        return s.slice(0, 400);
      }
      return isSafeHttpReferenceUrl(s) || 'hero_roar_coffee';
    };

    const sanitizeGalleryList = (raw: unknown): Array<{ imageKey: string; captionVi: string; captionEn: string }> => {
      if (!Array.isArray(raw)) return [];
      return raw
        .slice(0, 12)
        .map((entry) => {
          if (!entry || typeof entry !== 'object') return null;
          const e = entry as Record<string, unknown>;
          const key = sanitizeCoverRef(e.imageKey);
          if (!key) return null;
          return {
            imageKey: key,
            captionVi: String(e.captionVi || '').trim().slice(0, 300),
            captionEn: String(e.captionEn || e.captionVi || '').trim().slice(0, 300),
          };
        })
        .filter((x): x is { imageKey: string; captionVi: string; captionEn: string } => Boolean(x));
    };

    const escapeXml = (raw: string): string =>
      String(raw || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');

    const mapPgArticlePublic = (row: Record<string, unknown>) => ({
      id: Number(row.id || 0),
      slug: String(row.slug || ''),
      stream: String(row.stream || 'journal'),
      series: String(row.series || ''),
      category: String(row.category || ''),
      tags: Array.isArray(row.tags_json) ? row.tags_json : [],
      title_vi: String(row.title_vi || ''),
      title_en: String(row.title_en || row.title_vi || ''),
      excerpt_vi: String(row.excerpt_vi || ''),
      excerpt_en: String(row.excerpt_en || row.excerpt_vi || ''),
      content_vi: String(row.content_vi || ''),
      content_en: String(row.content_en || row.content_vi || ''),
      author: String(row.author || 'Ban Biên Tập ROAR COFFEE'),
      read_minutes: Number(row.read_minutes || 4),
      image_key: String(row.image_key || 'hero_roar_coffee'),
      gallery: Array.isArray(row.gallery_json) ? row.gallery_json : [],
      chart_type: String(row.chart_type || ''),
      source_url: String(row.source_url || ''),
      source_label: String(row.source_label || ''),
      bulletin_date: row.bulletin_date ? String(row.bulletin_date).slice(0, 10) : '',
      ordinal: Number(row.ordinal || 0),
      contract_month: row.contract_month == null ? null : Number(row.contract_month),
      contract_year: row.contract_year == null ? null : Number(row.contract_year),
      price_value: row.price_value == null ? null : Number(row.price_value),
      price_currency: String(row.price_currency || 'USD'),
      price_unit: String(row.price_unit || ''),
      market_observations: normalizeMarketObservations(row.market_observations_json),
      revision_version: Number(row.revision_version || 1),
      published: row.published ? 1 : 0,
      published_at: row.published_at ? String(row.published_at) : '',
      updated_at: row.updated_at ? String(row.updated_at) : '',
    });

    const mapPgArticleAdmin = (row: Record<string, unknown>) => ({
      ...mapPgArticlePublic(row),
      workflow_status: String(row.workflow_status || (row.published ? 'published' : 'draft')),
      import_hash: String(row.import_hash || ''),
      qc_note: String(row.qc_note || ''),
      qc_checked_by: String(row.qc_checked_by || ''),
      cms_edited: row.cms_edited ? 1 : 0,
    });

    const parseJsonBody = async (): Promise<Record<string, unknown> | null> => {
      try {
        const raw = await readExactRawBody(req, 2 * 1024 * 1024);
        if (!raw.trim()) return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? (parsed as Record<string, unknown>)
          : null;
      } catch {
        return null;
      }
    };

    const ALLOWED_EDITORIAL_IMAGE_MIMES: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/avif': 'avif',
    };

    const detectImageMagicMime = (buf: Buffer): string | null => {
      if (buf.length < 12) return null;
      if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
      if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
      if (
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      ) {
        return 'image/webp';
      }
      if (buf.subarray(4, 8).toString('ascii') === 'ftyp') {
        const brand = buf.subarray(8, 12).toString('ascii').toLowerCase();
        if (brand === 'avif' || brand === 'avis' || brand === 'mif1') return 'image/avif';
      }
      return null;
    };

    const rawAction = action || (() => {
      if (path === '/sitemap-market.xml') return 'sitemap';
      if (path.startsWith('/api/journal/media/')) return 'media';
      if (path === '/api/journal') return 'list';
      if (path.startsWith('/api/journal/')) return 'detail';
      if (path === '/api/admin/journal/media') return 'media-upload';
      if (path === '/api/admin/journal/import') return 'import';
      if (/^\/api\/admin\/journal\/\d+\/workflow$/.test(path)) return 'workflow';
      if (/^\/api\/admin\/journal\/\d+$/.test(path)) return 'admin-item';
      if (path === '/api/admin/journal') return 'admin-list';
      return '';
    })();

    const executor = getPgExecutor();
    if (!executor) {
      return sendJson(res, 503, {
        ok: false,
        error: 'Durable PostgreSQL database is required for production editorial storage',
      });
    }
    const repos = createPgRepositories(executor);

    // 12a. Dynamic Market Bulletin XML sitemap (published market_news only)
    if (rawAction === 'sitemap') {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
      }
      const entries = await repos.editorial.listSitemapEntries({ stream: 'market_news' });
      const base = String(process.env.SITE_URL || 'https://roarcoffee.vn').replace(/\/+$/, '');
      const urls = [
        `  <url>\n    <loc>${escapeXml(`${base}/ban-tin-thi-truong`)}</loc>\n    <xhtml:link rel="alternate" hreflang="vi" href="${escapeXml(`${base}/ban-tin-thi-truong`)}" />\n    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(`${base}/en/ban-tin-thi-truong`)}" />\n    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(`${base}/ban-tin-thi-truong`)}" />\n    <changefreq>daily</changefreq>\n    <priority>0.8</priority>\n  </url>`,
      ];
      for (const e of entries) {
        const safeSlug = encodeURIComponent(e.slug);
        const lastmod = String(e.updated_at || e.published_at || '').slice(0, 10);
        const viUrl = `${base}/ban-tin-thi-truong/${safeSlug}`;
        const enUrl = `${base}/en/ban-tin-thi-truong/${safeSlug}`;
        urls.push(
          `  <url>\n    <loc>${escapeXml(viUrl)}</loc>${lastmod ? `\n    <lastmod>${escapeXml(lastmod)}</lastmod>` : ''}\n    <xhtml:link rel="alternate" hreflang="vi" href="${escapeXml(viUrl)}" />\n    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(enUrl)}" />\n    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(viUrl)}" />\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>`
        );
      }
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>`;
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
      res.end(req.method === 'HEAD' ? undefined : xml);
      return;
    }

    // 12b. Public list GET /api/journal
    if (rawAction === 'list') {
      if (req.method !== 'GET') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
      const rawStream = parsedUrl.searchParams.get('stream') || '';
      const streamFilter = rawStream && rawStream !== 'all' ? normalizeEditorialStream(rawStream) : undefined;
      const rows = await repos.editorial.listPublic({
        stream: streamFilter,
        series: parsedUrl.searchParams.get('series') || undefined,
        category: parsedUrl.searchParams.get('category') || undefined,
        search: parsedUrl.searchParams.get('search') || undefined,
      });
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=120');
      res.end(JSON.stringify({ articles: rows.map((r) => mapPgArticlePublic(r as Record<string, unknown>)) }));
      return;
    }

    // 12c. Public detail GET /api/journal/:slug
    if (rawAction === 'detail') {
      if (req.method !== 'GET') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
      const slugParam =
        parsedUrl.searchParams.get('slug') ||
        decodeURIComponent(path.replace(/^\/api\/journal\//, '').split('/')[0] || '');
      const rawStream = parsedUrl.searchParams.get('stream') || '';
      const streamFilter = rawStream && rawStream !== 'all' ? normalizeEditorialStream(rawStream) : undefined;
      const row = await repos.editorial.getPublicBySlug(slugParam, streamFilter ? { stream: streamFilter } : undefined);
      if (!row) {
        return sendJson(res, 404, { error: 'Article not found' });
      }
      const relatedRows = await repos.editorial.listPublic({
        stream: String((row as Record<string, unknown>).stream || streamFilter || 'journal'),
      });
      const related = relatedRows
        .filter((r) => String((r as Record<string, unknown>).slug) !== slugParam)
        .slice(0, 3)
        .map((r) => mapPgArticlePublic(r as Record<string, unknown>));
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=120');
      res.end(JSON.stringify({ article: mapPgArticlePublic(row as Record<string, unknown>), related }));
      return;
    }

    // 12c-bis. Gated editorial media delivery GET /api/journal/media/:key
    // Serves bytes ONLY when linked/referenced by a published article OR requested by authorized editor/admin.
    // Revokes public delivery immediately upon unpublish (short TTL + must-revalidate; 404/no-store for drafts).
    if (rawAction === 'media') {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
      }
      const keyParam = String(
        parsedUrl.searchParams.get('key') ||
          decodeURIComponent(path.replace(/^\/api\/journal\/media\//, '').split('/')[0] || '')
      ).trim();
      if (!/^[a-zA-Z0-9_-]{8,80}$/.test(keyParam)) {
        res.statusCode = 404;
        res.setHeader('Cache-Control', 'no-store');
        res.end();
        return;
      }
      if (!isSupabaseStorageConfigured()) {
        return sendJson(res, 503, { ok: false, error: 'Private editorial storage is not configured' });
      }
      const media = await repos.editorial.getMediaWithArticleState(keyParam);
      if (!media) {
        res.statusCode = 404;
        res.setHeader('Cache-Control', 'no-store');
        res.end();
        return;
      }
      const linkedPublished =
        media.article_published === true &&
        String(media.article_workflow_status || '').toLowerCase() === 'published';
      const isPubliclyVisible =
        linkedPublished || (await repos.editorial.isMediaReferencedByPublishedArticle(keyParam));

      if (!isPubliclyVisible) {
        const auth = await resolveEditorialAuth();
        if (
          !auth.ok ||
          auth.caller.tenantId !== media.tenant_id ||
          auth.caller.companyId !== media.company_id
        ) {
          res.statusCode = 404;
          res.setHeader('Cache-Control', 'no-store');
          res.end();
          return;
        }
      }

      const dl = await downloadFromSupabaseStorage({ objectPath: media.storage_path });
      if (!dl.ok || !dl.body) {
        res.statusCode = 404;
        res.setHeader('Cache-Control', 'no-store');
        res.end();
        return;
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', ALLOWED_EDITORIAL_IMAGE_MIMES[media.mime_type] ? media.mime_type : 'application/octet-stream');
      res.setHeader('Content-Length', String(dl.body.byteLength));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader(
        'Cache-Control',
        isPubliclyVisible ? 'public, max-age=300, must-revalidate' : 'private, no-store'
      );
      res.end(req.method === 'HEAD' ? undefined : dl.body);
      return;
    }

    // All admin journal endpoints require verified Firebase admin auth + editorial allowlist
    const auth = await resolveEditorialAuth();
    if (!auth.ok) {
      return sendJson(res, auth.status, { ok: false, error: auth.error });
    }
    const scope = { tenantId: auth.caller.tenantId, companyId: auth.caller.companyId };

    // 12c-ter. Private editorial media upload POST /api/admin/journal/media
    // Accepts JSON { filename, mimeType, base64Data, stream?, articleId? }, validates magic bytes & <=5MB cap,
    // uploads to existing private SUPABASE_STORAGE_BUCKET under editorial/ prefix (never public bucket!).
    if (rawAction === 'media-upload') {
      if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
      if (!isSupabaseStorageConfigured()) {
        return sendJson(res, 503, {
          ok: false,
          error: 'Private Supabase Storage is not configured (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_STORAGE_BUCKET).',
        });
      }
      const rawBody = await readExactRawBody(req, 8 * 1024 * 1024);
      let b: Record<string, unknown> | null = null;
      try {
        const parsed = JSON.parse(rawBody || '{}');
        b = parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? (parsed as Record<string, unknown>)
          : null;
      } catch {
        b = null;
      }
      if (!b) return sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });

      const declaredMime = String(b.mimeType || '').trim().toLowerCase();
      if (!ALLOWED_EDITORIAL_IMAGE_MIMES[declaredMime]) {
        return sendJson(res, 415, {
          ok: false,
          error: 'Unsupported image MIME type. Allowed: image/jpeg, image/png, image/webp, image/avif.',
        });
      }
      const rawB64 = String(b.base64Data || '').replace(/^data:[^;]+;base64,/, '').trim();
      if (!rawB64) {
        return sendJson(res, 400, { ok: false, error: 'base64Data is required' });
      }
      const bytes = Buffer.from(rawB64, 'base64');
      const MAX_BYTES = 5 * 1024 * 1024;
      if (bytes.byteLength === 0 || bytes.byteLength > MAX_BYTES) {
        return sendJson(res, 413, { ok: false, error: 'Image size must be between 1 byte and 5 MB' });
      }
      const detectedMime = detectImageMagicMime(bytes);
      if (!detectedMime || detectedMime !== declaredMime) {
        return sendJson(res, 400, {
          ok: false,
          error: 'File content signature does not match declared image MIME type',
        });
      }

      const ext = ALLOWED_EDITORIAL_IMAGE_MIMES[declaredMime];
      const streamSeg = normalizeEditorialStream(b.stream ?? 'market_news');
      const ym = new Date().toISOString().slice(0, 7);
      const objectKey = `ed_${crypto.randomUUID().replace(/-/g, '')}`;
      const storagePath = `editorial/${streamSeg}/${ym}/${objectKey}.${ext}`;
      const articleId =
        b.articleId !== undefined && Number.isInteger(Number(b.articleId)) && Number(b.articleId) > 0
          ? Number(b.articleId)
          : null;

      const cfg = readSupabaseConfig();
      const uploaded = await uploadToSupabaseStorage({
        objectPath: storagePath,
        body: bytes,
        contentType: declaredMime,
      });
      if (!uploaded.ok) {
        return sendJson(res, 502, { ok: false, error: 'Failed to store image in private editorial storage' });
      }

      try {
        await repos.editorial.createMediaRecord(
          {
            objectKey,
            storageBucket: cfg.storageBucket,
            storagePath,
            mimeType: declaredMime,
            byteSize: bytes.byteLength,
            originalName: String(b.filename || `${objectKey}.${ext}`),
            articleId,
            uploadedBy: auth.caller.email,
          },
          scope
        );
      } catch {
        await deleteFromSupabaseStorage({ objectPath: storagePath }).catch(() => {});
        return sendJson(res, 500, { ok: false, error: 'Failed to persist editorial media metadata' });
      }

      return sendJson(res, 201, {
        ok: true,
        key: objectKey,
        url: `/api/journal/media/${objectKey}`,
        mimeType: declaredMime,
        byteSize: bytes.byteLength,
      });
    }

    // 12d. Admin list / create GET|POST /api/admin/journal
    if (rawAction === 'admin-list') {
      if (req.method === 'GET') {
        const rawStream = parsedUrl.searchParams.get('stream') || '';
        const streamFilter = rawStream && rawStream !== 'all' ? normalizeEditorialStream(rawStream) : undefined;
        const rows = await repos.editorial.listAdmin({ stream: streamFilter }, scope);
        return sendJson(res, 200, {
          articles: rows.map((r) => mapPgArticleAdmin(r as Record<string, unknown>)),
        });
      }
      if (req.method === 'POST') {
        const b = await parseJsonBody();
        if (!b) return sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
        const titleVi = String(b.title_vi || '').trim();
        const category = String(b.category || 'market-news').trim().slice(0, 80);
        if (!titleVi || !category) {
          return sendJson(res, 400, { ok: false, error: 'title_vi and category are required' });
        }
        const stream = normalizeEditorialStream(b.stream ?? b.series ?? (category === 'market-news' ? 'market_news' : 'journal'));
        const bulletinDate = normalizeBulletinDate(b.bulletin_date);
        const ordinal = normalizeOrdinal(b.ordinal);
        const slug = buildCanonicalEditorialSlug({
          stream,
          bulletinDate,
          ordinal,
          slug: typeof b.slug === 'string' ? b.slug : undefined,
          title: titleVi,
        });
        const rawWorkflow = String(b.workflow_status || '').trim().toLowerCase();
        const requestedWorkflow = EDITORIAL_WORKFLOW_STATES.has(rawWorkflow)
          ? (rawWorkflow as 'draft' | 'qc_pending' | 'published' | 'archived')
          : b.published === true || b.published === 1
            ? 'published'
            : 'draft';
        if (requestedWorkflow === 'published' && !auth.canPublish) {
          return sendJson(res, 403, { ok: false, error: 'publish_posts permission required to publish' });
        }
        const isPublished = requestedWorkflow === 'published';
        const tags = Array.isArray(b.tags)
          ? b.tags.map((s) => String(s).trim()).filter(Boolean).slice(0, 20)
          : [];
        const safeImageKey = sanitizeCoverRef(b.image_key);
        const marketObservations = normalizeMarketObservations(b.market_observations);
        const ins = await executor.query<{ id: number; slug: string }>(
          `INSERT INTO public.roar_editorial_articles (
            tenant_id, company_id, slug, stream, series, category, tags_json,
            title_vi, title_en, excerpt_vi, excerpt_en, content_vi, content_en,
            author, read_minutes, image_key, gallery_json, chart_type,
            source_url, source_label, bulletin_date, ordinal, contract_month, contract_year,
            price_value, price_currency, price_unit, market_observations_json, workflow_status, qc_note,
            cms_edited, published, published_at, updated_at
          ) VALUES (
            $1,$2,$3,$4,$5,$6,$7::jsonb,
            $8,$9,$10,$11,$12,$13,
            $14,$15,$16,$17::jsonb,$18,
            $19,$20,$21::date,$22,$23,$24,
            $25,$26,$27,$28::jsonb,$29,$30,
            TRUE,$31,CASE WHEN $31 THEN NOW() ELSE NULL END,NOW()
          )
          RETURNING id, slug`,
          [
            scope.tenantId,
            scope.companyId,
            slug,
            stream,
            String(b.series || (stream === 'market_news' ? 'market-news' : stream === 'roar_journey' ? 'roar-journey' : '')).trim().slice(0, 80),
            category,
            JSON.stringify(tags),
            titleVi,
            String(b.title_en || titleVi).trim(),
            String(b.excerpt_vi || ''),
            String(b.excerpt_en || b.excerpt_vi || ''),
            String(b.content_vi || ''),
            String(b.content_en || b.content_vi || ''),
            String(b.author || 'Ban Biên Tập ROAR COFFEE').trim().slice(0, 120),
            Math.max(1, Math.min(60, Number(b.read_minutes || 4) || 4)),
            safeImageKey,
            JSON.stringify(sanitizeGalleryList(b.gallery)),
            String(b.chart_type || '').trim().slice(0, 60),
            isSafeHttpReferenceUrl(b.source_url),
            String(b.source_label || '').trim().slice(0, 120),
            bulletinDate || null,
            ordinal,
            normalizeContractMonth(b.contract_month),
            normalizeContractYear(b.contract_year),
            normalizePriceValue(b.price_value),
            String(b.price_currency || 'USD').trim().toUpperCase().slice(0, 10) || 'USD',
            String(b.price_unit || '').trim().slice(0, 40),
            JSON.stringify(marketObservations),
            requestedWorkflow,
            String(b.qc_note || '').trim().slice(0, 500),
            isPublished,
          ]
        );
        const mediaMatch = safeImageKey.match(/^\/api\/journal\/media\/([a-zA-Z0-9_-]{8,80})$/);
        if (mediaMatch) {
          await repos.editorial.linkMediaToArticle(mediaMatch[1], Number(ins.rows[0].id), scope).catch(() => {});
        }
        return sendJson(res, 201, {
          ok: true,
          id: Number(ins.rows[0].id),
          slug: ins.rows[0].slug,
          stream,
          workflow_status: requestedWorkflow,
          published: isPublished ? 1 : 0,
        });
      }
      return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    }

    // 12e. Idempotent daily import POST /api/admin/journal/import
    if (rawAction === 'import') {
      if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
      const b = await parseJsonBody();
      if (!b) return sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
      const rawItems = Array.isArray(b.articles) ? b.articles : [];
      if (rawItems.length === 0 || rawItems.length > 100) {
        return sendJson(res, 400, { ok: false, error: 'Provide between 1 and 100 articles' });
      }
      const overwriteCmsEdited = b.overwriteCmsEdited === true;
      const confirmRevision = b.confirmRevision === true;
      let inserted = 0;
      let updated = 0;
      let skipped = 0;
      let unchanged = 0;
      let requiresConfirmation = 0;
      const items: Array<Record<string, unknown>> = [];

      for (const entry of rawItems) {
        if (!entry || typeof entry !== 'object') {
          skipped += 1;
          items.push({ slug: '(invalid)', action: 'skipped_invalid' });
          continue;
        }
        const raw = entry as Record<string, unknown>;
        const titleVi = String(raw.title_vi || '').trim();
        if (!titleVi) {
          skipped += 1;
          items.push({ slug: '(empty)', action: 'skipped_missing_fields' });
          continue;
        }
        const stream = normalizeEditorialStream(raw.stream ?? raw.series ?? 'market_news');
        const series = String(
          raw.series || (stream === 'market_news' ? 'market-news' : stream === 'roar_journey' ? 'roar-journey' : '')
        ).trim().slice(0, 80);
        const category = String(raw.category || (stream === 'market_news' ? 'market-news' : 'Coffee knowledge')).trim().slice(0, 80);
        const bulletinDate = normalizeBulletinDate(raw.bulletin_date);
        const ordinal = normalizeOrdinal(raw.ordinal);
        const contractMonth = normalizeContractMonth(raw.contract_month);
        const contractYear = normalizeContractYear(raw.contract_year);
        const priceValue = normalizePriceValue(raw.price_value);
        const priceCurrency = String(raw.price_currency || 'USD').trim().toUpperCase().slice(0, 10) || 'USD';
        const priceUnit = String(raw.price_unit || '').trim().slice(0, 40);
        const marketObservations = normalizeMarketObservations(raw.market_observations);
        const slug = buildCanonicalEditorialSlug({
          stream,
          bulletinDate,
          ordinal,
          slug: typeof raw.slug === 'string' ? raw.slug : undefined,
          title: titleVi,
        });
        const tags = Array.isArray(raw.tags)
          ? raw.tags.map((s) => String(s).trim()).filter(Boolean).slice(0, 20)
          : [];
        const safeCover = sanitizeCoverRef(raw.image_key);
        const safeGallery = sanitizeGalleryList(raw.gallery);
        const safeChartType = String(raw.chart_type || '').trim().slice(0, 60);
        const safeSourceUrl = isSafeHttpReferenceUrl(raw.source_url);
        const safeSourceLabel = String(raw.source_label || '').trim().slice(0, 120);
        const readMinutes = Math.max(1, Math.min(60, Number(raw.read_minutes || 4) || 4));
        const author = String(raw.author || 'Ban Biên Tập ROAR COFFEE').trim().slice(0, 120);

        const payloadForHash = JSON.stringify({
          stream,
          bulletin_date: bulletinDate,
          ordinal,
          category,
          series,
          tags,
          title_vi: titleVi,
          title_en: String(raw.title_en || titleVi).trim(),
          excerpt_vi: String(raw.excerpt_vi || ''),
          excerpt_en: String(raw.excerpt_en || raw.excerpt_vi || ''),
          content_vi: String(raw.content_vi || ''),
          content_en: String(raw.content_en || raw.content_vi || ''),
          author,
          read_minutes: readMinutes,
          image_key: safeCover,
          gallery: safeGallery,
          chart_type: safeChartType,
          source_url: safeSourceUrl,
          source_label: safeSourceLabel,
          contract_month: contractMonth,
          contract_year: contractYear,
          price_value: priceValue,
          price_currency: priceCurrency,
          price_unit: priceUnit,
          market_observations: marketObservations,
        });
        const importHash = crypto.createHash('sha256').update(payloadForHash).digest('hex');

        const result = await repos.editorial.upsertImportedItem(
          {
            slug,
            stream,
            series,
            category,
            tags,
            title_vi: titleVi,
            title_en: String(raw.title_en || titleVi).trim(),
            excerpt_vi: String(raw.excerpt_vi || ''),
            excerpt_en: String(raw.excerpt_en || raw.excerpt_vi || ''),
            content_vi: String(raw.content_vi || ''),
            content_en: String(raw.content_en || raw.content_vi || ''),
            author,
            read_minutes: readMinutes,
            image_key: safeCover,
            gallery: safeGallery,
            chart_type: safeChartType,
            source_url: safeSourceUrl,
            source_label: safeSourceLabel,
            bulletin_date: bulletinDate || null,
            ordinal,
            contract_month: contractMonth,
            contract_year: contractYear,
            price_value: priceValue,
            price_currency: priceCurrency,
            price_unit: priceUnit,
            market_observations: marketObservations,
            import_hash: importHash,
            overwriteCmsEdited,
            confirmRevision,
          },
          scope
        );

        if (result.action === 'inserted_draft') inserted += 1;
        else if (result.action === 'updated') updated += 1;
        else if (result.action === 'unchanged') {
          unchanged += 1;
          skipped += 1;
        } else if (result.action === 'requires_revision_confirmation') {
          requiresConfirmation += 1;
          skipped += 1;
        } else {
          skipped += 1;
        }
        items.push(result);
      }

      const status = requiresConfirmation > 0 && inserted === 0 && updated === 0 ? 409 : 200;
      return sendJson(res, status, {
        ok: status === 200,
        inserted,
        updated,
        unchanged,
        skipped,
        requiresConfirmation,
        items,
      });
    }

    // 12f. Workflow transition POST /api/admin/journal/:id/workflow
    if (rawAction === 'workflow') {
      if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
      const idStr =
        parsedUrl.searchParams.get('id') ||
        path.match(/^\/api\/admin\/journal\/(\d+)\/workflow$/)?.[1] ||
        '';
      const id = Number(idStr);
      if (!Number.isInteger(id) || id <= 0) {
        return sendJson(res, 400, { ok: false, error: 'Invalid article id' });
      }
      const b = await parseJsonBody();
      if (!b) return sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
      const target = String(b.targetStatus || '').trim().toLowerCase();
      if (!EDITORIAL_WORKFLOW_STATES.has(target)) {
        return sendJson(res, 400, {
          ok: false,
          error: 'Invalid targetStatus. Allowed: draft, qc_pending, published, archived',
        });
      }
      const curRes = await executor.query<{ workflow_status: string; published: boolean }>(
        `SELECT workflow_status, published FROM public.roar_editorial_articles
         WHERE id = $1 AND tenant_id = $2 AND company_id = $3 LIMIT 1`,
        [id, scope.tenantId, scope.companyId]
      );
      const cur = curRes.rows[0];
      if (!cur) return sendJson(res, 404, { ok: false, error: 'Article not found' });
      const currentStatus = EDITORIAL_WORKFLOW_STATES.has(String(cur.workflow_status || '').toLowerCase())
        ? String(cur.workflow_status).toLowerCase()
        : cur.published
          ? 'published'
          : 'draft';
      if (currentStatus === target) {
        return sendJson(res, 200, {
          ok: true,
          id,
          workflow_status: currentStatus,
          published: cur.published ? 1 : 0,
          unchanged: true,
        });
      }
      if ((target === 'published' || currentStatus === 'published') && !auth.canPublish) {
        return sendJson(res, 403, {
          ok: false,
          error: 'publish_posts permission required to publish or unpublish articles',
        });
      }
      if (!EDITORIAL_WORKFLOW_TRANSITIONS[currentStatus]?.has(target)) {
        return sendJson(res, 409, {
          ok: false,
          error: `Invalid transition "${currentStatus}" -> "${target}". Required flow: draft -> qc_pending -> published.`,
          currentStatus,
          targetStatus: target,
        });
      }
      const qcNote = String(b.qc_note || '').trim().slice(0, 500);
      const moved = await repos.editorial.transitionWorkflow(
        id,
        target as 'draft' | 'qc_pending' | 'published' | 'archived',
        auth.caller.email,
        qcNote,
        scope
      );
      if (moved.notFound) return sendJson(res, 404, { ok: false, error: 'Article not found' });
      return sendJson(res, 200, { ok: true, id, ...moved });
    }

    // 12g. Admin update / delete PATCH|DELETE /api/admin/journal/:id
    if (rawAction === 'admin-item') {
      const idStr =
        parsedUrl.searchParams.get('id') ||
        path.match(/^\/api\/admin\/journal\/(\d+)$/)?.[1] ||
        '';
      const id = Number(idStr);
      if (!Number.isInteger(id) || id <= 0) {
        return sendJson(res, 400, { ok: false, error: 'Invalid article id' });
      }
      if (req.method === 'DELETE') {
        const curRes = await executor.query<{ published: boolean; workflow_status: string }>(
          `SELECT published, workflow_status FROM public.roar_editorial_articles
           WHERE id = $1 AND tenant_id = $2 AND company_id = $3 LIMIT 1`,
          [id, scope.tenantId, scope.companyId]
        );
        const cur = curRes.rows[0];
        if (!cur) return sendJson(res, 404, { ok: false, error: 'Article not found' });
        if ((cur.published || cur.workflow_status === 'published') && !auth.canPublish) {
          return sendJson(res, 403, { ok: false, error: 'publish_posts permission required to delete published articles' });
        }
        await executor.query(
          `DELETE FROM public.roar_editorial_articles WHERE id = $1 AND tenant_id = $2 AND company_id = $3`,
          [id, scope.tenantId, scope.companyId]
        );
        return sendJson(res, 200, { ok: true });
      }
      if (req.method !== 'PATCH') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
      const b = await parseJsonBody();
      if (!b) return sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });

      const curRes = await executor.query<Record<string, unknown>>(
        `SELECT * FROM public.roar_editorial_articles
         WHERE id = $1 AND tenant_id = $2 AND company_id = $3 LIMIT 1`,
        [id, scope.tenantId, scope.companyId]
      );
      const existing = curRes.rows[0];
      if (!existing) return sendJson(res, 404, { ok: false, error: 'Article not found' });

      const currentStatus = EDITORIAL_WORKFLOW_STATES.has(String(existing.workflow_status || '').toLowerCase())
        ? String(existing.workflow_status).toLowerCase()
        : existing.published
          ? 'published'
          : 'draft';
      const rawWorkflow = b.workflow_status !== undefined ? String(b.workflow_status || '').trim().toLowerCase() : '';
      let nextWorkflow = currentStatus;
      if (rawWorkflow) {
        if (!EDITORIAL_WORKFLOW_STATES.has(rawWorkflow)) {
          return sendJson(res, 400, { ok: false, error: 'Invalid workflow_status' });
        }
        nextWorkflow = rawWorkflow;
      } else if (b.published !== undefined) {
        nextWorkflow = b.published ? 'published' : 'draft';
      }
      if (nextWorkflow !== currentStatus) {
        if ((nextWorkflow === 'published' || currentStatus === 'published') && !auth.canPublish) {
          return sendJson(res, 403, {
            ok: false,
            error: 'publish_posts permission required to publish or unpublish articles',
          });
        }
        if (!EDITORIAL_WORKFLOW_TRANSITIONS[currentStatus]?.has(nextWorkflow)) {
          return sendJson(res, 409, {
            ok: false,
            error: `Invalid transition "${currentStatus}" -> "${nextWorkflow}".`,
            currentStatus,
            targetStatus: nextWorkflow,
          });
        }
      }

      const nextPublished = nextWorkflow === 'published';
      const nextStream = b.stream !== undefined
        ? normalizeEditorialStream(b.stream)
        : normalizeEditorialStream(existing.stream);
      const nextSlug = b.slug !== undefined
        ? buildCanonicalEditorialSlug({
            stream: nextStream,
            slug: String(b.slug || ''),
            title: String(b.title_vi ?? existing.title_vi ?? ''),
          })
        : String(existing.slug);
      const nextBulletinDate = b.bulletin_date !== undefined
        ? normalizeBulletinDate(b.bulletin_date) || null
        : existing.bulletin_date
          ? String(existing.bulletin_date).slice(0, 10)
          : null;
      const nextOrdinal = b.ordinal !== undefined ? normalizeOrdinal(b.ordinal) : Number(existing.ordinal || 0);

      const nextMarketObservations =
        b.market_observations !== undefined
          ? normalizeMarketObservations(b.market_observations)
          : normalizeMarketObservations(existing.market_observations_json);

      await executor.query(
        `UPDATE public.roar_editorial_articles SET
          slug = $1, stream = $2, series = $3, category = $4, tags_json = $5::jsonb,
          title_vi = $6, title_en = $7, excerpt_vi = $8, excerpt_en = $9,
          content_vi = $10, content_en = $11, author = $12, read_minutes = $13,
          image_key = $14, gallery_json = $15::jsonb, chart_type = $16,
          source_url = $17, source_label = $18,
          bulletin_date = $19::date, ordinal = $20, contract_month = $21, contract_year = $22,
          price_value = $23, price_currency = $24, price_unit = $25,
          market_observations_json = $26::jsonb,
          workflow_status = $27, published = $28,
          published_at = CASE WHEN $28 THEN COALESCE(published_at, NOW()) ELSE published_at END,
          qc_note = $29, cms_edited = TRUE, updated_at = NOW()
         WHERE id = $30 AND tenant_id = $31 AND company_id = $32`,
        [
          nextSlug,
          nextStream,
          b.series !== undefined ? String(b.series || '').trim().slice(0, 80) : String(existing.series || ''),
          b.category !== undefined ? String(b.category || '').trim().slice(0, 80) : String(existing.category || ''),
          JSON.stringify(
            b.tags !== undefined && Array.isArray(b.tags)
              ? b.tags.map((s) => String(s).trim()).filter(Boolean).slice(0, 20)
              : Array.isArray(existing.tags_json)
                ? existing.tags_json
                : []
          ),
          b.title_vi !== undefined ? String(b.title_vi).trim() : String(existing.title_vi || ''),
          b.title_en !== undefined ? String(b.title_en).trim() : String(existing.title_en || ''),
          b.excerpt_vi !== undefined ? String(b.excerpt_vi) : String(existing.excerpt_vi || ''),
          b.excerpt_en !== undefined ? String(b.excerpt_en) : String(existing.excerpt_en || ''),
          b.content_vi !== undefined ? String(b.content_vi) : String(existing.content_vi || ''),
          b.content_en !== undefined ? String(b.content_en) : String(existing.content_en || ''),
          b.author !== undefined ? String(b.author).trim().slice(0, 120) : String(existing.author || ''),
          b.read_minutes !== undefined ? Math.max(1, Math.min(60, Number(b.read_minutes) || 4)) : Number(existing.read_minutes || 4),
          b.image_key !== undefined ? sanitizeCoverRef(b.image_key) : String(existing.image_key || 'hero_roar_coffee'),
          JSON.stringify(b.gallery !== undefined ? sanitizeGalleryList(b.gallery) : existing.gallery_json || []),
          b.chart_type !== undefined ? String(b.chart_type || '').trim().slice(0, 60) : String(existing.chart_type || ''),
          b.source_url !== undefined ? isSafeHttpReferenceUrl(b.source_url) : String(existing.source_url || ''),
          b.source_label !== undefined ? String(b.source_label || '').trim().slice(0, 120) : String(existing.source_label || ''),
          nextBulletinDate,
          nextOrdinal,
          b.contract_month !== undefined ? normalizeContractMonth(b.contract_month) : existing.contract_month,
          b.contract_year !== undefined ? normalizeContractYear(b.contract_year) : existing.contract_year,
          b.price_value !== undefined ? normalizePriceValue(b.price_value) : existing.price_value,
          b.price_currency !== undefined ? String(b.price_currency || 'USD').trim().toUpperCase().slice(0, 10) : String(existing.price_currency || 'USD'),
          b.price_unit !== undefined ? String(b.price_unit || '').trim().slice(0, 40) : String(existing.price_unit || ''),
          JSON.stringify(nextMarketObservations),
          nextWorkflow,
          nextPublished,
          b.qc_note !== undefined ? String(b.qc_note || '').trim().slice(0, 500) : String(existing.qc_note || ''),
          id,
          scope.tenantId,
          scope.companyId,
        ]
      );
      const patchedImageKey =
        b.image_key !== undefined ? sanitizeCoverRef(b.image_key) : String(existing.image_key || '');
      const patchMediaMatch = patchedImageKey.match(/^\/api\/journal\/media\/([a-zA-Z0-9_-]{8,80})$/);
      if (patchMediaMatch) {
        await repos.editorial.linkMediaToArticle(patchMediaMatch[1], id, scope).catch(() => {});
      }
      return sendJson(res, 200, { ok: true, workflow_status: nextWorkflow, published: nextPublished ? 1 : 0 });
    }
  }

  return sendJson(res, 404, { ok: false, error: 'Unknown production route' });
}
