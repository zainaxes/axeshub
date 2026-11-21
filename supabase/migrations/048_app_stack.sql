-- Migration 048: App Market - Stack (Bundles, Volume Offers & Cart Incentives)
-- Server-authoritative offer engine, tiered volume discounts, BOGO, and redemption analytics

CREATE TABLE IF NOT EXISTS public.stack_offers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    handle TEXT,
    offer_type TEXT NOT NULL CHECK (offer_type IN ('fixed_bundle', 'mix_match', 'quantity_breaks', 'bogo', 'gift_with_purchase')),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused', 'expired')),
    priority INTEGER NOT NULL DEFAULT 0,
    combinable BOOLEAN NOT NULL DEFAULT false,
    starts_at TIMESTAMPTZ,
    ends_at TIMESTAMPTZ,
    min_cart_cents INTEGER NOT NULL DEFAULT 0,
    usage_limit INTEGER,
    redemption_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.stack_offer_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    offer_id UUID NOT NULL REFERENCES public.stack_offers(id) ON DELETE CASCADE,
    rule_type TEXT NOT NULL CHECK (rule_type IN ('tier_discount', 'buy_x_get_y', 'bundle_price', 'free_gift')),
    discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed_amount', 'fixed_price')),
    discount_value INTEGER NOT NULL, -- e.g. 15 for 15% or 500 for $5.00
    min_quantity INTEGER NOT NULL DEFAULT 1,
    reward_product_id UUID,
    reward_variant_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.stack_offer_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    offer_id UUID NOT NULL REFERENCES public.stack_offers(id) ON DELETE CASCADE,
    product_id UUID NOT NULL,
    variant_id UUID,
    is_required BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_stack_offer_item UNIQUE (offer_id, product_id, variant_id)
);

CREATE TABLE IF NOT EXISTS public.stack_offer_redemptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    offer_id UUID REFERENCES public.stack_offers(id) ON DELETE SET NULL,
    order_id UUID,
    customer_id UUID,
    discount_cents INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.stack_offer_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    offer_id UUID REFERENCES public.stack_offers(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL CHECK (event_type IN ('impression', 'added_to_cart', 'applied_at_checkout', 'redeemed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_stack_offers_store_status ON public.stack_offers(store_id, status);
CREATE INDEX IF NOT EXISTS idx_stack_offer_rules_offer ON public.stack_offer_rules(offer_id);
CREATE INDEX IF NOT EXISTS idx_stack_offer_items_lookup ON public.stack_offer_items(store_id, product_id);
CREATE INDEX IF NOT EXISTS idx_stack_offer_redemptions_store ON public.stack_offer_redemptions(store_id, created_at DESC);

ALTER TABLE public.stack_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stack_offer_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stack_offer_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stack_offer_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stack_offer_events ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage store stack offers') THEN
        CREATE POLICY "Admins manage store stack offers" ON public.stack_offers FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage store stack offer rules') THEN
        CREATE POLICY "Admins manage store stack offer rules" ON public.stack_offer_rules FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage store stack offer items') THEN
        CREATE POLICY "Admins manage store stack offer items" ON public.stack_offer_items FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage store stack offer redemptions') THEN
        CREATE POLICY "Admins manage store stack offer redemptions" ON public.stack_offer_redemptions FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage store stack offer events') THEN
        CREATE POLICY "Admins manage store stack offer events" ON public.stack_offer_events FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
END $$;
