-- ROAR DOS 4.0 — Versioned Remediation Migration (003 — Prompt 14)
-- Compatible with Supabase PostgreSQL 15+
-- Safe & idempotent on BOTH:
--   (a) clean installs running 001 -> 002 -> 003
--   (b) existing databases that previously applied an earlier revision of 002
-- Non-destructive: preserves ALL existing records, primary keys, and history.
--
-- Changes:
--   1. Ensures firebase_uid exists on roar_orders & roar_payments BEFORE creating indexes
--   2. Rebuilds uq_roar_payments_one_active_payos to include 'provider_unknown'
--      (blocks creating a new link while a previous payOS call result is uncertain)
--   3. Adds reconciliation audit columns to roar_payments
--   4. Synchronizes all BIGSERIAL sequences safely after migrations/imports
--   5. Re-confirms RLS enabled on operational tables and records migration 003

BEGIN;

-- 1. Idempotent UID Columns & Indexes
ALTER TABLE public.roar_orders
  ADD COLUMN IF NOT EXISTS firebase_uid TEXT NOT NULL DEFAULT '';

ALTER TABLE public.roar_payments
  ADD COLUMN IF NOT EXISTS firebase_uid TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_roar_payments_firebase_uid
  ON public.roar_payments (tenant_id, firebase_uid)
  WHERE firebase_uid IS NOT NULL AND firebase_uid <> '';

CREATE INDEX IF NOT EXISTS idx_roar_orders_tenant_uid
  ON public.roar_orders (tenant_id, company_id, firebase_uid)
  WHERE firebase_uid <> '';

-- 2. Include 'provider_unknown' in active payOS uniqueness constraint
DROP INDEX IF EXISTS public.uq_roar_payments_one_active_payos;
CREATE UNIQUE INDEX uq_roar_payments_one_active_payos
  ON public.roar_payments (tenant_id, company_id, order_number)
  WHERE provider = 'payos' AND status IN ('creating', 'provider_unknown', 'pending', 'processing');

-- 3. Reconciliation Audit Fields for Provider Timeout / Unknown Resolution
ALTER TABLE public.roar_payments
  ADD COLUMN IF NOT EXISTS reconciled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reconciled_by TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS reconciliation_note TEXT NOT NULL DEFAULT '';

-- 4. Safe Sequence Synchronization Helper (no-op when tables are empty)
DO $$
DECLARE
  rec RECORD;
  max_id BIGINT;
BEGIN
  FOR rec IN
    SELECT * FROM (VALUES
      ('roar_price_list_items', 'id'),
      ('roar_inventory_positions', 'id'),
      ('roar_inventory_reservations', 'id'),
      ('roar_inventory_adjustments', 'id'),
      ('roar_order_items', 'id'),
      ('roar_order_events', 'id'),
      ('roar_payment_ledger', 'id'),
      ('roar_payment_webhook_events', 'id'),
      ('roar_points_ledger', 'id'),
      ('roar_email_events', 'id'),
      ('roar_audit_logs', 'id')
    ) AS t(tbl, col)
  LOOP
    EXECUTE format('SELECT COALESCE(MAX(%I), 0) FROM public.%I', rec.col, rec.tbl) INTO max_id;
    IF max_id > 0 THEN
      EXECUTE format(
        'SELECT setval(pg_get_serial_sequence(%L, %L), %s, true)',
        'public.' || rec.tbl,
        rec.col,
        max_id
      );
    ELSE
      EXECUTE format(
        'SELECT setval(pg_get_serial_sequence(%L, %L), 1, false)',
        'public.' || rec.tbl,
        rec.col
      );
    END IF;
  END LOOP;
END $$;

-- 5. Confirm RLS Enabled on Rate Limits & Core Tables
ALTER TABLE public.roar_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roar_schema_migrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roar_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roar_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roar_customers ENABLE ROW LEVEL SECURITY;

-- 6. Record Migration 003
INSERT INTO public.roar_schema_migrations (id, version, description)
VALUES (
  '003_roar_prompt14_remediation',
  202612260003,
  'Prompt 14 remediation: firebase_uid ordering guard, provider_unknown active payOS uniqueness lock, reconciliation audit columns, and safe BIGSERIAL sequence sync'
)
ON CONFLICT (id) DO NOTHING;

COMMIT;
