# Changelog — ROAR Coffee / ROAR DOS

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
