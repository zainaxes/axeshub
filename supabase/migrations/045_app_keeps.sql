-- Migration 045: App Market - Keeps (Wishlist & Saved Items)
-- Secure, store-isolated schema for wishlists, items, sharing, and demand analytics

CREATE TABLE IF NOT EXISTS public.wishlists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    customer_id UUID REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
    guest_token TEXT,
    title TEXT NOT NULL DEFAULT 'My Wishlist',
    is_default BOOLEAN NOT NULL DEFAULT true,
    is_public BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT wishlist_owner_check CHECK (
        (customer_id IS NOT NULL AND guest_token IS NULL) OR
        (customer_id IS NULL AND guest_token IS NOT NULL)
    )
);

CREATE TABLE IF NOT EXISTS public.wishlist_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    wishlist_id UUID NOT NULL REFERENCES public.wishlists(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    variant_id UUID,
    position INTEGER NOT NULL DEFAULT 0,
    unit_price_cents INTEGER DEFAULT 0,
    currency TEXT DEFAULT 'USD',
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_wishlist_product_variant UNIQUE (wishlist_id, product_id, variant_id)
);

CREATE TABLE IF NOT EXISTS public.wishlist_share_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    wishlist_id UUID NOT NULL REFERENCES public.wishlists(id) ON DELETE CASCADE,
    token TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.wishlist_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    wishlist_id UUID REFERENCES public.wishlists(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL CHECK (event_type IN ('item_added', 'item_removed', 'list_shared', 'moved_to_cart')),
    product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
    variant_id UUID,
    actor_type TEXT NOT NULL CHECK (actor_type IN ('customer', 'guest')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Indexes for lightning fast lookups & store isolation
CREATE INDEX IF NOT EXISTS idx_wishlists_store_customer ON public.wishlists(store_id, customer_id);
CREATE INDEX IF NOT EXISTS idx_wishlists_store_guest ON public.wishlists(store_id, guest_token);
CREATE INDEX IF NOT EXISTS idx_wishlist_items_list ON public.wishlist_items(wishlist_id);
CREATE INDEX IF NOT EXISTS idx_wishlist_items_store_product ON public.wishlist_items(store_id, product_id);
CREATE INDEX IF NOT EXISTS idx_wishlist_share_tokens_token ON public.wishlist_share_tokens(token);
CREATE INDEX IF NOT EXISTS idx_wishlist_events_store ON public.wishlist_events(store_id, created_at DESC);

-- Enable RLS
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist_share_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist_events ENABLE ROW LEVEL SECURITY;

-- Store access policies
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage store wishlists') THEN
        CREATE POLICY "Admins manage store wishlists" ON public.wishlists FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage store wishlist items') THEN
        CREATE POLICY "Admins manage store wishlist items" ON public.wishlist_items FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage store wishlist share tokens') THEN
        CREATE POLICY "Admins manage store wishlist share tokens" ON public.wishlist_share_tokens FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage store wishlist events') THEN
        CREATE POLICY "Admins manage store wishlist events" ON public.wishlist_events FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
END $$;
