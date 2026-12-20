# Changelog — ROAR Coffee / ROAR DOS

## [4.0.0-alpha.2] - 2026-12-20 — Secure Enterprise Data Foundation
### Security
- Removed all hardcoded plaintext demo passwords from client bundles, UI autofill buttons, and server defaults (`0` remaining matches).
- Hardened `resolveEffectiveAdminPermissions` to strict deny-by-default (no implicit `super_admin` escalation for missing/`none`/unknown roles; respects explicit `'[]'`; fails closed on malformed JSON or disabled accounts).
- Removed silent admin-to-`super_admin` escalation in `server/db.ts` and `registerRoarErpSuite.ts`.
- Enforced `AUTH_SECRET >= 32` characters in production, added `AUTH_SECRET_PREVIOUS` key rotation, and registered session revocation hook via SQLite `revoked_session_jtis`.
- Migrated ERP bearer sessions to persistent SHA-256-hashed SQLite `erp_sessions` table with logout revocation.
- Replaced long-lived `?token=` query parameter on `/api/erp/realtime/stream` with 60s single-use tickets (`POST /api/erp/realtime/ticket`, `erp_sse_tickets` table).
- Added centralized `src/lib/excelSecurity.ts` bounds and formula-injection guards and wired into product Excel importer.
- Made `/api/erp/auth/company-session` fail closed in production unless explicitly enabled or called by a manager.

### Data & Engineering
- Generated live SQLite Data Dictionary (`docs/ROAR_V4_DATA_DICTIONARY.md` — 206 tables, 2,445 columns, 1,687 rows, 96 FKs, 202 indexes).
- Added target PostgreSQL core schema (`db/migrations/postgresql/0001_roar_dos_v4_core.sql`).
- Added non-destructive ERP JSON dry-run migration inspector (`scripts/migrate-erp-json-dryrun.ts`).
- Added GitHub Actions CI workflow (`.github/workflows/roar-dos-ci.yml`).
- Added `tests/roar-v4-alpha2.test.ts` (18/18 total automated tests passing) and `src/lib/appVersion.ts`.
- Published Round-02 documentation suite under `docs/`.

## [4.0.0-alpha.1] - 2026-12-20 — Audit Baseline & Edge Hardening
- Completed initial system audit, feature inventory, risk register, and baseline docs.
- Hardened AI endpoints (`api/erp-ai-scan.ts`, `api/barista-vision.ts`, `api/ai/chat.ts`), security headers (`vercel.json`), and print DOM sanitization (`src/lib/printDocuments.ts`).
- Added `tests/roar-v4-baseline.test.ts` (10/10 passing).
