# ROAR DOS 4.0 — Backup & Restore Runbook (`4.0.0-alpha.2`)

## 1. Automated Verification Result (`2026-12-20`)

Tested in `tests/roar-v4-alpha2.test.ts` (`AC18`):
- Online snapshot taken from live `data/roar_coffee.db` using `better-sqlite3` `Database.backup()`.
- Restored temp copy verified with `PRAGMA integrity_check` → **`ok`**.
- Restored table count matched source table count identically (`>= 200` tables).
- Temporary verification directory cleaned up immediately; original DB untouched.

## 2. Manual Backup Procedure (Production Persistent Disk)

1. Mount persistent volume (`ROAR_DATA_DIR`, e.g. `/var/data/roarcoffee`).
2. Schedule daily SQLite online backup (`db.backup(...)`) + `tar` snapshot of `data/erp/*.json` with SHA-256 manifest.
3. Encrypt and ship backups off-host to object storage with 30-day retention.
4. Perform monthly restore drills into an isolated temp path and verify `PRAGMA integrity_check === 'ok'`.

## 3. Rollback Checklist

1. Stop incoming writes / enable maintenance mode.
2. Preserve failed DB copy with timestamp for forensics.
3. Restore verified backup + verify `data/erp/*.json` SHA-256 checksums.
4. Restart service and verify `/api/health` returns `200` with `db: "connected"`.
