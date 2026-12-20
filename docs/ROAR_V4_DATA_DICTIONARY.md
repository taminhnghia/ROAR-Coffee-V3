# ROAR DOS 4.0 — SQLite Live Data Dictionary

> Generated directly from `data/roar_coffee.db` (read-only introspection) on `2026-12-20T09:48:23.982Z`.  
> Release: `4.0.0-alpha.2` · DB Size: `3.34 MB`

## Summary

| Metric | Value |
| --- | --- |
| Live SQLite Tables | **206** |
| Total Columns | **2445** |
| Total Rows (Snapshot) | **1,687** |
| Declared Foreign Keys | **96** |
| Indexes (incl. autoindexes) | **202** |
| Orphan Check | `data/roar-coffee.sqlite` (0 bytes, unreferenced — untouched pending owner approval) |

## Domain Distribution

| Domain | Table Count |
| --- | ---: |
| Platform & Other Modules | 160 |
| Loyalty, Wallet, Referral & Gamification | 12 |
| Commerce, Orders, Payments & B2B | 12 |
| Catalog, Coffee & Inventory | 9 |
| CMS, Content, SEO & CRM | 7 |
| Identity, Auth & Governance | 3 |
| ERP Finance, HR & Supply Chain | 3 |

## Schema Catalog (All 206 Tables)

### `academy_certificates`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 10 · **Indexes:** 3

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `cert_code` | `TEXT` | NOT NULL |
| `user_id` | `INTEGER` | NOT NULL |
| `recipient_name` | `TEXT` | NOT NULL |
| `track_id` | `TEXT` | NOT NULL |
| `track_title_vi` | `TEXT` | NOT NULL |
| `track_title_en` | `TEXT` | NOT NULL |
| `score_pct` | `INTEGER` | NOT NULL, DEFAULT 100 |
| `status` | `TEXT` | NOT NULL, DEFAULT 'valid' |
| `issued_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `idx_academy_cert_code`, `sqlite_autoindex_academy_certificates_2` (UNIQUE), `sqlite_autoindex_academy_certificates_1` (UNIQUE)

### `academy_progress`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 6 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `track_id` | `TEXT` | NOT NULL |
| `lesson_id` | `TEXT` | NOT NULL |
| `quiz_score` | `INTEGER` | NOT NULL, DEFAULT 100 |
| `completed_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `idx_academy_progress_user`, `sqlite_autoindex_academy_progress_1` (UNIQUE)

### `admin_audit_logs`
- **Domain:** Identity, Auth & Governance · **Rows:** 4 · **Columns:** 8 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `actor_email` | `TEXT` | NOT NULL |
| `actor_role` | `TEXT` | DEFAULT 'admin' |
| `category` | `TEXT` | NOT NULL |
| `action` | `TEXT` | NOT NULL |
| `target` | `TEXT` | DEFAULT '' |
| `detail` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | DEFAULT datetime('now') |

### `affiliate_orders`
- **Domain:** Loyalty, Wallet, Referral & Gamification · **Rows:** 0 · **Columns:** 10 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `ambassador_user_id` | `INTEGER` | NOT NULL |
| `ambassador_handle` | `TEXT` | NOT NULL |
| `order_id` | `INTEGER` | NOT NULL |
| `order_number` | `TEXT` | NOT NULL |
| `buyer_label` | `TEXT` | DEFAULT '' |
| `order_subtotal_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `commission_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `status` | `TEXT` | NOT NULL, DEFAULT 'credited' |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `idx_affiliate_orders_ambassador`, `sqlite_autoindex_affiliate_orders_1` (UNIQUE)

### `affiliate_shops`
- **Domain:** Loyalty, Wallet, Referral & Gamification · **Rows:** 1 · **Columns:** 13 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `user_id` | `INTEGER` | PK |
| `handle` | `TEXT` | NOT NULL |
| `display_name` | `TEXT` | NOT NULL |
| `motto` | `TEXT` | DEFAULT '' |
| `brew_style` | `TEXT` | DEFAULT 'Phin Truyền Thống' |
| `favorite_slugs_json` | `TEXT` | DEFAULT '["roar-dam-bold","roar-espresso-gold","signature-reserve"]' |
| `notes_by_slug_json` | `TEXT` | DEFAULT '{}' |
| `clicks` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `orders_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `pending_commission_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `withdrawn_commission_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `updated_at` | `TEXT` | DEFAULT datetime('now') |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `idx_affiliate_shops_handle`, `sqlite_autoindex_affiliate_shops_1` (UNIQUE)

### `auction_bids`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 5 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `listing_id` | `INTEGER` | NOT NULL |
| `bidder_id` | `INTEGER` | NOT NULL |
| `bid_amount` | `INTEGER` | NOT NULL |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `bidder_id` → `users.id`, `listing_id` → `auction_listings.id`

### `auction_listings`
- **Domain:** Platform & Other Modules · **Rows:** 3 · **Columns:** 13 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `seller_id` | `INTEGER` | - |
| `item_type` | `TEXT` | NOT NULL |
| `item_key` | `TEXT` | NOT NULL |
| `title_vi` | `TEXT` | NOT NULL |
| `title_en` | `TEXT` | NOT NULL |
| `starting_price` | `INTEGER` | NOT NULL, DEFAULT 50 |
| `current_bid` | `INTEGER` | NOT NULL, DEFAULT 50 |
| `highest_bidder_id` | `INTEGER` | - |
| `bid_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `status` | `TEXT` | NOT NULL, DEFAULT 'active' |
| `ends_at` | `TEXT` | NOT NULL |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `highest_bidder_id` → `users.id`, `seller_id` → `users.id`

### `audit_logs`
- **Domain:** Identity, Auth & Governance · **Rows:** 15 · **Columns:** 8 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `actor_user_id` | `INTEGER` | - |
| `actor_email` | `TEXT` | NOT NULL |
| `action` | `TEXT` | NOT NULL |
| `entity_type` | `TEXT` | NOT NULL |
| `entity_id` | `TEXT` | DEFAULT '' |
| `details_json` | `TEXT` | DEFAULT '{}' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |

### `auth_otp_challenges`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 13 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `TEXT` | PK |
| `purpose` | `TEXT` | NOT NULL |
| `target_email` | `TEXT` | NOT NULL |
| `target_phone` | `TEXT` | DEFAULT '' |
| `user_id` | `INTEGER` | - |
| `code_hash` | `TEXT` | NOT NULL |
| `attempts` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `max_attempts` | `INTEGER` | NOT NULL, DEFAULT 5 |
| `verified_at` | `INTEGER` | - |
| `consumed_at` | `INTEGER` | - |
| `expires_at` | `INTEGER` | NOT NULL |
| `ip_address` | `TEXT` | DEFAULT '' |
| `created_at` | `INTEGER` | NOT NULL |
**Indexes:** `idx_auth_otp_lookup`, `sqlite_autoindex_auth_otp_challenges_1` (UNIQUE)

### `b2b_credit_accounts`
- **Domain:** Commerce, Orders, Payments & B2B · **Rows:** 2 · **Columns:** 14 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `account_code` | `TEXT` | NOT NULL |
| `company_name` | `TEXT` | NOT NULL |
| `tax_id` | `TEXT` | DEFAULT '' |
| `contact_name` | `TEXT` | DEFAULT '' |
| `contact_email` | `TEXT` | DEFAULT '' |
| `phone` | `TEXT` | DEFAULT '' |
| `payment_terms` | `TEXT` | DEFAULT 'Net 30' |
| `credit_limit_vnd` | `INTEGER` | DEFAULT 50000000 |
| `used_credit_vnd` | `INTEGER` | DEFAULT 0 |
| `next_due_date` | `TEXT` | DEFAULT '' |
| `status` | `TEXT` | DEFAULT 'active' |
| `ledger_json` | `TEXT` | DEFAULT '[]' |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_b2b_credit_accounts_1` (UNIQUE)

### `b2b_equipment_service_logs`
- **Domain:** Commerce, Orders, Payments & B2B · **Rows:** 3 · **Columns:** 10 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `unit_id` | `INTEGER` | NOT NULL |
| `unit_code` | `TEXT` | NOT NULL |
| `log_type` | `TEXT` | NOT NULL, DEFAULT 'maintenance' |
| `summary` | `TEXT` | NOT NULL |
| `technician_name` | `TEXT` | NOT NULL, DEFAULT 'ROAR Tech Team' |
| `parts_replaced` | `TEXT` | NOT NULL, DEFAULT '' |
| `reporter_phone` | `TEXT` | NOT NULL, DEFAULT '' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'completed' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
**Foreign Keys:** `unit_id` → `b2b_equipment_units.id`

### `b2b_equipment_units`
- **Domain:** Commerce, Orders, Payments & B2B · **Rows:** 3 · **Columns:** 14 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `unit_code` | `TEXT` | NOT NULL |
| `model_name` | `TEXT` | NOT NULL |
| `serial_number` | `TEXT` | NOT NULL, DEFAULT '' |
| `client_name` | `TEXT` | NOT NULL |
| `location_address` | `TEXT` | NOT NULL, DEFAULT '' |
| `contact_phone` | `TEXT` | NOT NULL, DEFAULT '' |
| `ownership_type` | `TEXT` | NOT NULL, DEFAULT 'loaner' |
| `install_date` | `TEXT` | NOT NULL, DEFAULT '' |
| `last_service_date` | `TEXT` | NOT NULL, DEFAULT '' |
| `next_service_due` | `TEXT` | NOT NULL, DEFAULT '' |
| `shot_counter` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `status` | `TEXT` | NOT NULL, DEFAULT 'healthy' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
**Indexes:** `sqlite_autoindex_b2b_equipment_units_1` (UNIQUE)

### `b2b_inquiries`
- **Domain:** Commerce, Orders, Payments & B2B · **Rows:** 0 · **Columns:** 16 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `inquiry_type` | `TEXT` | NOT NULL |
| `company_name` | `TEXT` | DEFAULT '' |
| `contact_name` | `TEXT` | NOT NULL |
| `email` | `TEXT` | NOT NULL |
| `phone` | `TEXT` | NOT NULL |
| `country` | `TEXT` | DEFAULT 'Vietnam' |
| `business_type` | `TEXT` | DEFAULT '' |
| `product_sku` | `TEXT` | DEFAULT '' |
| `packaging_option` | `TEXT` | DEFAULT '' |
| `estimated_volume` | `TEXT` | DEFAULT '' |
| `message` | `TEXT` | NOT NULL |
| `status` | `TEXT` | NOT NULL, DEFAULT 'new' |
| `admin_notes` | `TEXT` | DEFAULT '' |
| `quoted_price` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |

### `b2b_sample_requests`
- **Domain:** Commerce, Orders, Payments & B2B · **Rows:** 2 · **Columns:** 16 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `sample_code` | `TEXT` | NOT NULL |
| `cafe_name` | `TEXT` | NOT NULL |
| `contact_name` | `TEXT` | NOT NULL |
| `phone` | `TEXT` | NOT NULL |
| `email` | `TEXT` | DEFAULT '' |
| `city` | `TEXT` | DEFAULT 'TP. Hồ Chí Minh' |
| `daily_cups` | `INTEGER` | DEFAULT 120 |
| `machine_type` | `TEXT` | DEFAULT 'Espresso 2 Group' |
| `selected_samples_json` | `TEXT` | DEFAULT '[]' |
| `stage` | `TEXT` | DEFAULT 'requested' |
| `tracking_code` | `TEXT` | DEFAULT '' |
| `tasting_feedback` | `TEXT` | DEFAULT '' |
| `converted_proposal_code` | `TEXT` | DEFAULT '' |
| `updated_at` | `TEXT` | DEFAULT datetime('now') |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_b2b_sample_requests_1` (UNIQUE)

### `b2b_supply_contracts`
- **Domain:** Commerce, Orders, Payments & B2B · **Rows:** 2 · **Columns:** 17 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `contract_code` | `TEXT` | NOT NULL |
| `partner_name` | `TEXT` | NOT NULL |
| `tax_id` | `TEXT` | DEFAULT '' |
| `contact_name` | `TEXT` | DEFAULT '' |
| `contact_phone` | `TEXT` | DEFAULT '' |
| `product_line` | `TEXT` | NOT NULL |
| `duration_months` | `INTEGER` | DEFAULT 6 |
| `start_date` | `TEXT` | NOT NULL |
| `end_date` | `TEXT` | NOT NULL |
| `locked_price_vnd` | `INTEGER` | NOT NULL |
| `market_ref_price_vnd` | `INTEGER` | NOT NULL |
| `committed_kg` | `REAL` | NOT NULL |
| `drawn_kg` | `REAL` | DEFAULT 0 |
| `status` | `TEXT` | DEFAULT 'active' |
| `notes` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_b2b_supply_contracts_1` (UNIQUE)

### `b2b_vat_requests`
- **Domain:** Commerce, Orders, Payments & B2B · **Rows:** 0 · **Columns:** 12 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `request_code` | `TEXT` | NOT NULL |
| `order_number` | `TEXT` | DEFAULT '' |
| `company_name` | `TEXT` | NOT NULL |
| `tax_id` | `TEXT` | NOT NULL |
| `company_address` | `TEXT` | DEFAULT '' |
| `recipient_email` | `TEXT` | NOT NULL |
| `amount_vnd` | `INTEGER` | DEFAULT 0 |
| `notes` | `TEXT` | DEFAULT '' |
| `status` | `TEXT` | DEFAULT 'pending' |
| `invoice_number` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_b2b_vat_requests_1` (UNIQUE)

### `brewing_handbook_articles`
- **Domain:** Platform & Other Modules · **Rows:** 50 · **Columns:** 28 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `slug` | `TEXT` | NOT NULL |
| `topic` | `TEXT` | NOT NULL, DEFAULT 'phin' |
| `topic_vi` | `TEXT` | NOT NULL, DEFAULT 'Pha Phin & Gu Việt' |
| `topic_en` | `TEXT` | NOT NULL, DEFAULT 'Vietnamese Phin' |
| `title_vi` | `TEXT` | NOT NULL |
| `title_en` | `TEXT` | NOT NULL |
| `excerpt_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `excerpt_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `read_minutes` | `INTEGER` | NOT NULL, DEFAULT 4 |
| `cover_image_key` | `TEXT` | NOT NULL, DEFAULT 'journal_phin_ritual' |
| `spec_json` | `TEXT` | NOT NULL, DEFAULT '{}' |
| `intro_vi_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `intro_en_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `steps_vi_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `steps_en_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `barista_tip_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `barista_tip_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `primary_product_slug` | `TEXT` | NOT NULL, DEFAULT 'roar-phin-heritage' |
| `secondary_product_slug` | `TEXT` | NOT NULL, DEFAULT 'roar-dam-bold' |
| `upsell_headline_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `upsell_headline_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `upsell_reason_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `upsell_reason_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `sort_order` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `cms_edited` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `published` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_brewing_handbook_articles_1` (UNIQUE)

### `cafe_arena_rooms`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 15 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `code` | `TEXT` | NOT NULL |
| `title` | `TEXT` | NOT NULL |
| `cafe_name` | `TEXT` | NOT NULL, DEFAULT 'ROAR COFFEE® Flagship' |
| `game_key` | `TEXT` | NOT NULL |
| `host_user_id` | `INTEGER` | NOT NULL |
| `host_name` | `TEXT` | NOT NULL, DEFAULT 'ROAR Host' |
| `prize_top1_vi` | `TEXT` | NOT NULL, DEFAULT '1 Ly Cà Phê / Gói Hạt ROAR Miễn Phí' |
| `prize_top2_vi` | `TEXT` | NOT NULL, DEFAULT 'Voucher Giảm 30% Tại Quầy' |
| `prize_top3_vi` | `TEXT` | NOT NULL, DEFAULT 'Voucher Giảm 15% + +50 Điểm ROAR' |
| `duration_minutes` | `INTEGER` | NOT NULL, DEFAULT 15 |
| `status` | `TEXT` | NOT NULL, DEFAULT 'active' |
| `starts_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `ends_at` | `TEXT` | NOT NULL |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `idx_cafe_arena_status`, `sqlite_autoindex_cafe_arena_rooms_1` (UNIQUE)

### `cafe_arena_scores`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 7 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `room_code` | `TEXT` | NOT NULL |
| `player_name` | `TEXT` | NOT NULL |
| `player_key` | `TEXT` | NOT NULL |
| `user_id` | `INTEGER` | - |
| `score` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `idx_cafe_arena_scores_room`, `sqlite_autoindex_cafe_arena_scores_1` (UNIQUE)

### `cafe_branch_orders`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 13 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `owner_user_id` | `INTEGER` | NOT NULL |
| `branch_id` | `INTEGER` | NOT NULL |
| `branch_code` | `TEXT` | NOT NULL |
| `branch_name` | `TEXT` | NOT NULL |
| `po_number` | `TEXT` | NOT NULL |
| `items_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `total_kg` | `REAL` | NOT NULL, DEFAULT 0 |
| `total_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `requested_delivery_date` | `TEXT` | NOT NULL, DEFAULT '' |
| `notes` | `TEXT` | NOT NULL, DEFAULT '' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'submitted' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
**Foreign Keys:** `branch_id` → `cafe_chain_branches.id`
**Indexes:** `sqlite_autoindex_cafe_branch_orders_1` (UNIQUE)

### `cafe_chain_branches`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 12 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `owner_user_id` | `INTEGER` | NOT NULL |
| `branch_code` | `TEXT` | NOT NULL |
| `branch_name` | `TEXT` | NOT NULL |
| `manager_name` | `TEXT` | NOT NULL, DEFAULT '' |
| `manager_phone` | `TEXT` | NOT NULL, DEFAULT '' |
| `address` | `TEXT` | NOT NULL, DEFAULT '' |
| `monthly_quota_kg` | `INTEGER` | NOT NULL, DEFAULT 30 |
| `default_grind` | `TEXT` | NOT NULL, DEFAULT 'Nguyên hạt (Espresso)' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'active' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |

### `cafe_explorer_stamps`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 6 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `collector_key` | `TEXT` | NOT NULL |
| `user_id` | `INTEGER` | - |
| `cafe_code` | `TEXT` | NOT NULL |
| `cafe_name` | `TEXT` | NOT NULL |
| `stamped_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `idx_cafe_stamps_collector`, `sqlite_autoindex_cafe_explorer_stamps_1` (UNIQUE)

### `cart_recovery_sessions`
- **Domain:** Commerce, Orders, Payments & B2B · **Rows:** 1 · **Columns:** 12 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `session_key` | `TEXT` | PK |
| `user_id` | `INTEGER` | - |
| `customer_name` | `TEXT` | DEFAULT '' |
| `customer_email` | `TEXT` | DEFAULT '' |
| `customer_phone` | `TEXT` | DEFAULT '' |
| `items_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `item_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `subtotal_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `status` | `TEXT` | NOT NULL, DEFAULT 'active' |
| `reminder_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `last_reminded_at` | `TEXT` | - |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
**Indexes:** `sqlite_autoindex_cart_recovery_sessions_1` (UNIQUE)

### `cms_pages`
- **Domain:** CMS, Content, SEO & CRM · **Rows:** 12 · **Columns:** 17 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `slug` | `TEXT` | PK |
| `route_path` | `TEXT` | NOT NULL |
| `group_name` | `TEXT` | NOT NULL, DEFAULT 'story' |
| `eyebrow_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `eyebrow_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `title_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `title_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `subtitle_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `subtitle_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `body_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `body_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `hero_image_key` | `TEXT` | NOT NULL, DEFAULT '' |
| `cta_label_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `cta_label_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `cta_url` | `TEXT` | NOT NULL, DEFAULT '' |
| `sections_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_cms_pages_1` (UNIQUE)

### `coa_certificates`
- **Domain:** Platform & Other Modules · **Rows:** 3 · **Columns:** 20 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `cert_code` | `TEXT` | NOT NULL |
| `batch_code` | `TEXT` | NOT NULL |
| `product_name` | `TEXT` | NOT NULL |
| `origin_region` | `TEXT` | DEFAULT '' |
| `farm_elevation` | `TEXT` | DEFAULT '' |
| `varietal` | `TEXT` | DEFAULT '' |
| `process_method` | `TEXT` | DEFAULT '' |
| `roast_level` | `TEXT` | DEFAULT 'Medium' |
| `roast_date` | `TEXT` | DEFAULT '' |
| `harvest_crop` | `TEXT` | DEFAULT '' |
| `moisture_pct` | `REAL` | DEFAULT 10.8 |
| `screen_size` | `TEXT` | DEFAULT 'S18 (100%)' |
| `density_gl` | `INTEGER` | DEFAULT 710 |
| `sca_score` | `REAL` | DEFAULT 85.5 |
| `sensory_json` | `TEXT` | DEFAULT '{}' |
| `degas_hours` | `TEXT` | DEFAULT '24–72h' |
| `qa_inspector` | `TEXT` | DEFAULT 'Nguyễn Minh Khôi · Q-Grader' |
| `notes` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_coa_certificates_1` (UNIQUE)

### `coffee_battle_votes`
- **Domain:** Catalog, Coffee & Inventory · **Rows:** 8 · **Columns:** 3 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `battle_id` | `TEXT` | PK, NOT NULL |
| `side` | `TEXT` | PK, NOT NULL |
| `count` | `INTEGER` | NOT NULL, DEFAULT 0 |
**Indexes:** `sqlite_autoindex_coffee_battle_votes_1` (UNIQUE)

### `coffee_origins`
- **Domain:** Catalog, Coffee & Inventory · **Rows:** 10 · **Columns:** 21 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `slug` | `TEXT` | NOT NULL |
| `region_name_vi` | `TEXT` | NOT NULL |
| `region_name_en` | `TEXT` | NOT NULL |
| `localities_vi` | `TEXT` | NOT NULL |
| `localities_en` | `TEXT` | NOT NULL |
| `elevation` | `TEXT` | NOT NULL |
| `varieties` | `TEXT` | NOT NULL |
| `processing_methods` | `TEXT` | NOT NULL |
| `sourcing_status` | `TEXT` | NOT NULL |
| `characteristics_vi` | `TEXT` | NOT NULL |
| `characteristics_en` | `TEXT` | NOT NULL |
| `sourcing_note_vi` | `TEXT` | NOT NULL |
| `sourcing_note_en` | `TEXT` | NOT NULL |
| `map_x` | `REAL` | NOT NULL |
| `map_y` | `REAL` | NOT NULL |
| `latitude` | `REAL` | NOT NULL |
| `longitude` | `REAL` | NOT NULL |
| `image_key` | `TEXT` | NOT NULL |
| `photo_attribution` | `TEXT` | NOT NULL |
| `related_skus_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
**Indexes:** `sqlite_autoindex_coffee_origins_1` (UNIQUE)

### `coffee_subscriptions`
- **Domain:** Catalog, Coffee & Inventory · **Rows:** 1 · **Columns:** 19 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `product_id` | `INTEGER` | - |
| `product_slug` | `TEXT` | NOT NULL |
| `product_name_vi` | `TEXT` | NOT NULL |
| `product_name_en` | `TEXT` | NOT NULL |
| `variant_label` | `TEXT` | NOT NULL, DEFAULT '250g' |
| `grind_type` | `TEXT` | NOT NULL, DEFAULT 'whole_bean' |
| `quantity` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `frequency_days` | `INTEGER` | NOT NULL, DEFAULT 30 |
| `unit_price_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `discount_pct` | `INTEGER` | NOT NULL, DEFAULT 12 |
| `status` | `TEXT` | NOT NULL, DEFAULT 'active' |
| `shipping_address` | `TEXT` | DEFAULT '' |
| `notes` | `TEXT` | DEFAULT '' |
| `next_delivery_date` | `TEXT` | NOT NULL |
| `total_deliveries` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `product_id` → `products.id`, `user_id` → `users.id`
**Indexes:** `idx_subscriptions_user`

### `combos`
- **Domain:** Platform & Other Modules · **Rows:** 9 · **Columns:** 21 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `slug` | `TEXT` | NOT NULL |
| `title_vi` | `TEXT` | NOT NULL |
| `title_en` | `TEXT` | NOT NULL |
| `desc_vi` | `TEXT` | DEFAULT '' |
| `desc_en` | `TEXT` | DEFAULT '' |
| `badge_text` | `TEXT` | DEFAULT 'ROARCOMBO12 · -12%' |
| `discount_pct` | `INTEGER` | NOT NULL, DEFAULT 12 |
| `promo_code` | `TEXT` | DEFAULT 'ROARCOMBO12' |
| `product_slugs_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `active` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `is_featured` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `sort_order` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `season_tag` | `TEXT` | NOT NULL, DEFAULT 'all' |
| `starts_at` | `TEXT` | NOT NULL, DEFAULT '' |
| `ends_at` | `TEXT` | NOT NULL, DEFAULT '' |
| `gift_note_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `gift_note_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `banner_image_key` | `TEXT` | NOT NULL, DEFAULT '' |
**Indexes:** `sqlite_autoindex_combos_1` (UNIQUE)

### `community_brew_comments`
- **Domain:** Platform & Other Modules · **Rows:** 1 · **Columns:** 8 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `post_id` | `INTEGER` | NOT NULL |
| `user_id` | `INTEGER` | - |
| `author_name` | `TEXT` | NOT NULL |
| `author_avatar_url` | `TEXT` | NOT NULL, DEFAULT '' |
| `author_role` | `TEXT` | NOT NULL, DEFAULT 'customer' |
| `content` | `TEXT` | NOT NULL |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`, `post_id` → `community_brew_posts.id`
**Indexes:** `idx_comm_comments_post`

### `community_brew_likes`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 4 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `post_id` | `INTEGER` | NOT NULL |
| `user_id` | `INTEGER` | NOT NULL |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`, `post_id` → `community_brew_posts.id`
**Indexes:** `sqlite_autoindex_community_brew_likes_1` (UNIQUE)

### `community_brew_posts`
- **Domain:** Platform & Other Modules · **Rows:** 5 · **Columns:** 21 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | - |
| `author_name` | `TEXT` | NOT NULL |
| `author_avatar_url` | `TEXT` | NOT NULL, DEFAULT '' |
| `author_tier` | `TEXT` | NOT NULL, DEFAULT 'ROAR Member' |
| `city` | `TEXT` | NOT NULL, DEFAULT 'TP. Hồ Chí Minh' |
| `brew_method` | `TEXT` | NOT NULL, DEFAULT 'Phin' |
| `ratio` | `TEXT` | NOT NULL, DEFAULT '25g / 90ml' |
| `temp_c` | `TEXT` | NOT NULL, DEFAULT '93°C' |
| `brew_time` | `TEXT` | NOT NULL, DEFAULT '4:00' |
| `caption_vi` | `TEXT` | NOT NULL |
| `caption_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `image_url` | `TEXT` | NOT NULL, DEFAULT '/assets/journal/journal_sua_da_culture.jpg' |
| `product_slug` | `TEXT` | NOT NULL, DEFAULT '' |
| `product_name_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `product_name_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `pairing_slug` | `TEXT` | NOT NULL, DEFAULT '' |
| `pairing_name_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `pairing_name_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `hearts_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`
**Indexes:** `idx_comm_posts_created`

### `community_daily_streaks`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 6 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `user_id` | `INTEGER` | PK |
| `streak_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `total_checkins` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `last_checkin_date` | `TEXT` | DEFAULT '' |
| `club_id` | `TEXT` | DEFAULT 'phin_dam' |
| `updated_at` | `TEXT` | DEFAULT datetime('now') |

### `community_event_rsvps`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 8 · **Indexes:** 3

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `event_id` | `INTEGER` | NOT NULL |
| `user_id` | `INTEGER` | NOT NULL |
| `attendee_name` | `TEXT` | NOT NULL |
| `ticket_code` | `TEXT` | NOT NULL |
| `note` | `TEXT` | NOT NULL, DEFAULT '' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'confirmed' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`, `event_id` → `community_events.id`
**Indexes:** `idx_comm_rsvps_event`, `sqlite_autoindex_community_event_rsvps_2` (UNIQUE), `sqlite_autoindex_community_event_rsvps_1` (UNIQUE)

### `community_events`
- **Domain:** Platform & Other Modules · **Rows:** 4 · **Columns:** 18 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `slug` | `TEXT` | NOT NULL |
| `title_vi` | `TEXT` | NOT NULL |
| `title_en` | `TEXT` | NOT NULL |
| `summary_vi` | `TEXT` | NOT NULL |
| `summary_en` | `TEXT` | NOT NULL |
| `event_type` | `TEXT` | NOT NULL, DEFAULT 'cupping' |
| `event_date` | `TEXT` | NOT NULL |
| `event_time` | `TEXT` | NOT NULL |
| `location_vi` | `TEXT` | NOT NULL |
| `location_en` | `TEXT` | NOT NULL |
| `host_name` | `TEXT` | NOT NULL, DEFAULT 'Nguyễn Hoàng Minh · ROAR Head Roaster' |
| `image_url` | `TEXT` | NOT NULL, DEFAULT '/assets/journal/journal_espresso_crema.jpg' |
| `capacity` | `INTEGER` | NOT NULL, DEFAULT 30 |
| `points_reward` | `INTEGER` | NOT NULL, DEFAULT 25 |
| `arena_link` | `TEXT` | NOT NULL, DEFAULT '' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'open' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_community_events_1` (UNIQUE)

### `community_follows`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 4 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `follower_id` | `INTEGER` | NOT NULL |
| `following_id` | `INTEGER` | NOT NULL |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `following_id` → `users.id`, `follower_id` → `users.id`
**Indexes:** `idx_comm_follows_target`, `sqlite_autoindex_community_follows_1` (UNIQUE)

### `community_public_group_buy_joins`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 5 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `group_buy_id` | `INTEGER` | NOT NULL |
| `user_id` | `INTEGER` | - |
| `client_key` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | DEFAULT datetime('now') |

### `community_public_group_buys`
- **Domain:** Platform & Other Modules · **Rows:** 3 · **Columns:** 16 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `slug` | `TEXT` | NOT NULL |
| `title_vi` | `TEXT` | NOT NULL |
| `title_en` | `TEXT` | NOT NULL |
| `subtitle_vi` | `TEXT` | DEFAULT '' |
| `subtitle_en` | `TEXT` | DEFAULT '' |
| `product_slug` | `TEXT` | NOT NULL |
| `roast_note_vi` | `TEXT` | DEFAULT '' |
| `roast_note_en` | `TEXT` | DEFAULT '' |
| `participants_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `tier1_target` | `INTEGER` | NOT NULL, DEFAULT 5 |
| `tier1_discount` | `INTEGER` | NOT NULL, DEFAULT 10 |
| `tier2_target` | `INTEGER` | NOT NULL, DEFAULT 15 |
| `tier2_discount` | `INTEGER` | NOT NULL, DEFAULT 20 |
| `ends_at` | `TEXT` | NOT NULL |
| `active` | `INTEGER` | NOT NULL, DEFAULT 1 |
**Indexes:** `sqlite_autoindex_community_public_group_buys_1` (UNIQUE)

### `community_qa_answers`
- **Domain:** Platform & Other Modules · **Rows:** 3 · **Columns:** 10 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `question_id` | `INTEGER` | NOT NULL |
| `user_id` | `INTEGER` | - |
| `author_name` | `TEXT` | NOT NULL |
| `author_avatar_url` | `TEXT` | NOT NULL, DEFAULT '' |
| `is_roaster_official` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `is_verified_buyer` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `answer` | `TEXT` | NOT NULL |
| `helpful_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`, `question_id` → `community_qa_questions.id`
**Indexes:** `idx_comm_qa_ans_q`

### `community_qa_helpful`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 4 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `answer_id` | `INTEGER` | NOT NULL |
| `user_id` | `INTEGER` | NOT NULL |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`, `answer_id` → `community_qa_answers.id`
**Indexes:** `sqlite_autoindex_community_qa_helpful_1` (UNIQUE)

### `community_qa_questions`
- **Domain:** Platform & Other Modules · **Rows:** 3 · **Columns:** 10 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | - |
| `author_name` | `TEXT` | NOT NULL |
| `author_avatar_url` | `TEXT` | NOT NULL, DEFAULT '' |
| `product_slug` | `TEXT` | NOT NULL, DEFAULT '' |
| `product_name_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `product_name_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `topic` | `TEXT` | NOT NULL, DEFAULT 'brewing' |
| `question` | `TEXT` | NOT NULL |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`
**Indexes:** `idx_comm_qa_slug`

### `community_recipe_creator_rewards`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 7 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `post_id` | `INTEGER` | NOT NULL |
| `author_user_id` | `INTEGER` | NOT NULL |
| `buyer_user_id` | `INTEGER` | NOT NULL |
| `reward_date` | `TEXT` | NOT NULL |
| `points_awarded` | `INTEGER` | NOT NULL, DEFAULT 20 |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_community_recipe_creator_rewards_1` (UNIQUE)

### `community_roast_drop_options`
- **Domain:** Platform & Other Modules · **Rows:** 3 · **Columns:** 9 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `TEXT` | PK |
| `name_vi` | `TEXT` | NOT NULL |
| `name_en` | `TEXT` | NOT NULL |
| `origin_vi` | `TEXT` | NOT NULL |
| `origin_en` | `TEXT` | NOT NULL |
| `notes_vi` | `TEXT` | NOT NULL |
| `notes_en` | `TEXT` | NOT NULL |
| `product_slug` | `TEXT` | NOT NULL |
| `votes_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
**Indexes:** `sqlite_autoindex_community_roast_drop_options_1` (UNIQUE)

### `community_roast_drop_votes`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 5 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `option_id` | `TEXT` | NOT NULL |
| `user_id` | `INTEGER` | - |
| `client_key` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | DEFAULT datetime('now') |

### `corporate_gift_quotes`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 14 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `quote_code` | `TEXT` | NOT NULL |
| `company_name` | `TEXT` | NOT NULL |
| `contact_name` | `TEXT` | NOT NULL |
| `phone` | `TEXT` | NOT NULL |
| `email` | `TEXT` | NOT NULL, DEFAULT '' |
| `budget_per_box` | `INTEGER` | NOT NULL, DEFAULT 450000 |
| `quantity` | `INTEGER` | NOT NULL, DEFAULT 50 |
| `discount_pct` | `INTEGER` | NOT NULL, DEFAULT 5 |
| `subtotal_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `final_total_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `items_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `greeting_note` | `TEXT` | NOT NULL, DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_corporate_gift_quotes_1` (UNIQUE)

### `crm_automation_rules`
- **Domain:** Platform & Other Modules · **Rows:** 8 · **Columns:** 17 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `rule_key` | `TEXT` | NOT NULL |
| `name_vi` | `TEXT` | NOT NULL |
| `name_en` | `TEXT` | NOT NULL |
| `trigger_type` | `TEXT` | NOT NULL |
| `days_threshold` | `INTEGER` | NOT NULL, DEFAULT 21 |
| `voucher_code` | `TEXT` | DEFAULT '' |
| `bonus_points` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `title_vi` | `TEXT` | NOT NULL |
| `title_en` | `TEXT` | NOT NULL |
| `message_vi` | `TEXT` | NOT NULL |
| `message_en` | `TEXT` | NOT NULL |
| `link_url` | `TEXT` | DEFAULT '/shop' |
| `active` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `last_run_at` | `TEXT` | - |
| `total_sent` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_crm_automation_rules_1` (UNIQUE)

### `crm_automation_runs`
- **Domain:** Platform & Other Modules · **Rows:** 6 · **Columns:** 8 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `rule_key` | `TEXT` | NOT NULL |
| `rule_name` | `TEXT` | NOT NULL |
| `matched_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `sent_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `actor_email` | `TEXT` | NOT NULL, DEFAULT 'system' |
| `summary_text` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |

### `cubeaway_friend_gifts`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 6 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `sender_id` | `INTEGER` | NOT NULL |
| `receiver_id` | `INTEGER` | NOT NULL |
| `gift_date` | `TEXT` | NOT NULL |
| `coins_amount` | `INTEGER` | NOT NULL, DEFAULT 15 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `receiver_id` → `users.id`, `sender_id` → `users.id`
**Indexes:** `sqlite_autoindex_cubeaway_friend_gifts_1` (UNIQUE)

### `cubeaway_friendships`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 7 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_a` | `INTEGER` | NOT NULL |
| `user_b` | `INTEGER` | NOT NULL |
| `requester_id` | `INTEGER` | NOT NULL |
| `status` | `TEXT` | NOT NULL, DEFAULT 'pending' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `requester_id` → `users.id`, `user_b` → `users.id`, `user_a` → `users.id`
**Indexes:** `idx_cubeaway_friends_pair`, `sqlite_autoindex_cubeaway_friendships_1` (UNIQUE)

### `cubeaway_profiles`
- **Domain:** Platform & Other Modules · **Rows:** 5 · **Columns:** 24 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `user_id` | `INTEGER` | PK |
| `avatar_badge` | `TEXT` | NOT NULL, DEFAULT 'lion' |
| `xp` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `level` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `coins` | `INTEGER` | NOT NULL, DEFAULT 120 |
| `current_level` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `max_level` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `total_score` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `levels_cleared` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `daily_cleared_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `last_daily_date` | `TEXT` | NOT NULL, DEFAULT '' |
| `active_skin` | `TEXT` | NOT NULL, DEFAULT 'arcade' |
| `unlocked_skins_json` | `TEXT` | NOT NULL, DEFAULT '["arcade"]' |
| `active_backdrop` | `TEXT` | NOT NULL, DEFAULT 'indigo_studio' |
| `unlocked_backdrops_json` | `TEXT` | NOT NULL, DEFAULT '["indigo_studio"]' |
| `upgrades_json` | `TEXT` | NOT NULL, DEFAULT '{"radar":0,"thruster":0,"shield":0,"arsenal":0}' |
| `tool_hammer` | `INTEGER` | NOT NULL, DEFAULT 2 |
| `tool_shuffle` | `INTEGER` | NOT NULL, DEFAULT 2 |
| `tool_hint` | `INTEGER` | NOT NULL, DEFAULT 3 |
| `streak_days` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `last_login_date` | `TEXT` | NOT NULL, DEFAULT '' |
| `streak_claimed_days_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `event_cleared_stages_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`
**Indexes:** `idx_cubeaway_profiles_score`

### `cubeaway_scores`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 10 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `mode` | `TEXT` | NOT NULL |
| `stage_key` | `TEXT` | NOT NULL |
| `score` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `moves_used` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `time_ms` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `stars` | `INTEGER` | NOT NULL, DEFAULT 3 |
| `play_date` | `TEXT` | NOT NULL |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`
**Indexes:** `idx_cubeaway_scores_mode_date`

### `cupping_bookings`
- **Domain:** Platform & Other Modules · **Rows:** 1 · **Columns:** 13 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `booking_code` | `TEXT` | NOT NULL |
| `session_type` | `TEXT` | NOT NULL |
| `session_date` | `TEXT` | NOT NULL |
| `time_slot` | `TEXT` | NOT NULL |
| `guest_count` | `INTEGER` | DEFAULT 1 |
| `full_name` | `TEXT` | NOT NULL |
| `phone` | `TEXT` | NOT NULL |
| `email` | `TEXT` | DEFAULT '' |
| `company_name` | `TEXT` | DEFAULT '' |
| `tasting_focus` | `TEXT` | DEFAULT '' |
| `status` | `TEXT` | DEFAULT 'confirmed' |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_cupping_bookings_1` (UNIQUE)

### `daily_checkins`
- **Domain:** Platform & Other Modules · **Rows:** 3 · **Columns:** 7 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `checkin_date` | `TEXT` | NOT NULL |
| `streak_day` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `points_awarded` | `INTEGER` | NOT NULL, DEFAULT 10 |
| `bonus_reward` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`
**Indexes:** `sqlite_autoindex_daily_checkins_1` (UNIQUE)

### `daily_quest_completions`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 6 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `quest_date` | `TEXT` | NOT NULL |
| `quest_key` | `TEXT` | NOT NULL |
| `points_awarded` | `INTEGER` | NOT NULL, DEFAULT 10 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `idx_daily_quest_user_date`, `sqlite_autoindex_daily_quest_completions_1` (UNIQUE)

### `delivery_pods`
- **Domain:** Platform & Other Modules · **Rows:** 2 · **Columns:** 18 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `delivery_code` | `TEXT` | NOT NULL |
| `order_number` | `TEXT` | DEFAULT '' |
| `recipient_company` | `TEXT` | NOT NULL |
| `recipient_address` | `TEXT` | NOT NULL |
| `recipient_phone` | `TEXT` | DEFAULT '' |
| `route_zone` | `TEXT` | DEFAULT 'Nội thành TP.HCM' |
| `driver_name` | `TEXT` | DEFAULT 'Nguyễn Văn Hùng' |
| `scheduled_date` | `TEXT` | NOT NULL |
| `items_json` | `TEXT` | DEFAULT '[]' |
| `total_cartons` | `INTEGER` | DEFAULT 1 |
| `status` | `TEXT` | DEFAULT 'scheduled' |
| `signer_name` | `TEXT` | DEFAULT '' |
| `received_cartons` | `INTEGER` | DEFAULT 0 |
| `pod_notes` | `TEXT` | DEFAULT '' |
| `signature_data_url` | `TEXT` | DEFAULT '' |
| `signed_at` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_delivery_pods_1` (UNIQUE)

### `digital_gift_cards`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 14 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `card_code` | `TEXT` | NOT NULL |
| `initial_balance_vnd` | `INTEGER` | NOT NULL |
| `remaining_balance_vnd` | `INTEGER` | NOT NULL |
| `sender_name` | `TEXT` | NOT NULL, DEFAULT '' |
| `recipient_name` | `TEXT` | NOT NULL, DEFAULT '' |
| `recipient_contact` | `TEXT` | NOT NULL, DEFAULT '' |
| `message` | `TEXT` | NOT NULL, DEFAULT '' |
| `theme` | `TEXT` | NOT NULL, DEFAULT 'emerald_gold' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'active' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
| `voice_note_data` | `TEXT` | NOT NULL, DEFAULT '' |
| `voice_duration_sec` | `INTEGER` | NOT NULL, DEFAULT 0 |
**Indexes:** `sqlite_autoindex_digital_gift_cards_1` (UNIQUE)

### `equipment_inquiries`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 9 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `listing_id` | `INTEGER` | NOT NULL |
| `listing_code` | `TEXT` | NOT NULL |
| `buyer_name` | `TEXT` | NOT NULL |
| `buyer_phone` | `TEXT` | NOT NULL |
| `buyer_email` | `TEXT` | NOT NULL, DEFAULT '' |
| `request_type` | `TEXT` | NOT NULL, DEFAULT 'hold_deposit' |
| `note` | `TEXT` | NOT NULL, DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |

### `equipment_listings`
- **Domain:** Platform & Other Modules · **Rows:** 5 · **Columns:** 19 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `listing_code` | `TEXT` | NOT NULL |
| `user_id` | `INTEGER` | - |
| `title` | `TEXT` | NOT NULL |
| `category` | `TEXT` | NOT NULL, DEFAULT 'espresso_machine' |
| `brand` | `TEXT` | NOT NULL, DEFAULT '' |
| `model_year` | `INTEGER` | NOT NULL, DEFAULT 2023 |
| `city` | `TEXT` | NOT NULL, DEFAULT 'TP. Hồ Chí Minh' |
| `condition_grade` | `TEXT` | NOT NULL, DEFAULT 'A' |
| `shots_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `original_price_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `asking_price_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `roar_inspected` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `inspection_notes` | `TEXT` | NOT NULL, DEFAULT '' |
| `seller_name` | `TEXT` | NOT NULL, DEFAULT '' |
| `seller_contact` | `TEXT` | NOT NULL, DEFAULT '' |
| `recommended_bean_slug` | `TEXT` | NOT NULL, DEFAULT '' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'available' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_equipment_listings_1` (UNIQUE)

### `erp_diff_audit`
- **Domain:** ERP Finance, HR & Supply Chain · **Rows:** 0 · **Columns:** 8 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `module_name` | `TEXT` | NOT NULL |
| `record_code` | `TEXT` | NOT NULL |
| `field_name` | `TEXT` | NOT NULL |
| `old_value` | `TEXT` | NOT NULL, DEFAULT '' |
| `new_value` | `TEXT` | NOT NULL, DEFAULT '' |
| `actor_name` | `TEXT` | NOT NULL, DEFAULT 'ERP User' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `idx_erp_diff_audit_created`

### `erp_period_locks`
- **Domain:** ERP Finance, HR & Supply Chain · **Rows:** 0 · **Columns:** 6 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `period_ym` | `TEXT` | NOT NULL |
| `locked` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `locked_by` | `TEXT` | NOT NULL, DEFAULT 'Admin' |
| `note` | `TEXT` | NOT NULL, DEFAULT '' |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_erp_period_locks_1` (UNIQUE)

### `erp_roast_batches`
- **Domain:** ERP Finance, HR & Supply Chain · **Rows:** 0 · **Columns:** 15 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `batch_code` | `TEXT` | NOT NULL |
| `roast_date` | `TEXT` | NOT NULL |
| `roast_profile` | `TEXT` | NOT NULL |
| `agtron_score` | `INTEGER` | NOT NULL, DEFAULT 58 |
| `green_weight_kg` | `REAL` | NOT NULL |
| `roasted_weight_kg` | `REAL` | NOT NULL |
| `shrinkage_pct` | `REAL` | NOT NULL |
| `green_cost_vnd` | `INTEGER` | NOT NULL |
| `overhead_vnd` | `INTEGER` | NOT NULL |
| `unit_cogs_per_kg` | `INTEGER` | NOT NULL |
| `blend_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `notes` | `TEXT` | NOT NULL, DEFAULT '' |
| `created_by` | `TEXT` | NOT NULL, DEFAULT 'Roaster' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_erp_roast_batches_1` (UNIQUE)

### `esg_impact_certificates`
- **Domain:** Platform & Other Modules · **Rows:** 2 · **Columns:** 12 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `cert_code` | `TEXT` | NOT NULL |
| `company_name` | `TEXT` | NOT NULL |
| `period_label` | `TEXT` | NOT NULL |
| `coffee_kg` | `REAL` | NOT NULL |
| `direct_trade_pct` | `REAL` | DEFAULT 88 |
| `farmer_premium_vnd` | `INTEGER` | DEFAULT 0 |
| `co2_saved_kg` | `REAL` | DEFAULT 0 |
| `trees_supported` | `INTEGER` | DEFAULT 0 |
| `origin_mix` | `TEXT` | DEFAULT 'Cầu Đất Arabica & Đắk Lắk Fine Robusta' |
| `issued_by` | `TEXT` | DEFAULT 'ROAR Coffee Sustainability Office' |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_esg_impact_certificates_1` (UNIQUE)

### `esign_proposals`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 20 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `code` | `TEXT` | NOT NULL |
| `title` | `TEXT` | NOT NULL |
| `client_company` | `TEXT` | DEFAULT '' |
| `client_name` | `TEXT` | DEFAULT '' |
| `client_email` | `TEXT` | DEFAULT '' |
| `client_phone` | `TEXT` | DEFAULT '' |
| `client_tax_id` | `TEXT` | DEFAULT '' |
| `valid_until` | `TEXT` | DEFAULT '' |
| `items_json` | `TEXT` | DEFAULT '[]' |
| `subtotal_vnd` | `INTEGER` | DEFAULT 0 |
| `discount_vnd` | `INTEGER` | DEFAULT 0 |
| `total_vnd` | `INTEGER` | DEFAULT 0 |
| `notes` | `TEXT` | DEFAULT '' |
| `status` | `TEXT` | DEFAULT 'pending' |
| `signer_name` | `TEXT` | DEFAULT '' |
| `signer_title` | `TEXT` | DEFAULT '' |
| `signature_data_url` | `TEXT` | DEFAULT '' |
| `signed_at` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_esign_proposals_1` (UNIQUE)

### `farm_experience_rsvps`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 11 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | - |
| `experience_code` | `TEXT` | NOT NULL |
| `full_name` | `TEXT` | NOT NULL |
| `phone` | `TEXT` | NOT NULL |
| `email` | `TEXT` | NOT NULL, DEFAULT '' |
| `guests_count` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `card_number` | `TEXT` | NOT NULL, DEFAULT '' |
| `note` | `TEXT` | NOT NULL, DEFAULT '' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'confirmed' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`
**Indexes:** `idx_farm_rsvp_exp`

### `farm_seasonal_dispatches`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 10 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `plot_code` | `TEXT` | NOT NULL, DEFAULT 'cau-dat-arabica' |
| `season_label` | `TEXT` | NOT NULL, DEFAULT 'Vụ mùa mới' |
| `title_vi` | `TEXT` | NOT NULL |
| `title_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `summary_vi` | `TEXT` | NOT NULL |
| `summary_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `moisture_note` | `TEXT` | NOT NULL, DEFAULT 'Độ ẩm 11.4%' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `published` | `INTEGER` | NOT NULL, DEFAULT 1 |

### `farm_tree_adoptions`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 10 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | - |
| `member_name` | `TEXT` | NOT NULL |
| `tree_code` | `TEXT` | NOT NULL |
| `plot_code` | `TEXT` | NOT NULL |
| `tree_nickname` | `TEXT` | NOT NULL |
| `dedication_note` | `TEXT` | NOT NULL, DEFAULT '' |
| `water_count` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `last_watered_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`
**Indexes:** `idx_farm_trees_plot`, `sqlite_autoindex_farm_tree_adoptions_1` (UNIQUE)

### `fefo_warehouse_lots`
- **Domain:** Platform & Other Modules · **Rows:** 4 · **Columns:** 11 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `lot_code` | `TEXT` | NOT NULL |
| `sku` | `TEXT` | NOT NULL |
| `product_name` | `TEXT` | NOT NULL |
| `roast_date` | `TEXT` | NOT NULL |
| `initial_kg` | `REAL` | DEFAULT 50 |
| `remaining_kg` | `REAL` | DEFAULT 50 |
| `warehouse_zone` | `TEXT` | DEFAULT 'Kho Rang Chính · Đà Lạt' |
| `promo_pushed` | `INTEGER` | DEFAULT 0 |
| `notes` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_fefo_warehouse_lots_1` (UNIQUE)

### `franchise_applications`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 13 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `application_code` | `TEXT` | NOT NULL |
| `package_tier` | `TEXT` | NOT NULL, DEFAULT 'kiosk' |
| `full_name` | `TEXT` | NOT NULL |
| `phone` | `TEXT` | NOT NULL |
| `email` | `TEXT` | NOT NULL, DEFAULT '' |
| `city` | `TEXT` | NOT NULL, DEFAULT '' |
| `expected_budget_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `est_daily_cups` | `INTEGER` | NOT NULL, DEFAULT 150 |
| `est_payback_months` | `REAL` | NOT NULL, DEFAULT 6 |
| `notes` | `TEXT` | NOT NULL, DEFAULT '' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'new' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
**Indexes:** `sqlite_autoindex_franchise_applications_1` (UNIQUE)

### `game_configs`
- **Domain:** Platform & Other Modules · **Rows:** 133 · **Columns:** 10 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `game_key` | `TEXT` | PK |
| `title_vi` | `TEXT` | NOT NULL |
| `title_en` | `TEXT` | NOT NULL |
| `subtitle_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `subtitle_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `daily_free_plays` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `extra_play_cost_points` | `INTEGER` | NOT NULL, DEFAULT 30 |
| `min_score_to_win` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `active` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_game_configs_1` (UNIQUE)

### `game_news_posts`
- **Domain:** Platform & Other Modules · **Rows:** 3 · **Columns:** 10 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `title_vi` | `TEXT` | NOT NULL |
| `title_en` | `TEXT` | NOT NULL |
| `summary_vi` | `TEXT` | NOT NULL |
| `summary_en` | `TEXT` | NOT NULL |
| `body_vi` | `TEXT` | NOT NULL |
| `body_en` | `TEXT` | NOT NULL |
| `tag` | `TEXT` | NOT NULL, DEFAULT 'event' |
| `pinned` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `published_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |

### `game_plays`
- **Domain:** Platform & Other Modules · **Rows:** 4 · **Columns:** 9 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `game_key` | `TEXT` | NOT NULL |
| `play_date` | `TEXT` | NOT NULL |
| `used_points` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `score` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `reward_id` | `INTEGER` | - |
| `claim_id` | `INTEGER` | - |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`
**Indexes:** `idx_game_plays_user_date`

### `game_reward_claims`
- **Domain:** Platform & Other Modules · **Rows:** 3 · **Columns:** 22 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `game_key` | `TEXT` | NOT NULL |
| `reward_id` | `INTEGER` | - |
| `claim_code` | `TEXT` | NOT NULL |
| `reward_type` | `TEXT` | NOT NULL |
| `reward_label_vi` | `TEXT` | NOT NULL |
| `reward_label_en` | `TEXT` | NOT NULL |
| `reward_value` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `promo_code` | `TEXT` | NOT NULL, DEFAULT '' |
| `gift_product_id` | `INTEGER` | - |
| `gift_product_slug` | `TEXT` | NOT NULL, DEFAULT '' |
| `gift_product_name_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `gift_product_name_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `gift_product_variant` | `TEXT` | NOT NULL, DEFAULT '' |
| `gift_image_key` | `TEXT` | NOT NULL, DEFAULT '' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'active' |
| `redeemed_order_id` | `INTEGER` | - |
| `redeemed_at` | `TEXT` | - |
| `expires_at` | `TEXT` | NOT NULL |
| `admin_note` | `TEXT` | NOT NULL, DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `redeemed_order_id` → `orders.id`, `user_id` → `users.id`
**Indexes:** `idx_game_claims_user`, `sqlite_autoindex_game_reward_claims_1` (UNIQUE)

### `game_rewards`
- **Domain:** Platform & Other Modules · **Rows:** 665 · **Columns:** 25 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `game_key` | `TEXT` | NOT NULL |
| `slot_order` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `label_vi` | `TEXT` | NOT NULL |
| `label_en` | `TEXT` | NOT NULL |
| `description_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `description_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `reward_type` | `TEXT` | NOT NULL |
| `reward_value` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `min_order_value` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `max_discount` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `gift_product_id` | `INTEGER` | - |
| `gift_product_slug` | `TEXT` | NOT NULL, DEFAULT '' |
| `gift_product_name_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `gift_product_name_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `gift_product_variant` | `TEXT` | NOT NULL, DEFAULT '' |
| `gift_image_key` | `TEXT` | NOT NULL, DEFAULT 'product_robusta_house' |
| `weight` | `INTEGER` | NOT NULL, DEFAULT 10 |
| `stock_total` | `INTEGER` | NOT NULL, DEFAULT -1 |
| `stock_remaining` | `INTEGER` | NOT NULL, DEFAULT -1 |
| `color_hex` | `TEXT` | NOT NULL, DEFAULT '#00552B' |
| `badge_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `badge_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `active` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `idx_game_rewards_key`

### `game_share_bonuses`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 6 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `bonus_date` | `TEXT` | NOT NULL |
| `game_key` | `TEXT` | DEFAULT '' |
| `channel` | `TEXT` | DEFAULT 'copy' |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `idx_share_bonus_user_date`

### `gift_analytics_events`
- **Domain:** Platform & Other Modules · **Rows:** 9 · **Columns:** 12 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `gift_id` | `TEXT` | - |
| `event_name` | `TEXT` | NOT NULL |
| `occasion_code` | `TEXT` | DEFAULT '' |
| `template_code` | `TEXT` | DEFAULT '' |
| `personality_id` | `TEXT` | DEFAULT '' |
| `channel` | `TEXT` | DEFAULT '' |
| `device_type` | `TEXT` | DEFAULT '' |
| `user_id` | `INTEGER` | - |
| `session_hash` | `TEXT` | DEFAULT '' |
| `meta_json` | `TEXT` | DEFAULT '{}' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `idx_gift_analytics_gift`, `idx_gift_analytics_event`

### `gift_audit_logs`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 8 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `actor_user_id` | `INTEGER` | - |
| `actor_email` | `TEXT` | DEFAULT '' |
| `module_code` | `TEXT` | NOT NULL |
| `action` | `TEXT` | NOT NULL |
| `target_id` | `TEXT` | DEFAULT '' |
| `details_json` | `TEXT` | DEFAULT '{}' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |

### `gift_auto_dispatches`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 10 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `schedule_key` | `TEXT` | NOT NULL |
| `event_type` | `TEXT` | NOT NULL, DEFAULT 'holiday' |
| `user_id` | `INTEGER` | - |
| `recipient_name` | `TEXT` | NOT NULL |
| `recipient_email` | `TEXT` | DEFAULT '' |
| `gift_id` | `TEXT` | NOT NULL |
| `trigger_year` | `INTEGER` | NOT NULL |
| `title_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`
**Indexes:** `sqlite_autoindex_gift_auto_dispatches_1` (UNIQUE)

### `gift_auto_schedules`
- **Domain:** Platform & Other Modules · **Rows:** 11 · **Columns:** 18 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `schedule_key` | `TEXT` | NOT NULL |
| `event_type` | `TEXT` | NOT NULL, DEFAULT 'holiday' |
| `title_vi` | `TEXT` | NOT NULL |
| `title_en` | `TEXT` | NOT NULL |
| `month` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `day` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `occasion_code` | `TEXT` | NOT NULL, DEFAULT 'just_because' |
| `template_code` | `TEXT` | NOT NULL, DEFAULT 'black_gold' |
| `seal_code` | `TEXT` | NOT NULL, DEFAULT 'roar_logo' |
| `voucher_code` | `TEXT` | DEFAULT '' |
| `message_vi` | `TEXT` | NOT NULL |
| `message_en` | `TEXT` | NOT NULL |
| `enabled` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `last_run_year` | `INTEGER` | - |
| `total_sent` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_gift_auto_schedules_1` (UNIQUE)

### `gift_budget_gifts`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 17 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `budget_code` | `TEXT` | NOT NULL |
| `gift_id` | `TEXT` | NOT NULL, DEFAULT '' |
| `sender_user_id` | `INTEGER` | - |
| `sender_name` | `TEXT` | NOT NULL |
| `recipient_name` | `TEXT` | NOT NULL |
| `budget_vnd` | `INTEGER` | NOT NULL, DEFAULT 500000 |
| `note` | `TEXT` | DEFAULT '' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'pending_choice' |
| `selected_items_json` | `TEXT` | DEFAULT '[]' |
| `recipient_phone` | `TEXT` | DEFAULT '' |
| `recipient_address` | `TEXT` | DEFAULT '' |
| `grind_preference` | `TEXT` | DEFAULT 'phin' |
| `tracking_code` | `TEXT` | DEFAULT '' |
| `selected_at` | `TEXT` | - |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `sender_user_id` → `users.id`
**Indexes:** `sqlite_autoindex_gift_budget_gifts_1` (UNIQUE)

### `gift_calendar_events`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 13 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `recipient_name` | `TEXT` | NOT NULL |
| `occasion_code` | `TEXT` | NOT NULL, DEFAULT 'birthday' |
| `event_title` | `TEXT` | NOT NULL |
| `event_date` | `TEXT` | NOT NULL |
| `remind_days_before` | `INTEGER` | NOT NULL, DEFAULT 7 |
| `channel` | `TEXT` | NOT NULL, DEFAULT 'in_app' |
| `reminders_enabled` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `notes` | `TEXT` | DEFAULT '' |
| `linked_gift_id` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`
**Indexes:** `idx_gift_calendar_user`

### `gift_campaigns`
- **Domain:** Platform & Other Modules · **Rows:** 4 · **Columns:** 18 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `campaign_code` | `TEXT` | NOT NULL |
| `name_vi` | `TEXT` | NOT NULL |
| `name_en` | `TEXT` | NOT NULL |
| `subtitle_vi` | `TEXT` | DEFAULT '' |
| `subtitle_en` | `TEXT` | DEFAULT '' |
| `template_code` | `TEXT` | DEFAULT 'black_gold' |
| `seal_code` | `TEXT` | DEFAULT 'roar_logo' |
| `personality_id` | `TEXT` | DEFAULT '' |
| `voucher_code` | `TEXT` | DEFAULT '' |
| `allow_no_voucher` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `starts_at` | `TEXT` | - |
| `ends_at` | `TEXT` | - |
| `budget_limit` | `INTEGER` | DEFAULT 0 |
| `usage_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `is_active` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_gift_campaigns_1` (UNIQUE)

### `gift_cards_v2`
- **Domain:** Platform & Other Modules · **Rows:** 3 · **Columns:** 48 · **Indexes:** 4

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `gift_id` | `TEXT` | NOT NULL |
| `sender_user_id` | `INTEGER` | - |
| `sender_name` | `TEXT` | NOT NULL |
| `sender_identity_mode` | `TEXT` | NOT NULL, DEFAULT 'visible' |
| `recipient_name` | `TEXT` | NOT NULL |
| `occasion_code` | `TEXT` | NOT NULL, DEFAULT 'just_because' |
| `custom_occasion` | `TEXT` | DEFAULT '' |
| `template_code` | `TEXT` | NOT NULL, DEFAULT 'black_gold' |
| `personality_id` | `TEXT` | - |
| `seal_code` | `TEXT` | NOT NULL, DEFAULT 'roar_logo' |
| `seal_finish` | `TEXT` | NOT NULL, DEFAULT 'gold' |
| `seal_monogram` | `TEXT` | DEFAULT '' |
| `seal_effect_3d` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `card_title` | `TEXT` | NOT NULL, DEFAULT '' |
| `message` | `TEXT` | NOT NULL |
| `signature` | `TEXT` | NOT NULL, DEFAULT '' |
| `secret_message` | `TEXT` | DEFAULT '' |
| `language` | `TEXT` | NOT NULL, DEFAULT 'vi' |
| `send_date` | `TEXT` | - |
| `open_at` | `TEXT` | - |
| `timezone` | `TEXT` | DEFAULT 'Asia/Ho_Chi_Minh' |
| `pin_hash` | `TEXT` | - |
| `attachment_image_url` | `TEXT` | DEFAULT '' |
| `attachment_audio_url` | `TEXT` | DEFAULT '' |
| `attachment_video_url` | `TEXT` | DEFAULT '' |
| `audio_mood` | `TEXT` | NOT NULL, DEFAULT 'chime_warm' |
| `gift_mode` | `TEXT` | NOT NULL, DEFAULT 'card_only' |
| `voucher_code` | `TEXT` | DEFAULT '' |
| `product_slugs_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `budget_vnd` | `INTEGER` | - |
| `parent_gift_id` | `TEXT` | - |
| `campaign_id` | `TEXT` | - |
| `status` | `TEXT` | NOT NULL, DEFAULT 'active' |
| `opened_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `seal_broken_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `scratch_completed_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `first_opened_at` | `TEXT` | - |
| `claimed_at` | `TEXT` | - |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `sender_hint` | `TEXT` | DEFAULT '' |
| `pin_hint` | `TEXT` | DEFAULT '' |
| `expires_at` | `TEXT` | DEFAULT '' |
| `max_views` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `referral_code` | `TEXT` | DEFAULT '' |
| `secret_revealed_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `sender_revealed_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
**Foreign Keys:** `sender_user_id` → `users.id`
**Indexes:** `idx_gift_cards_v2_parent`, `idx_gift_cards_v2_sender`, `idx_gift_cards_v2_gift_id`, `sqlite_autoindex_gift_cards_v2_1` (UNIQUE)

### `gift_coffee_claims`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 19 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `claim_code` | `TEXT` | NOT NULL |
| `gift_id` | `TEXT` | NOT NULL, DEFAULT '' |
| `sender_user_id` | `INTEGER` | - |
| `sender_name` | `TEXT` | NOT NULL |
| `recipient_name` | `TEXT` | NOT NULL |
| `product_slug` | `TEXT` | NOT NULL |
| `product_name` | `TEXT` | NOT NULL |
| `variant_label` | `TEXT` | DEFAULT '' |
| `price_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `note` | `TEXT` | DEFAULT '' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'pending_address' |
| `recipient_phone` | `TEXT` | DEFAULT '' |
| `recipient_address` | `TEXT` | DEFAULT '' |
| `grind_preference` | `TEXT` | DEFAULT 'phin' |
| `tracking_code` | `TEXT` | DEFAULT '' |
| `submitted_at` | `TEXT` | - |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `sender_user_id` → `users.id`
**Indexes:** `idx_gift_coffee_claims_code`, `sqlite_autoindex_gift_coffee_claims_1` (UNIQUE)

### `gift_corporate_orders`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 20 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `order_code` | `TEXT` | NOT NULL |
| `company_name` | `TEXT` | NOT NULL |
| `tax_code` | `TEXT` | DEFAULT '' |
| `contact_name` | `TEXT` | NOT NULL |
| `contact_email` | `TEXT` | DEFAULT '' |
| `contact_phone` | `TEXT` | DEFAULT '' |
| `box_tier` | `TEXT` | NOT NULL, DEFAULT 'signature_box' |
| `quantity` | `INTEGER` | NOT NULL, DEFAULT 20 |
| `unit_price_vnd` | `INTEGER` | NOT NULL, DEFAULT 590000 |
| `discount_pct` | `INTEGER` | NOT NULL, DEFAULT 5 |
| `subtotal_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `vat_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `total_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `delivery_mode` | `TEXT` | NOT NULL, DEFAULT 'single_office' |
| `seal_monogram` | `TEXT` | DEFAULT '' |
| `notes` | `TEXT` | DEFAULT '' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'pending_review' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_gift_corporate_orders_1` (UNIQUE)

### `gift_digital_card_txns`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 7 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `card_code` | `TEXT` | NOT NULL |
| `txn_type` | `TEXT` | NOT NULL, DEFAULT 'issue' |
| `amount_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `order_code` | `TEXT` | DEFAULT '' |
| `note` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |

### `gift_digital_cards`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 15 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `card_code` | `TEXT` | NOT NULL |
| `buyer_user_id` | `INTEGER` | - |
| `buyer_name` | `TEXT` | NOT NULL, DEFAULT 'ROAR Member' |
| `recipient_name` | `TEXT` | NOT NULL |
| `recipient_email` | `TEXT` | DEFAULT '' |
| `skin` | `TEXT` | NOT NULL, DEFAULT 'emerald_gold' |
| `message` | `TEXT` | DEFAULT '' |
| `initial_balance_vnd` | `INTEGER` | NOT NULL, DEFAULT 200000 |
| `remaining_balance_vnd` | `INTEGER` | NOT NULL, DEFAULT 200000 |
| `status` | `TEXT` | NOT NULL, DEFAULT 'active' |
| `expires_at` | `TEXT` | - |
| `linked_gift_id` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `buyer_user_id` → `users.id`
**Indexes:** `idx_gift_digital_cards_code`, `sqlite_autoindex_gift_digital_cards_1` (UNIQUE)

### `gift_feature_flags`
- **Domain:** Platform & Other Modules · **Rows:** 10 · **Columns:** 6 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `flag_key` | `TEXT` | PK |
| `enabled` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `description_vi` | `TEXT` | DEFAULT '' |
| `description_en` | `TEXT` | DEFAULT '' |
| `updated_by` | `INTEGER` | - |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_gift_feature_flags_1` (UNIQUE)

### `gift_greeting_library`
- **Domain:** Platform & Other Modules · **Rows:** 12 · **Columns:** 14 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `occasion_code` | `TEXT` | NOT NULL, DEFAULT 'just_because' |
| `relationship` | `TEXT` | NOT NULL, DEFAULT 'any' |
| `style` | `TEXT` | NOT NULL, DEFAULT 'warm' |
| `personality_id` | `TEXT` | DEFAULT '' |
| `title_vi` | `TEXT` | NOT NULL |
| `title_en` | `TEXT` | NOT NULL |
| `message_vi` | `TEXT` | NOT NULL |
| `message_en` | `TEXT` | NOT NULL |
| `signature_vi` | `TEXT` | NOT NULL, DEFAULT 'Thân mến,' |
| `signature_en` | `TEXT` | NOT NULL, DEFAULT 'Warmly,' |
| `is_active` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |

### `gift_group_boards`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 14 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `board_code` | `TEXT` | NOT NULL |
| `title` | `TEXT` | NOT NULL |
| `recipient_name` | `TEXT` | NOT NULL |
| `occasion_code` | `TEXT` | NOT NULL, DEFAULT 'birthday' |
| `template_code` | `TEXT` | NOT NULL, DEFAULT 'black_gold' |
| `seal_code` | `TEXT` | NOT NULL, DEFAULT 'roar_logo' |
| `creator_user_id` | `INTEGER` | - |
| `creator_name` | `TEXT` | NOT NULL |
| `target_date` | `TEXT` | DEFAULT '' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'collecting' |
| `sealed_gift_id` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `creator_user_id` → `users.id`
**Indexes:** `idx_gift_group_boards_code`, `sqlite_autoindex_gift_group_boards_1` (UNIQUE)

### `gift_group_signatures`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 7 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `board_code` | `TEXT` | NOT NULL |
| `signer_name` | `TEXT` | NOT NULL |
| `signer_role` | `TEXT` | DEFAULT '' |
| `personality_id` | `TEXT` | DEFAULT 'P01' |
| `message` | `TEXT` | NOT NULL |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `idx_gift_group_sigs_board`

### `gift_occasions`
- **Domain:** Platform & Other Modules · **Rows:** 23 · **Columns:** 11 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `code` | `TEXT` | NOT NULL |
| `name_vi` | `TEXT` | NOT NULL |
| `name_en` | `TEXT` | NOT NULL |
| `occasion_group` | `TEXT` | NOT NULL, DEFAULT 'celebration' |
| `default_template_code` | `TEXT` | NOT NULL, DEFAULT 'black_gold' |
| `default_seal_code` | `TEXT` | NOT NULL, DEFAULT 'roar_logo' |
| `sort_order` | `INTEGER` | NOT NULL, DEFAULT 10 |
| `is_active` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_gift_occasions_1` (UNIQUE)

### `gift_quiz_results`
- **Domain:** Platform & Other Modules · **Rows:** 1 · **Columns:** 6 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | - |
| `primary_personality_id` | `TEXT` | NOT NULL |
| `secondary_personality_id` | `TEXT` | DEFAULT '' |
| `session_hash` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `idx_gift_quiz_primary`

### `gift_referrals`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 8 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `referrer_user_id` | `INTEGER` | NOT NULL |
| `referrer_code` | `TEXT` | NOT NULL |
| `referred_gift_id` | `TEXT` | NOT NULL |
| `referred_user_id` | `INTEGER` | - |
| `reward_points` | `INTEGER` | NOT NULL, DEFAULT 20 |
| `status` | `TEXT` | NOT NULL, DEFAULT 'credited' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `referrer_user_id` → `users.id`
**Indexes:** `idx_gift_referrals_referrer`, `sqlite_autoindex_gift_referrals_1` (UNIQUE)

### `gift_reports`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 7 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `gift_id` | `TEXT` | NOT NULL |
| `reason` | `TEXT` | NOT NULL |
| `details` | `TEXT` | DEFAULT '' |
| `reporter_ip` | `TEXT` | DEFAULT '' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'open' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |

### `gift_subscription_gifts`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 21 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `sub_code` | `TEXT` | NOT NULL |
| `gift_id` | `TEXT` | NOT NULL, DEFAULT '' |
| `sender_user_id` | `INTEGER` | - |
| `sender_name` | `TEXT` | NOT NULL |
| `recipient_name` | `TEXT` | NOT NULL |
| `duration_months` | `INTEGER` | NOT NULL, DEFAULT 3 |
| `bag_size_g` | `INTEGER` | NOT NULL, DEFAULT 250 |
| `roast_style` | `TEXT` | NOT NULL, DEFAULT 'balanced_blend' |
| `grind_preference` | `TEXT` | NOT NULL, DEFAULT 'phin' |
| `delivery_day` | `INTEGER` | NOT NULL, DEFAULT 10 |
| `total_price_vnd` | `INTEGER` | NOT NULL, DEFAULT 750000 |
| `note` | `TEXT` | DEFAULT '' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'pending_activation' |
| `cycles_delivered` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `recipient_phone` | `TEXT` | DEFAULT '' |
| `recipient_address` | `TEXT` | DEFAULT '' |
| `activated_at` | `TEXT` | - |
| `next_delivery_date` | `TEXT` | - |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `sender_user_id` → `users.id`
**Indexes:** `sqlite_autoindex_gift_subscription_gifts_1` (UNIQUE)

### `gift_templates`
- **Domain:** Platform & Other Modules · **Rows:** 20 · **Columns:** 24 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `code` | `TEXT` | NOT NULL |
| `name_vi` | `TEXT` | NOT NULL |
| `name_en` | `TEXT` | NOT NULL |
| `category` | `TEXT` | NOT NULL, DEFAULT 'classic' |
| `personality_id` | `TEXT` | - |
| `legacy_theme` | `TEXT` | NOT NULL, DEFAULT 'gold' |
| `bg_css` | `TEXT` | NOT NULL |
| `envelope_bg_css` | `TEXT` | NOT NULL |
| `text_color` | `TEXT` | NOT NULL, DEFAULT '#F8F5EF' |
| `subtext_color` | `TEXT` | NOT NULL, DEFAULT 'rgba(248,245,239,0.75)' |
| `accent_color` | `TEXT` | NOT NULL, DEFAULT '#C6A667' |
| `border_color` | `TEXT` | NOT NULL, DEFAULT 'rgba(198,166,103,0.5)' |
| `font_class` | `TEXT` | NOT NULL, DEFAULT 'font-serif' |
| `default_seal_code` | `TEXT` | NOT NULL, DEFAULT 'roar_logo' |
| `default_seal_finish` | `TEXT` | NOT NULL, DEFAULT 'gold' |
| `motion_style` | `TEXT` | NOT NULL, DEFAULT 'gold_dust' |
| `audio_mood` | `TEXT` | NOT NULL, DEFAULT 'chime_warm' |
| `preview_image_key` | `TEXT` | DEFAULT '' |
| `is_special` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `is_active` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `sort_order` | `INTEGER` | NOT NULL, DEFAULT 10 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_gift_templates_1` (UNIQUE)

### `gift_unboxings`
- **Domain:** Platform & Other Modules · **Rows:** 2 · **Columns:** 16 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `gift_token` | `TEXT` | NOT NULL |
| `sender_user_id` | `INTEGER` | - |
| `sender_name` | `TEXT` | NOT NULL |
| `recipient_name` | `TEXT` | NOT NULL |
| `message` | `TEXT` | NOT NULL |
| `card_theme` | `TEXT` | NOT NULL, DEFAULT 'gold' |
| `voucher_code` | `TEXT` | DEFAULT 'ROARCOMBO12' |
| `gift_summary_vi` | `TEXT` | DEFAULT '' |
| `gift_summary_en` | `TEXT` | DEFAULT '' |
| `product_slugs_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `audio_mood` | `TEXT` | NOT NULL, DEFAULT 'cafe' |
| `opened_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `first_opened_at` | `TEXT` | - |
| `claimed_at` | `TEXT` | - |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `sender_user_id` → `users.id`
**Indexes:** `idx_gift_unboxings_token`, `sqlite_autoindex_gift_unboxings_1` (UNIQUE)

### `gift_voucher_dispatches`
- **Domain:** Platform & Other Modules · **Rows:** 2 · **Columns:** 21 · **Indexes:** 4

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `order_id` | `INTEGER` | NOT NULL |
| `order_number` | `TEXT` | NOT NULL |
| `product_id` | `INTEGER` | NOT NULL |
| `product_slug` | `TEXT` | NOT NULL |
| `voucher_code` | `TEXT` | NOT NULL |
| `purchase_mode` | `TEXT` | NOT NULL |
| `delivery_channel` | `TEXT` | NOT NULL |
| `sender_user_id` | `INTEGER` | - |
| `sender_name` | `TEXT` | NOT NULL |
| `sender_email` | `TEXT` | NOT NULL, DEFAULT '' |
| `sender_phone` | `TEXT` | NOT NULL, DEFAULT '' |
| `recipient_name` | `TEXT` | NOT NULL |
| `recipient_contact` | `TEXT` | NOT NULL |
| `gift_message` | `TEXT` | DEFAULT '' |
| `face_value_vnd` | `INTEGER` | NOT NULL |
| `status` | `TEXT` | NOT NULL, DEFAULT 'pending_payment' |
| `redeemed_order_id` | `INTEGER` | - |
| `redeemed_at` | `TEXT` | - |
| `expires_at` | `TEXT` | NOT NULL |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `redeemed_order_id` → `orders.id`, `sender_user_id` → `users.id`, `product_id` → `products.id`, `order_id` → `orders.id`
**Indexes:** `idx_gift_voucher_code`, `idx_gift_voucher_sender`, `idx_gift_voucher_order`, `sqlite_autoindex_gift_voucher_dispatches_1` (UNIQUE)

### `gift_wax_seals`
- **Domain:** Platform & Other Modules · **Rows:** 19 · **Columns:** 12 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `code` | `TEXT` | NOT NULL |
| `name_vi` | `TEXT` | NOT NULL |
| `name_en` | `TEXT` | NOT NULL |
| `category` | `TEXT` | NOT NULL, DEFAULT 'symbol' |
| `glyph` | `TEXT` | NOT NULL, DEFAULT 'ROAR' |
| `personality_id` | `TEXT` | - |
| `image_key` | `TEXT` | DEFAULT '' |
| `is_active` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `sort_order` | `INTEGER` | NOT NULL, DEFAULT 10 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_gift_wax_seals_1` (UNIQUE)

### `group_slash_helpers`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 7 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `session_id` | `INTEGER` | NOT NULL |
| `helper_user_id` | `INTEGER` | - |
| `helper_name` | `TEXT` | NOT NULL |
| `helper_key` | `TEXT` | NOT NULL |
| `slash_amount_vnd` | `INTEGER` | NOT NULL |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_group_slash_helpers_1` (UNIQUE)

### `group_slash_sessions`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 15 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `code` | `TEXT` | NOT NULL |
| `owner_user_id` | `INTEGER` | NOT NULL |
| `owner_name` | `TEXT` | NOT NULL |
| `product_slug` | `TEXT` | NOT NULL |
| `product_name_vi` | `TEXT` | NOT NULL |
| `product_name_en` | `TEXT` | NOT NULL |
| `base_price_vnd` | `INTEGER` | NOT NULL |
| `max_discount_vnd` | `INTEGER` | NOT NULL |
| `current_discount_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `min_order_vnd` | `INTEGER` | NOT NULL, DEFAULT 150000 |
| `status` | `TEXT` | NOT NULL, DEFAULT 'active' |
| `voucher_code` | `TEXT` | DEFAULT '' |
| `expires_at` | `TEXT` | NOT NULL |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_group_slash_sessions_1` (UNIQUE)

### `guild_members`
- **Domain:** Platform & Other Modules · **Rows:** 2 · **Columns:** 5 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `guild_id` | `INTEGER` | PK, NOT NULL |
| `user_id` | `INTEGER` | PK, NOT NULL |
| `role` | `TEXT` | NOT NULL, DEFAULT 'member' |
| `contribution_score` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `joined_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`, `guild_id` → `guilds.id`
**Indexes:** `sqlite_autoindex_guild_members_2` (UNIQUE), `sqlite_autoindex_guild_members_1` (UNIQUE)

### `guilds`
- **Domain:** Platform & Other Modules · **Rows:** 2 · **Columns:** 10 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `name` | `TEXT` | NOT NULL |
| `tag` | `TEXT` | NOT NULL |
| `description` | `TEXT` | NOT NULL, DEFAULT '' |
| `emblem_color` | `TEXT` | NOT NULL, DEFAULT '#00552B' |
| `emblem_icon` | `TEXT` | NOT NULL, DEFAULT '🦁' |
| `leader_id` | `INTEGER` | - |
| `total_score` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `member_count` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `leader_id` → `users.id`
**Indexes:** `sqlite_autoindex_guilds_2` (UNIQUE), `sqlite_autoindex_guilds_1` (UNIQUE)

### `inventory_logs`
- **Domain:** Catalog, Coffee & Inventory · **Rows:** 44 · **Columns:** 11 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `product_id` | `INTEGER` | NOT NULL |
| `sku` | `TEXT` | NOT NULL |
| `product_name` | `TEXT` | NOT NULL |
| `delta` | `INTEGER` | NOT NULL |
| `previous_qty` | `INTEGER` | NOT NULL |
| `new_qty` | `INTEGER` | NOT NULL |
| `reason` | `TEXT` | NOT NULL, DEFAULT 'restock' |
| `note` | `TEXT` | DEFAULT '' |
| `actor_email` | `TEXT` | NOT NULL, DEFAULT 'system' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `product_id` → `products.id`
**Indexes:** `idx_inventory_logs_product`

### `issued_member_cards`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 13 · **Indexes:** 3

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | - |
| `card_type` | `TEXT` | NOT NULL |
| `card_number` | `TEXT` | NOT NULL |
| `holder_name` | `TEXT` | NOT NULL |
| `phone` | `TEXT` | NOT NULL, DEFAULT '' |
| `email` | `TEXT` | NOT NULL, DEFAULT '' |
| `tier_name` | `TEXT` | NOT NULL, DEFAULT 'ROAR Member' |
| `neighborhood_area` | `TEXT` | NOT NULL, DEFAULT '' |
| `favorite_drink` | `TEXT` | NOT NULL, DEFAULT 'Phin Sữa Đá' |
| `welcome_voucher` | `TEXT` | NOT NULL, DEFAULT '' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'active' |
| `issued_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`
**Indexes:** `idx_issued_cards_phone`, `idx_issued_cards_user`, `sqlite_autoindex_issued_member_cards_1` (UNIQUE)

### `journal_article_comments`
- **Domain:** CMS, Content, SEO & CRM · **Rows:** 0 · **Columns:** 8 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `slug` | `TEXT` | NOT NULL |
| `user_id` | `INTEGER` | - |
| `author_name` | `TEXT` | NOT NULL |
| `author_badge` | `TEXT` | NOT NULL, DEFAULT 'ROAR Member' |
| `favorite_product` | `TEXT` | NOT NULL, DEFAULT '' |
| `body` | `TEXT` | NOT NULL |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `idx_journal_comments_slug`

### `journal_article_reactions`
- **Domain:** CMS, Content, SEO & CRM · **Rows:** 0 · **Columns:** 3 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `slug` | `TEXT` | PK, NOT NULL |
| `reaction` | `TEXT` | PK, NOT NULL |
| `count` | `INTEGER` | NOT NULL, DEFAULT 0 |
**Indexes:** `sqlite_autoindex_journal_article_reactions_1` (UNIQUE)

### `journal_articles`
- **Domain:** CMS, Content, SEO & CRM · **Rows:** 80 · **Columns:** 18 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `slug` | `TEXT` | NOT NULL |
| `category` | `TEXT` | NOT NULL |
| `tags_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `title_vi` | `TEXT` | NOT NULL |
| `title_en` | `TEXT` | NOT NULL |
| `excerpt_vi` | `TEXT` | NOT NULL |
| `excerpt_en` | `TEXT` | NOT NULL |
| `content_vi` | `TEXT` | NOT NULL |
| `content_en` | `TEXT` | NOT NULL |
| `author` | `TEXT` | NOT NULL |
| `read_minutes` | `INTEGER` | NOT NULL, DEFAULT 4 |
| `image_key` | `TEXT` | NOT NULL |
| `published` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `published_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `gallery_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `chart_type` | `TEXT` | NOT NULL, DEFAULT '' |
| `cms_edited` | `INTEGER` | NOT NULL, DEFAULT 0 |
**Indexes:** `sqlite_autoindex_journal_articles_1` (UNIQUE)

### `journal_quiz_claims`
- **Domain:** CMS, Content, SEO & CRM · **Rows:** 0 · **Columns:** 6 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `slug` | `TEXT` | NOT NULL |
| `score` | `INTEGER` | NOT NULL, DEFAULT 3 |
| `points_awarded` | `INTEGER` | NOT NULL, DEFAULT 15 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_journal_quiz_claims_1` (UNIQUE)

### `live_brew_along_sessions`
- **Domain:** Platform & Other Modules · **Rows:** 4 · **Columns:** 7 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | - |
| `display_name` | `TEXT` | NOT NULL |
| `brew_method` | `TEXT` | NOT NULL |
| `coffee_note` | `TEXT` | NOT NULL, DEFAULT '' |
| `cheers_count` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |

### `loyalty_settings`
- **Domain:** Loyalty, Wallet, Referral & Gamification · **Rows:** 1 · **Columns:** 7 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `points_per_10k_vnd` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `vnd_per_point` | `INTEGER` | NOT NULL, DEFAULT 100 |
| `expiration_days` | `INTEGER` | NOT NULL, DEFAULT 365 |
| `max_redeem_percent` | `INTEGER` | NOT NULL, DEFAULT 30 |
| `policy_status` | `TEXT` | NOT NULL, DEFAULT 'Proposed / Configurable Policy' |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |

### `market_export_quotes`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 15 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `product_vi` | `TEXT` | NOT NULL |
| `product_en` | `TEXT` | NOT NULL |
| `spec_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `spec_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `price` | `REAL` | - |
| `unit` | `TEXT` | NOT NULL, DEFAULT 'MT' |
| `currency` | `TEXT` | NOT NULL, DEFAULT 'USD' |
| `incoterm` | `TEXT` | NOT NULL, DEFAULT 'FOB Ho Chi Minh' |
| `quoted_at` | `TEXT` | NOT NULL |
| `source_name` | `TEXT` | NOT NULL, DEFAULT 'ROAR Coffee Export Desk' |
| `source_url` | `TEXT` | NOT NULL, DEFAULT 'https://vietthien.com/vi/xuat-khau' |
| `verified_by` | `TEXT` | DEFAULT '' |
| `active` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `created_at` | `TEXT` | DEFAULT CURRENT_TIMESTAMP |

### `market_price_history`
- **Domain:** Platform & Other Modules · **Rows:** 88 · **Columns:** 8 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `source_key` | `TEXT` | NOT NULL |
| `series_id` | `TEXT` | NOT NULL |
| `label_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `label_en` | `TEXT` | NOT NULL, DEFAULT '' |
| `unit` | `TEXT` | NOT NULL, DEFAULT '' |
| `point_date` | `TEXT` | NOT NULL |
| `value` | `REAL` | - |
**Indexes:** `sqlite_autoindex_market_price_history_1` (UNIQUE)

### `market_price_records`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 10 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `source_key` | `TEXT` | NOT NULL |
| `group_key` | `TEXT` | NOT NULL |
| `item_key` | `TEXT` | NOT NULL |
| `unit` | `TEXT` | NOT NULL, DEFAULT '' |
| `currency` | `TEXT` | NOT NULL, DEFAULT '' |
| `price` | `REAL` | - |
| `payload_json` | `TEXT` | NOT NULL, DEFAULT '{}' |
| `data_timestamp` | `TEXT` | - |
| `synced_at` | `TEXT` | - |
**Indexes:** `sqlite_autoindex_market_price_records_1` (UNIQUE)

### `market_source_states`
- **Domain:** Platform & Other Modules · **Rows:** 4 · **Columns:** 10 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `source_key` | `TEXT` | PK |
| `status` | `TEXT` | NOT NULL, DEFAULT 'unconnected' |
| `delay_minutes` | `INTEGER` | - |
| `data_timestamp` | `TEXT` | - |
| `synced_at` | `TEXT` | - |
| `source_name` | `TEXT` | NOT NULL, DEFAULT '' |
| `source_url` | `TEXT` | NOT NULL, DEFAULT '' |
| `last_valid_payload_json` | `TEXT` | - |
| `last_error` | `TEXT` | - |
| `updated_at` | `TEXT` | DEFAULT CURRENT_TIMESTAMP |
**Indexes:** `sqlite_autoindex_market_source_states_1` (UNIQUE)

### `mascot_blindbox_logs`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 6 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `open_date` | `TEXT` | NOT NULL |
| `source` | `TEXT` | NOT NULL, DEFAULT 'free_daily' |
| `card_id` | `TEXT` | NOT NULL |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `idx_blindbox_user_date`

### `mascot_card_gifts`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 7 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `token` | `TEXT` | PK |
| `sender_user_id` | `INTEGER` | NOT NULL |
| `sender_name` | `TEXT` | NOT NULL |
| `card_id` | `TEXT` | NOT NULL |
| `claimed_by_user_id` | `INTEGER` | - |
| `claimed_at` | `TEXT` | - |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_mascot_card_gifts_1` (UNIQUE)

### `mascot_card_inventory`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 4 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `user_id` | `INTEGER` | PK, NOT NULL |
| `card_id` | `TEXT` | PK, NOT NULL |
| `quantity` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `updated_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_mascot_card_inventory_1` (UNIQUE)

### `mascot_set_redemptions`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 4 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `voucher_code` | `TEXT` | NOT NULL |
| `created_at` | `TEXT` | DEFAULT datetime('now') |

### `media_assets`
- **Domain:** CMS, Content, SEO & CRM · **Rows:** 12 · **Columns:** 9 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `filename` | `TEXT` | NOT NULL |
| `url` | `TEXT` | NOT NULL |
| `title` | `TEXT` | NOT NULL, DEFAULT '' |
| `alt_text` | `TEXT` | NOT NULL, DEFAULT '' |
| `mime_type` | `TEXT` | NOT NULL, DEFAULT 'image/jpeg' |
| `size_bytes` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `source_type` | `TEXT` | NOT NULL, DEFAULT 'uploaded' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_media_assets_1` (UNIQUE)

### `member_card_checkins`
- **Domain:** Loyalty, Wallet, Referral & Gamification · **Rows:** 0 · **Columns:** 11 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `card_id` | `INTEGER` | - |
| `card_number` | `TEXT` | NOT NULL |
| `card_type` | `TEXT` | NOT NULL, DEFAULT 'roar_club' |
| `holder_name` | `TEXT` | NOT NULL, DEFAULT '' |
| `staff_user_id` | `INTEGER` | - |
| `location_name` | `TEXT` | NOT NULL, DEFAULT 'ROAR Flagship Roastery' |
| `redeemed_free_cup` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `points_awarded` | `INTEGER` | NOT NULL, DEFAULT 10 |
| `note` | `TEXT` | NOT NULL, DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `staff_user_id` → `users.id`, `card_id` → `issued_member_cards.id`
**Indexes:** `idx_card_checkins_num`

### `membership_tiers`
- **Domain:** Loyalty, Wallet, Referral & Gamification · **Rows:** 4 · **Columns:** 9 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `name` | `TEXT` | NOT NULL |
| `min_spend_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `point_multiplier` | `REAL` | NOT NULL, DEFAULT 1.0 |
| `qualification_months` | `INTEGER` | NOT NULL, DEFAULT 12 |
| `benefits_vi` | `TEXT` | NOT NULL |
| `benefits_en` | `TEXT` | NOT NULL |
| `early_access` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `birthday_reward_code` | `TEXT` | DEFAULT '' |
**Indexes:** `sqlite_autoindex_membership_tiers_1` (UNIQUE)

### `newsletter_subscribers`
- **Domain:** CMS, Content, SEO & CRM · **Rows:** 0 · **Columns:** 4 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `email` | `TEXT` | NOT NULL |
| `lang` | `TEXT` | NOT NULL, DEFAULT 'vi' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_newsletter_subscribers_1` (UNIQUE)

### `notification_campaigns`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 13 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `title_vi` | `TEXT` | NOT NULL |
| `title_en` | `TEXT` | NOT NULL |
| `message_vi` | `TEXT` | NOT NULL |
| `message_en` | `TEXT` | NOT NULL |
| `category` | `TEXT` | NOT NULL, DEFAULT 'promo' |
| `target_mode` | `TEXT` | NOT NULL, DEFAULT 'all' |
| `target_meta_json` | `TEXT` | NOT NULL, DEFAULT '{}' |
| `link_url` | `TEXT` | DEFAULT '/promotions' |
| `push_enabled` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `recipient_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `created_by_email` | `TEXT` | NOT NULL, DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |

### `nps_surveys`
- **Domain:** Platform & Other Modules · **Rows:** 2 · **Columns:** 8 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `order_number` | `TEXT` | DEFAULT '' |
| `customer_name` | `TEXT` | DEFAULT '' |
| `customer_email` | `TEXT` | DEFAULT '' |
| `score` | `INTEGER` | NOT NULL |
| `tags_json` | `TEXT` | DEFAULT '[]' |
| `comment` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | DEFAULT datetime('now') |

### `office_catering_inquiries`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 14 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `inquiry_code` | `TEXT` | NOT NULL |
| `service_mode` | `TEXT` | NOT NULL, DEFAULT 'office_pantry' |
| `company_name` | `TEXT` | NOT NULL |
| `contact_name` | `TEXT` | NOT NULL |
| `phone` | `TEXT` | NOT NULL |
| `email` | `TEXT` | NOT NULL, DEFAULT '' |
| `headcount` | `INTEGER` | NOT NULL, DEFAULT 50 |
| `estimated_monthly_kg` | `REAL` | NOT NULL, DEFAULT 15 |
| `estimated_total_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `event_date` | `TEXT` | NOT NULL, DEFAULT '' |
| `notes` | `TEXT` | NOT NULL, DEFAULT '' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'new' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
**Indexes:** `sqlite_autoindex_office_catering_inquiries_1` (UNIQUE)

### `ops_alert_logs`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 8 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `event_type` | `TEXT` | NOT NULL |
| `channel` | `TEXT` | NOT NULL |
| `title` | `TEXT` | NOT NULL |
| `message` | `TEXT` | NOT NULL |
| `status` | `TEXT` | NOT NULL, DEFAULT 'sent' |
| `detail` | `TEXT` | NOT NULL, DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `idx_ops_alert_created`

### `order_items`
- **Domain:** Commerce, Orders, Payments & B2B · **Rows:** 11 · **Columns:** 10 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `order_id` | `INTEGER` | NOT NULL |
| `product_id` | `INTEGER` | NOT NULL |
| `sku` | `TEXT` | NOT NULL |
| `product_name_vi` | `TEXT` | NOT NULL |
| `product_name_en` | `TEXT` | NOT NULL |
| `variant_label` | `TEXT` | NOT NULL |
| `quantity` | `INTEGER` | NOT NULL |
| `unit_price_vnd` | `INTEGER` | NOT NULL |
| `line_total_vnd` | `INTEGER` | NOT NULL |
**Foreign Keys:** `product_id` → `products.id`, `order_id` → `orders.id`

### `orders`
- **Domain:** Commerce, Orders, Payments & B2B · **Rows:** 7 · **Columns:** 28 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `order_number` | `TEXT` | NOT NULL |
| `user_id` | `INTEGER` | - |
| `customer_name` | `TEXT` | NOT NULL |
| `customer_email` | `TEXT` | NOT NULL |
| `customer_phone` | `TEXT` | NOT NULL |
| `shipping_address` | `TEXT` | NOT NULL |
| `currency` | `TEXT` | NOT NULL, DEFAULT 'VND' |
| `subtotal` | `INTEGER` | NOT NULL |
| `discount_amount` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `points_redeemed` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `points_discount` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `shipping_fee` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `total` | `INTEGER` | NOT NULL |
| `voucher_code` | `TEXT` | DEFAULT '' |
| `payment_method` | `TEXT` | NOT NULL |
| `payment_status` | `TEXT` | NOT NULL, DEFAULT 'awaiting_payment' |
| `order_status` | `TEXT` | NOT NULL, DEFAULT 'Pending' |
| `tracking_code` | `TEXT` | DEFAULT '' |
| `notes` | `TEXT` | DEFAULT '' |
| `points_awarded` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `require_invoice` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `invoice_company_name` | `TEXT` | DEFAULT '' |
| `invoice_tax_id` | `TEXT` | DEFAULT '' |
| `invoice_company_address` | `TEXT` | DEFAULT '' |
| `invoice_email` | `TEXT` | DEFAULT '' |
**Foreign Keys:** `user_id` → `users.id`
**Indexes:** `sqlite_autoindex_orders_1` (UNIQUE)

### `partner_cafes`
- **Domain:** Platform & Other Modules · **Rows:** 8 · **Columns:** 15 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `cafe_code` | `TEXT` | NOT NULL |
| `name` | `TEXT` | NOT NULL |
| `city` | `TEXT` | NOT NULL |
| `district` | `TEXT` | NOT NULL |
| `address` | `TEXT` | NOT NULL |
| `lat` | `REAL` | NOT NULL |
| `lng` | `REAL` | NOT NULL |
| `brew_methods` | `TEXT` | NOT NULL, DEFAULT 'Espresso,Phin' |
| `amenities` | `TEXT` | NOT NULL, DEFAULT 'Wi-Fi,Ổ cắm' |
| `signature_bean` | `TEXT` | NOT NULL, DEFAULT 'ROAR Signature Blend 70/30' |
| `open_hours` | `TEXT` | NOT NULL, DEFAULT '07:00 – 22:00' |
| `phone` | `TEXT` | NOT NULL, DEFAULT '0904 313 192' |
| `stamp_pin` | `TEXT` | NOT NULL, DEFAULT 'ROAR01' |
| `rating` | `REAL` | NOT NULL, DEFAULT 4.8 |
**Indexes:** `sqlite_autoindex_partner_cafes_1` (UNIQUE)

### `partner_media_kit`
- **Domain:** Platform & Other Modules · **Rows:** 4 · **Columns:** 11 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `asset_code` | `TEXT` | NOT NULL |
| `title` | `TEXT` | NOT NULL |
| `category` | `TEXT` | NOT NULL |
| `format_label` | `TEXT` | DEFAULT 'PDF · A4' |
| `summary` | `TEXT` | DEFAULT '' |
| `file_url` | `TEXT` | DEFAULT '' |
| `script_body` | `TEXT` | DEFAULT '' |
| `updated_label` | `TEXT` | DEFAULT '2026' |
| `downloads` | `INTEGER` | DEFAULT 0 |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_partner_media_kit_1` (UNIQUE)

### `personalities`
- **Domain:** Platform & Other Modules · **Rows:** 8 · **Columns:** 15 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `slug` | `TEXT` | NOT NULL |
| `animal_en` | `TEXT` | NOT NULL |
| `animal_vi` | `TEXT` | NOT NULL |
| `traits_vi` | `TEXT` | NOT NULL |
| `traits_en` | `TEXT` | NOT NULL |
| `story_vi` | `TEXT` | NOT NULL |
| `story_en` | `TEXT` | NOT NULL |
| `product_association_vi` | `TEXT` | NOT NULL |
| `product_association_en` | `TEXT` | NOT NULL |
| `associated_product_slug` | `TEXT` | DEFAULT '' |
| `is_future_collection` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `image_key` | `TEXT` | NOT NULL |
| `custom_image_url` | `TEXT` | DEFAULT '' |
| `sort_order` | `INTEGER` | NOT NULL, DEFAULT 0 |
**Indexes:** `sqlite_autoindex_personalities_1` (UNIQUE)

### `points_ledger`
- **Domain:** Loyalty, Wallet, Referral & Gamification · **Rows:** 16 · **Columns:** 10 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `order_id` | `INTEGER` | - |
| `entry_type` | `TEXT` | NOT NULL |
| `points` | `INTEGER` | NOT NULL |
| `description_vi` | `TEXT` | NOT NULL |
| `description_en` | `TEXT` | NOT NULL |
| `expires_at` | `TEXT` | - |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `source` | `TEXT` | NOT NULL, DEFAULT '' |
**Foreign Keys:** `order_id` → `orders.id`, `user_id` → `users.id`

### `product_reviews`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 15 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `product_id` | `INTEGER` | NOT NULL |
| `user_id` | `INTEGER` | - |
| `author_name` | `TEXT` | NOT NULL |
| `rating` | `INTEGER` | NOT NULL |
| `comment` | `TEXT` | NOT NULL |
| `verified_purchase` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `photo_url` | `TEXT` | DEFAULT '' |
| `brew_method` | `TEXT` | DEFAULT '' |
| `score_body` | `INTEGER` | DEFAULT 4 |
| `score_acidity` | `INTEGER` | DEFAULT 3 |
| `score_aroma` | `INTEGER` | DEFAULT 5 |
| `score_sweetness` | `INTEGER` | DEFAULT 4 |
| `points_awarded` | `INTEGER` | DEFAULT 0 |
**Foreign Keys:** `user_id` → `users.id`, `product_id` → `products.id`

### `products`
- **Domain:** Catalog, Coffee & Inventory · **Rows:** 96 · **Columns:** 47 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `slug` | `TEXT` | NOT NULL |
| `sku` | `TEXT` | NOT NULL |
| `barcode` | `TEXT` | NOT NULL, DEFAULT '' |
| `category` | `TEXT` | NOT NULL |
| `sub_category` | `TEXT` | DEFAULT '' |
| `name_vi` | `TEXT` | NOT NULL |
| `name_en` | `TEXT` | NOT NULL |
| `subtitle_vi` | `TEXT` | DEFAULT '' |
| `subtitle_en` | `TEXT` | DEFAULT '' |
| `description_vi` | `TEXT` | NOT NULL |
| `description_en` | `TEXT` | NOT NULL |
| `coffee_type` | `TEXT` | NOT NULL |
| `blend_summary_vi` | `TEXT` | DEFAULT '' |
| `blend_summary_en` | `TEXT` | DEFAULT '' |
| `blend_public` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `roast_profile_vi` | `TEXT` | DEFAULT '' |
| `roast_profile_en` | `TEXT` | DEFAULT '' |
| `tasting_notes_vi` | `TEXT` | DEFAULT '' |
| `tasting_notes_en` | `TEXT` | DEFAULT '' |
| `brewing_methods_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `variants_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `pricing_tiers_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `packaging_options_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `price_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `price_usd` | `REAL` | NOT NULL, DEFAULT 0 |
| `inventory` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `low_stock_threshold` | `INTEGER` | NOT NULL, DEFAULT 15 |
| `moq` | `TEXT` | DEFAULT '1' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'active' |
| `is_demo_data` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `mascot_slug` | `TEXT` | DEFAULT '' |
| `screen_size` | `TEXT` | DEFAULT '' |
| `processing_method` | `TEXT` | DEFAULT '' |
| `origin_region` | `TEXT` | DEFAULT '' |
| `harvest_year` | `TEXT` | DEFAULT 'Pending verified lot' |
| `moisture_content` | `TEXT` | DEFAULT 'Pending verified COA' |
| `density` | `TEXT` | DEFAULT 'Pending verified COA' |
| `defect_info` | `TEXT` | DEFAULT 'Pending verified COA' |
| `grading_spec` | `TEXT` | DEFAULT 'TCVN / Export grade configurable' |
| `image_key` | `TEXT` | NOT NULL, DEFAULT 'product_robusta_house' |
| `gallery_images_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `rich_dossier_json` | `TEXT` | NOT NULL, DEFAULT '' |
| `featured` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `categories_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `packaging_3d_json` | `TEXT` | NOT NULL, DEFAULT '' |
**Indexes:** `sqlite_autoindex_products_2` (UNIQUE), `sqlite_autoindex_products_1` (UNIQUE)

### `promotions`
- **Domain:** Platform & Other Modules · **Rows:** 37 · **Columns:** 23 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `code` | `TEXT` | NOT NULL |
| `title_vi` | `TEXT` | NOT NULL |
| `title_en` | `TEXT` | NOT NULL |
| `description_vi` | `TEXT` | NOT NULL |
| `description_en` | `TEXT` | NOT NULL |
| `promo_type` | `TEXT` | NOT NULL |
| `discount_type` | `TEXT` | NOT NULL |
| `discount_value` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `max_discount` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `min_order_value` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `eligible_category` | `TEXT` | NOT NULL, DEFAULT 'all' |
| `start_date` | `TEXT` | NOT NULL |
| `end_date` | `TEXT` | NOT NULL |
| `usage_limit` | `INTEGER` | NOT NULL, DEFAULT 1000 |
| `used_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `per_customer_limit` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `combinable` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `member_only` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `min_tier` | `TEXT` | DEFAULT '' |
| `terms_vi` | `TEXT` | NOT NULL |
| `terms_en` | `TEXT` | NOT NULL |
| `active` | `INTEGER` | NOT NULL, DEFAULT 1 |
**Indexes:** `sqlite_autoindex_promotions_1` (UNIQUE)

### `purchase_orders`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 11 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `po_number` | `TEXT` | NOT NULL |
| `supplier_id` | `INTEGER` | - |
| `supplier_name` | `TEXT` | NOT NULL |
| `expected_date` | `TEXT` | DEFAULT '' |
| `notes` | `TEXT` | DEFAULT '' |
| `items_json` | `TEXT` | DEFAULT '[]' |
| `total_vnd` | `INTEGER` | DEFAULT 0 |
| `status` | `TEXT` | DEFAULT 'ordered' |
| `received_at` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_purchase_orders_1` (UNIQUE)

### `push_subscriptions`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 7 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `device_label` | `TEXT` | NOT NULL, DEFAULT 'Browser Device' |
| `permission_status` | `TEXT` | NOT NULL, DEFAULT 'granted' |
| `endpoint_hash` | `TEXT` | NOT NULL |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `last_seen_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`
**Indexes:** `sqlite_autoindex_push_subscriptions_1` (UNIQUE)

### `pvp_match_history`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 10 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `room_code` | `TEXT` | NOT NULL |
| `user_id` | `INTEGER` | - |
| `game_type` | `TEXT` | NOT NULL |
| `opponent_name` | `TEXT` | NOT NULL, DEFAULT '' |
| `result` | `TEXT` | NOT NULL |
| `wager_points` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `my_score` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `opponent_score` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `idx_pvp_history_user`

### `pvp_matches`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 11 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `room_code` | `TEXT` | NOT NULL |
| `player1_id` | `INTEGER` | NOT NULL |
| `player2_id` | `INTEGER` | - |
| `player1_score` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `player2_score` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `winner_id` | `INTEGER` | - |
| `stake_coins` | `INTEGER` | NOT NULL, DEFAULT 25 |
| `status` | `TEXT` | NOT NULL, DEFAULT 'active' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `finished_at` | `TEXT` | - |
**Foreign Keys:** `winner_id` → `users.id`, `player2_id` → `users.id`, `player1_id` → `users.id`

### `qr_invite_profiles`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 6 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `user_id` | `INTEGER` | PK |
| `referral_code` | `TEXT` | NOT NULL, DEFAULT '' |
| `zalo_contact` | `TEXT` | NOT NULL, DEFAULT '' |
| `messenger_contact` | `TEXT` | NOT NULL, DEFAULT '' |
| `custom_note_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`

### `quest_passport_state`
- **Domain:** Platform & Other Modules · **Rows:** 1 · **Columns:** 6 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `user_id` | `INTEGER` | PK |
| `stamps` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `cycle_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `mid_claimed_cycle` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `last_voucher_code` | `TEXT` | NOT NULL, DEFAULT '' |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |

### `realtime_chat_messages`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 8 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `channel` | `TEXT` | NOT NULL |
| `user_id` | `INTEGER` | NOT NULL |
| `display_name` | `TEXT` | NOT NULL |
| `avatar_badge` | `TEXT` | NOT NULL, DEFAULT 'lion' |
| `guild_tag` | `TEXT` | NOT NULL, DEFAULT '' |
| `message` | `TEXT` | NOT NULL |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`
**Indexes:** `idx_chat_channel_id`

### `recovery_dispatch_logs`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 12 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `target_type` | `TEXT` | NOT NULL |
| `target_ref` | `TEXT` | NOT NULL |
| `customer_name` | `TEXT` | DEFAULT '' |
| `customer_contact` | `TEXT` | DEFAULT '' |
| `channel` | `TEXT` | NOT NULL |
| `amount_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `voucher_code` | `TEXT` | DEFAULT '' |
| `delivery_status` | `TEXT` | NOT NULL |
| `http_status` | `INTEGER` | DEFAULT 0 |
| `response_note` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |

### `referral_milestone_claims`
- **Domain:** Loyalty, Wallet, Referral & Gamification · **Rows:** 0 · **Columns:** 6 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `target_count` | `INTEGER` | NOT NULL |
| `voucher_code` | `TEXT` | NOT NULL |
| `points_awarded` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_referral_milestone_claims_1` (UNIQUE)

### `referral_order_commissions`
- **Domain:** Loyalty, Wallet, Referral & Gamification · **Rows:** 0 · **Columns:** 8 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `order_id` | `INTEGER` | NOT NULL |
| `referrer_user_id` | `INTEGER` | NOT NULL |
| `tier_level` | `TEXT` | NOT NULL |
| `points_awarded` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `rate_pct` | `REAL` | NOT NULL, DEFAULT 0 |
| `order_amount_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `referrer_user_id` → `users.id`, `order_id` → `orders.id`
**Indexes:** `idx_referral_comm_referrer`, `sqlite_autoindex_referral_order_commissions_1` (UNIQUE)

### `referrals`
- **Domain:** Loyalty, Wallet, Referral & Gamification · **Rows:** 0 · **Columns:** 17 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `referrer_user_id` | `INTEGER` | NOT NULL |
| `referee_user_id` | `INTEGER` | - |
| `referee_email` | `TEXT` | NOT NULL |
| `referral_code` | `TEXT` | NOT NULL |
| `parent_f2_user_id` | `INTEGER` | - |
| `status` | `TEXT` | NOT NULL, DEFAULT 'registered' |
| `referrer_reward_vnd` | `INTEGER` | NOT NULL, DEFAULT 50000 |
| `referee_discount_vnd` | `INTEGER` | NOT NULL, DEFAULT 50000 |
| `orders_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `total_spend_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `f1_commission_points` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `f2_commission_points` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `order_id` | `INTEGER` | - |
| `first_order_at` | `TEXT` | - |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `rewarded_at` | `TEXT` | - |
**Foreign Keys:** `order_id` → `orders.id`, `parent_f2_user_id` → `users.id`, `referee_user_id` → `users.id`, `referrer_user_id` → `users.id`
**Indexes:** `idx_referrals_parent_f2`, `idx_referrals_referrer`

### `restock_alerts`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 12 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `product_id` | `INTEGER` | NOT NULL |
| `product_slug` | `TEXT` | NOT NULL |
| `sku` | `TEXT` | NOT NULL |
| `variant_label` | `TEXT` | DEFAULT '' |
| `product_name` | `TEXT` | NOT NULL |
| `contact_email` | `TEXT` | DEFAULT '' |
| `contact_phone` | `TEXT` | DEFAULT '' |
| `user_id` | `INTEGER` | - |
| `status` | `TEXT` | NOT NULL, DEFAULT 'pending' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `notified_at` | `TEXT` | - |
**Foreign Keys:** `user_id` → `users.id`, `product_id` → `products.id`

### `rma_tickets`
- **Domain:** Commerce, Orders, Payments & B2B · **Rows:** 1 · **Columns:** 14 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `ticket_code` | `TEXT` | NOT NULL |
| `user_id` | `INTEGER` | - |
| `order_number` | `TEXT` | NOT NULL |
| `customer_name` | `TEXT` | NOT NULL |
| `customer_email` | `TEXT` | DEFAULT '' |
| `customer_phone` | `TEXT` | DEFAULT '' |
| `issue_type` | `TEXT` | NOT NULL |
| `description` | `TEXT` | NOT NULL |
| `desired_resolution` | `TEXT` | DEFAULT 'replace' |
| `status` | `TEXT` | DEFAULT 'open' |
| `admin_reply` | `TEXT` | DEFAULT '' |
| `updated_at` | `TEXT` | DEFAULT datetime('now') |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_rma_tickets_1` (UNIQUE)

### `roar_cafe_hq_orders`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 17 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `owner_user_id` | `INTEGER` | NOT NULL |
| `store_id` | `INTEGER` | NOT NULL |
| `store_code` | `TEXT` | NOT NULL |
| `store_name` | `TEXT` | NOT NULL |
| `store_type` | `TEXT` | NOT NULL, DEFAULT 'cafe' |
| `order_code` | `TEXT` | NOT NULL |
| `items_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `total_packs` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `total_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `requested_delivery_date` | `TEXT` | NOT NULL, DEFAULT '' |
| `notes` | `TEXT` | NOT NULL, DEFAULT '' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'submitted' |
| `inventory_credited` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `tracking_code` | `TEXT` | NOT NULL, DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
**Foreign Keys:** `store_id` → `roar_cafe_stores.id`
**Indexes:** `sqlite_autoindex_roar_cafe_hq_orders_1` (UNIQUE)

### `roar_cafe_materials`
- **Domain:** Platform & Other Modules · **Rows:** 9 · **Columns:** 12 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `material_code` | `TEXT` | NOT NULL |
| `name_vi` | `TEXT` | NOT NULL |
| `category` | `TEXT` | NOT NULL, DEFAULT 'coffee' |
| `base_unit` | `TEXT` | NOT NULL, DEFAULT 'g' |
| `pack_label` | `TEXT` | NOT NULL, DEFAULT 'Túi 1kg' |
| `conversion_factor` | `REAL` | NOT NULL, DEFAULT 1000 |
| `pack_price_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `default_min_stock_base` | `REAL` | NOT NULL, DEFAULT 1000 |
| `default_initial_stock_base` | `REAL` | NOT NULL, DEFAULT 5000 |
| `is_active` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
**Indexes:** `sqlite_autoindex_roar_cafe_materials_1` (UNIQUE)

### `roar_cafe_menu_recipes`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 9 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `owner_user_id` | `INTEGER` | NOT NULL |
| `drink_code` | `TEXT` | NOT NULL |
| `name_vi` | `TEXT` | NOT NULL |
| `category` | `TEXT` | NOT NULL, DEFAULT 'Cà phê Việt' |
| `sell_price_vnd` | `INTEGER` | NOT NULL, DEFAULT 30000 |
| `bom_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `is_active` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
**Indexes:** `sqlite_autoindex_roar_cafe_menu_recipes_1` (UNIQUE)

### `roar_cafe_qr_orders`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 18 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `owner_user_id` | `INTEGER` | NOT NULL |
| `store_id` | `INTEGER` | NOT NULL |
| `store_code` | `TEXT` | NOT NULL |
| `store_name` | `TEXT` | NOT NULL |
| `order_code` | `TEXT` | NOT NULL |
| `customer_name` | `TEXT` | NOT NULL, DEFAULT 'Khách tại quầy' |
| `customer_note` | `TEXT` | NOT NULL, DEFAULT '' |
| `payment_method` | `TEXT` | NOT NULL, DEFAULT 'vietqr' |
| `items_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `total_cups` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `total_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `status` | `TEXT` | NOT NULL, DEFAULT 'pending' |
| `bom_deducted` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `customer_phone` | `TEXT` | NOT NULL, DEFAULT '' |
| `redeem_free_drink` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
| `completed_at` | `TEXT` | - |
**Indexes:** `sqlite_autoindex_roar_cafe_qr_orders_1` (UNIQUE)

### `roar_cafe_sales_logs`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 11 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `owner_user_id` | `INTEGER` | NOT NULL |
| `store_id` | `INTEGER` | NOT NULL |
| `store_name` | `TEXT` | NOT NULL |
| `shift_label` | `TEXT` | NOT NULL, DEFAULT 'Ca trong ngày' |
| `total_cups` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `total_revenue_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `total_cogs_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `drinks_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `deducted_bom_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
**Foreign Keys:** `store_id` → `roar_cafe_stores.id`

### `roar_cafe_shift_reports`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 14 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `owner_user_id` | `INTEGER` | NOT NULL |
| `store_id` | `INTEGER` | NOT NULL |
| `store_name` | `TEXT` | NOT NULL |
| `report_code` | `TEXT` | NOT NULL |
| `shift_label` | `TEXT` | NOT NULL, DEFAULT 'Chốt ca cuối ngày' |
| `cash_expected_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `cash_actual_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `vietqr_expected_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `cash_variance_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `total_cups` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `total_revenue_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `notes` | `TEXT` | NOT NULL, DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
**Indexes:** `sqlite_autoindex_roar_cafe_shift_reports_1` (UNIQUE)

### `roar_cafe_stamp_cards`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 9 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `owner_user_id` | `INTEGER` | NOT NULL |
| `phone` | `TEXT` | NOT NULL |
| `customer_name` | `TEXT` | NOT NULL, DEFAULT 'Khách thân thiết' |
| `stamps_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `free_drinks_available` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `total_cups_lifetime` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `total_free_redeemed` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
**Indexes:** `sqlite_autoindex_roar_cafe_stamp_cards_1` (UNIQUE)

### `roar_cafe_store_inventory`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 6 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `store_id` | `INTEGER` | NOT NULL |
| `material_id` | `INTEGER` | NOT NULL |
| `stock_base_qty` | `REAL` | NOT NULL, DEFAULT 0 |
| `min_stock_base` | `REAL` | NOT NULL, DEFAULT 1000 |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
**Foreign Keys:** `material_id` → `roar_cafe_materials.id`, `store_id` → `roar_cafe_stores.id`
**Indexes:** `sqlite_autoindex_roar_cafe_store_inventory_1` (UNIQUE)

### `roar_cafe_stores`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 11 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `owner_user_id` | `INTEGER` | NOT NULL |
| `store_code` | `TEXT` | NOT NULL |
| `store_name` | `TEXT` | NOT NULL |
| `store_type` | `TEXT` | NOT NULL, DEFAULT 'cafe' |
| `manager_name` | `TEXT` | NOT NULL, DEFAULT '' |
| `manager_phone` | `TEXT` | NOT NULL, DEFAULT '' |
| `address` | `TEXT` | NOT NULL, DEFAULT '' |
| `daily_cup_target` | `INTEGER` | NOT NULL, DEFAULT 150 |
| `status` | `TEXT` | NOT NULL, DEFAULT 'active' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |

### `roar_cafe_transfers`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 13 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `owner_user_id` | `INTEGER` | NOT NULL |
| `transfer_code` | `TEXT` | NOT NULL |
| `from_store_id` | `INTEGER` | NOT NULL |
| `from_store_name` | `TEXT` | NOT NULL |
| `to_store_id` | `INTEGER` | NOT NULL |
| `to_store_name` | `TEXT` | NOT NULL |
| `material_id` | `INTEGER` | NOT NULL |
| `material_name_vi` | `TEXT` | NOT NULL |
| `base_unit` | `TEXT` | NOT NULL |
| `qty_base` | `REAL` | NOT NULL |
| `notes` | `TEXT` | NOT NULL, DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
**Indexes:** `sqlite_autoindex_roar_cafe_transfers_1` (UNIQUE)

### `roar_cafe_wastage_audits`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 16 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `owner_user_id` | `INTEGER` | NOT NULL |
| `store_id` | `INTEGER` | NOT NULL |
| `store_name` | `TEXT` | NOT NULL |
| `material_id` | `INTEGER` | NOT NULL |
| `material_name_vi` | `TEXT` | NOT NULL |
| `base_unit` | `TEXT` | NOT NULL |
| `theoretical_base` | `REAL` | NOT NULL |
| `actual_base` | `REAL` | NOT NULL |
| `variance_base` | `REAL` | NOT NULL |
| `variance_pct` | `REAL` | NOT NULL |
| `loss_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `reason` | `TEXT` | NOT NULL, DEFAULT 'test_shot' |
| `notes` | `TEXT` | NOT NULL, DEFAULT '' |
| `alert_flag` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |

### `roar_p2p_transfers`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 10 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `ref_code` | `TEXT` | NOT NULL |
| `sender_user_id` | `INTEGER` | NOT NULL |
| `sender_name` | `TEXT` | NOT NULL |
| `recipient_user_id` | `INTEGER` | NOT NULL |
| `recipient_name` | `TEXT` | NOT NULL |
| `recipient_hint` | `TEXT` | NOT NULL, DEFAULT '' |
| `points` | `INTEGER` | NOT NULL |
| `note` | `TEXT` | NOT NULL, DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |

### `roast_batches`
- **Domain:** Catalog, Coffee & Inventory · **Rows:** 6 · **Columns:** 24 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `batch_code` | `TEXT` | NOT NULL |
| `product_slug` | `TEXT` | NOT NULL |
| `product_name_vi` | `TEXT` | NOT NULL |
| `product_name_en` | `TEXT` | NOT NULL |
| `origin_region` | `TEXT` | NOT NULL |
| `farm_partner` | `TEXT` | NOT NULL, DEFAULT '' |
| `harvest_crop` | `TEXT` | NOT NULL, DEFAULT '2025/2026' |
| `altitude_m` | `TEXT` | NOT NULL, DEFAULT '1,500m' |
| `process_method` | `TEXT` | NOT NULL, DEFAULT 'Honey' |
| `moisture_pct` | `TEXT` | NOT NULL, DEFAULT '11.8%' |
| `roast_date` | `TEXT` | NOT NULL |
| `roast_level` | `TEXT` | NOT NULL, DEFAULT 'Medium-Dark' |
| `agtron_score` | `TEXT` | NOT NULL, DEFAULT '52' |
| `roaster_master` | `TEXT` | NOT NULL, DEFAULT 'Nguyễn Hoàng Minh (Q-Grader)' |
| `best_from_day` | `INTEGER` | NOT NULL, DEFAULT 4 |
| `best_to_day` | `INTEGER` | NOT NULL, DEFAULT 45 |
| `roast_curve_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `cupping_score` | `REAL` | NOT NULL, DEFAULT 84.5 |
| `tasting_notes_vi` | `TEXT` | DEFAULT '' |
| `tasting_notes_en` | `TEXT` | DEFAULT '' |
| `coa_ref` | `TEXT` | DEFAULT '' |
| `active` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `idx_roast_batches_slug`, `sqlite_autoindex_roast_batches_1` (UNIQUE)

### `roast_preorders`
- **Domain:** Catalog, Coffee & Inventory · **Rows:** 0 · **Columns:** 15 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `preorder_code` | `TEXT` | NOT NULL |
| `slot_id` | `INTEGER` | NOT NULL |
| `slot_code` | `TEXT` | NOT NULL |
| `product_name_vi` | `TEXT` | NOT NULL |
| `customer_name` | `TEXT` | NOT NULL |
| `customer_phone` | `TEXT` | NOT NULL |
| `customer_email` | `TEXT` | NOT NULL, DEFAULT '' |
| `quantity_kg` | `REAL` | NOT NULL, DEFAULT 1 |
| `grind_option` | `TEXT` | NOT NULL, DEFAULT 'Nguyên hạt' |
| `total_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `delivery_address` | `TEXT` | NOT NULL, DEFAULT '' |
| `notes` | `TEXT` | NOT NULL, DEFAULT '' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'reserved' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
**Foreign Keys:** `slot_id` → `roast_schedule_slots.id`
**Indexes:** `sqlite_autoindex_roast_preorders_1` (UNIQUE)

### `roast_qc_sheets`
- **Domain:** Catalog, Coffee & Inventory · **Rows:** 2 · **Columns:** 18 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `qc_code` | `TEXT` | NOT NULL |
| `batch_code` | `TEXT` | NOT NULL |
| `product_name` | `TEXT` | NOT NULL |
| `origin_region` | `TEXT` | DEFAULT '' |
| `roaster_name` | `TEXT` | DEFAULT 'Lê Hoàng Nam · Head Roaster' |
| `roast_date` | `TEXT` | NOT NULL |
| `charge_temp_c` | `REAL` | DEFAULT 196 |
| `turning_point_c` | `REAL` | DEFAULT 84 |
| `first_crack_sec` | `INTEGER` | DEFAULT 510 |
| `drop_time_sec` | `INTEGER` | DEFAULT 630 |
| `drop_temp_c` | `REAL` | DEFAULT 206.5 |
| `dtr_pct` | `REAL` | DEFAULT 19.0 |
| `sca_total` | `REAL` | DEFAULT 85.75 |
| `scores_json` | `TEXT` | DEFAULT '{}' |
| `curve_json` | `TEXT` | DEFAULT '[]' |
| `tasting_notes` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_roast_qc_sheets_1` (UNIQUE)

### `roast_schedule_slots`
- **Domain:** Catalog, Coffee & Inventory · **Rows:** 4 · **Columns:** 14 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `slot_code` | `TEXT` | NOT NULL |
| `roast_day_label` | `TEXT` | NOT NULL |
| `roast_date` | `TEXT` | NOT NULL |
| `product_name_vi` | `TEXT` | NOT NULL |
| `product_slug` | `TEXT` | NOT NULL, DEFAULT '' |
| `origin_region` | `TEXT` | NOT NULL, DEFAULT '' |
| `roast_profile` | `TEXT` | NOT NULL, DEFAULT '' |
| `tasting_notes` | `TEXT` | NOT NULL, DEFAULT '' |
| `capacity_kg` | `REAL` | NOT NULL, DEFAULT 50 |
| `reserved_kg` | `REAL` | NOT NULL, DEFAULT 0 |
| `price_per_kg_vnd` | `INTEGER` | NOT NULL, DEFAULT 280000 |
| `status` | `TEXT` | NOT NULL, DEFAULT 'open' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
**Indexes:** `sqlite_autoindex_roast_schedule_slots_1` (UNIQUE)

### `saga_profiles`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 18 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `user_id` | `INTEGER` | PK |
| `avatar_badge` | `TEXT` | NOT NULL, DEFAULT 'lion' |
| `coins` | `INTEGER` | NOT NULL, DEFAULT 180 |
| `current_level` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `max_level` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `total_score` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `seasonal_score` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `season_id` | `TEXT` | NOT NULL, DEFAULT 'SEASON_2026_1' |
| `active_skin` | `TEXT` | NOT NULL, DEFAULT 'barista_lion' |
| `unlocked_skins_json` | `TEXT` | NOT NULL, DEFAULT '["barista_lion"]' |
| `booster_hammer` | `INTEGER` | NOT NULL, DEFAULT 2 |
| `booster_switch8` | `INTEGER` | NOT NULL, DEFAULT 2 |
| `booster_colorbomb` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `booster_moves5` | `INTEGER` | NOT NULL, DEFAULT 2 |
| `last_daily_gift_date` | `TEXT` | NOT NULL, DEFAULT '' |
| `daily_gift_streak` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `stats_json` | `TEXT` | NOT NULL, DEFAULT '{"levelsCleared":0,"specialsTriggered":0,"pvpWins":0,"pvpPlayed":0}' |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`
**Indexes:** `idx_saga_profiles_seasonal`

### `saga_weekly_quests`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 7 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `user_id` | `INTEGER` | PK, NOT NULL |
| `week_key` | `TEXT` | PK, NOT NULL |
| `quest_id` | `TEXT` | PK, NOT NULL |
| `progress` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `target` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `claimed` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`
**Indexes:** `sqlite_autoindex_saga_weekly_quests_1` (UNIQUE)

### `schema_migrations`
- **Domain:** Platform & Other Modules · **Rows:** 4 · **Columns:** 4 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `TEXT` | PK |
| `version` | `INTEGER` | NOT NULL |
| `description` | `TEXT` | NOT NULL |
| `applied_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_schema_migrations_1` (UNIQUE)

### `shipping_waybills`
- **Domain:** Commerce, Orders, Payments & B2B · **Rows:** 0 · **Columns:** 19 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `order_id` | `INTEGER` | NOT NULL |
| `order_number` | `TEXT` | NOT NULL |
| `carrier` | `TEXT` | NOT NULL |
| `tracking_code` | `TEXT` | NOT NULL |
| `recipient_name` | `TEXT` | NOT NULL, DEFAULT '' |
| `recipient_phone` | `TEXT` | NOT NULL, DEFAULT '' |
| `destination_address` | `TEXT` | NOT NULL, DEFAULT '' |
| `province` | `TEXT` | NOT NULL, DEFAULT '' |
| `district` | `TEXT` | NOT NULL, DEFAULT '' |
| `weight_grams` | `INTEGER` | NOT NULL, DEFAULT 500 |
| `cod_amount_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `shipping_fee_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `service_note` | `TEXT` | NOT NULL, DEFAULT '' |
| `dispatch_mode` | `TEXT` | NOT NULL, DEFAULT 'standard' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'ready_to_pick' |
| `created_by_email` | `TEXT` | NOT NULL, DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
**Indexes:** `sqlite_autoindex_shipping_waybills_1` (UNIQUE)

### `short_links`
- **Domain:** Platform & Other Modules · **Rows:** 3 · **Columns:** 6 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `slug` | `TEXT` | NOT NULL |
| `target_url` | `TEXT` | NOT NULL |
| `title` | `TEXT` | DEFAULT '' |
| `clicks` | `INTEGER` | DEFAULT 0 |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_short_links_1` (UNIQUE)

### `site_settings`
- **Domain:** Platform & Other Modules · **Rows:** 26 · **Columns:** 2 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `key` | `TEXT` | PK |
| `value` | `TEXT` | NOT NULL |
**Indexes:** `sqlite_autoindex_site_settings_1` (UNIQUE)

### `site_visit_daily`
- **Domain:** Platform & Other Modules · **Rows:** 13 · **Columns:** 3 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `visit_date` | `TEXT` | PK |
| `visits` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `updated_at` | `TEXT` | DEFAULT CURRENT_TIMESTAMP |
**Indexes:** `sqlite_autoindex_site_visit_daily_1` (UNIQUE)

### `site_visit_totals`
- **Domain:** Platform & Other Modules · **Rows:** 1 · **Columns:** 3 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `total_visits` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `updated_at` | `TEXT` | DEFAULT CURRENT_TIMESTAMP |

### `site_visitor_sessions`
- **Domain:** Platform & Other Modules · **Rows:** 1 · **Columns:** 5 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `session_id` | `TEXT` | PK |
| `visit_date` | `TEXT` | NOT NULL |
| `last_seen_ms` | `INTEGER` | NOT NULL |
| `last_path` | `TEXT` | DEFAULT '/' |
| `first_seen_at` | `TEXT` | DEFAULT CURRENT_TIMESTAMP |
**Indexes:** `idx_visitor_sessions_last_seen`, `sqlite_autoindex_site_visitor_sessions_1` (UNIQUE)

### `socialflow_automations`
- **Domain:** Platform & Other Modules · **Rows:** 4 · **Columns:** 10 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `rule_key` | `TEXT` | NOT NULL |
| `name` | `TEXT` | NOT NULL |
| `description` | `TEXT` | DEFAULT '' |
| `trigger_type` | `TEXT` | DEFAULT '' |
| `action_summary` | `TEXT` | DEFAULT '' |
| `enabled` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `run_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `last_run_at` | `TEXT` | DEFAULT NULL |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_socialflow_automations_1` (UNIQUE)

### `socialflow_campaigns`
- **Domain:** Platform & Other Modules · **Rows:** 3 · **Columns:** 13 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `code` | `TEXT` | NOT NULL |
| `name` | `TEXT` | NOT NULL |
| `season_label` | `TEXT` | DEFAULT '' |
| `objective` | `TEXT` | DEFAULT '' |
| `description` | `TEXT` | DEFAULT '' |
| `recommended_platforms` | `TEXT` | DEFAULT '' |
| `linked_promo_code` | `TEXT` | DEFAULT '' |
| `linked_product_name` | `TEXT` | DEFAULT '' |
| `suggested_copy` | `TEXT` | DEFAULT '' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'ready' |
| `activations_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `last_activated_at` | `TEXT` | DEFAULT NULL |
**Indexes:** `sqlite_autoindex_socialflow_campaigns_1` (UNIQUE)

### `socialflow_channels`
- **Domain:** Platform & Other Modules · **Rows:** 5 · **Columns:** 15 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `name` | `TEXT` | NOT NULL |
| `platform` | `TEXT` | NOT NULL |
| `handle` | `TEXT` | DEFAULT '' |
| `followers` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `daily_reach` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `engagement_rate` | `REAL` | NOT NULL, DEFAULT 0 |
| `status` | `TEXT` | NOT NULL, DEFAULT 'active' |
| `cross_share` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `auto_seeding` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `webhook_url` | `TEXT` | DEFAULT '' |
| `last_webhook_status` | `TEXT` | DEFAULT 'Chưa cấu hình' |
| `last_webhook_at` | `TEXT` | DEFAULT NULL |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |

### `socialflow_inbox`
- **Domain:** Platform & Other Modules · **Rows:** 4 · **Columns:** 17 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `channel_id` | `INTEGER` | DEFAULT NULL |
| `platform` | `TEXT` | NOT NULL |
| `sender_name` | `TEXT` | NOT NULL |
| `sender_handle` | `TEXT` | DEFAULT '' |
| `sender_phone` | `TEXT` | DEFAULT '' |
| `sender_email` | `TEXT` | DEFAULT '' |
| `company_name` | `TEXT` | DEFAULT '' |
| `message` | `TEXT` | NOT NULL |
| `intent_tag` | `TEXT` | DEFAULT '' |
| `is_hot_lead` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `lead_score` | `INTEGER` | NOT NULL, DEFAULT 50 |
| `status` | `TEXT` | NOT NULL, DEFAULT 'unread' |
| `reply_text` | `TEXT` | DEFAULT '' |
| `replied_at` | `TEXT` | DEFAULT NULL |
| `converted_inquiry_id` | `INTEGER` | DEFAULT NULL |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |

### `socialflow_logs`
- **Domain:** Platform & Other Modules · **Rows:** 4 · **Columns:** 8 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `action` | `TEXT` | NOT NULL |
| `entity_type` | `TEXT` | NOT NULL |
| `entity_id` | `TEXT` | DEFAULT '' |
| `actor_email` | `TEXT` | DEFAULT '' |
| `summary` | `TEXT` | NOT NULL |
| `status` | `TEXT` | NOT NULL, DEFAULT 'ok' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |

### `socialflow_posts`
- **Domain:** Platform & Other Modules · **Rows:** 4 · **Columns:** 21 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `channel_id` | `INTEGER` | DEFAULT NULL |
| `platform` | `TEXT` | NOT NULL |
| `title` | `TEXT` | NOT NULL |
| `content` | `TEXT` | NOT NULL |
| `hashtags` | `TEXT` | DEFAULT '' |
| `cta_text` | `TEXT` | DEFAULT '' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'draft' |
| `scheduled_at` | `TEXT` | DEFAULT NULL |
| `published_at` | `TEXT` | DEFAULT NULL |
| `product_id` | `INTEGER` | DEFAULT NULL |
| `product_name` | `TEXT` | DEFAULT '' |
| `promo_code` | `TEXT` | DEFAULT '' |
| `article_slug` | `TEXT` | DEFAULT '' |
| `safety_score` | `INTEGER` | NOT NULL, DEFAULT 95 |
| `safety_notes` | `TEXT` | DEFAULT '' |
| `webhook_delivery_status` | `TEXT` | DEFAULT 'pending' |
| `estimated_reach` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `created_by` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |

### `socialflow_utm_events`
- **Domain:** Platform & Other Modules · **Rows:** 10 · **Columns:** 8 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `event_type` | `TEXT` | NOT NULL, DEFAULT 'visit' |
| `utm_source` | `TEXT` | NOT NULL, DEFAULT 'facebook_page' |
| `utm_medium` | `TEXT` | NOT NULL, DEFAULT 'social' |
| `utm_campaign` | `TEXT` | NOT NULL, DEFAULT 'roar_organic' |
| `promo_code` | `TEXT` | DEFAULT '' |
| `revenue_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |

### `socialflow_webhook_deliveries`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 11 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `direction` | `TEXT` | NOT NULL, DEFAULT 'inbound' |
| `webhook_id` | `INTEGER` | DEFAULT NULL |
| `channel_id` | `INTEGER` | DEFAULT NULL |
| `event_type` | `TEXT` | NOT NULL, DEFAULT 'event' |
| `target_label` | `TEXT` | DEFAULT '' |
| `status_code` | `INTEGER` | NOT NULL, DEFAULT 200 |
| `ok` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `summary` | `TEXT` | DEFAULT '' |
| `payload_preview` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |

### `socialflow_webhooks`
- **Domain:** Platform & Other Modules · **Rows:** 1 · **Columns:** 11 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `name` | `TEXT` | NOT NULL |
| `purpose` | `TEXT` | NOT NULL, DEFAULT 'inbox_lead' |
| `platform` | `TEXT` | NOT NULL, DEFAULT 'facebook_page' |
| `token` | `TEXT` | NOT NULL |
| `signing_secret` | `TEXT` | NOT NULL |
| `require_signature` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `enabled` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `hits_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `last_hit_at` | `TEXT` | DEFAULT NULL |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_socialflow_webhooks_1` (UNIQUE)

### `streak_squad_members`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 6 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `squad_id` | `INTEGER` | PK, NOT NULL |
| `user_id` | `INTEGER` | PK, NOT NULL |
| `display_name` | `TEXT` | NOT NULL |
| `joined_at` | `TEXT` | DEFAULT datetime('now') |
| `last_checkin_date` | `TEXT` | DEFAULT '' |
| `last_chest_claimed_streak` | `INTEGER` | NOT NULL, DEFAULT 0 |
**Indexes:** `sqlite_autoindex_streak_squad_members_2` (UNIQUE), `sqlite_autoindex_streak_squad_members_1` (UNIQUE)

### `streak_squads`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 7 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `code` | `TEXT` | NOT NULL |
| `name` | `TEXT` | NOT NULL |
| `leader_user_id` | `INTEGER` | NOT NULL |
| `streak_days` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `last_streak_date` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_streak_squads_1` (UNIQUE)

### `suppliers`
- **Domain:** Platform & Other Modules · **Rows:** 3 · **Columns:** 12 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `code` | `TEXT` | NOT NULL |
| `name` | `TEXT` | NOT NULL |
| `contact_name` | `TEXT` | DEFAULT '' |
| `phone` | `TEXT` | DEFAULT '' |
| `email` | `TEXT` | DEFAULT '' |
| `region` | `TEXT` | DEFAULT '' |
| `category` | `TEXT` | DEFAULT 'green_bean' |
| `payment_terms` | `TEXT` | DEFAULT 'Net 15' |
| `rating` | `INTEGER` | DEFAULT 5 |
| `notes` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_suppliers_1` (UNIQUE)

### `support_messages`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 7 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `ticket_id` | `INTEGER` | NOT NULL |
| `sender_id` | `INTEGER` | - |
| `sender_role` | `TEXT` | NOT NULL, DEFAULT 'customer' |
| `sender_name` | `TEXT` | NOT NULL |
| `message` | `TEXT` | NOT NULL |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `sender_id` → `users.id`, `ticket_id` → `support_tickets.id`

### `support_tickets`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 8 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `channel` | `TEXT` | NOT NULL, DEFAULT 'web' |
| `subject` | `TEXT` | NOT NULL |
| `status` | `TEXT` | NOT NULL, DEFAULT 'open' |
| `priority` | `TEXT` | NOT NULL, DEFAULT 'normal' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`
**Indexes:** `idx_support_tickets_user`

### `user_data_backups`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 6 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `trigger_type` | `TEXT` | NOT NULL, DEFAULT 'auto' |
| `summary_label` | `TEXT` | NOT NULL, DEFAULT '' |
| `snapshot_json` | `TEXT` | NOT NULL |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`
**Indexes:** `idx_backups_user`

### `user_game_progress`
- **Domain:** Platform & Other Modules · **Rows:** 1 · **Columns:** 8 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `user_id` | `INTEGER` | PK, NOT NULL |
| `game_key` | `TEXT` | PK, NOT NULL |
| `current_level` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `max_level` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `best_score` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `stars_json` | `TEXT` | NOT NULL, DEFAULT '{}' |
| `state_json` | `TEXT` | NOT NULL, DEFAULT '{}' |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`
**Indexes:** `sqlite_autoindex_user_game_progress_1` (UNIQUE)

### `user_game_saves`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 15 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `game_key` | `TEXT` | NOT NULL |
| `game_title` | `TEXT` | NOT NULL, DEFAULT '' |
| `category` | `TEXT` | NOT NULL, DEFAULT 'arcade' |
| `current_level` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `max_level` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `high_score` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `last_score` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `play_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `resume_path` | `TEXT` | NOT NULL, DEFAULT '/play' |
| `is_bookmarked` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `saved_state_json` | `TEXT` | NOT NULL, DEFAULT '{}' |
| `last_played_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `idx_user_game_saves_user`, `sqlite_autoindex_user_game_saves_1` (UNIQUE)

### `user_notifications`
- **Domain:** Platform & Other Modules · **Rows:** 24 · **Columns:** 10 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `title_vi` | `TEXT` | NOT NULL |
| `title_en` | `TEXT` | NOT NULL |
| `message_vi` | `TEXT` | NOT NULL |
| `message_en` | `TEXT` | NOT NULL |
| `category` | `TEXT` | NOT NULL, DEFAULT 'system' |
| `link_url` | `TEXT` | DEFAULT '/account' |
| `is_read` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`

### `user_saved_recipes`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 14 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `source_entry_id` | `TEXT` | NOT NULL |
| `title` | `TEXT` | NOT NULL |
| `author_name` | `TEXT` | NOT NULL, DEFAULT '' |
| `category` | `TEXT` | NOT NULL, DEFAULT 'phin' |
| `product_slug` | `TEXT` | NOT NULL, DEFAULT 'robusta-house-blend' |
| `ratio` | `TEXT` | NOT NULL, DEFAULT '' |
| `ingredients` | `TEXT` | NOT NULL, DEFAULT '' |
| `steps` | `TEXT` | NOT NULL, DEFAULT '' |
| `is_own_submission` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `notes` | `TEXT` | NOT NULL, DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `idx_user_saved_recipes_user`, `sqlite_autoindex_user_saved_recipes_1` (UNIQUE)

### `user_taste_preferences`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 8 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `user_id` | `INTEGER` | PK |
| `brew_methods_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `roast_level` | `TEXT` | NOT NULL, DEFAULT 'medium_dark' |
| `flavor_notes_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `caffeine_level` | `TEXT` | NOT NULL, DEFAULT 'balanced' |
| `favorite_categories_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `budget_range` | `TEXT` | NOT NULL, DEFAULT 'standard' |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`

### `users`
- **Domain:** Identity, Auth & Governance · **Rows:** 7 · **Columns:** 31 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `email` | `TEXT` | NOT NULL |
| `password_hash` | `TEXT` | NOT NULL |
| `full_name` | `TEXT` | NOT NULL |
| `phone` | `TEXT` | DEFAULT '' |
| `role` | `TEXT` | NOT NULL, DEFAULT 'customer' |
| `member_code` | `TEXT` | NOT NULL |
| `tier` | `TEXT` | NOT NULL, DEFAULT 'ROAR Member' |
| `email_verified` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `verification_token` | `TEXT` | - |
| `reset_token` | `TEXT` | - |
| `reset_expires` | `INTEGER` | - |
| `addresses_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `notification_prefs_json` | `TEXT` | NOT NULL, DEFAULT '{"email_orders":true,"email_offers":true,"zalo_updates":false}' |
| `privacy_prefs_json` | `TEXT` | NOT NULL, DEFAULT '{"marketing_consent":false,"analytics_consent":true}' |
| `deletion_requested` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `company_name` | `TEXT` | DEFAULT '' |
| `b2b_verified` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
| `admin_role` | `TEXT` | NOT NULL, DEFAULT 'none' |
| `admin_permissions_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `wallet_balance_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `totp_secret` | `TEXT` | NOT NULL, DEFAULT '' |
| `totp_enabled` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `totp_backup_codes_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `referral_code` | `TEXT` | DEFAULT '' |
| `referred_by_user_id` | `INTEGER` | - |
| `avatar_url` | `TEXT` | NOT NULL, DEFAULT '' |
| `bio` | `TEXT` | NOT NULL, DEFAULT '' |
| `city` | `TEXT` | NOT NULL, DEFAULT '' |
| `birthday` | `TEXT` | DEFAULT '' |
**Indexes:** `sqlite_autoindex_users_2` (UNIQUE), `sqlite_autoindex_users_1` (UNIQUE)

### `voice_gifts`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 13 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `gift_code` | `TEXT` | NOT NULL |
| `user_id` | `INTEGER` | - |
| `sender_name` | `TEXT` | NOT NULL |
| `recipient_name` | `TEXT` | NOT NULL |
| `occasion` | `TEXT` | NOT NULL, DEFAULT 'Quà Tặng Cà Phê' |
| `message` | `TEXT` | NOT NULL, DEFAULT '' |
| `bean_title` | `TEXT` | NOT NULL, DEFAULT 'ROAR Specialty Coffee' |
| `theme_style` | `TEXT` | NOT NULL, DEFAULT 'emerald' |
| `audio_data_url` | `TEXT` | NOT NULL |
| `duration_sec` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `play_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `idx_voice_gifts_code`, `sqlite_autoindex_voice_gifts_1` (UNIQUE)

### `wallet_topup_requests`
- **Domain:** Loyalty, Wallet, Referral & Gamification · **Rows:** 0 · **Columns:** 13 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `amount_vnd` | `INTEGER` | NOT NULL |
| `bonus_pct` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `bonus_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `total_credit_vnd` | `INTEGER` | NOT NULL |
| `points_delta` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `reference_code` | `TEXT` | NOT NULL |
| `status` | `TEXT` | NOT NULL, DEFAULT 'pending' |
| `admin_note` | `TEXT` | DEFAULT '' |
| `reviewed_by` | `INTEGER` | - |
| `reviewed_at` | `TEXT` | - |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`

### `wallet_transactions`
- **Domain:** Loyalty, Wallet, Referral & Gamification · **Rows:** 0 · **Columns:** 10 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `tx_type` | `TEXT` | NOT NULL |
| `amount_vnd` | `INTEGER` | NOT NULL |
| `bonus_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `bonus_pct` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `points_delta` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `note` | `TEXT` | DEFAULT '' |
| `reference_code` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`

### `wallet_withdraw_requests`
- **Domain:** Loyalty, Wallet, Referral & Gamification · **Rows:** 0 · **Columns:** 13 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `amount_vnd` | `INTEGER` | NOT NULL |
| `bank_name` | `TEXT` | NOT NULL |
| `bank_account_number` | `TEXT` | NOT NULL |
| `bank_account_name` | `TEXT` | NOT NULL |
| `note` | `TEXT` | DEFAULT '' |
| `reference_code` | `TEXT` | NOT NULL |
| `status` | `TEXT` | NOT NULL, DEFAULT 'pending' |
| `admin_note` | `TEXT` | DEFAULT '' |
| `reviewed_by` | `INTEGER` | - |
| `reviewed_at` | `TEXT` | - |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `reviewed_by` → `users.id`, `user_id` → `users.id`
**Indexes:** `idx_wallet_withdraw_user`

### `webauthn_challenges`
- **Domain:** Platform & Other Modules · **Rows:** 1 · **Columns:** 6 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `challenge` | `TEXT` | PK |
| `user_id` | `INTEGER` | - |
| `email` | `TEXT` | DEFAULT '' |
| `flow` | `TEXT` | NOT NULL |
| `expires_at` | `INTEGER` | NOT NULL |
| `used` | `INTEGER` | NOT NULL, DEFAULT 0 |
**Indexes:** `sqlite_autoindex_webauthn_challenges_1` (UNIQUE)

### `webauthn_credentials`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 10 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `user_id` | `INTEGER` | NOT NULL |
| `credential_id` | `TEXT` | NOT NULL |
| `public_key_spki` | `TEXT` | NOT NULL |
| `alg` | `INTEGER` | NOT NULL, DEFAULT -7 |
| `sign_count` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `device_name` | `TEXT` | NOT NULL, DEFAULT 'Thiết bị Sinh trắc học' |
| `transports_json` | `TEXT` | NOT NULL, DEFAULT '[]' |
| `last_used_at` | `TEXT` | - |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Foreign Keys:** `user_id` → `users.id`
**Indexes:** `idx_webauthn_user`, `sqlite_autoindex_webauthn_credentials_1` (UNIQUE)

### `webhook_reconcile_logs`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 10 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `provider` | `TEXT` | NOT NULL, DEFAULT 'sepay' |
| `external_tx_id` | `TEXT` | NOT NULL |
| `raw_content` | `TEXT` | NOT NULL, DEFAULT '' |
| `matched_ref` | `TEXT` | NOT NULL, DEFAULT '' |
| `match_type` | `TEXT` | NOT NULL, DEFAULT 'unmatched' |
| `amount_vnd` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `status` | `TEXT` | NOT NULL, DEFAULT 'unmatched' |
| `note` | `TEXT` | NOT NULL, DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT datetime('now') |
**Indexes:** `idx_webhook_reconcile_created`, `sqlite_autoindex_webhook_reconcile_logs_1` (UNIQUE)

### `weekly_tournament_claims`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 6 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `week_key` | `TEXT` | NOT NULL |
| `user_id` | `INTEGER` | NOT NULL |
| `milestone_pts` | `INTEGER` | NOT NULL |
| `voucher_code` | `TEXT` | DEFAULT '' |
| `created_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `sqlite_autoindex_weekly_tournament_claims_1` (UNIQUE)

### `weekly_tournament_scores`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 8 · **Indexes:** 2

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `week_key` | `TEXT` | NOT NULL |
| `user_id` | `INTEGER` | NOT NULL |
| `display_name` | `TEXT` | NOT NULL |
| `total_score` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `best_game_key` | `TEXT` | DEFAULT '' |
| `games_played` | `INTEGER` | NOT NULL, DEFAULT 0 |
| `updated_at` | `TEXT` | DEFAULT datetime('now') |
**Indexes:** `idx_tournament_week_score`, `sqlite_autoindex_weekly_tournament_scores_1` (UNIQUE)

### `zalo_zns_logs`
- **Domain:** Platform & Other Modules · **Rows:** 0 · **Columns:** 12 · **Indexes:** 0

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INTEGER` | PK |
| `order_id` | `INTEGER` | - |
| `order_number` | `TEXT` | NOT NULL, DEFAULT '' |
| `event_key` | `TEXT` | NOT NULL |
| `template_id` | `TEXT` | NOT NULL, DEFAULT '' |
| `recipient_phone` | `TEXT` | NOT NULL, DEFAULT '' |
| `recipient_name` | `TEXT` | NOT NULL, DEFAULT '' |
| `rendered_message` | `TEXT` | NOT NULL, DEFAULT '' |
| `delivery_mode` | `TEXT` | NOT NULL, DEFAULT 'queued_local' |
| `status` | `TEXT` | NOT NULL, DEFAULT 'queued' |
| `response_note` | `TEXT` | NOT NULL, DEFAULT '' |
| `created_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |

### `zalo_zns_templates`
- **Domain:** Platform & Other Modules · **Rows:** 4 · **Columns:** 6 · **Indexes:** 1

| Column | Type | Constraints |
| --- | --- | --- |
| `event_key` | `TEXT` | PK |
| `enabled` | `INTEGER` | NOT NULL, DEFAULT 1 |
| `template_id` | `TEXT` | NOT NULL, DEFAULT '' |
| `title_vi` | `TEXT` | NOT NULL, DEFAULT '' |
| `body_preview` | `TEXT` | NOT NULL, DEFAULT '' |
| `updated_at` | `TEXT` | NOT NULL, DEFAULT CURRENT_TIMESTAMP |
**Indexes:** `sqlite_autoindex_zalo_zns_templates_1` (UNIQUE)

