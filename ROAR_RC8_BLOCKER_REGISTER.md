# ROAR DOS 4.0 — RC8 Blocker Register (`4.0.0-rc.8-production-verified-candidate`)

**Date:** 2027-01-01 (Prompt 20)  
**Production Ready:** **`false`**  
**Commercial Activation Flags:** All 4 **`false`** (`COMMERCIAL_TRANSACTIONS_ENABLED`, `PAYMENT_ENABLED`, `EMAIL_ENABLED`, `EMAIL_INBOUND_ENABLED`)

| ID | Category | Severity | Status | Description & Required Owner Action |
|---|---|---|---|---|
| `RC8-BLK-01` | CI / GitHub Actions | Release Blocker | **NOT VERIFIED** | External baseline `8a97c9256c5f3d2cbef61c11e1e7bf97bf392c46`, run `53069310894`: **2/2 jobs SUCCESS, 86/86 tests PASS** (Prompt 19 `SAVEPOINT` fix confirmed green on PostgreSQL 16). New Prompt 20 local changes are not yet pushed from this container — push to GitHub and confirm both jobs PASS again before One-Time Setup. |
| `RC8-BLK-02` | Database | Release Blocker | **NOT VERIFIED** | Detect/reuse any existing Supabase PostgreSQL project first before proposing creation. Execute core migrations `001 → 002 → 003` plus editorial migration `004_roar_market_bulletin.sql` (adds `market_observations_json`, `roar_editorial_media`, RLS, revokes direct base-table `SELECT` from `PUBLIC`/`anon`/`authenticated`, creates `security_barrier` view `public.roar_editorial_articles_public`), set `SUPABASE_DB_URL`, `PGSSL_REJECT_UNAUTHORIZED=true`, `ROAR_PRIMARY_DB=postgresql`, and pass `POST /api/production/probe`. |
| `RC8-BLK-03` | Storage | Release Blocker | **NOT VERIFIED** | Create Supabase Storage bucket `roar-production` kept strictly **PRIVATE** (including `editorial/` prefix for draft/published cover images served via `/api/journal/media/:key`) and verify via `POST /api/production/probe`. |
| `RC8-BLK-04` | Authentication | Release Blocker | **NOT VERIFIED** | Confirm `roarcoffee.vn` in Firebase Authorized Domains and pass live RS256 token verification (`ROAR_AUTH_VERIFIED=true`). |
| `RC8-BLK-05` | Payment (payOS) | Release Blocker | **NOT VERIFIED** | Configure `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` server-side only, register `/api/payment/webhook`, verify duplicate guard + `POST /api/payment/reconcile` (`{ paymentId }`) + `409 provider_status_unrecognized` lock. |
| `RC8-BLK-06` | Email & DNS (Resend) | Release Blocker | **NOT VERIFIED** | Configure SPF/DKIM/DMARC on `mail.roarcoffee.vn` and MX on `inbox.roarcoffee.vn` (do **not** alter root MX), configure `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `CRON_SECRET`, and optionally enable `.github/workflows/roar-email-drain.yml`. |
| `RC8-BLK-07` | Public Repo Hygiene | High | **NOT VERIFIED** | Confirm no tracked `data/*.db`, `data/*.sqlite`, or `data/roar-cms-snapshot.json` remain in Git history/index (`git ls-files data/`). Back up privately before `git rm --cached`; rotate credentials if any secret was ever committed. |
| `RC8-BLK-08` | Dependency Advisories | Low–Medium / Risk Acceptance | **Pending Owner Sign-Off** | Reduced in Prompt 20 from 17 (6 high) to **6 residual transitive tooling advisories (`0` critical, `0` high, `5` moderate, `1` low)** via `firebase@13.5.1`, `ws@8.23.4`, `unzipper@0.12.5`, `@isaacs/nonrecursive-glob-match@1.1.15`, and `minimatch@11.0.33`. Review `ROAR_RC8_SECURITY_REPORT.md` and record formal risk acceptance before setting `ROAR_SECURITY_AUDIT_VERIFIED=true`. |
| `RC8-BLK-09` | Vercel Plan & Deploy | Release Blocker | **NOT VERIFIED** | Confirm live Vercel deployment succeeds (12/12 `api/**/*.ts` budget) and confirm current Vercel plan terms (Hobby vs Pro) are eligible for commercial production operation before go-live. |
| `RC8-BLK-10` | Backup & Restore Drill | Release Blocker | **NOT VERIFIED** | Complete an isolated staging backup + restore drill (`npm run pg:backup`, restore to non-prod staging, reconcile row counts, order totals, payment ledger, and inventory) before setting `ROAR_BACKUP_RESTORE_VERIFIED=true`. |
| `RC8-BLK-11` | Live UAT & Owner Sign-Off | Release Blocker | **LOCKED** | Complete `ROAR_PRODUCTION_LIVE_UAT.md` (Flows A–E + negative security tests), obtain explicit owner approval (`ROAR_OWNER_PRODUCTION_APPROVED=true`), and then enable the 4 activation flags. |

## Owner Decisions Required (No Auto-Execution Performed)
1. **Vercel Plan Eligibility:** Decide whether to upgrade from Hobby (1 cron/day, non-commercial terms) to Pro for commercial launch.
2. **Residual Transitive Advisories:** Formally accept or defer the 6 moderate/low build-time tooling advisories (`glob`, `minimatch` <11, `uuid@8.3.2`) until upstream `exceljs` / `workbox-build` publish compatible majors.
3. **Public Git History Cleanup:** Decide whether historical commits require `git-filter-repo` rewrite and credential rotation.
4. **Go-Live Authorization:** Explicitly authorize turning on `COMMERCIAL_TRANSACTIONS_ENABLED`, `PAYMENT_ENABLED`, `EMAIL_ENABLED`, and `EMAIL_INBOUND_ENABLED` only after `RC8-BLK-01` through `RC8-BLK-10` are **Verified**.
