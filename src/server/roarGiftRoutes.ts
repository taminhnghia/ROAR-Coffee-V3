import type { Express, RequestHandler } from 'express';
import type Database from 'better-sqlite3';
import crypto from 'node:crypto';
import {
  CORPORATE_BOX_TIERS,
  DEFAULT_GIFT_AUTO_SCHEDULES,
  DEFAULT_GIFT_FEATURE_FLAGS,
  DEFAULT_GIFT_OCCASIONS,
  DEFAULT_GIFT_TEMPLATES,
  DEFAULT_GREETING_LIBRARY,
  DEFAULT_WAX_SEALS,
  ROAR_8_PERSONALITIES,
  getCorporateVolumeDiscountPct,
  type GiftFeatureFlags,
} from '../lib/roarGiftCatalog.ts';
import { generateRoarGiftGreetings, type RoarGreetingOption } from '../../server/gemini.ts';

interface GiftRoutesDeps {
  requireAuth: RequestHandler;
  requirePermission: (perm: any) => RequestHandler;
}

// ============================================================================
// SECURITY HELPERS: Rate Limit, PIN scrypt Hash, Sanitization, Audit Log
// ============================================================================
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  return true;
}

function getClientIp(req: any): string {
  const fwd = String(req.headers?.['x-forwarded-for'] || '').split(',')[0]?.trim();
  return fwd || req.ip || 'unknown';
}

function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPinHash(pin: string, stored: string): boolean {
  const parts = String(stored || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(pin, salt, 32);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function sanitizeText(raw: unknown, maxLen: number): string {
  return String(raw || '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function sanitizeImageDataUrl(raw: unknown): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(s) && s.length <= 1_800_000) {
    return s;
  }
  if (s.startsWith('/assets/') && !s.includes('..')) return s.slice(0, 260);
  return '';
}

function sanitizeAudioDataUrl(raw: unknown): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^data:audio\/(webm|ogg|mp4|mpeg|wav|aac);base64,[A-Za-z0-9+/=]+$/i.test(s) && s.length <= 2_400_000) {
    return s;
  }
  return '';
}

function sanitizeSafeExternalVideoUrl(raw: unknown): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:') return '';
    const allowedHosts = ['youtube.com', 'www.youtube.com', 'youtu.be', 'vimeo.com', 'player.vimeo.com'];
    if (!allowedHosts.includes(u.hostname.toLowerCase())) return '';
    return u.toString().slice(0, 400);
  } catch {
    return '';
  }
}

function generateUnguessableGiftId(): string {
  return `roar-g-${crypto.randomBytes(12).toString('base64url')}`;
}

// ============================================================================
// BACKWARDS-COMPATIBLE ADDITIVE SCHEMA MIGRATION (V2.0)
// ============================================================================
export function ensureRoarGiftSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS gift_occasions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name_vi TEXT NOT NULL,
      name_en TEXT NOT NULL,
      occasion_group TEXT NOT NULL DEFAULT 'celebration',
      default_template_code TEXT NOT NULL DEFAULT 'black_gold',
      default_seal_code TEXT NOT NULL DEFAULT 'roar_logo',
      sort_order INTEGER NOT NULL DEFAULT 10,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gift_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name_vi TEXT NOT NULL,
      name_en TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'classic',
      personality_id TEXT,
      legacy_theme TEXT NOT NULL DEFAULT 'gold',
      bg_css TEXT NOT NULL,
      envelope_bg_css TEXT NOT NULL,
      text_color TEXT NOT NULL DEFAULT '#F8F5EF',
      subtext_color TEXT NOT NULL DEFAULT 'rgba(248,245,239,0.75)',
      accent_color TEXT NOT NULL DEFAULT '#C6A667',
      border_color TEXT NOT NULL DEFAULT 'rgba(198,166,103,0.5)',
      font_class TEXT NOT NULL DEFAULT 'font-serif',
      default_seal_code TEXT NOT NULL DEFAULT 'roar_logo',
      default_seal_finish TEXT NOT NULL DEFAULT 'gold',
      motion_style TEXT NOT NULL DEFAULT 'gold_dust',
      audio_mood TEXT NOT NULL DEFAULT 'chime_warm',
      preview_image_key TEXT DEFAULT '',
      is_special INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 10,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gift_wax_seals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name_vi TEXT NOT NULL,
      name_en TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'symbol',
      glyph TEXT NOT NULL DEFAULT 'ROAR',
      personality_id TEXT,
      image_key TEXT DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 10,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gift_greeting_library (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      occasion_code TEXT NOT NULL DEFAULT 'just_because',
      relationship TEXT NOT NULL DEFAULT 'any',
      style TEXT NOT NULL DEFAULT 'warm',
      personality_id TEXT DEFAULT '',
      title_vi TEXT NOT NULL,
      title_en TEXT NOT NULL,
      message_vi TEXT NOT NULL,
      message_en TEXT NOT NULL,
      signature_vi TEXT NOT NULL DEFAULT 'Thân mến,',
      signature_en TEXT NOT NULL DEFAULT 'Warmly,',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gift_cards_v2 (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gift_id TEXT UNIQUE NOT NULL,
      sender_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      sender_name TEXT NOT NULL,
      sender_identity_mode TEXT NOT NULL DEFAULT 'visible',
      recipient_name TEXT NOT NULL,
      occasion_code TEXT NOT NULL DEFAULT 'just_because',
      custom_occasion TEXT DEFAULT '',
      template_code TEXT NOT NULL DEFAULT 'black_gold',
      personality_id TEXT,
      seal_code TEXT NOT NULL DEFAULT 'roar_logo',
      seal_finish TEXT NOT NULL DEFAULT 'gold',
      seal_monogram TEXT DEFAULT '',
      seal_effect_3d INTEGER NOT NULL DEFAULT 1,
      card_title TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL,
      signature TEXT NOT NULL DEFAULT '',
      secret_message TEXT DEFAULT '',
      language TEXT NOT NULL DEFAULT 'vi',
      send_date TEXT,
      open_at TEXT,
      timezone TEXT DEFAULT 'Asia/Ho_Chi_Minh',
      pin_hash TEXT,
      attachment_image_url TEXT DEFAULT '',
      attachment_audio_url TEXT DEFAULT '',
      attachment_video_url TEXT DEFAULT '',
      audio_mood TEXT NOT NULL DEFAULT 'chime_warm',
      gift_mode TEXT NOT NULL DEFAULT 'card_only',
      voucher_code TEXT DEFAULT '',
      product_slugs_json TEXT NOT NULL DEFAULT '[]',
      budget_vnd INTEGER,
      parent_gift_id TEXT,
      campaign_id TEXT,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'revoked', 'archived')),
      opened_count INTEGER NOT NULL DEFAULT 0,
      seal_broken_count INTEGER NOT NULL DEFAULT 0,
      scratch_completed_count INTEGER NOT NULL DEFAULT 0,
      first_opened_at TEXT,
      claimed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gift_analytics_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gift_id TEXT,
      event_name TEXT NOT NULL,
      occasion_code TEXT DEFAULT '',
      template_code TEXT DEFAULT '',
      personality_id TEXT DEFAULT '',
      channel TEXT DEFAULT '',
      device_type TEXT DEFAULT '',
      user_id INTEGER,
      session_hash TEXT DEFAULT '',
      meta_json TEXT DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gift_calendar_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      recipient_name TEXT NOT NULL,
      occasion_code TEXT NOT NULL DEFAULT 'birthday',
      event_title TEXT NOT NULL,
      event_date TEXT NOT NULL,
      remind_days_before INTEGER NOT NULL DEFAULT 7,
      channel TEXT NOT NULL DEFAULT 'in_app',
      reminders_enabled INTEGER NOT NULL DEFAULT 1,
      notes TEXT DEFAULT '',
      linked_gift_id TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gift_feature_flags (
      flag_key TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 1,
      description_vi TEXT DEFAULT '',
      description_en TEXT DEFAULT '',
      updated_by INTEGER,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gift_campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campaign_code TEXT UNIQUE NOT NULL,
      name_vi TEXT NOT NULL,
      name_en TEXT NOT NULL,
      subtitle_vi TEXT DEFAULT '',
      subtitle_en TEXT DEFAULT '',
      template_code TEXT DEFAULT 'black_gold',
      seal_code TEXT DEFAULT 'roar_logo',
      personality_id TEXT DEFAULT '',
      voucher_code TEXT DEFAULT '',
      allow_no_voucher INTEGER NOT NULL DEFAULT 1,
      starts_at TEXT,
      ends_at TEXT,
      budget_limit INTEGER DEFAULT 0,
      usage_count INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gift_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER,
      actor_email TEXT DEFAULT '',
      module_code TEXT NOT NULL,
      action TEXT NOT NULL,
      target_id TEXT DEFAULT '',
      details_json TEXT DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gift_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gift_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      details TEXT DEFAULT '',
      reporter_ip TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gift_referrals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      referrer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      referrer_code TEXT NOT NULL,
      referred_gift_id TEXT UNIQUE NOT NULL,
      referred_user_id INTEGER,
      reward_points INTEGER NOT NULL DEFAULT 20,
      status TEXT NOT NULL DEFAULT 'credited',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gift_quiz_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      primary_personality_id TEXT NOT NULL,
      secondary_personality_id TEXT DEFAULT '',
      session_hash TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Phase 3: Prepaid Digital Gift Card Ledger
    CREATE TABLE IF NOT EXISTS gift_digital_cards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      card_code TEXT UNIQUE NOT NULL,
      buyer_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      buyer_name TEXT NOT NULL DEFAULT 'ROAR Member',
      recipient_name TEXT NOT NULL,
      recipient_email TEXT DEFAULT '',
      skin TEXT NOT NULL DEFAULT 'emerald_gold',
      message TEXT DEFAULT '',
      initial_balance_vnd INTEGER NOT NULL DEFAULT 200000,
      remaining_balance_vnd INTEGER NOT NULL DEFAULT 200000,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'depleted', 'expired', 'revoked')),
      expires_at TEXT,
      linked_gift_id TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gift_digital_card_txns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      card_code TEXT NOT NULL,
      txn_type TEXT NOT NULL DEFAULT 'issue' CHECK(txn_type IN ('issue', 'redeem', 'refund', 'adjust')),
      amount_vnd INTEGER NOT NULL DEFAULT 0,
      order_code TEXT DEFAULT '',
      note TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Phase 3: Buy Someone a Coffee (Recipient Enters Shipping Address)
    CREATE TABLE IF NOT EXISTS gift_coffee_claims (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      claim_code TEXT UNIQUE NOT NULL,
      gift_id TEXT NOT NULL DEFAULT '',
      sender_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      sender_name TEXT NOT NULL,
      recipient_name TEXT NOT NULL,
      product_slug TEXT NOT NULL,
      product_name TEXT NOT NULL,
      variant_label TEXT DEFAULT '',
      price_vnd INTEGER NOT NULL DEFAULT 0,
      note TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending_address' CHECK(status IN ('pending_address', 'address_submitted', 'shipped', 'cancelled')),
      recipient_phone TEXT DEFAULT '',
      recipient_address TEXT DEFAULT '',
      grind_preference TEXT DEFAULT 'phin',
      tracking_code TEXT DEFAULT '',
      submitted_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Phase 4: Collaborative Group Gift Boards & Signatures
    CREATE TABLE IF NOT EXISTS gift_group_boards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      board_code TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      recipient_name TEXT NOT NULL,
      occasion_code TEXT NOT NULL DEFAULT 'birthday',
      template_code TEXT NOT NULL DEFAULT 'black_gold',
      seal_code TEXT NOT NULL DEFAULT 'roar_logo',
      creator_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      creator_name TEXT NOT NULL,
      target_date TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'collecting' CHECK(status IN ('collecting', 'sealed')),
      sealed_gift_id TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gift_group_signatures (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      board_code TEXT NOT NULL,
      signer_name TEXT NOT NULL,
      signer_role TEXT DEFAULT '',
      personality_id TEXT DEFAULT 'P01',
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Phase 5: Budget-Choice Gift (Recipient Picks Coffee Within Budget)
    CREATE TABLE IF NOT EXISTS gift_budget_gifts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      budget_code TEXT UNIQUE NOT NULL,
      gift_id TEXT NOT NULL DEFAULT '',
      sender_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      sender_name TEXT NOT NULL,
      recipient_name TEXT NOT NULL,
      budget_vnd INTEGER NOT NULL DEFAULT 500000,
      note TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending_choice' CHECK(status IN ('pending_choice', 'selected', 'shipped', 'cancelled')),
      selected_items_json TEXT DEFAULT '[]',
      recipient_phone TEXT DEFAULT '',
      recipient_address TEXT DEFAULT '',
      grind_preference TEXT DEFAULT 'phin',
      tracking_code TEXT DEFAULT '',
      selected_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Phase 5: Coffee Subscription Gift (3 / 6 / 12 Months)
    CREATE TABLE IF NOT EXISTS gift_subscription_gifts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sub_code TEXT UNIQUE NOT NULL,
      gift_id TEXT NOT NULL DEFAULT '',
      sender_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      sender_name TEXT NOT NULL,
      recipient_name TEXT NOT NULL,
      duration_months INTEGER NOT NULL DEFAULT 3,
      bag_size_g INTEGER NOT NULL DEFAULT 250,
      roast_style TEXT NOT NULL DEFAULT 'balanced_blend',
      grind_preference TEXT NOT NULL DEFAULT 'phin',
      delivery_day INTEGER NOT NULL DEFAULT 10,
      total_price_vnd INTEGER NOT NULL DEFAULT 750000,
      note TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending_activation' CHECK(status IN ('pending_activation', 'active', 'completed', 'cancelled')),
      cycles_delivered INTEGER NOT NULL DEFAULT 0,
      recipient_phone TEXT DEFAULT '',
      recipient_address TEXT DEFAULT '',
      activated_at TEXT,
      next_delivery_date TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Phase 5: Corporate B2B Co-Branded Gift Orders & VAT Quotes
    CREATE TABLE IF NOT EXISTS gift_corporate_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT UNIQUE NOT NULL,
      company_name TEXT NOT NULL,
      tax_code TEXT DEFAULT '',
      contact_name TEXT NOT NULL,
      contact_email TEXT DEFAULT '',
      contact_phone TEXT DEFAULT '',
      box_tier TEXT NOT NULL DEFAULT 'signature_box',
      quantity INTEGER NOT NULL DEFAULT 20,
      unit_price_vnd INTEGER NOT NULL DEFAULT 590000,
      discount_pct INTEGER NOT NULL DEFAULT 5,
      subtotal_vnd INTEGER NOT NULL DEFAULT 0,
      vat_vnd INTEGER NOT NULL DEFAULT 0,
      total_vnd INTEGER NOT NULL DEFAULT 0,
      delivery_mode TEXT NOT NULL DEFAULT 'single_office',
      seal_monogram TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending_review' CHECK(status IN ('pending_review', 'approved', 'in_production', 'dispatched')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Phase 5 Auto-Pilot: Automatic Customer Birthday & National Holiday/Event Schedules
    CREATE TABLE IF NOT EXISTS gift_auto_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      schedule_key TEXT UNIQUE NOT NULL,
      event_type TEXT NOT NULL DEFAULT 'holiday' CHECK(event_type IN ('birthday', 'holiday', 'custom_event')),
      title_vi TEXT NOT NULL,
      title_en TEXT NOT NULL,
      month INTEGER NOT NULL DEFAULT 0,
      day INTEGER NOT NULL DEFAULT 0,
      occasion_code TEXT NOT NULL DEFAULT 'just_because',
      template_code TEXT NOT NULL DEFAULT 'black_gold',
      seal_code TEXT NOT NULL DEFAULT 'roar_logo',
      voucher_code TEXT DEFAULT '',
      message_vi TEXT NOT NULL,
      message_en TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      last_run_year INTEGER,
      total_sent INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gift_auto_dispatches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      schedule_key TEXT NOT NULL,
      event_type TEXT NOT NULL DEFAULT 'holiday',
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      recipient_name TEXT NOT NULL,
      recipient_email TEXT DEFAULT '',
      gift_id TEXT NOT NULL,
      trigger_year INTEGER NOT NULL,
      title_vi TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(schedule_key, user_id, trigger_year)
    );

    CREATE INDEX IF NOT EXISTS idx_gift_cards_v2_gift_id ON gift_cards_v2(gift_id);
    CREATE INDEX IF NOT EXISTS idx_gift_cards_v2_sender ON gift_cards_v2(sender_user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_gift_cards_v2_parent ON gift_cards_v2(parent_gift_id);
    CREATE INDEX IF NOT EXISTS idx_gift_analytics_event ON gift_analytics_events(event_name, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_gift_analytics_gift ON gift_analytics_events(gift_id);
    CREATE INDEX IF NOT EXISTS idx_gift_calendar_user ON gift_calendar_events(user_id, event_date ASC);
    CREATE INDEX IF NOT EXISTS idx_gift_referrals_referrer ON gift_referrals(referrer_user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_gift_quiz_primary ON gift_quiz_results(primary_personality_id);
    CREATE INDEX IF NOT EXISTS idx_gift_digital_cards_code ON gift_digital_cards(card_code);
    CREATE INDEX IF NOT EXISTS idx_gift_coffee_claims_code ON gift_coffee_claims(claim_code);
    CREATE INDEX IF NOT EXISTS idx_gift_group_boards_code ON gift_group_boards(board_code);
    CREATE INDEX IF NOT EXISTS idx_gift_group_sigs_board ON gift_group_signatures(board_code);
  `);

  // Safe additive Phase 2 columns on gift_cards_v2
  const existingCols = new Set(
    (db.prepare('PRAGMA table_info(gift_cards_v2)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  const additiveCols: Array<[string, string]> = [
    ['sender_hint', "TEXT DEFAULT ''"],
    ['pin_hint', "TEXT DEFAULT ''"],
    ['expires_at', "TEXT DEFAULT ''"],
    ['max_views', 'INTEGER NOT NULL DEFAULT 0'],
    ['referral_code', "TEXT DEFAULT ''"],
    ['secret_revealed_count', 'INTEGER NOT NULL DEFAULT 0'],
    ['sender_revealed_count', 'INTEGER NOT NULL DEFAULT 0'],
  ];
  for (const [col, def] of additiveCols) {
    if (!existingCols.has(col)) {
      db.exec(`ALTER TABLE gift_cards_v2 ADD COLUMN ${col} ${def}`);
    }
  }

  // Record migration idempotently
  db.prepare(`
    INSERT OR IGNORE INTO schema_migrations (id, version, description)
    VALUES ('v2026_12_05_roar_gift_ecosystem_v2', 20261205, 'ROAR Gift Ecosystem V2.0 additive tables (templates, 23 occasions, wax seals, 8 personalities sync, gift_cards_v2, analytics, calendar, campaigns, feature flags, audit log)')
  `).run();

  // Seed Occasions
  const insOccasion = db.prepare(`
    INSERT OR IGNORE INTO gift_occasions (code, name_vi, name_en, occasion_group, default_template_code, default_seal_code, sort_order, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const o of DEFAULT_GIFT_OCCASIONS) {
    insOccasion.run(o.code, o.name_vi, o.name_en, o.group, o.default_template_code, o.default_seal_code, o.sort_order, o.is_active ? 1 : 0);
  }

  // Seed Templates
  const insTpl = db.prepare(`
    INSERT OR IGNORE INTO gift_templates (
      code, name_vi, name_en, category, personality_id, legacy_theme,
      bg_css, envelope_bg_css, text_color, subtext_color, accent_color, border_color,
      font_class, default_seal_code, default_seal_finish, motion_style, audio_mood,
      preview_image_key, is_special, is_active, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const t of DEFAULT_GIFT_TEMPLATES) {
    insTpl.run(
      t.code, t.name_vi, t.name_en, t.category, t.personality_id || null, t.legacy_theme,
      t.bg_css, t.envelope_bg_css, t.text_color, t.subtext_color, t.accent_color, t.border_color,
      t.font_class, t.default_seal_code, t.default_seal_finish, t.motion_style, t.audio_mood,
      t.preview_image_key || '', t.is_special ? 1 : 0, t.is_active ? 1 : 0, t.sort_order
    );
  }

  // Seed Wax Seals
  const insSeal = db.prepare(`
    INSERT OR IGNORE INTO gift_wax_seals (code, name_vi, name_en, category, glyph, personality_id, image_key, is_active, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const s of DEFAULT_WAX_SEALS) {
    insSeal.run(s.code, s.name_vi, s.name_en, s.category, s.glyph, s.personality_id || null, s.image_key || '', s.is_active ? 1 : 0, s.sort_order);
  }

  // Seed Greeting Library if empty
  const greetCount = (db.prepare('SELECT COUNT(*) as c FROM gift_greeting_library').get() as { c: number }).c;
  if (greetCount === 0) {
    const insGreet = db.prepare(`
      INSERT INTO gift_greeting_library (occasion_code, relationship, style, personality_id, title_vi, title_en, message_vi, message_en, signature_vi, signature_en, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const g of DEFAULT_GREETING_LIBRARY) {
      insGreet.run(g.occasion_code, g.relationship, g.style, g.personality_id, g.title_vi, g.title_en, g.message_vi, g.message_en, g.signature_vi, g.signature_en, g.is_active ? 1 : 0);
    }
  }

  // Seed Feature Flags
  const flagDescriptions: Record<keyof GiftFeatureFlags, [string, string]> = {
    phase1_studio_v2: ['ROAR Wax-Seal Studio 2.0 (6 bước, 8 cá tính, dấu sáp)', 'ROAR Wax-Seal Studio 2.0 (6 steps, 8 personalities, wax seals)'],
    phase1_ai_greeting: ['ROAR Greeting AI (Gemini viết & tinh chỉnh lời chúc)', 'ROAR Greeting AI (Gemini greeting assistant)'],
    phase2_multimedia_and_pin: ['Thiệp đa phương tiện, hẹn giờ mở & khóa mã PIN', 'Multimedia cards, scheduled unseal & PIN lock'],
    phase2_personality_quiz: ['Trắc nghiệm khám phá 8 cá tính cà phê ROAR', '8 ROAR Personalities discovery quiz'],
    phase3_digital_gift_card: ['Thẻ quà tặng ROAR Digital Gift Card (E-Voucher)', 'ROAR Digital Gift Card (E-Voucher checkout)'],
    phase3_buy_coffee_gift: ['Mua cà phê tặng người nhận nhập địa chỉ sau (đang chờ phê duyệt vận hành)', 'Buy Someone a Coffee recipient-address flow (staged)'],
    phase3_gift_box_builder: ['Cấu hình hộp quà ROAR Gift Box từ Product CMS', 'ROAR Gift Box Builder linked to Product CMS'],
    phase4_gift_calendar: ['Lịch ghi nhớ dịp đặc biệt ROAR Gift Calendar', 'ROAR Gift Calendar & reminders'],
    phase5_corporate_gifting: ['Quà tặng doanh nghiệp đồng thương hiệu & danh sách CSV', 'ROAR Corporate Gifting & CSV batch preview'],
    require_server_voucher_validation: ['Bắt buộc xác thực mã ưu đãi thật từ CMS phía máy chủ', 'Require strict server-side CMS voucher validation'],
  };
  const insFlag = db.prepare(`
    INSERT OR IGNORE INTO gift_feature_flags (flag_key, enabled, description_vi, description_en)
    VALUES (?, ?, ?, ?)
  `);
  for (const [k, val] of Object.entries(DEFAULT_GIFT_FEATURE_FLAGS) as Array<[keyof GiftFeatureFlags, boolean]>) {
    insFlag.run(k, val ? 1 : 0, flagDescriptions[k][0], flagDescriptions[k][1]);
  }

  // Ensure users.birthday column exists & seed default Birthday + Vietnam Holiday Auto-Schedules
  try {
    db.exec("ALTER TABLE users ADD COLUMN birthday TEXT DEFAULT ''");
  } catch {
    // Already present
  }
  const insSchedule = db.prepare(`
    INSERT OR IGNORE INTO gift_auto_schedules (
      schedule_key, event_type, title_vi, title_en, month, day,
      occasion_code, template_code, seal_code, voucher_code, message_vi, message_en, enabled
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const s of DEFAULT_GIFT_AUTO_SCHEDULES) {
    insSchedule.run(
      s.schedule_key,
      s.event_type,
      s.title_vi,
      s.title_en,
      s.month,
      s.day,
      s.occasion_code,
      s.template_code,
      s.seal_code,
      s.voucher_code,
      s.message_vi,
      s.message_en,
      s.enabled ? 1 : 0
    );
  }

  // Seed starter Campaigns if empty
  const campCount = (db.prepare('SELECT COUNT(*) as c FROM gift_campaigns').get() as { c: number }).c;
  if (campCount === 0) {
    const insCamp = db.prepare(`
      INSERT INTO gift_campaigns (campaign_code, name_vi, name_en, subtitle_vi, subtitle_en, template_code, seal_code, personality_id, voucher_code, allow_no_voucher, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    insCamp.run(
      'dragon-reserve-experience',
      'Dragon Reserve Experience · Hào Khí Rồng Việt',
      'Dragon Reserve Experience · Beyond Limits',
      'Bộ thiệp Rồng P08 mới nhất — Vượt giới hạn. Kiến tạo di sản.',
      'Signature Vietnamese Dragon P08 card edition — Beyond Limits. Create Your Legacy.',
      'personality_dragon',
      'mascot_dragon',
      'P08',
      '',
      1
    );
    insCamp.run(
      'christmas-coffee-wishes',
      'Christmas Coffee Wishes · Giáng Sinh Ấm Hương',
      'Christmas Coffee Wishes',
      'Gửi hơi ấm cà phê Cao nguyên Việt Nam mùa lễ hội.',
      'Share freshly roasted highland warmth this holiday season.',
      'christmas_edition',
      'snowflake',
      'P03',
      '',
      1
    );
    insCamp.run(
      'roar-lunar-new-year',
      'ROAR Tết Việt · Khai Xuân Đậm Bản Lĩnh',
      'ROAR Lunar New Year · Prosperous Beginnings',
      'Thiệp Đỏ Son & Hoa Mai Vàng chúc xuân an khang.',
      'Imperial Red & Apricot Blossom auspicious Lunar New Year cards.',
      'lunar_new_year',
      'hoa_mai',
      'P08',
      '',
      1
    );
    insCamp.run(
      'thank-you-with-coffee',
      'Thank You with Coffee · Một Tách Thay Lời Cảm Ơn',
      'Thank You with Coffee',
      'Lời tri ân tinh tế không cần kèm mã khuyến mãi.',
      'Heartfelt coffee appreciation — pure meaning, no coupon required.',
      'forest_green',
      'coffee_bean',
      'P06',
      '',
      1
    );
  }
}

function getFeatureFlags(db: Database.Database): GiftFeatureFlags {
  const rows = db.prepare('SELECT flag_key, enabled FROM gift_feature_flags').all() as Array<{ flag_key: string; enabled: number }>;
  const flags: any = { ...DEFAULT_GIFT_FEATURE_FLAGS };
  for (const r of rows) {
    if (r.flag_key in flags) flags[r.flag_key] = r.enabled === 1;
  }
  return flags as GiftFeatureFlags;
}

function writeAudit(
  db: Database.Database,
  req: any,
  moduleCode: string,
  action: string,
  targetId = '',
  details: Record<string, unknown> = {}
): void {
  try {
    db.prepare(`
      INSERT INTO gift_audit_logs (actor_user_id, actor_email, module_code, action, target_id, details_json)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      req.authUser?.userId || null,
      String(req.authUser?.email || ''),
      moduleCode,
      action,
      String(targetId),
      JSON.stringify(details)
    );
  } catch {
    // non-fatal
  }
}

function resolvePromoVoucher(db: Database.Database, rawCode: string) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return null;
  const promo = db.prepare('SELECT * FROM promotions WHERE UPPER(code) = ?').get(code) as any;
  if (!promo) return null;

  const now = Date.now();
  const isActive = Number(promo.active ?? promo.is_active ?? 1) === 1;
  const validUntil = promo.end_date || promo.valid_until || promo.ends_at || null;
  const validFrom = promo.start_date || promo.valid_from || promo.starts_at || null;
  const maxUses = Number(promo.usage_limit ?? promo.max_uses ?? 0);
  const usedCount = Number(promo.used_count || 0);

  let isValid = isActive;
  let reason = '';
  if (!isActive) {
    isValid = false;
    reason = 'inactive';
  } else if (validFrom && !Number.isNaN(new Date(validFrom).getTime()) && new Date(validFrom).getTime() > now) {
    isValid = false;
    reason = 'not_started';
  } else if (validUntil && !Number.isNaN(new Date(validUntil).getTime()) && new Date(validUntil).getTime() < now) {
    isValid = false;
    reason = 'expired';
  } else if (maxUses > 0 && usedCount >= maxUses) {
    isValid = false;
    reason = 'exhausted';
  }

  return {
    code: String(promo.code),
    titleVi: String(promo.title_vi || promo.code),
    titleEn: String(promo.title_en || promo.title_vi || promo.code),
    discountType: String(promo.discount_type || 'percent'),
    discountValue: Number(promo.discount_value || 0),
    minOrderValue: Number(promo.min_order_value || 0),
    validFrom,
    validUntil,
    usageLimit: maxUses,
    usedCount,
    isValid,
    reason,
  };
}

function hydrateProductsBySlugs(db: Database.Database, slugs: string[]) {
  if (!slugs.length) return [];
  const safeSlugs = slugs.slice(0, 6);
  const rows = db
    .prepare(
      `SELECT id, slug, sku, name_vi, name_en, subtitle_vi, subtitle_en, price_vnd, price_usd, image_key, variants_json, status, category
       FROM products WHERE slug IN (${safeSlugs.map(() => '?').join(',')}) AND status != 'draft'`
    )
    .all(...safeSlugs) as any[];
  return rows.map((p) => {
    let variants: any[] = [];
    try {
      variants = JSON.parse(p.variants_json || '[]');
    } catch {
      variants = [];
    }
    const derivedStock = variants.some((v) => typeof v?.stock === 'number')
      ? variants.reduce((sum, v) => sum + Math.max(0, Number(v?.stock ?? 0)), 0)
      : p.status === 'out_of_stock'
        ? 0
        : 20;
    return {
      id: p.id,
      slug: p.slug,
      sku: p.sku,
      name_vi: p.name_vi,
      name_en: p.name_en,
      subtitle_vi: p.subtitle_vi || '',
      subtitle_en: p.subtitle_en || '',
      price_vnd: p.price_vnd,
      price_usd: p.price_usd,
      image_key: p.image_key,
      stock_qty: derivedStock,
      status: p.status,
      category: p.category,
      variants,
    };
  });
}

function mapTemplateRow(r: any) {
  return {
    code: r.code,
    name_vi: r.name_vi,
    name_en: r.name_en,
    category: r.category,
    personality_id: r.personality_id || null,
    legacy_theme: r.legacy_theme,
    bg_css: r.bg_css,
    envelope_bg_css: r.envelope_bg_css,
    text_color: r.text_color,
    subtext_color: r.subtext_color,
    accent_color: r.accent_color,
    border_color: r.border_color,
    font_class: r.font_class,
    default_seal_code: r.default_seal_code,
    default_seal_finish: r.default_seal_finish,
    motion_style: r.motion_style,
    audio_mood: r.audio_mood,
    preview_image_key: r.preview_image_key || '',
    is_special: r.is_special === 1,
    is_active: r.is_active === 1,
    sort_order: Number(r.sort_order || 0),
  };
}

function buildCmsGreetingFallback(
  db: Database.Database,
  params: { occasionCode?: string; relationship?: string; style?: string; personalityId?: string; language?: string }
): RoarGreetingOption[] {
  const rows = db
    .prepare('SELECT * FROM gift_greeting_library WHERE is_active = 1 ORDER BY id ASC')
    .all() as any[];

  const scored = rows
    .map((r) => {
      let score = 0;
      if (params.occasionCode && r.occasion_code === params.occasionCode) score += 5;
      if (params.personalityId && r.personality_id === params.personalityId) score += 4;
      if (params.relationship && (r.relationship === params.relationship || r.relationship === 'any')) score += 2;
      if (params.style && r.style === params.style) score += 3;
      return { r, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const lang = params.language || 'vi';
  return scored.map(({ r }) => {
    if (lang === 'en') {
      return {
        title: r.title_en,
        message: r.message_en,
        signature: r.signature_en,
        toneTag: 'CMS Library · EN',
      };
    }
    if (lang === 'bilingual') {
      return {
        title: `${r.title_vi} · ${r.title_en}`,
        message: `${r.message_vi}\n\n${r.message_en}`,
        signature: `${r.signature_vi} / ${r.signature_en}`,
        toneTag: 'CMS Library · VI–EN',
      };
    }
    return {
      title: r.title_vi,
      message: r.message_vi,
      signature: r.signature_vi,
      toneTag: 'Thư viện ROAR CMS',
    };
  });
}

function mapCardRowPublic(
  db: Database.Database,
  row: any,
  opts: { pinVerified: boolean }
) {
  const now = Date.now();
  const isTimeLocked = Boolean(row.open_at && new Date(row.open_at).getTime() > now);
  const isExpired = Boolean(row.expires_at && !Number.isNaN(new Date(row.expires_at).getTime()) && new Date(row.expires_at).getTime() < now);
  const maxViews = Number(row.max_views || 0);
  const isViewLimitReached = maxViews > 0 && Number(row.opened_count || 0) > maxViews;
  const hasPin = Boolean(row.pin_hash);
  const isPinLocked = hasPin && !opts.pinVerified;
  const locked = isTimeLocked || isPinLocked || isExpired || isViewLimitReached;

  const isAnonymous = row.sender_identity_mode === 'anonymous';
  const revealAfterOpen = row.sender_identity_mode === 'reveal_after_open';

  let slugs: string[] = [];
  try {
    slugs = JSON.parse(row.product_slugs_json || '[]');
  } catch {
    slugs = [];
  }

  const voucherMeta = !locked && row.voucher_code ? resolvePromoVoucher(db, row.voucher_code) : null;

  return {
    giftId: row.gift_id,
    isLegacy: false,
    senderName: isAnonymous || revealAfterOpen ? 'Người gửi bí mật · Secret Sender' : row.sender_name,
    senderIdentityMode: row.sender_identity_mode,
    senderHint: row.sender_hint || '',
    revealSenderName: !locked && revealAfterOpen ? row.sender_name : undefined,
    recipientName: row.recipient_name,
    occasionCode: row.occasion_code,
    customOccasion: row.custom_occasion || '',
    templateCode: row.template_code,
    personalityId: row.personality_id || null,
    sealCode: row.seal_code,
    sealFinish: row.seal_finish,
    sealMonogram: row.seal_monogram || '',
    sealEffect3d: row.seal_effect_3d === 1,
    cardTitle: locked ? '' : row.card_title || '',
    message: locked ? '' : row.message,
    signature: locked ? '' : row.signature || '',
    secretMessage: locked ? '' : row.secret_message || '',
    hasSecretMessage: Boolean(row.secret_message),
    language: row.language || 'vi',
    sendDate: row.send_date || null,
    openAt: row.open_at || null,
    expiresAt: row.expires_at || null,
    maxViews,
    isExpired,
    isViewLimitReached,
    isMaxViewsReached: isViewLimitReached,
    timezone: row.timezone || 'Asia/Ho_Chi_Minh',
    hasPin,
    pinHint: row.pin_hint || '',
    isPinLocked,
    isTimeLocked,
    attachmentImageUrl: locked ? '' : row.attachment_image_url || '',
    attachmentAudioUrl: locked ? '' : row.attachment_audio_url || '',
    attachmentVideoUrl: locked ? '' : row.attachment_video_url || '',
    audioMood: row.audio_mood || 'chime_warm',
    giftMode: row.gift_mode || 'card_only',
    voucherCode: locked ? '' : voucherMeta?.isValid ? voucherMeta.code : row.voucher_code || '',
    voucherMeta: locked ? null : voucherMeta,
    productSlugs: locked ? [] : slugs,
    products: locked ? [] : hydrateProductsBySlugs(db, slugs),
    budgetVnd: row.budget_vnd || null,
    parentGiftId: row.parent_gift_id || null,
    campaignId: row.campaign_id || null,
    referralCode: row.referral_code || '',
    status: row.status,
    openedCount: Number(row.opened_count || 0),
    sealBrokenCount: Number(row.seal_broken_count || 0),
    scratchCompletedCount: Number(row.scratch_completed_count || 0),
    claimedAt: row.claimed_at || null,
    createdAt: row.created_at,
  };
}

// ============================================================================
// ROUTE REGISTRATION
// ============================================================================
export function registerRoarGiftRoutes(
  app: Express,
  db: Database.Database,
  deps: GiftRoutesDeps
): void {
  ensureRoarGiftSchema(db);

  // 1. PUBLIC BOOTSTRAP CONFIG (Templates, 23 Occasions, Wax Seals, 8 Personalities, Active Vouchers, Feature Flags)
  app.get('/api/gift/config', (_req, res) => {
    const occasions = (db.prepare('SELECT * FROM gift_occasions WHERE is_active = 1 ORDER BY sort_order ASC, id ASC').all() as any[]).map((o) => ({
      code: o.code,
      name_vi: o.name_vi,
      name_en: o.name_en,
      group: o.occasion_group,
      default_template_code: o.default_template_code,
      default_seal_code: o.default_seal_code,
      sort_order: o.sort_order,
      is_active: o.is_active === 1,
    }));

    const templates = (db.prepare('SELECT * FROM gift_templates WHERE is_active = 1 ORDER BY sort_order ASC, id ASC').all() as any[]).map(mapTemplateRow);

    const waxSeals = (db.prepare('SELECT * FROM gift_wax_seals WHERE is_active = 1 ORDER BY sort_order ASC, id ASC').all() as any[]).map((s) => ({
      code: s.code,
      name_vi: s.name_vi,
      name_en: s.name_en,
      category: s.category,
      glyph: s.glyph,
      personality_id: s.personality_id || null,
      image_key: s.image_key || '',
      is_active: s.is_active === 1,
      sort_order: s.sort_order,
    }));

    const greetingLibrary = (db.prepare('SELECT * FROM gift_greeting_library WHERE is_active = 1 ORDER BY id ASC LIMIT 60').all() as any[]).map((g) => ({
      id: g.id,
      occasion_code: g.occasion_code,
      relationship: g.relationship,
      style: g.style,
      personality_id: g.personality_id || '',
      title_vi: g.title_vi,
      title_en: g.title_en,
      message_vi: g.message_vi,
      message_en: g.message_en,
      signature_vi: g.signature_vi,
      signature_en: g.signature_en,
      is_active: g.is_active === 1,
    }));

    // Real active vouchers from promotions table (no fabricated codes!)
    const activePromos = (db.prepare('SELECT * FROM promotions ORDER BY id DESC LIMIT 30').all() as any[])
      .map((p) => resolvePromoVoucher(db, p.code))
      .filter((v): v is NonNullable<typeof v> => Boolean(v && v.isValid));

    const campaigns = db.prepare('SELECT * FROM gift_campaigns WHERE is_active = 1 ORDER BY id DESC LIMIT 20').all();
    const featureFlags = getFeatureFlags(db);

    res.json({
      occasions,
      templates,
      waxSeals,
      personalities: ROAR_8_PERSONALITIES,
      greetingLibrary,
      activeVouchers: activePromos,
      campaigns,
      featureFlags,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()) && featureFlags.phase1_ai_greeting,
    });
  });

  // 2. ROAR GREETING AI (Server-side Gemini + Rate Limit + Graceful CMS Library Fallback)
  app.post('/api/gift/ai-greetings', async (req: any, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`gift_ai:${ip}`, 18, 10 * 60 * 1000)) {
      res.status(429).json({
        error: 'Bạn đã tạo nhiều gợi ý lời chúc liên tiếp. Vui lòng thử lại sau vài phút hoặc chọn từ thư viện lời chúc ROAR.',
      });
      return;
    }

    const flags = getFeatureFlags(db);
    const body = req.body || {};
    const occasionCode = sanitizeText(body.occasionCode, 40) || 'just_because';
    const occasionLabel = sanitizeText(body.occasionLabel, 80) || occasionCode;
    const relationship = sanitizeText(body.relationship, 40) || 'friend';
    const style = sanitizeText(body.style, 40) || 'roar_brand';
    const length = (['short', 'medium', 'long'].includes(body.length) ? body.length : 'medium') as 'short' | 'medium' | 'long';
    const language = (['vi', 'en', 'bilingual'].includes(body.language) ? body.language : 'vi') as 'vi' | 'en' | 'bilingual';
    const personalityId = sanitizeText(body.personalityId, 12);
    const pers = ROAR_8_PERSONALITIES.find((p) => p.id === personalityId);
    const action = sanitizeText(body.action, 24) as any;

    const recordAiEvent = (source: string) => {
      try {
        db.prepare(`
          INSERT INTO gift_analytics_events (event_name, occasion_code, personality_id, user_id, meta_json)
          VALUES ('gift_ai_greeting_generated', ?, ?, ?, ?)
        `).run(occasionCode, personalityId || '', req.authUser?.userId || null, JSON.stringify({ source, style, language, action: action || 'generate' }));
      } catch {
        // non-fatal
      }
    };

    if (!flags.phase1_ai_greeting || !process.env.GEMINI_API_KEY?.trim()) {
      const fallback = buildCmsGreetingFallback(db, { occasionCode, relationship, style, personalityId, language });
      recordAiEvent('cms_library');
      res.json({
        source: 'cms_library',
        options: fallback,
        noticeVi: 'Đang gợi ý từ Thư viện Lời Chúc ROAR CMS.',
        noticeEn: 'Serving curated greetings from ROAR CMS Library.',
      });
      return;
    }

    try {
      const options = await generateRoarGiftGreetings({
        occasionLabel,
        relationship,
        style,
        length,
        language,
        personalityLabel: pers ? `${pers.title_en} (${pers.name_vi})` : undefined,
        personalitySpirit: pers ? `${pers.spirit_vi} / ${pers.spirit_en}` : undefined,
        recipientFirstName: sanitizeText(body.recipientName, 40),
        senderFirstName: sanitizeText(body.senderName, 40),
        existingDraft: sanitizeText(body.existingDraft, 500),
        action: action || 'generate',
      });
      if (!options.length) throw new Error('Empty AI options');
      recordAiEvent('gemini_ai');
      res.json({ source: 'gemini_ai', options });
    } catch {
      // Spec requirement: if AI fails/unavailable, serve CMS Greeting Library cleanly instead of breaking UX
      const fallback = buildCmsGreetingFallback(db, { occasionCode, relationship, style, personalityId, language });
      recordAiEvent('cms_library_fallback');
      res.json({
        source: 'cms_library',
        options: fallback,
        noticeVi: 'AI đang bận — đã tự động gợi ý từ Thư viện Lời Chúc ROAR CMS.',
        noticeEn: 'AI is busy — showing curated suggestions from ROAR CMS Library.',
      });
    }
  });

  // 3. CREATE WAX-SEAL GIFT CARD V2 (No login required for free cards; strict server validation & rate limit)
  app.post('/api/gift/cards', (req: any, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`gift_create:${ip}`, 25, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Bạn tạo thiệp quá nhanh. Vui lòng chờ một chút trước khi đóng dấu sáp tiếp.' });
      return;
    }

    const b = req.body || {};
    const recipientName = sanitizeText(b.recipientName, 80);
    const senderName = sanitizeText(b.senderName, 80) || req.authUser?.fullName || 'Người bạn từ ROAR COFFEE';
    const message = sanitizeText(b.message, 1200);
    if (!recipientName || message.length < 4) {
      res.status(400).json({ error: 'Vui lòng nhập tên người nhận và lời chúc tối thiểu 4 ký tự.' });
      return;
    }

    const flags = getFeatureFlags(db);
    const occasionCode = sanitizeText(b.occasionCode, 48) || 'just_because';
    const customOccasion = sanitizeText(b.customOccasion, 80);
    const templateCode = sanitizeText(b.templateCode, 48) || 'black_gold';
    const personalityId = sanitizeText(b.personalityId, 16) || null;
    const sealCode = sanitizeText(b.sealCode, 48) || 'roar_logo';
    const sealFinish = sanitizeText(b.sealFinish, 32) || 'gold';
    const sealMonogram = sanitizeText(b.sealMonogram, 18);
    const sealEffect3d = b.sealEffect3d === false ? 0 : 1;
    const cardTitle = sanitizeText(b.cardTitle, 120);
    const signature = sanitizeText(b.signature, 80);
    const secretMessage = flags.phase2_multimedia_and_pin ? sanitizeText(b.secretMessage, 500) : '';
    const language = ['vi', 'en', 'bilingual'].includes(b.language) ? b.language : 'vi';
    const senderIdentityMode = ['visible', 'anonymous', 'reveal_after_open'].includes(b.senderIdentityMode)
      ? b.senderIdentityMode
      : 'visible';

    const sendDate = b.sendDate ? sanitizeText(b.sendDate, 32) : null;
    const openAt = flags.phase2_multimedia_and_pin && b.openAt ? sanitizeText(b.openAt, 40) : null;
    const expiresAt = flags.phase2_multimedia_and_pin && b.expiresAt ? sanitizeText(b.expiresAt, 40) : '';
    const maxViews = flags.phase2_multimedia_and_pin
      ? [0, 1, 3, 5, 10].includes(Number(b.maxViews))
        ? Number(b.maxViews)
        : 0
      : 0;
    const senderHint = flags.phase2_multimedia_and_pin ? sanitizeText(b.senderHint, 140) : '';
    const referralCode = sanitizeText(b.referralCode, 40).toUpperCase();
    const timezone = sanitizeText(b.timezone, 64) || 'Asia/Ho_Chi_Minh';

    const rawPin = sanitizeText(b.pin, 12);
    const pinHint = rawPin ? sanitizeText(b.pinHint, 120) : '';
    if (rawPin && !/^[0-9]{4,8}$/.test(rawPin)) {
      res.status(400).json({ error: 'Mã PIN thiệp riêng tư cần từ 4 đến 8 chữ số.' });
      return;
    }
    const pinHash = rawPin ? hashPin(rawPin) : null;

    const attachmentImageUrl = flags.phase2_multimedia_and_pin ? sanitizeImageDataUrl(b.attachmentImageUrl) : '';
    const attachmentAudioUrl = flags.phase2_multimedia_and_pin ? sanitizeAudioDataUrl(b.attachmentAudioUrl) : '';
    const attachmentVideoUrl = flags.phase2_multimedia_and_pin ? sanitizeSafeExternalVideoUrl(b.attachmentVideoUrl) : '';
    const audioMood = sanitizeText(b.audioMood, 32) || 'chime_warm';

    const allowedModes = ['card_only', 'coffee_suggestion', 'promo_voucher', 'gift_card', 'buy_coffee', 'gift_box', 'budget_choice', 'subscription'];
    const giftMode = allowedModes.includes(b.giftMode) ? b.giftMode : 'card_only';

    // Validate promo voucher strictly against CMS promotions table when requested
    let voucherCode = '';
    if (giftMode === 'promo_voucher' || b.voucherCode) {
      const requestedCode = sanitizeText(b.voucherCode, 32).toUpperCase();
      if (requestedCode) {
        const promo = resolvePromoVoucher(db, requestedCode);
        if (flags.require_server_voucher_validation && (!promo || !promo.isValid)) {
          res.status(400).json({ error: 'Mã ưu đãi được chọn hiện không còn hiệu lực hoặc chưa được kích hoạt trong CMS.' });
          return;
        }
        voucherCode = promo ? promo.code : requestedCode;
      }
    }

    const productSlugs = Array.isArray(b.productSlugs)
      ? b.productSlugs.map((s: any) => sanitizeText(s, 80)).filter(Boolean).slice(0, 4)
      : [];
    const budgetVnd = b.budgetVnd ? Math.max(0, Math.min(50_000_000, Math.floor(Number(b.budgetVnd) || 0))) : null;
    const parentGiftId = sanitizeText(b.parentGiftId, 64) || null;
    const campaignId = sanitizeText(b.campaignId, 64) || null;

    const giftId = generateUnguessableGiftId();
    const initialStatus = b.status === 'draft' ? 'draft' : 'active';
    const isAdminCaller = req.authUser?.role === 'admin';
    const requestedOwnerId = isAdminCaller && b.targetOwnerUserId ? Number(b.targetOwnerUserId) : null;
    const ownerUserId =
      requestedOwnerId && Number.isInteger(requestedOwnerId) && requestedOwnerId > 0
        ? requestedOwnerId
        : req.authUser?.userId || null;

    db.prepare(`
      INSERT INTO gift_cards_v2 (
        gift_id, sender_user_id, sender_name, sender_identity_mode, sender_hint, recipient_name,
        occasion_code, custom_occasion, template_code, personality_id,
        seal_code, seal_finish, seal_monogram, seal_effect_3d,
        card_title, message, signature, secret_message, language,
        send_date, open_at, expires_at, max_views, timezone, pin_hash, pin_hint,
        attachment_image_url, attachment_audio_url, attachment_video_url,
        audio_mood, gift_mode, voucher_code, product_slugs_json, budget_vnd,
        parent_gift_id, campaign_id, referral_code, status
      ) VALUES (
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?
      )
    `).run(
      giftId, ownerUserId, senderName, senderIdentityMode, senderHint, recipientName,
      occasionCode, customOccasion, templateCode, personalityId,
      sealCode, sealFinish, sealMonogram, sealEffect3d,
      cardTitle, message, signature, secretMessage, language,
      sendDate, openAt, expiresAt, maxViews, timezone, pinHash, pinHint,
      attachmentImageUrl, attachmentAudioUrl, attachmentVideoUrl,
      audioMood, giftMode, voucherCode, JSON.stringify(productSlugs), budgetVnd,
      parentGiftId, campaignId, referralCode, initialStatus
    );

    // Track real creation & viral loop events
    const insEvt = db.prepare(`
      INSERT INTO gift_analytics_events (gift_id, event_name, occasion_code, template_code, personality_id, user_id, meta_json)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insEvt.run(
      giftId,
      'gift_created',
      occasionCode,
      templateCode,
      personalityId || '',
      req.authUser?.userId || null,
      JSON.stringify({
        giftMode,
        hasPin: Boolean(pinHash),
        hasOpenAt: Boolean(openAt),
        hasSecretMessage: Boolean(secretMessage),
        senderIdentityMode,
        hasMultimedia: Boolean(attachmentImageUrl || attachmentAudioUrl || attachmentVideoUrl),
      })
    );
    if (parentGiftId) {
      insEvt.run(giftId, 'gift_thank_you_created', occasionCode, templateCode, personalityId || '', req.authUser?.userId || null, JSON.stringify({ parentGiftId }));
      insEvt.run(giftId, 'gift_recipient_became_sender', occasionCode, templateCode, personalityId || '', req.authUser?.userId || null, JSON.stringify({ parentGiftId }));
    }

    // Basic Gift Referral attribution & reward (+20 ROAR points for referrer, anti-self-referral & daily cap)
    let referralCredited = false;
    if (referralCode && referralCode.startsWith('ROAR-GIFT-')) {
      const refNum = Number(referralCode.replace('ROAR-GIFT-', '').trim());
      if (Number.isInteger(refNum) && refNum > 0 && refNum !== Number(req.authUser?.userId || 0)) {
        const referrer = db.prepare('SELECT id FROM users WHERE id = ?').get(refNum) as { id: number } | undefined;
        if (referrer) {
          const todayRefs = (
            db
              .prepare("SELECT COUNT(*) as c FROM gift_referrals WHERE referrer_user_id = ? AND date(created_at) = date('now')")
              .get(referrer.id) as { c: number }
          ).c;
          if (todayRefs < 10) {
            const rewardPts = 20;
            db.prepare(`
              INSERT OR IGNORE INTO gift_referrals (referrer_user_id, referrer_code, referred_gift_id, referred_user_id, reward_points, status)
              VALUES (?, ?, ?, ?, ?, 'credited')
            `).run(referrer.id, referralCode, giftId, req.authUser?.userId || null, rewardPts);

            db.prepare(`
              INSERT INTO points_ledger (user_id, entry_type, points, description_vi, description_en)
              VALUES (?, 'earn_available', ?, ?, ?)
            `).run(
              referrer.id,
              rewardPts,
              `Giới thiệu bạn bè tạo thiệp ROAR Gift (${giftId.slice(0, 12)}) — +${rewardPts} điểm ROAR`,
              `ROAR Gift Referral reward (${giftId.slice(0, 12)}) — +${rewardPts} ROAR points`
            );

            insEvt.run(giftId, 'gift_referral_converted', occasionCode, templateCode, personalityId || '', referrer.id, JSON.stringify({ referralCode, rewardPts }));
            referralCredited = true;
          }
        }
      }
    }

    if (campaignId) {
      db.prepare('UPDATE gift_campaigns SET usage_count = usage_count + 1 WHERE campaign_code = ?').run(campaignId);
    }

    res.status(201).json({
      ok: true,
      giftId,
      status: initialStatus,
      ownerUserId,
      sharePath: `/gift/${giftId}`,
      referralCredited,
    });
  });

  // 4. GET GIFT CARD (V2 + Backwards-Compatible Legacy gift_unboxings lookup!)
  app.get('/api/gift/cards/:giftId', (req: any, res) => {
    const giftId = sanitizeText(req.params.giftId, 80);
    if (!giftId) {
      res.status(400).json({ error: 'Invalid gift ID' });
      return;
    }

    let row = db
      .prepare('SELECT * FROM gift_cards_v2 WHERE gift_id = ? OR LOWER(gift_id) = LOWER(?)')
      .get(giftId, giftId) as any;

    // Also allow opening directly via digital gift card code or group board code
    if (!row) {
      const dc = db
        .prepare('SELECT linked_gift_id FROM digital_gift_cards WHERE UPPER(card_code) = UPPER(?) AND linked_gift_id != ""')
        .get(giftId) as any;
      const linkedId = dc?.linked_gift_id;
      if (linkedId) {
        row = db.prepare('SELECT * FROM gift_cards_v2 WHERE gift_id = ?').get(linkedId) as any;
      }
    }
    if (!row) {
      const gb = db
        .prepare('SELECT sealed_gift_id FROM group_card_boards WHERE UPPER(board_code) = UPPER(?) AND sealed_gift_id != ""')
        .get(giftId) as any;
      if (gb?.sealed_gift_id) {
        row = db.prepare('SELECT * FROM gift_cards_v2 WHERE gift_id = ?').get(gb.sealed_gift_id) as any;
      }
    }

    if (row) {
      if (row.status === 'revoked' || row.status === 'archived') {
        res.status(410).json({ error: 'Thiệp quà tặng này đã bị người gửi thu hồi quyền truy cập.', status: row.status });
        return;
      }

      if (!row.pin_hash) {
        db.prepare(`
          UPDATE gift_cards_v2
          SET opened_count = opened_count + 1,
              first_opened_at = COALESCE(first_opened_at, datetime('now'))
          WHERE id = ?
        `).run(row.id);

        db.prepare(`
          INSERT INTO gift_analytics_events (gift_id, event_name, occasion_code, template_code, personality_id, user_id)
          VALUES (?, 'gift_opened', ?, ?, ?, ?)
        `).run(row.gift_id, row.occasion_code, row.template_code, row.personality_id || '', req.authUser?.userId || null);
      }

      res.json({
        gift: mapCardRowPublic(
          db,
          { ...row, opened_count: Number(row.opened_count || 0) + (row.pin_hash ? 0 : 1) },
          { pinVerified: false }
        ),
      });
      return;
    }

    // Backwards compatibility: check legacy gift_unboxings table (e.g. roar-reserve-gift-demo & existing links)
    const legacy = db
      .prepare('SELECT * FROM gift_unboxings WHERE gift_token = ? OR LOWER(gift_token) = LOWER(?)')
      .get(giftId, giftId) as any;
    if (legacy) {
      db.prepare(`
        UPDATE gift_unboxings
        SET opened_count = opened_count + 1,
            first_opened_at = COALESCE(first_opened_at, datetime('now'))
        WHERE id = ?
      `).run(legacy.id);

      let slugs: string[] = [];
      try {
        slugs = JSON.parse(legacy.product_slugs_json || '[]');
      } catch {
        slugs = [];
      }
      const themeMap: Record<string, string> = { gold: 'black_gold', emerald: 'forest_green', cream: 'natural_cream' };
      const voucherMeta = legacy.voucher_code ? resolvePromoVoucher(db, legacy.voucher_code) : null;

      res.json({
        gift: {
          giftId: legacy.gift_token,
          isLegacy: true,
          senderName: legacy.sender_name,
          senderIdentityMode: 'visible',
          recipientName: legacy.recipient_name,
          occasionCode: 'just_because',
          templateCode: themeMap[legacy.card_theme] || 'black_gold',
          personalityId: null,
          sealCode: 'roar_logo',
          sealFinish: 'gold',
          sealEffect3d: true,
          cardTitle: legacy.gift_summary_vi || 'Thiệp Mở Quà Sáp Vàng · ROAR COFFEE',
          message: legacy.message,
          signature: '',
          secretMessage: '',
          hasSecretMessage: false,
          language: 'vi',
          hasPin: false,
          isPinLocked: false,
          isTimeLocked: false,
          audioMood: legacy.audio_mood || 'chime_warm',
          giftMode: legacy.voucher_code ? 'promo_voucher' : slugs.length ? 'coffee_suggestion' : 'card_only',
          voucherCode: legacy.voucher_code || '',
          voucherMeta,
          productSlugs: slugs,
          products: hydrateProductsBySlugs(db, slugs),
          status: 'active',
          openedCount: Number(legacy.opened_count || 0) + 1,
          sealBrokenCount: 0,
          scratchCompletedCount: 0,
          claimedAt: legacy.claimed_at || null,
          createdAt: legacy.created_at,
        },
      });
      return;
    }

    res.status(404).json({ error: 'Không tìm thấy thiệp quà tặng này.' });
  });

  // 5. VERIFY PIN FOR PRIVATE GIFT CARD (Rate-limited + scrypt timing-safe)
  app.post('/api/gift/cards/:giftId/verify-pin', (req: any, res) => {
    const giftId = sanitizeText(req.params.giftId, 80);
    const ip = getClientIp(req);
    if (!checkRateLimit(`gift_pin:${giftId}:${ip}`, 8, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Nhập sai PIN quá nhiều lần. Vui lòng thử lại sau 10 phút.' });
      return;
    }
    const pin = sanitizeText(req.body?.pin, 12);
    const row = db
      .prepare('SELECT * FROM gift_cards_v2 WHERE gift_id = ? OR LOWER(gift_id) = LOWER(?)')
      .get(giftId, giftId) as any;
    if (!row || row.status === 'revoked' || row.status === 'archived') {
      res.status(404).json({ error: 'Thiệp không tồn tại hoặc đã bị thu hồi.' });
      return;
    }
    if (!row.pin_hash || !verifyPinHash(pin, row.pin_hash)) {
      res.status(403).json({ error: 'Mã PIN không chính xác. Vui lòng kiểm tra lại với người gửi.' });
      return;
    }
    db.prepare(`
      UPDATE gift_cards_v2
      SET opened_count = opened_count + 1,
          first_opened_at = COALESCE(first_opened_at, datetime('now'))
      WHERE id = ?
    `).run(row.id);
    db.prepare(`
      INSERT INTO gift_analytics_events (gift_id, event_name, occasion_code, template_code, personality_id, user_id)
      VALUES (?, 'gift_pin_unlocked', ?, ?, ?, ?)
    `).run(row.gift_id, row.occasion_code, row.template_code, row.personality_id || '', req.authUser?.userId || null);

    res.json({
      ok: true,
      gift: mapCardRowPublic(db, { ...row, opened_count: Number(row.opened_count || 0) + 1 }, { pinVerified: true }),
    });
  });

  // 6. TRACK FUNNEL EVENT (seal_broken, scratch_completed, secret_revealed, share_clicked, product_clicked, add_to_cart, etc.)
  app.post('/api/gift/cards/:giftId/event', (req: any, res) => {
    const giftId = sanitizeText(req.params.giftId, 80);
    const allowedEvents = new Set([
      'gift_studio_viewed',
      'gift_creation_started',
      'gift_template_selected',
      'gift_personality_selected',
      'gift_previewed',
      'gift_share_clicked',
      'gift_qr_downloaded',
      'gift_seal_broken',
      'gift_message_viewed',
      'gift_secret_revealed',
      'gift_secret_sender_revealed',
      'gift_pin_unlocked',
      'gift_video_played',
      'gift_audio_played',
      'gift_scratch_completed',
      'gift_reward_revealed',
      'gift_voucher_claimed',
      'gift_product_clicked',
      'gift_add_to_cart',
      'gift_quiz_completed',
      'gift_referral_copied',
    ]);
    const eventName = sanitizeText(req.body?.eventName, 48);
    if (!allowedEvents.has(eventName)) {
      res.status(400).json({ error: 'Invalid event name' });
      return;
    }

    const row = giftId && giftId !== 'studio'
      ? (db.prepare('SELECT id, occasion_code, template_code, personality_id FROM gift_cards_v2 WHERE gift_id = ?').get(giftId) as any)
      : null;

    if (row) {
      if (eventName === 'gift_seal_broken') {
        db.prepare('UPDATE gift_cards_v2 SET seal_broken_count = seal_broken_count + 1 WHERE id = ?').run(row.id);
      } else if (eventName === 'gift_scratch_completed') {
        db.prepare('UPDATE gift_cards_v2 SET scratch_completed_count = scratch_completed_count + 1 WHERE id = ?').run(row.id);
      } else if (eventName === 'gift_secret_revealed') {
        db.prepare('UPDATE gift_cards_v2 SET secret_revealed_count = secret_revealed_count + 1 WHERE id = ?').run(row.id);
      } else if (eventName === 'gift_secret_sender_revealed') {
        db.prepare('UPDATE gift_cards_v2 SET sender_revealed_count = sender_revealed_count + 1 WHERE id = ?').run(row.id);
      }
    }

    db.prepare(`
      INSERT INTO gift_analytics_events (gift_id, event_name, occasion_code, template_code, personality_id, channel, device_type, user_id, meta_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      giftId || '',
      eventName,
      sanitizeText(req.body?.occasionCode || row?.occasion_code, 48),
      sanitizeText(req.body?.templateCode || row?.template_code, 48),
      sanitizeText(req.body?.personalityId || row?.personality_id, 16),
      sanitizeText(req.body?.channel, 32),
      sanitizeText(req.body?.deviceType, 24),
      req.authUser?.userId || null,
      JSON.stringify(req.body?.meta && typeof req.body.meta === 'object' ? req.body.meta : {})
    );

    res.json({ ok: true });
  });

  // 7. CLAIM VOUCHER / REWARD ON SERVER (Strict server-side validation, idempotent)
  app.post('/api/gift/cards/:giftId/claim', (req: any, res) => {
    const giftId = sanitizeText(req.params.giftId, 80);
    const row = db.prepare('SELECT * FROM gift_cards_v2 WHERE gift_id = ?').get(giftId) as any;
    if (row) {
      if (row.status !== 'active') {
        res.status(410).json({ error: 'Thiệp này không còn khả dụng.' });
        return;
      }
      if (row.open_at && new Date(row.open_at).getTime() > Date.now()) {
        res.status(403).json({ error: 'Chưa đến thời điểm mở thiệp.' });
        return;
      }
      if (!row.voucher_code) {
        res.json({ ok: true, hasVoucher: false, message: 'Thiệp chúc mừng tinh thần — không kèm mã ưu đãi.' });
        return;
      }
      const promo = resolvePromoVoucher(db, row.voucher_code);
      if (!promo || !promo.isValid) {
        res.status(400).json({
          error:
            promo?.reason === 'expired'
              ? 'Mã ưu đãi trên thiệp đã hết hạn sử dụng.'
              : promo?.reason === 'exhausted'
                ? 'Mã ưu đãi đã hết lượt sử dụng.'
                : 'Mã ưu đãi hiện không còn hiệu lực.',
          reason: promo?.reason || 'invalid',
        });
        return;
      }
      db.prepare("UPDATE gift_cards_v2 SET claimed_at = COALESCE(claimed_at, datetime('now')) WHERE id = ?").run(row.id);
      db.prepare(`
        INSERT INTO gift_analytics_events (gift_id, event_name, occasion_code, template_code, personality_id, user_id, meta_json)
        VALUES (?, 'gift_voucher_claimed', ?, ?, ?, ?, ?)
      `).run(giftId, row.occasion_code, row.template_code, row.personality_id || '', req.authUser?.userId || null, JSON.stringify({ voucherCode: promo.code }));
      res.json({ ok: true, hasVoucher: true, voucherCode: promo.code, voucherMeta: promo });
      return;
    }

    // Legacy fallback
    const legacy = db.prepare('SELECT id, voucher_code FROM gift_unboxings WHERE gift_token = ?').get(giftId) as any;
    if (!legacy) {
      res.status(404).json({ error: 'Không tìm thấy thiệp quà tặng.' });
      return;
    }
    db.prepare("UPDATE gift_unboxings SET claimed_at = COALESCE(claimed_at, datetime('now')) WHERE id = ?").run(legacy.id);
    const promo = legacy.voucher_code ? resolvePromoVoucher(db, legacy.voucher_code) : null;
    res.json({ ok: true, hasVoucher: Boolean(legacy.voucher_code), voucherCode: legacy.voucher_code || '', voucherMeta: promo });
  });

  // 8. RECIPIENT REPORT INAPPROPRIATE CONTENT
  app.post('/api/gift/cards/:giftId/report', (req: any, res) => {
    const giftId = sanitizeText(req.params.giftId, 80);
    const reason = sanitizeText(req.body?.reason, 80) || 'inappropriate';
    const details = sanitizeText(req.body?.details, 500);
    db.prepare(`
      INSERT INTO gift_reports (gift_id, reason, details, reporter_ip)
      VALUES (?, ?, ?, ?)
    `).run(giftId, reason, details, getClientIp(req));
    res.status(201).json({ ok: true });
  });

  // 9. AUTHENTICATED MY GIFTS (/account & /account/gifts) — Strictly owner-scoped!
  app.get('/api/gift/mine', deps.requireAuth, (req: any, res) => {
    const uid = req.authUser.userId;
    const rows = db
      .prepare('SELECT * FROM gift_cards_v2 WHERE sender_user_id = ? ORDER BY id DESC LIMIT 120')
      .all(uid) as any[];
    const cards = rows.map((r) => ({
      giftId: r.gift_id,
      senderName: r.sender_name,
      recipientName: r.recipient_name,
      occasionCode: r.occasion_code,
      customOccasion: r.custom_occasion || '',
      templateCode: r.template_code,
      personalityId: r.personality_id || null,
      sealCode: r.seal_code,
      sealFinish: r.seal_finish,
      cardTitle: r.card_title,
      message: String(r.message || ''),
      messagePreview: String(r.message || '').slice(0, 120),
      signature: String(r.signature || ''),
      giftMode: r.gift_mode,
      voucherCode: r.voucher_code || '',
      hasPin: Boolean(r.pin_hash),
      openAt: r.open_at || null,
      status: r.status,
      openedCount: Number(r.opened_count || 0),
      sealBrokenCount: Number(r.seal_broken_count || 0),
      scratchCompletedCount: Number(r.scratch_completed_count || 0),
      claimedAt: r.claimed_at || null,
      createdAt: r.created_at,
    }));

    const summary = {
      total: cards.length,
      active: cards.filter((c) => c.status === 'active').length,
      draft: cards.filter((c) => c.status === 'draft').length,
      revoked: cards.filter((c) => c.status === 'revoked').length,
      archived: cards.filter((c) => c.status === 'archived').length,
      totalOpens: cards.reduce((s, c) => s + c.openedCount, 0),
      totalUnseals: cards.reduce((s, c) => s + c.sealBrokenCount, 0),
      totalClaimed: cards.filter((c) => Boolean(c.claimedAt)).length,
    };

    const unlockedSeals = Array.from(new Set(cards.map((c) => c.sealCode).filter(Boolean)));
    const unlockedPersonalities = Array.from(new Set(cards.map((c) => c.personalityId).filter(Boolean)));
    res.json({ cards, summary, unlockedSeals, unlockedPersonalities });
  });

  app.patch('/api/gift/cards/:giftId', deps.requireAuth, (req: any, res) => {
    const giftId = sanitizeText(req.params.giftId, 80);
    const existing = db.prepare('SELECT * FROM gift_cards_v2 WHERE gift_id = ?').get(giftId) as any;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy thiệp.' });
      return;
    }
    const isAdmin = req.authUser.role === 'admin';
    if (Number(existing.sender_user_id) !== Number(req.authUser.userId) && !isAdmin) {
      res.status(403).json({ error: 'Bạn không có quyền chỉnh sửa thiệp này.' });
      return;
    }

    const b = req.body || {};
    const nextStatus = ['active', 'draft', 'revoked', 'archived'].includes(b.status) ? b.status : existing.status;
    let nextPinHash = existing.pin_hash;
    let nextPinHint = existing.pin_hint || '';
    if (b.clearPin === true) {
      nextPinHash = null;
      nextPinHint = '';
    } else if (typeof b.pin === 'string' && b.pin.trim()) {
      const cleanPin = b.pin.trim();
      if (!/^[0-9]{4,8}$/.test(cleanPin)) {
        res.status(400).json({ error: 'Mã PIN cần từ 4 đến 8 chữ số.' });
        return;
      }
      nextPinHash = hashPin(cleanPin);
      if (typeof b.pinHint === 'string') nextPinHint = sanitizeText(b.pinHint, 120);
    } else if (typeof b.pinHint === 'string' && nextPinHash) {
      nextPinHint = sanitizeText(b.pinHint, 120);
    }

    const nextSenderName = typeof b.senderName === 'string' && b.senderName.trim() ? sanitizeText(b.senderName, 80) : existing.sender_name;
    const nextRecipientName = typeof b.recipientName === 'string' && b.recipientName.trim() ? sanitizeText(b.recipientName, 80) : existing.recipient_name;
    const nextCardTitle = typeof b.cardTitle === 'string' ? sanitizeText(b.cardTitle, 120) : existing.card_title;
    const nextMessage = typeof b.message === 'string' && b.message.trim().length >= 4 ? sanitizeText(b.message, 1200) : existing.message;
    const nextSignature = typeof b.signature === 'string' ? sanitizeText(b.signature, 80) : existing.signature;
    const nextOccasion = typeof b.occasionCode === 'string' && b.occasionCode.trim() ? sanitizeText(b.occasionCode, 48) : existing.occasion_code;
    const nextTemplate = typeof b.templateCode === 'string' && b.templateCode.trim() ? sanitizeText(b.templateCode, 48) : existing.template_code;
    const nextSeal = typeof b.sealCode === 'string' && b.sealCode.trim() ? sanitizeText(b.sealCode, 48) : existing.seal_code;
    const nextSealFinish = typeof b.sealFinish === 'string' && b.sealFinish.trim() ? sanitizeText(b.sealFinish, 32) : existing.seal_finish;
    const nextVoucher = typeof b.voucherCode === 'string' ? sanitizeText(b.voucherCode, 32).toUpperCase() : existing.voucher_code;
    const nextOpenAt = b.openAt !== undefined ? (b.openAt ? sanitizeText(b.openAt, 40) : null) : existing.open_at;
    const nextOwnerId =
      isAdmin && b.targetOwnerUserId !== undefined
        ? Number(b.targetOwnerUserId) > 0
          ? Number(b.targetOwnerUserId)
          : null
        : existing.sender_user_id;

    db.prepare(`
      UPDATE gift_cards_v2
      SET status = ?, pin_hash = ?, pin_hint = ?, sender_user_id = ?, sender_name = ?, recipient_name = ?,
          card_title = ?, message = ?, signature = ?, occasion_code = ?, template_code = ?,
          seal_code = ?, seal_finish = ?, voucher_code = ?, open_at = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      nextStatus, nextPinHash, nextPinHint, nextOwnerId, nextSenderName, nextRecipientName,
      nextCardTitle, nextMessage, nextSignature, nextOccasion, nextTemplate,
      nextSeal, nextSealFinish, nextVoucher, nextOpenAt, existing.id
    );

    res.json({ ok: true, status: nextStatus, hasPin: Boolean(nextPinHash), pinHint: nextPinHint });
  });

  app.delete('/api/gift/cards/:giftId', deps.requireAuth, (req: any, res) => {
    const giftId = sanitizeText(req.params.giftId, 80);
    const existing = db.prepare('SELECT * FROM gift_cards_v2 WHERE gift_id = ?').get(giftId) as any;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy thiệp.' });
      return;
    }
    if (Number(existing.sender_user_id) !== Number(req.authUser.userId) && req.authUser.role !== 'admin') {
      res.status(403).json({ error: 'Bạn không có quyền xóa thiệp này.' });
      return;
    }
    // Archive/revoke softly to preserve audit/analytics integrity while removing recipient access
    db.prepare("UPDATE gift_cards_v2 SET status = 'archived', message = '', secret_message = '', attachment_image_url = '', attachment_audio_url = '', updated_at = datetime('now') WHERE id = ?").run(existing.id);
    res.json({ ok: true });
  });

  // 10. GIFT CALENDAR (Authenticated personal occasion reminders)
  app.get('/api/gift/calendar', deps.requireAuth, (req: any, res) => {
    const rows = db
      .prepare('SELECT * FROM gift_calendar_events WHERE user_id = ? ORDER BY event_date ASC, id DESC')
      .all(req.authUser.userId);
    res.json({ events: rows });
  });

  app.post('/api/gift/calendar', deps.requireAuth, (req: any, res) => {
    const b = req.body || {};
    const recipientName = sanitizeText(b.recipientName, 80);
    const eventTitle = sanitizeText(b.eventTitle, 120);
    const eventDate = sanitizeText(b.eventDate, 16);
    if (!recipientName || !eventTitle || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
      res.status(400).json({ error: 'Vui lòng nhập đầy đủ tên người nhận, tiêu đề và ngày sự kiện (YYYY-MM-DD).' });
      return;
    }
    const remindDays = [1, 3, 7, 14, 30].includes(Number(b.remindDaysBefore)) ? Number(b.remindDaysBefore) : 7;
    const channel = ['in_app', 'email', 'web_push'].includes(b.channel) ? b.channel : 'in_app';
    const info = db.prepare(`
      INSERT INTO gift_calendar_events (user_id, recipient_name, occasion_code, event_title, event_date, remind_days_before, channel, notes, linked_gift_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      req.authUser.userId,
      recipientName,
      sanitizeText(b.occasionCode, 40) || 'birthday',
      eventTitle,
      eventDate,
      remindDays,
      channel,
      sanitizeText(b.notes, 300),
      sanitizeText(b.linkedGiftId, 64)
    );
    const created = db.prepare('SELECT * FROM gift_calendar_events WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ ok: true, event: created });
  });

  app.patch('/api/gift/calendar/:id', deps.requireAuth, (req: any, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM gift_calendar_events WHERE id = ? AND user_id = ?').get(id, req.authUser.userId) as any;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy sự kiện.' });
      return;
    }
    const remindersEnabled = req.body?.remindersEnabled !== undefined ? (req.body.remindersEnabled ? 1 : 0) : existing.reminders_enabled;
    const linkedGiftId = req.body?.linkedGiftId !== undefined ? sanitizeText(req.body.linkedGiftId, 64) : existing.linked_gift_id;
    db.prepare("UPDATE gift_calendar_events SET reminders_enabled = ?, linked_gift_id = ?, updated_at = datetime('now') WHERE id = ?").run(remindersEnabled, linkedGiftId, id);
    res.json({ ok: true });
  });

  app.delete('/api/gift/calendar/:id', deps.requireAuth, (req: any, res) => {
    const id = Number(req.params.id);
    db.prepare('DELETE FROM gift_calendar_events WHERE id = ? AND user_id = ?').run(id, req.authUser.userId);
    res.json({ ok: true });
  });

  // 10b. PHASE 2: PERSONALITY QUIZ COMPLETION TRACKING
  app.post('/api/gift/quiz-complete', (req: any, res) => {
    const primaryId = sanitizeText(req.body?.primaryPersonalityId, 12).toUpperCase();
    const secondaryId = sanitizeText(req.body?.secondaryPersonalityId, 12).toUpperCase();
    const validIds = new Set<string>(ROAR_8_PERSONALITIES.map((p) => p.id));
    if (!validIds.has(primaryId)) {
      res.status(400).json({ error: 'Invalid personality ID' });
      return;
    }
    db.prepare(`
      INSERT INTO gift_quiz_results (user_id, primary_personality_id, secondary_personality_id)
      VALUES (?, ?, ?)
    `).run(req.authUser?.userId || null, primaryId, validIds.has(secondaryId) ? secondaryId : '');

    db.prepare(`
      INSERT INTO gift_analytics_events (gift_id, event_name, personality_id, user_id, meta_json)
      VALUES ('quiz', 'gift_quiz_completed', ?, ?, ?)
    `).run(primaryId, req.authUser?.userId || null, JSON.stringify({ secondaryId }));

    res.status(201).json({ ok: true, primaryPersonalityId: primaryId });
  });

  // 10c. PHASE 2: LIVE VOUCHER ENGINE VALIDATOR (Public read-only check)
  app.post('/api/gift/vouchers/validate', (req: any, res) => {
    const code = sanitizeText(req.body?.code, 32).toUpperCase();
    if (!code) {
      res.status(400).json({ ok: false, error: 'Vui lòng nhập mã ưu đãi.' });
      return;
    }
    const promo = resolvePromoVoucher(db, code);
    if (!promo) {
      res.status(404).json({ ok: false, error: 'Không tìm thấy mã ưu đãi này trong hệ thống ROAR CMS.' });
      return;
    }
    res.json({ ok: promo.isValid, voucher: promo });
  });

  // 10d. PHASE 2: BASIC GIFT REFERRAL SUMMARY (Authenticated)
  app.get('/api/gift/referral/me', deps.requireAuth, (req: any, res) => {
    const uid = Number(req.authUser.userId);
    const referralCode = `ROAR-GIFT-${uid}`;
    const rows = db
      .prepare(`
        SELECT r.id, r.referred_gift_id, r.reward_points, r.status, r.created_at,
               g.recipient_name, g.occasion_code, g.opened_count
        FROM gift_referrals r
        LEFT JOIN gift_cards_v2 g ON g.gift_id = r.referred_gift_id
        WHERE r.referrer_user_id = ?
        ORDER BY r.id DESC
        LIMIT 30
      `)
      .all(uid) as any[];

    const totalReferred = rows.length;
    const totalPointsEarned = rows.reduce((s, r) => s + Number(r.reward_points || 0), 0);
    const totalOpensFromReferrals = rows.reduce((s, r) => s + Number(r.opened_count || 0), 0);

    res.json({
      referralCode,
      sharePath: `/gift/studio?ref=${referralCode}`,
      rewardPerReferral: 20,
      totalReferred,
      totalPointsEarned,
      totalOpensFromReferrals,
      recentReferrals: rows,
    });
  });

  // ============================================================================
  // 11. ROAR GIFT ADMIN CENTER APIs (RBAC Protected + Audit Logged + Phase 2 Advanced Analytics)
  // ============================================================================
  const requireGiftAdmin = deps.requirePermission('promotions');

  app.get('/api/admin/gift/dashboard', requireGiftAdmin, (req: any, res) => {
    const range = ['7d', '30d', 'all'].includes(String(req.query?.range)) ? String(req.query.range) : 'all';
    const cardWhere =
      range === '7d'
        ? "WHERE created_at >= datetime('now', '-7 days')"
        : range === '30d'
          ? "WHERE created_at >= datetime('now', '-30 days')"
          : '';
    const cardAnd = cardWhere ? cardWhere.replace(/^WHERE/, 'AND') : '';

    const totalV2 = (db.prepare(`SELECT COUNT(*) as c FROM gift_cards_v2 ${cardWhere}`).get() as { c: number }).c;
    const totalLegacy = (db.prepare('SELECT COUNT(*) as c FROM gift_unboxings').get() as { c: number }).c;
    const uniqueSenders = (db.prepare(`SELECT COUNT(DISTINCT COALESCE(CAST(sender_user_id AS TEXT), sender_name)) as c FROM gift_cards_v2 ${cardWhere}`).get() as { c: number }).c;
    const openedCards = (db.prepare(`SELECT COUNT(*) as c FROM gift_cards_v2 WHERE opened_count > 0 ${cardAnd}`).get() as { c: number }).c;
    const totalOpens = (db.prepare(`SELECT COALESCE(SUM(opened_count), 0) as s FROM gift_cards_v2 ${cardWhere}`).get() as { s: number }).s;
    const sealBrokenCards = (db.prepare(`SELECT COUNT(*) as c FROM gift_cards_v2 WHERE seal_broken_count > 0 ${cardAnd}`).get() as { c: number }).c;
    const scratchCards = (db.prepare(`SELECT COUNT(*) as c FROM gift_cards_v2 WHERE scratch_completed_count > 0 ${cardAnd}`).get() as { c: number }).c;
    const claimedCards = (db.prepare(`SELECT COUNT(*) as c FROM gift_cards_v2 WHERE claimed_at IS NOT NULL ${cardAnd}`).get() as { c: number }).c;
    const thankYouCards = (db.prepare(`SELECT COUNT(*) as c FROM gift_cards_v2 WHERE parent_gift_id IS NOT NULL ${cardAnd}`).get() as { c: number }).c;

    // Phase 2 feature adoption metrics
    const multimediaCount = (
      db
        .prepare(`SELECT COUNT(*) as c FROM gift_cards_v2 WHERE (attachment_image_url != '' OR attachment_audio_url != '' OR attachment_video_url != '') ${cardAnd}`)
        .get() as { c: number }
    ).c;
    const scheduledCount = (
      db.prepare(`SELECT COUNT(*) as c FROM gift_cards_v2 WHERE open_at IS NOT NULL AND open_at != '' ${cardAnd}`).get() as { c: number }
    ).c;
    const secretMessageCount = (
      db.prepare(`SELECT COUNT(*) as c FROM gift_cards_v2 WHERE secret_message IS NOT NULL AND secret_message != '' ${cardAnd}`).get() as { c: number }
    ).c;
    const secretSenderCount = (
      db.prepare(`SELECT COUNT(*) as c FROM gift_cards_v2 WHERE sender_identity_mode IN ('anonymous', 'reveal_after_open') ${cardAnd}`).get() as { c: number }
    ).c;
    const privatePinCount = (
      db.prepare(`SELECT COUNT(*) as c FROM gift_cards_v2 WHERE (pin_hash IS NOT NULL OR max_views > 0 OR (expires_at IS NOT NULL AND expires_at != '')) ${cardAnd}`).get() as { c: number }
    ).c;
    const secretRevealedCards = (
      db.prepare(`SELECT COUNT(*) as c FROM gift_cards_v2 WHERE secret_revealed_count > 0 ${cardAnd}`).get() as { c: number }
    ).c;

    const quizCompletions = (db.prepare(`SELECT COUNT(*) as c FROM gift_quiz_results ${cardWhere}`).get() as { c: number }).c;
    const quizDistribution = db
      .prepare(`SELECT primary_personality_id as personality_id, COUNT(*) as count FROM gift_quiz_results ${cardWhere} GROUP BY primary_personality_id ORDER BY count DESC`)
      .all();

    const referralStats = db
      .prepare(`SELECT COUNT(*) as conversions, COALESCE(SUM(reward_points), 0) as totalPoints FROM gift_referrals ${cardWhere}`)
      .get() as { conversions: number; totalPoints: number };

    const eventCounts = db
      .prepare(`SELECT event_name, COUNT(*) as count FROM gift_analytics_events ${cardWhere} GROUP BY event_name`)
      .all() as Array<{ event_name: string; count: number }>;
    const eventsMap: Record<string, number> = {};
    for (const e of eventCounts) eventsMap[e.event_name] = e.count;

    // 14-day daily trend
    const dailyCreated = db
      .prepare(`
        SELECT date(created_at) as d, COUNT(*) as c
        FROM gift_cards_v2
        WHERE created_at >= datetime('now', '-13 days')
        GROUP BY date(created_at)
      `)
      .all() as Array<{ d: string; c: number }>;
    const dailyOpened = db
      .prepare(`
        SELECT date(created_at) as d, COUNT(*) as c
        FROM gift_analytics_events
        WHERE event_name = 'gift_opened' AND created_at >= datetime('now', '-13 days')
        GROUP BY date(created_at)
      `)
      .all() as Array<{ d: string; c: number }>;
    const dailyClaimed = db
      .prepare(`
        SELECT date(created_at) as d, COUNT(*) as c
        FROM gift_analytics_events
        WHERE event_name = 'gift_voucher_claimed' AND created_at >= datetime('now', '-13 days')
        GROUP BY date(created_at)
      `)
      .all() as Array<{ d: string; c: number }>;

    const mapCreated = new Map(dailyCreated.map((r) => [r.d, Number(r.c)]));
    const mapOpened = new Map(dailyOpened.map((r) => [r.d, Number(r.c)]));
    const mapClaimed = new Map(dailyClaimed.map((r) => [r.d, Number(r.c)]));
    const dailyTrend: Array<{ date: string; created: number; opened: number; claimed: number }> = [];
    for (let i = 13; i >= 0; i--) {
      const dt = new Date(Date.now() - i * 86400_000);
      const iso = dt.toISOString().slice(0, 10);
      dailyTrend.push({
        date: iso,
        created: mapCreated.get(iso) || 0,
        opened: mapOpened.get(iso) || 0,
        claimed: mapClaimed.get(iso) || 0,
      });
    }

    const byOccasion = db
      .prepare(`SELECT occasion_code, COUNT(*) as count FROM gift_cards_v2 ${cardWhere} GROUP BY occasion_code ORDER BY count DESC LIMIT 10`)
      .all();
    const byTemplate = db
      .prepare(`SELECT template_code, COUNT(*) as count FROM gift_cards_v2 ${cardWhere} GROUP BY template_code ORDER BY count DESC LIMIT 10`)
      .all();
    const byPersonality = db
      .prepare(`SELECT COALESCE(personality_id, 'none') as personality_id, COUNT(*) as count FROM gift_cards_v2 ${cardWhere} GROUP BY personality_id ORDER BY count DESC`)
      .all();

    // Voucher Engine performance summary
    const voucherRows = db.prepare('SELECT * FROM promotions ORDER BY id DESC LIMIT 40').all() as any[];
    const attachedByCode = new Map<string, { attached: number; claimed: number }>();
    const cardVoucherAgg = db
      .prepare("SELECT UPPER(voucher_code) as code, COUNT(*) as attached, SUM(CASE WHEN claimed_at IS NOT NULL THEN 1 ELSE 0 END) as claimed FROM gift_cards_v2 WHERE voucher_code != '' GROUP BY UPPER(voucher_code)")
      .all() as Array<{ code: string; attached: number; claimed: number }>;
    for (const r of cardVoucherAgg) {
      attachedByCode.set(r.code, { attached: Number(r.attached || 0), claimed: Number(r.claimed || 0) });
    }
    const vouchers = voucherRows.map((p) => {
      const resolved = resolvePromoVoucher(db, p.code);
      const stats = attachedByCode.get(String(p.code).toUpperCase()) || { attached: 0, claimed: 0 };
      return {
        id: p.id,
        code: p.code,
        title_vi: p.title_vi,
        title_en: p.title_en,
        promo_type: p.promo_type,
        discount_type: p.discount_type,
        discount_value: Number(p.discount_value || 0),
        min_order_value: Number(p.min_order_value || 0),
        start_date: p.start_date,
        end_date: p.end_date,
        usage_limit: Number(p.usage_limit || 0),
        used_count: Number(p.used_count || 0),
        active: Number(p.active || 0),
        isValid: Boolean(resolved?.isValid),
        invalidReason: resolved?.reason || '',
        giftAttachedCount: stats.attached,
        giftClaimedCount: stats.claimed,
      };
    });

    const recentCards = db
      .prepare('SELECT gift_id, sender_user_id, sender_name, sender_identity_mode, recipient_name, occasion_code, template_code, personality_id, seal_code, seal_finish, card_title, message, signature, gift_mode, voucher_code, open_at, expires_at, max_views, pin_hash, secret_message, attachment_image_url, attachment_audio_url, attachment_video_url, campaign_id, referral_code, status, opened_count, seal_broken_count, claimed_at, created_at FROM gift_cards_v2 ORDER BY id DESC LIMIT 100')
      .all()
      .map((c: any) => ({
        ...c,
        hasPin: Boolean(c.pin_hash),
        hasSecret: Boolean(c.secret_message),
        hasMedia: Boolean(c.attachment_image_url || c.attachment_audio_url || c.attachment_video_url),
        pin_hash: undefined,
        secret_message: undefined,
        attachment_image_url: undefined,
        attachment_audio_url: undefined,
      }));
    const membersDirectory = db
      .prepare('SELECT id, full_name, email, phone, tier FROM users ORDER BY id DESC LIMIT 150')
      .all() as Array<{ id: number; full_name: string; email: string; phone: string; tier: string }>;

    const occasions = db.prepare('SELECT * FROM gift_occasions ORDER BY sort_order ASC, id ASC').all();
    const templates = (db.prepare('SELECT * FROM gift_templates ORDER BY sort_order ASC, id ASC').all() as any[]).map(mapTemplateRow);
    const waxSeals = db.prepare('SELECT * FROM gift_wax_seals ORDER BY sort_order ASC, id ASC').all();
    const greetingLibrary = db.prepare('SELECT * FROM gift_greeting_library ORDER BY id DESC LIMIT 100').all();
    const campaigns = db.prepare('SELECT * FROM gift_campaigns ORDER BY id DESC').all();
    const featureFlagsRows = db.prepare('SELECT * FROM gift_feature_flags ORDER BY flag_key ASC').all();
    const auditLogs = db.prepare('SELECT * FROM gift_audit_logs ORDER BY id DESC LIMIT 60').all();
    const reports = db.prepare('SELECT * FROM gift_reports ORDER BY id DESC LIMIT 40').all();

    const openRatePct = totalV2 > 0 ? Math.round((openedCards / totalV2) * 1000) / 10 : 0;
    const sealRatePct = openedCards > 0 ? Math.round((sealBrokenCards / openedCards) * 1000) / 10 : 0;
    const viralKFactor = uniqueSenders > 0 ? Math.round(((thankYouCards + referralStats.conversions) / uniqueSenders) * 100) / 100 : 0;

    const digitalCards = db.prepare('SELECT * FROM gift_digital_cards ORDER BY id DESC LIMIT 40').all() as any[];
    const coffeeClaims = db.prepare('SELECT * FROM gift_coffee_claims ORDER BY id DESC LIMIT 40').all() as any[];
    const groupBoards = (db.prepare(`
      SELECT b.*, (SELECT COUNT(*) FROM gift_group_signatures s WHERE s.board_code = b.board_code) as signatures_count
      FROM gift_group_boards b
      ORDER BY b.id DESC LIMIT 30
    `).all() as any[]);
    const totalPrepaidVnd = (db.prepare('SELECT COALESCE(SUM(initial_balance_vnd), 0) as s FROM gift_digital_cards').get() as { s: number }).s;
    const totalRemainingVnd = (db.prepare("SELECT COALESCE(SUM(remaining_balance_vnd), 0) as s FROM gift_digital_cards WHERE status = 'active'").get() as { s: number }).s;
    const budgetGifts = (db.prepare('SELECT * FROM gift_budget_gifts ORDER BY id DESC LIMIT 40').all() as any[]).map((r) => ({
      ...r,
      selected_items: (() => {
        try { return JSON.parse(r.selected_items_json || '[]'); } catch { return []; }
      })(),
    }));
    const subscriptionGifts = db.prepare('SELECT * FROM gift_subscription_gifts ORDER BY id DESC LIMIT 40').all() as any[];
    const corporateOrders = db.prepare('SELECT * FROM gift_corporate_orders ORDER BY id DESC LIMIT 40').all() as any[];
    const autoSchedules = (db.prepare('SELECT * FROM gift_auto_schedules ORDER BY event_type ASC, month ASC, day ASC').all() as any[]).map((s) => ({
      ...s,
      enabled: Boolean(s.enabled),
    }));
    const autoDispatches = db.prepare('SELECT * FROM gift_auto_dispatches ORDER BY id DESC LIMIT 60').all() as any[];
    const membersWithBirthdays = db
      .prepare("SELECT id, full_name, email, phone, tier, birthday FROM users WHERE birthday IS NOT NULL AND birthday != '' ORDER BY substr(birthday, 6) ASC LIMIT 80")
      .all() as any[];

    res.json({
      range,
      kpis: {
        totalCreated: totalV2 + totalLegacy,
        totalV2,
        totalLegacy,
        uniqueSenders,
        openedCards,
        totalOpens,
        openRatePct,
        sealRatePct,
        sealBrokenCards,
        scratchCards,
        claimedCards,
        thankYouCards,
        viralKFactor,
        shareClicks: eventsMap.gift_share_clicked || 0,
        qrDownloads: eventsMap.gift_qr_downloaded || 0,
        aiGenerations: eventsMap.gift_ai_greeting_generated || 0,
        productClicks: eventsMap.gift_product_clicked || 0,
        addToCartCount: eventsMap.gift_add_to_cart || 0,
        quizCompletions,
        referralConversions: referralStats.conversions,
        referralPointsAwarded: referralStats.totalPoints,
      },
      funnel: [
        { key: 'studio_viewed', labelVi: 'Mở Studio', labelEn: 'Studio Viewed', count: Math.max(eventsMap.gift_studio_viewed || 0, totalV2) },
        { key: 'created', labelVi: 'Tạo thiệp V2', labelEn: 'Cards Created', count: totalV2 },
        { key: 'opened', labelVi: 'Mở phong thư', labelEn: 'Cards Opened', count: openedCards },
        { key: 'seal_broken', labelVi: 'Phá dấu sáp', labelEn: 'Wax Seal Broken', count: sealBrokenCards },
        { key: 'interactive_reveal', labelVi: 'Mở bí mật / Cào nhũ', labelEn: 'Secret / Scratch', count: Math.max(scratchCards, secretRevealedCards) },
        { key: 'voucher_claimed', labelVi: 'Nhận Voucher', labelEn: 'Voucher Claimed', count: claimedCards },
        { key: 'product_clicked', labelVi: 'Xem SP gợi ý', labelEn: 'Product Clicks', count: eventsMap.gift_product_clicked || 0 },
        { key: 'add_to_cart', labelVi: 'Thêm giỏ hàng', labelEn: 'Add to Cart', count: eventsMap.gift_add_to_cart || 0 },
      ],
      dailyTrend,
      phase2Adoption: {
        multimediaCount,
        scheduledCount,
        secretMessageCount,
        secretSenderCount,
        privatePinCount,
        secretRevealedCards,
        quizCompletions,
        referralConversions: referralStats.conversions,
        referralPointsAwarded: referralStats.totalPoints,
      },
      phase34: {
        summary: {
          digitalCardsIssued: digitalCards.length,
          totalPrepaidVnd,
          totalRemainingVnd,
          coffeeClaimsTotal: coffeeClaims.length,
          coffeeAddressSubmitted: coffeeClaims.filter((c) => c.status === 'address_submitted' || c.status === 'shipped').length,
          groupBoardsTotal: groupBoards.length,
          groupSignaturesTotal: groupBoards.reduce((s, b) => s + Number(b.signatures_count || 0), 0),
          budgetGiftsTotal: budgetGifts.length,
          subscriptionGiftsTotal: subscriptionGifts.length,
          corporateOrdersTotal: corporateOrders.length,
          corporateRevenueVnd: corporateOrders.reduce((s, o) => s + Number(o.total_vnd || 0), 0),
          autoDispatchesTotal: autoDispatches.length,
          membersWithBirthdayCount: membersWithBirthdays.length,
        },
        digitalCards,
        coffeeClaims,
        groupBoards,
        budgetGifts,
        subscriptionGifts,
        corporateOrders,
        autoSchedules,
        autoDispatches,
        membersWithBirthdays,
      },
      quizDistribution,
      vouchers,
      byOccasion,
      byTemplate,
      byPersonality,
      recentCards,
      membersDirectory,
      occasions,
      templates,
      waxSeals,
      greetingLibrary,
      campaigns,
      featureFlags: featureFlagsRows,
      auditLogs,
      reports,
    });
  });

  // Admin: Voucher Engine Create/Upsert & Toggle (Phase 2)
  app.post('/api/admin/gift/vouchers', requireGiftAdmin, (req: any, res) => {
    const b = req.body || {};
    const code = sanitizeText(b.code, 32).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const titleVi = sanitizeText(b.title_vi, 120);
    const titleEn = sanitizeText(b.title_en, 120) || titleVi;
    const discountType = ['percent', 'fixed', 'free_shipping'].includes(b.discount_type) ? b.discount_type : 'percent';
    const discountValue = Math.max(0, Math.min(discountType === 'percent' ? 90 : 5_000_000, Math.floor(Number(b.discount_value || 0))));
    const minOrderValue = Math.max(0, Math.floor(Number(b.min_order_value || 0)));
    const usageLimit = Math.max(1, Math.min(100_000, Math.floor(Number(b.usage_limit || 200))));
    const startDate = sanitizeText(b.start_date, 24) || new Date().toISOString().slice(0, 10);
    const endDate = sanitizeText(b.end_date, 24) || new Date(Date.now() + 90 * 86400_000).toISOString().slice(0, 10);

    if (!code || code.length < 4 || !titleVi) {
      res.status(400).json({ error: 'Vui lòng nhập mã voucher (tối thiểu 4 ký tự) và tiêu đề.' });
      return;
    }

    db.prepare(`
      INSERT INTO promotions (
        code, title_vi, title_en, description_vi, description_en,
        promo_type, discount_type, discount_value, max_discount, min_order_value,
        eligible_category, start_date, end_date, usage_limit, used_count,
        per_customer_limit, combinable, member_only, min_tier, terms_vi, terms_en, active
      ) VALUES (
        ?, ?, ?, ?, ?,
        'gift_campaign', ?, ?, ?, ?,
        'all', ?, ?, ?, 0,
        1, 0, 0, '', ?, ?, 1
      )
      ON CONFLICT(code) DO UPDATE SET
        title_vi = excluded.title_vi,
        title_en = excluded.title_en,
        discount_type = excluded.discount_type,
        discount_value = excluded.discount_value,
        min_order_value = excluded.min_order_value,
        start_date = excluded.start_date,
        end_date = excluded.end_date,
        usage_limit = excluded.usage_limit,
        active = 1
    `).run(
      code,
      titleVi,
      titleEn,
      sanitizeText(b.description_vi, 240) || titleVi,
      sanitizeText(b.description_en, 240) || titleEn,
      discountType,
      discountValue,
      discountType === 'percent' ? Math.max(0, Math.floor(Number(b.max_discount || 150000))) : discountValue,
      minOrderValue,
      startDate,
      endDate,
      usageLimit,
      `Áp dụng cho đơn hàng từ ${minOrderValue.toLocaleString('vi-VN')}đ khi nhận qua thiệp ROAR Gift.`,
      `Valid on orders from ${minOrderValue.toLocaleString('en-US')} VND redeemed via ROAR Gift.`
    );

    writeAudit(db, req, 'G14', 'upsert_gift_voucher', code, { discountType, discountValue, usageLimit, endDate });
    res.status(201).json({ ok: true, code });
  });

  app.patch('/api/admin/gift/vouchers/:code', requireGiftAdmin, (req: any, res) => {
    const code = sanitizeText(req.params.code, 32).toUpperCase();
    const existing = db.prepare('SELECT * FROM promotions WHERE UPPER(code) = ?').get(code) as any;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy mã ưu đãi.' });
      return;
    }
    const active = req.body?.active !== undefined ? (req.body.active ? 1 : 0) : existing.active;
    const usageLimit = req.body?.usage_limit !== undefined ? Math.max(1, Math.floor(Number(req.body.usage_limit))) : existing.usage_limit;
    const endDate = req.body?.end_date ? sanitizeText(req.body.end_date, 24) : existing.end_date;

    db.prepare('UPDATE promotions SET active = ?, usage_limit = ?, end_date = ? WHERE id = ?').run(active, usageLimit, endDate, existing.id);
    writeAudit(db, req, 'G14', 'update_gift_voucher', code, { active: active === 1, usageLimit, endDate });
    res.json({ ok: true, code, active: active === 1 });
  });

  // Admin: Toggle/Update Feature Flag (G22)
  app.patch('/api/admin/gift/feature-flags/:key', requireGiftAdmin, (req: any, res) => {
    const key = sanitizeText(req.params.key, 64);
    const enabled = req.body?.enabled ? 1 : 0;
    db.prepare("UPDATE gift_feature_flags SET enabled = ?, updated_by = ?, updated_at = datetime('now') WHERE flag_key = ?").run(enabled, req.authUser?.userId || null, key);
    writeAudit(db, req, 'G22', 'toggle_feature_flag', key, { enabled: enabled === 1 });
    res.json({ ok: true, flag_key: key, enabled: enabled === 1 });
  });

  // Admin: Occasion Create/Update (G03)
  app.post('/api/admin/gift/occasions', requireGiftAdmin, (req: any, res) => {
    const b = req.body || {};
    const code = sanitizeText(b.code, 48).toLowerCase().replace(/[^a-z0-9_]/g, '_');
    const nameVi = sanitizeText(b.name_vi, 80);
    const nameEn = sanitizeText(b.name_en, 80) || nameVi;
    if (!code || !nameVi) {
      res.status(400).json({ error: 'Thiếu mã dịp hoặc tên tiếng Việt.' });
      return;
    }
    db.prepare(`
      INSERT INTO gift_occasions (code, name_vi, name_en, occasion_group, default_template_code, default_seal_code, sort_order, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
      ON CONFLICT(code) DO UPDATE SET name_vi=excluded.name_vi, name_en=excluded.name_en, occasion_group=excluded.occasion_group, default_template_code=excluded.default_template_code, default_seal_code=excluded.default_seal_code, sort_order=excluded.sort_order, updated_at=datetime('now')
    `).run(code, nameVi, nameEn, sanitizeText(b.occasion_group, 32) || 'celebration', sanitizeText(b.default_template_code, 48) || 'black_gold', sanitizeText(b.default_seal_code, 48) || 'roar_logo', Number(b.sort_order || 50));
    writeAudit(db, req, 'G03', 'upsert_occasion', code, { nameVi, nameEn });
    res.status(201).json({ ok: true, code });
  });

  app.patch('/api/admin/gift/occasions/:code', requireGiftAdmin, (req: any, res) => {
    const code = sanitizeText(req.params.code, 48);
    const existing = db.prepare('SELECT * FROM gift_occasions WHERE code = ?').get(code) as any;
    if (!existing) {
      res.status(404).json({ error: 'Occasion not found' });
      return;
    }
    const isActive = req.body?.is_active !== undefined ? (req.body.is_active ? 1 : 0) : existing.is_active;
    const nameVi = req.body?.name_vi !== undefined ? sanitizeText(req.body.name_vi, 80) : existing.name_vi;
    const nameEn = req.body?.name_en !== undefined ? sanitizeText(req.body.name_en, 80) : existing.name_en;
    const sortOrder = req.body?.sort_order !== undefined ? Number(req.body.sort_order) : existing.sort_order;
    db.prepare("UPDATE gift_occasions SET is_active = ?, name_vi = ?, name_en = ?, sort_order = ?, updated_at = datetime('now') WHERE code = ?").run(isActive, nameVi, nameEn, sortOrder, code);
    writeAudit(db, req, 'G03', 'update_occasion', code, { isActive: isActive === 1 });
    res.json({ ok: true });
  });

  // Admin: Templates Toggle/Update (G02)
  app.patch('/api/admin/gift/templates/:code', requireGiftAdmin, (req: any, res) => {
    const code = sanitizeText(req.params.code, 48);
    const existing = db.prepare('SELECT * FROM gift_templates WHERE code = ?').get(code) as any;
    if (!existing) {
      res.status(404).json({ error: 'Template not found' });
      return;
    }
    const isActive = req.body?.is_active !== undefined ? (req.body.is_active ? 1 : 0) : existing.is_active;
    const isSpecial = req.body?.is_special !== undefined ? (req.body.is_special ? 1 : 0) : existing.is_special;
    const nameVi = req.body?.name_vi !== undefined ? sanitizeText(req.body.name_vi, 80) : existing.name_vi;
    const nameEn = req.body?.name_en !== undefined ? sanitizeText(req.body.name_en, 80) : existing.name_en;
    db.prepare("UPDATE gift_templates SET is_active = ?, is_special = ?, name_vi = ?, name_en = ?, updated_at = datetime('now') WHERE code = ?").run(isActive, isSpecial, nameVi, nameEn, code);
    writeAudit(db, req, 'G02', 'update_template', code, { isActive: isActive === 1, isSpecial: isSpecial === 1 });
    res.json({ ok: true });
  });

  // Admin: Wax Seals Toggle (G04)
  app.patch('/api/admin/gift/wax-seals/:code', requireGiftAdmin, (req: any, res) => {
    const code = sanitizeText(req.params.code, 48);
    const existing = db.prepare('SELECT * FROM gift_wax_seals WHERE code = ?').get(code) as any;
    if (!existing) {
      res.status(404).json({ error: 'Wax seal not found' });
      return;
    }
    const isActive = req.body?.is_active !== undefined ? (req.body.is_active ? 1 : 0) : existing.is_active;
    db.prepare("UPDATE gift_wax_seals SET is_active = ?, updated_at = datetime('now') WHERE code = ?").run(isActive, code);
    writeAudit(db, req, 'G04', 'update_wax_seal', code, { isActive: isActive === 1 });
    res.json({ ok: true });
  });

  // Admin: Greeting Library Create/Delete (G06)
  app.post('/api/admin/gift/greetings', requireGiftAdmin, (req: any, res) => {
    const b = req.body || {};
    const titleVi = sanitizeText(b.title_vi, 120);
    const messageVi = sanitizeText(b.message_vi, 800);
    if (!titleVi || !messageVi) {
      res.status(400).json({ error: 'Vui lòng nhập tiêu đề và lời chúc tiếng Việt.' });
      return;
    }
    const info = db.prepare(`
      INSERT INTO gift_greeting_library (occasion_code, relationship, style, personality_id, title_vi, title_en, message_vi, message_en, signature_vi, signature_en, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
      sanitizeText(b.occasion_code, 48) || 'just_because',
      sanitizeText(b.relationship, 32) || 'any',
      sanitizeText(b.style, 32) || 'warm',
      sanitizeText(b.personality_id, 12),
      titleVi,
      sanitizeText(b.title_en, 120) || titleVi,
      messageVi,
      sanitizeText(b.message_en, 800) || messageVi,
      sanitizeText(b.signature_vi, 60) || 'Thân mến,',
      sanitizeText(b.signature_en, 60) || 'Warmly,'
    );
    writeAudit(db, req, 'G06', 'create_greeting_preset', String(info.lastInsertRowid), { titleVi });
    res.status(201).json({ ok: true, id: info.lastInsertRowid });
  });

  app.delete('/api/admin/gift/greetings/:id', requireGiftAdmin, (req: any, res) => {
    const id = Number(req.params.id);
    db.prepare('DELETE FROM gift_greeting_library WHERE id = ?').run(id);
    writeAudit(db, req, 'G06', 'delete_greeting_preset', String(id));
    res.json({ ok: true });
  });

  // Admin: Campaigns Upsert/Toggle/Delete (G15 — Full Phase 2 Campaign Manager)
  app.post('/api/admin/gift/campaigns', requireGiftAdmin, (req: any, res) => {
    const b = req.body || {};
    const code = sanitizeText(b.campaign_code, 64).toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    const nameVi = sanitizeText(b.name_vi, 120);
    if (!code || !nameVi) {
      res.status(400).json({ error: 'Thiếu mã chiến dịch hoặc tên tiếng Việt.' });
      return;
    }
    const startsAt = sanitizeText(b.starts_at, 32) || null;
    const endsAt = sanitizeText(b.ends_at, 32) || null;
    const budgetLimit = Math.max(0, Math.floor(Number(b.budget_limit || 0)));
    db.prepare(`
      INSERT INTO gift_campaigns (campaign_code, name_vi, name_en, subtitle_vi, subtitle_en, template_code, seal_code, personality_id, voucher_code, allow_no_voucher, starts_at, ends_at, budget_limit, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      ON CONFLICT(campaign_code) DO UPDATE SET
        name_vi=excluded.name_vi,
        name_en=excluded.name_en,
        subtitle_vi=excluded.subtitle_vi,
        subtitle_en=excluded.subtitle_en,
        template_code=excluded.template_code,
        seal_code=excluded.seal_code,
        personality_id=excluded.personality_id,
        voucher_code=excluded.voucher_code,
        allow_no_voucher=excluded.allow_no_voucher,
        starts_at=excluded.starts_at,
        ends_at=excluded.ends_at,
        budget_limit=excluded.budget_limit,
        updated_at=datetime('now')
    `).run(
      code,
      nameVi,
      sanitizeText(b.name_en, 120) || nameVi,
      sanitizeText(b.subtitle_vi, 220),
      sanitizeText(b.subtitle_en, 220),
      sanitizeText(b.template_code, 48) || 'black_gold',
      sanitizeText(b.seal_code, 48) || 'roar_logo',
      sanitizeText(b.personality_id, 12),
      sanitizeText(b.voucher_code, 32).toUpperCase(),
      b.allow_no_voucher === false ? 0 : 1,
      startsAt,
      endsAt,
      budgetLimit
    );
    writeAudit(db, req, 'G15', 'upsert_campaign', code, { nameVi, startsAt, endsAt, budgetLimit });
    res.status(201).json({ ok: true, campaign_code: code });
  });

  app.patch('/api/admin/gift/campaigns/:code', requireGiftAdmin, (req: any, res) => {
    const code = sanitizeText(req.params.code, 64);
    const isActive = req.body?.is_active ? 1 : 0;
    db.prepare("UPDATE gift_campaigns SET is_active = ?, updated_at = datetime('now') WHERE campaign_code = ?").run(isActive, code);
    writeAudit(db, req, 'G15', 'toggle_campaign', code, { isActive: isActive === 1 });
    res.json({ ok: true });
  });

  app.delete('/api/admin/gift/campaigns/:code', requireGiftAdmin, (req: any, res) => {
    const code = sanitizeText(req.params.code, 64);
    db.prepare('DELETE FROM gift_campaigns WHERE campaign_code = ?').run(code);
    writeAudit(db, req, 'G15', 'delete_campaign', code);
    res.json({ ok: true });
  });

  // Admin: Moderate/Edit Card (G09)
  app.patch('/api/admin/gift/cards/:giftId', requireGiftAdmin, (req: any, res) => {
    const giftId = sanitizeText(req.params.giftId, 80);
    const existing = db.prepare('SELECT * FROM gift_cards_v2 WHERE gift_id = ?').get(giftId) as any;
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy thiệp.' });
      return;
    }
    const b = req.body || {};
    const status = ['active', 'draft', 'revoked', 'archived'].includes(b.status) ? b.status : existing.status;
    let nextPinHash = existing.pin_hash;
    let nextPinHint = existing.pin_hint || '';
    if (b.clearPin === true) {
      nextPinHash = null;
      nextPinHint = '';
    } else if (typeof b.pin === 'string' && b.pin.trim()) {
      const cleanPin = b.pin.trim();
      if (!/^[0-9]{4,8}$/.test(cleanPin)) {
        res.status(400).json({ error: 'Mã PIN cần từ 4 đến 8 chữ số.' });
        return;
      }
      nextPinHash = hashPin(cleanPin);
      if (typeof b.pinHint === 'string') nextPinHint = sanitizeText(b.pinHint, 120);
    } else if (typeof b.pinHint === 'string' && nextPinHash) {
      nextPinHint = sanitizeText(b.pinHint, 120);
    }
    const senderName = typeof b.senderName === 'string' && b.senderName.trim() ? sanitizeText(b.senderName, 80) : existing.sender_name;
    const recipientName = typeof b.recipientName === 'string' && b.recipientName.trim() ? sanitizeText(b.recipientName, 80) : existing.recipient_name;
    const cardTitle = typeof b.cardTitle === 'string' ? sanitizeText(b.cardTitle, 120) : existing.card_title;
    const message = typeof b.message === 'string' && b.message.trim().length >= 4 ? sanitizeText(b.message, 1200) : existing.message;
    const signature = typeof b.signature === 'string' ? sanitizeText(b.signature, 80) : existing.signature;
    const occasionCode = typeof b.occasionCode === 'string' && b.occasionCode.trim() ? sanitizeText(b.occasionCode, 48) : existing.occasion_code;
    const templateCode = typeof b.templateCode === 'string' && b.templateCode.trim() ? sanitizeText(b.templateCode, 48) : existing.template_code;
    const sealCode = typeof b.sealCode === 'string' && b.sealCode.trim() ? sanitizeText(b.sealCode, 48) : existing.seal_code;
    const sealFinish = typeof b.sealFinish === 'string' && b.sealFinish.trim() ? sanitizeText(b.sealFinish, 32) : existing.seal_finish;
    const voucherCode = typeof b.voucherCode === 'string' ? sanitizeText(b.voucherCode, 32).toUpperCase() : existing.voucher_code;
    const openAt = b.openAt !== undefined ? (b.openAt ? sanitizeText(b.openAt, 40) : null) : existing.open_at;
    const ownerId =
      b.targetOwnerUserId !== undefined
        ? Number(b.targetOwnerUserId) > 0
          ? Number(b.targetOwnerUserId)
          : null
        : existing.sender_user_id;

    db.prepare(`
      UPDATE gift_cards_v2
      SET status = ?, pin_hash = ?, pin_hint = ?, sender_user_id = ?, sender_name = ?, recipient_name = ?,
          card_title = ?, message = ?, signature = ?, occasion_code = ?,
          template_code = ?, seal_code = ?, seal_finish = ?, voucher_code = ?, open_at = ?,
          updated_at = datetime('now')
      WHERE gift_id = ?
    `).run(
      status, nextPinHash, nextPinHint, ownerId, senderName, recipientName,
      cardTitle, message, signature, occasionCode,
      templateCode, sealCode, sealFinish, voucherCode, openAt,
      giftId
    );
    writeAudit(db, req, 'G09', 'moderate_gift_card', giftId, { status, ownerId, hasPin: Boolean(nextPinHash) });
    res.json({ ok: true, status, hasPin: Boolean(nextPinHash), pinHint: nextPinHint });
  });

  // ============================================================================
  // PHASE 3: DIGITAL GIFT CARD LEDGER (/api/gift/digital-cards/*)
  // ============================================================================
  app.post('/api/gift/digital-cards/issue', (req: any, res) => {
    const b = req.body || {};
    const recipientName = sanitizeText(b.recipientName, 80);
    const buyerName = sanitizeText(b.buyerName, 80) || req.user?.fullName || 'ROAR Member';
    const amountVnd = Math.min(10_000_000, Math.max(50_000, Math.round(Number(b.amountVnd || 200_000) / 1000) * 1000));
    const skin = ['emerald_gold', 'obsidian_reserve', 'ivory_heritage'].includes(String(b.skin))
      ? String(b.skin)
      : 'emerald_gold';
    const message = sanitizeText(b.message, 320) || 'Chúc bạn những tách cà phê Cao Nguyên trọn vị cùng ROAR!';
    const recipientEmail = sanitizeText(b.recipientEmail, 120);
    if (!recipientName) {
      res.status(400).json({ error: 'Vui lòng nhập tên người nhận thẻ quà tặng.' });
      return;
    }

    const partA = crypto.randomBytes(2).toString('hex').toUpperCase();
    const partB = crypto.randomBytes(2).toString('hex').toUpperCase();
    const cardCode = `ROAR-GC-${partA}-${partB}`;
    const expiresAt = new Date(Date.now() + 365 * 86400_000).toISOString().slice(0, 10);

    let linkedGiftId = '';
    if (b.createCompanionCard !== false) {
      linkedGiftId = generateUnguessableGiftId();
      db.prepare(`
        INSERT INTO gift_cards_v2 (
          gift_id, sender_user_id, sender_name, recipient_name, occasion_code, template_code,
          seal_code, seal_finish, card_title, message, signature, gift_mode, budget_vnd, status
        ) VALUES (?, ?, ?, ?, 'just_because', 'black_gold', 'roar_logo', 'gold', ?, ?, ?, 'card_voucher', ?, 'active')
      `).run(
        linkedGiftId,
        req.user?.id || null,
        buyerName,
        recipientName,
        `Thẻ Quà Tặng ROAR ${amountVnd.toLocaleString('vi-VN')}đ`,
        `${message}\n\nMã Thẻ Quà Tặng Trả Trước: ${cardCode} (Hạn dùng: ${expiresAt}). Nhập mã tại roarcoffee.vn/gift/cards để quy đổi vào Ví ROAR.`,
        buyerName,
        amountVnd
      );
    }

    db.prepare(`
      INSERT INTO gift_digital_cards (
        card_code, buyer_user_id, buyer_name, recipient_name, recipient_email, skin, message,
        initial_balance_vnd, remaining_balance_vnd, status, expires_at, linked_gift_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
    `).run(
      cardCode,
      req.user?.id || null,
      buyerName,
      recipientName,
      recipientEmail,
      skin,
      message,
      amountVnd,
      amountVnd,
      expiresAt,
      linkedGiftId
    );

    db.prepare(`
      INSERT INTO gift_digital_card_txns (card_code, txn_type, amount_vnd, note)
      VALUES (?, 'issue', ?, ?)
    `).run(cardCode, amountVnd, `Phát hành bởi ${buyerName} cho ${recipientName}`);

    const created = db.prepare('SELECT * FROM gift_digital_cards WHERE card_code = ?').get(cardCode);
    res.status(201).json({ ok: true, card: created, linkedGiftId });
  });

  app.get('/api/gift/digital-cards/mine', deps.requireAuth, (req: any, res) => {
    const rows = db
      .prepare('SELECT * FROM gift_digital_cards WHERE buyer_user_id = ? ORDER BY id DESC LIMIT 30')
      .all(req.user.id);
    res.json({ cards: rows });
  });

  app.post('/api/gift/digital-cards/lookup', (req: any, res) => {
    const code = sanitizeText(req.body?.cardCode, 40).toUpperCase();
    if (!code) {
      res.status(400).json({ error: 'Vui lòng nhập mã thẻ quà tặng.' });
      return;
    }
    const card = db.prepare('SELECT * FROM gift_digital_cards WHERE UPPER(card_code) = ?').get(code) as any;
    if (!card) {
      res.status(404).json({ error: 'Không tìm thấy mã Thẻ Quà Tặng ROAR này.' });
      return;
    }
    const transactions = db
      .prepare('SELECT * FROM gift_digital_card_txns WHERE card_code = ? ORDER BY id DESC LIMIT 20')
      .all(card.card_code);
    res.json({ ok: true, card: { ...card, transactions } });
  });

  app.post('/api/gift/digital-cards/redeem', (req: any, res) => {
    const code = sanitizeText(req.body?.cardCode, 40).toUpperCase();
    const card = db.prepare('SELECT * FROM gift_digital_cards WHERE UPPER(card_code) = ?').get(code) as any;
    if (!card) {
      res.status(404).json({ error: 'Không tìm thấy thẻ quà tặng.' });
      return;
    }
    if (card.status !== 'active' || Number(card.remaining_balance_vnd) <= 0) {
      res.status(400).json({ error: 'Thẻ quà tặng đã hết số dư hoặc bị thu hồi.' });
      return;
    }
    const requested = Number(req.body?.amountVnd || card.remaining_balance_vnd);
    const redeemAmount = Math.min(Number(card.remaining_balance_vnd), Math.max(10_000, Math.round(requested)));
    const nextBalance = Number(card.remaining_balance_vnd) - redeemAmount;
    const nextStatus = nextBalance <= 0 ? 'depleted' : 'active';

    db.prepare(`
      UPDATE gift_digital_cards
      SET remaining_balance_vnd = ?, status = ?, updated_at = datetime('now')
      WHERE card_code = ?
    `).run(nextBalance, nextStatus, card.card_code);

    db.prepare(`
      INSERT INTO gift_digital_card_txns (card_code, txn_type, amount_vnd, order_code, note)
      VALUES (?, 'redeem', ?, ?, ?)
    `).run(
      card.card_code,
      redeemAmount,
      sanitizeText(req.body?.orderCode, 40) || 'WALLET_REDEEM',
      req.user?.email ? `Quy đổi vào ví ${req.user.email}` : 'Quy đổi trực tuyến'
    );

    if (req.user?.id && req.body?.redeemToWallet !== false) {
      try {
        db.prepare('UPDATE users SET wallet_balance = COALESCE(wallet_balance, 0) + ? WHERE id = ?').run(redeemAmount, req.user.id);
      } catch {
        // wallet_balance column optional in older snapshots
      }
    }

    const updated = db.prepare('SELECT * FROM gift_digital_cards WHERE card_code = ?').get(card.card_code);
    const transactions = db
      .prepare('SELECT * FROM gift_digital_card_txns WHERE card_code = ? ORDER BY id DESC LIMIT 20')
      .all(card.card_code);
    res.json({ ok: true, redeemedVnd: redeemAmount, card: { ...(updated as any), transactions } });
  });

  // ============================================================================
  // PHASE 3: BUY SOMEONE A COFFEE — RECIPIENT ENTERS SHIPPING ADDRESS
  // ============================================================================
  app.post('/api/gift/coffee-gift', (req: any, res) => {
    const b = req.body || {};
    const senderName = sanitizeText(b.senderName, 80) || req.user?.fullName || 'Một người bạn ROAR';
    const recipientName = sanitizeText(b.recipientName, 80);
    const productSlug = sanitizeText(b.productSlug, 100);
    const productName = sanitizeText(b.productName, 140) || productSlug;
    const variantLabel = sanitizeText(b.variantLabel, 80) || '250g';
    const priceVnd = Math.max(0, Math.round(Number(b.priceVnd || 0)));
    const note = sanitizeText(b.note, 360) || 'Mời bạn thưởng thức một mẻ cà phê đặc sản Cao Nguyên từ ROAR!';

    if (!recipientName || !productSlug) {
      res.status(400).json({ error: 'Thiếu tên người nhận hoặc sản phẩm cà phê.' });
      return;
    }

    const claimCode = `ROAR-CAFE-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const giftId = generateUnguessableGiftId();

    db.prepare(`
      INSERT INTO gift_cards_v2 (
        gift_id, sender_user_id, sender_name, recipient_name, occasion_code, template_code,
        seal_code, seal_finish, card_title, message, signature, gift_mode, product_slugs_json, budget_vnd, status
      ) VALUES (?, ?, ?, ?, 'just_because', 'emerald_heritage', 'roar_logo', 'gold', ?, ?, ?, 'card_product', ?, ?, 'active')
    `).run(
      giftId,
      req.user?.id || null,
      senderName,
      recipientName,
      `${senderName} mời bạn ${productName}`,
      note,
      senderName,
      JSON.stringify([productSlug]),
      priceVnd
    );

    db.prepare(`
      INSERT INTO gift_coffee_claims (
        claim_code, gift_id, sender_user_id, sender_name, recipient_name,
        product_slug, product_name, variant_label, price_vnd, note, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_address')
    `).run(
      claimCode,
      giftId,
      req.user?.id || null,
      senderName,
      recipientName,
      productSlug,
      productName,
      variantLabel,
      priceVnd,
      note
    );

    const claim = db.prepare('SELECT * FROM gift_coffee_claims WHERE claim_code = ?').get(claimCode);
    res.status(201).json({
      ok: true,
      claim,
      sharePath: `/gift/${giftId}?claim=${claimCode}`,
    });
  });

  app.get('/api/gift/coffee-gift/mine', deps.requireAuth, (req: any, res) => {
    const claims = db
      .prepare('SELECT * FROM gift_coffee_claims WHERE sender_user_id = ? ORDER BY id DESC LIMIT 30')
      .all(req.user.id);
    res.json({ claims });
  });

  app.get('/api/gift/coffee-gift/:claimCode', (req: any, res) => {
    const claimCode = sanitizeText(req.params.claimCode, 40).toUpperCase();
    const claim = db.prepare('SELECT * FROM gift_coffee_claims WHERE UPPER(claim_code) = ?').get(claimCode);
    if (!claim) {
      res.status(404).json({ error: 'Không tìm thấy mã quà tặng cà phê này.' });
      return;
    }
    res.json({ ok: true, claim });
  });

  app.post('/api/gift/coffee-gift/:claimCode/claim-address', (req: any, res) => {
    const claimCode = sanitizeText(req.params.claimCode, 40).toUpperCase();
    const claim = db.prepare('SELECT * FROM gift_coffee_claims WHERE UPPER(claim_code) = ?').get(claimCode) as any;
    if (!claim) {
      res.status(404).json({ error: 'Không tìm thấy mã quà tặng cà phê.' });
      return;
    }
    if (claim.status === 'shipped' || claim.status === 'cancelled') {
      res.status(400).json({ error: 'Quà tặng cà phê này đã được xử lý hoặc đã hủy.' });
      return;
    }
    const recipientPhone = sanitizeText(req.body?.phone, 24);
    const recipientAddress = sanitizeText(req.body?.address, 280);
    const grindPreference = ['whole_bean', 'phin', 'pour_over', 'espresso'].includes(String(req.body?.grindPreference))
      ? String(req.body.grindPreference)
      : 'phin';
    if (!recipientPhone || !recipientAddress) {
      res.status(400).json({ error: 'Vui lòng nhập đầy đủ số điện thoại và địa chỉ giao hàng.' });
      return;
    }

    db.prepare(`
      UPDATE gift_coffee_claims
      SET recipient_phone = ?, recipient_address = ?, grind_preference = ?, status = 'address_submitted',
          submitted_at = datetime('now'), updated_at = datetime('now')
      WHERE claim_code = ?
    `).run(recipientPhone, recipientAddress, grindPreference, claim.claim_code);

    if (claim.gift_id) {
      db.prepare("UPDATE gift_cards_v2 SET claimed_at = COALESCE(claimed_at, datetime('now')) WHERE gift_id = ?").run(claim.gift_id);
    }

    const updated = db.prepare('SELECT * FROM gift_coffee_claims WHERE claim_code = ?').get(claim.claim_code);
    res.json({ ok: true, claim: updated });
  });

  // ============================================================================
  // PHASE 4: COLLABORATIVE GROUP GIFT BOARDS (THIỆP ĐỒNG KÝ TÊN TẬP THỂ)
  // ============================================================================
  app.post('/api/gift/group-boards', (req: any, res) => {
    const b = req.body || {};
    const title = sanitizeText(b.title, 120);
    const recipientName = sanitizeText(b.recipientName, 80);
    const creatorName = sanitizeText(b.creatorName, 80) || req.user?.fullName || 'ROAR Team';
    const occasionCode = sanitizeText(b.occasionCode, 40) || 'birthday';
    const templateCode = sanitizeText(b.templateCode, 48) || 'black_gold';
    const sealCode = sanitizeText(b.sealCode, 48) || 'roar_logo';
    const targetDate = sanitizeText(b.targetDate, 24) || '';

    if (!title || !recipientName) {
      res.status(400).json({ error: 'Vui lòng nhập tiêu đề thiệp nhóm và tên người nhận.' });
      return;
    }

    const boardCode = `ROAR-GRP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    db.prepare(`
      INSERT INTO gift_group_boards (
        board_code, title, recipient_name, occasion_code, template_code, seal_code,
        creator_user_id, creator_name, target_date, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'collecting')
    `).run(boardCode, title, recipientName, occasionCode, templateCode, sealCode, req.user?.id || null, creatorName, targetDate);

    if (sanitizeText(b.firstMessage, 320)) {
      db.prepare(`
        INSERT INTO gift_group_signatures (board_code, signer_name, signer_role, personality_id, message)
        VALUES (?, ?, ?, ?, ?)
      `).run(
        boardCode,
        creatorName,
        sanitizeText(b.creatorRole, 50) || 'Người khởi xướng',
        sanitizeText(b.personalityId, 10) || 'P01',
        sanitizeText(b.firstMessage, 320)
      );
    }

    const board = db.prepare('SELECT * FROM gift_group_boards WHERE board_code = ?').get(boardCode);
    const signatures = db.prepare('SELECT * FROM gift_group_signatures WHERE board_code = ? ORDER BY id ASC').all(boardCode);
    res.status(201).json({ ok: true, board: { ...(board as any), signatures } });
  });

  app.get('/api/gift/group-boards/mine', deps.requireAuth, (req: any, res) => {
    const boards = db
      .prepare(`
        SELECT b.*, (SELECT COUNT(*) FROM gift_group_signatures s WHERE s.board_code = b.board_code) as signatures_count
        FROM gift_group_boards b
        WHERE b.creator_user_id = ?
        ORDER BY b.id DESC LIMIT 20
      `)
      .all(req.user.id);
    res.json({ boards });
  });

  app.get('/api/gift/group-boards/:boardCode', (req: any, res) => {
    const boardCode = sanitizeText(req.params.boardCode, 40).toUpperCase();
    const board = db.prepare('SELECT * FROM gift_group_boards WHERE UPPER(board_code) = ?').get(boardCode) as any;
    if (!board) {
      res.status(404).json({ error: 'Không tìm thấy bảng đồng ký tên này.' });
      return;
    }
    const signatures = db.prepare('SELECT * FROM gift_group_signatures WHERE board_code = ? ORDER BY id ASC').all(board.board_code);
    res.json({ ok: true, board: { ...board, signatures_count: signatures.length, signatures } });
  });

  app.post('/api/gift/group-boards/:boardCode/sign', (req: any, res) => {
    const boardCode = sanitizeText(req.params.boardCode, 40).toUpperCase();
    const board = db.prepare('SELECT * FROM gift_group_boards WHERE UPPER(board_code) = ?').get(boardCode) as any;
    if (!board) {
      res.status(404).json({ error: 'Không tìm thấy bảng đồng ký tên.' });
      return;
    }
    if (board.status === 'sealed') {
      res.status(400).json({ error: 'Thiệp tập thể này đã được niêm phong dấu sáp.' });
      return;
    }
    const signerName = sanitizeText(req.body?.signerName, 60);
    const signerRole = sanitizeText(req.body?.signerRole, 50) || 'Đồng nghiệp / Bạn bè';
    const personalityId = sanitizeText(req.body?.personalityId, 10) || 'P01';
    const message = sanitizeText(req.body?.message, 320);
    if (!signerName || !message) {
      res.status(400).json({ error: 'Vui lòng nhập tên người ký và lời chúc.' });
      return;
    }
    db.prepare(`
      INSERT INTO gift_group_signatures (board_code, signer_name, signer_role, personality_id, message)
      VALUES (?, ?, ?, ?, ?)
    `).run(board.board_code, signerName, signerRole, personalityId, message);
    const signatures = db.prepare('SELECT * FROM gift_group_signatures WHERE board_code = ? ORDER BY id ASC').all(board.board_code);
    res.status(201).json({ ok: true, board: { ...board, signatures_count: signatures.length, signatures } });
  });

  app.post('/api/gift/group-boards/:boardCode/seal', (req: any, res) => {
    const boardCode = sanitizeText(req.params.boardCode, 40).toUpperCase();
    const board = db.prepare('SELECT * FROM gift_group_boards WHERE UPPER(board_code) = ?').get(boardCode) as any;
    if (!board) {
      res.status(404).json({ error: 'Không tìm thấy bảng đồng ký tên.' });
      return;
    }
    if (board.status === 'sealed' && board.sealed_gift_id) {
      res.json({ ok: true, giftId: board.sealed_gift_id, sharePath: `/gift/${board.sealed_gift_id}` });
      return;
    }
    const signatures = db.prepare('SELECT * FROM gift_group_signatures WHERE board_code = ? ORDER BY id ASC').all(board.board_code) as any[];
    if (signatures.length === 0) {
      res.status(400).json({ error: 'Cần ít nhất 1 lời chúc ký tên trước khi niêm phong.' });
      return;
    }

    const compiled = signatures
      .map((s) => `• ${s.signer_name}${s.signer_role ? ` (${s.signer_role})` : ''}: "${s.message}"`)
      .join('\n\n')
      .slice(0, 1800);

    const giftId = generateUnguessableGiftId();
    db.prepare(`
      INSERT INTO gift_cards_v2 (
        gift_id, sender_user_id, sender_name, recipient_name, occasion_code, template_code,
        seal_code, seal_finish, card_title, message, signature, gift_mode, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'gold', ?, ?, ?, 'card_only', 'active')
    `).run(
      giftId,
      req.user?.id || board.creator_user_id || null,
      `${board.creator_name} & ${signatures.length} thành viên`,
      board.recipient_name,
      board.occasion_code,
      board.template_code,
      board.seal_code,
      board.title,
      compiled,
      `Tập thể đồng ký tên (${signatures.length} lời chúc)`
    );

    db.prepare("UPDATE gift_group_boards SET status = 'sealed', sealed_gift_id = ?, updated_at = datetime('now') WHERE board_code = ?").run(
      giftId,
      board.board_code
    );

    res.json({ ok: true, giftId, sharePath: `/gift/${giftId}` });
  });

  // ============================================================================
  // PHASE 4: B2B CORPORATE BULK CARD ISSUANCE
  // ============================================================================
  app.post('/api/gift/corporate/batch-issue', (req: any, res) => {
    const b = req.body || {};
    const companyName = sanitizeText(b.companyName, 100) || 'ROAR Corporate Partner';
    const templateCode = sanitizeText(b.templateCode, 48) || 'corporate_prestige';
    const sealCode = sanitizeText(b.sealCode, 48) || 'corporate_seal';
    const voucherCode = sanitizeText(b.voucherCode, 32).toUpperCase();
    const rows = Array.isArray(b.rows) ? b.rows.slice(0, 50) : [];
    if (rows.length === 0) {
      res.status(400).json({ error: 'Danh sách người nhận trống.' });
      return;
    }

    const batchId = `B2B-${Date.now().toString(36).toUpperCase()}`;
    const issued: Array<{ recipientName: string; recipientEmail: string; giftId: string; sharePath: string }> = [];
    const ins = db.prepare(`
      INSERT INTO gift_cards_v2 (
        gift_id, sender_user_id, sender_name, recipient_name, occasion_code, template_code,
        seal_code, seal_finish, card_title, message, signature, gift_mode, voucher_code, campaign_id, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'gold', ?, ?, ?, ?, ?, ?, 'active')
    `);

    for (const r of rows) {
      const recipientName = sanitizeText(r.recipientName, 80);
      if (!recipientName) continue;
      const recipientEmail = sanitizeText(r.recipientEmail, 120);
      const occasion = sanitizeText(r.occasion, 40) || 'corporate_partner';
      const personalMsg =
        sanitizeText(r.personalMessage, 500) ||
        `${companyName} trân trọng gửi lời tri ân sâu sắc tới ${recipientName}. Chúc bạn sức khỏe, bản lĩnh và thành công rực rỡ!`;
      const giftId = generateUnguessableGiftId();
      ins.run(
        giftId,
        req.user?.id || null,
        companyName,
        recipientName,
        occasion,
        templateCode,
        sealCode,
        `Tri Ân Từ ${companyName}`,
        personalMsg,
        companyName,
        voucherCode ? 'card_voucher' : 'card_only',
        voucherCode,
        batchId
      );
      issued.push({ recipientName, recipientEmail, giftId, sharePath: `/gift/${giftId}` });
    }

    res.status(201).json({ ok: true, batchId, count: issued.length, issued });
  });

  // Admin Phase 3 & 4 Controls
  app.patch('/api/admin/gift/digital-cards/:code', requireGiftAdmin, (req: any, res) => {
    const code = sanitizeText(req.params.code, 40).toUpperCase();
    const status = ['active', 'depleted', 'expired', 'revoked'].includes(String(req.body?.status))
      ? String(req.body.status)
      : 'revoked';
    db.prepare("UPDATE gift_digital_cards SET status = ?, updated_at = datetime('now') WHERE UPPER(card_code) = ?").run(status, code);
    writeAudit(db, req, 'P3', 'update_digital_card_status', code, { status });
    res.json({ ok: true, status });
  });

  app.patch('/api/admin/gift/coffee-claims/:claimCode', requireGiftAdmin, (req: any, res) => {
    const claimCode = sanitizeText(req.params.claimCode, 40).toUpperCase();
    const status = ['pending_address', 'address_submitted', 'shipped', 'cancelled'].includes(String(req.body?.status))
      ? String(req.body.status)
      : 'shipped';
    const trackingCode = sanitizeText(req.body?.tracking_code, 60);
    db.prepare(`
      UPDATE gift_coffee_claims
      SET status = ?, tracking_code = CASE WHEN ? != '' THEN ? ELSE tracking_code END, updated_at = datetime('now')
      WHERE UPPER(claim_code) = ?
    `).run(status, trackingCode, trackingCode, claimCode);
    writeAudit(db, req, 'P3', 'update_coffee_claim', claimCode, { status, trackingCode });
    res.json({ ok: true, status });
  });

  // ============================================================================
  // PHASE 5A: BUDGET-CHOICE GIFT (RECIPIENT CHOOSES COFFEE WITHIN BUDGET)
  // ============================================================================
  app.post('/api/gift/budget-gifts/create', (req: any, res) => {
    const b = req.body || {};
    const senderName = sanitizeText(b.senderName, 80) || req.user?.fullName || 'ROAR Friend';
    const recipientName = sanitizeText(b.recipientName, 80);
    const budgetVnd = Math.max(100_000, Math.min(20_000_000, Math.round(Number(b.budgetVnd || 500_000))));
    const note = sanitizeText(b.note, 500) || `Tặng bạn ngân sách ${budgetVnd.toLocaleString('vi-VN')}₫ để tự chọn những mẻ cà phê ROAR đúng gu nhất!`;
    if (!recipientName) {
      res.status(400).json({ error: 'Vui lòng nhập tên người nhận.' });
      return;
    }

    const budgetCode = `ROAR-BDG-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const giftId = generateUnguessableGiftId();

    db.prepare(`
      INSERT INTO gift_cards_v2 (
        gift_id, sender_user_id, sender_name, recipient_name, occasion_code, template_code,
        seal_code, seal_finish, card_title, message, signature, gift_mode, budget_vnd, status
      ) VALUES (?, ?, ?, ?, 'just_because', 'black_gold', 'roar_logo', 'gold', ?, ?, ?, 'budget_choice', ?, 'active')
    `).run(
      giftId,
      req.user?.id || null,
      senderName,
      recipientName,
      `Ngân Sách Quà Tặng ${budgetVnd.toLocaleString('vi-VN')}₫`,
      `${note}\n\nMã tự chọn cà phê: ${budgetCode}`,
      senderName,
      budgetVnd
    );

    db.prepare(`
      INSERT INTO gift_budget_gifts (budget_code, gift_id, sender_user_id, sender_name, recipient_name, budget_vnd, note)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(budgetCode, giftId, req.user?.id || null, senderName, recipientName, budgetVnd, note);

    const row = db.prepare('SELECT * FROM gift_budget_gifts WHERE budget_code = ?').get(budgetCode) as any;
    res.status(201).json({
      ok: true,
      budgetGift: { ...row, selected_items: [] },
      sharePath: `/gift/${giftId}?budget=${encodeURIComponent(budgetCode)}`,
    });
  });

  app.get('/api/gift/budget-gifts/:code', (req, res) => {
    const code = sanitizeText(req.params.code, 40).toUpperCase();
    const row = db.prepare('SELECT * FROM gift_budget_gifts WHERE UPPER(budget_code) = ?').get(code) as any;
    if (!row) {
      res.status(404).json({ error: 'Không tìm thấy mã quà tặng theo ngân sách.' });
      return;
    }
    res.json({
      ok: true,
      budgetGift: {
        ...row,
        selected_items: (() => {
          try { return JSON.parse(row.selected_items_json || '[]'); } catch { return []; }
        })(),
      },
    });
  });

  app.post('/api/gift/budget-gifts/:code/redeem', (req, res) => {
    const code = sanitizeText(req.params.code, 40).toUpperCase();
    const row = db.prepare('SELECT * FROM gift_budget_gifts WHERE UPPER(budget_code) = ?').get(code) as any;
    if (!row) {
      res.status(404).json({ error: 'Không tìm thấy mã quà tặng theo ngân sách.' });
      return;
    }
    if (row.status === 'shipped' || row.status === 'cancelled') {
      res.status(400).json({ error: 'Quà tặng này đã được xử lý hoặc đã hủy.' });
      return;
    }
    const items = Array.isArray(req.body?.items) ? req.body.items.slice(0, 12) : [];
    const recipientPhone = sanitizeText(req.body?.recipientPhone, 30);
    const recipientAddress = sanitizeText(req.body?.recipientAddress, 300);
    const grindPref = ['whole_bean', 'phin', 'pour_over', 'espresso'].includes(String(req.body?.grindPreference))
      ? String(req.body.grindPreference)
      : 'phin';
    if (items.length === 0) {
      res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 sản phẩm cà phê trong ngân sách.' });
      return;
    }
    if (!recipientPhone || !recipientAddress) {
      res.status(400).json({ error: 'Vui lòng nhập số điện thoại và địa chỉ giao hàng.' });
      return;
    }
    const sanitizedItems = items.map((it: any) => ({
      slug: sanitizeText(it.slug, 80),
      name: sanitizeText(it.name, 140),
      variantLabel: sanitizeText(it.variantLabel, 60) || '250g',
      priceVnd: Math.max(0, Math.round(Number(it.priceVnd || 0))),
      qty: Math.max(1, Math.min(10, Math.round(Number(it.qty || 1)))),
    }));
    const totalSelected = sanitizedItems.reduce((s: number, it: any) => s + it.priceVnd * it.qty, 0);
    if (totalSelected > Number(row.budget_vnd)) {
      res.status(400).json({ error: `Tổng giỏ chọn (${totalSelected.toLocaleString('vi-VN')}₫) vượt quá ngân sách ${Number(row.budget_vnd).toLocaleString('vi-VN')}₫.` });
      return;
    }

    db.prepare(`
      UPDATE gift_budget_gifts
      SET status = 'selected', selected_items_json = ?, recipient_phone = ?, recipient_address = ?,
          grind_preference = ?, selected_at = datetime('now'), updated_at = datetime('now')
      WHERE id = ?
    `).run(JSON.stringify(sanitizedItems), recipientPhone, recipientAddress, grindPref, row.id);

    const updated = db.prepare('SELECT * FROM gift_budget_gifts WHERE id = ?').get(row.id) as any;
    res.json({ ok: true, budgetGift: { ...updated, selected_items: sanitizedItems } });
  });

  app.patch('/api/admin/gift/budget-gifts/:code', requireGiftAdmin, (req: any, res) => {
    const code = sanitizeText(req.params.code, 40).toUpperCase();
    const status = ['pending_choice', 'selected', 'shipped', 'cancelled'].includes(String(req.body?.status))
      ? String(req.body.status)
      : 'shipped';
    const trackingCode = sanitizeText(req.body?.tracking_code, 60);
    db.prepare(`
      UPDATE gift_budget_gifts
      SET status = ?, tracking_code = CASE WHEN ? != '' THEN ? ELSE tracking_code END, updated_at = datetime('now')
      WHERE UPPER(budget_code) = ?
    `).run(status, trackingCode, trackingCode, code);
    writeAudit(db, req, 'P5', 'update_budget_gift', code, { status, trackingCode });
    res.json({ ok: true, status });
  });

  // ============================================================================
  // PHASE 5B: COFFEE SUBSCRIPTION GIFT (3 / 6 / 12 MONTHS)
  // ============================================================================
  app.post('/api/gift/subscription-gifts/create', (req: any, res) => {
    const b = req.body || {};
    const senderName = sanitizeText(b.senderName, 80) || req.user?.fullName || 'ROAR Member';
    const recipientName = sanitizeText(b.recipientName, 80);
    const durationMonths = [3, 6, 12].includes(Number(b.durationMonths)) ? Number(b.durationMonths) : 3;
    const bagSizeG = Number(b.bagSizeG) === 500 ? 500 : 250;
    const roastStyle = ['robusta_bold', 'arabica_floral', 'balanced_blend', 'spirits_discovery'].includes(String(b.roastStyle))
      ? String(b.roastStyle)
      : 'spirits_discovery';
    const unitPerMonth = bagSizeG === 500 ? 390_000 : 220_000;
    const subDiscount = durationMonths === 12 ? 0.85 : durationMonths === 6 ? 0.9 : 0.95;
    const totalPriceVnd = Math.round(unitPerMonth * durationMonths * subDiscount);
    const note = sanitizeText(b.note, 500) || `Gửi tặng bạn gói Cà Phê Rang Mới Định Kỳ ${durationMonths} tháng từ ROAR COFFEE®!`;

    if (!recipientName) {
      res.status(400).json({ error: 'Vui lòng nhập tên người nhận gói định kỳ.' });
      return;
    }

    const subCode = `ROAR-SUB-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const giftId = generateUnguessableGiftId();

    db.prepare(`
      INSERT INTO gift_cards_v2 (
        gift_id, sender_user_id, sender_name, recipient_name, occasion_code, template_code,
        seal_code, seal_finish, card_title, message, signature, gift_mode, budget_vnd, status
      ) VALUES (?, ?, ?, ?, 'just_because', 'forest_green', 'coffee_bean', 'gold', ?, ?, ?, 'subscription', ?, 'active')
    `).run(
      giftId,
      req.user?.id || null,
      senderName,
      recipientName,
      `Quà Tặng Cà Phê Định Kỳ ${durationMonths} Tháng (${bagSizeG}g/tháng)`,
      `${note}\n\nMã kích hoạt định kỳ: ${subCode}`,
      senderName,
      totalPriceVnd
    );

    db.prepare(`
      INSERT INTO gift_subscription_gifts (
        sub_code, gift_id, sender_user_id, sender_name, recipient_name,
        duration_months, bag_size_g, roast_style, total_price_vnd, note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(subCode, giftId, req.user?.id || null, senderName, recipientName, durationMonths, bagSizeG, roastStyle, totalPriceVnd, note);

    const row = db.prepare('SELECT * FROM gift_subscription_gifts WHERE sub_code = ?').get(subCode);
    res.status(201).json({
      ok: true,
      subscriptionGift: row,
      sharePath: `/gift/${giftId}?subgift=${encodeURIComponent(subCode)}`,
    });
  });

  app.get('/api/gift/subscription-gifts/:code', (req, res) => {
    const code = sanitizeText(req.params.code, 40).toUpperCase();
    const row = db.prepare('SELECT * FROM gift_subscription_gifts WHERE UPPER(sub_code) = ?').get(code);
    if (!row) {
      res.status(404).json({ error: 'Không tìm thấy mã quà tặng gói cà phê định kỳ.' });
      return;
    }
    res.json({ ok: true, subscriptionGift: row });
  });

  app.post('/api/gift/subscription-gifts/:code/activate', (req, res) => {
    const code = sanitizeText(req.params.code, 40).toUpperCase();
    const row = db.prepare('SELECT * FROM gift_subscription_gifts WHERE UPPER(sub_code) = ?').get(code) as any;
    if (!row) {
      res.status(404).json({ error: 'Không tìm thấy mã gói định kỳ.' });
      return;
    }
    const roastStyle = ['robusta_bold', 'arabica_floral', 'balanced_blend', 'spirits_discovery'].includes(String(req.body?.roastStyle))
      ? String(req.body.roastStyle)
      : row.roast_style;
    const grindPref = ['whole_bean', 'phin', 'pour_over', 'espresso'].includes(String(req.body?.grindPreference))
      ? String(req.body.grindPreference)
      : 'phin';
    const deliveryDay = Math.max(1, Math.min(28, Math.round(Number(req.body?.deliveryDay || 10))));
    const recipientPhone = sanitizeText(req.body?.recipientPhone, 30);
    const recipientAddress = sanitizeText(req.body?.recipientAddress, 300);
    if (!recipientPhone || !recipientAddress) {
      res.status(400).json({ error: 'Vui lòng nhập số điện thoại và địa chỉ giao cà phê định kỳ.' });
      return;
    }

    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + 3);
    const nextDeliveryIso = nextDate.toISOString().slice(0, 10);

    db.prepare(`
      UPDATE gift_subscription_gifts
      SET status = 'active', roast_style = ?, grind_preference = ?, delivery_day = ?,
          recipient_phone = ?, recipient_address = ?, activated_at = COALESCE(activated_at, datetime('now')),
          next_delivery_date = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(roastStyle, grindPref, deliveryDay, recipientPhone, recipientAddress, nextDeliveryIso, row.id);

    const updated = db.prepare('SELECT * FROM gift_subscription_gifts WHERE id = ?').get(row.id);
    res.json({ ok: true, subscriptionGift: updated });
  });

  app.patch('/api/admin/gift/subscription-gifts/:code', requireGiftAdmin, (req: any, res) => {
    const code = sanitizeText(req.params.code, 40).toUpperCase();
    const row = db.prepare('SELECT * FROM gift_subscription_gifts WHERE UPPER(sub_code) = ?').get(code) as any;
    if (!row) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    const incrementCycle = Boolean(req.body?.incrementCycle);
    const nextCycles = incrementCycle ? Math.min(Number(row.duration_months), Number(row.cycles_delivered || 0) + 1) : Number(row.cycles_delivered || 0);
    const nextStatus = nextCycles >= Number(row.duration_months)
      ? 'completed'
      : (['pending_activation', 'active', 'completed', 'cancelled'].includes(String(req.body?.status)) ? String(req.body.status) : row.status);
    const nextDate = new Date();
    nextDate.setMonth(nextDate.getMonth() + 1);
    db.prepare(`
      UPDATE gift_subscription_gifts
      SET cycles_delivered = ?, status = ?, next_delivery_date = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(nextCycles, nextStatus, nextDate.toISOString().slice(0, 10), row.id);
    writeAudit(db, req, 'P5', 'update_subscription_gift', code, { nextCycles, nextStatus });
    res.json({ ok: true, cycles_delivered: nextCycles, status: nextStatus });
  });

  // ============================================================================
  // PHASE 5C: CORPORATE B2B CO-BRANDED GIFT ORDERS & VAT QUOTE ENGINE
  // ============================================================================
  app.post('/api/gift/corporate/orders', (req: any, res) => {
    const b = req.body || {};
    const companyName = sanitizeText(b.companyName, 140);
    const contactName = sanitizeText(b.contactName, 90);
    const contactEmail = sanitizeText(b.contactEmail, 120);
    const contactPhone = sanitizeText(b.contactPhone, 32);
    const taxCode = sanitizeText(b.taxCode, 40);
    const boxTierKey = ['signature_box', 'imperial_dragon_box', 'digital_ecard_suite'].includes(String(b.boxTier))
      ? String(b.boxTier)
      : 'signature_box';
    const tierSpec = CORPORATE_BOX_TIERS.find((x) => x.id === boxTierKey) || CORPORATE_BOX_TIERS[0];
    const quantity = Math.max(10, Math.min(5000, Math.round(Number(b.quantity || 20))));
    const discountPct = getCorporateVolumeDiscountPct(quantity);
    const subtotalVnd = Math.round(tierSpec.unitPriceVnd * quantity * (1 - discountPct / 100));
    const vatVnd = Math.round(subtotalVnd * 0.08);
    const totalVnd = subtotalVnd + vatVnd;
    const deliveryMode = String(b.deliveryMode) === 'multi_address' ? 'multi_address' : 'single_office';
    const sealMonogram = sanitizeText(b.sealMonogram, 12).toUpperCase();
    const notes = sanitizeText(b.notes, 500);

    if (!companyName || !contactName || !contactPhone) {
      res.status(400).json({ error: 'Vui lòng nhập tên doanh nghiệp, người liên hệ và số điện thoại.' });
      return;
    }

    const orderCode = `ROAR-B2B-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    db.prepare(`
      INSERT INTO gift_corporate_orders (
        order_code, company_name, tax_code, contact_name, contact_email, contact_phone,
        box_tier, quantity, unit_price_vnd, discount_pct, subtotal_vnd, vat_vnd, total_vnd,
        delivery_mode, seal_monogram, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      orderCode, companyName, taxCode, contactName, contactEmail, contactPhone,
      tierSpec.id, quantity, tierSpec.unitPriceVnd, discountPct, subtotalVnd, vatVnd, totalVnd,
      deliveryMode, sealMonogram, notes
    );

    const order = db.prepare('SELECT * FROM gift_corporate_orders WHERE order_code = ?').get(orderCode);
    res.status(201).json({ ok: true, order });
  });

  app.patch('/api/admin/gift/corporate/orders/:code', requireGiftAdmin, (req: any, res) => {
    const code = sanitizeText(req.params.code, 40).toUpperCase();
    const status = ['pending_review', 'approved', 'in_production', 'dispatched'].includes(String(req.body?.status))
      ? String(req.body.status)
      : 'approved';
    db.prepare("UPDATE gift_corporate_orders SET status = ?, updated_at = datetime('now') WHERE UPPER(order_code) = ?").run(status, code);
    writeAudit(db, req, 'P5', 'update_corporate_order', code, { status });
    res.json({ ok: true, status });
  });

  // ============================================================================
  // AUTOMATIC BIRTHDAY & NATIONAL HOLIDAY / EVENT GIFT CARD SCHEDULER
  // ============================================================================
  function getVietnamToday(): { year: number; month: number; day: number; mmdd: string } {
    const vnMs = Date.now() + 7 * 3600_000;
    const d = new Date(vnMs);
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth() + 1;
    const day = d.getUTCDate();
    return {
      year,
      month,
      day,
      mmdd: `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    };
  }

  function runAutoGiftSweep(options?: { targetUserId?: number; forceScheduleKey?: string }): {
    createdCount: number;
    dispatches: Array<{ scheduleKey: string; recipientName: string; giftId: string; titleVi: string }>;
  } {
    const today = getVietnamToday();
    const schedules = db
      .prepare('SELECT * FROM gift_auto_schedules WHERE enabled = 1 OR schedule_key = ?')
      .all(options?.forceScheduleKey || '') as any[];

    const usersQuery = options?.targetUserId
      ? db.prepare('SELECT id, full_name, email, birthday FROM users WHERE id = ?').all(options.targetUserId)
      : db.prepare('SELECT id, full_name, email, birthday FROM users ORDER BY id ASC LIMIT 500').all();
    const users = usersQuery as Array<{ id: number; full_name: string; email: string; birthday?: string }>;

    const insCard = db.prepare(`
      INSERT INTO gift_cards_v2 (
        gift_id, sender_user_id, sender_name, recipient_name, occasion_code, template_code,
        seal_code, seal_finish, card_title, message, signature, gift_mode, voucher_code, campaign_id, status
      ) VALUES (?, NULL, 'ROAR COFFEE®', ?, ?, ?, ?, 'gold', ?, ?, 'Đội ngũ ROAR COFFEE®', ?, ?, ?, 'active')
    `);
    const insDispatch = db.prepare(`
      INSERT OR IGNORE INTO gift_auto_dispatches (
        schedule_key, event_type, user_id, recipient_name, recipient_email, gift_id, trigger_year, title_vi
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insNotif = db.prepare(`
      INSERT INTO user_notifications (user_id, title_vi, title_en, message_vi, message_en, notif_type, link_url)
      VALUES (?, ?, ?, ?, ?, 'gift', ?)
    `);

    const createdDispatches: Array<{ scheduleKey: string; recipientName: string; giftId: string; titleVi: string }> = [];

    for (const sched of schedules) {
      const isForced = Boolean(options?.forceScheduleKey && options.forceScheduleKey === sched.schedule_key);
      if (!sched.enabled && !isForced) continue;

      if (sched.event_type === 'birthday') {
        for (const u of users) {
          const bday = String(u.birthday || '').trim();
          const bdayMmDd = bday.length >= 10 ? bday.slice(5, 10) : '';
          if (!bdayMmDd || (!isForced && bdayMmDd !== today.mmdd)) continue;
          const exists = db
            .prepare('SELECT id FROM gift_auto_dispatches WHERE schedule_key = ? AND user_id = ? AND trigger_year = ?')
            .get(sched.schedule_key, u.id, today.year);
          if (exists) continue;

          const giftId = generateUnguessableGiftId();
          const voucherCode = String(sched.voucher_code || '').trim().toUpperCase();
          insCard.run(
            giftId,
            u.full_name || 'Quý khách ROAR',
            sched.occasion_code || 'birthday',
            sched.template_code || 'black_gold',
            sched.seal_code || 'roar_logo',
            `Chúc Mừng Sinh Nhật ${u.full_name || ''}!`.trim(),
            sched.message_vi,
            voucherCode ? 'promo_voucher' : 'card_only',
            voucherCode,
            `AUTO-${sched.schedule_key}-${today.year}`
          );
          insDispatch.run(sched.schedule_key, 'birthday', u.id, u.full_name || 'ROAR Member', u.email || '', giftId, today.year, sched.title_vi);
          try {
            insNotif.run(
              u.id,
              `🎂 Chúc Mừng Sinh Nhật ${u.full_name}! ROAR tặng bạn Thiệp Sáp Vàng`,
              `🎂 Happy Birthday ${u.full_name}! Your ROAR Wax-Seal Card has arrived`,
              `Nhấn để bóc dấu sáp vàng nhận lời chúc sinh nhật${voucherCode ? ` cùng mã ưu đãi ${voucherCode}` : ''} từ ROAR COFFEE®!`,
              `Tap to break the golden wax seal and claim your birthday surprise${voucherCode ? ` with code ${voucherCode}` : ''}!`,
              `/gift/${giftId}`
            );
          } catch {
            // Optional notification table check
          }
          db.prepare('UPDATE gift_auto_schedules SET total_sent = total_sent + 1, last_run_year = ?, updated_at = datetime(\'now\') WHERE id = ?').run(
            today.year,
            sched.id
          );
          createdDispatches.push({ scheduleKey: sched.schedule_key, recipientName: u.full_name || 'ROAR Member', giftId, titleVi: sched.title_vi });
        }
      } else {
        const isTodayHoliday = Number(sched.month) === today.month && Number(sched.day) === today.day;
        if (!isTodayHoliday && !isForced) continue;

        for (const u of users) {
          const exists = db
            .prepare('SELECT id FROM gift_auto_dispatches WHERE schedule_key = ? AND user_id = ? AND trigger_year = ?')
            .get(sched.schedule_key, u.id, today.year);
          if (exists) continue;

          const giftId = generateUnguessableGiftId();
          const voucherCode = String(sched.voucher_code || '').trim().toUpperCase();
          insCard.run(
            giftId,
            u.full_name || 'Quý khách ROAR',
            sched.occasion_code || 'just_because',
            sched.template_code || 'black_gold',
            sched.seal_code || 'roar_logo',
            sched.title_vi,
            sched.message_vi,
            voucherCode ? 'promo_voucher' : 'card_only',
            voucherCode,
            `AUTO-${sched.schedule_key}-${today.year}`
          );
          insDispatch.run(sched.schedule_key, sched.event_type, u.id, u.full_name || 'ROAR Member', u.email || '', giftId, today.year, sched.title_vi);
          try {
            insNotif.run(
              u.id,
              `✨ ${sched.title_vi} — Thiệp Sáp Vàng ROAR gửi riêng bạn`,
              `✨ ${sched.title_en} — A Wax-Seal Card from ROAR`,
              `ROAR COFFEE® gửi bạn thiệp chúc mừng nhân dịp ${sched.title_vi}. Chạm để bóc dấu sáp ngay!`,
              `ROAR COFFEE® sent you a personalized greeting card for ${sched.title_en}. Tap to unseal!`,
              `/gift/${giftId}`
            );
          } catch {
            // Optional notification table check
          }
          db.prepare('UPDATE gift_auto_schedules SET total_sent = total_sent + 1, last_run_year = ?, updated_at = datetime(\'now\') WHERE id = ?').run(
            today.year,
            sched.id
          );
          createdDispatches.push({ scheduleKey: sched.schedule_key, recipientName: u.full_name || 'ROAR Member', giftId, titleVi: sched.title_vi });
        }
      }
    }

    return { createdCount: createdDispatches.length, dispatches: createdDispatches };
  }

  // Trigger periodic background auto-gift check (startup + every 30 min)
  try {
    runAutoGiftSweep();
  } catch {
    // Non-fatal startup check
  }
  const autoSweepTimer = setInterval(() => {
    try {
      runAutoGiftSweep();
    } catch {
      // Non-fatal periodic sweep
    }
  }, 30 * 60_000);
  if (typeof (autoSweepTimer as any).unref === 'function') (autoSweepTimer as any).unref();

  app.post('/api/gift/auto/check-me', deps.requireAuth, (req: any, res) => {
    const userId = req.authUser!.userId;
    const sweep = runAutoGiftSweep({ targetUserId: userId });
    const received = db
      .prepare('SELECT * FROM gift_auto_dispatches WHERE user_id = ? ORDER BY id DESC LIMIT 30')
      .all(userId);
    res.json({ ok: true, newlySent: sweep.createdCount, received });
  });

  app.get('/api/gift/auto/my-received', deps.requireAuth, (req: any, res) => {
    const userId = req.authUser!.userId;
    const received = db
      .prepare('SELECT * FROM gift_auto_dispatches WHERE user_id = ? ORDER BY id DESC LIMIT 30')
      .all(userId);
    res.json({ ok: true, received });
  });

  app.post('/api/admin/gift/auto-schedules', requireGiftAdmin, (req: any, res) => {
    const b = req.body || {};
    const titleVi = sanitizeText(b.title_vi, 120);
    const titleEn = sanitizeText(b.title_en, 120) || titleVi;
    const month = Math.max(1, Math.min(12, Math.round(Number(b.month || 1))));
    const day = Math.max(1, Math.min(31, Math.round(Number(b.day || 1))));
    const messageVi = sanitizeText(b.message_vi, 600);
    const messageEn = sanitizeText(b.message_en, 600) || messageVi;
    const occasionCode = sanitizeText(b.occasion_code, 40) || 'just_because';
    const templateCode = sanitizeText(b.template_code, 48) || 'black_gold';
    const sealCode = sanitizeText(b.seal_code, 48) || 'roar_logo';
    const voucherCode = sanitizeText(b.voucher_code, 32).toUpperCase();
    if (!titleVi || !messageVi) {
      res.status(400).json({ error: 'Vui lòng nhập tên sự kiện và nội dung lời chúc.' });
      return;
    }
    const scheduleKey = `custom_${Date.now().toString(36)}`;
    db.prepare(`
      INSERT INTO gift_auto_schedules (
        schedule_key, event_type, title_vi, title_en, month, day,
        occasion_code, template_code, seal_code, voucher_code, message_vi, message_en, enabled
      ) VALUES (?, 'custom_event', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(scheduleKey, titleVi, titleEn, month, day, occasionCode, templateCode, sealCode, voucherCode, messageVi, messageEn);
    writeAudit(db, req, 'P5', 'create_auto_schedule', scheduleKey, { titleVi, month, day });
    res.status(201).json({ ok: true, schedule_key: scheduleKey });
  });

  app.patch('/api/admin/gift/auto-schedules/:key', requireGiftAdmin, (req: any, res) => {
    const key = sanitizeText(req.params.key, 64);
    const existing = db.prepare('SELECT * FROM gift_auto_schedules WHERE schedule_key = ?').get(key) as any;
    if (!existing) {
      res.status(404).json({ error: 'Schedule not found' });
      return;
    }
    const enabled = req.body?.enabled !== undefined ? (req.body.enabled ? 1 : 0) : existing.enabled;
    const voucherCode = req.body?.voucher_code !== undefined ? sanitizeText(req.body.voucher_code, 32).toUpperCase() : existing.voucher_code;
    const messageVi = req.body?.message_vi !== undefined ? sanitizeText(req.body.message_vi, 600) : existing.message_vi;
    db.prepare(`
      UPDATE gift_auto_schedules SET enabled = ?, voucher_code = ?, message_vi = ?, updated_at = datetime('now') WHERE schedule_key = ?
    `).run(enabled, voucherCode, messageVi, key);
    writeAudit(db, req, 'P5', 'update_auto_schedule', key, { enabled, voucherCode });
    res.json({ ok: true, enabled: Boolean(enabled) });
  });

  app.delete('/api/admin/gift/auto-schedules/:key', requireGiftAdmin, (req: any, res) => {
    const key = sanitizeText(req.params.key, 64);
    db.prepare("DELETE FROM gift_auto_schedules WHERE schedule_key = ? AND event_type = 'custom_event'").run(key);
    writeAudit(db, req, 'P5', 'delete_auto_schedule', key);
    res.json({ ok: true });
  });

  app.post('/api/admin/gift/auto-schedules/run', requireGiftAdmin, (req: any, res) => {
    const forceScheduleKey = sanitizeText(req.body?.scheduleKey, 64) || undefined;
    const result = runAutoGiftSweep({ forceScheduleKey });
    writeAudit(db, req, 'P5', 'run_auto_gift_scheduler', forceScheduleKey || 'daily_sweep', { createdCount: result.createdCount });
    res.json({ ok: true, ...result });
  });
}
