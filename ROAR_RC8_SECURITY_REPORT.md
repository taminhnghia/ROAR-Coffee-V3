# ROAR DOS 4.0 — RC8 Security & Dependency Closure Report

**Version:** `4.0.0-rc.8-production-verified-candidate`  
**Date:** 2027-01-01 (Prompt 20 — Final Engineering Closure)  
**Baseline Commit (External):** `8a97c9256c5f3d2cbef61c11e1e7bf97bf392c46` (CI `53069310894`: 2/2 jobs SUCCESS, 86/86 tests PASS)  
**Critical / High Advisories:** **`0` Critical / `0` High** (reduced from 17 CI advisories incl. 6 High → **6 residual: 5 moderate, 1 low**)  
**Sole Lockfile:** `bun.lock`  
**Commercial Security Gate (`ROAR_SECURITY_AUDIT_VERIFIED`):** **`false`** (pending formal owner sign-off on the 6 residual transitive advisories below)

## 1. High-Severity Closures Completed in Prompt 20
| Package | Previous → Resolved | Advisories Cleared | How Resolved & Verified |
|---|---|---|---|
| `ws` | `^8.23.0` → `8.23.4` (dep + override) | **4 High** (`GHSA-rx28-c24h-x234`, `GHSA-w7p6-25gg-jppr`, `GHSA-8862-65x6-997w`, `GHSA-25qv-j4h4-x525`) | Compatible patch upgrade + `overrides.ws` |
| `@grpc/grpc-js` (via `firebase`) | `1.9.16` → `1.14.7` (`firebase` `^13.4.0` → `^13.5.1`) | **1 High** (`GHSA-m9gg-hp2v-232j`), **1 Low** (`GHSA-f596-whhp-79r4`) | Upstream compatible `firebase` upgrade (`@firebase/firestore@4.21.0`) — no forced override |
| `unzipper` (via `exceljs`) | `0.10.14` → `0.12.5` (override) | **1 High** (`GHSA-2756-j7rr-9464`) | Override + live `exceljs@4.4.0` XLSX write/load roundtrip verified |
| `@isaacs/nonrecursive-glob-match` | override `1.1.15` | **1 Moderate** (`GHSA-69rp-mmxg-f33g`) | Compatible patch override |
| `minimatch` (`11.x` branch) | `11.0.13` → `11.0.33` | **3 Moderate** (`11.x` range) | `bun update minimatch` within `11.x` |
| `cross-spawn` / `websocket-driver` | `7.1.2` / `0.8.3` (prior overrides) | Prior **1 Critical / 1 High** | Preserved intact |

## 2. Live `bun audit` Analysis & Exposure Assessment (6 Residual Advisories: 0 Critical, 0 High)
| Package | Version(s) | Severity | Dependency Path | Runtime Exposure & Exploitability | Mitigation | Why Retained (No Forced Major) |
|---|---|---|---|---|---|---|
| `glob` | `11.1.0`, `7.2.3` | **Moderate** (`GHSA-ph72-6qx5-m2gq`, `GHSA-3g3m-2fjr-6pw4`), **Low** (`GHSA-w4g8-mp59-hhc3`) | `vite-plugin-pwa > workbox-build > glob`; `exceljs > archiver > archiver-utils > glob` | Build-time tooling / client export packaging only; no untrusted server-side glob traversal. | Not imported by runtime APIs (`server/` or `api/`). | Major jumps (`>=13.0.7` / `>=15.0.14`) break `workbox-build` and CJS `archiver-utils`. |
| `minimatch` | `10.2.6`, `5.1.9`, `3.1.5` (note: `11.0.33` is outside affected ranges) | **Moderate** (`GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4`) | `eslint`, `@firebase/eslint-plugin-security-rules`, `vite-plugin-pwa`, `exceljs > archiver > archiver-utils` | Dev/lint/build tooling only; no HTTP-exposed glob input. | Not reachable from HTTP requests. | Forcing ESM-only `minimatch@11` breaks CJS `archiver-utils` / `exceljs`. |
| `uuid` | `8.3.2` | **Moderate** (`GHSA-w5hq-g745-h8pq`) | `exceljs@4.4.0 > uuid` | Bounds check applies only when external `buf` is passed to v3/v5/v6. ROAR uses `node:crypto` `randomUUID()`. | Never called with user-controlled output buffers. | Forcing `uuid@11+` breaks CJS `exceljs@4.4.0`. |

> **Recommendation:** Do **not** force breaking ESM-only major overrides (`glob`, `minimatch`, `uuid`) until upstream `exceljs` / `workbox-build` publish compatible updates. Formal owner sign-off is required before setting `ROAR_SECURITY_AUDIT_VERIFIED=true`.

## 3. Application & API Security Controls Preserved in RC8
- **Fail-Closed Auth & Isolation:** Unauthenticated requests return `401`; non-admin / cross-customer requests return `403`; tenant + company scoping enforced server-side.
- **No Silent SQLite Fallback in Production:** `resolvePrimaryWriteSource` returns `unconfigured_production` on `VERCEL=1` or `NODE_ENV=production` without `SUPABASE_DB_URL`.
- **Zero Serverless FS/SQLite Writes:** All **12/12** files under `api/` stay within Vercel Hobby limits and contain zero `better-sqlite3`, `server/db`, or `fs.writeFile*` calls.
- **Editorial RLS & Private Media:** Migration `004_roar_market_bulletin.sql` revokes direct base-table `SELECT` from `PUBLIC`/`anon`/`authenticated`, serves public reads via `security_barrier` view `public.roar_editorial_articles_public`, and keeps `editorial/` cover images private behind `/api/journal/media/:key`.
- **Payment & Email Safety:** Durable payOS reservation with `provider_unknown` lock, `POST /api/payment/reconcile` (`409 provider_status_unrecognized`), notification-only legacy `api/webhooks/vietqr.ts`, raw-byte Svix webhook verification, and default `EMAIL_REPLY_TO=support@inbox.roarcoffee.vn` protecting root MX.
- **Zero Secrets in Repo / Templates:** `.env.example` contains empty placeholders only; `scripts/roar-secret-scan.ts` enforces public snapshot allowlist and blocks tracked DB/export/key/env artifacts.
