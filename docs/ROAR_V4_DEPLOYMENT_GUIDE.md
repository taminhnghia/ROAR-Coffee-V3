# ROAR DOS 4.0 — Deployment & Environment Guide (`4.0.0-alpha.2`)

## 1. Required Production Environment Variables

Never commit real values. Configure via platform Secrets / Environment Variables:

- `AUTH_SECRET` (**Required**, `>= 32` random characters — server refuses to sign sessions in production if missing).
- `AUTH_SECRET_PREVIOUS` (Optional, used only during zero-downtime key rotation windows).
- `ROAR_ERP_DISABLE_DEMO_SWITCH="true"` (Recommended in production; demo switch is also fail-closed in prod unless `ROAR_ERP_ENABLE_DEMO_SWITCH="true"`).
- `ROAR_DATA_DIR` (Recommended persistent volume path for SQLite + `data/erp/`).
- Optional integrations: `ROAR_VIETQR_WEBHOOK_SECRET`, `ZALO_ZNS_WEBHOOK_URL`, `RESEND_API_KEY`, `GHN_API_TOKEN`, `GHTK_API_TOKEN`, `VIETTELPOST_API_TOKEN`, `GEMINI_API_KEY`.
- Future target only (unused in Alpha 2 runtime): `DATABASE_URL`.

## 2. CI/CD Status

- Workflow file: `.github/workflows/roar-dos-ci.yml`
- Runs: `npm ci`, `npm run lint` (`tsc --noEmit`), `npm test`, `npx eslint firestore.rules`, `npm audit --audit-level=high` (report-only), `npm run build`.
- **No automatic production deploy** configured (requires manual release gate).
- **Local Git Blocker**: Workspace is not initialized as a `.git` repository; push/sync via GitHub to create branch `feature/roar-dos-v4`.

## 3. Container Memory Note

In 4 GB RAM environments with no swap, run `npm run lint` and `npm run build` sequentially rather than in parallel.
