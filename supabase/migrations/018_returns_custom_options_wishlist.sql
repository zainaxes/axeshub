-- Migration 018: Customer Returns & Exchanges Portal, Custom Product Options, and Wishlists
-- Zero-investment native replacements for Loop Returns, Infinite Options, and Wishlist Plus

-- 1. Returns & Exchanges Table (Loop Returns Replacement)
CREATE TABLE IF NOT EXISTS public.order_returns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  order_code text NOT NULL,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  request_type text NOT NULL CHECK (request_type IN ('refund', 'exchange', 'store_credit')),
  reason text NOT NULL CHECK (reason IN ('defective_or_damaged', 'wrong_item_received', 'size_fit_issue', 'not_as_described', 'changed_mind')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'completed')),
  customer_notes text,
  merchant_notes text,
  items_json jsonb NOT NULL DEFAULT '[]'::jsonb, -- [{ product_id, product_name, variant_name, quantity, reason }]
  exchange_item_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_order_returns_store ON public.order_returns(store_id);
CREATE INDEX IF NOT EXISTS idx_order_returns_order ON public.order_returns(order_id);
CREATE INDEX IF NOT EXISTS idx_order_returns_status ON public.order_returns(store_id, status);

ALTER TABLE public.order_returns ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role full access on order_returns" ON public.order_returns;
CREATE POLICY "Service role full access on order_returns"
  ON public.order_returns FOR ALL
  USING (true)
  WITH CHECK (true);

-- 2. Custom Product Options & File Uploads (Infinite Options Replacement)
-- Allows text inputs, dropdowns, and file upload fields on products
ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS custom_fields jsonb DEFAULT '[]'::jsonb;
-- e.g. [{ id: "engraving_text", label: "Custom Name / Engraving", type: "text", required: true, max_length: 30 }]

-- Extend order_items with custom attributes filled by customer during checkout
ALTER TABLE public.order_items
ADD COLUMN IF NOT EXISTS custom_attributes jsonb DEFAULT '{}'::jsonb;

-- 3. Customer Wishlists (Wishlist Plus Replacement)
CREATE TABLE IF NOT EXISTS public.customer_wishlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  customer_id uuid REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
  guest_token text, -- for guest shoppers before registration
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(store_id, customer_id, product_id),
  UNIQUE(store_id, guest_token, product_id)
);

CREATE INDEX IF NOT EXISTS idx_customer_wishlists_store ON public.customer_wishlists(store_id);
CREATE INDEX IF NOT EXISTS idx_customer_wishlists_customer ON public.customer_wishlists(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_wishlists_guest ON public.customer_wishlists(guest_token);

ALTER TABLE public.customer_wishlists ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role full access on customer_wishlists" ON public.customer_wishlists;
CREATE POLICY "Service role full access on customer_wishlists"
  ON public.customer_wishlists FOR ALL
  USING (true)
  WITH CHECK (true);
