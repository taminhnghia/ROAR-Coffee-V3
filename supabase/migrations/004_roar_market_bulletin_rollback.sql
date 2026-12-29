-- ROAR DOS 4.0 — Non-destructive rollback note for Migration 004 (Market Bulletin)
-- Do NOT drop production content without a verified backup first.
-- To disable public reads without deleting data, drop the public policy:

BEGIN;

DROP POLICY IF EXISTS roar_editorial_public_read_published ON public.roar_editorial_articles;

-- Uncomment ONLY after verified backup if full table removal is explicitly approved:
-- DROP INDEX IF EXISTS public.uq_roar_editorial_stream_date_ordinal;
-- DROP INDEX IF EXISTS public.idx_roar_editorial_public_stream;
-- DROP INDEX IF EXISTS public.idx_roar_editorial_tenant_scope;
-- DROP TABLE IF EXISTS public.roar_editorial_articles;
-- DELETE FROM public.roar_schema_migrations WHERE id = '004_roar_market_bulletin';

COMMIT;
