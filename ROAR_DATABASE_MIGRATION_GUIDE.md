# ROAR Database Migration Guide (SQLite → Supabase PostgreSQL)

## Principle: Single Primary Write Source
- Never dual-write silently to both SQLite and PostgreSQL.
- `ROAR_PRIMARY_DB` stays `sqlite_dev_only` in local dev; switch to `postgresql` ONLY after migration, reconciliation, and staging verification on Supabase.
- Do NOT use ephemeral SQLite on Vercel for commercial production transactions.

## Migration Artifacts (Apply in Order)
1. `supabase/migrations/001_roar_production_schema.sql` (base schema & default-deny RLS)
2. `supabase/migrations/002_roar_prompt13_hardening.sql` (durable payment intents, tenant/UID scoping, outbox leases, `roar_rate_limits`)
3. `supabase/migrations/003_roar_prompt14_remediation.sql` (safe `firebase_uid` index check, `provider_unknown` active-payment lock, reconciliation audit fields, `BIGSERIAL` sequence sync)

Rollback scripts:
- `supabase/migrations/003_roar_prompt14_rollback.sql`
- `supabase/migrations/002_roar_prompt13_rollback.sql`
- `supabase/migrations/001_roar_production_rollback.sql`

CLI tools:
- Static/dry-run validator: `scripts/roar-pg-migrate.ts`
- Live PostgreSQL integration check: `scripts/roar-pg-integration-check.ts`

## Standard CLI Commands
```bash
npm run pg:validate     # Verify migration chain 001/002/003 ordering + SQLite foreign keys
npm run pg:backup       # Create SHA-256 verified SQLite backup + manifest JSON
npm run pg:migrate      # Read-only dry-run mapping priority tables & row counts
npm run pg:reconcile    # Reconcile order totals, payment ledger & loyalty points
TEST_PG_URL=... npm run pg:integration  # Live PG 001->002->003, RLS, rollback & provider_unknown lock test
```

## Rollback Procedure
1. Keep `COMMERCIAL_TRANSACTIONS_ENABLED=false` and `PAYMENT_ENABLED=false` (recovery webhooks stay active).
2. Verify latest backup SHA-256 manifest in `data/backups/`.
3. Execute `003_roar_prompt14_rollback.sql` first (non-destructive). Run `002`/`001` rollbacks only after verified backup confirmation.
