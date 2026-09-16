-- ============================================================
-- 003: Performance Optimization & Trigram Search Indexes
-- ============================================================

-- 1. Enable pg_trgm for ultra-fast substring and ILIKE search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 2. Trigram GIN index on product names
-- Enables PostgreSQL to use an index on ILIKE "%search%" queries across 50,000+ products
CREATE INDEX IF NOT EXISTS idx_products_name_trgm 
  ON public.products 
  USING gin (name gin_trgm_ops);

-- 3. Composite index for image sorting by product
CREATE INDEX IF NOT EXISTS idx_product_images_product_sort 
  ON public.product_images(product_id, sort_order);

-- 4. Composite index for category filtering within store
CREATE INDEX IF NOT EXISTS idx_products_store_category 
  ON public.products(store_id, category_id);
