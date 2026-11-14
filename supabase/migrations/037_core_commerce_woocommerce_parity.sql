-- ============================================================
-- 037_core_commerce_woocommerce_parity.sql
-- AxesHub Commerce Core: WooCommerce Parity & Tenant Isolation Fix
-- ============================================================

-- 1. FIX TENANT BLEED: Remove default Shandar Perfumes auto-assignment
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  -- Do NOT auto-assign any existing demo store (e.g. Shandar Perfumes).
  -- New users start with store_id = NULL and must complete the Onboarding Wizard.
  INSERT INTO public.profiles (user_id, store_id, role)
  VALUES (NEW.id, NULL, 'client')
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Re-attach trigger if dropped
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. EXTEND ORDERS FOR PAYMENT PROOF / RECEIPT (Bank Transfer Verification)
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_receipt_url text,
  ADD COLUMN IF NOT EXISTS payment_receipt_uploaded_at timestamptz,
  ADD COLUMN IF NOT EXISTS bank_account_snapshot jsonb DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_orders_receipt ON public.orders(store_id, payment_receipt_url)
  WHERE payment_receipt_url IS NOT NULL;

-- 3. SHIPPING ZONES & METHODS (WC_Shipping_Zone Parity)
CREATE TABLE IF NOT EXISTS public.shipping_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name text NOT NULL,
  regions text[] NOT NULL DEFAULT '{}',
  is_enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_shipping_zones_store ON public.shipping_zones(store_id);

ALTER TABLE public.shipping_zones ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own store shipping zones" ON public.shipping_zones;
CREATE POLICY "Users can view own store shipping zones"
  ON public.shipping_zones FOR SELECT
  USING (store_id = (SELECT public.get_user_store_id()));

DROP POLICY IF EXISTS "Users can modify own store shipping zones" ON public.shipping_zones;
CREATE POLICY "Users can modify own store shipping zones"
  ON public.shipping_zones FOR ALL
  USING (store_id = (SELECT public.get_user_store_id()))
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

DROP POLICY IF EXISTS "Service role full access on shipping_zones" ON public.shipping_zones;
CREATE POLICY "Service role full access on shipping_zones"
  ON public.shipping_zones FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.shipping_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_id uuid NOT NULL REFERENCES public.shipping_zones(id) ON DELETE CASCADE,
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  method_type text NOT NULL CHECK (method_type IN ('flat_rate', 'free_shipping', 'local_pickup')),
  title text NOT NULL,
  cost numeric(10,2) NOT NULL DEFAULT 0.00,
  min_order_amount numeric(10,2) DEFAULT NULL,
  is_enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_shipping_methods_zone ON public.shipping_methods(zone_id);
CREATE INDEX IF NOT EXISTS idx_shipping_methods_store ON public.shipping_methods(store_id);

ALTER TABLE public.shipping_methods ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own store shipping methods" ON public.shipping_methods;
CREATE POLICY "Users can view own store shipping methods"
  ON public.shipping_methods FOR SELECT
  USING (store_id = (SELECT public.get_user_store_id()));

DROP POLICY IF EXISTS "Users can modify own store shipping methods" ON public.shipping_methods;
CREATE POLICY "Users can modify own store shipping methods"
  ON public.shipping_methods FOR ALL
  USING (store_id = (SELECT public.get_user_store_id()))
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

DROP POLICY IF EXISTS "Service role full access on shipping_methods" ON public.shipping_methods;
CREATE POLICY "Service role full access on shipping_methods"
  ON public.shipping_methods FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 4. PRODUCT ATTRIBUTES & ENHANCED VARIATIONS (WC_Product_Variable Parity)
CREATE TABLE IF NOT EXISTS public.product_attributes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  name text NOT NULL,
  options text[] NOT NULL DEFAULT '{}',
  is_variation boolean NOT NULL DEFAULT true,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_product_attributes_product ON public.product_attributes(product_id);
CREATE INDEX IF NOT EXISTS idx_product_attributes_store ON public.product_attributes(store_id);

ALTER TABLE public.product_attributes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own store product attributes" ON public.product_attributes;
CREATE POLICY "Users can view own store product attributes"
  ON public.product_attributes FOR SELECT
  USING (store_id = (SELECT public.get_user_store_id()));

DROP POLICY IF EXISTS "Users can modify own store product attributes" ON public.product_attributes;
CREATE POLICY "Users can modify own store product attributes"
  ON public.product_attributes FOR ALL
  USING (store_id = (SELECT public.get_user_store_id()))
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

DROP POLICY IF EXISTS "Service role full access on product_attributes" ON public.product_attributes;
CREATE POLICY "Service role full access on product_attributes"
  ON public.product_attributes FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Enhance product_variants with SKU, per-variant price/sale_price, and attributes JSON
ALTER TABLE public.product_variants
  ADD COLUMN IF NOT EXISTS sku text,
  ADD COLUMN IF NOT EXISTS price numeric(10,2),
  ADD COLUMN IF NOT EXISTS sale_price numeric(10,2),
  ADD COLUMN IF NOT EXISTS manage_stock boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS attributes jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 5. ORDER AUDIT NOTES
CREATE TABLE IF NOT EXISTS public.order_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  author text NOT NULL DEFAULT 'System',
  note text NOT NULL,
  is_customer_note boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_order_notes_order ON public.order_notes(order_id);

ALTER TABLE public.order_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own store order notes" ON public.order_notes;
CREATE POLICY "Users can view own store order notes"
  ON public.order_notes FOR SELECT
  USING (store_id = (SELECT public.get_user_store_id()));

DROP POLICY IF EXISTS "Users can modify own store order notes" ON public.order_notes;
CREATE POLICY "Users can modify own store order notes"
  ON public.order_notes FOR ALL
  USING (store_id = (SELECT public.get_user_store_id()))
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

DROP POLICY IF EXISTS "Service role full access on order_notes" ON public.order_notes;
CREATE POLICY "Service role full access on order_notes"
  ON public.order_notes FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
