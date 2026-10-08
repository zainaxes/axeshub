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
