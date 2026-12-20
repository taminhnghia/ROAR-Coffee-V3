# ROAR DOS 4.0 — Next Roadmap (`4.0.0-alpha.3` & Beyond)

## Alpha 3 — Enterprise Persistence & Dependency Remediation
1. Replace `xlsx@0.18.5` across 30 ERP/CMS files with a patched streaming parser or server-isolated import worker; clear `bun audit` critical/high findings.
2. Provision staging PostgreSQL (`DATABASE_URL`), apply `0001_roar_dos_v4_core.sql`, and implement dual-read shadow ETL for SQLite + `data/erp/*.json`.
3. Enforce route-level `tenant_id` / `company_id` scoping across all ERP mutating routes using `hasScopedPermission`.
4. Add Playwright E2E smoke coverage for login, SSE ticket streaming, checkout, VietQR webhook idempotency, and ERP inventory adjustment.

## Beta 1 — Staging Cutover & Observability
1. Full PostgreSQL staging cutover with row-count & monetary reconciliation.
2. Scheduled encrypted off-host backups with automated monthly restore drills.
3. Operator readiness dashboard backed by live health, secret posture, queue retry depth, and backup freshness.
4. Explicit review & archival decision for orphan `data/roar-coffee.sqlite` (0 bytes).
