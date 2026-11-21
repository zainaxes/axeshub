-- Migration 041: App Market Foundation
-- Per-store app installations, audit ledger, and event subscriptions with strict store isolation.

CREATE TABLE IF NOT EXISTS public.store_app_installations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  app_slug VARCHAR(64) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'installed', -- 'not_installed', 'installing', 'installed', 'install_failed', 'uninstalling'
  installed_version VARCHAR(32) NOT NULL DEFAULT '1.0.0',
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  installed_by UUID,
  error_message TEXT,
  installed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_store_app UNIQUE (store_id, app_slug)
);

CREATE INDEX IF NOT EXISTS idx_store_app_installations_store ON public.store_app_installations(store_id);
CREATE INDEX IF NOT EXISTS idx_store_app_installations_active ON public.store_app_installations(store_id, app_slug) WHERE status = 'installed';

CREATE TABLE IF NOT EXISTS public.app_audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  app_slug VARCHAR(64) NOT NULL,
  action VARCHAR(64) NOT NULL, -- 'install', 'uninstall', 'update', 'configure', 'activate', 'deactivate'
  actor_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_app_audit_events_store ON public.app_audit_events(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_app_audit_events_app ON public.app_audit_events(store_id, app_slug);

CREATE TABLE IF NOT EXISTS public.app_event_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  app_slug VARCHAR(64) NOT NULL,
  event_type VARCHAR(128) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_store_app_event UNIQUE (store_id, app_slug, event_type)
);

CREATE INDEX IF NOT EXISTS idx_app_event_subscriptions_lookup ON public.app_event_subscriptions(store_id, event_type) WHERE is_active = TRUE;

ALTER TABLE public.store_app_installations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_event_subscriptions ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'store_app_installations_isolation' AND tablename = 'store_app_installations') THEN
    CREATE POLICY store_app_installations_isolation ON public.store_app_installations
      FOR ALL
      USING (user_has_store_access(store_id))
      WITH CHECK (user_has_store_access(store_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'app_audit_events_isolation' AND tablename = 'app_audit_events') THEN
    CREATE POLICY app_audit_events_isolation ON public.app_audit_events
      FOR ALL
      USING (user_has_store_access(store_id))
      WITH CHECK (user_has_store_access(store_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'app_event_subscriptions_isolation' AND tablename = 'app_event_subscriptions') THEN
    CREATE POLICY app_event_subscriptions_isolation ON public.app_event_subscriptions
      FOR ALL
      USING (user_has_store_access(store_id))
      WITH CHECK (user_has_store_access(store_id));
  END IF;
END $$;
