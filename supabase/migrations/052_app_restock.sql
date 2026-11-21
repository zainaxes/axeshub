-- Migration 052: App Market - Restock (Back-in-Stock & Waitlists)
-- Store-isolated back-in-stock subscriptions, restock execution cycles, and demand telemetry

CREATE TABLE IF NOT EXISTS public.restock_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    variant_id UUID,
    customer_id UUID,
    email TEXT NOT NULL,
    channel TEXT NOT NULL DEFAULT 'email' CHECK (channel IN ('email', 'sms')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'notified', 'unsubscribed')),
    unsubscribe_token TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.restock_cycles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    variant_id UUID,
    inventory_level INTEGER NOT NULL,
    subscribers_notified INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_restock_sub_key 
ON public.restock_subscriptions(store_id, product_id, COALESCE(variant_id, '00000000-0000-0000-0000-000000000000'::uuid), email);

CREATE INDEX IF NOT EXISTS idx_restock_subscriptions_store ON public.restock_subscriptions(store_id, status);
CREATE INDEX IF NOT EXISTS idx_restock_subscriptions_product ON public.restock_subscriptions(store_id, product_id, variant_id);
CREATE INDEX IF NOT EXISTS idx_restock_cycles_store ON public.restock_cycles(store_id, created_at DESC);

ALTER TABLE public.restock_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restock_cycles ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage restock subscriptions') THEN
        CREATE POLICY "Admins manage restock subscriptions" ON public.restock_subscriptions FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage restock cycles') THEN
        CREATE POLICY "Admins manage restock cycles" ON public.restock_cycles FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
END $$;
