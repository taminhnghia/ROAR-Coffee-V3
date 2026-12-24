# ROAR Database Migration Guide (SQLite → Supabase PostgreSQL)

## Principle: Single Primary Write Source
- Never dual-write silently to both SQLite and PostgreSQL.
- `ROAR_PRIMARY_DB` stays `sqlite_dev_only` in local dev; switch to `postgresql` ONLY after migration, reconciliation, and staging verification on Supabase.
- Do NOT use ephemeral SQLite on Vercel for commercial production transactions.

## Migration Artifacts
- Forward schema: `supabase/migrations/001_roar_production_schema.sql` (default-deny RLS on all 30 tables)
- Rollback schema: `supabase/migrations/001_roar_production_rollback.sql`
- Migration CLI: `scripts/roar-pg-migrate.ts`

## Standard CLI Commands
```bash
npm run pg:validate   # Verify migration/rollback SQL + SQLite foreign keys
npm run pg:backup     # Create SHA-256 verified SQLite backup + manifest JSON
npm run pg:migrate    # Read-only dry-run mapping priority tables & row counts
npm run pg:reconcile  # Reconcile order totals, payment ledger & loyalty points
```

## Rollback Procedure
1. Keep `COMMERCIAL_TRANSACTIONS_ENABLED=false` and `PAYMENT_ENABLED=false`.
2. Verify latest backup SHA-256 manifest in `data/backups/`.
3. Execute `supabase/migrations/001_roar_production_rollback.sql` only after backup confirmation.
