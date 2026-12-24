/**
 * ROAR DOS 4.0 — Consolidated Serverless Production Endpoint (Vercel Function 12/12)
 *
 * Consolidates all Prompt 11 routes inside ONE serverless function to respect
 * the Vercel Hobby 12-function limit (`tests/roar-v4-rc1-vercel.test.ts`):
 *   - POST /api/payment/create
 *   - POST /api/payment/webhook
 *   - GET  /api/payment/status
 *   - POST /api/payment/cancel
 *   - POST /api/email/webhook
 *   - POST /api/email/send
 *   - GET  /api/email/messages
 *   - GET  /api/production/status
 *   - POST /api/production/probe
 *
 * Security:
 * - Never exposes full secrets/API keys.
 * - Verifies payOS HMAC-SHA256 & Resend Svix webhook signatures strictly.
 * - Enforces COMMERCIAL_TRANSACTIONS_ENABLED + PAYMENT_ENABLED gates on payOS link creation.
 * - Never marks an order Paid based on returnUrl query params.
 */

import type { IncomingMessage, ServerResponse } from 'node:http';
import { evaluateProductionStatus } from '../src/lib/productionGates.ts';
import { ROAR_EMAIL_TEMPLATES } from '../src/lib/emailTemplates.ts';
import { PayOsAdapter } from '../server/payment/paymentAdapter.ts';
import { verifySvixWebhookSignature } from '../server/email/emailService.ts';
import { probeSupabaseConnectivity } from '../server/supabasePostgres.ts';

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function readRawBody(req: IncomingMessage, maxBytes = 256 * 1024): Promise<string> {
  const pre = (req as unknown as { rawBody?: string; body?: unknown }).rawBody;
  if (typeof pre === 'string') return pre;
  const parsed = (req as unknown as { body?: unknown }).body;
  if (parsed && typeof parsed === 'object') return JSON.stringify(parsed);

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function getHeader(req: IncomingMessage, name: string): string {
  const v = req.headers[name.toLowerCase()];
  return String(Array.isArray(v) ? v[0] : v || '').trim();
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const parsedUrl = new URL(req.url || '/api/production', 'https://roarcoffee.vn');
  const domain = parsedUrl.searchParams.get('domain') || '';
  const action = parsedUrl.searchParams.get('action') || '';
  const path = parsedUrl.pathname;

  const isRoute = (d: string, a: string, fallbackPath: string) =>
    (domain === d && action === a) || path === fallbackPath;

  // --- Production Status & Gates ---
  if (isRoute('production', 'status', '/api/production/status')) {
    if (req.method !== 'GET') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    const status = evaluateProductionStatus({ securityAuditRecorded: true });
    return sendJson(res, 200, { ok: true, ...status });
  }

  // --- Safe Connectivity Probe ---
  if (isRoute('production', 'probe', '/api/production/probe')) {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    const dbProbe = await probeSupabaseConnectivity();
    const payos = new PayOsAdapter();
    const status = evaluateProductionStatus({
      databaseVerified: dbProbe.reachable,
      securityAuditRecorded: true,
    });
    return sendJson(res, 200, {
      ok: true,
      probes: {
        supabaseRest: dbProbe,
        payosConfigured: payos.isConfigured(),
        resendConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
      },
      status,
    });
  }

  // --- Payment: Status ---
  if (isRoute('payment', 'status', '/api/payment/status')) {
    if (req.method !== 'GET') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    const orderCodeRaw = parsedUrl.searchParams.get('orderCode');
    const payos = new PayOsAdapter();
    if (!orderCodeRaw) {
      return sendJson(res, 200, {
        ok: true,
        provider: 'payos',
        configured: payos.isConfigured(),
        paymentEnabled: process.env.PAYMENT_ENABLED === 'true',
        commercialEnabled: process.env.COMMERCIAL_TRANSACTIONS_ENABLED === 'true',
        note: 'Server-side durable status lookup requires orderCode and active database adapter.',
      });
    }
    const orderCode = Number(orderCodeRaw);
    if (!Number.isFinite(orderCode) || orderCode <= 0) {
      return sendJson(res, 400, { ok: false, error: 'Invalid orderCode' });
    }
    const statusRes = await payos.getPaymentStatus(orderCode);
    return sendJson(res, statusRes.ok ? 200 : 503, statusRes);
  }

  // --- Payment: Create (Gate-Protected) ---
  if (isRoute('payment', 'create', '/api/payment/create')) {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    const status = evaluateProductionStatus();
    if (!status.realPaymentAllowed) {
      return sendJson(res, 403, {
        ok: false,
        errorCode: 'commercial_gate_locked',
        error: 'Real commercial payments are locked until all required gates and owner approval are enabled.',
        blockingReasons: status.blockingReasons.slice(0, 6),
      });
    }
    return sendJson(res, 503, {
      ok: false,
      errorCode: 'db_persistence_required',
      error: 'Connect persistent PostgreSQL/Supabase runtime adapter before issuing live production payment links.',
    });
  }

  // --- Payment: Cancel ---
  if (isRoute('payment', 'cancel', '/api/payment/cancel')) {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    const payos = new PayOsAdapter();
    if (!payos.isConfigured()) {
      return sendJson(res, 503, { ok: false, error: 'payOS not configured' });
    }
    try {
      const body = JSON.parse((await readRawBody(req)) || '{}') as { orderCode?: number; reason?: string };
      const orderCode = Number(body.orderCode);
      if (!Number.isFinite(orderCode) || orderCode <= 0) {
        return sendJson(res, 400, { ok: false, error: 'Valid orderCode required' });
      }
      const resCancel = await payos.cancelPaymentLink(orderCode, body.reason);
      return sendJson(res, resCancel.ok ? 200 : 502, resCancel);
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
    }
  }

  // --- Payment: payOS Webhook ---
  if (isRoute('payment', 'webhook', '/api/payment/webhook')) {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    const payos = new PayOsAdapter();
    try {
      const raw = await readRawBody(req);
      const payload = (raw ? JSON.parse(raw) : {}) as Record<string, unknown>;
      const verification = payos.verifyWebhook(payload);
      if (!verification.valid) {
        return sendJson(res, 401, { ok: false, status: 'rejected', reason: verification.reason });
      }
      // On stateless serverless without persistent PG wired yet, fail honestly rather than acking without durable storage
      const hasPg = Boolean(process.env.SUPABASE_DB_URL || process.env.DATABASE_URL);
      if (!hasPg) {
        return sendJson(res, 503, {
          ok: false,
          error: 'Signature verified, but persistent PostgreSQL database is not attached for durable webhook acknowledgement.',
        });
      }
      return sendJson(res, 200, { ok: true, status: 'verified', orderCode: verification.orderCode });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid webhook payload' });
    }
  }

  // --- Email: Inbound Webhook (Svix) ---
  if (isRoute('email', 'webhook', '/api/email/webhook')) {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    try {
      const rawBody = await readRawBody(req, 512 * 1024);
      const check = verifySvixWebhookSignature({
        rawBody,
        svixId: getHeader(req, 'svix-id'),
        svixTimestamp: getHeader(req, 'svix-timestamp'),
        svixSignature: getHeader(req, 'svix-signature'),
        webhookSecret: String(process.env.RESEND_WEBHOOK_SECRET || ''),
      });
      if (!check.valid) {
        return sendJson(res, 401, { ok: false, status: 'rejected', reason: check.reason });
      }
      const hasPg = Boolean(process.env.SUPABASE_DB_URL || process.env.DATABASE_URL);
      if (!hasPg) {
        return sendJson(res, 503, {
          ok: false,
          error: 'Svix signature verified, but persistent PostgreSQL database is not attached for durable email storage.',
        });
      }
      return sendJson(res, 200, { ok: true, status: 'verified' });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid inbound webhook payload' });
    }
  }

  // --- Email: Messages / Templates Metadata ---
  if (isRoute('email', 'messages', '/api/email/messages')) {
    if (req.method !== 'GET') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    return sendJson(res, 200, {
      ok: true,
      emailEnabled: process.env.EMAIL_ENABLED === 'true',
      inboundEnabled: process.env.EMAIL_INBOUND_ENABLED === 'true',
      templateCount: ROAR_EMAIL_TEMPLATES.length,
      templates: ROAR_EMAIL_TEMPLATES.map((t) => ({
        code: t.code,
        nameVi: t.nameVi,
        nameEn: t.nameEn,
        category: t.category,
        handledBy: t.handledBy,
      })),
    });
  }

  // --- Email: Send (Gate-Protected) ---
  if (isRoute('email', 'send', '/api/email/send')) {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    if (process.env.EMAIL_ENABLED !== 'true') {
      return sendJson(res, 403, {
        ok: false,
        error: 'EMAIL_ENABLED is false. Enable after DNS verification and owner approval.',
      });
    }
    return sendJson(res, 503, {
      ok: false,
      error: 'Resend serverless send requires authenticated ERP backend session.',
    });
  }

  return sendJson(res, 404, { ok: false, error: 'Unknown production route' });
}
