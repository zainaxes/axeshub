-- zainaxes Engine: Initial Schema
-- Creates all tables, constraints, indexes, and RLS policies.

-- ============================================================
-- Helper function: get the store_id for the current auth user
-- Used by all RLS policies for store-scoped access.
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_user_store_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT store_id FROM public.profiles WHERE user_id = (SELECT auth.uid()) LIMIT 1;
$$;

-- ============================================================
-- STORES
-- ============================================================
CREATE TABLE public.stores (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  slug        text NOT NULL UNIQUE,
  whatsapp_number text,
  instagram_url   text,
  contact_number  text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own store"
  ON public.stores FOR SELECT
  USING (id = (SELECT public.get_user_store_id()));

CREATE POLICY "Users can update own store"
  ON public.stores FOR UPDATE
  USING (id = (SELECT public.get_user_store_id()))
  WITH CHECK (id = (SELECT public.get_user_store_id()));

-- No INSERT/DELETE for stores via client — admin-created only.

-- ============================================================
-- PROFILES
-- ============================================================
CREATE TABLE public.profiles (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  store_id   uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);

CREATE INDEX idx_profiles_user_id ON public.profiles(user_id);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (user_id = (SELECT auth.uid()));

-- No INSERT/UPDATE/DELETE for profiles via client — admin-created only.

-- ============================================================
-- CATEGORIES
-- ============================================================
CREATE TABLE public.categories (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id   uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name       text NOT NULL,
  slug       text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (store_id, slug)
);

CREATE INDEX idx_categories_store_id ON public.categories(store_id);

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own store categories"
  ON public.categories FOR SELECT
  USING (store_id = (SELECT public.get_user_store_id()));

CREATE POLICY "Users can insert own store categories"
  ON public.categories FOR INSERT
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

CREATE POLICY "Users can update own store categories"
  ON public.categories FOR UPDATE
  USING (store_id = (SELECT public.get_user_store_id()))
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

CREATE POLICY "Users can delete own store categories"
  ON public.categories FOR DELETE
  USING (store_id = (SELECT public.get_user_store_id()));

-- ============================================================
-- PRODUCTS
-- ============================================================
CREATE TABLE public.products (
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

CREATE INDEX idx_products_store_id ON public.products(store_id);
CREATE INDEX idx_products_store_status ON public.products(store_id, status);
CREATE INDEX idx_products_category_id ON public.products(category_id);
CREATE INDEX idx_products_store_slug ON public.products(store_id, slug);

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own store products"
  ON public.products FOR SELECT
  USING (store_id = (SELECT public.get_user_store_id()));

CREATE POLICY "Users can insert own store products"
  ON public.products FOR INSERT
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

CREATE POLICY "Users can update own store products"
  ON public.products FOR UPDATE
  USING (store_id = (SELECT public.get_user_store_id()))
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

CREATE POLICY "Users can delete own store products"
  ON public.products FOR DELETE
  USING (store_id = (SELECT public.get_user_store_id()));

-- ============================================================
-- PRODUCT IMAGES
-- ============================================================
CREATE TABLE public.product_images (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id   uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  store_id     uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  alt_text     text,
  sort_order   integer NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_product_images_product_id ON public.product_images(product_id);

ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own store product images"
  ON public.product_images FOR SELECT
  USING (store_id = (SELECT public.get_user_store_id()));

CREATE POLICY "Users can insert own store product images"
  ON public.product_images FOR INSERT
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

CREATE POLICY "Users can update own store product images"
  ON public.product_images FOR UPDATE
  USING (store_id = (SELECT public.get_user_store_id()))
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

CREATE POLICY "Users can delete own store product images"
  ON public.product_images FOR DELETE
  USING (store_id = (SELECT public.get_user_store_id()));

-- ============================================================
-- PRODUCT VARIANTS
-- ============================================================
CREATE TABLE public.product_variants (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id     uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  store_id       uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name           text NOT NULL,
  stock_quantity integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_product_variants_product_id ON public.product_variants(product_id);

ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own store product variants"
  ON public.product_variants FOR SELECT
  USING (store_id = (SELECT public.get_user_store_id()));

CREATE POLICY "Users can insert own store product variants"
  ON public.product_variants FOR INSERT
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

CREATE POLICY "Users can update own store product variants"
  ON public.product_variants FOR UPDATE
  USING (store_id = (SELECT public.get_user_store_id()))
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

CREATE POLICY "Users can delete own store product variants"
  ON public.product_variants FOR DELETE
  USING (store_id = (SELECT public.get_user_store_id()));

-- ============================================================
-- Updated_at triggers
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

CREATE TRIGGER set_stores_updated_at
  BEFORE UPDATE ON public.stores
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_product_variants_updated_at
  BEFORE UPDATE ON public.product_variants
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
