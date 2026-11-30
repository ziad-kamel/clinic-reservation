-- Raw SQL migration (card 0.2).
-- 1. btree_gist powers the no-double-booking exclusion constraint (SRS 7.4, D-100).
--    On Supabase it lives in the "extensions" schema; IF NOT EXISTS keeps it harmless.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 2. Row Level Security on every table in public, with no policies (D-99).
--    The backend connects as the postgres role, which bypasses RLS. The Supabase
--    Data API roles (anon, authenticated) can then read nothing, even if the Data API
--    is switched on by mistake. Any table added by a later migration needs the same line.
DO $$
DECLARE
  t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;
