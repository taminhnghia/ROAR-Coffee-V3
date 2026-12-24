-- ROAR DOS 4.0 — Rollback Migration (001)
-- Reverses 001_roar_production_schema.sql cleanly in reverse FK order.
-- WARNING: Run ONLY after verifying a complete backup exists.

BEGIN;

DROP TABLE IF EXISTS public.roar_audit_logs CASCADE;
DROP TABLE IF EXISTS public.roar_email_events CASCADE;
DROP TABLE IF EXISTS public.roar_email_templates CASCADE;
DROP TABLE IF EXISTS public.roar_email_outbox CASCADE;
DROP TABLE IF EXISTS public.roar_email_attachments CASCADE;
DROP TABLE IF EXISTS public.roar_email_messages CASCADE;
DROP TABLE IF EXISTS public.roar_email_threads CASCADE;
DROP TABLE IF EXISTS public.roar_crm_leads CASCADE;
DROP TABLE IF EXISTS public.roar_points_ledger CASCADE;
DROP TABLE IF EXISTS public.roar_b2b_credit_accounts CASCADE;
DROP TABLE IF EXISTS public.roar_payment_disputes CASCADE;
DROP TABLE IF EXISTS public.roar_refund_requests CASCADE;
DROP TABLE IF EXISTS public.roar_payment_webhook_events CASCADE;
DROP TABLE IF EXISTS public.roar_payment_ledger CASCADE;
DROP TABLE IF EXISTS public.roar_payments CASCADE;
DROP TABLE IF EXISTS public.roar_order_idempotency CASCADE;
DROP TABLE IF EXISTS public.roar_order_events CASCADE;
DROP TABLE IF EXISTS public.roar_order_items CASCADE;
DROP TABLE IF EXISTS public.roar_orders CASCADE;
DROP TABLE IF EXISTS public.roar_inventory_adjustments CASCADE;
DROP TABLE IF EXISTS public.roar_inventory_reservations CASCADE;
DROP TABLE IF EXISTS public.roar_inventory_positions CASCADE;
DROP TABLE IF EXISTS public.roar_warehouses CASCADE;
DROP TABLE IF EXISTS public.roar_price_list_items CASCADE;
DROP TABLE IF EXISTS public.roar_price_lists CASCADE;
DROP TABLE IF EXISTS public.roar_product_skus CASCADE;
DROP TABLE IF EXISTS public.roar_products CASCADE;
DROP TABLE IF EXISTS public.roar_customers CASCADE;
DROP TABLE IF EXISTS public.roar_production_gates CASCADE;

DELETE FROM public.roar_schema_migrations WHERE id = '001_roar_production_schema';

COMMIT;
