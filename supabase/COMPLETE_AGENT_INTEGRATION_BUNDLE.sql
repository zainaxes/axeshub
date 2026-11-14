-- ==============================================================================
-- FULL COMBINED AGENT MIGRATION BUNDLE (032 + 033)
-- ==============================================================================

-- >>> START FILE: 032_axes_agent_system.sql <<<
-- ==============================================================================
-- MIGRATION 032: AXES AGENT SYSTEM (CONVERSATIONS, CUSTOMIZATIONS, AUTOMATIONS, NOTIFICATIONS)
-- Strict tenant isolation per store_id with RLS.
-- ==============================================================================

-- 1. Axes Agent Conversations (Permanent by default, clearable in Axes Agent Settings)
CREATE TABLE IF NOT EXISTS public.axes_agent_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  title TEXT NOT NULL DEFAULT 'New conversation',
  mode TEXT NOT NULL DEFAULT 'auto' CHECK (mode IN ('turbo', 'auto', 'review', 'default')),
  model_id TEXT NOT NULL DEFAULT 'gemini-3.8-flash',
  reasoning_level TEXT NOT NULL DEFAULT 'medium' CHECK (reasoning_level IN ('low', 'medium', 'high')),
  context_scope TEXT NOT NULL DEFAULT 'store' CHECK (context_scope IN ('store', 'builder')),
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_axes_agent_conv_store_updated
  ON public.axes_agent_conversations (store_id, updated_at DESC);

ALTER TABLE public.axes_agent_conversations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Merchants can manage own store agent conversations" ON public.axes_agent_conversations;
CREATE POLICY "Merchants can manage own store agent conversations"
  ON public.axes_agent_conversations FOR ALL
  TO authenticated
  USING (store_id = (SELECT public.get_user_store_id()))
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

-- 2. Axes Agent Messages
CREATE TABLE IF NOT EXISTS public.axes_agent_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.axes_agent_conversations(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL DEFAULT '',
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  tool_calls JSONB NOT NULL DEFAULT '[]'::jsonb,
  pending_approval JSONB,
  status TEXT NOT NULL DEFAULT 'done' CHECK (status IN ('pending', 'running', 'waiting_approval', 'done', 'error')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_axes_agent_msgs_conv_created
  ON public.axes_agent_messages (conversation_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_axes_agent_msgs_store
  ON public.axes_agent_messages (store_id, created_at DESC);

ALTER TABLE public.axes_agent_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Merchants can manage own store agent messages" ON public.axes_agent_messages;
CREATE POLICY "Merchants can manage own store agent messages"
  ON public.axes_agent_messages FOR ALL
  TO authenticated
  USING (store_id = (SELECT public.get_user_store_id()))
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

-- 3. Axes Agent Customizations (Skills, MCP Servers, Custom Rules — strictly per store)
CREATE TABLE IF NOT EXISTS public.axes_agent_customizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('skill', 'mcp', 'rule')),
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  is_builtin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(store_id, kind, slug)
);

CREATE INDEX IF NOT EXISTS idx_axes_agent_custom_store_kind
  ON public.axes_agent_customizations (store_id, kind);

ALTER TABLE public.axes_agent_customizations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Merchants can manage own store agent customizations" ON public.axes_agent_customizations;
CREATE POLICY "Merchants can manage own store agent customizations"
  ON public.axes_agent_customizations FOR ALL
  TO authenticated
  USING (store_id = (SELECT public.get_user_store_id()))
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

-- 4. Axes Agent Automations
CREATE TABLE IF NOT EXISTS public.axes_agent_automations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  prompt TEXT NOT NULL,
  trigger_type TEXT NOT NULL DEFAULT 'manual' CHECK (trigger_type IN ('manual', 'schedule', 'event')),
  schedule_cron TEXT,
  event_name TEXT,
  mode TEXT NOT NULL DEFAULT 'turbo' CHECK (mode IN ('turbo', 'auto', 'default')),
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  last_run_at TIMESTAMPTZ,
  last_status TEXT,
  last_summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_axes_agent_auto_store
  ON public.axes_agent_automations (store_id, updated_at DESC);

ALTER TABLE public.axes_agent_automations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Merchants can manage own store agent automations" ON public.axes_agent_automations;
CREATE POLICY "Merchants can manage own store agent automations"
  ON public.axes_agent_automations FOR ALL
  TO authenticated
  USING (store_id = (SELECT public.get_user_store_id()))
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));

-- 5. Axes Agent Background Completion Notifications
CREATE TABLE IF NOT EXISTS public.axes_agent_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.axes_agent_conversations(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'needs_approval', 'error', 'info')),
  action_link TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_axes_agent_notif_store_unread
  ON public.axes_agent_notifications (store_id, is_read, created_at DESC);

ALTER TABLE public.axes_agent_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Merchants can manage own store agent notifications" ON public.axes_agent_notifications;
CREATE POLICY "Merchants can manage own store agent notifications"
  ON public.axes_agent_notifications FOR ALL
  TO authenticated
  USING (store_id = (SELECT public.get_user_store_id()))
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));


-- >>> START FILE: 033_agent_runtime_v2.sql <<<
-- ==============================================================================
-- MIGRATION 033: AXES AGENT V2 RUNTIME, ENCRYPTED CREDENTIALS, RUNS & LEDGER
-- Strict tenant isolation per store_id with owner + active store_staff RLS.
-- ==============================================================================

-- 1. Store Access Helper supporting both Primary Owners (profiles.store_id)
--    and Active Store Staff (store_staff.user_id with status = 'active').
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

-- 2. Encrypted BYOK Provider Credentials (Server-Only Access for Ciphertext)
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

-- Deny direct browser/authenticated reads of encrypted key blobs;
-- credential reads & writes happen strictly through verified server-side admin client APIs.
DROP POLICY IF EXISTS "No direct client read on agent_provider_credentials" ON public.agent_provider_credentials;
CREATE POLICY "No direct client read on agent_provider_credentials"
  ON public.agent_provider_credentials FOR SELECT
  TO authenticated
  USING (FALSE);

-- 3. Persistent Agent Runs (State, Plan, Checkpoints, Cancellation, Budgets)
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

-- 4. Structured Append-Only Run Events (Streaming Replay & Trace Audit)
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

-- 5. Usage & Cost Accounting Ledger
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

-- 6. Store Business Profiles (Commerce Ontology Cache)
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

-- 7. Store-Scoped Long-Term Agent Memory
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


