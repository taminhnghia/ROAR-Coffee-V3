import fs from 'node:fs';
import path from 'node:path';
import type Database from 'better-sqlite3';

export const DATA_SNAPSHOT_PATH = path.resolve(process.cwd(), 'data', 'roar-cms-snapshot.json');
export const PUBLIC_SNAPSHOT_PATH = path.resolve(process.cwd(), 'public', 'roar-snapshot.json');

export interface RoarCmsSnapshot {
  version: number;
  exportedAt: string;
  tables: {
    products: any[];
    coffee_origins: any[];
    personalities: any[];
    cms_pages: any[];
    journal_articles: any[];
    brewing_handbook_articles?: any[];
    promotions: any[];
    membership_tiers: any[];
    loyalty_settings: any[];
    site_settings: Array<{ key: string; value: string }>;
    media_assets: any[];
    game_configs?: any[];
    game_rewards?: any[];
    combos?: any[];
    roast_batches?: any[];
    inventory_logs?: any[];
    crm_automation_rules?: any[];
    crm_automation_runs?: any[];
    socialflow_channels?: any[];
    socialflow_posts?: any[];
    socialflow_inbox?: any[];
    socialflow_automations?: any[];
    socialflow_campaigns?: any[];
    socialflow_logs?: any[];
  };
}

let syncTimer: ReturnType<typeof setTimeout> | null = null;

export function buildCmsSnapshot(db: Database.Database): RoarCmsSnapshot {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    tables: {
      products: db.prepare('SELECT * FROM products ORDER BY id ASC').all(),
      coffee_origins: db.prepare('SELECT * FROM coffee_origins ORDER BY id ASC').all(),
      personalities: db.prepare('SELECT * FROM personalities ORDER BY sort_order ASC, id ASC').all(),
      cms_pages: db.prepare('SELECT * FROM cms_pages ORDER BY group_name ASC, slug ASC').all(),
      journal_articles: db.prepare('SELECT * FROM journal_articles ORDER BY id ASC').all(),
      brewing_handbook_articles: db.prepare('SELECT * FROM brewing_handbook_articles ORDER BY sort_order ASC, id ASC').all(),
      promotions: db.prepare('SELECT * FROM promotions ORDER BY id ASC').all(),
      membership_tiers: db.prepare('SELECT * FROM membership_tiers ORDER BY min_spend_vnd ASC').all(),
      loyalty_settings: db.prepare('SELECT * FROM loyalty_settings ORDER BY id ASC').all(),
      site_settings: db.prepare('SELECT key, value FROM site_settings ORDER BY key ASC').all() as Array<{
        key: string;
        value: string;
      }>,
      media_assets: db.prepare('SELECT * FROM media_assets ORDER BY id ASC').all(),
      game_configs: db.prepare('SELECT * FROM game_configs ORDER BY game_key ASC').all(),
      game_rewards: db.prepare('SELECT * FROM game_rewards ORDER BY game_key ASC, slot_order ASC, id ASC').all(),
      combos: db.prepare('SELECT * FROM combos ORDER BY sort_order ASC, id ASC').all(),
      roast_batches: db.prepare('SELECT * FROM roast_batches ORDER BY roast_date DESC, id DESC').all(),
      inventory_logs: db.prepare('SELECT * FROM inventory_logs ORDER BY id DESC LIMIT 120').all(),
      crm_automation_rules: db.prepare('SELECT * FROM crm_automation_rules ORDER BY id ASC').all(),
      crm_automation_runs: db.prepare('SELECT * FROM crm_automation_runs ORDER BY id DESC LIMIT 40').all(),
      socialflow_channels: safeSelectAll(db, 'SELECT * FROM socialflow_channels ORDER BY id ASC'),
      socialflow_posts: safeSelectAll(db, 'SELECT * FROM socialflow_posts ORDER BY id DESC'),
      socialflow_inbox: safeSelectAll(db, 'SELECT * FROM socialflow_inbox ORDER BY id DESC'),
      socialflow_automations: safeSelectAll(db, 'SELECT * FROM socialflow_automations ORDER BY id ASC'),
      socialflow_campaigns: safeSelectAll(db, 'SELECT * FROM socialflow_campaigns ORDER BY id ASC'),
      socialflow_logs: safeSelectAll(db, 'SELECT * FROM socialflow_logs ORDER BY id DESC LIMIT 60'),
    },
  };
}

function safeSelectAll(db: Database.Database, sql: string): any[] {
  try {
    return db.prepare(sql).all();
  } catch {
    return [];
  }
}

export const PUBLIC_SITE_SETTING_KEYS = new Set<string>([
  'b2b_email',
  'brand_name',
  'checkin_schedule_json',
  'contact_email',
  'contact_phone',
  'facebook_url',
  'footer_logo_mode',
  'gold_color',
  'header_logo_mode',
  'office_address_en',
  'office_address_vi',
  'primary_color',
  'secondary_color',
  'shipping_rules_json',
  'social_facebook_enabled',
  'tagline_en',
  'tagline_vi',
  'vcb_usd_buy',
  'vcb_usd_sell',
  'vcb_usd_transfer',
  'vcb_usd_updated_at',
]);

export const PUBLIC_SNAPSHOT_FIELD_ALLOWLIST: Record<string, readonly string[]> = {
  products: [
    'id', 'slug', 'sku', 'barcode', 'category', 'sub_category', 'categories_json',
    'name_vi', 'name_en', 'subtitle_vi', 'subtitle_en', 'description_vi', 'description_en',
    'coffee_type', 'blend_summary_vi', 'blend_summary_en', 'blend_public',
    'roast_profile_vi', 'roast_profile_en', 'tasting_notes_vi', 'tasting_notes_en',
    'brewing_methods_json', 'variants_json', 'pricing_tiers_json', 'packaging_options_json',
    'price_vnd', 'price_usd', 'inventory', 'low_stock_threshold', 'moq', 'status',
    'mascot_slug', 'screen_size', 'processing_method', 'origin_region',
    'harvest_year', 'moisture_content', 'density', 'defect_info', 'grading_spec',
    'image_key', 'gallery_images_json', 'rich_dossier_json', 'packaging_3d_json',
    'featured', 'created_at',
  ],
  coffee_origins: [
    'id', 'slug', 'region_name_vi', 'region_name_en', 'localities_vi', 'localities_en',
    'elevation', 'varieties', 'processing_methods', 'sourcing_status',
    'characteristics_vi', 'characteristics_en', 'sourcing_note_vi', 'sourcing_note_en',
    'map_x', 'map_y', 'latitude', 'longitude', 'image_key', 'photo_attribution',
    'related_skus_json',
  ],
  personalities: [
    'id', 'slug', 'animal_en', 'animal_vi', 'traits_vi', 'traits_en', 'story_vi', 'story_en',
    'product_association_vi', 'product_association_en', 'associated_product_slug',
    'is_future_collection', 'image_key', 'custom_image_url', 'sort_order',
  ],
  cms_pages: [
    'slug', 'route_path', 'group_name', 'eyebrow_vi', 'eyebrow_en', 'title_vi', 'title_en',
    'subtitle_vi', 'subtitle_en', 'body_vi', 'body_en', 'hero_image_key',
    'cta_label_vi', 'cta_label_en', 'cta_url', 'sections_json', 'updated_at',
  ],
  journal_articles: [
    'id', 'slug', 'category', 'stream', 'series', 'tags_json', 'title_vi', 'title_en', 'excerpt_vi', 'excerpt_en',
    'content_vi', 'content_en', 'author', 'read_minutes', 'image_key', 'gallery_json',
    'chart_type', 'source_url', 'source_label', 'bulletin_date', 'ordinal',
    'contract_month', 'contract_year', 'price_value', 'price_currency', 'price_unit',
    'market_observations_json', 'revision_version', 'published', 'published_at', 'updated_at',
  ],
  brewing_handbook_articles: [
    'id', 'slug', 'topic', 'topic_vi', 'topic_en', 'title_vi', 'title_en',
    'excerpt_vi', 'excerpt_en', 'read_minutes', 'cover_image_key', 'spec_json',
    'intro_vi_json', 'intro_en_json', 'steps_vi_json', 'steps_en_json',
    'barista_tip_vi', 'barista_tip_en', 'primary_product_slug', 'secondary_product_slug',
    'upsell_headline_vi', 'upsell_headline_en', 'upsell_reason_vi', 'upsell_reason_en',
    'sort_order', 'cms_edited', 'published', 'updated_at',
  ],
  promotions: [
    'id', 'code', 'title_vi', 'title_en', 'description_vi', 'description_en',
    'promo_type', 'discount_type', 'discount_value', 'max_discount', 'min_order_value',
    'eligible_category', 'start_date', 'end_date', 'usage_limit',
    'per_customer_limit', 'combinable', 'member_only', 'min_tier', 'terms_vi', 'terms_en', 'active',
  ],
  membership_tiers: [
    'id', 'name', 'min_spend_vnd', 'point_multiplier', 'qualification_months',
    'benefits_vi', 'benefits_en', 'early_access', 'birthday_reward_code',
  ],
  loyalty_settings: [
    'id', 'points_per_10k_vnd', 'vnd_per_point', 'expiration_days', 'max_redeem_percent',
    'policy_status', 'updated_at',
  ],
  media_assets: [
    'id', 'filename', 'url', 'title', 'alt_text', 'mime_type', 'size_bytes', 'source_type', 'created_at',
  ],
  game_configs: [
    'game_key', 'title_vi', 'title_en', 'subtitle_vi', 'subtitle_en',
    'daily_free_plays', 'extra_play_cost_points', 'min_score_to_win', 'active', 'updated_at',
  ],
  game_rewards: [
    'id', 'game_key', 'slot_order', 'label_vi', 'label_en', 'description_vi', 'description_en',
    'reward_type', 'reward_value', 'min_order_value', 'max_discount',
    'gift_product_id', 'gift_product_slug', 'gift_product_name_vi', 'gift_product_name_en',
    'gift_product_variant', 'gift_image_key', 'weight', 'stock_total', 'stock_remaining',
    'color_hex', 'badge_vi', 'badge_en', 'active', 'updated_at',
  ],
  combos: [
    'id', 'slug', 'title_vi', 'title_en', 'desc_vi', 'desc_en', 'badge_text', 'discount_pct',
    'promo_code', 'product_slugs_json', 'active', 'is_featured', 'sort_order',
    'created_at', 'updated_at', 'season_tag', 'starts_at', 'ends_at',
    'gift_note_vi', 'gift_note_en', 'banner_image_key',
  ],
  roast_batches: [
    'id', 'batch_code', 'product_slug', 'product_name_vi', 'product_name_en', 'origin_region',
    'farm_partner', 'harvest_crop', 'altitude_m', 'process_method', 'moisture_pct',
    'roast_date', 'roast_level', 'agtron_score', 'roaster_master', 'best_from_day', 'best_to_day',
    'roast_curve_json', 'cupping_score', 'tasting_notes_vi', 'tasting_notes_en', 'coa_ref',
    'active', 'created_at',
  ],
  socialflow_channels: [
    'id', 'name', 'platform', 'handle', 'followers', 'daily_reach', 'engagement_rate',
    'status', 'cross_share', 'auto_seeding', 'created_at', 'updated_at',
  ],
  socialflow_posts: [
    'id', 'channel_id', 'platform', 'title', 'content', 'hashtags', 'cta_text', 'status',
    'scheduled_at', 'published_at', 'product_id', 'product_name', 'promo_code',
    'article_slug', 'safety_score', 'estimated_reach', 'created_at', 'updated_at',
  ],
};

function pickAllowedFields(rows: unknown, allowedFields: readonly string[]): Record<string, unknown>[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === 'object')
    .map((row) => {
      const out: Record<string, unknown> = {};
      for (const field of allowedFields) {
        if (field in row) out[field] = row[field];
      }
      return out;
    });
}

export function sanitizeSnapshotForPublic(snapshot: RoarCmsSnapshot): RoarCmsSnapshot {
  const safeSiteSettings = Array.isArray(snapshot.tables.site_settings)
    ? snapshot.tables.site_settings
        .filter((s) => s && typeof s.key === 'string' && PUBLIC_SITE_SETTING_KEYS.has(s.key))
        .map((s) => ({ key: s.key, value: String(s.value ?? '') }))
    : [];

  return {
    version: snapshot.version,
    exportedAt: snapshot.exportedAt,
    tables: {
      products: pickAllowedFields(snapshot.tables.products, PUBLIC_SNAPSHOT_FIELD_ALLOWLIST.products),
      coffee_origins: pickAllowedFields(snapshot.tables.coffee_origins, PUBLIC_SNAPSHOT_FIELD_ALLOWLIST.coffee_origins),
      personalities: pickAllowedFields(snapshot.tables.personalities, PUBLIC_SNAPSHOT_FIELD_ALLOWLIST.personalities),
      cms_pages: pickAllowedFields(snapshot.tables.cms_pages, PUBLIC_SNAPSHOT_FIELD_ALLOWLIST.cms_pages),
      journal_articles: pickAllowedFields(
        Array.isArray(snapshot.tables.journal_articles)
          ? snapshot.tables.journal_articles.filter((row: any) => {
              if (Number(row?.published ?? 1) !== 1) return false;
              const wf = String(row?.workflow_status || '').trim().toLowerCase();
              return !wf || wf === 'published';
            })
          : [],
        PUBLIC_SNAPSHOT_FIELD_ALLOWLIST.journal_articles
      ),
      brewing_handbook_articles: pickAllowedFields(snapshot.tables.brewing_handbook_articles, PUBLIC_SNAPSHOT_FIELD_ALLOWLIST.brewing_handbook_articles),
      promotions: pickAllowedFields(snapshot.tables.promotions, PUBLIC_SNAPSHOT_FIELD_ALLOWLIST.promotions),
      membership_tiers: pickAllowedFields(snapshot.tables.membership_tiers, PUBLIC_SNAPSHOT_FIELD_ALLOWLIST.membership_tiers),
      loyalty_settings: pickAllowedFields(snapshot.tables.loyalty_settings, PUBLIC_SNAPSHOT_FIELD_ALLOWLIST.loyalty_settings),
      site_settings: safeSiteSettings,
      media_assets: pickAllowedFields(snapshot.tables.media_assets, PUBLIC_SNAPSHOT_FIELD_ALLOWLIST.media_assets),
      game_configs: pickAllowedFields(snapshot.tables.game_configs, PUBLIC_SNAPSHOT_FIELD_ALLOWLIST.game_configs),
      game_rewards: pickAllowedFields(snapshot.tables.game_rewards, PUBLIC_SNAPSHOT_FIELD_ALLOWLIST.game_rewards),
      combos: pickAllowedFields(snapshot.tables.combos, PUBLIC_SNAPSHOT_FIELD_ALLOWLIST.combos),
      roast_batches: pickAllowedFields(snapshot.tables.roast_batches, PUBLIC_SNAPSHOT_FIELD_ALLOWLIST.roast_batches),
      socialflow_channels: pickAllowedFields(snapshot.tables.socialflow_channels, PUBLIC_SNAPSHOT_FIELD_ALLOWLIST.socialflow_channels),
      socialflow_posts: pickAllowedFields(snapshot.tables.socialflow_posts, PUBLIC_SNAPSHOT_FIELD_ALLOWLIST.socialflow_posts),
    },
  };
}

export function exportCmsSnapshotToDisk(db: Database.Database): RoarCmsSnapshot {
  const snapshot = buildCmsSnapshot(db);
  if (process.env.ROAR_CI_SYNTHETIC_FIXTURE === 'true') {
    return snapshot;
  }
  const fullSerialized = JSON.stringify(snapshot, null, 2);
  const publicSerialized = JSON.stringify(sanitizeSnapshotForPublic(snapshot), null, 2);

  for (const [target, payload] of [
    [DATA_SNAPSHOT_PATH, fullSerialized],
    [PUBLIC_SNAPSHOT_PATH, publicSerialized],
  ] as const) {
    const dir = path.dirname(target);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(target, payload, 'utf-8');
  }

  // Ensure SQLite file itself has no unflushed journal pages
  try {
    db.pragma('wal_checkpoint(TRUNCATE)');
  } catch {
    // Ignore when already in DELETE journal mode
  }

  return snapshot;
}

export function scheduleSnapshotSync(db: Database.Database): void {
  if (process.env.ROAR_CI_SYNTHETIC_FIXTURE === 'true') return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncTimer = null;
    try {
      exportCmsSnapshotToDisk(db);
    } catch (err) {
      console.error('Failed to sync CMS snapshot:', err);
    }
  }, 150);
}

function readSnapshotFile(): RoarCmsSnapshot | null {
  for (const candidate of [DATA_SNAPSHOT_PATH, PUBLIC_SNAPSHOT_PATH]) {
    if (fs.existsSync(candidate)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(candidate, 'utf-8')) as RoarCmsSnapshot;
        if (parsed && parsed.tables && Array.isArray(parsed.tables.products)) {
          return parsed;
        }
      } catch {
        // try next candidate
      }
    }
  }
  return null;
}

export function restoreFromSnapshot(db: Database.Database, options: { force?: boolean; snapshotData?: RoarCmsSnapshot } = {}): boolean {
  if (process.env.ROAR_CI_SYNTHETIC_FIXTURE === 'true' && !options.snapshotData) {
    return false;
  }
  const snap = options.snapshotData || readSnapshotFile();
  if (!snap || !snap.tables) return false;

  const t = snap.tables;
  const force = Boolean(options.force);

  const countOf = (table: string): number => (db.prepare(`SELECT COUNT(*) as c FROM ${table}`).get() as { c: number }).c;

  const needsRestore =
    force ||
    countOf('products') === 0 ||
    countOf('coffee_origins') === 0 ||
    countOf('personalities') === 0 ||
    countOf('cms_pages') === 0 ||
    countOf('journal_articles') === 0 ||
    countOf('game_configs') === 0 ||
    countOf('game_rewards') === 0;

  if (!needsRestore) return false;

  const runTx = db.transaction(() => {
    if (Array.isArray(t.products) && t.products.length > 0 && (force || countOf('products') === 0)) {
      const upsertProd = db.prepare(`
        INSERT INTO products (
          slug, sku, barcode, category, sub_category, name_vi, name_en, subtitle_vi, subtitle_en,
          description_vi, description_en, coffee_type, blend_summary_vi, blend_summary_en, blend_public,
          roast_profile_vi, roast_profile_en, tasting_notes_vi, tasting_notes_en,
          brewing_methods_json, variants_json, pricing_tiers_json, packaging_options_json,
          price_vnd, price_usd, inventory, low_stock_threshold, moq, status, is_demo_data,
          mascot_slug, screen_size, processing_method, origin_region,
          harvest_year, moisture_content, density, defect_info, grading_spec,
          image_key, gallery_images_json, rich_dossier_json, packaging_3d_json, featured, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(slug) DO UPDATE SET
          sku = excluded.sku,
          barcode = excluded.barcode,
          category = excluded.category,
          sub_category = excluded.sub_category,
          name_vi = excluded.name_vi,
          name_en = excluded.name_en,
          subtitle_vi = excluded.subtitle_vi,
          subtitle_en = excluded.subtitle_en,
          description_vi = excluded.description_vi,
          description_en = excluded.description_en,
          coffee_type = excluded.coffee_type,
          blend_summary_vi = excluded.blend_summary_vi,
          blend_summary_en = excluded.blend_summary_en,
          blend_public = excluded.blend_public,
          roast_profile_vi = excluded.roast_profile_vi,
          roast_profile_en = excluded.roast_profile_en,
          tasting_notes_vi = excluded.tasting_notes_vi,
          tasting_notes_en = excluded.tasting_notes_en,
          brewing_methods_json = excluded.brewing_methods_json,
          variants_json = excluded.variants_json,
          pricing_tiers_json = excluded.pricing_tiers_json,
          packaging_options_json = excluded.packaging_options_json,
          price_vnd = excluded.price_vnd,
          price_usd = excluded.price_usd,
          inventory = excluded.inventory,
          low_stock_threshold = excluded.low_stock_threshold,
          moq = excluded.moq,
          status = excluded.status,
          is_demo_data = excluded.is_demo_data,
          mascot_slug = excluded.mascot_slug,
          screen_size = excluded.screen_size,
          processing_method = excluded.processing_method,
          origin_region = excluded.origin_region,
          harvest_year = excluded.harvest_year,
          moisture_content = excluded.moisture_content,
          density = excluded.density,
          defect_info = excluded.defect_info,
          grading_spec = excluded.grading_spec,
          image_key = excluded.image_key,
          gallery_images_json = excluded.gallery_images_json,
          rich_dossier_json = excluded.rich_dossier_json,
          packaging_3d_json = excluded.packaging_3d_json,
          featured = excluded.featured
      `);
      for (const p of t.products) {
        upsertProd.run(
          p.slug, p.sku, p.barcode || '', p.category, p.sub_category || '', p.name_vi, p.name_en, p.subtitle_vi || '', p.subtitle_en || '',
          p.description_vi, p.description_en, p.coffee_type, p.blend_summary_vi || '', p.blend_summary_en || '', p.blend_public ?? 1,
          p.roast_profile_vi || '', p.roast_profile_en || '', p.tasting_notes_vi || '', p.tasting_notes_en || '',
          p.brewing_methods_json || '[]', p.variants_json || '[]', p.pricing_tiers_json || '[]', p.packaging_options_json || '[]',
          p.price_vnd || 0, p.price_usd || 0, p.inventory || 0, p.low_stock_threshold ?? 15, p.moq || '1', p.status || 'active', p.is_demo_data ?? 1,
          p.mascot_slug || '', p.screen_size || '', p.processing_method || '', p.origin_region || '',
          p.harvest_year || '', p.moisture_content || '', p.density || '', p.defect_info || '', p.grading_spec || '',
          p.image_key || 'product_robusta_house', p.gallery_images_json || '[]', p.rich_dossier_json || '', p.packaging_3d_json || '', p.featured ?? 0, p.created_at || new Date().toISOString()
        );
      }
    }

    if (Array.isArray(t.coffee_origins) && t.coffee_origins.length > 0 && (force || countOf('coffee_origins') === 0)) {
      const upsertOrig = db.prepare(`
        INSERT INTO coffee_origins (
          slug, region_name_vi, region_name_en, localities_vi, localities_en,
          elevation, varieties, processing_methods, sourcing_status,
          characteristics_vi, characteristics_en, sourcing_note_vi, sourcing_note_en,
          map_x, map_y, latitude, longitude, image_key, photo_attribution, related_skus_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(slug) DO UPDATE SET
          region_name_vi = excluded.region_name_vi,
          region_name_en = excluded.region_name_en,
          localities_vi = excluded.localities_vi,
          localities_en = excluded.localities_en,
          elevation = excluded.elevation,
          varieties = excluded.varieties,
          processing_methods = excluded.processing_methods,
          sourcing_status = excluded.sourcing_status,
          characteristics_vi = excluded.characteristics_vi,
          characteristics_en = excluded.characteristics_en,
          sourcing_note_vi = excluded.sourcing_note_vi,
          sourcing_note_en = excluded.sourcing_note_en,
          map_x = excluded.map_x,
          map_y = excluded.map_y,
          latitude = excluded.latitude,
          longitude = excluded.longitude,
          image_key = excluded.image_key,
          photo_attribution = excluded.photo_attribution,
          related_skus_json = excluded.related_skus_json
      `);
      for (const o of t.coffee_origins) {
        upsertOrig.run(
          o.slug, o.region_name_vi, o.region_name_en, o.localities_vi, o.localities_en,
          o.elevation, o.varieties, o.processing_methods, o.sourcing_status,
          o.characteristics_vi, o.characteristics_en, o.sourcing_note_vi, o.sourcing_note_en,
          o.map_x, o.map_y, o.latitude, o.longitude, o.image_key, o.photo_attribution, o.related_skus_json || '[]'
        );
      }
    }

    if (Array.isArray(t.personalities) && t.personalities.length > 0 && (force || countOf('personalities') === 0)) {
      const upsertPers = db.prepare(`
        INSERT INTO personalities (
          slug, animal_en, animal_vi, traits_vi, traits_en, story_vi, story_en,
          product_association_vi, product_association_en, associated_product_slug,
          is_future_collection, image_key, custom_image_url, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(slug) DO UPDATE SET
          animal_en = excluded.animal_en,
          animal_vi = excluded.animal_vi,
          traits_vi = excluded.traits_vi,
          traits_en = excluded.traits_en,
          story_vi = excluded.story_vi,
          story_en = excluded.story_en,
          product_association_vi = excluded.product_association_vi,
          product_association_en = excluded.product_association_en,
          associated_product_slug = excluded.associated_product_slug,
          is_future_collection = excluded.is_future_collection,
          image_key = excluded.image_key,
          custom_image_url = excluded.custom_image_url,
          sort_order = excluded.sort_order
      `);
      for (const m of t.personalities) {
        upsertPers.run(
          m.slug, m.animal_en, m.animal_vi, m.traits_vi, m.traits_en, m.story_vi, m.story_en,
          m.product_association_vi, m.product_association_en, m.associated_product_slug || '',
          m.is_future_collection || 0, m.image_key, m.custom_image_url || '', m.sort_order || 0
        );
      }
    }

    if (Array.isArray(t.cms_pages) && t.cms_pages.length > 0 && (force || countOf('cms_pages') === 0)) {
      const upsertPage = db.prepare(`
        INSERT INTO cms_pages (
          slug, route_path, group_name, eyebrow_vi, eyebrow_en, title_vi, title_en,
          subtitle_vi, subtitle_en, body_vi, body_en, hero_image_key,
          cta_label_vi, cta_label_en, cta_url, sections_json, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(slug) DO UPDATE SET
          route_path = excluded.route_path,
          group_name = excluded.group_name,
          eyebrow_vi = excluded.eyebrow_vi,
          eyebrow_en = excluded.eyebrow_en,
          title_vi = excluded.title_vi,
          title_en = excluded.title_en,
          subtitle_vi = excluded.subtitle_vi,
          subtitle_en = excluded.subtitle_en,
          body_vi = excluded.body_vi,
          body_en = excluded.body_en,
          hero_image_key = excluded.hero_image_key,
          cta_label_vi = excluded.cta_label_vi,
          cta_label_en = excluded.cta_label_en,
          cta_url = excluded.cta_url,
          sections_json = excluded.sections_json,
          updated_at = excluded.updated_at
      `);
      for (const pg of t.cms_pages) {
        upsertPage.run(
          pg.slug, pg.route_path, pg.group_name || 'story', pg.eyebrow_vi || '', pg.eyebrow_en || '',
          pg.title_vi || '', pg.title_en || '', pg.subtitle_vi || '', pg.subtitle_en || '',
          pg.body_vi || '', pg.body_en || '', pg.hero_image_key || '',
          pg.cta_label_vi || '', pg.cta_label_en || '', pg.cta_url || '',
          pg.sections_json || '[]', pg.updated_at || new Date().toISOString()
        );
      }
    }

    if (Array.isArray(t.journal_articles) && t.journal_articles.length > 0 && (force || countOf('journal_articles') === 0)) {
      const upsertArt = db.prepare(`
        INSERT INTO journal_articles (
          slug, category, tags_json, title_vi, title_en, excerpt_vi, excerpt_en,
          content_vi, content_en, author, read_minutes, image_key, gallery_json, chart_type, published, published_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(slug) DO UPDATE SET
          category = excluded.category,
          tags_json = excluded.tags_json,
          title_vi = excluded.title_vi,
          title_en = excluded.title_en,
          excerpt_vi = excluded.excerpt_vi,
          excerpt_en = excluded.excerpt_en,
          content_vi = excluded.content_vi,
          content_en = excluded.content_en,
          author = excluded.author,
          read_minutes = excluded.read_minutes,
          image_key = excluded.image_key,
          gallery_json = excluded.gallery_json,
          chart_type = excluded.chart_type,
          published = excluded.published
      `);
      for (const a of t.journal_articles) {
        upsertArt.run(
          a.slug, a.category, a.tags_json || '[]', a.title_vi, a.title_en, a.excerpt_vi, a.excerpt_en,
          a.content_vi, a.content_en, a.author, a.read_minutes || 4, a.image_key || 'hero_roar_coffee',
          a.gallery_json || '[]', a.chart_type || '', a.published ?? 1, a.published_at || new Date().toISOString()
        );
      }
    }

    if (Array.isArray(t.brewing_handbook_articles) && t.brewing_handbook_articles.length > 0 && (force || countOf('brewing_handbook_articles') === 0)) {
      const upsertHb = db.prepare(`
        INSERT INTO brewing_handbook_articles (
          slug, topic, topic_vi, topic_en, title_vi, title_en, excerpt_vi, excerpt_en,
          read_minutes, cover_image_key, spec_json, intro_vi_json, intro_en_json,
          steps_vi_json, steps_en_json, barista_tip_vi, barista_tip_en,
          primary_product_slug, secondary_product_slug, upsell_headline_vi, upsell_headline_en,
          upsell_reason_vi, upsell_reason_en, sort_order, cms_edited, published
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(slug) DO UPDATE SET
          topic = excluded.topic,
          topic_vi = excluded.topic_vi,
          topic_en = excluded.topic_en,
          title_vi = excluded.title_vi,
          title_en = excluded.title_en,
          excerpt_vi = excluded.excerpt_vi,
          excerpt_en = excluded.excerpt_en,
          read_minutes = excluded.read_minutes,
          cover_image_key = excluded.cover_image_key,
          spec_json = excluded.spec_json,
          intro_vi_json = excluded.intro_vi_json,
          intro_en_json = excluded.intro_en_json,
          steps_vi_json = excluded.steps_vi_json,
          steps_en_json = excluded.steps_en_json,
          barista_tip_vi = excluded.barista_tip_vi,
          barista_tip_en = excluded.barista_tip_en,
          primary_product_slug = excluded.primary_product_slug,
          secondary_product_slug = excluded.secondary_product_slug,
          upsell_headline_vi = excluded.upsell_headline_vi,
          upsell_headline_en = excluded.upsell_headline_en,
          upsell_reason_vi = excluded.upsell_reason_vi,
          upsell_reason_en = excluded.upsell_reason_en,
          sort_order = excluded.sort_order,
          published = excluded.published
      `);
      for (const h of t.brewing_handbook_articles) {
        upsertHb.run(
          h.slug, h.topic || 'phin', h.topic_vi || '', h.topic_en || '', h.title_vi || '', h.title_en || '',
          h.excerpt_vi || '', h.excerpt_en || '', h.read_minutes || 4, h.cover_image_key || 'journal_phin_ritual',
          h.spec_json || '{}', h.intro_vi_json || '[]', h.intro_en_json || '[]',
          h.steps_vi_json || '[]', h.steps_en_json || '[]', h.barista_tip_vi || '', h.barista_tip_en || '',
          h.primary_product_slug || '', h.secondary_product_slug || '', h.upsell_headline_vi || '', h.upsell_headline_en || '',
          h.upsell_reason_vi || '', h.upsell_reason_en || '', h.sort_order || 0, h.cms_edited || 0, h.published ?? 1
        );
      }
    }

    if (Array.isArray(t.promotions) && t.promotions.length > 0 && (force || countOf('promotions') === 0)) {
      const upsertPromo = db.prepare(`
        INSERT INTO promotions (
          code, title_vi, title_en, description_vi, description_en,
          promo_type, discount_type, discount_value, max_discount, min_order_value,
          eligible_category, start_date, end_date, usage_limit, used_count,
          per_customer_limit, combinable, member_only, min_tier, terms_vi, terms_en, active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(code) DO UPDATE SET
          title_vi = excluded.title_vi,
          title_en = excluded.title_en,
          description_vi = excluded.description_vi,
          description_en = excluded.description_en,
          discount_type = excluded.discount_type,
          discount_value = excluded.discount_value,
          max_discount = excluded.max_discount,
          min_order_value = excluded.min_order_value,
          eligible_category = excluded.eligible_category,
          start_date = excluded.start_date,
          end_date = excluded.end_date,
          usage_limit = excluded.usage_limit,
          active = excluded.active
      `);
      for (const pr of t.promotions) {
        upsertPromo.run(
          pr.code, pr.title_vi, pr.title_en, pr.description_vi || '', pr.description_en || '',
          pr.promo_type || 'seasonal', pr.discount_type || 'percent', pr.discount_value || 0,
          pr.max_discount || 0, pr.min_order_value || 0, pr.eligible_category || 'all',
          pr.start_date, pr.end_date, pr.usage_limit || 1000, pr.used_count || 0,
          pr.per_customer_limit || 1, pr.combinable || 0, pr.member_only || 0, pr.min_tier || '',
          pr.terms_vi || '', pr.terms_en || '', pr.active ?? 1
        );
      }
    }

    if (Array.isArray(t.site_settings) && t.site_settings.length > 0 && (force || countOf('site_settings') === 0)) {
      const upsertSetting = db.prepare(`
        INSERT INTO site_settings (key, value) VALUES (?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value
      `);
      for (const s of t.site_settings) {
        upsertSetting.run(s.key, String(s.value ?? ''));
      }
    }

    if (Array.isArray(t.media_assets) && t.media_assets.length > 0 && (force || countOf('media_assets') === 0)) {
      const upsertMedia = db.prepare(`
        INSERT OR IGNORE INTO media_assets (filename, url, title, alt_text, mime_type, size_bytes, source_type, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const ma of t.media_assets) {
        upsertMedia.run(
          ma.filename, ma.url, ma.title || '', ma.alt_text || '', ma.mime_type || 'image/jpeg',
          ma.size_bytes || 0, ma.source_type || 'uploaded', ma.created_at || new Date().toISOString()
        );
      }
    }

    if (Array.isArray(t.game_configs) && t.game_configs.length > 0 && (force || countOf('game_configs') === 0)) {
      const upsertGameCfg = db.prepare(`
        INSERT INTO game_configs (
          game_key, title_vi, title_en, subtitle_vi, subtitle_en,
          daily_free_plays, extra_play_cost_points, min_score_to_win, active, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(game_key) DO UPDATE SET
          title_vi = excluded.title_vi,
          title_en = excluded.title_en,
          subtitle_vi = excluded.subtitle_vi,
          subtitle_en = excluded.subtitle_en,
          daily_free_plays = excluded.daily_free_plays,
          extra_play_cost_points = excluded.extra_play_cost_points,
          min_score_to_win = excluded.min_score_to_win,
          active = excluded.active,
          updated_at = excluded.updated_at
      `);
      for (const gc of t.game_configs) {
        upsertGameCfg.run(
          gc.game_key,
          gc.title_vi,
          gc.title_en,
          gc.subtitle_vi || '',
          gc.subtitle_en || '',
          gc.daily_free_plays ?? 1,
          gc.extra_play_cost_points ?? 30,
          gc.min_score_to_win ?? 0,
          gc.active ?? 1,
          gc.updated_at || new Date().toISOString()
        );
      }
    }

    if (Array.isArray(t.game_rewards) && t.game_rewards.length > 0 && (force || countOf('game_rewards') === 0)) {
      const upsertGameRw = db.prepare(`
        INSERT INTO game_rewards (
          id, game_key, slot_order, label_vi, label_en, description_vi, description_en,
          reward_type, reward_value, min_order_value, max_discount,
          gift_product_id, gift_product_slug, gift_product_name_vi, gift_product_name_en, gift_product_variant, gift_image_key,
          weight, stock_total, stock_remaining, color_hex, badge_vi, badge_en, active, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          game_key = excluded.game_key,
          slot_order = excluded.slot_order,
          label_vi = excluded.label_vi,
          label_en = excluded.label_en,
          description_vi = excluded.description_vi,
          description_en = excluded.description_en,
          reward_type = excluded.reward_type,
          reward_value = excluded.reward_value,
          min_order_value = excluded.min_order_value,
          max_discount = excluded.max_discount,
          gift_product_id = excluded.gift_product_id,
          gift_product_slug = excluded.gift_product_slug,
          gift_product_name_vi = excluded.gift_product_name_vi,
          gift_product_name_en = excluded.gift_product_name_en,
          gift_product_variant = excluded.gift_product_variant,
          gift_image_key = excluded.gift_image_key,
          weight = excluded.weight,
          stock_total = excluded.stock_total,
          stock_remaining = excluded.stock_remaining,
          color_hex = excluded.color_hex,
          badge_vi = excluded.badge_vi,
          badge_en = excluded.badge_en,
          active = excluded.active,
          updated_at = excluded.updated_at
      `);
      for (const rw of t.game_rewards) {
        upsertGameRw.run(
          rw.id,
          rw.game_key,
          rw.slot_order ?? 1,
          rw.label_vi,
          rw.label_en,
          rw.description_vi || '',
          rw.description_en || '',
          rw.reward_type,
          rw.reward_value ?? 0,
          rw.min_order_value ?? 0,
          rw.max_discount ?? 0,
          rw.gift_product_id ?? null,
          rw.gift_product_slug || '',
          rw.gift_product_name_vi || '',
          rw.gift_product_name_en || '',
          rw.gift_product_variant || '',
          rw.gift_image_key || 'product_robusta_house',
          rw.weight ?? 10,
          rw.stock_total ?? -1,
          rw.stock_remaining ?? -1,
          rw.color_hex || '#00552B',
          rw.badge_vi || '',
          rw.badge_en || '',
          rw.active ?? 1,
          rw.updated_at || new Date().toISOString()
        );
      }
    }

    if (Array.isArray(t.crm_automation_rules) && t.crm_automation_rules.length > 0 && (force || countOf('crm_automation_rules') === 0)) {
      const upsertCrmRule = db.prepare(`
        INSERT INTO crm_automation_rules (
          rule_key, name_vi, name_en, trigger_type, days_threshold, voucher_code, bonus_points,
          title_vi, title_en, message_vi, message_en, link_url, active, last_run_at, total_sent, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(rule_key) DO UPDATE SET
          name_vi = excluded.name_vi,
          name_en = excluded.name_en,
          trigger_type = excluded.trigger_type,
          days_threshold = excluded.days_threshold,
          voucher_code = excluded.voucher_code,
          bonus_points = excluded.bonus_points,
          title_vi = excluded.title_vi,
          title_en = excluded.title_en,
          message_vi = excluded.message_vi,
          message_en = excluded.message_en,
          link_url = excluded.link_url,
          active = excluded.active,
          last_run_at = excluded.last_run_at,
          total_sent = excluded.total_sent,
          updated_at = excluded.updated_at
      `);
      for (const r of t.crm_automation_rules) {
        upsertCrmRule.run(
          r.rule_key,
          r.name_vi || '',
          r.name_en || '',
          r.trigger_type || 'all_members',
          Number(r.days_threshold || 7),
          r.voucher_code || '',
          Number(r.bonus_points || 0),
          r.title_vi || '',
          r.title_en || '',
          r.message_vi || '',
          r.message_en || '',
          r.link_url || '/promotions',
          r.active ?? 1,
          r.last_run_at || null,
          Number(r.total_sent || 0),
          r.updated_at || new Date().toISOString()
        );
      }
    }
  });

  runTx();
  return true;
}
