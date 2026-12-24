# ROAR Production Activation Checklist (14 Gates)

Commercial transactions remain **LOCKED** until all mandatory gates below are verified and signed off by the project owner.

- [ ] **Gate 01:** Supabase PostgreSQL provisioned, `001_roar_production_schema.sql` applied, RLS verified.
- [ ] **Gate 02:** Automated backup + restore drill verified (`ROAR_BACKUP_RESTORE_VERIFIED=true`).
- [x] **Gate 03:** Existing Firebase Auth preserved & deny-by-default RBAC verified.
- [ ] **Gate 04:** payOS credentials configured server-side & verified against live/sandbox probe.
- [ ] **Gate 05:** payOS webhook `/api/payment/webhook` registered & verified (`PAYOS_WEBHOOK_VERIFIED=true`).
- [x] **Gate 06:** Server-side pricing lookup & inventory reservation enforced.
- [x] **Gate 07:** Approval-gated refund controls with separation of duties enforced.
- [ ] **Gate 08:** Resend outbound email configured (`RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO`).
- [ ] **Gate 09:** Resend inbound webhook `/api/email/webhook` configured (`RESEND_WEBHOOK_SECRET`, `EMAIL_INBOUND_DOMAIN`).
- [ ] **Gate 10:** DNS records (SPF, DKIM, DMARC, MX) verified in Resend (`ROAR_EMAIL_DNS_VERIFIED=true`).
- [x] **Gate 11:** Security & dependency audit recorded (`ROAR_PRODUCTION_SECURITY_REPORT.md`).
- [x] **Gate 12:** Automated mock-provider E2E test suite passed (`tests/roar-v4-prompt11-production.test.ts`).
- [ ] **Gate 13:** Feature flags explicitly enabled (`COMMERCIAL_TRANSACTIONS_ENABLED=true`, `PAYMENT_ENABLED=true`, `EMAIL_ENABLED=true`).
- [ ] **Gate 14:** Explicit owner sign-off recorded (`ROAR_OWNER_PRODUCTION_APPROVED=true`).
