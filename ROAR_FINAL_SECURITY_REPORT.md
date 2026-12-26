# ROAR DOS 4.0 — Final Security Report (`4.0.0-rc.7-production-candidate`)

**Date:** 2026-12-26  
**Repository:** `https://github.com/taminhnghia/ROAR-Coffee-V3.git`  
**Status:** Release candidate — **0 Critical advisories**, **0 secret-scan findings**, **commercial activation locked (`productionReady: false`)**.

## 1. Data Protection & Public Repository Hygiene
- **Explicit Public Snapshot Allowlist:** Replaced denylist sanitization in `server/snapshot.ts` with `PUBLIC_SNAPSHOT_FIELD_ALLOWLIST` (16 tables) and `PUBLIC_SITE_SETTING_KEYS` (21 public keys). Regenerated `public/roar-snapshot.json` cleanly — removed `admin@roarcoffee.vn`, `socialflow_posts.created_by`, `safety_notes`, `webhook_delivery_status`, `products.is_demo_data`, `promotions.used_count`, `wallet_approval_mode`, and internal operational tables (`socialflow_inbox`, `inventory_logs`, `crm_automation_rules`, `crm_automation_runs`, `socialflow_automations`, `socialflow_campaigns`, `socialflow_logs`).
- **Strengthened Secret & Artifact Scanner:** Upgraded `scripts/roar-secret-scan.ts` (`npm run security:scan`) to detect prohibited DB/export/key/env files (`*.db`, `*.sqlite`, `*.dump`, `*.bak`, `*.pem`, `*.key`, `data/roar-cms-snapshot.json`, `data/erp/`, `data/tts-cache/`, real `.env` files) across the entire repo (including Git tracked files via `git ls-files`), not only under `public/`.
- **`.gitignore` Hardening:** Added rules excluding `data/*.db`, `data/*.sqlite`, `data/*.sqlite3`, `data/roar-cms-snapshot.json`, `data/tts-cache/`, `data/erp/`, `*.bak`, `*.dump`, `*.sql.gz`, `*.pem`, `*.key`.
- **Safe Public-Repo Remediation Plan (Owner Approval Required — Not Auto-Executed):**
  1. This build container does not include `.git` history; run `git ls-files data/` on your local clone/GitHub.
  2. Export and verify an encrypted offline backup of `data/roar_coffee.db` and `data/roar-cms-snapshot.json`.
  3. Untrack operational exports without deleting local copies: `git rm --cached data/roar_coffee.db data/roar-cms-snapshot.json data/roar-coffee.sqlite`.
  4. If historical commits ever exposed customer records or secrets, schedule owner-approved history cleanup (`git-filter-repo`) and rotate any affected credentials (`AUTH_SECRET`, `PAYOS_*`, `RESEND_*`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`).

## 2. Dependency Security Remediation (`bun audit`)
Applied safe, non-breaking `overrides` in `package.json` (`bun.lock` remains the sole lockfile):
- **`cross-spawn`: `7.0.6 → 7.1.2`** — eliminated **1 Critical + 2 High** Windows command/arg injection advisories.
- **`websocket-driver`: `0.8.1 → 0.8.3`** — eliminated **3 High** memory/crash advisories.

**Result:** Dropped from **13 advisories (1 critical, 7 high, 4 moderate, 1 low)** → **7 advisories (0 critical, 2 high, 4 moderate, 1 low)**.

### Residual Advisories (Not Force-Upgraded to Avoid Breaking Majors)
| Package | Severity | Chain | Reachability & Mitigation | Blocks Release? |
|---|---|---|---|---|
| `@grpc/grpc-js@1.9.16` | 1 high, 1 low | `firebase > @firebase/firestore` | Node-side gRPC only; ROAR browser client uses Web SDK and server verifies Firebase ID tokens via HTTPS RS256 JWKS. Monitor compatible `firebase` upgrade. | Owner risk-acceptance required |
| `unzipper@0.10.14` | 1 high | `exceljs > unzipper` | Admin-only spreadsheet workflows bounded by `src/lib/excelSecurity.ts` (file size, ext, sheet/row/cell limits). | Owner risk-acceptance required |
| `glob@11.1.0, 7.2.3` | 1 moderate | `vite-plugin-pwa`, `exceljs` | Build-time tooling / controlled export; not exposed to untrusted AbortSignal user paths. | Low / Monitor |
| `minimatch@11/10/5/3` | 2 moderate | `eslint`, `vite-plugin-pwa`, `exceljs` | Dev/build tooling; no untrusted glob pattern evaluation in runtime APIs. | Low / Monitor |
| `uuid@8.3.2` | 1 moderate | `exceljs > uuid` | Bounds check applies to external `buf` v3/v5/v6; ROAR uses `node:crypto` `randomUUID()`. | Low / Monitor |

## 3. Application & API Security Controls Verified
- **Fail-Closed Auth & Ownership:** Protected routes deny by default (`401`/`403`) across both Vercel (`api/production.ts`) and Express dev (`server/productionOpsRoutes.ts`).
- **Payment Integrity:** Server-side price calculation, durable intent reservation before payOS call, `provider_unknown` locked inside `uq_roar_payments_one_active_payos`, admin-only `POST /api/payment/reconcile` (`{ paymentId }`, never overwrites `paid`, and preserves `provider_unknown` with HTTP `409` `provider_status_unrecognized` on unknown remote statuses), atomic webhook commit before HTTP `200`, and full offline acceptance gates on `cod`/`manual_bank_transfer`/`b2b_credit`.
- **Email Security:** Exact raw-byte Svix webhook verification, HTML sanitization, attachment validation, department RBAC across 11 mailboxes, immediate awaited leased delivery (`Idempotency-Key`), and free gated retry workflow.
- **Commercial Lock:** `ROAR_SECURITY_AUDIT_VERIFIED` remains `false` (never hardcoded `true`) pending owner sign-off on the residual advisories above.
