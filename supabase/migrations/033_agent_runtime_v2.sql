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
