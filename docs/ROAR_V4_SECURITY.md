# ROAR DOS 4.0 — Security Architecture & Hardening Report (`4.0.0-alpha.2`)

> Verified on `2026-12-20` · Repository reference: `ROAR-Coffee-V3` · Release: `4.0.0-alpha.2`

## 1. Security Controls Implemented in Alpha 2

| Control | Status | Evidence |
| --- | --- | --- |
| Remove hardcoded plaintext demo passwords from client & server defaults (`AC01`) | **Completed** | Cleared `AdminCmsPage.tsx`, `AccountPage.tsx`, `staticRuntime.ts`, `erpResilientFetch.ts`, `erpCompanyOrgMatrix.ts`, `erpPrintDocuments.ts`, `ErpCompanyRbacDemoPanel.tsx`, `RoarErpPage.tsx`, `server/db.ts`, `server/nexo-erp/registerRoarErpSuite.ts`, `server/nexo-erp/serverErpRbacDemoRoutes.ts`. Post-change grep: **0 literal matches**. |
| Deny-by-default admin RBAC resolution (`AC02`) | **Completed** | `resolveEffectiveAdminPermissions` in `server/auth.ts` returns `unassigned / []` for missing/`''`/`'none'` roles, `[]` for unknown roles or malformed JSON, respects explicit `'[]'`, and blocks disabled/banned/revoked accounts. Fixed `server/db.ts` silent escalation and `registerRoarErpSuite.ts` `isSuper` checks. |
| Production `AUTH_SECRET` enforcement & key rotation (`AC03`) | **Completed** | `server/auth.ts` rejects missing/weak secrets (`>= 32` chars required in production), supports `AUTH_SECRET_PREVIOUS` rotation window, and exposes `registerSessionRevocationChecker`. **Operator action required**: set `AUTH_SECRET` in production Secrets panel before launch. |
| Persistent SQLite ERP sessions (`AC04`) | **Completed** | Added `erp_sessions` and `revoked_session_jtis` tables in `data/roar_coffee.db` storing SHA-256 token hashes only (never raw tokens). Verified survival across DB close/reopen and immediate logout revocation. |
| Single-use short-lived SSE tickets (`AC05`) | **Completed** | Added `POST /api/erp/realtime/ticket` (60s TTL, SHA-256 hash stored in `erp_sse_tickets`, atomic single-consume update). `GET /api/erp/realtime/stream?token=...` now explicitly returns **401**. |
| Multi-tenant / company isolation helper (`AC06`, `AC07`) | **Completed (foundation)** | Added `hasScopedPermission` checking `tenantId`, `companyId`, and `revoked`/`unassigned` denial in `server/auth.ts`. Covered by automated tests. Full route-by-route tenant scoping across all 206 SQLite tables remains on Alpha 3 roadmap. |
| Excel/CSV security guards (`AC08`) | **Mitigated / Guarded** | Created centralized `src/lib/excelSecurity.ts` (5 MB max, 10 sheets, 10,000 rows, 250,000 cells, extension/MIME allowlist, formula-injection neutralization) and wired it into `src/nexo-erp/utils/erpProductExcelUtils.ts`. |
| Production demo-switch fail-closed | **Completed** | `POST /api/erp/auth/company-session` requires an authenticated manager session when `NODE_ENV=production` unless `ROAR_ERP_ENABLE_DEMO_SWITCH=true` is explicitly set. |

## 2. Dependency Audit Summary (`bun audit --json` — `2026-12-20`)

Total advisories reported: **14** (**1 critical**, **8 high**, **4 moderate**, **1 low**). **Not hidden or marked clean** — tracked for remediation:

| Package | Severity | Count | Assessment & Remediation Path |
| --- | --- | ---: | --- |
| `xlsx@0.18.5` | high | 2 | Imported across 30 ERP/CMS files. Prototype pollution & ReDoS advisories. **Mitigation**: `src/lib/excelSecurity.ts` bounds & formula-injection guard active; migrate to patched streaming parser (e.g., `exceljs` or server-isolated parser) in Alpha 3 with regression suite. |
| `cross-spawn` | critical (1), high (2) | 3 | Transitive tooling dependency; advisories target Windows batch spawning (Linux Cloud Run runtime unaffected in current container). Pin/override patched version during lockfile refresh. |
| `websocket-driver` | high | 3 | Transitive dependency (via Firebase/gRPC stack). Update parent SDKs on next minor upgrade cycle. |
| `@grpc/grpc-js` | high (1), low (1) | 2 | Transitive dependency (`firebase` SDK). Upgrade Firebase SDK when compatible release is available. |
| `glob` / `minimatch` | moderate | 4 | Transitive CLI/lint dependencies. Update in devDependency refresh. |

## 3. Production Blockers Before Go-Live

1. Set a strong random `AUTH_SECRET` (`>= 32` characters) in production environment secrets.
2. Verify `ROAR_ERP_DISABLE_DEMO_SWITCH=true` and do **not** set `ROAR_ERP_ENABLE_DEMO_SWITCH=true` in production.
3. Sync workspace to GitHub (`feature/roar-dos-v4` branch) so `.github/workflows/roar-dos-ci.yml` executes on PRs.
4. Rotate any legacy accounts that previously used old demo defaults prior to Alpha 2 hardening.
