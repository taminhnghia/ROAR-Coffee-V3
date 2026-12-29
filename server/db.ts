import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ALL_ADMIN_PERMISSIONS, ADMIN_ROLE_PRESETS, hashPassword } from './auth.ts';
import { restoreFromSnapshot, scheduleSnapshotSync, exportCmsSnapshotToDisk } from './snapshot.ts';
import { buildFiveTierPrices, generateEan13Barcode } from '../src/lib/pricing.ts';
import { normalizeCatalogSkuAndBarcodes } from '../src/lib/catalogSkuBarcode.ts';
import {
  DEFAULT_CHECKIN_SCHEDULE,
  DEFAULT_GAME_CONFIGS,
  DEFAULT_GAME_REWARDS,
} from '../src/lib/gamesCatalog.ts';
import { isLegacyBoilerplateRewardSet } from '../src/lib/diverseGameRewards.ts';
import { JOURNAL_SEEDS_BATCH_A } from './journalSeedsBatchA.ts';
import { JOURNAL_SEEDS_BATCH_B } from './journalSeedsBatchB.ts';
import { JOURNAL_SEEDS_BATCH_C1 } from './journalSeedsBatchC1.ts';
import { JOURNAL_SEEDS_BATCH_C2 } from './journalSeedsBatchC2.ts';
import { BREWING_HANDBOOK_ARTICLES } from '../src/data/brewingHandbook.ts';
import { runNutsSnacksCacaoMigration } from './nutsSnacksSeed.ts';
import { standardizeCoffeeProductName } from '../src/lib/coffeeProductNaming.ts';
import { DEFAULT_MULTI_CATEGORY_SLUGS } from '../src/lib/productCategories.ts';

const RAW_EXTERNAL_DATA_DIR = String(process.env.ROAR_DATA_DIR || '').trim();
export const IS_EXTERNAL_DATA_DIR = RAW_EXTERNAL_DATA_DIR.length > 0;
export const ACTIVE_DATA_DIR = IS_EXTERNAL_DATA_DIR
  ? path.resolve(RAW_EXTERNAL_DATA_DIR)
  : path.resolve(process.cwd(), 'data');
export const CURRENT_SCHEMA_VERSION = 20261130;

if (!fs.existsSync(ACTIVE_DATA_DIR)) {
  fs.mkdirSync(ACTIVE_DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(ACTIVE_DATA_DIR, 'roar_coffee.db');
export const db = new Database(DB_PATH);
// Flush any prior WAL frames cleanly and run in single-file DELETE mode so data/roar_coffee.db
// stays 100% self-contained when downloaded, zipped, or pushed to GitHub.
try {
  db.pragma('wal_checkpoint(TRUNCATE)');
} catch {
  // ignore
}
db.pragma('journal_mode = DELETE');
db.pragma('busy_timeout = 5000');
db.pragma('synchronous = NORMAL');
db.pragma('foreign_keys = ON');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      version INTEGER NOT NULL,
      description TEXT NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    INSERT OR IGNORE INTO schema_migrations (id, version, description)
    VALUES (
      'v2026_11_30_production_vault_additive',
      ${CURRENT_SCHEMA_VERSION},
      'Additive migration registry & Production Cloud Vault (non-destructive customers, orders, wallet ledger, 53+ multi-game saves)'
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer', 'b2b_partner', 'admin')),
      member_code TEXT NOT NULL UNIQUE,
      tier TEXT NOT NULL DEFAULT 'ROAR Member',
      email_verified INTEGER NOT NULL DEFAULT 0,
      verification_token TEXT,
      reset_token TEXT,
      reset_expires INTEGER,
      addresses_json TEXT NOT NULL DEFAULT '[]',
      notification_prefs_json TEXT NOT NULL DEFAULT '{"email_orders":true,"email_offers":true,"zalo_updates":false}',
      privacy_prefs_json TEXT NOT NULL DEFAULT '{"marketing_consent":false,"analytics_consent":true}',
      deletion_requested INTEGER NOT NULL DEFAULT 0,
      company_name TEXT DEFAULT '',
      b2b_verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      sku TEXT NOT NULL UNIQUE,
      barcode TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL CHECK(category IN ('roasted', 'roasted_beans', 'drip_bag', 'green_bean', 'instant', 'pepper', 'gift_voucher', 'nuts_snacks_cacao')),
      categories_json TEXT NOT NULL DEFAULT '[]',
      sub_category TEXT DEFAULT '',
      name_vi TEXT NOT NULL,
      name_en TEXT NOT NULL,
      subtitle_vi TEXT DEFAULT '',
      subtitle_en TEXT DEFAULT '',
      description_vi TEXT NOT NULL,
      description_en TEXT NOT NULL,
      coffee_type TEXT NOT NULL,
      blend_summary_vi TEXT DEFAULT '',
      blend_summary_en TEXT DEFAULT '',
      blend_public INTEGER NOT NULL DEFAULT 1,
      roast_profile_vi TEXT DEFAULT '',
      roast_profile_en TEXT DEFAULT '',
      tasting_notes_vi TEXT DEFAULT '',
      tasting_notes_en TEXT DEFAULT '',
      brewing_methods_json TEXT NOT NULL DEFAULT '[]',
      variants_json TEXT NOT NULL DEFAULT '[]',
      pricing_tiers_json TEXT NOT NULL DEFAULT '[]',
      packaging_options_json TEXT NOT NULL DEFAULT '[]',
      price_vnd INTEGER NOT NULL DEFAULT 0,
      price_usd REAL NOT NULL DEFAULT 0,
      inventory INTEGER NOT NULL DEFAULT 0,
      low_stock_threshold INTEGER NOT NULL DEFAULT 15,
      moq TEXT DEFAULT '1',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'configurable_on_request', 'out_of_stock', 'draft')),
      is_demo_data INTEGER NOT NULL DEFAULT 1,
      mascot_slug TEXT DEFAULT '',
      screen_size TEXT DEFAULT '',
      processing_method TEXT DEFAULT '',
      origin_region TEXT DEFAULT '',
      harvest_year TEXT DEFAULT 'Pending verified lot',
      moisture_content TEXT DEFAULT 'Pending verified COA',
      density TEXT DEFAULT 'Pending verified COA',
      defect_info TEXT DEFAULT 'Pending verified COA',
      grading_spec TEXT DEFAULT 'TCVN / Export grade configurable',
      image_key TEXT NOT NULL DEFAULT 'product_robusta_house',
      gallery_images_json TEXT NOT NULL DEFAULT '[]',
      rich_dossier_json TEXT NOT NULL DEFAULT '',
      packaging_3d_json TEXT NOT NULL DEFAULT '',
      featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS product_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL,
      verified_purchase INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      currency TEXT NOT NULL DEFAULT 'VND',
      subtotal INTEGER NOT NULL,
      discount_amount INTEGER NOT NULL DEFAULT 0,
      points_redeemed INTEGER NOT NULL DEFAULT 0,
      points_discount INTEGER NOT NULL DEFAULT 0,
      shipping_fee INTEGER NOT NULL DEFAULT 0,
      total INTEGER NOT NULL,
      voucher_code TEXT DEFAULT '',
      payment_method TEXT NOT NULL,
      payment_status TEXT NOT NULL DEFAULT 'awaiting_payment',
      order_status TEXT NOT NULL DEFAULT 'Pending' CHECK(order_status IN ('Pending', 'Confirmed', 'Processing', 'Shipping', 'Completed', 'Cancelled', 'Returned')),
      tracking_code TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      require_invoice INTEGER NOT NULL DEFAULT 0,
      invoice_company_name TEXT DEFAULT '',
      invoice_tax_id TEXT DEFAULT '',
      invoice_company_address TEXT DEFAULT '',
      invoice_email TEXT DEFAULT '',
      points_awarded INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id),
      sku TEXT NOT NULL,
      product_name_vi TEXT NOT NULL,
      product_name_en TEXT NOT NULL,
      variant_label TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price_vnd INTEGER NOT NULL,
      line_total_vnd INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS points_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
      entry_type TEXT NOT NULL CHECK(entry_type IN ('earn_pending', 'earn_available', 'redeem', 'reverse', 'expire', 'admin_adjustment')),
      points INTEGER NOT NULL,
      description_vi TEXT NOT NULL,
      description_en TEXT NOT NULL,
      expires_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS loyalty_settings (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      points_per_10k_vnd INTEGER NOT NULL DEFAULT 1,
      vnd_per_point INTEGER NOT NULL DEFAULT 100,
      expiration_days INTEGER NOT NULL DEFAULT 365,
      max_redeem_percent INTEGER NOT NULL DEFAULT 30,
      policy_status TEXT NOT NULL DEFAULT 'Proposed / Configurable Policy',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS membership_tiers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      min_spend_vnd INTEGER NOT NULL DEFAULT 0,
      point_multiplier REAL NOT NULL DEFAULT 1.0,
      qualification_months INTEGER NOT NULL DEFAULT 12,
      benefits_vi TEXT NOT NULL,
      benefits_en TEXT NOT NULL,
      early_access INTEGER NOT NULL DEFAULT 0,
      birthday_reward_code TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS promotions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      title_vi TEXT NOT NULL,
      title_en TEXT NOT NULL,
      description_vi TEXT NOT NULL,
      description_en TEXT NOT NULL,
      promo_type TEXT NOT NULL,
      discount_type TEXT NOT NULL CHECK(discount_type IN ('percent', 'fixed', 'free_shipping')),
      discount_value INTEGER NOT NULL DEFAULT 0,
      max_discount INTEGER NOT NULL DEFAULT 0,
      min_order_value INTEGER NOT NULL DEFAULT 0,
      eligible_category TEXT NOT NULL DEFAULT 'all',
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      usage_limit INTEGER NOT NULL DEFAULT 1000,
      used_count INTEGER NOT NULL DEFAULT 0,
      per_customer_limit INTEGER NOT NULL DEFAULT 1,
      combinable INTEGER NOT NULL DEFAULT 0,
      member_only INTEGER NOT NULL DEFAULT 0,
      min_tier TEXT DEFAULT '',
      terms_vi TEXT NOT NULL,
      terms_en TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS b2b_inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inquiry_type TEXT NOT NULL CHECK(inquiry_type IN ('sample_request', 'green_quotation', 'wholesale_partner', 'horeca', 'oem_private_label', 'export_inquiry', 'corporate_gifting', 'contact')),
      company_name TEXT DEFAULT '',
      contact_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      country TEXT DEFAULT 'Vietnam',
      business_type TEXT DEFAULT '',
      product_sku TEXT DEFAULT '',
      packaging_option TEXT DEFAULT '',
      estimated_volume TEXT DEFAULT '',
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new', 'reviewing', 'quoted', 'closed')),
      admin_notes TEXT DEFAULT '',
      quoted_price TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS coffee_origins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      region_name_vi TEXT NOT NULL,
      region_name_en TEXT NOT NULL,
      localities_vi TEXT NOT NULL,
      localities_en TEXT NOT NULL,
      elevation TEXT NOT NULL,
      varieties TEXT NOT NULL,
      processing_methods TEXT NOT NULL,
      sourcing_status TEXT NOT NULL CHECK(sourcing_status IN ('confirmed_sourcing', 'general_geography')),
      characteristics_vi TEXT NOT NULL,
      characteristics_en TEXT NOT NULL,
      sourcing_note_vi TEXT NOT NULL,
      sourcing_note_en TEXT NOT NULL,
      map_x REAL NOT NULL,
      map_y REAL NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      image_key TEXT NOT NULL,
      photo_attribution TEXT NOT NULL,
      related_skus_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS personalities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      animal_en TEXT NOT NULL,
      animal_vi TEXT NOT NULL,
      traits_vi TEXT NOT NULL,
      traits_en TEXT NOT NULL,
      story_vi TEXT NOT NULL,
      story_en TEXT NOT NULL,
      product_association_vi TEXT NOT NULL,
      product_association_en TEXT NOT NULL,
      associated_product_slug TEXT DEFAULT '',
      is_future_collection INTEGER NOT NULL DEFAULT 0,
      image_key TEXT NOT NULL,
      custom_image_url TEXT DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS journal_articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL,
      tags_json TEXT NOT NULL DEFAULT '[]',
      title_vi TEXT NOT NULL,
      title_en TEXT NOT NULL,
      excerpt_vi TEXT NOT NULL,
      excerpt_en TEXT NOT NULL,
      content_vi TEXT NOT NULL,
      content_en TEXT NOT NULL,
      author TEXT NOT NULL,
      read_minutes INTEGER NOT NULL DEFAULT 4,
      image_key TEXT NOT NULL,
      gallery_json TEXT NOT NULL DEFAULT '[]',
      chart_type TEXT NOT NULL DEFAULT '',
      cms_edited INTEGER NOT NULL DEFAULT 0,
      published INTEGER NOT NULL DEFAULT 1,
      series TEXT NOT NULL DEFAULT '',
      stream TEXT NOT NULL DEFAULT 'journal',
      bulletin_date TEXT NOT NULL DEFAULT '',
      ordinal INTEGER NOT NULL DEFAULT 0,
      contract_month INTEGER,
      contract_year INTEGER,
      price_value REAL,
      price_currency TEXT NOT NULL DEFAULT '',
      price_unit TEXT NOT NULL DEFAULT '',
      market_observations_json TEXT NOT NULL DEFAULT '[]',
      revision_version INTEGER NOT NULL DEFAULT 1,
      workflow_status TEXT NOT NULL DEFAULT 'published',
      source_url TEXT NOT NULL DEFAULT '',
      source_label TEXT NOT NULL DEFAULT '',
      import_hash TEXT NOT NULL DEFAULT '',
      qc_note TEXT NOT NULL DEFAULT '',
      qc_checked_by TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT '',
      published_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS brewing_handbook_articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      topic TEXT NOT NULL DEFAULT 'phin',
      topic_vi TEXT NOT NULL DEFAULT 'Pha Phin & Gu Việt',
      topic_en TEXT NOT NULL DEFAULT 'Vietnamese Phin',
      title_vi TEXT NOT NULL,
      title_en TEXT NOT NULL,
      excerpt_vi TEXT NOT NULL DEFAULT '',
      excerpt_en TEXT NOT NULL DEFAULT '',
      read_minutes INTEGER NOT NULL DEFAULT 4,
      cover_image_key TEXT NOT NULL DEFAULT 'journal_phin_ritual',
      spec_json TEXT NOT NULL DEFAULT '{}',
      intro_vi_json TEXT NOT NULL DEFAULT '[]',
      intro_en_json TEXT NOT NULL DEFAULT '[]',
      steps_vi_json TEXT NOT NULL DEFAULT '[]',
      steps_en_json TEXT NOT NULL DEFAULT '[]',
      barista_tip_vi TEXT NOT NULL DEFAULT '',
      barista_tip_en TEXT NOT NULL DEFAULT '',
      primary_product_slug TEXT NOT NULL DEFAULT 'roar-phin-heritage',
      secondary_product_slug TEXT NOT NULL DEFAULT 'roar-dam-bold',
      upsell_headline_vi TEXT NOT NULL DEFAULT '',
      upsell_headline_en TEXT NOT NULL DEFAULT '',
      upsell_reason_vi TEXT NOT NULL DEFAULT '',
      upsell_reason_en TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      cms_edited INTEGER NOT NULL DEFAULT 0,
      published INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      lang TEXT NOT NULL DEFAULT 'vi',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS media_assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      url TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL DEFAULT '',
      alt_text TEXT NOT NULL DEFAULT '',
      mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
      size_bytes INTEGER NOT NULL DEFAULT 0,
      source_type TEXT NOT NULL DEFAULT 'uploaded' CHECK(source_type IN ('uploaded', 'builtin')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title_vi TEXT NOT NULL,
      title_en TEXT NOT NULL,
      message_vi TEXT NOT NULL,
      message_en TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'system' CHECK(category IN ('order', 'promo', 'loyalty', 'system', 'event')),
      link_url TEXT DEFAULT '/account',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notification_campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title_vi TEXT NOT NULL,
      title_en TEXT NOT NULL,
      message_vi TEXT NOT NULL,
      message_en TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'promo',
      target_mode TEXT NOT NULL DEFAULT 'all',
      target_meta_json TEXT NOT NULL DEFAULT '{}',
      link_url TEXT DEFAULT '/promotions',
      push_enabled INTEGER NOT NULL DEFAULT 1,
      recipient_count INTEGER NOT NULL DEFAULT 0,
      created_by_email TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      device_label TEXT NOT NULL DEFAULT 'Browser Device',
      permission_status TEXT NOT NULL DEFAULT 'granted',
      endpoint_hash TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_seen_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS webauthn_credentials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      credential_id TEXT NOT NULL UNIQUE,
      public_key_spki TEXT NOT NULL,
      alg INTEGER NOT NULL DEFAULT -7,
      sign_count INTEGER NOT NULL DEFAULT 0,
      device_name TEXT NOT NULL DEFAULT 'Thiết bị Sinh trắc học',
      transports_json TEXT NOT NULL DEFAULT '[]',
      last_used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS webauthn_challenges (
      challenge TEXT PRIMARY KEY,
      user_id INTEGER,
      email TEXT DEFAULT '',
      flow TEXT NOT NULL CHECK(flow IN ('register', 'login')),
      expires_at INTEGER NOT NULL,
      used INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS user_taste_preferences (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      brew_methods_json TEXT NOT NULL DEFAULT '[]',
      roast_level TEXT NOT NULL DEFAULT 'medium_dark',
      flavor_notes_json TEXT NOT NULL DEFAULT '[]',
      caffeine_level TEXT NOT NULL DEFAULT 'balanced',
      favorite_categories_json TEXT NOT NULL DEFAULT '[]',
      budget_range TEXT NOT NULL DEFAULT 'standard',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS inventory_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      sku TEXT NOT NULL,
      product_name TEXT NOT NULL,
      delta INTEGER NOT NULL,
      previous_qty INTEGER NOT NULL,
      new_qty INTEGER NOT NULL,
      reason TEXT NOT NULL DEFAULT 'restock',
      note TEXT DEFAULT '',
      actor_email TEXT NOT NULL DEFAULT 'system',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS restock_alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      product_slug TEXT NOT NULL,
      sku TEXT NOT NULL,
      variant_label TEXT DEFAULT '',
      product_name TEXT NOT NULL,
      contact_email TEXT DEFAULT '',
      contact_phone TEXT DEFAULT '',
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      notified_at TEXT
    );

    CREATE TABLE IF NOT EXISTS crm_automation_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rule_key TEXT NOT NULL UNIQUE,
      name_vi TEXT NOT NULL,
      name_en TEXT NOT NULL,
      trigger_type TEXT NOT NULL,
      days_threshold INTEGER NOT NULL DEFAULT 21,
      voucher_code TEXT DEFAULT '',
      bonus_points INTEGER NOT NULL DEFAULT 0,
      title_vi TEXT NOT NULL,
      title_en TEXT NOT NULL,
      message_vi TEXT NOT NULL,
      message_en TEXT NOT NULL,
      link_url TEXT DEFAULT '/shop',
      active INTEGER NOT NULL DEFAULT 1,
      last_run_at TEXT,
      total_sent INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS crm_automation_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rule_key TEXT NOT NULL,
      rule_name TEXT NOT NULL,
      matched_count INTEGER NOT NULL DEFAULT 0,
      sent_count INTEGER NOT NULL DEFAULT 0,
      actor_email TEXT NOT NULL DEFAULT 'system',
      summary_text TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER,
      actor_email TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT DEFAULT '',
      details_json TEXT DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS cms_pages (
      slug TEXT PRIMARY KEY,
      route_path TEXT NOT NULL,
      group_name TEXT NOT NULL DEFAULT 'story',
      eyebrow_vi TEXT NOT NULL DEFAULT '',
      eyebrow_en TEXT NOT NULL DEFAULT '',
      title_vi TEXT NOT NULL DEFAULT '',
      title_en TEXT NOT NULL DEFAULT '',
      subtitle_vi TEXT NOT NULL DEFAULT '',
      subtitle_en TEXT NOT NULL DEFAULT '',
      body_vi TEXT NOT NULL DEFAULT '',
      body_en TEXT NOT NULL DEFAULT '',
      hero_image_key TEXT NOT NULL DEFAULT '',
      cta_label_vi TEXT NOT NULL DEFAULT '',
      cta_label_en TEXT NOT NULL DEFAULT '',
      cta_url TEXT NOT NULL DEFAULT '',
      sections_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS game_configs (
      game_key TEXT PRIMARY KEY,
      title_vi TEXT NOT NULL,
      title_en TEXT NOT NULL,
      subtitle_vi TEXT NOT NULL DEFAULT '',
      subtitle_en TEXT NOT NULL DEFAULT '',
      daily_free_plays INTEGER NOT NULL DEFAULT 1,
      extra_play_cost_points INTEGER NOT NULL DEFAULT 30,
      min_score_to_win INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS game_rewards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      game_key TEXT NOT NULL,
      slot_order INTEGER NOT NULL DEFAULT 1,
      label_vi TEXT NOT NULL,
      label_en TEXT NOT NULL,
      description_vi TEXT NOT NULL DEFAULT '',
      description_en TEXT NOT NULL DEFAULT '',
      reward_type TEXT NOT NULL CHECK(reward_type IN ('points', 'voucher_percent', 'voucher_fixed', 'free_shipping', 'product_gift')),
      reward_value INTEGER NOT NULL DEFAULT 0,
      min_order_value INTEGER NOT NULL DEFAULT 0,
      max_discount INTEGER NOT NULL DEFAULT 0,
      gift_product_id INTEGER,
      gift_product_slug TEXT NOT NULL DEFAULT '',
      gift_product_name_vi TEXT NOT NULL DEFAULT '',
      gift_product_name_en TEXT NOT NULL DEFAULT '',
      gift_product_variant TEXT NOT NULL DEFAULT '',
      gift_image_key TEXT NOT NULL DEFAULT 'product_robusta_house',
      weight INTEGER NOT NULL DEFAULT 10,
      stock_total INTEGER NOT NULL DEFAULT -1,
      stock_remaining INTEGER NOT NULL DEFAULT -1,
      color_hex TEXT NOT NULL DEFAULT '#00552B',
      badge_vi TEXT NOT NULL DEFAULT '',
      badge_en TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS game_plays (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      game_key TEXT NOT NULL,
      play_date TEXT NOT NULL,
      used_points INTEGER NOT NULL DEFAULT 0,
      score INTEGER NOT NULL DEFAULT 0,
      reward_id INTEGER,
      claim_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS game_reward_claims (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      game_key TEXT NOT NULL,
      reward_id INTEGER,
      claim_code TEXT NOT NULL UNIQUE,
      reward_type TEXT NOT NULL CHECK(reward_type IN ('points', 'voucher_percent', 'voucher_fixed', 'free_shipping', 'product_gift')),
      reward_label_vi TEXT NOT NULL,
      reward_label_en TEXT NOT NULL,
      reward_value INTEGER NOT NULL DEFAULT 0,
      promo_code TEXT NOT NULL DEFAULT '',
      gift_product_id INTEGER,
      gift_product_slug TEXT NOT NULL DEFAULT '',
      gift_product_name_vi TEXT NOT NULL DEFAULT '',
      gift_product_name_en TEXT NOT NULL DEFAULT '',
      gift_product_variant TEXT NOT NULL DEFAULT '',
      gift_image_key TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'redeemed', 'fulfilled', 'expired', 'cancelled')),
      redeemed_order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
      redeemed_at TEXT,
      expires_at TEXT NOT NULL,
      admin_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_game_rewards_key ON game_rewards(game_key, slot_order);
    CREATE INDEX IF NOT EXISTS idx_game_plays_user_date ON game_plays(user_id, game_key, play_date);
    CREATE INDEX IF NOT EXISTS idx_game_claims_user ON game_reward_claims(user_id, status);

    CREATE TABLE IF NOT EXISTS issued_member_cards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      card_type TEXT NOT NULL CHECK(card_type IN ('roar_club', 'roar_neighbor')),
      card_number TEXT NOT NULL UNIQUE,
      holder_name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      tier_name TEXT NOT NULL DEFAULT 'ROAR Member',
      neighborhood_area TEXT NOT NULL DEFAULT '',
      favorite_drink TEXT NOT NULL DEFAULT 'Phin Sữa Đá',
      welcome_voucher TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'suspended')),
      issued_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS farm_tree_adoptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      member_name TEXT NOT NULL,
      tree_code TEXT NOT NULL UNIQUE,
      plot_code TEXT NOT NULL CHECK(plot_code IN ('cau-dat-arabica', 'dak-lak-robusta', 'mang-den-bourbon')),
      tree_nickname TEXT NOT NULL,
      dedication_note TEXT NOT NULL DEFAULT '',
      water_count INTEGER NOT NULL DEFAULT 1,
      last_watered_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS farm_experience_rsvps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      experience_code TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      guests_count INTEGER NOT NULL DEFAULT 1,
      card_number TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'confirmed',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_issued_cards_user ON issued_member_cards(user_id, card_type);
    CREATE INDEX IF NOT EXISTS idx_issued_cards_phone ON issued_member_cards(phone, card_type);
    CREATE INDEX IF NOT EXISTS idx_farm_trees_plot ON farm_tree_adoptions(plot_code, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_farm_rsvp_exp ON farm_experience_rsvps(experience_code, created_at DESC);

    CREATE TABLE IF NOT EXISTS member_card_checkins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      card_id INTEGER REFERENCES issued_member_cards(id) ON DELETE SET NULL,
      card_number TEXT NOT NULL,
      card_type TEXT NOT NULL DEFAULT 'roar_club',
      holder_name TEXT NOT NULL DEFAULT '',
      staff_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      location_name TEXT NOT NULL DEFAULT 'ROAR Flagship Roastery',
      redeemed_free_cup INTEGER NOT NULL DEFAULT 0,
      points_awarded INTEGER NOT NULL DEFAULT 10,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_card_checkins_num ON member_card_checkins(card_number, created_at DESC);

    CREATE TABLE IF NOT EXISTS farm_seasonal_dispatches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plot_code TEXT NOT NULL DEFAULT 'cau-dat-arabica',
      season_label TEXT NOT NULL DEFAULT 'Vụ mùa mới',
      title_vi TEXT NOT NULL,
      title_en TEXT NOT NULL DEFAULT '',
      summary_vi TEXT NOT NULL,
      summary_en TEXT NOT NULL DEFAULT '',
      moisture_note TEXT NOT NULL DEFAULT 'Độ ẩm 11.4%',
      published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS corporate_gift_quotes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quote_code TEXT NOT NULL UNIQUE,
      company_name TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      budget_per_box INTEGER NOT NULL DEFAULT 450000,
      quantity INTEGER NOT NULL DEFAULT 50,
      discount_pct INTEGER NOT NULL DEFAULT 5,
      subtotal_vnd INTEGER NOT NULL DEFAULT 0,
      final_total_vnd INTEGER NOT NULL DEFAULT 0,
      items_json TEXT NOT NULL DEFAULT '[]',
      greeting_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS qr_invite_profiles (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      referral_code TEXT NOT NULL DEFAULT '',
      zalo_contact TEXT NOT NULL DEFAULT '',
      messenger_contact TEXT NOT NULL DEFAULT '',
      custom_note_vi TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS cubeaway_profiles (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      avatar_badge TEXT NOT NULL DEFAULT 'lion',
      xp INTEGER NOT NULL DEFAULT 0,
      level INTEGER NOT NULL DEFAULT 1,
      coins INTEGER NOT NULL DEFAULT 120,
      current_level INTEGER NOT NULL DEFAULT 1,
      max_level INTEGER NOT NULL DEFAULT 1,
      total_score INTEGER NOT NULL DEFAULT 0,
      levels_cleared INTEGER NOT NULL DEFAULT 0,
      daily_cleared_count INTEGER NOT NULL DEFAULT 0,
      last_daily_date TEXT NOT NULL DEFAULT '',
      active_skin TEXT NOT NULL DEFAULT 'arcade',
      unlocked_skins_json TEXT NOT NULL DEFAULT '["arcade"]',
      active_backdrop TEXT NOT NULL DEFAULT 'indigo_studio',
      unlocked_backdrops_json TEXT NOT NULL DEFAULT '["indigo_studio"]',
      upgrades_json TEXT NOT NULL DEFAULT '{"radar":0,"thruster":0,"shield":0,"arsenal":0}',
      tool_hammer INTEGER NOT NULL DEFAULT 2,
      tool_shuffle INTEGER NOT NULL DEFAULT 2,
      tool_hint INTEGER NOT NULL DEFAULT 3,
      streak_days INTEGER NOT NULL DEFAULT 0,
      last_login_date TEXT NOT NULL DEFAULT '',
      streak_claimed_days_json TEXT NOT NULL DEFAULT '[]',
      event_cleared_stages_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS cubeaway_scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mode TEXT NOT NULL CHECK(mode IN ('campaign', 'daily', 'event')),
      stage_key TEXT NOT NULL,
      score INTEGER NOT NULL DEFAULT 0,
      moves_used INTEGER NOT NULL DEFAULT 0,
      time_ms INTEGER NOT NULL DEFAULT 0,
      stars INTEGER NOT NULL DEFAULT 3,
      play_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS cubeaway_friendships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_a INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user_b INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      requester_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'accepted')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_a, user_b)
    );

    CREATE TABLE IF NOT EXISTS cubeaway_friend_gifts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      receiver_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      gift_date TEXT NOT NULL,
      coins_amount INTEGER NOT NULL DEFAULT 15,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(sender_id, receiver_id, gift_date)
    );

    CREATE INDEX IF NOT EXISTS idx_cubeaway_scores_mode_date ON cubeaway_scores(mode, play_date, score DESC);
    CREATE INDEX IF NOT EXISTS idx_cubeaway_profiles_score ON cubeaway_profiles(total_score DESC, max_level DESC);
    CREATE INDEX IF NOT EXISTS idx_cubeaway_friends_pair ON cubeaway_friendships(user_a, user_b, status);

    CREATE TABLE IF NOT EXISTS user_game_progress (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      game_key TEXT NOT NULL,
      current_level INTEGER NOT NULL DEFAULT 1,
      max_level INTEGER NOT NULL DEFAULT 1,
      best_score INTEGER NOT NULL DEFAULT 0,
      stars_json TEXT NOT NULL DEFAULT '{}',
      state_json TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, game_key)
    );

    CREATE TABLE IF NOT EXISTS saga_profiles (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      avatar_badge TEXT NOT NULL DEFAULT 'lion',
      coins INTEGER NOT NULL DEFAULT 180,
      current_level INTEGER NOT NULL DEFAULT 1,
      max_level INTEGER NOT NULL DEFAULT 1,
      total_score INTEGER NOT NULL DEFAULT 0,
      seasonal_score INTEGER NOT NULL DEFAULT 0,
      season_id TEXT NOT NULL DEFAULT 'SEASON_2026_1',
      active_skin TEXT NOT NULL DEFAULT 'barista_lion',
      unlocked_skins_json TEXT NOT NULL DEFAULT '["barista_lion"]',
      booster_hammer INTEGER NOT NULL DEFAULT 2,
      booster_switch8 INTEGER NOT NULL DEFAULT 2,
      booster_colorbomb INTEGER NOT NULL DEFAULT 1,
      booster_moves5 INTEGER NOT NULL DEFAULT 2,
      last_daily_gift_date TEXT NOT NULL DEFAULT '',
      daily_gift_streak INTEGER NOT NULL DEFAULT 0,
      stats_json TEXT NOT NULL DEFAULT '{"levelsCleared":0,"specialsTriggered":0,"pvpWins":0,"pvpPlayed":0}',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS saga_weekly_quests (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      week_key TEXT NOT NULL,
      quest_id TEXT NOT NULL,
      progress INTEGER NOT NULL DEFAULT 0,
      target INTEGER NOT NULL DEFAULT 1,
      claimed INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, week_key, quest_id)
    );

    CREATE TABLE IF NOT EXISTS guilds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      tag TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      emblem_color TEXT NOT NULL DEFAULT '#00552B',
      emblem_icon TEXT NOT NULL DEFAULT '🦁',
      leader_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      total_score INTEGER NOT NULL DEFAULT 0,
      member_count INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS guild_members (
      guild_id INTEGER NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'member' CHECK(role IN ('leader', 'officer', 'member')),
      contribution_score INTEGER NOT NULL DEFAULT 0,
      joined_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (guild_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS auction_listings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      item_type TEXT NOT NULL CHECK(item_type IN ('booster_pack', 'skin_voucher', 'roar_box')),
      item_key TEXT NOT NULL,
      title_vi TEXT NOT NULL,
      title_en TEXT NOT NULL,
      starting_price INTEGER NOT NULL DEFAULT 50,
      current_bid INTEGER NOT NULL DEFAULT 50,
      highest_bidder_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      bid_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'settled', 'cancelled')),
      ends_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS auction_bids (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      listing_id INTEGER NOT NULL REFERENCES auction_listings(id) ON DELETE CASCADE,
      bidder_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      bid_amount INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS realtime_chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel TEXT NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      display_name TEXT NOT NULL,
      avatar_badge TEXT NOT NULL DEFAULT 'lion',
      guild_tag TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS game_news_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title_vi TEXT NOT NULL,
      title_en TEXT NOT NULL,
      summary_vi TEXT NOT NULL,
      summary_en TEXT NOT NULL,
      body_vi TEXT NOT NULL,
      body_en TEXT NOT NULL,
      tag TEXT NOT NULL DEFAULT 'event',
      pinned INTEGER NOT NULL DEFAULT 0,
      published_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS support_tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      channel TEXT NOT NULL DEFAULT 'web' CHECK(channel IN ('web', 'zalo', 'email', 'hotline')),
      subject TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'in_progress', 'resolved')),
      priority TEXT NOT NULL DEFAULT 'normal',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS support_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
      sender_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      sender_role TEXT NOT NULL DEFAULT 'customer' CHECK(sender_role IN ('customer', 'agent')),
      sender_name TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_data_backups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      trigger_type TEXT NOT NULL DEFAULT 'auto' CHECK(trigger_type IN ('auto', 'manual')),
      summary_label TEXT NOT NULL DEFAULT '',
      snapshot_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pvp_matches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_code TEXT NOT NULL,
      player1_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      player2_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      player1_score INTEGER NOT NULL DEFAULT 0,
      player2_score INTEGER NOT NULL DEFAULT 0,
      winner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      stake_coins INTEGER NOT NULL DEFAULT 25,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('waiting', 'active', 'finished')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      finished_at TEXT
    );

    CREATE TABLE IF NOT EXISTS combos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title_vi TEXT NOT NULL,
      title_en TEXT NOT NULL,
      desc_vi TEXT DEFAULT '',
      desc_en TEXT DEFAULT '',
      badge_text TEXT DEFAULT 'ROARCOMBO12 · -12%',
      discount_pct INTEGER NOT NULL DEFAULT 12,
      promo_code TEXT DEFAULT 'ROARCOMBO12',
      product_slugs_json TEXT NOT NULL DEFAULT '[]',
      active INTEGER NOT NULL DEFAULT 1,
      is_featured INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS coffee_subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      product_slug TEXT NOT NULL,
      product_name_vi TEXT NOT NULL,
      product_name_en TEXT NOT NULL,
      variant_label TEXT NOT NULL DEFAULT '250g',
      grind_type TEXT NOT NULL DEFAULT 'whole_bean',
      quantity INTEGER NOT NULL DEFAULT 1,
      frequency_days INTEGER NOT NULL DEFAULT 30,
      unit_price_vnd INTEGER NOT NULL DEFAULT 0,
      discount_pct INTEGER NOT NULL DEFAULT 12,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'paused', 'cancelled')),
      shipping_address TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      next_delivery_date TEXT NOT NULL,
      total_deliveries INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roast_batches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_code TEXT UNIQUE NOT NULL,
      product_slug TEXT NOT NULL,
      product_name_vi TEXT NOT NULL,
      product_name_en TEXT NOT NULL,
      origin_region TEXT NOT NULL,
      farm_partner TEXT NOT NULL DEFAULT '',
      harvest_crop TEXT NOT NULL DEFAULT '2025/2026',
      altitude_m TEXT NOT NULL DEFAULT '1,500m',
      process_method TEXT NOT NULL DEFAULT 'Honey',
      moisture_pct TEXT NOT NULL DEFAULT '11.8%',
      roast_date TEXT NOT NULL,
      roast_level TEXT NOT NULL DEFAULT 'Medium-Dark',
      agtron_score TEXT NOT NULL DEFAULT '52',
      roaster_master TEXT NOT NULL DEFAULT 'Nguyễn Hoàng Minh (Q-Grader)',
      best_from_day INTEGER NOT NULL DEFAULT 4,
      best_to_day INTEGER NOT NULL DEFAULT 45,
      roast_curve_json TEXT NOT NULL DEFAULT '[]',
      cupping_score REAL NOT NULL DEFAULT 84.5,
      tasting_notes_vi TEXT DEFAULT '',
      tasting_notes_en TEXT DEFAULT '',
      coa_ref TEXT DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS referrals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      referrer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      referee_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      referee_email TEXT NOT NULL,
      referral_code TEXT NOT NULL,
      parent_f2_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'registered' CHECK(status IN ('registered', 'active', 'rewarded', 'flagged')),
      referrer_reward_vnd INTEGER NOT NULL DEFAULT 50000,
      referee_discount_vnd INTEGER NOT NULL DEFAULT 50000,
      orders_count INTEGER NOT NULL DEFAULT 0,
      total_spend_vnd INTEGER NOT NULL DEFAULT 0,
      f1_commission_points INTEGER NOT NULL DEFAULT 0,
      f2_commission_points INTEGER NOT NULL DEFAULT 0,
      order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
      first_order_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      rewarded_at TEXT
    );

    CREATE TABLE IF NOT EXISTS referral_order_commissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      referrer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      tier_level TEXT NOT NULL CHECK(tier_level IN ('f1', 'f2')),
      points_awarded INTEGER NOT NULL DEFAULT 0,
      rate_pct REAL NOT NULL DEFAULT 0,
      order_amount_vnd INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(order_id, tier_level)
    );

    CREATE TABLE IF NOT EXISTS wallet_withdraw_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount_vnd INTEGER NOT NULL,
      bank_name TEXT NOT NULL,
      bank_account_number TEXT NOT NULL,
      bank_account_name TEXT NOT NULL,
      note TEXT DEFAULT '',
      reference_code TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected')),
      admin_note TEXT DEFAULT '',
      reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      reviewed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gift_unboxings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gift_token TEXT UNIQUE NOT NULL,
      sender_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      sender_name TEXT NOT NULL,
      recipient_name TEXT NOT NULL,
      message TEXT NOT NULL,
      card_theme TEXT NOT NULL DEFAULT 'gold' CHECK(card_theme IN ('gold', 'emerald', 'cream')),
      voucher_code TEXT DEFAULT 'ROARCOMBO12',
      gift_summary_vi TEXT DEFAULT '',
      gift_summary_en TEXT DEFAULT '',
      product_slugs_json TEXT NOT NULL DEFAULT '[]',
      audio_mood TEXT NOT NULL DEFAULT 'cafe',
      opened_count INTEGER NOT NULL DEFAULT 0,
      first_opened_at TEXT,
      claimed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_saga_profiles_seasonal ON saga_profiles(seasonal_score DESC, max_level DESC);
    CREATE INDEX IF NOT EXISTS idx_chat_channel_id ON realtime_chat_messages(channel, id DESC);
    CREATE INDEX IF NOT EXISTS idx_support_tickets_user ON support_tickets(user_id, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_backups_user ON user_data_backups(user_id, id DESC);
    CREATE INDEX IF NOT EXISTS idx_inventory_logs_product ON inventory_logs(product_id, id DESC);
    CREATE INDEX IF NOT EXISTS idx_webauthn_user ON webauthn_credentials(user_id);
    CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON coffee_subscriptions(user_id, status);
    CREATE INDEX IF NOT EXISTS idx_roast_batches_slug ON roast_batches(product_slug, roast_date DESC);
    CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals(referrer_user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_gift_unboxings_token ON gift_unboxings(gift_token);
  `);

  ensureProductsSchemaUpgraded();
  restoreFromSnapshot(db);
  seedInitialData();
  runIncrementalMigrations();
  runNutsSnacksCacaoMigration(db);
  normalizeAllProductSkusAndBarcodesInDb();
  scheduleSnapshotSync(db);
}

export function normalizeAllProductSkusAndBarcodesInDb(): number {
  const rows = db
    .prepare(
      'SELECT id, slug, sku, barcode, category, sub_category, name_vi, name_en, price_vnd, price_usd, inventory, status, origin_region, variants_json FROM products ORDER BY id ASC'
    )
    .all() as Array<{
    id: number;
    slug: string;
    sku: string;
    barcode: string;
    category: string;
    sub_category: string;
    name_vi: string;
    name_en: string;
    price_vnd: number;
    price_usd: number;
    inventory: number;
    status: string;
    origin_region: string;
    variants_json: string;
  }>;

  if (rows.length === 0) return 0;

  const { normalizedProducts } = normalizeCatalogSkuAndBarcodes(rows);
  const updateStmt = db.prepare('UPDATE products SET barcode = ?, variants_json = ? WHERE id = ?');
  let changedCount = 0;

  const tx = db.transaction(() => {
    for (const np of normalizedProducts) {
      const nextVariantsJson = JSON.stringify(np.variants);
      const origBarcode = String(np.original.barcode || '');
      const origVariantsJson = String(np.original.variants_json || '');
      if (origBarcode !== np.barcode || origVariantsJson !== nextVariantsJson) {
        updateStmt.run(np.barcode, nextVariantsJson, np.id);
        changedCount += 1;
      }
    }
  });
  tx();
  return changedCount;
}

function ensureProductsSchemaUpgraded(): void {
  const tbl = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='products'").get() as { sql: string } | undefined;
  if (
    tbl &&
    (!tbl.sql.includes("'roasted_beans'") ||
      !tbl.sql.includes("'pepper'") ||
      !tbl.sql.includes("'drip_bag'") ||
      !tbl.sql.includes("'gift_voucher'") ||
      !tbl.sql.includes("'nuts_snacks_cacao'"))
  ) {
    const existingCols = (db.prepare('PRAGMA table_info(products)').all() as Array<{ name: string }>).map((c) => c.name);
    const hasBarcode = existingCols.includes('barcode');
    const hasPricingTiers = existingCols.includes('pricing_tiers_json');
    const hasGallery = existingCols.includes('gallery_images_json');
    const hasRichDossier = existingCols.includes('rich_dossier_json');
    const hasLowStock = existingCols.includes('low_stock_threshold');

    db.pragma('foreign_keys = OFF');
    const migrateTx = db.transaction(() => {
      db.exec(`
        CREATE TABLE products_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          slug TEXT NOT NULL UNIQUE,
          sku TEXT NOT NULL UNIQUE,
          barcode TEXT NOT NULL DEFAULT '',
          category TEXT NOT NULL CHECK(category IN ('roasted', 'roasted_beans', 'drip_bag', 'green_bean', 'instant', 'pepper', 'gift_voucher', 'nuts_snacks_cacao')),
          sub_category TEXT DEFAULT '',
          name_vi TEXT NOT NULL,
          name_en TEXT NOT NULL,
          subtitle_vi TEXT DEFAULT '',
          subtitle_en TEXT DEFAULT '',
          description_vi TEXT NOT NULL,
          description_en TEXT NOT NULL,
          coffee_type TEXT NOT NULL,
          blend_summary_vi TEXT DEFAULT '',
          blend_summary_en TEXT DEFAULT '',
          blend_public INTEGER NOT NULL DEFAULT 1,
          roast_profile_vi TEXT DEFAULT '',
          roast_profile_en TEXT DEFAULT '',
          tasting_notes_vi TEXT DEFAULT '',
          tasting_notes_en TEXT DEFAULT '',
          brewing_methods_json TEXT NOT NULL DEFAULT '[]',
          variants_json TEXT NOT NULL DEFAULT '[]',
          pricing_tiers_json TEXT NOT NULL DEFAULT '[]',
          packaging_options_json TEXT NOT NULL DEFAULT '[]',
          price_vnd INTEGER NOT NULL DEFAULT 0,
          price_usd REAL NOT NULL DEFAULT 0,
          inventory INTEGER NOT NULL DEFAULT 0,
          low_stock_threshold INTEGER NOT NULL DEFAULT 15,
          moq TEXT DEFAULT '1',
          status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'configurable_on_request', 'out_of_stock', 'draft')),
          is_demo_data INTEGER NOT NULL DEFAULT 1,
          mascot_slug TEXT DEFAULT '',
          screen_size TEXT DEFAULT '',
          processing_method TEXT DEFAULT '',
          origin_region TEXT DEFAULT '',
          harvest_year TEXT DEFAULT 'Pending verified lot',
          moisture_content TEXT DEFAULT 'Pending verified COA',
          density TEXT DEFAULT 'Pending verified COA',
          defect_info TEXT DEFAULT 'Pending verified COA',
          grading_spec TEXT DEFAULT 'TCVN / Export grade configurable',
          image_key TEXT NOT NULL DEFAULT 'product_robusta_house',
          gallery_images_json TEXT NOT NULL DEFAULT '[]',
          rich_dossier_json TEXT NOT NULL DEFAULT '',
          featured INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        INSERT INTO products_new (
          id, slug, sku, barcode, category, sub_category, name_vi, name_en, subtitle_vi, subtitle_en,
          description_vi, description_en, coffee_type, blend_summary_vi, blend_summary_en, blend_public,
          roast_profile_vi, roast_profile_en, tasting_notes_vi, tasting_notes_en,
          brewing_methods_json, variants_json, pricing_tiers_json, packaging_options_json,
          price_vnd, price_usd, inventory, low_stock_threshold, moq, status, is_demo_data,
          mascot_slug, screen_size, processing_method, origin_region,
          harvest_year, moisture_content, density, defect_info, grading_spec,
          image_key, gallery_images_json, rich_dossier_json, featured, created_at
        )
        SELECT
          id, slug, sku, ${hasBarcode ? "COALESCE(barcode, '')" : "''"}, category, COALESCE(sub_category, ''),
          name_vi, name_en, COALESCE(subtitle_vi, ''), COALESCE(subtitle_en, ''),
          description_vi, description_en, coffee_type,
          COALESCE(blend_summary_vi, ''), COALESCE(blend_summary_en, ''), COALESCE(blend_public, 1),
          COALESCE(roast_profile_vi, ''), COALESCE(roast_profile_en, ''),
          COALESCE(tasting_notes_vi, ''), COALESCE(tasting_notes_en, ''),
          COALESCE(brewing_methods_json, '[]'), COALESCE(variants_json, '[]'),
          ${hasPricingTiers ? "COALESCE(pricing_tiers_json, '[]')" : "'[]'"},
          COALESCE(packaging_options_json, '[]'),
          COALESCE(price_vnd, 0), COALESCE(price_usd, 0), COALESCE(inventory, 0),
          ${hasLowStock ? 'COALESCE(low_stock_threshold, 15)' : '15'},
          COALESCE(moq, '1'),
          COALESCE(status, 'active'), COALESCE(is_demo_data, 1),
          COALESCE(mascot_slug, ''), COALESCE(screen_size, ''), COALESCE(processing_method, ''), COALESCE(origin_region, ''),
          COALESCE(harvest_year, 'Pending verified lot'), COALESCE(moisture_content, 'Pending verified COA'),
          COALESCE(density, 'Pending verified COA'), COALESCE(defect_info, 'Pending verified COA'),
          COALESCE(grading_spec, ''), COALESCE(image_key, 'product_robusta_house'),
          ${hasGallery ? "COALESCE(gallery_images_json, '[]')" : "'[]'"},
          ${hasRichDossier ? "COALESCE(rich_dossier_json, '')" : "''"},
          COALESCE(featured, 0), COALESCE(created_at, datetime('now'))
        FROM products;

        DROP TABLE products;
        ALTER TABLE products_new RENAME TO products;
      `);
    });
    migrateTx();
    db.pragma('foreign_keys = ON');
    db.pragma('foreign_key_check');
  } else if (tbl) {
    const cols = (db.prepare('PRAGMA table_info(products)').all() as Array<{ name: string }>).map((c) => c.name);
    if (!cols.includes('barcode')) {
      db.exec("ALTER TABLE products ADD COLUMN barcode TEXT NOT NULL DEFAULT ''");
    }
    if (!cols.includes('pricing_tiers_json')) {
      db.exec("ALTER TABLE products ADD COLUMN pricing_tiers_json TEXT NOT NULL DEFAULT '[]'");
    }
    if (!cols.includes('gallery_images_json')) {
      db.exec("ALTER TABLE products ADD COLUMN gallery_images_json TEXT NOT NULL DEFAULT '[]'");
    }
    if (!cols.includes('rich_dossier_json')) {
      db.exec("ALTER TABLE products ADD COLUMN rich_dossier_json TEXT NOT NULL DEFAULT ''");
    }
    if (!cols.includes('categories_json')) {
      db.exec("ALTER TABLE products ADD COLUMN categories_json TEXT NOT NULL DEFAULT '[]'");
    }
  } else if (tbl) {
    // Fallback check after table recreation
  }

  if (tbl) {
    const postCols = (db.prepare('PRAGMA table_info(products)').all() as Array<{ name: string }>).map((c) => c.name);
    if (!postCols.includes('categories_json')) {
      db.exec("ALTER TABLE products ADD COLUMN categories_json TEXT NOT NULL DEFAULT '[]'");
    }
    if (!postCols.includes('packaging_3d_json')) {
      db.exec("ALTER TABLE products ADD COLUMN packaging_3d_json TEXT NOT NULL DEFAULT ''");
    }
  }

  // Idempotent migration: move Gift Voucher & ROAR Merchandise products from legacy 'roasted' to 'gift_voucher'
  if (tbl) {
    db.exec(`
      UPDATE products
      SET category = 'gift_voucher'
      WHERE category = 'roasted'
        AND (
          sub_category IN ('Gift Voucher', 'Quà Tặng Merchandise')
          OR slug LIKE 'gift-voucher-%'
          OR slug LIKE 'merch-%'
        )
    `);
  }
}

function seedInitialData(): void {
  const userCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  if (userCount === 0) {
    const insertUser = db.prepare(`
      INSERT INTO users (email, password_hash, full_name, phone, role, member_code, tier, email_verified, addresses_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const bootstrapAdminPw =
      String(process.env.ROAR_BOOTSTRAP_ADMIN_PASSWORD || '').trim() ||
      crypto.randomBytes(24).toString('base64url');
    const bootstrapMemberPw =
      String(process.env.ROAR_BOOTSTRAP_MEMBER_PASSWORD || '').trim() ||
      crypto.randomBytes(24).toString('base64url');
    insertUser.run(
      'admin@roarcoffee.vn',
      hashPassword(bootstrapAdminPw),
      'ROAR COFFEE Administrator',
      '+84 28 0000 0000',
      'admin',
      'RC-ADM-0001',
      'ROAR Reserve',
      1,
      JSON.stringify([])
    );
    insertUser.run(
      'member@roarcoffee.vn',
      hashPassword(bootstrapMemberPw),
      'Nguyễn Minh Khôi',
      '0909 123 456',
      'customer',
      'RC-MEM-1001',
      'ROAR Silver',
      1,
      JSON.stringify([
        {
          id: 'addr-1',
          label: 'Văn phòng Quận 1',
          recipient: 'Nguyễn Minh Khôi',
          phone: '0909 123 456',
          addressLine: '12 Lê Lợi, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
          isDefault: true,
        },
      ])
    );
  }

  const loyaltyCount = (db.prepare('SELECT COUNT(*) as c FROM loyalty_settings').get() as { c: number }).c;
  if (loyaltyCount === 0) {
    db.prepare(`
      INSERT INTO loyalty_settings (id, points_per_10k_vnd, vnd_per_point, expiration_days, max_redeem_percent, policy_status)
      VALUES (1, 1, 100, 365, 30, 'Proposed / Configurable Policy')
    `).run();
  }

  const tierCount = (db.prepare('SELECT COUNT(*) as c FROM membership_tiers').get() as { c: number }).c;
  if (tierCount === 0) {
    const insertTier = db.prepare(`
      INSERT INTO membership_tiers (name, min_spend_vnd, point_multiplier, qualification_months, benefits_vi, benefits_en, early_access, birthday_reward_code)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertTier.run(
      'ROAR Member',
      0,
      1.0,
      12,
      'Tích điểm cơ bản theo chính sách đề xuất · Ưu đãi chào mừng thành viên mới',
      'Standard points earning under proposed rules · Welcome member voucher access',
      0,
      'ROARBDAY'
    );
    insertTier.run(
      'ROAR Silver',
      3000000,
      1.25,
      12,
      'Hệ số điểm 1.25x (cấu hình) · Voucher sinh nhật · Miễn phí giao hàng đơn từ ngưỡng quy định',
      '1.25x configurable point multiplier · Birthday reward · Priority seasonal offers',
      0,
      'ROARBDAY'
    );
    insertTier.run(
      'ROAR Gold',
      10000000,
      1.5,
      12,
      'Hệ số điểm 1.5x (cấu hình) · Tiếp cận sớm các lô rang mới · Sự kiện thử nếm thành viên',
      '1.5x configurable point multiplier · Early product access · Member cupping invitations',
      1,
      'ROARBDAY'
    );
    insertTier.run(
      'ROAR Reserve',
      25000000,
      2.0,
      12,
      'Hệ số điểm 2.0x (cấu hình) · Đặc quyền Signature Reserve · Tư vấn quà tặng doanh nghiệp riêng',
      '2.0x configurable point multiplier · Signature Reserve privileges · Dedicated gifting concierge',
      1,
      'ROARBDAY'
    );
  }

  const productCount = (db.prepare('SELECT COUNT(*) as c FROM products').get() as { c: number }).c;
  if (productCount === 0) {
    const insertProduct = db.prepare(`
      INSERT INTO products (
        slug, sku, category, sub_category, name_vi, name_en, subtitle_vi, subtitle_en,
        description_vi, description_en, coffee_type, blend_summary_vi, blend_summary_en, blend_public,
        roast_profile_vi, roast_profile_en, tasting_notes_vi, tasting_notes_en,
        brewing_methods_json, variants_json, packaging_options_json,
        price_vnd, price_usd, inventory, moq, status, is_demo_data,
        mascot_slug, screen_size, processing_method, origin_region,
        harvest_year, moisture_content, density, defect_info, grading_spec, image_key, featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // 1. Roasted Coffee Lines (6 flagship products)
    insertProduct.run(
      'robusta-house-blend',
      'RC-RST-RHB',
      'roasted',
      'House Collection',
      'ROAR COFFEE ROBUSTA HOUSE BLEND',
      'ROAR COFFEE ROBUSTA HOUSE BLEND',
      '100% Robusta Việt Nam · Nguyên liệu nhân xanh CBU chọn lọc',
      '100% Vietnamese Robusta · Selected CBU green coffee ingredient',
      'Dòng cà phê rang xay 100% Robusta Việt Nam được thiết kế cho nhịp sống thưởng thức cà phê hằng ngày, sử dụng nguồn nhân xanh chế biến ướt CBU khi được chỉ định, phù hợp pha phin truyền thống và các phương pháp pha chế được khuyến nghị.',
      '100% Vietnamese Robusta roasted coffee crafted for daily coffee rituals, incorporating specified CBU washed green coffee ingredients and tailored for traditional Vietnamese phin and approved brewing methods.',
      '100% Robusta',
      '100% Robusta (Thành phần nhân xanh CBU theo quy chuẩn ROAR COFFEE)',
      '100% Robusta (CBU washed green coffee component where specified)',
      1,
      'Rang vừa – đậm (Cấu hình theo lô rang xác thực)',
      'Medium-Dark Roast (Per verified roast profile)',
      'Hồ sơ hương vị đang chờ cập nhật từ kết quả thử nếm chính thức',
      'Verified cupping notes pending official sensory sign-off',
      JSON.stringify(['Vietnamese Phin', 'Espresso', 'Moka Pot']),
      JSON.stringify([
        { label: '250g · Whole Bean', priceVnd: 185000, priceUsd: 7.5 },
        { label: '250g · Phin Ground', priceVnd: 185000, priceUsd: 7.5 },
        { label: '500g · Whole Bean', priceVnd: 350000, priceUsd: 14.0 },
        { label: '1kg · HORECA Pack', priceVnd: 660000, priceUsd: 26.5 },
      ]),
      JSON.stringify(['250g', '500g', '1kg']),
      185000,
      7.5,
      120,
      '1 bag (Demo)',
      'active',
      1,
      'tiger',
      'S16/S18',
      'CBU / Washed',
      'Tây Nguyên (Đắk Lắk)',
      'Pending verified lot',
      'N/A (Roasted)',
      'N/A (Roasted)',
      'Roasted spec configurable',
      'ROAR Roasted Standard',
      'product_robusta_house',
      1
    );

    insertProduct.run(
      'arabica-selection',
      'RC-RST-ARS',
      'roasted',
      'Specialty Selection',
      'ROAR COFFEE ARABICA SELECTION',
      'ROAR COFFEE ARABICA SELECTION',
      '100% Arabica tuyển chọn · Nguyên liệu nhân xanh CBU',
      '100% Selected Arabica · CBU green coffee ingredient',
      'Dòng cà phê 100% Arabica tuyển chọn với nguyên liệu nhân xanh CBU khi được chỉ định, mang đến trải nghiệm tinh tế cho pha giấy lọc Pour-over và Espresso theo cấu hình rang chuẩn.',
      '100% selected Arabica coffee utilizing CBU green coffee ingredients where specified, delivering a refined coffee experience suited for filter pour-over and espresso according to the final roast profile.',
      '100% Arabica',
      '100% Arabica (Nhân xanh chế biến ướt CBU theo lô xác thực)',
      '100% Arabica (CBU washed green coffee component where specified)',
      1,
      'Rang vừa (Medium Roast)',
      'Medium Roast (Configurable per final profile)',
      'Hồ sơ hương vị đang chờ xác nhận từ đội ngũ thử nếm',
      'Tasting notes awaiting verified cupping panel approval',
      JSON.stringify(['Pour-over', 'Espresso', 'French Press', 'Cold Brew']),
      JSON.stringify([
        { label: '250g · Whole Bean', priceVnd: 265000, priceUsd: 10.8 },
        { label: '250g · Filter Ground', priceVnd: 265000, priceUsd: 10.8 },
        { label: '500g · Whole Bean', priceVnd: 510000, priceUsd: 20.5 },
        { label: '1kg · Barista Pack', priceVnd: 980000, priceUsd: 39.0 },
      ]),
      JSON.stringify(['250g', '500g', '1kg']),
      265000,
      10.8,
      85,
      '1 bag (Demo)',
      'active',
      1,
      'fox',
      'S16/S18',
      'CBU / Washed',
      'Lâm Đồng (Cầu Đất)',
      'Pending verified lot',
      'N/A (Roasted)',
      'N/A (Roasted)',
      'Roasted spec configurable',
      'ROAR Roasted Standard',
      'product_arabica_selection',
      1
    );

    insertProduct.run(
      'signature-reserve',
      'RC-RST-SGR',
      'roasted',
      'Reserve Luxury',
      'ROAR COFFEE SIGNATURE RESERVE',
      'ROAR COFFEE SIGNATURE RESERVE',
      '60% Robusta · 20% Culi · 20% Arabica · Linh vật Báo Đen',
      '60% Robusta · 20% Culi · 20% Arabica · Black Panther Edition',
      'Phiên bản cao cấp mang biểu tượng Báo Đen — Quý hiếm, bí ẩn, tinh tế và khác biệt. Công thức phối trộn đã được phê duyệt gồm 60% Robusta, 20% Culi và 20% Arabica sử dụng nguyên liệu nhân xanh CBU theo tiêu chuẩn riêng, hoàn hảo làm quà tặng sang trọng.',
      'Our flagship luxury edition embodied by the Black Panther — Exclusive, mysterious, sophisticated, and distinct. Approved composition of 60% Robusta, 20% Culi, and 20% Arabica with specified CBU green coffee ingredients, presented in obsidian black and champagne gold.',
      '60% Robusta · 20% Culi · 20% Arabica',
      '60% Robusta · 20% Culi · 20% Arabica (Nhân xanh CBU theo chỉ định)',
      '60% Robusta · 20% Culi · 20% Arabica (CBU green coffee ingredients as specified)',
      1,
      'Rang tinh chỉnh Signature Reserve',
      'Signature Reserve Precision Roast',
      'Hương vị phức hợp cân bằng · Chi tiết thử nếm chính thức cập nhật theo lô phát hành',
      'Structured luxury profile · Verified sensory notes published per lot release',
      JSON.stringify(['Espresso', 'Vietnamese Phin', 'Pour-over']),
      JSON.stringify([
        { label: '250g · Signature Tin (Whole Bean)', priceVnd: 490000, priceUsd: 20.0 },
        { label: '500g · Obsidian Gift Box', priceVnd: 920000, priceUsd: 37.5 },
        { label: 'Corporate Gift Set (2 x 250g)', priceVnd: 1150000, priceUsd: 46.5 },
      ]),
      JSON.stringify(['250g Tin', '500g Box', 'Corporate Gift Set']),
      490000,
      20.0,
      48,
      '1 tin (Demo)',
      'active',
      1,
      'black-panther',
      'S18 Selected',
      'CBU / Washed Reserve',
      'Tây Nguyên (Đắk Lắk & Lâm Đồng)',
      'Pending verified lot',
      'N/A (Roasted)',
      'N/A (Roasted)',
      'Reserve Lot Spec',
      'Signature Reserve Standard',
      'product_signature_reserve',
      1
    );

    insertProduct.run(
      'roar-dam-bold',
      'RC-RST-DAM',
      'roasted',
      'Personality Line',
      'ROAR COFFEE ĐẬM',
      'ROAR COFFEE ĐẬM (BOLD EDITION)',
      'Cá tính Hổ · Mạnh mẽ, quyết đoán, bản lĩnh',
      'Tiger Character · Boldness, Strength, Determination',
      'Sản phẩm gắn liền với linh vật Hổ trong bộ sưu tập 8 Linh Vật Bản Sắc, dành cho người yêu phong cách cà phê mạnh mẽ, quyết đoán và đậm bản lĩnh. Tỷ lệ phối trộn nội bộ được bảo mật theo quy định thương hiệu.',
      'Associated with the Tiger character in the Eight Personalities collection, crafted for coffee drinkers who value boldness, strength, and determination. Confidential blend proportions are protected unless approved for disclosure.',
      'Proprietary Blend',
      'Công thức phối trộn bảo mật (Tỷ lệ chi tiết chỉ công bố khi được phê duyệt)',
      'Confidential blend formulation (Exact percentages withheld per brand policy)',
      0,
      'Rang đậm (Dark Roast)',
      'Dark Roast',
      'Hồ sơ hương vị đang chờ xác nhận công bố chính thức',
      'Verified tasting notes pending publication approval',
      JSON.stringify(['Vietnamese Phin', 'Iced Milk Coffee']),
      JSON.stringify([
        { label: '250g · Whole Bean', priceVnd: 195000, priceUsd: 7.9 },
        { label: '250g · Phin Ground', priceVnd: 195000, priceUsd: 7.9 },
        { label: '500g · Phin Ground', priceVnd: 370000, priceUsd: 15.0 },
      ]),
      JSON.stringify(['250g', '500g']),
      195000,
      7.9,
      90,
      '1 bag (Demo)',
      'active',
      1,
      'tiger',
      'S16/S18',
      'Configurable',
      'Tây Nguyên',
      'Pending verified lot',
      'N/A (Roasted)',
      'N/A (Roasted)',
      'Confidential',
      'ROAR Roasted Standard',
      'product_robusta_house',
      0
    );

    insertProduct.run(
      'roar-phin-heritage',
      'RC-RST-PHN',
      'roasted',
      'Personality Line',
      'ROAR COFFEE PHIN',
      'ROAR COFFEE PHIN',
      'Cá tính Sư Tử · Lãnh đạo, tự tin, uy nghi',
      'Lion Character · Leadership, Confidence, Authority',
      'Dòng cà phê tôn vinh văn hóa pha phin Việt Nam gắn với hình tượng Sư Tử — biểu trưng cho sự tự tin, uy nghi và tinh thần dẫn dắt.',
      'Honoring authentic Vietnamese phin coffee culture through the Lion character — symbolizing leadership, confidence, and quiet authority.',
      'Proprietary Phin Blend',
      'Công thức phối trộn dành riêng cho pha Phin (Bảo mật tỷ lệ)',
      'Proprietary Phin formulation (Confidential blend ratio)',
      0,
      'Rang chuẩn pha Phin',
      'Phin Traditional Roast',
      'Cấu trúc dày dặn cho pha phin · Chờ cập nhật ghi chú thử nếm xác thực',
      'Structured for slow phin extraction · Verified sensory notes pending',
      JSON.stringify(['Vietnamese Phin']),
      JSON.stringify([
        { label: '250g · Phin Ground', priceVnd: 210000, priceUsd: 8.5 },
        { label: '500g · Phin Ground', priceVnd: 395000, priceUsd: 16.0 },
      ]),
      JSON.stringify(['250g', '500g']),
      210000,
      8.5,
      75,
      '1 bag (Demo)',
      'active',
      1,
      'lion',
      'S16/S18',
      'Configurable',
      'Tây Nguyên',
      'Pending verified lot',
      'N/A (Roasted)',
      'N/A (Roasted)',
      'Confidential',
      'ROAR Roasted Standard',
      'product_robusta_house',
      0
    );

    insertProduct.run(
      'roar-espresso',
      'RC-RST-ESP',
      'roasted',
      'Personality Line',
      'ROAR COFFEE ESPRESSO',
      'ROAR COFFEE ESPRESSO',
      'Cá tính Cáo (Fox) · Thông minh, linh hoạt, sáng tạo',
      'Fox Character · Intelligence, Agility, Creativity',
      'Dòng cà phê rang xay chuyên biệt cho máy pha Espresso hiện đại và pha phin tinh chỉnh, gắn với hình tượng Cáo — biểu trưng cho tư duy linh hoạt, sự chính xác và sáng tạo mỗi ngày.',
      'Dedicated roasted blend engineered for modern espresso bars and agile daily extraction, embodied by the Fox — representing sharp intellect, agility, and creative craft.',
      'Proprietary Espresso Blend',
      'Công thức phối trộn Espresso chuẩn cân bằng (Tỷ lệ chi tiết bảo mật)',
      'Balanced Espresso formulation (Confidential blend percentages)',
      0,
      'Rang Espresso vừa-đậm (Medium-Dark Espresso)',
      'Medium-Dark Espresso Roast',
      'Crema ổn định, cân bằng cho Espresso 18g → 36g · Ghi chú hương vị cập nhật theo lô xác thực',
      'Stable crema balanced for 18g → 36g extraction · Verified cupping notes per batch',
      JSON.stringify(['Espresso', 'Moka Pot', 'Cold Brew']),
      JSON.stringify([
        { label: '250g · Whole Bean', priceVnd: 195000, priceUsd: 7.9 },
        { label: '250g · Espresso Fine Ground', priceVnd: 195000, priceUsd: 7.9 },
        { label: '500g · Whole Bean', priceVnd: 380000, priceUsd: 15.5 },
        { label: '1kg · Barista Pack', priceVnd: 720000, priceUsd: 29.0 },
      ]),
      JSON.stringify(['250g', '500g', '1kg']),
      195000,
      7.9,
      88,
      '1 bag (Demo)',
      'active',
      1,
      'fox',
      'S16/S18',
      'Configurable',
      'Tây Nguyên (Đắk Lắk & Lâm Đồng)',
      'Pending verified lot',
      'N/A (Roasted)',
      'N/A (Roasted)',
      'Confidential',
      'ROAR Espresso Standard',
      'product_arabica_selection',
      1
    );

    insertProduct.run(
      'roar-espresso-gold',
      'RC-RST-ESG',
      'roasted',
      'Personality Line',
      'ROAR COFFEE ESPRESSO GOLD',
      'ROAR COFFEE ESPRESSO GOLD',
      'Cá tính Đại Bàng (Eagle) · Tầm nhìn, tham vọng, bứt phá',
      'Eagle Character · Vision, Ambition, Excellence',
      'Phiên bản Espresso Gold cao cấp gắn với hình tượng Đại Bàng — đại diện cho khát vọng bứt phá và tiêu chuẩn chiết xuất khắt khe tại các quầy pha chế chuyên nghiệp và chuỗi HORECA.',
      'Elevated Espresso Gold edition anchored by the Eagle character — celebrating international vision, elevated hospitality standards, and high-clarity espresso extraction.',
      'Premium Espresso Gold Blend',
      'Công thức Espresso Gold tuyển chọn (Tỷ lệ chi tiết bảo mật)',
      'Selected Espresso Gold formulation (Confidential proportions)',
      0,
      'Rang Espresso Gold tinh chỉnh',
      'Precision Espresso Gold Roast',
      'Chiết xuất dày mượt 18g → 36g ở 90–94°C · Cập nhật thử nếm theo từng lô phát hành',
      'Dense, velvety 18g → 36g extraction at 90–94°C · Cupping notes updated per verified lot',
      JSON.stringify(['Espresso', 'Moka Pot']),
      JSON.stringify([
        { label: '250g · Whole Bean (Gold)', priceVnd: 235000, priceUsd: 9.5 },
        { label: '500g · Whole Bean (Gold)', priceVnd: 440000, priceUsd: 17.8 },
        { label: '1kg · HORECA Gold Pack', priceVnd: 840000, priceUsd: 34.0 },
      ]),
      JSON.stringify(['250g', '500g', '1kg']),
      235000,
      9.5,
      64,
      '1 bag (Demo)',
      'active',
      1,
      'eagle',
      'S18 Selected',
      'CBU / Washed & Honey',
      'Lâm Đồng & Đắk Lắk',
      'Pending verified lot',
      'N/A (Roasted)',
      'N/A (Roasted)',
      'Confidential',
      'ROAR Espresso Gold Standard',
      'hero_signature_reserve_banner',
      1
    );

    // 2. Instant Coffee Collections (Silver & Gold)
    insertProduct.run(
      'instant-silver-collection',
      'RC-INS-SLV',
      'instant',
      'Instant Collection',
      'ROAR COFFEE HÒA TAN — BỘ SƯU TẬP SILVER',
      'ROAR COFFEE INSTANT — SILVER COLLECTION',
      'Hòa tan Micro-Ground Robusta & Arabica (15% cà phê thật) · Ít ngọt thanh lịch · 18g/gói',
      'Micro-Ground Robusta & Arabica fusion (15% real coffee) · Lighter sweetness · 18g/stick',
      'Bộ sưu tập cà phê hòa tan Silver trong hộp ngang xanh rừng ép bạc thanh lịch, ứng dụng công nghệ hòa tan kết hợp cà phê rang xay siêu mịn Micro-Ground (15% tổng hàm lượng cà phê từ Robusta Đắk Lắk & Arabica Cầu Đất). Vị đậm rõ, ít ngọt hơn ~15% so với 3in1 phổ thông — chuẩn gu văn phòng hiện đại.',
      'The Instant Silver Collection pairs ROAR COFFEE’s architectural forest-green and brushed-silver box with 15% real coffee (13% soluble extract + 2% micro-ground roasted Dak Lak Robusta & Cau Dat Arabica). ~15% less sweet than standard 3in1 for crisp, coffee-forward daily rituals.',
      'Micro-Ground Instant Coffee',
      '15% Cà phê thật (13% Hòa tan + 2% Rang xay vi mịn Micro-Ground) · 18g/gói',
      '15% Real Coffee (13% Soluble + 2% Micro-Ground Roast) · 18g/stick',
      1,
      'Sấy phun + Nghiền vi mịn Micro-Ground',
      'Spray-Dried + Micro-Ground Roast',
      'Đậm rõ vị rang mộc · Hạt dẻ rang · Sô-cô-la đen · Ít ngọt sạch hậu',
      'Defined roasted depth · Toasted hazelnut · Dark chocolate · Clean lighter sweetness',
      JSON.stringify(['Hot Water (82–88°C)', 'Iced Coffee']),
      JSON.stringify([
        { label: 'Hộp 10 gói × 18g (180g)', labelEn: 'Silver Box · 10 Sticks × 18g (180g)', priceVnd: 95000, priceUsd: 3.9 },
        { label: 'Hộp 20 gói × 18g (360g)', labelEn: 'Silver Box · 20 Sticks × 18g (360g)', priceVnd: 175000, priceUsd: 7.2 },
      ]),
      JSON.stringify(['Hộp 10 gói × 18g', 'Hộp 20 gói × 18g']),
      95000,
      3.9,
      140,
      '1 hộp',
      'active',
      0,
      'fox',
      'N/A',
      'Soluble + Micro-Ground',
      'Đắk Lắk & Cầu Đất (Lâm Đồng), Việt Nam',
      'Sản xuất mới nhất · HSD 24 tháng',
      '≤ 4.0%',
      'N/A',
      'Đạt chuẩn VSATTP, ISO 22000 & HACCP',
      'Hộp ngang ép bạc 10/20 gói stick màng nhôm × 18g · 74 kcal & ~70 mg Caffeine/gói',
      'instant_silver_chill',
      1
    );

    insertProduct.run(
      'instant-gold-collection',
      'RC-INS-GLD',
      'instant',
      'Instant Collection',
      'ROAR COFFEE HÒA TAN — BỘ SƯU TẬP GOLD',
      'ROAR COFFEE INSTANT — GOLD COLLECTION',
      'Sấy thăng hoa Freeze-Dried -40°C (16,5% Arabica Cầu Đất & Robusta S18) · Gói lớn 20g',
      '-40°C Freeze-Dried Reserve (16.5% Cau Dat Arabica & S18 Robusta) · Generous 20g/stick',
      'Tuyệt tác cà phê hòa tan thượng hạng dòng Gold với thiết kế hộp ngang xanh rừng ép vàng Champagne Gold. Ứng dụng công nghệ sấy thăng hoa lạnh sâu -40°C bảo toàn hơn 90% hương thơm tự nhiên của Arabica Cầu Đất và Robusta S18 Honey Đắk Lắk — đậm sâu, thanh tao cho doanh nhân, phòng VIP và quà tặng.',
      'ROAR’s flagship Freeze-Dried Reserve (-40°C) in a forest-green box finished with Champagne Gold metallic accents. Crafted from 16.5% Cau Dat Arabica and S18 Honey Robusta to lock in over 90% of natural aromatics across generous 20g sticks.',
      'Freeze-Dried Reserve Instant',
      '16,5% Cà phê sấy thăng hoa -40°C (Arabica Cầu Đất & Robusta S18) · 20g/gói',
      '16.5% Freeze-Dried Reserve (-40°C Cau Dat Arabica & S18 Robusta) · 20g/stick',
      1,
      'Sấy Thăng Hoa Lạnh Sâu -40°C (Freeze-Dried)',
      '-40°C Deep Freeze-Dried Reserve',
      'Hương hoa quả thanh · Sô-cô-la đen · Mật ong · Hậu ngọt sâu lắng',
      'Delicate floral lift · Dark cocoa · Honeyed sweetness · Long velvet finish',
      JSON.stringify(['Hot Water (80–85°C)', 'Iced Coffee', 'Gold Reserve Latte']),
      JSON.stringify([
        { label: 'Hộp Gold 10 gói × 20g (200g)', labelEn: 'Gold Box · 10 Sticks × 20g (200g)', priceVnd: 135000, priceUsd: 5.5 },
        { label: 'Hộp Gold 20 gói × 20g (400g)', labelEn: 'Gold Box · 20 Sticks × 20g (400g)', priceVnd: 245000, priceUsd: 9.9 },
      ]),
      JSON.stringify(['Hộp Gold 10 gói × 20g', 'Hộp Gold 20 gói × 20g']),
      135000,
      5.5,
      110,
      '1 hộp',
      'active',
      0,
      'eagle',
      'N/A',
      'Freeze-Dried Reserve',
      'Cầu Đất (Lâm Đồng) & Đắk Lắk, Việt Nam',
      'Sản xuất mới nhất · HSD 24 tháng',
      '≤ 3.5%',
      'N/A',
      'Đạt chuẩn VSATTP, ISO 22000 & HACCP',
      'Hộp ngang ép kim Gold 10/20 gói stick màng nhôm × 20g · 84 kcal & ~80 mg Caffeine/gói',
      'instant_gold_chill',
      1
    );

    // 3. Full 27-Combination Green Coffee Matrix (3 species/morphology x 3 screens x 3 processes)
    const types = [
      { code: 'RO', nameEn: 'Robusta', nameVi: 'Robusta', origin: 'Đắk Lắk / Gia Lai / Đắk Nông', baseVnd: 115000, baseUsd: 4.6 },
      { code: 'AR', nameEn: 'Arabica', nameVi: 'Arabica', origin: 'Lâm Đồng (Cầu Đất / Đà Lạt) / Sơn La', baseVnd: 185000, baseUsd: 7.4 },
      { code: 'CU', nameEn: 'Culi / Peaberry', nameVi: 'Culi / Peaberry', origin: 'Tây Nguyên (Chọn lọc hạt tròn)', baseVnd: 145000, baseUsd: 5.8 },
    ];
    const screens = ['S14', 'S16', 'S18'];
    const processes = [
      { code: 'NAT', nameEn: 'Natural Process', nameVi: 'Chế biến khô (Natural)' },
      { code: 'HON', nameEn: 'Honey Process', nameVi: 'Chế biến Honey' },
      { code: 'CBU', nameEn: 'Washed Process (CBU)', nameVi: 'Chế biến ướt (CBU)' },
    ];

    for (const t of types) {
      for (const s of screens) {
        for (const p of processes) {
          const sku = `${t.code}-${s}-${p.code}`;
          const slug = `green-${t.code.toLowerCase()}-${s.toLowerCase()}-${p.code.toLowerCase()}`;
          // Only select primary S18/S16 lots are active reference listings; S14 and specialized lots are configurable on request
          const isPrimary = (s === 'S18' || (t.code === 'AR' && s === 'S16'));
          const status = isPrimary ? 'active' : 'configurable_on_request';
          const screenBonus = s === 'S18' ? 15000 : s === 'S16' ? 8000 : 0;
          const procBonus = p.code === 'CBU' ? 12000 : p.code === 'HON' ? 8000 : 0;
          const unitPriceVnd = t.baseVnd + screenBonus + procBonus;
          const unitPriceUsd = Number((unitPriceVnd / 25000).toFixed(2));

          insertProduct.run(
            slug,
            sku,
            'green_bean',
            t.nameEn,
            `Cà Phê Nhân Xanh ${t.nameVi} ${s} — ${p.nameVi}`,
            `Green Coffee ${t.nameEn} ${s} — ${p.nameEn}`,
            `Mã ${sku} · ${t.code === 'CU' ? 'Phân loại hình thái hạt đơn (Peaberry)' : 'Cà phê nhân xanh thương mại B2B'}`,
            `SKU ${sku} · ${t.code === 'CU' ? 'Bean morphology classification (Peaberry)' : 'B2B Commercial Green Coffee'}`,
            `Sản phẩm cà phê nhân xanh ${t.nameVi} kích thước sàng ${s}, phương pháp ${p.nameVi}. Mọi thông số độ ẩm, tỷ trọng, tỷ lệ lỗi và niên vụ chỉ được công bố chính thức khi có chứng thư kiểm định lô hàng xác thực.`,
            `${t.nameEn} green coffee beans graded to ${s} screen size using ${p.nameEn}. Moisture content, density, defect tolerance, and harvest year are published strictly upon verified lot lab certification.`,
            t.nameEn,
            `${t.nameEn} · ${s} · ${p.nameEn}`,
            `${t.nameEn} · ${s} · ${p.nameEn}`,
            1,
            'Nhân xanh chưa rang (Unroasted Green)',
            'Unroasted Green Beans',
            'Áp dụng thử nếm mẫu (Sample Cupping) theo từng lô cung ứng',
            'Sample cupping profile provided per verified export lot',
            JSON.stringify(['Commercial Roasting', 'Sample Roasting', 'Export Blending']),
            JSON.stringify([
              { label: 'Sample 1kg (Đánh giá mẫu)', priceVnd: unitPriceVnd * 2, priceUsd: Number((unitPriceUsd * 2).toFixed(2)) },
              { label: '30kg Bag (Báo giá theo kg)', priceVnd: unitPriceVnd, priceUsd: unitPriceUsd },
              { label: '60kg Jute / PP Bag', priceVnd: unitPriceVnd, priceUsd: unitPriceUsd },
              { label: '69kg Export Bag', priceVnd: unitPriceVnd, priceUsd: unitPriceUsd },
              { label: '1,000kg Big Bag (Container / Contract)', priceVnd: unitPriceVnd, priceUsd: unitPriceUsd },
            ]),
            JSON.stringify(['30kg', '60kg', '69kg', '1,000kg Big Bag']),
            unitPriceVnd,
            unitPriceUsd,
            isPrimary ? 2500 : 0,
            '30kg / Sample 1kg',
            status,
            1,
            '',
            s,
            p.code,
            t.origin,
            'Pending verified harvest lot / Chờ xác nhận niên vụ',
            'Pending verified COA / Chờ chứng thư độ ẩm',
            'Pending verified COA / Chờ đo tỷ trọng',
            'Pending verified COA / Chờ bảng kiểm lỗi',
            `Screen ${s} · ${p.code === 'CBU' ? 'CBU Washed Commercial Designation' : p.nameEn}`,
            'product_green_coffee_beans',
            sku === 'RO-S18-HON' || sku === 'AR-S16-CBU' ? 1 : 0
          );
        }
      }
    }
  }

  const originCount = (db.prepare('SELECT COUNT(*) as c FROM coffee_origins').get() as { c: number }).c;
  if (originCount === 0) {
    const insertOrigin = db.prepare(`
      INSERT INTO coffee_origins (
        slug, region_name_vi, region_name_en, localities_vi, localities_en,
        elevation, varieties, processing_methods, sourcing_status,
        characteristics_vi, characteristics_en, sourcing_note_vi, sourcing_note_en,
        map_x, map_y, latitude, longitude, image_key, photo_attribution, related_skus_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const o of VIETNAM_COFFEE_ORIGINS) {
      insertOrigin.run(
        o.slug,
        o.region_name_vi,
        o.region_name_en,
        o.localities_vi,
        o.localities_en,
        o.elevation,
        o.varieties,
        o.processing_methods,
        o.sourcing_status,
        o.characteristics_vi,
        o.characteristics_en,
        o.sourcing_note_vi,
        o.sourcing_note_en,
        o.map_x,
        o.map_y,
        o.latitude,
        o.longitude,
        o.image_key,
        o.photo_attribution,
        JSON.stringify(o.related_skus)
      );
    }
  }

  const persCount = (db.prepare('SELECT COUNT(*) as c FROM personalities').get() as { c: number }).c;
  if (persCount === 0) {
    const insertPers = db.prepare(`
      INSERT INTO personalities (
        slug, animal_en, animal_vi, traits_vi, traits_en, story_vi, story_en,
        product_association_vi, product_association_en, associated_product_slug,
        is_future_collection, image_key, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const p of DEEP_PERSONALITY_SEEDS) {
      insertPers.run(
        p.slug,
        p.animal_en,
        p.animal_vi,
        p.traits_vi,
        p.traits_en,
        p.story_vi,
        p.story_en,
        p.product_association_vi,
        p.product_association_en,
        p.associated_product_slug,
        p.is_future_collection,
        p.image_key,
        p.sort_order
      );
    }
  } else {
    const dragonSeed = DEEP_PERSONALITY_SEEDS.find((p) => p.slug === 'dragon');
    if (dragonSeed) {
      db.prepare(`
        INSERT OR IGNORE INTO personalities (
          slug, animal_en, animal_vi, traits_vi, traits_en, story_vi, story_en,
          product_association_vi, product_association_en, associated_product_slug,
          is_future_collection, image_key, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        dragonSeed.slug,
        dragonSeed.animal_en,
        dragonSeed.animal_vi,
        dragonSeed.traits_vi,
        dragonSeed.traits_en,
        dragonSeed.story_vi,
        dragonSeed.story_en,
        dragonSeed.product_association_vi,
        dragonSeed.product_association_en,
        dragonSeed.associated_product_slug,
        dragonSeed.is_future_collection,
        dragonSeed.image_key,
        dragonSeed.sort_order
      );
    }
  }

  // Ensure Wolf, Owl & Dragon personalities are linked to their dedicated roasted coffee lines
  const syncMascotProductLinks: Array<[string, string, string, string]> = [
    ['wolf', 'ROAR SÓI BỀN BỈ (RANG XAY 500G)', 'ROAR STEADFAST WOLF (GROUND 500G)', 'roar-soi-ben-bi'],
    ['owl', 'ROAR CÚ MÈO THANH TAO (POUR-OVER & COLD BREW)', 'ROAR SCHOLAR OWL (FILTER & COLD BREW)', 'roar-cu-meo-thanh-tao'],
    ['dragon', 'ROAR RỒNG THĂNG LONG (TUYỂN CHỌN 500G)', 'ROAR IMPERIAL DRAGON (HERITAGE 500G)', 'roar-rong-thang-long'],
  ];
  const updatePersLink = db.prepare(`
    UPDATE personalities
    SET product_association_vi = ?,
        product_association_en = ?,
        associated_product_slug = ?,
        is_future_collection = 0
    WHERE slug = ?
  `);
  for (const [slug, vi, en, prodSlug] of syncMascotProductLinks) {
    updatePersLink.run(vi, en, prodSlug, slug);
  }

  // One-time upgrade of all 8 mascot narratives to monumental multi-chapter chronicles
  const storiesUpgraded = db
    .prepare("SELECT value FROM site_settings WHERE key = 'mascot_stories_epic_v3'")
    .get() as { value: string } | undefined;
  if (!storiesUpgraded) {
    const updateProStory = db.prepare(`
      UPDATE personalities
      SET animal_en = ?,
          animal_vi = ?,
          traits_vi = ?,
          traits_en = ?,
          story_vi = ?,
          story_en = ?,
          product_association_vi = ?,
          product_association_en = ?,
          associated_product_slug = ?,
          is_future_collection = 0
      WHERE slug = ?
    `);
    for (const p of DEEP_PERSONALITY_SEEDS) {
      updateProStory.run(
        p.animal_en,
        p.animal_vi,
        p.traits_vi,
        p.traits_en,
        p.story_vi,
        p.story_en,
        p.product_association_vi,
        p.product_association_en,
        p.associated_product_slug,
        p.slug
      );
    }
    db.prepare("INSERT OR REPLACE INTO site_settings (key, value) VALUES ('mascot_stories_epic_v3', '1')").run();
  }

  const promoCount = (db.prepare('SELECT COUNT(*) as c FROM promotions').get() as { c: number }).c;
  if (promoCount === 0) {
    const insertPromo = db.prepare(`
      INSERT INTO promotions (
        code, title_vi, title_en, description_vi, description_en,
        promo_type, discount_type, discount_value, max_discount, min_order_value,
        eligible_category, start_date, end_date, usage_limit, used_count,
        per_customer_limit, combinable, member_only, min_tier, terms_vi, terms_en, active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertPromo.run(
      'ROARWELCOME10',
      'Ưu đãi Chào Thành Viên Mới — Giảm 10%',
      'New Member Welcome — 10% Off',
      'Giảm 10% (tối đa 100.000đ) cho đơn hàng cà phê rang xay hoặc hòa tan đầu tiên từ 300.000đ.',
      'Enjoy 10% off (up to 100,000 VND) on your first roasted or instant coffee order over 300,000 VND.',
      'welcome',
      'percent',
      10,
      100000,
      300000,
      'roasted',
      '2026-01-01',
      '2027-12-31',
      1000,
      12,
      1,
      0,
      0,
      '',
      'Áp dụng cho sản phẩm cà phê rang xay. Không áp dụng cộng dồn với mã giảm giá khác.',
      'Valid on roasted coffee collections. Cannot be combined with other promotional codes.',
      1
    );

    insertPromo.run(
      'ROARFREESHIP',
      'Miễn Phí Vận Chuyển Đơn Từ 500.000đ',
      'Complimentary Shipping Over 500,000 VND',
      'Hỗ trợ miễn phí giao hàng tiêu chuẩn toàn quốc (tối đa 35.000đ) cho mọi đơn hàng bán lẻ từ 500.000đ.',
      'Complimentary standard domestic shipping (up to 35,000 VND) on retail orders from 500,000 VND.',
      'free_shipping',
      'free_shipping',
      35000,
      35000,
      500000,
      'all',
      '2026-01-01',
      '2027-12-31',
      5000,
      24,
      5,
      1,
      0,
      '',
      'Áp dụng cho tất cả đơn hàng tiêu chuẩn tại Việt Nam.',
      'Valid for standard domestic deliveries across Vietnam.',
      1
    );

    insertPromo.run(
      'RESERVEGOLD15',
      'Đặc Quyền Hạng Thành Viên — Giảm 15% Signature Reserve',
      'Member Privilege — 15% Off Signature Reserve',
      'Ưu đãi dành riêng cho thành viên ROAR Silver trở lên khi đặt mua Signature Reserve hoặc hộp quà tặng.',
      'Exclusive to ROAR Silver tier and above on Signature Reserve tins and presentation boxes.',
      'member_only',
      'percent',
      15,
      200000,
      450000,
      'roasted',
      '2026-01-01',
      '2027-12-31',
      500,
      4,
      2,
      0,
      1,
      'ROAR Silver',
      'Yêu cầu đăng nhập tài khoản ROAR COFFEE Members từ hạng Silver trở lên.',
      'Requires signed-in ROAR COFFEE Member account at Silver tier or higher.',
      1
    );

    // Expired campaign — must never show in active storefront
    insertPromo.run(
      'ROARLAUNCH2025',
      'Chiến dịch ra mắt 2025 (Đã kết thúc)',
      '2025 Launch Campaign (Expired)',
      'Chương trình đã hết hạn.',
      'Expired campaign.',
      'seasonal',
      'percent',
      20,
      150000,
      300000,
      'all',
      '2025-01-01',
      '2025-12-31',
      100,
      100,
      1,
      0,
      0,
      '',
      'Đã hết hạn.',
      'Expired.',
      1
    );
  }

  db.prepare(`
    INSERT OR IGNORE INTO promotions (
      code, title_vi, title_en, description_vi, description_en,
      promo_type, discount_type, discount_value, max_discount, min_order_value,
      eligible_category, start_date, end_date, usage_limit, used_count,
      per_customer_limit, combinable, member_only, min_tier, terms_vi, terms_en, active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'ROARCOMBO12',
    'Ưu đãi Bộ Combo Chill & Rang Mới — Giảm 12%',
    'Roasting Combo Bundle — 12% Off',
    'Giảm 12% (tối đa 150.000đ) cho mọi Bộ Combo hoặc đơn hàng từ 400.000đ.',
    'Save 12% (up to 150,000 VND) on curated Coffee Combos or orders from 400,000 VND.',
    'combo',
    'percent',
    12,
    150000,
    400000,
    'all',
    '2026-01-01',
    '2027-12-31',
    5000,
    8,
    10,
    0,
    0,
    '',
    'Áp dụng cho toàn bộ Combo và đơn hàng bán lẻ từ 400.000đ trở lên.',
    'Valid across curated Combos and retail orders from 400,000 VND.',
    1
  );

  db.prepare(`
    INSERT OR IGNORE INTO promotions (
      code, title_vi, title_en, description_vi, description_en,
      promo_type, discount_type, discount_value, max_discount, min_order_value,
      eligible_category, start_date, end_date, usage_limit, used_count,
      per_customer_limit, combinable, member_only, min_tier, terms_vi, terms_en, active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'ROARCOMBO10',
    'Combo Tự Chọn 3+ Món — Giảm 10%',
    'Mix & Match 3+ Items — 10% Off',
    'Giảm 10% (tối đa 120.000đ) khi ghép Combo tự chọn từ 3 sản phẩm (đơn từ 250.000đ).',
    'Save 10% (up to 120,000 VND) when mixing 3+ items in your custom bundle (orders from 250,000 VND).',
    'combo',
    'percent',
    10,
    120000,
    250000,
    'all',
    '2026-01-01',
    '2027-12-31',
    10000,
    0,
    20,
    0,
    0,
    '',
    'Áp dụng cho Bộ tự chọn Combo Tiết Kiệm & đơn hàng từ 250.000đ.',
    'Valid for Mix & Match Combo Builder and orders from 250,000 VND.',
    1
  );

  db.prepare(`
    INSERT OR IGNORE INTO promotions (
      code, title_vi, title_en, description_vi, description_en,
      promo_type, discount_type, discount_value, max_discount, min_order_value,
      eligible_category, start_date, end_date, usage_limit, used_count,
      per_customer_limit, combinable, member_only, min_tier, terms_vi, terms_en, active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'ROARCOMBO15',
    'Combo Đại Tiệc 5+ Món — Giảm 15%',
    'Mix & Match 5+ Items — 15% Off',
    'Giảm 15% (tối đa 250.000đ) cho Combo tự chọn từ 5 sản phẩm (đơn từ 450.000đ).',
    'Save 15% (up to 250,000 VND) on custom 5+ item bundles (orders from 450,000 VND).',
    'combo',
    'percent',
    15,
    250000,
    450000,
    'all',
    '2026-01-01',
    '2027-12-31',
    10000,
    0,
    20,
    0,
    0,
    '',
    'Áp dụng cho Combo 5+ món & Thực đơn dinh dưỡng 7 ngày từ 450.000đ.',
    'Valid for 5+ item Mix & Match Combos & 7-Day Nutrition Bundles from 450,000 VND.',
    1
  );

  // Interactive Hub Vouchers (Live Roast Drop, Blind-Box Milestones, Vietnam Check-in Map)
  const interactivePromoSeeds: Array<[string, string, string, string, string, string, string, number, number, number, string, string]> = [
    [
      'ROARDROP10',
      'Live Roast Drop Mốc 10 Người — Giảm 10%',
      'Live Roast Drop Tier 1 — 10% Off',
      'Ưu đãi gom mẻ rang tươi đạt mốc 10 người tham gia (tối đa 120.000đ).',
      'Fresh micro-lot group drop tier 1 discount (up to 120,000 VND).',
      'flash',
      'percent',
      10,
      120000,
      150000,
      'Áp dụng cho sản phẩm mẻ rang tươi Live Roast Drop từ 150.000đ.',
      'Valid for Live Roast Drop orders from 150,000 VND.',
    ],
    [
      'ROARDROP18',
      'Live Roast Drop Mốc 25 Người — Giảm 18%',
      'Live Roast Drop Tier 2 — 18% Off',
      'Ưu đãi gom mẻ rang tươi đạt mốc 25 người tham gia (tối đa 220.000đ).',
      'Fresh micro-lot group drop tier 2 discount (up to 220,000 VND).',
      'flash',
      'percent',
      18,
      220000,
      180000,
      'Áp dụng cho sản phẩm mẻ rang tươi Live Roast Drop từ 180.000đ.',
      'Valid for Live Roast Drop orders from 180,000 VND.',
    ],
    [
      'ROARDROP25',
      'Live Roast Drop Mốc 50 Người — Giảm 25%',
      'Live Roast Drop Tier 3 — 25% Off',
      'Ưu đãi gom mẻ rang tươi đạt mốc tối đa 50 người (tối đa 300.000đ).',
      'Fresh micro-lot group drop max tier discount (up to 300,000 VND).',
      'flash',
      'percent',
      25,
      300000,
      200000,
      'Áp dụng cho sản phẩm mẻ rang tươi Live Roast Drop từ 200.000đ.',
      'Valid for Live Roast Drop orders from 200,000 VND.',
    ],
    [
      'ROARBLIND4',
      'Mốc 4/8 Linh Vật Blind-Box — Giảm 10%',
      '4/8 Mascot Blind-Box Milestone — 10% Off',
      'Phần thưởng sưu tập đủ 4/8 Linh Vật ROAR (giảm 10%, tối đa 100.000đ).',
      'Reward for collecting 4/8 ROAR Mascot cards (10% off up to 100,000 VND).',
      'voucher',
      'percent',
      10,
      100000,
      150000,
      'Áp dụng cho đơn hàng lẻ từ 150.000đ khi mở khóa mốc 4/8 Blind-Box.',
      'Valid on retail orders from 150,000 VND after reaching 4/8 Blind-Box milestone.',
    ],
    [
      'ROARFULL8',
      'Full Bộ 8 Linh Vật Blind-Box — Giảm 150.000đ',
      'Full 8/8 Mascot Blind-Box Set — 150,000 VND Off',
      'Phần thưởng hoàn thành trọn bộ 8 Linh Vật ROAR (giảm thẳng 150.000đ cho đơn từ 350.000đ).',
      'Grand reward for collecting all 8 ROAR Mascots (150,000 VND off orders from 350,000 VND).',
      'voucher',
      'fixed',
      150000,
      150000,
      350000,
      'Áp dụng cho đơn hàng từ 350.000đ sau khi hoàn thành bộ 8 Linh Vật.',
      'Valid on orders from 350,000 VND upon completing all 8 Mascots.',
    ],
    [
      'ROARMAP10',
      'Check-in Bản Đồ Việt Nam ROAR — Giảm 10%',
      'Vietnam Coffee Map Check-in — 10% Off',
      'Quà tặng Thổ Địa Cà Phê khi check-in tỉnh thành trên Bản Đồ ROAR (giảm 10%, tối đa 100.000đ).',
      'Check-in gift on the ROAR Vietnam Map (10% off up to 100,000 VND).',
      'voucher',
      'percent',
      10,
      100000,
      150000,
      'Áp dụng cho đơn hàng từ 150.000đ sau khi check-in trên Bản Đồ ROAR.',
      'Valid on orders from 150,000 VND after checking in on the ROAR Map.',
    ],
  ];

  const insertInteractivePromo = db.prepare(`
    INSERT OR IGNORE INTO promotions (
      code, title_vi, title_en, description_vi, description_en,
      promo_type, discount_type, discount_value, max_discount, min_order_value,
      eligible_category, start_date, end_date, usage_limit, used_count,
      per_customer_limit, combinable, member_only, min_tier, terms_vi, terms_en, active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'all', '2026-01-01', '2027-12-31', 10000, 0, 20, 0, 0, '', ?, ?, 1)
  `);

  for (const row of interactivePromoSeeds) {
    insertInteractivePromo.run(...row);
  }

  const journalCount = (db.prepare('SELECT COUNT(*) as c FROM journal_articles').get() as { c: number }).c;
  if (journalCount === 0) {
    const insertArticle = db.prepare(`
      INSERT INTO journal_articles (slug, category, tags_json, title_vi, title_en, excerpt_vi, excerpt_en, content_vi, content_en, author, read_minutes, image_key, published)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertArticle.run(
      'understanding-cbu-washed-process-in-vietnam',
      'Coffee processing',
      JSON.stringify(['CBU', 'Washed Process', 'Green Coffee']),
      'Hiểu đúng về CBU — Chuẩn Chế Biến Ướt trong Danh Mục Cà Phê Nhân Xanh ROAR COFFEE',
      'Understanding CBU — Washed Processing in the ROAR COFFEE Green Coffee Architecture',
      'CBU là ký hiệu thương mại chính thức của phương pháp chế biến ướt (Washed Process) tại ROAR COFFEE, giúp kiểm soát độ sạch vị và tính đồng nhất của hạt nhân xanh.',
      'CBU is ROAR COFFEE’s official commercial designation for Washed Process coffee, supporting clean flavor clarity and uniform green bean quality across Robusta, Arabica, and Culi.',
      'Trong thương mại cà phê nhân xanh hiện đại, phương pháp chế biến quyết định trực tiếp đến cấu trúc hương vị, độ sạch (clean cup) và sự ổn định khi rang. Tại ROAR COFFEE, toàn bộ dòng nhân xanh chế biến ướt được chuẩn hóa ký hiệu thương mại là CBU (Chế biến ướt / Washed Process), song hành cùng Natural (Chế biến khô) và Honey.\n\nQuy trình chế biến ướt tách vỏ quả tươi ngay sau thu hoạch chín đỏ, lên men kiểm soát để loại bỏ hoàn toàn lớp nhớt, sau đó rửa sạch và làm khô đến độ ẩm tiêu chuẩn. Nhờ vậy, nhân xanh CBU thường có màu sắc đồng đều, tỷ lệ tạp chất thấp và giúp thợ rang dễ dàng thể hiện bản sắc nguyên bản của vùng trồng.\n\nTại hệ thống sản phẩm B2B của ROAR COFFEE, CBU được cấu hình trên cả 3 dòng Robusta (RO), Arabica (AR) và Culi (CU) với các cỡ sàng S14, S16 và S18.',
      'In modern green coffee trading, post-harvest processing directly shapes cup clarity, roast behavior, and commercial consistency. Across the ROAR COFFEE catalog, CBU serves as the official commercial designation for Washed Process coffee alongside Natural and Honey.\n\nBy depulping ripe cherries promptly, controlling mucilage fermentation, washing cleanly, and drying to stable storage moisture, CBU lots deliver clean visual uniformity and predictable roasting curves.\n\nWithin the ROAR COFFEE B2B matrix, CBU is configurable across Robusta (RO), Arabica (AR), and Culi / Peaberry (CU) in screen sizes S14, S16, and S18.',
      'ROAR Coffee Editorial',
      5,
      'journal_cbu_washed',
      1
    );

    insertArticle.run(
      'culi-peaberry-morphology-explained',
      'Coffee varieties',
      JSON.stringify(['Culi', 'Peaberry', 'Robusta', 'Arabica']),
      'Culi (Peaberry) dưới góc nhìn khoa học: Phân loại hình thái hạt chứ không phải giống loài riêng',
      'Culi (Peaberry) Explained: Bean Morphology Classification, Not a Separate Botanical Species',
      'Làm rõ bản chất sinh học của hạt Culi — hiện tượng một nhân đơn phát triển trọn vẹn trong quả cà phê, tạo nên hình dáng tròn đặc trưng.',
      'Clarifying the botanical reality of Culi (Peaberry): a natural single-seed morphology inside the coffee cherry rather than a separate species.',
      'Nhiều người yêu cà phê thường nhầm lẫn Culi là một giống cà phê độc lập tương đương Robusta hay Arabica. Thực tế khoa học nông học cho thấy Culi (Peaberry) là một phân loại theo hình thái học của hạt.\n\nThông thường mỗi quả cà phê chín chứa hai hạt nhân ép mặt phẳng vào nhau. Trong khoảng 5–10% số quả tự nhiên, chỉ một noãn phát triển thành một hạt tròn đơn duy nhất chiếm trọn khoang quả — đó chính là hạt Culi.\n\nVì hình dáng tròn đặc trưng, hạt Culi cần sự lưu tâm riêng khi sàng lọc kích thước (S14, S16, S18) và khi truyền nhiệt trong trống rang để đảm bảo chín đều từ ngoài vào tâm.',
      'Culi — known internationally as Peaberry — is frequently misunderstood as a separate coffee species alongside Arabica or Robusta. Botanically, however, Culi is a bean morphology classification.\n\nWhereas a normal coffee cherry develops two flat-sided seeds facing one another, a small natural percentage of cherries develop a single round seed that fills the entire cavity. Because of its spherical density, Culi behaves differently during screen grading (S14, S16, S18) and heat transfer in the roasting drum.',
      'ROAR Coffee Editorial',
      4,
      'journal_culi_peaberry',
      1
    );

    insertArticle.run(
      'vietnamese-phin-and-espresso-precision',
      'Brewing techniques',
      JSON.stringify(['Vietnamese Phin', 'Espresso', 'Brewing']),
      'Nghệ thuật cân bằng tỷ lệ khi pha Phin truyền thống và Espresso hiện đại',
      'Dialing In Precision: Traditional Vietnamese Phin Meets Modern Espresso',
      'Hướng dẫn tham chiếu các thông số nhiệt độ 90–94°C, thời gian ủ nở 30 giây cho Phin và tỷ lệ 1:2 cho Espresso.',
      'Reference parameters for 90–94°C water temperature, 30-second phin bloom, and 1:2 espresso extraction ratios.',
      'Dù bạn yêu thích sự chậm rãi của chiếc Phin đồng truyền thống hay nhịp điệu chuẩn xác của máy Espresso hiện đại, mọi tách cà phê cân bằng đều bắt đầu từ tỷ lệ bột cà phê, lượng nước, cỡ xay và nhiệt độ.\n\nVới Phin truyền thống: tham chiếu 20g cà phê xay vừa-thô, châm 25–30ml nước nóng đầu tiên để ủ nở (bloom) trong 30 giây trước khi rót thêm 50–70ml nước, hoàn tất chiết xuất trong khoảng 4–5 phút.\n\nVới Espresso: tham chiếu 18g cà phê đầu vào để thu về 36g chiết xuất trong 25–30 giây ở nhiệt độ 90–94°C.',
      'Whether brewing with a traditional brass Vietnamese Phin or an Italian espresso machine, balanced extraction depends on dose, water volume, grind distribution, and temperature stability.\n\nFor Vietnamese Phin: begin with a 20g reference dose, wet evenly with 25–30ml water for a 30-second bloom, then add 50–70ml hot water for a 4–5 minute drawdown.\n\nFor Espresso: start from an 18g dose yielding 36g liquid beverage in 25–30 seconds at 90–94°C, then refine grind size by taste.',
      'ROAR Barista Lab',
      6,
      'journal_phin_espresso',
      1
    );
  }

  const settingsCount = (db.prepare('SELECT COUNT(*) as c FROM site_settings').get() as { c: number }).c;
  if (settingsCount === 0) {
    const setSetting = db.prepare('INSERT INTO site_settings (key, value) VALUES (?, ?)');
    setSetting.run('brand_name', 'ROAR COFFEE');
    setSetting.run('tagline_en', 'IGNITING COURAGE. DEFINING CHARACTER.');
    setSetting.run('tagline_vi', 'KHƠI BẢN LĨNH. ĐẬM CHẤT RIÊNG.');
    setSetting.run('primary_color', '#00552B');
    setSetting.run('secondary_color', '#003D25');
    setSetting.run('gold_color', '#C6A667');
    setSetting.run('header_logo_mode', 'horizontal');
    setSetting.run('footer_logo_mode', 'vertical');
    setSetting.run('contact_email', 'hello@roarcoffee.vn');
    setSetting.run('b2b_email', 'b2b@roarcoffee.vn');
    setSetting.run('contact_phone', '+84 (0) 28 0000 0000 (Placeholder)');
    setSetting.run('office_address_vi', 'TP. Hồ Chí Minh, Việt Nam (Địa chỉ chính thức cập nhật trước khi vận hành thương mại)');
    setSetting.run('office_address_en', 'Ho Chi Minh City, Vietnam (Official registered address to be confirmed prior to launch)');
  }

  // Seed 1 sample order + points ledger entry for demo member so Dashboard immediately demonstrates real relational data
  const orderCount = (db.prepare('SELECT COUNT(*) as c FROM orders').get() as { c: number }).c;
  if (orderCount === 0) {
    const member = db.prepare('SELECT id FROM users WHERE email = ?').get('member@roarcoffee.vn') as { id: number } | undefined;
    const product = db.prepare('SELECT id, sku, name_vi, name_en FROM products WHERE slug = ?').get('signature-reserve') as
      | { id: number; sku: string; name_vi: string; name_en: string }
      | undefined;
    if (member && product) {
      const info = db.prepare(`
        INSERT INTO orders (
          order_number, user_id, customer_name, customer_email, customer_phone, shipping_address,
          currency, subtotal, discount_amount, points_redeemed, points_discount, shipping_fee, total,
          voucher_code, payment_method, payment_status, order_status, tracking_code, points_awarded
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        'RC-20261101-1001',
        member.id,
        'Nguyễn Minh Khôi',
        'member@roarcoffee.vn',
        '0909 123 456',
        '12 Lê Lợi, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
        'VND',
        490000,
        0,
        0,
        0,
        0,
        490000,
        '',
        'bank_transfer',
        'confirmed_demo',
        'Completed',
        'VN-DEMO-1001',
        49
      );
      const orderId = Number(info.lastInsertRowid);
      db.prepare(`
        INSERT INTO order_items (order_id, product_id, sku, product_name_vi, product_name_en, variant_label, quantity, unit_price_vnd, line_total_vnd)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        orderId,
        product.id,
        product.sku,
        product.name_vi,
        product.name_en,
        '250g · Signature Tin (Whole Bean)',
        1,
        490000,
        490000
      );
      db.prepare(`
        INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en, expires_at)
        VALUES (?, ?, 'earn_available', ?, ?, ?, datetime('now', '+365 days'))
      `).run(
        member.id,
        orderId,
        49,
        'Điểm thưởng mẫu từ đơn hàng RC-20261101-1001 (Dữ liệu phát triển)',
        'Demo reward points from order RC-20261101-1001 (Development sample)'
      );
    }
  }

  // Wallet balance & Starbucks-style Rewards Wallet transactions
  const userCols = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
  if (!userCols.some((c) => c.name === 'wallet_balance_vnd')) {
    db.exec(`ALTER TABLE users ADD COLUMN wallet_balance_vnd INTEGER NOT NULL DEFAULT 0;`);
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS wallet_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      tx_type TEXT NOT NULL CHECK(tx_type IN ('topup', 'spend', 'refund')),
      amount_vnd INTEGER NOT NULL,
      bonus_vnd INTEGER NOT NULL DEFAULT 0,
      bonus_pct INTEGER NOT NULL DEFAULT 0,
      points_delta INTEGER NOT NULL DEFAULT 0,
      note TEXT DEFAULT '',
      reference_code TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS wallet_topup_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      amount_vnd INTEGER NOT NULL,
      bonus_pct INTEGER NOT NULL DEFAULT 0,
      bonus_vnd INTEGER NOT NULL DEFAULT 0,
      total_credit_vnd INTEGER NOT NULL,
      points_delta INTEGER NOT NULL DEFAULT 0,
      reference_code TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected')),
      admin_note TEXT DEFAULT '',
      reviewed_by INTEGER,
      reviewed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS daily_checkins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      checkin_date TEXT NOT NULL,
      streak_day INTEGER NOT NULL DEFAULT 1,
      points_awarded INTEGER NOT NULL DEFAULT 10,
      bonus_reward TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, checkin_date),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS gift_voucher_dispatches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      order_number TEXT NOT NULL,
      product_id INTEGER NOT NULL REFERENCES products(id),
      product_slug TEXT NOT NULL,
      voucher_code TEXT NOT NULL UNIQUE,
      purchase_mode TEXT NOT NULL CHECK(purchase_mode IN ('self', 'gift')),
      delivery_channel TEXT NOT NULL CHECK(delivery_channel IN ('zalo_sms', 'email')),
      sender_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      sender_name TEXT NOT NULL,
      sender_email TEXT NOT NULL DEFAULT '',
      sender_phone TEXT NOT NULL DEFAULT '',
      recipient_name TEXT NOT NULL,
      recipient_contact TEXT NOT NULL,
      gift_message TEXT DEFAULT '',
      face_value_vnd INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending_payment' CHECK(status IN ('pending_payment', 'active', 'redeemed', 'expired', 'cancelled')),
      redeemed_order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
      redeemed_at TEXT,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_gift_voucher_order ON gift_voucher_dispatches(order_id);
    CREATE INDEX IF NOT EXISTS idx_gift_voucher_sender ON gift_voucher_dispatches(sender_user_id);
    CREATE INDEX IF NOT EXISTS idx_gift_voucher_code ON gift_voucher_dispatches(voucher_code);

    CREATE TABLE IF NOT EXISTS webhook_reconcile_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider TEXT NOT NULL DEFAULT 'sepay',
      external_tx_id TEXT NOT NULL UNIQUE,
      raw_content TEXT NOT NULL DEFAULT '',
      matched_ref TEXT NOT NULL DEFAULT '',
      match_type TEXT NOT NULL DEFAULT 'unmatched',
      amount_vnd INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'unmatched',
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ops_alert_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL,
      channel TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'sent',
      detail TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_webhook_reconcile_created ON webhook_reconcile_logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_ops_alert_created ON ops_alert_logs(created_at);

    CREATE TABLE IF NOT EXISTS daily_quest_completions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      quest_date TEXT NOT NULL,
      quest_key TEXT NOT NULL,
      points_awarded INTEGER NOT NULL DEFAULT 10,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, quest_date, quest_key)
    );

    CREATE TABLE IF NOT EXISTS quest_passport_state (
      user_id INTEGER PRIMARY KEY,
      stamps INTEGER NOT NULL DEFAULT 0,
      cycle_count INTEGER NOT NULL DEFAULT 0,
      mid_claimed_cycle INTEGER NOT NULL DEFAULT 0,
      last_voucher_code TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS cafe_arena_rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      cafe_name TEXT NOT NULL DEFAULT 'ROAR COFFEE® Flagship',
      game_key TEXT NOT NULL,
      host_user_id INTEGER NOT NULL,
      host_name TEXT NOT NULL DEFAULT 'ROAR Host',
      prize_top1_vi TEXT NOT NULL DEFAULT '1 Ly Cà Phê / Gói Hạt ROAR Miễn Phí',
      prize_top2_vi TEXT NOT NULL DEFAULT 'Voucher Giảm 30% Tại Quầy',
      prize_top3_vi TEXT NOT NULL DEFAULT 'Voucher Giảm 15% + +50 Điểm ROAR',
      duration_minutes INTEGER NOT NULL DEFAULT 15,
      status TEXT NOT NULL DEFAULT 'active',
      starts_at TEXT NOT NULL DEFAULT (datetime('now')),
      ends_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS cafe_arena_scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_code TEXT NOT NULL,
      player_name TEXT NOT NULL,
      player_key TEXT NOT NULL,
      user_id INTEGER,
      score INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(room_code, player_key)
    );

    CREATE INDEX IF NOT EXISTS idx_daily_quest_user_date ON daily_quest_completions(user_id, quest_date);
    CREATE INDEX IF NOT EXISTS idx_cafe_arena_status ON cafe_arena_rooms(status, ends_at);
    CREATE INDEX IF NOT EXISTS idx_cafe_arena_scores_room ON cafe_arena_scores(room_code, score DESC);

    CREATE TABLE IF NOT EXISTS community_brew_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      author_avatar_url TEXT NOT NULL DEFAULT '',
      author_tier TEXT NOT NULL DEFAULT 'ROAR Member',
      city TEXT NOT NULL DEFAULT 'TP. Hồ Chí Minh',
      brew_method TEXT NOT NULL DEFAULT 'Phin',
      ratio TEXT NOT NULL DEFAULT '25g / 90ml',
      temp_c TEXT NOT NULL DEFAULT '93°C',
      brew_time TEXT NOT NULL DEFAULT '4:00',
      caption_vi TEXT NOT NULL,
      caption_en TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '/assets/journal/journal_sua_da_culture.jpg',
      product_slug TEXT NOT NULL DEFAULT '',
      product_name_vi TEXT NOT NULL DEFAULT '',
      product_name_en TEXT NOT NULL DEFAULT '',
      pairing_slug TEXT NOT NULL DEFAULT '',
      pairing_name_vi TEXT NOT NULL DEFAULT '',
      pairing_name_en TEXT NOT NULL DEFAULT '',
      hearts_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS community_brew_likes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL REFERENCES community_brew_posts(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(post_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS community_brew_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL REFERENCES community_brew_posts(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      author_avatar_url TEXT NOT NULL DEFAULT '',
      author_role TEXT NOT NULL DEFAULT 'customer',
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS community_qa_questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      author_avatar_url TEXT NOT NULL DEFAULT '',
      product_slug TEXT NOT NULL DEFAULT '',
      product_name_vi TEXT NOT NULL DEFAULT '',
      product_name_en TEXT NOT NULL DEFAULT '',
      topic TEXT NOT NULL DEFAULT 'brewing',
      question TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS community_qa_answers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_id INTEGER NOT NULL REFERENCES community_qa_questions(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      author_avatar_url TEXT NOT NULL DEFAULT '',
      is_roaster_official INTEGER NOT NULL DEFAULT 0,
      is_verified_buyer INTEGER NOT NULL DEFAULT 0,
      answer TEXT NOT NULL,
      helpful_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS community_qa_helpful (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      answer_id INTEGER NOT NULL REFERENCES community_qa_answers(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(answer_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS community_follows (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      follower_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      following_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(follower_id, following_id)
    );

    CREATE TABLE IF NOT EXISTS community_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title_vi TEXT NOT NULL,
      title_en TEXT NOT NULL,
      summary_vi TEXT NOT NULL,
      summary_en TEXT NOT NULL,
      event_type TEXT NOT NULL DEFAULT 'cupping',
      event_date TEXT NOT NULL,
      event_time TEXT NOT NULL,
      location_vi TEXT NOT NULL,
      location_en TEXT NOT NULL,
      host_name TEXT NOT NULL DEFAULT 'Nguyễn Hoàng Minh · ROAR Head Roaster',
      image_url TEXT NOT NULL DEFAULT '/assets/journal/journal_espresso_crema.jpg',
      capacity INTEGER NOT NULL DEFAULT 30,
      points_reward INTEGER NOT NULL DEFAULT 25,
      arena_link TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS community_event_rsvps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL REFERENCES community_events(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      attendee_name TEXT NOT NULL,
      ticket_code TEXT NOT NULL UNIQUE,
      note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'confirmed',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(event_id, user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_comm_posts_created ON community_brew_posts(created_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_comm_comments_post ON community_brew_comments(post_id, id ASC);
    CREATE INDEX IF NOT EXISTS idx_comm_qa_slug ON community_qa_questions(product_slug, id DESC);
    CREATE INDEX IF NOT EXISTS idx_comm_qa_ans_q ON community_qa_answers(question_id, is_roaster_official DESC, helpful_count DESC);
    CREATE INDEX IF NOT EXISTS idx_comm_follows_target ON community_follows(following_id);
    CREATE INDEX IF NOT EXISTS idx_comm_rsvps_event ON community_event_rsvps(event_id);
  `);

  // Ensure users table has avatar_url, bio, city columns (idempotent additive migration)
  const communityUserCols = (db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>).map((c) => c.name);
  if (!communityUserCols.includes('avatar_url')) {
    db.exec("ALTER TABLE users ADD COLUMN avatar_url TEXT NOT NULL DEFAULT ''");
  }
  if (!communityUserCols.includes('bio')) {
    db.exec("ALTER TABLE users ADD COLUMN bio TEXT NOT NULL DEFAULT ''");
  }
  if (!communityUserCols.includes('city')) {
    db.exec("ALTER TABLE users ADD COLUMN city TEXT NOT NULL DEFAULT ''");
  }

  // Idempotent seed for Community Brew Posts
  const commPostCount = (db.prepare('SELECT COUNT(*) as c FROM community_brew_posts').get() as { c: number }).c;
  if (commPostCount === 0) {
    const memberRow = db.prepare("SELECT id, full_name, tier FROM users WHERE role = 'customer' ORDER BY id ASC LIMIT 1").get() as any;
    const adminRow = db.prepare("SELECT id, full_name, tier FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1").get() as any;
    const seedPosts = [
      [
        memberRow?.id || null,
        memberRow?.full_name || 'Nguyễn Minh Khôi',
        memberRow?.tier || 'ROAR Silver',
        'TP. Hồ Chí Minh',
        'Phin',
        '25g / 90ml',
        '93°C',
        '4:30',
        'Sáng thứ Hai mở nắp phin nhôm ủ 40 giây, nước cốt Robusta Honey S18 sánh kẹo như socola đen, nhâm nhi cùng Điều rang muối vỏ lụa là chuẩn bài tỉnh táo cả sáng!',
        'Monday morning traditional phin bloom for 40s — syrupy dark-chocolate Robusta Honey S18 paired with Salted Skin-on Cashews.',
        '/assets/journal/journal_sua_da_culture.jpg',
        'robusta-honey-s18-250g',
        'Robusta Honey S18 Đắk Lắk',
        'Dak Lak Robusta Honey S18',
        'dieu-rang-muoi-vo-lua',
        'Điều rang muối vỏ lụa',
        'Salted Skin-on Cashews',
        68,
        '-2 hours',
      ],
      [
        null,
        'Thảo Nguyên',
        'ROAR Gold',
        'Đà Lạt',
        'Pour-Over V60',
        '15g / 240ml (1:16)',
        '92°C',
        '2:45',
        'Arabica Cầu Đất CBU rang sáng vừa, rót 3 nhịp tròn đều lên hương hoa cam và hậu ngọt mật ong rất sạch. Ăn kèm Hạt hỗn hợp 5 loại sấy mộc cực hợp vị.',
        'Cau Dat Arabica CBU medium-light roast poured in 3 pulses — crisp citrus blossom and wild honey finish, paired with Five-Nut & Seed Mix.',
        '/assets/journal/journal_degassing_bloom.jpg',
        'arabica-cau-dat-cbu-250g',
        'Arabica Cầu Đất CBU Washed',
        'Cau Dat Arabica CBU Washed',
        'hat-hon-hop-5-loai',
        'Hạt hỗn hợp 5 loại',
        'Five-Nut & Seed Mix',
        54,
        '-5 hours',
      ],
      [
        adminRow?.id || null,
        'Quốc Bảo · ROAR Barista',
        'ROAR Reserve',
        'Hà Nội',
        'Espresso',
        '18g in / 36g out',
        '93°C',
        '0:28',
        'Chiết xuất 9 bar lớp crema hổ phách dày mịn, kéo thành Flat White cực kỳ ngọt béo. Ai thích hậu béo hơn thử kết hợp cùng Mắc ca nứt vỏ size 23–26 nhé!',
        '9-bar extraction with tiger-striped crema — velvety Flat White with balanced cocoa sweetness, great alongside Cracked In-shell Macadamias.',
        '/assets/journal/journal_espresso_crema.jpg',
        'roar-signature-espresso-1kg',
        'ROAR Signature Espresso Blend',
        'ROAR Signature Espresso Blend',
        'mac-ca-nut-vo-size-23-26',
        'Mắc ca nứt vỏ size 23–26',
        'Cracked In-shell Macadamias, Size 23–26',
        49,
        '-1 day',
      ],
      [
        null,
        'Lan Phương',
        'ROAR Silver',
        'Đà Nẵng',
        'Espresso',
        '18g / 150ml sữa yến mạch',
        '62°C sữa',
        '0:27',
        'Tự tập đánh microfoam tại nhà vào cuối tuần, nền espresso Culi S18 giữ hương caramel rất rõ khi hòa sữa yến mạch và Điều nguyên vị tách vỏ.',
        'Weekend home microfoam practice — Culi S18 espresso base shines through oat milk with roasted caramel notes.',
        '/assets/journal/journal_latte_art_milk.jpg',
        'culi-s18-roasted-1kg',
        'Culi S18 Tuyển Chọn Cao Nguyên',
        'Highland Selected Culi S18',
        'dieu-nguyen-vi-tach-vo',
        'Điều nguyên vị tách vỏ',
        'Plain Cashew Kernels',
        41,
        '-2 days',
      ],
      [
        null,
        'Hoàng Nam',
        'ROAR Member',
        'Cần Thơ',
        'Cold Brew',
        '60g / 600ml (1:10)',
        'Ủ lạnh 5°C',
        '16 giờ',
        'Ủ lạnh qua đêm bằng Fine Robusta, sáng rót ra ly đá thêm lát cam vàng thơm nức văn phòng.',
        '16-hour cold steep with Fine Robusta over clear ice and an orange twist — bright office favorite.',
        '/assets/journal/journal_anaerobic_ferment.jpg',
        'fine-robusta-natural-1kg',
        'Fine Robusta Đắk Lắk Tuyển Chọn',
        'Dak Lak Fine Robusta Selection',
        '',
        '',
        '',
        37,
        '-3 days',
      ],
    ];
    const insertSeedPost = db.prepare(`
      INSERT INTO community_brew_posts (
        user_id, author_name, author_avatar_url, author_tier, city, brew_method, ratio, temp_c, brew_time,
        caption_vi, caption_en, image_url, product_slug, product_name_vi, product_name_en,
        pairing_slug, pairing_name_vi, pairing_name_en, hearts_count, created_at
      ) VALUES (?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))
    `);
    for (const p of seedPosts) {
      insertSeedPost.run(
        p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], p[8],
        p[9], p[10], p[11], p[12], p[13], p[14], p[15], p[16], p[17], p[18]
      );
    }
    const firstPost = db.prepare('SELECT id FROM community_brew_posts ORDER BY id ASC LIMIT 1').get() as { id: number } | undefined;
    if (firstPost) {
      db.prepare(`
        INSERT INTO community_brew_comments (post_id, user_id, author_name, author_role, content)
        VALUES (?, ?, ?, 'admin', ?)
      `).run(
        firstPost.id,
        adminRow?.id || null,
        'Nguyễn Hoàng Minh · ROAR Head Roaster',
        'Tỉ lệ 25g/90ml ở 93°C ủ 40 giây là điểm ngọt vàng cho Robusta Honey S18 luôn đó bạn! Cảm ơn bạn đã chia sẻ combo kèm Điều rang muối vỏ lụa cực chuẩn.'
      );
    }
  }

  // Idempotent seed for Ask a Roaster Q&A
  const qaCount = (db.prepare('SELECT COUNT(*) as c FROM community_qa_questions').get() as { c: number }).c;
  if (qaCount === 0) {
    const memberRow = db.prepare("SELECT id, full_name FROM users WHERE role = 'customer' ORDER BY id ASC LIMIT 1").get() as any;
    const adminRow = db.prepare("SELECT id, full_name FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1").get() as any;
    const q1 = db.prepare(`
      INSERT INTO community_qa_questions (user_id, author_name, product_slug, product_name_vi, product_name_en, topic, question)
      VALUES (?, ?, ?, ?, ?, 'brewing', ?)
    `).run(
      memberRow?.id || null,
      memberRow?.full_name || 'Nguyễn Minh Khôi',
      'robusta-honey-s18-250g',
      'Robusta Honey S18 Đắk Lắk',
      'Dak Lak Robusta Honey S18',
      'Pha phin truyền thống bằng Robusta Honey S18 nên dùng nước bao nhiêu độ và ủ bao lâu để hậu vị ngọt socola mà không bị gắt đắng?'
    );
    db.prepare(`
      INSERT INTO community_qa_answers (question_id, user_id, author_name, is_roaster_official, is_verified_buyer, answer, helpful_count)
      VALUES (?, ?, ?, 1, 0, ?, 19)
    `).run(
      Number(q1.lastInsertRowid),
      adminRow?.id || null,
      'Nguyễn Hoàng Minh · ROAR Head Roaster',
      'Chào bạn! Với Robusta Honey S18 rang Medium-Dark của ROAR, nhiệt độ lý tưởng là 92–94°C (để nước sôi nghỉ khoảng 45 giây). Bạn dùng 25g bột xay cỡ vừa cho phin, rót 30ml ủ nở (bloom) 40–45 giây cho khí CO₂ thoát đều, sau đó châm thêm 60ml nước. Thành phẩm sẽ sánh đậm, ngọt hậu socola đen và cực thơm khi pha sữa đá.'
    );

    const q2 = db.prepare(`
      INSERT INTO community_qa_questions (user_id, author_name, product_slug, product_name_vi, product_name_en, topic, question)
      VALUES (?, ?, ?, ?, ?, 'pairing', ?)
    `).run(
      null,
      'Lê Hoàng Anh',
      'dieu-rang-muoi-vo-lua',
      'Điều rang muối vỏ lụa',
      'Salted Skin-on Cashews',
      'Điều rang muối vỏ lụa ROAR giữ được độ giòn bao lâu sau khi mở túi zip, và kết hợp với dòng cà phê nào là ngon nhất?'
    );
    db.prepare(`
      INSERT INTO community_qa_answers (question_id, user_id, author_name, is_roaster_official, is_verified_buyer, answer, helpful_count)
      VALUES (?, ?, ?, 1, 0, ?, 14)
    `).run(
      Number(q2.lastInsertRowid),
      adminRow?.id || null,
      'ROAR Specialty Roastery Team',
      'Túi zip khóa khí của ROAR giúp hạt giữ độ giòn béo chuẩn vị 14–21 ngày sau khi mở nếu kéo kín miệng túi và để nơi khô mát. Vị mặn nhẹ của lớp vỏ lụa rang củi cực kỳ bắt cặp với Arabica Cầu Đất Pour-Over (tôn vị ngọt thanh) hoặc Robusta Honey S18 sữa đá (cân bằng vị béo).'
    );

    const q3 = db.prepare(`
      INSERT INTO community_qa_questions (user_id, author_name, product_slug, product_name_vi, product_name_en, topic, question)
      VALUES (?, ?, ?, ?, ?, 'storage', ?)
    `).run(
      null,
      'Trần Gia Huy',
      'arabica-cau-dat-cbu-250g',
      'Arabica Cầu Đất CBU Washed',
      'Cau Dat Arabica CBU Washed',
      'Cà phê hạt mới rang từ xưởng ROAR nên để nghỉ (degas) bao nhiêu ngày trước khi pha Espresso hoặc V60?'
    );
    db.prepare(`
      INSERT INTO community_qa_answers (question_id, user_id, author_name, is_roaster_official, is_verified_buyer, answer, helpful_count)
      VALUES (?, ?, ?, 1, 0, ?, 11)
    `).run(
      Number(q3.lastInsertRowid),
      adminRow?.id || null,
      'Nguyễn Hoàng Minh · ROAR Head Roaster',
      'Cho Pour-Over V60 hoặc Phin: thưởng thức ngon nhất từ ngày thứ 4 đến ngày thứ 35 sau ngày rang. Cho máy Espresso áp suất 9 bar: nên để hạt degas 7–10 ngày để lớp crema ổn định, không bị kênh dòng (channeling) và hương hoa quả bung mở trọn vẹn nhất.'
    );
  }

  // Idempotent seed for ROAR Community Events & Cupping Workshops
  const eventCount = (db.prepare('SELECT COUNT(*) as c FROM community_events').get() as { c: number }).c;
  if (eventCount === 0) {
    const insEvt = db.prepare(`
      INSERT INTO community_events (
        slug, title_vi, title_en, summary_vi, summary_en, event_type, event_date, event_time,
        location_vi, location_en, host_name, image_url, capacity, points_reward, arena_link
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insEvt.run(
      'roar-cupping-cau-dat-dak-lak',
      'Public Cupping: Đối Chiếu Arabica Cầu Đất & Fine Robusta Đắk Lắk',
      'Public Cupping: Cau Dat Arabica vs. Dak Lak Fine Robusta',
      'Trải nghiệm thử nếm mù chuẩn SCA 5 lô cà phê mùa vụ mới cùng Q-Grader Nguyễn Hoàng Minh. Tặng kèm túi thử 100g & +25 điểm ROAR khi check-in.',
      'Blind SCA cupping of 5 fresh-harvest lots led by Q-Grader Nguyen Hoang Minh. Includes 100g tasting pack & +25 ROAR pts on check-in.',
      'cupping',
      '2026-12-12',
      '09:00 – 11:30',
      'ROAR Flagship Lab · Quận 1, TP. Hồ Chí Minh',
      'ROAR Flagship Lab · District 1, Ho Chi Minh City',
      'Nguyễn Hoàng Minh · Q-Grader',
      '/assets/journal/journal_degassing_bloom.jpg',
      24,
      25,
      ''
    );
    insEvt.run(
      'workshop-phin-va-hat-dinh-duong',
      'Workshop Pha Phin Chuẩn Vị & Pairing Hạt, Trái Cây Sấy, Cacao',
      'Vietnamese Phin Mastery & Nuts / Cacao Pairing Workshop',
      'Học cách kiểm soát tỉ lệ chiết xuất phin nhôm, độ mịn xay và nghệ thuật kết hợp cà phê với Điều rang muối, Mắc ca nứt vỏ và Cacao nguyên chất.',
      'Master phin extraction ratios, grind sizing, and food pairing with Salted Cashews, In-shell Macadamias, and pure Cacao.',
      'workshop',
      '2026-12-19',
      '14:30 – 17:00',
      'ROAR Showroom · Quận 3, TP. Hồ Chí Minh',
      'ROAR Showroom · District 3, Ho Chi Minh City',
      'Quốc Bảo · Lead Barista',
      '/assets/journal/journal_sua_da_culture.jpg',
      20,
      25,
      ''
    );
    insEvt.run(
      'roar-cafe-arena-night',
      'Đêm Đấu Trường Quán ROAR Café Arena — Săn Ly Miễn Phí & Quà Hạt',
      'ROAR Café Arena Live Night — Win Free Drinks & Nut Packs',
      'Quét QR vào phòng đấu trực tiếp trên màn hình lớn TV tại quán! Top 3 bảng xếp hạng nhận ngay ly Signature & combo Hạt dinh dưỡng ROAR.',
      'Scan QR to battle live on our showroom TV leaderboard! Top 3 players take home Signature drinks & ROAR Nut combos.',
      'arena',
      '2026-12-20',
      '19:00 – 21:30',
      'ROAR Flagship & Online Live Arena',
      'ROAR Flagship & Online Live Arena',
      'ROAR Community Host',
      '/assets/journal/journal_espresso_crema.jpg',
      50,
      30,
      '/cafe-arena'
    );
    insEvt.run(
      'online-pour-over-cacao-clinic',
      'Livestream Barista Clinic: Chỉnh Lỗi Pha V60 & Công Thức Cacao Nóng Tại Nhà',
      'Online Barista Clinic: Dialing V60 & Artisanal Hot Cacao at Home',
      'Phiên hỏi đáp trực tuyến giải mã chiết xuất chua/đắng khi pha V60 tại nhà và hướng dẫn pha Cacao nguyên chất sánh mịn trong 3 phút.',
      'Live interactive session troubleshooting home V60 extractions plus a 3-minute velvety artisanal cacao recipe.',
      'online',
      '2026-12-26',
      '20:00 – 21:15',
      'Trực tuyến qua ROAR Community & Livestream',
      'Online via ROAR Community & Livestream',
      'Nguyễn Hoàng Minh & ROAR Baristas',
      '/assets/journal/journal_latte_art_milk.jpg',
      100,
      20,
      ''
    );
  }


  // Idempotent Gift Voucher products (50k, 100k, 500k, 1,000,000 VND)
  const giftVouchers = [
    {
      slug: 'gift-voucher-50k',
      sku: 'RC-GIFT-50K',
      barcode: generateEan13Barcode(9201),
      priceVnd: 50000,
      priceUsd: 2.0,
      nameVi: 'Thẻ Quà Tặng ROAR Gift Voucher 50.000₫',
      nameEn: 'ROAR Coffee Gift Voucher 50,000 VND',
      subVi: 'Phiếu quà tặng điện tử & thẻ cứng mệnh giá 50.000₫ — áp dụng toàn hệ thống ROAR COFFEE®',
      subEn: 'Digital & printed 50,000 VND gift voucher redeemable across all ROAR COFFEE® products',
      descVi:
        'Thẻ quà tặng ROAR COFFEE® mệnh giá 50.000₫ là lời chúc năng lượng tinh tế cho bạn bè, đồng nghiệp. Áp dụng mua mọi dòng cà phê rang xay, cà phê hạt rang theo kg, cà phê hòa tan và bộ quà tặng tại website ROAR COFFEE®.',
      descEn:
        'The 50,000 VND ROAR COFFEE® Gift Voucher is a thoughtful daily treat for friends and colleagues. Redeemable across roasted coffee, whole beans by kg, instant gold, and gift sets.',
      imageKey: '/assets/vouchers/gift-voucher-50k.jpg',
    },
    {
      slug: 'gift-voucher-100k',
      sku: 'RC-GIFT-100K',
      barcode: generateEan13Barcode(9202),
      priceVnd: 100000,
      priceUsd: 4.0,
      nameVi: 'Thẻ Quà Tặng ROAR Gift Voucher 100.000₫',
      nameEn: 'ROAR Coffee Gift Voucher 100,000 VND',
      subVi: 'Phiếu quà tặng mệnh giá 100.000₫ — tặng kèm thiệp chúc mừng sang trọng',
      subEn: '100,000 VND gift voucher with complimentary greeting card',
      descVi:
        'Thẻ quà tặng ROAR COFFEE® mệnh giá 100.000₫ phù hợp làm quà sinh nhật, tri ân khách hàng hoặc phần thưởng nội bộ. Có thể dùng trực tiếp khi thanh toán hoặc nạp quy đổi vào Ví Thành viên ROAR.',
      descEn:
        'Ideal for birthdays, client appreciation, or team rewards. Use directly at checkout or redeem into a ROAR Member Wallet.',
      imageKey: '/assets/vouchers/gift-voucher-100k.jpg',
    },
    {
      slug: 'gift-voucher-500k',
      sku: 'RC-GIFT-500K',
      barcode: generateEan13Barcode(9203),
      priceVnd: 500000,
      priceUsd: 20.0,
      nameVi: 'Thẻ Quà Tặng ROAR Gift Voucher 500.000₫',
      nameEn: 'ROAR Coffee Gift Voucher 500,000 VND',
      subVi: 'Thẻ quà tặng cao cấp mệnh giá 500.000₫ — thiết kế đen huyền ép kim vàng',
      subEn: 'Premium 500,000 VND obsidian-and-gold foil gift card',
      descVi:
        'Thẻ quà tặng ROAR COFFEE® mệnh giá 500.000₫ được thiết kế hộp phong bì đen huyền ép kim vàng champagne. Thích hợp tặng đối tác, cấp trên hoặc người yêu cà phê đặc sản Việt Nam.',
      descEn:
        'Presented in a signature matte obsidian & champagne-gold sleeve, the 500,000 VND Gift Voucher is crafted for partners, executives, and specialty coffee lovers.',
      imageKey: '/assets/vouchers/gift-voucher-500k.jpg',
    },
    {
      slug: 'gift-voucher-1m',
      sku: 'RC-GIFT-1M',
      barcode: generateEan13Barcode(9204),
      priceVnd: 1000000,
      priceUsd: 40.0,
      nameVi: 'Thẻ Quà Tặng ROAR Gift Voucher 1.000.000₫',
      nameEn: 'ROAR Coffee Gift Voucher 1,000,000 VND',
      subVi: 'Thẻ quà tặng VIP mệnh giá 1.000.000₫ — đặc quyền khách hàng Signature Reserve',
      subEn: 'VIP 1,000,000 VND gift voucher with Signature Reserve privileges',
      descVi:
        'Thẻ quà tặng VIP ROAR COFFEE® mệnh giá 1.000.000₫ dành cho quà tặng doanh nghiệp, lễ Tết và tri ân đối tác chiến lược. Hạn sử dụng 12 tháng, áp dụng toàn bộ danh mục bán lẻ, hạt rang theo kg và quà tặng cao cấp.',
      descEn:
        'Our flagship 1,000,000 VND VIP Gift Voucher tailored for corporate gifting, festive occasions, and strategic partners. Valid for 12 months across all retail, kg beans, and reserve collections.',
      imageKey: '/assets/vouchers/gift-voucher-1m.jpg',
    },
  ];

  const checkProd = db.prepare('SELECT id FROM products WHERE slug = ?');
  const insertGift = db.prepare(`
    INSERT INTO products (
      slug, sku, barcode, category, sub_category, name_vi, name_en, subtitle_vi, subtitle_en,
      description_vi, description_en, coffee_type, blend_summary_vi, blend_summary_en,
      roast_profile_vi, roast_profile_en, tasting_notes_vi, tasting_notes_en,
      brewing_methods_json, variants_json, price_vnd, price_usd, inventory, image_key,
      featured, status
    ) VALUES (?, ?, ?, 'gift_voucher', 'Gift Voucher', ?, ?, ?, ?, ?, ?, 'Gift Voucher', ?, ?, ?, ?, ?, ?, '[]', ?, ?, ?, 999, ?, 1, 'active')
  `);
  for (const g of giftVouchers) {
    if (!checkProd.get(g.slug)) {
      insertGift.run(
        g.slug,
        g.sku,
        g.barcode,
        g.nameVi,
        g.nameEn,
        g.subVi,
        g.subEn,
        g.descVi,
        g.descEn,
        `Mệnh giá ${g.priceVnd.toLocaleString('vi-VN')}₫ · Hạn dùng 12 tháng`,
        `Value ${g.priceVnd.toLocaleString('vi-VN')} VND · Valid 12 months`,
        'Thẻ cứng ép kim & Mã điện tử',
        'Foil Card & Digital Code',
        'Áp dụng toàn hệ thống ROAR COFFEE®',
        'Redeemable storewide at ROAR COFFEE®',
        JSON.stringify([
          { label: `E-Voucher (${g.priceVnd.toLocaleString('vi-VN')}₫)`, priceVnd: g.priceVnd, priceUsd: g.priceUsd },
          { label: `Thẻ cứng + Hộp quà (${g.priceVnd.toLocaleString('vi-VN')}₫)`, priceVnd: g.priceVnd, priceUsd: g.priceUsd },
        ]),
        g.priceVnd,
        g.priceUsd,
        g.imageKey
      );
    }
  }

  // Idempotent ROAR COFFEE® Branded Merchandise Gift Products (Ly, Phin, Bình giữ nhiệt, Nón, Dù, Túi Tote)
  const merchItems = [
    {
      slug: 'merch-ly-su-roar',
      sku: 'RC-MERCH-MUG-350',
      barcode: generateEan13Barcode(9401),
      priceVnd: 185000,
      priceUsd: 7.5,
      nameVi: 'Ly Sứ ROAR Heritage 350ml (Viền Vàng Kim)',
      nameEn: 'ROAR Heritage Matte Ceramic Mug 350ml',
      subVi: 'Gốm sứ men lì xanh rừng #003D25 viền mạ vàng champagne · Logo ROAR in nổi sang trọng',
      subEn: 'Matte forest-green ceramic mug with brushed gold rim & embossed ROAR crest',
      descVi:
        'Ly sứ cao cấp ROAR Heritage dung tích 350ml nung ở 1.280°C, lớp men lì xanh rừng đặc trưng viền mạ vàng champagne tinh tế. Giữ nhiệt tốt cho cà phê Phin, Espresso Americano hoặc Latte, đi kèm hộp giấy quà tặng cứng sang trọng.',
      descEn:
        'High-fired 350ml matte forest-green ceramic mug finished with a subtle champagne-gold rim and ROAR crest. Ideal for Vietnamese Phin, Americano, or Latte, delivered in a rigid gift box.',
      materialVi: 'Gốm sứ nung 1.280°C · Men lì cao cấp viền mạ vàng',
      materialEn: '1,280°C stoneware ceramic · Matte glaze & gold rim',
      specVi: 'Dung tích 350ml · Kèm hộp quà ROAR',
      specEn: '350ml capacity · Includes ROAR gift box',
      notesVi: 'Chịu nhiệt cao · Quà tặng văn phòng & người yêu cà phê',
      notesEn: 'Heat-retaining stoneware · Ideal desk & coffee gift',
      variants: [
        { label: 'Ly Sứ Đơn 350ml (Kèm hộp quà)', priceVnd: 185000, priceUsd: 7.5 },
        { label: 'Bộ 2 Ly Sứ Heritage + Hộp Quà Đôi', priceVnd: 349000, priceUsd: 14.0 },
      ],
      imageKey: 'merch_roar_mug',
    },
    {
      slug: 'merch-phin-ca-phe-roar',
      sku: 'RC-MERCH-PHIN-01',
      barcode: generateEan13Barcode(9402),
      priceVnd: 149000,
      priceUsd: 6.0,
      nameVi: 'Phin Cà Phê Nhôm Anodized Cao Cấp ROAR',
      nameEn: 'ROAR Anodized Aluminum Vietnamese Phin Filter',
      subVi: 'Nhôm Anodized xanh rừng kết hợp nắp & gài mạ vàng champagne · Lỗ chiết xuất chuẩn dòng chảy',
      subEn: 'Forest-green anodized aluminum phin with brushed gold lid & calibrated extraction holes',
      descVi:
        'Phin cà phê ROAR chế tác từ nhôm Anodized siêu bền chống oxy hóa, an toàn thực phẩm tuyệt đối, thiết kế mật độ lỗ chiết xuất chuẩn giúp từng giọt cà phê nhỏ đều, đậm hương và sạch cặn. Logo ROAR khắc laser tinh xảo.',
      descEn:
        'Precision-machined food-grade anodized aluminum Vietnamese Phin with calibrated perforation for clean, aromatic slow-drip extraction. Laser-engraved with the ROAR emblem.',
      materialVi: 'Nhôm Anodized cao cấp không gỉ · Khắc laser ROAR',
      materialEn: 'Food-grade anodized aluminum · Laser-engraved ROAR',
      specVi: 'Phin tiêu chuẩn pha 20–25g bột cà phê',
      specEn: 'Standard size for 20–25g ground coffee',
      notesVi: 'Nhỏ giọt đều 4–5 phút · Sạch cặn · Bền màu theo năm tháng',
      notesEn: 'Even 4–5 min drip · Clean cup · Scratch-resistant finish',
      variants: [
        { label: 'Phin Tiêu Chuẩn 25g (Xanh Rừng · Vàng)', priceVnd: 149000, priceUsd: 6.0 },
        { label: 'Bộ Phin + Ly Thủy Tinh Sọc + Hộp Quà', priceVnd: 219000, priceUsd: 8.8 },
      ],
      imageKey: 'merch_roar_phin',
    },
    {
      slug: 'merch-binh-giu-nhiet-roar',
      sku: 'RC-MERCH-TRM-500',
      barcode: generateEan13Barcode(9403),
      priceVnd: 349000,
      priceUsd: 14.0,
      nameVi: 'Bình Giữ Nhiệt ROAR Inox 304 Cao Cấp 500ml',
      nameEn: 'ROAR 304 Stainless Insulated Vacuum Bottle 500ml',
      subVi: 'Inox 304 hai lớp chân không · Giữ nóng 12h / lạnh 24h · Sơn tĩnh điện xanh rừng viền cổ vàng',
      subEn: 'Double-wall vacuum 304 stainless steel · 12h hot / 24h cold · Matte forest green & gold ring',
      descVi:
        'Bình giữ nhiệt ROAR dung tích 500ml làm từ thép không gỉ Inox 304 an toàn tuyệt đối, không bám mùi cà phê. Công nghệ cách nhiệt chân không 2 lớp giữ cà phê đá lạnh suốt 24 giờ và cà phê nóng đến 12 giờ, chống đọng sương ngoài thân bình.',
      descEn:
        '500ml double-wall vacuum insulated flask in taste-neutral 304 stainless steel. Keeps iced coffee cold for 24 hours and hot brews steaming for 12 hours with zero exterior condensation.',
      materialVi: 'Inox 304 chuẩn thực phẩm · Gioăng silicone chống tràn',
      materialEn: 'Food-grade 304 stainless steel · Leakproof silicone seal',
      specVi: 'Dung tích 500ml · Giữ nóng 12h · Giữ lạnh 24h',
      specEn: '500ml · 12h hot / 24h cold retention',
      notesVi: 'Không bám mùi cà phê · Vừa hộc đựng ly ô tô & balo',
      notesEn: 'Odor-free interior · Fits standard car cupholders',
      variants: [
        { label: 'Bình Giữ Nhiệt 500ml (Xanh Rừng · Viền Vàng)', priceVnd: 349000, priceUsd: 14.0 },
        { label: 'Bản Khắc Tên Cá Nhân + Hộp Quà Doanh Nghiệp', priceVnd: 389000, priceUsd: 15.6 },
      ],
      imageKey: 'merch_roar_thermos',
    },
    {
      slug: 'merch-non-luoi-trai-roar',
      sku: 'RC-MERCH-CAP-01',
      barcode: generateEan13Barcode(9404),
      priceVnd: 229000,
      priceUsd: 9.2,
      nameVi: 'Nón Lưỡi Trai ROAR COFFEE® Cotton Thêu Nổi',
      nameEn: 'ROAR COFFEE® Embroidered Cotton Twill Cap',
      subVi: 'Vải kaki cotton 100% thoáng khí · Logo ROAR thêu chỉ vàng kim 3D sắc nét · Khóa đồng điều chỉnh',
      subEn: '100% breathable cotton twill · 3D metallic gold embroidered ROAR crest · Brass strap buckle',
      descVi:
        'Nón lưỡi trai form chuẩn cổ điển ROAR COFFEE® may từ vải kaki cotton dày dặn, thấm hút mồ hôi tốt, giữ form cứng cáp. Nổi bật với biểu tượng ROAR thêu nổi 3D bằng chỉ vàng ánh kim và khóa gài đồng khắc chìm phía sau.',
      descEn:
        'Classic structured 6-panel cap crafted from heavyweight breathable cotton twill with 3D metallic-gold ROAR crest embroidery and an adjustable antique brass strap.',
      materialVi: 'Cotton Twill 100% cao cấp · Thêu nổi 3D chỉ vàng kim',
      materialEn: '100% heavyweight cotton twill · 3D gold embroidery',
      specVi: 'Freesize (54–60cm) · Khóa đồng tinh chỉnh linh hoạt',
      specEn: 'One size (54–60cm) · Adjustable brass buckle',
      notesVi: 'Phù hợp dã ngoại, đi cà phê cuối tuần & quà tặng đồng phục',
      notesEn: 'Ideal for daily wear, travel & coffee lover gifting',
      variants: [
        { label: 'Xanh Rừng Thêu Chỉ Vàng (Freesize)', priceVnd: 229000, priceUsd: 9.2 },
      ],
      imageKey: 'merch_roar_cap',
    },
    {
      slug: 'merch-du-gap-tu-dong-roar',
      sku: 'RC-MERCH-UMB-UV',
      barcode: generateEan13Barcode(9405),
      priceVnd: 289000,
      priceUsd: 11.5,
      nameVi: 'Dù Gập Tự Động 2 Chiều ROAR Chống Tia UV 50+',
      nameEn: 'ROAR Auto-Open/Close UV50+ Folding Umbrella',
      subVi: 'Tán dù xanh rừng phủ đen chống tia UV 99% · Khung sợi thủy tinh chống lật gió · Cán gỗ óc chó nút đồng',
      subEn: 'UPF 50+ windproof fiberglass frame · Forest-green canopy · Walnut handle with brass button',
      descVi:
        'Dù gập tự động 2 chiều ROAR thiết kế đóng mở 1 chạm mượt mà, vải Pongee 210T trượt nước siêu nhanh và phủ lớp chống tia cực tím UPF 50+. Tay cầm gỗ óc chó thật phối nút bấm mạ vàng sang trọng, vừa lịch lãm vừa bền bỉ trong mọi thời tiết.',
      descEn:
        'One-touch auto open/close folding umbrella with water-repellent UPF 50+ 210T Pongee canopy, 8 wind-resistant fiberglass ribs, and a sculpted walnut handle with brass push-button.',
      materialVi: 'Vải Pongee 210T chống UV50+ · Nan sợi thủy tinh · Cán gỗ óc chó',
      materialEn: '210T Pongee UPF50+ · Fiberglass ribs · Walnut handle',
      specVi: 'Đường kính mở 102cm · Gấp gọn 31cm · Kèm bao vải',
      specEn: '102cm canopy · 31cm folded · Includes matching sleeve',
      notesVi: 'Đóng mở tự động 1 nút bấm · Quà tặng khách hàng & doanh nghiệp',
      notesEn: 'One-hand auto button · Executive corporate gift favorite',
      variants: [
        { label: 'Xanh Rừng Cán Gỗ Óc Chó (Tự động 2 chiều)', priceVnd: 289000, priceUsd: 11.5 },
      ],
      imageKey: 'merch_roar_umbrella',
    },
    {
      slug: 'merch-tui-tote-canvas-roar',
      sku: 'RC-MERCH-TOTE-SET',
      barcode: generateEan13Barcode(9406),
      priceVnd: 259000,
      priceUsd: 10.4,
      nameVi: 'Túi Tote Canvas ROAR & Bộ Sổ Tay Thưởng Vị',
      nameEn: 'ROAR Heavyweight Canvas Tote & Tasting Notebook Set',
      subVi: 'Canvas mộc 12oz quai xanh rừng đinh tán đồng · Tùy chọn kèm sổ tay bìa cứng & bút kim loại',
      subEn: '12oz organic canvas tote with forest-green straps · Optional tasting notebook & brass pen',
      descVi:
        'Túi Tote ROAR may từ vải bố canvas mộc 12oz dày dặn, đựng vừa laptop 15 inch và 2 túi cà phê 500g, quai dệt xanh rừng gia cố đinh tán chắc chắn. Bản Combo tặng kèm Sổ Tay Thưởng Vị bìa cứng ép kim vàng và bút kim loại đồng.',
      descEn:
        'Heavyweight 12oz unbleached canvas tote with riveted forest-green webbing straps that comfortably fits a 15" laptop. Available solo or as a gift set with our gold-foiled coffee tasting notebook and brass pen.',
      materialVi: 'Vải bố Canvas 12oz dày dặn · In lụa xanh rừng & ánh kim',
      materialEn: '12oz heavyweight canvas · Forest-green & gold print',
      specVi: 'Kích thước 36×40×10cm · Chịu tải 10kg',
      specEn: '36×40×10cm · 10kg load capacity',
      notesVi: 'Thân thiện môi trường · Đựng vừa laptop 15" & hộp cà phê',
      notesEn: 'Eco-friendly daily carry · Fits 15" laptop & coffee bags',
      variants: [
        { label: 'Túi Tote Canvas 12oz (Bản lẻ)', priceVnd: 169000, priceUsd: 6.8 },
        { label: 'Combo Quà Tặng (Túi Tote + Sổ Tay + Bút Đồng)', priceVnd: 259000, priceUsd: 10.4 },
      ],
      imageKey: 'merch_roar_tote',
    },
  ];

  const insertMerch = db.prepare(`
    INSERT INTO products (
      slug, sku, barcode, category, sub_category, name_vi, name_en, subtitle_vi, subtitle_en,
      description_vi, description_en, coffee_type, blend_summary_vi, blend_summary_en,
      roast_profile_vi, roast_profile_en, tasting_notes_vi, tasting_notes_en,
      brewing_methods_json, variants_json, price_vnd, price_usd, inventory, image_key,
      featured, status
    ) VALUES (?, ?, ?, 'gift_voucher', 'Quà Tặng Merchandise', ?, ?, ?, ?, ?, ?, 'ROAR Merchandise', ?, ?, ?, ?, ?, ?, '[]', ?, ?, ?, 180, ?, 1, 'active')
  `);
  for (const m of merchItems) {
    if (!checkProd.get(m.slug)) {
      insertMerch.run(
        m.slug,
        m.sku,
        m.barcode,
        m.nameVi,
        m.nameEn,
        m.subVi,
        m.subEn,
        m.descVi,
        m.descEn,
        m.materialVi,
        m.materialEn,
        m.specVi,
        m.specEn,
        m.notesVi,
        m.notesEn,
        JSON.stringify(m.variants),
        m.priceVnd,
        m.priceUsd,
        m.imageKey
      );
    }
  }

  // Ensure journal_articles supports custom gallery figures, chart overrides, and CMS edit lock
  const journalCols = (db.prepare('PRAGMA table_info(journal_articles)').all() as Array<{ name: string }>).map(
    (c) => c.name
  );
  if (!journalCols.includes('gallery_json')) {
    db.exec("ALTER TABLE journal_articles ADD COLUMN gallery_json TEXT NOT NULL DEFAULT '[]'");
  }
  if (!journalCols.includes('chart_type')) {
    db.exec("ALTER TABLE journal_articles ADD COLUMN chart_type TEXT NOT NULL DEFAULT ''");
  }
  if (!journalCols.includes('cms_edited')) {
    db.exec('ALTER TABLE journal_articles ADD COLUMN cms_edited INTEGER NOT NULL DEFAULT 0');
  }
  if (!journalCols.includes('published')) {
    db.exec('ALTER TABLE journal_articles ADD COLUMN published INTEGER NOT NULL DEFAULT 1');
  }
  if (!journalCols.includes('series')) {
    db.exec("ALTER TABLE journal_articles ADD COLUMN series TEXT NOT NULL DEFAULT ''");
  }
  if (!journalCols.includes('workflow_status')) {
    db.exec("ALTER TABLE journal_articles ADD COLUMN workflow_status TEXT NOT NULL DEFAULT 'published'");
    db.exec("UPDATE journal_articles SET workflow_status = CASE WHEN published = 1 THEN 'published' ELSE 'draft' END");
  }
  if (!journalCols.includes('source_url')) {
    db.exec("ALTER TABLE journal_articles ADD COLUMN source_url TEXT NOT NULL DEFAULT ''");
  }
  if (!journalCols.includes('source_label')) {
    db.exec("ALTER TABLE journal_articles ADD COLUMN source_label TEXT NOT NULL DEFAULT ''");
  }
  if (!journalCols.includes('import_hash')) {
    db.exec("ALTER TABLE journal_articles ADD COLUMN import_hash TEXT NOT NULL DEFAULT ''");
  }
  if (!journalCols.includes('qc_note')) {
    db.exec("ALTER TABLE journal_articles ADD COLUMN qc_note TEXT NOT NULL DEFAULT ''");
  }
  if (!journalCols.includes('qc_checked_by')) {
    db.exec("ALTER TABLE journal_articles ADD COLUMN qc_checked_by TEXT NOT NULL DEFAULT ''");
  }
  if (!journalCols.includes('updated_at')) {
    db.exec("ALTER TABLE journal_articles ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''");
  }
  if (!journalCols.includes('stream')) {
    db.exec("ALTER TABLE journal_articles ADD COLUMN stream TEXT NOT NULL DEFAULT 'journal'");
    db.exec(`
      UPDATE journal_articles
      SET stream = CASE
        WHEN LOWER(TRIM(series)) IN ('market-news', 'market_news', 'market-bulletin', 'ban-tin-thi-truong') THEN 'market_news'
        WHEN LOWER(TRIM(series)) IN ('roar-journey', 'roar_journey') THEN 'roar_journey'
        ELSE 'journal'
      END
    `);
  }
  if (!journalCols.includes('bulletin_date')) {
    db.exec("ALTER TABLE journal_articles ADD COLUMN bulletin_date TEXT NOT NULL DEFAULT ''");
  }
  if (!journalCols.includes('ordinal')) {
    db.exec('ALTER TABLE journal_articles ADD COLUMN ordinal INTEGER NOT NULL DEFAULT 0');
  }
  if (!journalCols.includes('contract_month')) {
    db.exec('ALTER TABLE journal_articles ADD COLUMN contract_month INTEGER');
  }
  if (!journalCols.includes('contract_year')) {
    db.exec('ALTER TABLE journal_articles ADD COLUMN contract_year INTEGER');
  }
  if (!journalCols.includes('price_value')) {
    db.exec('ALTER TABLE journal_articles ADD COLUMN price_value REAL');
  }
  if (!journalCols.includes('price_currency')) {
    db.exec("ALTER TABLE journal_articles ADD COLUMN price_currency TEXT NOT NULL DEFAULT ''");
  }
  if (!journalCols.includes('price_unit')) {
    db.exec("ALTER TABLE journal_articles ADD COLUMN price_unit TEXT NOT NULL DEFAULT ''");
  }
  if (!journalCols.includes('revision_version')) {
    db.exec('ALTER TABLE journal_articles ADD COLUMN revision_version INTEGER NOT NULL DEFAULT 1');
  }
  if (!journalCols.includes('market_observations_json')) {
    db.exec("ALTER TABLE journal_articles ADD COLUMN market_observations_json TEXT NOT NULL DEFAULT '[]'");
  }
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_journal_stream_date_ordinal
    ON journal_articles (stream, bulletin_date, ordinal)
    WHERE bulletin_date <> '' AND ordinal > 0
  `);

  const dispatchCols = (db.prepare('PRAGMA table_info(farm_seasonal_dispatches)').all() as Array<{ name: string }>).map(
    (c) => c.name
  );
  if (dispatchCols.length > 0 && !dispatchCols.includes('published')) {
    db.exec('ALTER TABLE farm_seasonal_dispatches ADD COLUMN published INTEGER NOT NULL DEFAULT 1');
  }

  // Idempotent full 80-node Journal Curriculum (B001–B080) from Batch A, B, C1 & C2 seeds
  const extraJournalArticles = [
    ...JOURNAL_SEEDS_BATCH_A,
    ...JOURNAL_SEEDS_BATCH_B,
    ...JOURNAL_SEEDS_BATCH_C1,
    ...JOURNAL_SEEDS_BATCH_C2,
  ];

  const checkJournal = db.prepare(
    'SELECT id, content_vi, author, cms_edited, image_key, gallery_json, chart_type FROM journal_articles WHERE slug = ?'
  );
  const insertJournal = db.prepare(`
    INSERT INTO journal_articles (slug, category, tags_json, title_vi, title_en, excerpt_vi, excerpt_en, content_vi, content_en, author, read_minutes, image_key, gallery_json, chart_type, published)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);
  const updateJournal = db.prepare(`
    UPDATE journal_articles
    SET category = ?, tags_json = ?, title_vi = ?, title_en = ?, excerpt_vi = ?, excerpt_en = ?, content_vi = ?, content_en = ?, author = ?, read_minutes = ?, image_key = ?, gallery_json = ?, chart_type = ?, published = 1
    WHERE id = ?
  `);

  for (const a of extraJournalArticles) {
    const existing = checkJournal.get(a.slug) as
      | { id: number; content_vi?: string; author?: string; cms_edited?: number; image_key?: string; gallery_json?: string; chart_type?: string }
      | undefined;
    const galleryJson = JSON.stringify(a.gallery || []);
    const chartType = a.chartType || '';
    if (!existing) {
      insertJournal.run(
        a.slug,
        a.category,
        JSON.stringify(a.tags),
        a.titleVi,
        a.titleEn,
        a.excerptVi,
        a.excerptEn,
        a.contentVi,
        a.contentEn,
        a.author,
        a.readMinutes,
        a.imageKey,
        galleryJson,
        chartType
      );
    } else if (
      Number(existing.cms_edited || 0) !== 1 &&
      (!String(existing.content_vi || '').includes('](') ||
        String(existing.image_key || '').endsWith('.svg') ||
        String(existing.gallery_json || '').includes('.svg') ||
        (String(existing.author || '').startsWith('ROAR') &&
          (String(existing.content_vi || '') !== a.contentVi ||
            ((a.gallery?.length || 0) > 0 && (!existing.gallery_json || existing.gallery_json === '[]' || existing.gallery_json !== galleryJson)))))
    ) {
      // Sync expanded official ROAR seed articles cleanly while NEVER overwriting CMS-edited articles
      updateJournal.run(
        a.category,
        JSON.stringify(a.tags),
        a.titleVi,
        a.titleEn,
        a.excerptVi,
        a.excerptEn,
        a.contentVi,
        a.contentEn,
        a.author,
        a.readMinutes,
        a.imageKey,
        (a.gallery?.length || 0) > 0 ? galleryJson : existing.gallery_json || '[]',
        chartType || existing.chart_type || '',
        existing.id
      );
    }
  }

  // Idempotent seed for Brewing Handbook articles (25+ guides) — never overwrites cms_edited rows
  const checkHandbook = db.prepare('SELECT id, cms_edited FROM brewing_handbook_articles WHERE slug = ?');
  const insertHandbook = db.prepare(`
    INSERT INTO brewing_handbook_articles (
      slug, topic, topic_vi, topic_en, title_vi, title_en, excerpt_vi, excerpt_en,
      read_minutes, cover_image_key, spec_json, intro_vi_json, intro_en_json,
      steps_vi_json, steps_en_json, barista_tip_vi, barista_tip_en,
      primary_product_slug, secondary_product_slug, upsell_headline_vi, upsell_headline_en,
      upsell_reason_vi, upsell_reason_en, sort_order, cms_edited, published
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1)
  `);
  for (let idx = 0; idx < BREWING_HANDBOOK_ARTICLES.length; idx++) {
    const h = BREWING_HANDBOOK_ARTICLES[idx];
    const existing = checkHandbook.get(h.slug) as { id: number; cms_edited?: number } | undefined;
    if (!existing) {
      insertHandbook.run(
        h.slug,
        h.topic,
        h.topicVi,
        h.topicEn,
        h.titleVi,
        h.titleEn,
        h.excerptVi,
        h.excerptEn,
        h.readMinutes,
        h.coverImageKey,
        JSON.stringify(h.spec),
        JSON.stringify(h.introVi),
        JSON.stringify(h.introEn),
        JSON.stringify(h.stepsVi),
        JSON.stringify(h.stepsEn),
        h.baristaTipVi,
        h.baristaTipEn,
        h.primaryProductSlug,
        h.secondaryProductSlug,
        h.upsellHeadlineVi,
        h.upsellHeadlineEn,
        h.upsellReasonVi,
        h.upsellReasonEn,
        idx + 1
      );
    } else if (!existing.cms_edited) {
      db.prepare(`
        UPDATE brewing_handbook_articles
        SET cover_image_key = ?
        WHERE id = ? AND cover_image_key LIKE '/assets/roasted-%'
      `).run(h.coverImageKey, existing.id);
    }
  }
}

export function logAudit(
  actorUserId: number | null,
  actorEmail: string,
  action: string,
  entityType: string,
  entityId: string | number,
  details: unknown = {}
): void {
  db.prepare(`
    INSERT INTO audit_logs (actor_user_id, actor_email, action, entity_type, entity_id, details_json)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(actorUserId, actorEmail, action, entityType, String(entityId), JSON.stringify(details));
}

const VIETNAM_COFFEE_ORIGINS = [
  {
    slug: 'dak-lak',
    region_name_vi: 'Đắk Lắk',
    region_name_en: 'Đắk Lắk',
    localities_vi: 'Buôn Ma Thuột, Cư M’gar, Krông Pắc, Krông Năng, Ea H’leo, Buôn Hồ',
    localities_en: 'Buôn Ma Thuột, Cư M’gar, Krông Pắc, Krông Năng, Ea H’leo, Buôn Hồ',
    elevation: '450m – 800m',
    varieties: 'Robusta (Vối, TR4, TR9), Culi (Peaberry)',
    processing_methods: 'Natural, Honey, Washed (CBU)',
    sourcing_status: 'confirmed_sourcing',
    characteristics_vi:
      'Thủ phủ cà phê lớn nhất Việt Nam trên nền đất đỏ bazan màu mỡ (diện tích >210.000 ha), mùa thu hoạch rộ từ tháng 11 – tháng 1, cho hạt Robusta chắc nặng, hàm lượng caffeine cao và hậu vị sô-cô-la đậm.',
    characteristics_en:
      'Vietnam’s largest coffee capital across deep red basaltic plateaus (>210,000 ha), harvested Nov–Jan for dense Robusta and Culi beans with rich cocoa body.',
    sourcing_note_vi: 'Khu vực thu mua trọng tâm & đánh giá chất lượng trực tiếp cho Robusta House Blend và Culi/Robusta nhân xanh.',
    sourcing_note_en: 'Primary ROAR COFFEE sourcing evaluation zone for Robusta House Blend and commercial Robusta/Culi lots.',
    map_x: 268,
    map_y: 462,
    latitude: 12.6667,
    longitude: 108.05,
    image_key: 'origin_central_highlands',
    photo_attribution: 'Buôn Ma Thuột & Cư M’gar, Đắk Lắk — Vùng đất đỏ bazan Tây Nguyên',
    related_skus: ['RO-S18-NAT', 'RO-S18-HON', 'RO-S18-CBU', 'RC-RST-RHB'],
  },
  {
    slug: 'lam-dong',
    region_name_vi: 'Lâm Đồng',
    region_name_en: 'Lâm Đồng',
    localities_vi: 'Cầu Đất (Xuân Trường, Trạm Hành), Đà Lạt, Lạc Dương, Di Linh, Bảo Lộc, Lâm Hà',
    localities_en: 'Cầu Đất (Xuân Trường, Trạm Hành), Đà Lạt, Lạc Dương, Di Linh, Bảo Lộc, Lâm Hà',
    elevation: '900m – 1,650m',
    varieties: 'Arabica (Catimor, Bourbon, Typica, Catuai), Robusta',
    processing_methods: 'Washed (CBU), Honey, Natural',
    sourcing_status: 'confirmed_sourcing',
    characteristics_vi:
      'Cao nguyên Langbiang & Di Linh có khí hậu ôn hòa, sương mù buổi sớm quanh năm. Cầu Đất (>1.500m) nổi tiếng với Arabica thanh lịch, trong khi Di Linh – Bảo Lộc cung ứng nguồn Robusta độ cao lớn.',
    characteristics_en:
      'High-altitude temperate belt uniting Cầu Đất & Đà Lạt (>1,500m) specialty Arabica terraces with highland Robusta valleys across Di Linh and Bảo Lộc.',
    sourcing_note_vi: 'Vùng nguyên liệu trọng tâm cho Arabica Selection, Espresso Gold và các lô nhân xanh chế biến ướt CBU.',
    sourcing_note_en: 'Primary sourcing zone for Arabica Selection, Espresso Gold, and Washed (CBU) green lots.',
    map_x: 262,
    map_y: 512,
    latitude: 11.9404,
    longitude: 108.4583,
    image_key: 'hero_highland_harvest_banner',
    photo_attribution: 'Cầu Đất – Đà Lạt & Di Linh, Lâm Đồng — Vùng Arabica cao nguyên',
    related_skus: ['AR-S16-CBU', 'AR-S18-CBU', 'AR-S16-HON', 'RC-RST-ARS', 'RC-RST-ESG'],
  },
  {
    slug: 'gia-lai',
    region_name_vi: 'Gia Lai',
    region_name_en: 'Gia Lai',
    localities_vi: 'Pleiku, Ia Grai, Chư Prông, Đak Đoa, Chư Sê, Mang Yang',
    localities_en: 'Pleiku, Ia Grai, Chư Prông, Đak Đoa, Chư Sê, Mang Yang',
    elevation: '650m – 850m',
    varieties: 'Robusta, Culi (Peaberry), Arabica (Mang Yang)',
    processing_methods: 'Natural, Honey, Washed (CBU)',
    sourcing_status: 'general_geography',
    characteristics_vi:
      'Cao nguyên Pleiku rộng lớn đứng thứ ba cả nước về sản lượng cà phê, mùa khô nắng gió ổn định từ tháng 11 – tháng 3 rất lý tưởng để phơi giàn Natural và Honey sạch vị.',
    characteristics_en:
      'Expansive Pleiku basalt plateau ranking among Vietnam’s top three producing provinces, blessed with dry winter sunshine ideal for clean raised-bed drying.',
    sourcing_note_vi: 'Địa lý vùng cà phê Việt Nam — Nguồn tham khảo cho các lô Robusta & Culi phơi giàn (xác thực theo từng hợp đồng).',
    sourcing_note_en: 'Vietnamese coffee geography profile — Reference belt for raised-bed Natural & Honey Robusta/Culi lots.',
    map_x: 260,
    map_y: 415,
    latitude: 13.9833,
    longitude: 108.0,
    image_key: 'origin_central_highlands',
    photo_attribution: 'Pleiku & Ia Grai, Gia Lai — Cao nguyên Bắc Tây Nguyên',
    related_skus: ['RO-S16-NAT', 'RO-S18-HON', 'CU-S16-HON'],
  },
  {
    slug: 'dak-nong',
    region_name_vi: 'Đắk Nông',
    region_name_en: 'Đắk Nông',
    localities_vi: 'Gia Nghĩa, Đắk Mil, Đắk Song, Đắk R’lấp, Tuy Đức',
    localities_en: 'Gia Nghĩa, Đắk Mil, Đắk Song, Đắk R’lấp, Tuy Đức',
    elevation: '600m – 950m',
    varieties: 'Robusta, Culi (Peaberry)',
    processing_methods: 'Natural, Honey, Washed (CBU)',
    sourcing_status: 'general_geography',
    characteristics_vi:
      'Cao nguyên M’Nông chuyển tiếp nằm ở phía Tây Nam Tây Nguyên (đặc biệt cụm Đắk Mil – Đắk Song), chênh lệch nhiệt độ đêm mát giúp quả cà phê chín chậm và phát triển vị ngọt tự nhiên.',
    characteristics_en:
      'Southern Central Highlands M’Nông plateau (especially Đắk Mil and Đắk Song), where cooler highland nights slow cherry maturation and deepen sweetness.',
    sourcing_note_vi: 'Địa lý vùng cà phê Việt Nam — Vùng Robusta cao độ nổi bật cho sản phẩm rang đậm và Signature Reserve.',
    sourcing_note_en: 'Vietnamese coffee geography profile — Notable high-elevation Robusta belt.',
    map_x: 244,
    map_y: 492,
    latitude: 12.0033,
    longitude: 107.6876,
    image_key: 'hero_highland_harvest_banner',
    photo_attribution: 'Đắk Mil & Gia Nghĩa, Đắk Nông — Cao nguyên M’Nông',
    related_skus: ['RO-S18-NAT', 'CU-S18-NAT', 'RO-S16-HON'],
  },
  {
    slug: 'kon-tum',
    region_name_vi: 'Kon Tum',
    region_name_en: 'Kon Tum',
    localities_vi: 'Đắk Hà, Măng Đen (Kon Plông), Đắk Tô, Tu Mơ Rông, Ngọc Hồi',
    localities_en: 'Đắk Hà, Măng Đen (Kon Plông), Đắk Tô, Tu Mơ Rông, Ngọc Hồi',
    elevation: '600m – 1,250m',
    varieties: 'Robusta (Đắk Hà), Arabica Catimor (Măng Đen)',
    processing_methods: 'Washed (CBU), Honey, Natural',
    sourcing_status: 'general_geography',
    characteristics_vi:
      'Vùng cực Bắc Tây Nguyên hội tụ hai tiểu vùng đặc sắc: thung lũng bazan Đắk Hà nổi tiếng với chỉ dẫn địa lý Cà phê Đắk Hà (Robusta) và vùng khí hậu lạnh Măng Đen (>1.100m) trồng Arabica xứ lạnh.',
    characteristics_en:
      'Northernmost Central Highlands uniting the Đắk Hà GI Robusta valley with Măng Đen’s cool misty (>1,100m) mountain terraces suited to Arabica cultivation.',
    sourcing_note_vi: 'Địa lý vùng cà phê Việt Nam — Khu vực Bắc Tây Nguyên đa dạng cả Robusta Đắk Hà lẫn Arabica Măng Đen.',
    sourcing_note_en: 'Vietnamese coffee geography profile — Dual-species belt spanning Đắk Hà Robusta and Măng Đen Arabica.',
    map_x: 256,
    map_y: 386,
    latitude: 14.5425,
    longitude: 107.9219,
    image_key: 'origin_central_highlands',
    photo_attribution: 'Đắk Hà & Măng Đen, Kon Tum — Cực Bắc Tây Nguyên',
    related_skus: ['RO-S16-CBU', 'AR-S16-HON', 'RC-RST-ESP'],
  },
  {
    slug: 'son-la',
    region_name_vi: 'Sơn La',
    region_name_en: 'Sơn La',
    localities_vi: 'Mai Sơn, Chiềng Ban, Thuận Châu, Sốp Cộp, Yên Châu, Mường Chanh',
    localities_en: 'Mai Sơn, Chiềng Ban, Thuận Châu, Sốp Cộp, Yên Châu, Mường Chanh',
    elevation: '900m – 1,250m',
    varieties: 'Arabica Catimor, THA1',
    processing_methods: 'Washed (CBU), Honey',
    sourcing_status: 'general_geography',
    characteristics_vi:
      'Vùng trồng Arabica lớn nhất miền Bắc (~20.000 ha) trải dài trên các sườn núi đá vôi Mai Sơn – Thuận Châu, khí hậu mùa đông se lạnh tạo hương thơm hoa quả rõ nét khi chế biến ướt CBU.',
    characteristics_en:
      'Northern Vietnam’s largest Arabica hub (~20,000 ha) across Mai Sơn and Thuận Châu limestone ridges, where crisp winters sharpen floral acidity under CBU washing.',
    sourcing_note_vi: 'Địa lý vùng cà phê Việt Nam — Vùng Arabica trọng điểm khu vực Tây Bắc.',
    sourcing_note_en: 'Vietnamese coffee geography profile — Primary Northwest Vietnam Arabica region.',
    map_x: 138,
    map_y: 126,
    latitude: 21.3256,
    longitude: 103.9188,
    image_key: 'hero_highland_harvest_banner',
    photo_attribution: 'Chiềng Ban – Mai Sơn, Sơn La — Thủ phủ Arabica Tây Bắc',
    related_skus: ['AR-S14-CBU', 'AR-S16-CBU', 'AR-S18-CBU'],
  },
  {
    slug: 'dien-bien',
    region_name_vi: 'Điện Biên',
    region_name_en: 'Điện Biên',
    localities_vi: 'Mường Ảng, Tuần Giáo, Điện Biên Đông, Mường Nhé',
    localities_en: 'Mường Ảng, Tuần Giáo, Điện Biên Đông, Mường Nhé',
    elevation: '800m – 1,200m',
    varieties: 'Arabica Catimor',
    processing_methods: 'Washed (CBU), Natural',
    sourcing_status: 'general_geography',
    characteristics_vi:
      'Tâm điểm tại thung lũng Mường Ảng và Tuần Giáo — nơi cây Arabica được trồng lâu đời trên dãy núi cao Tây Bắc với biên độ nhiệt ngày – đêm lớn, thu hoạch muộn từ tháng 11 đến tháng 2.',
    characteristics_en:
      'Centered in Mường Ảng and Tuần Giáo mountain valleys, a historic Northwest Arabica enclave shaped by wide diurnal swings and late-season harvests.',
    sourcing_note_vi: 'Địa lý vùng cà phê Việt Nam — Tiểu vùng Arabica núi cao Tây Bắc (Mường Ảng).',
    sourcing_note_en: 'Vietnamese coffee geography profile — Northwest highland Arabica enclave (Mường Ảng).',
    map_x: 112,
    map_y: 102,
    latitude: 21.5244,
    longitude: 103.2189,
    image_key: 'origin_central_highlands',
    photo_attribution: 'Mường Ảng & Tuần Giáo, Điện Biên — Vùng núi cao Tây Bắc',
    related_skus: ['AR-S14-CBU', 'AR-S16-NAT'],
  },
  {
    slug: 'quang-tri',
    region_name_vi: 'Quảng Trị',
    region_name_en: 'Quảng Trị',
    localities_vi: 'Khe Sanh, Hướng Hóa, Hướng Phùng, Tân Hợp, Hướng Linh',
    localities_en: 'Khe Sanh, Hướng Hóa, Hướng Phùng, Tân Hợp, Hướng Linh',
    elevation: '500m – 800m',
    varieties: 'Arabica Catimor, Liberica (Cà phê Mít)',
    processing_methods: 'Washed (CBU), Honey, Natural',
    sourcing_status: 'general_geography',
    characteristics_vi:
      'Vùng cà phê Arabica nổi tiếng miền Trung tại cao nguyên Khe Sanh – Hướng Hóa (dãy Trường Sơn), kết hợp thổ nhưỡng đất đỏ trên sườn đồi và khí hậu chuyển tiếp giữa hai mùa gió Bắc – Nam.',
    characteristics_en:
      'Central Vietnam’s celebrated Khe Sanh – Hướng Hóa Arabica hills along the Trường Sơn range, bridging basalt foothill soils with distinct monsoon microclimates.',
    sourcing_note_vi: 'Địa lý vùng cà phê Việt Nam — Vùng Arabica Khe Sanh tiêu biểu miền Trung.',
    sourcing_note_en: 'Vietnamese coffee geography profile — Landmark Central Vietnam Khe Sanh Arabica region.',
    map_x: 204,
    map_y: 288,
    latitude: 16.6231,
    longitude: 106.7267,
    image_key: 'product_green_coffee_beans',
    photo_attribution: 'Khe Sanh – Hướng Hóa, Quảng Trị — Arabica dãy Trường Sơn',
    related_skus: ['AR-S16-CBU', 'AR-S16-HON'],
  },
  {
    slug: 'nghe-an',
    region_name_vi: 'Nghệ An (Phủ Quỳ)',
    region_name_en: 'Nghệ An (Phủ Quỳ)',
    localities_vi: 'Phủ Quỳ, Nghĩa Đàn, Quỳ Hợp, Thái Hòa, Tân Kỳ',
    localities_en: 'Phủ Quỳ, Nghĩa Đàn, Quỳ Hợp, Thái Hòa, Tân Kỳ',
    elevation: '150m – 450m',
    varieties: 'Arabica, Robusta',
    processing_methods: 'Washed (CBU), Natural',
    sourcing_status: 'general_geography',
    characteristics_vi:
      'Vùng đất đỏ bazan Phủ Quỳ mang dấu ấn lịch sử lâu đời bậc nhất của ngành cà phê Việt Nam từ đầu thế kỷ 20, thích nghi đa dạng với cả dòng Arabica lẫn Robusta vùng Bắc Trung Bộ.',
    characteristics_en:
      'Historic early-20th-century Phủ Quỳ red-basalt plateau in North Central Vietnam cultivating both Arabica and Robusta on rolling mid-elevation terrain.',
    sourcing_note_vi: 'Địa lý vùng cà phê Việt Nam — Vùng nguyên liệu lịch sử Bắc Trung Bộ (Phủ Quỳ).',
    sourcing_note_en: 'Vietnamese coffee geography profile — Historic Phủ Quỳ basalt coffee plateau.',
    map_x: 166,
    map_y: 206,
    latitude: 19.3219,
    longitude: 105.4242,
    image_key: 'product_roasting_drum_clean',
    photo_attribution: 'Phủ Quỳ – Nghĩa Đàn, Nghệ An — Vùng cà phê Bắc Trung Bộ',
    related_skus: ['AR-S14-CBU', 'RO-S14-NAT'],
  },
  {
    slug: 'dong-nai',
    region_name_vi: 'Đồng Nai & Đông Nam Bộ',
    region_name_en: 'Đồng Nai & Southeast',
    localities_vi: 'Long Khánh, Xuân Lộc, Cẩm Mỹ, Châu Đức (Bà Rịa – Vũng Tàu)',
    localities_en: 'Long Khánh, Xuân Lộc, Cẩm Mỹ, Châu Đức (Bà Rịa – Vũng Tàu)',
    elevation: '100m – 350m',
    varieties: 'Robusta, Liberica / Excelsa (Cà phê Mít)',
    processing_methods: 'Natural, Honey',
    sourcing_status: 'general_geography',
    characteristics_vi:
      'Vùng trồng cà phê chuyển tiếp phía Nam gần các cảng xuất khẩu TP.HCM – Cái Mép, thu hoạch sớm (từ cuối tháng 10) với nguồn Robusta vùng thấp và đặc sản Cà phê Mít (Excelsa/Liberica).',
    characteristics_en:
      'Southern lowland basalt belt near HCMC & Cái Mép export ports, yielding early-harvest Robusta and heritage Liberica/Excelsa (Cà phê Mít).',
    sourcing_note_vi: 'Địa lý vùng cà phê Việt Nam — Vùng cửa ngõ Đông Nam Bộ thuận lợi logistics cảng biển.',
    sourcing_note_en: 'Vietnamese coffee geography profile — Southeast export corridor near deep-water ports.',
    map_x: 244,
    map_y: 552,
    latitude: 10.9284,
    longitude: 107.2429,
    image_key: 'product_green_coffee_beans',
    photo_attribution: 'Long Khánh – Xuân Lộc, Đồng Nai & Đông Nam Bộ',
    related_skus: ['RO-S16-NAT', 'RO-S14-NAT'],
  },
];

function runIncrementalMigrations(): void {
  // 1. Ensure ROAR COFFEE ESPRESSO (RC-RST-ESP) and ROAR COFFEE ESPRESSO GOLD (RC-RST-ESG) are separate SKUs
  const combinedEsg = db.prepare("SELECT * FROM products WHERE slug = 'roar-espresso-gold'").get() as any;
  const separateEsp = db.prepare("SELECT * FROM products WHERE slug = 'roar-espresso'").get() as any;

  if (combinedEsg && String(combinedEsg.name_en || '').includes('ESPRESSO & ESPRESSO GOLD')) {
    db.prepare(`
      UPDATE products SET
        name_vi = ?,
        name_en = ?,
        subtitle_vi = ?,
        subtitle_en = ?,
        description_vi = ?,
        description_en = ?,
        coffee_type = ?,
        blend_summary_vi = ?,
        blend_summary_en = ?,
        roast_profile_vi = ?,
        roast_profile_en = ?,
        tasting_notes_vi = ?,
        tasting_notes_en = ?,
        variants_json = ?,
        packaging_options_json = ?,
        price_vnd = ?,
        price_usd = ?,
        mascot_slug = 'eagle',
        screen_size = 'S18 Selected',
        processing_method = 'CBU / Washed & Honey',
        origin_region = 'Lâm Đồng & Đắk Lắk',
        grading_spec = 'ROAR Espresso Gold Standard',
        image_key = 'hero_signature_reserve_banner'
      WHERE slug = 'roar-espresso-gold'
    `).run(
      'ROAR COFFEE ESPRESSO GOLD',
      'ROAR COFFEE ESPRESSO GOLD',
      'Cá tính Đại Bàng (Eagle) · Tầm nhìn, tham vọng, bứt phá',
      'Eagle Character · Vision, Ambition, Excellence',
      'Phiên bản Espresso Gold cao cấp gắn với hình tượng Đại Bàng — đại diện cho khát vọng bứt phá và tiêu chuẩn chiết xuất khắt khe tại các quầy pha chế chuyên nghiệp và chuỗi HORECA.',
      'Elevated Espresso Gold edition anchored by the Eagle character — celebrating international vision, elevated hospitality standards, and high-clarity espresso extraction.',
      'Premium Espresso Gold Blend',
      'Công thức Espresso Gold tuyển chọn (Tỷ lệ chi tiết bảo mật)',
      'Selected Espresso Gold formulation (Confidential proportions)',
      'Rang Espresso Gold tinh chỉnh',
      'Precision Espresso Gold Roast',
      'Chiết xuất dày mượt 18g → 36g ở 90–94°C · Cập nhật thử nếm theo từng lô phát hành',
      'Dense, velvety 18g → 36g extraction at 90–94°C · Cupping notes updated per verified lot',
      JSON.stringify([
        { label: '250g · Whole Bean (Gold)', priceVnd: 235000, priceUsd: 9.5 },
        { label: '500g · Whole Bean (Gold)', priceVnd: 440000, priceUsd: 17.8 },
        { label: '1kg · HORECA Gold Pack', priceVnd: 840000, priceUsd: 34.0 },
      ]),
      JSON.stringify(['250g', '500g', '1kg']),
      235000,
      9.5
    );
  }

  if (!separateEsp) {
    db.prepare(`
      INSERT INTO products (
        slug, sku, category, sub_category, name_vi, name_en, subtitle_vi, subtitle_en,
        description_vi, description_en, coffee_type, blend_summary_vi, blend_summary_en, blend_public,
        roast_profile_vi, roast_profile_en, tasting_notes_vi, tasting_notes_en,
        brewing_methods_json, variants_json, packaging_options_json,
        price_vnd, price_usd, inventory, moq, status, is_demo_data,
        mascot_slug, screen_size, processing_method, origin_region,
        harvest_year, moisture_content, density, defect_info, grading_spec, image_key, featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'roar-espresso',
      'RC-RST-ESP',
      'roasted',
      'Personality Line',
      'ROAR COFFEE ESPRESSO',
      'ROAR COFFEE ESPRESSO',
      'Cá tính Cáo (Fox) · Thông minh, linh hoạt, sáng tạo',
      'Fox Character · Intelligence, Agility, Creativity',
      'Dòng cà phê rang xay chuyên biệt cho máy pha Espresso hiện đại và pha phin tinh chỉnh, gắn với hình tượng Cáo — biểu trưng cho tư duy linh hoạt, sự chính xác và sáng tạo mỗi ngày.',
      'Dedicated roasted blend engineered for modern espresso bars and agile daily extraction, embodied by the Fox — representing sharp intellect, agility, and creative craft.',
      'Proprietary Espresso Blend',
      'Công thức phối trộn Espresso chuẩn cân bằng (Tỷ lệ chi tiết bảo mật)',
      'Balanced Espresso formulation (Confidential blend percentages)',
      0,
      'Rang Espresso vừa-đậm (Medium-Dark Espresso)',
      'Medium-Dark Espresso Roast',
      'Crema ổn định, cân bằng cho Espresso 18g → 36g · Ghi chú hương vị cập nhật theo lô xác thực',
      'Stable crema balanced for 18g → 36g extraction · Verified cupping notes per batch',
      JSON.stringify(['Espresso', 'Moka Pot', 'Cold Brew']),
      JSON.stringify([
        { label: '250g · Whole Bean', priceVnd: 195000, priceUsd: 7.9 },
        { label: '250g · Espresso Fine Ground', priceVnd: 195000, priceUsd: 7.9 },
        { label: '500g · Whole Bean', priceVnd: 380000, priceUsd: 15.5 },
        { label: '1kg · Barista Pack', priceVnd: 720000, priceUsd: 29.0 },
      ]),
      JSON.stringify(['250g', '500g', '1kg']),
      195000,
      7.9,
      88,
      '1 bag (Demo)',
      'active',
      1,
      'fox',
      'S16/S18',
      'Configurable',
      'Tây Nguyên (Đắk Lắk & Lâm Đồng)',
      'Pending verified lot',
      'N/A (Roasted)',
      'N/A (Roasted)',
      'Confidential',
      'ROAR Espresso Standard',
      'product_arabica_selection',
      1
    );
  }

  // Update Fox personality to link directly to separate roar-espresso SKU
  db.prepare(`
    UPDATE personalities
    SET product_association_vi = 'ROAR COFFEE ESPRESSO',
        product_association_en = 'ROAR COFFEE ESPRESSO',
        associated_product_slug = 'roar-espresso'
    WHERE slug = 'fox' AND associated_product_slug != 'roar-espresso'
  `).run();

  // 2. Backfill any missing Vietnamese coffee growing regions without overwriting CMS customizations
  const upsertOrigin = db.prepare(`
    INSERT OR IGNORE INTO coffee_origins (
      slug, region_name_vi, region_name_en, localities_vi, localities_en,
      elevation, varieties, processing_methods, sourcing_status,
      characteristics_vi, characteristics_en, sourcing_note_vi, sourcing_note_en,
      map_x, map_y, latitude, longitude, image_key, photo_attribution, related_skus_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const o of VIETNAM_COFFEE_ORIGINS) {
    upsertOrigin.run(
      o.slug,
      o.region_name_vi,
      o.region_name_en,
      o.localities_vi,
      o.localities_en,
      o.elevation,
      o.varieties,
      o.processing_methods,
      o.sourcing_status,
      o.characteristics_vi,
      o.characteristics_en,
      o.sourcing_note_vi,
      o.sourcing_note_en,
      o.map_x,
      o.map_y,
      o.latitude,
      o.longitude,
      o.image_key,
      o.photo_attribution,
      JSON.stringify(o.related_skus)
    );
  }

  // 3. Ensure products.gallery_images_json exists for multi-image WooCommerce galleries
  const cols = db.prepare('PRAGMA table_info(products)').all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === 'gallery_images_json')) {
    db.exec("ALTER TABLE products ADD COLUMN gallery_images_json TEXT NOT NULL DEFAULT '[]'");
  }

  // 4. Seed expanded promotions idempotently
  const extraPromos = [
    {
      code: 'ROARESPRESSO50',
      title_vi: 'Giảm 50.000đ Dòng Espresso & Espresso Gold',
      title_en: '50,000 VND Off Espresso & Espresso Gold',
      description_vi: 'Ưu đãi trực tiếp 50.000đ cho đơn hàng dòng ROAR Espresso hoặc Espresso Gold từ 350.000đ.',
      description_en: 'Instant 50,000 VND discount on ROAR Espresso or Espresso Gold orders from 350,000 VND.',
      promo_type: 'product_line',
      discount_type: 'fixed',
      discount_value: 50000,
      max_discount: 50000,
      min_order_value: 350000,
      eligible_category: 'roasted',
      start_date: '2026-01-01',
      end_date: '2027-12-31',
      usage_limit: 800,
      member_only: 0,
      min_tier: '',
      terms_vi: 'Áp dụng cho đơn hàng cà phê rang xay từ 350.000đ.',
      terms_en: 'Valid on roasted coffee orders from 350,000 VND.',
    },
    {
      code: 'HOATAN20',
      title_vi: 'Ưu Đãi Cà Phê Hòa Tan Silver & Gold — Giảm 20%',
      title_en: 'Instant Coffee Silver & Gold — 20% Off',
      description_vi: 'Giảm 20% (tối đa 80.000đ) khi trải nghiệm bộ sưu tập Cà phê Hòa tan tiện lợi ROAR COFFEE.',
      description_en: 'Enjoy 20% off (up to 80,000 VND) across Instant Silver & Gold collections.',
      promo_type: 'flash_offer',
      discount_type: 'percent',
      discount_value: 20,
      max_discount: 80000,
      min_order_value: 180000,
      eligible_category: 'instant',
      start_date: '2026-01-01',
      end_date: '2027-12-31',
      usage_limit: 600,
      member_only: 0,
      min_tier: '',
      terms_vi: 'Áp dụng cho dòng Cà phê Hòa tan Silver & Gold từ 180.000đ.',
      terms_en: 'Applicable to Instant Silver & Gold from 180,000 VND.',
    },
    {
      code: 'THANHVIEN15',
      title_vi: 'Đặc Quyền Thành Viên — Giảm 15% Mọi Dòng Rang Xay',
      title_en: 'Member Exclusive — 15% Off Roasted Coffee',
      description_vi: 'Ưu đãi dành cho toàn bộ tài khoản thành viên ROAR COFFEE đã đăng nhập với đơn từ 250.000đ.',
      description_en: 'Exclusive 15% savings for signed-in ROAR COFFEE Members on roasted orders over 250,000 VND.',
      promo_type: 'member_only',
      discount_type: 'percent',
      discount_value: 15,
      max_discount: 180000,
      min_order_value: 250000,
      eligible_category: 'roasted',
      start_date: '2026-01-01',
      end_date: '2027-12-31',
      usage_limit: 1200,
      member_only: 1,
      min_tier: 'ROAR Member',
      terms_vi: 'Yêu cầu đăng nhập tài khoản thành viên ROAR COFFEE.',
      terms_en: 'Requires signed-in ROAR COFFEE member account.',
    },
    {
      code: 'DOANHGIA12',
      title_vi: 'Quà Tặng Doanh Nghiệp & Đơn Lớn — Giảm 12%',
      title_en: 'Corporate Gifting & Bulk Retail — 12% Off',
      description_vi: 'Giảm 12% (tối đa 350.000đ) cho đơn hàng hộp quà tặng hoặc đơn bán lẻ giá trị cao từ 1.000.000đ.',
      description_en: 'Save 12% (up to 350,000 VND) on presentation gift sets and orders from 1,000,000 VND.',
      promo_type: 'gifting',
      discount_type: 'percent',
      discount_value: 12,
      max_discount: 350000,
      min_order_value: 1000000,
      eligible_category: 'all',
      start_date: '2026-01-01',
      end_date: '2027-12-31',
      usage_limit: 400,
      member_only: 0,
      min_tier: '',
      terms_vi: 'Áp dụng cho toàn bộ danh mục bán lẻ với giá trị đơn từ 1.000.000đ.',
      terms_en: 'Valid across all retail items on orders from 1,000,000 VND.',
    },
  ];

  const insertExtraPromo = db.prepare(`
    INSERT OR IGNORE INTO promotions (
      code, title_vi, title_en, description_vi, description_en,
      promo_type, discount_type, discount_value, max_discount, min_order_value,
      eligible_category, start_date, end_date, usage_limit, used_count,
      per_customer_limit, combinable, member_only, min_tier, terms_vi, terms_en, active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 3, 0, ?, ?, ?, ?, 1)
  `);
  for (const pr of extraPromos) {
    insertExtraPromo.run(
      pr.code,
      pr.title_vi,
      pr.title_en,
      pr.description_vi,
      pr.description_en,
      pr.promo_type,
      pr.discount_type,
      pr.discount_value,
      pr.max_discount,
      pr.min_order_value,
      pr.eligible_category,
      pr.start_date,
      pr.end_date,
      pr.usage_limit,
      pr.member_only,
      pr.min_tier,
      pr.terms_vi,
      pr.terms_en
    );
  }

  // 5. Seed demo orders & customer notifications for member@roarcoffee.vn if needed
  const memberUser = db.prepare("SELECT id, full_name, email, phone FROM users WHERE email = 'member@roarcoffee.vn'").get() as any;
  if (memberUser) {
    const orderCnt = (db.prepare('SELECT COUNT(*) as c FROM orders').get() as { c: number }).c;
    if (orderCnt <= 1) {
      const esp = db.prepare("SELECT id, sku, name_vi, name_en, price_vnd FROM products WHERE slug = 'roar-espresso'").get() as any;
      const esg = db.prepare("SELECT id, sku, name_vi, name_en, price_vnd FROM products WHERE slug = 'roar-espresso-gold'").get() as any;

      if (esp) {
        const pendingExists = db.prepare("SELECT id FROM orders WHERE order_number = 'RC-20261115-2048'").get();
        if (!pendingExists) {
          const r1 = db.prepare(`
            INSERT INTO orders (
              order_number, user_id, customer_name, customer_email, customer_phone, shipping_address,
              currency, subtotal, discount_amount, points_redeemed, points_discount, shipping_fee, total,
              voucher_code, payment_method, payment_status, order_status, tracking_code, notes
            ) VALUES (?, ?, ?, ?, ?, ?, 'VND', ?, 50000, 0, 0, 35000, ?, 'ROARESPRESSO50', 'vietqr', 'pending_verification', 'Pending', '', ?)
          `).run(
            'RC-20261115-2048',
            memberUser.id,
            memberUser.full_name,
            memberUser.email,
            memberUser.phone || '0909 123 456',
            '45 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh',
            390000,
            375000,
            'Giao giờ hành chính. [Customer QR/Wallet Ref: VQR-889124]'
          );
          db.prepare(`
            INSERT INTO order_items (order_id, product_id, sku, product_name_vi, product_name_en, variant_label, quantity, unit_price_vnd, line_total_vnd)
            VALUES (?, ?, ?, ?, ?, '250g · Whole Bean', 2, ?, ?)
          `).run(Number(r1.lastInsertRowid), esp.id, esp.sku, esp.name_vi, esp.name_en, esp.price_vnd, esp.price_vnd * 2);
        }
      }

      if (esg) {
        const shipExists = db.prepare("SELECT id FROM orders WHERE order_number = 'RC-20261114-1892'").get();
        if (!shipExists) {
          const r2 = db.prepare(`
            INSERT INTO orders (
              order_number, user_id, customer_name, customer_email, customer_phone, shipping_address,
              currency, subtotal, discount_amount, points_redeemed, points_discount, shipping_fee, total,
              voucher_code, payment_method, payment_status, order_status, tracking_code, notes
            ) VALUES (?, ?, ?, ?, ?, ?, 'VND', ?, 0, 0, 0, 0, ?, '', 'momo', 'paid', 'Shipping', 'GHN-ROAR-884210', 'Đã đóng gói chống sốc')
          `).run(
            'RC-20261114-1892',
            memberUser.id,
            memberUser.full_name,
            memberUser.email,
            memberUser.phone || '0909 123 456',
            '12 Lê Lợi, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
            440000,
            440000
          );
          db.prepare(`
            INSERT INTO order_items (order_id, product_id, sku, product_name_vi, product_name_en, variant_label, quantity, unit_price_vnd, line_total_vnd)
            VALUES (?, ?, ?, ?, ?, '500g · Whole Bean (Gold)', 1, 440000, 440000)
          `).run(Number(r2.lastInsertRowid), esg.id, esg.sku, esg.name_vi, esg.name_en);
        }
      }
    }

    const notifCnt = (db.prepare('SELECT COUNT(*) as c FROM user_notifications WHERE user_id = ?').get(memberUser.id) as { c: number }).c;
    if (notifCnt === 0) {
      const insertNotif = db.prepare(`
        INSERT INTO user_notifications (user_id, title_vi, title_en, message_vi, message_en, category, link_url, is_read)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      insertNotif.run(
        memberUser.id,
        'Đơn hàng RC-20261114-1892 đang được giao',
        'Order RC-20261114-1892 is out for delivery',
        'Đơn vị vận chuyển đã tiếp nhận kiện hàng mã vận đơn GHN-ROAR-884210. Vui lòng chú ý điện thoại khi nhận hàng.',
        'Carrier has picked up shipment GHN-ROAR-884210. Please keep your phone reachable.',
        'order',
        '/account',
        0
      );
      insertNotif.run(
        memberUser.id,
        'Ưu đãi thành viên mới: Giảm 15% toàn bộ dòng Rang Xay',
        'Member Perk: 15% Off All Roasted Coffee',
        'Sử dụng mã THANHVIEN15 khi thanh toán cho đơn hàng rang xay từ 250.000đ để nhận ưu đãi ngay.',
        'Apply code THANHVIEN15 at checkout on roasted coffee orders from 250,000 VND.',
        'promo',
        '/promotions',
        0
      );
      insertNotif.run(
        memberUser.id,
        'Đã cộng +49 điểm thưởng ROAR từ đơn RC-20261101-1001',
        '+49 ROAR Points Credited from Order RC-20261101-1001',
        'Điểm thưởng đã sẵn sàng quy đổi trực tiếp trong bước thanh toán đơn hàng tiếp theo.',
        'Your reward points are now available for redemption on your next checkout.',
        'loyalty',
        '/account',
        1
      );
    }
  }

  // 5b. Seed default CMS-managed combos idempotently
  const comboCount = (db.prepare('SELECT COUNT(*) as c FROM combos').get() as { c: number }).c;
  if (comboCount === 0) {
    const insertCombo = db.prepare(`
      INSERT INTO combos (slug, title_vi, title_en, desc_vi, desc_en, badge_text, discount_pct, promo_code, product_slugs_json, active, is_featured, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)
    `);
    insertCombo.run(
      'combo-morning',
      'Combo Sáng Bản Lĩnh',
      'Bold Morning Ritual Duo',
      'Rang xay Phin đậm đà + Hòa tan Gold tiện lợi cho cả ngày năng lượng.',
      'Traditional Phin roast paired with Gold Freeze-Dried Instant.',
      'ROARCOMBO12 · -12%',
      12,
      'ROARCOMBO12',
      JSON.stringify(['roar-phin-heritage', 'instant-gold-collection']),
      1
    );
    insertCombo.run(
      'combo-chill',
      'Combo Chill Cuối Tuần',
      'Weekend Slow Chill Set',
      'Espresso Gold pha máy chuẩn quán kết hợp Arabica Selection cân bằng.',
      'Artisan Espresso Gold paired with aromatic Arabica balance.',
      'ROARCOMBO12 · -12%',
      12,
      'ROARCOMBO12',
      JSON.stringify(['roar-espresso-gold', 'arabica-selection']),
      2
    );
    insertCombo.run(
      'combo-highland',
      'Combo Quà Cao Nguyên',
      'Highland Reserve Gift Set',
      'Bộ đôi Signature Reserve & Tiêu đen Cối xay Tây Nguyên biếu tặng chuẩn sang.',
      'Signature Highland Reserve & Black Pepper Grinder ready for gifting.',
      'ROARCOMBO12 · -12%',
      12,
      'ROARCOMBO12',
      JSON.stringify(['signature-reserve', 'tieu-den-hat-coi-xay-70g']),
      3
    );
  }

  // 5c. Upgrade user_notifications CHECK constraint to allow 'event' category on existing DBs
  const notifTbl = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='user_notifications'").get() as { sql: string } | undefined;
  if (notifTbl && !notifTbl.sql.includes("'event'")) {
    db.pragma('foreign_keys = OFF');
    const migrateNotifTx = db.transaction(() => {
      db.exec(`
        CREATE TABLE user_notifications_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          title_vi TEXT NOT NULL,
          title_en TEXT NOT NULL,
          message_vi TEXT NOT NULL,
          message_en TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT 'system' CHECK(category IN ('order', 'promo', 'loyalty', 'system', 'event')),
          link_url TEXT DEFAULT '/account',
          is_read INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        INSERT INTO user_notifications_new (id, user_id, title_vi, title_en, message_vi, message_en, category, link_url, is_read, created_at)
        SELECT id, user_id, title_vi, title_en, message_vi, message_en, category, link_url, is_read, created_at FROM user_notifications;
        DROP TABLE user_notifications;
        ALTER TABLE user_notifications_new RENAME TO user_notifications;
      `);
    });
    migrateNotifTx();
    db.pragma('foreign_keys = ON');
  }

  // 5d. Upgrade combos table with seasonal & gift metadata + seed seasonal combos idempotently
  const comboCols = db.prepare('PRAGMA table_info(combos)').all() as Array<{ name: string }>;
  if (!comboCols.some((c) => c.name === 'season_tag')) {
    db.exec("ALTER TABLE combos ADD COLUMN season_tag TEXT NOT NULL DEFAULT 'all'");
  }
  if (!comboCols.some((c) => c.name === 'starts_at')) {
    db.exec("ALTER TABLE combos ADD COLUMN starts_at TEXT NOT NULL DEFAULT ''");
  }
  if (!comboCols.some((c) => c.name === 'ends_at')) {
    db.exec("ALTER TABLE combos ADD COLUMN ends_at TEXT NOT NULL DEFAULT ''");
  }
  if (!comboCols.some((c) => c.name === 'gift_note_vi')) {
    db.exec("ALTER TABLE combos ADD COLUMN gift_note_vi TEXT NOT NULL DEFAULT ''");
  }
  if (!comboCols.some((c) => c.name === 'gift_note_en')) {
    db.exec("ALTER TABLE combos ADD COLUMN gift_note_en TEXT NOT NULL DEFAULT ''");
  }
  if (!comboCols.some((c) => c.name === 'banner_image_key')) {
    db.exec("ALTER TABLE combos ADD COLUMN banner_image_key TEXT NOT NULL DEFAULT ''");
  }

  const seasonalCombosSeed = [
    {
      slug: 'combo-harvest-autumn',
      title_vi: 'Combo Mùa Thu Hoạch Tây Nguyên',
      title_en: 'Highland Harvest Season Trio',
      desc_vi: 'Bộ 3 hạt rang mùa vụ mới: Robusta S18 Đậm, Arabica Cầu Đất và Phin Truyền Thống — ưu đãi mùa thu hoạch -15%.',
      desc_en: 'Fresh harvest trio: Robusta S18, Cau Dat Arabica & Traditional Phin — seasonal 15% off.',
      badge_text: 'MÙA THU HOẠCH · -15%',
      discount_pct: 15,
      promo_code: 'ROARSEASON15',
      product_slugs_json: JSON.stringify(['roar-phin-heritage', 'arabica-selection', 'roar-dam-bold']),
      season_tag: 'autumn_harvest',
      starts_at: '2026-09-01',
      ends_at: '2026-12-31',
      gift_note_vi: 'Tặng kèm 01 Phin nhôm nguyên khối ROAR & Thiệp vụ mùa',
      gift_note_en: 'Includes 1 complimentary ROAR aluminum Phin & harvest card',
      sort_order: 4,
    },
    {
      slug: 'combo-summer-coldbrew',
      title_vi: 'Combo Mùa Hè Cold Brew Sảng Khoái',
      title_en: 'Summer Cold Brew Refresh Pack',
      desc_vi: 'Arabica hương trái cây kết hợp Hòa Tan Gold & Cà phê Phin — pha lạnh ủ 16 giờ cực mượt cho ngày nắng nóng.',
      desc_en: 'Fruity Arabica paired with Freeze-Dried Gold & Phin blend for crisp 16-hour cold brews.',
      badge_text: 'MÙA HÈ CHILL · -18%',
      discount_pct: 18,
      promo_code: 'ROARSUMMER18',
      product_slugs_json: JSON.stringify(['arabica-selection', 'instant-gold-collection']),
      season_tag: 'summer_coldbrew',
      starts_at: '2026-04-01',
      ends_at: '2026-12-31',
      gift_note_vi: 'Tặng kèm công thức 5 món Cold Brew Cam Sả & Bạc Xỉu Lạnh',
      gift_note_en: 'Includes 5 signature Cold Brew & Iced Latte recipe cards',
      sort_order: 5,
    },
    {
      slug: 'combo-festive-tet',
      title_vi: 'Combo Quà Biếu Lễ Hội & Tết Thượng Hạng',
      title_en: 'Festive & Tet Reserve Gift Hamper',
      desc_vi: 'Hộp quà biếu sang trọng gồm Signature Reserve, Espresso Gold và Tiêu Sọ Cối Xay Tây Nguyên — giảm ngay 20%.',
      desc_en: 'Luxury gifting set with Signature Reserve, Espresso Gold & Highland White Pepper Grinder — 20% off.',
      badge_text: 'LỄ HỘI & TẾT · -20%',
      discount_pct: 20,
      promo_code: 'ROARFESTIVE20',
      product_slugs_json: JSON.stringify(['signature-reserve', 'roar-espresso-gold', 'tieu-so-hat-coi-xay-70g']),
      season_tag: 'winter_festive',
      starts_at: '2026-11-01',
      ends_at: '2027-02-28',
      gift_note_vi: 'Kèm hộp quà ép kim vàng đồng & túi xách sang trọng miễn phí',
      gift_note_en: 'Includes gold-foil gift box & complimentary luxury carrier bag',
      sort_order: 6,
    },
    {
      slug: 'combo-office-energize',
      title_vi: 'Combo Văn Phòng Tỉnh Táo',
      title_en: 'Office Energy & Focus Pack',
      desc_vi: 'Cà Phê Muối béo mặn tinh tế kết hợp Hòa Tan Silver & 3in1 tiện lợi cho team công sở.',
      desc_en: 'Salted Coffee paired with Silver Instant & 3in1 sachets for effortless office energy.',
      badge_text: 'VĂN PHÒNG · -14%',
      discount_pct: 14,
      promo_code: 'ROAROFFICE14',
      product_slugs_json: JSON.stringify(['ca-phe-muoi-hop-10-goi', 'instant-silver-collection', 'ca-phe-hoa-tan-3in1-hop-10-goi']),
      season_tag: 'all',
      starts_at: '',
      ends_at: '',
      gift_note_vi: 'Tặng kèm 02 gói Cà Phê Muối thử vị cho đồng nghiệp',
      gift_note_en: 'Includes 2 bonus Salted Coffee sachets for teammates',
      sort_order: 7,
    },
    {
      slug: 'combo-barista-home',
      title_vi: 'Combo Barista Tại Gia — Bộ 3 Hạt Nguyên Bản',
      title_en: 'Home Barista 3-Bean Craft Set',
      desc_vi: 'Trọn bộ 3 túi hạt rang mộc Robusta · Arabica · Culi 200g để tự tay phối vị và xay mới mỗi sáng.',
      desc_en: 'Complete 200g whole-bean trio of Robusta, Arabica & Culi for custom home blending and grinding.',
      badge_text: 'BARISTA HOME · -16%',
      discount_pct: 16,
      promo_code: 'ROARBARISTA16',
      product_slugs_json: JSON.stringify(['ca-phe-hat-robusta-200g', 'ca-phe-hat-arabica-200g', 'ca-phe-hat-culi-200g']),
      season_tag: 'autumn_harvest',
      starts_at: '2026-09-01',
      ends_at: '2027-03-31',
      gift_note_vi: 'Tặng kèm thẻ tỷ lệ phối trộn Robusta · Arabica · Culi chuẩn ROAR',
      gift_note_en: 'Includes ROAR 3-bean ratio blending guide card',
      sort_order: 8,
    },
    {
      slug: 'combo-phin-heritage-family',
      title_vi: 'Combo Phin Truyền Thống Gia Đình',
      title_en: 'Vietnamese Phin Heritage Family Pack',
      desc_vi: 'Cà phê Rang Xay Đậm 500g, Hài Hòa 500g và Robusta House Blend đậm vị cho gia đình yêu Phin Việt.',
      desc_en: 'Bold 500g, Balanced 500g & Robusta House Blend crafted for traditional family Phin mornings.',
      badge_text: 'GIA ĐÌNH VIỆT · -15%',
      discount_pct: 15,
      promo_code: 'ROARPHIN15',
      product_slugs_json: JSON.stringify(['ca-phe-rang-xay-dam-500g', 'ca-phe-rang-xay-hai-hoa-500g', 'robusta-house-blend']),
      season_tag: 'winter_festive',
      starts_at: '2026-10-01',
      ends_at: '2027-03-31',
      gift_note_vi: 'Tặng kèm hướng dẫn ủ Phin chuẩn vị truyền thống Việt Nam',
      gift_note_en: 'Includes traditional Vietnamese Phin extraction guide',
      sort_order: 9,
    },
  ];
  const checkComboSlug = db.prepare('SELECT id FROM combos WHERE slug = ?');
  const insertSeasonalCombo = db.prepare(`
    INSERT INTO combos (slug, title_vi, title_en, desc_vi, desc_en, badge_text, discount_pct, promo_code, product_slugs_json, active, is_featured, sort_order, season_tag, starts_at, ends_at, gift_note_vi, gift_note_en)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?, ?, ?, ?, ?)
  `);
  for (const sc of seasonalCombosSeed) {
    if (!checkComboSlug.get(sc.slug)) {
      insertSeasonalCombo.run(
        sc.slug, sc.title_vi, sc.title_en, sc.desc_vi, sc.desc_en,
        sc.badge_text, sc.discount_pct, sc.promo_code, sc.product_slugs_json,
        sc.sort_order, sc.season_tag, sc.starts_at, sc.ends_at, sc.gift_note_vi, sc.gift_note_en
      );
    }
  }

  // 5e. Seed seasonal promotions idempotently
  const seasonalPromos = [
    {
      code: 'ROARSEASON15',
      title_vi: 'Ưu Đãi Mùa Thu Hoạch Tây Nguyên — Giảm 15%',
      title_en: 'Highland Harvest Season — 15% OFF',
      description_vi: 'Mừng vụ thu hoạch mới Tây Nguyên: giảm ngay 15% (tối đa 180.000₫) cho mọi combo & cà phê rang xay từ 250.000₫.',
      description_en: 'Celebrate the new highland harvest with 15% OFF (up to 180,000 VND) on combos & roasted coffees from 250,000 VND.',
      discount_value: 15,
      max_discount: 180000,
      min_order_value: 250000,
      start_date: '2026-09-01',
      end_date: '2027-03-31',
    },
    {
      code: 'ROARFESTIVE20',
      title_vi: 'Siêu Ưu Đãi Lễ Hội & Quà Biếu — Giảm 20%',
      title_en: 'Festive Gifting & Holiday Reserve — 20% OFF',
      description_vi: 'Ưu đãi đặc biệt mùa lễ hội cuối năm: giảm 20% (tối đa 350.000₫) cho đơn từ 500.000₫ & hộp quà biếu ROAR.',
      description_en: 'Special festive offer: 20% OFF (up to 350,000 VND) for orders from 500,000 VND & ROAR gift hampers.',
      discount_value: 20,
      max_discount: 350000,
      min_order_value: 500000,
      start_date: '2026-11-01',
      end_date: '2027-03-31',
    },
    {
      code: 'ROARCARE10',
      title_vi: 'Quà Tri Ân Chăm Sóc Thành Viên — Giảm 10%',
      title_en: 'Member Care & Repurchase Perk — 10% OFF',
      description_vi: 'Mã ưu đãi tự động gửi tặng thành viên quay lại đặt hạt rang mới trong chu kỳ 21–30 ngày.',
      description_en: 'Automated member care voucher for returning coffee lovers reordering fresh beans.',
      discount_value: 10,
      max_discount: 120000,
      min_order_value: 150000,
      start_date: '2026-01-01',
      end_date: '2027-12-31',
    },
  ];
  const checkPromoCode = db.prepare('SELECT id FROM promotions WHERE code = ?');
  const insertSeasonalPromo = db.prepare(`
    INSERT INTO promotions (
      code, title_vi, title_en, description_vi, description_en, promo_type, discount_type,
      discount_value, max_discount, min_order_value, eligible_category, start_date, end_date,
      usage_limit, member_only, min_tier, terms_vi, terms_en, active
    ) VALUES (?, ?, ?, ?, ?, 'seasonal', 'percent', ?, ?, ?, 'all', ?, ?, 2000, 0, '', 'Áp dụng tại giỏ hàng và trang thanh toán ROAR COFFEE.', 'Valid at ROAR COFFEE cart and checkout.', 1)
  `);
  for (const sp of seasonalPromos) {
    if (!checkPromoCode.get(sp.code)) {
      insertSeasonalPromo.run(
        sp.code, sp.title_vi, sp.title_en, sp.description_vi, sp.description_en,
        sp.discount_value, sp.max_discount, sp.min_order_value, sp.start_date, sp.end_date
      );
    }
  }

  // 5f. Add low_stock_threshold to products table
  const prodCols = db.prepare('PRAGMA table_info(products)').all() as Array<{ name: string }>;
  if (!prodCols.some((c) => c.name === 'low_stock_threshold')) {
    db.exec('ALTER TABLE products ADD COLUMN low_stock_threshold INTEGER NOT NULL DEFAULT 15');
  }

  // 5g. Seed default Automated Customer Care (CRM) Rules idempotently
  const crmSeedRules = [
    {
      rule_key: 'welcome_new_member',
      name_vi: 'Chào mừng thành viên mới & Tặng mã đơn đầu',
      name_en: 'Welcome New Members & First-Order Perk',
      trigger_type: 'welcome_new_member',
      days_threshold: 7,
      voucher_code: 'ROARWELCOME10',
      bonus_points: 20,
      title_vi: 'Chào mừng bạn đến với đại gia đình ROAR COFFEE!',
      title_en: 'Welcome to the ROAR COFFEE Community!',
      message_vi: 'Cảm ơn bạn đã đăng ký thành viên ROAR. Tặng bạn +20 điểm thưởng và mã ưu đãi đơn hàng đầu tiên — khám phá ngay các dòng hạt rang tươi hôm nay!',
      message_en: 'Thank you for joining ROAR. Enjoy +20 bonus points and a welcome offer for your very first fresh-roast order!',
      link_url: '/shop',
    },
    {
      rule_key: 'repurchase_reminder_21d',
      name_vi: 'Nhắc đặt lại hạt rang mới (Chu kỳ 21 ngày)',
      name_en: 'Fresh Bean Repurchase Reminder (21-Day Cycle)',
      trigger_type: 'repurchase_reminder_21d',
      days_threshold: 21,
      voucher_code: 'ROARCARE10',
      bonus_points: 15,
      title_vi: 'Hũ cà phê ở nhà sắp hết chưa? Rang mẻ mới tặng bạn -10%!',
      title_en: 'Running low on beans? Fresh roast ready with 10% OFF!',
      message_vi: 'Đã gần 3 tuần kể từ đơn hàng trước — ROAR vừa ra mẻ rang mới cực thơm! Dùng mã ROARCARE10 giảm 10% và nhận ngay +15 điểm chăm sóc.',
      message_en: 'It has been ~3 weeks since your last bag — a fresh batch just came off the roaster! Use ROARCARE10 for 10% OFF plus +15 bonus points.',
      link_url: '/account?tab=dashboard',
    },
    {
      rule_key: 'winback_inactive_30d',
      name_vi: 'Kích hoạt lại khách hàng vắng mặt (>30 ngày)',
      name_en: 'Win-Back Inactive Members (30+ Days)',
      trigger_type: 'winback_inactive_30d',
      days_threshold: 30,
      voucher_code: 'ROARSEASON15',
      bonus_points: 30,
      title_vi: 'ROAR COFFEE nhớ bạn! Gửi tặng mã -15% & +30 điểm thưởng',
      title_en: 'We miss you at ROAR COFFEE! Here is 15% OFF & +30 pts',
      message_vi: 'Lâu rồi chưa thấy bạn ghé thưởng thức cà phê mới. Nhận ngay +30 điểm ROAR và mã ROARSEASON15 (-15%) áp dụng cho mọi sản phẩm & combo mùa này.',
      message_en: 'It has been a while! Enjoy +30 bonus points and code ROARSEASON15 for 15% OFF any fresh roast or seasonal combo.',
      link_url: '/promotions',
    },
    {
      rule_key: 'post_purchase_care',
      name_vi: 'Chăm sóc sau mua hàng & Gợi ý công thức pha chuẩn',
      name_en: 'Post-Purchase Care & Brew Guide Follow-Up',
      trigger_type: 'post_purchase_thankyou',
      days_threshold: 3,
      voucher_code: '',
      bonus_points: 10,
      title_vi: 'Cảm ơn đơn hàng ROAR của bạn — Xem mẹo pha chuẩn vị quán!',
      title_en: 'Thank you for your ROAR order — Unlock Barista Brew Tips!',
      message_vi: 'Hy vọng bạn hài lòng với mẻ cà phê mới nhận. Ghé Cẩm nang pha chế 25 bài để chiết xuất trọn vị thơm ngon nhất — tặng thêm +10 điểm tri ân!',
      message_en: 'Hope you are loving your fresh roast! Check out our 25 Brewing Guides for optimal extraction — plus +10 thank-you points!',
      link_url: '/brewing-handbook',
    },
    {
      rule_key: 'vip_gold_reserve_perk',
      name_vi: 'Chăm sóc VIP Hạng Bạc / Vàng / Thượng Hạng',
      name_en: 'VIP Silver / Gold / Reserve Exclusive Care',
      trigger_type: 'vip_tier_upgrade',
      days_threshold: 14,
      voucher_code: 'ROARFESTIVE20',
      bonus_points: 50,
      title_vi: 'Đặc quyền Thành viên VIP ROAR: Giảm 20% Combo Thượng Hạng',
      title_en: 'ROAR VIP Member Exclusive: 20% OFF Reserve Combos',
      message_vi: 'Tri ân thành viên thân thiết ROAR CLUB: Tặng +50 điểm thưởng và quyền ưu tiên mã ROARFESTIVE20 (-20%) cho bộ sưu tập mùa lễ hội.',
      message_en: 'Thank you for being a ROAR VIP member: enjoy +50 bonus points and priority access to ROARFESTIVE20 (20% OFF).',
      link_url: '/promotions',
    },
    {
      rule_key: 'no_order_activation',
      name_vi: 'Nhắc thành viên đã đăng ký nhưng chưa phát sinh đơn',
      name_en: 'Convert Registered Members Without Orders',
      trigger_type: 'no_order_yet',
      days_threshold: 5,
      voucher_code: 'ROARCARE10',
      bonus_points: 25,
      title_vi: 'Đừng bỏ lỡ ưu đãi thành viên mới & Combo thử vị ROAR!',
      title_en: 'Try Your First ROAR Roast with 10% OFF + 25 Bonus Points',
      message_vi: 'Bạn đã tạo tài khoản ROAR nhưng chưa thử ly cà phê đầu tiên? Chọn ngay gu pha yêu thích và áp mã ROARCARE10 để nhận ưu đãi ngay hôm nay.',
      message_en: 'Ready for your first ROAR cup? Pick your taste profile and apply ROARCARE10 for an instant member discount today.',
      link_url: '/shop',
    },
    {
      rule_key: 'birthday_month_gift',
      name_vi: 'Quà sinh nhật tháng & Tri ân Hội viên ROAR Club',
      name_en: 'Birthday Club Monthly Gift & Loyalty Perk',
      trigger_type: 'birthday_club',
      days_threshold: 30,
      voucher_code: 'ROARBIRTHDAY20',
      bonus_points: 40,
      title_vi: 'Chúc mừng sinh nhật rực rỡ! ROAR tặng bạn -20% & +40 điểm',
      title_en: 'Happy Birthday from ROAR! Enjoy 20% OFF & +40 Bonus Points',
      message_vi: 'Chúc bạn tuổi mới thật nhiều năng lượng cùng hương cà phê Cao Nguyên! Áp mã ROARBIRTHDAY20 để giảm 20% đơn hàng yêu thích trong tháng này.',
      message_en: 'Wishing you an inspiring year ahead! Redeem ROARBIRTHDAY20 for 20% OFF your favorite roast this month plus +40 loyalty points.',
      link_url: '/account?tab=passport',
    },
    {
      rule_key: 'subscription_refill_care',
      name_vi: 'Chăm sóc gói giao hạt định kỳ (Auto-Restock)',
      name_en: 'Subscription Auto-Restock & Roast Care',
      trigger_type: 'subscription_active',
      days_threshold: 14,
      voucher_code: 'ROARSUB15',
      bonus_points: 20,
      title_vi: 'Mẻ rang định kỳ của bạn sắp khởi hành — Quà tri ân +20 điểm!',
      title_en: 'Your Scheduled Fresh Roast Is Coming — +20 Bonus Points!',
      message_vi: 'Cảm ơn bạn đã đồng hành cùng gói giao cà phê định kỳ ROAR. Bạn có thể linh hoạt đổi gu hạt hoặc tặng thêm gói quà bằng mã ROARSUB15 (-15%).',
      message_en: 'Thank you for subscribing to fresh ROAR roasts! Customize your grind anytime or gift a friend 15% OFF with ROARSUB15.',
      link_url: '/subscription',
    },
  ];
  const checkCrmRule = db.prepare('SELECT id FROM crm_automation_rules WHERE rule_key = ?');
  const insertCrmRule = db.prepare(`
    INSERT INTO crm_automation_rules (
      rule_key, name_vi, name_en, trigger_type, days_threshold, voucher_code, bonus_points,
      title_vi, title_en, message_vi, message_en, link_url, active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);
  for (const r of crmSeedRules) {
    if (!checkCrmRule.get(r.rule_key)) {
      insertCrmRule.run(
        r.rule_key, r.name_vi, r.name_en, r.trigger_type, r.days_threshold,
        r.voucher_code, r.bonus_points, r.title_vi, r.title_en, r.message_vi, r.message_en, r.link_url
      );
    }
  }

  // 6. Ensure users RBAC columns exist & configure Super Admin + sample staff editor
  const userCols = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
  if (!userCols.some((c) => c.name === 'admin_role')) {
    db.exec("ALTER TABLE users ADD COLUMN admin_role TEXT NOT NULL DEFAULT 'none'");
  }
  if (!userCols.some((c) => c.name === 'admin_permissions_json')) {
    db.exec("ALTER TABLE users ADD COLUMN admin_permissions_json TEXT NOT NULL DEFAULT '[]'");
  }
  if (!userCols.some((c) => c.name === 'totp_secret')) {
    db.exec("ALTER TABLE users ADD COLUMN totp_secret TEXT NOT NULL DEFAULT ''");
  }
  if (!userCols.some((c) => c.name === 'totp_enabled')) {
    db.exec('ALTER TABLE users ADD COLUMN totp_enabled INTEGER NOT NULL DEFAULT 0');
  }
  if (!userCols.some((c) => c.name === 'totp_backup_codes_json')) {
    db.exec("ALTER TABLE users ADD COLUMN totp_backup_codes_json TEXT NOT NULL DEFAULT '[]'");
  }

  // 7. Ensure orders VAT company invoice columns exist on existing DBs
  const orderCols = db.prepare('PRAGMA table_info(orders)').all() as Array<{ name: string }>;
  if (!orderCols.some((c) => c.name === 'require_invoice')) {
    db.exec('ALTER TABLE orders ADD COLUMN require_invoice INTEGER NOT NULL DEFAULT 0');
  }
  if (!orderCols.some((c) => c.name === 'invoice_company_name')) {
    db.exec("ALTER TABLE orders ADD COLUMN invoice_company_name TEXT DEFAULT ''");
  }
  if (!orderCols.some((c) => c.name === 'invoice_tax_id')) {
    db.exec("ALTER TABLE orders ADD COLUMN invoice_tax_id TEXT DEFAULT ''");
  }
  if (!orderCols.some((c) => c.name === 'invoice_company_address')) {
    db.exec("ALTER TABLE orders ADD COLUMN invoice_company_address TEXT DEFAULT ''");
  }
  if (!orderCols.some((c) => c.name === 'invoice_email')) {
    db.exec("ALTER TABLE orders ADD COLUMN invoice_email TEXT DEFAULT ''");
  }

  // Note: Only explicit primary owner email keeps super_admin on boot; never escalate empty/none admin_role rows.
  db.prepare(`
    UPDATE users
    SET admin_role = 'super_admin', admin_permissions_json = ?
    WHERE email = 'admin@roarcoffee.vn' AND role = 'admin' AND (admin_role IS NULL OR admin_role = '' OR admin_role = 'super_admin')
  `).run(JSON.stringify([...ALL_ADMIN_PERMISSIONS]));

  const staffExists = db.prepare("SELECT id FROM users WHERE email = 'editor@roarcoffee.vn'").get();
  if (!staffExists) {
    const bootstrapEditorPw =
      String(process.env.ROAR_BOOTSTRAP_EDITOR_PASSWORD || '').trim() ||
      crypto.randomBytes(24).toString('base64url');
    db.prepare(`
      INSERT INTO users (
        email, password_hash, full_name, phone, role, admin_role, admin_permissions_json,
        member_code, tier, email_verified
      ) VALUES (?, ?, ?, ?, 'admin', 'content_editor', ?, ?, 'ROAR Gold', 1)
    `).run(
      'editor@roarcoffee.vn',
      hashPassword(bootstrapEditorPw),
      'Trần Thảo Vy (Biên tập CMS)',
      '0908 456 789',
      JSON.stringify(ADMIN_ROLE_PRESETS.content_editor),
      'RC-ADM-0002'
    );
  }

  const bootstrapSuperAdmins = [
    {
      email: 'taminhnghia.com@gmail.com',
      fullName: 'Tạ Minh Nghĩa (Super Admin)',
      memberCode: 'RC-ADM-0003',
    },
    {
      email: 'roarcoffee.vn@gmail.com',
      fullName: 'ROAR COFFEE Official (Super Admin)',
      memberCode: 'RC-ADM-0004',
    },
  ];
  for (const adminDef of bootstrapSuperAdmins) {
    const ownerRow = db.prepare('SELECT id, role FROM users WHERE LOWER(TRIM(email)) = ?').get(adminDef.email) as
      | { id: number; role: string }
      | undefined;
    if (!ownerRow) {
      db.prepare(`
        INSERT INTO users (
          email, password_hash, full_name, phone, role, admin_role, admin_permissions_json,
          member_code, tier, email_verified
        ) VALUES (?, '', ?, '', 'admin', 'super_admin', ?, ?, 'ROAR Reserve', 1)
      `).run(
        adminDef.email,
        adminDef.fullName,
        JSON.stringify([...ALL_ADMIN_PERMISSIONS]),
        adminDef.memberCode
      );
    } else {
      db.prepare(`
        UPDATE users
        SET role = 'admin', admin_role = 'super_admin', admin_permissions_json = ?, email_verified = 1
        WHERE id = ?
      `).run(JSON.stringify([...ALL_ADMIN_PERMISSIONS]), ownerRow.id);
    }
  }

  // Normalize any legacy localized tier names to canonical ROAR tier names
  db.prepare("UPDATE users SET tier = 'ROAR Silver' WHERE LOWER(TRIM(tier)) IN ('roar bạc', 'roar bac', 'silver', 'hạng bạc')").run();
  db.prepare("UPDATE users SET tier = 'ROAR Gold' WHERE LOWER(TRIM(tier)) IN ('roar vàng', 'roar vang', 'gold', 'hạng vàng')").run();
  db.prepare("UPDATE users SET tier = 'ROAR Reserve' WHERE LOWER(TRIM(tier)) IN ('roar thượng hạng', 'roar thuong hang', 'reserve', 'platinum', 'bạch kim')").run();
  db.prepare("UPDATE users SET tier = 'ROAR Member' WHERE tier IS NULL OR TRIM(tier) = '' OR LOWER(TRIM(tier)) IN ('bronze', 'hạng đồng', 'member', 'thành viên')").run();

  // 7. Seed editable subpages (cms_pages) idempotently
  const seedPages: Array<{
    slug: string;
    route_path: string;
    group_name: string;
    eyebrow_vi: string;
    eyebrow_en: string;
    title_vi: string;
    title_en: string;
    subtitle_vi: string;
    subtitle_en: string;
    body_vi: string;
    body_en: string;
    hero_image_key: string;
    cta_label_vi: string;
    cta_label_en: string;
    cta_url: string;
    sections: Array<{
      tag_vi?: string;
      tag_en?: string;
      title_vi: string;
      title_en: string;
      body_vi: string;
      body_en: string;
    }>;
  }> = [
    {
      slug: 'about',
      route_path: '/about',
      group_name: 'story',
      eyebrow_vi: 'KHƠI BẢN LĨNH. ĐẬM CHẤT RIÊNG.',
      eyebrow_en: 'IGNITING COURAGE. DEFINING CHARACTER.',
      title_vi: 'Về Thương Hiệu ROAR COFFEE',
      title_en: 'About ROAR COFFEE',
      subtitle_vi: 'Thương hiệu cà phê Việt Nam kết nối di sản vùng trồng, kỷ luật nhân xanh và 8 linh vật bản sắc đương đại.',
      subtitle_en: 'A Vietnamese coffee house uniting highland terroir, green bean discipline, and eight modern brand personalities.',
      body_vi: 'ROAR COFFEE là thương hiệu cà phê Việt Nam được xây dựng với tầm nhìn phát triển song hành thị trường nội địa và quốc tế. Chúng tôi kết nối di sản vùng trồng cà phê Việt Nam, kỷ luật tuyển chọn nhân xanh, tay nghề rang xay và 8 linh vật bản sắc đương đại.',
      body_en: 'ROAR COFFEE is a Vietnamese coffee brand built for both domestic resonance and international growth — uniting authentic Vietnamese coffee heritage, disciplined green bean grading, modern roast craft, and eight distinctive brand personalities.',
      hero_image_key: 'hero_roar_coffee',
      cta_label_vi: 'Xem bộ sưu tập 8 Linh Vật',
      cta_label_en: 'Explore Eight Personalities',
      cta_url: '/personalities',
      sections: [
        {
          title_vi: 'Triết lý Nguồn gốc Minh bạch',
          title_en: 'Transparent Origin Philosophy',
          body_vi: 'Phân tách rõ ràng thông tin địa lý vùng cà phê Việt Nam với từng lô nguyên liệu được kiểm định chứng thư COA trước khi công bố.',
          body_en: 'We clearly distinguish general Vietnamese coffee geography from verified sourcing lots and laboratory COA documentation.',
        },
        {
          title_vi: 'Chuẩn mực Nhân xanh & Rang xay',
          title_en: 'Green & Roast Discipline',
          body_vi: 'Từ cấu hình 27 tổ hợp nhân xanh S14/S16/S18 (Natural, Honey, CBU) đến Robusta House Blend, Arabica Selection và Signature Reserve.',
          body_en: 'From our 27-variant S14/S16/S18 green bean matrix (Natural, Honey, CBU) to Robusta House Blend, Arabica Selection, and Signature Reserve.',
        },
        {
          title_vi: 'Khát vọng Vươn tầm Quốc tế',
          title_en: 'International Ambition',
          body_vi: 'Sẵn sàng đáp ứng tiêu chuẩn hợp tác B2B, HORECA, OEM / Private Label và xuất khẩu trên nền tảng thương mại số minh bạch.',
          body_en: 'Engineered to serve domestic HORECA, wholesale partners, private-label OEM clients, and international green coffee buyers.',
        },
      ],
    },
    {
      slug: 'origins',
      route_path: '/origins',
      group_name: 'story',
      eyebrow_vi: 'KHÁM PHÁ VÙNG NGUYÊN LIỆU CÀ PHÊ VIỆT NAM',
      eyebrow_en: 'DISCOVER THE ORIGINS OF VIETNAMESE COFFEE',
      title_vi: 'Bản Đồ Vùng Nguyên Liệu & Địa Lý Cà Phê Việt Nam',
      title_en: 'Vietnamese Coffee Origin Map',
      subtitle_vi: 'Bao phủ 10 vùng trồng cà phê tiêu biểu từ Tây Bắc đến Tây Nguyên và Đông Nam Bộ.',
      subtitle_en: 'Covering 10 authentic coffee regions from Northwest Vietnam to the Central Highlands and Southeast Vietnam.',
      body_vi: 'Bao phủ 10 vùng trồng cà phê tiêu biểu từ Tây Bắc (Sơn La, Điện Biên), Bắc Trung Bộ (Nghệ An Phủ Quỳ, Quảng Trị Khe Sanh), Tây Nguyên (Kon Tum, Gia Lai, Đắk Lắk, Đắk Nông, Lâm Đồng) đến Đông Nam Bộ (Đồng Nai) trên lớp ảnh vệ tinh và địa hình thực tế.',
      body_en: 'Covering 10 authentic coffee regions from Northwest Vietnam (Sơn La, Điện Biên), North Central Highlands & Khe Sanh (Nghệ An Phủ Quỳ, Quảng Trị), the Central Highlands (Kon Tum, Gia Lai, Đắk Lắk, Đắk Nông, Lâm Đồng) to Đồng Nai on real satellite and topographic imagery.',
      hero_image_key: 'origin_central_highlands',
      cta_label_vi: 'Xem Ma trận Nhân xanh',
      cta_label_en: 'View Green Coffee Matrix',
      cta_url: '/coffee/green-beans',
      sections: [],
    },
    {
      slug: 'farm-to-cup',
      route_path: '/farm-to-cup',
      group_name: 'story',
      eyebrow_vi: 'Từ Nông Trại Đến Tách Cà Phê',
      eyebrow_en: 'From Farm to Cup',
      title_vi: '8 Giai Đoạn Tạo Nên Chuẩn Mực ROAR COFFEE',
      title_en: 'Eight Stages of Coffee Craftsmanship',
      subtitle_vi: 'Hành trình minh bạch từ canh tác đến chiết xuất.',
      subtitle_en: 'A transparent craft pathway from farm cultivation to cup extraction.',
      body_vi: 'Hành trình minh bạch từ vùng trồng Tây Nguyên, qua 3 phương pháp sơ chế Natural, Honey, CBU đến tách cà phê hoàn chỉnh.',
      body_en: 'An educational journey from highland cultivation through Natural, Honey, and Washed (CBU) processing to final extraction.',
      hero_image_key: 'origin_central_highlands',
      cta_label_vi: 'Khám phá Cửa hàng Rang xay',
      cta_label_en: 'Explore Roasted Shop',
      cta_url: '/coffee/roasted',
      sections: [
        { title_vi: '01. Canh tác & Thổ nhưỡng', title_en: '01. Cultivation & Terroir', body_vi: 'Chăm sóc cây cà phê tại các vùng cao nguyên phù hợp về độ cao và đất đỏ bazan.', body_en: 'Stewardship across highland volcanic and limestone soils matched to Robusta and Arabica.' },
        { title_vi: '02. Thu hái chọn lọc', title_en: '02. Selective Harvesting', body_vi: 'Ưu tiên thu hái quả chín đỏ đồng đều để tối ưu lượng đường tự nhiên.', body_en: 'Targeting ripe red cherries to maximize natural sugar development and clean cup potential.' },
        { title_vi: '03. Sơ chế sau thu hoạch', title_en: '03. Post-Harvest Processing', body_vi: 'Thực hiện theo 3 phương pháp chuẩn hóa: Natural, Honey và Washed (CBU).', body_en: 'Processed via three disciplined methods: Natural, Honey, and Washed (CBU).' },
        { title_vi: '04. Tuyển chọn nhân xanh', title_en: '04. Green Bean Selection', body_vi: 'Phân sàng kích thước S14, S16, S18 và kiểm tra độ ẩm, tỷ trọng, khuyết tật.', body_en: 'Screen graded across S14, S16, S18 with controlled moisture, density, and defect verification.' },
        { title_vi: '05. Nghệ thuật Rang', title_en: '05. Precision Roasting', body_vi: 'Xây dựng biểu đồ nhiệt phù hợp cho từng dòng Robusta, Arabica hay Signature Reserve.', body_en: 'Tailored roast curves calibrated separately for Robusta, Arabica, Culi, and Reserve blends.' },
        { title_vi: '06. Xay theo phương pháp pha', title_en: '06. Precision Grinding', body_vi: 'Cỡ xay tương thích từ Phin thô-vừa đến Espresso mịn và Pour-over đồng nhất.', body_en: 'Particle distribution matched precisely to Phin, Espresso, Pour-over, French Press, or Cold Brew.' },
        { title_vi: '07. Chiết xuất & Pha chế', title_en: '07. Brewing & Extraction', body_vi: 'Kiểm soát nhiệt độ nước 90–94°C, tỷ lệ bột/nước và thời gian ủ nở.', body_en: 'Controlled water chemistry, 90–94°C thermal stability, bloom timing, and extraction yield.' },
        { title_vi: '08. Thưởng thức bản lĩnh', title_en: '08. Sensory Enjoyment', body_vi: 'Trải nghiệm trọn vẹn hương vị và dấu ấn cá tính riêng trong từng tách cà phê.', body_en: 'Experiencing authentic Vietnamese coffee character in daily rituals and curated tastings.' },
      ],
    },
    {
      slug: 'brewing',
      route_path: '/brewing',
      group_name: 'story',
      eyebrow_vi: 'Công thức tham chiếu Barista',
      eyebrow_en: 'Reference Brewing Recipes',
      title_vi: 'Hướng Dẫn Pha Chế ROAR COFFEE',
      title_en: 'ROAR COFFEE Brewing Guide',
      subtitle_vi: 'Phin Việt Nam · Espresso · Pour-over · French Press · Cold Brew',
      subtitle_en: 'Vietnamese Phin · Espresso · Pour-over · French Press · Cold Brew',
      body_vi: 'Các thông số dưới đây là công thức tham chiếu chuẩn mực, có thể tinh chỉnh theo khẩu vị và lô rang thực tế.',
      body_en: 'Reference recipes engineered as reliable starting points — adjustable for your roast lot and personal palate.',
      hero_image_key: 'product_robusta_house',
      cta_label_vi: 'Chọn cà phê theo gu pha',
      cta_label_en: 'Shop Coffee by Brew Method',
      cta_url: '/shop',
      sections: [],
    },
    {
      slug: 'signature-reserve',
      route_path: '/signature-reserve',
      group_name: 'story',
      eyebrow_vi: 'Phiên Bản Báo Đen · 60% Robusta · 20% Culi · 20% Arabica',
      eyebrow_en: 'Black Panther Edition · 60% Robusta · 20% Culi · 20% Arabica',
      title_vi: 'ROAR COFFEE SIGNATURE RESERVE',
      title_en: 'ROAR COFFEE SIGNATURE RESERVE',
      subtitle_vi: 'Tuyệt phẩm Báo Đen · Đen huyền & Vàng Champagne',
      subtitle_en: 'Black Panther Flagship · Obsidian Black & Champagne Gold',
      body_vi: 'Phiên bản đỉnh cao của ROAR COFFEE trong diện mạo đen huyền và vàng champagne. Kết hợp sức mạnh của 60% Robusta, độ đậm đặc của 20% Culi và nét thanh lịch của 20% Arabica với thành phần nhân xanh CBU chỉ định.',
      body_en: 'The pinnacle of ROAR COFFEE in obsidian black and champagne gold — harmonizing 60% Robusta, 20% Culi, and 20% Arabica with specified CBU green coffee ingredients.',
      hero_image_key: 'product_signature_reserve',
      cta_label_vi: 'Đặt mua Signature Reserve',
      cta_label_en: 'Acquire Signature Reserve',
      cta_url: '/product/signature-reserve',
      sections: [
        {
          title_vi: '01. Tuyển Ngôn Báo Đen',
          title_en: '01. The Black Panther Ethos',
          body_vi: 'Quý hiếm, bí ẩn, tinh tế và khác biệt. Signature Reserve ra đời cho những khoảnh khắc thưởng thức đòi hỏi chiều sâu và bản sắc riêng.',
          body_en: 'Exclusivity, mystery, sophistication, and distinction. Signature Reserve is conceived for moments that call for composed presence.',
        },
        {
          title_vi: '02. Cấu Trúc Phối Trộn Xác Thực',
          title_en: '02. Approved Blend Architecture',
          body_vi: '60% Robusta · 20% Culi · 20% Arabica kết hợp nguyên liệu nhân xanh CBU theo chỉ định kỹ thuật của ROAR COFFEE.',
          body_en: '60% Robusta · 20% Culi · 20% Arabica incorporating specified CBU washed green coffee ingredients.',
        },
        {
          title_vi: '03. Quà Tặng Doanh Nghiệp & Đóng Gói Cao Cấp',
          title_en: '03. Executive & Corporate Gifting',
          body_vi: 'Hộp thiếc đen nhám 250g, hộp quà cứng 500g và bộ quà tặng doanh nghiệp ánh vàng champagne tùy biến theo số lượng đặt hàng.',
          body_en: '250g matte obsidian canisters, 500g presentation boxes, and bespoke corporate gift sets finished in champagne gold.',
        },
      ],
    },
    {
      slug: 'farm-membership',
      route_path: '/farm-membership',
      group_name: 'story',
      eyebrow_vi: 'Định hướng tương lai · Đề xuất phát triển (Sắp ra mắt)',
      eyebrow_en: 'Future Concept · Proposed Community Program',
      title_vi: 'Trang Trại ROAR & Cộng Đồng Thành Viên',
      title_en: 'ROAR Coffee Farm & Membership Concept',
      subtitle_vi: 'Chương trình trải nghiệm giáo dục canh tác bền vững',
      subtitle_en: 'Experiential coffee cultivation & origin education community',
      body_vi: 'Không gian kết nối giáo dục canh tác cà phê bền vững, cập nhật mùa vụ, trải nghiệm tham quan nông trại đối tác và câu chuyện người trồng cà phê. Chương trình này là định hướng cộng đồng trải nghiệm — không phải mô hình sở hữu trang trại, cam kết lợi nhuận hay chia sẻ cổ phần.',
      body_en: 'A future-ready community concept dedicated to coffee cultivation education, seasonal harvest dispatches, curated farm visits, and grower storytelling. This initiative is strictly educational and experiential — it does not offer farm ownership, investment returns, or profit sharing.',
      hero_image_key: 'origin_central_highlands',
      cta_label_vi: 'Tìm hiểu hạng Thành viên',
      cta_label_en: 'Explore Membership Tiers',
      cta_url: '/account',
      sections: [
        {
          tag_vi: 'Sắp ra mắt / Đề xuất',
          tag_en: 'Proposed / Coming Soon',
          title_vi: 'Giáo dục Canh tác & Sơ chế',
          title_en: 'Cultivation & Processing Education',
          body_vi: 'Tìm hiểu vòng đời cây cà phê từ mùa hoa trắng Tây Nguyên đến thu hoạch và phơi Natural, Honey, CBU.',
          body_en: 'Follow the coffee lifecycle from Central Highlands blossom through selective harvest and Natural, Honey, and CBU drying.',
        },
        {
          tag_vi: 'Sắp ra mắt / Đề xuất',
          tag_en: 'Proposed / Coming Soon',
          title_vi: 'Nhật ký Mùa vụ (Đề xuất)',
          title_en: 'Seasonal Harvest Updates (Proposed)',
          body_vi: 'Cập nhật tiến độ thu hái theo từng vùng nguyên liệu hợp tác khi chương trình chính thức vận hành.',
          body_en: 'Scheduled harvest dispatches across verified partner localities once the program launches.',
        },
        {
          tag_vi: 'Sắp ra mắt / Đề xuất',
          tag_en: 'Proposed / Coming Soon',
          title_vi: 'Trải nghiệm Nông trại & Cupping',
          title_en: 'Farm Experiences & Cupping',
          body_vi: 'Lịch tham quan và thử nếm dành cho thành viên ROAR Gold & ROAR Reserve (Sắp ra mắt).',
          body_en: 'Curated origin visits and member cupping sessions planned for future ROAR Gold & Reserve cohorts.',
        },
      ],
    },
    {
      slug: 'partners',
      route_path: '/partners',
      group_name: 'b2b',
      eyebrow_vi: 'Cổng Thương Mại B2B & Phân Phối',
      eyebrow_en: 'B2B Wholesale & Distribution Portal',
      title_vi: 'Hợp Tác Kinh Doanh Cùng ROAR COFFEE',
      title_en: 'Partner with ROAR COFFEE',
      subtitle_vi: 'Hai hành trình thương mại chuyên biệt cho Rang xay HORECA và Nhân xanh B2B.',
      subtitle_en: 'Two dedicated commercial channels for Roasted Wholesale and Commercial Green Coffee.',
      body_vi: 'Thiết kế hai hành trình thương mại chuyên biệt cho đối tác Cà phê Rang xay (HORECA, Quán cà phê, Nhà phân phối, Siêu thị) và đối tác Cà phê Nhân xanh (Nhà rang, Nhà sản xuất, Đơn vị xuất nhập khẩu).',
      body_en: 'Two distinct commercial pathways tailored separately for Roasted Coffee buyers (HORECA, cafes, retailers, distributors) and Green Coffee buyers (roasters, manufacturers, importers, and traders).',
      hero_image_key: 'b2b_green_trade',
      cta_label_vi: 'Mở Ma trận Nhân xanh 27 SKUs',
      cta_label_en: 'Open Green Bean Matrix',
      cta_url: '/coffee/green-beans',
      sections: [
        {
          title_vi: 'Hành trình 01 · Bán sỉ Cà phê Rang xay & HORECA',
          title_en: 'Journey 01 · Roasted Coffee Wholesale & HORECA',
          body_vi: 'Dành cho chuỗi quán cà phê, nhà hàng, khách sạn, văn phòng và nhà bán lẻ tìm nguồn cung Robusta House Blend, Arabica Selection, Đậm, Phin, Espresso Gold và Signature Reserve.',
          body_en: 'Built for coffee shops, hotels, restaurants, supermarkets, and distributors seeking Robusta House Blend, Arabica Selection, Espresso Gold, or Signature Reserve.',
          tag_vi: 'Đăng ký tài khoản đối tác & xác minh doanh nghiệp\nBảng giá sỉ theo sản lượng định kỳ\nGửi mẫu thử rang xay & hỗ trợ công thức pha chế',
          tag_en: 'Partner registration & business verification\nVolume-based partner pricing tiers\nSample kits & barista recipe calibration',
        },
        {
          title_vi: 'Hành trình 02 · Thương mại Cà phê Nhân xanh B2B',
          title_en: 'Journey 02 · Commercial Green Coffee Trading',
          body_vi: 'Dành cho xưởng rang, nhà sản xuất cà phê hòa tan và đơn vị thương mại cần Robusta, Arabica, Culi cỡ sàng S14/S16/S18 (Natural, Honey, CBU) đóng bao 30kg, 60kg, 69kg hoặc Big Bag 1.000kg.',
          body_en: 'Engineered for commercial roasters, industrial buyers, and importers sourcing Robusta, Arabica, and Culi across S14/S16/S18 (Natural, Honey, CBU) in 30kg, 60kg, 69kg, or 1,000kg Big Bags.',
          tag_vi: '27 tổ hợp cấu hình chuẩn hóa theo mã SKU\nYêu cầu mẫu xanh đánh giá thử nếm trước hợp đồng\nĐơn hàng số lượng lớn, Container & Hợp đồng dài hạn',
          tag_en: '27-SKU standardized grading architecture\nPre-contract green sample evaluation\nBulk, container-load, and contract quotations',
        },
      ],
    },
    {
      slug: 'oem-export',
      route_path: '/oem-export',
      group_name: 'b2b',
      eyebrow_vi: 'Gia công OEM · Nhãn hiệu riêng · Xuất khẩu',
      eyebrow_en: 'OEM · Private Label · Export',
      title_vi: 'Dịch Vụ Gia Công OEM, Nhãn Hiệu Riêng & Xuất Khẩu',
      title_en: 'OEM, Private Label & International Export',
      subtitle_vi: 'Giải pháp phát triển nhãn hiệu cà phê trọn gói từ nhân xanh đến đóng gói xuất khẩu.',
      subtitle_en: 'End-to-end private label coffee manufacturing and export coordination.',
      body_vi: 'Hỗ trợ đối tác quốc tế và thương hiệu nội địa từ khâu tìm nguồn nhân xanh, phát triển hồ sơ rang, đóng gói theo yêu cầu đến phối hợp chứng từ xuất khẩu khi được xác thực.',
      body_en: 'Supporting international importers and private-label brands across green sourcing, roast profiling, custom packaging, MOQ planning, and verified export documentation support.',
      hero_image_key: 'b2b_green_trade',
      cta_label_vi: 'Xem Danh mục Bán sỉ',
      cta_label_en: 'View Wholesale Catalog',
      cta_url: '/partners',
      sections: [
        { title_vi: 'Tìm nguồn Nhân xanh', title_en: 'Green Coffee Sourcing', body_vi: 'Triển khai linh hoạt theo MOQ và thông số kỹ thuật đã thống nhất.', body_en: 'Configured per agreed MOQ and verified project specifications.' },
        { title_vi: 'Gia công Rang chuẩn hóa', title_en: 'Contract Roasting', body_vi: 'Xây dựng biểu đồ nhiệt riêng theo khẩu vị thị trường mục tiêu.', body_en: 'Custom roast profiling tailored to regional flavor preferences.' },
        { title_vi: 'Đóng gói Private Label', title_en: 'Private Label Packaging', body_vi: 'Túi van một chiều, hộp thiếc cao cấp hoặc bao lớn theo thiết kế đối tác.', body_en: 'One-way valve pouches, obsidian canisters, or bulk bags under your label.' },
        { title_vi: 'Hỗ trợ Chứng từ Xuất khẩu', title_en: 'Export Documentation Support', body_vi: 'Phối hợp CO, kiểm dịch thực vật và hồ sơ kỹ thuật theo Incoterms.', body_en: 'Documentation coordination aligned with verified shipment Incoterms.' },
      ],
    },
    {
      slug: 'contact',
      route_path: '/contact',
      group_name: 'b2b',
      eyebrow_vi: 'Liên hệ',
      eyebrow_en: 'Contact',
      title_vi: 'Kết Nối Với ROAR COFFEE',
      title_en: 'Connect with ROAR COFFEE',
      subtitle_vi: 'Hỗ trợ khách hàng bán lẻ, tư vấn HORECA, OEM và thương mại nhân xanh.',
      subtitle_en: 'Direct support for retail customers, HORECA, OEM, and green coffee inquiries.',
      body_vi: 'Đội ngũ ROAR COFFEE sẵn sàng phản hồi mọi yêu cầu về sản phẩm rang xay, mẫu thử nhân xanh B2B, quà tặng doanh nghiệp và hợp tác phân phối.',
      body_en: 'Our retail concierge and B2B export team respond promptly to product, sample kit, corporate gifting, and wholesale inquiries.',
      hero_image_key: 'hero_roar_coffee',
      cta_label_vi: 'Xem Yêu cầu Đối tác B2B',
      cta_label_en: 'Explore B2B Portal',
      cta_url: '/partners',
      sections: [],
    },
    {
      slug: 'privacy',
      route_path: '/privacy',
      group_name: 'legal',
      eyebrow_vi: 'Pháp lý & Tuân thủ',
      eyebrow_en: 'Legal & Compliance',
      title_vi: 'Chính sách Bảo mật',
      title_en: 'Privacy Policy',
      subtitle_vi: 'Quy định bảo vệ dữ liệu cá nhân và quyền riêng tư thành viên ROAR COFFEE.',
      subtitle_en: 'Member personal data protection and privacy governance.',
      body_vi: 'Tài liệu chính sách pháp lý và quy định thương mại chính thức của ROAR COFFEE được cập nhật và rà soát đầy đủ trước khi vận hành thương mại chính thức.\n\nTài khoản thành viên có quyền chỉnh sửa thông tin, quản lý tùy chọn thông báo và gửi yêu cầu xóa tài khoản trực tiếp tại trang Tài khoản cá nhân.',
      body_en: 'Official ROAR COFFEE legal policies and commercial terms are structured for compliance and finalized prior to commercial launch.\n\nRegistered members may update personal profiles, adjust communication preferences, and submit account deletion requests directly from their Account portal.',
      hero_image_key: '',
      cta_label_vi: 'Quản lý Tài khoản & Quyền riêng tư',
      cta_label_en: 'Manage Account Privacy',
      cta_url: '/account',
      sections: [],
    },
    {
      slug: 'terms',
      route_path: '/terms',
      group_name: 'legal',
      eyebrow_vi: 'Pháp lý & Tuân thủ',
      eyebrow_en: 'Legal & Compliance',
      title_vi: 'Điều khoản Sử dụng',
      title_en: 'Terms & Conditions',
      subtitle_vi: 'Điều khoản giao dịch thương mại và sử dụng website ROAR COFFEE.',
      subtitle_en: 'Commercial terms and platform usage conditions.',
      body_vi: 'Tài liệu chính sách pháp lý và quy định thương mại chính thức của ROAR COFFEE được cập nhật và rà soát đầy đủ trước khi vận hành thương mại chính thức.\n\nMọi thông tin thông số kỹ thuật, niên vụ và giá bán tham chiếu tuân thủ quy trình xác thực dữ liệu của ROAR COFFEE.',
      body_en: 'Official ROAR COFFEE legal policies and commercial terms are structured for compliance and finalized prior to commercial launch.\n\nAll product specifications, harvest details, and promotional terms remain governed by verified ROAR COFFEE commercial schedules.',
      hero_image_key: '',
      cta_label_vi: 'Liên hệ Pháp lý & CSKH',
      cta_label_en: 'Contact Support',
      cta_url: '/contact',
      sections: [],
    },
    {
      slug: 'shipping',
      route_path: '/shipping',
      group_name: 'legal',
      eyebrow_vi: 'Pháp lý & Tuân thủ',
      eyebrow_en: 'Legal & Compliance',
      title_vi: 'Chính sách Giao hàng & Đổi trả',
      title_en: 'Shipping & Returns',
      subtitle_vi: 'Quy định vận chuyển bán lẻ toàn quốc và điều kiện giao nhận B2B.',
      subtitle_en: 'Domestic retail shipping and commercial B2B delivery terms.',
      body_vi: 'Tài liệu chính sách pháp lý và quy định thương mại chính thức của ROAR COFFEE được cập nhật và rà soát đầy đủ trước khi vận hành thương mại chính thức.\n\nĐơn hàng bán lẻ được áp dụng vận chuyển tiêu chuẩn toàn quốc. Đơn hàng cà phê nhân xanh B2B áp dụng giao nhận theo điều kiện thương mại thống nhất (EXW / FOB / CIF).',
      body_en: 'Official ROAR COFFEE legal policies and commercial terms are structured for compliance and finalized prior to commercial launch.\n\nRetail orders ship via standard domestic couriers. B2B green coffee orders follow agreed commercial Incoterms and packaging specifications.',
      hero_image_key: '',
      cta_label_vi: 'Tra cứu Đơn hàng',
      cta_label_en: 'Track Order',
      cta_url: '/orders/track',
      sections: [],
    },
  ];

  const insertPage = db.prepare(`
    INSERT OR IGNORE INTO cms_pages (
      slug, route_path, group_name, eyebrow_vi, eyebrow_en, title_vi, title_en,
      subtitle_vi, subtitle_en, body_vi, body_en, hero_image_key,
      cta_label_vi, cta_label_en, cta_url, sections_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const p of seedPages) {
    insertPage.run(
      p.slug,
      p.route_path,
      p.group_name,
      p.eyebrow_vi,
      p.eyebrow_en,
      p.title_vi,
      p.title_en,
      p.subtitle_vi,
      p.subtitle_en,
      p.body_vi,
      p.body_en,
      p.hero_image_key,
      p.cta_label_vi,
      p.cta_label_en,
      p.cta_url,
      JSON.stringify(p.sections)
    );
  }

  // 7. Upgrade short starter personality stories to deep multi-paragraph narratives (preserve admin custom edits)
  const updatePersStory = db.prepare(`
    UPDATE personalities
    SET story_vi = ?, story_en = ?, traits_vi = ?, traits_en = ?
    WHERE slug = ? AND LENGTH(story_vi) < 300
  `);
  for (const p of DEEP_PERSONALITY_SEEDS) {
    updatePersStory.run(p.story_vi, p.story_en, p.traits_vi, p.traits_en, p.slug);
  }

  // 8. Seed 6 Roasted Coffee Beans (Cà phê Hạt rang) SKUs with 5-tier kg pricing idempotently
  const vcbSetting = db.prepare("SELECT value FROM site_settings WHERE key = 'vcb_usd_sell'").get() as { value: string } | undefined;
  const activeVcbRate = Number(vcbSetting?.value) || 25930;

  const insertRoastedBean = db.prepare(`
    INSERT OR IGNORE INTO products (
      slug, sku, barcode, category, sub_category, name_vi, name_en, subtitle_vi, subtitle_en,
      description_vi, description_en, coffee_type, blend_summary_vi, blend_summary_en, blend_public,
      roast_profile_vi, roast_profile_en, tasting_notes_vi, tasting_notes_en,
      brewing_methods_json, variants_json, pricing_tiers_json, packaging_options_json,
      price_vnd, price_usd, inventory, moq, status, is_demo_data,
      mascot_slug, screen_size, processing_method, origin_region,
      harvest_year, moisture_content, density, defect_info, grading_spec,
      image_key, gallery_images_json, featured
    ) VALUES (?, ?, ?, 'roasted_beans', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '1 kg', 'active', 1, '', ?, ?, ?, ?, 'N/A (Roasted Beans)', 'N/A (Roasted Beans)', '< 0.5% lỗi hạt chín sau rang', ?, 'product_roasting_drum_clean', '[]', ?)
  `);

  for (const rb of ROASTED_COFFEE_BEANS_SEEDS) {
    const tiers = buildFiveTierPrices(rb.tierPricesVnd, activeVcbRate);
    const tier1 = tiers[0];
    const variants = tiers.map((t) => ({
      label: t.labelVi,
      priceVnd: t.priceVnd,
      priceUsd: t.priceUsd,
    }));
    insertRoastedBean.run(
      rb.slug,
      rb.sku,
      rb.barcode,
      rb.gradeCode,
      rb.name_vi,
      rb.name_en,
      rb.subtitle_vi,
      rb.subtitle_en,
      rb.description_vi,
      rb.description_en,
      rb.coffee_type,
      rb.blend_summary_vi,
      rb.blend_summary_en,
      rb.roast_profile_vi,
      rb.roast_profile_en,
      rb.tasting_notes_vi,
      rb.tasting_notes_en,
      JSON.stringify(rb.brewing_methods),
      JSON.stringify(variants),
      JSON.stringify(tiers),
      JSON.stringify(['1 kg', '5 kg', '20 kg', '50 kg', '100 kg+']),
      tier1.priceVnd,
      tier1.priceUsd,
      rb.inventory,
      rb.screen_size,
      rb.processing_method,
      rb.origin_region,
      rb.harvest_year,
      rb.grading_spec,
      rb.featured
    );
  }

  // Ensure any existing roasted_beans rows without pricing_tiers_json get synced tiers
  const existingRb = db.prepare("SELECT id, slug, pricing_tiers_json FROM products WHERE category = 'roasted_beans'").all() as Array<{
    id: number;
    slug: string;
    pricing_tiers_json: string;
  }>;
  for (const row of existingRb) {
    if (!row.pricing_tiers_json || row.pricing_tiers_json === '[]') {
      const match = ROASTED_COFFEE_BEANS_SEEDS.find((rb) => rb.slug === row.slug);
      if (match) {
        const tiers = buildFiveTierPrices(match.tierPricesVnd, activeVcbRate);
        db.prepare('UPDATE products SET pricing_tiers_json = ? WHERE id = ?').run(JSON.stringify(tiers), row.id);
      }
    }
  }

  // 9. Backfill deterministic valid EAN-13 barcodes for all products missing a barcode
  const missingBarcodeRows = db.prepare("SELECT id, sku FROM products WHERE barcode IS NULL OR TRIM(barcode) = ''").all() as Array<{
    id: number;
    sku: string;
  }>;
  if (missingBarcodeRows.length > 0) {
    const updBarcode = db.prepare('UPDATE products SET barcode = ? WHERE id = ?');
    for (const row of missingBarcodeRows) {
      updBarcode.run(generateEan13Barcode(row.id * 17 + 100), row.id);
    }
  }

  // 10. Upgrade remaining Instant & Gift Voucher legacy image keys to bespoke ROAR AI photography
  const customImageUpgrades: Array<{ slug: string; target: string; legacyKeys: string[] }> = [
    { slug: 'instant-silver-collection', target: 'instant_silver_chill', legacyKeys: ['product_instant_silver_gold', '/assets/instant/instant-silver.jpg'] },
    { slug: 'instant-gold-collection', target: 'instant_gold_chill', legacyKeys: ['product_instant_silver_gold', '/assets/instant/instant-gold.jpg'] },
    { slug: 'gift-voucher-50k', target: '/assets/vouchers/gift-voucher-50k.jpg', legacyKeys: ['hero-roast', 'product_robusta_house'] },
    { slug: 'gift-voucher-100k', target: '/assets/vouchers/gift-voucher-100k.jpg', legacyKeys: ['signature-reserve', 'product_signature_reserve'] },
    { slug: 'gift-voucher-500k', target: '/assets/vouchers/gift-voucher-500k.jpg', legacyKeys: ['signature-reserve', 'product_signature_reserve'] },
    { slug: 'gift-voucher-1m', target: '/assets/vouchers/gift-voucher-1m.jpg', legacyKeys: ['signature-reserve', 'product_signature_reserve'] },
  ];
  for (const item of customImageUpgrades) {
    const row = db.prepare('SELECT id, image_key FROM products WHERE slug = ?').get(item.slug) as
      | { id: number; image_key: string }
      | undefined;
    if (row && (!row.image_key || item.legacyKeys.includes(row.image_key))) {
      db.prepare('UPDATE products SET image_key = ? WHERE id = ?').run(item.target, row.id);
    }
  }

  // 11. Upgrade Coffee Journal article image_key values to bespoke editorial AI illustrations
  const journalImageUpgrades: Array<{ slug: string; target: string; legacyKeys: string[] }> = [
    {
      slug: 'understanding-cbu-washed-process-in-vietnam',
      target: 'journal_cbu_washed',
      legacyKeys: ['product_green_coffee_beans'],
    },
    {
      slug: 'culi-peaberry-morphology-explained',
      target: 'journal_culi_peaberry',
      legacyKeys: ['product_robusta_house'],
    },
    {
      slug: 'vietnamese-phin-and-espresso-precision',
      target: 'journal_phin_espresso',
      legacyKeys: ['hero_roar_coffee'],
    },
    {
      slug: 'nghe-thuat-pha-phin-viet-nam-chuan-roar',
      target: 'journal_phin_ritual',
      legacyKeys: ['brewing-phin', 'product_brewing_ritual'],
    },
    {
      slug: 'hanh-trinh-arabica-cau-dat-1500m',
      target: 'journal_caudat_arabica',
      legacyKeys: ['origin-highlands', 'origin_central_highlands'],
    },
    {
      slug: 'phan-biet-natural-honey-va-cbu-washed',
      target: 'journal_coffee_processes',
      legacyKeys: ['green-beans', 'product_green_coffee_beans'],
    },
    {
      slug: 'bi-quyet-chon-hat-rang-s18-cho-quan-espresso',
      target: 'journal_s18_roastery',
      legacyKeys: ['hero-roast', 'product_roasting_drum_clean'],
    },
    {
      slug: '7-ca-tinh-roar-va-gu-thuong-thuc-cua-ban',
      target: 'journal_tasting_archetypes',
      legacyKeys: ['signature-reserve', 'product_signature_reserve'],
    },
    {
      slug: 'van-hoa-cold-brew-va-qua-tang-ca-phe-cao-cap',
      target: 'journal_coldbrew_gifting',
      legacyKeys: ['origin-highlands', 'origin_central_highlands'],
    },
  ];
  for (const item of journalImageUpgrades) {
    const row = db.prepare('SELECT id, image_key FROM journal_articles WHERE slug = ?').get(item.slug) as
      | { id: number; image_key: string }
      | undefined;
    if (row && (!row.image_key || item.legacyKeys.includes(row.image_key))) {
      db.prepare('UPDATE journal_articles SET image_key = ? WHERE id = ?').run(item.target, row.id);
    }
  }

  // 11b. Seed 12 bespoke editorial journal photos into media_assets library (idempotent)
  const editorialJournalLibraryAssets: Array<{
    filename: string;
    url: string;
    title: string;
    altText: string;
  }> = [
    {
      filename: 'journal_ethiopia_heritage.jpg',
      url: '/assets/journal/journal_ethiopia_heritage.jpg',
      title: 'Tạp chí: Cội nguồn Ethiopia & Di sản Cà phê Rừng',
      altText: 'Cà phê rừng bản địa Ethiopia và bình gốm Jebena truyền thống',
    },
    {
      filename: 'journal_roast_degrees.jpg',
      url: '/assets/journal/journal_roast_degrees.jpg',
      title: 'Tạp chí: So sánh 3 cấp độ rang Light · Medium · Dark',
      altText: 'Ba khay đồng so sánh hạt cà phê rang Light, Medium và Dark Roast',
    },
    {
      filename: 'journal_degassing_bloom.jpg',
      url: '/assets/journal/journal_degassing_bloom.jpg',
      title: 'Tạp chí: Ủ nở Bloom & Khí CO2 Degassing sau rang',
      altText: 'Lớp bọt CO2 vàng óng khi ủ nở Bloom cà phê mới rang trên phễu rót',
    },
    {
      filename: 'journal_sua_da_culture.jpg',
      url: '/assets/journal/journal_sua_da_culture.jpg',
      title: 'Tạp chí: Văn hóa Cà Phê Sữa Đá Phin Đồng Sài Gòn',
      altText: 'Phin đồng truyền thống nhỏ giọt cà phê sữa đá Việt Nam dưới nắng sáng',
    },
    {
      filename: 'journal_anaerobic_ferment.jpg',
      url: '/assets/journal/journal_anaerobic_ferment.jpg',
      title: 'Tạp chí: Bồn lên men Yếm khí Anaerobic & Sơ chế mới',
      altText: 'Hệ thống bồn inox lên men yếm khí Anaerobic cùng sọt quả cà phê chín đỏ',
    },
    {
      filename: 'journal_green_warehouse.jpg',
      url: '/assets/journal/journal_green_warehouse.jpg',
      title: 'Tạp chí: Kho bảo quản Nhân xanh chuẩn độ ẩm & GrainPro',
      altText: 'Kho lưu trữ bao đay cà phê nhân xanh đặc sản với lót GrainPro chống ẩm',
    },
    {
      filename: 'journal_latte_art_milk.jpg',
      url: '/assets/journal/journal_latte_art_milk.jpg',
      title: 'Tạp chí: Cân bằng Espresso & Nghệ thuật tạo bọt sữa',
      altText: 'Barista rót sữa tạo hình Rosetta vào tách gốm xanh ngọc trên nền Espresso',
    },
    {
      filename: 'journal_farmer_harvest.jpg',
      url: '/assets/journal/journal_farmer_harvest.jpg',
      title: 'Tạp chí: Người nông dân Tây Nguyên thu hái chín đỏ',
      altText: 'Nông dân Tây Nguyên hái chọn lọc quả cà phê chín đỏ vào gùi tre lúc bình minh',
    },
    {
      filename: 'journal_traceability_lot.jpg',
      url: '/assets/journal/journal_traceability_lot.jpg',
      title: 'Tạp chí: Hồ sơ Truy xuất Nguồn gốc & Mẫu thử Lô hạt',
      altText: 'Lọ thủy tinh mẫu nhân xanh, hạt rang và thẻ truy xuất lô cà phê đặc sản',
    },
    {
      filename: 'journal_climate_highlands.jpg',
      url: '/assets/journal/journal_climate_highlands.jpg',
      title: 'Tạp chí: Đồi Cà phê Cao nguyên, Sương sớm & Biến đổi Khí hậu',
      altText: 'Đồi cà phê đất đỏ bazan Tây Nguyên ẩn hiện trong sương sớm dưới cây che bóng',
    },
    {
      filename: 'journal_commodity_exchange.jpg',
      url: '/assets/journal/journal_commodity_exchange.jpg',
      title: 'Tạp chí: Chuỗi Giá trị Cà phê & Thương hiệu Đặc sản',
      altText: 'Cân đồng cổ, nhân xanh, hạt rang và tách Espresso thể hiện giá trị cà phê đặc sản',
    },
    {
      filename: 'journal_espresso_crema.jpg',
      url: '/assets/journal/journal_espresso_crema.jpg',
      title: 'Tạp chí: Chiết xuất Espresso Bottomless & Lớp Crema Vằn Hổ',
      altText: 'Chiết xuất Espresso không đáy tạo dòng chảy mật ong và lớp crema vằn hổ',
    },
  ];
  const insertEditorialAsset = db.prepare(`
    INSERT OR IGNORE INTO media_assets (filename, url, title, alt_text, mime_type, size_bytes, source_type)
    VALUES (?, ?, ?, ?, 'image/jpeg', ?, 'uploaded')
  `);
  for (const asset of editorialJournalLibraryAssets) {
    let sizeBytes = 0;
    try {
      const fullPath = path.resolve(process.cwd(), 'public', asset.url.replace(/^\//, ''));
      if (fs.existsSync(fullPath)) {
        sizeBytes = fs.statSync(fullPath).size;
      }
    } catch {
      sizeBytes = 0;
    }
    insertEditorialAsset.run(asset.filename, asset.url, asset.title, asset.altText, sizeBytes);
  }

  // 11c. Assign 80/80 100% unique real-photo cover images across all Coffee Journal articles (B001–B080; never overwrites cms_edited rows)
  const diverseJournalImageMap: Record<string, string> = {
    'understanding-cbu-washed-process-in-vietnam': 'journal_cbu_washed',
    'culi-peaberry-morphology-explained': 'journal_culi_peaberry',
    'vietnamese-phin-and-espresso-precision': 'journal_phin_espresso',
    'nghe-thuat-pha-phin-viet-nam-chuan-roar': 'journal_phin_ritual',
    'hanh-trinh-arabica-cau-dat-1500m': 'journal_caudat_arabica',
    'phan-biet-natural-honey-va-cbu-washed': 'journal_coffee_processes',
    'bi-quyet-chon-hat-rang-s18-cho-quan-espresso': 'journal_s18_roastery',
    '7-ca-tinh-roar-va-gu-thuong-thuc-cua-ban': 'journal_tasting_archetypes',
    'van-hoa-cold-brew-va-qua-tang-ca-phe-cao-cap': 'journal_coldbrew_gifting',
    'nhiet-do-va-do-am-len-men-hat-nhan-xanh': 'journal_defect_sorting',
    'quy-trinh-tach-vo-xat-nhot-cbu-khep-kin': 'green_robusta_cbu',
    'robusta-tr4-tr9-va-arabica-catimor-bourbon-viet-nam': 'product_robusta_house',
    'tieu-chuan-sang-s14-s16-s18-trong-thuong-mai': 'robusta_s18_beans',
    'ty-le-bloom-chiet-xuat-va-can-bang-do-chua-ngot': 'journal_degassing_bloom',
    'kien-truc-tang-huong-espresso-crema-va-ristretto': 'journal_espresso_crema',
    'phan-ung-maillard-va-first-crack-trong-rang-ca-phe': 'product_roasting_drum_clean',
    'nhan-dien-ca-phe-rang-moc-100-phan-tram': 'journal_roast_degrees',
    'tho-nhuong-dat-do-bazan-dak-lak-va-dak-nong': 'origin_central_highlands',
    'arabica-tay-bac-son-la-dien-bien-va-mang-den': 'journal_climate_highlands',
    'hanh-trinh-ca-phe-tu-ethiopia-den-viet-nam': 'journal_ethiopia_heritage',
    'cay-ca-phe-cau-tao-sinh-truong-va-vong-doi': 'journal_coffee_botany',
    'arabica-robusta-va-nhung-loai-ca-phe-tren-the-gioi': 'product_arabica_selection',
    'ban-do-ca-phe-the-gioi-cac-quoc-gia-va-vung-trong': 'green_arabica_honey',
    'do-cao-vung-trong-va-cac-giong-ca-phe-tren-the-gioi': 'arabica_s18_cbu_beans',
    'tu-hoa-den-hat-hanh-trinh-hinh-thanh-chat-luong': 'green_culi_natural',
    'giai-ma-huong-vi-ca-phe-tu-huong-thom-den-hau-vi': 'journal_cupping_lab',
    'mua-vu-ca-phe-thu-hoach-chon-loc-va-chat-luong': 'hero_highland_harvest_banner',
    'nguoi-trong-ca-phe-nen-tang-cua-mot-ly-ca-phe-tot': 'journal_farmer_harvest',
    'loi-hat-ca-phe-nhan-xanh-nhin-hat-doan-chat-luong': 'product_green_coffee_beans',
    'cupping-cach-chuyen-gia-danh-gia-chat-luong-ca-phe': 'merch_roar_mug',
    'light-medium-dark-roast-ba-cap-do-rang-khac-nhau-the-nao': 'roasted_dam_bold',
    'ca-phe-sau-khi-rang-degassing-co2-va-thoi-diem-pha': 'roar_bean_arabica_cbu',
    'nghe-thuat-phoi-tron-ca-phe-tao-nen-mot-ban-sac': 'product_signature_reserve',
    'ca-phe-sua-da-bieu-tuong-van-hoa-ca-phe-viet': 'journal_sua_da_culture',
    'doc-vi-ca-phe-huong-vi-body-va-hau-vi-trong-thuc-hanh': 'roasted_arabica_selection',
    'anaerobic-carbonic-maceration-va-phuong-phap-so-che-moi': 'journal_anaerobic_ferment',
    'bao-quan-ca-phe-nhan-xanh-tu-kho-hang-den-on-dinh-lau-dai': 'journal_green_warehouse',
    'ma-tran-rang-ca-phe-giong-so-che-va-chien-luoc-nhiet': 'roasted_signature_reserve',
    'tu-hat-den-tach-kiem-soat-chat-luong-sau-rang': 'roasted_espresso_gold',
    'phoi-tron-robusta-va-arabica-khoa-hoc-cua-su-can-bang': 'hero_signature_reserve_banner',
    'xay-dung-dai-san-pham-ca-phe-tu-nguyen-lieu-den-khau-vi': 'journal_commodity_exchange',
    'nuoc-pha-ca-phe-do-cung-khoang-chat-va-huong-vi': 'journal_water_chemistry',
    'tu-ca-phe-den-den-ca-phe-sua-cach-can-bang-huong-vi': 'journal_latte_art_milk',
    'chuoi-gia-tri-ca-phe-tu-nong-dan-den-nguoi-thuong-thuc': 'contact_icon_export_chill',
    'truy-xuat-nguon-goc-minh-bach-hanh-trinh-hat-ca-phe': 'journal_traceability_lot',
    'ca-phe-ben-vung-nuoc-dat-khi-hau-va-sinh-ke': 'journal_sustainable_farm',
    'bien-doi-khi-hau-va-tuong-lai-vung-trong-ca-phe': 'green_arabica_natural',
    'thi-truong-ca-phe-tu-gia-hang-hoa-den-gia-tri-thuong-hieu': 'contact_roastery_hero_chill',
    'tuong-lai-ca-phe-viet-nam-chat-luong-cong-nghe-va-ban-sac': 'hero_roar_coffee',
    'roar-coffee-khoi-ban-linh-dam-chat-rieng': 'product_brewing_ritual',
    // Pillar 11–14 (B051–B080)
    'co-xay-va-luoi-xay-flat-burr-vs-conical-burr': 'journal_burr_grinder',
    'moka-pot-khoa-hoc-ap-suat-hoi-va-cach-pha-khong-khet': 'journal_moka_aeropress',
    'aeropress-standard-va-inverted-cong-thuc-da-nang': 'studio_roar_phin',
    'syphon-ca-phe-chan-khong-va-nghe-thuat-nhiet-dong-luc': 'journal_syphon_pourover',
    'kalita-wave-vs-hario-v60-va-chemex-chon-pheu-pour-over': 'product_owl_roast',
    'french-press-ngam-u-sach-can-va-toi-uu-body': 'journal_french_press_lab',
    'ca-phe-phin-giay-drip-bag-khoa-hoc-chiet-xuat-10g': 'drip_gu_viet_box10',
    'tds-extraction-yield-va-khuc-xa-ke-trong-pha-che': 'studio_roar_mug',
    'channeling-wdt-rdt-va-ky-thuat-nen-puck-espresso': 'roasted_espresso',
    'pre-infusion-va-ap-suat-6-bar-vs-9-bar-trong-espresso': 'roar_espresso_pack',
    'nhiet-do-nuoc-pha-ca-phe-cho-light-medium-va-dark-roast': 'roar_espresso_gold_pack',
    'khoa-hoc-caffeine-adenosine-va-thoi-diem-vang-uong-ca-phe': 'merch_roar_thermos',
    'ca-phe-va-hieu-suat-the-thao-chay-bo-tap-luyen': 'snacks_granola_bars',
    'chat-chong-oxy-hoa-chlorogenic-acid-va-polyphenol-ca-phe': 'green_arabica_cbu',
    'uong-ca-phe-khong-bi-say-con-cao-va-cach-can-bang-da-day': 'instant_gold_chill',
    'ca-phe-decaf-swiss-water-va-co2-sieu-toi-han': 'green_culi_cbu',
    'ket-hop-ca-phe-va-hat-dinh-duong-can-bang-nang-luong': 'nuts_cafe_pairing_flight_roar',
    'ca-phe-muoi-hue-hoa-hoc-vi-man-lam-diu-vi-dang': 'instant_salted_coffee_chill',
    'ca-phe-trung-ha-noi-ky-thuat-danh-bong-khong-tanh': 'journal_egg_coffee_hanoi',
    'bac-xiu-sai-gon-ty-le-ba-tang-sua-va-ban-sac-cho-lon': 'instant_3in1_box_chill',
    'cold-brew-nitro-va-u-lanh-trai-cay-nhiet-doi': 'snacks_dried_mango',
    'dirty-espresso-nghe-thuat-soc-nhiet-sua-lanh-va-ristretto': 'journal_dirty_nitro_coffee',
    'cacao-mocha-phoi-hop-bot-cacao-nguyen-chat-va-espresso': 'cacao_pure_powder',
    'bao-quan-ca-phe-rang-xay-van-1-chieu-oxy-hoa-va-do-am': 'roar_dam_bold_pack',
    'bao-tri-ve-sinh-may-pha-espresso-va-may-xay-giu-huong-sach': 'contact_icon_horeca_chill',
    'tinh-cost-cogs-mot-ly-ca-phe-chuan-cho-chu-quan-moi-mo': 'contact_icon_retail_chill',
    'fine-robusta-vs-specialty-arabica-chon-hat-cho-menu-signature': 'robusta_s18_cbu_beans',
    'giong-ca-phe-quy-geisha-pacamara-typica-va-liberica-mit': 'culi_s18_beans',
    'doc-nhan-bao-bi-ca-phe-chuyen-nghiep-agtron-ngay-rang-coa': 'roar_signature_reserve_pack',
    'mo-hinh-rang-gia-cong-oem-va-xay-dung-thuong-hieu-ca-phe-rieng': 'product_dragon_roast',
  };
  const updateJournalImgIfNotEdited = db.prepare(
    'UPDATE journal_articles SET image_key = ? WHERE slug = ? AND COALESCE(cms_edited, 0) = 0 AND image_key != ?'
  );
  for (const [slug, imgKey] of Object.entries(diverseJournalImageMap)) {
    updateJournalImgIfNotEdited.run(imgKey, slug, imgKey);
  }

  // 12. Normalize legacy Coffee Journal categories to the 5 canonical categories
  const categoryNormalizationMap: Record<string, string> = {
    Brewing: 'Brewing techniques',
    Origins: 'Coffee origins',
    Quality: 'Coffee processing',
    'B2B & HORECA': 'Coffee knowledge',
    Culture: 'Coffee knowledge',
    Lifestyle: 'Coffee knowledge',
  };
  const updateCatStmt = db.prepare('UPDATE journal_articles SET category = ? WHERE category = ?');
  for (const [legacyCat, canonicalCat] of Object.entries(categoryNormalizationMap)) {
    updateCatStmt.run(canonicalCat, legacyCat);
  }

  // 13. Seed Interactive Mini-Game configs, rewards (idempotent per game_key), and configurable check-in schedule
  const insertCfg = db.prepare(`
    INSERT OR IGNORE INTO game_configs (
      game_key, title_vi, title_en, subtitle_vi, subtitle_en,
      daily_free_plays, extra_play_cost_points, min_score_to_win, active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const cfg of DEFAULT_GAME_CONFIGS) {
    insertCfg.run(
      cfg.game_key,
      cfg.title_vi,
      cfg.title_en,
      cfg.subtitle_vi,
      cfg.subtitle_en,
      cfg.daily_free_plays,
      cfg.extra_play_cost_points,
      cfg.min_score_to_win,
      cfg.active
    );
  }

  const countRewardsByKeyStmt = db.prepare('SELECT COUNT(*) as c FROM game_rewards WHERE game_key = ?');
  const insertReward = db.prepare(`
    INSERT INTO game_rewards (
      game_key, slot_order, label_vi, label_en, description_vi, description_en,
      reward_type, reward_value, min_order_value, max_discount,
      gift_product_id, gift_product_slug, gift_product_name_vi, gift_product_name_en, gift_product_variant, gift_image_key,
      weight, stock_total, stock_remaining, color_hex, badge_vi, badge_en, active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const prodBySlug = db.prepare('SELECT id FROM products WHERE slug = ?');
  const seededKeys = new Set<string>();
  for (const rw of DEFAULT_GAME_REWARDS) {
    if (!seededKeys.has(rw.game_key)) {
      const existingCount = (countRewardsByKeyStmt.get(rw.game_key) as { c: number }).c;
      if (existingCount > 0) continue;
      seededKeys.add(rw.game_key);
    }
    let resolvedProdId = rw.gift_product_id;
    if (rw.gift_product_slug) {
      const matchedProd = prodBySlug.get(rw.gift_product_slug) as { id: number } | undefined;
      if (matchedProd) resolvedProdId = matchedProd.id;
    }
    insertReward.run(
      rw.game_key,
      rw.slot_order,
      rw.label_vi,
      rw.label_en,
      rw.description_vi,
      rw.description_en,
      rw.reward_type,
      rw.reward_value,
      rw.min_order_value,
      rw.max_discount,
      resolvedProdId,
      rw.gift_product_slug,
      rw.gift_product_name_vi,
      rw.gift_product_name_en,
      rw.gift_product_variant,
      rw.gift_image_key,
      rw.weight,
      rw.stock_total,
      rw.stock_remaining,
      rw.color_hex,
      rw.badge_vi,
      rw.badge_en,
      rw.active
    );
  }

  // One-time upgrade for existing DBs that still have identical legacy boilerplate rewards on extended games
  const diverseMigDone = db
    .prepare("SELECT value FROM site_settings WHERE key = 'game_rewards_diverse_v2'")
    .get() as { value: string } | undefined;
  if (!diverseMigDone) {
    const getRowsByKey = db.prepare('SELECT label_vi, reward_type, slot_order FROM game_rewards WHERE game_key = ?');
    const deleteByKey = db.prepare('DELETE FROM game_rewards WHERE game_key = ?');
    const groupedDefaults = new Map<string, typeof DEFAULT_GAME_REWARDS>();
    for (const rw of DEFAULT_GAME_REWARDS) {
      const list = groupedDefaults.get(rw.game_key) || [];
      list.push(rw);
      groupedDefaults.set(rw.game_key, list);
    }

    for (const [gKey, defRows] of groupedDefaults.entries()) {
      const existingRows = getRowsByKey.all(gKey) as Array<{ label_vi: string; reward_type: string; slot_order: number }>;
      if (isLegacyBoilerplateRewardSet(existingRows)) {
        deleteByKey.run(gKey);
        for (const rw of defRows) {
          let resolvedProdId = rw.gift_product_id;
          if (rw.gift_product_slug) {
            const matchedProd = prodBySlug.get(rw.gift_product_slug) as { id: number } | undefined;
            if (matchedProd) resolvedProdId = matchedProd.id;
          }
          insertReward.run(
            rw.game_key,
            rw.slot_order,
            rw.label_vi,
            rw.label_en,
            rw.description_vi,
            rw.description_en,
            rw.reward_type,
            rw.reward_value,
            rw.min_order_value,
            rw.max_discount,
            resolvedProdId,
            rw.gift_product_slug,
            rw.gift_product_name_vi,
            rw.gift_product_name_en,
            rw.gift_product_variant,
            rw.gift_image_key,
            rw.weight,
            rw.stock_total,
            rw.stock_remaining,
            rw.color_hex,
            rw.badge_vi,
            rw.badge_en,
            rw.active
          );
        }
      } else if (existingRows.length > 0 && existingRows.length < defRows.length) {
        const existingSlots = new Set(existingRows.map((r) => Number(r.slot_order || 0)));
        for (const rw of defRows) {
          if (existingSlots.has(Number(rw.slot_order || 0))) continue;
          let resolvedProdId = rw.gift_product_id;
          if (rw.gift_product_slug) {
            const matchedProd = prodBySlug.get(rw.gift_product_slug) as { id: number } | undefined;
            if (matchedProd) resolvedProdId = matchedProd.id;
          }
          insertReward.run(
            rw.game_key,
            rw.slot_order,
            rw.label_vi,
            rw.label_en,
            rw.description_vi,
            rw.description_en,
            rw.reward_type,
            rw.reward_value,
            rw.min_order_value,
            rw.max_discount,
            resolvedProdId,
            rw.gift_product_slug,
            rw.gift_product_name_vi,
            rw.gift_product_name_en,
            rw.gift_product_variant,
            rw.gift_image_key,
            rw.weight,
            rw.stock_total,
            rw.stock_remaining,
            rw.color_hex,
            rw.badge_vi,
            rw.badge_en,
            rw.active
          );
        }
      }
    }

    db.prepare("INSERT OR REPLACE INTO site_settings (key, value) VALUES ('game_rewards_diverse_v2', '1')").run();
  }

  // Seed Neighbor Pass (-12%) & Visual QR Invite (-15%) promotions idempotently
  const seedNeighborInvitePromo = db.prepare(`
    INSERT OR IGNORE INTO promotions (
      code, title_vi, title_en, description_vi, description_en,
      promo_type, discount_type, discount_value, max_discount, min_order_value,
      eligible_category, start_date, end_date, usage_limit, used_count,
      per_customer_limit, combinable, member_only, min_tier, terms_vi, terms_en, active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 0, 0, '', ?, ?, 1)
  `);
  seedNeighborInvitePromo.run(
    'ROARNEIGHBOR12',
    'Đặc quyền Thẻ Hàng Xóm ROAR (-12% + Freeship 0₫)',
    'ROAR Neighbor Pass Exclusive (-12% + 0₫ Delivery)',
    'Giảm ngay 12% tối đa 200.000₫ cùng miễn phí giao hàng 0₫ cho chủ Thẻ Hàng Xóm ROAR.',
    'Enjoy 12% off up to 200,000 VND plus 0 VND shipping for ROAR Neighbor Pass holders.',
    'member',
    'percent',
    12,
    200000,
    150000,
    'all',
    '2025-01-01',
    '2028-12-31',
    50000,
    50,
    'Áp dụng cho chủ Thẻ Hàng Xóm ROAR, đơn từ 150.000₫.',
    'Valid for ROAR Neighbor Pass holders on orders from 150,000 VND.'
  );
  seedNeighborInvitePromo.run(
    'ROARINVITE15',
    'Quà Chào Mừng Thành Viên Mới Qua QR Mời Bạn (-15%)',
    'Visual QR Member Invite Welcome (-15% Off)',
    'Giảm ngay 15% tối đa 150.000₫ cho thành viên mới đăng ký qua thẻ QR mời bạn F1.',
    '15% off up to 150,000 VND for new members onboarded via Visual QR F1 referral.',
    'referral',
    'percent',
    15,
    150000,
    200000,
    'all',
    '2025-01-01',
    '2028-12-31',
    50000,
    2,
    'Áp dụng cho đơn hàng từ 200.000₫ dành cho thành viên đăng ký qua mã QR mời bạn.',
    'Valid on orders from 200,000 VND for members joining via QR referral.'
  );

  // Standardize ALL coffee product names to "<Tên loại cà phê> + <Tên sản phẩm>" & sync snapshot
  const coffeeNamingFlag = db.prepare("SELECT value FROM site_settings WHERE key = 'coffee_product_naming_v2'").get() as
    | { value: string }
    | undefined;
  if (!coffeeNamingFlag) {
    const coffeeRows = db
      .prepare(
        "SELECT id, slug, category, name_vi, name_en FROM products WHERE category IN ('roasted', 'roasted_beans', 'instant', 'drip_bag', 'green_bean')"
      )
      .all() as Array<{ id: number; slug: string; category: string; name_vi: string; name_en: string }>;
    const updateProdName = db.prepare('UPDATE products SET name_vi = ?, name_en = ? WHERE id = ?');
    let updatedCount = 0;
    for (const row of coffeeRows) {
      const normalized = standardizeCoffeeProductName(row);
      if (normalized.name_vi !== row.name_vi || normalized.name_en !== row.name_en) {
        updateProdName.run(normalized.name_vi, normalized.name_en, row.id);
        updatedCount += 1;
      }
    }
    db.prepare("INSERT OR REPLACE INTO site_settings (key, value) VALUES ('coffee_product_naming_v2', '1')").run();
    if (updatedCount > 0) {
      try {
        exportCmsSnapshotToDisk(db);
      } catch {
        // ignore snapshot write issues on read-only FS
      }
    }
  }

  // One-time seed & backfill for multi-category products (e.g., ROAR Espresso & Espresso Gold in both roasted + roasted_beans)
  const multiCatSeedFlag = db.prepare("SELECT value FROM site_settings WHERE key = 'multi_category_products_v1'").get() as
    | { value: string }
    | undefined;
  if (!multiCatSeedFlag) {
    const updateCats = db.prepare('UPDATE products SET categories_json = ? WHERE slug = ?');
    for (const [slug, cats] of Object.entries(DEFAULT_MULTI_CATEGORY_SLUGS)) {
      updateCats.run(JSON.stringify(cats), slug);
    }
    const emptyRows = db
      .prepare("SELECT id, category FROM products WHERE categories_json IS NULL OR TRIM(categories_json) = '' OR TRIM(categories_json) = '[]'")
      .all() as Array<{ id: number; category: string }>;
    const backfillCat = db.prepare('UPDATE products SET categories_json = ? WHERE id = ?');
    for (const r of emptyRows) {
      backfillCat.run(JSON.stringify([r.category]), r.id);
    }
    db.prepare("INSERT OR REPLACE INTO site_settings (key, value) VALUES ('multi_category_products_v1', '1')").run();
    try {
      exportCmsSnapshotToDisk(db);
    } catch {
      // ignore snapshot write issues on read-only FS
    }
  }

  const checkinScheduleRow = db.prepare("SELECT key FROM site_settings WHERE key = 'checkin_schedule_json'").get();
  if (!checkinScheduleRow) {
    db.prepare('INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)').run(
      'checkin_schedule_json',
      JSON.stringify(DEFAULT_CHECKIN_SCHEDULE)
    );
  }

  // 14. Seed ROAR Candy Saga News, Official Starter Guilds & Transparent Auction Lots
  const newsCnt = (db.prepare('SELECT COUNT(*) as c FROM game_news_posts').get() as { c: number }).c;
  if (newsCnt === 0) {
    const insertNews = db.prepare(`
      INSERT INTO game_news_posts (title_vi, title_en, summary_vi, summary_en, body_vi, body_en, tag, pinned)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertNews.run(
      'Khai Mở Mùa Giải Candy Saga Season 1 · Đường Đua Cao Nguyên',
      'Candy Saga Season 1 Launch · Highland Sugar Sprint',
      'Cập nhật đổi kẹo 8 hướng & đổi chéo, sấm sét liên hoàn, đấu PvP thời gian thực và Bảng Xếp Hạng Mùa với phần thưởng Xu & điểm ROAR.',
      'Featuring 8-way diagonal swaps, lightning cascades, real-time WebSocket PvP duels, and Seasonal Honor Leaderboard prizes.',
      'Chào mừng các thành viên ROAR CLUB bước vào Mùa Giải 1 của ROAR Candy Saga! Người chơi có thể ghép kẹo theo 8 hướng (bao gồm cả đường chéo), kích hoạt Bom Cầu Vồng và Sấm Sét Liên Hoàn, gia nhập Bang Hội, đấu giá vật phẩm minh bạch và đua Top mùa giải.',
      'Welcome to Season 1 of ROAR Candy Saga! Swap candies in all 8 directions including diagonals, trigger Rainbow Bombs & Chain Lightning, join Guilds, bid on transparent auctions, and climb seasonal honor tiers.',
      'season',
      1
    );
    insertNews.run(
      'Sự Kiện Đấu Giá Minh Bạch & Nhiệm Vụ Tuần Chính Thức Mở Cửa',
      'Transparent Item Auction & Weekly Quests Now Live',
      'Hoàn thành nhiệm vụ tuần để nhận Xu & điểm ROAR, hoặc tham gia đấu giá gói Booster & Skin độc quyền theo thời gian thực.',
      'Complete weekly quests for Coins & ROAR points or bid transparently in real time on booster packs and exclusive skins.',
      'Mọi lượt đặt giá trên sàn Đấu Giá ROAR được ghi nhận theo thời gian thực và hoàn Xu tự động ngay lập tức khi có người trả giá cao hơn. Toàn bộ tiến trình game của bạn được tự động sao lưu định kỳ trên Cloud.',
      'All bids on the ROAR Auction House settle atomically with instant outbid coin refunds. Your game levels across all titles are automatically backed up to the cloud.',
      'event',
      0
    );
    insertNews.run(
      'Nâng Cấp Bảo Mật Tài Khoản Với Xác Thực Hai Lớp (2FA)',
      'Enhanced Account Security with Two-Factor Authentication (2FA)',
      'Kích hoạt 2FA TOTP (Google Authenticator / Authy) trong Tài khoản để bảo vệ ví điểm ROAR, Xu và vật phẩm đấu giá.',
      'Enable TOTP 2FA in Account Settings to protect your ROAR points wallet, coins, and auction assets.',
      'Hỗ trợ chuẩn RFC 6238 (6 chữ số mỗi 30 giây) kèm 8 mã khôi phục dự phòng một lần giúp bảo vệ tài khoản tuyệt đối trên mọi thiết bị.',
      'Built on RFC 6238 6-digit TOTP codes plus 8 single-use recovery backup codes for cross-device account protection.',
      'security',
      0
    );
  }

  const guildCnt = (db.prepare('SELECT COUNT(*) as c FROM guilds').get() as { c: number }).c;
  if (guildCnt === 0) {
    const adminRow = db.prepare("SELECT id FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1").get() as { id: number } | undefined;
    const memberRow = db.prepare("SELECT id FROM users WHERE email = 'member@roarcoffee.vn'").get() as { id: number } | undefined;
    const g1 = db
      .prepare(
        `INSERT INTO guilds (name, tag, description, emblem_color, emblem_icon, leader_id, total_score, member_count)
         VALUES (?, ?, ?, ?, ?, ?, 4850, 1)`
      )
      .run('ROAR Highland Knights', 'ROAR', 'Bang hội chính thức dành cho tín đồ cà phê Tây Nguyên & cao thủ Candy Saga.', '#00552B', '🦁', adminRow?.id || null);
    if (adminRow) {
      db.prepare("INSERT OR IGNORE INTO guild_members (guild_id, user_id, role, contribution_score) VALUES (?, ?, 'leader', 4850)").run(
        Number(g1.lastInsertRowid),
        adminRow.id
      );
    }
    const g2 = db
      .prepare(
        `INSERT INTO guilds (name, tag, description, emblem_color, emblem_icon, leader_id, total_score, member_count)
         VALUES (?, ?, ?, ?, ?, ?, 3200, 1)`
      )
      .run('Cau Dat Thunder Guild', 'THDR', 'Đội đua Top Sấm Sét 8 Hướng & PvP Thời Gian Thực.', '#6D28D9', '⚡', memberRow?.id || null);
    if (memberRow) {
      db.prepare("INSERT OR IGNORE INTO guild_members (guild_id, user_id, role, contribution_score) VALUES (?, ?, 'leader', 3200)").run(
        Number(g2.lastInsertRowid),
        memberRow.id
      );
    }
  }

  const aucCnt = (db.prepare("SELECT COUNT(*) as c FROM auction_listings WHERE status = 'active'").get() as { c: number }).c;
  if (aucCnt === 0) {
    const endsSoon = new Date(Date.now() + 72 * 3600000).toISOString().slice(0, 19).replace('T', ' ');
    const insertAuc = db.prepare(`
      INSERT INTO auction_listings (seller_id, item_type, item_key, title_vi, title_en, starting_price, current_bid, bid_count, status, ends_at)
      VALUES (NULL, ?, ?, ?, ?, ?, ?, 0, 'active', ?)
    `);
    insertAuc.run(
      'booster_pack',
      'mega_thunder_pack',
      'Gói Siêu Hỗ Trợ (3 Búa Kẹo + 2 Bom Cầu Vồng + 3 Đổi 8 Hướng)',
      'Mega Booster Bundle (3 Hammers + 2 Color Bombs + 3 8-Way Switchers)',
      60,
      60,
      endsSoon
    );
    insertAuc.run(
      'skin_voucher',
      'thunder_panther',
      'Trang Phục Độc Quyền: Báo Đen Sấm Sét (Lôi Kích +25%)',
      'Exclusive Skin: Thunder Black Panther (+25% Lightning)',
      120,
      120,
      endsSoon
    );
    insertAuc.run(
      'booster_pack',
      'moves5_pack',
      'Bộ 5 Vé +5 Lượt Đi Kẹo Ngọt Cao Cấp',
      '5x Extra +5 Moves Saga Pack',
      45,
      45,
      endsSoon
    );
  }

  // Seed Cube Away 3D profiles for existing member/staff records if none exist yet
  const cubeProfilesCount = (db.prepare('SELECT COUNT(*) as c FROM cubeaway_profiles').get() as { c: number }).c;
  if (cubeProfilesCount === 0) {
    const existingUsers = db.prepare('SELECT id FROM users ORDER BY id ASC LIMIT 6').all() as Array<{ id: number }>;
    const starterPresets = [
      { badge: 'black-panther', lvl: 6, maxLvl: 9, score: 3420, xp: 180, coins: 260, skin: 'roar_gold' },
      { badge: 'eagle', lvl: 5, maxLvl: 7, score: 2650, xp: 120, coins: 190, skin: 'arcade' },
      { badge: 'tiger', lvl: 4, maxLvl: 6, score: 1980, xp: 90, coins: 150, skin: 'cyber_neon' },
    ];
    existingUsers.forEach((u, idx) => {
      const p = starterPresets[idx % starterPresets.length];
      db.prepare(`
        INSERT OR IGNORE INTO cubeaway_profiles (
          user_id, avatar_badge, xp, level, coins, current_level, max_level, total_score, levels_cleared, active_skin, unlocked_skins_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        u.id,
        p.badge,
        p.xp,
        p.lvl,
        p.coins,
        p.maxLvl,
        p.maxLvl,
        p.score,
        Math.max(1, p.maxLvl - 1),
        p.skin,
        JSON.stringify(p.skin === 'arcade' ? ['arcade'] : ['arcade', p.skin])
      );
    });
  }

  // 14. Seed 16 new retail Coffee & Highland Pepper lines idempotently
  const insertRetailProduct = db.prepare(`
    INSERT OR IGNORE INTO products (
      slug, sku, barcode, category, sub_category, name_vi, name_en, subtitle_vi, subtitle_en,
      description_vi, description_en, coffee_type, blend_summary_vi, blend_summary_en, blend_public,
      roast_profile_vi, roast_profile_en, tasting_notes_vi, tasting_notes_en,
      brewing_methods_json, variants_json, pricing_tiers_json, packaging_options_json,
      price_vnd, price_usd, inventory, moq, status, is_demo_data,
      mascot_slug, screen_size, processing_method, origin_region,
      harvest_year, moisture_content, density, defect_info, grading_spec,
      image_key, gallery_images_json, featured
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, '[]', ?, ?, ?, ?, ?, 'active', 0, ?, ?, ?, ?, ?, ?, 'N/A', 'Kiểm soát sạch tạp chất', ?, ?, '[]', ?)
  `);

  for (const item of RETAIL_NEW_LINES_SEEDS) {
    const priceUsd = Math.round((item.price_vnd / activeVcbRate) * 100) / 100;
    const variants = [{ label: item.variant_label, priceVnd: item.price_vnd, priceUsd }];
    insertRetailProduct.run(
      item.slug,
      item.sku,
      item.barcode,
      item.category,
      item.sub_category,
      item.name_vi,
      item.name_en,
      item.subtitle_vi,
      item.subtitle_en,
      item.description_vi,
      item.description_en,
      item.coffee_type,
      item.blend_summary_vi,
      item.blend_summary_en,
      item.roast_profile_vi,
      item.roast_profile_en,
      item.tasting_notes_vi,
      item.tasting_notes_en,
      JSON.stringify(item.brewing_methods),
      JSON.stringify(variants),
      JSON.stringify([item.unit_pack_label]),
      item.price_vnd,
      priceUsd,
      item.inventory,
      item.moq,
      item.mascot_slug,
      item.screen_size,
      item.processing_method,
      item.origin_region,
      item.harvest_year,
      item.moisture_content,
      item.grading_spec,
      item.image_key,
      item.featured
    );
  }

  // 15. Upgrade pepper & instant coffee image_keys to photorealistic & chill studio photography
  const retailPhotoUpgrades: Array<[string, string, string[]]> = [
    ['ca-phe-hoa-tan-3in1-hop-10-goi', 'instant_3in1_box_chill', ['/assets/instant/instant-silver.jpg', 'product_instant_silver_gold']],
    ['ca-phe-hoa-tan-3in1-tui-45-goi', 'instant_3in1_pouch_45_chill', ['/assets/instant/instant-gold.jpg', 'product_instant_silver_gold']],
    ['ca-phe-muoi-hop-10-goi', 'instant_salted_coffee_chill', ['product_instant_silver_gold', '/assets/instant/instant-gold.jpg']],
    ['tieu-den-xay-45g', 'pepper_ground_black_jar', ['/assets/pepper/tieu-den-xay.svg']],
    ['tieu-den-xay-90g', 'pepper_ground_black_jar', ['/assets/pepper/tieu-den-xay.svg']],
    ['tieu-den-so-45g', 'pepper_hulled_white_jar', ['/assets/pepper/tieu-den-so.svg']],
    ['tieu-den-so-90g', 'pepper_hulled_white_jar', ['/assets/pepper/tieu-den-so.svg']],
    ['tieu-den-hat-coi-xay-70g', 'pepper_black_grinder_jar', ['/assets/pepper/tieu-den-coi-xay.svg']],
    ['tieu-so-hat-coi-xay-70g', 'pepper_white_grinder_jar', ['/assets/pepper/tieu-so-coi-xay.svg']],
  ];
  for (const [slug, nextKey, legacyList] of retailPhotoUpgrades) {
    const row = db.prepare('SELECT id, image_key FROM products WHERE slug = ?').get(slug) as { id: number; image_key: string } | undefined;
    if (row && (!row.image_key || legacyList.includes(row.image_key))) {
      db.prepare('UPDATE products SET image_key = ? WHERE id = ?').run(nextKey, row.id);
    }
  }

  // 15b. Upgrade Instant Coffee products with detailed brand-grade descriptions, specs & finalized variants
  const instantSpecUpgrades: Array<{
    slug: string;
    subtitle_vi: string;
    subtitle_en: string;
    description_vi: string;
    description_en: string;
    coffee_type: string;
    blend_summary_vi: string;
    blend_summary_en: string;
    roast_profile_vi: string;
    roast_profile_en: string;
    tasting_notes_vi: string;
    tasting_notes_en: string;
    brewing_methods_json: string;
    variants_json?: string;
    moq: string;
    is_demo_data: number;
    origin_region: string;
    harvest_year: string;
    moisture_content: string;
    grading_spec: string;
  }> = [
    {
      slug: 'instant-silver-collection',
      subtitle_vi: 'Hòa tan Micro-Ground Robusta & Arabica (15% cà phê thật) · Ít ngọt thanh lịch · 18g/gói',
      subtitle_en: 'Micro-Ground Robusta & Arabica fusion (15% real coffee) · Lighter sweetness · 18g/stick',
      description_vi:
        'Bộ sưu tập cà phê hòa tan Silver trong hộp ngang xanh rừng ép bạc thanh lịch, ứng dụng công nghệ hòa tan kết hợp cà phê rang xay siêu mịn Micro-Ground (15% tổng hàm lượng cà phê từ Robusta Đắk Lắk & Arabica Cầu Đất). Vị đậm rõ, ít ngọt hơn ~15% so với 3in1 phổ thông — chuẩn gu văn phòng hiện đại.',
      description_en:
        'The Instant Silver Collection pairs ROAR COFFEE’s architectural forest-green and brushed-silver box with 15% real coffee (13% soluble extract + 2% micro-ground roasted Dak Lak Robusta & Cau Dat Arabica). ~15% less sweet than standard 3in1 for crisp, coffee-forward daily rituals.',
      coffee_type: 'Micro-Ground Instant Coffee',
      blend_summary_vi: '15% Cà phê thật (13% Hòa tan + 2% Rang xay vi mịn Micro-Ground) · 18g/gói',
      blend_summary_en: '15% Real Coffee (13% Soluble + 2% Micro-Ground Roast) · 18g/stick',
      roast_profile_vi: 'Sấy phun + Nghiền vi mịn Micro-Ground',
      roast_profile_en: 'Spray-Dried + Micro-Ground Roast',
      tasting_notes_vi: 'Đậm rõ vị rang mộc · Hạt dẻ rang · Sô-cô-la đen · Ít ngọt sạch hậu',
      tasting_notes_en: 'Defined roasted depth · Toasted hazelnut · Dark chocolate · Clean lighter sweetness',
      brewing_methods_json: JSON.stringify(['Hot Water (82–88°C)', 'Iced Coffee']),
      variants_json: JSON.stringify([
        { label: 'Hộp 10 gói × 18g (180g)', labelEn: 'Silver Box · 10 Sticks × 18g (180g)', priceVnd: 95000, priceUsd: 3.9 },
        { label: 'Hộp 20 gói × 18g (360g)', labelEn: 'Silver Box · 20 Sticks × 18g (360g)', priceVnd: 175000, priceUsd: 7.2 },
      ]),
      moq: '1 hộp',
      is_demo_data: 0,
      origin_region: 'Đắk Lắk & Cầu Đất (Lâm Đồng), Việt Nam',
      harvest_year: 'Sản xuất mới nhất · HSD 24 tháng',
      moisture_content: '≤ 4.0%',
      grading_spec: 'Hộp ngang ép bạc 10/20 gói stick màng nhôm × 18g · 74 kcal & ~70 mg Caffeine/gói',
    },
    {
      slug: 'instant-gold-collection',
      subtitle_vi: 'Sấy thăng hoa Freeze-Dried -40°C (16,5% Arabica Cầu Đất & Robusta S18) · Gói lớn 20g',
      subtitle_en: '-40°C Freeze-Dried Reserve (16.5% Cau Dat Arabica & S18 Robusta) · Generous 20g/stick',
      description_vi:
        'Tuyệt tác cà phê hòa tan thượng hạng dòng Gold với thiết kế hộp ngang xanh rừng ép vàng Champagne Gold. Ứng dụng công nghệ sấy thăng hoa lạnh sâu -40°C bảo toàn hơn 90% hương thơm tự nhiên của Arabica Cầu Đất và Robusta S18 Honey Đắk Lắk — đậm sâu, thanh tao cho doanh nhân, phòng VIP và quà tặng.',
      description_en:
        'ROAR’s flagship Freeze-Dried Reserve (-40°C) in a forest-green box finished with Champagne Gold metallic accents. Crafted from 16.5% Cau Dat Arabica and S18 Honey Robusta to lock in over 90% of natural aromatics across generous 20g sticks.',
      coffee_type: 'Freeze-Dried Reserve Instant',
      blend_summary_vi: '16,5% Cà phê sấy thăng hoa -40°C (Arabica Cầu Đất & Robusta S18) · 20g/gói',
      blend_summary_en: '16.5% Freeze-Dried Reserve (-40°C Cau Dat Arabica & S18 Robusta) · 20g/stick',
      roast_profile_vi: 'Sấy Thăng Hoa Lạnh Sâu -40°C (Freeze-Dried)',
      roast_profile_en: '-40°C Deep Freeze-Dried Reserve',
      tasting_notes_vi: 'Hương hoa quả thanh · Sô-cô-la đen · Mật ong · Hậu ngọt sâu lắng',
      tasting_notes_en: 'Delicate floral lift · Dark cocoa · Honeyed sweetness · Long velvet finish',
      brewing_methods_json: JSON.stringify(['Hot Water (80–85°C)', 'Iced Coffee', 'Gold Reserve Latte']),
      variants_json: JSON.stringify([
        { label: 'Hộp Gold 10 gói × 20g (200g)', labelEn: 'Gold Box · 10 Sticks × 20g (200g)', priceVnd: 135000, priceUsd: 5.5 },
        { label: 'Hộp Gold 20 gói × 20g (400g)', labelEn: 'Gold Box · 20 Sticks × 20g (400g)', priceVnd: 245000, priceUsd: 9.9 },
      ]),
      moq: '1 hộp',
      is_demo_data: 0,
      origin_region: 'Cầu Đất (Lâm Đồng) & Đắk Lắk, Việt Nam',
      harvest_year: 'Sản xuất mới nhất · HSD 24 tháng',
      moisture_content: '≤ 3.5%',
      grading_spec: 'Hộp ngang ép kim Gold 10/20 gói stick màng nhôm × 20g · 84 kcal & ~80 mg Caffeine/gói',
    },
    {
      slug: 'ca-phe-hoa-tan-3in1-hop-10-goi',
      subtitle_vi: 'Hộp 10 gói × 17g (170g) · 13,5% tinh chất cà phê Tây Nguyên · Tan mịn trong 10 giây',
      subtitle_en: 'Box 10 × 17g (170g) · 13.5% Central Highlands coffee extract · Dissolves in 10 seconds',
      description_vi:
        'Cà Phê Hoà Tan 3in1 ROAR hộp 10 gói × 17g kết hợp 13,5% tinh chất cà phê Robusta Đắk Lắk & Arabica Lâm Đồng sấy phun tầng sôi cùng kem sữa sánh mịn và đường thanh vừa vặn — tan hoàn toàn trong 10 giây, thơm ngon tròn vị cả khi pha nóng lẫn pha đá.',
      description_en:
        'Box of 10 × 17g ROAR 3in1 Instant Coffee sticks uniting 13.5% spray-dried Dak Lak Robusta & Lam Dong Arabica extract with velvety creamer and balanced sweetness — dissolving cleanly in 10 seconds hot or iced.',
      coffee_type: '3in1 Instant Coffee',
      blend_summary_vi: '13,5% Tinh chất cà phê hòa tan Tây Nguyên · 76 kcal & ~60 mg Caffeine/gói 17g',
      blend_summary_en: '13.5% Central Highlands soluble coffee · 76 kcal & ~60 mg caffeine per 17g stick',
      roast_profile_vi: 'Trích ly hồi hương & Sấy phun tầng sôi',
      roast_profile_en: 'Aroma-Recovery Fluidized-Bed Spray-Dried',
      tasting_notes_vi: 'Thơm cà phê rang mộc · Kem sữa sánh mịn · Caramel nhẹ · Hậu ngọt êm',
      tasting_notes_en: 'Roasted aroma · Silky creaminess · Light caramel · Smooth sweet finish',
      brewing_methods_json: JSON.stringify(['Hot Water (80–85°C)', 'Iced Coffee']),
      moq: '1 hộp',
      is_demo_data: 0,
      origin_region: 'Đắk Lắk & Lâm Đồng, Việt Nam',
      harvest_year: 'Sản xuất mới nhất · HSD 18 tháng',
      moisture_content: '≤ 4.0%',
      grading_spec: 'Hộp 10 gói stick màng nhôm × 17g (170g) · Đạt chuẩn VSATTP & ISO 22000',
    },
    {
      slug: 'ca-phe-hoa-tan-3in1-tui-45-goi',
      subtitle_vi: 'Túi lớn 45 gói × 17g (765g) · 13,5% tinh chất cà phê · Tiết kiệm chuẩn gia đình & pantry',
      subtitle_en: '45 × 17g Economy Pouch (765g) · 13.5% coffee extract · Best value for homes & office pantries',
      description_vi:
        'Túi tiết kiệm 45 gói Cà Phê Hoà Tan 3in1 ROAR (45 × 17g · 765g) giữ trọn công thức 13,5% tinh chất cà phê Tây Nguyên thơm đậm hài hòa trong 45 gói stick màng nhôm riêng lẻ khóa hương — lựa chọn kinh tế tối ưu cho gia đình và văn phòng.',
      description_en:
        'Family & office economy pouch containing 45 individually foil-sealed 17g sticks (765g net) of ROAR’s 13.5% Central Highlands 3in1 blend — delivering fresh, creamy Vietnamese coffee daily at lower per-cup cost.',
      coffee_type: '3in1 Instant Coffee',
      blend_summary_vi: 'Túi lớn 45 gói × 17g (765g) · 13,5% Cà phê hòa tan Tây Nguyên · 76 kcal/gói',
      blend_summary_en: '45 × 17g value pouch (765g) · 13.5% Central Highlands soluble coffee · 76 kcal/stick',
      roast_profile_vi: 'Trích ly hồi hương & Sấy phun tầng sôi',
      roast_profile_en: 'Aroma-Recovery Fluidized-Bed Spray-Dried',
      tasting_notes_vi: 'Đậm hương cà phê · Sữa béo hài hòa · Hậu cacao dịu · Pha nóng/đá đều ngon',
      tasting_notes_en: 'Fragrant roast · Velvety milk balance · Soft cocoa finish · Great hot or iced',
      brewing_methods_json: JSON.stringify(['Hot Water (80–85°C)', 'Iced Coffee']),
      moq: '1 túi',
      is_demo_data: 0,
      origin_region: 'Đắk Lắk & Lâm Đồng, Việt Nam',
      harvest_year: 'Sản xuất mới nhất · HSD 18 tháng',
      moisture_content: '≤ 4.0%',
      grading_spec: 'Túi 45 gói stick màng nhôm × 17g (765g) · Hỗ trợ thùng sỉ 12 túi & hóa đơn VAT',
    },
    {
      slug: 'ca-phe-muoi-hop-10-goi',
      subtitle_vi: 'Hộp 10 gói × 18g (180g) · 12,5% Robusta rang đậm & 1,1% muối biển tinh khiết chuẩn vị Huế',
      subtitle_en: 'Box 10 × 18g (180g) · 12.5% dark Robusta & 1.1% pure sea salt · Hue-inspired signature',
      description_vi:
        'Cà Phê Muối ROAR hộp 10 gói × 18g lấy cảm hứng từ thức uống Cố Đô Huế, phối trộn 12,5% tinh chất Robusta rang đậm, bột sữa nguyên kem béo mịn và 1,1% muối biển tinh khiết — làm dịu vị đắng gắt và tôn bật hậu ngọt caramel mằn mặn cuốn hút chỉ sau 10 giây pha.',
      description_en:
        'Inspired by Hue’s iconic Salted Coffee, each generous 18g stick blends 12.5% dark-roasted Robusta extract, whole milk creamer, and 1.1% pure sea salt that softens bitterness and lifts a silky salted-caramel finish in 10 seconds.',
      coffee_type: 'Salted Instant Coffee',
      blend_summary_vi: '12,5% Robusta rang đậm + 1,1% Muối biển tinh khiết · 82 kcal & ~58 mg Caffeine/gói 18g',
      blend_summary_en: '12.5% Dark Robusta + 1.1% Pure Sea Salt · 82 kcal & ~58 mg caffeine per 18g stick',
      roast_profile_vi: 'Chiết xuất Robusta rang đậm & Phối kem muối vi hạt',
      roast_profile_en: 'Dark-Roast Extraction & Micro-Blended Salted Cream',
      tasting_notes_vi: 'Mặn dịu đầu lưỡi · Béo kem bọt mịn · Caramel muối · Hậu ngọt mượt mà',
      tasting_notes_en: 'Subtle sea-salt lift · Silky foam cream · Salted caramel · Smooth sweet finish',
      brewing_methods_json: JSON.stringify(['Hot Water (80–85°C)', 'Iced Coffee']),
      moq: '1 hộp',
      is_demo_data: 0,
      origin_region: 'Tây Nguyên, Việt Nam',
      harvest_year: 'Sản xuất mới nhất · HSD 18 tháng',
      moisture_content: '≤ 4.0%',
      grading_spec: 'Hộp 10 gói stick màng nhôm × 18g (180g) · Đạt chuẩn VSATTP & ISO 22000',
    },
  ];
  for (const up of instantSpecUpgrades) {
    const existing = db.prepare('SELECT id FROM products WHERE slug = ?').get(up.slug) as { id: number } | undefined;
    if (!existing) continue;
    if (up.variants_json) {
      db.prepare(`
        UPDATE products SET
          subtitle_vi = ?, subtitle_en = ?, description_vi = ?, description_en = ?,
          coffee_type = ?, blend_summary_vi = ?, blend_summary_en = ?, blend_public = 1,
          roast_profile_vi = ?, roast_profile_en = ?, tasting_notes_vi = ?, tasting_notes_en = ?,
          brewing_methods_json = ?, variants_json = ?, moq = ?, is_demo_data = ?,
          origin_region = ?, harvest_year = ?, moisture_content = ?, grading_spec = ?
        WHERE id = ?
      `).run(
        up.subtitle_vi, up.subtitle_en, up.description_vi, up.description_en,
        up.coffee_type, up.blend_summary_vi, up.blend_summary_en,
        up.roast_profile_vi, up.roast_profile_en, up.tasting_notes_vi, up.tasting_notes_en,
        up.brewing_methods_json, up.variants_json, up.moq, up.is_demo_data,
        up.origin_region, up.harvest_year, up.moisture_content, up.grading_spec,
        existing.id
      );
    } else {
      db.prepare(`
        UPDATE products SET
          subtitle_vi = ?, subtitle_en = ?, description_vi = ?, description_en = ?,
          coffee_type = ?, blend_summary_vi = ?, blend_summary_en = ?, blend_public = 1,
          roast_profile_vi = ?, roast_profile_en = ?, tasting_notes_vi = ?, tasting_notes_en = ?,
          brewing_methods_json = ?, moq = ?, is_demo_data = ?,
          origin_region = ?, harvest_year = ?, moisture_content = ?, grading_spec = ?
        WHERE id = ?
      `).run(
        up.subtitle_vi, up.subtitle_en, up.description_vi, up.description_en,
        up.coffee_type, up.blend_summary_vi, up.blend_summary_en,
        up.roast_profile_vi, up.roast_profile_en, up.tasting_notes_vi, up.tasting_notes_en,
        up.brewing_methods_json, up.moq, up.is_demo_data,
        up.origin_region, up.harvest_year, up.moisture_content, up.grading_spec,
        existing.id
      );
    }
  }

  // 16. Referral columns on users + unique referral code backfill
  const userColsRef = (db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>).map((c) => c.name);
  if (!userColsRef.includes('referral_code')) {
    db.exec("ALTER TABLE users ADD COLUMN referral_code TEXT DEFAULT ''");
  }
  if (!userColsRef.includes('referred_by_user_id')) {
    db.exec('ALTER TABLE users ADD COLUMN referred_by_user_id INTEGER');
  }
  const usersMissingRef = db.prepare("SELECT id, member_code FROM users WHERE referral_code IS NULL OR TRIM(referral_code) = ''").all() as Array<{ id: number; member_code: string }>;
  for (const u of usersMissingRef) {
    const suffix = String(u.member_code || `U${u.id}`).replace(/[^A-Z0-9]/gi, '').slice(-5).toUpperCase();
    const code = `ROAR-${suffix}${String(u.id).padStart(2, '0')}`;
    db.prepare('UPDATE users SET referral_code = ? WHERE id = ?').run(code, u.id);
  }

  // 17. Upgrade product_reviews with photo + 4-axis sensory taste profile + reward flag
  const reviewCols = (db.prepare('PRAGMA table_info(product_reviews)').all() as Array<{ name: string }>).map((c) => c.name);
  if (!reviewCols.includes('photo_url')) db.exec("ALTER TABLE product_reviews ADD COLUMN photo_url TEXT DEFAULT ''");
  if (!reviewCols.includes('brew_method')) db.exec("ALTER TABLE product_reviews ADD COLUMN brew_method TEXT DEFAULT ''");
  if (!reviewCols.includes('score_body')) db.exec('ALTER TABLE product_reviews ADD COLUMN score_body INTEGER DEFAULT 4');
  if (!reviewCols.includes('score_acidity')) db.exec('ALTER TABLE product_reviews ADD COLUMN score_acidity INTEGER DEFAULT 3');
  if (!reviewCols.includes('score_aroma')) db.exec('ALTER TABLE product_reviews ADD COLUMN score_aroma INTEGER DEFAULT 5');
  if (!reviewCols.includes('score_sweetness')) db.exec('ALTER TABLE product_reviews ADD COLUMN score_sweetness INTEGER DEFAULT 4');
  if (!reviewCols.includes('points_awarded')) db.exec('ALTER TABLE product_reviews ADD COLUMN points_awarded INTEGER DEFAULT 0');

  // 18. Seed Referral Welcome Voucher (ROARREF50K)
  const hasRefPromo = db.prepare("SELECT id FROM promotions WHERE code = 'ROARREF50K'").get();
  if (!hasRefPromo) {
    db.prepare(`
      INSERT INTO promotions (
        code, title_vi, title_en, description_vi, description_en,
        promo_type, discount_type, discount_value, max_discount, min_order_value,
        eligible_category, start_date, end_date, usage_limit, per_customer_limit,
        combinable, member_only, min_tier, terms_vi, terms_en, active
      ) VALUES (?, ?, ?, ?, ?, 'referral', 'fixed', 50000, 50000, 200000, 'all', '2025-01-01', '2028-12-31', 5000, 1, 0, 1, '', ?, ?, 1)
    `).run(
      'ROARREF50K',
      'Quà Giới Thiệu Bạn Bè — Giảm ngay 50.000₫',
      'Friend Referral Welcome — Instant 50,000 VND OFF',
      'Dành cho thành viên mới đăng ký qua liên kết giới thiệu từ bạn bè ROAR CLUB (đơn từ 200.000₫).',
      'Exclusive 50,000 VND welcome reward for friends invited by ROAR CLUB members (orders from 200,000 VND).',
      'Áp dụng 1 lần cho đơn hàng đầu tiên từ 200.000₫ của thành viên mới đăng ký qua mã giới thiệu.',
      'Valid once on the first order from 200,000 VND for new members registered via a referral code.'
    );
  }

  // 18b. Seed Viral Referral Milestone & Co-op Boost Vouchers (idempotent)
  const viralVouchers = [
    {
      code: 'ROARBOOST100',
      titleVi: 'Rương Tiếp Sức 3 Bạn — Giảm 100.000₫',
      titleEn: '3-Friend Co-op Boost — 100,000 VND OFF',
      descVi: 'Mở khóa khi nhờ 3 người bạn bấm tiếp sức tại Trung tâm Cộng đồng ROAR (áp dụng đơn từ 350.000₫).',
      descEn: 'Unlocked when 3 friends boost your chest in ROAR Community Hub (orders from 350,000 VND).',
      discountType: 'fixed',
      discountValue: 100000,
      maxDiscount: 100000,
      minOrderValue: 350000,
      termsVi: 'Áp dụng cho đơn hàng từ 350.000₫. Mỗi tài khoản dùng 1 lần/chiến dịch.',
      termsEn: 'Valid on orders from 350,000 VND.',
    },
    {
      code: 'ROARFRIEND30K',
      titleVi: 'Quà Cảm Ơn Bạn Tiếp Sức — Giảm 30.000₫',
      titleEn: 'Friend Boost Thank-You — 30,000 VND OFF',
      descVi: 'Tặng ngay cho bạn bè đã bấm tiếp sức mở rương cùng thành viên ROAR (đơn từ 150.000₫).',
      descEn: 'Thank-you reward for boosting a friend’s ROAR chest (orders from 150,000 VND).',
      discountType: 'fixed',
      discountValue: 30000,
      maxDiscount: 30000,
      minOrderValue: 150000,
      termsVi: 'Áp dụng cho đơn hàng từ 150.000₫.',
      termsEn: 'Valid on orders from 150,000 VND.',
    },
    {
      code: 'ROARREF100',
      titleVi: 'Mốc Mời 1 Bạn Thành Công — Giảm 25.000₫',
      titleEn: 'Referral Milestone 1 Friend — 25,000 VND OFF',
      descVi: 'Quà chúc mừng hoàn thành mốc mời 1 bạn đầu tiên trên Thanh Mốc ROAR.',
      descEn: 'Celebration reward for inviting your first friend on the ROAR Referral Ladder.',
      discountType: 'fixed',
      discountValue: 25000,
      maxDiscount: 25000,
      minOrderValue: 150000,
      termsVi: 'Áp dụng cho đơn hàng từ 150.000₫.',
      termsEn: 'Valid on orders from 150,000 VND.',
    },
    {
      code: 'ROARFREESHIP30',
      titleVi: 'Mốc Mời 5 Bạn — Miễn Phí Vận Chuyển',
      titleEn: 'Referral Milestone 5 Friends — Free Shipping',
      descVi: 'Miễn phí vận chuyển toàn quốc dành cho thành viên đạt mốc mời 5 bạn.',
      descEn: 'Nationwide free shipping unlocked at 5 invited friends.',
      discountType: 'free_shipping',
      discountValue: 35000,
      maxDiscount: 50000,
      minOrderValue: 100000,
      termsVi: 'Miễn phí giao hàng cho đơn từ 100.000₫.',
      termsEn: 'Free shipping on orders from 100,000 VND.',
    },
    {
      code: 'ROARFREE250',
      titleVi: 'Mốc Mời 10 Bạn — Tặng Gói 250g Specialty (Giảm 150.000₫)',
      titleEn: 'Referral Milestone 10 Friends — Free 250g Specialty (150,000 VND OFF)',
      descVi: 'Ưu đãi đặc quyền đổi miễn phí 1 gói 250g Arabica Cầu Đất hoặc Robusta Honey.',
      descEn: 'Exclusive 150,000 VND voucher covering a 250g Cau Dat Arabica or Robusta Honey bag.',
      discountType: 'fixed',
      discountValue: 150000,
      maxDiscount: 150000,
      minOrderValue: 150000,
      termsVi: 'Áp dụng cho đơn từ 150.000₫ khi đạt mốc 10 bạn bè.',
      termsEn: 'Valid on orders from 150,000 VND upon reaching 10 invited friends.',
    },
  ];
  const checkViralPromo = db.prepare('SELECT id FROM promotions WHERE code = ?');
  const insertViralPromo = db.prepare(`
    INSERT INTO promotions (
      code, title_vi, title_en, description_vi, description_en,
      promo_type, discount_type, discount_value, max_discount, min_order_value,
      eligible_category, start_date, end_date, usage_limit, per_customer_limit,
      combinable, member_only, min_tier, terms_vi, terms_en, active
    ) VALUES (?, ?, ?, ?, ?, 'referral', ?, ?, ?, ?, 'all', '2025-01-01', '2028-12-31', 5000, 3, 0, 0, '', ?, ?, 1)
  `);
  for (const vp of viralVouchers) {
    if (!checkViralPromo.get(vp.code)) {
      insertViralPromo.run(
        vp.code,
        vp.titleVi,
        vp.titleEn,
        vp.descVi,
        vp.descEn,
        vp.discountType,
        vp.discountValue,
        vp.maxDiscount,
        vp.minOrderValue,
        vp.termsVi,
        vp.termsEn
      );
    }
  }

  // 19. Seed live Roast Batches for Traceability Lookup (idempotent)
  const todayDate = new Date();
  const daysAgoIso = (d: number) => {
    const dt = new Date(todayDate.getTime() - d * 86400000);
    return dt.toISOString().slice(0, 10);
  };
  const standardCurveMediumDark = JSON.stringify([
    { min: 0, tempC: 195, phase: 'Charge' },
    { min: 1.5, tempC: 88, phase: 'Turning Point' },
    { min: 4.5, tempC: 148, phase: 'Yellowing' },
    { min: 7.5, tempC: 178, phase: 'Maillard' },
    { min: 9.2, tempC: 196, phase: 'First Crack' },
    { min: 11.4, tempC: 211, phase: 'Drop' },
  ]);
  const standardCurveLightMed = JSON.stringify([
    { min: 0, tempC: 190, phase: 'Charge' },
    { min: 1.4, tempC: 85, phase: 'Turning Point' },
    { min: 4.2, tempC: 146, phase: 'Yellowing' },
    { min: 7.0, tempC: 176, phase: 'Maillard' },
    { min: 8.6, tempC: 194, phase: 'First Crack' },
    { min: 10.1, tempC: 204, phase: 'Drop' },
  ]);
  const standardCurveDark = JSON.stringify([
    { min: 0, tempC: 200, phase: 'Charge' },
    { min: 1.5, tempC: 92, phase: 'Turning Point' },
    { min: 4.8, tempC: 152, phase: 'Yellowing' },
    { min: 8.0, tempC: 184, phase: 'Maillard' },
    { min: 9.8, tempC: 199, phase: 'First Crack' },
    { min: 12.2, tempC: 217, phase: 'Drop' },
  ]);

  const seedBatches = [
    {
      batch_code: 'ROAR-2611-SIG',
      product_slug: 'signature-reserve',
      product_name_vi: 'ROAR COFFEE SIGNATURE RESERVE',
      product_name_en: 'ROAR COFFEE SIGNATURE RESERVE',
      origin_region: 'Cầu Đất (Lâm Đồng) & Krông Pắk (Đắk Lắk)',
      farm_partner: 'HTX Nông Trại Liên Kết ROAR Highland',
      harvest_crop: 'Vụ mùa 2025/2026 · Hái chín 100%',
      altitude_m: '1,450m – 1,620m',
      process_method: 'Washed (CBU) & Fine Honey',
      moisture_pct: '11.4%',
      roast_date: daysAgoIso(5),
      roast_level: 'Medium-Dark Reserve (Agtron 48)',
      agtron_score: '48',
      roaster_master: 'Nguyễn Hoàng Minh (SCA Roaster · Q-Grader)',
      best_from_day: 5,
      best_to_day: 50,
      roast_curve_json: standardCurveMediumDark,
      cupping_score: 86.5,
      tasting_notes_vi: 'Cacao đen nguyên chất · Vani ấm · Quả sung sấy · Hậu vị nhung lụa kéo dài',
      tasting_notes_en: 'Pure dark cacao · Warm vanilla bean · Dried fig · Silky lingering finish',
      coa_ref: 'COA-RC-2026-SIG-048',
    },
    {
      batch_code: 'ROAR-2611-PHN',
      product_slug: 'roar-phin-heritage',
      product_name_vi: 'ROAR COFFEE PHIN',
      product_name_en: 'ROAR COFFEE PHIN',
      origin_region: 'Buôn Ma Thuột & Cư M’gar (Đắk Lắk)',
      farm_partner: 'Nông Hộ Bazan Đỏ Cư M’gar',
      harvest_crop: 'Vụ mùa 2025/2026 · Sàng S18',
      altitude_m: '650m – 820m',
      process_method: 'Natural & Honey Phơi Giàn',
      moisture_pct: '11.8%',
      roast_date: daysAgoIso(3),
      roast_level: 'Traditional Phin Medium-Dark',
      agtron_score: '46',
      roaster_master: 'Trần Quốc Bảo (Head Roaster)',
      best_from_day: 3,
      best_to_day: 45,
      roast_curve_json: standardCurveDark,
      cupping_score: 83.8,
      tasting_notes_vi: 'Sô-cô-la đen · Hạt dẻ rang · Caramel đậm sánh · Dậy mùi khi pha sữa đá',
      tasting_notes_en: 'Dark chocolate · Roasted hazelnut · Dense caramel · Ideal for iced milk coffee',
      coa_ref: 'COA-RC-2026-PHN-019',
    },
    {
      batch_code: 'ROAR-2611-DAM',
      product_slug: 'roar-dam-bold',
      product_name_vi: 'ROAR COFFEE ĐẬM',
      product_name_en: 'ROAR COFFEE ĐẬM (BOLD EDITION)',
      origin_region: 'Đắk Mil (Đắk Nông) & Ea H’leo (Đắk Lắk)',
      farm_partner: 'Liên Minh Nông Trại Robusta S18 Tây Nguyên',
      harvest_crop: 'Vụ mùa 2025/2026 · Fine Robusta',
      altitude_m: '700m – 850m',
      process_method: 'Honey Đỏ Chậm 18 Ngày',
      moisture_pct: '11.7%',
      roast_date: daysAgoIso(2),
      roast_level: 'Bold Dark Roast',
      agtron_score: '42',
      roaster_master: 'Trần Quốc Bảo (Head Roaster)',
      best_from_day: 3,
      best_to_day: 40,
      roast_curve_json: standardCurveDark,
      cupping_score: 83.2,
      tasting_notes_vi: 'Đậm mạnh tỉnh táo · Cacao đắng thanh · Mạch nha nướng · Hậu vị dày bản lĩnh',
      tasting_notes_en: 'Commanding caffeine kick · Clean dark cocoa · Roasted malt · Bold full body',
      coa_ref: 'COA-RC-2026-DAM-031',
    },
    {
      batch_code: 'ROAR-2611-ESP',
      product_slug: 'roar-espresso',
      product_name_vi: 'ROAR COFFEE ESPRESSO',
      product_name_en: 'ROAR COFFEE ESPRESSO',
      origin_region: 'Lâm Hà & Bảo Lộc (Lâm Đồng)',
      farm_partner: 'Vườn Mẫu Cao Nguyên Di Linh – Lâm Hà',
      harvest_crop: 'Vụ mùa 2025/2026 · Sàng S18',
      altitude_m: '1,100m – 1,450m',
      process_method: 'Washed (CBU) + Honey Blend',
      moisture_pct: '11.5%',
      roast_date: daysAgoIso(6),
      roast_level: 'Espresso Medium-Dark',
      agtron_score: '52',
      roaster_master: 'Nguyễn Hoàng Minh (SCA Roaster · Q-Grader)',
      best_from_day: 5,
      best_to_day: 45,
      roast_curve_json: standardCurveMediumDark,
      cupping_score: 85.0,
      tasting_notes_vi: 'Crema dày ánh hổ phách · Hạnh nhân bơ · Đường nâu · Cân bằng hoàn hảo cho Latte',
      tasting_notes_en: 'Tiger-stripe crema · Toasted almond · Brown sugar · Balanced for Espresso & Latte',
      coa_ref: 'COA-RC-2026-ESP-022',
    },
    {
      batch_code: 'ROAR-2611-ESG',
      product_slug: 'roar-espresso-gold',
      product_name_vi: 'ROAR COFFEE ESPRESSO GOLD',
      product_name_en: 'ROAR COFFEE ESPRESSO GOLD',
      origin_region: 'Cầu Đất (Đà Lạt) & Krông Năng',
      farm_partner: 'Nông Trại Đặc Sản Cầu Đất 1.600m',
      harvest_crop: 'Vụ mùa 2025/2026 · Bourbon & Catimor',
      altitude_m: '1,550m – 1,650m',
      process_method: 'Full Washed CBU 36h Fermentation',
      moisture_pct: '11.3%',
      roast_date: daysAgoIso(4),
      roast_level: 'Precision Medium Espresso',
      agtron_score: '56',
      roaster_master: 'Nguyễn Hoàng Minh (SCA Roaster · Q-Grader)',
      best_from_day: 5,
      best_to_day: 50,
      roast_curve_json: standardCurveLightMed,
      cupping_score: 86.2,
      tasting_notes_vi: 'Vỏ cam vàng · Hoa cà phê · Mật ong rừng · Sô-cô-la sữa thanh tao',
      tasting_notes_en: 'Sweet orange zest · Coffee blossom · Wildflower honey · Silky milk chocolate',
      coa_ref: 'COA-RC-2026-ESG-014',
    },
    {
      batch_code: 'ROAR-2611-ARA',
      product_slug: 'arabica-cau-dat-s18-roasted-beans',
      product_name_vi: 'Cà Phê Hạt Rang Arabica Cầu Đất S18',
      product_name_en: 'Cau Dat Arabica S18 Roasted Beans',
      origin_region: 'Xuân Trường – Cầu Đất (Đà Lạt, Lâm Đồng)',
      farm_partner: 'Nông Trại Cao Độ 1.600m Cầu Đất',
      harvest_crop: 'Vụ mùa 2025/2026 · Hái chín tuyển tay',
      altitude_m: '1,580m',
      process_method: 'Full Washed (CBU)',
      moisture_pct: '11.2%',
      roast_date: daysAgoIso(4),
      roast_level: 'Light-Medium Omni (Pour-Over / Cold Brew)',
      agtron_score: '64',
      roaster_master: 'Nguyễn Hoàng Minh (SCA Roaster · Q-Grader)',
      best_from_day: 4,
      best_to_day: 55,
      roast_curve_json: standardCurveLightMed,
      cupping_score: 86.8,
      tasting_notes_vi: 'Hoa nhài trắng · Trà đào · Chanh vàng thanh mát · Hậu ngọt kéo dài sạch sẽ',
      tasting_notes_en: 'White jasmine · Peach tea · Bright citrus acidity · Clean lingering sweetness',
      coa_ref: 'COA-RC-2026-ARA-088',
    },
  ];

  const checkBatch = db.prepare('SELECT id FROM roast_batches WHERE batch_code = ?');
  const insertBatch = db.prepare(`
    INSERT INTO roast_batches (
      batch_code, product_slug, product_name_vi, product_name_en, origin_region, farm_partner,
      harvest_crop, altitude_m, process_method, moisture_pct, roast_date, roast_level, agtron_score,
      roaster_master, best_from_day, best_to_day, roast_curve_json, cupping_score,
      tasting_notes_vi, tasting_notes_en, coa_ref, active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);
  for (const b of seedBatches) {
    if (!checkBatch.get(b.batch_code)) {
      insertBatch.run(
        b.batch_code, b.product_slug, b.product_name_vi, b.product_name_en, b.origin_region, b.farm_partner,
        b.harvest_crop, b.altitude_m, b.process_method, b.moisture_pct, b.roast_date, b.roast_level, b.agtron_score,
        b.roaster_master, b.best_from_day, b.best_to_day, b.roast_curve_json, b.cupping_score,
        b.tasting_notes_vi, b.tasting_notes_en, b.coa_ref
      );
    }
  }

  // 20. Seed 1 demo interactive gift unboxing experience
  const hasDemoGift = db.prepare("SELECT id FROM gift_unboxings WHERE gift_token = 'roar-reserve-gift-demo'").get();
  if (!hasDemoGift) {
    db.prepare(`
      INSERT INTO gift_unboxings (
        gift_token, sender_name, recipient_name, message, card_theme, voucher_code,
        gift_summary_vi, gift_summary_en, product_slugs_json, audio_mood
      ) VALUES (?, ?, ?, ?, 'gold', 'ROARCOMBO12', ?, ?, ?, 'cafe')
    `).run(
      'roar-reserve-gift-demo',
      'ROAR COFFEE Atelier',
      'Người bạn trân quý',
      'Chúc bạn mỗi sáng thức dậy đều tràn đầy cảm hứng, bản lĩnh và tận hưởng trọn vẹn hương thơm cao nguyên Việt Nam trong từng giọt cà phê nguyên bản.',
      'Hộp Quà Signature Reserve & Combo Sáng Bản Lĩnh (-12%)',
      'Signature Reserve & Bold Morning Ritual Gift Set (-12%)',
      JSON.stringify(['signature-reserve', 'roar-phin-heritage'])
    );
  }

  // 21. Seed 3 Drip Bag Coffee products (Cà phê phin giấy · 6 SKUs) idempotently in exact display order: Đậm Vị -> Gu Việt -> Vị Thanh
  const dripBagSeeds = [
    {
      slug: 'phin-giay-dam-vi',
      sku: 'ROAR-PG-DV-10',
      barcode: generateEan13Barcode(9301),
      name_vi: 'Cà phê phin giấy Đậm Vị',
      name_en: 'Đậm Vị Drip Bag Coffee',
      subtitle_vi: '100% Robusta chế biến ướt. Vị đậm, thiên về cacao.',
      subtitle_en: '100% Washed Robusta. Bold with cocoa notes.',
      description_vi: 'Vị đậm, thiên về cacao. Hợp pha cà phê sữa đá hoặc uống đen đậm.',
      description_en: 'Bold washed Robusta with cocoa notes. Enjoy it black or with condensed milk over ice.',
      coffee_type: '100% Washed Robusta',
      blend_summary_vi: '100% Robusta chế biến ướt.',
      blend_summary_en: '100% Washed Robusta.',
      roast_profile_vi: 'Rang Vừa-Đậm (Medium-Dark) · Xay chuẩn phin giấy',
      roast_profile_en: 'Medium-Dark Roast · Drip Bag Precision Grind',
      tasting_notes_vi: 'Cacao đậm · Vị dày mạnh mẽ · Hậu ngọt êm',
      tasting_notes_en: 'Deep cocoa · Full bold body · Clean finish',
      brewing_methods: ['Drip Bag (Iced Milk Coffee)', 'Drip Bag (Iced Black)', 'Drip Bag (Hot Black)'],
      origin_region: 'Đắk Lắk, Tây Nguyên',
      processing_method: 'CBU (Chế biến ướt / Washed)',
      image_key: 'drip_dam_vi_box10',
      variants: [
        {
          label: 'Hộp 10 phin · 100 g',
          labelEn: 'Box of 10 · 100 g',
          sku: 'ROAR-PG-DV-10',
          priceVnd: 119000,
          priceUsd: Math.round((119000 / activeVcbRate) * 100) / 100,
          packCount: 10,
          weightGrams: 100,
          imageKey: 'drip_dam_vi_box10',
        },
        {
          label: 'Túi zip 30 phin · 300 g',
          labelEn: 'Zip pouch of 30 · 300 g',
          sku: 'ROAR-PG-DV-30',
          priceVnd: 299000,
          priceUsd: Math.round((299000 / activeVcbRate) * 100) / 100,
          packCount: 30,
          weightGrams: 300,
          imageKey: 'drip_dam_vi_pouch30',
        },
      ],
    },
    {
      slug: 'phin-giay-gu-viet',
      sku: 'ROAR-PG-GV-10',
      barcode: generateEan13Barcode(9302),
      name_vi: 'Cà phê phin giấy Gu Việt',
      name_en: 'Gu Việt Drip Bag Coffee',
      subtitle_vi: '80% Robusta, 20% Arabica. Vị đậm vừa, hương thơm cân bằng.',
      subtitle_en: '80% Robusta, 20% Arabica. Medium body, balanced aroma.',
      description_vi: 'Bản phối Robusta và Arabica với vị đậm vừa, hương thơm cân bằng. Hợp pha đen đá hoặc sữa đá.',
      description_en: 'A balanced blend of Robusta and Arabica with medium body. Enjoy it over ice, black or with condensed milk.',
      coffee_type: '80% Robusta, 20% Arabica',
      blend_summary_vi: '80% Robusta, 20% Arabica.',
      blend_summary_en: '80% Robusta, 20% Arabica.',
      roast_profile_vi: 'Rang Vừa (Medium) · Xay chuẩn phin giấy',
      roast_profile_en: 'Medium Roast · Drip Bag Precision Grind',
      tasting_notes_vi: 'Hương thơm cân bằng · Đậm vừa hài hòa · Hậu dịu chuẩn gu Việt',
      tasting_notes_en: 'Balanced aromatics · Medium body · Smooth Vietnamese finish',
      brewing_methods: ['Drip Bag (Iced Black)', 'Drip Bag (Iced Milk Coffee)', 'Drip Bag (Hot Black)'],
      origin_region: 'Đắk Lắk & Lâm Đồng',
      processing_method: 'Robusta & Arabica Blend',
      image_key: 'drip_gu_viet_box10',
      variants: [
        {
          label: 'Hộp 10 phin · 100 g',
          labelEn: 'Box of 10 · 100 g',
          sku: 'ROAR-PG-GV-10',
          priceVnd: 139000,
          priceUsd: Math.round((139000 / activeVcbRate) * 100) / 100,
          packCount: 10,
          weightGrams: 100,
          imageKey: 'drip_gu_viet_box10',
        },
        {
          label: 'Túi zip 30 phin · 300 g',
          labelEn: 'Zip pouch of 30 · 300 g',
          sku: 'ROAR-PG-GV-30',
          priceVnd: 349000,
          priceUsd: Math.round((349000 / activeVcbRate) * 100) / 100,
          packCount: 30,
          weightGrams: 300,
          imageKey: 'drip_gu_viet_pouch30',
        },
      ],
    },
    {
      slug: 'phin-giay-vi-thanh',
      sku: 'ROAR-PG-VT-10',
      barcode: generateEan13Barcode(9303),
      name_vi: 'Cà phê phin giấy Vị Thanh',
      name_en: 'Vị Thanh Drip Bag Coffee',
      subtitle_vi: '100% Arabica chế biến ướt. Hương thơm, vị thanh và chua nhẹ.',
      subtitle_en: '100% Washed Arabica. Light body with gentle acidity.',
      description_vi: 'Hương thơm, vị thanh và chua nhẹ. Hợp uống đen nóng hoặc đen đá.',
      description_en: 'Aromatic washed Arabica with a light body and gentle acidity. Enjoy it black, hot or over ice.',
      coffee_type: '100% Washed Arabica',
      blend_summary_vi: '100% Arabica chế biến ướt.',
      blend_summary_en: '100% Washed Arabica.',
      roast_profile_vi: 'Rang Sáng-Vừa (Light-Medium) · Xay chuẩn phin giấy',
      roast_profile_en: 'Light-Medium Roast · Drip Bag Precision Grind',
      tasting_notes_vi: 'Hương hoa & trái cây thanh · Chua nhẹ tinh tế · Hậu sạch ngọt',
      tasting_notes_en: 'Floral aromatics · Light body · Gentle bright acidity',
      brewing_methods: ['Drip Bag (Hot Black)', 'Drip Bag (Iced Black)'],
      origin_region: 'Cầu Đất, Lâm Đồng',
      processing_method: 'CBU (Chế biến ướt / Washed)',
      image_key: 'drip_vi_thanh_box10',
      variants: [
        {
          label: 'Hộp 10 phin · 100 g',
          labelEn: 'Box of 10 · 100 g',
          sku: 'ROAR-PG-VT-10',
          priceVnd: 159000,
          priceUsd: Math.round((159000 / activeVcbRate) * 100) / 100,
          packCount: 10,
          weightGrams: 100,
          imageKey: 'drip_vi_thanh_box10',
        },
        {
          label: 'Túi zip 30 phin · 300 g',
          labelEn: 'Zip pouch of 30 · 300 g',
          sku: 'ROAR-PG-VT-30',
          priceVnd: 399000,
          priceUsd: Math.round((399000 / activeVcbRate) * 100) / 100,
          packCount: 30,
          weightGrams: 300,
          imageKey: 'drip_vi_thanh_pouch30',
        },
      ],
    },
  ];

  const insertDripBag = db.prepare(`
    INSERT OR IGNORE INTO products (
      slug, sku, barcode, category, sub_category, name_vi, name_en, subtitle_vi, subtitle_en,
      description_vi, description_en, coffee_type, blend_summary_vi, blend_summary_en, blend_public,
      roast_profile_vi, roast_profile_en, tasting_notes_vi, tasting_notes_en,
      brewing_methods_json, variants_json, pricing_tiers_json, packaging_options_json,
      price_vnd, price_usd, inventory, moq, status, is_demo_data,
      mascot_slug, screen_size, processing_method, origin_region,
      harvest_year, moisture_content, density, defect_info, grading_spec,
      image_key, gallery_images_json, featured
    ) VALUES (?, ?, ?, 'drip_bag', 'Cà phê phin giấy', ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, '[]', ?, ?, ?, 200, '1 hộp', 'active', 0, '', '10 g / phin', ?, ?, 'Vụ mùa mới nhất', '≤ 5.0% sau rang', '10 g × 10 / 30 phin', 'Bọc kín từng phin riêng', 'Phin giấy có quai gài miệng ly · 10 g/phin', ?, '[]', 1)
  `);

  const placeholderDripImages = new Set([
    'product_robusta_house',
    'product_brewing_ritual',
    'product_arabica_selection',
  ]);
  const selectDripRow = db.prepare('SELECT id, image_key, variants_json FROM products WHERE slug = ?');
  const updateDripMedia = db.prepare(
    'UPDATE products SET image_key = ?, variants_json = ? WHERE id = ?'
  );

  for (const item of dripBagSeeds) {
    const baseVar = item.variants[0];
    insertDripBag.run(
      item.slug,
      item.sku,
      item.barcode,
      item.name_vi,
      item.name_en,
      item.subtitle_vi,
      item.subtitle_en,
      item.description_vi,
      item.description_en,
      item.coffee_type,
      item.blend_summary_vi,
      item.blend_summary_en,
      item.roast_profile_vi,
      item.roast_profile_en,
      item.tasting_notes_vi,
      item.tasting_notes_en,
      JSON.stringify(item.brewing_methods),
      JSON.stringify(item.variants),
      JSON.stringify(['Hộp 10 phin × 10 g (100 g)', 'Túi zip 30 phin × 10 g (300 g)']),
      baseVar.priceVnd,
      baseVar.priceUsd,
      item.processing_method,
      item.origin_region,
      item.image_key
    );

    // 21b. Idempotently upgrade existing placeholder Drip Bag photos & per-SKU variant imageKeys
    const existingRow = selectDripRow.get(item.slug) as
      | { id: number; image_key: string; variants_json: string }
      | undefined;
    if (existingRow) {
      let existingVariants: any[] = [];
      try {
        existingVariants = JSON.parse(existingRow.variants_json || '[]');
      } catch {
        existingVariants = [];
      }
      const needsImageUpgrade = !existingRow.image_key || placeholderDripImages.has(existingRow.image_key);
      const nextImageKey = needsImageUpgrade ? item.image_key : existingRow.image_key;
      let variantsChanged = false;
      const mergedVariants = Array.isArray(existingVariants) && existingVariants.length > 0
        ? existingVariants.map((ev: any) => {
            const matchedSeed = item.variants.find((sv) => sv.sku === ev?.sku);
            if (matchedSeed && !ev?.imageKey) {
              variantsChanged = true;
              return { ...ev, imageKey: matchedSeed.imageKey };
            }
            return ev;
          })
        : ((variantsChanged = true), item.variants);
      if (needsImageUpgrade || variantsChanged) {
        updateDripMedia.run(nextImageKey, JSON.stringify(mergedVariants), existingRow.id);
      }
    }
  }

  // Ensure saved CMS header, quickbar & category banners include Cà phê phin giấy and Giá thị trường
  const savedMenusRow = db.prepare("SELECT value FROM site_settings WHERE key = 'cms_menus_json'").get() as { value: string } | undefined;
  if (savedMenusRow?.value) {
    try {
      const parsedMenus = JSON.parse(savedMenusRow.value);
      if (Array.isArray(parsedMenus)) {
        let menusChanged = false;
        if (!parsedMenus.some((m: any) => m?.path === '/coffee/ca-phe-phin-giay')) {
          const instantIdx = parsedMenus.findIndex((m: any) => m?.location === 'header_quickbar' && m?.path === '/coffee/instant');
          const newItem = {
            id: 'qb-drip-bag',
            location: 'header_quickbar',
            labelVi: 'Cà phê phin giấy',
            labelEn: 'Drip Bag Coffee',
            path: '/coffee/ca-phe-phin-giay',
            visible: true,
          };
          if (instantIdx >= 0) {
            parsedMenus.splice(instantIdx + 1, 0, newItem);
          } else {
            parsedMenus.push(newItem);
          }
          menusChanged = true;
        }
        if (!parsedMenus.some((m: any) => m?.location === 'header' && m?.path === '/gia-thi-truong')) {
          const contactIdx = parsedMenus.findIndex((m: any) => m?.location === 'header' && (m?.id === 'm-contact' || m?.path === '/contact'));
          const marketHeaderItem = {
            id: 'm-market-prices',
            location: 'header',
            labelVi: 'Giá thị trường',
            labelEn: 'Market Prices',
            path: '/gia-thi-truong',
            visible: true,
            children: [],
          };
          if (contactIdx >= 0) {
            parsedMenus.splice(contactIdx, 0, marketHeaderItem);
          } else {
            parsedMenus.push(marketHeaderItem);
          }
          menusChanged = true;
        }
        if (!parsedMenus.some((m: any) => m?.location === 'header_quickbar' && m?.path === '/gia-thi-truong')) {
          const shopIdx = parsedMenus.findIndex((m: any) => m?.location === 'header_quickbar' && m?.path === '/shop');
          const marketQuickItem = {
            id: 'qb-market-prices',
            location: 'header_quickbar',
            labelVi: 'Giá thị trường',
            labelEn: 'Market Prices',
            path: '/gia-thi-truong',
            visible: true,
          };
          if (shopIdx >= 0) {
            parsedMenus.splice(shopIdx, 0, marketQuickItem);
          } else {
            parsedMenus.push(marketQuickItem);
          }
          menusChanged = true;
        }
        if (menusChanged) {
          db.prepare("UPDATE site_settings SET value = ? WHERE key = 'cms_menus_json'").run(JSON.stringify(parsedMenus));
        }
      }
    } catch {
      // ignore invalid JSON
    }
  }

  const savedBannersRow = db.prepare("SELECT value FROM site_settings WHERE key = 'cms_category_banners_json'").get() as { value: string } | undefined;
  if (savedBannersRow?.value) {
    try {
      const parsedBanners = JSON.parse(savedBannersRow.value);
      if (Array.isArray(parsedBanners)) {
        let bannerChanged = false;
        const nextBanners = parsedBanners.map((b: any) => {
          if (b?.categoryKey === 'drip_bag' && b?.imageUrl === 'product_brewing_ritual') {
            bannerChanged = true;
            return { ...b, imageUrl: 'drip_gu_viet_box10' };
          }
          return b;
        });
        if (bannerChanged) {
          db.prepare("UPDATE site_settings SET value = ? WHERE key = 'cms_category_banners_json'").run(JSON.stringify(nextBanners));
        }
      }
    } catch {
      // ignore invalid JSON
    }
  }

  // Ensure F1/F2 referral ecosystem tables & columns, points_ledger.source, and wallet_withdraw_requests exist
  db.exec(`
    CREATE TABLE IF NOT EXISTS referral_order_commissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      referrer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      tier_level TEXT NOT NULL CHECK(tier_level IN ('f1', 'f2')),
      points_awarded INTEGER NOT NULL DEFAULT 0,
      rate_pct REAL NOT NULL DEFAULT 0,
      order_amount_vnd INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(order_id, tier_level)
    );
    CREATE TABLE IF NOT EXISTS wallet_withdraw_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount_vnd INTEGER NOT NULL,
      bank_name TEXT NOT NULL,
      bank_account_number TEXT NOT NULL,
      bank_account_name TEXT NOT NULL,
      note TEXT DEFAULT '',
      reference_code TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected')),
      admin_note TEXT DEFAULT '',
      reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      reviewed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_wallet_withdraw_user ON wallet_withdraw_requests(user_id, id DESC);
    CREATE INDEX IF NOT EXISTS idx_referral_comm_referrer ON referral_order_commissions(referrer_user_id, id DESC);
  `);

  const plCols = db.prepare('PRAGMA table_info(points_ledger)').all() as Array<{ name: string }>;
  if (!plCols.some((c) => c.name === 'source')) {
    db.exec("ALTER TABLE points_ledger ADD COLUMN source TEXT NOT NULL DEFAULT ''");
  }

  // Upgrade legacy referrals table CHECK constraint so 'active' & 'flagged' statuses are supported
  const refMaster = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'referrals'")
    .get() as { sql?: string } | undefined;
  const refCols = db.prepare('PRAGMA table_info(referrals)').all() as Array<{ name: string }>;
  const hasLegacyCheck = Boolean(refMaster?.sql && !refMaster.sql.includes("'flagged'"));
  if (hasLegacyCheck) {
    const hasCol = (n: string) => refCols.some((c) => c.name === n);
    db.pragma('foreign_keys = OFF');
    try {
      db.transaction(() => {
        db.exec(`
          CREATE TABLE referrals_migrated (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            referrer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            referee_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            referee_email TEXT NOT NULL,
            referral_code TEXT NOT NULL,
            parent_f2_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            status TEXT NOT NULL DEFAULT 'registered' CHECK(status IN ('registered', 'active', 'rewarded', 'flagged')),
            referrer_reward_vnd INTEGER NOT NULL DEFAULT 50000,
            referee_discount_vnd INTEGER NOT NULL DEFAULT 50000,
            orders_count INTEGER NOT NULL DEFAULT 0,
            total_spend_vnd INTEGER NOT NULL DEFAULT 0,
            f1_commission_points INTEGER NOT NULL DEFAULT 0,
            f2_commission_points INTEGER NOT NULL DEFAULT 0,
            order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
            first_order_at TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            rewarded_at TEXT
          );
          INSERT INTO referrals_migrated (
            id, referrer_user_id, referee_user_id, referee_email, referral_code,
            parent_f2_user_id, status, referrer_reward_vnd, referee_discount_vnd,
            orders_count, total_spend_vnd, f1_commission_points, f2_commission_points,
            order_id, first_order_at, created_at, rewarded_at
          )
          SELECT
            id, referrer_user_id, referee_user_id, referee_email, referral_code,
            ${hasCol('parent_f2_user_id') ? 'parent_f2_user_id' : 'NULL'},
            status, referrer_reward_vnd, referee_discount_vnd,
            ${hasCol('orders_count') ? 'orders_count' : '0'},
            ${hasCol('total_spend_vnd') ? 'total_spend_vnd' : '0'},
            ${hasCol('f1_commission_points') ? 'f1_commission_points' : '0'},
            ${hasCol('f2_commission_points') ? 'f2_commission_points' : '0'},
            order_id,
            ${hasCol('first_order_at') ? 'first_order_at' : 'rewarded_at'},
            created_at, rewarded_at
          FROM referrals;
          DROP TABLE referrals;
          ALTER TABLE referrals_migrated RENAME TO referrals;
          CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals(referrer_user_id, created_at DESC);
          CREATE INDEX IF NOT EXISTS idx_referrals_parent_f2 ON referrals(parent_f2_user_id, created_at DESC);
        `);
      })();
    } finally {
      db.pragma('foreign_keys = ON');
    }
  } else {
    const addIfMissing: Array<[string, string]> = [
      ['parent_f2_user_id', 'INTEGER REFERENCES users(id) ON DELETE SET NULL'],
      ['orders_count', 'INTEGER NOT NULL DEFAULT 0'],
      ['total_spend_vnd', 'INTEGER NOT NULL DEFAULT 0'],
      ['f1_commission_points', 'INTEGER NOT NULL DEFAULT 0'],
      ['f2_commission_points', 'INTEGER NOT NULL DEFAULT 0'],
      ['first_order_at', 'TEXT'],
    ];
    for (const [col, def] of addIfMissing) {
      if (!refCols.some((c) => c.name === col)) {
        db.exec(`ALTER TABLE referrals ADD COLUMN ${col} ${def}`);
      }
    }
    db.exec('CREATE INDEX IF NOT EXISTS idx_referrals_parent_f2 ON referrals(parent_f2_user_id, created_at DESC)');
  }

  // Backfill NULL/empty referral_code for all existing users
  const usersWithoutRef = db
    .prepare("SELECT id FROM users WHERE referral_code IS NULL OR TRIM(referral_code) = ''")
    .all() as Array<{ id: number }>;
  if (usersWithoutRef.length > 0) {
    const updUserRef = db.prepare('UPDATE users SET referral_code = ? WHERE id = ?');
    for (const u of usersWithoutRef) {
      const code = `ROAR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      updUserRef.run(code, u.id);
    }
  }

  // Backfill missing parent_f2_user_id on referrals from referrer's referred_by_user_id
  db.exec(`
    UPDATE referrals
    SET parent_f2_user_id = (
      SELECT u.referred_by_user_id FROM users u WHERE u.id = referrals.referrer_user_id
    )
    WHERE parent_f2_user_id IS NULL
      AND EXISTS (
        SELECT 1 FROM users u WHERE u.id = referrals.referrer_user_id AND u.referred_by_user_id IS NOT NULL
      );
  `);
}

const DEEP_PERSONALITY_SEEDS = [
  {
    slug: 'tiger',
    animal_en: 'Tiger',
    animal_vi: 'Hổ',
    traits_vi: 'Uy Lực Khai Nguyên · Quyết Đoán · Kỷ Luật Thép · Tiên Phong',
    traits_en: 'Primal Authority · Iron Discipline · Decisive Power · Vanguard',
    story_vi:
      'Trước khi tia nắng bình minh đầu tiên xé toạc màn sương dày trên sườn đất đỏ bazan Tây Nguyên, Chúa Sơn Lâm đã định đoạt trọn vẹn lãnh địa bằng sự tĩnh lặng đầy uy lực. Kẻ mang khí chất Hổ không bao giờ cần tiếng vỗ tay ồn ào để chứng minh vị thế — sức mạnh tối thượng nằm ở kỷ luật thép, ánh nhìn không dao động và cú ra đòn dứt khoát đúng thời khắc sinh tử.\n\nI. Huyền Tích Đại Ngàn — Tiếng Gầm Của Đỉnh Bình Minh\nGiữa những cánh rừng già Đắk Lắk nơi mạch đất núi lửa hàng triệu năm lắng tụ khoáng chất, cây cà phê Robusta cắm rễ sâu qua từng tầng đá ong để trụ vững trước nắng gió khắc nghiệt. Hổ sinh ra từ chính tinh thần sinh tồn mãnh liệt ấy: lặng lẽ tích tụ nội lực trong bóng râm, rèn giũa từng nhịp thở đều đặn, để rồi khi bước ra ánh sáng là toàn bộ khu rừng phải nghiêng mình lắng nghe.\n\nII. Khí Chất & Bản Lĩnh — Người Mở Đường Không Thỏa Hiệp\nLinh vật Hổ là tấm gương phản chiếu những nhà sáng lập, chiến binh thương trường và những con người đặt tiêu chuẩn kỷ luật lên trên sự dễ dãi. Họ không chờ đợi thời cơ thuận lợi mới bắt đầu; họ tự tay khai phá lối đi giữa địa hình hiểm trở nhất, gánh vác áp lực lớn nhất và biến thử thách thành bàn đạp cho những bước nhảy vọt không thể cản phá.\n\nIII. Nghệ Thuật Rang & Hợp Âm Hương Vị — ROAR COFFEE ĐẬM\nToàn bộ uy lực ấy được nghệ nhân rang ROAR COFFEE® cô đọng trong ROAR COFFEE ĐẬM: những lô Robusta sàng tuyển từ thủ phủ Buôn Ma Thuột – Đắk Lắk được rang mộc ở ngưỡng Full City+ kiểm soát chính xác đến từng giây sau tiếng nổ thứ nhất. Khi giọt chiết xuất đặc sánh rơi xuống đáy ly, tầng hương sô-cô-la đen 75%, đường nâu thắng caramel cháy cạnh và cacao rang bùng nổ mạnh mẽ, nâng đỡ bởi thể chất (body) dày quánh như nhung đen. Điểm khác biệt đẳng cấp nằm ở vị đắng trầm hùng, sạch sâu chứ không hề gắt khét — để lại dư vị ngọt ấm và cơn sóng tỉnh táo lan tỏa tức thì.\n\nIV. Nghi Thức Thưởng Thức & Tuyên Ngôn\nMột ly đen đá đậm đặc hoặc Phin cô đặc lúc 6 giờ sáng trước phiên họp chiến lược trọng đại hay trước khi mở màn một ngày chinh phục mới. Hãy nâng tách ROAR Đậm như lời tuyên thệ của riêng bạn: tĩnh tại trước giông bão, quyết liệt khi hành động, và luôn đứng ở tuyến đầu dẫn lối.',
    story_en:
      'Long before the first golden shaft of dawn pierces the highland mist over Vietnam’s red basalt plateaus, the Tiger has already claimed its dominion in focused silence. True strength never begs for applause—it lives in iron discipline, unblinking clarity, and decisive execution at the exact hour that decides everything.\n\nI. Highland Chronicle — The Roar Before Sunrise\nAcross the volcanic red soil of Dak Lak, where ancient lava beds feed highland roots through scorching dry seasons and monsoon storms, Robusta trees forge an unbreakable character. The Tiger archetype rises from this exact crucible of endurance: gathering coiled power in stillness until a single stride commands the entire valley.\n\nII. Character & Ethos — The Uncompromising Vanguard\nThe Tiger mirrors founders, frontline commanders, and relentless builders who hold personal discipline higher than comfort. They never wait for calm weather to march forward; they carve roads through uncharted terrain, shoulder the heaviest decisions, and convert pressure into unmistakable momentum.\n\nIII. Roast Architecture & Sensory Symphony — ROAR COFFEE ĐẬM\nEvery ounce of that inner force lives inside ROAR COFFEE ĐẬM. Carefully screened Dak Lak highland Robusta follows a calibrated Full City+ thermal curve, stopping with surgical precision to unlock 75% dark cacao, toasted brown-sugar caramel, and a dense, velvety full body. Instead of scorched harshness, each sip delivers clean authority, deep chocolate resonance, and an electrifying wave of clarity.\n\nIV. Ritual & Manifesto\nBrew it strong over crystal ice or in a concentrated Phin at 6:00 AM before high-stakes negotiations or marathon creative sprints. Raise the Tiger crest as your daily vow: composed in preparation, fearless in action, and forever first across the line.',
    product_association_vi: 'ROAR COFFEE ĐẬM',
    product_association_en: 'ROAR COFFEE ĐẬM',
    associated_product_slug: 'roar-dam-bold',
    is_future_collection: 0,
    image_key: 'mascot_tiger',
    sort_order: 1,
  },
  {
    slug: 'lion',
    animal_en: 'Lion',
    animal_vi: 'Sư Tử',
    traits_vi: 'Vương Giả Tĩnh Tại · Uy Nghi · Chuẩn Mực · Hồn Cốt Di Sản',
    traits_en: 'Sovereign Poise · Dignified Authority · Mastery · Timeless Heritage',
    story_vi:
      'Bậc quân vương đích thực chưa từng bị cuốn vào nhịp hối hả của đám đông. Uy nghi của Sư Tử nằm ở cốt cách đĩnh đạc, sự điềm tĩnh giữa tâm bão và sức nặng của một tầm vóc đủ khả năng neo giữ niềm tin cho cả một vương triều. Trong vũ trụ ROAR COFFEE®, Sư Tử là người gác đền của nghi thức cà phê Phin truyền thống Việt Nam — nơi từng giọt rơi chậm rãi chính là thước đo của chiều sâu tư duy.\n\nI. Huyền Tích Vương Giả — Nghệ Thuật Của Sự Chờ Đợi\nTừ hơn một thế kỷ nay, chiếc Phin nhôm nhỏ bé đã trở thành biểu tượng văn hóa không thể thay thế trên mọi góc phố Việt Nam. Sư Tử không chinh phục thế giới bằng sự nóng vội; ngài quan sát toàn cảnh từ đỉnh đồi cao, lắng nghe nhịp chảy của thời gian qua từng giọt cà phê óng ánh nhỏ xuống đáy ly thủy tinh — chậm rãi, đều đặn và đầy tự tôn.\n\nII. Khí Chất & Bản Lĩnh — Bậc Thầy Của Trật Tự & Tầm Vóc\nNhững người mang bản sắc Sư Tử là những nhà lãnh đạo bẩm sinh, những người đứng đầu gia tộc, doanh nghiệp và các đội ngũ kiến tạo giá trị bền vững. Họ mang lại cảm giác vững chãi ngay khi bước vào căn phòng: điềm đạm lắng nghe mọi góc nhìn, sắc bén tổng hợp đại cục và đưa ra quyết định mang tính định hướng dài hạn.\n\nIII. Nghệ Thuật Rang & Hợp Âm Hương Vị — ROAR COFFEE PHIN\nGắn liền với ROAR COFFEE PHIN, công thức phối trộn kinh điển kết hợp độ đầm chắc của Robusta Tây Nguyên chín cây cùng hạt Culi đơn nhân tuyển chọn giàu dưỡng chất. Qua dải rang Medium-Dark chuẩn xác, mỗi giọt Phin mở ra mùi thơm quyến rũ của ca cao rang nguyên chất, gỗ tuyết tùng trầm ấm, kẹo bơ cứng và hậu ngọt tròn trịa kéo dài. Khi uống đen không đường, cấu trúc vị cân bằng trang trọng; khi hòa cùng sữa đặc có đường và đá già, nó hóa thân thành ly Cà Phê Sữa Đá kinh điển đậm đà không thể chối từ.\n\nIV. Nghi Thức Thưởng Thức & Tuyên Ngôn\nHãy dành trọn 5 phút buổi sáng không màn hình, không vội vã — rót 25ml nước sôi 92°C ủ nở lớp bột cà phê thơm lừng, rồi lặng nhìn từng giọt vàng nâu lắng đọng. Đó là khoảng lặng vương giả để người dẫn dắt nhìn rõ toàn bộ bàn cờ lớn trước khi định đoạt ngày mới.',
    story_en:
      'True royalty never surrenders to the frantic tempo of the crowd. The Lion’s dominion lies in unshakable composure, majestic stillness at the eye of the storm, and a presence substantial enough to anchor an entire enterprise. Within ROAR COFFEE®, the Lion stands guardian over Vietnam’s classic Phin filter ritual—where patience itself becomes an exercise in statesmanship.\n\nI. Sovereign Chronicle — The Discipline of Time\nFor more than a century, the humble stainless Phin has shaped Vietnam’s contemplative morning rhythm. The Lion never rushes the crown; watching from the highland crest, it honors every deliberate amber drop gathering slowly inside the glass—measured, stately, and proud.\n\nII. Character & Ethos — Custodians of Order and Legacy\nThose aligned with the Lion are natural stewards, executives, and mentors who build institutions meant to endure across generations. Their arrival calms turbulent rooms: listening with breadth, synthesizing complexity, and speaking only when their verdict settles the path ahead.\n\nIII. Roast Architecture & Sensory Symphony — ROAR COFFEE PHIN\nPaired with ROAR COFFEE PHIN, this heritage architecture unites full-bodied Central Highlands Robusta with rounded, sun-ripened Culi Peaberry. Roasted to a balanced Medium-Dark sheen, it releases warm roasted cacao, aromatic cedarwood, and butterscotch sweetness. Savored black, it carries regal structure; stirred with condensed milk over ice, it elevates traditional Cà Phê Sữa Đá into an unforgettable signature.\n\nIV. Ritual & Manifesto\nClaim five unhurried morning minutes free of screens—bloom the grounds with 92°C water and watch each slow drop build quiet depth. Great leadership begins in stillness before it resounds in action.',
    product_association_vi: 'ROAR COFFEE PHIN',
    product_association_en: 'ROAR COFFEE PHIN',
    associated_product_slug: 'roar-phin-heritage',
    is_future_collection: 0,
    image_key: 'mascot_lion',
    sort_order: 2,
  },
  {
    slug: 'fox',
    animal_en: 'Fox',
    animal_vi: 'Cáo',
    traits_vi: 'Mưu Lược Tinh Anh · Nhạy Bén · Sáng Tạo · Chuẩn Xác Hiện Đại',
    traits_en: 'Tactical Brilliance · Creative Agility · Urban Wit · Precision',
    story_vi:
      'Trong kỷ nguyên mà luật chơi đổi thay từng giờ và thông tin cuộn chảy như thác lũ, lợi thế tuyệt đối không thuộc về kẻ to lớn nhất mà thuộc về khối óc đọc được chuyển động vi tế trước khi phần còn lại kịp nhận ra. Cáo là hiện thân của trí tuệ sắc sảo, khả năng xoay chuyển linh hoạt và gu thẩm mỹ hiện đại không ngừng tái định nghĩa giới hạn.\n\nI. Huyền Tích Bóng Rừng Sương — Bản Năng Của Bậc Quân Sư\nKhi ánh đèn thành phố lên cao cũng là lúc những ý tưởng đột phá nhất nảy mầm. Trong truyền thuyết phương Đông lẫn phương Tây, Cáo luôn là biểu tượng của bậc quân sư tinh anh: bước chân êm không để lại dấu vết, đôi mắt đọc vị mọi biến số và khả năng tìm ra lời giải thanh lịch nhất cho những bài toán hóc búa nhất.\n\nII. Khí Chất & Bản Lĩnh — Thế Hệ Kiến Tạo & Nghệ Nhân Hiện Đại\nBiểu tượng Cáo sinh ra cho các nhà thiết kế, kiến trúc sư, kỹ sư công nghệ, doanh nhân khởi nghiệp và những Barista hiện đại đầy đam mê. Họ yêu tốc độ nhưng không bao giờ đánh đổi sự tinh xảo; họ biến áp suất, nhiệt độ và thời gian thành sân chơi của những sáng tạo bất ngờ và phong cách sống đầy cá tính.\n\nIII. Nghệ Thuật Rang & Hợp Âm Hương Vị — ROAR COFFEE ESPRESSO\nROAR COFFEE ESPRESSO được thiết kế với độ chính xác như một cỗ máy đồng hồ Thụy Sĩ dành riêng cho bản sắc Cáo. Dải rang Medium-Dark cân bằng khéo léo giữa độ chua thanh lịch của Arabica cao nguyên Lâm Đồng và nền thể chất dày mượt từ Robusta tuyển chọn. Khi chiết xuất chuẩn 18g bột ở áp suất 9 bar trong đúng 28 giây (tỷ lệ 1:2), tách Espresso tỏa sáng với lớp crema hạt dẻ mịn màng, bùng mở nốt hạnh nhân rang giòn, bơ caramel mặn và sô-cô-la sữa ngọt thanh.\n\nIV. Nghi Thức Thưởng Thức & Tuyên Ngôn\nMột shot Double Espresso gọn ghẽ khởi động buổi brainstorm sáng, một ly Flat White mịn lụa cho cuộc gặp đối tác chiều, hay một ly Espresso Tonic cam vàng bùng nổ cảm hứng. Với Cáo, sáng tạo không phải khoảnh khắc ngẫu hứng — đó là nghệ thuật làm chủ từng chi tiết nhỏ nhất.',
    story_en:
      'In an era where playbooks rewrite themselves overnight, lasting advantage belongs not to the loudest giant, but to sharp minds that detect subtle patterns before anyone else notices. The Fox incarnates tactical brilliance, creative agility, and contemporary taste that continually redefines the frontier.\n\nI. Chronicle of the Shifting Horizon — The Strategist’s Instinct\nAcross Eastern lore and modern fable alike, the Fox is revered as the agile master strategist: moving lightly across complex terrain, reading hidden variables at a glance, and discovering the most elegant breakthrough where others see only dead ends.\n\nII. Character & Ethos — The Modern Creators and Craftspeople\nThe Fox belongs to designers, architects, engineers, creative directors, and progressive baristas. They embrace velocity without sacrificing finesse—transforming pressure, grind geometry, and timing into a playground for bold ideas.\n\nIII. Roast Architecture & Sensory Symphony — ROAR COFFEE ESPRESSO\nEngineered with Swiss-watch precision, ROAR COFFEE ESPRESSO balances luminous Lam Dong highland Arabica against silky, structured Robusta at a calibrated Medium-Dark profile. Pulled at 18g in to 36g out over 28 seconds at 9 bars, it crowns the cup with hazelnut crema and unfolds toasted almond, salted butter caramel, and polished milk chocolate.\n\nIV. Ritual & Manifesto\nEnjoy it as a crisp double shot before a product sprint, a velvety Flat White during afternoon studio reviews, or a sparkling iced Espresso Tonic. For the Fox, brilliance is never accidental—it is precision turned into art.',
    product_association_vi: 'ROAR COFFEE ESPRESSO',
    product_association_en: 'ROAR COFFEE ESPRESSO',
    associated_product_slug: 'roar-espresso',
    is_future_collection: 0,
    image_key: 'mascot_fox',
    sort_order: 3,
  },
  {
    slug: 'eagle',
    animal_en: 'Eagle',
    animal_vi: 'Đại Bàng',
    traits_vi: 'Tầm Nhìn Ngàn Mét · Đỉnh Cao · Hoàn Mỹ · Khát Vọng Chinh Phục',
    traits_en: 'Panoramic Vision · Altitude · Unyielding Excellence · Mastery',
    story_vi:
      'Sải đôi cánh kiêu hãnh trên tầng mây ngàn mét nhìn xuống toàn bộ dải đại ngàn trùng điệp, Đại Bàng chưa từng tìm kiếm những lối mòn an toàn. Khát vọng của Chúa Tể Bầu Trời hướng thẳng tới những đỉnh cao nơi không khí loãng nhất, gió mạnh nhất và tiêu chuẩn chất lượng được thiết lập ở mức tuyệt đối không khoan nhượng.\n\nI. Huyền Tích Đỉnh Mây — Ánh Mắt Xuyên Qua Chân Trời\nTrên những triền núi cao nguyên lộng gió nơi quả cà phê chín chậm dưới nắng vàng hanh và sương đêm mát lạnh, chỉ những hạt lớn nhất, chắc mẩy nhất mới tích tụ trọn vẹn tinh hoa đất trời. Đại Bàng chọn những đỉnh núi cao nhất làm tổ cũng như ROAR COFFEE® chỉ chọn lọc những lô hạt vượt qua sàng chuẩn S18 khắt khe nhất.\n\nII. Khí Chất & Bản Lĩnh — Chuẩn Mực Của Những Nhà Chinh Phục\nĐại Bàng là biểu tượng của những nhà hoạch định chiến lược, chủ đầu tư hệ thống khách sạn – nhà hàng hạng sang và những người thưởng thức coi sự hoàn mỹ là danh dự cá nhân. Họ nhìn xa hơn những biến động ngắn hạn, đặt ra chuẩn mực dẫn dắt thị trường và không bao giờ hài lòng với mức trung bình.\n\nIII. Nghệ Thuật Rang & Hợp Âm Hương Vị — ROAR COFFEE ESPRESSO GOLD\nROAR COFFEE ESPRESSO GOLD là bản tuyên ngôn kỹ thuật đỉnh cao gắn với huy hiệu Đại Bàng. Được kiến tạo từ các lô hạt sàng S18 đồng nhất theo phương pháp chế biến ướt (Washed CBU) và Honey cao cấp, từng mẻ rang tuân thủ biểu đồ nhiệt tinh vi nhằm bảo toàn trọn vẹn hương hoa cà phê trắng thanh khiết, vị ngọt sâu của mật ong rừng và cấu trúc axit sáng mượt. Dưới áp suất chiết xuất 9 bar chuẩn quốc tế, tách cà phê khoác lên lớp crema vằn hổ óng ánh như sắc vàng ròng.\n\nIV. Nghi Thức Thưởng Thức & Tuyên Ngôn\nSinh ra để tỏa sáng tại những quầy bar chuẩn Specialty, phòng chờ thương gia và bàn làm việc của những tầm nhìn lớn. Mỗi ngụm Espresso Gold là lời nhắc đầy kiêu hãnh: khi bạn nâng chuẩn của chính mình lên đỉnh cao, cả thế giới sẽ phải ngước nhìn.',
    story_en:
      'Soaring proudly above the thousand-meter cloud canopy over endless highland ridges, the Eagle never settles for comfortable valleys. The Sovereign of the Sky seeks summits where the air runs thin, the winds test every feather, and standards brook zero compromise.\n\nI. Chronicle of the Cloudline — Eyes Across the Horizon\nAlong windswept volcanic slopes where coffee cherries ripen slowly beneath crisp sun and cool mountain mist, only the densest, fullest beans lock in pure highland brilliance. Just as the Eagle builds its eyrie on the highest crag, ROAR COFFEE® reserves this crest strictly for top-tier Grade S18 selections.\n\nII. Character & Ethos — Architects of Benchmark Standards\nThe Eagle resonates with visionary strategists, luxury hospitality directors, and discerning connoisseurs who treat excellence as personal honor. Looking far beyond short-term noise, they define industry benchmarks and never accept mediocrity.\n\nIII. Roast Architecture & Sensory Symphony — ROAR COFFEE ESPRESSO GOLD\nROAR COFFEE ESPRESSO GOLD embodies the technical apex of the Eagle crest. Crafted from uniform Grade S18 Washed (CBU) and Honey-processed highland lots, precision roast curves safeguard luminous coffee-blossom fragrance, wildflower honey sweetness, and silky acidity. Extracted at 9 bars, it crowns the demitasse with gleaming golden tiger-striped crema.\n\nIV. Ritual & Manifesto\nBuilt to command flagship specialty espresso bars, executive lounges, and ambitious mornings. Every sip affirms a singular creed: elevate your standard to the summit, and the horizon opens beneath your wings.',
    product_association_vi: 'ROAR COFFEE ESPRESSO GOLD',
    product_association_en: 'ROAR COFFEE ESPRESSO GOLD',
    associated_product_slug: 'roar-espresso-gold',
    is_future_collection: 0,
    image_key: 'mascot_eagle',
    sort_order: 4,
  },
  {
    slug: 'wolf',
    animal_en: 'Wolf',
    animal_vi: 'Sói',
    traits_vi: 'Bản Lĩnh Bền Bỉ · Kiên Định · Độc Lập · Trung Thành Sắt Đá',
    traits_en: 'Unbreakable Endurance · Grit · Independent Spirit · Fierce Loyalty',
    story_vi:
      'Giữa sương lạnh đại ngàn và những cung đường đèo kéo dài bất tận, Sói không giành chiến thắng bằng một khoảnh khắc bùng nổ hào nhoáng rồi tắt lịm, mà bằng sức bền sắt đá đi tới tận cùng mục tiêu. Độc lập khi dấn thân một mình trước gió sương, trung thành tuyệt đối khi sát cánh cùng bầy đàn — đó là khí phách của những con người giữ lửa bền gan qua mọi thử thách.\n\nI. Huyền Tích Rừng Thông Đêm — Tiếng Hú Của Lòng Kiên Định\nKhi màn sương núi Tây Nguyên phủ kín lối đi và cái lạnh buốt giá thử thách mọi ý chí yếu mềm, Sói vẫn sải bước đều đặn hàng chục dặm đường mà không một giây lạc hướng. Sức mạnh của Sói đến từ nhịp tim ổn định, sự bền bỉ đáng kinh ngạc và niềm tin không lay chuyển vào con đường đã chọn.\n\nII. Khí Chất & Bản Lĩnh — Người Đồng Hành Của Những Hành Trình Dài Hơi\nLinh vật Sói thuộc về những nhà xây dựng đường dài, những tay lái xuyên màn đêm, những đội ngũ kỹ thuật bền bỉ giải quyết bài toán lớn và những tâm hồn tự do trọng chữ tín. Họ ít nói những lời hoa mỹ, nhưng luôn là người cuối cùng đứng vững khi dự án bước vào chặng nước rút cam go nhất.\n\nIII. Nghệ Thuật Rang & Hợp Âm Hương Vị — ROAR SÓI BỀN BỈ 500G\nROAR SÓI BỀN BỈ 500G được chế tác riêng để giữ vững bản lĩnh ngay cả trong điều kiện khắc nghiệt nhất của ly cà phê đá Việt Nam. Công thức phối trộn chuẩn mực 70% Robusta Honey S18 Đắk Lắk hòa quyện 30% Culi Natural Lâm Đồng được rang mộc ở ngưỡng Medium-Dark Agtron #46, khóa chặt cấu trúc sô-cô-la đắng 75%, gỗ tuyết tùng ấm và hạnh nhân rang bùi béo. Nhờ mật độ chiết xuất dày bền, dù đá tan dần theo thời gian, từng ngụm cà phê vẫn giữ trọn chiều sâu êm ái, không hề loãng vị hay gắt chát.\n\nIV. Nghi Thức Thưởng Thức & Tuyên Ngôn\nPha Phin đậm rót qua đá già cho hành trình dài cả buổi, hoặc ủ Cold Brew 14 giờ để nạp nguồn năng lượng bền bỉ suốt ngày làm việc. Biểu tượng Sói là lời nhắc kiên trung: đi nhanh có thể đi một đoạn, nhưng chính sức bền mới đưa bạn chạm tới đỉnh vinh quang.',
    story_en:
      'Across mist-veiled highland passes and unforgiving miles, the Wolf does not win by flashing briefly and fading—it prevails through iron endurance to the final horizon. Self-reliant when walking alone through mountain chill and fiercely loyal beside its pack, the Wolf embodies grit that outlasts every storm.\n\nI. Chronicle of the Pine Ridge — The Call of Endurance\nWhen highland fog swallows the trail and biting cold tests fragile resolve, the Wolf keeps a steady, unbroken stride for miles without losing its bearing. Its mastery is born of measured cadence, quiet stamina, and unshakable devotion to its north star.\n\nII. Character & Ethos — Companions of the Long Road\nThe Wolf archetype speaks to marathon builders, late-night drivers, dedicated project teams, and independent spirits whose word is their bond. Sparing with boasts yet relentless in follow-through, they are always the last ones standing when the hardest stretch arrives.\n\nIII. Roast Architecture & Sensory Symphony — ROAR STEADFAST WOLF 500G\nROAR STEADFAST WOLF 500G is engineered to hold unyielding structure even over melting ice. Uniting 70% Dak Lak Robusta Honey S18 with 30% Lam Dong Culi Natural clean-roasted to Agtron #46, it locks in 75% dark chocolate, warm cedarwood, and toasted almond richness. Even as ice slowly melts across a long afternoon, the cup remains dense, smooth, and deeply resonant.\n\nIV. Ritual & Manifesto\nBrew it in a Vietnamese Phin poured over solid ice or steep a 14-hour Cold Brew for steady all-day momentum. Speed wins sprints, the Wolf reminds us—endurance claims the territory.',
    product_association_vi: 'ROAR SÓI BỀN BỈ (RANG XAY 500G)',
    product_association_en: 'ROAR STEADFAST WOLF (GROUND 500G)',
    associated_product_slug: 'roar-soi-ben-bi',
    is_future_collection: 0,
    image_key: 'mascot_wolf',
    sort_order: 5,
  },
  {
    slug: 'owl',
    animal_en: 'Owl',
    animal_vi: 'Cú Mèo',
    traits_vi: 'Minh Triết Đêm Sâu · Tĩnh Tại · Thanh Tao · Chiều Sâu Trí Tuệ',
    traits_en: 'Midnight Wisdom · Luminous Clarity · Refinement · Deep Insight',
    story_vi:
      'Khi ánh đèn phố thị dịu xuống và mọi thanh âm ồn ã của ban ngày tan vào màn đêm tĩnh mịch, Cú Mèo mở rộng đôi mắt tinh anh để thấu cảm những tầng nghĩa sâu lắng mà sự vội vã thường che khuất. Đó là biểu tượng của trí tuệ điềm đạm, nghệ thuật lắng nghe tinh tế và gu thưởng thức đặt độ trong trẻo của hương hoa lên trên sức nặng của lửa rang.\n\nI. Huyền Tích Đồi Thông Sương — Minh Triết Ở Độ Cao 1.500 Mét\nTrên những triền đồi Cầu Đất – Đà Lạt quanh năm bảng lảng mây mù ở độ cao 1.500m, biên độ nhiệt ngày đêm chênh lệch lớn giúp từng trái Arabica chín chậm rãi, tích tụ dồi dào axit hữu cơ thanh tao và tinh dầu hoa quả quý giá. Cú Mèo chính là người gìn giữ vùng đất tri thức ấy — lặng lẽ, sáng suốt và đầy thi vị.\n\nII. Khí Chất & Bản Lĩnh — Những Tâm Hồn Chiêm Nghiệm & Sành Điệu\nBiểu tượng Cú Mèo tìm thấy sự đồng điệu sâu sắc nơi các học giả, nhà văn, nghệ sĩ, chuyên gia phân tích chiến lược và những người yêu cà phê đặc sản (Specialty Coffee) thực thụ. Họ không uống cà phê chỉ để chống buồn ngủ; họ thưởng thức từng tầng hương chuyển biến theo nhiệt độ tách cà phê như đọc một trang sách hay.\n\nIII. Nghệ Thuật Rang & Hợp Âm Hương Vị — ROAR CÚ MÈO THANH TAO\nROAR CÚ MÈO THANH TAO được tuyển tác thuần khiết từ 100% Arabica Cầu Đất 1.500m, rang sáng-vừa chuẩn mực (Light-Medium · Agtron #64) nhằm tôn vinh tối đa bản sắc vùng trồng (terroir) thay vì che lấp bằng mùi khói rang. Khi rót nước nóng 91°C xoay vòng qua phễu Pour-Over V60 hoặc ủ lạnh Cold Brew 18 giờ, dòng cà phê trong vắt tựa hổ phách bừng tỏa hương hoa nhài trắng, vỏ cam chanh chín mọng và khép lại bằng hậu ngọt thanh tao, tinh khiết tựa trà ô long thượng hạng.\n\nIV. Nghi Thức Thưởng Thức & Tuyên Ngôn\nHoàn hảo cho những đêm nghiên cứu minh mẫn, những sáng cuối tuần tĩnh lặng bên trang sách hay cuộc trò chuyện tri âm kéo dài hàng giờ. Nhấp một ngụm Cú Mèo Thanh Tao để lắng nghe thế giới bằng đôi tai sáng tỏ nhất của tâm trí.',
    story_en:
      'When urban clamor settles beneath a midnight sky, the Owl opens its luminous gaze to perceive subtle truths veiled by daytime haste. It embodies contemplative intellect, unhurried discernment, and a connoisseur’s palate devoted to floral clarity over heavy roast weight.\n\nI. Chronicle of the Mist Plateau — Wisdom at 1,500 Meters\nAcross the cloud-wrapped slopes of Cau Dat in Da Lat at 1,500 meters elevation, crisp alpine nights slow cherry maturation so every Arabica bean concentrates delicate organic acids and fragrant botanical oils. The Owl watches over this sanctuary of clarity—unhurried, observant, and poetic.\n\nII. Character & Ethos — Scholars, Thinkers, and Sensory Purists\nThe Owl finds deep kinship with researchers, writers, strategists, artists, and true specialty coffee devotees. They never drink merely to chase fatigue; they trace how aromatics evolve from hot bloom to cool finish like turning pages in a treasured classic.\n\nIII. Roast Architecture & Sensory Symphony — ROAR SCHOLAR OWL\nCrafted from 100% single-origin Cau Dat 1,500m Arabica and Light-Medium roasted to Agtron #64, ROAR SCHOLAR OWL celebrates pure terroir transparency. Poured gracefully through a V60 filter at 91°C or cold-steeped for 18 hours, its amber clarity opens with white jasmine blossoms, sweet candied citrus peel, and a pristine oolong tea sweetness.\n\nIV. Ritual & Manifesto\nTailored for lucid midnight studies, serene Sunday reading hours, and unhurried dialogue among kindred minds. Sip slowly—clarity always speaks clearest in stillness.',
    product_association_vi: 'ROAR CÚ MÈO THANH TAO (POUR-OVER & COLD BREW)',
    product_association_en: 'ROAR SCHOLAR OWL (FILTER & COLD BREW)',
    associated_product_slug: 'roar-cu-meo-thanh-tao',
    is_future_collection: 0,
    image_key: 'mascot_owl',
    sort_order: 6,
  },
  {
    slug: 'black-panther',
    animal_en: 'Black Panther',
    animal_vi: 'Báo Đen',
    traits_vi: 'Huyền Thoại Ẩn Mình · Độc Bản Thượng Lưu · Quyền Lực Lặng Lẽ · Kiệt Tác Reserve',
    traits_en: 'Silent Sovereign · Quiet Luxury · Rare Exclusivity · Collector Masterpiece',
    story_vi:
      'Trong bóng đêm tĩnh mịch như nhung đen của đại ngàn nguyên sinh, Báo Đen lướt đi không một tiếng động — nhưng mọi giác quan trong khu rừng đều lập tức nhận ra sự hiện diện của bậc đế vương ẩn mình. Không cần phô trương danh xưng hay ánh hào quang ồn ã, Báo Đen định nghĩa đẳng cấp tối thượng của giới tinh hoa: sắc đen huyền bí, ánh vàng champagne trầm mặc và sức hút độc bản không thể sao chép.\n\nI. Huyền Tích Đêm Huyền Diệu — Vẻ Đẹp Của Sự Quý Hiếm Tuyệt Đối\nTrong tự nhiên, Báo Đen là kỳ quan hiếm gặp bậc nhất — mang trong mình cấu trúc sắc tố huyền bí ẩn chứa hoa văn chìm chỉ khẽ lộ diện dưới góc sáng tinh tế nhất. Tại ROAR COFFEE®, Báo Đen đại diện cho nghệ thuật "Quiet Luxury" (xa xỉ thầm lặng): càng chiêm nghiệm lâu, người thưởng thức càng khám phá thêm những tầng sâu tinh xảo mà ánh nhìn vội vã không thể chạm tới.\n\nII. Khí Chất & Bản Lĩnh — Giới Tinh Hoa & Những Khoảnh Khắc Lịch Sử\nBiểu tượng Báo Đen được dành riêng cho những nhà lãnh đạo đỉnh cao, các nhà sưu tầm duy mỹ và những cuộc gặp gỡ mang tính bước ngoặt. Đó là cốt cách của người không bao giờ cần nâng giọng để khẳng định uy tín — chỉ một ánh nhìn điềm tĩnh, một cái bắt tay chắc chắn và sự lựa chọn hoàn hảo đến từng chi tiết cũng đủ nói lên tất cả.\n\nIII. Nghệ Thuật Rang & Hợp Âm Hương Vị — ROAR COFFEE SIGNATURE RESERVE\nKiệt tác độc bản ấy kết tinh trong ROAR COFFEE SIGNATURE RESERVE — bản giao hưởng kiến trúc mang tỷ lệ vàng bất hủ: 60% Robusta đại ngàn chín mọng tạo nền uy lực sâu lắng, 20% hạt Culi đơn nhân quý hiếm (chỉ chiếm chưa đầy 5% sản lượng thu hoạch tự nhiên) mang lại độ tròn đầy nhung lụa, và 20% Arabica cao nguyên 1.500m nâng tầng hương phức hợp. Qua quy trình rang chậm từng mẻ nhỏ và ủ ổn định hương khí kiểm soát chặt chẽ, tách cà phê mở ra bản hòa âm đa tầng của cacao nguyên bản, vani ấm Madagascar, quả sung chín sấy khô cùng lớp hậu vị nhung lụa (cashmere finish) lưu luyến bất tận.\n\nIV. Nghi Thức Thưởng Thức & Tuyên Ngôn Độc Bản\nKhoác lên diện mạo hộp thiếc đen mờ dập nổi ánh vàng champagne chuẩn mực quà tặng ngoại giao, Báo Đen Signature Reserve sinh ra cho những phòng họp thượng đỉnh, những bản ký kết lịch sử và những phòng khách hạng sang. Bởi có những đỉnh cao không dành cho số đông — chỉ dành cho những tâm hồn biết nhận ra giá trị của kiệt tác độc bản.',
    story_en:
      'Through the velvet stillness of the primeval midnight canopy, the Black Panther glides without a single sound—yet every living instinct immediately senses an unrivaled sovereign. Requiring neither fanfare nor proclamation, it defines the supreme register of quiet luxury: obsidian depth, burnished champagne gold, and an aura impossible to imitate.\n\nI. Midnight Chronicle — The Majesty of Absolute Rarity\nIn nature, the melanistic Black Panther is an extraordinary marvel—concealing ghostly rosettes beneath a coat of liquid obsidian that reveal themselves only under discerning light. Within ROAR COFFEE®, it embodies true quiet luxury: the deeper you contemplate its craft, the more luminous layers emerge beyond casual sight.\n\nII. Character & Ethos — Connoisseurs of Milestone Moments\nThe Black Panther crest is reserved for apex executives, aesthetic collectors, and decisive encounters that shape legacies. It reflects those who never raise their voice to command respect—where poise, restraint, and exacting taste speak volumes.\n\nIII. Roast Architecture & Sensory Symphony — ROAR COFFEE SIGNATURE RESERVE\nThat pinnacle craftsmanship culminates in ROAR COFFEE SIGNATURE RESERVE—an architectural golden triad of 60% selected highland Robusta for commanding gravity, 20% rare single-bean Culi Peaberry (under 5% of natural harvests) for seamless velvety density, and 20% high-altitude Arabica for soaring aromatic nuance. Small-batch slow-roasted and rested under strict atmospheric control, every cup unfolds pure cacao nib, warm Madagascar vanilla, dried dark fig, and a lingering cashmere finish.\n\nIV. Collector Ritual & Manifesto\nPresented in an embossed matte-obsidian canister accented in champagne gold, Black Panther Signature Reserve graces diplomatic gift exchanges, landmark signings, and private tasting sanctuaries. Some summits are never built for the crowd—only for collectors of the extraordinary.',
    product_association_vi: 'ROAR COFFEE SIGNATURE RESERVE',
    product_association_en: 'ROAR COFFEE SIGNATURE RESERVE',
    associated_product_slug: 'signature-reserve',
    is_future_collection: 0,
    image_key: 'mascot_panther',
    sort_order: 7,
  },
  {
    slug: 'dragon',
    animal_en: 'Imperial Dragon',
    animal_vi: 'Rồng Thăng Long',
    traits_vi: 'Hào Khí Ngàn Năm · Khí Phách Bứt Phá · Vươn Tầm Thế Giới · Di Sản Đại Ngàn Việt',
    traits_en: 'Millennial Heritage · Breakthrough Fire · Global Ascent · Sovereign Vietnamese Craft',
    story_vi:
      'Nơi mây ngàn hội tụ trên miền đất đỏ bazan trăm triệu năm tuổi của dải trường sơn hùng vĩ, Rồng Thăng Long vươn mình giữa trời cao như biểu tượng tối thượng của hào khí Á Đông và khát vọng đưa hạt cà phê Việt Nam bước lên đỉnh vinh quang thế giới. Nếu Báo Đen là quyền lực trầm mặc của chiều sâu tinh hoa, thì Rồng Thăng Long chính là ngọn lửa khai vận — biểu trưng cho thế hệ tiên phong dám mơ lớn, phá vỡ mọi giới hạn và khắc tên mình vào lịch sử.\n\nI. Huyền Tích Long Mạch Cao Nguyên — Khí Thiêng Đất Đỏ & Mây Ngàn\nTừ thuở kinh thành Thăng Long rực rỡ ánh rồng bay lên giữa trời phương Nam, hình tượng Rồng đã trở thành mạch nguồn của ý chí vươn tầm, trí tuệ khai phóng và phồn vinh bền vững. Trên dải cao nguyên Tây Nguyên – Lâm Đồng, nơi đất đỏ bazan ôm ấp dòng nước suối nguồn và gió biển Đông hòa quyện cùng mây núi 1.500m, những hạt cà phê tinh túy nhất của Việt Nam kết tinh trọn vẹn linh khí trời đất — chờ ngày cất cánh vươn ra năm châu.\n\nII. Khí Chất & Bản Lĩnh — Hào Khí Của Những Nhà Kiến Tạo Thời Đại\nRồng Thăng Long là linh vật dành cho những nhà tiên phong mang khát vọng lớn lao, những doanh nhân đưa thương hiệu Việt chinh phục thị trường quốc tế và những trái tim rực cháy niềm tự hào nguồn cội. Họ không bị trói buộc bởi lối mòn cũ kỹ; mỗi bước tiến của họ đều mang tầm vóc mở đường, truyền cảm hứng và nâng tầm cả một cộng đồng phía sau.\n\nIII. Nghệ Thuật Rang & Hợp Âm Hương Vị — ROAR RỒNG THĂNG LONG 500G\nHào khí ngàn năm ấy được nghệ nhân ROAR COFFEE® rèn giũa thành ROAR RỒNG THĂNG LONG (TUYỂN CHỌN 500G) — tuyệt phẩm hội tụ tam tinh hoa vùng nguyên liệu trứ danh bậc nhất Việt Nam: 50% Robusta Honey S18 Đắk Lắk phơi giàn mật ong tạo nội lực dày sâu rực rỡ, 30% Arabica Cầu Đất 1.500m chế biến ướt Washed CBU mở tầng hương hoa núi thanh thoát, và 20% Culi S18 Tuyển Chọn mang độ cân bằng uy nghi trọn vẹn. Dưới ngọn lửa rang chuẩn nghệ nhân, tách cà phê bùng tỏa hương mật ong rừng đại ngàn, cacao rang đậm quyện chút gia vị quế hồi ấm áp, khép lại bằng dư vị vương giả kéo dài bất tận.\n\nIV. Nghi Thức Thưởng Thức & Tuyên Ngôn Hào Khí\nHãy thưởng thức ROAR Rồng Thăng Long trong những buổi sáng khai trương, trước thời khắc khởi động dự án trọng đại hay trong những buổi tiếp đón bằng hữu phương xa để kể câu chuyện tự hào về hạt cà phê Việt Nam. Một tách cà phê, ngàn năm hào khí — cùng ROAR COFFEE® vươn mình chạm tới đỉnh cao thế giới.',
    story_en:
      'Where monsoon clouds crown the hundred-million-year-old red basalt plateaus of Vietnam’s majestic highlands, the Imperial Dragon ascends as the supreme crest of Eastern dignity and the audacious ambition to place Vietnamese specialty coffee atop the world stage. If the Black Panther embodies whispered midnight elegance, the Imperial Dragon is the rising flame of destiny—honoring visionaries who shatter ceilings and carve their mark into history.\n\nI. Chronicle of the Highland Dragon Vein — Volcanic Earth & Mountain Mist\nSince the golden dawn when the ascending dragon named Thang Long, its silhouette has signified soaring intellect, sovereign courage, and enduring prosperity. Across Vietnam’s Central Highlands—where volcanic basalt earth meets crisp 1,500-meter mountain air—our finest cherries absorb the elemental vitality of sky and soil, poised to carry Vietnamese excellence across every continent.\n\nII. Character & Ethos — Pioneers Who Elevate an Era\nThe Imperial Dragon belongs to visionary founders, global ambassadors of Vietnamese enterprise, and bold spirits fueled by pride in their roots. Unbound by convention, every stride they take opens new skies and elevates everyone marching beside them.\n\nIII. Roast Architecture & Sensory Symphony — ROAR IMPERIAL DRAGON 500G\nThat millennial fire is forged into ROAR IMPERIAL DRAGON (HERITAGE 500G)—a triumphant triad uniting Vietnam’s three crowning terroirs: 50% Dak Lak Robusta Honey S18 sun-dried on raised beds for resonant inner power, 30% Cau Dat 1,500m Washed CBU Arabica for luminous floral lift, and 20% Hand-Selected Culi S18 Peaberry for regal roundness. Master-roasted to perfection, every cup unveils wild highland honey, deep dark cacao, hints of warm spiced cinnamon, and an unbroken imperial finish.\n\nIV. Ceremonial Ritual & Manifesto\nPour ROAR Imperial Dragon on grand opening mornings, ahead of landmark launches, or when welcoming international guests to share the proud heritage of Vietnamese coffee. One cup, a thousand years of rising spirit—soaring with ROAR COFFEE® onto the global stage.',
    product_association_vi: 'ROAR RỒNG THĂNG LONG (TUYỂN CHỌN 500G)',
    product_association_en: 'ROAR IMPERIAL DRAGON (HERITAGE 500G)',
    associated_product_slug: 'roar-rong-thang-long',
    is_future_collection: 0,
    image_key: 'mascot_dragon',
    sort_order: 8,
  },
];

const ROASTED_COFFEE_BEANS_SEEDS: Array<{
  slug: string;
  sku: string;
  gradeCode: string;
  barcode: string;
  name_vi: string;
  name_en: string;
  subtitle_vi: string;
  subtitle_en: string;
  description_vi: string;
  description_en: string;
  coffee_type: string;
  blend_summary_vi: string;
  blend_summary_en: string;
  roast_profile_vi: string;
  roast_profile_en: string;
  tasting_notes_vi: string;
  tasting_notes_en: string;
  brewing_methods: string[];
  tierPricesVnd: [number, number, number, number, number];
  inventory: number;
  screen_size: string;
  processing_method: string;
  origin_region: string;
  harvest_year: string;
  grading_spec: string;
  featured: number;
}> = [
  {
    slug: 'roasted-beans-robusta-s18',
    sku: 'RC-RBN-ROS18',
    gradeCode: 'RO-S18',
    barcode: generateEan13Barcode(9101),
    name_vi: 'CÀ PHÊ HẠT RANG ROBUSTA S18',
    name_en: 'ROASTED COFFEE BEANS ROBUSTA S18',
    subtitle_vi: 'Mã phẩm cấp RO-S18 · Hạt rang nguyên chất sàng 18 tiêu chuẩn quán & rang xay sỉ',
    subtitle_en: 'Grade RO-S18 · Screen 18 Whole Roasted Beans for Cafés & Wholesale',
    description_vi:
      'Hạt cà phê Robusta tuyển chọn kích thước sàng 18 (7.1mm) thu hoạch chín từ cao nguyên bazan Đắk Lắk – Gia Lai, rang công nghiệp kiểm soát hồi nhiệt giúp hạt chín đều từ tâm ra vỏ. Mang đến body dày đầm, lớp crema nâu hổ phách bền vững, vị đắng thanh sạch không khét, tối ưu cho pha máy Espresso phối trộn, pha Phin truyền thống và hệ thống chuỗi quán cà phê.',
    description_en:
      'Selected Screen 18 (7.1mm) highland Robusta harvested ripe across Đắk Lắk and Gia Lai, precision drum-roasted for uniform core development. Delivers heavy body, dense amber crema, clean dark-cacao bitterness, and reliable daily extraction for espresso blends, Vietnamese Phin, and high-volume café chains.',
    coffee_type: '100% Robusta S18 (Hạt rang nguyên chất)',
    blend_summary_vi: '100% Robusta sàng 18 · Thuần hạt rang nguyên chất không tẩm ướp',
    blend_summary_en: '100% Screen 18 Robusta · Pure unflavored whole roasted beans',
    roast_profile_vi: 'Rang Vừa-Đậm (Medium-Dark · Agtron ~48)',
    roast_profile_en: 'Medium-Dark Roast (Agtron ~48)',
    tasting_notes_vi: 'Sô-cô-la đen · Hạt dẻ rang · Đường thắng · Crema dày bền',
    tasting_notes_en: 'Dark chocolate · Roasted hazelnut · Caramelized sugar · Heavy crema',
    brewing_methods: ['Espresso', 'Vietnamese Phin', 'Moka Pot', 'Commercial Roasting'],
    tierPricesVnd: [240000, 225000, 210000, 195000, 180000],
    inventory: 1800,
    screen_size: 'S18 (7.1mm)',
    processing_method: 'Natural (Phơi giàn tự nhiên)',
    origin_region: 'Đắk Lắk & Gia Lai',
    harvest_year: 'Vụ mùa mới nhất (Rang tươi theo tuần)',
    grading_spec: 'RO-S18 · Sàng 18 sạch tạp chất · Rang mới 100%',
    featured: 1,
  },
  {
    slug: 'roasted-beans-culi-s18',
    sku: 'RC-RBN-CUS18',
    gradeCode: 'CU-S18',
    barcode: generateEan13Barcode(9102),
    name_vi: 'CÀ PHÊ HẠT RANG CULI S18',
    name_en: 'ROASTED COFFEE BEANS CULI S18',
    subtitle_vi: 'Mã phẩm cấp CU-S18 · Hạt đơn tròn (Peaberry) rang mộc đậm đà chiều sâu',
    subtitle_en: 'Grade CU-S18 · Screen 18 Peaberry Whole Roasted Beans',
    description_vi:
      'Hạt Culi đơn nhân tròn trịa được phân tách riêng qua hệ thống sàng trọng lực kích thước S18, tích tụ hàm lượng caffeine và tinh dầu tự nhiên cao hơn hạt dẹt thông thường. Quá trình rang kiểm soát tốc độ tăng nhiệt chậm ở giai đoạn Maillard cho tách cà phê sánh đậm, hương ca cao nồng nàn và hậu vị ngọt sâu lý tưởng cho cả uống thuần hoặc phối blend cao cấp.',
    description_en:
      'Density-sorted Screen 18 Peaberry (single-seed cherry) beans naturally richer in caffeine and essential oils. Slow Maillard-phase roasting locks in intense syrupy body, pronounced roasted cocoa aromatics, and a lingering sweet finish suited for straight Phin brewing or premium signature blends.',
    coffee_type: '100% Culi / Peaberry S18 (Hạt rang nguyên chất)',
    blend_summary_vi: '100% Culi sàng 18 chọn lọc hạt tròn đồng nhất',
    blend_summary_en: '100% Screen 18 Peaberry · Uniform single-bean morphology',
    roast_profile_vi: 'Rang Đậm chuẩn mực (Full City Roast · Agtron ~45)',
    roast_profile_en: 'Full City Roast (Agtron ~45)',
    tasting_notes_vi: 'Ca cao đắng · Gỗ tuyết tùng · Mạch nha · Caffeine đậm sâu',
    tasting_notes_en: 'Bitter cocoa · Cedar spice · Dark malt · Concentrated body',
    brewing_methods: ['Vietnamese Phin', 'Espresso', 'Moka Pot', 'Iced Milk Coffee'],
    tierPricesVnd: [275000, 255000, 240000, 225000, 210000],
    inventory: 1200,
    screen_size: 'S18 Peaberry',
    processing_method: 'Natural (Thu hái chín chọn lọc)',
    origin_region: 'Đắk Lắk & Đắk Nông',
    harvest_year: 'Vụ mùa mới nhất (Rang tươi theo tuần)',
    grading_spec: 'CU-S18 · Culi sàng 18 tuyển chọn · Không độn bơ bắp',
    featured: 1,
  },
  {
    slug: 'roasted-beans-arabica-s18',
    sku: 'RC-RBN-ARS18',
    gradeCode: 'AR-S18',
    barcode: generateEan13Barcode(9103),
    name_vi: 'CÀ PHÊ HẠT RANG ARABICA S18',
    name_en: 'ROASTED COFFEE BEANS ARABICA S18',
    subtitle_vi: 'Mã phẩm cấp AR-S18 · Arabica Cầu Đất – Lâm Đồng hương hoa trái thanh tao',
    subtitle_en: 'Grade AR-S18 · Highland Arabica Screen 18 Whole Roasted Beans',
    description_vi:
      'Tuyển chọn từ những vườn Arabica Catimor vùng cao Cầu Đất – Lạc Dương (Lâm Đồng) ở độ cao 1.450–1.600m, hạt đạt chuẩn sàng lớn S18. Hồ sơ rang Vừa (Medium) giữ trọn độ chua trái cây sáng mịn, mùi hoa cà phê và hương caramel ngọt dịu — lý tưởng cho quầy Espresso Specialty, Pour-over hoặc phối tăng hương cho gu máy hiện đại.',
    description_en:
      'High-elevation Screen 18 Catimor Arabica grown across Cầu Đất and Lạc Dương (1,450–1,600m, Lâm Đồng). Roasted to a balanced Medium profile to showcase sparkling citrus acidity, coffee-blossom aromatics, and clean milk-chocolate sweetness for specialty espresso and filter bars.',
    coffee_type: '100% Arabica S18 (Hạt rang nguyên chất)',
    blend_summary_vi: '100% Arabica sàng 18 Cầu Đất – Lâm Đồng thuần chất',
    blend_summary_en: '100% Highland Arabica Screen 18 · Single-region origin',
    roast_profile_vi: 'Rang Vừa (Medium Roast · Agtron ~58)',
    roast_profile_en: 'Medium Roast (Agtron ~58)',
    tasting_notes_vi: 'Hoa nhài · Cam chín · Sô-cô-la sữa · Hậu ngọt thanh',
    tasting_notes_en: 'Jasmine blossom · Ripe citrus · Milk chocolate · Clean sweet finish',
    brewing_methods: ['Espresso', 'Pour-over', 'Cold Brew', 'French Press'],
    tierPricesVnd: [360000, 335000, 315000, 295000, 275000],
    inventory: 950,
    screen_size: 'S18 (7.1mm+)',
    processing_method: 'Washed / Natural Highland Lot',
    origin_region: 'Cầu Đất – Lâm Đồng',
    harvest_year: 'Vụ mùa mới nhất (Rang tươi theo tuần)',
    grading_spec: 'AR-S18 · Arabica sàng 18 tuyển chọn cao nguyên',
    featured: 1,
  },
  {
    slug: 'roasted-beans-arabica-s18-cbu',
    sku: 'RC-RBN-ARS18CBU',
    gradeCode: 'AR-S18-CBU',
    barcode: generateEan13Barcode(9104),
    name_vi: 'CÀ PHÊ HẠT RANG ARABICA S18 CBU',
    name_en: 'ROASTED COFFEE BEANS ARABICA S18 CBU',
    subtitle_vi: 'Mã phẩm cấp AR-S18-CBU · Arabica chế biến ướt (CBU) sạch vị tiêu chuẩn cao',
    subtitle_en: 'Grade AR-S18-CBU · Full-Washed Arabica Screen 18 Roasted Beans',
    description_vi:
      'Phiên bản Arabica S18 chế biến ướt hoàn toàn (CBU — Full Washed) lên men có kiểm soát trong bể sạch 18–24 giờ và rửa nước suối cao nguyên. Khi lên trống rang vừa-sáng, hạt cho tách cà phê cực kỳ trong trẻo, hậu vị sáng bừng nốt chanh vàng, quả mọng đỏ và mật ong thanh, đạt chuẩn khắt khe cho quầy Barista chuyên nghiệp và khách sạn 5 sao.',
    description_en:
      'Full-Washed (CBU) Screen 18 highland Arabica subjected to 18–24 hour controlled clean-tank fermentation. Medium-Light precision roasting highlights crystal clarity, bright lemon-verbena acidity, red berry notes, and crisp honeyed sweetness suited for specialty cafés and 5-star hospitality.',
    coffee_type: '100% Arabica S18 CBU (Chế biến ướt)',
    blend_summary_vi: '100% Arabica S18 chế biến ướt (CBU Washed) lên men kiểm soát',
    blend_summary_en: '100% Full-Washed CBU Arabica S18 · High-clarity lot',
    roast_profile_vi: 'Rang Sáng-Vừa (Light-Medium · Agtron ~62)',
    roast_profile_en: 'Light-Medium Roast (Agtron ~62)',
    tasting_notes_vi: 'Trà xanh hoa trắng · Chanh vàng · Mật ong · Vị sạch trong trẻo',
    tasting_notes_en: 'White tea floral · Meyer lemon · Wild honey · Crisp clarity',
    brewing_methods: ['Pour-over', 'Espresso', 'Cold Brew', 'French Press'],
    tierPricesVnd: [390000, 365000, 345000, 325000, 305000],
    inventory: 720,
    screen_size: 'S18 (7.1mm+)',
    processing_method: 'CBU (Full Washed)',
    origin_region: 'Cầu Đất – Lạc Dương (Lâm Đồng)',
    harvest_year: 'Vụ mùa mới nhất (Rang tươi theo tuần)',
    grading_spec: 'AR-S18-CBU · Chế biến ướt sạch tiêu chuẩn HORECA & Specialty',
    featured: 1,
  },
  {
    slug: 'roasted-beans-robusta-s18-cbu',
    sku: 'RC-RBN-ROS18CBU',
    gradeCode: 'RO-S18-CBU',
    barcode: generateEan13Barcode(9105),
    name_vi: 'CÀ PHÊ HẠT RANG ROBUSTA S18 CBU',
    name_en: 'ROASTED COFFEE BEANS ROBUSTA S18 CBU',
    subtitle_vi: 'Mã phẩm cấp RO-S18-CBU · Fine Robusta chế biến ướt sạch vị, ngọt hậu cho Espresso',
    subtitle_en: 'Grade RO-S18-CBU · Washed Fine Robusta S18 Roasted Beans',
    description_vi:
      'Dòng Fine Robusta sàng 18 chế biến ướt (CBU) loại bỏ hoàn toàn vị chát gắt và tạp mùi đất thường gặp ở Robusta phơi khô truyền thống. Nhờ quá trình tách vỏ thịt tươi và lên men kiểm soát, Robusta S18 CBU sau rang giữ được độ sánh dày ấn tượng, lớp crema mịn như nhung cùng vị sô-cô-la sữa và hạnh nhân mượt mà — lựa chọn hàng đầu cho quán Espresso hiện đại.',
    description_en:
      'Wet-processed (CBU) Fine Robusta Screen 18 crafted to eliminate harsh earthiness while maximizing sweetness and crema density. Fresh cherry pulping and controlled fermentation produce clean chocolate-almond smoothness with luxurious espresso mouthfeel—a favorite among modern espresso chains.',
    coffee_type: '100% Fine Robusta S18 CBU (Chế biến ướt)',
    blend_summary_vi: '100% Robusta sàng 18 chế biến ướt (CBU Washed) sạch vị cao cấp',
    blend_summary_en: '100% CBU Washed Fine Robusta S18 · Clean cup profile',
    roast_profile_vi: 'Rang Vừa (Medium Roast · Agtron ~52)',
    roast_profile_en: 'Medium Roast (Agtron ~52)',
    tasting_notes_vi: 'Sô-cô-la sữa · Hạnh nhân bùi · Mật mía · Crema mịn dày không gắt',
    tasting_notes_en: 'Milk chocolate · Toasted almond · Cane sugar · Smooth silky crema',
    brewing_methods: ['Espresso', 'Vietnamese Phin', 'Moka Pot', 'Iced Milk Coffee'],
    tierPricesVnd: [265000, 248000, 232000, 218000, 202000],
    inventory: 1500,
    screen_size: 'S18 (7.1mm)',
    processing_method: 'CBU (Full Washed Fine Robusta)',
    origin_region: 'Đắk Lắk & Lâm Đồng',
    harvest_year: 'Vụ mùa mới nhất (Rang tươi theo tuần)',
    grading_spec: 'RO-S18-CBU · Fine Robusta chế biến ướt chuẩn pha máy',
    featured: 1,
  },
  {
    slug: 'roasted-beans-robusta-s18-honey',
    sku: 'RC-RBN-ROS18HON',
    gradeCode: 'RO-S18-HONEY',
    barcode: generateEan13Barcode(9106),
    name_vi: 'CÀ PHÊ HẠT RANG ROBUSTA S18 HONEY',
    name_en: 'ROASTED COFFEE BEANS ROBUSTA S18 HONEY',
    subtitle_vi: 'Mã phẩm cấp RO-S18-HONEY · Robusta S18 chế biến mật ong ngọt đậm hương trái chín',
    subtitle_en: 'Grade RO-S18-HONEY · Honey-Processed Robusta S18 Roasted Beans',
    description_vi:
      'Quả cà phê Robusta chín đỏ 100% vùng Krông Năng – Đắk Lắk được xát vỏ giữ nguyên lớp nhầy mật ong (mucilage) và phơi giàn lưới nâng cao trong 16–20 ngày. Đường tự nhiên thẩm thấu sâu vào nhân giúp hạt Robusta S18 Honey sau rang tỏa hương mít chín nhẹ, caramel mật ong và sô-cô-la ngọt hậu — cân bằng hoàn hảo cho cả Phin đá lẫn Espresso.',
    description_en:
      '100% red-ripe Robusta cherries from Krông Năng – Đắk Lắk pulped with mucilage intact and slow-dried on raised beds for 16–20 days. Natural fruit sugars infuse the bean before roasting, yielding honeyed caramel richness, subtle ripe jackfruit sweetness, and rounded chocolate depth across Phin and Espresso.',
    coffee_type: '100% Robusta S18 Honey Process',
    blend_summary_vi: '100% Robusta sàng 18 chế biến Honey (Giữ lớp nhầy mật ong tự nhiên)',
    blend_summary_en: '100% Honey-Processed Robusta S18 · Raised-bed dried',
    roast_profile_vi: 'Rang Vừa-Đậm (Medium-Dark Honey Profile · Agtron ~50)',
    roast_profile_en: 'Medium-Dark Honey Roast (Agtron ~50)',
    tasting_notes_vi: 'Mật ong hoa cà phê · Caramel bơ · Mít chín dịu · Hậu ngọt kéo dài',
    tasting_notes_en: 'Coffee-blossom honey · Butterscotch · Subtle tropical fruit · Long sweet finish',
    brewing_methods: ['Espresso', 'Vietnamese Phin', 'Cold Brew', 'Iced Milk Coffee'],
    tierPricesVnd: [285000, 268000, 252000, 236000, 220000],
    inventory: 1350,
    screen_size: 'S18 (7.1mm)',
    processing_method: 'Honey Process (Phơi giàn nâng cao)',
    origin_region: 'Krông Năng – Đắk Lắk',
    harvest_year: 'Vụ mùa mới nhất (Rang tươi theo tuần)',
    grading_spec: 'RO-S18-HONEY · Chế biến mật ong 100% quả chín đỏ',
    featured: 1,
  },
];

const RETAIL_NEW_LINES_SEEDS: Array<{
  slug: string;
  sku: string;
  barcode: string;
  category: 'roasted' | 'roasted_beans' | 'instant' | 'pepper';
  sub_category: string;
  name_vi: string;
  name_en: string;
  subtitle_vi: string;
  subtitle_en: string;
  description_vi: string;
  description_en: string;
  coffee_type: string;
  blend_summary_vi: string;
  blend_summary_en: string;
  roast_profile_vi: string;
  roast_profile_en: string;
  tasting_notes_vi: string;
  tasting_notes_en: string;
  brewing_methods: string[];
  variant_label: string;
  unit_pack_label: string;
  price_vnd: number;
  inventory: number;
  moq: string;
  mascot_slug: string;
  screen_size: string;
  processing_method: string;
  origin_region: string;
  harvest_year: string;
  moisture_content: string;
  grading_spec: string;
  image_key: string;
  featured: number;
}> = [
  {
    slug: 'ca-phe-rang-xay-dam-500g',
    sku: 'RC-RX-DAM-500G',
    barcode: generateEan13Barcode(9201),
    category: 'roasted',
    sub_category: 'Rang xay 500g',
    name_vi: 'Cà Phê Rang Xay Đậm gói 500 G',
    name_en: 'ROAR Bold Ground Coffee 500g Pack',
    subtitle_vi: 'Gói 500g · Đậm vị truyền thống, hậu sô-cô-la đắng dịu chuẩn Phin Việt',
    subtitle_en: '500g Pack · Full-bodied traditional roast with rich cocoa depth',
    description_vi:
      'Cà Phê Rang Xay Đậm gói 500g được phối trộn và rang mộc 100% nhằm mang lại tách cà phê đen đá hoặc cà phê sữa đá đậm đà, dày vị, lưu hương lâu và không tẩm ướp hương liệu tổng hợp.',
    description_en:
      'Pure 100% drum-roasted Bold Ground Coffee in a 500g family pouch, crafted for intense Vietnamese iced black or condensed-milk phin coffee with clean lingering depth.',
    coffee_type: '500g Ground Roast',
    blend_summary_vi: 'Phối trộn Robusta & Culi rang đậm chuẩn gu Phin truyền thống',
    blend_summary_en: 'Bold Robusta & Culi dark roast for traditional Phin brewing',
    roast_profile_vi: 'Rang Đậm (Dark Roast)',
    roast_profile_en: 'Dark Roast',
    tasting_notes_vi: 'Đậm mạnh · Sô-cô-la đen · Đường nâu cháy · Hậu vị dày',
    tasting_notes_en: 'Full body · Dark chocolate · Caramelized sugar · Long finish',
    brewing_methods: ['Vietnamese Phin', 'Iced Milk Coffee', 'Moka Pot'],
    variant_label: 'Gói 500g',
    unit_pack_label: 'Gói 500g',
    price_vnd: 139000,
    inventory: 160,
    moq: '1 gói',
    mascot_slug: 'tiger',
    screen_size: 'S16/S18',
    processing_method: 'Natural & CBU',
    origin_region: 'Đắk Lắk – Tây Nguyên',
    harvest_year: 'Vụ mùa mới nhất',
    moisture_content: '≤ 5.0% (Rang xay)',
    grading_spec: 'Gói 500g van 1 chiều bảo quản hương',
    image_key: '/assets/roasted-ground/roar-dam-bold.jpg',
    featured: 1,
  },
  {
    slug: 'ca-phe-rang-xay-hai-hoa-500g',
    sku: 'RC-RX-HH-500G',
    barcode: generateEan13Barcode(9202),
    category: 'roasted',
    sub_category: 'Rang xay 500g',
    name_vi: 'Cà Phê Rang Xay Hài Hoà gói 500 G',
    name_en: 'ROAR Balanced Ground Coffee 500g Pack',
    subtitle_vi: 'Gói 500g · Cân bằng giữa vị đắng thanh và hương thơm dịu nhẹ mỗi ngày',
    subtitle_en: '500g Pack · Harmonized roast balancing smooth body and gentle sweetness',
    description_vi:
      'Cà Phê Rang Xay Hài Hoà gói 500g kết hợp cân đối giữa độ đậm của Robusta cao nguyên và nét thơm thanh từ Arabica, phù hợp uống hàng ngày tại gia đình và văn phòng.',
    description_en:
      'Balanced Ground Coffee 500g harmoniously blends highland Robusta richness with mellow Arabica aromatics for smooth everyday phin or drip cups.',
    coffee_type: '500g Ground Roast',
    blend_summary_vi: 'Phối trộn cân bằng Robusta & Arabica rang vừa-đậm',
    blend_summary_en: 'Balanced Robusta & Arabica medium-dark daily blend',
    roast_profile_vi: 'Rang Vừa-Đậm (Medium-Dark Roast)',
    roast_profile_en: 'Medium-Dark Roast',
    tasting_notes_vi: 'Hài hoà · Hạt dẻ rang · Ca cao sữa · Êm dịu dễ uống',
    tasting_notes_en: 'Balanced · Roasted hazelnut · Milk cocoa · Smooth finish',
    brewing_methods: ['Vietnamese Phin', 'Iced Milk Coffee', 'French Press'],
    variant_label: 'Gói 500g',
    unit_pack_label: 'Gói 500g',
    price_vnd: 149000,
    inventory: 150,
    moq: '1 gói',
    mascot_slug: 'lion',
    screen_size: 'S16/S18',
    processing_method: 'Washed & Natural',
    origin_region: 'Đắk Lắk & Lâm Đồng',
    harvest_year: 'Vụ mùa mới nhất',
    moisture_content: '≤ 5.0% (Rang xay)',
    grading_spec: 'Gói 500g van 1 chiều bảo quản hương',
    image_key: '/assets/roasted-ground/robusta-house-blend.jpg',
    featured: 0,
  },
  {
    slug: 'ca-phe-rang-xay-thom-500g',
    sku: 'RC-RX-THM-500G',
    barcode: generateEan13Barcode(9203),
    category: 'roasted',
    sub_category: 'Rang xay 500g',
    name_vi: 'Cà Phê Rang Xay Thơm gói 500 G',
    name_en: 'ROAR Aromatic Ground Coffee 500g Pack',
    subtitle_vi: 'Gói 500g · Hương hoa quả chín thanh tao, hậu ngọt dịu tinh tế',
    subtitle_en: '500g Pack · Elevated floral aroma with bright caramel sweetness',
    description_vi:
      'Cà Phê Rang Xay Thơm gói 500g tăng cường tỷ lệ hạt Arabica Cầu Đất rang ở mức vừa để bung tỏa nốt hương hoa cà phê, caramel và trái cây chín thanh lịch.',
    description_en:
      'Aromatic Ground Coffee 500g emphasizes highland Arabica roasted to Medium to highlight floral fragrance, caramel, and clean crisp sweetness.',
    coffee_type: '500g Ground Roast',
    blend_summary_vi: 'Tăng cường Arabica Cầu Đất cho tầng hương thơm nổi bật',
    blend_summary_en: 'Arabica-forward aromatic blend with sweet clean body',
    roast_profile_vi: 'Rang Vừa (Medium Roast)',
    roast_profile_en: 'Medium Roast',
    tasting_notes_vi: 'Hương hoa thơm · Caramel · Chua thanh dịu · Hậu ngọt',
    tasting_notes_en: 'Floral fragrance · Caramel · Gentle citrus · Sweet aftertaste',
    brewing_methods: ['Vietnamese Phin', 'Pour-over', 'French Press', 'Cold Brew'],
    variant_label: 'Gói 500g',
    unit_pack_label: 'Gói 500g',
    price_vnd: 159000,
    inventory: 140,
    moq: '1 gói',
    mascot_slug: 'fox',
    screen_size: 'S18 Selected',
    processing_method: 'CBU Washed & Honey',
    origin_region: 'Cầu Đất – Lâm Đồng',
    harvest_year: 'Vụ mùa mới nhất',
    moisture_content: '≤ 5.0% (Rang xay)',
    grading_spec: 'Gói 500g van 1 chiều bảo quản hương',
    image_key: '/assets/roasted-ground/arabica-selection.jpg',
    featured: 0,
  },
  {
    slug: 'ca-phe-rang-xay-espresso-500g',
    sku: 'RC-RX-ESP-500G',
    barcode: generateEan13Barcode(9204),
    category: 'roasted',
    sub_category: 'Rang xay 500g',
    name_vi: 'Cà Phê Rang Xay Espresso gói 500 G',
    name_en: 'ROAR Espresso Ground Coffee 500g Pack',
    subtitle_vi: 'Gói 500g · Độ mịn chuẩn máy pha Espresso, lớp crema dày mịn',
    subtitle_en: '500g Pack · Precision Espresso grind engineered for thick amber crema',
    description_vi:
      'Cà Phê Rang Xay Espresso gói 500g xay mịn chuẩn xác cho máy Espresso gia đình, văn phòng và ấm Moka Pot, cho lớp crema vàng hổ phách dày dặn và hậu vị sô-cô-la mượt mà.',
    description_en:
      'Precision-ground Espresso 500g pouch dialed for home espresso machines and Moka Pots, extracting thick tiger-striped crema and rich chocolate-nut notes.',
    coffee_type: '500g Ground Roast',
    blend_summary_vi: 'Phối trộn Espresso chuyên dụng cho pha máy & Moka Pot',
    blend_summary_en: 'Dedicated Espresso blend calibrated for pressure extraction',
    roast_profile_vi: 'Rang Espresso Tinh Chỉnh (Medium-Dark)',
    roast_profile_en: 'Medium-Dark Espresso',
    tasting_notes_vi: 'Crema dày · Sô-cô-la sữa · Hạnh nhân rang · Mật mía',
    tasting_notes_en: 'Thick crema · Milk chocolate · Toasted almond · Cane sugar',
    brewing_methods: ['Espresso', 'Moka Pot'],
    variant_label: 'Gói 500g (Xay Espresso)',
    unit_pack_label: 'Gói 500g',
    price_vnd: 199000,
    inventory: 130,
    moq: '1 gói',
    mascot_slug: 'eagle',
    screen_size: 'S18 Selected',
    processing_method: 'CBU Washed',
    origin_region: 'Lâm Đồng & Đắk Lắk',
    harvest_year: 'Vụ mùa mới nhất',
    moisture_content: '≤ 5.0% (Rang xay)',
    grading_spec: 'Gói 500g xay chuẩn Espresso áp suất 9 bar',
    image_key: '/assets/roasted-ground/roar-espresso.jpg',
    featured: 1,
  },
  {
    slug: 'roar-soi-ben-bi',
    sku: 'RC-RX-WOLF-500G',
    barcode: generateEan13Barcode(9291),
    category: 'roasted',
    sub_category: 'Rang xay Linh Vật 500g',
    name_vi: 'ROAR Sói Bền Bỉ — Cà Phê Rang Xay Chịu Đá 500 G',
    name_en: 'ROAR Steadfast Wolf — Endurance Ground Coffee 500g',
    subtitle_vi: 'Gói 500g · 70% Robusta Honey S18 & 30% Culi Natural · Đậm êm bền bỉ, chịu đá cực tốt',
    subtitle_en: '500g Pack · 70% Robusta Honey S18 & 30% Culi Natural · Smooth endurance, built for iced phin',
    description_vi:
      'Mang biểu tượng Linh Vật Sói Kiên Định, ROAR Sói Bền Bỉ phối trộn 70% Robusta Honey Đắk Lắk sàng S18 cùng 30% Culi Natural Lâm Đồng rang mộc vừa-đậm. Chất cà phê dày sánh, ít chua, tan đá vẫn giữ trọn vị sô-cô-la đắng 75%, gỗ tuyết tùng ấm và hậu ngọt bền bỉ cho ngày dài làm việc.',
    description_en:
      'Inspired by the Steadfast Wolf archetype, this 500g ground blend unites 70% Dak Lak Robusta Honey S18 with 30% Lam Dong Culi Natural. Medium-dark clean roasted for low-acid body, 75% dark chocolate depth, cedarwood warmth, and relentless iced-coffee endurance.',
    coffee_type: '500g Mascot Ground Roast',
    blend_summary_vi: '70% Robusta Honey S18 Đắk Lắk · 30% Culi Natural Lâm Đồng',
    blend_summary_en: '70% Dak Lak Robusta Honey S18 · 30% Lam Dong Culi Natural',
    roast_profile_vi: 'Rang Vừa-Đậm (Medium-Dark · Agtron #46)',
    roast_profile_en: 'Medium-Dark Clean Roast (Agtron #46)',
    tasting_notes_vi: 'Sô-cô-la đắng 75% · Gỗ tuyết tùng · Hạnh nhân rang · Chịu đá bền vị',
    tasting_notes_en: '75% dark chocolate · Cedarwood · Roasted almond · Iced endurance',
    brewing_methods: ['Vietnamese Phin', 'Iced Milk Coffee', 'Cold Brew'],
    variant_label: 'Gói 500g (Xay chuẩn Phin)',
    unit_pack_label: 'Gói 500g',
    price_vnd: 169000,
    inventory: 150,
    moq: '1 gói',
    mascot_slug: 'wolf',
    screen_size: 'S18 Selected',
    processing_method: 'Honey & Natural',
    origin_region: 'Đắk Lắk & Lâm Đồng',
    harvest_year: 'Vụ mùa mới nhất',
    moisture_content: '≤ 5.0% (Rang xay)',
    grading_spec: 'Gói 500g van 1 chiều · Bản Linh Vật Sói',
    image_key: 'product_wolf_roast',
    featured: 1,
  },
  {
    slug: 'roar-cu-meo-thanh-tao',
    sku: 'RC-RX-OWL-500G',
    barcode: generateEan13Barcode(9292),
    category: 'roasted',
    sub_category: 'Rang xay Linh Vật 500g',
    name_vi: 'ROAR Cú Mèo Thanh Tao — Rang Xay Pour-Over & Cold Brew 500 G',
    name_en: 'ROAR Scholar Owl — Pour-Over & Cold Brew Ground 500g',
    subtitle_vi: 'Gói 500g · 100% Arabica Cầu Đất 1.500m · Hương hoa nhài, cam chanh & trà ô long trong trẻo',
    subtitle_en: '500g Pack · 100% Cau Dat 1,500m Arabica · Jasmine blossom, citrus zest & crisp oolong finish',
    description_vi:
      'Mang biểu tượng Linh Vật Cú Mèo Tri Thức, ROAR Cú Mèo Thanh Tao tuyển chọn 100% Arabica Cầu Đất độ cao 1.500m (80% CBU Washed + 20% Honey) rang sáng-vừa chuẩn thủ công. Lý tưởng cho Pour-Over V60, Kalita và Cold Brew ủ lạnh 18 giờ với tầng hương hoa trắng, cam quýt chín và hậu ngọt mật ong tinh tế.',
    description_en:
      'Embodying the Scholar Owl archetype, ROAR Scholar Owl is 100% high-altitude Cau Dat Arabica (80% CBU Washed + 20% Honey) roasted Light-Medium for crystalline V60 Pour-Over and 18-hour Cold Brew with jasmine, candied citrus, and wild honey finish.',
    coffee_type: '500g Mascot Filter Roast',
    blend_summary_vi: '100% Arabica Cầu Đất 1.500m (80% CBU Washed · 20% Honey)',
    blend_summary_en: '100% Cau Dat 1,500m Arabica (80% CBU Washed · 20% Honey)',
    roast_profile_vi: 'Rang Sáng-Vừa (Light-Medium · Agtron #62)',
    roast_profile_en: 'Light-Medium Filter Roast (Agtron #62)',
    tasting_notes_vi: 'Hoa nhài trắng · Vỏ cam chanh · Trà ô long · Hậu mật ong thanh',
    tasting_notes_en: 'White jasmine · Citrus zest · Oolong tea · Silky honey finish',
    brewing_methods: ['Pour-over', 'Cold Brew', 'French Press'],
    variant_label: 'Gói 500g (Xay vừa Pour-Over/Cold Brew)',
    unit_pack_label: 'Gói 500g',
    price_vnd: 219000,
    inventory: 120,
    moq: '1 gói',
    mascot_slug: 'owl',
    screen_size: 'S18 Selected',
    processing_method: 'CBU Washed & Honey',
    origin_region: 'Cầu Đất – Đà Lạt (1.500m)',
    harvest_year: 'Vụ mùa mới nhất',
    moisture_content: '≤ 5.0% (Rang xay)',
    grading_spec: 'Gói 500g van 1 chiều · Bản Linh Vật Cú Mèo',
    image_key: 'product_owl_roast',
    featured: 1,
  },
  {
    slug: 'roar-rong-thang-long',
    sku: 'RC-RX-DRG-500G',
    barcode: generateEan13Barcode(9293),
    category: 'roasted',
    sub_category: 'Rang xay Linh Vật 500g',
    name_vi: 'ROAR Rồng Thăng Long — Rang Xay Khí Phách Tuyển Chọn 500 G',
    name_en: 'ROAR Imperial Dragon — Heritage Highland Ground 500g',
    subtitle_vi: 'Gói 500g · 50% Robusta Honey S18 · 30% Arabica CBU · 20% Culi S18 · Đậm uy lực, hậu mật ong & cacao',
    subtitle_en: '500g Pack · 50% Robusta Honey S18 · 30% Cau Dat Arabica · 20% Culi · Regal depth & honey-cacao finish',
    description_vi:
      'Phiên bản Rang Xay Linh Vật thứ 8 — ROAR Rồng Thăng Long hội tụ tam giác vàng cà phê Việt Nam: 50% Robusta Honey S18 Đắk Lắk đầy nội lực, 30% Arabica Cầu Đất CBU bung tỏa hương hoa quả chín và 20% Culi S18 tròn vị. Tách cà phê dày mượt, quyện mật ong rừng, cacao nguyên chất và chút gia vị ấm đầy khí phách.',
    description_en:
      'ROAR’s eighth flagship mascot roast—Imperial Dragon unites Vietnam’s golden triad: 50% Dak Lak Robusta Honey S18, 30% Cau Dat CBU Arabica, and 20% Selected Culi Peaberry for regal body, pure cacao, wild honey, and warm spice aromatics.',
    coffee_type: '500g Flagship Mascot Roast',
    blend_summary_vi: '50% Robusta Honey S18 · 30% Arabica Cầu Đất CBU · 20% Culi S18',
    blend_summary_en: '50% Robusta Honey S18 · 30% Cau Dat CBU Arabica · 20% Culi S18',
    roast_profile_vi: 'Rang Tinh Chỉnh Cao Cấp (Medium-Dark Artisanal · Agtron #50)',
    roast_profile_en: 'Artisanal Medium-Dark Roast (Agtron #50)',
    tasting_notes_vi: 'Mật ong rừng · Cacao nguyên chất · Gia vị quế ấm · Trái cây chín · Hậu uy lực',
    tasting_notes_en: 'Wild honey · Pure cacao · Warm cinnamon spice · Ripe fruit · Regal finish',
    brewing_methods: ['Vietnamese Phin', 'Espresso', 'Moka Pot', 'Iced Milk Coffee'],
    variant_label: 'Gói 500g (Tuyển Chọn Bản Rồng)',
    unit_pack_label: 'Gói 500g',
    price_vnd: 249000,
    inventory: 110,
    moq: '1 gói',
    mascot_slug: 'dragon',
    screen_size: 'S18 Selected',
    processing_method: 'Honey & CBU Washed',
    origin_region: 'Đắk Lắk & Cầu Đất – Lâm Đồng',
    harvest_year: 'Vụ mùa tuyển chọn mới nhất',
    moisture_content: '≤ 5.0% (Rang xay)',
    grading_spec: 'Gói 500g van 1 chiều · Phiên bản Linh Vật Rồng Thăng Long',
    image_key: 'product_dragon_roast',
    featured: 1,
  },
  {
    slug: 'ca-phe-hat-arabica-200g',
    sku: 'RC-HAT-AR-200G',
    barcode: generateEan13Barcode(9205),
    category: 'roasted_beans',
    sub_category: 'Hạt rang 200g',
    name_vi: 'Cà Phê Hạt Arabica túi 200 G',
    name_en: 'Roasted Arabica Whole Beans 200g Pouch',
    subtitle_vi: 'Túi 200g · 100% Hạt Arabica nguyên chất rang vừa, giữ trọn hương hoa quả',
    subtitle_en: '200g Pouch · 100% Pure Highland Arabica whole beans, medium roast',
    description_vi:
      'Cà Phê Hạt Arabica túi 200g tiện lợi cho người thích tự xay tươi mỗi sáng tại nhà bằng cối xay tay hoặc máy pha tự động, mang hương hoa nhài, cam chín và hậu vị thanh sạch.',
    description_en:
      'Convenient 200g whole-bean Arabica pouch crafted for fresh home grinding, unlocking jasmine aromatics, gentle citrus brightness, and sweet honeyed clarity.',
    coffee_type: '200g Whole Bean',
    blend_summary_vi: '100% Hạt rang Arabica Cầu Đất nguyên chất',
    blend_summary_en: '100% Pure Cầu Đất Highland Arabica whole beans',
    roast_profile_vi: 'Rang Vừa (Medium Roast)',
    roast_profile_en: 'Medium Roast',
    tasting_notes_vi: 'Hoa nhài · Cam chín · Mật ong · Vị chua thanh tinh tế',
    tasting_notes_en: 'Jasmine blossom · Ripe orange · Honey · Clean acidity',
    brewing_methods: ['Pour-over', 'Espresso', 'Cold Brew', 'French Press'],
    variant_label: 'Túi 200g (Hạt nguyên chất)',
    unit_pack_label: 'Gói / Túi 200g',
    price_vnd: 119000,
    inventory: 180,
    moq: '1 gói',
    mascot_slug: 'fox',
    screen_size: 'S18 Selected',
    processing_method: 'CBU Washed',
    origin_region: 'Cầu Đất – Lâm Đồng',
    harvest_year: 'Vụ mùa mới nhất',
    moisture_content: '≤ 4.5% (Hạt rang)',
    grading_spec: 'Túi 200g nguyên hạt giữ hương tươi mới',
    image_key: '/assets/roasted-beans/arabica-s18.jpg',
    featured: 1,
  },
  {
    slug: 'ca-phe-hat-robusta-200g',
    sku: 'RC-HAT-RO-200G',
    barcode: generateEan13Barcode(9206),
    category: 'roasted_beans',
    sub_category: 'Hạt rang 200g',
    name_vi: 'Cà Phê Hạt Robusta túi 200 G',
    name_en: 'Roasted Robusta Whole Beans 200g Pouch',
    subtitle_vi: 'Túi 200g · 100% Hạt Robusta Tây Nguyên rang mộc, body dày crema đậm',
    subtitle_en: '200g Pouch · 100% Pure Highland Robusta whole beans, rich crema',
    description_vi:
      'Cà Phê Hạt Robusta túi 200g mang nguồn năng lượng đậm đà từ vùng bazan Đắk Lắk. Phù hợp tự xay pha Phin hoặc phối cùng Arabica theo tỷ lệ gu riêng tại nhà.',
    description_en:
      'Pure highland Robusta whole beans in a compact 200g pouch delivering heavy cocoa body, sturdy crema, and bold morning energy for custom home grinding.',
    coffee_type: '200g Whole Bean',
    blend_summary_vi: '100% Hạt rang Robusta Đắk Lắk nguyên chất',
    blend_summary_en: '100% Pure Đắk Lắk Robusta whole beans',
    roast_profile_vi: 'Rang Vừa-Đậm (Medium-Dark Roast)',
    roast_profile_en: 'Medium-Dark Roast',
    tasting_notes_vi: 'Sô-cô-la đen · Hạt dẻ rang · Đậm caffeine · Crema dày',
    tasting_notes_en: 'Dark chocolate · Roasted nut · Bold caffeine · Dense crema',
    brewing_methods: ['Vietnamese Phin', 'Espresso', 'Moka Pot'],
    variant_label: 'Túi 200g (Hạt nguyên chất)',
    unit_pack_label: 'Gói / Túi 200g',
    price_vnd: 109000,
    inventory: 200,
    moq: '1 gói',
    mascot_slug: 'tiger',
    screen_size: 'S18 Selected',
    processing_method: 'Natural',
    origin_region: 'Đắk Lắk – Tây Nguyên',
    harvest_year: 'Vụ mùa mới nhất',
    moisture_content: '≤ 4.5% (Hạt rang)',
    grading_spec: 'Túi 200g nguyên hạt không tẩm ướp',
    image_key: '/assets/roasted-beans/robusta-s18.jpg',
    featured: 0,
  },
  {
    slug: 'ca-phe-hat-culi-200g',
    sku: 'RC-HAT-CU-200G',
    barcode: generateEan13Barcode(9207),
    category: 'roasted_beans',
    sub_category: 'Hạt rang 200g',
    name_vi: 'Cà Phê Hạt Culi gói 200 G',
    name_en: 'Roasted Culi Peaberry Beans 200g Pack',
    subtitle_vi: 'Gói 200g · Hạt đơn tròn tuyển chọn, vị đậm sâu và hàm lượng tinh dầu cao',
    subtitle_en: '200g Pack · Single-bean Peaberry whole beans with intense syrupy finish',
    description_vi:
      'Cà Phê Hạt Culi gói 200g tuyển lọc những hạt cà phê đơn nhân tròn (Peaberry) có độ sánh đậm và hậu vị ca cao trầm sâu hơn hạt dẹt thông thường.',
    description_en:
      'Carefully sorted single-seed Peaberry (Culi) whole beans in a 200g pack, prized for syrupy concentration, dark cocoa depth, and bold caffeine lift.',
    coffee_type: '200g Whole Bean',
    blend_summary_vi: '100% Hạt rang Culi Peaberry tuyển chọn',
    blend_summary_en: '100% Selected Culi Peaberry whole roasted beans',
    roast_profile_vi: 'Rang Đậm Chuẩn Mực (Full City)',
    roast_profile_en: 'Full City Roast',
    tasting_notes_vi: 'Ca cao đắng · Gỗ tuyết tùng · Hậu ngọt sâu · Sánh đậm',
    tasting_notes_en: 'Bitter cocoa · Cedar · Lingering sweet finish · Syrupy body',
    brewing_methods: ['Vietnamese Phin', 'Espresso', 'Iced Milk Coffee'],
    variant_label: 'Gói 200g (Hạt Culi nguyên chất)',
    unit_pack_label: 'Gói 200g',
    price_vnd: 99000,
    inventory: 190,
    moq: '1 gói',
    mascot_slug: 'black-panther',
    screen_size: 'S18 Peaberry',
    processing_method: 'Natural',
    origin_region: 'Đắk Lắk & Đắk Nông',
    harvest_year: 'Vụ mùa mới nhất',
    moisture_content: '≤ 4.5% (Hạt rang)',
    grading_spec: 'Gói 200g hạt tròn Culi tuyển chọn',
    image_key: '/assets/roasted-beans/culi-s18.jpg',
    featured: 0,
  },
  {
    slug: 'ca-phe-hoa-tan-3in1-hop-10-goi',
    sku: 'RC-HT-3IN1-10X17G',
    barcode: generateEan13Barcode(9208),
    category: 'instant',
    sub_category: 'Hòa tan 3in1',
    name_vi: 'Cà Phê Hoà Tan 3in1 hộp 10 gói x 17 G',
    name_en: '3in1 Instant Coffee (Box 10 Sticks x 17g)',
    subtitle_vi: 'Hộp 10 gói × 17g · Hòa tan tiện lợi, béo dịu hài hòa pha nóng hoặc đá trong 10 giây',
    subtitle_en: 'Box 10 × 17g · Smooth balanced 3in1 soluble blend for hot or iced cups',
    description_vi:
      'Cà Phê Hoà Tan 3in1 hộp 10 gói × 17g kết hợp tinh chất cà phê rang xay cùng kem sữa và đường theo tỷ lệ cân đối, mang lại ly cà phê sữa thơm ngậy chuẩn vị Việt mọi lúc mọi nơi.',
    description_en:
      'Box of 10 × 17g 3in1 Instant Coffee sticks uniting roasted soluble coffee extract, silky creamer, and balanced sweetness for instant hot or iced satisfaction.',
    coffee_type: '3in1 Instant Coffee',
    blend_summary_vi: 'Cà phê hòa tan 3in1 tỷ lệ hài hòa 17g/gói',
    blend_summary_en: 'Balanced 3in1 instant formulation (17g per stick)',
    roast_profile_vi: 'Chiết xuất Hòa tan 3in1',
    roast_profile_en: 'Soluble 3in1 Extraction',
    tasting_notes_vi: 'Thơm cà phê · Béo sữa dịu · Ngọt thanh vừa vặn',
    tasting_notes_en: 'Roasted aroma · Smooth creaminess · Balanced sweetness',
    brewing_methods: ['Hot Water (70–80°C)', 'Iced Coffee'],
    variant_label: 'Hộp 10 gói × 17g',
    unit_pack_label: 'Hộp 10 gói × 17g',
    price_vnd: 59000,
    inventory: 240,
    moq: '1 hộp',
    mascot_slug: 'fox',
    screen_size: 'N/A',
    processing_method: 'Soluble 3in1',
    origin_region: 'Việt Nam',
    harvest_year: 'Sản xuất mới nhất',
    moisture_content: '≤ 4.0%',
    grading_spec: 'Hộp 10 gói × 17g (Khối lượng tịnh 170g)',
    image_key: 'instant_3in1_box_chill',
    featured: 1,
  },
  {
    slug: 'ca-phe-hoa-tan-3in1-tui-45-goi',
    sku: 'RC-HT-3IN1-45X17G',
    barcode: generateEan13Barcode(9209),
    category: 'instant',
    sub_category: 'Hòa tan 3in1',
    name_vi: 'Cà Phê Hoà Tan 3in1 túi 45 gói x 17 G',
    name_en: '3in1 Instant Coffee Family Pouch (45 Sticks x 17g)',
    subtitle_vi: 'Túi lớn 45 gói × 17g · Tiết kiệm vượt trội cho gia đình và pantry văn phòng',
    subtitle_en: '45 × 17g Economy Pouch · Value pack for households and office pantries',
    description_vi:
      'Túi tiết kiệm 45 gói Cà Phê Hoà Tan 3in1 (45 × 17g) giúp duy trì thói quen thưởng thức cà phê sữa nhanh gọn mỗi ngày tại nhà, công ty và quầy pantry với mức giá tối ưu.',
    description_en:
      'Family & office value pack of 45 × 17g 3in1 Instant Coffee sticks, keeping rich, creamy Vietnamese coffee ready in seconds at significant per-cup savings.',
    coffee_type: '3in1 Instant Coffee',
    blend_summary_vi: 'Túi lớn 45 gói Cà phê hòa tan 3in1 (765g)',
    blend_summary_en: 'Large 45-stick 3in1 instant coffee pack (765g net)',
    roast_profile_vi: 'Chiết xuất Hòa tan 3in1',
    roast_profile_en: 'Soluble 3in1 Extraction',
    tasting_notes_vi: 'Đậm hương cà phê · Sữa béo hài hòa · Pha nóng/đá đều ngon',
    tasting_notes_en: 'Fragrant roast · Velvety milk balance · Great hot or iced',
    brewing_methods: ['Hot Water (70–80°C)', 'Iced Coffee'],
    variant_label: 'Túi 45 gói × 17g',
    unit_pack_label: 'Túi 45 gói × 17g',
    price_vnd: 239000,
    inventory: 150,
    moq: '1 túi',
    mascot_slug: 'lion',
    screen_size: 'N/A',
    processing_method: 'Soluble 3in1',
    origin_region: 'Việt Nam',
    harvest_year: 'Sản xuất mới nhất',
    moisture_content: '≤ 4.0%',
    grading_spec: 'Túi 45 gói × 17g (Khối lượng tịnh 765g)',
    image_key: 'instant_3in1_pouch_45_chill',
    featured: 1,
  },
  {
    slug: 'ca-phe-muoi-hop-10-goi',
    sku: 'RC-HT-MUOI-10X18G',
    barcode: generateEan13Barcode(9210),
    category: 'instant',
    sub_category: 'Cà phê Muối',
    name_vi: 'Cà Phê Muối hộp 10 gói x 18 G',
    name_en: 'Vietnamese Salted Instant Coffee (Box 10 Sticks x 18g)',
    subtitle_vi: 'Hộp 10 gói × 18g · Vị kem béo mằn mặn đặc trưng hòa quyện cà phê rang đậm',
    subtitle_en: 'Box 10 × 18g · Signature salted cream harmony over rich roasted coffee',
    description_vi:
      'Cà Phê Muối hộp 10 gói × 18g tái hiện hương vị cà phê muối trứ danh với lớp kem béo mằn mặn tinh tế giúp tôn bật vị ngọt hậu và giảm gắt đắng ngay trong 1 bước pha nhanh.',
    description_en:
      'Inspired by Hue’s iconic salted coffee, each 18g stick blends rich soluble roast with delicate savory sea-salt creaminess that amplifies sweetness and silkiness.',
    coffee_type: 'Salted Coffee',
    blend_summary_vi: 'Cà phê muối hòa tan chuẩn vị béo mặn hài hòa (18g/gói)',
    blend_summary_en: 'Salted coffee instant formulation (18g per stick)',
    roast_profile_vi: 'Hòa tan Phối Kem Muối',
    roast_profile_en: 'Salted Cream Soluble Blend',
    tasting_notes_vi: 'Mặn dịu đầu lưỡi · Béo kem mịn · Cà phê đậm ngọt hậu',
    tasting_notes_en: 'Subtle sea-salt lift · Silky cream · Rich sweet coffee finish',
    brewing_methods: ['Hot Water (70–80°C)', 'Iced Coffee'],
    variant_label: 'Hộp 10 gói × 18g',
    unit_pack_label: 'Hộp 10 gói × 18g',
    price_vnd: 59000,
    inventory: 220,
    moq: '1 hộp',
    mascot_slug: 'owl',
    screen_size: 'N/A',
    processing_method: 'Soluble Salted Cream',
    origin_region: 'Việt Nam',
    harvest_year: 'Sản xuất mới nhất',
    moisture_content: '≤ 4.0%',
    grading_spec: 'Hộp 10 gói × 18g (Khối lượng tịnh 180g)',
    image_key: 'instant_salted_coffee_chill',
    featured: 1,
  },
  {
    slug: 'tieu-den-xay-45g',
    sku: 'RC-TIEU-DX-45G',
    barcode: generateEan13Barcode(9211),
    category: 'pepper',
    sub_category: 'Tiêu Đen Xay',
    name_vi: 'Tiêu Đen Xay 45 G',
    name_en: 'Highland Ground Black Pepper 45g Jar',
    subtitle_vi: 'Hũ 45g · Tiêu đen Tây Nguyên xay mịn nguyên chất 100%, cay thơm nồng ấm',
    subtitle_en: '45g Jar · 100% pure Central Highlands ground black pepper',
    description_vi:
      'Tiêu Đen Xay 45g được chế biến từ những chùm hạt tiêu đen chín chọn lọc vùng đất đỏ bazan Tây Nguyên, làm sạch và xay mịn đóng hũ tiện dụng, giữ trọn tinh dầu cay thơm tự nhiên cho gian bếp gia đình.',
    description_en:
      '100% pure ground black pepper harvested from Central Highlands basalt farms, milled fine and sealed in a 45g pantry jar to lock in warm pungency and vibrant aroma.',
    coffee_type: 'Ground Black Pepper',
    blend_summary_vi: '100% Tiêu đen Tây Nguyên nguyên chất không pha tạp',
    blend_summary_en: '100% Pure Highland Black Pepper · No fillers',
    roast_profile_vi: 'Phơi sạch & Xay mịn',
    roast_profile_en: 'Sun-dried & Finely Ground',
    tasting_notes_vi: 'Cay ấm đặc trưng · Tinh dầu thơm nồng · Sạch tạp chất',
    tasting_notes_en: 'Warm piperine heat · Fragrant essential oils · Clean milled',
    brewing_methods: [],
    variant_label: 'Hũ 45g',
    unit_pack_label: 'Hũ 45g',
    price_vnd: 29000,
    inventory: 300,
    moq: '1 hũ',
    mascot_slug: '',
    screen_size: 'Xay mịn',
    processing_method: 'Clean Sun-Dried & Milled',
    origin_region: 'Đắk Lắk & Gia Lai',
    harvest_year: 'Vụ mùa mới nhất',
    moisture_content: '≤ 12.0%',
    grading_spec: 'Hũ nắp vặn kín hương 45g',
    image_key: 'pepper_ground_black_jar',
    featured: 0,
  },
  {
    slug: 'tieu-den-xay-90g',
    sku: 'RC-TIEU-DX-90G',
    barcode: generateEan13Barcode(9212),
    category: 'pepper',
    sub_category: 'Tiêu Đen Xay',
    name_vi: 'Tiêu Đen Xay 90 G',
    name_en: 'Highland Ground Black Pepper 90g Jar',
    subtitle_vi: 'Hũ lớn 90g · Tiêu đen xay mịn nguyên chất cho bếp ăn và nhà hàng',
    subtitle_en: '90g Jar · Value kitchen jar of pure Highland ground black pepper',
    description_vi:
      'Tiêu Đen Xay hũ 90g gấp đôi dung tích tiện lợi cho nhu cầu nêm nếm, tẩm ướp hằng ngày của gia đình và bếp chuyên nghiệp. 100% hạt tiêu sạch Tây Nguyên giàu hương vị tự nhiên.',
    description_en:
      'Double-size 90g jar of 100% pure Central Highlands ground black pepper tailored for daily family cooking, marinades, and culinary kitchens.',
    coffee_type: 'Ground Black Pepper',
    blend_summary_vi: '100% Tiêu đen Tây Nguyên nguyên chất hũ lớn 90g',
    blend_summary_en: '100% Pure Highland Black Pepper (90g jar)',
    roast_profile_vi: 'Phơi sạch & Xay mịn',
    roast_profile_en: 'Sun-dried & Finely Ground',
    tasting_notes_vi: 'Cay nồng tự nhiên · Dậy mùi món ướp · Hạt sạch đồng nhất',
    tasting_notes_en: 'Natural pungency · Bold marinade aroma · Clean uniform grind',
    brewing_methods: [],
    variant_label: 'Hũ 90g',
    unit_pack_label: 'Hũ 90g',
    price_vnd: 58000,
    inventory: 240,
    moq: '1 hũ',
    mascot_slug: '',
    screen_size: 'Xay mịn',
    processing_method: 'Clean Sun-Dried & Milled',
    origin_region: 'Đắk Lắk & Gia Lai',
    harvest_year: 'Vụ mùa mới nhất',
    moisture_content: '≤ 12.0%',
    grading_spec: 'Hũ lớn 90g nắp kín bảo quản lâu dài',
    image_key: 'pepper_ground_black_jar',
    featured: 0,
  },
  {
    slug: 'tieu-den-so-45g',
    sku: 'RC-TIEU-SO-45G',
    barcode: generateEan13Barcode(9213),
    category: 'pepper',
    sub_category: 'Tiêu Sọ',
    name_vi: 'Tiêu Đen Sọ 45 G',
    name_en: 'Highland White / Hulled Black Pepper 45g Jar',
    subtitle_vi: 'Hũ 45g · Tiêu sọ bỏ vỏ chọn lọc từ hạt chín đỏ, thơm thanh tinh khiết',
    subtitle_en: '45g Jar · Selected hulled pepper with refined aroma and clean heat',
    description_vi:
      'Tiêu Đen Sọ 45g được làm từ hạt tiêu chín mọng đã loại bỏ lớp vỏ lụa bên ngoài, cho sắc màu sáng đẹp cùng vị cay thanh sâu, ít chát vỏ, hoàn hảo cho súp, đồ hấp và sốt kem.',
    description_en:
      'Crafted from fully ripe berries with outer skins gently removed, this 45g hulled pepper jar delivers refined warmth and luminous appearance for broths and delicate sauces.',
    coffee_type: 'White / Hulled Pepper',
    blend_summary_vi: '100% Tiêu sọ tuyển chọn sạch vỏ',
    blend_summary_en: '100% Selected Hulled Peppercorns',
    roast_profile_vi: 'Tách vỏ sạch & Sấy tự nhiên',
    roast_profile_en: 'Hulled & Naturally Dried',
    tasting_notes_vi: 'Thơm thanh · Cay dịu sâu · Màu sáng đẹp không làm sẫm món ăn',
    tasting_notes_en: 'Refined aroma · Clean gentle heat · Bright culinary finish',
    brewing_methods: [],
    variant_label: 'Hũ 45g',
    unit_pack_label: 'Hũ 45g',
    price_vnd: 35000,
    inventory: 220,
    moq: '1 hũ',
    mascot_slug: '',
    screen_size: 'Hạt sọ tuyển chọn',
    processing_method: 'Water-Retted & Hulled',
    origin_region: 'Tây Nguyên Việt Nam',
    harvest_year: 'Vụ mùa mới nhất',
    moisture_content: '≤ 12.0%',
    grading_spec: 'Hũ 45g tiêu sọ sạch cao cấp',
    image_key: 'pepper_hulled_white_jar',
    featured: 0,
  },
  {
    slug: 'tieu-den-so-90g',
    sku: 'RC-TIEU-SO-90G',
    barcode: generateEan13Barcode(9214),
    category: 'pepper',
    sub_category: 'Tiêu Sọ',
    name_vi: 'Tiêu Đen Sọ 90 G',
    name_en: 'Highland White / Hulled Black Pepper 90g Jar',
    subtitle_vi: 'Hũ lớn 90g · Tiêu sọ tinh khiết dịu hương cho gian bếp và đầu bếp',
    subtitle_en: '90g Jar · Large culinary jar of selected hulled white pepper',
    description_vi:
      'Tiêu Đen Sọ hũ 90g dành cho người yêu sự tinh tế trong chế biến món Á – Âu: không chỉ dậy mùi thơm thanh khiết mà còn giữ trọn sắc trắng đẹp mắt cho nước dùng và nước chấm.',
    description_en:
      'Generous 90g jar of cleanly hulled highland pepper built for chefs and home cooks seeking delicate spice warmth without darkening light broths or cream sauces.',
    coffee_type: 'White / Hulled Pepper',
    blend_summary_vi: '100% Tiêu sọ tuyển chọn hũ 90g',
    blend_summary_en: '100% Selected Hulled Peppercorns (90g jar)',
    roast_profile_vi: 'Tách vỏ sạch & Sấy tự nhiên',
    roast_profile_en: 'Hulled & Naturally Dried',
    tasting_notes_vi: 'Thơm dịu tinh tế · Cay ấm kéo dài · Sạch sẽ an toàn',
    tasting_notes_en: 'Delicate fragrance · Smooth warm finish · Pure single-origin',
    brewing_methods: [],
    variant_label: 'Hũ 90g',
    unit_pack_label: 'Hũ 90g',
    price_vnd: 69000,
    inventory: 190,
    moq: '1 hũ',
    mascot_slug: '',
    screen_size: 'Hạt sọ tuyển chọn',
    processing_method: 'Water-Retted & Hulled',
    origin_region: 'Tây Nguyên Việt Nam',
    harvest_year: 'Vụ mùa mới nhất',
    moisture_content: '≤ 12.0%',
    grading_spec: 'Hũ 90g nắp kín giữ hương tiêu sọ',
    image_key: 'pepper_hulled_white_jar',
    featured: 0,
  },
  {
    slug: 'tieu-den-hat-coi-xay-70g',
    sku: 'RC-TIEU-DCX-70G',
    barcode: generateEan13Barcode(9215),
    category: 'pepper',
    sub_category: 'Tiêu Cối Xay',
    name_vi: 'Tiêu Đen Hạt Cối Xay 70 G',
    name_en: 'Whole Black Peppercorns Grinder Jar 70g',
    subtitle_vi: 'Hũ Cối Xay 70g · Hạt tiêu đen mẩy sàng lớn kèm nắp cối xay tươi trực tiếp tại bàn',
    subtitle_en: '70g Grinder Jar · Bold whole black peppercorns with built-in fresh mill',
    description_vi:
      'Tiêu Đen Hạt Cối Xay 70g kết hợp những hạt tiêu đen Tây Nguyên chắc mẩy cùng hũ thủy tinh nắp cối xay bền bỉ — giúp bạn xoay và rắc tiêu tươi trực tiếp lên bít tết, salad hay phở để giữ 100% tinh dầu vừa giải phóng.',
    description_en:
      'Bold sun-dried highland black peppercorns packed inside a glass grinder jar so every twist releases freshly cracked essential oils directly onto steaks, grilled meats, and soups.',
    coffee_type: 'Black Peppercorns Grinder',
    blend_summary_vi: '100% Hạt tiêu đen mẩy nguyên hạt + Cối xay thủy tinh 70g',
    blend_summary_en: '100% Bold whole black peppercorns with glass grinder mill (70g)',
    roast_profile_vi: 'Nguyên hạt sàng lớn Sạch 100%',
    roast_profile_en: 'Whole Graded Black Peppercorns',
    tasting_notes_vi: 'Thơm bùng nổ khi xay tươi · Cay nồng đậm đà · Tiện dụng tại bàn',
    tasting_notes_en: 'Freshly cracked aroma burst · Robust heat · Table-ready grinder',
    brewing_methods: [],
    variant_label: 'Hũ Cối Xay 70g',
    unit_pack_label: 'Hũ Cối Xay 70g',
    price_vnd: 79000,
    inventory: 170,
    moq: '1 hũ',
    mascot_slug: '',
    screen_size: 'Hạt mẩy ≥ 4.5mm',
    processing_method: 'Sun-Dried Whole Graded',
    origin_region: 'Đắk Lắk & Gia Lai',
    harvest_year: 'Vụ mùa mới nhất',
    moisture_content: '≤ 12.0%',
    grading_spec: 'Hũ thủy tinh kèm đầu cối xay 70g',
    image_key: 'pepper_black_grinder_jar',
    featured: 1,
  },
  {
    slug: 'tieu-so-hat-coi-xay-70g',
    sku: 'RC-TIEU-SCX-70G',
    barcode: generateEan13Barcode(9216),
    category: 'pepper',
    sub_category: 'Tiêu Cối Xay',
    name_vi: 'Tiêu Sọ Hạt Cối Xay 70 G',
    name_en: 'Whole White Peppercorns Grinder Jar 70g',
    subtitle_vi: 'Hũ Cối Xay 70g · Tiêu sọ nguyên hạt cao cấp kèm đầu xay tươi chuẩn bàn ăn',
    subtitle_en: '70g Grinder Jar · Whole white peppercorns with built-in precision mill',
    description_vi:
      'Tiêu Sọ Hạt Cối Xay 70g tuyển chọn những hạt tiêu sọ tròn đều đẹp mắt từ quả chín đỏ Tây Nguyên, đóng trong hũ thủy tinh nắp cối xay cao cấp để mang lại trải nghiệm nêm nếm tinh tế chuẩn nhà hàng.',
    description_en:
      'Premium whole white peppercorns inside an integrated glass grinder mill—cracking fresh, aromatic warmth at the table without discoloring delicate dishes.',
    coffee_type: 'White Peppercorns Grinder',
    blend_summary_vi: '100% Tiêu sọ nguyên hạt chọn lọc + Cối xay thủy tinh 70g',
    blend_summary_en: '100% Whole white peppercorns with glass grinder mill (70g)',
    roast_profile_vi: 'Nguyên hạt Tiêu sọ chọn lọc',
    roast_profile_en: 'Whole Graded White Peppercorns',
    tasting_notes_vi: 'Hương thơm thanh tao · Cay ấm sâu · Xay trực tiếp không mất mùi',
    tasting_notes_en: 'Clean floral spice · Warm finish · Fresh table-cracked mill',
    brewing_methods: [],
    variant_label: 'Hũ Cối Xay 70g',
    unit_pack_label: 'Hũ Cối Xay 70g',
    price_vnd: 89000,
    inventory: 160,
    moq: '1 hũ',
    mascot_slug: '',
    screen_size: 'Hạt sọ tròn chọn lọc',
    processing_method: 'Water-Retted & Hulled Whole',
    origin_region: 'Tây Nguyên Việt Nam',
    harvest_year: 'Vụ mùa mới nhất',
    moisture_content: '≤ 12.0%',
    grading_spec: 'Hũ thủy tinh kèm đầu cối xay 70g',
    image_key: 'pepper_white_grinder_jar',
    featured: 1,
  },
];
