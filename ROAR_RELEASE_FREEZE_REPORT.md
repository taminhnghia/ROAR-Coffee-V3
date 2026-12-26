# ROAR DOS 4.0 — Release Freeze Report (Historical RC6 → Superseded by `4.0.0-rc.7-production-candidate`)

**Updated:** 2026-12-26 (see `ROAR_RC7_ACCEPTANCE_REPORT.md` for current RC7 status)  
**Target Domain:** `https://roarcoffee.vn`  
**Previous Version:** `4.0.0-rc.5-vercel-candidate` → `4.0.0-rc.6-production-freeze` → **`4.0.0-rc.7-production-candidate`**  
**Baseline Commit (external repo):** `7890c6c47f3cfd39a21e01fe5adb91eabda85f38` *(this container has no `.git` metadata)*  
**Production Ready:** **`false`** (`commercialActivationLocked: true`, all 4 activation flags `false`)

## 1. Build & Quality Summary
| Check | Status | Notes |
|---|---|---|
| TypeScript (`tsc --noEmit`) | **Passed** | Zero errors |
| Production Build (`vite build`) | **Passed** | Built cleanly |
| Automated Test Suite (`npm test`) | **Passed (63/63)** | 0 failed, 0 skipped, 0 cancelled (includes Prompt 11–15 tests) |
| Secret & Snapshot Allowlist Scan (`npm run security:scan`) | **Passed (0 findings)** | Verified explicit table/field allowlist on `public/roar-snapshot.json` |
| Dependency Audit (`bun audit`) | **0 Critical / 2 High / 4 Mod / 1 Low** | Down from 13 (1 Crit / 7 High) via `cross-spawn@7.1.2` + `websocket-driver@0.8.3` |
| Migration Chain Static Check (`pg:validate` / `pg:migrate`) | **Passed** | `001 → 002 → 003`, zero ordering errors, zero FK violations |
| Live PostgreSQL 16 Execution (`pg:integration`) | **Skipped / Unverified locally** | No `TEST_PG_URL` or `psql` in container; wired into GitHub Actions `postgres-integration` job |
| Vercel Function Budget (`api/**/*.ts`) | **12 / 12** | Within Hobby limit; single lockfile `bun.lock` |
| Live Dev Smoke Checks (`127.0.0.1:3000`) | **Verified** | `/api/health` 200, `/api/production/status` 200 locked, protected POST/GET 401 |

## 2. External Services Still Requiring One-Time Configuration
1. **Supabase PostgreSQL (`001 → 002 → 003`) & Private Storage (`roar-production`)**
2. **Firebase Auth Authorized Domain (`roarcoffee.vn`) & Live RS256 Acceptance**
3. **payOS Production Credentials & Live Webhook Verification**
4. **Resend Outbound/Inbound (`mail.roarcoffee.vn` / `inbox.roarcoffee.vn` DNS + Svix webhook)**
5. **Free External Email Retry Scheduler (`.github/workflows/roar-email-drain.yml` via `ROAR_CRON_SECRET` + `ROAR_EMAIL_CRON_ENABLED=true`)**
6. **GitHub Repo Cleanup (untrack `data/*.db` & `data/roar-cms-snapshot.json` after verified encrypted backup)**

## 3. Rollback Plan
1. Disable new commercial checkouts immediately: `PAYMENT_ENABLED=false`, `COMMERCIAL_TRANSACTIONS_ENABLED=false` (recovery webhooks remain operational).
2. Restore previous Vercel deployment if needed.
3. For DB schema rollback, run `supabase/migrations/003_roar_prompt14_rollback.sql` first (non-destructive). Full schema rollbacks require verified backup confirmation.

## 4. Required Owner Sign-Off Before Commercial Go-Live
Follow `ROAR_ONE_TIME_PRODUCTION_SETUP.md` (Steps 1–12) and the 12-Step Production Configuration Center inside ERP. Do NOT set `ROAR_OWNER_PRODUCTION_APPROVED=true` or turn on the 4 activation flags until live PostgreSQL, payOS, Resend, security review, and UAT checks show **Verified**.
