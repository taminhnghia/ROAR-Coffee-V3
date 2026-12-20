# ROAR DOS 4.0 — Migration Guide & Dry-Run Report (`4.0.0-alpha.2`)

## 1. Safety Principles

- **Non-destructive first**: Never delete `data/roar_coffee.db`, `data/roar-coffee.sqlite`, or `data/erp/*.json`.
- **Dry-run before execution**: All JSON imports require explicit dry-run checksum and duplicate-ID inspection.
- **No blind PostgreSQL switch**: Alpha 2 ships the reference SQL schema (`db/migrations/postgresql/0001_roar_dos_v4_core.sql`) and dry-run CLI (`scripts/migrate-erp-json-dryrun.ts`), without cutting production traffic over to PostgreSQL yet.

## 2. Running the Dry-Run Inspector

```bash
npx tsx scripts/migrate-erp-json-dryrun.ts --dry-run
```

## 3. Verified Dry-Run Snapshot (`2026-12-20`)

| File | Size (bytes) | SHA-256 Prefix | Collections | Records | Duplicate IDs | Valid JSON |
| --- | ---: | --- | ---: | ---: | ---: | --- |
| `data/erp/erp-suite-state.json` | 96,907 | `c0df274948dec736...` | 107 | 119 | 0 | Yes |
| `data/erp/nexo-tier1-state.json` | 16,678 | `3fb8080c0bc134f4...` | 15 | 45 | 0 | Yes |
| `data/erp/pos-chain-pro-state.json` | 26,367 | `3d2ab38ae1fb1fc5...` | 10 | 31 | 0 | Yes |
| `data/erp/wms-3pl-state.json` | 8,071 | `e4b9705a96acaa4f...` | 6 | 17 | 0 | Yes |
| **Total** | **148,023** | — | **138** | **212** | **0** | **4 / 4** |

## 4. Generating the Live Data Dictionary

```bash
node scripts/generate-data-dictionary.mjs
```

Produces `docs/ROAR_V4_DATA_DICTIONARY.md` directly from live `data/roar_coffee.db` in read-only mode (206 tables, 2,445 columns, 1,687 rows, 96 FKs, 202 indexes).

## 5. Planned Alpha 3 PostgreSQL Cutover Steps (Not Yet Executed)

1. Provision managed PostgreSQL / Cloud SQL and set `DATABASE_URL` in staging.
2. Apply `db/migrations/postgresql/0001_roar_dos_v4_core.sql`.
3. Build ETL scripts transferring SQLite + `data/erp/*.json` rows with row-count and monetary checksum reconciliation.
4. Run dual-read shadow verification before switching writes.
