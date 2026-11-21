-- Migration 059: App Trace (Branded Shipment Tracking, Milestones & Delivery Updates)
-- Store-isolated, monotonic status progression, carrier-confirmed vs manual tracking

-- 1. Carrier Configs
CREATE TABLE IF NOT EXISTS public.carrier_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  carrier_code TEXT NOT NULL, -- 'dhl', 'fedex', 'ups', 'usps', 'royal_mail', 'custom'
  carrier_name TEXT NOT NULL,
  tracking_url_template TEXT, -- e.g. 'https://www.dhl.com/en/express/tracking.html?AWB={TRACKING_NUMBER}'
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(store_id, carrier_code)
);

-- 2. Shipments
CREATE TABLE IF NOT EXISTS public.shipments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  tracking_number TEXT NOT NULL,
  carrier_name TEXT NOT NULL,
  carrier_code TEXT,
  tracking_url TEXT,
  status TEXT NOT NULL DEFAULT 'label_created', -- 'label_created', 'in_transit', 'out_for_delivery', 'delivered', 'exception', 'failed_attempt'
  estimated_delivery_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  is_carrier_confirmed BOOLEAN NOT NULL DEFAULT false,
  recipient_city TEXT,
  recipient_country TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(store_id, tracking_number)
);

-- 3. Shipment Items (Partial or multi-parcel fulfillments)
CREATE TABLE IF NOT EXISTS public.shipment_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  shipment_id UUID NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 4. Tracking Events (Append-only shipment milestones)
CREATE TABLE IF NOT EXISTS public.tracking_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  shipment_id UUID NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  status TEXT NOT NULL, -- Status at time of event
  location TEXT,
  message TEXT NOT NULL,
  event_time TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  source TEXT NOT NULL DEFAULT 'merchant_manual', -- 'carrier_webhook', 'merchant_manual'
  raw_payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_shipments_store_status ON public.shipments(store_id, status);
CREATE INDEX IF NOT EXISTS idx_shipments_store_order ON public.shipments(store_id, order_id);
CREATE INDEX IF NOT EXISTS idx_tracking_events_shipment ON public.tracking_events(shipment_id, event_time DESC);

-- Enable Row Level Security
ALTER TABLE public.carrier_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipment_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracking_events ENABLE ROW LEVEL SECURITY;

-- Store access policies
CREATE POLICY "Store staff can manage carrier_configs"
  ON public.carrier_configs FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage shipments"
  ON public.shipments FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage shipment_items"
  ON public.shipment_items FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage tracking_events"
  ON public.tracking_events FOR ALL
  USING (public.user_has_store_access(store_id));
