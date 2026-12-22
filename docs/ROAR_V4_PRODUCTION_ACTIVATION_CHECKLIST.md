# ROAR DOS 4.0 RC1 — Production Activation Checklist (`productionReady: false`)

> **Production Activation is LOCKED by default.** Client-side UI cannot toggle or bypass commercial activation.

## Mandatory Gates Before Commercial Go-Live

1. [ ] Persistent server deployment (`server.ts` on Node 22 + persistent `ROAR_DATA_DIR`, NOT serverless ephemeral FS).
2. [ ] `AUTH_SECRET` set to `>= 32` cryptographically random characters.
3. [ ] `ROAR_ERP_DISABLE_DEMO_SWITCH=true` enforced in production environment.
4. [ ] GitHub repository synced and `.github/workflows/roar-dos-ci.yml` passing green.
5. [ ] Verified automated SQLite backup & restore drill executed (`npm run db:backup`, `db:validate`, `db:reconcile`).
6. [ ] Approved Price Lists, Trade Policies, AOP Targets, and verified SKU COGS populated.
7. [ ] Real Payment Gateway & e-Invoice integrations formally approved by owner.
8. [ ] Legal/Privacy review completed for voice notes, customer PII, and B2B credit contracts.
9. [ ] Transitive dependency refresh branch scheduled to clear remaining 13 `bun audit` advisories.
