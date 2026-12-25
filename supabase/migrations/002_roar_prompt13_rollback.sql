-- ROAR DOS 4.0 — Rollback Script for Migration 002 (Prompt 13 Hardening)
-- Safe rollback: only drops objects introduced in 002 without deleting customer/order/payment rows.

BEGIN;

DROP INDEX IF EXISTS public.idx_roar_webhook_order_code;
DROP TABLE IF EXISTS public.roar_rate_limits;
DROP INDEX IF EXISTS public.idx_roar_email_outbox_claimable;
DROP INDEX IF EXISTS public.idx_roar_email_msgs_tenant_rfc;
DROP INDEX IF EXISTS public.idx_roar_points_tenant_user;
DROP INDEX IF EXISTS public.idx_roar_inv_res_tenant_order;
DROP INDEX IF EXISTS public.idx_roar_inv_pos_tenant_sku;
DROP INDEX IF EXISTS public.idx_roar_pay_ledger_tenant_order;
DROP INDEX IF EXISTS public.idx_roar_orders_tenant_uid;
DROP INDEX IF EXISTS public.idx_roar_payments_firebase_uid;
DROP INDEX IF EXISTS public.idx_roar_payments_tenant_order;
DROP INDEX IF EXISTS public.uq_roar_payments_one_active_payos;

ALTER TABLE public.roar_payments
  DROP CONSTRAINT IF EXISTS roar_payments_status_check;

ALTER TABLE public.roar_payments
  ADD CONSTRAINT roar_payments_status_check
  CHECK (status IN (
    'pending', 'processing', 'paid', 'partially_paid', 'failed',
    'expired', 'cancelled', 'refund_pending', 'refunded'
  ));

DELETE FROM public.roar_schema_migrations WHERE id = '002_roar_prompt13_hardening';

COMMIT;
