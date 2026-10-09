-- ==============================================================================
-- MIGRATION 028: ZEDHUB CUSTOMER ACCOUNTS, IDENTITY & CROSS-DEVICE SYNC ENGINE
-- Documented Shopify-benchmarked Customer Account Engine
-- 1. customer_identities (Email OTP, password, social auth credentials)
-- 2. customer_sessions (Hashed session tokens, device metadata, rotation & revocation)
-- 3. customer_addresses (Store-scoped multi-address book with default flag)
-- 4. customer_consents (Explicit channel-purpose consent audit trail)
-- 5. auth_email_codes (Single-use 6-digit OTP codes with rate limiting & hashing)
-- 6. checkouts (Abandoned checkout tracking, recovery tokens, contact capture)
-- 7. saved_items (Customer wishlist & saved items)
-- ==============================================================================

-- 1. CUSTOMER IDENTITIES (Section 8: Verified Sign-in Methods)
CREATE TABLE IF NOT EXISTS public.customer_identities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
    provider TEXT NOT NULL CHECK (provider IN ('email_otp', 'password', 'google', 'apple')),
    provider_subject TEXT NOT NULL,
    password_hash TEXT,
    salt TEXT,
    verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_store_provider_subject UNIQUE (store_id, provider, provider_subject)
);

CREATE INDEX IF NOT EXISTS idx_customer_identities_lookup ON public.customer_identities(store_id, customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_identities_subject ON public.customer_identities(store_id, provider, provider_subject);

-- 2. CUSTOMER SESSIONS (Section 8 & 11: Secure Session Management)
CREATE TABLE IF NOT EXISTS public.customer_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
    session_token_hash TEXT NOT NULL UNIQUE,
    ip_hash TEXT,
    user_agent TEXT,
    device_type TEXT,
    browser TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_customer_sessions_token ON public.customer_sessions(session_token_hash);
CREATE INDEX IF NOT EXISTS idx_customer_sessions_customer ON public.customer_sessions(store_id, customer_id, revoked_at);

-- 3. CUSTOMER ADDRESSES (Section 8 & 4: Address Book with default flags)
CREATE TABLE IF NOT EXISTS public.customer_addresses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    company TEXT,
    phone TEXT,
    address1 TEXT NOT NULL,
    address2 TEXT,
    city TEXT NOT NULL,
    province TEXT,
    postal_code TEXT,
    country TEXT NOT NULL DEFAULT 'Pakistan',
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_addresses_customer ON public.customer_addresses(store_id, customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_addresses_default ON public.customer_addresses(customer_id, is_default) WHERE is_default = TRUE;

-- 4. CUSTOMER CONSENTS (Section 8 & 11.6: Explicit Channel-Purpose Consent)
CREATE TABLE IF NOT EXISTS public.customer_consents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
    channel TEXT NOT NULL CHECK (channel IN ('email', 'sms', 'whatsapp')),
    purpose TEXT NOT NULL CHECK (purpose IN ('marketing', 'order_updates', 'promotions')),
    status TEXT NOT NULL DEFAULT 'opted_in' CHECK (status IN ('opted_in', 'opted_out')),
    source TEXT NOT NULL DEFAULT 'storefront_signup',
    policy_version TEXT DEFAULT 'v1.0',
    captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    withdrawn_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_customer_consents_customer ON public.customer_consents(store_id, customer_id, channel, purpose);

-- 5. AUTH EMAIL CODES (Section 9.1 & 11.2: Single-Use Hashed OTP Codes)
CREATE TABLE IF NOT EXISTS public.auth_email_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 5,
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '10 minutes'),
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_email_codes_lookup ON public.auth_email_codes(store_id, email, expires_at);

-- 6. CHECKOUTS (Section 8, 5.5, 6.3: Abandoned Checkout Tracking & Recovery)
CREATE TABLE IF NOT EXISTS public.checkouts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    cart_id UUID REFERENCES public.carts(id) ON DELETE SET NULL,
    customer_id UUID REFERENCES public.customer_profiles(id) ON DELETE SET NULL,
    email TEXT,
    phone TEXT,
    shipping_address JSONB,
    billing_address JSONB,
    line_items_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
    subtotal_cents BIGINT NOT NULL DEFAULT 0,
    discount_cents BIGINT NOT NULL DEFAULT 0,
    shipping_cents BIGINT NOT NULL DEFAULT 0,
    tax_cents BIGINT NOT NULL DEFAULT 0,
    total_cents BIGINT NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'PKR',
    recovery_token_hash TEXT UNIQUE,
    recovery_url TEXT,
    recovery_email_sent_at TIMESTAMPTZ,
    status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'ABANDONED', 'COMPLETED', 'EXPIRED')),
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    abandoned_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_checkouts_store_status ON public.checkouts(store_id, status);
CREATE INDEX IF NOT EXISTS idx_checkouts_recovery ON public.checkouts(recovery_token_hash);
CREATE INDEX IF NOT EXISTS idx_checkouts_customer ON public.checkouts(customer_id);

-- 7. SAVED ITEMS / WISHLIST (Section 12.1: Customer Wishlist Items)
CREATE TABLE IF NOT EXISTS public.saved_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_customer_saved_item UNIQUE (store_id, customer_id, product_id, variant_id)
);

CREATE INDEX IF NOT EXISTS idx_saved_items_customer ON public.saved_items(store_id, customer_id);

-- 8. EXTEND CUSTOMER PROFILES WITH CRM FIELDS
ALTER TABLE public.customer_profiles
ADD COLUMN IF NOT EXISTS first_name TEXT,
ADD COLUMN IF NOT EXISTS last_name TEXT,
ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INVITED', 'DISABLED')),
ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}'::TEXT[],
ADD COLUMN IF NOT EXISTS notes TEXT,
ADD COLUMN IF NOT EXISTS total_spent NUMERIC(12,2) DEFAULT 0.00,
ADD COLUMN IF NOT EXISTS orders_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS marketing_opt_in BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'storefront';

-- 9. ENABLE ROW LEVEL SECURITY
ALTER TABLE public.customer_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_email_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_items ENABLE ROW LEVEL SECURITY;

-- Service role full access policies
CREATE POLICY "Service role full access on customer_identities" ON public.customer_identities FOR ALL USING (TRUE) WITH CHECK (TRUE);
CREATE POLICY "Service role full access on customer_sessions" ON public.customer_sessions FOR ALL USING (TRUE) WITH CHECK (TRUE);
CREATE POLICY "Service role full access on customer_addresses" ON public.customer_addresses FOR ALL USING (TRUE) WITH CHECK (TRUE);
CREATE POLICY "Service role full access on customer_consents" ON public.customer_consents FOR ALL USING (TRUE) WITH CHECK (TRUE);
CREATE POLICY "Service role full access on auth_email_codes" ON public.auth_email_codes FOR ALL USING (TRUE) WITH CHECK (TRUE);
CREATE POLICY "Service role full access on checkouts" ON public.checkouts FOR ALL USING (TRUE) WITH CHECK (TRUE);
CREATE POLICY "Service role full access on saved_items" ON public.saved_items FOR ALL USING (TRUE) WITH CHECK (TRUE);
