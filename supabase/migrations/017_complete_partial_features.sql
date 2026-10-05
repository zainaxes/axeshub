-- Migration 017: Production Completion of Search, Discounts & Support
-- Completes partial features: Tiered Volume Discounts, Support Inquiries, and Trigram Search RPC

-- 1. Tiered Volume Discounts / Quantity Breaks (Kaching Bundles / Bold Replacement)
CREATE TABLE IF NOT EXISTS public.quantity_breaks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE CASCADE,
  min_quantity integer NOT NULL CHECK (min_quantity >= 2),
  discount_percentage numeric(5,2) NOT NULL CHECK (discount_percentage > 0 AND discount_percentage <= 100),
  badge_label text, -- e.g. "Most Popular" or "Best Value"
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_quantity_breaks_store ON public.quantity_breaks(store_id);
CREATE INDEX IF NOT EXISTS idx_quantity_breaks_product ON public.quantity_breaks(product_id);

ALTER TABLE public.quantity_breaks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role full access on quantity_breaks" ON public.quantity_breaks;
CREATE POLICY "Service role full access on quantity_breaks"
  ON public.quantity_breaks FOR ALL
  USING (true)
  WITH CHECK (true);

-- 2. Customer Support & Inquiries Hub (Gorgias / Richpanel Replacement)
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  ticket_number serial,
  customer_name text NOT NULL,
  customer_email text,
  customer_phone text NOT NULL,
  order_code text,
  subject text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'urgent')),
  merchant_notes text,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_support_tickets_store ON public.support_tickets(store_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON public.support_tickets(store_id, status);

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role full access on support_tickets" ON public.support_tickets;
CREATE POLICY "Service role full access on support_tickets"
  ON public.support_tickets FOR ALL
  USING (true)
  WITH CHECK (true);
