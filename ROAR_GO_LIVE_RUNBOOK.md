# ROAR Go-Live Runbook (`roarcoffee.vn`)

## Phase 1: Pre-Launch Freeze & Backup
1. Run `npm run pg:backup` and confirm SHA-256 manifest in backup storage.
2. Confirm all 4 activation flags remain `false` during initial Vercel deployment.
3. Verify deployed commit hash matches approved release candidate.

## Phase 2: Database Migration & Probe
1. Execute `001_roar_production_schema.sql` then `002_roar_prompt13_hardening.sql` in Supabase SQL Editor.
2. Import master data while preserving primary IDs and sync PostgreSQL sequences (`SELECT setval(...)` on `BIGSERIAL` / identity tables if importing explicit IDs).
3. Run `POST /api/production/probe` from Production Config Center → confirm SQL connected, schema migrated, TX probe passed, private Storage bucket verified.

## Phase 3: External Services & DNS Verification
1. Verify `mail.roarcoffee.vn` (SPF/DKIM/DMARC) and `inbox.roarcoffee.vn` (MX) without changing root MX.
2. Confirm payOS webhook registration at `https://roarcoffee.vn/api/payment/webhook`.
3. Confirm Resend inbound webhook registration at `https://roarcoffee.vn/api/email/webhook`.
4. Set `CRON_SECRET` and verify `/api/email/drain` rejects unauthenticated calls (`401`) and accepts `Bearer $CRON_SECRET` (`200`).

## Phase 4: Controlled Live UAT & Owner Sign-Off
1. Execute `ROAR_PRODUCTION_LIVE_UAT.md`.
2. Verify all 14 Commercial Activation Gates pass in Production Config Center.
3. Owner sets `ROAR_OWNER_PRODUCTION_APPROVED=true` and flips `EMAIL_ENABLED`, `EMAIL_INBOUND_ENABLED`, `COMMERCIAL_TRANSACTIONS_ENABLED`, `PAYMENT_ENABLED` to `true`.

## Phase 5: Emergency Kill-Switch & Rollback
- **Stop new payments immediately:** Set `PAYMENT_ENABLED=false` (keeps webhook reconciliation operational!).
- **Stop outbound email:** Set `EMAIL_ENABLED=false` (new emails safely remain queued in `roar_email_outbox`).
- **Roll back schema 002:** Execute `supabase/migrations/002_roar_prompt13_rollback.sql` (non-destructive).
- **Restore database:** Restore latest verified snapshot from Supabase Backups + re-run `npm run pg:reconcile`.
