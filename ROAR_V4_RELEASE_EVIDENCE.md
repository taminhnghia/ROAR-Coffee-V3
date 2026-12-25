# ROAR V4 Release Evidence — Prompt 13 Final Production Hardening

**Version:** `4.0.0-rc.5-vercel-candidate`  
**Production Ready:** `false` *(Honest lock: awaiting owner provisioning of Supabase PG, payOS, Resend DNS, controlled live UAT, and explicit approval)*  
**Commercial Activation Locked:** `true`  
**Vercel Serverless Functions:** `12 / 12` (with daily Hobby Cron `0 2 * * *` on `/api/email/drain`)

## Prompt 13 Deliverables Verified in Code
- `supabase/migrations/002_roar_prompt13_hardening.sql` & `002_roar_prompt13_rollback.sql` — durable payment intents, unique active payOS link index, tenant/company columns, Firebase UID binding, outbox lease recovery, and `roar_rate_limits`.
- `api/production.ts` — enforces full `evaluateProductionStatus(...)` gates, strict provider/currency allowlists, durable intent reservation BEFORE payOS calls, distributed PG rate limiting, payOS verification probe acknowledgment, department mailbox RBAC, and `GET`/`POST` `/api/email/drain`.
- `server/repositories/pgRepositories.ts` — consistent `tenant_id` + `company_id` scoping across every query (even for admins), `overpaid`/`creating`/`provider_unknown` handling, and stale outbox job recovery.
- `server/firebaseAuthVerifier.ts` — UID-first `isResourceOwner` and per-admin department mailbox RBAC (`resolveAllowedDepartments`, `canAccessDepartment`).
- `src/lib/productionGates.ts` — removed hardcoded `verified` flags for pricing, refund, and auth gates.
- `ErpProductionConfigCenterPanel.tsx` — guided 10-step production setup wizard with copyable variable names/non-secret values and zero secret exposure.
- 6 final operational guides: `ROAR_PRODUCTION_FINAL_SETUP.md`, `ROAR_PRODUCTION_OWNER_CHECKLIST.md`, `ROAR_PRODUCTION_LIVE_UAT.md`, `ROAR_PAYMENT_RECOVERY_GUIDE.md`, `ROAR_EMAIL_QUEUE_OPERATING_GUIDE.md`, `ROAR_GO_LIVE_RUNBOOK.md`.
- `tests/roar-v4-prompt13-hardening.test.ts` — negative auth, UID ownership, tenant isolation, department RBAC, durable payment intents, overpay, verification probe, lease recovery, and distributed rate limiter tests.
