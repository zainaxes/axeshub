-- Migration 049: App Market - Match (Recommendations & Cross-Sells)
-- Store-isolated co-purchase matrix, recommendation rules, and attribution events

CREATE TABLE IF NOT EXISTS public.recommendation_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    placement_type TEXT NOT NULL CHECK (placement_type IN ('product_page_related', 'cart_cross_sell', 'frequently_bought_together', 'post_purchase')),
    strategy TEXT NOT NULL CHECK (strategy IN ('co_purchase', 'same_category', 'manual_curated', 'hybrid')),
    pinned_product_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    excluded_product_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    fallback_category_id UUID,
    limit_count INTEGER NOT NULL DEFAULT 4,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.co_purchase_pairs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    product_a_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    product_b_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    pair_count INTEGER NOT NULL DEFAULT 1,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_copurchase_pair UNIQUE (store_id, product_a_id, product_b_id)
);

CREATE TABLE IF NOT EXISTS public.recommendation_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    rule_id UUID REFERENCES public.recommendation_rules(id) ON DELETE SET NULL,
    product_id UUID NOT NULL,
    event_type TEXT NOT NULL CHECK (event_type IN ('impression', 'click', 'add_to_cart')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_recommendation_rules_store ON public.recommendation_rules(store_id, placement_type);
CREATE INDEX IF NOT EXISTS idx_co_purchase_pairs_lookup ON public.co_purchase_pairs(store_id, product_a_id, pair_count DESC);
CREATE INDEX IF NOT EXISTS idx_recommendation_events_store ON public.recommendation_events(store_id, created_at DESC);

ALTER TABLE public.recommendation_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.co_purchase_pairs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendation_events ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage recommendation rules') THEN
        CREATE POLICY "Admins manage recommendation rules" ON public.recommendation_rules FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage co-purchase pairs') THEN
        CREATE POLICY "Admins manage co-purchase pairs" ON public.co_purchase_pairs FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage recommendation events') THEN
        CREATE POLICY "Admins manage recommendation events" ON public.recommendation_events FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
END $$;
