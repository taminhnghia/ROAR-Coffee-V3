# ROAR Production Owner Checklist

Use this checklist before flipping any commercial activation flag from `false` to `true`.

- [ ] **Supabase PostgreSQL:** `001` and `002` migrations applied; `POST /api/production/probe` shows `pgConnected: true`, `schemaMigrated: true`, `transactionVerified: true`.
- [ ] **Supabase Storage:** Private bucket `roar-production` created and verified (`storageVerified: true`).
- [ ] **Data Reconciliation:** Record counts, order totals, inventory positions, and loyalty ledger match source data (`npm run pg:reconcile`).
- [ ] **Backup & Restore:** Full backup generated (`npm run pg:backup`) and restore drill verified on staging (`ROAR_BACKUP_RESTORE_VERIFIED=true`).
- [ ] **Firebase Auth:** Existing login/logout works on `https://roarcoffee.vn` and UID ownership checks pass (`ROAR_AUTH_VERIFIED=true`).
- [ ] **Approved Pricing & Inventory:** Product catalog, approved pricing, and stock verified (`ROAR_PRICING_VERIFIED=true`).
- [ ] **Refund Controls:** Separation-of-duties approval flow verified on staging (`ROAR_REFUND_CONTROLS_VERIFIED=true`).
- [ ] **payOS Live Keys & Webhook:** `PAYOS_*` saved server-side; confirm-webhook probe acknowledged cleanly; controlled test webhook committed (`PAYOS_WEBHOOK_VERIFIED=true`).
- [ ] **Resend DNS & Email:** `mail.roarcoffee.vn` & `inbox.roarcoffee.vn` verified without altering root MX (`ROAR_EMAIL_DNS_VERIFIED=true`).
- [ ] **Outbound & Inbound Email:** Test EM004/EM006 delivery and inbound Svix reply threading confirmed (`ROAR_EMAIL_SEND_VERIFIED=true`, `ROAR_EMAIL_INBOUND_VERIFIED=true`).
- [ ] **Email Queue Frequency:** Decided between Vercel Hobby daily cron (`0 2 * * *`), external scheduler calling `/api/email/drain` with `CRON_SECRET`, or Vercel Pro upgrade.
- [ ] **Security Review:** Reviewed `ROAR_PRODUCTION_SECURITY_REPORT.md` (13 advisories: 1 Critical Windows-only, 7 High transitive) and formally signed off (`ROAR_SECURITY_AUDIT_VERIFIED=true`).
- [ ] **Vercel Deployment & E2E:** Verified deployed commit on `https://roarcoffee.vn` and completed `ROAR_PRODUCTION_LIVE_UAT.md` (`ROAR_VERCEL_DEPLOY_VERIFIED=true`, `ROAR_E2E_VERIFIED=true`).
- [ ] **Explicit Owner Approval:** Set `ROAR_OWNER_PRODUCTION_APPROVED=true` and enable `COMMERCIAL_TRANSACTIONS_ENABLED`, `PAYMENT_ENABLED`, `EMAIL_ENABLED`, `EMAIL_INBOUND_ENABLED` only after signing below.

**Owner Signature:** ______________________  **Date:** ______________  **Commit:** ______________
