# ROAR DOS 4.0 — Data Reconciliation Report (`4.0.0-alpha.2`)

- **Date**: `2026-12-20`
- **SQLite Active DB (`data/roar_coffee.db`)**: 206 tables (at dictionary snapshot; +3 Alpha 2 auth tables created on live boot = **209 live tables**), 2,445 base columns, 1,687 rows, 96 declared foreign keys, 202 base indexes, 3.51 MB.
- **SQLite Integrity Check (Backup Copy)**: `PRAGMA integrity_check` returned **`ok`**; table count matched live DB exactly.
- **ERP JSON Files (`data/erp/*.json`)**: 4 files scanned, 4 valid JSON, 0 parse errors, **212 records**, **0 duplicate IDs**, 148,023 bytes.
- **Orphan File Flagged (Untouched)**: `data/roar-coffee.sqlite` (0 bytes, zero code references).
- **PostgreSQL Reconciliation**: Not applicable yet — target PostgreSQL database is **Not Connected** in Alpha 2.
