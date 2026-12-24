-- ROAR DOS 4.0 — Production PostgreSQL Schema Migration (001)
-- Compatible with Supabase PostgreSQL 15+
-- Priority Domains:
--   Product, SKU, Pricing, Customer, Order, Payment, Inventory, Warehouse,
--   Loyalty, CRM, Email (Outbound + Inbound + Outbox + Templates), Audit Log,
--   Production Activation Gates.
--
-- Security:
--   Row Level Security (RLS) enabled with default-deny on all operational tables.
--   Only server-side service role / authenticated backend accesses these tables.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. SCHEMA MIGRATION REGISTRY & PRODUCTION GATES
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.roar_schema_migrations (
  id TEXT PRIMARY KEY,
  version BIGINT NOT NULL,
  description TEXT NOT NULL,
  checksum TEXT NOT NULL DEFAULT '',
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.roar_production_gates (
  gate_id TEXT PRIMARY KEY,
  status TEXT NOT NULL CHECK (status IN ('configured', 'verified', 'missing_configuration', 'failed', 'disabled')),
  passed BOOLEAN NOT NULL DEFAULT FALSE,
  evidence_note TEXT NOT NULL DEFAULT '',
  verified_by TEXT NOT NULL DEFAULT '',
  verified_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 2. CUSTOMERS & ACCOUNTS (Firebase Auth stays the identity provider!)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.roar_customers (
  id BIGINT PRIMARY KEY,
  firebase_uid TEXT UNIQUE,
  tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
  company_id TEXT NOT NULL DEFAULT 'roar-hq',
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'b2b_partner', 'admin')),
  member_code TEXT NOT NULL UNIQUE,
  tier TEXT NOT NULL DEFAULT 'ROAR Member',
  company_name TEXT NOT NULL DEFAULT '',
  b2b_verified BOOLEAN NOT NULL DEFAULT FALSE,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  marketing_consent BOOLEAN NOT NULL DEFAULT FALSE,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_roar_customers_tenant ON public.roar_customers (tenant_id, company_id);
CREATE INDEX IF NOT EXISTS idx_roar_customers_email ON public.roar_customers (LOWER(email));

-- ---------------------------------------------------------------------------
-- 3. PRODUCTS, SKUS & PRICING
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.roar_products (
  id BIGINT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  sku TEXT NOT NULL UNIQUE,
  barcode TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  categories_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  sub_category TEXT NOT NULL DEFAULT '',
  name_vi TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description_vi TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  coffee_type TEXT NOT NULL DEFAULT '',
  price_vnd BIGINT NOT NULL DEFAULT 0 CHECK (price_vnd >= 0),
  price_usd NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (price_usd >= 0),
  inventory INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'configurable_on_request', 'out_of_stock', 'draft')),
  is_demo_data BOOLEAN NOT NULL DEFAULT FALSE,
  mascot_slug TEXT NOT NULL DEFAULT '',
  image_key TEXT NOT NULL DEFAULT '',
  variants_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  pricing_tiers_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.roar_product_skus (
  sku TEXT PRIMARY KEY,
  product_id BIGINT NOT NULL REFERENCES public.roar_products(id) ON DELETE CASCADE,
  barcode TEXT NOT NULL DEFAULT '',
  variant_label TEXT NOT NULL DEFAULT '',
  weight_grams INTEGER,
  unit_of_measure TEXT NOT NULL DEFAULT 'pack',
  unit_price_vnd BIGINT NOT NULL DEFAULT 0 CHECK (unit_price_vnd >= 0),
  unit_cost_vnd BIGINT NOT NULL DEFAULT 0 CHECK (unit_cost_vnd >= 0),
  status TEXT NOT NULL DEFAULT 'active',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_roar_skus_product ON public.roar_product_skus (product_id);

CREATE TABLE IF NOT EXISTS public.roar_price_lists (
  id BIGINT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name_vi TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  channel TEXT NOT NULL DEFAULT 'retail',
  currency TEXT NOT NULL DEFAULT 'VND',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  valid_from TIMESTAMPTZ,
  valid_to TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.roar_price_list_items (
  id BIGSERIAL PRIMARY KEY,
  price_list_id BIGINT NOT NULL REFERENCES public.roar_price_lists(id) ON DELETE CASCADE,
  sku TEXT NOT NULL,
  min_qty INTEGER NOT NULL DEFAULT 1,
  unit_price_vnd BIGINT NOT NULL CHECK (unit_price_vnd >= 0),
  UNIQUE (price_list_id, sku, min_qty)
);

-- ---------------------------------------------------------------------------
-- 4. WAREHOUSES, INVENTORY POSITIONS & RESERVATIONS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.roar_warehouses (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL DEFAULT 'branch-hq',
  company_id TEXT NOT NULL DEFAULT 'roar-hq',
  name_vi TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.roar_inventory_positions (
  id BIGSERIAL PRIMARY KEY,
  product_id BIGINT NOT NULL REFERENCES public.roar_products(id),
  sku TEXT NOT NULL,
  warehouse_id TEXT NOT NULL DEFAULT 'wh-main',
  unit_of_measure TEXT NOT NULL DEFAULT 'pack',
  physical_qty INTEGER NOT NULL DEFAULT 0 CHECK (physical_qty >= 0),
  reserved_qty INTEGER NOT NULL DEFAULT 0 CHECK (reserved_qty >= 0),
  in_transit_qty INTEGER NOT NULL DEFAULT 0 CHECK (in_transit_qty >= 0),
  damaged_qty INTEGER NOT NULL DEFAULT 0 CHECK (damaged_qty >= 0),
  quarantine_qty INTEGER NOT NULL DEFAULT 0 CHECK (quarantine_qty >= 0),
  returned_qty INTEGER NOT NULL DEFAULT 0 CHECK (returned_qty >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, warehouse_id, unit_of_measure)
);

CREATE TABLE IF NOT EXISTS public.roar_inventory_reservations (
  id BIGSERIAL PRIMARY KEY,
  order_number TEXT NOT NULL,
  product_id BIGINT NOT NULL REFERENCES public.roar_products(id),
  sku TEXT NOT NULL,
  warehouse_id TEXT NOT NULL DEFAULT 'wh-main',
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  status TEXT NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved', 'committed', 'released', 'expired')),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_roar_inv_res_order ON public.roar_inventory_reservations (order_number);

CREATE TABLE IF NOT EXISTS public.roar_inventory_adjustments (
  id BIGSERIAL PRIMARY KEY,
  product_id BIGINT NOT NULL REFERENCES public.roar_products(id),
  sku TEXT NOT NULL,
  warehouse_id TEXT NOT NULL DEFAULT 'wh-main',
  branch_id TEXT NOT NULL DEFAULT 'branch-hq',
  bucket TEXT NOT NULL CHECK (bucket IN ('physical', 'in_transit', 'damaged', 'quarantine', 'returned')),
  delta INTEGER NOT NULL,
  unit_of_measure TEXT NOT NULL DEFAULT 'pack',
  voucher_ref TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  actor_email TEXT NOT NULL DEFAULT 'system',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 5. ORDERS, ORDER ITEMS, EVENTS & IDEMPOTENCY
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.roar_orders (
  id BIGINT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
  company_id TEXT NOT NULL DEFAULT 'roar-hq',
  customer_id BIGINT REFERENCES public.roar_customers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  shipping_address TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'VND',
  subtotal BIGINT NOT NULL CHECK (subtotal >= 0),
  discount_amount BIGINT NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  points_redeemed INTEGER NOT NULL DEFAULT 0 CHECK (points_redeemed >= 0),
  points_discount BIGINT NOT NULL DEFAULT 0 CHECK (points_discount >= 0),
  shipping_fee BIGINT NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0),
  total BIGINT NOT NULL CHECK (total >= 0),
  voucher_code TEXT NOT NULL DEFAULT '',
  payment_method TEXT NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'awaiting_payment',
  order_status TEXT NOT NULL DEFAULT 'Pending' CHECK (order_status IN ('Pending', 'Confirmed', 'Processing', 'Shipping', 'Completed', 'Cancelled', 'Returned')),
  tracking_code TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  require_invoice BOOLEAN NOT NULL DEFAULT FALSE,
  invoice_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_roar_orders_customer ON public.roar_orders (customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_roar_orders_status ON public.roar_orders (order_status, payment_status);

CREATE TABLE IF NOT EXISTS public.roar_order_items (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES public.roar_orders(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES public.roar_products(id),
  sku TEXT NOT NULL,
  product_name_vi TEXT NOT NULL,
  product_name_en TEXT NOT NULL DEFAULT '',
  variant_label TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_vnd BIGINT NOT NULL CHECK (unit_price_vnd >= 0),
  line_total_vnd BIGINT NOT NULL CHECK (line_total_vnd >= 0)
);

CREATE TABLE IF NOT EXISTS public.roar_order_events (
  id BIGSERIAL PRIMARY KEY,
  order_number TEXT NOT NULL,
  event_type TEXT NOT NULL,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  actor_email TEXT NOT NULL DEFAULT 'system',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_roar_order_events_num ON public.roar_order_events (order_number, created_at DESC);

CREATE TABLE IF NOT EXISTS public.roar_order_idempotency (
  idempotency_key TEXT PRIMARY KEY,
  order_number TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  response_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 6. PAYMENTS, PAYOS LINKS, WEBHOOKS, REFUNDS, DISPUTES & RECEIVABLES
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.roar_payments (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL,
  order_code BIGINT UNIQUE,
  tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
  company_id TEXT NOT NULL DEFAULT 'roar-hq',
  customer_id BIGINT REFERENCES public.roar_customers(id) ON DELETE SET NULL,
  customer_email TEXT NOT NULL DEFAULT '',
  provider TEXT NOT NULL CHECK (provider IN ('payos', 'cod', 'manual_bank_transfer', 'b2b_credit', 'vnpay', 'momo')),
  payment_link_id TEXT UNIQUE,
  idempotency_key TEXT NOT NULL UNIQUE,
  currency TEXT NOT NULL DEFAULT 'VND',
  order_value_vnd BIGINT NOT NULL CHECK (order_value_vnd >= 0),
  requested_amount_vnd BIGINT NOT NULL CHECK (requested_amount_vnd >= 0),
  paid_amount_vnd BIGINT NOT NULL DEFAULT 0 CHECK (paid_amount_vnd >= 0),
  refunded_amount_vnd BIGINT NOT NULL DEFAULT 0 CHECK (refunded_amount_vnd >= 0),
  is_partial BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL CHECK (status IN ('pending', 'processing', 'paid', 'partially_paid', 'failed', 'expired', 'cancelled', 'refund_pending', 'refunded')),
  checkout_url TEXT NOT NULL DEFAULT '',
  qr_code TEXT NOT NULL DEFAULT '',
  bank_reference TEXT NOT NULL DEFAULT '',
  expires_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  failure_reason TEXT NOT NULL DEFAULT '',
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_roar_payments_order ON public.roar_payments (order_number);
CREATE INDEX IF NOT EXISTS idx_roar_payments_status ON public.roar_payments (status, provider);

CREATE TABLE IF NOT EXISTS public.roar_payment_ledger (
  id BIGSERIAL PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  order_number TEXT NOT NULL,
  payment_id TEXT REFERENCES public.roar_payments(id) ON DELETE SET NULL,
  amount_vnd BIGINT NOT NULL CHECK (amount_vnd > 0),
  currency TEXT NOT NULL DEFAULT 'VND',
  method TEXT NOT NULL,
  direction TEXT NOT NULL DEFAULT 'capture' CHECK (direction IN ('capture', 'refund')),
  reference_code TEXT NOT NULL DEFAULT '',
  confirmed_by TEXT NOT NULL DEFAULT '',
  actor_email TEXT NOT NULL DEFAULT 'system',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_roar_pay_ledger_order ON public.roar_payment_ledger (order_number);

CREATE TABLE IF NOT EXISTS public.roar_payment_webhook_events (
  id BIGSERIAL PRIMARY KEY,
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  order_code BIGINT,
  payment_link_id TEXT NOT NULL DEFAULT '',
  signature_valid BOOLEAN NOT NULL DEFAULT FALSE,
  processing_status TEXT NOT NULL CHECK (processing_status IN ('accepted', 'duplicate', 'rejected', 'error')),
  reject_reason TEXT NOT NULL DEFAULT '',
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ,
  UNIQUE (provider, event_id)
);

CREATE TABLE IF NOT EXISTS public.roar_refund_requests (
  id TEXT PRIMARY KEY,
  payment_id TEXT NOT NULL REFERENCES public.roar_payments(id),
  order_number TEXT NOT NULL,
  amount_vnd BIGINT NOT NULL CHECK (amount_vnd > 0),
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_approval' CHECK (status IN ('pending_approval', 'approved', 'rejected', 'executed_manual', 'cancelled')),
  requested_by TEXT NOT NULL,
  approved_by TEXT NOT NULL DEFAULT '',
  approved_at TIMESTAMPTZ,
  execution_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.roar_payment_disputes (
  id TEXT PRIMARY KEY,
  payment_id TEXT NOT NULL REFERENCES public.roar_payments(id),
  order_number TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved_merchant', 'resolved_customer', 'closed')),
  assigned_to TEXT NOT NULL DEFAULT '',
  resolution_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.roar_b2b_credit_accounts (
  id BIGINT PRIMARY KEY,
  customer_user_id BIGINT REFERENCES public.roar_customers(id) ON DELETE SET NULL,
  company_name TEXT NOT NULL,
  tax_id TEXT NOT NULL DEFAULT '',
  tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
  company_id TEXT NOT NULL DEFAULT 'roar-hq',
  credit_limit_vnd BIGINT NOT NULL CHECK (credit_limit_vnd >= 0),
  used_credit_vnd BIGINT NOT NULL DEFAULT 0 CHECK (used_credit_vnd >= 0),
  payment_terms_days INTEGER NOT NULL DEFAULT 30,
  status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'suspended')),
  approved_by TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 7. LOYALTY & CRM
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.roar_points_ledger (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.roar_customers(id) ON DELETE CASCADE,
  order_id BIGINT REFERENCES public.roar_orders(id) ON DELETE SET NULL,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('earn_pending', 'earn_available', 'redeem', 'reverse', 'expire', 'admin_adjustment')),
  points INTEGER NOT NULL,
  description_vi TEXT NOT NULL,
  description_en TEXT NOT NULL DEFAULT '',
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.roar_crm_leads (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
  company_id TEXT NOT NULL DEFAULT 'roar-hq',
  contact_name TEXT NOT NULL,
  company_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'website',
  stage TEXT NOT NULL DEFAULT 'new',
  estimated_value_vnd BIGINT NOT NULL DEFAULT 0,
  assigned_to TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 8. EMAIL OPERATING SYSTEM (RESEND OUTBOUND + INBOUND + THREADS + OUTBOX)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.roar_email_threads (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
  company_id TEXT NOT NULL DEFAULT 'roar-hq',
  subject TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT 'support',
  assigned_to TEXT NOT NULL DEFAULT '',
  folder TEXT NOT NULL DEFAULT 'inbox' CHECK (folder IN ('inbox', 'sent', 'draft', 'outbox', 'archive', 'spam', 'failed')),
  labels_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  linked_entity_type TEXT NOT NULL DEFAULT '',
  linked_entity_id TEXT NOT NULL DEFAULT '',
  message_count INTEGER NOT NULL DEFAULT 0,
  unread_count INTEGER NOT NULL DEFAULT 0,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_roar_email_threads_folder ON public.roar_email_threads (folder, department, last_message_at DESC);

CREATE TABLE IF NOT EXISTS public.roar_email_messages (
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL REFERENCES public.roar_email_threads(id) ON DELETE CASCADE,
  direction TEXT NOT NULL CHECK (direction IN ('outbound', 'inbound')),
  provider_message_id TEXT NOT NULL DEFAULT '',
  rfc_message_id TEXT NOT NULL DEFAULT '',
  in_reply_to TEXT NOT NULL DEFAULT '',
  references_header TEXT NOT NULL DEFAULT '',
  from_address TEXT NOT NULL,
  to_addresses_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  cc_addresses_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  reply_to TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL,
  text_body TEXT NOT NULL DEFAULT '',
  sanitized_html TEXT NOT NULL DEFAULT '',
  template_code TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'vi',
  delivery_status TEXT NOT NULL DEFAULT 'queued' CHECK (delivery_status IN ('draft', 'queued', 'scheduled', 'sent', 'delivered', 'received', 'bounced', 'complained', 'failed', 'spam')),
  dedupe_key TEXT UNIQUE,
  is_spam BOOLEAN NOT NULL DEFAULT FALSE,
  spam_score INTEGER NOT NULL DEFAULT 0,
  remote_images_blocked BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_roar_email_msgs_thread ON public.roar_email_messages (thread_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_roar_email_msgs_rfc ON public.roar_email_messages (rfc_message_id);

CREATE TABLE IF NOT EXISTS public.roar_email_attachments (
  id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL REFERENCES public.roar_email_messages(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  storage_path TEXT NOT NULL DEFAULT '',
  security_status TEXT NOT NULL DEFAULT 'allowed' CHECK (security_status IN ('allowed', 'blocked_extension', 'blocked_mime', 'oversized', 'pending_scan')),
  sha256_hash TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.roar_email_outbox (
  id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL REFERENCES public.roar_email_messages(id) ON DELETE CASCADE,
  dedupe_key TEXT UNIQUE,
  template_code TEXT NOT NULL DEFAULT '',
  scheduled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  attempt_count INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  next_retry_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'sent', 'failed', 'skipped_disabled', 'cancelled')),
  last_error TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.roar_email_templates (
  code TEXT PRIMARY KEY,
  name_vi TEXT NOT NULL,
  name_en TEXT NOT NULL,
  category TEXT NOT NULL,
  requires_marketing_consent BOOLEAN NOT NULL DEFAULT FALSE,
  subject_vi TEXT NOT NULL,
  subject_en TEXT NOT NULL,
  body_vi TEXT NOT NULL,
  body_en TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.roar_email_events (
  id BIGSERIAL PRIMARY KEY,
  event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  provider_message_id TEXT NOT NULL DEFAULT '',
  signature_valid BOOLEAN NOT NULL DEFAULT FALSE,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 9. AUDIT LOG
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.roar_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
  company_id TEXT NOT NULL DEFAULT 'roar-hq',
  actor_email TEXT NOT NULL,
  actor_role TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL DEFAULT '',
  details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_roar_audit_entity ON public.roar_audit_logs (entity_type, entity_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- 10. ENABLE DEFAULT-DENY RLS ON ALL TABLES
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'roar_schema_migrations',
    'roar_production_gates',
    'roar_customers',
    'roar_products',
    'roar_product_skus',
    'roar_price_lists',
    'roar_price_list_items',
    'roar_warehouses',
    'roar_inventory_positions',
    'roar_inventory_reservations',
    'roar_inventory_adjustments',
    'roar_orders',
    'roar_order_items',
    'roar_order_events',
    'roar_order_idempotency',
    'roar_payments',
    'roar_payment_ledger',
    'roar_payment_webhook_events',
    'roar_refund_requests',
    'roar_payment_disputes',
    'roar_b2b_credit_accounts',
    'roar_points_ledger',
    'roar_crm_leads',
    'roar_email_threads',
    'roar_email_messages',
    'roar_email_attachments',
    'roar_email_outbox',
    'roar_email_templates',
    'roar_email_events',
    'roar_audit_logs'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
  END LOOP;
END $$;

INSERT INTO public.roar_schema_migrations (id, version, description)
VALUES (
  '001_roar_production_schema',
  202612240001,
  'Initial Supabase-compatible PostgreSQL schema for ROAR DOS 4.0 production payment, email, inventory, order, loyalty, CRM, and audit domains'
)
ON CONFLICT (id) DO NOTHING;

COMMIT;
