-- ROAR DOS 4.0 — Additive Editorial & Market Bulletin Migration (004)
-- Compatible with Supabase PostgreSQL 15+
-- IMPORTANT: Additive only — do NOT execute against production until approved.
-- Preserves all existing 001 -> 002 -> 003 tables, constraints, and records.
--
-- Features:
--   1. Durable table public.roar_editorial_articles for Journal, ROAR Journey, and Market Bulletin
--   2. Strict stream, workflow_status, contract_month, contract_year, and ordinal constraints
--   3. DB-level uniqueness on (stream, bulletin_date, ordinal) WHERE bulletin_date IS NOT NULL AND ordinal > 0
--   4. RLS enabled: anonymous/public reads strictly limited to published = true AND workflow_status = 'published'
--   5. Records migration 004 in public.roar_schema_migrations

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

-- DB-level idempotent daily uniqueness: stream + bulletin_date + ordinal
CREATE UNIQUE INDEX IF NOT EXISTS uq_roar_editorial_stream_date_ordinal
  ON public.roar_editorial_articles (stream, bulletin_date, ordinal)
  WHERE bulletin_date IS NOT NULL AND ordinal > 0;

CREATE INDEX IF NOT EXISTS idx_roar_editorial_public_stream
  ON public.roar_editorial_articles (stream, published, workflow_status, bulletin_date DESC, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_roar_editorial_tenant_scope
  ON public.roar_editorial_articles (tenant_id, company_id, stream, updated_at DESC);

ALTER TABLE public.roar_editorial_articles ENABLE ROW LEVEL SECURITY;

-- Public read access is STRICTLY limited to explicitly published articles.
DROP POLICY IF EXISTS roar_editorial_public_read_published ON public.roar_editorial_articles;
CREATE POLICY roar_editorial_public_read_published
  ON public.roar_editorial_articles
  FOR SELECT
  USING (published = TRUE AND workflow_status = 'published');

INSERT INTO public.roar_schema_migrations (id, version, description)
VALUES (
  '004_roar_market_bulletin',
  202612280004,
  'Additive editorial articles table with strict stream isolation, daily uniqueness (stream+bulletin_date+ordinal), market pricing metadata, workflow checks, and published-only RLS'
)
ON CONFLICT (id) DO NOTHING;

COMMIT;
