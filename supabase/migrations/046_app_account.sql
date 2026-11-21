-- Migration 046: App Market - Account (Customer Portal & Self-Service)
-- Secure customer addresses, portal configuration, and privacy compliance requests

CREATE TABLE IF NOT EXISTS public.customer_portal_settings (
    store_id UUID PRIMARY KEY REFERENCES public.stores(id) ON DELETE CASCADE,
    allow_registration BOOLEAN NOT NULL DEFAULT true,
    allow_guest_order_lookup BOOLEAN NOT NULL DEFAULT true,
    require_email_verification BOOLEAN NOT NULL DEFAULT false,
    allow_account_deletion_requests BOOLEAN NOT NULL DEFAULT true,
    allow_data_export_requests BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.customer_addresses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
    label TEXT DEFAULT 'Default',
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    company TEXT,
    address1 TEXT NOT NULL,
    address2 TEXT,
    city TEXT NOT NULL,
    province TEXT,
    postal_code TEXT NOT NULL,
    country_code TEXT NOT NULL DEFAULT 'US',
    phone TEXT,
    is_default BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.customer_privacy_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
    request_type TEXT NOT NULL CHECK (request_type IN ('data_export', 'account_deletion')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'rejected')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_customer_addresses_lookup ON public.customer_addresses(store_id, customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_privacy_requests_store ON public.customer_privacy_requests(store_id, status);

ALTER TABLE public.customer_portal_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_privacy_requests ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage customer portal settings') THEN
        CREATE POLICY "Admins manage customer portal settings" ON public.customer_portal_settings FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage customer addresses') THEN
        CREATE POLICY "Admins manage customer addresses" ON public.customer_addresses FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage customer privacy requests') THEN
        CREATE POLICY "Admins manage customer privacy requests" ON public.customer_privacy_requests FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
END $$;
