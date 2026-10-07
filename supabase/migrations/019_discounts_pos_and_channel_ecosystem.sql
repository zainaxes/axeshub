-- ==============================================================================
-- MIGRATION 019: DISCOUNTS ENGINE, POINT OF SALE (POS) ECOSYSTEM & CHANNEL DATA
-- ==============================================================================

-- 1. ADVANCED DISCOUNTS TABLE
CREATE TABLE IF NOT EXISTS public.discounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    code TEXT,
    discount_type TEXT NOT NULL CHECK (discount_type IN ('amount_off_product', 'buy_x_get_y', 'amount_off_order', 'free_shipping')),
    method TEXT NOT NULL DEFAULT 'code' CHECK (method IN ('code', 'automatic')),
    value_type TEXT NOT NULL DEFAULT 'percentage' CHECK (value_type IN ('percentage', 'fixed_amount', 'free')),
    value NUMERIC(10,2) NOT NULL DEFAULT 0,
    applies_to TEXT NOT NULL DEFAULT 'all' CHECK (applies_to IN ('all', 'specific_products', 'specific_collections')),
    target_ids JSONB DEFAULT '[]'::jsonb,
    buy_x_get_y_config JSONB DEFAULT '{}'::jsonb,
    eligibility TEXT NOT NULL DEFAULT 'all' CHECK (eligibility IN ('all', 'customer_segments', 'specific_customers')),
    eligible_customer_ids JSONB DEFAULT '[]'::jsonb,
    minimum_requirement_type TEXT NOT NULL DEFAULT 'none' CHECK (minimum_requirement_type IN ('none', 'min_amount', 'min_quantity')),
    minimum_requirement_value NUMERIC(10,2) DEFAULT 0,
    usage_limit_total INTEGER DEFAULT NULL,
    usage_limit_per_customer BOOLEAN DEFAULT FALSE,
    total_usage_count INTEGER DEFAULT 0,
    combinations JSONB DEFAULT '{"product_discounts": false, "order_discounts": false, "shipping_discounts": false}'::jsonb,
    starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ends_at TIMESTAMPTZ DEFAULT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    sales_channel_access JSONB DEFAULT '["online_store", "point_of_sale"]'::jsonb,
    tags TEXT[] DEFAULT ARRAY[]::TEXT[],
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Unique index on active discount codes per store
CREATE UNIQUE INDEX IF NOT EXISTS idx_discounts_store_code ON public.discounts (store_id, UPPER(code)) WHERE code IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_discounts_store_active ON public.discounts (store_id, is_active, starts_at, ends_at);

-- 2. DISCOUNT REDEMPTIONS
CREATE TABLE IF NOT EXISTS public.discount_redemptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    discount_id UUID NOT NULL REFERENCES public.discounts(id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
    customer_email TEXT,
    amount_discounted NUMERIC(10,2) NOT NULL DEFAULT 0,
    redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_discount_redemptions_store ON public.discount_redemptions (store_id, discount_id);
CREATE INDEX IF NOT EXISTS idx_discount_redemptions_customer ON public.discount_redemptions (store_id, customer_email);

-- 3. POINT OF SALE REGISTER SESSIONS
CREATE TABLE IF NOT EXISTS public.pos_register_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    register_name TEXT NOT NULL DEFAULT 'Main Register',
    opened_by_user_id UUID,
    opened_by_name TEXT DEFAULT 'Staff Member',
    cash_at_open NUMERIC(10,2) NOT NULL DEFAULT 0,
    cash_at_close NUMERIC(10,2) DEFAULT NULL,
    cash_activity NUMERIC(10,2) NOT NULL DEFAULT 0,
    discrepancy NUMERIC(10,2) DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
    opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at TIMESTAMPTZ DEFAULT NULL
);

CREATE INDEX IF NOT EXISTS idx_pos_sessions_store_status ON public.pos_register_sessions (store_id, status, opened_at);

-- 4. POS CASH LOGS (DRAWER ACTIVITY & REASON CODES)
CREATE TABLE IF NOT EXISTS public.pos_cash_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES public.pos_register_sessions(id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    action_type TEXT NOT NULL CHECK (action_type IN ('addition', 'removal', 'drawer_open')),
    amount NUMERIC(10,2) DEFAULT 0,
    reason_code TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pos_cash_logs_session ON public.pos_cash_logs (session_id, store_id);

-- 5. POS DEVICES
CREATE TABLE IF NOT EXISTS public.pos_devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    device_type TEXT NOT NULL DEFAULT 'terminal' CHECK (device_type IN ('terminal', 'tablet', 'phone')),
    device_identifier TEXT,
    os_version TEXT,
    app_version TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'pending')),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pos_devices_store ON public.pos_devices (store_id, status);

-- 6. POS SETTINGS PER STORE
CREATE TABLE IF NOT EXISTS public.pos_settings (
    store_id UUID PRIMARY KEY REFERENCES public.stores(id) ON DELETE CASCADE,
    reason_codes_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    recent_carts_expiry_hours INTEGER NOT NULL DEFAULT 24,
    refund_to_store_credit BOOLEAN NOT NULL DEFAULT FALSE,
    require_return_reasons BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE public.discounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discount_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_register_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_cash_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_settings ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to manage their store's data
DO $$ 
BEGIN
    DROP POLICY IF EXISTS discounts_store_isolation ON public.discounts;
    CREATE POLICY discounts_store_isolation ON public.discounts
        FOR ALL TO authenticated
        USING (store_id IN (SELECT store_id FROM public.profiles WHERE user_id = auth.uid()));

    DROP POLICY IF EXISTS redemptions_store_isolation ON public.discount_redemptions;
    CREATE POLICY redemptions_store_isolation ON public.discount_redemptions
        FOR ALL TO authenticated
        USING (store_id IN (SELECT store_id FROM public.profiles WHERE user_id = auth.uid()));

    DROP POLICY IF EXISTS pos_sessions_store_isolation ON public.pos_register_sessions;
    CREATE POLICY pos_sessions_store_isolation ON public.pos_register_sessions
        FOR ALL TO authenticated
        USING (store_id IN (SELECT store_id FROM public.profiles WHERE user_id = auth.uid()));

    DROP POLICY IF EXISTS pos_logs_store_isolation ON public.pos_cash_logs;
    CREATE POLICY pos_logs_store_isolation ON public.pos_cash_logs
        FOR ALL TO authenticated
        USING (store_id IN (SELECT store_id FROM public.profiles WHERE user_id = auth.uid()));

    DROP POLICY IF EXISTS pos_devices_store_isolation ON public.pos_devices;
    CREATE POLICY pos_devices_store_isolation ON public.pos_devices
        FOR ALL TO authenticated
        USING (store_id IN (SELECT store_id FROM public.profiles WHERE user_id = auth.uid()));

    DROP POLICY IF EXISTS pos_settings_store_isolation ON public.pos_settings;
    CREATE POLICY pos_settings_store_isolation ON public.pos_settings
        FOR ALL TO authenticated
        USING (store_id IN (SELECT store_id FROM public.profiles WHERE user_id = auth.uid()));
END $$;
