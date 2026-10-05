-- Migration 013: Upsell Offers and Bundle Deals
-- Production-ready schema for native cross-sells, post-purchase and checkout upsells

CREATE TABLE IF NOT EXISTS public.upsell_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  offer_type text NOT NULL CHECK (offer_type IN ('product_addon', 'checkout_bump', 'frequently_bought_together')),
  trigger_product_id uuid REFERENCES public.products(id) ON DELETE CASCADE,
  offer_product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  discount_type text NOT NULL CHECK (discount_type IN ('percentage', 'fixed', 'none')),
  discount_value numeric(10,2) NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  impressions_count integer NOT NULL DEFAULT 0,
  conversions_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_upsell_offers_store ON public.upsell_offers(store_id);
CREATE INDEX IF NOT EXISTS idx_upsell_offers_trigger ON public.upsell_offers(trigger_product_id);
CREATE INDEX IF NOT EXISTS idx_upsell_offers_active ON public.upsell_offers(is_active) WHERE is_active = true;

ALTER TABLE public.upsell_offers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access on upsell_offers" ON public.upsell_offers;
CREATE POLICY "Service role full access on upsell_offers"
  ON public.upsell_offers FOR ALL
  USING (true)
  WITH CHECK (true);
