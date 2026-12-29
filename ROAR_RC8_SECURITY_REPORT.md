# ROAR DOS 4.0 — RC8 Security & Dependency Closure Report

**Version:** `4.0.0-rc.8-production-verified-candidate`  
**Date:** 2026-12-28  
**Critical Advisories:** **`0`** (reduced earlier from 1 critical / 7 high via `cross-spawn@7.1.2` and `websocket-driver@0.8.3` overrides)  
**Secret & Artifact Scan (`npm run security:scan`):** **`0` findings**  
**Commercial Security Gate (`ROAR_SECURITY_AUDIT_VERIFIED`):** **`false`** (pending formal owner sign-off on the 7 residual advisories below)

## 1. Live `bun audit` Analysis & Exposure Assessment (7 Residual Advisories)
| Package | Version(s) | Severity | Dependency Path | Runtime Exposure & Exploitability | Mitigation | Upgrade Blocker | Required Owner Approval |
|---|---|---|---|---|---|---|---|
| `@grpc/grpc-js` | `1.9.16` | **High** (`GHSA-m9gg-hp2v-232j`), **Low** (`GHSA-f596-whhp-79r4`) | `firebase > @firebase/firestore-compat > @firebase/firestore > @grpc/grpc-js` | **Not reachable in ROAR runtime.** Browser client uses Web SDK (HTTPS/WebChannel, no `@grpc/grpc-js`). Server (`server/firebaseAuthVerifier.ts`) verifies Firebase ID tokens via HTTPS RS256 JWKS; zero imports of `firebase/firestore` or `@grpc/grpc-js` exist in `server/` or `api/`. | No gRPC server or custom TLS `getAuthContext` exposed anywhere in app. | Patched version `>=1.13.6` crosses pinned minor range inside `@firebase/firestore@4.20.0`; forcing override risks breaking Node compatibility without upstream `firebase` upgrade. | **Required** (risk-acceptance sign-off or wait for upstream `firebase` release). |
| `unzipper` | `0.10.14` | **High** (`GHSA-2756-j7rr-9464`) | `exceljs@4.4.0 > unzipper` | **Browser-only / admin-only.** Zero `exceljs` imports exist in `server/` or `api/`. Zip Slip arbitrary filesystem write does **not** apply inside browser sandboxes. | `src/lib/excelSecurity.ts` + `src/lib/spreadsheetService.ts` enforce PKZIP header validation, reject legacy `.xls`/executables, bound file size/sheets/rows/cells, and neutralize CSV/XLSX formula injection (`'=`). | Advisory affects `<=0.12.4`; no patched `unzipper` release published upstream for `exceljs@4.4.0`. | **Required** (risk-acceptance sign-off based on browser-only non-filesystem reachability). |
| `glob` | `11.1.0`, `7.2.3` | **Moderate** (`GHSA-3g3m-2fjr-6pw4`) | `vite-plugin-pwa > workbox-build > glob`; `exceljs > archiver > archiver-utils > glob` | Build-time tooling / client export packaging only; no untrusted `AbortSignal` traversal on server. | Not imported by runtime APIs. | Major jump (`>=13.0.7`) breaks downstream `workbox-build` / `archiver-utils` peers. | Monitor / low risk. |
| `minimatch` | `11.0.13`, `10.2.6`, `5.1.9`, `3.1.5` | **Moderate** (`GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4`) | `eslint`, `@firebase/eslint-plugin-security-rules`, `vite-plugin-pwa`, `exceljs` | Dev/lint/build tooling only; no runtime user-supplied glob patterns. | Not exposed to HTTP requests. | Tied to transitive tooling chains. | Monitor / low risk. |
| `uuid` | `8.3.2` | **Moderate** (`GHSA-w5hq-g745-h8pq`) | `exceljs@4.4.0 > uuid` | Bounds check issue applies to external `buf` in v3/v5/v6. ROAR uses `node:crypto` `randomUUID()` directly. | Never called with user-controlled output buffers. | Requires major `>=11.1.1` across `exceljs`. | Monitor / low risk. |

> **Recommendation:** Do **not** force breaking major overrides in `package.json` without upstream `firebase`/`exceljs` updates and full regression testing. Formal owner risk-acceptance sign-off is required before setting `ROAR_SECURITY_AUDIT_VERIFIED=true`.

## 2. Application & API Security Controls Verified in RC8
- **Fail-Closed Auth & Isolation:** Unauthenticated requests return `401`; non-admin / cross-customer requests return `403`; tenant + company scoping enforced server-side.
- **No Silent SQLite Fallback in Production:** `resolvePrimaryWriteSource` returns `unconfigured_production` on `VERCEL=1` or `NODE_ENV=production` without `SUPABASE_DB_URL` (even if `ROAR_PRIMARY_DB=sqlite_dev_only` is set).
- **Zero Serverless FS/SQLite Writes:** All **12/12** files under `api/` were audited and confirmed free of `better-sqlite3`, `server/db`, and `fs.writeFile*`.
- **Payment Settlement Integrity:** Server-side price calculation; durable reservation before calling payOS; `provider_unknown` locked in `uq_roar_payments_one_active_payos`; `POST /api/payment/reconcile` (`{ paymentId }`) never overwrites `paid` and preserves `provider_unknown` with HTTP `409` (`provider_status_unrecognized`) on unknown remote statuses; legacy `api/webhooks/vietqr.ts` explicitly labeled `notification_only_no_ledger_mutation` with `413` payload-size guard and timing-safe secret check.
- **Email & DNS Safety:** Raw-byte Svix webhook verification, HTML sanitization, attachment validation, department RBAC across 11 mailboxes, default `replyTo` locked to `support@inbox.roarcoffee.vn` (protecting root domain MX).
- **Public Snapshot Allowlist & Repo Scanner:** `server/snapshot.ts` enforces explicit table/field allowlist; `scripts/roar-secret-scan.ts` checks prohibited DB/export/key/env files across the whole repo and Git tracked files (`git ls-files`).
- **Setup Wizard Integrity:** `ErpProductionConfigCenterPanel.tsx` displays zero secret values, allows zero manual checkbox overrides, and keeps Step 12 unverified while `productionActivationLocked === true`.
