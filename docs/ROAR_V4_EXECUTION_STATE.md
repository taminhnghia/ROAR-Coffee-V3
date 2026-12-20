# ROAR DOS 4.0 — Execution State Tracker

- **Last Updated**: 2026-12-20
- **Current Sprint**: Sprint 01 (Security & Stability Hardening) — Core Server/API/Header Pass Verified; Sprint 01B Backlog Documented
- **Git Branch**: **Blocked** (workspace is not a `.git` repository; branch `feature/roar-dos-v4` must be created after syncing to GitHub)

## Sprint Status Summary

| Sprint | Title | Status | Evidence / Notes |
| :--- | :--- | :--- | :--- |
| Sprint 00 | Discovery & Baseline | **Completed & Verified** | 4 audit docs created in `docs/audit/`; 85 pages, 394 components, 128 ERP files, 463 routes, 1,205 endpoints, 207 SQLite tables, Firestore ESLint (0 errors), `bun audit` (14 advisories) recorded. |
| Sprint 01 | Security & Stability | **Partially Implemented & Verified** | Fixed: `verifyPassword` hardening (`server/auth.ts`), `?token=` restricted strictly to SSE (`registerRoarErpSuite.ts`), rate limiting + origin/MIME/size guards + safe errors on `api/erp-ai-scan.ts`, `api/barista-vision.ts`, `api/ai/chat.ts`, security headers in `vercel.json`, print-sheet DOM sanitization (`src/lib/printDocuments.ts`). **Remaining (Sprint 01B)**: remove legacy demo passwords from `src/lib/staticRuntime.ts` & `erpResilientFetch.ts` with safe sandbox flow; upgrade/replace `xlsx@0.18.5` & refresh lockfile for `bun audit`. |
| Sprint 02 | Data Foundation | **Planned** | Single-source-of-truth matrix documented; orphan `data/roar-coffee.sqlite` (0 B) identified. Next: unify `roast_batches` / `erp_roast_batches` & design PostgreSQL migration schema. |
| Sprint 03 | One ROAR ID & Design System | **Planned** | Preserve official brand logo, taglines, and 8 mascots. |
| Sprint 04 | Commerce & ERP Sync | **Completed (Wave 1–3 Baseline)** | 2-way inventory sync, signed B2B quotes + VietQR, RMA portal, recurring subscriptions, Customer 360° RFM, Carrier dispatch hub, retry queue already live. Next: transactional PostgreSQL migration. |
| Sprint 05–08 | Enterprise ERP, Coffee ERP, POS, Super App | **Partially Implemented** | Core modules present across 128 ERP files, 207 SQLite tables, 25+ coffee tools. Full end-to-end automated coverage queued. |
| Sprint 09–10 | AI Gateway, Executive Cockpit, External Integrations | **Planned** | Gemini endpoints hardened; central AI Gateway, 16 typed agents with approval gates, and NEXO/VinaOffice contracts queued. |
| Sprint 11 | Production Readiness | **Partially Verified** | Baseline `node:test` suite (`tests/roar-v4-baseline.test.ts`), `npm run lint`, `npm run build`, and live endpoint checks executed. Full E2E Playwright & CWV field tracking queued. |

## Next Immediate Actions
1. Sync workspace to GitHub (`ROAR-Coffee-V3`) and create branch `feature/roar-dos-v4`.
2. **Sprint 01B**: Replace hardcoded offline demo passwords in `src/lib/staticRuntime.ts` & `src/nexo-erp/utils/erpResilientFetch.ts` with a safe preview-only sandbox flow; upgrade/replace `xlsx@0.18.5` and refresh vulnerable transitive dependencies.
3. **Sprint 02**: Migrate active ERP JSON files (`data/erp/*.json`, `erp-data/customer-ops-wave3.json`) and in-memory `erpTokenStore` into SQLite/PostgreSQL tables + Redis sessions.
4. Configure external production secrets in host Settings → Secrets (`AUTH_SECRET`, `ROAR_VIETQR_WEBHOOK_SECRET`, `RESEND_API_KEY`, `ZALO_ZNS_WEBHOOK_URL`, `GHN_API_TOKEN`, `GHTK_API_TOKEN`, `VIETTELPOST_API_TOKEN`).
