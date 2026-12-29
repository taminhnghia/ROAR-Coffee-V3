# ROAR Go-Live Runbook (`roarcoffee.vn` — `4.0.0-rc.8-production-verified-candidate`)

## Phase 1: Pre-Launch Freeze, CI & Backup
1. Confirm GitHub Actions **both** jobs pass for the exact RC8 commit SHA (`verify` and `postgres-integration` on PG 16) — record run ID and SHA.
2. Confirm `bun run security:scan` passes (`0` findings) and no private DB/export files remain tracked in Git (`git ls-files data/`).
3. Run `npm run pg:backup` (against existing PG once provisioned) and record SHA-256 manifest in private storage.
4. Keep all 4 activation flags `false` during initial Vercel deployment.
5. Confirm Vercel plan eligibility (Hobby vs Pro) for commercial operation before activating live sales.

## Phase 2: Database Migration (`001 → 002 → 003`) & Probe
1. Execute in strict order inside Supabase SQL Editor:
   - `supabase/migrations/001_roar_production_schema.sql`
   - `supabase/migrations/002_roar_prompt13_hardening.sql`
   - `supabase/migrations/003_roar_prompt14_remediation.sql`
2. Verify ledger: `SELECT id, version, applied_at FROM public.roar_schema_migrations ORDER BY version;` (all 3 rows required).
3. Verify RLS enabled on `roar_customers`, `roar_orders`, `roar_payments`, `roar_payment_ledger`, `roar_email_outbox`, `roar_rate_limits`.
4. Set `SUPABASE_DB_URL`, `PGSSL_REJECT_UNAUTHORIZED=true`, `ROAR_PRIMARY_DB=postgresql` on Vercel.
5. Run `POST /api/production/probe` in Production Config Center → confirm `pgConnected`, `schemaMigrated` (checks all 3 migrations), `transactionVerified`, and private Storage bucket `roar-production` all return **`true`**.

## Phase 3: External Services & DNS Verification
1. Configure `mail.roarcoffee.vn` (SPF/DKIM/DMARC) and `inbox.roarcoffee.vn` (MX → Resend Inbound) **without modifying root domain MX records**.
2. Register payOS webhook: `https://roarcoffee.vn/api/payment/webhook` (keep `PAYOS_*` server-side only).
3. Register Resend inbound webhook: `https://roarcoffee.vn/api/email/webhook`.
4. Configure `CRON_SECRET` (`>= 16` chars) on Vercel and `ROAR_CRON_SECRET` on GitHub Actions; optionally set `ROAR_EMAIL_CRON_ENABLED=true` for free 15-min retries via `.github/workflows/roar-email-drain.yml` alongside Vercel Hobby's daily `0 2 * * *` fallback.
5. Verify `/api/email/drain` returns `401` unauthenticated and `200` with `Bearer $CRON_SECRET`.

## Phase 4: Controlled Live UAT & Owner Sign-Off
1. Execute `ROAR_PRODUCTION_LIVE_UAT.md` (Flows A–E and all negative security checks).
2. Confirm staging backup & restore reconciliation passes (`ROAR_BACKUP_RESTORE_VERIFIED=true`).
3. Record formal owner review of the 7 residual advisories in `ROAR_RC8_SECURITY_REPORT.md` (`ROAR_SECURITY_AUDIT_VERIFIED=true`).
4. Confirm all **15 verification checks** and **14 commercial gates** show **Verified** in the **12-Step Production Configuration Center** (Step 12 remains unverified until `productionActivationLocked === false`).
5. Owner sets `ROAR_OWNER_PRODUCTION_APPROVED=true`, then explicitly enables `EMAIL_ENABLED`, `EMAIL_INBOUND_ENABLED`, `COMMERCIAL_TRANSACTIONS_ENABLED`, and `PAYMENT_ENABLED`.

## Phase 5: Emergency Kill-Switch & Rollback
- **Stop new payments immediately (recovery webhooks stay open):** Set `PAYMENT_ENABLED=false` (and `COMMERCIAL_TRANSACTIONS_ENABLED=false`) and redeploy.
- **Stop outbound email safely:** Set `EMAIL_ENABLED=false` (emails remain queued in `roar_email_outbox`).
- **Non-destructive schema rollback (latest first):** Run `supabase/migrations/003_roar_prompt14_rollback.sql`, then `002_roar_prompt13_rollback.sql` only if required.
- **Database recovery:** Restore latest verified backup to isolated staging first, verify totals via `npm run pg:reconcile`, then promote per owner approval.
