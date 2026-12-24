# ROAR Email Setup Guide (Resend Outbound & Inbound)

## Architecture
- **Shared Engine:** `server/email/emailService.ts`
- **Security Sanitizer:** `server/email/emailSanitizer.ts` (strips `<script>`, `<iframe>`, `on*`, unsafe URIs; blocks remote tracking pixels by default; blocks dangerous attachment extensions `.exe`, `.js`, `.html`, `.svg`, etc.)
- **Template Master:** `src/lib/emailTemplates.ts` (**EM001–EM020**, bilingual VI & EN, anchored to `ROAR_BRAND_MASTER`)
- **Inbound Webhook:** `POST /api/email/webhook` (verifies `svix-id`, `svix-timestamp`, `svix-signature` with 5-minute replay window)
- **ERP UI:** **ERP → Trao đổi nội bộ → ROAR Mail Center (Resend)**

## Responsibility Split
- **Firebase Auth:** EM002 (Email Verification) & EM003 (Password Recovery) remain native Firebase Auth flows.
- **Resend:** Order, payment, shipping, B2B quotation, PO, inventory alerts, business reports, and security alerts.
- **Marketing Consent:** EM015 (and any marketing email) requires `marketingConsent: true`.

## Required Environment Variables
- `RESEND_API_KEY`
- `RESEND_WEBHOOK_SECRET` (`whsec_...`)
- `EMAIL_FROM` (`ROAR COFFEE <orders@mail.roarcoffee.vn>`)
- `EMAIL_REPLY_TO` (`support@roarcoffee.vn`)
- `EMAIL_SENDING_DOMAIN` (`mail.roarcoffee.vn`)
- `EMAIL_INBOUND_DOMAIN` (`inbox.roarcoffee.vn`)
- `EMAIL_ENABLED` (`false` until DNS verified)
- `EMAIL_INBOUND_ENABLED` (`false` until webhook & MX verified)
