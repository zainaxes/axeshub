-- ============================================================
-- zainaxes ENGINE — COMPLETE ALL-IN-ONE DATABASE SETUP
-- Paste this entire file into Supabase SQL Editor and click RUN.
-- Everything (tables, storage, store, link, sample products) is done in 1 click!
-- ============================================================

-- ============================================================
-- 1. TABLES (Created first so relations exist)
-- ============================================================

-- STORES TABLE
CREATE TABLE IF NOT EXISTS public.stores (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  slug            text NOT NULL UNIQUE,
  whatsapp_number text,
  instagram_url   text,
  contact_number  text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

-- PROFILES TABLE (links auth.users to stores)
CREATE TABLE IF NOT EXISTS public.profiles (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  store_id   uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  role       text NOT NULL DEFAULT 'client' CHECK (role IN ('superadmin', 'client')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'client';
CREATE INDEX IF NOT EXISTS idx_profiles_user_id ON public.profiles(user_id);

-- CATEGORIES TABLE
CREATE TABLE IF NOT EXISTS public.categories (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id   uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name       text NOT NULL,
  slug       text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (store_id, slug)
);
CREATE INDEX IF NOT EXISTS idx_categories_store_id ON public.categories(store_id);

-- PRODUCTS TABLE
CREATE TABLE IF NOT EXISTS public.products (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id               uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  category_id            uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  name                   text NOT NULL,
  slug                   text NOT NULL,
  description            text,
  price                  numeric(10,2) NOT NULL CHECK (price >= 0),
  sale_price             numeric(10,2) CHECK (sale_price IS NULL OR sale_price >= 0),
  stock_tracking_enabled boolean NOT NULL DEFAULT true,
  stock_quantity         integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  status                 text NOT NULL DEFAULT 'draft' CHECK (status IN ('published', 'draft')),
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  UNIQUE (store_id, slug),
  CONSTRAINT sale_price_lte_price CHECK (sale_price IS NULL OR price IS NULL OR sale_price <= price)
);
CREATE INDEX IF NOT EXISTS idx_products_store_id ON public.products(store_id);
CREATE INDEX IF NOT EXISTS idx_products_store_status ON public.products(store_id, status);
CREATE INDEX IF NOT EXISTS idx_products_category_id ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_store_slug ON public.products(store_id, slug);
CREATE INDEX IF NOT EXISTS idx_products_store_created_at ON public.products(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_store_status_created ON public.products(store_id, status, created_at DESC);

-- PRODUCT IMAGES TABLE
CREATE TABLE IF NOT EXISTS public.product_images (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id   uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  store_id     uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  alt_text     text,
  sort_order   integer NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_product_images_product_id ON public.product_images(product_id);

-- PRODUCT VARIANTS TABLE
CREATE TABLE IF NOT EXISTS public.product_variants (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id     uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  store_id       uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name           text NOT NULL,
  stock_quantity integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_product_variants_product_id ON public.product_variants(product_id);

-- ============================================================
-- 2. HELPER FUNCTION (Safe PL/pgSQL)
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_user_store_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_store_id uuid;
BEGIN
  SELECT store_id INTO v_store_id
  FROM public.profiles
  WHERE user_id = auth.uid()
  LIMIT 1;
  RETURN v_store_id;
END;
$$;

-- ============================================================
-- 3. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================

-- STORES RLS
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own store" ON public.stores;
CREATE POLICY "Users can view own store"
  ON public.stores FOR SELECT
  TO authenticated
  USING (id = public.get_user_store_id());

DROP POLICY IF EXISTS "Users can update own store" ON public.stores;
CREATE POLICY "Users can update own store"
  ON public.stores FOR UPDATE
  TO authenticated
  USING (id = public.get_user_store_id())
  WITH CHECK (id = public.get_user_store_id());

-- PROFILES RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- CATEGORIES RLS
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own store categories" ON public.categories;
CREATE POLICY "Users can view own store categories"
  ON public.categories FOR SELECT
  TO authenticated
  USING (store_id = public.get_user_store_id());

DROP POLICY IF EXISTS "Users can insert own store categories" ON public.categories;
CREATE POLICY "Users can insert own store categories"
  ON public.categories FOR INSERT
  TO authenticated
  WITH CHECK (store_id = public.get_user_store_id());

DROP POLICY IF EXISTS "Users can update own store categories" ON public.categories;
CREATE POLICY "Users can update own store categories"
  ON public.categories FOR UPDATE
  TO authenticated
  USING (store_id = public.get_user_store_id())
  WITH CHECK (store_id = public.get_user_store_id());

DROP POLICY IF EXISTS "Users can delete own store categories" ON public.categories;
CREATE POLICY "Users can delete own store categories"
  ON public.categories FOR DELETE
  TO authenticated
  USING (store_id = public.get_user_store_id());

-- PRODUCTS RLS
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own store products" ON public.products;
CREATE POLICY "Users can view own store products"
  ON public.products FOR SELECT
  TO authenticated
  USING (store_id = public.get_user_store_id());

DROP POLICY IF EXISTS "Users can insert own store products" ON public.products;
CREATE POLICY "Users can insert own store products"
  ON public.products FOR INSERT
  TO authenticated
  WITH CHECK (store_id = public.get_user_store_id());

DROP POLICY IF EXISTS "Users can update own store products" ON public.products;
CREATE POLICY "Users can update own store products"
  ON public.products FOR UPDATE
  TO authenticated
  USING (store_id = public.get_user_store_id())
  WITH CHECK (store_id = public.get_user_store_id());

DROP POLICY IF EXISTS "Users can delete own store products" ON public.products;
CREATE POLICY "Users can delete own store products"
  ON public.products FOR DELETE
  TO authenticated
  USING (store_id = public.get_user_store_id());

-- PRODUCT IMAGES RLS
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own store product images" ON public.product_images;
CREATE POLICY "Users can view own store product images"
  ON public.product_images FOR SELECT
  TO authenticated
  USING (store_id = public.get_user_store_id());

DROP POLICY IF EXISTS "Users can insert own store product images" ON public.product_images;
CREATE POLICY "Users can insert own store product images"
  ON public.product_images FOR INSERT
  TO authenticated
  WITH CHECK (store_id = public.get_user_store_id());

DROP POLICY IF EXISTS "Users can update own store product images" ON public.product_images;
CREATE POLICY "Users can update own store product images"
  ON public.product_images FOR UPDATE
  TO authenticated
  USING (store_id = public.get_user_store_id())
  WITH CHECK (store_id = public.get_user_store_id());

DROP POLICY IF EXISTS "Users can delete own store product images" ON public.product_images;
CREATE POLICY "Users can delete own store product images"
  ON public.product_images FOR DELETE
  TO authenticated
  USING (store_id = public.get_user_store_id());

-- PRODUCT VARIANTS RLS
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own store product variants" ON public.product_variants;
CREATE POLICY "Users can view own store product variants"
  ON public.product_variants FOR SELECT
  TO authenticated
  USING (store_id = public.get_user_store_id());

DROP POLICY IF EXISTS "Users can insert own store product variants" ON public.product_variants;
CREATE POLICY "Users can insert own store product variants"
  ON public.product_variants FOR INSERT
  TO authenticated
  WITH CHECK (store_id = public.get_user_store_id());

DROP POLICY IF EXISTS "Users can update own store product variants" ON public.product_variants;
CREATE POLICY "Users can update own store product variants"
  ON public.product_variants FOR UPDATE
  TO authenticated
  USING (store_id = public.get_user_store_id())
  WITH CHECK (store_id = public.get_user_store_id());

DROP POLICY IF EXISTS "Users can delete own store product variants" ON public.product_variants;
CREATE POLICY "Users can delete own store product variants"
  ON public.product_variants FOR DELETE
  TO authenticated
  USING (store_id = public.get_user_store_id());

-- ============================================================
-- 4. UPDATED_AT TRIGGERS
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_stores_updated_at ON public.stores;
CREATE TRIGGER set_stores_updated_at BEFORE UPDATE ON public.stores FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_profiles_updated_at ON public.profiles;
CREATE TRIGGER set_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_categories_updated_at ON public.categories;
CREATE TRIGGER set_categories_updated_at BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_products_updated_at ON public.products;
CREATE TRIGGER set_products_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_product_variants_updated_at ON public.product_variants;
CREATE TRIGGER set_product_variants_updated_at BEFORE UPDATE ON public.product_variants FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================
-- 5. STORAGE BUCKET FOR PRODUCT IMAGES
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Authenticated users can upload to own store folder" ON storage.objects;
CREATE POLICY "Authenticated users can upload to own store folder"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] = public.get_user_store_id()::text
  );

DROP POLICY IF EXISTS "Authenticated users can update own store files" ON storage.objects;
CREATE POLICY "Authenticated users can update own store files"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] = public.get_user_store_id()::text
  )
  WITH CHECK (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] = public.get_user_store_id()::text
  );

DROP POLICY IF EXISTS "Authenticated users can delete own store files" ON storage.objects;
CREATE POLICY "Authenticated users can delete own store files"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] = public.get_user_store_id()::text
  );

DROP POLICY IF EXISTS "Public read access for product images" ON storage.objects;
CREATE POLICY "Public read access for product images"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'product-images');

-- ============================================================
-- 6. DEFAULT STORE & AUTO-LINK AUTH USERS
-- ============================================================
INSERT INTO public.stores (id, name, slug, whatsapp_number, instagram_url, contact_number)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Shandar Perfumes',
  'shandar-perfumes',
  '+923001234567',
  'https://instagram.com/shandarperfumes',
  '+923001234567'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;

-- Auto-link any future user created in auth.users to the default store
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  default_store_id uuid := '00000000-0000-0000-0000-000000000001';
BEGIN
  INSERT INTO public.profiles (user_id, store_id)
  VALUES (NEW.id, default_store_id)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Link all existing auth users (including admin@zainaxes.studio)
INSERT INTO public.profiles (user_id, store_id, role)
SELECT id, '00000000-0000-0000-0000-000000000001'::uuid,
       CASE WHEN email = 'admin@zainaxes.studio' THEN 'superadmin' ELSE 'client' END
FROM auth.users
ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role;

-- ============================================================
-- 7. SAMPLE CATEGORIES & PRODUCTS (Ready-to-use demo data)
-- ============================================================
INSERT INTO public.categories (id, store_id, name, slug, sort_order) VALUES
  ('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000001', 'T-Shirts', 't-shirts', 0),
  ('00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-000000000001', 'Hoodies', 'hoodies', 1),
  ('00000000-0000-0000-0000-000000000103', '00000000-0000-0000-0000-000000000001', 'Accessories', 'accessories', 2)
ON CONFLICT DO NOTHING;

INSERT INTO public.products (id, store_id, category_id, name, slug, description, price, sale_price, stock_tracking_enabled, stock_quantity, status) VALUES
  ('00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000101', 'Black Baggy T-Shirt', 'black-baggy-t-shirt', 'Premium cotton oversized tee in jet black.', 2499, 1999, true, 15, 'published'),
  ('00000000-0000-0000-0000-000000000202', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000101', 'White Classic T-Shirt', 'white-classic-t-shirt', 'Clean white cotton t-shirt for everyday wear.', 1999, NULL, true, 25, 'published'),
  ('00000000-0000-0000-0000-000000000203', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000102', 'Grey Oversized Hoodie', 'grey-oversized-hoodie', 'Warm fleece hoodie in heather grey.', 4999, 3999, true, 8, 'published'),
  ('00000000-0000-0000-0000-000000000204', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000103', 'Canvas Tote Bag', 'canvas-tote-bag', 'Durable canvas tote with screen-printed logo.', 999, NULL, true, 3, 'published')
ON CONFLICT DO NOTHING;

INSERT INTO public.product_variants (id, product_id, store_id, name, stock_quantity) VALUES
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000001', 'S', 4),
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000001', 'M', 5),
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000001', 'L', 3),
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000001', 'XL', 3),
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000203', '00000000-0000-0000-0000-000000000001', 'M', 3),
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000203', '00000000-0000-0000-0000-000000000001', 'L', 3),
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000203', '00000000-0000-0000-0000-000000000001', 'XL', 2)
ON CONFLICT DO NOTHING;
