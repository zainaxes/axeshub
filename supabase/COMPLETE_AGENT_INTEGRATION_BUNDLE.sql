-- ==============================================================================
-- PREREQUISITE: STORE ROLES, PERMISSIONS & STORE STAFF (ALL WITH EXPLICIT RLS)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.store_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    scope TEXT NOT NULL DEFAULT 'point_of_sale' CHECK (scope IN ('point_of_sale', 'store', 'organization')),
    grant_manager_approval BOOLEAN NOT NULL DEFAULT FALSE,
    is_system BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_store_role_name UNIQUE (store_id, name)
);

CREATE INDEX IF NOT EXISTS idx_store_roles_store ON public.store_roles (store_id);
ALTER TABLE public.store_roles ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'store_roles' AND policyname = 'Store staff can view roles within their store'
  ) THEN
    CREATE POLICY "Store staff can view roles within their store"
      ON public.store_roles FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND store_id = store_roles.store_id
        )
      );
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.store_role_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role_id UUID NOT NULL REFERENCES public.store_roles(id) ON DELETE CASCADE,
    permission_key TEXT NOT NULL,
    requires_manager_approval BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_role_perm UNIQUE (role_id, permission_key)
);

CREATE INDEX IF NOT EXISTS idx_role_perms_role ON public.store_role_permissions (role_id);
CREATE INDEX IF NOT EXISTS idx_role_perms_key ON public.store_role_permissions (permission_key);
ALTER TABLE public.store_role_permissions ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'store_role_permissions' AND policyname = 'Store staff can view role permissions'
  ) THEN
    CREATE POLICY "Store staff can view role permissions"
      ON public.store_role_permissions FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.store_roles sr
          JOIN public.profiles p ON p.store_id = sr.store_id
          WHERE sr.id = store_role_permissions.role_id AND p.user_id = auth.uid()
        )
      );
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.store_staff (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    email TEXT NOT NULL,
    user_type TEXT NOT NULL DEFAULT 'admin' CHECK (user_type IN ('admin', 'pos')),
    role_id UUID REFERENCES public.store_roles(id) ON DELETE SET NULL,
    secure_signin_required BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'invited', 'suspended')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_store_staff_email UNIQUE (store_id, email)
);

CREATE INDEX IF NOT EXISTS idx_store_staff_store ON public.store_staff (store_id);
CREATE INDEX IF NOT EXISTS idx_store_staff_user ON public.store_staff (user_id);
ALTER TABLE public.store_staff ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'store_staff' AND policyname = 'Store staff can view staff within their store'
  ) THEN
    CREATE POLICY "Store staff can view staff within their store"
      ON public.store_staff FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND store_id = store_staff.store_id
        ) OR user_id = auth.uid()
      );
  END IF;
END $$;

-- ==============================================================================
-- 1. AXES AGENT CONVERSATIONS & CHANNELS (MIGRATION 032)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.axes_agent_conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    title TEXT NOT NULL DEFAULT 'New Conversation',
    model TEXT NOT NULL DEFAULT 'gemini-1.5-flash',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_axes_agent_conv_store ON public.axes_agent_conversations(store_id);
CREATE INDEX IF NOT EXISTS idx_axes_agent_conv_user ON public.axes_agent_conversations(user_id);
ALTER TABLE public.axes_agent_conversations ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'axes_agent_conversations' AND policyname = 'Users can view their store agent conversations'
  ) THEN
    CREATE POLICY "Users can view their store agent conversations"
      ON public.axes_agent_conversations FOR ALL
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND store_id = axes_agent_conversations.store_id
        ) OR user_id = auth.uid()
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND store_id = axes_agent_conversations.store_id
        ) OR user_id = auth.uid()
      );
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.axes_agent_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES public.axes_agent_conversations(id) ON DELETE CASCADE,
    sender TEXT NOT NULL CHECK (sender IN ('user', 'assistant', 'system')),
    content TEXT NOT NULL,
    thought_process TEXT,
    actions_taken JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_axes_agent_msg_conv ON public.axes_agent_messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_axes_agent_msg_created ON public.axes_agent_messages(created_at ASC);
ALTER TABLE public.axes_agent_messages ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'axes_agent_messages' AND policyname = 'Users can access messages for their conversations'
  ) THEN
    CREATE POLICY "Users can access messages for their conversations"
      ON public.axes_agent_messages FOR ALL
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.axes_agent_conversations c
          WHERE c.id = axes_agent_messages.conversation_id AND (
            c.user_id = auth.uid() OR EXISTS (
              SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND store_id = c.store_id
            )
          )
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.axes_agent_conversations c
          WHERE c.id = axes_agent_messages.conversation_id AND (
            c.user_id = auth.uid() OR EXISTS (
              SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND store_id = c.store_id
            )
          )
        )
      );
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.axes_agent_automations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    trigger_type TEXT NOT NULL,
    trigger_config JSONB NOT NULL DEFAULT '{}'::jsonb,
    action_type TEXT NOT NULL,
    action_config JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_triggered_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_axes_agent_auto_store ON public.axes_agent_automations(store_id);
ALTER TABLE public.axes_agent_automations ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'axes_agent_automations' AND policyname = 'Store owners manage automations'
  ) THEN
    CREATE POLICY "Store owners manage automations"
      ON public.axes_agent_automations FOR ALL
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND store_id = axes_agent_automations.store_id
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND store_id = axes_agent_automations.store_id
        )
      );
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.axes_agent_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'warning', 'critical', 'success')),
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    action_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_axes_agent_notif_store ON public.axes_agent_notifications(store_id);
ALTER TABLE public.axes_agent_notifications ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'axes_agent_notifications' AND policyname = 'Store owners read notifications'
  ) THEN
    CREATE POLICY "Store owners read notifications"
      ON public.axes_agent_notifications FOR ALL
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND store_id = axes_agent_notifications.store_id
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND store_id = axes_agent_notifications.store_id
        )
      );
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.axes_agent_settings (
    store_id UUID PRIMARY KEY REFERENCES public.stores(id) ON DELETE CASCADE,
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    preferred_model TEXT NOT NULL DEFAULT 'gemini-1.5-flash',
    autonomous_actions BOOLEAN NOT NULL DEFAULT FALSE,
    daily_spend_limit NUMERIC(10,2) DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.axes_agent_settings ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'axes_agent_settings' AND policyname = 'Store owners manage agent settings'
  ) THEN
    CREATE POLICY "Store owners manage agent settings"
      ON public.axes_agent_settings FOR ALL
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND store_id = axes_agent_settings.store_id
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND store_id = axes_agent_settings.store_id
        )
      );
  END IF;
END $$;

-- ==============================================================================
-- 2. AXES AGENT V2 RUNTIME, ENCRYPTED CREDENTIALS, RUNS & LEDGER (MIGRATION 033)
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.user_has_store_access(p_store_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE user_id = (SELECT auth.uid()) AND store_id = p_store_id
  )
  OR EXISTS (
    SELECT 1 FROM public.store_staff
    WHERE user_id = (SELECT auth.uid()) AND store_id = p_store_id AND status = 'active'
  );
$$;

CREATE TABLE IF NOT EXISTS public.agent_provider_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  provider_id TEXT NOT NULL CHECK (provider_id IN ('gemini', 'openai', 'anthropic', 'openrouter', 'custom')),
  encrypted_key TEXT NOT NULL,
  iv TEXT NOT NULL,
  auth_tag TEXT NOT NULL,
  key_hint TEXT NOT NULL DEFAULT '',
  custom_base_url TEXT NOT NULL DEFAULT '',
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  last_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (store_id, provider_id)
);

CREATE INDEX IF NOT EXISTS idx_agent_creds_store_provider
  ON public.agent_provider_credentials (store_id, provider_id)
  WHERE is_revoked = FALSE;

ALTER TABLE public.agent_provider_credentials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "No direct client read on agent_provider_credentials" ON public.agent_provider_credentials;
CREATE POLICY "No direct client read on agent_provider_credentials"
  ON public.agent_provider_credentials FOR SELECT
  TO authenticated
  USING (FALSE);

CREATE TABLE IF NOT EXISTS public.agent_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.axes_agent_conversations(id) ON DELETE SET NULL,
  user_id UUID NOT NULL,
  provider_id TEXT NOT NULL,
  model_id TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'auto' CHECK (mode IN ('turbo', 'auto', 'review', 'default')),
  reasoning_level TEXT NOT NULL DEFAULT 'medium' CHECK (reasoning_level IN ('low', 'medium', 'high')),
  status TEXT NOT NULL DEFAULT 'queued' CHECK (
    status IN ('queued', 'running', 'waiting_approval', 'completed', 'failed', 'cancelled')
  ),
  goal TEXT NOT NULL DEFAULT '',
  plan_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  checkpoint_json JSONB,
  pending_approval_json JSONB,
  tool_history_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  final_reply TEXT NOT NULL DEFAULT '',
  cancel_requested BOOLEAN NOT NULL DEFAULT FALSE,
  max_iterations INTEGER NOT NULL DEFAULT 10,
  iterations_used INTEGER NOT NULL DEFAULT 0,
  max_tokens_budget INTEGER NOT NULL DEFAULT 250000,
  max_cost_usd NUMERIC(12, 6) NOT NULL DEFAULT 5.000000,
  error_message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_runs_store_status
  ON public.agent_runs (store_id, status, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_agent_runs_conversation
  ON public.agent_runs (conversation_id, started_at DESC);

ALTER TABLE public.agent_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Store members can access own agent runs" ON public.agent_runs;
CREATE POLICY "Store members can access own agent runs"
  ON public.agent_runs FOR ALL
  TO authenticated
  USING (public.user_has_store_access(store_id))
  WITH CHECK (public.user_has_store_access(store_id));

CREATE TABLE IF NOT EXISTS public.agent_run_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES public.agent_runs(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  seq INTEGER NOT NULL,
  event_type TEXT NOT NULL,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (run_id, seq)
);

CREATE INDEX IF NOT EXISTS idx_agent_run_events_run_seq
  ON public.agent_run_events (run_id, seq ASC);

ALTER TABLE public.agent_run_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Store members can read own agent run events" ON public.agent_run_events;
CREATE POLICY "Store members can read own agent run events"
  ON public.agent_run_events FOR ALL
  TO authenticated
  USING (public.user_has_store_access(store_id))
  WITH CHECK (public.user_has_store_access(store_id));

CREATE TABLE IF NOT EXISTS public.agent_usage_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES public.agent_runs(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  provider_id TEXT NOT NULL,
  model_id TEXT NOT NULL,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  cached_input_tokens INTEGER NOT NULL DEFAULT 0,
  cache_write_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  reasoning_tokens INTEGER NOT NULL DEFAULT 0,
  total_tokens INTEGER NOT NULL DEFAULT 0,
  estimated_cost_usd NUMERIC(12, 6) NOT NULL DEFAULT 0,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  usage_source TEXT NOT NULL DEFAULT 'provider_reported' CHECK (
    usage_source IN ('provider_reported', 'estimated')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_usage_store_created
  ON public.agent_usage_ledger (store_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_agent_usage_run
  ON public.agent_usage_ledger (run_id);

ALTER TABLE public.agent_usage_ledger ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Store members can view own agent usage ledger" ON public.agent_usage_ledger;
CREATE POLICY "Store members can view own agent usage ledger"
  ON public.agent_usage_ledger FOR ALL
  TO authenticated
  USING (public.user_has_store_access(store_id))
  WITH CHECK (public.user_has_store_access(store_id));

CREATE TABLE IF NOT EXISTS public.agent_store_profiles (
  store_id UUID PRIMARY KEY REFERENCES public.stores(id) ON DELETE CASCADE,
  business_models TEXT[] NOT NULL DEFAULT ARRAY['b2c_ecommerce']::TEXT[],
  enabled_features TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  primary_currency TEXT NOT NULL DEFAULT 'PKR',
  jurisdictions TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  profile_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.agent_store_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Store members can manage own agent store profile" ON public.agent_store_profiles;
CREATE POLICY "Store members can manage own agent store profile"
  ON public.agent_store_profiles FOR ALL
  TO authenticated
  USING (public.user_has_store_access(store_id))
  WITH CHECK (public.user_has_store_access(store_id));

CREATE TABLE IF NOT EXISTS public.agent_memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  scope TEXT NOT NULL DEFAULT 'store' CHECK (scope IN ('store', 'catalog', 'operations', 'builder', 'research', 'coding')),
  memory_key TEXT NOT NULL,
  value_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  source TEXT NOT NULL DEFAULT 'agent_verified',
  confidence NUMERIC(3, 2) NOT NULL DEFAULT 1.00,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (store_id, scope, memory_key)
);

CREATE INDEX IF NOT EXISTS idx_agent_memories_store_scope
  ON public.agent_memories (store_id, scope, updated_at DESC);

ALTER TABLE public.agent_memories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Store members can manage own agent memories" ON public.agent_memories;
CREATE POLICY "Store members can manage own agent memories"
  ON public.agent_memories FOR ALL
  TO authenticated
  USING (public.user_has_store_access(store_id))
  WITH CHECK (public.user_has_store_access(store_id));
