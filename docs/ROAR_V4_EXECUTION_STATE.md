# ROAR DOS 4.0 — Execution State (`4.0.0-alpha.3-stable`)

- **Current Version:** `4.0.0-alpha.3-stable`
- **Previous Version:** `4.0.0-alpha.2`
- **Stage:** `alpha-stable` (*Functional First, Stability First, Low Cost, Deferred Infrastructure*)
- **Production Ready:** `false`
- **Official Tagline:** `ROAR Coffee – Khơi bản lĩnh. Đậm chất riêng.`
- **Package Manager / Lockfile:** Bun `1.4.5` + `bun.lock` (single lockfile; no `package-lock.json`)
- **Database:** SQLite single-file (`data/roar_coffee.db`, 214 tables, 1,688 rows, `integrity_check = ok`, `0` FK violations, `0` duplicate SKUs)

## Completed in `4.0.0-alpha.3-stable`
1. Fixed `.github/workflows/roar-dos-ci.yml` (`oven-sh/setup-bun@v2` + `bun install --frozen-lockfile`, removed broken `cache: 'npm'` / `npm ci`, added native `better-sqlite3` Node 22 check, DB validate/reconcile, typecheck, tests, Firestore rules lint, `bun audit`, build, and Node 22 start-path import check).
2. Removed vulnerable `xlsx@0.18.5` completely and migrated all 32 files (30 static + 2 dynamic) to lazy-loaded `src/lib/spreadsheetService.ts` backed by `exceljs`.
3. Fixed `vite.config.ts` (`manualChunks` `vendor-exceljs` & `optimizeDeps.include` `'exceljs'`) and resilient ESM/CJS/UMD Workbook loader so Vite dev/prod never throw `default` export errors.
4. Added `server/services/roarDomainServices.ts` & `server/services/registerAlpha3StableRoutes.ts` (Operating Mode detection, 19-group Master Data Hub, Consistency check, Authoritative Pricing, Idempotent Outbox, Inventory Reserve/Issue/Restore, Payment Ledger, Loyalty Guards, Live Reconciliation).
5. Added least-privilege `requireAdminPermission(permission)` middleware protecting all Alpha 3 Stable admin endpoints (`401`/`403` verified).
6. Added persistent SQLite `roar_order_idempotency` check inside `POST /api/orders` in `server.ts`.
7. Added `src/components/OperatingModeBadge.tsx` mounted cleanly inside `AdminCmsPage` and `RoarErpPage` headers.
8. Added safe non-destructive `scripts/roar-db-cli.ts` (`inspect`, `validate`, `reconcile`, `backup`).
9. Removed hardcoded demo passwords from `README.md` (`0` remaining matches across `README.md`, `docs/`, `src/`, `server/`).
10. Added `tests/roar-v4-alpha3-stable.test.ts` — **23/23 tests passing** including full 12-step E2E HTTP API workflow on cloned isolated SQLite DB.
11. Authored `docs/ROAR_V4_DEFERRED_SERVICES.md` and updated roadmap, test report, readiness, status JSON, README, and CHANGELOG.
