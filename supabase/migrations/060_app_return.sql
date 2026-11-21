-- Migration 060: App Return (Self-Service Returns, RMA Numbers, Resolutions & Restock Dispositions)
-- Store-isolated, quantity-bounded, RMA audit tracking

-- 1. Return Policies
CREATE TABLE IF NOT EXISTS public.return_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  window_days INTEGER NOT NULL DEFAULT 30,
  allow_refund_original BOOLEAN NOT NULL DEFAULT true,
  allow_store_credit BOOLEAN NOT NULL DEFAULT true,
  allow_exchange BOOLEAN NOT NULL DEFAULT true,
  restocking_fee_cents INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(store_id)
);

-- 2. Return Cases (RMAs)
CREATE TABLE IF NOT EXISTS public.return_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  customer_id UUID REFERENCES public.customer_profiles(id) ON DELETE SET NULL,
  rma_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'requested', -- 'requested', 'approved', 'received', 'inspected', 'resolved', 'rejected'
  resolution_type TEXT NOT NULL DEFAULT 'store_credit', -- 'refund_to_original', 'store_credit', 'exchange'
  refund_amount_cents INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  customer_note TEXT,
  merchant_note TEXT,
  restock_disposition TEXT, -- 'restock', 'damaged', 'discard'
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(store_id, rma_number)
);

-- 3. Return Lines
CREATE TABLE IF NOT EXISTS public.return_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  case_id UUID NOT NULL REFERENCES public.return_cases(id) ON DELETE CASCADE,
  order_item_id UUID,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  reason_code TEXT NOT NULL, -- 'damaged', 'wrong_item', 'wrong_size', 'not_as_described', 'changed_mind'
  item_condition TEXT NOT NULL DEFAULT 'opened', -- 'unopened', 'opened', 'defective'
  unit_price_cents INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 4. Return Lifecycle Events (Audit Ledger)
CREATE TABLE IF NOT EXISTS public.return_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  case_id UUID NOT NULL REFERENCES public.return_cases(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  actor_id UUID,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_return_cases_store_status ON public.return_cases(store_id, status);
CREATE INDEX IF NOT EXISTS idx_return_cases_rma ON public.return_cases(store_id, rma_number);
CREATE INDEX IF NOT EXISTS idx_return_lines_case ON public.return_lines(case_id);
CREATE INDEX IF NOT EXISTS idx_return_events_case ON public.return_events(case_id, created_at);

-- Enable Row Level Security
ALTER TABLE public.return_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.return_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.return_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.return_events ENABLE ROW LEVEL SECURITY;

-- Store access policies
CREATE POLICY "Store staff can manage return_policies"
  ON public.return_policies FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage return_cases"
  ON public.return_cases FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage return_lines"
  ON public.return_lines FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage return_events"
  ON public.return_events FOR ALL
  USING (public.user_has_store_access(store_id));
