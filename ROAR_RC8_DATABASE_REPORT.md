# ROAR DOS 4.0 — RC8 Database Architecture & Write-Path Audit Report

**Version:** `4.0.0-rc.8-production-verified-candidate`  
**Date:** 2026-12-28  
**Production Target:** Supabase PostgreSQL (pooled via `pg`, `max: 3` on serverless)  
**Local Dev / Demo / CI Only:** SQLite (`better-sqlite3`, isolated `ROAR_DATA_DIR`)  
**Live PostgreSQL 16 Executed in Container:** **`false`** (`NOT VERIFIED` — awaiting GitHub Actions `postgres-integration` rerun & Supabase provisioning)

## 1. Migration Chain (`001 → 002 → 003`)
| Migration | Version | Purpose | Rollback | Static Check | Live PG 16 |
|---|---|---|---|---|---|
| `supabase/migrations/001_roar_production_schema.sql` | `202612240001` | Core normalized schema, FKs, unique keys, RLS | Full backup restore | **Passed** | **NOT VERIFIED** |
| `supabase/migrations/002_roar_prompt13_hardening.sql` | `202612250002` | `firebase_uid` column-before-index, tenant/company scope, `provider_unknown`, `roar_rate_limits`, outbox leases | `002_roar_prompt13_rollback.sql` | **Passed** | **NOT VERIFIED** |
| `supabase/migrations/003_roar_prompt14_remediation.sql` | `202612260003` | Idempotent remediation + `BIGSERIAL` sequence synchronization | `003_roar_prompt14_rollback.sql` | **Passed** | **NOT VERIFIED** |

**RC8 Hardening Applied:** `verifyPostgresReadiness()` in `server/supabasePostgres.ts` now enforces that **all 3 migration IDs** exist in `public.roar_schema_migrations`. Partial migration (e.g., `001` only) returns `schemaMigrated: false` with the exact missing migration IDs listed.

## 2. Production Write-Path & Temporary Filesystem Audit
### Vercel Serverless Functions (`api/**/*.ts` — **12 / 12**)
- **Result:** **CLEAN.** Zero `api/*.ts` files import `better-sqlite3`, `server/db.ts`, or call `fs.writeFile*`.
- **Commercial Transactions (`api/production.ts`):** Unified checkout (`/api/checkout`), payOS intent creation/cancellation/reconciliation, atomic webhook settlement, email send/reply/drain, and production probes require `SUPABASE_DB_URL` (PostgreSQL). When absent, fail-closed HTTP `503` (`db_persistence_required`).
- **Legacy Alert Webhook (`api/webhooks/vietqr.ts`):** Explicitly marked `mode: 'notification_only_no_ledger_mutation'`. Dispatches admin alerts only; never marks orders paid or writes to SQLite/disk.
- **Digital Gift Card Preview (`api/gift/digital-cards.ts`):** Preview-only non-monetary card records (`hasPaymentValue: false`).

### Express Server Modules (`server/`) — Local Filesystem Writes Identified
| File | What It Writes | Runtime Scope | Production / Vercel Safety |
|---|---|---|---|
| `server/db.ts` (`ACTIVE_DATA_DIR`) | Local SQLite DB (`data/roar_coffee.db`) | Dev, Demo, CI synthetic fixture only | Forbidden for commercial production transactions (`resolvePrimaryWriteSource` returns `unconfigured_production` on `VERCEL=1` / `NODE_ENV=production` without PG). |
| `server/snapshot.ts` | `data/roar-cms-snapshot.json`, `public/roar-snapshot.json` | Local dev CMS auto-sync | Read-only static fallback on Vercel; disabled during `ROAR_CI_SYNTHETIC_FIXTURE=true`. Explicit field/table allowlist enforced on `public/roar-snapshot.json`. |
| `server/gemini.ts` | `data/tts-cache/*` | Best-effort TTS audio disk cache | Non-transactional, safe ephemeral cache (re-generated on miss; never stores customer/order data). |

### Module Persistence Readiness Summary
- **Commercial Checkout, Orders, Payments, Payment Ledger, Receivables, Email Outbox, Rate Limiting, Audit:** Implemented on PostgreSQL repositories (`server/repositories/pgRepositories.ts`) behind `api/production.ts` and `supabase/migrations/001..003`.
- **Legacy Local ERP/POS/CRM/WMS/CMS Express Routes (`server.ts`, `server/services/*`, `serverOpsPosRoutes.ts`):** Run on SQLite for local dev, automated tests, and demo preview. Do **not** expose Express SQLite mutations as Vercel production commercial endpoints; commercial go-live transactions must flow through PostgreSQL-backed routes once `ROAR_PRIMARY_DB=postgresql` and migrations `001–003` are verified live.

## 3. Backup & Disaster Recovery Verification Rules
- **Local / CI Validation:** `scripts/roar-ci-sqlite-fixture.ts` (`npm run db:ci-fixture`) creates isolated synthetic SQLite data in temp `ROAR_DATA_DIR`; `db:validate` and `db:reconcile` verify integrity, foreign keys, unique SKUs, non-negative stock/wallet/points, and zero orphan order items (with negative tests verifying corruption fails non-zero).
- **Production PG Backup & Restore Drill (Pending Owner Execution):**
  1. Never test restoration against production.
  2. Export backup via Supabase automated backups / `npm run pg:backup` to private encrypted storage.
  3. Restore into an **isolated staging** PostgreSQL instance.
  4. Reconcile row counts, `orders.total` sum, `roar_payment_ledger` capture/refund totals, `roar_inventory_positions` quantities, and `roar_points_ledger` net balances via `npm run pg:reconcile`.
  5. Record staging drill evidence before setting `ROAR_BACKUP_RESTORE_VERIFIED=true`.
