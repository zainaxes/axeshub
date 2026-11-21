-- Migration 043: Rank App Data Model
-- Store-isolated technical SEO metadata, redirect rules, and sitemap/robots configurations.

CREATE TABLE IF NOT EXISTS public.seo_metadata (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  resource_type VARCHAR(32) NOT NULL, -- 'product', 'collection', 'page', 'store_default'
  resource_id VARCHAR(64) NOT NULL,
  title VARCHAR(255),
  description TEXT,
  canonical_url TEXT,
  no_index BOOLEAN NOT NULL DEFAULT FALSE,
  no_follow BOOLEAN NOT NULL DEFAULT FALSE,
  og_image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_seo_metadata_resource UNIQUE (store_id, resource_type, resource_id)
);

CREATE INDEX IF NOT EXISTS idx_seo_metadata_lookup ON public.seo_metadata(store_id, resource_type, resource_id);

CREATE TABLE IF NOT EXISTS public.seo_redirects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  source_path VARCHAR(512) NOT NULL,
  target_path VARCHAR(512) NOT NULL,
  status_code INT NOT NULL DEFAULT 301,
  hits_count INT NOT NULL DEFAULT 0,
  last_hit_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_seo_redirects_source UNIQUE (store_id, source_path)
);

CREATE INDEX IF NOT EXISTS idx_seo_redirects_lookup ON public.seo_redirects(store_id, source_path);

CREATE TABLE IF NOT EXISTS public.seo_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  robots_txt_custom TEXT,
  enable_sitemap BOOLEAN NOT NULL DEFAULT TRUE,
  enable_json_ld BOOLEAN NOT NULL DEFAULT TRUE,
  organization_legal_name VARCHAR(255),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_seo_settings UNIQUE (store_id)
);

CREATE INDEX IF NOT EXISTS idx_seo_settings_store ON public.seo_settings(store_id);

ALTER TABLE public.seo_metadata ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seo_redirects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seo_settings ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'seo_metadata_isolation' AND tablename = 'seo_metadata') THEN
    CREATE POLICY seo_metadata_isolation ON public.seo_metadata
      FOR ALL
      USING (user_has_store_access(store_id))
      WITH CHECK (user_has_store_access(store_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'seo_redirects_isolation' AND tablename = 'seo_redirects') THEN
    CREATE POLICY seo_redirects_isolation ON public.seo_redirects
      FOR ALL
      USING (user_has_store_access(store_id))
      WITH CHECK (user_has_store_access(store_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'seo_settings_isolation' AND tablename = 'seo_settings') THEN
    CREATE POLICY seo_settings_isolation ON public.seo_settings
      FOR ALL
      USING (user_has_store_access(store_id))
      WITH CHECK (user_has_store_access(store_id));
  END IF;
END $$;
