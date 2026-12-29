# ROAR DOS 4.0 — RC8 Final Engineering Closure & Acceptance Report

**Version:** `4.0.0-rc.8-production-verified-candidate`  
**Previous Version:** `4.0.0-rc.7-production-candidate`  
**Date:** 2026-12-28  
**Repository:** `https://github.com/taminhnghia/ROAR-Coffee-V3.git`  
**Production Domain:** `https://roarcoffee.vn`  
**Brand:** *ROAR Coffee — Khơi bản lĩnh. Đậm chất riêng. / Igniting Courage. Defining Character.*  
**Production Ready:** **`false`** (`commercialActivationLocked: true`, all 4 commercial flags **`false`**)

> **Honesty Note:** Where external services, live PostgreSQL 16, GitHub Actions, or Vercel runtime are unreachable from this isolated build container (no `.git`, no `psql`/`docker`, no live keys), status is explicitly reported as **`NOT VERIFIED`** — never `PASSED`.

## 1. RC8 Closure Changes Applied
| File | Closure Fix |
|---|---|
| `server/supabasePostgres.ts` | Tightened `verifyPostgresReadiness()` to require the **full `001 → 002 → 003` migration chain** (`schemaMigrated = false` with explicit missing IDs if `002` or `003` is absent). |
| `server/email/emailService.ts` | Changed default fallback `replyTo` from `support@roarcoffee.vn` (root domain) to **`support@inbox.roarcoffee.vn`** so root domain MX records remain untouched. |
| `api/webhooks/vietqr.ts` | Marked legacy VietQR webhook explicitly as `mode: 'notification_only_no_ledger_mutation'`, changed alert titles to honest *Chưa đối soát sổ cái / Alert Only (Not Settled)* wording, and returned HTTP `413` on oversized payloads. |
| `src/nexo-erp/components/erp/ErpProductionConfigCenterPanel.tsx` | Tightened Step 12 (`Commercial Activation`) checkmark to require **`!report.productionActivationLocked`** (all required technical gates passed), updated doc pointers to RC8 reports, and updated stale comment (`12-Step`). |
| `package.json` & `src/lib/appVersion.ts` | Bumped release candidate version to `4.0.0-rc.8-production-verified-candidate` and registered `tests/roar-v4-prompt17-rc8-closure.test.ts`. |
| `tests/roar-v4-prompt12-acceptance.test.ts` | Updated PG readiness mock to return full `001`, `002`, `003` chain. |
| `tests/roar-v4-alpha3-stable.test.ts`, `tests/roar-v4-prompt15-freeze.test.ts`, `tests/roar-v4-prompt16-ci-recovery.test.ts` | Synced version expectations to `4.0.0-rc.8-production-verified-candidate`. |
| `tests/roar-v4-prompt17-rc8-closure.test.ts` | Added RC8 gate tests (4 locked flags, 3-migration readiness guard, no silent SQLite fallback on Vercel, 12-function budget, zero SQLite/fs writes in `api/`, Email OS 20 templates / 11 mailboxes / `inbox.roarcoffee.vn`, Step 12 wizard lock). |

## 2. Verification Matrix
| Area | Status | Notes |
|---|---|---|
| TypeScript (`npm run lint` / `tsc --noEmit`) | **Verified (0 errors)** | Executed locally |
| Production Build (`npm run build` / `vite build`) | **Verified** | Executed locally |
| Automated Test Suite (`npm test`) | **Verified (73/73)** | All 69 prior tests preserved + 4 new RC8 closure tests |
| Isolated Synthetic CI Pipeline | **Verified** | Temp `ROAR_DATA_DIR`: `db:ci-fixture`, `db:validate`, `db:reconcile`, `pg:validate`, `pg:migrate`; `public/roar-snapshot.json` untouched |
| Repo-Wide Secret & Artifact Scan (`npm run security:scan`) | **Verified (0 findings)** | Blocks DB/export/key/env files repo-wide and enforces public snapshot allowlist |
| Vercel Function Budget & Lockfile | **Verified** | **12 / 12** `api/**/*.ts` files, sole lockfile `bun.lock`, zero SQLite/fs writes in `api/` |
| Dependency Audit (`bun audit`) | **0 Critical / 7 Residual** | 2 high (`@grpc/grpc-js@1.9.16`, `unzipper@0.10.14`), 4 mod, 1 low — see `ROAR_RC8_SECURITY_REPORT.md` |
| Dev Server Live Route Checks (`127.0.0.1:3000`) | **Verified** | `/api/health` 200, `/api/production/status` 200 locked, protected routes 401 |
| GitHub Actions `verify` Job | **NOT VERIFIED** | No `.git` metadata in container; push RC8 and record fresh run ID & SHA |
| GitHub Actions `postgres-integration` (PG 16) | **NOT VERIFIED** | No `psql`/`postgres`/`docker`/`TEST_PG_URL` in container (`livePostgresExecuted: false`) |
| Vercel Production Deploy & Plan Check | **NOT VERIFIED** | Owner must confirm deployed build and Hobby vs Pro commercial eligibility |
| Supabase PostgreSQL + Private Storage | **NOT VERIFIED** | Pending one-time owner provisioning |
| Firebase Auth Live RS256 on `roarcoffee.vn` | **NOT VERIFIED** | Pending authorized domain + live token acceptance |
| payOS Live Payment & Webhook | **NOT VERIFIED** | `PAYMENT_ENABLED=false`; pending live credentials & controlled UAT |
| Resend Live Outbound/Inbound & DNS | **NOT VERIFIED** | `EMAIL_ENABLED=false`, `EMAIL_INBOUND_ENABLED=false`; pending DNS & webhook verification |

## 3. Commercial Modules & Experience Preserved
- **Email OS:** `20` bilingual templates (`EM001`–`EM020`), `11` department mailboxes (`hello`, `sales`, `b2b`, `support`, `orders`, `payment`, `accounting`, `purchasing`, `marketing`, `hr`, `admin`), sending subdomain `mail.roarcoffee.vn`, inbound subdomain `inbox.roarcoffee.vn`, root MX preserved.
- **Commercial Flows (A–E):** Retail, Coffee Shop B2B, Distributor credit, Internal ERP ops, and CS return/refund approval remain intact with server-side pricing/inventory validation and full offline/online gates.
- **Storefront & Brand:** Home, Shop, Journal, Promotions, Gift Studio, Coffee Lab, Coffee Tools, Mini Games, Nutrition 360, World Menu, Customer Account, Order Lookup, B2B Portal, VI/EN toggle, and official ROAR CIP assets preserved untouched.
- **Demo vs Production Isolation:** Synthetic CI/dev fixtures run only with isolated `ROAR_DATA_DIR` + `ROAR_CI_SYNTHETIC_FIXTURE=true`; production commercial paths strictly forbid ephemeral SQLite fallback (`resolvePrimaryWriteSource` returns `unconfigured_production`).

## 4. Next Milestone
**One-Time Service Setup (NOT another feature build):** Push RC8 to GitHub, confirm both CI jobs turn green (recording the new run ID & commit SHA), verify public-repo hygiene, complete Steps 1–11 in `ROAR_ONE_TIME_PRODUCTION_SETUP.md`, review the 7 residual dependency advisories, and unlock the 4 activation flags only after explicit owner approval.
