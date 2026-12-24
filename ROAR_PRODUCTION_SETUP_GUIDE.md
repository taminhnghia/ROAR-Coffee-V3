# ROAR Production Setup Guide (`roarcoffee.vn`)

> **Status:** Preparation Complete — Commercial Activation **LOCKED** (`false`) pending owner verification & sign-off.
> **Brand:** ROAR Coffee — *Khơi bản lĩnh. Đậm chất riêng.* / *Igniting Courage. Defining Character.*

## Approved Production Architecture
- **Frontend & Edge/Serverless Hosting:** Vercel (`roarcoffee.vn`, Hobby-safe `12/12` serverless functions via consolidated `/api/production.ts`)
- **Primary Transaction Database:** Supabase PostgreSQL (migrations in `supabase/migrations/`)
- **Object Storage:** Supabase Storage (private bucket for attachments, invoices, backup manifests)
- **Authentication:** Existing **Firebase Auth** (unchanged; RBAC & deny-by-default server guards preserved)
- **Payment Gateway:** **payOS** REST API v2 (Dynamic VietQR, HMAC-SHA256 webhooks, idempotency)
- **Transactional & Inbound Email:** **Resend** Outbound + Inbound (Svix-verified webhook, EM001–EM020 VI/EN templates)

## Setup Sequence
1. Provision **Supabase** project (PostgreSQL + private Storage bucket `roar-production`).
2. Apply `supabase/migrations/001_roar_production_schema.sql` and verify RLS enabled on all tables.
3. Run `npm run pg:validate`, `npm run pg:backup`, and `npm run pg:migrate` (dry-run) against existing SQLite data.
4. Configure **payOS** merchant channel & webhook endpoint `https://roarcoffee.vn/api/payment/webhook`.
5. Configure **Resend** domains (`mail.roarcoffee.vn` sending, `inbox.roarcoffee.vn` receiving) & Svix webhook `https://roarcoffee.vn/api/email/webhook`.
6. Set all server-side environment variables in Vercel (see `ROAR_ENVIRONMENT_VARIABLES.md`). Keep all 4 feature flags `false` during staging verification.
7. Open **ERP → Thiết lập → Cấu hình Production & 14 Cổng kích hoạt**, run connectivity probe, verify staging tests.
8. Complete `ROAR_PRODUCTION_ACTIVATION_CHECKLIST.md` and only then flip feature flags after explicit owner approval.
