-- Migration 015: Cost of Goods Sold (COGS) & Inventory Codes
-- Adds cost_per_item, sku, and barcode to products and product_variants for exact profit intelligence

ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS cost_per_item numeric(10,2) DEFAULT NULL,
ADD COLUMN IF NOT EXISTS sku text DEFAULT NULL,
ADD COLUMN IF NOT EXISTS barcode text DEFAULT NULL;

ALTER TABLE public.product_variants
ADD COLUMN IF NOT EXISTS cost_per_item numeric(10,2) DEFAULT NULL,
ADD COLUMN IF NOT EXISTS sku text DEFAULT NULL,
ADD COLUMN IF NOT EXISTS barcode text DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_products_sku ON public.products(store_id, sku) WHERE sku IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_product_variants_sku ON public.product_variants(store_id, sku) WHERE sku IS NOT NULL;
