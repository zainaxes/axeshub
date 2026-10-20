-- zainaxes Engine: Centralized Telemetry, Error Logging & Notifications Schema

-- ============================================================
-- 0. HELPER FUNCTION: is_super_admin()
-- ============================================================
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    (SELECT (auth.jwt() ->> 'email') = 'admin@zainaxes.studio'),
    false
  );
$$;

-- ============================================================
-- 1. STORE ERRORS TABLE (Centralized Telemetry Feed)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.store_errors (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id     uuid REFERENCES public.stores(id) ON DELETE CASCADE,
  store_slug   text NOT NULL,
  error_type   text NOT NULL,
  message      text NOT NULL,
  stack_trace  text,
  page_url     text,
  user_agent   text,
  severity     text NOT NULL DEFAULT 'warning' CHECK (severity IN ('info', 'warning', 'critical')),
  is_resolved  boolean NOT NULL DEFAULT false,
  resolved_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_store_errors_store_id ON public.store_errors(store_id);
CREATE INDEX IF NOT EXISTS idx_store_errors_created ON public.store_errors(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_store_errors_resolved ON public.store_errors(is_resolved);

ALTER TABLE public.store_errors ENABLE ROW LEVEL SECURITY;

-- Allow public insertion for client telemetry beacons
DROP POLICY IF EXISTS "Public can insert store error beacons" ON public.store_errors;
CREATE POLICY "Public can insert store error beacons"
  ON public.store_errors FOR INSERT
  WITH CHECK (true);

-- Store owners and super admins can view errors
DROP POLICY IF EXISTS "Users can view own store errors" ON public.store_errors;
CREATE POLICY "Users can view own store errors"
  ON public.store_errors FOR SELECT
  USING (
    store_id = (SELECT public.get_user_store_id())
    OR (SELECT public.is_super_admin())
  );

-- Store owners and super admins can update/resolve errors
DROP POLICY IF EXISTS "Users can update own store errors" ON public.store_errors;
CREATE POLICY "Users can update own store errors"
  ON public.store_errors FOR UPDATE
  USING (
    store_id = (SELECT public.get_user_store_id())
    OR (SELECT public.is_super_admin())
  )
  WITH CHECK (
    store_id = (SELECT public.get_user_store_id())
    OR (SELECT public.is_super_admin())
  );

-- ============================================================
-- 2. STORE NOTIFICATIONS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.store_notifications (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id     uuid REFERENCES public.stores(id) ON DELETE CASCADE,
  title        text NOT NULL,
  message      text NOT NULL,
  type         text NOT NULL DEFAULT 'info' CHECK (type IN ('order_created', 'lead_captured', 'system_error', 'low_stock', 'info')),
  link         text,
  is_read      boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_store_notifications_store_id ON public.store_notifications(store_id);
CREATE INDEX IF NOT EXISTS idx_store_notifications_created ON public.store_notifications(store_id, created_at DESC);

ALTER TABLE public.store_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own store notifications" ON public.store_notifications;
CREATE POLICY "Users can view own store notifications"
  ON public.store_notifications FOR SELECT
  USING (
    store_id = (SELECT public.get_user_store_id())
    OR (SELECT public.is_super_admin())
  );

DROP POLICY IF EXISTS "Users can update own store notifications" ON public.store_notifications;
CREATE POLICY "Users can update own store notifications"
  ON public.store_notifications FOR UPDATE
  USING (
    store_id = (SELECT public.get_user_store_id())
    OR (SELECT public.is_super_admin())
  );
