# ROAR DOS 4.0 — One-Time Production Setup Guide

**Version:** `4.0.0-rc.8-production-verified-candidate`  
**Production Domain:** `https://roarcoffee.vn`  
**Repository:** `https://github.com/taminhnghia/ROAR-Coffee-V3.git`  
**Principle:** *Code First → Services Last → One-Time Setup → Go Live*

> Never place real API keys, passwords, or secrets in Git, client `VITE_*` variables, or public documents.

## Step 1 — Database & Migrations (Supabase PostgreSQL)
1. Check and **reuse any existing Supabase PostgreSQL project** for ROAR first (do not create duplicate projects or incur extra cost). Only if none exists, create one project (Singapore/Tokyo region recommended).
2. Open **SQL Editor** and run migrations **in strict order**:
   1. `supabase/migrations/001_roar_production_schema.sql` (core)
   2. `supabase/migrations/002_roar_prompt13_hardening.sql` (core)
   3. `supabase/migrations/003_roar_prompt14_remediation.sql` (core)
   4. `supabase/migrations/004_roar_market_bulletin.sql` (editorial & Market Bulletin — adds `market_observations_json`, `roar_editorial_media`, RLS, revokes direct base-table `SELECT` from `PUBLIC`/`anon`/`authenticated`, and creates `security_barrier` view `public.roar_editorial_articles_public`)
3. Verify ledger: `SELECT id, version, applied_at FROM public.roar_schema_migrations ORDER BY version;` (expect all 4 rows for full editorial + core readiness; core readiness tracks `001 → 002 → 003` independently from editorial `004`).
4. Confirm RLS is enabled on operational tables (`roar_orders`, `roar_payments`, `roar_payment_ledger`, `roar_email_outbox`, `roar_rate_limits`, `roar_customers`, `roar_editorial_articles`, `roar_editorial_media`).
5. Confirm `anon` cannot directly `SELECT` base editorial tables:
   `SELECT has_table_privilege('anon', 'public.roar_editorial_articles', 'SELECT') AS base_select, has_table_privilege('anon', 'public.roar_editorial_articles_public', 'SELECT') AS view_select;` (expect `false`, `true`).
6. Copy the pooled Postgres connection string into Vercel `SUPABASE_DB_URL` and set `PGSSL_REJECT_UNAUTHORIZED=true`, `ROAR_PRIMARY_DB=postgresql`.

## Step 2 — Private Storage (Supabase)
1. Create bucket **`roar-production`** and keep visibility **PRIVATE** (never enable Public).
2. Editorial cover images uploaded via `POST /api/admin/journal/media` are stored under the `editorial/<stream>/<YYYY-MM>/<uuid>.<ext>` prefix and served strictly through `/api/journal/media/:key` (drafts/unpublished return `404` `no-store` to public callers; published images stream with `Cache-Control: public, max-age=300, must-revalidate` and `X-Content-Type-Options: nosniff`).
3. Set Vercel env: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET=roar-production`.

## Step 3 — Firebase Authentication (Keep Existing)
1. Confirm `roarcoffee.vn` is listed under **Authentication → Settings → Authorized Domains**.
2. Set Vercel env: `VITE_FIREBASE_PROJECT_ID`, `ROAR_FIREBASE_ADMIN_EMAILS=roarcoffee.vn@gmail.com`.
3. Optional server-side editorial RBAC (deny-by-default; no client exposure): `ROAR_EDITORIAL_EDITORS` (comma-separated emails allowed to draft/import/upload covers/QC) and `ROAR_EDITORIAL_PUBLISHERS` (comma-separated emails explicitly allowed to publish/unpublish via `publish_posts`).

## Step 4 — payOS Payment Gateway
1. Retrieve `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, and `PAYOS_CHECKSUM_KEY` from `https://my.payos.vn`.
2. Add all three **server-side only** in Vercel (no `VITE_` prefix).
3. Register webhook URL: `https://roarcoffee.vn/api/payment/webhook`.
4. Set redirects: `PAYOS_RETURN_URL=https://roarcoffee.vn/order-lookup`, `PAYOS_CANCEL_URL=https://roarcoffee.vn/order-lookup`.

## Step 5 — Resend Email OS
1. Add `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `EMAIL_FROM="ROAR COFFEE <orders@mail.roarcoffee.vn>"`, `EMAIL_REPLY_TO="support@inbox.roarcoffee.vn"`.
2. Register inbound webhook URL: `https://roarcoffee.vn/api/email/webhook`.
3. Optional staff department RBAC: `ROAR_ADMIN_DEPARTMENTS_JSON`.

## Step 6 — DNS (Subdomains — Do NOT Alter Root MX)
- Outbound: `mail.roarcoffee.vn` (SPF, DKIM, DMARC)
- Inbound: `inbox.roarcoffee.vn` (MX → Resend Inbound)
- Set `EMAIL_SENDING_DOMAIN=mail.roarcoffee.vn`, `EMAIL_INBOUND_DOMAIN=inbox.roarcoffee.vn`.

## Step 7 — Cron & Free 15-Minute Email Retry Scheduler
1. Generate a strong `CRON_SECRET` (`>= 16` random chars) and store in Vercel Production env.
2. Add matching GitHub Actions Secret: `ROAR_CRON_SECRET`.
3. Set GitHub Actions Variable: `ROAR_EMAIL_CRON_ENABLED=true` to activate `.github/workflows/roar-email-drain.yml` (runs every 15 minutes free, complementing immediate awaited delivery and Vercel Hobby's daily `0 2 * * *` fallback).

## Step 8 — Backup & Restoration Drill
1. Enable Supabase backups / schedule `pg_dump` to private storage.
2. Run `npm run pg:backup`, `npm run pg:reconcile`, and `TEST_PG_URL=<staging_url> npm run pg:integration`.
3. Confirm restore drill matches row counts and order/ledger totals before setting `ROAR_BACKUP_RESTORE_VERIFIED=true`.

## Step 9 — Security & Public Repo Hygiene
1. Verify CI `bun run security:scan` passes (`0` findings).
2. Remove already-tracked private operational artifacts (`data/roar_coffee.db`, `data/roar-cms-snapshot.json`) from Git index only after verifying an offline encrypted backup (see `ROAR_RC8_SECURITY_REPORT.md`).
3. Generate `AUTH_SECRET` (`>= 32` random chars) in Vercel.
4. Set `ROAR_SECURITY_AUDIT_VERIFIED=true` only after formal owner sign-off on the 6 residual transitive advisories (`0` critical, `0` high, `5` moderate, `1` low).

## Step 10 — Live UAT
Run controlled UAT per `ROAR_PRODUCTION_LIVE_UAT.md` (checkout, payOS payment, webhook commit, duplicate guard, `provider_unknown` reconcile, EM004/EM006 emails, refund approval, inventory match). Set `ROAR_PRICING_VERIFIED=true`, `ROAR_REFUND_CONTROLS_VERIFIED=true`, `ROAR_AUTH_VERIFIED=true`, `ROAR_E2E_VERIFIED=true`, `PAYOS_WEBHOOK_VERIFIED=true`, `ROAR_RECONCILIATION_VERIFIED=true`, `ROAR_EMAIL_DNS_VERIFIED=true`, `ROAR_EMAIL_SEND_VERIFIED=true`, `ROAR_EMAIL_INBOUND_VERIFIED=true`, `ROAR_VERCEL_DEPLOY_VERIFIED=true` **only after each test succeeds**.

## Step 11 — Owner Approval & Step 12 — Commercial Activation
Only after Steps 1–10 are **Verified** in the 12-Step Production Configuration Center:
1. Set `ROAR_OWNER_PRODUCTION_APPROVED=true`.
2. Explicitly enable `COMMERCIAL_TRANSACTIONS_ENABLED=true`, `PAYMENT_ENABLED=true`, `EMAIL_ENABLED=true`, `EMAIL_INBOUND_ENABLED=true`.

## Emergency Rollback
- **Stop new real payments immediately** (while keeping recovery webhooks alive for already-issued links): set `PAYMENT_ENABLED=false` (and `COMMERCIAL_TRANSACTIONS_ENABLED=false`) and redeploy.
- **Database schema rollback (non-destructive first):** run `supabase/migrations/004_roar_market_bulletin_rollback.sql` (editorial view/privilege rollback without deleting rows) and/or `supabase/migrations/003_roar_prompt14_rollback.sql`.
- **Daily Editorial Workflow:** see `ROAR_DAILY_EDITORIAL_OPERATIONS.md` for TIM & Mr. Dot operating steps (two independent streams: `/ban-tin-thi-truong` and `/journal`; Facebook `https://www.facebook.com/RoArCoffee.vn/`; no automated Meta publishing).
