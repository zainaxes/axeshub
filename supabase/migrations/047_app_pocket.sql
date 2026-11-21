-- Migration 047: App Market - Pocket (PWA Storefront Experience)
-- Store-isolated Progressive Web App manifest, offline caching rules, and install telemetry

CREATE TABLE IF NOT EXISTS public.store_pwa_configs (
    store_id UUID PRIMARY KEY REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    short_name TEXT NOT NULL,
    description TEXT,
    theme_color TEXT NOT NULL DEFAULT '#FFFEFA',
    background_color TEXT NOT NULL DEFAULT '#F7F5EE',
    display TEXT NOT NULL DEFAULT 'standalone' CHECK (display IN ('standalone', 'minimal-ui', 'fullscreen', 'browser')),
    start_url TEXT NOT NULL DEFAULT '/',
    offline_enabled BOOLEAN NOT NULL DEFAULT true,
    cache_version INTEGER NOT NULL DEFAULT 1,
    icons JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.pwa_install_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    platform TEXT,
    event_type TEXT NOT NULL CHECK (event_type IN ('prompt_shown', 'prompt_accepted', 'prompt_dismissed', 'installed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_pwa_install_events_store ON public.pwa_install_events(store_id, created_at DESC);

ALTER TABLE public.store_pwa_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pwa_install_events ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage store PWA configs') THEN
        CREATE POLICY "Admins manage store PWA configs" ON public.store_pwa_configs FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage PWA install events') THEN
        CREATE POLICY "Admins manage PWA install events" ON public.pwa_install_events FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
END $$;
