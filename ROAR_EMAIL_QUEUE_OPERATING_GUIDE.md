# ROAR Email Queue & Outbox Operating Guide

## 1. Architecture
- All outbound emails (manual, EM001–EM020 templates, scheduled, and payment confirmations like EM006) are written durably into `public.roar_email_outbox` inside PostgreSQL.
- `GET /api/email/drain` (Vercel Cron) and `POST /api/email/drain` (Admin manual trigger or external scheduler) claim due rows atomically using `FOR UPDATE SKIP LOCKED` with a **5-minute processing lease** (`lease_expires_at`).
- Crashed workers are automatically recovered after lease expiry (`status = 'processing' AND lease_expires_at <= NOW()`).
- Resend API calls include `Idempotency-Key` (`dedupe_key || outbox.id`) to prevent duplicate delivery.
- Failed sends apply exponential backoff (`2^attempt` minutes, capped at 60 minutes, max 5 attempts).

## 2. Vercel Hobby Plan Limitation (Honest Report)
- `vercel.json` configures Vercel Cron at **`0 2 * * *`** (once per day at 02:00 UTC) because Vercel Hobby restricts Cron jobs to **1 run/day**.
- **Do NOT claim near-real-time automatic email delivery on Hobby Cron alone.**
- Options for faster automatic delivery (1–5 minute intervals) without guessing:
  1. **Recommended Free Alternative:** Configure an external scheduler (e.g., GitHub Actions scheduled workflow, Supabase `pg_cron` + `pg_net`, or Cloudflare Worker Cron) sending `POST https://roarcoffee.vn/api/email/drain` with `Authorization: Bearer ${CRON_SECRET}`.
  2. **Manual Immediate Trigger:** Use the **Xả Outbox** button in ROAR Mail Center (Admin session).
  3. **Paid Plan Option:** Upgrade Vercel to Pro if native every-minute Vercel Cron is desired *(requires explicit owner approval; never auto-upgraded)*.

## 3. Authorization & 11 Department Mailboxes
- Departments: `hello`, `sales`, `b2b`, `support`, `orders`, `payment`, `accounting`, `purchasing`, `marketing`, `hr`, `admin`.
- Restrict staff access via `ROAR_ADMIN_DEPARTMENTS_JSON` (e.g. `{"sales@roarcoffee.vn":["sales","b2b","orders"]}`). Unlisted owner/super-admin emails retain access to all 11 departments.
