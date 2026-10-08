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
-- ==============================================================================
-- MIGRATION 025: PHASE 3 — NOTIFICATIONS, EVENT TEMPLATES, WEBHOOKS & ROUTING
-- Fully compliant with zedhub_shopify_screenshot_function_spec.md (Tasks 41 - 60)
-- ==============================================================================

-- 1. STORE NOTIFICATION SETTINGS (Tasks 43, 44, 55, 57)
CREATE TABLE IF NOT EXISTS public.store_notification_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    sender_email TEXT NOT NULL DEFAULT 'notifications@zedhub.com',
    sender_name TEXT,
    fallback_sending_identity TEXT NOT NULL DEFAULT 'store-mailer@notifications.zedhub.com',
    custom_domain_verified BOOLEAN NOT NULL DEFAULT FALSE,
    custom_domain TEXT,
    double_opt_in_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    staff_order_summary_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    staff_order_summary_schedule TEXT NOT NULL DEFAULT 'mon_0900', -- Mon 9:00 AM GMT+5
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_store_notification_settings UNIQUE (store_id)
);

CREATE INDEX IF NOT EXISTS idx_notif_settings_store ON public.store_notification_settings (store_id);

-- 1b. CUSTOMER PROFILES STORE CREDIT EXTENSION (Task 42)
ALTER TABLE public.customer_profiles
ADD COLUMN IF NOT EXISTS store_credit_balance NUMERIC(10,2) DEFAULT 0.00;

-- 2. STORE NOTIFICATION TEMPLATES (Tasks 45 - 56, 59)
CREATE TABLE IF NOT EXISTS public.store_notification_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    event_key TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN (
        'order_processing',
        'local_pickup',
        'local_delivery',
        'gift_cards',
        'store_credit',
        'order_exceptions',
        'payments',
        'point_of_sale',
        'shipping_updated',
        'returns_cancellations',
        'accounts_outreach',
        'double_opt_in',
        'shop_remarketing',
        'fulfillment'
    )),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    email_subject TEXT NOT NULL,
    email_body_template TEXT NOT NULL,
    sms_body_template TEXT,
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    is_customized BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_store_event_template UNIQUE (store_id, event_key)
);

CREATE INDEX IF NOT EXISTS idx_notif_templates_store ON public.store_notification_templates (store_id, category);

-- 3. STORE STAFF NOTIFICATION RECIPIENTS (Tasks 57, 58)
CREATE TABLE IF NOT EXISTS public.store_staff_notification_recipients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL CHECK (event_type IN (
        'new_order',
        'new_change_request',
        'sales_attribution_edited',
        'order_dispute_updates',
        'new_draft_order',
        'order_summary'
    )),
    recipient_type TEXT NOT NULL CHECK (recipient_type IN ('email', 'sms', 'push_device')),
    recipient_target TEXT NOT NULL, -- Email address, phone number, or device UUID
    recipient_name TEXT,
    order_scope TEXT NOT NULL DEFAULT 'all_orders' CHECK (order_scope IN ('all_orders', 'pos_only', 'online_only')),
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_staff_recipients_store ON public.store_staff_notification_recipients (store_id, event_type);

-- 4. STORE WEBHOOKS (Task 60)
CREATE TABLE IF NOT EXISTS public.store_webhooks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    topic TEXT NOT NULL, -- e.g. orders/create, orders/fulfilled, customers/create, returns/create
    address TEXT NOT NULL,
    format TEXT NOT NULL DEFAULT 'json' CHECK (format IN ('json', 'xml')),
    api_version TEXT NOT NULL DEFAULT '2026-10',
    secret_key TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_webhooks_store ON public.store_webhooks (store_id, is_active);

-- 5. STORE WEBHOOK DELIVERIES LOG (Task 60)
CREATE TABLE IF NOT EXISTS public.store_webhook_deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    webhook_id UUID NOT NULL REFERENCES public.store_webhooks(id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    status_code INTEGER,
    success BOOLEAN NOT NULL,
    latency_ms INTEGER DEFAULT 0,
    request_headers JSONB DEFAULT '{}'::jsonb,
    request_payload JSONB DEFAULT '{}'::jsonb,
    response_body TEXT,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_webhook_deliveries ON public.store_webhook_deliveries (webhook_id, created_at DESC);

-- 6. SEED FUNCTION: COMPLETE NOTIFICATION EVENT CATALOG (Tasks 45 - 59)
CREATE OR REPLACE FUNCTION public.seed_default_notifications_and_templates(p_store_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- 1. Seed store_notification_settings if not present
    INSERT INTO public.store_notification_settings (store_id, sender_email, fallback_sending_identity)
    VALUES (p_store_id, 'notifications@zedhub.com', 'store-mailer@notifications.zedhub.com')
    ON CONFLICT (store_id) DO NOTHING;

    -- 2. Seed Default Staff Recipients if none exist
    IF NOT EXISTS (SELECT 1 FROM public.store_staff_notification_recipients WHERE store_id = p_store_id) THEN
        INSERT INTO public.store_staff_notification_recipients (store_id, event_type, recipient_type, recipient_target, recipient_name, order_scope, is_enabled)
        VALUES
        (p_store_id, 'new_order', 'email', 'owner@zedhub.com', 'Store Manager', 'all_orders', TRUE),
        (p_store_id, 'new_order', 'sms', '+923001234567', 'SMS Dispatcher', 'all_orders', TRUE),
        (p_store_id, 'order_summary', 'email', 'owner@zedhub.com', 'Store Manager', 'all_orders', TRUE);
    END IF;

    -- 3. Seed Default Notification Event Templates (50+ Exact Spec Events)
    -- H1. Order processing
    INSERT INTO public.store_notification_templates (store_id, event_key, category, title, description, email_subject, email_body_template, sms_body_template)
    VALUES
    (p_store_id, 'orders.confirmation', 'order_processing', 'Order confirmation', 'Sent when a customer places an order.',
     'Order {{order_code}} confirmed - {{store_name}}',
     'Hi {{customer_name}}, thank you for your order! Your order {{order_code}} has been confirmed and is being prepped for dispatch.',
     '{{store_name}}: Order {{order_code}} confirmed for Rs. {{total_price}}. Track at {{tracking_url}}'),

    (p_store_id, 'orders.draft_invoice', 'order_processing', 'Draft order invoice', 'Sent when an invoice is created on the draft order page.',
     'Invoice for order {{order_code}} - {{store_name}}',
     'Hi {{customer_name}}, here is your invoice for order {{order_code}}. Please review the total and complete payment at {{checkout_url}}.',
     '{{store_name}}: Invoice for order {{order_code}} ready: {{checkout_url}}'),

    (p_store_id, 'orders.fulfilled', 'order_processing', 'Shipping confirmation', 'Sent when an order is marked fulfilled.',
     'Your order {{order_code}} is on its way!',
     'Great news! Your order {{order_code}} has been dispatched via {{courier_name}}. Tracking number: {{tracking_number}}.',
     '{{store_name}}: Order {{order_code}} shipped via {{courier_name}}. Tracking: {{tracking_number}}'),

    -- H2. Local pickup
    (p_store_id, 'pickup.ready', 'local_pickup', 'Ready for local pickup', 'Sent when an order is ready to be picked up.',
     'Order {{order_code}} is ready for pickup!',
     'Hi {{customer_name}}, your order is packaged and waiting at {{store_address}}. Please bring your order confirmation number when you visit.',
     '{{store_name}}: Order {{order_code}} is ready for pickup at our store.'),

    (p_store_id, 'pickup.picked_up', 'local_pickup', 'Picked up by customer', 'Sent to confirm pickup.',
     'Order {{order_code}} picked up successfully',
     'Thank you for stopping by! Your order {{order_code}} has been marked as collected.',
     '{{store_name}}: Order {{order_code}} collected. Thank you for shopping with us!'),

    -- H3. Local delivery
    (p_store_id, 'delivery.out', 'local_delivery', 'Order out for local delivery', 'Sent when an order is dispatched for local delivery.',
     'Your order {{order_code}} is out for local delivery',
     'Our rider is heading your way with order {{order_code}}. Please be available at {{shipping_address}}.',
     '{{store_name}}: Rider dispatched with order {{order_code}}. Arriving shortly!'),

    (p_store_id, 'delivery.delivered', 'local_delivery', 'Order locally delivered', 'Sent to confirm delivery.',
     'Your order {{order_code}} has been delivered',
     'Your order has been handed over. We hope you love your purchase!',
     '{{store_name}}: Order {{order_code}} delivered safely. Enjoy!'),

    (p_store_id, 'delivery.missed', 'local_delivery', 'Order missed local delivery', 'Sent when a customer misses a local delivery.',
     'We missed you! Delivery attempt for order {{order_code}}',
     'Our delivery courier tried to reach you for order {{order_code}} but was unable to complete drop-off. Please contact us to reschedule.',
     '{{store_name}}: We attempted delivery for order {{order_code}} but missed you. Please call us to reschedule.'),

    -- H4. Gift cards
    (p_store_id, 'gift_cards.new', 'gift_cards', 'New gift card', 'Sent when a gift card is fulfilled/sent.',
     'You received a gift card from {{store_name}}!',
     'Here is your digital gift card worth Rs. {{gift_card_amount}}. Use code {{gift_card_code}} at checkout.',
     '{{store_name}}: You received a Rs. {{gift_card_amount}} Gift Card! Code: {{gift_card_code}}'),

    (p_store_id, 'gift_cards.receipt', 'gift_cards', 'Gift card receipt', 'Sent when a recipient is added to a gift card.',
     'Gift card delivered to {{recipient_name}}',
     'Your gift card has been sent to {{recipient_email}} with your personalized greeting.',
     '{{store_name}}: Your gift card was successfully sent to {{recipient_name}}.'),

    -- H5. Store credit
    (p_store_id, 'store_credit.issued', 'store_credit', 'Store credit issued', 'Sent when store credit is credited to a customer account.',
     'Store credit credited to your account - {{store_name}}',
     'Hi {{customer_name}}, Rs. {{credit_amount}} in store credit has been added to your account. Your new balance is Rs. {{balance_amount}}.',
     '{{store_name}}: Rs. {{credit_amount}} credited to your account. New balance: Rs. {{balance_amount}}.'),

    -- H6. Order exceptions
    (p_store_id, 'orders.invoice', 'order_exceptions', 'Order invoice', 'Sent when an order has an outstanding balance.',
     'Outstanding balance for order {{order_code}}',
     'There is an unpaid balance of Rs. {{balance_amount}} on order {{order_code}}. Please pay online at {{checkout_url}}.',
     '{{store_name}}: Balance due on order {{order_code}}: Rs. {{balance_amount}}. Pay here: {{checkout_url}}'),

    (p_store_id, 'orders.edited', 'order_exceptions', 'Order edited', 'Sent when an order is edited.',
     'Order {{order_code}} has been updated',
     'Items or totals on your order {{order_code}} were modified by store staff. Review your updated summary at {{tracking_url}}.',
     '{{store_name}}: Order {{order_code}} details were updated. View: {{tracking_url}}'),

    (p_store_id, 'orders.canceled', 'order_exceptions', 'Order canceled', 'Sent if a customer cancels an order.',
     'Order {{order_code}} has been canceled',
     'Your order {{order_code}} was canceled. If you were already charged, your refund will process automatically.',
     '{{store_name}}: Order {{order_code}} has been canceled.'),

    (p_store_id, 'orders.payment_receipt', 'order_exceptions', 'Order payment receipt', 'Sent after charging a customer saved payment method.',
     'Payment receipt for order {{order_code}}',
     'We charged Rs. {{charged_amount}} to your payment method for order {{order_code}}.',
     '{{store_name}}: Payment receipt: Rs. {{charged_amount}} received for order {{order_code}}.'),

    (p_store_id, 'orders.refund', 'order_exceptions', 'Order refund', 'Sent when an order is refunded.',
     'Refund processed for order {{order_code}}',
     'A refund of Rs. {{refund_amount}} has been issued for order {{order_code}} to your original payment method.',
     '{{store_name}}: Refund of Rs. {{refund_amount}} processed for order {{order_code}}.'),

    (p_store_id, 'orders.expired_link', 'order_exceptions', 'Order link', 'Sent when a customer requests a new link from an expired status page.',
     'New link to your order {{order_code}}',
     'Click here to access your order details: {{order_status_url}}.',
     '{{store_name}}: Your order link: {{order_status_url}}'),

    -- H7. Payments
    (p_store_id, 'payments.error', 'payments', 'Payment error', 'Sent when a checkout payment cannot be processed.',
     'Payment failed for your order',
     'We could not process payment for your order {{order_code}}. Please try again or choose an alternative payment option at {{checkout_url}}.',
     '{{store_name}}: Payment failed for order {{order_code}}. Retry: {{checkout_url}}'),

    (p_store_id, 'payments.pending_error', 'payments', 'Pending payment error', 'Sent when a pending payment cannot be processed.',
     'Pending payment could not be settled',
     'The pending transaction for order {{order_code}} was declined by your bank.',
     '{{store_name}}: Pending payment for order {{order_code}} failed. Please update payment method.'),

    (p_store_id, 'payments.pending_success', 'payments', 'Pending payment success', 'Sent after a pending payment succeeds.',
     'Payment received for order {{order_code}}',
     'Your pending payment for order {{order_code}} has cleared successfully! Your order is now moving to fulfillment.',
     '{{store_name}}: Payment cleared for order {{order_code}}. Packing now!'),

    (p_store_id, 'payments.reminder', 'payments', 'Payment reminder', 'Sent on/after due date for an unpaid order.',
     'Payment reminder: order {{order_code}} is due',
     'This is a friendly reminder that payment for order {{order_code}} (Rs. {{total_price}}) is due.',
     '{{store_name}}: Reminder: Order {{order_code}} payment is due. Pay now: {{checkout_url}}'),

    -- H8. Point of Sale (POS)
    (p_store_id, 'pos.abandoned_checkout', 'point_of_sale', 'POS abandoned checkout', 'Sent when a POS draft order is created so customer can complete online.',
     'Complete your purchase from {{store_name}}',
     'Your items from our retail register are waiting for you online: {{checkout_url}}.',
     '{{store_name}}: Complete your store cart online: {{checkout_url}}'),

    (p_store_id, 'pos.email_cart', 'point_of_sale', 'POS email to customer', 'Sent when a POS cart is emailed so it can be completed online.',
     'Your cart from {{store_name}} is ready',
     'Review your in-store items and complete purchase online: {{checkout_url}}.',
     '{{store_name}}: Your in-store cart is ready: {{checkout_url}}'),

    (p_store_id, 'pos.receipt', 'point_of_sale', 'POS and mobile receipt', 'Sent for an in-person order when receipt requested.',
     'Your receipt from {{store_name}} (Order {{order_code}})',
     'Thank you for your in-store purchase! Order: {{order_code}}, Total: Rs. {{total_price}}.',
     '{{store_name}}: In-store receipt for {{order_code}}: Rs. {{total_price}}. Thank you!'),

    (p_store_id, 'pos.exchange_receipt', 'point_of_sale', 'POS exchange receipt', 'Sent for a POS exchange when receipt requested.',
     'Exchange receipt: order {{order_code}}',
     'Your retail exchange has been completed at {{store_name}}.',
     '{{store_name}}: Exchange processed for order {{order_code}}.'),

    (p_store_id, 'pos.return_receipt', 'point_of_sale', 'Return receipt', 'Sent after customer completes a return and requests receipt.',
     'Return receipt for order {{order_code}}',
     'Your in-store return was completed. Amount refunded: Rs. {{refund_amount}}.',
     '{{store_name}}: Return processed. Rs. {{refund_amount}} refunded.'),

    -- H9. Shipping updated
    (p_store_id, 'shipping.update', 'shipping_updated', 'Shipping update', 'Sent when a tracking number is added or updated.',
     'Shipping update for order {{order_code}}',
     'Tracking information for order {{order_code}} has been updated: {{tracking_number}} ({{courier_name}}).',
     '{{store_name}}: Order {{order_code}} tracking updated: {{tracking_number}}'),

    (p_store_id, 'shipping.out_for_delivery', 'shipping_updated', 'Out for delivery', 'Sent when a tracked order is out for delivery.',
     'Order {{order_code}} is out for delivery today',
     'Your package is on the delivery vehicle and scheduled for delivery today.',
     '{{store_name}}: Order {{order_code}} is out for delivery today!'),

    (p_store_id, 'shipping.delivered', 'shipping_updated', 'Delivered', 'Sent when a tracked order is delivered.',
     'Order {{order_code}} has been delivered',
     'Courier confirms order {{order_code}} was delivered. Thank you!',
     '{{store_name}}: Order {{order_code}} delivered. Thank you!'),

    -- H10. Returns and cancellations
    (p_store_id, 'returns.created', 'returns_cancellations', 'Return created', 'Sent when a return is created with label/tracking.',
     'Return approved for order {{order_code}}',
     'A return has been initiated for order {{order_code}}. Return instructions and label: {{return_label_url}}.',
     '{{store_name}}: Return created for order {{order_code}}. Instructions: {{return_label_url}}'),

    (p_store_id, 'returns.order_level_label', 'returns_cancellations', 'Order-level return label created', 'Sent when return label created from order page (US/regional).',
     'Return label ready for order {{order_code}}',
     'Print your pre-paid shipping return label here: {{return_label_url}}.',
     '{{store_name}}: Return label ready: {{return_label_url}}'),

    (p_store_id, 'returns.request_approved', 'returns_cancellations', 'Return request approved', 'Sent when a return request is approved.',
     'Your return request for order {{order_code}} was approved',
     'We approved your return request. Please ship the items back to {{return_address}}.',
     '{{store_name}}: Return request approved for order {{order_code}}.'),

    (p_store_id, 'returns.request_declined', 'returns_cancellations', 'Return request declined', 'Sent when a return request is declined.',
     'Update on your return request for order {{order_code}}',
     'Unfortunately your return request for order {{order_code}} could not be approved due to our return policy.',
     '{{store_name}}: Return request declined for order {{order_code}}. Details emailed.'),

    (p_store_id, 'returns.request_received', 'returns_cancellations', 'Request received', 'Confirms return/cancellation request was received.',
     'We received your request for order {{order_code}}',
     'Your return or cancellation request has been received by our support team and is under review.',
     '{{store_name}}: Return request received for order {{order_code}}. Reviewing now.'),

    (p_store_id, 'cancellations.declined', 'returns_cancellations', 'Cancellation request declined', 'Sent when a customer cancellation request is declined.',
     'Cancellation request declined for order {{order_code}}',
     'Your order {{order_code}} is already in final dispatch and could not be canceled.',
     '{{store_name}}: Order {{order_code}} could not be canceled because dispatch started.'),

    -- H11. Accounts and outreach
    (p_store_id, 'accounts.invite', 'accounts_outreach', 'Customer account invite', 'Sent when customer is invited to create an account.',
     'Activate your account at {{store_name}}',
     'Hi {{customer_name}}, you are invited to create your customer account. Click here to set your password: {{activation_url}}.',
     '{{store_name}}: Activate your account: {{activation_url}}'),

    (p_store_id, 'accounts.welcome', 'accounts_outreach', 'Customer account welcome', 'Sent when account activation completes.',
     'Welcome to {{store_name}}!',
     'Your customer account is now active. Log in anytime at {{login_url}} to view order history and saved addresses.',
     '{{store_name}}: Welcome! Your account is active. Log in at {{login_url}}'),

    (p_store_id, 'accounts.password_reset', 'accounts_outreach', 'Customer account password reset', 'Sent when customer requests password reset.',
     'Reset your password for {{store_name}}',
     'Click here to reset your password: {{reset_password_url}}. This link expires in 2 hours.',
     '{{store_name}}: Reset your password: {{reset_password_url}}'),

    (p_store_id, 'accounts.payment_method_add', 'accounts_outreach', 'Customer payment method add request', 'Sent when customer requests new payment method.',
     'Add a new payment method to your account',
     'Click here to securely save a payment method: {{payment_method_url}}.',
     '{{store_name}}: Add a payment method: {{payment_method_url}}'),

    (p_store_id, 'b2b.access_email', 'accounts_outreach', 'B2B access email', 'Sent when a customer is added to a company.',
     'You have been added to {{company_name}} at {{store_name}}',
     'You now have wholesale ordering access for {{company_name}}. Log in to access custom B2B pricing: {{b2b_login_url}}.',
     '{{store_name}}: B2B access granted for {{company_name}}. Log in: {{b2b_login_url}}'),

    (p_store_id, 'b2b.update_payment_method', 'accounts_outreach', 'B2B location update payment method', 'Sent when updating B2B location payment method.',
     'Update payment method for {{company_location}}',
     'Please update payment details for {{company_location}} here: {{b2b_update_url}}.',
     '{{store_name}}: Update payment method for {{company_location}}: {{b2b_update_url}}'),

    (p_store_id, 'customers.contact', 'accounts_outreach', 'Contact customer', 'Sent when staff contacts customer from orders or customers section.',
     'Message from {{store_name}} regarding order {{order_code}}',
     'Hi {{customer_name}}, our customer care team has a message regarding your order: {{message_body}}.',
     '{{store_name}}: Message regarding order {{order_code}}: {{message_body}}'),

    (p_store_id, 'customers.email_change_confirmation', 'accounts_outreach', 'Customer email address change confirmation', 'Sent when customer changes email.',
     'Confirm your new email address for {{store_name}}',
     'Please verify your new email address by clicking here: {{confirm_email_url}}.',
     '{{store_name}}: Confirm email update: {{confirm_email_url}}'),

    -- H12. Marketing double opt-in
    (p_store_id, 'marketing.double_opt_in', 'double_opt_in', 'Customer marketing confirmation', 'Sent so subscriber can confirm email/SMS subscription.',
     'Confirm your newsletter subscription for {{store_name}}',
     'Please confirm that you want to receive exclusive deals and new product alerts: {{confirm_subscription_url}}.',
     '{{store_name}}: Confirm subscription: {{confirm_subscription_url}}'),

    -- H13. Shop remarketing
    (p_store_id, 'remarketing.cart_reminder', 'shop_remarketing', 'Cart reminder', 'Sent to shoppers who abandon carts.',
     'Did you leave something behind at {{store_name}}?',
     'Your cart items are waiting for you! Click to complete your order now: {{checkout_url}}.',
     '{{store_name}}: You left items in your cart! Complete your purchase: {{checkout_url}}'),

    (p_store_id, 'remarketing.back_in_stock', 'shop_remarketing', 'Back in Stock', 'Sent when previously viewed items are back in stock.',
     'Good news: {{product_name}} is back in stock!',
     'An item on your wishlist is back in inventory. Order before stock runs out: {{product_url}}.',
     '{{store_name}}: {{product_name}} is back in stock! Order: {{product_url}}'),

    (p_store_id, 'remarketing.price_drop', 'shop_remarketing', 'Price drop', 'Sent when selling price drops below price previously viewed.',
     'Price drop on {{product_name}}!',
     'Great news! The price of {{product_name}} dropped to Rs. {{new_price}}. Grab it now: {{product_url}}.',
     '{{store_name}}: Price drop! {{product_name}} is now Rs. {{new_price}}: {{product_url}}'),

    -- J. Fulfillment request notification template
    (p_store_id, 'fulfillment.request', 'fulfillment', 'Fulfillment request', 'Template sent to 3PL, warehouse, or dropship supplier with order items & address.',
     'Fulfillment request for order {{order_code}}',
     '<html><body><h2>Fulfillment Request: Order {{order_code}}</h2><p><strong>Unique items:</strong> {{unique_items_count}}</p><p><strong>Total items:</strong> {{total_items_to_fulfill}}</p><h3>Shipping Address:</h3><p>{{shipping_name}}<br/>{{shipping_company}}<br/>{{shipping_street}}<br/>{{shipping_city}}, {{shipping_state}} {{shipping_postal_code}}<br/>{{shipping_country}}<br/>Phone: {{shipping_phone}}</p><p><strong>Shipping Method:</strong> {{shipping_method}}</p><p><strong>Tracking Number:</strong> {{tracking_number}}</p><p><strong>Customer Email:</strong> {{customer_email}}</p><hr/><p>Sent from {{store_name}} Fulfillment Management</p></body></html>',
     'Fulfillment request for {{order_code}}: {{total_items_to_fulfill}} items to ship to {{shipping_name}} at {{shipping_city}}.')
    ON CONFLICT (store_id, event_key) DO NOTHING;
END;
$$;


-- ==============================================================================
-- MIGRATION 026: PHASE 4 - PRIVACY, POLICIES, PUSH NOTIFICATIONS & SECURITY
-- Implements Tasks 61 through 80 for ZedHub
-- ==============================================================================

-- 1. EXTEND STORES TABLE FOR COLLABORATOR ACCESS & SECURITY CODES (Tasks 76, 77)
ALTER TABLE public.stores 
ADD COLUMN IF NOT EXISTS collaborator_request_code TEXT DEFAULT LPAD(FLOOR(RANDOM() * 9000 + 1000)::TEXT, 4, '0'),
ADD COLUMN IF NOT EXISTS collaborator_code_required BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS collaborator_requests_enabled BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS network_intelligence_enabled BOOLEAN NOT NULL DEFAULT true;

-- 2. STORE PRIVACY SETTINGS (Tasks 61, 62, 63, 64, 65)
CREATE TABLE IF NOT EXISTS public.store_privacy_settings (
    store_id UUID PRIMARY KEY REFERENCES public.stores(id) ON DELETE CASCADE,
    privacy_policy_status TEXT NOT NULL DEFAULT 'automated' CHECK (privacy_policy_status IN ('automated', 'published', 'no_policy_set')),
    cookie_banner_enabled BOOLEAN NOT NULL DEFAULT true,
    cookie_banner_status TEXT NOT NULL DEFAULT 'automated' CHECK (cookie_banner_status IN ('automated', 'published', 'disabled')),
    cookie_banner_regions TEXT[] NOT NULL DEFAULT ARRAY['EU', 'EEA', 'UK', 'CA'],
    cookie_banner_position TEXT NOT NULL DEFAULT 'bottom' CHECK (cookie_banner_position IN ('bottom', 'top', 'modal')),
    data_sharing_opt_out_enabled BOOLEAN NOT NULL DEFAULT true,
    data_sharing_opt_out_status TEXT NOT NULL DEFAULT 'automated' CHECK (data_sharing_opt_out_status IN ('automated', 'published', 'disabled')),
    data_sharing_opt_out_regions TEXT[] NOT NULL DEFAULT ARRAY['US-CA', 'US-VA', 'US-CO', 'US-CT', 'US-UT'],
    network_intelligence_enabled BOOLEAN NOT NULL DEFAULT true,
    marketing_email_checkout_enabled BOOLEAN NOT NULL DEFAULT true,
    marketing_sms_checkout_enabled BOOLEAN NOT NULL DEFAULT true,
    marketing_double_opt_in_enabled BOOLEAN NOT NULL DEFAULT false,
    marketing_consent_tracking_enabled BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. STORE WRITTEN POLICIES (Tasks 61, 67, 68)
CREATE TABLE IF NOT EXISTS public.store_policies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    policy_type TEXT NOT NULL CHECK (policy_type IN (
        'return_refund',
        'privacy',
        'terms_of_service',
        'shipping',
        'contact_information',
        'legal_notice'
    )),
    title TEXT NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'no_policy_set' CHECK (status IN ('no_policy_set', 'automated', 'published')),
    is_automated BOOLEAN NOT NULL DEFAULT false,
    show_in_footer BOOLEAN NOT NULL DEFAULT true,
    show_at_checkout BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(store_id, policy_type)
);

CREATE INDEX IF NOT EXISTS idx_store_policies_store ON public.store_policies(store_id);
CREATE INDEX IF NOT EXISTS idx_store_policies_status ON public.store_policies(store_id, status);

-- 4. STORE DEFAULT POLICY RULES (Task 66)
CREATE TABLE IF NOT EXISTS public.store_policy_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    rule_name TEXT NOT NULL,
    rule_type TEXT NOT NULL CHECK (rule_type IN (
        'return_window',
        'restocking_fee',
        'return_shipping_fee',
        'final_sale',
        'condition_requirement'
    )),
    window_days INT DEFAULT 30,
    fee_type TEXT DEFAULT 'percentage' CHECK (fee_type IN ('flat', 'percentage', 'free')),
    fee_amount NUMERIC(10,2) DEFAULT 0,
    conditions JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_store_policy_rules_store ON public.store_policy_rules(store_id);

-- 5. MOBILE PUSH PREFERENCES & SOUNDS (Tasks 69, 70, 71, 72)
CREATE TABLE IF NOT EXISTS public.store_push_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    critical_alerts_enabled BOOLEAN NOT NULL DEFAULT true,
    fulfillments_enabled BOOLEAN NOT NULL DEFAULT true,
    new_orders_enabled BOOLEAN NOT NULL DEFAULT true,
    setup_tips_enabled BOOLEAN NOT NULL DEFAULT true,
    timeline_mentions_enabled BOOLEAN NOT NULL DEFAULT true,
    sounds_installed BOOLEAN NOT NULL DEFAULT true,
    sound_package_name TEXT NOT NULL DEFAULT 'zedhub_chime',
    security_updates_enabled BOOLEAN NOT NULL DEFAULT true,
    mfa_notifications_enabled BOOLEAN NOT NULL DEFAULT true,
    web_push_subscription JSONB DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(store_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_push_preferences_user ON public.store_push_preferences(store_id, user_id);

-- 6. STORE COLLABORATOR REQUESTS & REVOCATION (Tasks 76, 77, 78)
CREATE TABLE IF NOT EXISTS public.store_collaborator_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    applicant_name TEXT NOT NULL,
    applicant_email TEXT NOT NULL,
    organization TEXT DEFAULT '',
    requested_roles TEXT[] NOT NULL DEFAULT ARRAY['Online store editor'],
    message TEXT DEFAULT '',
    code_used TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'revoked')),
    reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_collaborator_requests_store ON public.store_collaborator_requests(store_id, status);

-- 7. CUSTOMER PRIVACY OPT-OUT TELEMETRY (Task 63)
CREATE TABLE IF NOT EXISTS public.customer_privacy_opt_outs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    customer_email TEXT NOT NULL,
    opt_out_type TEXT NOT NULL CHECK (opt_out_type IN ('do_not_sell', 'cookie_tracking', 'marketing_profiling')),
    ip_hash TEXT,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_privacy_opt_outs_store ON public.customer_privacy_opt_outs(store_id, customer_email);

-- 8. DEFAULT POLICY & PRIVACY SEED RPC
CREATE OR REPLACE FUNCTION public.seed_default_store_policies(p_store_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_store_name TEXT;
    v_store_email TEXT;
BEGIN
    -- Retrieve store details
    SELECT name, contact_email INTO v_store_name, v_store_email
    FROM public.stores
    WHERE id = p_store_id;

    IF v_store_name IS NULL THEN
        v_store_name := 'Our Store';
    END IF;
    IF v_store_email IS NULL OR v_store_email = '' THEN
        v_store_email := 'support@ourstore.com';
    END IF;

    -- Ensure store privacy settings exist
    INSERT INTO public.store_privacy_settings (store_id)
    VALUES (p_store_id)
    ON CONFLICT (store_id) DO NOTHING;

    -- Ensure Return & Refund Policy exists
    INSERT INTO public.store_policies (store_id, policy_type, title, content, status, is_automated, show_in_footer, show_at_checkout)
    VALUES (
        p_store_id,
        'return_refund',
        'Return and refund policy',
        '# Return and Refund Policy' || E'\n\n' ||
        'We have a 30-day return policy, which means you have 30 days after receiving your item to request a return.' || E'\n\n' ||
        '## Eligibility for Returns' || E'\n' ||
        'To be eligible for a return, your item must be in the same condition that you received it, unworn or unused, with tags, and in its original packaging. You will also need the receipt or proof of purchase.' || E'\n\n' ||
        '## Initiation Process' || E'\n' ||
        'To start a return, you can initiate a self-service return through your customer account portal or contact us at ' || v_store_email || '.' || E'\n\n' ||
        '## Refunds' || E'\n' ||
        'We will notify you once we have received and inspected your return. If approved, you will be automatically refunded on your original payment method or issued store credit within 10 business days.',
        'no_policy_set',
        false,
        true,
        true
    )
    ON CONFLICT (store_id, policy_type) DO NOTHING;

    -- Ensure Privacy Policy exists (defaults to automated & published as in screenshot)
    INSERT INTO public.store_policies (store_id, policy_type, title, content, status, is_automated, show_in_footer, show_at_checkout)
    VALUES (
        p_store_id,
        'privacy',
        'Privacy policy',
        '# Privacy Policy' || E'\n\n' ||
        'This Privacy Policy describes how ' || v_store_name || ' (the "Site", "we", "us", or "our") collects, uses, and discloses your personal information when you visit, use our services, or make a purchase from the Site.' || E'\n\n' ||
        '## Collecting Personal Information' || E'\n' ||
        'When you visit the Site, we collect certain information about your device, your interaction with the Site, and information necessary to process your purchases.' || E'\n\n' ||
        '## Order Information' || E'\n' ||
        'Examples of personal information collected: name, billing address, shipping address, payment information, email address, and phone number.' || E'\n' ||
        'Purpose of collection: to provide products or services to you to fulfill our contract, to process your payment information, arrange for shipping, and provide you with invoices and order confirmations.' || E'\n\n' ||
        '## Sharing Personal Information' || E'\n' ||
        'We share your Personal Information with service providers to help us provide our services and fulfill our contracts with you. We do not sell your personal data without your consent.' || E'\n\n' ||
        '## Contact' || E'\n' ||
        'For more information about our privacy practices, please contact us by e-mail at ' || v_store_email || '.',
        'published',
        true,
        true,
        true
    )
    ON CONFLICT (store_id, policy_type) DO NOTHING;

    -- Ensure Terms of Service exists
    INSERT INTO public.store_policies (store_id, policy_type, title, content, status, is_automated, show_in_footer, show_at_checkout)
    VALUES (
        p_store_id,
        'terms_of_service',
        'Terms of service',
        '# Terms of Service' || E'\n\n' ||
        '## Overview' || E'\n' ||
        'This website is operated by ' || v_store_name || '. Throughout the site, the terms "we", "us" and "our" refer to ' || v_store_name || '.' || E'\n\n' ||
        'By visiting our site and/or purchasing something from us, you engage in our "Service" and agree to be bound by the following terms and conditions ("Terms of Service", "Terms").' || E'\n\n' ||
        '## Online Store Terms' || E'\n' ||
        'By agreeing to these Terms of Service, you represent that you are at least the age of majority in your state or province of residence.' || E'\n\n' ||
        '## Accuracy of Billing and Account Information' || E'\n' ||
        'We reserve the right to refuse any order you place with us. In the event that we make a change to or cancel an order, we may attempt to notify you by contacting the e-mail and/or billing address/phone number provided at the time the order was made.',
        'no_policy_set',
        false,
        true,
        true
    )
    ON CONFLICT (store_id, policy_type) DO NOTHING;

    -- Ensure Shipping Policy exists
    INSERT INTO public.store_policies (store_id, policy_type, title, content, status, is_automated, show_in_footer, show_at_checkout)
    VALUES (
        p_store_id,
        'shipping',
        'Shipping policy',
        '# Shipping Policy' || E'\n\n' ||
        'All orders are processed within 1 to 3 business days (excluding weekends and holidays) after receiving your order confirmation email.' || E'\n\n' ||
        '## Domestic Shipping Rates and Estimates' || E'\n' ||
        'Shipping charges for your order will be calculated and displayed at checkout.' || E'\n\n' ||
        '## How do I check the status of my order?' || E'\n' ||
        'When your order has shipped, you will receive an email notification from us which will include a tracking number you can use to check its status.',
        'no_policy_set',
        false,
        true,
        true
    )
    ON CONFLICT (store_id, policy_type) DO NOTHING;

    -- Ensure Contact Information exists
    INSERT INTO public.store_policies (store_id, policy_type, title, content, status, is_automated, show_in_footer, show_at_checkout)
    VALUES (
        p_store_id,
        'contact_information',
        'Contact information',
        '# Contact Information' || E'\n\n' ||
        'Trade name: ' || v_store_name || E'\n' ||
        'Support Email: ' || v_store_email || E'\n' ||
        'Hours of Operation: Monday to Friday, 9:00 AM - 6:00 PM',
        'no_policy_set',
        false,
        true,
        true
    )
    ON CONFLICT (store_id, policy_type) DO NOTHING;

    -- Ensure Legal Notice exists
    INSERT INTO public.store_policies (store_id, policy_type, title, content, status, is_automated, show_in_footer, show_at_checkout)
    VALUES (
        p_store_id,
        'legal_notice',
        'Legal notice',
        '# Legal Notice' || E'\n\n' ||
        'All contents on this site, including texts, designs, logos, images, and audio clips, are the property of ' || v_store_name || ' and protected by applicable copyright and trademark laws.',
        'no_policy_set',
        false,
        true,
        true
    )
    ON CONFLICT (store_id, policy_type) DO NOTHING;

    -- Ensure default return policy rule exists
    INSERT INTO public.store_policy_rules (store_id, rule_name, rule_type, window_days, fee_type, fee_amount, conditions, is_active)
    VALUES (
        p_store_id,
        'Standard 30-Day Return Window',
        'return_window',
        30,
        'free',
        0,
        '{"require_receipt": true, "original_packaging": true}'::jsonb,
        true
    )
    ON CONFLICT DO NOTHING;

END;
$$;

-- 9. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE public.store_privacy_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_policy_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_push_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_collaborator_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_privacy_opt_outs ENABLE ROW LEVEL SECURITY;

-- Allow public read of published policies for storefront footer & checkout
CREATE POLICY "Public read published store policies"
ON public.store_policies FOR SELECT
TO anon, authenticated
USING (status = 'published');

-- Allow public read of privacy settings (cookie banner & opt out status)
CREATE POLICY "Public read privacy banner settings"
ON public.store_privacy_settings FOR SELECT
TO anon, authenticated
USING (true);

-- Allow public customer opt-out submissions
CREATE POLICY "Public customer opt out submissions"
ON public.customer_privacy_opt_outs FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Authenticated store staff management policies
CREATE POLICY "Staff manage store privacy settings"
ON public.store_privacy_settings FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.stores WHERE stores.id = store_privacy_settings.store_id));

CREATE POLICY "Staff manage store policies"
ON public.store_policies FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.stores WHERE stores.id = store_policies.store_id));

CREATE POLICY "Staff manage store policy rules"
ON public.store_policy_rules FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.stores WHERE stores.id = store_policy_rules.store_id));

CREATE POLICY "Staff manage push preferences"
ON public.store_push_preferences FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.stores WHERE stores.id = store_push_preferences.store_id));

CREATE POLICY "Staff manage collaborator requests"
ON public.store_collaborator_requests FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.stores WHERE stores.id = store_collaborator_requests.store_id));

CREATE POLICY "Staff view customer privacy opt outs"
ON public.customer_privacy_opt_outs FOR SELECT
TO authenticated
USING (EXISTS (SELECT 1 FROM public.stores WHERE stores.id = customer_privacy_opt_outs.store_id));
