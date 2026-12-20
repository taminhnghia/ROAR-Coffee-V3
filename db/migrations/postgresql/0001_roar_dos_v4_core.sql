-- ROAR DOS 4.0 Alpha 2 — Target PostgreSQL Core Schema
-- File: db/migrations/postgresql/0001_roar_dos_v4_core.sql
-- Status: Reference target migration (PostgreSQL runtime NOT wired yet in Alpha 2).
-- Designed for multi-tenant isolation, append-only financial/inventory/loyalty ledgers,
-- strict foreign keys, optimistic concurrency, and idempotent webhook/event processing.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- 1. TENANCY, LEGAL ENTITIES & BRANCHES (MD01–MD03)
-- ============================================================================
CREATE TABLE IF NOT EXISTS tenants (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code            TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'archived')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS companies (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  code            TEXT NOT NULL,
  legal_name      TEXT NOT NULL,
  tax_code        TEXT,
  currency_code   CHAR(3) NOT NULL DEFAULT 'VND',
  timezone        TEXT NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  active          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS branches (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  company_id      UUID NOT NULL REFERENCES companies(id),
  code            TEXT NOT NULL,
  name            TEXT NOT NULL,
  branch_type     TEXT NOT NULL CHECK (branch_type IN ('hq', 'roastery', 'warehouse', 'retail_pos', 'fnb_store', 'hub')),
  address_line    TEXT,
  active          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (company_id, code)
);

-- ============================================================================
-- 2. IDENTITY, RBAC, PERSISTENT SESSIONS & SSE TICKETS
-- ============================================================================
CREATE TABLE IF NOT EXISTS users (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         UUID NOT NULL REFERENCES tenants(id),
  default_company_id UUID REFERENCES companies(id),
  email             TEXT NOT NULL,
  password_hash     TEXT NOT NULL,
  full_name         TEXT NOT NULL,
  phone             TEXT,
  role              TEXT NOT NULL CHECK (role IN ('customer', 'staff', 'admin')),
  admin_role        TEXT NOT NULL DEFAULT 'none',
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled', 'banned', 'revoked')),
  member_code       TEXT,
  tier              TEXT NOT NULL DEFAULT 'ROAR Member',
  email_verified    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, email)
);

CREATE TABLE IF NOT EXISTS roles (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  code            TEXT NOT NULL,
  name            TEXT NOT NULL,
  is_system       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id         UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_key  TEXT NOT NULL, -- e.g. 'inventory.adjust.branch', 'order.approve.company'
  PRIMARY KEY (role_id, permission_key)
);

CREATE TABLE IF NOT EXISTS user_role_assignments (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id         UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  company_id      UUID REFERENCES companies(id),
  branch_id       UUID REFERENCES branches(id),
  scope_level     TEXT NOT NULL CHECK (scope_level IN ('self', 'team', 'branch', 'company', 'tenant')),
  granted_by      UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash      CHAR(64) PRIMARY KEY,
  jti             TEXT NOT NULL UNIQUE,
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_id      UUID REFERENCES companies(id),
  device_meta     TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at      TIMESTAMPTZ NOT NULL,
  revoked_at      TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_expires ON auth_sessions(expires_at);

CREATE TABLE IF NOT EXISTS sse_stream_tickets (
  ticket_hash     CHAR(64) PRIMARY KEY,
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at      TIMESTAMPTZ NOT NULL,
  used_at         TIMESTAMPTZ
);

-- ============================================================================
-- 3. MASTER DATA (MD04–MD20): UOM, TAX, PRODUCTS, PARTNERS, COFFEE TRACEABILITY
-- ============================================================================
CREATE TABLE IF NOT EXISTS units_of_measure (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  code            TEXT NOT NULL,
  name            TEXT NOT NULL,
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS tax_codes (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  code            TEXT NOT NULL,
  rate_pct        NUMERIC(5,2) NOT NULL CHECK (rate_pct >= 0 AND rate_pct <= 100),
  description     TEXT,
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS product_categories (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  parent_id       UUID REFERENCES product_categories(id),
  slug            TEXT NOT NULL,
  name_vi         TEXT NOT NULL,
  name_en         TEXT,
  UNIQUE (tenant_id, slug)
);

CREATE TABLE IF NOT EXISTS products (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  sku             TEXT NOT NULL,
  barcode         TEXT,
  slug            TEXT NOT NULL,
  name_vi         TEXT NOT NULL,
  name_en         TEXT,
  category_id     UUID REFERENCES product_categories(id),
  base_uom_id     UUID REFERENCES units_of_measure(id),
  tax_code_id     UUID REFERENCES tax_codes(id),
  product_type    TEXT NOT NULL DEFAULT 'finished_good',
  base_price_vnd  BIGINT NOT NULL DEFAULT 0 CHECK (base_price_vnd >= 0),
  standard_cost_vnd BIGINT NOT NULL DEFAULT 0 CHECK (standard_cost_vnd >= 0),
  shelf_life_days INT CHECK (shelf_life_days > 0),
  active          BOOLEAN NOT NULL DEFAULT TRUE,
  version         INT NOT NULL DEFAULT 1,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, sku),
  UNIQUE (tenant_id, slug)
);

CREATE TABLE IF NOT EXISTS coffee_lots (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  company_id      UUID NOT NULL REFERENCES companies(id),
  lot_code        TEXT NOT NULL,
  stage           TEXT NOT NULL CHECK (stage IN ('green_bean', 'roasted_batch', 'packaged_fg')),
  origin_region   TEXT,
  farm_name       TEXT,
  varietal        TEXT,
  process_method  TEXT,
  harvest_year    INT,
  roast_date      DATE,
  expiry_date     DATE,
  cupping_score   NUMERIC(4,2),
  parent_lot_id   UUID REFERENCES coffee_lots(id),
  status          TEXT NOT NULL DEFAULT 'released' CHECK (status IN ('quarantine', 'released', 'recalled', 'depleted')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (company_id, lot_code)
);

CREATE TABLE IF NOT EXISTS warehouses (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  company_id      UUID NOT NULL REFERENCES companies(id),
  branch_id       UUID REFERENCES branches(id),
  code            TEXT NOT NULL,
  name            TEXT NOT NULL,
  active          BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (company_id, code)
);

-- ============================================================================
-- 4. TRANSACTIONAL INVENTORY LEDGER (APPEND-ONLY) + BALANCE SNAPSHOT
-- ============================================================================
CREATE TABLE IF NOT EXISTS inventory_ledger (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  company_id      UUID NOT NULL REFERENCES companies(id),
  warehouse_id    UUID NOT NULL REFERENCES warehouses(id),
  product_id      UUID NOT NULL REFERENCES products(id),
  lot_id          UUID REFERENCES coffee_lots(id),
  movement_type   TEXT NOT NULL CHECK (movement_type IN ('receipt', 'issue', 'reserve', 'release', 'transfer_in', 'transfer_out', 'adjust', 'return')),
  qty_delta       NUMERIC(18,4) NOT NULL CHECK (qty_delta <> 0),
  unit_cost_vnd   BIGINT NOT NULL DEFAULT 0,
  source_doc_type TEXT NOT NULL,
  source_doc_id   TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  actor_user_id   UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_inv_ledger_lookup ON inventory_ledger(warehouse_id, product_id, lot_id);

CREATE TABLE IF NOT EXISTS inventory_balances (
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  company_id      UUID NOT NULL REFERENCES companies(id),
  warehouse_id    UUID NOT NULL REFERENCES warehouses(id),
  product_id      UUID NOT NULL REFERENCES products(id),
  lot_key         TEXT NOT NULL DEFAULT '__NONE__',
  on_hand_qty     NUMERIC(18,4) NOT NULL DEFAULT 0 CHECK (on_hand_qty >= 0),
  reserved_qty    NUMERIC(18,4) NOT NULL DEFAULT 0 CHECK (reserved_qty >= 0),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (warehouse_id, product_id, lot_key),
  CHECK (reserved_qty <= on_hand_qty)
);

-- ============================================================================
-- 5. ORDER STATE MACHINE, PAYMENTS & IDEMPOTENT WEBHOOKS
-- ============================================================================
CREATE TABLE IF NOT EXISTS sales_orders (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  company_id      UUID NOT NULL REFERENCES companies(id),
  branch_id       UUID REFERENCES branches(id),
  order_code      TEXT NOT NULL,
  customer_user_id UUID REFERENCES users(id),
  channel         TEXT NOT NULL CHECK (channel IN ('web', 'pos_retail', 'pos_fnb', 'b2b', 'marketplace')),
  status          TEXT NOT NULL CHECK (status IN ('draft', 'pending_payment', 'confirmed', 'packing', 'shipped', 'delivered', 'completed', 'cancelled', 'refunded')),
  payment_status  TEXT NOT NULL CHECK (payment_status IN ('unpaid', 'partial', 'paid', 'refunded')),
  subtotal_vnd    BIGINT NOT NULL DEFAULT 0 CHECK (subtotal_vnd >= 0),
  discount_vnd    BIGINT NOT NULL DEFAULT 0 CHECK (discount_vnd >= 0),
  shipping_vnd    BIGINT NOT NULL DEFAULT 0 CHECK (shipping_vnd >= 0),
  tax_vnd         BIGINT NOT NULL DEFAULT 0 CHECK (tax_vnd >= 0),
  total_vnd       BIGINT NOT NULL DEFAULT 0 CHECK (total_vnd >= 0),
  idempotency_key TEXT UNIQUE,
  version         INT NOT NULL DEFAULT 1,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (company_id, order_code)
);

CREATE TABLE IF NOT EXISTS payment_transactions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  order_id        UUID NOT NULL REFERENCES sales_orders(id),
  provider        TEXT NOT NULL, -- 'vietqr', 'cod', 'wallet', 'bank_transfer'
  external_tx_id  TEXT,
  amount_vnd      BIGINT NOT NULL CHECK (amount_vnd > 0),
  status          TEXT NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed', 'reversed')),
  webhook_payload JSONB,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (provider, external_tx_id)
);

-- ============================================================================
-- 6. APPEND-ONLY LOYALTY & WALLET LEDGER + EVENT OUTBOX + AUDIT LOGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS loyalty_ledger (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  user_id         UUID NOT NULL REFERENCES users(id),
  entry_type      TEXT NOT NULL CHECK (entry_type IN ('earn', 'redeem', 'expire', 'refund', 'adjust')),
  points_delta    BIGINT NOT NULL CHECK (points_delta <> 0),
  balance_after   BIGINT NOT NULL CHECK (balance_after >= 0),
  reference_type  TEXT NOT NULL,
  reference_id    TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS event_outbox (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  event_type      TEXT NOT NULL,
  aggregate_type  TEXT NOT NULL,
  aggregate_id    TEXT NOT NULL,
  payload_json    JSONB NOT NULL,
  status          TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'published', 'failed')),
  attempts        INT NOT NULL DEFAULT 0,
  next_retry_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_outbox_pending ON event_outbox(status, next_retry_at);

CREATE TABLE IF NOT EXISTS audit_logs (
  id              BIGSERIAL PRIMARY KEY,
  tenant_id       UUID NOT NULL REFERENCES tenants(id),
  actor_user_id   UUID REFERENCES users(id),
  action          TEXT NOT NULL,
  resource_type   TEXT NOT NULL,
  resource_id     TEXT,
  metadata_json   JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);

COMMIT;
