# ROAR DOS 4.0 — Pre-Upgrade Baseline

- **Recorded**: 2026-12-20
- **Node/TS Verification Tool**: `tsc --noEmit` (`npm run lint`)
- **Build Verification Tool**: `vite build` (`npm run build`)
- **Security Rules Linter**: `npx eslint firestore.rules`
- **Dependency Scanner**: `bun audit` (read-only)

## Baseline Results (Before Sprint 01 Edits)

| Check | Result | Notes |
| :--- | :--- | :--- |
| TypeScript (`tsc --noEmit`) | **PASS (0 errors)** | Verified at end of Wave-3 |
| Production Build (`vite build`) | **PASS** | Lazy chunks verified (`B2bQuoteAcceptPage`, `ErpCustomerFlowHubModal`) |
| Firestore Rules (`npx eslint firestore.rules`) | **PASS (0 errors)** | 2,386 lines, default-deny enforced |
| Dependency Audit (`bun audit`) | **14 advisories** | 1 critical, 8 high, 4 moderate, 1 low (tracked as R-02) |
| Live Health (`GET /api/health`) | **HTTP 200** | SQLite connected (`data/roar_coffee.db`, 207 tables, 3.4 MB) |
| Wave-3 Auth Guards | **HTTP 401 on all `/api/erp/ops3/*`** | Verified unauthenticated rejection |
| Git Branching | **Blocked (not a git repo)** | No `.git` metadata in workspace |

## Codebase Footprint
- `src/pages/*.tsx`: 85 files
- `src/components/**/*.tsx`: 394 files
- `src/nexo-erp/**/*.{ts,tsx}`: 128 files
- `server/**/*.ts`: 58 files (+ 6 root `server*.ts`, 7 `src/server/*.ts`)
- `api/**/*.ts`: 11 files
- `<Route>` declarations in `src/App.tsx`: 463
- Express endpoints across backend: 1,205
- SQLite tables: 207 (`data/roar_coffee.db`)

## Regression Guardrails for All Subsequent Sprints
1. Never run `tsc --noEmit` and `vite build` in parallel on this 4096 MB container (OOM safety).
2. Preserve all 463 routes and 207 SQLite tables unless replaced by an explicit migration + rollback.
3. Re-run `npm test`, `npm run lint`, `npm run build`, and live endpoint smoke checks after each sprint.
