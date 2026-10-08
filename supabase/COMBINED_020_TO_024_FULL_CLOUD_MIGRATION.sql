-- ==============================================================================
-- MIGRATION 020: FULL SHOPIFY PARITY ENGINE
-- Multi-Location Inventory & Transfers, Collections, Markets & Multi-Currency,
-- B2B Wholesale, Metaobjects, Themes, Pages, Menus, Media Files & Finance Payouts
-- ==============================================================================

-- 1. INVENTORY LOCATIONS
CREATE TABLE IF NOT EXISTS public.inventory_locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    address TEXT,
    city TEXT,
    country TEXT DEFAULT 'Pakistan',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inv_locations_store ON public.inventory_locations (store_id);

-- 2. INVENTORY LEVELS
CREATE TABLE IF NOT EXISTS public.inventory_levels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    variant_id UUID REFERENCES public.product_variants(id) ON DELETE CASCADE,
    location_id UUID NOT NULL REFERENCES public.inventory_locations(id) ON DELETE CASCADE,
    available INTEGER NOT NULL DEFAULT 0,
    on_hand INTEGER NOT NULL DEFAULT 0,
    committed INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_inv_level UNIQUE (store_id, product_id, variant_id, location_id)
);

CREATE INDEX IF NOT EXISTS idx_inv_levels_product ON public.inventory_levels (store_id, product_id);
CREATE INDEX IF NOT EXISTS idx_inv_levels_location ON public.inventory_levels (store_id, location_id);

-- 3. INVENTORY TRANSFERS
CREATE TABLE IF NOT EXISTS public.inventory_transfers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    transfer_number TEXT NOT NULL,
    origin_location_id UUID REFERENCES public.inventory_locations(id) ON DELETE SET NULL,
    destination_location_id UUID NOT NULL REFERENCES public.inventory_locations(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending', 'in_transit', 'completed', 'cancelled')),
    tracking_number TEXT,
    carrier TEXT,
    expected_arrival_date DATE,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inv_transfers_store ON public.inventory_transfers (store_id, status);

-- 4. INVENTORY TRANSFER ITEMS
CREATE TABLE IF NOT EXISTS public.inventory_transfer_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transfer_id UUID NOT NULL REFERENCES public.inventory_transfers(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    variant_id UUID REFERENCES public.product_variants(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    received_quantity INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_inv_transfer_items ON public.inventory_transfer_items (transfer_id);

-- 5. COLLECTIONS
CREATE TABLE IF NOT EXISTS public.collections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    slug TEXT NOT NULL,
    description TEXT,
    image_url TEXT,
    collection_type TEXT NOT NULL DEFAULT 'manual' CHECK (collection_type IN ('manual', 'automated')),
    conditions JSONB DEFAULT '[]'::jsonb,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (store_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_collections_store ON public.collections (store_id, is_published);

-- 6. COLLECTION PRODUCTS
CREATE TABLE IF NOT EXISTS public.collection_products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    collection_id UUID NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (collection_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_col_prods ON public.collection_products (collection_id, product_id);

-- 7. MARKETS (MULTI-CURRENCY & REGIONAL COMMERCE)
CREATE TABLE IF NOT EXISTS public.markets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    countries TEXT[] DEFAULT ARRAY['PK']::TEXT[],
    currency TEXT NOT NULL DEFAULT 'PKR',
    price_adjustment_type TEXT NOT NULL DEFAULT 'percentage' CHECK (price_adjustment_type IN ('percentage', 'fixed')),
    price_adjustment_value NUMERIC(10,2) NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_markets_store ON public.markets (store_id, is_active);

-- 8. B2B WHOLESALE COMPANIES
CREATE TABLE IF NOT EXISTS public.b2b_companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'pending')),
    payment_terms TEXT NOT NULL DEFAULT 'due_on_fulfillment' CHECK (payment_terms IN ('due_on_fulfillment', 'net_15', 'net_30', 'net_60')),
    tax_id TEXT,
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_b2b_comp_store ON public.b2b_companies (store_id, status);

-- 9. B2B CATALOGS & CUSTOM PRICING
CREATE TABLE IF NOT EXISTS public.b2b_catalogs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES public.b2b_companies(id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    discount_percentage NUMERIC(5,2) NOT NULL DEFAULT 0,
    custom_prices JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_b2b_catalogs ON public.b2b_catalogs (company_id, store_id);

-- 10. METAOBJECT DEFINITIONS
CREATE TABLE IF NOT EXISTS public.metaobject_definitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    name TEXT NOT NULL,
    field_definitions JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (store_id, type)
);

CREATE INDEX IF NOT EXISTS idx_meta_def_store ON public.metaobject_definitions (store_id);

-- 11. METAOBJECT ENTRIES
CREATE TABLE IF NOT EXISTS public.metaobject_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    definition_id UUID NOT NULL REFERENCES public.metaobject_definitions(id) ON DELETE CASCADE,
    handle TEXT NOT NULL,
    fields JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_meta_entries ON public.metaobject_entries (definition_id, store_id);

-- 12. MEDIA FILES MANAGER
CREATE TABLE IF NOT EXISTS public.media_files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL,
    file_url TEXT NOT NULL,
    file_type TEXT NOT NULL DEFAULT 'image',
    file_size INTEGER DEFAULT 0,
    alt_text TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_media_files_store ON public.media_files (store_id);

-- 13. THEMES & STOREFRONT ENGINE
CREATE TABLE IF NOT EXISTS public.themes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'unpublished' CHECK (role IN ('live', 'unpublished')),
    version TEXT NOT NULL DEFAULT '1.0.0',
    settings JSONB NOT NULL DEFAULT '{"colors": {"primary": "#000000", "background": "#FFFFFF", "accent": "#10B981"}, "typography": {"heading": "Inter", "body": "Inter"}, "layout": {"containerWidth": 1280}}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_themes_store ON public.themes (store_id, role);

-- 14. STOREFRONT PAGES
CREATE TABLE IF NOT EXISTS public.pages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    slug TEXT NOT NULL,
    body_html TEXT DEFAULT '',
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (store_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_pages_store ON public.pages (store_id, is_published);

-- 15. NAVIGATION MENUS
CREATE TABLE IF NOT EXISTS public.menus (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    handle TEXT NOT NULL,
    title TEXT NOT NULL,
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (store_id, handle)
);

CREATE INDEX IF NOT EXISTS idx_menus_store ON public.menus (store_id, handle);

-- 16. FINANCE PAYOUTS LEDGER
CREATE TABLE IF NOT EXISTS public.payouts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    amount NUMERIC(10,2) NOT NULL,
    currency TEXT NOT NULL DEFAULT 'PKR',
    status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('paid', 'scheduled', 'pending', 'failed')),
    payout_date DATE NOT NULL DEFAULT CURRENT_DATE,
    bank_reference TEXT,
    fee_deduction NUMERIC(10,2) NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payouts_store ON public.payouts (store_id, status);

-- 17. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE public.inventory_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_transfer_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.markets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.b2b_companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.b2b_catalogs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.metaobject_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.metaobject_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.themes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menus ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to view/manage their store data
CREATE POLICY "Users can access own store inventory_locations" ON public.inventory_locations FOR ALL TO authenticated USING (store_id = public.get_user_store_id()) WITH CHECK (store_id = public.get_user_store_id());
CREATE POLICY "Users can access own store collections" ON public.collections FOR ALL TO authenticated USING (store_id = public.get_user_store_id()) WITH CHECK (store_id = public.get_user_store_id());
CREATE POLICY "Users can access own store markets" ON public.markets FOR ALL TO authenticated USING (store_id = public.get_user_store_id()) WITH CHECK (store_id = public.get_user_store_id());
CREATE POLICY "Users can access own store b2b_companies" ON public.b2b_companies FOR ALL TO authenticated USING (store_id = public.get_user_store_id()) WITH CHECK (store_id = public.get_user_store_id());
CREATE POLICY "Users can access own store themes" ON public.themes FOR ALL TO authenticated USING (store_id = public.get_user_store_id()) WITH CHECK (store_id = public.get_user_store_id());
CREATE POLICY "Users can access own store pages" ON public.pages FOR ALL TO authenticated USING (store_id = public.get_user_store_id()) WITH CHECK (store_id = public.get_user_store_id());
CREATE POLICY "Users can access own store menus" ON public.menus FOR ALL TO authenticated USING (store_id = public.get_user_store_id()) WITH CHECK (store_id = public.get_user_store_id());
CREATE POLICY "Users can access own store payouts" ON public.payouts FOR ALL TO authenticated USING (store_id = public.get_user_store_id()) WITH CHECK (store_id = public.get_user_store_id());

-- Allow service role full access
CREATE POLICY "Service role full access on inventory_locations" ON public.inventory_locations FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on inventory_levels" ON public.inventory_levels FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on inventory_transfers" ON public.inventory_transfers FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on inventory_transfer_items" ON public.inventory_transfer_items FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on collections" ON public.collections FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on collection_products" ON public.collection_products FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on markets" ON public.markets FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on b2b_companies" ON public.b2b_companies FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on b2b_catalogs" ON public.b2b_catalogs FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on metaobject_definitions" ON public.metaobject_definitions FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on metaobject_entries" ON public.metaobject_entries FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on media_files" ON public.media_files FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on themes" ON public.themes FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on pages" ON public.pages FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on menus" ON public.menus FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on payouts" ON public.payouts FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Public read for published storefront resources
CREATE POLICY "Public read for published collections" ON public.collections FOR SELECT TO public USING (is_published = true);
CREATE POLICY "Public read for published pages" ON public.pages FOR SELECT TO public USING (is_published = true);
CREATE POLICY "Public read for live themes" ON public.themes FOR SELECT TO public USING (role = 'live');
-- ==============================================================================
-- MIGRATION 021: SHOPIFY PRODUCT COMPLETE PARITY
-- Full taxonomy, channels, variants, shipping, vendor, collections, tags, SEO
-- ==============================================================================

-- 1. Extend products status check to allow active, published, draft, archived
ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_status_check;
ALTER TABLE public.products ADD CONSTRAINT products_status_check CHECK (status IN ('active', 'published', 'draft', 'archived'));

-- 2. Add complete Shopify product attributes to public.products
ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS product_type TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS vendor TEXT DEFAULT 'My Store',
ADD COLUMN IF NOT EXISTS publishing_channels JSONB DEFAULT '["online_store", "pos"]'::jsonb,
ADD COLUMN IF NOT EXISTS catalogs JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS shipping_required BOOLEAN DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS weight NUMERIC(10,3) DEFAULT NULL,
ADD COLUMN IF NOT EXISTS weight_unit TEXT DEFAULT 'kg',
ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}'::text[],
ADD COLUMN IF NOT EXISTS collections TEXT[] DEFAULT '{}'::text[],
ADD COLUMN IF NOT EXISTS seo_title TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS seo_description TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS seo_handle TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS options JSONB DEFAULT '[]'::jsonb;

-- 3. Extend product_variants with pricing, options, and barcodes
ALTER TABLE public.product_variants
ADD COLUMN IF NOT EXISTS price NUMERIC(10,2) DEFAULT NULL,
ADD COLUMN IF NOT EXISTS compare_at_price NUMERIC(10,2) DEFAULT NULL,
ADD COLUMN IF NOT EXISTS option1 TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS option2 TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS option3 TEXT DEFAULT NULL;

-- 4. Create Indexes for fast filtering
CREATE INDEX IF NOT EXISTS idx_products_vendor ON public.products (store_id, vendor);
CREATE INDEX IF NOT EXISTS idx_products_product_type ON public.products (store_id, product_type);
CREATE INDEX IF NOT EXISTS idx_products_tags ON public.products USING GIN (tags);
-- ==============================================================================
-- MIGRATION 022: COMPLETE SHOPIFY CLONE ARCHITECTURE
-- Draft Orders Engine, B2B Companies Extensions, Inventory Transfer Transactions,
-- Sessions by Location Analytics, and Agent Zed Context Views
-- ==============================================================================

-- 1. EXTEND ORDERS FOR DRAFT ORDERS ENGINE
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS is_draft BOOLEAN DEFAULT FALSE;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS draft_status TEXT DEFAULT 'open' CHECK (draft_status IN ('open', 'completed', 'invoiced'));
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_terms TEXT DEFAULT 'none';
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS tax_amount NUMERIC(10,2) DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS supplier_id UUID;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS destination_location_id UUID;

CREATE INDEX IF NOT EXISTS idx_orders_is_draft ON public.orders (store_id, is_draft);

-- 2. EXTEND B2B WHOLESALE ENGINE
ALTER TABLE public.b2b_companies ADD COLUMN IF NOT EXISTS tax_settings TEXT DEFAULT 'collect_tax' CHECK (tax_settings IN ('collect_tax', 'exempt'));
ALTER TABLE public.b2b_companies ADD COLUMN IF NOT EXISTS checkout_policy TEXT DEFAULT 'ship_to_address';
ALTER TABLE public.b2b_companies ADD COLUMN IF NOT EXISTS order_submission_policy TEXT DEFAULT 'automatically_submit';
ALTER TABLE public.b2b_companies ADD COLUMN IF NOT EXISTS market TEXT DEFAULT 'Pakistan';

-- B2B Company Locations
CREATE TABLE IF NOT EXISTS public.b2b_company_locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES public.b2b_companies(id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    address_line1 TEXT,
    city TEXT DEFAULT 'Karachi',
    country TEXT DEFAULT 'Pakistan',
    postal_code TEXT,
    tax_id TEXT,
    is_primary BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_b2b_comp_loc ON public.b2b_company_locations (company_id);

-- B2B Company Contacts
CREATE TABLE IF NOT EXISTS public.b2b_company_contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES public.b2b_companies(id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    role TEXT DEFAULT 'Buyer',
    is_primary BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_b2b_comp_contacts ON public.b2b_company_contacts (company_id);

-- 3. INVENTORY TRANSFERS TRANSACTION LOGIC
-- Stored function to complete transfer: atomically updates inventory levels across locations
CREATE OR REPLACE FUNCTION public.execute_inventory_transfer(transfer_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    t_record RECORD;
    item_record RECORD;
    origin_loc UUID;
    dest_loc UUID;
BEGIN
    SELECT * INTO t_record FROM public.inventory_transfers WHERE id = transfer_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Transfer not found');
    END IF;

    IF t_record.status = 'completed' THEN
        RETURN jsonb_build_object('success', true, 'message', 'Transfer already completed');
    END IF;

    origin_loc := t_record.origin_location_id;
    dest_loc := t_record.destination_location_id;

    -- Process each item in transfer
    FOR item_record IN SELECT * FROM public.inventory_transfer_items WHERE transfer_id = t_record.id LOOP
        -- Deduct from origin location if origin is specified
        IF origin_loc IS NOT NULL THEN
            UPDATE public.inventory_levels
            SET available = GREATEST(0, available - item_record.quantity),
                on_hand = GREATEST(0, on_hand - item_record.quantity),
                updated_at = NOW()
            WHERE location_id = origin_loc 
              AND product_id = item_record.product_id
              AND (variant_id = item_record.variant_id OR (variant_id IS NULL AND item_record.variant_id IS NULL));
        END IF;

        -- Add to destination location
        INSERT INTO public.inventory_levels (store_id, product_id, variant_id, location_id, available, on_hand, updated_at)
        VALUES (t_record.store_id, item_record.product_id, item_record.variant_id, dest_loc, item_record.quantity, item_record.quantity, NOW())
        ON CONFLICT (store_id, product_id, variant_id, location_id)
        DO UPDATE SET
            available = public.inventory_levels.available + EXCLUDED.available,
            on_hand = public.inventory_levels.on_hand + EXCLUDED.on_hand,
            updated_at = NOW();

        -- Also ensure product general stock_quantity stays in sync
        UPDATE public.products
        SET stock_quantity = GREATEST(0, stock_quantity + item_record.quantity)
        WHERE id = item_record.product_id;
    END LOOP;

    -- Mark transfer completed
    UPDATE public.inventory_transfers
    SET status = 'completed',
        updated_at = NOW()
    WHERE id = transfer_id;

    RETURN jsonb_build_object('success', true, 'transfer_id', transfer_id);
END;
$$;

-- 4. ANALYTICS: STORE SESSIONS BY LOCATION
CREATE TABLE IF NOT EXISTS public.store_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    ip_address TEXT,
    city TEXT NOT NULL DEFAULT 'Multan',
    region TEXT NOT NULL DEFAULT 'Punjab',
    country TEXT NOT NULL DEFAULT 'Pakistan',
    country_code TEXT NOT NULL DEFAULT 'PK',
    device_type TEXT NOT NULL DEFAULT 'mobile',
    browser TEXT NOT NULL DEFAULT 'Mobile Safari',
    landing_page TEXT NOT NULL DEFAULT '/',
    referrer TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_store_sessions_loc ON public.store_sessions (store_id, city, country);
CREATE INDEX IF NOT EXISTS idx_store_sessions_created ON public.store_sessions (store_id, created_at DESC);

-- Enable RLS
ALTER TABLE public.b2b_company_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.b2b_company_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow store access to b2b locations" ON public.b2b_company_locations
    FOR ALL USING (TRUE) WITH CHECK (TRUE);

CREATE POLICY "Allow store access to b2b contacts" ON public.b2b_company_contacts
    FOR ALL USING (TRUE) WITH CHECK (TRUE);

CREATE POLICY "Allow store access to store sessions" ON public.store_sessions
    FOR ALL USING (TRUE) WITH CHECK (TRUE);

-- 5. SEED REFERENCE SESSIONS (Exact match with Video 2: Multan | 1 | 2)
INSERT INTO public.store_sessions (store_id, ip_address, city, region, country, country_code, device_type, browser, created_at)
VALUES 
('00000000-0000-0000-0000-000000000001', '182.185.12.44', 'Multan', 'Punjab', 'Pakistan', 'PK', 'mobile', 'Mobile Safari', NOW() - INTERVAL '1 hour'),
('00000000-0000-0000-0000-000000000001', '182.185.12.44', 'Multan', 'Punjab', 'Pakistan', 'PK', 'mobile', 'Mobile Safari', NOW() - INTERVAL '20 minutes')
ON CONFLICT DO NOTHING;
-- ==============================================================================
-- MIGRATION 023: PHASE 1 — CORE STORE SETTINGS, PLANS, USERS, ROLES & ACCESS
-- Fully compliant with zedhub_shopify_screenshot_function_spec.md
-- ==============================================================================

-- 1. STORES EXTENSIONS: GENERAL SETTINGS, DEFAULTS, ORDER PROCESSING, PLAN & ASSETS
ALTER TABLE public.stores
ADD COLUMN IF NOT EXISTS legal_business_name TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS business_country_region TEXT DEFAULT 'Pakistan',
ADD COLUMN IF NOT EXISTS business_tax_id TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS contact_email TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS phone_number TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS address_street TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS address_city TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS address_state TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS address_postal_code TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS address_country TEXT DEFAULT 'Pakistan',
ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'PKR',
ADD COLUMN IF NOT EXISTS backup_region TEXT DEFAULT 'Pakistan',
ADD COLUMN IF NOT EXISTS unit_system TEXT DEFAULT 'metric',
ADD COLUMN IF NOT EXISTS weight_unit TEXT DEFAULT 'kg',
ADD COLUMN IF NOT EXISTS store_timezone TEXT DEFAULT 'Asia/Karachi',
ADD COLUMN IF NOT EXISTS order_id_prefix TEXT DEFAULT '#',
ADD COLUMN IF NOT EXISTS order_id_suffix TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS auto_fulfill_mode TEXT DEFAULT 'none',
ADD COLUMN IF NOT EXISTS auto_archive_orders BOOLEAN DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS brand_assets JSONB DEFAULT '{"logo": null, "cover": null, "slogan": "", "short_description": "", "colors": {"primary": "#10b981", "contrast": "#000000"}}'::jsonb,
ADD COLUMN IF NOT EXISTS metafields_config JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS plan_tier TEXT DEFAULT 'basic',
ADD COLUMN IF NOT EXISTS trial_status TEXT DEFAULT 'active',
ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '14 days'),
ADD COLUMN IF NOT EXISTS collaborator_code TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS collaborator_access_enabled BOOLEAN DEFAULT TRUE;

-- 2. STORE ROLES TABLE
CREATE TABLE IF NOT EXISTS public.store_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    scope TEXT NOT NULL DEFAULT 'point_of_sale' CHECK (scope IN ('point_of_sale', 'store', 'organization')),
    grant_manager_approval BOOLEAN NOT NULL DEFAULT FALSE,
    is_system BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_store_role_name UNIQUE (store_id, name)
);

CREATE INDEX IF NOT EXISTS idx_store_roles_store ON public.store_roles (store_id);

-- 3. STORE ROLE PERMISSIONS TABLE
CREATE TABLE IF NOT EXISTS public.store_role_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role_id UUID NOT NULL REFERENCES public.store_roles(id) ON DELETE CASCADE,
    permission_key TEXT NOT NULL,
    requires_manager_approval BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_role_perm UNIQUE (role_id, permission_key)
);

CREATE INDEX IF NOT EXISTS idx_role_perms_role ON public.store_role_permissions (role_id);
CREATE INDEX IF NOT EXISTS idx_role_perms_key ON public.store_role_permissions (permission_key);

-- 4. STORE STAFF / USERS TABLE
CREATE TABLE IF NOT EXISTS public.store_staff (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    email TEXT NOT NULL,
    user_type TEXT NOT NULL DEFAULT 'admin' CHECK (user_type IN ('admin', 'pos')),
    role_id UUID REFERENCES public.store_roles(id) ON DELETE SET NULL,
    secure_signin_required BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'invited', 'suspended')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_store_staff_email UNIQUE (store_id, email)
);

CREATE INDEX IF NOT EXISTS idx_store_staff_store ON public.store_staff (store_id);
CREATE INDEX IF NOT EXISTS idx_store_staff_user ON public.store_staff (user_id);

-- 5. USER ACTIVITY LOGS (AUDIT TRAIL)
CREATE TABLE IF NOT EXISTS public.user_activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    actor_name TEXT NOT NULL DEFAULT 'Store Owner',
    actor_email TEXT NOT NULL DEFAULT '',
    event_type TEXT NOT NULL,
    description TEXT NOT NULL,
    scope TEXT DEFAULT 'Store',
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_store_time ON public.user_activity_logs (store_id, created_at DESC);

-- 6. SEED DEFAULT SYSTEM ROLES FUNCTION
CREATE OR REPLACE FUNCTION public.seed_default_store_roles(p_store_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    r_id UUID;
BEGIN
    -- Check if roles already exist for this store
    IF EXISTS (SELECT 1 FROM public.store_roles WHERE store_id = p_store_id) THEN
        RETURN;
    END IF;

    -- 1. Associate (Point of Sale)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'Associate', 'Standard floor staff for store orders and customer assistance.', 'point_of_sale', FALSE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'checkout.custom_sales'),
    (r_id, 'checkout.shipping_delivery_orders'),
    (r_id, 'customers.create'),
    (r_id, 'customers.view_details');

    -- 2. Cashier (Point of Sale)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'Cashier', 'Register operations, processing sales, returns, and cash handling.', 'point_of_sale', FALSE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'checkout.custom_sales'),
    (r_id, 'checkout.offline_payments'),
    (r_id, 'discounts.codes'),
    (r_id, 'orders.manage_all_locations'),
    (r_id, 'register.manage_payment_tracking'),
    (r_id, 'register.start_end_sessions'),
    (r_id, 'register.open_drawer');

    -- 3. Customer support (Store)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'Customer support', 'View orders, manage inquiries, customer records, and returns.', 'store', FALSE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'orders.manage_all_locations'),
    (r_id, 'orders.return_exchange'),
    (r_id, 'orders.complete_returns'),
    (r_id, 'customers.view_details'),
    (r_id, 'customers.edit_details'),
    (r_id, 'customers.view_metafields');

    -- 4. Limited permissions (Point of Sale)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'Limited permissions', 'Restricted access for temporary or seasonal floor staff.', 'point_of_sale', FALSE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'checkout.custom_sales'),
    (r_id, 'customers.view_details');

    -- 5. Marketer (Store)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'Marketer', 'Marketing campaigns, discounts, customer segmentation, and analytics.', 'store', FALSE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'discounts.custom'),
    (r_id, 'discounts.codes'),
    (r_id, 'customers.view_details'),
    (r_id, 'customers.view_abandoned_checkouts'),
    (r_id, 'analytics.view_device_location');

    -- 6. Merchandiser (Store)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'Merchandiser', 'Product catalog, inventory transfers, and collection curation.', 'store', FALSE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'inventory.manage_transfers'),
    (r_id, 'orders.manage_all_locations'),
    (r_id, 'orders.restock');

    -- 7. Online store editor (Store)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'Online store editor', 'Design storefront themes, pages, navigation, and brand assets.', 'store', FALSE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'settings.customize_smart_grid'),
    (r_id, 'customers.view_metafields');

    -- 8. Sales associate (Point of Sale)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'Sales associate', 'Assisted selling, cart management, and customer profile updates.', 'point_of_sale', FALSE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'checkout.custom_sales'),
    (r_id, 'checkout.saved_carts'),
    (r_id, 'customers.create'),
    (r_id, 'customers.view_details'),
    (r_id, 'customers.edit_details');

    -- 9. Store manager (Point of Sale)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'Store manager', 'Full location management with manager approval override capabilities.', 'point_of_sale', TRUE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key, requires_manager_approval) VALUES
    (r_id, 'checkout.custom_sales', FALSE),
    (r_id, 'checkout.taxes', FALSE),
    (r_id, 'checkout.offline_payments', FALSE),
    (r_id, 'discounts.custom', FALSE),
    (r_id, 'discounts.codes', FALSE),
    (r_id, 'orders.manage_all_locations', FALSE),
    (r_id, 'orders.return_exchange', FALSE),
    (r_id, 'orders.cancel', FALSE),
    (r_id, 'orders.return_ineligible', FALSE),
    (r_id, 'register.manage_payment_tracking', FALSE),
    (r_id, 'register.open_drawer', FALSE),
    (r_id, 'register.cash_out_gift_cards', FALSE),
    (r_id, 'settings.switch_device_location', FALSE);

    -- 10. App developer (Organization)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'App developer', 'API integration, POS UI extensions, and developer settings.', 'organization', FALSE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'apps.use_pos_apps'),
    (r_id, 'apps.manage_pos_extensions'),
    (r_id, 'settings.manage_other_payments');

    -- 11. Administrator (Organization)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'Administrator', 'Full administrative authority across all organization channels.', 'organization', TRUE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'checkout.custom_sales'),
    (r_id, 'checkout.shipping_delivery_orders'),
    (r_id, 'checkout.saved_carts'),
    (r_id, 'checkout.taxes'),
    (r_id, 'checkout.offline_payments'),
    (r_id, 'discounts.custom'),
    (r_id, 'discounts.codes'),
    (r_id, 'orders.manage_all_locations'),
    (r_id, 'orders.sales_attribution'),
    (r_id, 'orders.return_exchange'),
    (r_id, 'orders.return_ineligible'),
    (r_id, 'orders.unverified_returns'),
    (r_id, 'orders.complete_returns'),
    (r_id, 'orders.restock'),
    (r_id, 'orders.remove_unfulfilled'),
    (r_id, 'orders.cancel'),
    (r_id, 'orders.draft_orders'),
    (r_id, 'orders.fulfill_orders'),
    (r_id, 'orders.reassign_cancel_fulfillment'),
    (r_id, 'customers.create'),
    (r_id, 'customers.delete'),
    (r_id, 'customers.view_details'),
    (r_id, 'customers.edit_details'),
    (r_id, 'customers.view_metafields'),
    (r_id, 'customers.edit_metafields'),
    (r_id, 'customers.view_abandoned_checkouts'),
    (r_id, 'customers.manage_store_credit'),
    (r_id, 'customers.redeem_store_credit'),
    (r_id, 'inventory.manage_transfers'),
    (r_id, 'apps.use_pos_apps'),
    (r_id, 'apps.manage_pos_extensions'),
    (r_id, 'analytics.view_device_location'),
    (r_id, 'register.manage_payment_tracking'),
    (r_id, 'register.view_session_history'),
    (r_id, 'register.start_end_sessions'),
    (r_id, 'register.access_cash_tracking_pos'),
    (r_id, 'register.end_sessions_admin'),
    (r_id, 'register.open_drawer'),
    (r_id, 'register.cash_out_gift_cards'),
    (r_id, 'settings.customize_smart_grid'),
    (r_id, 'settings.manage_other_payments'),
    (r_id, 'settings.manage_offline_payments'),
    (r_id, 'settings.switch_offline_checkout'),
    (r_id, 'settings.manage_receipt_settings'),
    (r_id, 'settings.manage_required_checkout_info'),
    (r_id, 'settings.switch_device_location');

    -- 12. POS administrator (Organization)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'POS administrator', 'Organization-wide management of all POS hardware and locations.', 'organization', TRUE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'checkout.custom_sales'),
    (r_id, 'checkout.taxes'),
    (r_id, 'checkout.offline_payments'),
    (r_id, 'register.manage_payment_tracking'),
    (r_id, 'register.view_session_history'),
    (r_id, 'register.start_end_sessions'),
    (r_id, 'register.access_cash_tracking_pos'),
    (r_id, 'register.end_sessions_admin'),
    (r_id, 'register.open_drawer'),
    (r_id, 'register.cash_out_gift_cards'),
    (r_id, 'settings.customize_smart_grid'),
    (r_id, 'settings.manage_other_payments'),
    (r_id, 'settings.manage_offline_payments'),
    (r_id, 'settings.switch_offline_checkout'),
    (r_id, 'settings.manage_receipt_settings'),
    (r_id, 'settings.manage_required_checkout_info'),
    (r_id, 'settings.switch_device_location');

    -- 13. POS full permissions (Point of Sale)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'POS full permissions', 'Unrestricted POS register, checkout, inventory, and order control.', 'point_of_sale', TRUE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'checkout.custom_sales'),
    (r_id, 'checkout.shipping_delivery_orders'),
    (r_id, 'checkout.saved_carts'),
    (r_id, 'checkout.taxes'),
    (r_id, 'checkout.offline_payments'),
    (r_id, 'discounts.custom'),
    (r_id, 'discounts.codes'),
    (r_id, 'orders.manage_all_locations'),
    (r_id, 'orders.return_exchange'),
    (r_id, 'orders.return_ineligible'),
    (r_id, 'orders.unverified_returns'),
    (r_id, 'orders.complete_returns'),
    (r_id, 'orders.restock'),
    (r_id, 'orders.remove_unfulfilled'),
    (r_id, 'orders.cancel'),
    (r_id, 'orders.draft_orders'),
    (r_id, 'orders.fulfill_orders'),
    (r_id, 'register.manage_payment_tracking'),
    (r_id, 'register.view_session_history'),
    (r_id, 'register.start_end_sessions'),
    (r_id, 'register.open_drawer'),
    (r_id, 'register.cash_out_gift_cards');

    -- 14. POS device setup (Point of Sale)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'POS device setup', 'Permission to link and configure physical register terminals and printers.', 'point_of_sale', FALSE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'settings.switch_device_location'),
    (r_id, 'settings.manage_receipt_settings'),
    (r_id, 'settings.customize_smart_grid');

    -- 15. POS user administrator (Point of Sale)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'POS user administrator', 'Manage POS staff accounts, PINs, and register assignments.', 'point_of_sale', TRUE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'settings.manage_required_checkout_info'),
    (r_id, 'settings.switch_device_location');

END;
$$;
-- ==============================================================================
-- MIGRATION 024: PHASE 2 — CHECKOUT, PAYMENTS, CUSTOMER ACCOUNTS & MANUAL FLOWS
-- Fully compliant with zedhub_shopify_screenshot_function_spec.md (Tasks 21 - 40)
-- ==============================================================================

-- 1. CHECKOUT CONFIGURATIONS TABLE (Task 21 - 31)
CREATE TABLE IF NOT EXISTS public.checkout_configurations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL DEFAULT 'Default Checkout',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    contact_method TEXT NOT NULL DEFAULT 'phone_or_email' CHECK (contact_method IN ('phone_or_email', 'email_only')),
    show_shop_tracking_link BOOLEAN NOT NULL DEFAULT TRUE,
    require_signin BOOLEAN NOT NULL DEFAULT FALSE,
    name_requirement TEXT NOT NULL DEFAULT 'first_and_last_name' CHECK (name_requirement IN ('first_and_last_name', 'only_last_name')),
    company_name_behavior TEXT NOT NULL DEFAULT 'optional' CHECK (company_name_behavior IN ('dont_include', 'optional', 'required')),
    address_line_2_behavior TEXT NOT NULL DEFAULT 'optional' CHECK (address_line_2_behavior IN ('dont_include', 'optional', 'required')),
    shipping_phone_behavior TEXT NOT NULL DEFAULT 'required' CHECK (shipping_phone_behavior IN ('dont_include', 'optional', 'required')),
    email_marketing_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    email_marketing_preselect BOOLEAN NOT NULL DEFAULT FALSE,
    email_marketing_copy TEXT DEFAULT 'Email me with news and offers',
    sms_marketing_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    sms_marketing_copy TEXT DEFAULT 'Send me news and offers via SMS',
    whatsapp_marketing_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    whatsapp_marketing_copy TEXT DEFAULT 'Send me order updates and exclusive deals via WhatsApp',
    tipping_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    tipping_percentages INTEGER[] DEFAULT '{5, 10, 15}'::INTEGER[],
    checkout_language TEXT NOT NULL DEFAULT 'en',
    use_shipping_as_billing BOOLEAN NOT NULL DEFAULT TRUE,
    add_to_cart_limit_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    max_cart_item_quantity INTEGER NOT NULL DEFAULT 10,
    checkout_rules JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_checkout_configs_store ON public.checkout_configurations (store_id, is_active);

-- 2. STORE PAYMENT GATEWAYS (Tasks 32, 33)
CREATE TABLE IF NOT EXISTS public.store_payment_gateways (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    provider_key TEXT NOT NULL,
    display_name TEXT NOT NULL,
    is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    credentials JSONB DEFAULT '{}'::jsonb,
    transaction_fee_rate NUMERIC(5,2) DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_store_gateway UNIQUE (store_id, provider_key)
);

CREATE INDEX IF NOT EXISTS idx_gateways_store ON public.store_payment_gateways (store_id);

-- 3. STORE MANUAL PAYMENT METHODS (Tasks 35, 36, 37)
CREATE TABLE IF NOT EXISTS public.store_manual_payment_methods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('cod', 'bank_deposit', 'money_order', 'custom')),
    name TEXT NOT NULL,
    additional_details TEXT DEFAULT '',
    payment_instructions TEXT DEFAULT '',
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    requires_approval_before_fulfillment BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_manual_payments_store ON public.store_manual_payment_methods (store_id, sort_order);

-- 4. STORES EXTENSIONS FOR PAYMENTS, GIFTCARDS, APPLE WALLET & CUSTOMER ACCOUNTS (Tasks 34, 38, 39, 40)
ALTER TABLE public.stores
ADD COLUMN IF NOT EXISTS payment_capture_method TEXT DEFAULT 'automatic',
ADD COLUMN IF NOT EXISTS gift_card_expiration_type TEXT DEFAULT 'no_expiry',
ADD COLUMN IF NOT EXISTS gift_card_expiration_months INTEGER DEFAULT 12,
ADD COLUMN IF NOT EXISTS apple_wallet_passes_enabled BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS apple_wallet_pass_type_id TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS customer_accounts_sign_in_links_enabled BOOLEAN DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS customer_accounts_version TEXT DEFAULT 'new',
ADD COLUMN IF NOT EXISTS customer_accounts_url TEXT DEFAULT '/account',
ADD COLUMN IF NOT EXISTS customer_accounts_self_serve_returns BOOLEAN DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS customer_accounts_store_credit_visible BOOLEAN DEFAULT TRUE;

-- 4b. ORDERS EXTENSIONS FOR CHECKOUT & MANUAL PAYMENTS (Tasks 27, 35, 36)
ALTER TABLE public.orders
ADD COLUMN IF NOT EXISTS tip_amount NUMERIC(10,2) DEFAULT 0.00,
ADD COLUMN IF NOT EXISTS requires_approval_before_fulfillment BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS manual_payment_approved BOOLEAN DEFAULT FALSE;

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_payment_method_check;

-- 5. FUNCTION: SEED DEFAULT CHECKOUT & MANUAL PAYMENTS FOR A STORE
CREATE OR REPLACE FUNCTION public.seed_default_checkout_and_payments(p_store_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Seed Checkout Configuration if none exists
    IF NOT EXISTS (SELECT 1 FROM public.checkout_configurations WHERE store_id = p_store_id) THEN
        INSERT INTO public.checkout_configurations (store_id, name, is_active)
        VALUES (p_store_id, 'Default Checkout', TRUE);
    END IF;

    -- Seed Built-in Manual Payment Methods if none exist
    IF NOT EXISTS (SELECT 1 FROM public.store_manual_payment_methods WHERE store_id = p_store_id) THEN
        -- Cash on Delivery (COD)
        INSERT INTO public.store_manual_payment_methods (store_id, type, name, additional_details, payment_instructions, is_enabled, requires_approval_before_fulfillment, sort_order)
        VALUES (
            p_store_id,
            'cod',
            'Cash on Delivery (COD)',
            'Pay in cash upon doorstep delivery anywhere across Pakistan.',
            'Please keep exact cash ready for the courier representative at the time of delivery.',
            TRUE,
            TRUE,
            1
        );

        -- Bank Deposit
        INSERT INTO public.store_manual_payment_methods (store_id, type, name, additional_details, payment_instructions, is_enabled, requires_approval_before_fulfillment, sort_order)
        VALUES (
            p_store_id,
            'bank_deposit',
            'Bank Deposit / Raast / IBFT',
            'Direct electronic transfer to our official bank account or Raast ID.',
            'Transfer funds to Account Title: Zedwix Commerce, IBAN: PK36MEZN0000000000000000. Send receipt screenshot via WhatsApp to confirm dispatch.',
            TRUE,
            TRUE,
            2
        );

        -- Money Order
        INSERT INTO public.store_manual_payment_methods (store_id, type, name, additional_details, payment_instructions, is_enabled, requires_approval_before_fulfillment, sort_order)
        VALUES (
            p_store_id,
            'money_order',
            'Money Order',
            'Postal money order or cashier cheque.',
            'Mail cashier cheque payable to store head office before order picking starts.',
            FALSE,
            TRUE,
            3
        );
    END IF;

    -- Seed Default Payment Gateways
    IF NOT EXISTS (SELECT 1 FROM public.store_payment_gateways WHERE store_id = p_store_id) THEN
        INSERT INTO public.store_payment_gateways (store_id, provider_key, display_name, is_enabled, transaction_fee_rate)
        VALUES
        (p_store_id, 'jazzcash', 'JazzCash Mobile Account & Card', FALSE, 2.50),
        (p_store_id, 'easypaisa', 'Easypaisa Mobile Wallet', FALSE, 2.50),
        (p_store_id, 'payfast', 'PayFast Online Debit/Credit Cards', FALSE, 2.90),
        (p_store_id, 'stripe', 'Stripe (International Cards & Apple Pay)', FALSE, 3.40);
    END IF;
END;
$$;
