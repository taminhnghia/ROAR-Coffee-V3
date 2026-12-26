# ROAR DOS 4.0 — RC7 Acceptance Report (`4.0.0-rc.7-production-candidate`)

**Date:** 2026-12-26  
**Repository:** `https://github.com/taminhnghia/ROAR-Coffee-V3.git`  
**Production Domain:** `https://roarcoffee.vn`  
**Previous Version:** `4.0.0-rc.6-production-freeze`  
**Baseline Commit (external GitHub repo):** `7890c6c47f3cfd39a21e01fe5adb91eabda85f38`  
**Failed CI Run Targeted:** `51938822728`  
**Production Ready:** **`false`** (`commercialActivationLocked: true`, all 4 activation flags `false`)

## 1. Fixes Applied for CI Run `51938822728`
1. **PostgreSQL 16 Integration Harness (`scripts/roar-pg-integration-check.ts`)**
   - Supplied required `window_start` (`NOT NULL`) on `roar_rate_limits` rollback probe without weakening the production constraint.
   - Aligned `roar_orders` fixture with real production schema (`BIGINT` id instead of string sentinel, plus `customer_phone`, `shipping_address`, `subtotal`) and paired synthetic `roar_customers` row.
   - Fixed `roar_schema_migrations` ledger assertion to verify both `id` and numeric `version` for all 3 migrations (`001_roar_production_schema:202612240001`, `002_roar_prompt13_hardening:202612250002`, `003_roar_prompt14_remediation:202612260003`).
   - Added restricted non-superuser RLS probe (`roar_ci_rls_probe NOLOGIN NOBYPASSRLS`) verifying row isolation on all 6 core tables (`roar_customers`, `roar_orders`, `roar_payments`, `roar_payment_ledger`, `roar_email_outbox`, `roar_rate_limits`).
   - Wrapped probe operations in `runInRollbackTx` (guaranteed `ROLLBACK` before release) and added `isSafeTestTarget` rejecting non-local/managed hosts unless explicitly opted in.
2. **Synthetic SQLite CI Fixture (`scripts/roar-ci-sqlite-fixture.ts`, `npm run db:ci-fixture`)**
   - Resolved `[roar-db-cli] Database not found: data/roar_coffee.db` in CI without committing private operational databases into Git.
   - Creates an isolated SQLite DB under temp `ROAR_DATA_DIR`, refuses to write into repo `data/`, guards `server/snapshot.ts` (`ROAR_CI_SYNTHETIC_FIXTURE=true`) so repo snapshots are never read or overwritten, and seeds deterministic idempotent synthetic records matching exact `server/db.ts` columns (`unit_price_vnd`, `line_total_vnd`, `awaiting_payment`).
   - Also fixed cold-start schema ordering by including `low_stock_threshold INTEGER NOT NULL DEFAULT 15` directly in `CREATE TABLE IF NOT EXISTS products` (`server/db.ts`).
   - Updated `.github/workflows/roar-dos-ci.yml` to run `db:ci-fixture`, `db:validate`, `db:reconcile`, `pg:validate`, and `pg:migrate` inside a temp directory with zero `continue-on-error` on DB checks.
3. **Payment Reconciliation Safety (`api/production.ts`)**
   - Fixed unrecognized remote payOS statuses falling through to `'failed'`. Unrecognized statuses now preserve `provider_unknown`, log audit event `payment_reconcile_unrecognized_status`, and return HTTP `409` (`provider_status_unrecognized`).
   - Aligned `ROAR_PAYMENT_RECOVERY_GUIDE.md` and `ROAR_PAYOS_INTEGRATION_GUIDE.md` with exact `{ "paymentId": "<uuid>" }` request contract.
4. **Repo-Wide Artifact & Secret Scanner (`scripts/roar-secret-scan.ts`)**
   - Extended prohibited-artifact detection beyond `public/` to the entire repo and Git tracked files (`git ls-files`), catching `*.db`, `*.sqlite`, `*.sqlite3`, `*.dump`, `*.bak`, `*.pem`, `*.key`, `data/roar-cms-snapshot.json`, `data/erp/`, `data/tts-cache/`, and real `.env` files (while permitting `.env.example` and allowlisted `public/roar-snapshot.json`).

## 2. Environment Verification Matrix (Honest Status)
| Layer | Status | Evidence / Blocker |
|---|---|---|
| **Local Container — Typecheck (`tsc --noEmit`)** | **Verified** | 0 errors |
| **Local Container — Production Build (`vite build`)** | **Verified** | Built cleanly |
| **Local Container — Automated Tests (`npm test`)** | **Verified (69/69)** | 0 failed, 0 skipped (includes Prompt 16 positive + negative SQLite corruption checks) |
| **Local Container — Synthetic CI Pipeline** | **Verified** | Temp `ROAR_DATA_DIR`: `db:ci-fixture`, `db:validate`, `db:reconcile`, `pg:validate`, `pg:migrate` pass; `public/roar-snapshot.json` untouched |
| **Local Container — Security & Snapshot Scan** | **Verified** | `0` findings (`npm run security:scan`) |
| **Local Container — Dependency Audit (`bun audit`)** | **7 Residual (0 Critical)** | 2 high (`@grpc/grpc-js@1.9.16`, `unzipper@0.10.14`), 4 mod, 1 low; no breaking major overrides forced |
| **Local Container — Vercel Budget & Lockfile** | **Verified** | `12/12` functions under `api/`, sole lockfile `bun.lock` |
| **Local Container — Dev Server Smoke Checks** | **Verified** | `/api/health` 200, `/api/production/status` 200 locked, protected endpoints 401 |
| **GitHub Actions — `verify` Job** | **Pending Push & Rerun** | Container has no `.git` metadata; push RC7 to GitHub to execute live |
| **GitHub Actions — `postgres-integration` (PG 16)** | **Pending Push & Rerun** | Container has no `psql`/`postgres`/`docker`/`TEST_PG_URL`; **`livePostgresExecuted: false`** |
| **Vercel Deployment** | **Pending** | Deploy after GitHub Actions passes |
| **Live Production Acceptance (`roarcoffee.vn`)** | **Locked (`false`)** | Pending Supabase PG + Storage, payOS live, Resend DNS/webhooks, residual advisory sign-off, UAT & owner approval |

## 3. Next Owner Actions
1. Push `4.0.0-rc.7-production-candidate` to GitHub and verify **both** CI jobs pass on a fresh run (replacing `51938822728`).
2. Confirm no tracked `data/*.db` or `data/roar-cms-snapshot.json` files remain in Git (`security:scan` now fails if any remain tracked).
3. Follow `ROAR_ONE_TIME_PRODUCTION_SETUP.md` (Steps 1–12) to provision services once, verify live UAT, formally review the 7 residual advisories, and unlock commercial flags only after owner approval.
