-- ROAR DOS 4.0 — Rollback Script for Migration 003 (Prompt 14 Remediation)
-- Non-destructive: restores pre-003 active payOS index without deleting payment/order/customer rows.

BEGIN;

DROP INDEX IF EXISTS public.uq_roar_payments_one_active_payos;
CREATE UNIQUE INDEX IF NOT EXISTS uq_roar_payments_one_active_payos
  ON public.roar_payments (tenant_id, company_id, order_number)
  WHERE provider = 'payos' AND status IN ('creating', 'pending', 'processing');

ALTER TABLE public.roar_payments
  DROP COLUMN IF EXISTS reconciliation_note,
  DROP COLUMN IF EXISTS reconciled_by,
  DROP COLUMN IF EXISTS reconciled_at;

DELETE FROM public.roar_schema_migrations WHERE id = '003_roar_prompt14_remediation';

COMMIT;
