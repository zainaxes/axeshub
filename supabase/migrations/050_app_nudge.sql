-- Migration 050: App Market - Nudge (Conversion Widgets & Merchandising Cues)
-- Store-isolated conversion components, size guides, and engagement telemetry

CREATE TABLE IF NOT EXISTS public.conversion_widgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    widget_type TEXT NOT NULL CHECK (widget_type IN ('free_shipping_bar', 'sticky_add_to_cart', 'stock_counter', 'size_guide', 'trust_badges', 'announcement_strip')),
    title TEXT NOT NULL,
    settings JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_enabled BOOLEAN NOT NULL DEFAULT true,
    target_device TEXT NOT NULL DEFAULT 'all' CHECK (target_device IN ('all', 'mobile', 'desktop')),
    target_pages TEXT NOT NULL DEFAULT 'all' CHECK (target_pages IN ('all', 'product_only', 'cart_only')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.size_guides (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    columns JSONB NOT NULL DEFAULT '[]'::jsonb,
    rows JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.widget_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    widget_id UUID REFERENCES public.conversion_widgets(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL CHECK (event_type IN ('impression', 'interaction', 'dismissal')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_conversion_widgets_store ON public.conversion_widgets(store_id, is_enabled);
CREATE INDEX IF NOT EXISTS idx_size_guides_store ON public.size_guides(store_id);
CREATE INDEX IF NOT EXISTS idx_widget_events_store ON public.widget_events(store_id, created_at DESC);

ALTER TABLE public.conversion_widgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.size_guides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.widget_events ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage conversion widgets') THEN
        CREATE POLICY "Admins manage conversion widgets" ON public.conversion_widgets FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage size guides') THEN
        CREATE POLICY "Admins manage size guides" ON public.size_guides FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage widget events') THEN
        CREATE POLICY "Admins manage widget events" ON public.widget_events FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
END $$;
