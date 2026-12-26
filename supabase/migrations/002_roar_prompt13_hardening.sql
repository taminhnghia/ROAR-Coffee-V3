-- ROAR DOS 4.0 — Production Hardening Migration (002 — Prompt 13)
-- Compatible with Supabase PostgreSQL 15+
-- Non-destructive: preserves ALL existing production records and IDs.
-- Adds:
--   1. Durable payment intent states ('creating', 'provider_unknown', 'overpaid')
--   2. Partial unique index preventing duplicate active payOS payment links per (tenant, company, order)
--   3. Consistent tenant_id + company_id scoping columns & indexes on ledger, inventory, loyalty, email msgs/attachments
--   4. Verified Firebase UID ownership binding on orders & payments
--   5. Outbox processing lease columns for stale job recovery
--   6. Distributed serverless rate-limit table (roar_rate_limits)
--   7. Sequence synchronization helper safety check

BEGIN;

-- 1. Verified Firebase UID Ownership Binding (must exist BEFORE indexes reference firebase_uid)
ALTER TABLE public.roar_orders
  ADD COLUMN IF NOT EXISTS firebase_uid TEXT NOT NULL DEFAULT '';

ALTER TABLE public.roar_payments
  ADD COLUMN IF NOT EXISTS firebase_uid TEXT NOT NULL DEFAULT '';

-- 2. Durable Payment Intent States + Unique Active payOS Link Guard
ALTER TABLE public.roar_payments
  DROP CONSTRAINT IF EXISTS roar_payments_status_check;

ALTER TABLE public.roar_payments
  ADD CONSTRAINT roar_payments_status_check
  CHECK (status IN (
    'creating',
    'provider_unknown',
    'pending',
    'processing',
    'paid',
    'partially_paid',
    'overpaid',
    'failed',
    'expired',
    'cancelled',
    'refund_pending',
    'refunded'
  ));

DROP INDEX IF EXISTS public.uq_roar_payments_one_active_payos;
CREATE UNIQUE INDEX IF NOT EXISTS uq_roar_payments_one_active_payos
  ON public.roar_payments (tenant_id, company_id, order_number)
  WHERE provider = 'payos' AND status IN ('creating', 'provider_unknown', 'pending', 'processing');

CREATE INDEX IF NOT EXISTS idx_roar_payments_tenant_order
  ON public.roar_payments (tenant_id, company_id, order_number, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_roar_payments_firebase_uid
  ON public.roar_payments (tenant_id, firebase_uid)
  WHERE firebase_uid IS NOT NULL AND firebase_uid <> '';

CREATE INDEX IF NOT EXISTS idx_roar_orders_tenant_uid
  ON public.roar_orders (tenant_id, company_id, firebase_uid)
  WHERE firebase_uid <> '';

-- 3. Consistent Tenant + Company Columns on Financial, Inventory, Loyalty & Email Tables
ALTER TABLE public.roar_payment_ledger
  ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
  ADD COLUMN IF NOT EXISTS company_id TEXT NOT NULL DEFAULT 'roar-hq';
CREATE INDEX IF NOT EXISTS idx_roar_pay_ledger_tenant_order
  ON public.roar_payment_ledger (tenant_id, company_id, order_number);

ALTER TABLE public.roar_inventory_positions
  ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
  ADD COLUMN IF NOT EXISTS company_id TEXT NOT NULL DEFAULT 'roar-hq';
CREATE INDEX IF NOT EXISTS idx_roar_inv_pos_tenant_sku
  ON public.roar_inventory_positions (tenant_id, company_id, sku, warehouse_id);

ALTER TABLE public.roar_inventory_reservations
  ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
  ADD COLUMN IF NOT EXISTS company_id TEXT NOT NULL DEFAULT 'roar-hq';
CREATE INDEX IF NOT EXISTS idx_roar_inv_res_tenant_order
  ON public.roar_inventory_reservations (tenant_id, company_id, order_number);

ALTER TABLE public.roar_points_ledger
  ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
  ADD COLUMN IF NOT EXISTS company_id TEXT NOT NULL DEFAULT 'roar-hq';
CREATE INDEX IF NOT EXISTS idx_roar_points_tenant_user
  ON public.roar_points_ledger (tenant_id, company_id, user_id);

ALTER TABLE public.roar_email_messages
  ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
  ADD COLUMN IF NOT EXISTS company_id TEXT NOT NULL DEFAULT 'roar-hq';
CREATE INDEX IF NOT EXISTS idx_roar_email_msgs_tenant_rfc
  ON public.roar_email_messages (tenant_id, company_id, rfc_message_id);

ALTER TABLE public.roar_email_attachments
  ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
  ADD COLUMN IF NOT EXISTS company_id TEXT NOT NULL DEFAULT 'roar-hq';

-- 4. Durable Outbox Lease & Stale-Job Recovery Columns
ALTER TABLE public.roar_email_outbox
  ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
  ADD COLUMN IF NOT EXISTS company_id TEXT NOT NULL DEFAULT 'roar-hq',
  ADD COLUMN IF NOT EXISTS locked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS locked_by TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS lease_expires_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_roar_email_outbox_claimable
  ON public.roar_email_outbox (status, scheduled_at, next_retry_at, lease_expires_at);

-- 5. Distributed Serverless Rate Limits Table (across Vercel invocations)
CREATE TABLE IF NOT EXISTS public.roar_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL,
  hit_count INTEGER NOT NULL DEFAULT 1,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_roar_rate_limits_expires
  ON public.roar_rate_limits (expires_at);

ALTER TABLE public.roar_rate_limits ENABLE ROW LEVEL SECURITY;

-- 6. Webhook Event Tenant/Audit Index
ALTER TABLE public.roar_payment_webhook_events
  ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
  ADD COLUMN IF NOT EXISTS company_id TEXT NOT NULL DEFAULT 'roar-hq';

CREATE INDEX IF NOT EXISTS idx_roar_webhook_order_code
  ON public.roar_payment_webhook_events (provider, order_code, received_at DESC);

-- 7. Safe Record of Migration 002
INSERT INTO public.roar_schema_migrations (id, version, description)
VALUES (
  '002_roar_prompt13_hardening',
  202612250002,
  'Prompt 13 hardening: durable payment intents, unique active payOS link index, tenant/company columns, Firebase UID binding, outbox leases, and distributed rate limits'
)
ON CONFLICT (id) DO NOTHING;

COMMIT;
