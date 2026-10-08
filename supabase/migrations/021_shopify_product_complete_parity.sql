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
