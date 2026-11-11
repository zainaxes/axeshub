-- ==============================================================================
-- MIGRATION 031: AXES BUILDER CANONICAL PAGES & CONCURRENCY PROTECTION
-- Self-contained and idempotent: creates public.builder_pages if 011 was not
-- previously applied, and safely extends it with canonical Axes columns.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.builder_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  page_name TEXT NOT NULL DEFAULT 'Home',
  page_slug TEXT NOT NULL DEFAULT 'home',
  html TEXT,
  css TEXT,
  components_json JSONB,
  styles_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(store_id, page_slug)
);

ALTER TABLE public.builder_pages
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS draft_document_json JSONB,
  ADD COLUMN IF NOT EXISTS published_document_json JSONB,
  ADD COLUMN IF NOT EXISTS draft_compiled_html TEXT,
  ADD COLUMN IF NOT EXISTS draft_compiled_css TEXT,
  ADD COLUMN IF NOT EXISTS compiled_html TEXT,
  ADD COLUMN IF NOT EXISTS compiled_css TEXT,
  ADD COLUMN IF NOT EXISTS schema_version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS renderer_version TEXT NOT NULL DEFAULT '1.0.0',
  ADD COLUMN IF NOT EXISTS revision INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_by UUID;

CREATE INDEX IF NOT EXISTS idx_builder_pages_store_slug
  ON public.builder_pages (store_id, page_slug);

CREATE INDEX IF NOT EXISTS idx_builder_pages_store_published
  ON public.builder_pages (store_id, is_published);

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_trigger
    WHERE tgname = 'set_builder_pages_updated_at'
      AND tgrelid = 'public.builder_pages'::regclass
  ) THEN
    CREATE TRIGGER set_builder_pages_updated_at
      BEFORE UPDATE ON public.builder_pages
      FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
  END IF;
END;
$$;

-- Re-verify strict tenant RLS policies
ALTER TABLE public.builder_pages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public profiles are viewable by everyone." ON public.builder_pages;
DROP POLICY IF EXISTS "Public can view published pages" ON public.builder_pages;
CREATE POLICY "Public can view published pages"
  ON public.builder_pages FOR SELECT
  USING (is_published = true);

DROP POLICY IF EXISTS "Users can manage their own store pages." ON public.builder_pages;
DROP POLICY IF EXISTS "Merchants can manage own store builder pages" ON public.builder_pages;
CREATE POLICY "Merchants can manage own store builder pages"
  ON public.builder_pages FOR ALL
  TO authenticated
  USING (store_id = (SELECT public.get_user_store_id()))
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));
