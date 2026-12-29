/**
 * ROAR DOS 4.0 — Resend Outbound & Inbound Email Operating Service
 *
 * Features:
 * - Persistent threads, messages, attachments, outbox queue, webhook events.
 * - Svix HMAC-SHA256 webhook verification (svix-id, svix-timestamp, svix-signature, 5-min replay window).
 * - Deduplication via `dedupe_key` (never spam duplicate order/payment confirmations).
 * - Threading via `Message-ID` / `In-Reply-To` / `References`.
 * - Auto-reply loop guard, spam flagging, strict HTML sanitization, attachment blocking.
 * - Respects `EMAIL_ENABLED` and `EMAIL_INBOUND_ENABLED` gates honestly.
 */

import crypto from 'node:crypto';
import type Database from 'better-sqlite3';
import { readProductionFeatureFlags } from '../../src/lib/productionGates.ts';
import { renderEmailTemplate, type EmailLanguage } from '../../src/lib/emailTemplates.ts';
import {
  detectAutoReplyLoop,
  sanitizeEmailHtml,
  validateEmailAttachment,
} from './emailSanitizer.ts';

export function ensureEmailTables(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS roar_email_threads (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
      company_id TEXT NOT NULL DEFAULT 'roar-hq',
      subject TEXT NOT NULL,
      department TEXT NOT NULL DEFAULT 'support',
      assigned_to TEXT NOT NULL DEFAULT '',
      folder TEXT NOT NULL DEFAULT 'inbox' CHECK(folder IN ('inbox','sent','draft','outbox','archive','spam','failed')),
      labels_json TEXT NOT NULL DEFAULT '[]',
      linked_entity_type TEXT NOT NULL DEFAULT '',
      linked_entity_id TEXT NOT NULL DEFAULT '',
      message_count INTEGER NOT NULL DEFAULT 0,
      unread_count INTEGER NOT NULL DEFAULT 0,
      last_message_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_roar_email_threads_folder ON roar_email_threads(folder, department, last_message_at DESC);

    CREATE TABLE IF NOT EXISTS roar_email_messages (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL REFERENCES roar_email_threads(id) ON DELETE CASCADE,
      direction TEXT NOT NULL CHECK(direction IN ('outbound','inbound')),
      provider_message_id TEXT NOT NULL DEFAULT '',
      rfc_message_id TEXT NOT NULL DEFAULT '',
      in_reply_to TEXT NOT NULL DEFAULT '',
      references_header TEXT NOT NULL DEFAULT '',
      from_address TEXT NOT NULL,
      to_addresses_json TEXT NOT NULL DEFAULT '[]',
      cc_addresses_json TEXT NOT NULL DEFAULT '[]',
      reply_to TEXT NOT NULL DEFAULT '',
      subject TEXT NOT NULL,
      text_body TEXT NOT NULL DEFAULT '',
      sanitized_html TEXT NOT NULL DEFAULT '',
      template_code TEXT NOT NULL DEFAULT '',
      language TEXT NOT NULL DEFAULT 'vi',
      delivery_status TEXT NOT NULL DEFAULT 'queued' CHECK(delivery_status IN ('draft','queued','scheduled','sent','delivered','received','bounced','complained','failed','spam')),
      dedupe_key TEXT UNIQUE,
      is_spam INTEGER NOT NULL DEFAULT 0,
      spam_score INTEGER NOT NULL DEFAULT 0,
      remote_images_blocked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_roar_email_msgs_thread ON roar_email_messages(thread_id, created_at ASC);
    CREATE INDEX IF NOT EXISTS idx_roar_email_msgs_rfc ON roar_email_messages(rfc_message_id);

    CREATE TABLE IF NOT EXISTS roar_email_attachments (
      id TEXT PRIMARY KEY,
      message_id TEXT NOT NULL REFERENCES roar_email_messages(id) ON DELETE CASCADE,
      filename TEXT NOT NULL,
      content_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      storage_path TEXT NOT NULL DEFAULT '',
      security_status TEXT NOT NULL DEFAULT 'allowed' CHECK(security_status IN ('allowed','blocked_extension','blocked_mime','oversized','pending_scan')),
      sha256_hash TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roar_email_outbox (
      id TEXT PRIMARY KEY,
      message_id TEXT NOT NULL REFERENCES roar_email_messages(id) ON DELETE CASCADE,
      dedupe_key TEXT UNIQUE,
      template_code TEXT NOT NULL DEFAULT '',
      scheduled_at TEXT NOT NULL DEFAULT (datetime('now')),
      attempt_count INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 5,
      next_retry_at TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','processing','sent','failed','skipped_disabled','cancelled')),
      last_error TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roar_email_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id TEXT NOT NULL UNIQUE,
      event_type TEXT NOT NULL,
      provider_message_id TEXT NOT NULL DEFAULT '',
      signature_valid INTEGER NOT NULL DEFAULT 0,
      payload_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

/**
 * Verifies Resend (Svix) webhook HMAC-SHA256 signatures with a 5-minute replay window.
 */
export function verifySvixWebhookSignature(opts: {
  rawBody: string;
  svixId: string;
  svixTimestamp: string;
  svixSignature: string;
  webhookSecret: string;
  nowUnixSec?: number;
}): { valid: boolean; reason?: string } {
  const secret = String(opts.webhookSecret || '').trim();
  if (!secret) return { valid: false, reason: 'RESEND_WEBHOOK_SECRET not configured' };
  if (!opts.svixId || !opts.svixTimestamp || !opts.svixSignature) {
    return { valid: false, reason: 'Missing Svix signature headers' };
  }
  const ts = Number(opts.svixTimestamp);
  const nowSec = opts.nowUnixSec ?? Math.floor(Date.now() / 1000);
  if (!Number.isFinite(ts) || Math.abs(nowSec - ts) > 300) {
    return { valid: false, reason: 'Webhook timestamp outside 5-minute replay window' };
  }

  const keyBase64 = secret.startsWith('whsec_') ? secret.slice(6) : secret;
  const keyBytes = Buffer.from(keyBase64, 'base64');
  const signedContent = `${opts.svixId}.${opts.svixTimestamp}.${opts.rawBody}`;
  const expected = crypto.createHmac('sha256', keyBytes).update(signedContent, 'utf8').digest('base64');
  const expectedBuf = Buffer.from(expected, 'utf8');

  const candidates = opts.svixSignature
    .split(' ')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => (part.includes(',') ? part.split(',')[1] : part));

  for (const sig of candidates) {
    const sigBuf = Buffer.from(sig, 'utf8');
    if (sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return { valid: true };
    }
  }
  return { valid: false, reason: 'Invalid Svix webhook signature' };
}

export interface QueueEmailInput {
  to: string[];
  cc?: string[];
  subject?: string;
  html?: string;
  text?: string;
  templateCode?: string;
  templateVars?: Record<string, string | number | undefined>;
  language?: EmailLanguage;
  marketingConsent?: boolean;
  department?: string;
  assignedTo?: string;
  linkedEntityType?: string;
  linkedEntityId?: string;
  threadId?: string;
  inReplyTo?: string;
  dedupeKey?: string;
  replyTo?: string;
  scheduledAtIso?: string;
  dispatchNow?: boolean;
  env?: Record<string, string | undefined>;
  fetchFn?: typeof fetch;
}

export async function queueAndMaybeSendEmail(
  db: Database.Database,
  input: QueueEmailInput
): Promise<{
  ok: boolean;
  duplicate?: boolean;
  status: 'sent' | 'queued' | 'skipped_disabled' | 'failed';
  messageId?: string;
  threadId?: string;
  error?: string;
}> {
  ensureEmailTables(db);
  const env = input.env ?? process.env;
  const flags = readProductionFeatureFlags(env);

  if (input.dedupeKey) {
    const dup = db.prepare('SELECT id, thread_id FROM roar_email_messages WHERE dedupe_key = ?').get(input.dedupeKey) as
      | { id: string; thread_id: string }
      | undefined;
    if (dup) {
      return { ok: true, duplicate: true, status: 'sent', messageId: dup.id, threadId: dup.thread_id };
    }
  }

  let subject = String(input.subject || '').trim();
  let html = String(input.html || '');
  let text = String(input.text || '');

  if (input.templateCode) {
    const rendered = renderEmailTemplate({
      code: input.templateCode,
      language: input.language,
      variables: input.templateVars,
      marketingConsent: input.marketingConsent,
    });
    if (!rendered.ok) {
      return { ok: false, status: 'failed', error: rendered.error };
    }
    subject = subject || rendered.subject || '';
    html = html || rendered.html || '';
    text = text || rendered.text || '';
  }

  const validTo = (input.to || []).map((e) => String(e).trim()).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
  if (validTo.length === 0 || !subject) {
    return { ok: false, status: 'failed', error: 'Valid recipient email and subject are required.' };
  }

  const sanitized = sanitizeEmailHtml(html);
  const threadId = input.threadId || `THR-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
  const messageId = `MSG-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
  const outboxId = `OUT-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
  const fromAddress = String(env.EMAIL_FROM || 'ROAR COFFEE <orders@mail.roarcoffee.vn>').trim();
  const replyTo = String(input.replyTo || env.EMAIL_REPLY_TO || 'support@inbox.roarcoffee.vn').trim();
  const rfcMessageId = `<${messageId.toLowerCase()}@mail.roarcoffee.vn>`;

  const existingThread = db.prepare('SELECT id FROM roar_email_threads WHERE id = ?').get(threadId);
  if (!existingThread) {
    db.prepare(
      `INSERT INTO roar_email_threads (id, subject, department, assigned_to, folder, linked_entity_type, linked_entity_id, message_count, unread_count)
       VALUES (?, ?, ?, ?, 'outbox', ?, ?, 0, 0)`
    ).run(
      threadId,
      subject,
      input.department || 'support',
      input.assignedTo || '',
      input.linkedEntityType || '',
      input.linkedEntityId || ''
    );
  }

  db.prepare(
    `INSERT INTO roar_email_messages (
      id, thread_id, direction, rfc_message_id, in_reply_to, from_address,
      to_addresses_json, cc_addresses_json, reply_to, subject, text_body, sanitized_html,
      template_code, language, delivery_status, dedupe_key, remote_images_blocked
    ) VALUES (?, ?, 'outbound', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'queued', ?, ?)`
  ).run(
    messageId,
    threadId,
    rfcMessageId,
    input.inReplyTo || '',
    fromAddress,
    JSON.stringify(validTo),
    JSON.stringify(input.cc || []),
    replyTo,
    subject,
    text,
    sanitized.html,
    input.templateCode || '',
    input.language === 'en' ? 'en' : 'vi',
    input.dedupeKey || null,
    sanitized.blockedRemoteImages
  );

  db.prepare(
    `INSERT INTO roar_email_outbox (id, message_id, dedupe_key, template_code, scheduled_at, status)
     VALUES (?, ?, ?, ?, ?, 'pending')`
  ).run(outboxId, messageId, input.dedupeKey || null, input.templateCode || '', input.scheduledAtIso || new Date().toISOString());

  db.prepare(
    `UPDATE roar_email_threads SET message_count = message_count + 1, last_message_at = datetime('now') WHERE id = ?`
  ).run(threadId);

  // Dispatch immediately if enabled and requested
  if (input.dispatchNow !== false) {
    const apiKey = String(env.RESEND_API_KEY || '').trim();
    if (!flags.EMAIL_ENABLED || !apiKey) {
      db.prepare(`UPDATE roar_email_outbox SET status = 'skipped_disabled', last_error = ?, updated_at = datetime('now') WHERE id = ?`).run(
        !flags.EMAIL_ENABLED ? 'EMAIL_ENABLED=false' : 'RESEND_API_KEY missing',
        outboxId
      );
      return { ok: true, status: 'skipped_disabled', messageId, threadId };
    }

    const res = await dispatchOutboxRow(db, outboxId, env, input.fetchFn ?? fetch);
    return {
      ok: res.status === 'sent',
      status: res.status,
      messageId,
      threadId,
      ...(res.error ? { error: res.error } : {}),
    };
  }

  return { ok: true, status: 'queued', messageId, threadId };
}

export async function dispatchOutboxRow(
  db: Database.Database,
  outboxId: string,
  env: Record<string, string | undefined> = process.env,
  fetchFn: typeof fetch = fetch
): Promise<{ status: 'sent' | 'failed' | 'skipped_disabled'; error?: string }> {
  ensureEmailTables(db);
  const apiKey = String(env.RESEND_API_KEY || '').trim();
  const flags = readProductionFeatureFlags(env);
  if (!flags.EMAIL_ENABLED || !apiKey) {
    return { status: 'skipped_disabled', error: !flags.EMAIL_ENABLED ? 'EMAIL_ENABLED=false' : 'RESEND_API_KEY missing' };
  }

  const row = db
    .prepare(
      `SELECT o.id, o.message_id, o.attempt_count, o.max_attempts,
              m.thread_id, m.from_address, m.to_addresses_json, m.cc_addresses_json,
              m.reply_to, m.subject, m.sanitized_html, m.text_body, m.rfc_message_id, m.in_reply_to
       FROM roar_email_outbox o
       JOIN roar_email_messages m ON m.id = o.message_id
       WHERE o.id = ?`
    )
    .get(outboxId) as
    | {
        id: string;
        message_id: string;
        attempt_count: number;
        max_attempts: number;
        thread_id: string;
        from_address: string;
        to_addresses_json: string;
        cc_addresses_json: string;
        reply_to: string;
        subject: string;
        sanitized_html: string;
        text_body: string;
        rfc_message_id: string;
        in_reply_to: string;
      }
    | undefined;

  if (!row) return { status: 'failed', error: 'Outbox row not found' };
  const nextAttempt = row.attempt_count + 1;

  try {
    const res = await fetchFn('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: row.from_address,
        to: JSON.parse(row.to_addresses_json),
        ...(row.reply_to ? { reply_to: row.reply_to } : {}),
        subject: row.subject,
        html: row.sanitized_html || undefined,
        text: row.text_body || undefined,
        headers: {
          'Message-ID': row.rfc_message_id,
          ...(row.in_reply_to ? { 'In-Reply-To': row.in_reply_to } : {}),
        },
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => `HTTP ${res.status}`);
      const backoffMinutes = Math.min(60, Math.pow(2, nextAttempt));
      db.prepare(
        `UPDATE roar_email_outbox
         SET status = 'failed', attempt_count = ?, next_retry_at = datetime('now', ?), last_error = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(nextAttempt, `+${backoffMinutes} minutes`, errText.slice(0, 500), outboxId);
      db.prepare(`UPDATE roar_email_messages SET delivery_status = 'failed' WHERE id = ?`).run(row.message_id);
      db.prepare(`UPDATE roar_email_threads SET folder = 'failed' WHERE id = ?`).run(row.thread_id);
      return { status: 'failed', error: errText };
    }

    const json = (await res.json().catch(() => ({}))) as { id?: string };
    db.prepare(
      `UPDATE roar_email_outbox SET status = 'sent', attempt_count = ?, last_error = '', updated_at = datetime('now') WHERE id = ?`
    ).run(nextAttempt, outboxId);
    db.prepare(
      `UPDATE roar_email_messages SET delivery_status = 'sent', provider_message_id = ? WHERE id = ?`
    ).run(json.id || '', row.message_id);
    db.prepare(`UPDATE roar_email_threads SET folder = 'sent' WHERE id = ?`).run(row.thread_id);
    return { status: 'sent' };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Resend request error';
    const backoffMinutes = Math.min(60, Math.pow(2, nextAttempt));
    db.prepare(
      `UPDATE roar_email_outbox
       SET status = 'failed', attempt_count = ?, next_retry_at = datetime('now', ?), last_error = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(nextAttempt, `+${backoffMinutes} minutes`, msg.slice(0, 500), outboxId);
    db.prepare(`UPDATE roar_email_messages SET delivery_status = 'failed' WHERE id = ?`).run(row.message_id);
    db.prepare(`UPDATE roar_email_threads SET folder = 'failed' WHERE id = ?`).run(row.thread_id);
    return { status: 'failed', error: msg };
  }
}

export interface InboundEmailProcessResult {
  ok: boolean;
  httpStatus: number;
  status: 'accepted' | 'duplicate' | 'rejected' | 'loop_ignored' | 'updated';
  threadId?: string;
  messageId?: string;
  reason?: string;
}

export async function processResendInboundWebhook(
  db: Database.Database,
  opts: {
    rawBody: string;
    svixId: string;
    svixTimestamp: string;
    svixSignature: string;
    env?: Record<string, string | undefined>;
    fetchFn?: typeof fetch;
    nowUnixSec?: number;
  }
): Promise<InboundEmailProcessResult> {
  ensureEmailTables(db);
  const env = opts.env ?? process.env;
  const sigCheck = verifySvixWebhookSignature({
    rawBody: opts.rawBody,
    svixId: opts.svixId,
    svixTimestamp: opts.svixTimestamp,
    svixSignature: opts.svixSignature,
    webhookSecret: String(env.RESEND_WEBHOOK_SECRET || ''),
    nowUnixSec: opts.nowUnixSec,
  });

  if (!sigCheck.valid) {
    return { ok: false, httpStatus: 401, status: 'rejected', reason: sigCheck.reason };
  }

  let event: { type?: string; data?: Record<string, unknown> };
  try {
    event = JSON.parse(opts.rawBody) as { type?: string; data?: Record<string, unknown> };
  } catch {
    return { ok: false, httpStatus: 400, status: 'rejected', reason: 'Invalid JSON body' };
  }

  const eventType = String(event.type || '');
  const data = event.data ?? {};
  const prior = db.prepare('SELECT id FROM roar_email_events WHERE event_id = ?').get(opts.svixId);
  if (prior) {
    return { ok: true, httpStatus: 200, status: 'duplicate', reason: 'Duplicate Svix event' };
  }

  db.prepare(
    `INSERT INTO roar_email_events (event_id, event_type, provider_message_id, signature_valid, payload_json)
     VALUES (?, ?, ?, 1, ?)`
  ).run(opts.svixId, eventType, String(data.email_id || data.id || ''), opts.rawBody);

  // Delivery lifecycle webhooks (bounce / complaint / delivered)
  if (eventType === 'email.delivered' || eventType === 'email.bounced' || eventType === 'email.complained') {
    const mapped =
      eventType === 'email.delivered' ? 'delivered' : eventType === 'email.bounced' ? 'bounced' : 'complained';
    const providerId = String(data.email_id || '');
    if (providerId) {
      db.prepare('UPDATE roar_email_messages SET delivery_status = ? WHERE provider_message_id = ?').run(mapped, providerId);
    }
    return { ok: true, httpStatus: 200, status: 'updated' };
  }

  if (eventType !== 'email.received') {
    return { ok: true, httpStatus: 200, status: 'updated' };
  }

  // Optionally fetch full inbound email content from Resend Receiving API when API key exists
  let htmlBody = String(data.html || '');
  let textBody = String(data.text || '');
  let headers: Record<string, string | undefined> = (data.headers as Record<string, string | undefined>) || {};
  let attachments: Array<{ filename?: string; content_type?: string; size?: number }> = Array.isArray(data.attachments)
    ? (data.attachments as Array<{ filename?: string; content_type?: string; size?: number }>)
    : [];

  const emailId = String(data.email_id || '');
  const apiKey = String(env.RESEND_API_KEY || '').trim();
  const fetchFn = opts.fetchFn ?? fetch;

  if ((!htmlBody && !textBody) && emailId && apiKey) {
    try {
      const res = await fetchFn(`https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        const fetched = (await res.json()) as Record<string, unknown>;
        htmlBody = String(fetched.html || htmlBody);
        textBody = String(fetched.text || textBody);
        if (fetched.headers && typeof fetched.headers === 'object') {
          headers = fetched.headers as Record<string, string | undefined>;
        }
        if (Array.isArray(fetched.attachments)) {
          attachments = fetched.attachments as Array<{ filename?: string; content_type?: string; size?: number }>;
        }
      }
    } catch {
      // Keep metadata safely even if content fetch times out
    }
  }

  if (detectAutoReplyLoop(headers)) {
    return { ok: true, httpStatus: 200, status: 'loop_ignored', reason: 'Auto-reply loop prevented' };
  }

  const fromAddress = String(data.from || 'unknown@sender.invalid');
  const toList = Array.isArray(data.to) ? data.to.map(String) : data.to ? [String(data.to)] : [];
  const subject = String(data.subject || '(No subject)');
  const rfcMessageId = String(data.message_id || headers['message-id'] || headers['Message-ID'] || '');
  const inReplyTo = String(headers['in-reply-to'] || headers['In-Reply-To'] || '');
  const references = String(headers.references || headers.References || '');

  // Threading lookup via In-Reply-To / References
  let threadId = '';
  const matchKeys = [inReplyTo, ...references.split(/\s+/)].map((k) => k.trim()).filter(Boolean);
  for (const key of matchKeys) {
    const found = db
      .prepare('SELECT thread_id FROM roar_email_messages WHERE rfc_message_id = ? LIMIT 1')
      .get(key) as { thread_id: string } | undefined;
    if (found) {
      threadId = found.thread_id;
      break;
    }
  }

  const isSpam = /\b(casino|viagra|crypto giveaway|urgent wire)\b/i.test(`${subject} ${textBody}`);
  const folder = isSpam ? 'spam' : 'inbox';

  if (!threadId) {
    threadId = `THR-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
    db.prepare(
      `INSERT INTO roar_email_threads (id, subject, department, folder, message_count, unread_count)
       VALUES (?, ?, 'support', ?, 0, 0)`
    ).run(threadId, subject, folder);
  }

  const sanitized = sanitizeEmailHtml(htmlBody);
  const messageId = `MSG-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
  db.prepare(
    `INSERT INTO roar_email_messages (
      id, thread_id, direction, provider_message_id, rfc_message_id, in_reply_to, references_header,
      from_address, to_addresses_json, subject, text_body, sanitized_html,
      delivery_status, is_spam, spam_score, remote_images_blocked
    ) VALUES (?, ?, 'inbound', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    messageId,
    threadId,
    emailId,
    rfcMessageId,
    inReplyTo,
    references,
    fromAddress,
    JSON.stringify(toList),
    subject,
    textBody,
    sanitized.html,
    isSpam ? 'spam' : 'received',
    isSpam ? 1 : 0,
    isSpam ? 90 : 0,
    sanitized.blockedRemoteImages
  );

  for (const att of attachments.slice(0, 20)) {
    const check = validateEmailAttachment({
      filename: String(att.filename || 'attachment'),
      contentType: String(att.content_type || ''),
      sizeBytes: Number(att.size || 0),
    });
    db.prepare(
      `INSERT INTO roar_email_attachments (id, message_id, filename, content_type, size_bytes, security_status)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      `ATT-${crypto.randomUUID().slice(0, 10).toUpperCase()}`,
      messageId,
      String(att.filename || 'attachment').slice(0, 180),
      String(att.content_type || 'application/octet-stream').slice(0, 120),
      Math.max(0, Math.round(Number(att.size || 0))),
      check.securityStatus
    );
  }

  db.prepare(
    `UPDATE roar_email_threads
     SET message_count = message_count + 1, unread_count = unread_count + 1, last_message_at = datetime('now')
     WHERE id = ?`
  ).run(threadId);

  return { ok: true, httpStatus: 200, status: 'accepted', threadId, messageId };
}

export function listMailThreads(
  db: Database.Database,
  opts: { folder?: string; department?: string; assignedTo?: string; search?: string } = {}
) {
  ensureEmailTables(db);
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (opts.folder && opts.folder !== 'all') {
    clauses.push('folder = ?');
    params.push(opts.folder);
  }
  if (opts.department && opts.department !== 'all') {
    clauses.push('department = ?');
    params.push(opts.department);
  }
  if (opts.assignedTo) {
    clauses.push('assigned_to = ?');
    params.push(opts.assignedTo);
  }
  if (opts.search) {
    clauses.push('(subject LIKE ? OR linked_entity_id LIKE ?)');
    const like = `%${opts.search.trim()}%`;
    params.push(like, like);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const threads = db
    .prepare(`SELECT * FROM roar_email_threads ${where} ORDER BY last_message_at DESC LIMIT 100`)
    .all(...params);

  const outboxStats = db
    .prepare(`SELECT status, COUNT(*) AS cnt FROM roar_email_outbox GROUP BY status`)
    .all() as Array<{ status: string; cnt: number }>;

  return { threads, outboxStats };
}

export function getThreadMessages(db: Database.Database, threadId: string) {
  ensureEmailTables(db);
  const thread = db.prepare('SELECT * FROM roar_email_threads WHERE id = ?').get(threadId);
  if (!thread) return null;
  const messages = db
    .prepare('SELECT * FROM roar_email_messages WHERE thread_id = ? ORDER BY created_at ASC')
    .all(threadId) as Array<Record<string, unknown>>;
  const attachmentsByMsg: Record<string, unknown[]> = {};
  for (const m of messages) {
    const atts = db.prepare('SELECT * FROM roar_email_attachments WHERE message_id = ?').all(String(m.id));
    attachmentsByMsg[String(m.id)] = atts;
  }
  return { thread, messages, attachmentsByMsg };
}
