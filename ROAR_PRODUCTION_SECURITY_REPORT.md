# ROAR Production Security Report

**Date:** 2026-12-25  
**Scope:** ROAR DOS 4.0 Real Production Integration & Commercial Acceptance (`roarcoffee.vn` — Prompt 12)

## 1. Dependency Audit (`bun audit` — live read-only scan after adding `pg`)
Total reported advisories: **13 (1 critical, 7 high, 4 moderate, 1 low)** — installing `pg@8.23.1` and `@types/pg@8.23.1` introduced **0** new advisories.

| Package | Severity | Dependency Chain | Runtime Exposure & Mitigation |
|---|---|---|---|
| `cross-spawn@7.0.6` | 1 critical, 2 high | `eslint`, `vite-plugin-pwa`, `exceljs > archiver > glob` | Windows-only batch/command injection; ROAR runs on Linux containers/Vercel serverless. Dev/build tooling or indirect ExcelJS chain; monitor upstream. |
| `unzipper@0.10.14` | 1 high | `exceljs > unzipper` | Zip-slip risk if parsing untrusted archives. ROAR enforces file size/ext/sheet/row/cell bounds via `src/lib/excelSecurity.ts` and only uses ExcelJS for controlled export/admin import. |
| `websocket-driver@0.8.1` | 3 high | `firebase > @firebase/database-compat > faye-websocket` | Realtime DB WebSocket framing issues; ROAR uses Firestore & Express `ws` (not Firebase Realtime DB server). |
| `@grpc/grpc-js@1.9.16` | 1 high, 1 low | `firebase > @firebase/firestore > @grpc/grpc-js` | Node-side gRPC cert validation / error detail leak; upgrade when compatible Firebase major/minor release is verified. |
| `glob@11.1.0, 7.2.3` | 1 moderate | `vite-plugin-pwa`, `exceljs > archiver` | Build-time AbortSignal traversal bypass; not exposed to untrusted user input. |
| `minimatch@11/10/5/3` | 2 moderate | `eslint`, `vite-plugin-pwa`, `exceljs` | ReDoS/escape quirks in glob tooling; not fed user-controlled patterns in production. |
| `uuid@8.3.2` | 1 moderate | `exceljs > uuid` | Bounds check only when passing external `buf` to v3/v5/v6; ROAR uses `node:crypto` `randomUUID()`. |

> **Honest Status:** `ROAR_SECURITY_AUDIT_VERIFIED` defaults to `false`. Security verification is never hardcoded to `true` and awaits formal owner risk-acceptance or upstream upgrades.

## 2. Implemented Prompt 12 Production Security Controls
- **Authentication:** Preserves Firebase Auth with server-side RS256 ID token verification against Google's JWKS alongside `roar_session` HMAC tokens. Protected payment/email/production endpoints deny by default (`401`/`403`).
- **Payment Integrity:** Order ownership enforcement, server-side pricing, scoped idempotency hashes, duplicate active link guards, strict `returnUrl`/`cancelUrl` allowlist, rate limiting, and atomic PostgreSQL webhook transactions (`FOR UPDATE` lock → deduplicate → ledger capture → order update → EM006 outbox → `COMMIT` before HTTP 200; retryable `503` on DB failure).
- **Email & Inbound Integrity:** Exact raw request bytes Svix HMAC-SHA256 verification (both Vercel `bodyParser: false` and Express `verify` rawBody capture — never re-serializes JSON), 5-minute replay window, strict HTML sanitization, remote tracking-pixel blocking, attachment validation/SHA-256 + private Supabase Storage upload, auto-reply loop prevention, and `CRON_SECRET`/Admin-gated durable outbox worker (`/api/email/drain`).
- **Database Integrity:** Real `pg` Pool suitable for Vercel serverless, parameterized `$1,$2,...` queries across all repositories, forbids silent fallback to ephemeral SQLite in production, and never treats HTTP 404 REST probes as readiness.
- **Honest Verification Matrix:** 15 independent verification states clearly separate `Configured` from `Verified`, with zero full secret exposure.
