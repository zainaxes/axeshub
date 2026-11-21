-- Migration 063: Pulse App (Advanced Performance Analytics, Canonical Funnels, Financial Metrics)

CREATE TABLE IF NOT EXISTS public.pulse_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  event_name TEXT NOT NULL,
  session_id TEXT NOT NULL,
  customer_id UUID REFERENCES public.customer_profiles(id) ON DELETE SET NULL,
  idempotency_key TEXT,
  url_path TEXT,
  referrer TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  properties JSONB DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_pulse_events_idempotency UNIQUE (store_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS public.pulse_daily_store (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  visitors_count INTEGER NOT NULL DEFAULT 0,
  sessions_count INTEGER NOT NULL DEFAULT 0,
  product_views_count INTEGER NOT NULL DEFAULT 0,
  add_to_cart_count INTEGER NOT NULL DEFAULT 0,
  checkouts_started_count INTEGER NOT NULL DEFAULT 0,
  orders_count INTEGER NOT NULL DEFAULT 0,
  gross_sales_cents BIGINT NOT NULL DEFAULT 0,
  discounts_cents BIGINT NOT NULL DEFAULT 0,
  shipping_cents BIGINT NOT NULL DEFAULT 0,
  taxes_cents BIGINT NOT NULL DEFAULT 0,
  refunds_cents BIGINT NOT NULL DEFAULT 0,
  net_sales_cents BIGINT NOT NULL DEFAULT 0,
  estimated_cogs_cents BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_pulse_daily_store_date UNIQUE (store_id, date)
);

CREATE TABLE IF NOT EXISTS public.pulse_attribution_touches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  touch_type TEXT NOT NULL CHECK (touch_type IN ('first_touch', 'last_touch')),
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  referrer TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.pulse_cost_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  default_cogs_percent INTEGER NOT NULL DEFAULT 30,
  shipping_cost_buffer_cents INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_pulse_cost_configs_store UNIQUE (store_id)
);

CREATE INDEX IF NOT EXISTS idx_pulse_events_store_time ON public.pulse_events(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pulse_events_store_name ON public.pulse_events(store_id, event_name);
CREATE INDEX IF NOT EXISTS idx_pulse_daily_store_date ON public.pulse_daily_store(store_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_pulse_attribution_order ON public.pulse_attribution_touches(store_id, order_id);

ALTER TABLE public.pulse_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pulse_daily_store ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pulse_attribution_touches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pulse_cost_configs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Pulse events merchant access" ON public.pulse_events
  FOR ALL TO authenticated
  USING (public.user_has_store_access(store_id))
  WITH CHECK (public.user_has_store_access(store_id));

CREATE POLICY "Pulse daily store merchant access" ON public.pulse_daily_store
  FOR ALL TO authenticated
  USING (public.user_has_store_access(store_id))
  WITH CHECK (public.user_has_store_access(store_id));

CREATE POLICY "Pulse attribution touches merchant access" ON public.pulse_attribution_touches
  FOR ALL TO authenticated
  USING (public.user_has_store_access(store_id))
  WITH CHECK (public.user_has_store_access(store_id));

CREATE POLICY "Pulse cost configs merchant access" ON public.pulse_cost_configs
  FOR ALL TO authenticated
  USING (public.user_has_store_access(store_id))
  WITH CHECK (public.user_has_store_access(store_id));
