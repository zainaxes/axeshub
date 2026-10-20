-- zainaxes Engine: Orders Schema
-- Enables full Shopify-style order processing, line items, fulfillment, and customer tracking.

-- ============================================================
-- ORDERS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.orders (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id            uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  order_number        integer NOT NULL,
  order_code          text NOT NULL,
  customer_name       text NOT NULL,
  customer_phone      text NOT NULL,
  customer_email      text,
  shipping_address    text NOT NULL,
  city                text NOT NULL,
  province            text,
  postal_code         text,
  order_notes         text,
  subtotal            numeric(10,2) NOT NULL DEFAULT 0,
  shipping_fee        numeric(10,2) NOT NULL DEFAULT 0,
  discount_amount     numeric(10,2) NOT NULL DEFAULT 0,
  total_price         numeric(10,2) NOT NULL DEFAULT 0,
  payment_method      text NOT NULL DEFAULT 'cod' CHECK (payment_method IN ('cod', 'bank_transfer', 'card', 'custom')),
  payment_status      text NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'paid', 'refunded')),
  fulfillment_status  text NOT NULL DEFAULT 'unfulfilled' CHECK (fulfillment_status IN ('unfulfilled', 'shipped', 'delivered', 'cancelled')),
  courier_name        text,
  tracking_number     text,
  tracking_url        text,
  admin_notes         text,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (store_id, order_number)
);

CREATE INDEX IF NOT EXISTS idx_orders_store_id ON public.orders(store_id);
CREATE INDEX IF NOT EXISTS idx_orders_store_status ON public.orders(store_id, fulfillment_status, payment_status);
CREATE INDEX IF NOT EXISTS idx_orders_store_created ON public.orders(store_id, created_at DESC);

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own store orders" ON public.orders;
CREATE POLICY "Users can view own store orders"
  ON public.orders FOR SELECT
  USING (store_id = (SELECT public.get_user_store_id()));

DROP POLICY IF EXISTS "Users can insert own store orders" ON public.orders;
CREATE POLICY "Users can insert own store orders"
  ON public.orders FOR INSERT
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

DROP POLICY IF EXISTS "Users can update own store orders" ON public.orders;
CREATE POLICY "Users can update own store orders"
  ON public.orders FOR UPDATE
  USING (store_id = (SELECT public.get_user_store_id()))
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

DROP POLICY IF EXISTS "Users can delete own store orders" ON public.orders;
CREATE POLICY "Users can delete own store orders"
  ON public.orders FOR DELETE
  USING (store_id = (SELECT public.get_user_store_id()));

-- ============================================================
-- ORDER ITEMS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.order_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id     uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  store_id     uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  product_id   uuid REFERENCES public.products(id) ON DELETE SET NULL,
  variant_id   uuid REFERENCES public.product_variants(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  variant_name text,
  sku          text,
  price        numeric(10,2) NOT NULL DEFAULT 0,
  quantity     integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  image_url    text,
  line_total   numeric(10,2) NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_store_id ON public.order_items(store_id);

ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own store order items" ON public.order_items;
CREATE POLICY "Users can view own store order items"
  ON public.order_items FOR SELECT
  USING (store_id = (SELECT public.get_user_store_id()));

DROP POLICY IF EXISTS "Users can insert own store order items" ON public.order_items;
CREATE POLICY "Users can insert own store order items"
  ON public.order_items FOR INSERT
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

DROP POLICY IF EXISTS "Users can update own store order items" ON public.order_items;
CREATE POLICY "Users can update own store order items"
  ON public.order_items FOR UPDATE
  USING (store_id = (SELECT public.get_user_store_id()))
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

DROP POLICY IF EXISTS "Users can delete own store order items" ON public.order_items;
CREATE POLICY "Users can delete own store order items"
  ON public.order_items FOR DELETE
  USING (store_id = (SELECT public.get_user_store_id()));

-- Updated_at trigger for orders
DROP TRIGGER IF EXISTS set_orders_updated_at ON public.orders;
CREATE TRIGGER set_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
