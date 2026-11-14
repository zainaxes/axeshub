-- ==============================================================================
-- 034: AXES AGENT LOCAL EXECUTION - DEVICE REGISTRY & PAIRING CREDENTIALS
-- ==============================================================================

-- 1. Agent Devices Registry
CREATE TABLE IF NOT EXISTS public.agent_devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    device_name TEXT NOT NULL,
    platform TEXT NOT NULL DEFAULT 'unknown' CHECK (platform IN ('windows', 'macos', 'linux', 'unknown')),
    public_key TEXT NOT NULL,
    client_version TEXT NOT NULL DEFAULT '1.0.0',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disconnected', 'revoked')),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_authenticated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_devices_user_store ON public.agent_devices(user_id, store_id);
CREATE INDEX IF NOT EXISTS idx_agent_devices_status ON public.agent_devices(status);
ALTER TABLE public.agent_devices ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'agent_devices' AND policyname = 'Users can manage their own registered agent devices'
  ) THEN
    CREATE POLICY "Users can manage their own registered agent devices"
      ON public.agent_devices FOR ALL
      TO authenticated
      USING (
        user_id = auth.uid() OR public.user_has_store_access(store_id)
      )
      WITH CHECK (
        user_id = auth.uid() OR public.user_has_store_access(store_id)
      );
  END IF;
END $$;

-- 2. Agent Pairing Credentials (Short-lived 5-min single-use pairing secrets)
CREATE TABLE IF NOT EXISTS public.agent_pairing_credentials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    public_id TEXT NOT NULL UNIQUE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    secret_hash TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    device_id UUID REFERENCES public.agent_devices(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_pairing_public_id ON public.agent_pairing_credentials(public_id);
CREATE INDEX IF NOT EXISTS idx_agent_pairing_user_store ON public.agent_pairing_credentials(user_id, store_id);
ALTER TABLE public.agent_pairing_credentials ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'agent_pairing_credentials' AND policyname = 'Users can access their own pairing credentials'
  ) THEN
    CREATE POLICY "Users can access their own pairing credentials"
      ON public.agent_pairing_credentials FOR ALL
      TO authenticated
      USING (
        user_id = auth.uid() OR public.user_has_store_access(store_id)
      )
      WITH CHECK (
        user_id = auth.uid() OR public.user_has_store_access(store_id)
      );
  END IF;
END $$;

-- 3. Agent Device Sessions
CREATE TABLE IF NOT EXISTS public.agent_device_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id UUID NOT NULL REFERENCES public.agent_devices(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    session_token_hash TEXT NOT NULL,
    ws_ticket_hash TEXT,
    ws_ticket_expires_at TIMESTAMPTZ,
    ws_ticket_consumed_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_device_sessions_device ON public.agent_device_sessions(device_id);
CREATE INDEX IF NOT EXISTS idx_agent_device_sessions_ticket ON public.agent_device_sessions(ws_ticket_hash) WHERE is_active = TRUE;
ALTER TABLE public.agent_device_sessions ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'agent_device_sessions' AND policyname = 'Users can manage their device sessions'
  ) THEN
    CREATE POLICY "Users can manage their device sessions"
      ON public.agent_device_sessions FOR ALL
      TO authenticated
      USING (
        user_id = auth.uid() OR public.user_has_store_access(store_id)
      )
      WITH CHECK (
        user_id = auth.uid() OR public.user_has_store_access(store_id)
      );
  END IF;
END $$;
