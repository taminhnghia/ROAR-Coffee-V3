# ROAR DOS 4.0 — Production Readiness Checklist (`4.0.0-alpha.2`)

**Verdict: NOT YET PRODUCTION-READY** (Alpha 2 security & data foundation complete; launch gates below remain open).

| Gate | Status | Evidence / Action Required |
| --- | --- | --- |
| Zero hardcoded demo passwords | **READY** | 0 matches in `src/` & `server/` |
| Deny-by-default RBAC & tenant helper | **READY** | 10/10 RBAC + scope tests pass |
| Persistent sessions & single-use SSE tickets | **READY** | `erp_sessions`, `erp_sse_tickets`, `revoked_session_jtis` live; `?token=` returns `401` |
| Typecheck, tests, rules lint, Vite build | **READY** | `tsc`: 0 errors · `npm test`: 18/18 · `eslint`: 0 errors · `vite build`: ok |
| Backup & restore integrity check | **READY** | `PRAGMA integrity_check = ok` on backup copy |
| Production `AUTH_SECRET` (`>= 32` chars) | **ACTION REQUIRED** | Configure in Secrets panel before production deploy |
| `ROAR_ERP_DISABLE_DEMO_SWITCH=true` | **ACTION REQUIRED** | Verify in production env |
| Dependency vulnerabilities (`bun audit`) | **TRACKED (14)** | 1 critical (`cross-spawn`), 8 high (`xlsx@0.18.5`, `websocket-driver`, `@grpc/grpc-js`), 4 moderate, 1 low |
| PostgreSQL migration & runtime | **NOT STARTED** | Schema & dry-run CLI ready; staging DB not provisioned |
| GitHub CI execution | **BLOCKED** | Sync workspace to GitHub (`feature/roar-dos-v4`) |
