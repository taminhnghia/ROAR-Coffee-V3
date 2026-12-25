# ROAR V4 Release Evidence — Prompt 12 Real Production Integration

**Version:** `4.0.0-rc.5-vercel-candidate`  
**Production Ready:** `false` *(Honest lock: no live Supabase PG / payOS / Resend credentials in container; awaiting owner provisioning and sign-off)*  
**Commercial Activation Locked:** `true`  
**Vercel Serverless Functions:** `12 / 12` (consolidated via `api/production.ts` + `vercel.json` rewrites)

## Completed Prompt 12 Architecture
- `server/supabasePostgres.ts` — Real `pg` Pool cached across warm Vercel invocations, `withTransaction`, production guard forbidding silent SQLite fallback, authentic SQL/migration/TX readiness probe, private Supabase Storage probe/upload/download.
- `server/repositories/pgRepositories.ts` — Parameterized PG repositories for customers, orders, pricing, inventory (`FOR UPDATE`), loyalty, audit, payments (atomic `commitPayOsWebhookAtomic`), and email (`FOR UPDATE SKIP LOCKED` outbox claim + atomic inbound thread persistence).
- `server/firebaseAuthVerifier.ts` — Native Node `crypto` RS256 Firebase ID token verifier via Google JWKS, unified `roar_session` + Firebase caller auth, redirect URL allowlist, 11 department mailboxes, and rate limiter.
- `api/production.ts` & `server/productionOpsRoutes.ts` — Exact raw-body Svix verification, atomic recovery-safe payOS webhook (HTTP `503` on DB error), real PG-backed payOS create/status/cancel/dashboard, durable `/api/email/send` & `/api/email/drain` worker, and live SQL/Storage probes.
- `src/lib/productionGates.ts` & `ErpProductionConfigCenterPanel.tsx` — 15 independent verification checks strictly separating `Configured` vs `Verified` (security audit never hardcoded `true`).
- `ErpMailCenterPanel.tsx` — All 11 department mailboxes, search, draft/scheduled compose, reply/forward/archive actions, and outbox drain trigger.
- `tests/roar-v4-prompt12-acceptance.test.ts` — Prompt 12 acceptance tests covering RS256 auth, raw-body Svix integrity, redirect allowlist, 11-department routing, PG readiness/atomic rollback, and honest 15-state separation.

## Pending Owner Actions for Commercial Release
1. Provision Supabase PostgreSQL (`SUPABASE_DB_URL`), apply `001_roar_production_schema.sql`, and create private Storage bucket (`SUPABASE_STORAGE_BUCKET`).
2. Supply `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, and register `https://roarcoffee.vn/api/payment/webhook`.
3. Supply `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `CRON_SECRET`, verify DNS for `mail.roarcoffee.vn` / `inbox.roarcoffee.vn`, and register `https://roarcoffee.vn/api/email/webhook`.
4. Run staging reconciliation, backup/restore drill, live webhook & email tests, sign off on dependency advisories, then explicitly enable the activation flags.
