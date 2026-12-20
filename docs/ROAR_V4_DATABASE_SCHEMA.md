# ROAR DOS 4.0 — Database Schema Architecture (`4.0.0-alpha.2`)

## 1. Current Active Runtime Database (SQLite)

- **File**: `data/roar_coffee.db` (`3,506,176` bytes / `3.51 MB` before Alpha 2 auth tables; live backup verified via `PRAGMA integrity_check = ok`).
- **Introspected Schema**: **206 tables**, **2,445 columns**, **1,687 rows**, **96 foreign keys**, **202 indexes** (full catalog in `docs/ROAR_V4_DATA_DICTIONARY.md`).
- **New Alpha 2 Persistent Security Tables** (verified live in `data/roar_coffee.db`):
  - `erp_sessions` (`token_hash` SHA-256 PK, `user_id`, `email`, `role`, `tenant_id`, `payload_json`, `device_meta`, `created_at`, `expires_at`, `revoked_at`)
  - `erp_sse_tickets` (`ticket_hash` SHA-256 PK, `user_id`, `tenant_id`, `payload_json`, `created_at`, `expires_at`, `used_at`)
  - `revoked_session_jtis` (`jti` PK, `revoked_at`, `reason`)
- **Unreferenced File**: `data/roar-coffee.sqlite` (0 bytes, zero code references — preserved untouched pending explicit owner cleanup approval).

## 2. Target Enterprise Schema (PostgreSQL — Reference Migration Only)

- **Migration File**: `db/migrations/postgresql/0001_roar_dos_v4_core.sql`
- **Status**: **Reference / Design Completed — Runtime NOT Connected** (`DATABASE_URL` empty in `.env.example`; no Cloud SQL instance provisioned in Alpha 2).
- **Domains Covered**:
  1. Tenancy, Legal Entities & Branches (`tenants`, `companies`, `branches`)
  2. Identity, RBAC, Persistent Sessions & SSE Tickets (`users`, `roles`, `role_permissions`, `user_role_assignments`, `auth_sessions`, `sse_stream_tickets`)
  3. Master Data (`units_of_measure`, `tax_codes`, `product_categories`, `products`, `coffee_lots`, `warehouses`)
  4. Append-Only Transactional Inventory Ledger + Balance Snapshot (`inventory_ledger`, `inventory_balances` with `CHECK (on_hand_qty >= 0)` & `CHECK (reserved_qty <= on_hand_qty)`)
  5. Order State Machine & Idempotent Payments (`sales_orders`, `payment_transactions` with `UNIQUE (provider, external_tx_id)`)
  6. Append-Only Loyalty Ledger, Event Outbox & Audit Log (`loyalty_ledger`, `event_outbox`, `audit_logs`)
