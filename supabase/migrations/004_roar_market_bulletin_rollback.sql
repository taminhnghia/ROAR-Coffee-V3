-- ROAR DOS 4.0 — Non-destructive rollback for Migration 004 (Market Bulletin & Editorial Security)
-- Do NOT drop production content without a verified backup first.
-- Default action disables all public read access while preserving editorial articles and media metadata.

BEGIN;

DROP POLICY IF EXISTS roar_editorial_public_read_published ON public.roar_editorial_articles;
DROP VIEW IF EXISTS public.roar_editorial_articles_public;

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

-- Uncomment ONLY after verified backup if full table removal is explicitly approved:
-- DROP INDEX IF EXISTS public.idx_roar_editorial_media_tenant_scope;
-- DROP INDEX IF EXISTS public.idx_roar_editorial_media_article;
-- DROP INDEX IF EXISTS public.uq_roar_editorial_stream_date_ordinal;
-- DROP INDEX IF EXISTS public.idx_roar_editorial_public_stream;
-- DROP INDEX IF EXISTS public.idx_roar_editorial_tenant_scope;
-- DROP TABLE IF EXISTS public.roar_editorial_media;
-- DROP TABLE IF EXISTS public.roar_editorial_articles;
-- DELETE FROM public.roar_schema_migrations WHERE id = '004_roar_market_bulletin';

COMMIT;
