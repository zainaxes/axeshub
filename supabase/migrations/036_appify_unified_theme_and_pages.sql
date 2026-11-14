-- ==============================================================================
-- MIGRATION 036: APPIFY UNIFIED ECOMMERCE THEME & CANONICAL PAGE REGISTRY
-- Links all store pages to the unified Appify theme, provides system/custom
-- page management, navigation controls, and SEO metadata.
-- ==============================================================================

ALTER TABLE public.builder_pages
  ADD COLUMN IF NOT EXISTS theme_id TEXT NOT NULL DEFAULT 'appify',
  ADD COLUMN IF NOT EXISTS page_type TEXT NOT NULL DEFAULT 'custom',
  ADD COLUMN IF NOT EXISTS is_system BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_required BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS show_in_navigation BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS nav_location TEXT NOT NULL DEFAULT 'none' CHECK (nav_location IN ('main', 'footer', 'both', 'none')),
  ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS seo_title TEXT,
  ADD COLUMN IF NOT EXISTS seo_description TEXT;

CREATE INDEX IF NOT EXISTS idx_builder_pages_theme_type
  ON public.builder_pages (store_id, theme_id, page_type);

CREATE INDEX IF NOT EXISTS idx_builder_pages_nav
  ON public.builder_pages (store_id, is_enabled, show_in_navigation, sort_order);
