# ROAR DOS 4.0 — Final Production Setup Guide

**Target Domain:** `https://roarcoffee.vn`  
**Repository:** `https://github.com/taminhnghia/ROAR-Coffee-V3.git`  
**Version:** `4.0.0-rc.5-vercel-candidate` *(Do NOT advance to GA until all gates are verified live and signed off)*

## 1. Supabase PostgreSQL & Storage (SQL Editor Steps)
1. Create a Supabase project (Singapore/Tokyo region recommended for Vietnam latency).
2. Open **SQL Editor** and run migrations **in order**:
   - First: `supabase/migrations/001_roar_production_schema.sql`
   - Second: `supabase/migrations/002_roar_prompt13_hardening.sql`
   - Third: `supabase/migrations/003_roar_prompt14_remediation.sql` *(adds safe `firebase_uid` + `provider_unknown` uniqueness lock, reconciliation audit columns, and `BIGSERIAL` sequence sync)*
3. Verify applied migrations:
   ```sql
   SELECT id, version, applied_at FROM public.roar_schema_migrations ORDER BY version;
   ```
4. Verify Row Level Security (RLS) is enabled on all operational tables (`roar_rate_limits` included).
5. In **Storage**, create bucket `roar-production` and keep visibility **PRIVATE** (never public — used for inbound email attachments and sensitive documents).
6. Copy the **Connection Pooling (Session/Transaction)** connection string into Vercel `SUPABASE_DB_URL` with `PGSSL_REJECT_UNAUTHORIZED=true`.
7. Set `ROAR_PRIMARY_DB=postgresql` in Vercel Production.

## 2. Firebase Auth (Keep Existing Project)
1. Do NOT migrate away from Firebase Auth.
2. Confirm `roarcoffee.vn` is listed under **Authentication → Settings → Authorized Domains**.
3. Set `VITE_FIREBASE_PROJECT_ID` and `ROAR_FIREBASE_ADMIN_EMAILS=roarcoffee.vn@gmail.com`.

## 3. payOS Payment Gateway
1. Log in at `https://my.payos.vn` and obtain `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, and `PAYOS_CHECKSUM_KEY`.
2. Store all 3 strictly as server-side Vercel env vars (**NO `VITE_` prefix**).
3. Register webhook URL: `https://roarcoffee.vn/api/payment/webhook`.
   - Signed payOS verification probes (`orderCode: 123`) return HTTP `200` with `verification_acknowledged` without mutating any customer ledger.
4. Configure default redirects:
   - `PAYOS_RETURN_URL=https://roarcoffee.vn/order-lookup`
   - `PAYOS_CANCEL_URL=https://roarcoffee.vn/order-lookup`

## 4. Resend Outbound & Inbound Email (Subdomains Recommended)
1. Add DNS records without changing root `roarcoffee.vn` MX records:
   - Outbound sending subdomain: **`mail.roarcoffee.vn`** (SPF + DKIM + DMARC)
   - Inbound receiving subdomain: **`inbox.roarcoffee.vn`** (MX pointing to Resend Inbound)
2. Set Vercel env vars:
   - `RESEND_API_KEY`
   - `RESEND_WEBHOOK_SECRET` (`whsec_...`)
   - `EMAIL_FROM="ROAR COFFEE <orders@mail.roarcoffee.vn>"`
   - `EMAIL_REPLY_TO="support@inbox.roarcoffee.vn"`
   - `EMAIL_SENDING_DOMAIN="mail.roarcoffee.vn"`
   - `EMAIL_INBOUND_DOMAIN="inbox.roarcoffee.vn"`
   - `CRON_SECRET` (minimum 16 random characters)
3. Register Resend inbound webhook URL: `https://roarcoffee.vn/api/email/webhook`.

## 5. Rollback Procedure
- To roll back migration `003` safely without deleting rows: run `supabase/migrations/003_roar_prompt14_rollback.sql`.
- To roll back migration `002` safely without deleting rows: run `supabase/migrations/002_roar_prompt13_rollback.sql`.
- Note: live PostgreSQL execution has not yet been performed (`livePostgresExecuted: false`) because `SUPABASE_DB_URL` / `psql` are not configured in this build container.
- To disable new live payments immediately while keeping webhook reconciliation alive: set `PAYMENT_ENABLED=false` (recovery webhooks remain active!).
