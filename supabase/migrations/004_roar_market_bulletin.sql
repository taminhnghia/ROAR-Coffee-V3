-- ROAR DOS 4.0 — Additive Editorial & Market Bulletin Migration (004)
-- Compatible with Supabase PostgreSQL 15+ and vanilla PostgreSQL 16 (CI)
-- IMPORTANT: Additive only — do NOT execute against production until approved.
-- Preserves all existing 001 -> 002 -> 003 tables, constraints, and records.
--
-- Security & Privacy Design (Prompt 18):
--   1. Durable table public.roar_editorial_articles for Journal, ROAR Journey, and Market Bulletin
--   2. Strict stream, workflow_status, contract_month, contract_year, ordinal, and JSON array checks
--   3. Additive market_observations_json JSONB column supporting multiple independent price observations per bulletin
--   4. DB-level uniqueness on (stream, bulletin_date, ordinal) WHERE bulletin_date IS NOT NULL AND ordinal > 0
--   5. Column-level privacy: ALL direct privileges on public.roar_editorial_articles and
--      public.roar_editorial_media are REVOKED from PUBLIC, anon, and authenticated.
--      RLS stays enabled with default-deny on both base tables (accessible only to table owner / service_role / trusted backend API).
--   6. Safe public projection VIEW public.roar_editorial_articles_public (security_barrier = true)
--      exposes ONLY allowlisted public columns for published = TRUE AND workflow_status = 'published'.
--      Internal columns (qc_note, qc_checked_by, import_hash, cms_edited, tenant_id, company_id, created_at)
--      and unpublished/draft/qc_pending/archived rows are NEVER exposed via the public view.
--   7. Private editorial media metadata table public.roar_editorial_media (reuses existing private bucket)
--   8. Records migration 004 in public.roar_schema_migrations (idempotent)

BEGIN;

CREATE TABLE IF NOT EXISTS public.roar_editorial_articles (
  id BIGSERIAL PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
  company_id TEXT NOT NULL DEFAULT 'roar-hq',
  slug TEXT NOT NULL UNIQUE,
  stream TEXT NOT NULL DEFAULT 'journal'
    CHECK (stream IN ('journal', 'roar_journey', 'market_news')),
  series TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'market-news',
  tags_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  title_vi TEXT NOT NULL,
  title_en TEXT NOT NULL,
  excerpt_vi TEXT NOT NULL DEFAULT '',
  excerpt_en TEXT NOT NULL DEFAULT '',
  content_vi TEXT NOT NULL DEFAULT '',
  content_en TEXT NOT NULL DEFAULT '',
  author TEXT NOT NULL DEFAULT 'Ban Biên Tập ROAR COFFEE',
  read_minutes INTEGER NOT NULL DEFAULT 4 CHECK (read_minutes >= 1 AND read_minutes <= 120),
  image_key TEXT NOT NULL DEFAULT 'hero_roar_coffee',
  gallery_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  chart_type TEXT NOT NULL DEFAULT '',
  source_url TEXT NOT NULL DEFAULT '',
  source_label TEXT NOT NULL DEFAULT '',
  bulletin_date DATE,
  ordinal INTEGER NOT NULL DEFAULT 0 CHECK (ordinal >= 0 AND ordinal <= 999),
  contract_month INTEGER CHECK (contract_month IS NULL OR (contract_month BETWEEN 1 AND 12)),
  contract_year INTEGER CHECK (contract_year IS NULL OR (contract_year BETWEEN 2000 AND 2100)),
  price_value NUMERIC(18, 4) CHECK (price_value IS NULL OR price_value >= 0),
  price_currency TEXT NOT NULL DEFAULT '',
  price_unit TEXT NOT NULL DEFAULT '',
  market_observations_json JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(market_observations_json) = 'array'),
  import_hash TEXT NOT NULL DEFAULT '',
  revision_version INTEGER NOT NULL DEFAULT 1 CHECK (revision_version >= 1),
  workflow_status TEXT NOT NULL DEFAULT 'draft'
    CHECK (workflow_status IN ('draft', 'qc_pending', 'published', 'archived')),
  qc_note TEXT NOT NULL DEFAULT '',
  qc_checked_by TEXT NOT NULL DEFAULT '',
  cms_edited BOOLEAN NOT NULL DEFAULT FALSE,
  published BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_roar_editorial_published_consistency
    CHECK (NOT published OR workflow_status = 'published')
);

-- Idempotent additive upgrade if an earlier draft of 004 created the table without market_observations_json
ALTER TABLE public.roar_editorial_articles
  ADD COLUMN IF NOT EXISTS market_observations_json JSONB NOT NULL DEFAULT '[]'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_roar_editorial_observations_array'
      AND conrelid = 'public.roar_editorial_articles'::regclass
  ) THEN
    ALTER TABLE public.roar_editorial_articles
      ADD CONSTRAINT chk_roar_editorial_observations_array
      CHECK (jsonb_typeof(market_observations_json) = 'array');
  END IF;
END $$;

-- Private editorial media metadata table (objects stored in existing private SUPABASE_STORAGE_BUCKET under editorial/)
CREATE TABLE IF NOT EXISTS public.roar_editorial_media (
  id BIGSERIAL PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'roar-vn',
  company_id TEXT NOT NULL DEFAULT 'roar-hq',
  object_key TEXT NOT NULL UNIQUE,
  storage_bucket TEXT NOT NULL,
  storage_path TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL
    CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'image/avif')),
  byte_size INTEGER NOT NULL CHECK (byte_size > 0 AND byte_size <= 5242880),
  original_name TEXT NOT NULL DEFAULT '',
  article_id BIGINT REFERENCES public.roar_editorial_articles(id) ON DELETE SET NULL,
  uploaded_by TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- DB-level idempotent daily uniqueness: stream + bulletin_date + ordinal
CREATE UNIQUE INDEX IF NOT EXISTS uq_roar_editorial_stream_date_ordinal
  ON public.roar_editorial_articles (stream, bulletin_date, ordinal)
  WHERE bulletin_date IS NOT NULL AND ordinal > 0;

CREATE INDEX IF NOT EXISTS idx_roar_editorial_public_stream
  ON public.roar_editorial_articles (stream, published, workflow_status, bulletin_date DESC, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_roar_editorial_tenant_scope
  ON public.roar_editorial_articles (tenant_id, company_id, stream, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_roar_editorial_media_article
  ON public.roar_editorial_media (article_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_roar_editorial_media_tenant_scope
  ON public.roar_editorial_media (tenant_id, company_id, created_at DESC);

-- Enable default-deny RLS on both base tables (no permissive policy for anon/authenticated)
ALTER TABLE public.roar_editorial_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roar_editorial_media ENABLE ROW LEVEL SECURITY;

-- Remove any legacy row-level public policy that would expose internal columns (qc_note, qc_checked_by, import_hash, etc.)
DROP POLICY IF EXISTS roar_editorial_public_read_published ON public.roar_editorial_articles;

-- Revoke ALL direct access to base tables from PUBLIC and Supabase client roles when present.
-- Trusted backend API connects with table owner / service_role and applies explicit allowlisting + tenant scoping.
REVOKE ALL ON TABLE public.roar_editorial_articles FROM PUBLIC;
REVOKE ALL ON TABLE public.roar_editorial_media FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE public.roar_editorial_articles FROM anon;
    REVOKE ALL ON TABLE public.roar_editorial_media FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE public.roar_editorial_articles FROM authenticated;
    REVOKE ALL ON TABLE public.roar_editorial_media FROM authenticated;
  END IF;
END $$;

-- Safe column-allowlisted public projection VIEW (runs with view owner definer privileges so base table stays locked).
-- Strictly excludes: qc_note, qc_checked_by, import_hash, cms_edited, tenant_id, company_id, created_at.
-- Strictly filters: published = TRUE AND workflow_status = 'published'.
CREATE OR REPLACE VIEW public.roar_editorial_articles_public
  WITH (security_barrier = true) AS
SELECT
  id,
  slug,
  stream,
  series,
  category,
  tags_json,
  title_vi,
  title_en,
  excerpt_vi,
  excerpt_en,
  content_vi,
  content_en,
  author,
  read_minutes,
  image_key,
  gallery_json,
  chart_type,
  source_url,
  source_label,
  bulletin_date,
  ordinal,
  contract_month,
  contract_year,
  price_value,
  price_currency,
  price_unit,
  market_observations_json,
  revision_version,
  published_at,
  updated_at
FROM public.roar_editorial_articles
WHERE published = TRUE
  AND workflow_status = 'published';

REVOKE ALL ON TABLE public.roar_editorial_articles_public FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    GRANT SELECT ON public.roar_editorial_articles_public TO anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    GRANT SELECT ON public.roar_editorial_articles_public TO authenticated;
  END IF;
END $$;

INSERT INTO public.roar_schema_migrations (id, version, description)
VALUES (
  '004_roar_market_bulletin',
  202612280004,
  'Additive editorial articles & private media metadata tables, multi-observation market JSONB, base-table privilege revocation, and column-allowlisted public view (published-only)'
)
ON CONFLICT (id) DO NOTHING;

COMMIT;
