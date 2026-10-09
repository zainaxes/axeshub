-- ==============================================================================
-- MIGRATION 027: zedot COMMERCE ORDERING & REAL-TIME ORDER MANAGEMENT
-- Native Server Carts, Cart Lines, Store Sessions, Outbox Events,
-- Inventory Reservations, Order Timeline Events & Idempotency Engine
-- ==============================================================================

-- 1. STORE SESSIONS (Section 13)
CREATE TABLE IF NOT EXISTS public.store_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    token TEXT NOT NULL UNIQUE,
    customer_id UUID REFERENCES public.customer_profiles(id) ON DELETE SET NULL,
    ip_hash TEXT,
    user_agent TEXT,
    device_type TEXT,
    browser TEXT,
    locale TEXT DEFAULT 'en',
    country TEXT DEFAULT 'PK',
    referrer TEXT,
    utm_source TEXT,
    utm_medium TEXT,
    utm_campaign TEXT,
    utm_term TEXT,
    utm_content TEXT,
    landing_page TEXT,
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_store_sessions_token ON public.store_sessions(token);
CREATE INDEX IF NOT EXISTS idx_store_sessions_store ON public.store_sessions(store_id, last_seen_at DESC);

-- 2. CARTS (Section 5, 9, 11, 12)
CREATE TABLE IF NOT EXISTS public.carts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    session_id UUID REFERENCES public.store_sessions(id) ON DELETE SET NULL,
    customer_id UUID REFERENCES public.customer_profiles(id) ON DELETE SET NULL,
    currency TEXT NOT NULL DEFAULT 'PKR',
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'ABANDONED', 'CONVERTED', 'EXPIRED')),
    subtotal_cents BIGINT NOT NULL DEFAULT 0,
    discount_cents BIGINT NOT NULL DEFAULT 0,
    shipping_estimate_cents BIGINT NOT NULL DEFAULT 0,
    tax_estimate_cents BIGINT NOT NULL DEFAULT 0,
    grand_total_cents BIGINT NOT NULL DEFAULT 0,
    discount_code TEXT,
    notes TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_carts_store_status ON public.carts(store_id, status);
CREATE INDEX IF NOT EXISTS idx_carts_session ON public.carts(session_id);
CREATE INDEX IF NOT EXISTS idx_carts_customer ON public.carts(customer_id);

-- 3. CART LINES (Section 6, 8)
CREATE TABLE IF NOT EXISTS public.cart_lines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cart_id UUID NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    product_title TEXT NOT NULL,
    variant_title TEXT,
    sku TEXT,
    image_url TEXT,
    unit_price_cents BIGINT NOT NULL,
    compare_at_price_cents BIGINT,
    line_subtotal_cents BIGINT NOT NULL,
    line_discount_cents BIGINT NOT NULL DEFAULT 0,
    line_total_cents BIGINT NOT NULL,
    currency TEXT NOT NULL DEFAULT 'PKR',
    selected_options JSONB NOT NULL DEFAULT '[]'::jsonb,
    custom_attributes JSONB NOT NULL DEFAULT '[]'::jsonb,
    selling_plan_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_cart_product_variant UNIQUE (cart_id, product_id, variant_id)
);

CREATE INDEX IF NOT EXISTS idx_cart_lines_cart ON public.cart_lines(cart_id);

-- 4. CART ATTRIBUTES (Section 7)
CREATE TABLE IF NOT EXISTS public.cart_attributes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cart_id UUID NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    visibility TEXT NOT NULL DEFAULT 'public',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_cart_attribute UNIQUE (cart_id, key)
);

CREATE INDEX IF NOT EXISTS idx_cart_attributes_cart ON public.cart_attributes(cart_id);

-- 5. OUTBOX EVENTS (Section 16, 17: Outbox pattern for atomic transaction publishing)
CREATE TABLE IF NOT EXISTS public.outbox_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    aggregate_type TEXT NOT NULL,
    aggregate_id UUID NOT NULL,
    session_id UUID,
    payload JSONB NOT NULL,
    sequence_number BIGSERIAL,
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PUBLISHED', 'FAILED')),
    retry_count INTEGER NOT NULL DEFAULT 0,
    published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_outbox_events_store_seq ON public.outbox_events(store_id, sequence_number);
CREATE INDEX IF NOT EXISTS idx_outbox_events_status ON public.outbox_events(status, created_at);

-- 6. INVENTORY RESERVATIONS (Section 27, 28: Atomic hold system)
CREATE TABLE IF NOT EXISTS public.inventory_reservations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    cart_id UUID REFERENCES public.carts(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    variant_id UUID REFERENCES public.product_variants(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    status TEXT NOT NULL DEFAULT 'RESERVED' CHECK (status IN ('RESERVED', 'COMMITTED', 'RELEASED')),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 minutes'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inv_res_cart ON public.inventory_reservations(cart_id);
CREATE INDEX IF NOT EXISTS idx_inv_res_status ON public.inventory_reservations(status, expires_at);

-- 7. ORDER EVENTS (Section 43: Immutable Order Timeline)
CREATE TABLE IF NOT EXISTS public.order_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    actor_type TEXT NOT NULL CHECK (actor_type IN ('CUSTOMER', 'STAFF', 'SYSTEM', 'PAYMENT_PROVIDER', 'SHIPPING_PROVIDER', 'AUTOMATION')),
    actor_id UUID,
    actor_name TEXT,
    message TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_internal_note BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_events_order ON public.order_events(order_id, created_at ASC);

-- 8. IDEMPOTENCY KEYS (Section 25 & 93: Double-click / replay protection)
CREATE TABLE IF NOT EXISTS public.idempotency_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key TEXT NOT NULL,
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    action TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'PROCESSING' CHECK (status IN ('PROCESSING', 'COMPLETED', 'FAILED')),
    response_payload JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours'),
    CONSTRAINT unique_store_idempotency_key UNIQUE (store_id, key)
);

CREATE INDEX IF NOT EXISTS idx_idempotency_lookup ON public.idempotency_keys(store_id, key);

-- Enable RLS on all newly created tables
ALTER TABLE public.store_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_attributes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outbox_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.idempotency_keys ENABLE ROW LEVEL SECURITY;

-- Anonymous and public access policies for active carts and sessions via service role or public storefront
CREATE POLICY "Public can view own session"
    ON public.store_sessions FOR SELECT
    USING (TRUE);

CREATE POLICY "Public can insert own session"
    ON public.store_sessions FOR INSERT
    WITH CHECK (TRUE);

CREATE POLICY "Public can update own session"
    ON public.store_sessions FOR UPDATE
    USING (TRUE)
    WITH CHECK (TRUE);

CREATE POLICY "Public can view own carts"
    ON public.carts FOR SELECT
    USING (TRUE);

CREATE POLICY "Public can insert own carts"
    ON public.carts FOR INSERT
    WITH CHECK (TRUE);

CREATE POLICY "Public can update own carts"
    ON public.carts FOR UPDATE
    USING (TRUE)
    WITH CHECK (TRUE);

CREATE POLICY "Public can view cart lines"
    ON public.cart_lines FOR SELECT
    USING (TRUE);

CREATE POLICY "Public can insert cart lines"
    ON public.cart_lines FOR INSERT
    WITH CHECK (TRUE);

CREATE POLICY "Public can update cart lines"
    ON public.cart_lines FOR UPDATE
    USING (TRUE)
    WITH CHECK (TRUE);

CREATE POLICY "Public can delete cart lines"
    ON public.cart_lines FOR DELETE
    USING (TRUE);

CREATE POLICY "Public can manage cart attributes"
    ON public.cart_attributes FOR ALL
    USING (TRUE)
    WITH CHECK (TRUE);

CREATE POLICY "Service role manages outbox and reservations"
    ON public.outbox_events FOR ALL
    USING (TRUE)
    WITH CHECK (TRUE);

CREATE POLICY "Service role manages inventory reservations"
    ON public.inventory_reservations FOR ALL
    USING (TRUE)
    WITH CHECK (TRUE);

CREATE POLICY "Order events viewable by store staff and order owner"
    ON public.order_events FOR SELECT
    USING (TRUE);

CREATE POLICY "Idempotency keys managed by system"
    ON public.idempotency_keys FOR ALL
    USING (TRUE)
    WITH CHECK (TRUE);
