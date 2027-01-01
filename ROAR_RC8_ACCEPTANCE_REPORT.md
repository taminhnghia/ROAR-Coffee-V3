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
| Automated Test Suite (`npm test`) | **Verified (77/77)** | All 73 prior tests (6 CI DB-path fixes) + 4 new Market Bulletin tests; 0 failed / 0 skipped |
| Isolated Synthetic CI Pipeline | **Verified** | Temp `ROAR_DATA_DIR` (`$GITHUB_ENV`): `db:ci-fixture` (200+ tables via route registrars), `db:validate`, `db:reconcile`; `public/roar-snapshot.json` untouched |
| Repo-Wide Secret & Artifact Scan (`npm run security:scan`) | **Verified (0 findings)** | 966 files scanned; blocks DB/export/key/env files repo-wide and enforces public snapshot allowlist (`cms_edited` stripped from public `journal_articles`) |
| Vercel Function Budget & Lockfile | **Verified** | **12 / 12** `api/**/*.ts` files, sole lockfile `bun.lock`, zero SQLite/fs writes in `api/` |
| Market Bulletin (`/ban-tin-thi-truong`, `/:slug`) | **Verified (local)** | Bilingual VI/EN pages reusing `journal_articles`, `series` filtering, idempotent draft import (`POST /api/admin/journal/import`), `draft → qc_pending → published` workflow, OG/NewsArticle via `/api/og` |
| Dependency Audit (`bun audit`) | **0 Critical / 7 Residual** | 2 high (`@grpc/grpc-js@1.9.16`, `unzipper@0.10.14`), 4 mod, 1 low — see `ROAR_RC8_SECURITY_REPORT.md` |
| Dev Server Live Route Checks (`127.0.0.1:3000`) | **Verified** | `/api/health` 200, `/api/production/status` 200 locked, `/api/journal` 200, `/api/admin/journal/import` 401, `/ban-tin-thi-truong` 200 |
| GitHub Actions `verify` Job (`162201244470` / run `52434265242`) | **Fixed locally / NOT VERIFIED on GitHub** | Previous run failed 67/73 due to hardcoded `data/roar_coffee.db`; no `.git` metadata in container — push to confirm green rerun |
| GitHub Actions `postgres-integration` (`162201244798` / run `52434265242`) | **SUCCESS (prior run cited)** | PG 16 job passed in run `52434265242`; local container has no `psql`/`docker`/`TEST_PG_URL` (`livePostgresExecuted: false`) |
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

## 5. Market Bulletin Final Closure Evidence (RC8)

- **Baseline CI Cited:** Run `52437803554` — SUCCESS (2/2 jobs).
- **Local Verification Results:** `tsc --noEmit` PASS, `vite build` PASS, `tests/roar-v4-market-bulletin.test.ts` + `tests/roar-v4-market-bulletin-e2e.test.ts` **7/7 PASS** (full spawned Express HTTP E2E with concurrent `Promise.all` imports, `401`/`403`/`409`, restart persistence, dynamic `/sitemap-market.xml`, unpublish cleanup, and PG `503` fail-closed + transactional idempotency), `security:scan` **0 findings / 970 files**, `smoke:vercel` **12/12 `api/*.ts`**, `pg:validate` `ok: true`, sole lockfile `bun.lock`.
- **Snapshot Integrity:** `public/roar-snapshot.json` verified pretty-printed (`29,802` lines) with **0 record loss** vs `data/roar_coffee.db` (`96/96` products, `80/80` Journal B001–B080, `50/50` handbook, `12/12` CMS pages).
- **Live Dev Server Checks (`127.0.0.1:3000`):** `/api/health` 200, `/api/production/status` 200 (all 4 commercial flags `false`), `/api/journal?stream=market_news` `{"articles":[]}`, `/api/journal?stream=journal` `80` articles, `/sitemap-market.xml` 200, `/api/admin/journal/import` 401, `/ban-tin-thi-truong` 200.
- **Not Verified in Container (Honest Limitations):** No `.git` metadata (no new commit SHA generated locally), no Playwright/Chromium installed (automated browser screenshots NOT executed), no live PostgreSQL (`004_roar_market_bulletin.sql` NOT executed on production), no Vercel deploy, no real article published, commercial activation remains locked.

## 6. Prompt 18 — Final Production Setup Preparation Evidence (RC8)

- **Baseline CI Cited:** Run `52444858613` — SUCCESS (both jobs passed).
- **Local Verification Results (2026-12-29):**
  - `db:ci-fixture` (isolated `ROAR_DATA_DIR`, `ROAR_CI_SYNTHETIC_FIXTURE=true`): `ok: true` (`219` tables, `97` products, `syntheticOnly: true`).
  - `db:validate`: `ok: true` (`0` FK violations, `0` duplicate SKUs).
  - `db:reconcile`: `ok: true` (`0` negative stock/wallet/points, `0` orphan items).
  - `pg:validate`: `ok: true` (`001`, `002`, `003`, `004` all present with transaction wrappers, ledger inserts, and `0` ordering errors; `livePostgresExecuted: false`).
  - `npm test`: **85/85 PASS**, **0 fail**, **0 skipped** (includes `tests/roar-v4-prompt18-readiness.test.ts` and updated `MB06` mock parameter alignment).
  - `security:scan`: `ok: true`, **`0` findings across `972` files**.
  - `npm run lint` (`tsc --noEmit`): **PASS (`0` errors)**.
  - `npm run build` (`vite build`): **PASS (`13.88s`, PWA `498` entries)**.
  - `npm run smoke:vercel`: `ok: true` (**12/12 `api/**/*.ts`**, sole lockfile `bun.lock`, `distVerified: true`, `commercialTransactionsAllowed: false`).
- **Live Dev Server Checks (`127.0.0.1:3000`):** `/api/health` 200 (`db: "connected"`, `activeProducts: 81`), `/api/production/status` 200 (`commercialTransactionsAllowed: false`, `productionReady: false`, `productionActivationLocked: true`, `requiredGatePassedCount: 0/12`), `/api/journal?stream=market_news` 200 (`{"articles":[]}`), `/api/journal?stream=journal` 200, `/sitemap-market.xml` 200, `/ban-tin-thi-truong` 200, unauthenticated `POST /api/admin/journal/import` 401. Note: local Express returns `404` for `POST /api/admin/journal/media` because private Supabase Storage media upload/delivery is implemented inside Vercel `api/production.ts`.
- **Not Verified in Container (Honest Limitations):** No `.git` metadata (cannot create commits or cite a new SHA), no `psql`/`docker`/`TEST_PG_URL` (live PostgreSQL 16 execution of `004` runs in GitHub Actions only), no Playwright/Chromium installed (automated browser tests skipped honestly), migration `004` NOT executed on production, no Vercel deploy, no real article published, all 4 commercial flags remain `false`.

## 7. Prompt 19 — CI Final Closure Evidence (RC8)

- **Baseline Cited:** `taminhnghia/ROAR-Coffee-V3` `main` `9ec4ddd2cfb3ae428511b582117263b147207afc`
- **Reported Failing CI Run:** `53066922791` — `verify`: **SUCCESS**; `postgres-integration` (job `164325077028`): **FAILURE** (`SQLSTATE 25P02` at `scripts/roar-pg-integration-check.ts:429` after expected `42501` denial aborted the transaction block before `storage_path` and `roar_editorial_articles_public` queries ran).
- **Minimal P0 Fix Applied:**
  - `scripts/roar-pg-integration-check.ts`: Added exported `expectPermissionDeniedInSavepoint(client, savepointName, sql)` wrapping each expected denial (`roar_sp_deny_articles`, `roar_sp_deny_media`) in `SAVEPOINT` → query → `ROLLBACK TO SAVEPOINT` → `RELEASE SAVEPOINT`; accepts **only exact `SQLSTATE 42501`**, rethrows any other error, returns `false` if unexpectedly permitted, and guards `main()` behind direct entrypoint execution so regression tests can import the helper without side effects. **Zero** changes to RLS, `GRANT`, migrations, or production schema.
  - `tests/roar-v4-prompt18-readiness.test.ts`: Added `Prompt 19` regression test simulating PostgreSQL's `25P02` abort state machine (verifies both `42501` denials keep the transaction healthy, public view query succeeds, unexpected `42P01` rethrows, and unexpectedly allowed `SELECT` returns `false`).
- **Local Verification Results (2026-12-31):**
  - `db:ci-fixture` / `db:validate` / `db:reconcile` (isolated `ROAR_DATA_DIR`, `ROAR_CI_SYNTHETIC_FIXTURE=true`): `ok: true` (`219` tables, `0` FK violations, `0` duplicate SKUs, `0` negative balances, `0` orphan items).
  - `pg:validate`: `ok: true` (`001`–`004` present, tx-wrapped, ledger-recorded, `0` ordering errors; `livePostgresExecuted: false`).
  - `pg:integration`: `ok: true`, **`skipped: true`, `livePostgresExecuted: false`** (`TEST_PG_URL` unset; no `psql`/`postgres`/`docker` installed in container).
  - `bun run lint` (`tsc --noEmit`): **PASS (`0` errors)**.
  - `bun run test`: **86/86 PASS**, **0 fail**, **0 skipped**.
  - `bun run security:scan`: `ok: true`, **`0` findings across `972` files**.
  - `bun run build`: **PASS (`13.27s`, PWA `498` entries)**.
  - `bun run smoke:vercel`: `ok: true` (**12/12 `api/**/*.ts`**, sole lockfile `bun.lock`, `distVerified: true`, `commercialTransactionsAllowed: false`).
  - Snapshot preserved untouched: `public/roar-snapshot.json` (`96` products, `80` `journal_articles`, `12` `cms_pages`). New compact hide/show admin sidebar in `src/pages/AdminCmsPage.tsx`, Market Bulletin, Journal, CIP assets, and ERP modules preserved.
- **Still NOT VERIFIED (No Auto-Verification Claimed):**
  - Container has **no `.git` metadata** and **no local PostgreSQL 16**: changes are **not yet pushed** from this container, no new commit SHA or CI run ID exists yet, and **live PostgreSQL 16 execution of `pg:integration` remains `NOT VERIFIED`**.
  - Do **not** proceed to One-Time Production Setup until the user pushes via GitHub and confirms **both** `verify` and `postgres-integration` pass on the new CI run.
  - `productionReady: false`, all 4 commercial flags remain `false`, zero production migrations executed, zero paid services created.

## 8. Prompt 20 — Final Engineering Closure & Commercial Readiness (RC8)

- **External Baseline Cited:** `8a97c9256c5f3d2cbef61c11e1e7bf97bf392c46` — CI run **`53069310894`**: **2/2 jobs SUCCESS, 86/86 tests PASS** (live: `productionReady=false`, `requiredGatePassedCount=0/12`).
- **Security Closure (`bun audit`):** Reduced from **17 advisories (6 HIGH)** → **6 residual transitive advisories (`0` Critical, `0` High, `5` Moderate, `1` Low)**:
  - `ws` `^8.23.0` → **`8.23.4`** (+ override), clearing 4 HIGH advisories.
  - `firebase` `^13.4.0` → **`^13.5.1`** (`@grpc/grpc-js@1.14.7`), clearing 1 HIGH + 1 LOW without risky overrides.
  - `unzipper` override → **`0.12.5`**, clearing 1 HIGH (verified with live `exceljs@4.4.0` XLSX write/load roundtrip).
  - `@isaacs/nonrecursive-glob-match` override → **`1.1.15`** + `minimatch` `11.0.13` → **`11.0.33`**.
  - Sole lockfile preserved: **`bun.lock`**. Residual `glob`/`minimatch` (`<11`)/`uuid@8.3.2` documented honestly in `ROAR_RC8_SECURITY_REPORT.md`.
- **Editorial Operations:** Preserved independent `/ban-tin-thi-truong` and `/journal` streams; added pure `buildEditorialSharePacket(...)` (`shared/editorialStreams.ts`) and compact **Chia sẻ thủ công Facebook** UI (`JournalManagerSection.tsx`) generating canonical URLs + non-fabricated VI/EN captions for manual posting to `https://www.facebook.com/RoArCoffee.vn/` (`readyToShare` gated strictly to published articles).
- **Commercial / ERP & Snapshot Consistency:** Verified `public/roar-snapshot.json` intact (`96` products / `96` unique SKUs / `0` dupes / `279` inline `variants_json` entries / `0` invalid JSON / `0` negative price or inventory / `0` missing slugs/EN names/`image_key` / `27` green beans / `9` combos / `37` promotions / `4` membership tiers / `80` Journal / `50` handbook / `12` CMS pages).
- **One-Time Setup Polish:** `.env.example` aligned (`001→002→003→004`, `ROAR_EDITORIAL_EDITORS`/`PUBLISHERS`, `EMAIL_REPLY_TO=support@inbox.roarcoffee.vn`, all secrets empty); Step 1 in Setup Center & `ROAR_ONE_TIME_PRODUCTION_SETUP.md` checks/reuses existing Supabase projects before creating new ones; `ROAR_PRODUCTION_BLOCKERS.json` and `docs/roar-v4-status.json` synced from stale RC7/Prompt 17 to RC8 Prompt 20.
- **Local Verification Results (2027-01-01):**
  - `db:ci-fixture` / `db:validate` / `db:reconcile` (isolated `ROAR_DATA_DIR`, `ROAR_CI_SYNTHETIC_FIXTURE=true`): `ok: true` (`219` tables, `97` synthetic products, `0` FK violations, `0` duplicate SKUs, `0` negative balances, `0` orphan items).
  - `pg:validate`: `ok: true` (`001`–`004` present, tx-wrapped, ledger-recorded, `0` ordering errors; `livePostgresExecuted: false`).
  - `pg:integration`: `ok: true`, `skipped: true`, `livePostgresExecuted: false` (`TEST_PG_URL` unset in container).
  - `bun run lint` (`tsc --noEmit`): **PASS (`0` errors)**.
  - `bun run test`: **`91/91` PASS, `0` fail, `0` skipped** (86 baseline + 5 new `tests/roar-v4-prompt20-closure.test.ts`).
  - `bun run security:scan`: `ok: true`, **`0` findings across `973` files**.
  - `bun audit`: **`6` residual (`0` critical, `0` high, `5` moderate, `1` low)**.
  - `bun run build`: **PASS (`13.86s`, PWA `498` entries)**.
  - `bun run smoke:vercel`: `ok: true` (**12/12 `api/**/*.ts`**, sole lockfile `bun.lock`, `distVerified: true`, `commercialTransactionsAllowed: false`).
- **Not Verified in Container:** No `.git` metadata (no new commit SHA/push from container), no local PostgreSQL 16 / `docker` / Playwright, no production migration executed, no live payOS/Resend/Vercel deployment verified. `productionReady: false`, all 4 commercial flags remain `false`.
