-- zainaxes Engine: Hero Banners & Background Slideshow Schema
-- Migration 010: Hero Banners management for store background beautification slideshows

CREATE TABLE IF NOT EXISTS public.hero_banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  image_url text NOT NULL,
  storage_path text,
  title text,
  subtitle text,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_hero_banners_store_id ON public.hero_banners(store_id);
CREATE INDEX IF NOT EXISTS idx_hero_banners_is_active ON public.hero_banners(is_active) WHERE is_active = true;

ALTER TABLE public.hero_banners ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access on hero_banners" ON public.hero_banners;
CREATE POLICY "Service role full access on hero_banners"
  ON public.hero_banners FOR ALL
  USING (true)
  WITH CHECK (true);

-- Realtime Publication for Hero Banners
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'hero_banners'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.hero_banners;
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    NULL;
END $$;
