-- Migration 057: App Signal (Browser Web Push Notifications, VAPID Keys & Delivery Logs)
-- Store-isolated, compliant opt-in, endpoint rotation, delivery auditing

-- 1. Push Application Config (Store VAPID Keys & Policies)
CREATE TABLE IF NOT EXISTS public.push_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  vapid_public_key TEXT NOT NULL,
  vapid_private_key TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  quiet_hours_start TIME,
  quiet_hours_end TIME,
  max_notifications_per_day INTEGER NOT NULL DEFAULT 3,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(store_id)
);

-- 2. Push Subscriptions
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES public.customer_profiles(id) ON DELETE SET NULL,
  endpoint TEXT NOT NULL,
  p256dh_key TEXT NOT NULL,
  auth_secret TEXT NOT NULL,
  user_agent TEXT,
  status TEXT NOT NULL DEFAULT 'active', -- 'active', 'expired', 'unsubscribed'
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(store_id, endpoint)
);

-- 3. Push Notification Campaigns
CREATE TABLE IF NOT EXISTS public.push_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  target_url TEXT NOT NULL DEFAULT '/',
  icon_url TEXT,
  segment_id UUID REFERENCES public.customer_segments(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'draft', -- 'draft', 'scheduled', 'sending', 'completed', 'paused'
  scheduled_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  total_targeted INTEGER NOT NULL DEFAULT 0,
  total_sent INTEGER NOT NULL DEFAULT 0,
  total_clicked INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 4. Push Delivery Attempts (Audit log of pushes dispatched to browser push services)
CREATE TABLE IF NOT EXISTS public.push_delivery_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  campaign_id UUID NOT NULL REFERENCES public.push_campaigns(id) ON DELETE CASCADE,
  subscription_id UUID NOT NULL REFERENCES public.push_subscriptions(id) ON DELETE CASCADE,
  status TEXT NOT NULL, -- 'delivered', 'failed_expired', 'failed_network'
  http_status INTEGER,
  error_message TEXT,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 5. Push Telemetry Events (Click & engagement tracking)
CREATE TABLE IF NOT EXISTS public.push_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES public.push_subscriptions(id) ON DELETE CASCADE,
  campaign_id UUID REFERENCES public.push_campaigns(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL, -- 'click', 'dismiss', 'permission_granted'
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_store ON public.push_subscriptions(store_id, status);
CREATE INDEX IF NOT EXISTS idx_push_campaigns_store ON public.push_campaigns(store_id, status);
CREATE INDEX IF NOT EXISTS idx_push_delivery_attempts_camp ON public.push_delivery_attempts(campaign_id, status);
CREATE INDEX IF NOT EXISTS idx_push_events_store ON public.push_events(store_id, event_type);

-- Enable Row Level Security
ALTER TABLE public.push_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_delivery_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_events ENABLE ROW LEVEL SECURITY;

-- Store access policies
CREATE POLICY "Store staff can manage push_configs"
  ON public.push_configs FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage push_subscriptions"
  ON public.push_subscriptions FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage push_campaigns"
  ON public.push_campaigns FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage push_delivery_attempts"
  ON public.push_delivery_attempts FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage push_events"
  ON public.push_events FOR ALL
  USING (public.user_has_store_access(store_id));
