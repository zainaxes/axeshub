-- zainaxes Engine: Enterprise Shopify Replacement Schema
-- Adds Coupons, Abandoned Checkout Tracking, and Courier Logistics metadata.

-- ============================================================
-- 1. ENHANCE ORDERS TABLE (Courier & Discount Metadata)
-- ============================================================
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS coupon_code text;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS courier_booking_id text;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS courier_label_url text;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS courier_status text DEFAULT 'booked';

-- ============================================================
-- 2. COUPONS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.coupons (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id         uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  code             text NOT NULL,
  discount_type    text NOT NULL CHECK (discount_type IN ('percentage', 'fixed', 'free_shipping')),
  discount_value   numeric(10,2) NOT NULL CHECK (discount_value > 0),
  min_order_amount numeric(10,2) NOT NULL DEFAULT 0,
  usage_limit      integer,
  times_used       integer NOT NULL DEFAULT 0,
  is_active        boolean NOT NULL DEFAULT true,
  expires_at       timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (store_id, code)
);

CREATE INDEX IF NOT EXISTS idx_coupons_store_id ON public.coupons(store_id);
CREATE INDEX IF NOT EXISTS idx_coupons_store_code ON public.coupons(store_id, code);

ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own store coupons" ON public.coupons;
CREATE POLICY "Users can view own store coupons"
  ON public.coupons FOR SELECT
  USING (store_id = (SELECT public.get_user_store_id()));

DROP POLICY IF EXISTS "Users can insert own store coupons" ON public.coupons;
CREATE POLICY "Users can insert own store coupons"
  ON public.coupons FOR INSERT
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

DROP POLICY IF EXISTS "Users can update own store coupons" ON public.coupons;
CREATE POLICY "Users can update own store coupons"
  ON public.coupons FOR UPDATE
  USING (store_id = (SELECT public.get_user_store_id()))
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

DROP POLICY IF EXISTS "Users can delete own store coupons" ON public.coupons;
CREATE POLICY "Users can delete own store coupons"
  ON public.coupons FOR DELETE
  USING (store_id = (SELECT public.get_user_store_id()));

-- ============================================================
-- 3. ABANDONED CHECKOUTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.abandoned_checkouts (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id       uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  customer_name  text,
  customer_phone text NOT NULL,
  cart_items     jsonb NOT NULL DEFAULT '[]'::jsonb,
  subtotal       numeric(10,2) NOT NULL DEFAULT 0,
  recovered      boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_abandoned_checkouts_store_id ON public.abandoned_checkouts(store_id);
CREATE INDEX IF NOT EXISTS idx_abandoned_checkouts_created ON public.abandoned_checkouts(store_id, created_at DESC);

ALTER TABLE public.abandoned_checkouts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own store abandoned checkouts" ON public.abandoned_checkouts;
CREATE POLICY "Users can view own store abandoned checkouts"
  ON public.abandoned_checkouts FOR SELECT
  USING (store_id = (SELECT public.get_user_store_id()));

DROP POLICY IF EXISTS "Users can insert own store abandoned checkouts" ON public.abandoned_checkouts;
CREATE POLICY "Users can insert own store abandoned checkouts"
  ON public.abandoned_checkouts FOR INSERT
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

DROP POLICY IF EXISTS "Users can update own store abandoned checkouts" ON public.abandoned_checkouts;
CREATE POLICY "Users can update own store abandoned checkouts"
  ON public.abandoned_checkouts FOR UPDATE
  USING (store_id = (SELECT public.get_user_store_id()))
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

DROP POLICY IF EXISTS "Users can delete own store abandoned checkouts" ON public.abandoned_checkouts;
CREATE POLICY "Users can delete own store abandoned checkouts"
  ON public.abandoned_checkouts FOR DELETE
  USING (store_id = (SELECT public.get_user_store_id()));

-- Updated_at triggers
DROP TRIGGER IF EXISTS set_coupons_updated_at ON public.coupons;
CREATE TRIGGER set_coupons_updated_at
  BEFORE UPDATE ON public.coupons
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_abandoned_checkouts_updated_at ON public.abandoned_checkouts;
CREATE TRIGGER set_abandoned_checkouts_updated_at
  BEFORE UPDATE ON public.abandoned_checkouts
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
