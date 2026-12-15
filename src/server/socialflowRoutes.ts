import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import type express from 'express';
import type Database from 'better-sqlite3';
import { GoogleGenAI } from '@google/genai';
import type { AuthedRequest } from '../../server/auth.ts';
import {
  buildFallbackRoarSocialContent,
  buildSocialFlowOverviewCharts,
  createInitialSocialFlowSeed,
  evaluateSocialFlowSafetyScore,
  isPrivateOrReservedIp,
  VALID_SOCIALFLOW_PLATFORMS,
  validatePublicHttpsUrlSyntax,
  type SocialFlowAiMode,
  type SocialFlowChannel,
  type SocialFlowInboxItem,
  type SocialFlowPlatform,
  type SocialFlowPost,
} from '../lib/socialflowShared.ts';

interface RegisterSocialFlowDeps {
  requirePermission: (...allowedPerms: string[]) => express.RequestHandler;
  logAudit: (
    actorUserId: number | null,
    actorEmail: string,
    action: string,
    entityType: string,
    entityId: string | number,
    details?: unknown
  ) => void;
  scheduleSnapshotSync: (db: Database.Database) => void;
}

const VALID_CHANNEL_STATUSES = new Set(['active', 'warmup', 'paused']);
const VALID_POST_STATUSES = new Set(['draft', 'pending_approval', 'scheduled', 'published']);
const VALID_INBOX_STATUSES = new Set(['unread', 'replied', 'converted', 'archived']);
const VALID_AI_MODES = new Set<SocialFlowAiMode>(['campaign', 'hooks', 'teleprompter']);

export async function validatePublicHttpsWebhookServer(
  rawUrl: string
): Promise<{ ok: true; normalizedUrl: string } | { ok: false; error: string }> {
  const syntaxCheck = validatePublicHttpsUrlSyntax(rawUrl);
  if (!syntaxCheck.ok) return syntaxCheck;

  let parsed: URL;
  try {
    parsed = new URL(syntaxCheck.normalizedUrl);
  } catch {
    return { ok: false, error: 'URL Webhook không hợp lệ.' };
  }

  try {
    const records = await dns.lookup(parsed.hostname, { all: true });
    if (!records || records.length === 0) {
      return { ok: false, error: 'Không thể phân giải tên miền Webhook.' };
    }
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        return { ok: false, error: 'Tên miền Webhook trỏ tới địa chỉ IP nội bộ hoặc bị chặn bảo mật.' };
      }
    }
  } catch {
    return { ok: false, error: 'Không thể xác minh DNS cho tên miền Webhook.' };
  }

  return { ok: true, normalizedUrl: parsed.toString() };
}

const VALID_WEBHOOK_PURPOSES = new Set(['inbox_lead', 'auto_post_draft', 'all_events']);
const inboundWebhookRateMap = new Map<string, { count: number; resetAt: number }>();
let autoPublishTimerStarted = false;

function generateSecureHexToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString('hex');
}

function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function checkInboundRateLimit(token: string): boolean {
  const now = Date.now();
  const entry = inboundWebhookRateMap.get(token);
  if (!entry || entry.resetAt <= now) {
    inboundWebhookRateMap.set(token, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 60) return false;
  entry.count += 1;
  return true;
}

function recordWebhookDelivery(
  db: Database.Database,
  params: {
    direction: 'inbound' | 'outbound';
    webhookId?: number | null;
    channelId?: number | null;
    eventType: string;
    targetLabel: string;
    statusCode: number;
    ok: boolean;
    summary: string;
    payloadPreview: unknown;
  }
): void {
  try {
    const previewStr =
      typeof params.payloadPreview === 'string'
        ? params.payloadPreview.slice(0, 600)
        : JSON.stringify(params.payloadPreview || {}).slice(0, 600);
    db.prepare(`
      INSERT INTO socialflow_webhook_deliveries (
        direction, webhook_id, channel_id, event_type, target_label,
        status_code, ok, summary, payload_preview
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      params.direction,
      params.webhookId ?? null,
      params.channelId ?? null,
      String(params.eventType || 'event').slice(0, 80),
      String(params.targetLabel || 'ROAR Webhook').slice(0, 140),
      Number(params.statusCode || 200),
      params.ok ? 1 : 0,
      String(params.summary || '').slice(0, 300),
      previewStr
    );
  } catch {
    // non-fatal delivery log error
  }
}

async function dispatchSafeHttpsWebhook(
  webhookUrl: string,
  payload: Record<string, unknown>,
  dbForLog?: Database.Database,
  meta?: { channelId?: number; targetLabel?: string }
): Promise<{ ok: boolean; statusCode?: number; message: string }> {
  const checked = await validatePublicHttpsWebhookServer(webhookUrl);
  if (!checked.ok) {
    if (dbForLog) {
      recordWebhookDelivery(dbForLog, {
        direction: 'outbound',
        channelId: meta?.channelId ?? null,
        eventType: String(payload.event || 'outbound'),
        targetLabel: meta?.targetLabel || 'Outbound Webhook',
        statusCode: 400,
        ok: false,
        summary: checked.error,
        payloadPreview: payload,
      });
    }
    return { ok: false, message: checked.error };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 7000);
  try {
    const bodyText = JSON.stringify(payload);
    const response = await fetch(checked.normalizedUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'ROAR-SocialFlow-Webhook/1.1',
        'X-ROAR-Event': String(payload.event || 'socialflow.event'),
        'X-ROAR-Timestamp': new Date().toISOString(),
      },
      body: bodyText,
      redirect: 'error',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    const result = response.ok
      ? { ok: true, statusCode: response.status, message: `HTTP ${response.status} OK` }
      : { ok: false, statusCode: response.status, message: `Webhook trả về HTTP ${response.status}` };
    if (dbForLog) {
      recordWebhookDelivery(dbForLog, {
        direction: 'outbound',
        channelId: meta?.channelId ?? null,
        eventType: String(payload.event || 'outbound'),
        targetLabel: meta?.targetLabel || checked.normalizedUrl,
        statusCode: response.status,
        ok: result.ok,
        summary: result.message,
        payloadPreview: payload,
      });
    }
    return result;
  } catch (err: any) {
    clearTimeout(timeoutId);
    const message =
      err?.name === 'AbortError'
        ? 'Quá thời gian phản hồi Webhook (7s).'
        : 'Không thể kết nối tới HTTPS Webhook đích.';
    if (dbForLog) {
      recordWebhookDelivery(dbForLog, {
        direction: 'outbound',
        channelId: meta?.channelId ?? null,
        eventType: String(payload.event || 'outbound'),
        targetLabel: meta?.targetLabel || 'Outbound Webhook',
        statusCode: 504,
        ok: false,
        summary: message,
        payloadPreview: payload,
      });
    }
    return { ok: false, message };
  }
}

async function publishDirectToFacebookPage(
  message: string,
  dbForLog?: Database.Database
): Promise<{ ok: boolean; skipped?: boolean; message: string }> {
  const pageId = String(process.env.ROAR_FB_PAGE_ID || '').trim();
  const token = String(process.env.ROAR_FB_PAGE_ACCESS_TOKEN || '').trim();
  if (!pageId || !token) {
    return { ok: false, skipped: true, message: 'Chưa cấu hình ROAR_FB_PAGE_ID / ROAR_FB_PAGE_ACCESS_TOKEN.' };
  }
  if (!/^[A-Za-z0-9._-]{3,80}$/.test(pageId)) {
    return { ok: false, message: 'ROAR_FB_PAGE_ID không hợp lệ.' };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 7000);
  try {
    const form = new URLSearchParams();
    form.set('message', message.slice(0, 5000));
    form.set('access_token', token);
    const res = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(pageId)}/feed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      redirect: 'error',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    const ok = res.ok;
    const msg = ok ? `Đã đăng thẳng lên Facebook Page (HTTP ${res.status})` : `Facebook API trả về HTTP ${res.status}`;
    if (dbForLog) {
      recordWebhookDelivery(dbForLog, {
        direction: 'outbound',
        eventType: 'facebook.direct_publish',
        targetLabel: `Facebook Page (${pageId})`,
        statusCode: res.status,
        ok,
        summary: msg,
        payloadPreview: { preview: message.slice(0, 180) },
      });
    }
    return { ok, message: msg };
  } catch {
    clearTimeout(timeoutId);
    return { ok: false, message: 'Không thể kết nối trực tiếp tới Facebook Graph API.' };
  }
}

async function sendDirectTelegramAlert(
  text: string,
  dbForLog?: Database.Database
): Promise<{ ok: boolean; skipped?: boolean; message: string }> {
  const botToken = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = String(process.env.TELEGRAM_CHAT_ID || '').trim();
  if (!botToken || !chatId) {
    return { ok: false, skipped: true, message: 'Chưa cấu hình TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID.' };
  }
  if (!/^[0-9]{5,20}:[A-Za-z0-9_-]{20,80}$/.test(botToken)) {
    return { ok: false, message: 'TELEGRAM_BOT_TOKEN không đúng định dạng.' };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: text.slice(0, 3800) }),
      redirect: 'error',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    const ok = res.ok;
    const msg = ok ? 'Đã gửi bài sẵn sàng đăng về Telegram Admin' : `Telegram trả về HTTP ${res.status}`;
    if (dbForLog) {
      recordWebhookDelivery(dbForLog, {
        direction: 'outbound',
        eventType: 'telegram.direct_notify',
        targetLabel: 'Telegram Bot ROAR',
        statusCode: res.status,
        ok,
        summary: msg,
        payloadPreview: { preview: text.slice(0, 180) },
      });
    }
    return { ok, message: msg };
  } catch {
    clearTimeout(timeoutId);
    return { ok: false, message: 'Không thể kết nối tới Telegram Bot API.' };
  }
}

function slugifyRoarPostTitle(title: string, postId: number): string {
  const base = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56);
  return `sf-${base || 'roar-post'}-${postId}`;
}

function initSocialFlowTables(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS socialflow_channels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      platform TEXT NOT NULL,
      handle TEXT DEFAULT '',
      followers INTEGER NOT NULL DEFAULT 0,
      daily_reach INTEGER NOT NULL DEFAULT 0,
      engagement_rate REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      cross_share INTEGER NOT NULL DEFAULT 1,
      auto_seeding INTEGER NOT NULL DEFAULT 0,
      webhook_url TEXT DEFAULT '',
      last_webhook_status TEXT DEFAULT 'Chưa cấu hình',
      last_webhook_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS socialflow_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel_id INTEGER DEFAULT NULL,
      platform TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      hashtags TEXT DEFAULT '',
      cta_text TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      scheduled_at TEXT DEFAULT NULL,
      published_at TEXT DEFAULT NULL,
      product_id INTEGER DEFAULT NULL,
      product_name TEXT DEFAULT '',
      promo_code TEXT DEFAULT '',
      article_slug TEXT DEFAULT '',
      safety_score INTEGER NOT NULL DEFAULT 95,
      safety_notes TEXT DEFAULT '',
      webhook_delivery_status TEXT DEFAULT 'pending',
      estimated_reach INTEGER NOT NULL DEFAULT 0,
      created_by TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS socialflow_inbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel_id INTEGER DEFAULT NULL,
      platform TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      sender_handle TEXT DEFAULT '',
      sender_phone TEXT DEFAULT '',
      sender_email TEXT DEFAULT '',
      company_name TEXT DEFAULT '',
      message TEXT NOT NULL,
      intent_tag TEXT DEFAULT '',
      is_hot_lead INTEGER NOT NULL DEFAULT 0,
      lead_score INTEGER NOT NULL DEFAULT 50,
      status TEXT NOT NULL DEFAULT 'unread',
      reply_text TEXT DEFAULT '',
      replied_at TEXT DEFAULT NULL,
      converted_inquiry_id INTEGER DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS socialflow_automations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rule_key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      trigger_type TEXT DEFAULT '',
      action_summary TEXT DEFAULT '',
      enabled INTEGER NOT NULL DEFAULT 1,
      run_count INTEGER NOT NULL DEFAULT 0,
      last_run_at TEXT DEFAULT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS socialflow_campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      season_label TEXT DEFAULT '',
      objective TEXT DEFAULT '',
      description TEXT DEFAULT '',
      recommended_platforms TEXT DEFAULT '',
      linked_promo_code TEXT DEFAULT '',
      linked_product_name TEXT DEFAULT '',
      suggested_copy TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'ready',
      activations_count INTEGER NOT NULL DEFAULT 0,
      last_activated_at TEXT DEFAULT NULL
    );

    CREATE TABLE IF NOT EXISTS socialflow_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT DEFAULT '',
      actor_email TEXT DEFAULT '',
      summary TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ok',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS socialflow_webhooks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      purpose TEXT NOT NULL DEFAULT 'inbox_lead',
      platform TEXT NOT NULL DEFAULT 'facebook_page',
      token TEXT NOT NULL UNIQUE,
      signing_secret TEXT NOT NULL,
      require_signature INTEGER NOT NULL DEFAULT 0,
      enabled INTEGER NOT NULL DEFAULT 1,
      hits_count INTEGER NOT NULL DEFAULT 0,
      last_hit_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS socialflow_webhook_deliveries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      direction TEXT NOT NULL DEFAULT 'inbound',
      webhook_id INTEGER DEFAULT NULL,
      channel_id INTEGER DEFAULT NULL,
      event_type TEXT NOT NULL DEFAULT 'event',
      target_label TEXT DEFAULT '',
      status_code INTEGER NOT NULL DEFAULT 200,
      ok INTEGER NOT NULL DEFAULT 1,
      summary TEXT DEFAULT '',
      payload_preview TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS socialflow_utm_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL DEFAULT 'visit',
      utm_source TEXT NOT NULL DEFAULT 'facebook_page',
      utm_medium TEXT NOT NULL DEFAULT 'social',
      utm_campaign TEXT NOT NULL DEFAULT 'roar_organic',
      promo_code TEXT DEFAULT '',
      revenue_vnd INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const utmCount = (db.prepare('SELECT COUNT(*) as c FROM socialflow_utm_events').get() as { c: number }).c;
  if (utmCount === 0) {
    const insertUtm = db.prepare(`
      INSERT INTO socialflow_utm_events (event_type, utm_source, utm_medium, utm_campaign, promo_code, revenue_vnd)
      VALUES (?, ?, 'social', ?, ?, ?)
    `);
    const baseline: Array<[string, string, string, string, number]> = [
      ['visit', 'facebook_page', 'robusta_honey_batch', 'ROAR15', 0],
      ['visit', 'facebook_page', 'robusta_honey_batch', 'ROAR15', 0],
      ['order', 'facebook_page', 'robusta_honey_batch', 'ROAR15', 1480000],
      ['b2b_inquiry', 'facebook_page', 'b2b_sample_kit', 'B2BPRO', 4500000],
      ['visit', 'tiktok', 'behind_roast_916', 'ROAR15', 0],
      ['order', 'tiktok', 'behind_roast_916', 'ROAR15', 960000],
      ['visit', 'zalo_oa', 'zalo_care_drip_d14', 'ROAR15', 0],
      ['order', 'zalo_oa', 'zalo_care_drip_d14', 'ROAR15', 2250000],
      ['visit', 'instagram', 'arabica_cau_dat_card', 'CAUDAT10', 0],
      ['order', 'instagram', 'arabica_cau_dat_card', 'CAUDAT10', 740000],
    ];
    for (const row of baseline) insertUtm.run(...row);
  }

  const whCount = (db.prepare('SELECT COUNT(*) as c FROM socialflow_webhooks').get() as { c: number }).c;
  if (whCount === 0) {
    db.prepare(`
      INSERT INTO socialflow_webhooks (name, purpose, platform, token, signing_secret, require_signature, enabled)
      VALUES (?, ?, ?, ?, ?, 0, 1)
    `).run(
      'ROAR Lead & Inbox Webhook (Mặc định)',
      'all_events',
      'facebook_page',
      generateSecureHexToken(24),
      generateSecureHexToken(24)
    );
  }

  const seed = createInitialSocialFlowSeed();

  const chCount = (db.prepare('SELECT COUNT(*) as c FROM socialflow_channels').get() as { c: number }).c;
  if (chCount === 0) {
    const insertCh = db.prepare(`
      INSERT INTO socialflow_channels (
        name, platform, handle, followers, daily_reach, engagement_rate,
        status, cross_share, auto_seeding, webhook_url, last_webhook_status, last_webhook_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of seed.channels) {
      insertCh.run(
        c.name,
        c.platform,
        c.handle,
        c.followers,
        c.daily_reach,
        c.engagement_rate,
        c.status,
        c.cross_share,
        c.auto_seeding,
        c.webhook_url,
        c.last_webhook_status,
        c.last_webhook_at
      );
    }
  }

  const postCount = (db.prepare('SELECT COUNT(*) as c FROM socialflow_posts').get() as { c: number }).c;
  if (postCount === 0) {
    const insertPost = db.prepare(`
      INSERT INTO socialflow_posts (
        channel_id, platform, title, content, hashtags, cta_text, status, scheduled_at, published_at,
        product_id, product_name, promo_code, article_slug, safety_score, safety_notes,
        webhook_delivery_status, estimated_reach, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of seed.posts) {
      insertPost.run(
        p.channel_id,
        p.platform,
        p.title,
        p.content,
        p.hashtags,
        p.cta_text,
        p.status,
        p.scheduled_at,
        p.published_at,
        p.product_id,
        p.product_name,
        p.promo_code,
        p.article_slug,
        p.safety_score,
        p.safety_notes,
        p.webhook_delivery_status,
        p.estimated_reach,
        p.created_by
      );
    }
  }

  const inboxCount = (db.prepare('SELECT COUNT(*) as c FROM socialflow_inbox').get() as { c: number }).c;
  if (inboxCount === 0) {
    const insertInbox = db.prepare(`
      INSERT INTO socialflow_inbox (
        channel_id, platform, sender_name, sender_handle, sender_phone, sender_email, company_name,
        message, intent_tag, is_hot_lead, lead_score, status, reply_text, replied_at, converted_inquiry_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const m of seed.inbox) {
      insertInbox.run(
        m.channel_id,
        m.platform,
        m.sender_name,
        m.sender_handle,
        m.sender_phone,
        m.sender_email,
        m.company_name,
        m.message,
        m.intent_tag,
        m.is_hot_lead,
        m.lead_score,
        m.status,
        m.reply_text,
        m.replied_at,
        m.converted_inquiry_id
      );
    }
  }

  const autoCount = (db.prepare('SELECT COUNT(*) as c FROM socialflow_automations').get() as { c: number }).c;
  if (autoCount === 0) {
    const insertAuto = db.prepare(`
      INSERT INTO socialflow_automations (
        rule_key, name, description, trigger_type, action_summary, enabled, run_count, last_run_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const a of seed.automations) {
      insertAuto.run(a.rule_key, a.name, a.description, a.trigger_type, a.action_summary, a.enabled, a.run_count, a.last_run_at);
    }
  }

  const campCount = (db.prepare('SELECT COUNT(*) as c FROM socialflow_campaigns').get() as { c: number }).c;
  if (campCount === 0) {
    const insertCamp = db.prepare(`
      INSERT INTO socialflow_campaigns (
        code, name, season_label, objective, description, recommended_platforms,
        linked_promo_code, linked_product_name, suggested_copy, status, activations_count, last_activated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const cp of seed.campaigns) {
      insertCamp.run(
        cp.code,
        cp.name,
        cp.season_label,
        cp.objective,
        cp.description,
        cp.recommended_platforms,
        cp.linked_promo_code,
        cp.linked_product_name,
        cp.suggested_copy,
        cp.status,
        cp.activations_count,
        cp.last_activated_at
      );
    }
  }

  const logCount = (db.prepare('SELECT COUNT(*) as c FROM socialflow_logs').get() as { c: number }).c;
  if (logCount === 0) {
    const insertLog = db.prepare(`
      INSERT INTO socialflow_logs (action, entity_type, entity_id, actor_email, summary, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const lg of seed.logs) {
      insertLog.run(lg.action, lg.entity_type, lg.entity_id, lg.actor_email, lg.summary, lg.status);
    }
  }
}

function appendSocialFlowLog(
  db: Database.Database,
  action: string,
  entityType: string,
  entityId: string | number,
  actorEmail: string,
  summary: string,
  status: 'ok' | 'warning' | 'error' = 'ok'
): void {
  db.prepare(`
    INSERT INTO socialflow_logs (action, entity_type, entity_id, actor_email, summary, status)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(action, entityType, String(entityId), actorEmail, summary, status);
}

async function generateWithGeminiOrFallback(input: {
  mode: SocialFlowAiMode;
  topic: string;
  objective: string;
  productName?: string;
  productPrice?: string;
  promoCode?: string;
  articleTitle?: string;
}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return buildFallbackRoarSocialContent(input);
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const contextLines = [
      `Thương hiệu: ROAR COFFEE® ("Khơi bản lĩnh. Đậm chất riêng." — Cà phê rang mộc đặc sản Tây Nguyên & nguồn sỉ B2B/Quán).`,
      `Chủ đề: ${input.topic}`,
      `Mục tiêu: ${input.objective}`,
      input.productName ? `Sản phẩm liên kết: ${input.productName} ${input.productPrice || ''}` : '',
      input.promoCode ? `Mã khuyến mãi: ${input.promoCode}` : '',
      input.articleTitle ? `Bài viết ROAR Journal tham khảo: ${input.articleTitle}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    let prompt = '';
    if (input.mode === 'campaign') {
      prompt = `${contextLines}

Hãy viết bộ nội dung chiến dịch đa nền tảng bằng tiếng Việt tự nhiên, sang trọng, chuẩn gu ROAR COFFEE® cho 4 nền tảng: facebook_page, tiktok, instagram, zalo_oa.
Trả về ĐÚNG 1 JSON hợp lệ (không markdown code fence) theo cấu trúc:
{
  "campaignPosts": [
    {
      "platform": "facebook_page" | "tiktok" | "instagram" | "zalo_oa",
      "platformLabel": "string",
      "title": "string",
      "content": "string",
      "hashtags": "string",
      "cta": "string",
      "bestTime": "string"
    }
  ]
}`;
    } else if (input.mode === 'hooks') {
      prompt = `${contextLines}

Hãy tạo 5 mẫu câu mở đầu (Hook) A/B bằng tiếng Việt ấn tượng, không giật tít phản cảm, chuẩn giọng ROAR COFFEE®.
Trả về ĐÚNG 1 JSON hợp lệ (không markdown code fence) theo cấu trúc:
{
  "hooks": [
    {
      "id": "hook-1",
      "angle": "string",
      "hookText": "string",
      "score": 88,
      "estimatedCtr": "4.2%",
      "rationale": "string",
      "recommendedPlatform": "facebook_page" | "tiktok" | "instagram" | "zalo_oa" | "threads"
    }
  ]
}`;
    } else {
      prompt = `${contextLines}

Hãy viết kịch bản video ngắn 40 giây (TikTok / Reels) kèm máy nhắc chữ Teleprompter bằng tiếng Việt chuẩn gu ROAR COFFEE®.
Trả về ĐÚNG 1 JSON hợp lệ (không markdown code fence) theo cấu trúc:
{
  "teleprompter": {
    "title": "string",
    "durationSec": 40,
    "targetPlatform": "tiktok",
    "sections": [
      { "timecode": "00:00 – 00:04", "label": "HOOK", "cue": "[Gợi ý góc quay]", "line": "Lời thoại" }
    ],
    "fullScript": "Toàn bộ lời thoại mượt mà để đọc trên máy nhắc chữ",
    "caption": "Caption đăng kèm",
    "hashtags": "#ROARCoffee ..."
  }
}`;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const rawText = (response.text || '').trim();
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned);

    if (input.mode === 'campaign' && Array.isArray(parsed?.campaignPosts) && parsed.campaignPosts.length > 0) {
      return {
        mode: 'campaign' as const,
        provider: 'gemini' as const,
        model: 'gemini-4-hydrogen',
        campaignPosts: parsed.campaignPosts.map((item: any) => {
          const platform = VALID_SOCIALFLOW_PLATFORMS.has(item.platform) ? item.platform : 'facebook_page';
          const content = String(item.content || '');
          const title = String(item.title || input.topic);
          return {
            platform,
            platformLabel: String(item.platformLabel || platform),
            title,
            content,
            hashtags: String(item.hashtags || '#ROARCoffee'),
            cta: String(item.cta || 'Đặt hàng ngay tại ROAR COFFEE®'),
            bestTime: String(item.bestTime || '08:30 · 20:00'),
            safetyScore: evaluateSocialFlowSafetyScore(content, title).score,
          };
        }),
      };
    }

    if (input.mode === 'hooks' && Array.isArray(parsed?.hooks) && parsed.hooks.length > 0) {
      return {
        mode: 'hooks' as const,
        provider: 'gemini' as const,
        model: 'gemini-4-hydrogen',
        hooks: parsed.hooks.map((h: any, idx: number) => ({
          id: String(h.id || `hook-${idx + 1}`),
          angle: String(h.angle || 'Góc tiếp cận ROAR'),
          hookText: String(h.hookText || ''),
          score: Math.max(60, Math.min(99, Number(h.score || 85))),
          estimatedCtr: String(h.estimatedCtr || '3.8%'),
          rationale: String(h.rationale || ''),
          recommendedPlatform: VALID_SOCIALFLOW_PLATFORMS.has(h.recommendedPlatform)
            ? h.recommendedPlatform
            : 'tiktok',
        })),
      };
    }

    if (input.mode === 'teleprompter' && parsed?.teleprompter?.fullScript) {
      return {
        mode: 'teleprompter' as const,
        provider: 'gemini' as const,
        model: 'gemini-4-hydrogen',
        teleprompter: {
          title: String(parsed.teleprompter.title || `Kịch bản Video: ${input.topic}`),
          durationSec: Math.max(15, Math.min(180, Number(parsed.teleprompter.durationSec || 40))),
          targetPlatform: VALID_SOCIALFLOW_PLATFORMS.has(parsed.teleprompter.targetPlatform)
            ? parsed.teleprompter.targetPlatform
            : 'tiktok',
          sections: Array.isArray(parsed.teleprompter.sections) ? parsed.teleprompter.sections : [],
          fullScript: String(parsed.teleprompter.fullScript),
          caption: String(parsed.teleprompter.caption || input.topic),
          hashtags: String(parsed.teleprompter.hashtags || '#ROARCoffee'),
        },
      };
    }
  } catch (err) {
    console.warn('[SocialFlow AI] Falling back to ROAR local generator:', (err as Error)?.message || err);
  }

  return buildFallbackRoarSocialContent(input);
}

export function registerSocialFlowRoutes(
  app: express.Express,
  db: Database.Database,
  deps: RegisterSocialFlowDeps
): void {
  initSocialFlowTables(db);
  const { requirePermission, logAudit, scheduleSnapshotSync } = deps;

  // 1. GET OVERVIEW
  app.get('/api/admin/socialflow/overview', requirePermission('promotions'), (_req, res) => {
    const channels = db.prepare('SELECT * FROM socialflow_channels ORDER BY id ASC').all() as SocialFlowChannel[];
    const posts = db.prepare('SELECT * FROM socialflow_posts ORDER BY id DESC').all() as SocialFlowPost[];
    const inbox = db.prepare('SELECT * FROM socialflow_inbox ORDER BY is_hot_lead DESC, id DESC').all() as SocialFlowInboxItem[];
    const automations = db.prepare('SELECT * FROM socialflow_automations ORDER BY id ASC').all();
    const campaigns = db.prepare('SELECT * FROM socialflow_campaigns ORDER BY id ASC').all();
    const logs = db.prepare('SELECT * FROM socialflow_logs ORDER BY id DESC LIMIT 40').all();

    const summary = buildSocialFlowOverviewCharts(channels, posts, inbox);
    res.json({
      ...summary,
      channels,
      posts,
      inbox,
      automations,
      campaigns,
      logs,
    });
  });

  // 2. POST AI GENERATE
  app.post('/api/admin/socialflow/ai-generate', requirePermission('promotions'), async (req: AuthedRequest, res) => {
    const body = req.body || {};
    const modeRaw = String(body.mode || 'campaign') as SocialFlowAiMode;
    const mode: SocialFlowAiMode = VALID_AI_MODES.has(modeRaw) ? modeRaw : 'campaign';
    const topic = String(body.topic || '').trim().slice(0, 240);
    const objective = String(body.objective || 'Tăng nhận diện & chuyển đổi đơn hàng').trim().slice(0, 240);

    let productName = String(body.productName || '').trim().slice(0, 160);
    let productPrice = String(body.productPrice || '').trim().slice(0, 60);
    const productId = body.productId ? Number(body.productId) : null;
    if (productId && Number.isFinite(productId)) {
      const prod = db.prepare('SELECT name_vi, price_vnd FROM products WHERE id = ?').get(productId) as any;
      if (prod) {
        productName = prod.name_vi || productName;
        if (prod.price_vnd) productPrice = `${Number(prod.price_vnd).toLocaleString('vi-VN')}₫`;
      }
    }

    let promoCode = String(body.promoCode || '').trim().toUpperCase().slice(0, 40);
    if (!promoCode && body.promoId) {
      const pm = db.prepare('SELECT code FROM promotions WHERE id = ?').get(Number(body.promoId)) as any;
      if (pm?.code) promoCode = String(pm.code);
    }

    let articleTitle = String(body.articleTitle || '').trim().slice(0, 180);
    if (!articleTitle && body.articleSlug) {
      const art = db.prepare('SELECT title_vi FROM journal_articles WHERE slug = ?').get(String(body.articleSlug)) as any;
      if (art?.title_vi) articleTitle = String(art.title_vi);
    }

    const result = await generateWithGeminiOrFallback({
      mode,
      topic: topic || `Chiến dịch ${productName || 'ROAR COFFEE®'}`,
      objective,
      productName,
      productPrice,
      promoCode,
      articleTitle,
    });

    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(
      db,
      'AI_GENERATE',
      'ai_studio',
      mode,
      actorEmail,
      `Tạo nội dung AI (${mode} · ${result.provider === 'gemini' ? 'Gemini' : 'ROAR Engine'}) cho "${topic || productName || 'ROAR'}"`
    );
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_AI_GENERATE', 'socialflow', mode, {
      provider: result.provider,
      productName,
      promoCode,
    });
    scheduleSnapshotSync(db);

    res.json(result);
  });

  // 3. POSTS CRUD
  app.post('/api/admin/socialflow/posts', requirePermission('promotions'), async (req: AuthedRequest, res) => {
    const body = req.body || {};
    const title = String(body.title || '').trim().slice(0, 220);
    const content = String(body.content || '').trim().slice(0, 4000);
    if (!title || !content) {
      res.status(400).json({ error: 'Vui lòng nhập đầy đủ tiêu đề và nội dung bài đăng.' });
      return;
    }

    const channelId = body.channel_id ? Number(body.channel_id) : null;
    let channel: SocialFlowChannel | undefined;
    if (channelId && Number.isFinite(channelId)) {
      channel = db.prepare('SELECT * FROM socialflow_channels WHERE id = ?').get(channelId) as SocialFlowChannel | undefined;
    }

    const rawPlatform = String(body.platform || channel?.platform || 'facebook_page');
    const platform: SocialFlowPlatform = VALID_SOCIALFLOW_PLATFORMS.has(rawPlatform)
      ? (rawPlatform as SocialFlowPlatform)
      : 'facebook_page';
    const rawStatus = String(body.status || 'pending_approval');
    const status = VALID_POST_STATUSES.has(rawStatus) ? rawStatus : 'pending_approval';
    const safety = evaluateSocialFlowSafetyScore(content, title);

    let webhookStatus = status === 'published' ? 'local_only' : 'pending';
    let publishedAt: string | null = status === 'published' ? new Date().toISOString() : null;

    if (status === 'published' && channel?.webhook_url) {
      const dispatch = await dispatchSafeHttpsWebhook(channel.webhook_url, {
        event: 'socialflow.post.published',
        brand: 'ROAR COFFEE',
        channel: { id: channel.id, name: channel.name, platform: channel.platform, handle: channel.handle },
        post: {
          title,
          content,
          hashtags: String(body.hashtags || ''),
          cta: String(body.cta_text || ''),
          promoCode: String(body.promo_code || ''),
          productName: String(body.product_name || ''),
          safetyScore: safety.score,
        },
        sentAt: new Date().toISOString(),
      });
      webhookStatus = dispatch.ok ? `delivered:${dispatch.statusCode || 200}` : `failed:${dispatch.message}`;
    }

    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    const result = db
      .prepare(`
        INSERT INTO socialflow_posts (
          channel_id, platform, title, content, hashtags, cta_text, status, scheduled_at, published_at,
          product_id, product_name, promo_code, article_slug, safety_score, safety_notes,
          webhook_delivery_status, estimated_reach, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        channel ? channel.id : null,
        platform,
        title,
        content,
        String(body.hashtags || '').trim().slice(0, 400),
        String(body.cta_text || '').trim().slice(0, 200),
        status,
        body.scheduled_at ? String(body.scheduled_at).trim() : null,
        publishedAt,
        body.product_id ? Number(body.product_id) : null,
        String(body.product_name || '').trim().slice(0, 180),
        String(body.promo_code || '').trim().toUpperCase().slice(0, 40),
        String(body.article_slug || '').trim().slice(0, 160),
        safety.score,
        safety.flags.join(' '),
        webhookStatus,
        channel ? Math.max(1500, Math.round(Number(channel.daily_reach || 5000) * 0.72)) : 4500,
        actorEmail
      );

    const postId = Number(result.lastInsertRowid);
    const created = db.prepare('SELECT * FROM socialflow_posts WHERE id = ?').get(postId);

    appendSocialFlowLog(
      db,
      status === 'published' ? 'PUBLISH_POST' : 'CREATE_POST',
      'post',
      postId,
      actorEmail,
      `${status === 'published' ? 'Xuất bản' : 'Tạo mới'} bài "${title}" (An toàn: ${safety.score}/100).`
    );
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_CREATE_POST', 'socialflow_post', postId, {
      platform,
      status,
      safetyScore: safety.score,
    });
    scheduleSnapshotSync(db);

    res.status(201).json({ ok: true, post: created, safety });
  });

  app.patch('/api/admin/socialflow/posts/:id', requirePermission('promotions'), async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'ID bài viết không hợp lệ.' });
      return;
    }
    const existing = db.prepare('SELECT * FROM socialflow_posts WHERE id = ?').get(id) as SocialFlowPost | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy bài viết.' });
      return;
    }

    const body = req.body || {};
    const title = body.title !== undefined ? String(body.title).trim().slice(0, 220) : existing.title;
    const content = body.content !== undefined ? String(body.content).trim().slice(0, 4000) : existing.content;
    const hashtags = body.hashtags !== undefined ? String(body.hashtags).trim().slice(0, 400) : existing.hashtags;
    const ctaText = body.cta_text !== undefined ? String(body.cta_text).trim().slice(0, 200) : existing.cta_text;
    const nextChannelId = body.channel_id !== undefined ? (body.channel_id ? Number(body.channel_id) : null) : existing.channel_id;
    const nextPlatformRaw = body.platform !== undefined ? String(body.platform) : existing.platform;
    const nextPlatform = VALID_SOCIALFLOW_PLATFORMS.has(nextPlatformRaw) ? nextPlatformRaw : existing.platform;
    const nextStatusRaw = body.status !== undefined ? String(body.status) : existing.status;
    const nextStatus = VALID_POST_STATUSES.has(nextStatusRaw) ? nextStatusRaw : existing.status;
    const scheduledAt = body.scheduled_at !== undefined ? (body.scheduled_at ? String(body.scheduled_at).trim() : null) : existing.scheduled_at;
    const productName = body.product_name !== undefined ? String(body.product_name).trim().slice(0, 180) : existing.product_name;
    const promoCode = body.promo_code !== undefined ? String(body.promo_code).trim().toUpperCase().slice(0, 40) : existing.promo_code;

    const safety = evaluateSocialFlowSafetyScore(content, title);
    let publishedAt = existing.published_at;
    let webhookDeliveryStatus = existing.webhook_delivery_status;
    let webhookResult: { ok: boolean; message: string } | null = null;

    const transitioningToPublished = nextStatus === 'published' && existing.status !== 'published';
    if (transitioningToPublished) {
      publishedAt = new Date().toISOString();
      const targetChannel = nextChannelId
        ? (db.prepare('SELECT * FROM socialflow_channels WHERE id = ?').get(nextChannelId) as SocialFlowChannel | undefined)
        : (db.prepare('SELECT * FROM socialflow_channels WHERE platform = ? ORDER BY id ASC LIMIT 1').get(nextPlatform) as SocialFlowChannel | undefined);

      if (targetChannel?.webhook_url) {
        const dispatch = await dispatchSafeHttpsWebhook(targetChannel.webhook_url, {
          event: 'socialflow.post.published',
          brand: 'ROAR COFFEE',
          postId: id,
          channel: {
            id: targetChannel.id,
            name: targetChannel.name,
            platform: targetChannel.platform,
            handle: targetChannel.handle,
          },
          post: { title, content, hashtags, ctaText, productName, promoCode, safetyScore: safety.score },
          publishedAt,
        });
        webhookResult = { ok: dispatch.ok, message: dispatch.message };
        webhookDeliveryStatus = dispatch.ok ? `delivered:${dispatch.statusCode || 200}` : `failed:${dispatch.message}`;
        db.prepare('UPDATE socialflow_channels SET last_webhook_status = ?, last_webhook_at = ?, updated_at = datetime(\'now\') WHERE id = ?').run(
          dispatch.ok ? `OK (${dispatch.statusCode || 200})` : dispatch.message,
          publishedAt,
          targetChannel.id
        );
      } else {
        // Zero-Make/Zero-n8n direct server fallback: Facebook Page Graph API & Telegram Bot Alert
        const fullCopy = `${title}\n\n${content}${hashtags ? `\n\n${hashtags}` : ''}`;
        if (nextPlatform === 'facebook_page') {
          const fbRes = await publishDirectToFacebookPage(fullCopy, db);
          if (fbRes.ok) {
            webhookDeliveryStatus = 'direct_facebook_ok';
            webhookResult = { ok: true, message: fbRes.message };
          } else if (!fbRes.skipped) {
            webhookDeliveryStatus = `direct_fb_failed:${fbRes.message}`;
            webhookResult = { ok: false, message: fbRes.message };
          } else {
            const tgRes = await sendDirectTelegramAlert(`📣 [ROAR SocialFlow · ${nextPlatform}]\n\n${fullCopy}`, db);
            webhookDeliveryStatus = tgRes.ok ? 'direct_telegram_sent' : 'local_only';
          }
        } else {
          const tgRes = await sendDirectTelegramAlert(`📣 [ROAR SocialFlow · ${nextPlatform}]\n\n${fullCopy}`, db);
          webhookDeliveryStatus = tgRes.ok ? 'direct_telegram_sent' : 'local_only';
        }
      }
    }

    db.prepare(`
      UPDATE socialflow_posts
      SET channel_id = ?, platform = ?, title = ?, content = ?, hashtags = ?, cta_text = ?,
          status = ?, scheduled_at = ?, published_at = ?, product_name = ?, promo_code = ?,
          safety_score = ?, safety_notes = ?, webhook_delivery_status = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      nextChannelId,
      nextPlatform,
      title,
      content,
      hashtags,
      ctaText,
      nextStatus,
      scheduledAt,
      publishedAt,
      productName,
      promoCode,
      safety.score,
      safety.flags.join(' '),
      webhookDeliveryStatus,
      id
    );

    const updated = db.prepare('SELECT * FROM socialflow_posts WHERE id = ?').get(id);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(
      db,
      transitioningToPublished ? 'PUBLISH_POST' : 'UPDATE_POST',
      'post',
      id,
      actorEmail,
      `${transitioningToPublished ? 'Xuất bản' : 'Cập nhật'} bài "${title}" → ${nextStatus} (An toàn ${safety.score}/100${webhookResult ? ` · Webhook: ${webhookResult.message}` : ''}).`,
      webhookResult && !webhookResult.ok ? 'warning' : 'ok'
    );
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_UPDATE_POST', 'socialflow_post', id, {
      status: nextStatus,
      safetyScore: safety.score,
      webhookDeliveryStatus,
    });
    scheduleSnapshotSync(db);

    res.json({ ok: true, post: updated, safety, webhookResult });
  });

  app.delete('/api/admin/socialflow/posts/:id', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id, title FROM socialflow_posts WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy bài viết để xóa.' });
      return;
    }
    db.prepare('DELETE FROM socialflow_posts WHERE id = ?').run(id);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(db, 'DELETE_POST', 'post', id, actorEmail, `Đã xóa bài viết "${existing.title}".`, 'warning');
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_DELETE_POST', 'socialflow_post', id, { title: existing.title });
    scheduleSnapshotSync(db);
    res.json({ ok: true, id });
  });

  // 4. CHANNELS CRUD & TEST WEBHOOK
  app.post('/api/admin/socialflow/channels', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const body = req.body || {};
    const name = String(body.name || '').trim().slice(0, 140);
    const platformRaw = String(body.platform || 'facebook_page').trim();
    if (!name) {
      res.status(400).json({ error: 'Vui lòng nhập tên kênh.' });
      return;
    }
    if (!VALID_SOCIALFLOW_PLATFORMS.has(platformRaw)) {
      res.status(400).json({ error: 'Nền tảng kênh không hợp lệ.' });
      return;
    }

    const webhookUrl = String(body.webhook_url || '').trim();
    if (webhookUrl) {
      const check = validatePublicHttpsUrlSyntax(webhookUrl);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }
    }

    const statusRaw = String(body.status || 'active');
    const status = VALID_CHANNEL_STATUSES.has(statusRaw) ? statusRaw : 'active';
    const followers = Math.max(0, Math.round(Number(body.followers || 0)));
    const dailyReach = Math.max(0, Math.round(Number(body.daily_reach || 0)));
    const engagementRate = Math.max(0, Math.min(100, Number(body.engagement_rate ?? 4.5)));

    const result = db
      .prepare(`
        INSERT INTO socialflow_channels (
          name, platform, handle, followers, daily_reach, engagement_rate,
          status, cross_share, auto_seeding, webhook_url, last_webhook_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        name,
        platformRaw,
        String(body.handle || '').trim().slice(0, 120),
        followers,
        dailyReach,
        engagementRate,
        status,
        body.cross_share === false || body.cross_share === 0 ? 0 : 1,
        body.auto_seeding === true || body.auto_seeding === 1 ? 1 : 0,
        webhookUrl,
        webhookUrl ? 'Đã lưu · Chưa ping' : 'Chưa cấu hình'
      );

    const id = Number(result.lastInsertRowid);
    const created = db.prepare('SELECT * FROM socialflow_channels WHERE id = ?').get(id);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(db, 'CREATE_CHANNEL', 'channel', id, actorEmail, `Thêm kênh mới "${name}" (${platformRaw}).`);
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_CREATE_CHANNEL', 'socialflow_channel', id, { name, platform: platformRaw });
    scheduleSnapshotSync(db);

    res.status(201).json({ ok: true, channel: created });
  });

  app.patch('/api/admin/socialflow/channels/:id', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM socialflow_channels WHERE id = ?').get(id) as SocialFlowChannel | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy kênh kết nối.' });
      return;
    }

    const body = req.body || {};
    const name = body.name !== undefined ? String(body.name).trim().slice(0, 140) : existing.name;
    if (!name) {
      res.status(400).json({ error: 'Tên kênh không được để trống.' });
      return;
    }

    const platformRaw = body.platform !== undefined ? String(body.platform).trim() : existing.platform;
    if (!VALID_SOCIALFLOW_PLATFORMS.has(platformRaw)) {
      res.status(400).json({ error: 'Nền tảng kênh không hợp lệ.' });
      return;
    }

    const webhookUrl = body.webhook_url !== undefined ? String(body.webhook_url).trim() : existing.webhook_url;
    if (webhookUrl) {
      const check = validatePublicHttpsUrlSyntax(webhookUrl);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }
    }

    const statusRaw = body.status !== undefined ? String(body.status) : existing.status;
    const status = VALID_CHANNEL_STATUSES.has(statusRaw) ? statusRaw : existing.status;
    const handle = body.handle !== undefined ? String(body.handle).trim().slice(0, 120) : existing.handle;
    const followers = body.followers !== undefined ? Math.max(0, Math.round(Number(body.followers || 0))) : existing.followers;
    const dailyReach = body.daily_reach !== undefined ? Math.max(0, Math.round(Number(body.daily_reach || 0))) : existing.daily_reach;
    const engagementRate =
      body.engagement_rate !== undefined
        ? Math.max(0, Math.min(100, Number(body.engagement_rate || 0)))
        : existing.engagement_rate;
    const crossShare =
      body.cross_share !== undefined ? (body.cross_share === true || Number(body.cross_share) === 1 ? 1 : 0) : existing.cross_share;
    const autoSeeding =
      body.auto_seeding !== undefined ? (body.auto_seeding === true || Number(body.auto_seeding) === 1 ? 1 : 0) : existing.auto_seeding;
    const lastWebhookStatus =
      body.webhook_url !== undefined
        ? webhookUrl
          ? 'Đã cập nhật · Chưa ping'
          : 'Chưa cấu hình'
        : existing.last_webhook_status;

    db.prepare(`
      UPDATE socialflow_channels
      SET name = ?, platform = ?, handle = ?, followers = ?, daily_reach = ?, engagement_rate = ?,
          status = ?, cross_share = ?, auto_seeding = ?, webhook_url = ?, last_webhook_status = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(
      name,
      platformRaw,
      handle,
      followers,
      dailyReach,
      engagementRate,
      status,
      crossShare,
      autoSeeding,
      webhookUrl,
      lastWebhookStatus,
      id
    );

    const updated = db.prepare('SELECT * FROM socialflow_channels WHERE id = ?').get(id);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(db, 'UPDATE_CHANNEL', 'channel', id, actorEmail, `Cập nhật kênh "${name}" (${status}).`);
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_UPDATE_CHANNEL', 'socialflow_channel', id, { name, status });
    scheduleSnapshotSync(db);

    res.json({ ok: true, channel: updated });
  });

  app.delete('/api/admin/socialflow/channels/:id', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id, name FROM socialflow_channels WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy kênh để xóa.' });
      return;
    }
    db.prepare('UPDATE socialflow_posts SET channel_id = NULL WHERE channel_id = ?').run(id);
    db.prepare('UPDATE socialflow_inbox SET channel_id = NULL WHERE channel_id = ?').run(id);
    db.prepare('DELETE FROM socialflow_channels WHERE id = ?').run(id);

    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(db, 'DELETE_CHANNEL', 'channel', id, actorEmail, `Đã xóa kênh "${existing.name}".`, 'warning');
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_DELETE_CHANNEL', 'socialflow_channel', id, { name: existing.name });
    scheduleSnapshotSync(db);

    res.json({ ok: true, id });
  });

  app.post('/api/admin/socialflow/channels/:id/test-webhook', requirePermission('promotions'), async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM socialflow_channels WHERE id = ?').get(id) as SocialFlowChannel | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy kênh kết nối.' });
      return;
    }

    const candidateUrl = String(req.body?.webhook_url ?? existing.webhook_url ?? '').trim();
    const check = await validatePublicHttpsWebhookServer(candidateUrl);
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }

    const dispatch = await dispatchSafeHttpsWebhook(check.normalizedUrl, {
      event: 'socialflow.webhook.ping',
      brand: 'ROAR COFFEE',
      channelId: existing.id,
      channelName: existing.name,
      platform: existing.platform,
      handle: existing.handle,
      timestamp: new Date().toISOString(),
    });

    const nowIso = new Date().toISOString();
    const statusLabel = dispatch.ok ? `OK (${dispatch.statusCode || 200})` : `Lỗi: ${dispatch.message}`;
    db.prepare(`
      UPDATE socialflow_channels
      SET webhook_url = ?, last_webhook_status = ?, last_webhook_at = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(check.normalizedUrl, statusLabel, nowIso, id);

    const updated = db.prepare('SELECT * FROM socialflow_channels WHERE id = ?').get(id);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(
      db,
      'TEST_WEBHOOK',
      'channel',
      id,
      actorEmail,
      `Ping Webhook kênh "${existing.name}": ${statusLabel}.`,
      dispatch.ok ? 'ok' : 'warning'
    );
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_TEST_WEBHOOK', 'socialflow_channel', id, {
      ok: dispatch.ok,
      statusLabel,
    });
    scheduleSnapshotSync(db);

    res.status(dispatch.ok ? 200 : 502).json({
      ok: dispatch.ok,
      message: dispatch.message,
      statusCode: dispatch.statusCode,
      channel: updated,
    });
  });

  // 5. INBOX REPLY & CONVERT TO B2B INQUIRY
  app.patch('/api/admin/socialflow/inbox/:id', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM socialflow_inbox WHERE id = ?').get(id) as SocialFlowInboxItem | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy tin nhắn hộp thư.' });
      return;
    }

    const body = req.body || {};
    const replyText = body.reply_text !== undefined ? String(body.reply_text).trim().slice(0, 2000) : existing.reply_text;
    const rawStatus = body.status !== undefined ? String(body.status) : replyText ? 'replied' : existing.status;
    const nextStatus = VALID_INBOX_STATUSES.has(rawStatus) ? rawStatus : existing.status;
    const repliedAt = replyText ? new Date().toISOString() : existing.replied_at;

    db.prepare(`
      UPDATE socialflow_inbox
      SET reply_text = ?, status = ?, replied_at = ?
      WHERE id = ?
    `).run(replyText, nextStatus, repliedAt, id);

    const updated = db.prepare('SELECT * FROM socialflow_inbox WHERE id = ?').get(id);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(
      db,
      'REPLY_INBOX',
      'inbox',
      id,
      actorEmail,
      `Cập nhật phản hồi tin nhắn từ "${existing.sender_name}" (${nextStatus}).`
    );
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_UPDATE_INBOX', 'socialflow_inbox', id, { status: nextStatus });
    scheduleSnapshotSync(db);

    res.json({ ok: true, item: updated });
  });

  app.post('/api/admin/socialflow/inbox/:id/convert-lead', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const item = db.prepare('SELECT * FROM socialflow_inbox WHERE id = ?').get(id) as SocialFlowInboxItem | undefined;
    if (!item) {
      res.status(404).json({ error: 'Không tìm thấy tin nhắn để chuyển đổi Lead B2B.' });
      return;
    }
    if (item.converted_inquiry_id) {
      res.json({ ok: true, alreadyConverted: true, inquiryId: item.converted_inquiry_id, item });
      return;
    }

    const body = req.body || {};
    const validInquiryTypes = new Set([
      'sample_request',
      'green_quotation',
      'wholesale_partner',
      'horeca',
      'oem_private_label',
      'export_inquiry',
      'corporate_gifting',
      'contact',
    ]);
    const guessedType =
      item.intent_tag.toLowerCase().includes('quà')
        ? 'corporate_gifting'
        : item.intent_tag.toLowerCase().includes('oem')
          ? 'oem_private_label'
          : 'wholesale_partner';
    const inquiryType = validInquiryTypes.has(String(body.inquiry_type || '')) ? String(body.inquiry_type) : guessedType;

    const companyName = String(body.company_name || item.company_name || `Lead từ ${item.platform}`).trim();
    const contactName = String(body.contact_name || item.sender_name).trim();
    const email = String(body.email || item.sender_email || `${item.sender_handle.replace(/[^a-zA-Z0-9]/g, '') || 'sociallead'}@socialflow.roar.vn`)
      .trim()
      .toLowerCase();
    const phone = String(body.phone || item.sender_phone || 'Chưa cập nhật').trim();
    const estimatedVolume = String(body.estimated_volume || item.intent_tag || 'Cần tư vấn sản lượng').trim();
    const message = `[Chuyển từ SocialFlow · ${item.platform} · ${item.sender_handle}] ${item.message}`;

    const insertRes = db
      .prepare(`
        INSERT INTO b2b_inquiries (
          inquiry_type, company_name, contact_name, email, phone, country,
          business_type, product_sku, packaging_option, estimated_volume, message, status, admin_notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?)
      `)
      .run(
        inquiryType,
        companyName,
        contactName,
        email,
        phone,
        'Vietnam',
        'SocialFlow Hot Lead',
        '',
        '',
        estimatedVolume,
        message,
        `Lead score: ${item.lead_score}/100 · Chuyển tự động từ SocialFlow Hub`
      );

    const inquiryId = Number(insertRes.lastInsertRowid);
    db.prepare(`
      UPDATE socialflow_inbox
      SET status = 'converted', converted_inquiry_id = ?
      WHERE id = ?
    `).run(inquiryId, id);

    const updated = db.prepare('SELECT * FROM socialflow_inbox WHERE id = ?').get(id);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(
      db,
      'CONVERT_B2B_LEAD',
      'b2b_inquiry',
      inquiryId,
      actorEmail,
      `Chuyển Hot Lead "${contactName}" (${companyName}) thành Yêu cầu B2B #${inquiryId}.`
    );
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_CONVERT_B2B', 'b2b_inquiries', inquiryId, {
      inboxId: id,
      companyName,
      contactName,
    });
    scheduleSnapshotSync(db);

    res.status(201).json({ ok: true, inquiryId, item: updated });
  });

  // 6. AUTOMATIONS TOGGLE & RUN
  app.patch('/api/admin/socialflow/automations/:id', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM socialflow_automations WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy kịch bản tự động hóa.' });
      return;
    }
    const enabled = req.body?.enabled !== undefined ? (req.body.enabled ? 1 : 0) : existing.enabled ? 0 : 1;
    db.prepare('UPDATE socialflow_automations SET enabled = ?, updated_at = datetime(\'now\') WHERE id = ?').run(enabled, id);
    const updated = db.prepare('SELECT * FROM socialflow_automations WHERE id = ?').get(id);

    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(
      db,
      'TOGGLE_AUTOMATION',
      'automation',
      id,
      actorEmail,
      `${enabled ? 'Bật' : 'Tắt'} kịch bản "${existing.name}".`
    );
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_TOGGLE_AUTOMATION', 'socialflow_automation', id, { enabled });
    scheduleSnapshotSync(db);

    res.json({ ok: true, automation: updated });
  });

  app.post('/api/admin/socialflow/automations/:id/run', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM socialflow_automations WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy kịch bản tự động hóa.' });
      return;
    }
    const nowIso = new Date().toISOString();
    db.prepare(`
      UPDATE socialflow_automations
      SET run_count = run_count + 1, last_run_at = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(nowIso, id);

    const updated = db.prepare('SELECT * FROM socialflow_automations WHERE id = ?').get(id);
    const activeChannels = (db.prepare("SELECT COUNT(*) as c FROM socialflow_channels WHERE status = 'active'").get() as { c: number }).c;
    const hotLeads = (db.prepare('SELECT COUNT(*) as c FROM socialflow_inbox WHERE is_hot_lead = 1').get() as { c: number }).c;
    const summary = `Chạy thử "${existing.name}" thành công · Quét ${activeChannels} kênh hoạt động & ${hotLeads} Hot Lead.`;

    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(db, 'RUN_AUTOMATION', 'automation', id, actorEmail, summary);
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_RUN_AUTOMATION', 'socialflow_automation', id, { summary });
    scheduleSnapshotSync(db);

    res.json({ ok: true, summary, automation: updated });
  });

  // 7. SEASONAL CAMPAIGNS ACTIVATE
  app.post('/api/admin/socialflow/campaigns/:id/activate', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const campaign = db.prepare('SELECT * FROM socialflow_campaigns WHERE id = ?').get(id) as any;
    if (!campaign) {
      res.status(404).json({ error: 'Không tìm thấy chiến dịch mùa vụ.' });
      return;
    }

    const platforms = String(campaign.recommended_platforms || 'facebook_page')
      .split(',')
      .map((s: string) => s.trim())
      .filter((s: string) => VALID_SOCIALFLOW_PLATFORMS.has(s));
    const primaryPlatform = (platforms[0] || 'facebook_page') as SocialFlowPlatform;
    const channel = db
      .prepare('SELECT * FROM socialflow_channels WHERE platform = ? ORDER BY id ASC LIMIT 1')
      .get(primaryPlatform) as SocialFlowChannel | undefined;

    const nowIso = new Date().toISOString();
    const nextDayIso = `${new Date(Date.now() + 86400000).toISOString().slice(0, 10)}T09:00`;
    const safety = evaluateSocialFlowSafetyScore(campaign.suggested_copy || campaign.description, campaign.name);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';

    const postRes = db
      .prepare(`
        INSERT INTO socialflow_posts (
          channel_id, platform, title, content, hashtags, cta_text, status, scheduled_at,
          product_name, promo_code, safety_score, safety_notes, webhook_delivery_status, estimated_reach, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, 'pending_approval', ?, ?, ?, ?, ?, 'pending', ?, ?)
      `)
      .run(
        channel ? channel.id : null,
        primaryPlatform,
        `[Chiến dịch] ${campaign.name}`,
        campaign.suggested_copy || campaign.description,
        `#ROARCoffee #${campaign.linked_promo_code || 'ROAR15'} #${campaign.code}`,
        `Nhận ưu đãi ${campaign.linked_promo_code || 'ROAR15'} ngay`,
        nextDayIso,
        campaign.linked_product_name || '',
        campaign.linked_promo_code || '',
        safety.score,
        safety.flags.join(' '),
        channel ? Math.max(4000, Math.round(Number(channel.daily_reach || 8000) * 0.85)) : 8000,
        actorEmail
      );

    const postId = Number(postRes.lastInsertRowid);
    db.prepare(`
      UPDATE socialflow_campaigns
      SET status = 'active', activations_count = activations_count + 1, last_activated_at = ?
      WHERE id = ?
    `).run(nowIso, id);

    const updatedCampaign = db.prepare('SELECT * FROM socialflow_campaigns WHERE id = ?').get(id);
    const createdPost = db.prepare('SELECT * FROM socialflow_posts WHERE id = ?').get(postId);

    appendSocialFlowLog(
      db,
      'ACTIVATE_CAMPAIGN',
      'campaign',
      id,
      actorEmail,
      `Kích hoạt chiến dịch "${campaign.name}" và tạo bài chờ duyệt #${postId} trên ${primaryPlatform}.`
    );
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_ACTIVATE_CAMPAIGN', 'socialflow_campaign', id, {
      postId,
      campaignCode: campaign.code,
    });
    scheduleSnapshotSync(db);

    res.status(201).json({ ok: true, campaign: updatedCampaign, post: createdPost });
  });

  // 8. LEAD HUNTER -> DIRECT PUSH TO ROAR B2B INQUIRIES
  app.post('/api/admin/socialflow/leads/push-b2b', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const body = req.body || {};
    const contactName = String(body.contact_name || body.fullName || '').trim().slice(0, 140);
    const companyName = String(body.company_name || body.companyName || '').trim().slice(0, 180);
    const message = String(body.message || body.interest || '').trim().slice(0, 2000);
    if (!contactName || !message) {
      res.status(400).json({ error: 'Thiếu tên liên hệ hoặc nhu cầu khách hàng.' });
      return;
    }

    const validTypes = new Set([
      'sample_request',
      'green_quotation',
      'wholesale_partner',
      'horeca',
      'oem_private_label',
      'export_inquiry',
      'corporate_gifting',
      'contact',
    ]);
    const segment = String(body.segment || '');
    const defaultType =
      segment === 'gift_b2b' ? 'corporate_gifting' : segment === 'office_corp' ? 'horeca' : 'wholesale_partner';
    const inquiryType = validTypes.has(String(body.inquiry_type || '')) ? String(body.inquiry_type) : defaultType;
    const email = String(body.email || `${contactName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'lead'}@socialflow.roar.vn`)
      .trim()
      .toLowerCase();
    const phone = String(body.phone || 'Chưa cập nhật').trim().slice(0, 40);
    const city = String(body.city || 'Vietnam').trim().slice(0, 80);
    const score = Math.max(0, Math.min(100, Number(body.score || 85)));

    const insertRes = db
      .prepare(`
        INSERT INTO b2b_inquiries (
          inquiry_type, company_name, contact_name, email, phone, country,
          business_type, product_sku, packaging_option, estimated_volume, message, status, admin_notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?)
      `)
      .run(
        inquiryType,
        companyName || contactName,
        contactName,
        email,
        phone,
        city,
        'SocialFlow Lead Hunter',
        '',
        '',
        String(body.sourceGroup || 'Lead Hunter B2B').slice(0, 120),
        `[Lead Hunter · ${String(body.sourceGroup || 'SocialFlow')}] ${message}`,
        `[KANBAN:new_lead] Lead score: ${score}/100 · Đẩy từ SocialFlow Lead Hunter`
      );

    const inquiryId = Number(insertRes.lastInsertRowid);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(
      db,
      'LEAD_HUNTER_PUSH_B2B',
      'b2b_inquiry',
      inquiryId,
      actorEmail,
      `Đẩy Lead Hunter "${contactName}" (${companyName || city} · ${score}đ) vào B2B ROAR #${inquiryId}.`
    );
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_LEAD_HUNTER_B2B', 'b2b_inquiries', inquiryId, {
      contactName,
      companyName,
      score,
    });
    scheduleSnapshotSync(db);

    res.status(201).json({ ok: true, inquiryId });
  });

  // 9. 1-CLICK FULL-FUNNEL PLAYBOOK LAUNCHER (3 SCHEDULED MULTI-PLATFORM POSTS)
  app.post('/api/admin/socialflow/playbook/launch', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const body = req.body || {};
    const playbookTitle = String(body.title || 'Phễu Full-Funnel ROAR COFFEE®').trim().slice(0, 160);
    const productName = String(body.productName || 'ROAR Robusta Honey Buôn Ma Thuột').trim().slice(0, 160);
    const promoCode = String(body.promoCode || 'ROAR15').trim().toUpperCase().slice(0, 40);
    const goal = String(body.goal || 'Tăng đơn bán lẻ & Lead chủ quán B2B').trim().slice(0, 180);

    const generated = buildFallbackRoarSocialContent({
      mode: 'campaign',
      topic: playbookTitle,
      objective: goal,
      productName,
      promoCode,
    });
    const batch = (generated.campaignPosts || []).slice(0, 3);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    const createdIds: number[] = [];

    const insertPost = db.prepare(`
      INSERT INTO socialflow_posts (
        channel_id, platform, title, content, hashtags, cta_text, status, scheduled_at,
        product_name, promo_code, safety_score, safety_notes, webhook_delivery_status, estimated_reach, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?, ?, ?, 'pending', ?, ?)
    `);

    batch.forEach((item, idx) => {
      const ch = db
        .prepare('SELECT * FROM socialflow_channels WHERE platform = ? ORDER BY id ASC LIMIT 1')
        .get(item.platform) as SocialFlowChannel | undefined;
      const dayIso = new Date(Date.now() + (idx + 1) * 86400000).toISOString().slice(0, 10);
      const safety = evaluateSocialFlowSafetyScore(item.content, item.title);
      const r = insertPost.run(
        ch ? ch.id : null,
        item.platform,
        `[Phễu ngày ${idx + 1}] ${item.title}`,
        item.content,
        item.hashtags,
        item.cta,
        `${dayIso}T09:00`,
        productName,
        promoCode,
        safety.score,
        safety.flags.join(' '),
        ch ? Math.max(3000, Math.round(Number(ch.daily_reach || 6000) * 0.78)) : 6000,
        actorEmail
      );
      createdIds.push(Number(r.lastInsertRowid));
    });

    appendSocialFlowLog(
      db,
      'LAUNCH_PLAYBOOK',
      'playbook',
      createdIds.join(','),
      actorEmail,
      `Kích hoạt 1-Click Playbook "${playbookTitle}" → tự động lên lịch ${createdIds.length} bài đa kênh gắn mã ${promoCode}.`
    );
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_LAUNCH_PLAYBOOK', 'socialflow_posts', createdIds.join(','), {
      playbookTitle,
      productName,
      promoCode,
    });
    scheduleSnapshotSync(db);

    res.status(201).json({ ok: true, createdCount: createdIds.length, postIds: createdIds });
  });

  // ============================================================================
  // 10. BUILT-IN ROAR WEBHOOK STUDIO (INBOUND RECEIVER + MANAGEMENT + AUTO-CRON)
  // ============================================================================
  const processInboundPayload = (
    hook: any,
    payload: Record<string, any>,
    sourceLabel: string
  ): { ok: boolean; action: string; entityId: number | null; summary: string } => {
    const rawEvent = String(payload.event || '').trim().toLowerCase();
    const effectiveMode =
      hook.purpose === 'all_events'
        ? rawEvent === 'post' || rawEvent === 'draft'
          ? 'auto_post_draft'
          : rawEvent === 'ping'
          ? 'ping'
          : 'inbox_lead'
        : hook.purpose;

    const rawPlatform = String(payload.platform || hook.platform || 'facebook_page');
    const platform: SocialFlowPlatform = VALID_SOCIALFLOW_PLATFORMS.has(rawPlatform)
      ? (rawPlatform as SocialFlowPlatform)
      : 'facebook_page';

    const nowIso = new Date().toISOString();
    db.prepare('UPDATE socialflow_webhooks SET hits_count = hits_count + 1, last_hit_at = ? WHERE id = ?').run(
      nowIso,
      hook.id
    );

    if (effectiveMode === 'ping') {
      const summary = String(payload.summary || `Ping thành công tới "${hook.name}" (${sourceLabel}).`).slice(0, 220);
      recordWebhookDelivery(db, {
        direction: 'inbound',
        webhookId: hook.id,
        eventType: 'ping',
        targetLabel: hook.name,
        statusCode: 200,
        ok: true,
        summary,
        payloadPreview: payload,
      });
      return { ok: true, action: 'ping', entityId: null, summary };
    }

    if (effectiveMode === 'auto_post_draft') {
      const title = String(payload.title || payload.subject || 'Bài đăng tự động từ Webhook ROAR').trim().slice(0, 220);
      const content = String(
        payload.content || payload.message || payload.body || 'Nội dung nhận qua ROAR Inbound Webhook chờ admin duyệt.'
      )
        .trim()
        .slice(0, 4000);
      const hashtags = String(payload.hashtags || '#ROARCoffee #CaPheRangMoc #SocialFlow').trim().slice(0, 400);
      const promoCode = String(payload.promo_code || payload.promoCode || '').trim().toUpperCase().slice(0, 40);
      const productName = String(payload.product_name || payload.productName || '').trim().slice(0, 180);
      const safety = evaluateSocialFlowSafetyScore(content, title);

      const ch = db
        .prepare('SELECT * FROM socialflow_channels WHERE platform = ? ORDER BY id ASC LIMIT 1')
        .get(platform) as SocialFlowChannel | undefined;

      const r = db
        .prepare(`
          INSERT INTO socialflow_posts (
            channel_id, platform, title, content, hashtags, cta_text, status, scheduled_at,
            product_name, promo_code, safety_score, safety_notes, webhook_delivery_status, estimated_reach, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, 'pending_approval', ?, ?, ?, ?, ?, 'inbound_received', ?, ?)
        `)
        .run(
          ch ? ch.id : null,
          platform,
          title,
          content,
          hashtags,
          String(payload.cta_text || 'Đặt ngay tại ROAR COFFEE®').slice(0, 180),
          payload.scheduled_at ? String(payload.scheduled_at).trim() : `${new Date(Date.now() + 86400000).toISOString().slice(0, 10)}T09:00`,
          productName,
          promoCode,
          safety.score,
          safety.flags.join(' '),
          ch ? Math.max(2500, Math.round(Number(ch.daily_reach || 5000) * 0.72)) : 5000,
          `webhook:${hook.name}`
        );

      const postId = Number(r.lastInsertRowid);
      const summary = `Webhook "${hook.name}" đã tạo bài chờ duyệt #${postId}: "${title}" (An toàn ${safety.score}/100).`;
      appendSocialFlowLog(db, 'WEBHOOK_INBOUND_POST', 'post', postId, 'webhook@roarcoffee.vn', summary);
      recordWebhookDelivery(db, {
        direction: 'inbound',
        webhookId: hook.id,
        eventType: 'post.draft_created',
        targetLabel: hook.name,
        statusCode: 201,
        ok: true,
        summary,
        payloadPreview: payload,
      });
      scheduleSnapshotSync(db);
      return { ok: true, action: 'post_created', entityId: postId, summary };
    }

    // Default: inbox_lead
    const senderName = String(payload.sender_name || payload.name || payload.fullName || 'Khách từ Webhook')
      .trim()
      .slice(0, 120);
    const message = String(payload.message || payload.comment || payload.text || 'Khách vừa để lại thông tin qua Webhook.')
      .trim()
      .slice(0, 2000);
    const phoneMatch = message.match(/(?:\+84|0)[35789]\d{8}/);
    const senderPhone = String(payload.sender_phone || payload.phone || (phoneMatch ? phoneMatch[0] : ''))
      .trim()
      .slice(0, 40);
    const senderEmail = String(payload.sender_email || payload.email || '').trim().slice(0, 140);
    const companyName = String(payload.company_name || payload.company || '').trim().slice(0, 140);
    const isHotLead =
      Boolean(senderPhone) ||
      /sỉ|b2b|mở quán|báo giá|mẫu thử|kg|cà phê máy|đại lý|chiết khấu|quán/i.test(`${message} ${companyName}`);
    const leadScore = isHotLead ? (senderPhone ? 92 : 84) : 60;
    const intentTag = isHotLead ? 'Hot Lead B2B (Webhook)' : 'Khách hỏi thông tin';

    const r = db
      .prepare(`
        INSERT INTO socialflow_inbox (
          platform, sender_name, sender_handle, sender_phone, sender_email, company_name,
          message, intent_tag, is_hot_lead, lead_score, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unread')
      `)
      .run(
        platform,
        senderName,
        String(payload.sender_handle || sourceLabel).slice(0, 80),
        senderPhone,
        senderEmail,
        companyName,
        message,
        intentTag,
        isHotLead ? 1 : 0,
        leadScore
      );

    const inboxId = Number(r.lastInsertRowid);
    const summary = `Webhook "${hook.name}" nhận ${isHotLead ? 'Hot Lead' : 'tin nhắn'} từ "${senderName}" (${senderPhone || 'chưa có SĐT'}) → Hộp thư #${inboxId}.`;
    appendSocialFlowLog(db, 'WEBHOOK_INBOUND_LEAD', 'inbox', inboxId, 'webhook@roarcoffee.vn', summary);
    recordWebhookDelivery(db, {
      direction: 'inbound',
      webhookId: hook.id,
      eventType: isHotLead ? 'lead.hot_received' : 'inbox.message_received',
      targetLabel: hook.name,
      statusCode: 201,
      ok: true,
      summary,
      payloadPreview: payload,
    });
    scheduleSnapshotSync(db);
    return { ok: true, action: 'inbox_created', entityId: inboxId, summary };
  };

  const publishDueScheduledPosts = async (actorEmail: string): Promise<{ publishedCount: number; postIds: number[] }> => {
    const now = new Date();
    const candidates = db
      .prepare(`SELECT * FROM socialflow_posts WHERE status = 'scheduled' AND scheduled_at IS NOT NULL AND scheduled_at != ''`)
      .all() as SocialFlowPost[];

    const publishedIds: number[] = [];
    for (const post of candidates) {
      const scheduledDate = new Date(post.scheduled_at || '');
      if (Number.isNaN(scheduledDate.getTime()) || scheduledDate.getTime() > now.getTime()) {
        continue;
      }

      const publishedAt = new Date().toISOString();
      const targetChannel = post.channel_id
        ? (db.prepare('SELECT * FROM socialflow_channels WHERE id = ?').get(post.channel_id) as SocialFlowChannel | undefined)
        : (db
            .prepare('SELECT * FROM socialflow_channels WHERE platform = ? ORDER BY id ASC LIMIT 1')
            .get(post.platform) as SocialFlowChannel | undefined);

      let webhookDeliveryStatus = 'local_only';
      if (targetChannel?.webhook_url) {
        const dispatch = await dispatchSafeHttpsWebhook(
          targetChannel.webhook_url,
          {
            event: 'socialflow.post.auto_published',
            brand: 'ROAR COFFEE',
            postId: post.id,
            channel: {
              id: targetChannel.id,
              name: targetChannel.name,
              platform: targetChannel.platform,
              handle: targetChannel.handle,
            },
            post: {
              title: post.title,
              content: post.content,
              hashtags: post.hashtags,
              ctaText: post.cta_text,
              productName: post.product_name,
              promoCode: post.promo_code,
              safetyScore: post.safety_score,
            },
            publishedAt,
          },
          db,
          { channelId: targetChannel.id, targetLabel: targetChannel.name }
        );
        webhookDeliveryStatus = dispatch.ok ? `delivered:${dispatch.statusCode || 200}` : `failed:${dispatch.message}`;
        db.prepare(`UPDATE socialflow_channels SET last_webhook_status = ?, last_webhook_at = ?, updated_at = datetime('now') WHERE id = ?`).run(
          dispatch.ok ? `Auto OK (${dispatch.statusCode || 200})` : dispatch.message,
          publishedAt,
          targetChannel.id
        );
      }

      db.prepare(`
        UPDATE socialflow_posts
        SET status = 'published', published_at = ?, webhook_delivery_status = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(publishedAt, webhookDeliveryStatus, post.id);

      appendSocialFlowLog(
        db,
        'AUTO_PUBLISH_CRON',
        'post',
        post.id,
        actorEmail,
        `Tự động xuất bản bài đến giờ "${post.title}" (${webhookDeliveryStatus}).`
      );
      publishedIds.push(post.id);
    }

    if (publishedIds.length > 0) {
      scheduleSnapshotSync(db);
    }
    return { publishedCount: publishedIds.length, postIds: publishedIds };
  };

  // Start lightweight 60-second Auto-Publish Scheduler on server
  if (!autoPublishTimerStarted) {
    autoPublishTimerStarted = true;
    const timer = setInterval(() => {
      publishDueScheduledPosts('cron@roarcoffee.vn').catch(() => {});
    }, 60_000);
    if (typeof timer.unref === 'function') timer.unref();
  }

  // Public Inbound Webhook Receiver (Token + Optional HMAC-SHA256 / Secret Verification)
  app.post('/api/webhooks/socialflow/in/:token', (req, res) => {
    const token = String(req.params.token || '').trim();
    if (!/^[a-f0-9]{24,96}$/i.test(token)) {
      res.status(401).json({ error: 'Token Webhook không hợp lệ.' });
      return;
    }
    if (!checkInboundRateLimit(token)) {
      res.status(429).json({ error: 'Vượt giới hạn tốc độ 60 yêu cầu/phút cho Webhook này.' });
      return;
    }

    const hook = db.prepare('SELECT * FROM socialflow_webhooks WHERE token = ?').get(token) as any;
    if (!hook || Number(hook.enabled) !== 1) {
      res.status(404).json({ error: 'Webhook không tồn tại hoặc đang tạm tắt.' });
      return;
    }

    const headerSecret = String(req.headers['x-roar-secret'] || '').trim();
    const headerSig = String(req.headers['x-roar-signature'] || '').trim();
    if (Number(hook.require_signature) === 1) {
      let verified = false;
      if (headerSecret && safeTimingEqual(headerSecret, String(hook.signing_secret))) {
        verified = true;
      } else if (headerSig) {
        const expected = `sha256=${crypto
          .createHmac('sha256', String(hook.signing_secret))
          .update(JSON.stringify(req.body || {}))
          .digest('hex')}`;
        verified = safeTimingEqual(headerSig, expected);
      }
      if (!verified) {
        recordWebhookDelivery(db, {
          direction: 'inbound',
          webhookId: hook.id,
          eventType: 'auth_failed',
          targetLabel: hook.name,
          statusCode: 401,
          ok: false,
          summary: 'Từ chối yêu cầu: sai khóa X-ROAR-Secret hoặc chữ ký X-ROAR-Signature.',
          payloadPreview: { note: 'Unauthorized webhook attempt' },
        });
        res.status(401).json({ error: 'Xác thực chữ ký / khóa bí mật Webhook thất bại.' });
        return;
      }
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const outcome = processInboundPayload(hook, body, 'external_webhook');
    res.status(201).json(outcome);
  });

  // Admin: List Built-In Webhooks + Delivery Logs
  app.get('/api/admin/socialflow/webhooks', requirePermission('promotions'), (_req: AuthedRequest, res) => {
    const webhooks = db.prepare('SELECT * FROM socialflow_webhooks ORDER BY id DESC').all();
    const deliveries = db.prepare('SELECT * FROM socialflow_webhook_deliveries ORDER BY id DESC LIMIT 30').all();
    const scheduled = db
      .prepare(`SELECT scheduled_at FROM socialflow_posts WHERE status = 'scheduled' AND scheduled_at IS NOT NULL`)
      .all() as Array<{ scheduled_at: string }>;
    const nowMs = Date.now();
    const dueScheduledCount = scheduled.filter((p) => {
      const t = new Date(p.scheduled_at).getTime();
      return !Number.isNaN(t) && t <= nowMs;
    }).length;
    res.json({
      webhooks,
      deliveries,
      autoSchedulerActive: autoPublishTimerStarted,
      dueScheduledCount,
    });
  });

  // Admin: Create new Built-In ROAR Webhook Endpoint
  app.post('/api/admin/socialflow/webhooks', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const body = req.body || {};
    const name = String(body.name || '').trim().slice(0, 120);
    if (!name) {
      res.status(400).json({ error: 'Vui lòng nhập tên Webhook.' });
      return;
    }
    const rawPurpose = String(body.purpose || 'inbox_lead');
    const purpose = VALID_WEBHOOK_PURPOSES.has(rawPurpose) ? rawPurpose : 'inbox_lead';
    const rawPlatform = String(body.platform || 'facebook_page');
    const platform = VALID_SOCIALFLOW_PLATFORMS.has(rawPlatform) ? rawPlatform : 'facebook_page';
    const requireSignature = body.require_signature ? 1 : 0;

    const token = generateSecureHexToken(24);
    const signingSecret = generateSecureHexToken(24);
    const r = db
      .prepare(`
        INSERT INTO socialflow_webhooks (name, purpose, platform, token, signing_secret, require_signature, enabled)
        VALUES (?, ?, ?, ?, ?, ?, 1)
      `)
      .run(name, purpose, platform, token, signingSecret, requireSignature);

    const id = Number(r.lastInsertRowid);
    const created = db.prepare('SELECT * FROM socialflow_webhooks WHERE id = ?').get(id);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(db, 'CREATE_WEBHOOK', 'webhook', id, actorEmail, `Tạo ROAR Webhook "${name}" (${purpose}).`);
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_CREATE_WEBHOOK', 'socialflow_webhooks', id, { name, purpose });
    res.status(201).json({ ok: true, webhook: created });
  });

  // Admin: Update / Toggle / Rotate Secret on Built-In ROAR Webhook
  app.patch('/api/admin/socialflow/webhooks/:id', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'ID Webhook không hợp lệ.' });
      return;
    }
    const existing = db.prepare('SELECT * FROM socialflow_webhooks WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy Webhook.' });
      return;
    }
    const body = req.body || {};
    const enabled = body.enabled !== undefined ? (body.enabled ? 1 : 0) : existing.enabled;
    const requireSignature =
      body.require_signature !== undefined ? (body.require_signature ? 1 : 0) : existing.require_signature;
    const signingSecret = body.rotateSecret ? generateSecureHexToken(24) : existing.signing_secret;

    db.prepare('UPDATE socialflow_webhooks SET enabled = ?, require_signature = ?, signing_secret = ? WHERE id = ?').run(
      enabled,
      requireSignature,
      signingSecret,
      id
    );
    const updated = db.prepare('SELECT * FROM socialflow_webhooks WHERE id = ?').get(id);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_UPDATE_WEBHOOK', 'socialflow_webhooks', id, {
      enabled,
      requireSignature,
      rotated: Boolean(body.rotateSecret),
    });
    res.json({ ok: true, webhook: updated });
  });

  // Admin: Delete Built-In ROAR Webhook
  app.delete('/api/admin/socialflow/webhooks/:id', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'ID Webhook không hợp lệ.' });
      return;
    }
    const existing = db.prepare('SELECT * FROM socialflow_webhooks WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy Webhook.' });
      return;
    }
    db.prepare('DELETE FROM socialflow_webhooks WHERE id = ?').run(id);
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(db, 'DELETE_WEBHOOK', 'webhook', id, actorEmail, `Đã thu hồi ROAR Webhook "${existing.name}".`);
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_DELETE_WEBHOOK', 'socialflow_webhooks', id, { name: existing.name });
    res.json({ ok: true, deletedId: id });
  });

  // Admin: 1-Click Live Test Fire Inbound Webhook (safe internal simulation, zero SSRF)
  app.post('/api/admin/socialflow/webhooks/:id/simulate', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'ID Webhook không hợp lệ.' });
      return;
    }
    const hook = db.prepare('SELECT * FROM socialflow_webhooks WHERE id = ?').get(id) as any;
    if (!hook) {
      res.status(404).json({ error: 'Không tìm thấy Webhook.' });
      return;
    }
    const mode = String(req.body?.event || (hook.purpose === 'auto_post_draft' ? 'post' : 'lead'));
    const samplePayload =
      mode === 'post'
        ? {
            event: 'post',
            platform: hook.platform || 'facebook_page',
            title: '[Webhook Auto] Mẻ rang Robusta Honey Buôn Ma Thuột vừa xuất xưởng',
            content:
              'Hương cacao đắng nhẹ kết hợp hậu vị ngọt mật ong đặc trưng. Dành riêng cho quán pha máy cần crema dày và ổn định mỗi sáng.',
            hashtags: '#ROARCoffee #RobustaHoney #CaPhePhaMay #SocialFlow',
            promo_code: 'ROAR15',
            product_name: 'ROAR Robusta Honey Buôn Ma Thuột',
          }
        : {
            event: 'lead',
            platform: hook.platform || 'facebook_page',
            sender_name: 'Anh Minh Quân — Quán Cà Phê Đồi Thông',
            sender_phone: '0918456789',
            company_name: 'Đồi Thông Espresso Bar',
            message: 'Chào ROAR, quán mình ở Đà Lạt đang dùng ~50kg/tháng, cho xin bảng giá sỉ và mẫu thử 250g nhé!',
          };

    const outcome = processInboundPayload(hook, samplePayload, 'admin_test_fire');
    res.status(201).json(outcome);
  });

  // Admin: 1-Click Run Due Scheduled Posts Publisher Now
  app.post('/api/admin/socialflow/scheduler/run-due', requirePermission('promotions'), async (req: AuthedRequest, res) => {
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    const result = await publishDueScheduledPosts(actorEmail);
    res.json({ ok: true, ...result });
  });

  // Admin: Safe boolean status of Zero-Make / Zero-n8n Direct Connectors (never exposes secrets)
  app.get('/api/admin/socialflow/direct-connectors', requirePermission('promotions'), (_req: AuthedRequest, res) => {
    res.json({
      journalSyncReady: true,
      oneClickCopyReady: true,
      facebookPageDirect: Boolean(
        String(process.env.ROAR_FB_PAGE_ID || '').trim() && String(process.env.ROAR_FB_PAGE_ACCESS_TOKEN || '').trim()
      ),
      telegramDirect: Boolean(
        String(process.env.TELEGRAM_BOT_TOKEN || '').trim() && String(process.env.TELEGRAM_CHAT_ID || '').trim()
      ),
    });
  });

  // Admin: 1-Click Sync SocialFlow Post straight to ROAR Website Journal (Blog) — zero external tools
  app.post('/api/admin/socialflow/posts/:id/sync-journal', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'ID bài viết không hợp lệ.' });
      return;
    }
    const post = db.prepare('SELECT * FROM socialflow_posts WHERE id = ?').get(id) as SocialFlowPost | undefined;
    if (!post) {
      res.status(404).json({ error: 'Không tìm thấy bài viết SocialFlow.' });
      return;
    }

    const slug = post.article_slug && post.article_slug.trim() ? post.article_slug.trim() : slugifyRoarPostTitle(post.title, post.id);
    const excerpt = post.content.replace(/\s+/g, ' ').trim().slice(0, 180);
    const fullArticleVi = `${post.content}\n\n${post.cta_text ? `**${post.cta_text}**\n` : ''}${
      post.promo_code ? `Mã ưu đãi áp dụng trực tiếp tại cửa hàng ROAR COFFEE®: **${post.promo_code}**\n` : ''
    }${post.hashtags ? `\n${post.hashtags}` : ''}`;

    const existingArt = db.prepare('SELECT id FROM journal_articles WHERE slug = ?').get(slug) as { id: number } | undefined;
    if (existingArt) {
      db.prepare(`
        UPDATE journal_articles
        SET title_vi = ?, title_en = ?, excerpt_vi = ?, excerpt_en = ?, content_vi = ?, content_en = ?,
            published = 1, cms_edited = 1
        WHERE id = ?
      `).run(post.title, post.title, excerpt, excerpt, fullArticleVi, fullArticleVi, existingArt.id);
    } else {
      db.prepare(`
        INSERT INTO journal_articles (
          slug, category, tags_json, title_vi, title_en, excerpt_vi, excerpt_en,
          content_vi, content_en, author, read_minutes, image_key, gallery_json, chart_type, cms_edited, published
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 3, ?, '[]', '', 1, 1)
      `).run(
        slug,
        'ROAR Story',
        JSON.stringify(['SocialFlow', post.platform, post.promo_code || 'ROAR'].filter(Boolean)),
        post.title,
        post.title,
        excerpt,
        excerpt,
        fullArticleVi,
        fullArticleVi,
        'ROAR Editorial · SocialFlow',
        'hero_roast'
      );
    }

    const publishedAt = post.published_at || new Date().toISOString();
    db.prepare(`
      UPDATE socialflow_posts
      SET article_slug = ?, status = 'published', published_at = ?, webhook_delivery_status = 'synced_roar_journal', updated_at = datetime('now')
      WHERE id = ?
    `).run(slug, publishedAt, post.id);

    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    appendSocialFlowLog(
      db,
      'SYNC_ROAR_JOURNAL',
      'post',
      post.id,
      actorEmail,
      `Đã đăng trực tiếp bài "${post.title}" lên Blog ROAR Journal (/journal/${slug}) không cần Make/n8n.`
    );
    logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_SYNC_JOURNAL', 'journal_articles', slug, { postId: post.id });
    scheduleSnapshotSync(db);

    res.status(201).json({ ok: true, slug, url: `/journal/${slug}` });
  });

  // ============================================================================
  // 11. UTM ATTRIBUTION, UGC 5-STAR/COMMUNITY RADAR, INVENTORY RADAR & GOLDEN-HOUR AUTOFILL
  // ============================================================================
  const utmRateMap = new Map<string, { count: number; resetAt: number }>();

  // Public Storefront UTM Visit & Order/B2B Conversion Tracker
  app.post('/api/socialflow/track-utm', (req, res) => {
    const ipKey = String(req.ip || 'anon').slice(0, 64);
    const now = Date.now();
    const rate = utmRateMap.get(ipKey);
    if (!rate || rate.resetAt <= now) {
      utmRateMap.set(ipKey, { count: 1, resetAt: now + 60_000 });
    } else if (rate.count >= 120) {
      res.status(429).json({ ok: false });
      return;
    } else {
      rate.count += 1;
    }

    const body = req.body || {};
    const rawEvent = String(body.event_type || 'visit');
    const eventType = ['visit', 'order', 'b2b_inquiry'].includes(rawEvent) ? rawEvent : 'visit';
    const utmSource = String(body.utm_source || 'socialflow').trim().toLowerCase().slice(0, 60) || 'socialflow';
    const utmMedium = String(body.utm_medium || 'social').trim().toLowerCase().slice(0, 60) || 'social';
    const utmCampaign = String(body.utm_campaign || 'roar_organic').trim().slice(0, 80) || 'roar_organic';
    const promoCode = String(body.promo_code || '').trim().toUpperCase().slice(0, 40);
    const revenueVnd = Math.max(0, Math.min(500_000_000, Math.round(Number(body.revenue_vnd || 0) || 0)));

    db.prepare(`
      INSERT INTO socialflow_utm_events (event_type, utm_source, utm_medium, utm_campaign, promo_code, revenue_vnd)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(eventType, utmSource, utmMedium, utmCampaign, promoCode, revenueVnd);

    res.status(201).json({ ok: true });
  });

  // Admin: Unified SocialFlow Intelligence (UTM Attribution + UGC 5-Star/Community + Inventory/Fresh Roast Radar)
  app.get('/api/admin/socialflow/intelligence', requirePermission('promotions'), (_req: AuthedRequest, res) => {
    // 1. UTM Attribution Breakdown
    const utmRows = db
      .prepare(`
        SELECT utm_source, utm_campaign, promo_code,
          SUM(CASE WHEN event_type = 'visit' THEN 1 ELSE 0 END) AS visits,
          SUM(CASE WHEN event_type = 'order' THEN 1 ELSE 0 END) AS orders_count,
          SUM(CASE WHEN event_type = 'b2b_inquiry' THEN 1 ELSE 0 END) AS b2b_leads,
          SUM(revenue_vnd) AS revenue_vnd
        FROM socialflow_utm_events
        GROUP BY utm_source, utm_campaign, promo_code
        ORDER BY revenue_vnd DESC, visits DESC
        LIMIT 20
      `)
      .all() as Array<{
      utm_source: string;
      utm_campaign: string;
      promo_code: string;
      visits: number;
      orders_count: number;
      b2b_leads: number;
      revenue_vnd: number;
    }>;

    // Also count real ROAR orders matching active SocialFlow promo codes
    let livePromoOrdersRevenue = 0;
    let livePromoOrdersCount = 0;
    try {
      const promoStats = db
        .prepare(`
          SELECT COUNT(*) as c, COALESCE(SUM(total_vnd), 0) as rev
          FROM orders
          WHERE status NOT IN ('Cancelled', 'Returned') AND voucher_code IS NOT NULL AND voucher_code != ''
        `)
        .get() as { c: number; rev: number };
      livePromoOrdersCount = Number(promoStats?.c || 0);
      livePromoOrdersRevenue = Number(promoStats?.rev || 0);
    } catch {
      // non-fatal
    }

    const totalVisits = utmRows.reduce((s, r) => s + Number(r.visits || 0), 0);
    const totalOrders = utmRows.reduce((s, r) => s + Number(r.orders_count || 0), 0);
    const totalB2bLeads = utmRows.reduce((s, r) => s + Number(r.b2b_leads || 0), 0);
    const totalAttributedRevenueVnd = utmRows.reduce((s, r) => s + Number(r.revenue_vnd || 0), 0);

    // 2. UGC Radar: 5-Star Product Reviews + Community Brew Posts + Open Events
    const ugcItems: Array<{
      id: string;
      source: 'review_5star' | 'community_post' | 'community_event';
      sourceLabel: string;
      author: string;
      title: string;
      quote: string;
      productName: string;
      rating?: number;
      hearts?: number;
      createdAt: string;
    }> = [];

    try {
      const reviews = db
        .prepare(`
          SELECT r.id, r.author_name, r.rating, r.comment, r.created_at, p.name_vi AS product_name
          FROM product_reviews r
          LEFT JOIN products p ON p.id = r.product_id
          WHERE r.rating >= 4
          ORDER BY r.rating DESC, r.id DESC
          LIMIT 6
        `)
        .all() as any[];
      for (const r of reviews) {
        ugcItems.push({
          id: `rev-${r.id}`,
          source: 'review_5star',
          sourceLabel: `Đánh giá ${r.rating}★ Đã mua`,
          author: String(r.author_name || 'Khách hàng ROAR'),
          title: `Feedback ${r.rating}★ cho ${r.product_name || 'Cà phê ROAR'}`,
          quote: String(r.comment || ''),
          productName: String(r.product_name || 'ROAR COFFEE®'),
          rating: Number(r.rating || 5),
          createdAt: String(r.created_at || ''),
        });
      }
    } catch {
      // ignore if table absent
    }

    try {
      const brewPosts = db
        .prepare(`
          SELECT id, author_name, city, brew_method, ratio, caption_vi, product_name_vi, hearts_count, created_at
          FROM community_brew_posts
          ORDER BY hearts_count DESC, id DESC
          LIMIT 4
        `)
        .all() as any[];
      for (const b of brewPosts) {
        ugcItems.push({
          id: `brew-${b.id}`,
          source: 'community_post',
          sourceLabel: `Cộng đồng ROAR · ${b.brew_method || 'Pha chế'}`,
          author: `${b.author_name || 'Thành viên ROAR'}${b.city ? ` (${b.city})` : ''}`,
          title: `Công thức ${b.brew_method || 'Pha phin'} (${b.ratio || '1:4'}) từ Cộng đồng ROAR`,
          quote: String(b.caption_vi || ''),
          productName: String(b.product_name_vi || 'ROAR Specialty'),
          hearts: Number(b.hearts_count || 0),
          createdAt: String(b.created_at || ''),
        });
      }
    } catch {
      // ignore
    }

    try {
      const events = db
        .prepare(`
          SELECT id, title_vi, summary_vi, event_date, event_time, location_vi, host_name, created_at
          FROM community_events
          WHERE status = 'open'
          ORDER BY event_date ASC, id DESC
          LIMIT 3
        `)
        .all() as any[];
      for (const ev of events) {
        ugcItems.push({
          id: `ev-${ev.id}`,
          source: 'community_event',
          sourceLabel: `Sự kiện Workshop · ${ev.event_date}`,
          author: String(ev.host_name || 'ROAR Head Roaster'),
          title: String(ev.title_vi || 'Workshop Cupping ROAR'),
          quote: `${ev.summary_vi || ''} · Thời gian: ${ev.event_time} tại ${ev.location_vi}.`,
          productName: 'Workshop ROAR COFFEE®',
          createdAt: String(ev.created_at || ''),
        });
      }
    } catch {
      // ignore
    }

    // 3. Inventory Slow-Mover & Fresh Roast Radar
    const inventoryAlerts: Array<{
      id: string;
      kind: 'fresh_roast' | 'slow_mover' | 'bestseller';
      badge: string;
      productId?: number;
      productName: string;
      sku: string;
      inventory: number;
      priceVnd: number;
      reason: string;
      suggestedTopic: string;
      suggestedPromoCode: string;
    }> = [];

    const activePromoRow = db
      .prepare(`SELECT code FROM promotions WHERE active = 1 ORDER BY id DESC LIMIT 1`)
      .get() as { code?: string } | undefined;
    const defaultPromo = activePromoRow?.code || 'ROAR15';

    try {
      const freshBatches = db
        .prepare(`
          SELECT id, batch_code, product_name_vi, origin_region, roast_date, cupping_score, tasting_notes_vi
          FROM roast_batches
          WHERE active = 1
          ORDER BY roast_date DESC, id DESC
          LIMIT 2
        `)
        .all() as any[];
      for (const b of freshBatches) {
        inventoryAlerts.push({
          id: `batch-${b.id}`,
          kind: 'fresh_roast',
          badge: `Mẻ rang mới · ${b.batch_code}`,
          productName: String(b.product_name_vi || 'ROAR Fresh Roast'),
          sku: String(b.batch_code || ''),
          inventory: 100,
          priceVnd: 220000,
          reason: `Vừa rang ngày ${b.roast_date} · Vùng ${b.origin_region} · Cupping ${b.cupping_score}đ (${b.tasting_notes_vi || 'Hương cacao & caramel'}).`,
          suggestedTopic: `Mẻ rang ${b.batch_code} (${b.product_name_vi}) vừa xuất xưởng — Điểm Cupping ${b.cupping_score}/100`,
          suggestedPromoCode: defaultPromo,
        });
      }
    } catch {
      // ignore
    }

    try {
      const slowProducts = db
        .prepare(`
          SELECT p.id, p.name_vi, p.sku, p.inventory, p.price_vnd,
            COALESCE((
              SELECT SUM(oi.quantity)
              FROM order_items oi
              INNER JOIN orders o ON o.id = oi.order_id
              WHERE oi.product_id = p.id
                AND o.status NOT IN ('Cancelled', 'Returned')
                AND o.created_at >= datetime('now', '-14 days')
            ), 0) AS sold_14d
          FROM products p
          WHERE p.status = 'active' AND p.inventory >= 15
          ORDER BY sold_14d ASC, p.inventory DESC
          LIMIT 4
        `)
        .all() as any[];

      for (const p of slowProducts) {
        const sold14d = Number(p.sold_14d || 0);
        inventoryAlerts.push({
          id: `prod-${p.id}`,
          kind: sold14d <= 2 ? 'slow_mover' : 'bestseller',
          badge: sold14d <= 2 ? `Cần đẩy đơn · Tồn ${p.inventory}` : `Đang chạy tốt · ${sold14d} đơn/14 ngày`,
          productId: Number(p.id),
          productName: String(p.name_vi),
          sku: String(p.sku || ''),
          inventory: Number(p.inventory || 0),
          priceVnd: Number(p.price_vnd || 0),
          reason:
            sold14d <= 2
              ? `Tồn kho hiện còn ${p.inventory} gói nhưng 14 ngày qua chỉ phát sinh ${sold14d} lượt bán — nên lên bài kèm Voucher ${defaultPromo}.`
              : `Sản phẩm đang giữ nhịp tốt (${sold14d} lượt/14 ngày, tồn ${p.inventory}) — phù hợp chạy bài A/B Hook & Brand Card 9:16.`,
          suggestedTopic:
            sold14d <= 2
              ? `Ưu đãi đặc biệt trong tuần cho ${p.name_vi} — Số lượng mẻ rang giới hạn`
              : `Vì sao ${p.name_vi} đang được khách ROAR đặt lại nhiều nhất tuần này?`,
          suggestedPromoCode: defaultPromo,
        });
      }
    } catch {
      // ignore
    }

    res.json({
      attribution: {
        totalVisits,
        totalOrders,
        totalB2bLeads,
        totalAttributedRevenueVnd,
        livePromoOrdersCount,
        livePromoOrdersRevenue,
        byCampaign: utmRows,
      },
      ugcItems,
      inventoryAlerts,
    });
  });

  // Admin: Smart 7-Day F&B Golden-Hour Calendar Auto-Fill (07:30, 13:30, 20:30)
  app.post('/api/admin/socialflow/calendar/autofill', requirePermission('promotions'), (req: AuthedRequest, res) => {
    const actorEmail = req.authUser?.email || 'admin@roarcoffee.vn';
    const existingPosts = db
      .prepare(`SELECT scheduled_at FROM socialflow_posts WHERE scheduled_at IS NOT NULL AND status IN ('scheduled', 'pending_approval', 'published')`)
      .all() as Array<{ scheduled_at: string }>;
    const occupiedDates = new Set(existingPosts.map((p) => String(p.scheduled_at || '').slice(0, 10)));

    const productsList = db
      .prepare(`SELECT id, name_vi, price_vnd FROM products WHERE status = 'active' ORDER BY id ASC LIMIT 7`)
      .all() as Array<{ id: number; name_vi: string; price_vnd: number }>;
    const promoRow = db
      .prepare(`SELECT code FROM promotions WHERE active = 1 ORDER BY id DESC LIMIT 1`)
      .get() as { code?: string } | undefined;
    const promoCode = promoRow?.code || 'ROAR15';

    const goldenSlots: Array<{
      time: string;
      platform: SocialFlowPlatform;
      slotLabel: string;
      angle: string;
    }> = [
      { time: '07:30', platform: 'facebook_page', slotLabel: 'Giờ vàng sáng công sở (07:30)', angle: 'Năng lượng tỉnh táo đầu ngày từ ly cà phê rang mộc chuẩn gu' },
      { time: '13:30', platform: 'tiktok', slotLabel: 'Giờ vàng đầu giờ chiều (13:30)', angle: 'Clip 30s hậu trường xay hạt & chiết xuất crema dày chống buồn ngủ' },
      { time: '20:30', platform: 'zalo_oa', slotLabel: 'Giờ vàng chủ quán B2B (20:30)', angle: 'Gợi ý tối ưu giá cốt ly cà phê & đăng ký mẫu thử rang mới cho quán' },
      { time: '07:30', platform: 'instagram', slotLabel: 'Giờ vàng sáng công sở (07:30)', angle: 'Brand Card 9:16 hương vị vùng trồng Tây Nguyên & ưu đãi cuối tuần' },
    ];

    const insertPost = db.prepare(`
      INSERT INTO socialflow_posts (
        channel_id, platform, title, content, hashtags, cta_text, status, scheduled_at,
        product_id, product_name, promo_code, safety_score, safety_notes, webhook_delivery_status, estimated_reach, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
    `);

    const createdIds: number[] = [];
    const filledDates: string[] = [];

    for (let offset = 0; offset < 7; offset++) {
      const dateStr = new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
      if (occupiedDates.has(dateStr)) continue;

      const slot = goldenSlots[offset % goldenSlots.length];
      const prod = productsList[offset % Math.max(1, productsList.length)];
      const prodName = prod?.name_vi || 'ROAR Robusta Honey Buôn Ma Thuột';
      const title = `[Giờ vàng ${slot.time}] ${prodName} — ${slot.angle.slice(0, 52)}`;
      const content = `${slot.angle}.\n\nROAR COFFEE® mang đến mẻ rang mới nhất của ${prodName} — giữ trọn hương thơm tự nhiên, vị đậm hài hòa và hậu ngọt rõ nét.\n\nNhắn tin trực tiếp hoặc nhập mã ${promoCode} tại cửa hàng ROAR để nhận ưu đãi trong tuần.`;
      const hashtags = '#ROARCoffee #KhoiBanLinh #CaPheRangMoc #GioVangFnB';
      const safety = evaluateSocialFlowSafetyScore(content, title);

      const ch = db
        .prepare('SELECT * FROM socialflow_channels WHERE platform = ? ORDER BY id ASC LIMIT 1')
        .get(slot.platform) as SocialFlowChannel | undefined;

      const r = insertPost.run(
        ch ? ch.id : null,
        slot.platform,
        title,
        content,
        hashtags,
        `Đặt ngay với mã ${promoCode}`,
        `${dateStr}T${slot.time}`,
        prod?.id ?? null,
        prodName,
        promoCode,
        safety.score,
        safety.flags.join(' '),
        ch ? Math.max(2800, Math.round(Number(ch.daily_reach || 5500) * 0.78)) : 5500,
        actorEmail
      );
      createdIds.push(Number(r.lastInsertRowid));
      filledDates.push(`${dateStr} ${slot.time}`);
    }

    if (createdIds.length > 0) {
      appendSocialFlowLog(
        db,
        'CALENDAR_AUTOFILL',
        'post',
        createdIds.join(','),
        actorEmail,
        `AI tự lấp ${createdIds.length} ngày trống trên Lịch 7 ngày vào khung giờ vàng F&B (${filledDates.join(', ')}).`
      );
      logAudit(req.authUser!.userId, actorEmail, 'SOCIALFLOW_CALENDAR_AUTOFILL', 'socialflow_posts', createdIds.join(','), {
        filledDates,
      });
      scheduleSnapshotSync(db);
    }

    res.status(201).json({ ok: true, createdCount: createdIds.length, filledDates });
  });
}

