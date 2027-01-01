# Changelog — ROAR Coffee / ROAR DOS

## [4.0.0-rc.8-production-verified-candidate] - 2026-12-28 — Super Ultra Prompt 17: Final Engineering Closure & Production Gate
- Tightened `verifyPostgresReadiness()` in `server/supabasePostgres.ts` to require the full `001 → 002 → 003` migration chain in `public.roar_schema_migrations` (`schemaMigrated: false` with explicit missing IDs if partial).
- Updated fallback `replyTo` in `server/email/emailService.ts` from `support@roarcoffee.vn` to `support@inbox.roarcoffee.vn` so root domain MX records remain protected while preserving all 20 bilingual templates (`EM001`–`EM020`) and 11 department mailboxes.
- Hardened legacy `api/webhooks/vietqr.ts` with explicit `mode: 'notification_only_no_ledger_mutation'`, honest un-reconciled alert wording, and HTTP `413` on oversized payloads. Audited all **12/12** `api/**/*.ts` functions (zero SQLite or filesystem writes).
- Tightened Step 12 in `ErpProductionConfigCenterPanel.tsx` to require `!report.productionActivationLocked` and aligned security/acceptance document references to RC8 reports.
- Added `tests/roar-v4-prompt17-rc8-closure.test.ts` (preserving all 69 prior tests), updated `ROAR_PRODUCTION_LIVE_UAT.md` (Flows A–E), `ROAR_GO_LIVE_RUNBOOK.md` (`001 → 002 → 003` + rollback SQL), `ROAR_ONE_TIME_PRODUCTION_SETUP.md`, and published `ROAR_RC8_ACCEPTANCE_REPORT.md`, `ROAR_RC8_BLOCKER_REGISTER.md`, `ROAR_RC8_SECURITY_REPORT.md`, and `ROAR_RC8_DATABASE_REPORT.md`. All 4 commercial flags remain `false` (`productionReady: false`); external CI/PG16/Vercel/payOS/Resend checks are honestly marked `NOT VERIFIED`.
- **RC8 CI Hotfix (Run `52434265242` / Verify job `162201244470`):** Replaced hardcoded `data/roar_coffee.db` paths across all 6 failing test files with `path.resolve(process.env.ROAR_DATA_DIR || 'data', 'roar_coffee.db')`, enriched `scripts/roar-ci-sqlite-fixture.ts` to mount all 20 schema-initializing route registrars (200+ tables), persisted `ROAR_DATA_DIR` via `$GITHUB_ENV` in `.github/workflows/roar-dos-ci.yml`, and added `if: always()` cleanup. Clean-checkout isolated run passes **77/77** (73 existing + 4 Market Bulletin).
- **RC8 Market Bulletin Continuation:** Added bilingual `/ban-tin-thi-truong` and `/ban-tin-thi-truong/:slug` pages reusing `journal_articles`, additive CMS columns (`series`, `workflow_status`, `source_url`, `source_label`, `import_hash`, `qc_note`, `qc_checked_by`, `updated_at`), strict public snapshot allowlist (`cms_edited` stripped from `public/roar-snapshot.json`), idempotent draft-only import (`POST /api/admin/journal/import`), guarded workflow transitions (`POST /api/admin/journal/:id/workflow`), and OG/`NewsArticle` support via existing `/api/og` (**12/12** `api/*.ts`). P02, homepage, shop, ERP, and Vercel Analytics PR #1 remain untouched.
- **RC8 Market Bulletin Final Closure:** Isolated Market Bulletin strictly to `stream = 'market_news'` (zero Journal fallback; honest empty state), added shared helper `shared/editorialStreams.ts`, additive PG migration `004_roar_market_bulletin.sql` + rollback (not executed on prod), durable Vercel PG handlers inside existing `api/production.ts` (`?domain=journal&action=...`, `503` fail-closed when PG unconfigured), dynamic `/sitemap-market.xml` and PG-first `api/og.ts` (`404` + `noindex` on missing/draft, `/en/` locale), explicit `publish_posts` RBAC (not auto-granted to `content_editor`), concurrent-safe `(stream, bulletin_date, ordinal)` import with `confirmRevision` protection, completed `JournalManagerSection.tsx` workflow & Markdown/Word paste UI, and added executable HTTP/persistence/RBAC tests (`tests/roar-v4-market-bulletin-e2e.test.ts`). Version stays `4.0.0-rc.8-production-verified-candidate`; all 4 commercial flags remain `false`.
- **RC8 Prompt 18 — Final Production Setup Preparation:** Hardened `004_roar_market_bulletin.sql` (+ non-destructive rollback) with `market_observations_json` array constraint, `public.roar_editorial_media` metadata table, RLS on both base tables, direct privilege revocation from `PUBLIC`/`anon`/`authenticated`, and `security_barrier` view `public.roar_editorial_articles_public` excluding internal columns. Separated core (`001→002→003`) vs editorial (`001→002→003→004`) readiness in `server/supabasePostgres.ts`, `scripts/roar-pg-migrate.ts`, `scripts/roar-pg-integration-check.ts`, and `.github/workflows/roar-dos-ci.yml`. Added private `editorial/` cover upload/delivery routes inside `api/production.ts` (preserving **12/12** `api/**/*.ts` budget), multi-instrument `normalizeMarketObservations()`, 10-row `editorialReadiness` matrix in the 12-step `ErpProductionConfigCenterPanel.tsx`, `ROAR_DAILY_EDITORIAL_OPERATIONS.md`, and `tests/roar-v4-prompt18-readiness.test.ts` (**85/85** tests pass, `security:scan` 0 findings / 972 files, `tsc --noEmit` & `vite build` pass). Commercial flags remain `false`; live PG 16/Playwright/Vercel remain unverified in container.
- **RC8 Prompt 19 — CI Final Closure:** Fixed `SQLSTATE 25P02` in `scripts/roar-pg-integration-check.ts` with `expectPermissionDeniedInSavepoint()` (`SAVEPOINT` / `ROLLBACK TO SAVEPOINT` / `RELEASE SAVEPOINT`, exact `42501` only). Confirmed green in external CI run **`53069310894`** (2/2 jobs SUCCESS, 86/86 tests PASS).
- **RC8 Prompt 20 — Final Engineering Closure & Commercial Readiness:** Cleared **all 6 HIGH** CI advisories (17 → **6 residual: 0 critical, 0 high, 5 moderate, 1 low**) via `firebase@13.5.1` (`@grpc/grpc-js@1.14.7`), `ws@8.23.4`, `unzipper@0.12.5` (live `exceljs` XLSX roundtrip verified), `@isaacs/nonrecursive-glob-match@1.1.15`, and `minimatch@11.0.33` while keeping sole `bun.lock` and **12/12** Vercel functions. Added pure `buildEditorialSharePacket(...)` (`shared/editorialStreams.ts`) and compact manual Facebook share controls (`JournalManagerSection.tsx`) for `/ban-tin-thi-truong` & `/journal` (no auto-publishing, no fabricated market data). Aligned `.env.example` (`ROAR_EDITORIAL_EDITORS`/`PUBLISHERS`, `EMAIL_REPLY_TO=support@inbox.roarcoffee.vn`), Setup Center Step 1 & `ROAR_ONE_TIME_PRODUCTION_SETUP.md` (reuse existing Supabase before creating new), `ROAR_PRODUCTION_BLOCKERS.json`, `docs/roar-v4-status.json`, `ROAR_RC8_SECURITY_REPORT.md`, `ROAR_RC8_BLOCKER_REGISTER.md`, and `ROAR_RC8_ACCEPTANCE_REPORT.md`. Added `tests/roar-v4-prompt20-closure.test.ts` (**91/91** tests target). `productionReady: false`; all 4 commercial flags remain `false`.



## [4.0.0-rc.7-production-candidate] - 2026-12-26 — Ultra Prompt 16: CI Recovery, Database Integrity & Final Release Candidate
- Fixed PostgreSQL 16 CI integration harness (`scripts/roar-pg-integration-check.ts`) to match the real production schema without weakening constraints: supplied `window_start` (`NOT NULL`) on `roar_rate_limits`, used `BIGINT` IDs and all required `NOT NULL` columns (`customer_phone`, `shipping_address`, `subtotal`) on `roar_orders`, validated both `id` and numeric `version` on `roar_schema_migrations` (`001`/`002`/`003`), added a restricted non-superuser RLS probe (`roar_ci_rls_probe`), guaranteed `ROLLBACK` before release (`runInRollbackTx`), and added an isolated-target safety guard (`isSafeTestTarget`).
- Fixed missing `data/roar_coffee.db` failure in CI `verify` job by adding a deterministic synthetic SQLite CI fixture builder (`scripts/roar-ci-sqlite-fixture.ts`, `npm run db:ci-fixture`) that runs inside an isolated temp `ROAR_DATA_DIR`, guarded `server/snapshot.ts` (`ROAR_CI_SYNTHETIC_FIXTURE=true`) so repo snapshots are never overwritten, honored `ROAR_DATA_DIR` in `scripts/roar-pg-migrate.ts`, and kept `db:validate`, `db:reconcile`, `pg:validate`, and `pg:migrate` mandatory without `continue-on-error`.
- Hardened `POST /api/payment/reconcile` in `api/production.ts` so unrecognized remote payOS statuses preserve `provider_unknown` (HTTP `409` `provider_status_unrecognized` + audit event) instead of falling through to `failed`. Aligned `ROAR_PAYMENT_RECOVERY_GUIDE.md` and `ROAR_PAYOS_INTEGRATION_GUIDE.md` to document exact `{ paymentId }` input.
- Strengthened `scripts/roar-secret-scan.ts` to detect prohibited operational DB/export/key/env files (`*.db`, `*.sqlite`, `*.dump`, `*.bak`, `*.pem`, `*.key`, `data/roar-cms-snapshot.json`, `data/erp/`, `data/tts-cache/`, real `.env` files) across the entire repository and Git tracked files (`git ls-files`), not only under `public/`.
- Added `tests/roar-v4-prompt16-ci-recovery.test.ts` covering version sync, reconciliation lock safety, PG script schema assertions, CI workflow mandates, repo-wide artifact scanning, and positive/negative synthetic SQLite fixture checks. Kept `productionReady: false` and all 4 activation flags `false`; live GitHub Actions rerun and PostgreSQL 16 execution remain pending push to GitHub.

## [4.0.0-rc.6-production-freeze] - 2026-12-26 — Ultra Prompt 15: Final Security, Data Protection & Production Release Freeze
- Replaced denylist snapshot sanitization with an explicit table-and-field allowlist (`PUBLIC_SNAPSHOT_FIELD_ALLOWLIST`, `PUBLIC_SITE_SETTING_KEYS`) in `server/snapshot.ts` and regenerated `public/roar-snapshot.json` (eliminated `admin@roarcoffee.vn`, `created_by`, `safety_notes`, `wallet_approval_mode`, and internal flags).
- Hardened `.gitignore` to exclude private SQLite databases (`data/*.db`, `data/*.sqlite`), full CMS backups (`data/roar-cms-snapshot.json`), `data/tts-cache/`, `data/erp/`, and key/dump files.
- Added automated secret & public-snapshot allowlist scanner (`scripts/roar-secret-scan.ts`, `npm run security:scan`) integrated into `.github/workflows/roar-dos-ci.yml`.
- Applied non-breaking transitive dependency overrides (`cross-spawn@7.1.2`, `websocket-driver@0.8.3`), reducing `bun audit` from **13 (1 critical, 7 high)** to **7 (0 critical, 2 high, 4 moderate, 1 low)**.
- Added PostgreSQL 16 CI integration harness (`scripts/roar-pg-integration-check.ts`, `postgres-integration` job in `.github/workflows/roar-dos-ci.yml`) and free external email retry scheduler (`.github/workflows/roar-email-drain.yml`, gated off by default).
- Upgraded Production Configuration Center (`ErpProductionConfigCenterPanel.tsx`) to the unified **12-step setup wizard** with clear status labels (`Not Configured`, `Verification Pending`, `Verified`, `Failed`, `Disabled`).
- Added freeze deliverables: `ROAR_ONE_TIME_PRODUCTION_SETUP.md`, `ROAR_FINAL_SECURITY_REPORT.md`, `ROAR_RELEASE_FREEZE_REPORT.md`, and `ROAR_PRODUCTION_BLOCKERS.json`. Commercial activation remains locked (`productionReady: false`).

## [4.0.0-rc.5-vercel-candidate] - 2026-12-26 — Prompt 14: Final Blocker Resolution & Production Configuration
- Fixed `firebase_uid` column-before-index ordering in `supabase/migrations/002_roar_prompt13_hardening.sql` and added versioned idempotent `supabase/migrations/003_roar_prompt14_remediation.sql` (+ non-destructive rollback) with `BIGSERIAL` sequence sync and static chain validation in `scripts/roar-pg-migrate.ts`.
- Locked `'provider_unknown'` inside `uq_roar_payments_one_active_payos` and `reservePaymentIntentAtomic`, and added admin-only `POST /api/payment/reconcile` (never overwrites `paid` intents).
- Enforced full applicable production acceptance gates (`offlineCommercialAllowed`) on `cod`, `manual_bank_transfer`, and `b2b_credit`.
- Added authenticated unified PostgreSQL checkout (`POST /api/checkout`), reply/forward endpoint (`POST /api/email/reply`), and immediate awaited leased email delivery (`claimOutboxById`) while keeping `api/**/*.ts` at **12/12**.
- Added `sanitizeSnapshotForPublic(...)` in `server/snapshot.ts` and regenerated `public/roar-snapshot.json` to remove inbox PII, actor emails, internal logs, and webhook URLs.
- Added `tests/roar-v4-prompt14-final.test.ts` and updated Prompt 13 mock SQL predicate; full test suite passes **58/58**.

## [4.0.0-rc.5-vercel-candidate] - 2026-12-25 — Prompt 13: Final Production Hardening & Go-Live Preparation
- Added `supabase/migrations/002_roar_prompt13_hardening.sql` & rollback: durable payment intent states (`creating`, `provider_unknown`, `overpaid`), partial unique active payOS link index, tenant/company scoping columns, Firebase UID binding, outbox lease recovery columns, and `roar_rate_limits`.
- Hardened `api/production.ts` with full `evaluateProductionStatus(...)` gate enforcement, strict provider/currency allowlists, durable intent reservation before payOS calls, distributed PG rate limiting, payOS `confirm-webhook` probe handling (`orderCode: 123`), department mailbox RBAC, and `GET`/`POST` `/api/email/drain`.
- Hardened `server/repositories/pgRepositories.ts` with consistent `tenant_id` + `company_id` scoping across every query (including admins) and stale outbox job recovery.
- Upgraded Production Configuration Center into a guided 10-step setup wizard (`ErpProductionConfigCenterPanel.tsx`) with dashboard links, copyable variable names/non-secret values, and zero secret exposure.
- Added Vercel Cron (`0 2 * * *` Hobby daily limit documented honestly) targeting `/api/email/drain`.
- Removed hardcoded `verified` flags for pricing, refund, and auth gates in `src/lib/productionGates.ts`.
- Added 6 operational go-live guides (`ROAR_PRODUCTION_FINAL_SETUP.md`, `ROAR_PRODUCTION_OWNER_CHECKLIST.md`, `ROAR_PRODUCTION_LIVE_UAT.md`, `ROAR_PAYMENT_RECOVERY_GUIDE.md`, `ROAR_EMAIL_QUEUE_OPERATING_GUIDE.md`, `ROAR_GO_LIVE_RUNBOOK.md`) and `tests/roar-v4-prompt13-hardening.test.ts`.

## [4.0.0-rc.1-vercel] - 2026-12-22 — Mega Master Prompt 07: Security, Experience, Commercial, Ecosystem & Vercel RC1
*ROAR Coffee – Khơi bản lĩnh. Đậm chất riêng. / Igniting Courage. Defining Character.*

### Beta 2 — Security & Reliability (`4.0.0-beta.2-reliability`)
- Fixed cross-tenant lifecycle read check (`GET /api/erp/orders/:orderCode/lifecycle`), scoped `GET /api/erp/price-lists` items to authorized list IDs, enforced tenant/company scope checks on `POST /api/erp/inventory/adjust`, and stopped trusting client `x-tenant-id` / `x-company-id` headers in legacy `POST /api/orders` idempotency.
- Consolidated `api/gift/digital-cards/{issue,lookup}.ts` into `api/gift/digital-cards.ts` and `api/system/operating-mode.ts` into `api/health.ts?view=operating-mode`, reducing Vercel serverless functions from **13 → 11** (within Hobby's **12-function cap**) with backward-compatible `vercel.json` rewrites.
- Hardened Digital Gift Cards with 128-bit CSPRNG `accessToken` separation (SHA-256 hashed at rest, timing-safe check), non-email-only authentication, expiry, revocation, and explicit `hasPaymentValue: false` disclosure (`src/lib/giftCardPreviewRepository.ts`).
- Upgraded `src/lib/dataAccessLayer.ts` with typed repository interfaces across all 8 priority domains, 4 runtime adapters, and live capability probing (`probeRuntimeCapabilities`).
- Documented exact live `bun audit` output (**13 transitive advisories**: 1 critical Windows-only, 7 high, 4 moderate, 1 low) in `docs/ROAR_V4_DEPENDENCY_AUDIT.md`.

### Beta 3 — ROAR Customer Experience (`4.0.0-beta.3-experience`)
- Created unified `src/lib/roarPim.ts` covering all 13 ROAR product families directly from Master Catalog (`green_bean` marked `inquiry_only`, zero fake stock/reviews).
- Added reusable collection primitives in `src/components/collection/index.tsx` and connected `RelatedProducts` to `RoastedCollectionLandingPage.tsx` (preserving all 9 exact catalog images, 3×3 layout, and multi-product discount estimator).
- Added deterministic 10-input rule-based Taste Profile engine (`src/lib/coffeePersonalizationEngine.ts`) requiring no `GEMINI_API_KEY`.

### Beta 4 — Commercial Management (`4.0.0-beta.4-commercial-management`)
- Created `src/lib/commercialManagement.ts` unifying all 14 sales channels onto the Unified Order Engine, transparent Coffee Shop unit-economics calculator (separating Master Data vs user assumptions), and AOP `plan`/`actual`/`forecast`/`scenario` layer types.

### Beta 5 — Digital Ecosystem (`4.0.0-beta.5-ecosystem`)
- Created `src/lib/digitalEcosystemRegistry.ts` unifying Social OS (4 channels, 7 series, manual approval enforced), DAM catalog (9 verified official `public/assets/...` files), and 8 RBAC-scoped read-only AI Command Center modes.

### RC 1 — Vercel Release Candidate (`4.0.0-rc.1-vercel`)
- Upgraded System Health Center tab in `UnifiedOperationsPanel.tsx` into a read-only **Production Activation Center** (`productionActivationLocked: true`, `productionReady: false`, git commit note, Vercel 11/12 cap, deferred services, ecosystem summary).
- Added `tests/roar-v4-rc1-vercel.test.ts` — full suite passes **32 / 32** tests.

## [4.0.0-beta.1-pilot] - 2026-12-21 — Mega Upgrade: Integrity + Vercel Stable + Intelligence + Business Pilot
*ROAR Coffee – Khơi bản lĩnh. Đậm chất riêng. / Igniting Courage. Defining Character.*

### Alpha 5 — Business Integrity (`4.0.0-alpha.5-integrity`)
- **B01 Unified Lifecycle Parity**: Wired legacy `POST /api/orders` checkout transaction in `server.ts` into `registerOrderInCanonicalLifecycle(...)` so every Website/Affiliate order records canonical lifecycle, event log, and transactional outbox entries without breaking any existing checkout feature.
- **B02 Authorization Hardening & Split SoD**: Derived `tenantId`, `companyId`, `customerRole`, and channel strictly from verified session + live SQLite `users` row for non-admin callers on `POST /api/unified/orders` and `POST /api/pricing/calculate`. Enforced tenant/company scoping on both read and write ERP routes. Split independent permissions: `approve_credit_limit`, `approve_sku_cost`, `manage_price_list`, `approve_promotion` (no longer implied by `view_financial_reports` or `adjust_stock`).
- **B03 Approved Pricing Engine**: Removed hardcoded 10%/5%/7% channel discounts. Added versioned, approved `roar_price_lists`, `roar_price_list_items` (volume tiers), and `roar_trade_policies` tables + APIs. Defaults to base catalog with `0%` discount when no approved policy exists.
- **B04 B2B Credit Hardening**: Enforced credit account ownership (`customer_user_id === userId` unless authorized admin, returning `403`), added Credit Hold (`409`), order `due_date`, Aging buckets, Credit Notes (`roar_credit_notes`), and Statement API.

### Alpha 6 — Vercel Stable (`4.0.0-alpha.6-vercel-stable`)
- **C02 Cloud Preview Data Adapter**: Added `src/lib/dataAccessLayer.ts` explicitly separating `sqlite`, `firebase_preview`, `static_snapshot`, and `demo_isolated`.
- **C04 Digital Gift Card Privacy & Rate Limiting**: Redacted `recipient_email`, `recipient_contact`, and `voice_note_data` on unverified lookups (`api/gift/digital-cards/lookup.ts`), added per-IP rate limiting on issue/lookup, and kept Firestore default-deny rules intact.
- **C05 CI Expansion**: Added `bun run smoke:vercel` to `.github/workflows/roar-dos-ci.yml`.
- **C06 System Health Center**: Added zero-secret `GET /api/system/health-center` and UI tab in `UnifiedOperationsPanel.tsx`.

### Alpha 7 — ROAR Intelligence (`4.0.0-alpha.7-intelligence`)
- **D01–D04 Intelligence & AI Copilot**: Added `GET /api/erp/intelligence/summary` (role-scoped Executive AOP/Actual/Variance via `roar_aop_targets`, Coffee Intelligence, Marketing Intelligence — zero fake KPIs, zero auto-publish/paid ads) and `POST /api/erp/intelligence/copilot` (read & propose only, uses server-side `GEMINI_API_KEY`, honest `aiConfigured: false` fallback when missing).

### Beta 1 — Business Pilot (`4.0.0-beta.1-pilot`)
- Added isolated 22-step E2E Business Pilot test (`tests/roar-v4-beta1-pilot.test.ts`) and Integrity test (`tests/roar-v4-alpha5-integrity.test.ts`). Total automated tests: **27/27 passing**.
- Added `docs/ROAR_V4_BUSINESS_PILOT_REPORT.md`, `docs/ROAR_V4_AI_CAPABILITY_MATRIX.md`, and `docs/ROAR_V4_DEPLOYMENT_VERIFICATION.md`.

## [4.0.0-alpha.4-unified] - 2026-12-21 — Alpha 4 Unified Business Operations & Application Integration
*ROAR Coffee – Khơi bản lĩnh. Đậm chất riêng. / Igniting Courage. Defining Character.*

### Unified Order Engine, Idempotency & State Machine
- Added canonical order state machine (`Draft → Pending → Confirmed → Reserved → Processing → Shipped → Delivered → Completed`, exceptions `Cancelled`, `Returned`, `Partially Returned`, `Refunded`, `Partially Refunded`) stored in `roar_order_lifecycle` while preserving backward-compatible SQLite CHECK constraint on `orders.order_status`.
- Added `POST /api/unified/orders`, `GET /api/erp/orders/unified`, and `GET /api/erp/orders/:orderCode/lifecycle` with scoped, conflict-detecting transactional idempotency (`409` on owner/tenant/company/payload mismatch).
- Hardened `POST /api/orders` idempotency in `server.ts` to verify `owner_scope`, `tenant_id`, `company_id`, `request_hash`, and `response_json` (`409` on conflict, no silent swallow of keyed writes).
- Fixed duplicate-SKU & mixed `productId`/`sku` cart aggregation before stock verification.

### Unified Payment, Inventory WMS, B2B Credit & Verified Costing
- Enhanced payment ledger (`cash`, `cod`, `bank_transfer`, `vietqr`, `wallet`, `points`, `b2b_credit`, `mixed`), partial payments, overpayment guard (`409`), full/partial refunds, and blocked payments on cancelled/returned/refunded orders (`409`).
- Added `roar_inventory_positions` & `roar_inventory_adjustments` (`physical`, `reserved`, `available`, `in_transit`, `damaged`, `quarantine`, `returned`), coffee units (`g|kg|pack|box|carton|gift_set`), and QC disposition (`restock|quarantine|damaged`) on returns.
- Added `roar_b2b_credit_accounts` with credit limit enforcement and automatic release on cancellation.
- Added append-only `roar_sku_cost_history` (never infers COGS from retail price; displays `"Chưa có dữ liệu giá vốn"` when absent).

### RBAC Segregation of Duties, Real UI Integration & Vercel Honesty
- Enforced live SQLite granular SoD RBAC (`confirm_order`, `reserve_inventory`, `issue_inventory`, `record_payment`, `approve_refund`, `complete_order`, `adjust_stock`, `view_financial_reports`) plus company scope check (`403`).
- Added lazy-loaded `src/components/UnifiedOperationsPanel.tsx` mounted in `AdminCmsPage` and `RoarErpPage` connecting live SQLite APIs (10-group Cockpit, Lifecycle workflow, WMS & Verified COGS, 19-group Master Data & Quote Calculator, B2B Credit).
- Upgraded `src/components/OperatingModeBadge.tsx` with honest `Offline` and `Unknown` states when backend is unreachable or returns static HTML rewrites (e.g., Vercel).
- Added `tests/roar-v4-alpha4-unified.test.ts` and updated `tests/roar-v4-alpha3-stable.test.ts` for SoD RBAC & state machine rules.
- Added `docs/ROAR_V4_FEATURE_INTEGRATION_MATRIX.md`, `docs/ROAR_V4_VERCEL_COMPATIBILITY_MATRIX.md`, and `docs/ROAR_V4_ORDER_STATE_MACHINE.md`.

## [4.0.0-alpha.3-stable] - 2026-12-20 — Alpha 3 Stable Operating Release
*ROAR Coffee – Khơi bản lĩnh. Đậm chất riêng.*

### CI/CD & Dependencies
- Fixed `.github/workflows/roar-dos-ci.yml` to use Bun (`oven-sh/setup-bun@v2` + `bun install --frozen-lockfile`) matching the repository's single `bun.lock` (eliminating the `Setup Node.js 22` / `cache: 'npm'` failure).
- Added native `better-sqlite3` Node 22 ABI check, read-only DB validate/reconcile, Firestore rules lint, `bun audit`, and Node 22 start-path import check to CI.
- Removed vulnerable direct dependency `xlsx@0.18.5` completely and migrated all 32 spreadsheet callers to lazy-loaded `src/lib/spreadsheetService.ts` backed by `exceljs` with ESM/CJS/UMD Workbook interop.
- Updated `vite.config.ts` (`manualChunks: vendor-exceljs`, `optimizeDeps.include: ['exceljs']`) to prevent Vite dev/prod `default` export errors.

### Operations, Master Data & E2E Integrity
- Added `server/services/roarDomainServices.ts` & `server/services/registerAlpha3StableRoutes.ts` directly on SQLite (no deferred external infra required):
  - `GET /api/system/operating-mode` distinguishing `preview`, `demo`, and `operating` modes (zero secrets leaked).
  - `GET /api/system/health-deep`, `GET /api/master-data/summary` (19 groups + Source of Truth), `GET /api/master-data/consistency`.
  - `POST /api/pricing/calculate` (server-authoritative quote; flags missing COGS as `unknown_not_inferred`).
  - `POST /api/erp/orders/:orderCode/workflow` (least-privilege RBAC, transactional confirm/reserve/issue/payment/complete/cancel/return with duplicate prevention).
  - `GET /api/erp/reconciliation/live` (live revenue, payments, loyalty liability, outbox).
- Added persistent SQLite `roar_order_idempotency` check/record inside `POST /api/orders` in `server.ts`.
- Added safe non-destructive `scripts/roar-db-cli.ts` (`inspect`, `validate`, `reconcile`, `backup`).
- Added `src/components/OperatingModeBadge.tsx` inside `AdminCmsPage` and `RoarErpPage` headers.

### Security & Testing
- Removed hardcoded demo passwords from `README.md` (`0` remaining plaintext matches across `README.md`, `docs/`, `src/`, `server/`).
- Enforced least-privilege `requireAdminPermission` middleware on all new admin routes (`401`/`403` verified).
- Added `tests/roar-v4-alpha3-stable.test.ts` covering the full 12-step E2E order lifecycle via real Express HTTP API + cloned isolated SQLite DB, ExcelJS Unicode/formula/signature safety, Operating Modes, and CI policy (`23/23` total tests passing).
- Added `docs/ROAR_V4_DEFERRED_SERVICES.md` and updated roadmap, test report, production readiness (`productionReady: false`), execution state, status JSON, and README.

## [4.0.0-alpha.2] - 2026-12-20 — Secure Enterprise Data Foundation
### Security
- Removed all hardcoded plaintext demo passwords from client bundles, UI autofill buttons, and server defaults (`0` remaining matches).
- Hardened `resolveEffectiveAdminPermissions` to strict deny-by-default.
- Enforced `AUTH_SECRET >= 32` characters in production, added `AUTH_SECRET_PREVIOUS` key rotation, and registered session revocation hook via SQLite `revoked_session_jtis`.
- Migrated ERP bearer sessions to persistent SHA-256-hashed SQLite `erp_sessions` table with logout revocation.
- Replaced long-lived `?token=` query parameter on `/api/erp/realtime/stream` with 60s single-use tickets (`erp_sse_tickets`).
- Added centralized `src/lib/excelSecurity.ts` bounds and formula-injection guards.

### Data & Engineering
- Generated live SQLite Data Dictionary (`docs/ROAR_V4_DATA_DICTIONARY.md`).
- Added target PostgreSQL core schema (`db/migrations/postgresql/0001_roar_dos_v4_core.sql`).
- Added non-destructive ERP JSON dry-run migration inspector (`scripts/migrate-erp-json-dryrun.ts`).
- Added GitHub Actions CI workflow (`.github/workflows/roar-dos-ci.yml`).
- Added `tests/roar-v4-alpha2.test.ts` and `src/lib/appVersion.ts`.

## [4.0.0-alpha.1] - 2026-12-20 — Audit Baseline & Edge Hardening
- Completed initial system audit, feature inventory, risk register, and baseline docs.
- Hardened AI endpoints, security headers (`vercel.json`), and print DOM sanitization (`src/lib/printDocuments.ts`).
- Added `tests/roar-v4-baseline.test.ts` (10/10 passing).
