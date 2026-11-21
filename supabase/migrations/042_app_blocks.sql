-- Migration 042: Blocks App Data Model
-- Reusable sections and templates for AxesBuilder with strict store boundary.

CREATE TABLE IF NOT EXISTS public.builder_custom_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name VARCHAR(128) NOT NULL,
  category VARCHAR(64) NOT NULL DEFAULT 'features', -- 'hero', 'features', 'testimonials', 'faq', 'product', 'trust', 'cta', 'footer'
  description TEXT,
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_builder_custom_blocks_store ON public.builder_custom_blocks(store_id, category);

CREATE TABLE IF NOT EXISTS public.builder_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE, -- NULL indicates built-in system template
  name VARCHAR(128) NOT NULL,
  slug VARCHAR(64) NOT NULL,
  category VARCHAR(64) NOT NULL DEFAULT 'landing',
  description TEXT,
  puck_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_builder_template_slug UNIQUE (store_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_builder_templates_store ON public.builder_templates(store_id);

ALTER TABLE public.builder_custom_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.builder_templates ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'builder_custom_blocks_isolation' AND tablename = 'builder_custom_blocks') THEN
    CREATE POLICY builder_custom_blocks_isolation ON public.builder_custom_blocks
      FOR ALL
      USING (user_has_store_access(store_id))
      WITH CHECK (user_has_store_access(store_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'builder_templates_isolation' AND tablename = 'builder_templates') THEN
    CREATE POLICY builder_templates_isolation ON public.builder_templates
      FOR ALL
      USING (store_id IS NULL OR user_has_store_access(store_id))
      WITH CHECK (user_has_store_access(store_id));
  END IF;
END $$;
