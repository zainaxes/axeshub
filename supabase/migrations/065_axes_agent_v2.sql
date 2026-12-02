-- ==============================================================================
-- MIGRATION 065: AXES AGENT V2 — DUAL-MODE ENGINE, HITL, AUDIT, MEMORY & JOBS
-- Reconciles credential vault drift and adds durable V2 runtime tables with RLS.
-- ==============================================================================

-- 1. Reconcile public.agent_provider_credentials (from 033)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'agent_provider_credentials'
  ) THEN
    ALTER TABLE public.agent_provider_credentials
      ADD COLUMN IF NOT EXISTS encrypted_api_key TEXT,
      ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS owner_scope TEXT NOT NULL DEFAULT 'store';

    ALTER TABLE public.agent_provider_credentials
      ALTER COLUMN store_id DROP NOT NULL,
      ALTER COLUMN encrypted_key DROP NOT NULL,
      ALTER COLUMN iv DROP NOT NULL,
      ALTER COLUMN auth_tag DROP NOT NULL;

    -- Backfill encrypted_api_key from legacy columns if present
    UPDATE public.agent_provider_credentials
    SET encrypted_api_key = encrypted_key
    WHERE encrypted_api_key IS NULL AND encrypted_key IS NOT NULL AND encrypted_key <> '';

    -- Expand provider_id check constraint to cover all supported BYOK providers
    ALTER TABLE public.agent_provider_credentials
      DROP CONSTRAINT IF EXISTS agent_provider_credentials_provider_id_check;
    ALTER TABLE public.agent_provider_credentials
      ADD CONSTRAINT agent_provider_credentials_provider_id_check
      CHECK (provider_id IN ('google', 'gemini', 'openai', 'anthropic', 'groq', 'openrouter', 'custom'));
  ELSE
    CREATE TABLE public.agent_provider_credentials (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE,
      user_id UUID NOT NULL,
      owner_scope TEXT NOT NULL DEFAULT 'store',
      provider_id TEXT NOT NULL CHECK (provider_id IN ('google', 'gemini', 'openai', 'anthropic', 'groq', 'openrouter', 'custom')),
      encrypted_api_key TEXT,
      encrypted_key TEXT,
      iv TEXT,
      auth_tag TEXT,
      key_hint TEXT NOT NULL DEFAULT '',
      custom_base_url TEXT,
      is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
      revoked_at TIMESTAMPTZ,
      last_verified_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (store_id, provider_id)
    );
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_agent_creds_founder_provider
  ON public.agent_provider_credentials (user_id, provider_id)
  WHERE store_id IS NULL AND owner_scope = 'founder';

ALTER TABLE public.agent_provider_credentials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "No direct client read on agent_provider_credentials" ON public.agent_provider_credentials;
CREATE POLICY "No direct client read on agent_provider_credentials"
  ON public.agent_provider_credentials FOR SELECT
  TO authenticated
  USING (FALSE);

-- 2. Agent Threads (Unified Dual-Mode Thread Store)
CREATE TABLE IF NOT EXISTS public.agent_threads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE,
  user_id UUID,
  customer_id UUID,
  role_mode TEXT NOT NULL DEFAULT 'PUBLIC_MERCHANT'
    CHECK (role_mode IN ('PUBLIC_SHOPPER', 'PUBLIC_MERCHANT', 'FOUNDER_OWNER')),
  title TEXT NOT NULL DEFAULT 'New thread',
  mode TEXT NOT NULL DEFAULT 'auto' CHECK (mode IN ('default', 'auto', 'turbo')),
  model_id TEXT NOT NULL DEFAULT 'gemini-3-flash-preview',
  model_tier TEXT NOT NULL DEFAULT 'tier1' CHECK (model_tier IN ('tier0', 'tier1', 'tier2')),
  reasoning_level TEXT NOT NULL DEFAULT 'medium' CHECK (reasoning_level IN ('minimal', 'low', 'medium', 'high', 'maximum')),
  context_scope TEXT NOT NULL DEFAULT 'store',
  session_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_threads_store_updated
  ON public.agent_threads (store_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_agent_threads_user_mode
  ON public.agent_threads (user_id, role_mode, updated_at DESC);

ALTER TABLE public.agent_threads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Store members can access own agent threads" ON public.agent_threads;
CREATE POLICY "Store members can access own agent threads"
  ON public.agent_threads FOR ALL
  TO authenticated
  USING (store_id IS NOT NULL AND public.user_has_store_access(store_id))
  WITH CHECK (store_id IS NOT NULL AND public.user_has_store_access(store_id));

-- 3. Agent Messages (Typed Generative UI + Metrics + Compaction State)
CREATE TABLE IF NOT EXISTS public.agent_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id UUID NOT NULL REFERENCES public.agent_threads(id) ON DELETE CASCADE,
  store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL DEFAULT '',
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  tool_calls JSONB NOT NULL DEFAULT '[]'::jsonb,
  ui_cards JSONB NOT NULL DEFAULT '[]'::jsonb,
  metrics JSONB,
  cleared_summary TEXT,
  is_compacted BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'done'
    CHECK (status IN ('pending', 'running', 'AWAITING_APPROVAL', 'waiting_approval', 'done', 'error', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_messages_thread_created
  ON public.agent_messages (thread_id, created_at ASC);

ALTER TABLE public.agent_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Store members can access own agent messages" ON public.agent_messages;
CREATE POLICY "Store members can access own agent messages"
  ON public.agent_messages FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.agent_threads t
      WHERE t.id = agent_messages.thread_id
        AND t.store_id IS NOT NULL
        AND public.user_has_store_access(t.store_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.agent_threads t
      WHERE t.id = agent_messages.thread_id
        AND t.store_id IS NOT NULL
        AND public.user_has_store_access(t.store_id)
    )
  );

-- 4. Upgrade public.agent_runs for Dual-Mode, HITL AWAITING_APPROVAL, Compaction & Circuit Breakers
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'agent_runs'
  ) THEN
    ALTER TABLE public.agent_runs
      ALTER COLUMN store_id DROP NOT NULL,
      ALTER COLUMN user_id DROP NOT NULL;

    ALTER TABLE public.agent_runs
      ADD COLUMN IF NOT EXISTS thread_id UUID REFERENCES public.agent_threads(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS role_mode TEXT NOT NULL DEFAULT 'PUBLIC_MERCHANT',
      ADD COLUMN IF NOT EXISTS model_tier TEXT NOT NULL DEFAULT 'tier1',
      ADD COLUMN IF NOT EXISTS state_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
      ADD COLUMN IF NOT EXISTS compaction_state JSONB NOT NULL DEFAULT '{}'::jsonb,
      ADD COLUMN IF NOT EXISTS circuit_breaker_state JSONB NOT NULL DEFAULT '{}'::jsonb,
      ADD COLUMN IF NOT EXISTS token_usage JSONB NOT NULL DEFAULT '{}'::jsonb;

    ALTER TABLE public.agent_runs
      DROP CONSTRAINT IF EXISTS agent_runs_status_check;
    ALTER TABLE public.agent_runs
      ADD CONSTRAINT agent_runs_status_check
      CHECK (status IN (
        'queued', 'running', 'waiting_approval', 'completed', 'failed', 'cancelled',
        'QUEUED', 'RUNNING', 'AWAITING_APPROVAL', 'PAUSED', 'COMPLETED', 'FAILED', 'CANCELLED'
      ));
  END IF;
END $$;

-- Allow nullable store_id on agent_run_events & agent_usage_ledger for Founder platform-level runs
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'agent_run_events') THEN
    ALTER TABLE public.agent_run_events ALTER COLUMN store_id DROP NOT NULL;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'agent_usage_ledger') THEN
    ALTER TABLE public.agent_usage_ledger ALTER COLUMN store_id DROP NOT NULL;
    ALTER TABLE public.agent_usage_ledger ALTER COLUMN user_id DROP NOT NULL;
  END IF;
END $$;

-- 5. Dedicated HITL Approvals Table (Frozen Args + Dry-Run Diff + Expiry)
CREATE TABLE IF NOT EXISTS public.agent_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES public.agent_runs(id) ON DELETE CASCADE,
  thread_id UUID REFERENCES public.agent_threads(id) ON DELETE SET NULL,
  store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE,
  call_id TEXT NOT NULL,
  tool_name TEXT NOT NULL,
  risk_tier SMALLINT NOT NULL CHECK (risk_tier IN (0, 1, 2, 3)),
  role_mode TEXT NOT NULL DEFAULT 'PUBLIC_MERCHANT'
    CHECK (role_mode IN ('PUBLIC_SHOPPER', 'PUBLIC_MERCHANT', 'FOUNDER_OWNER')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  args_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  diff_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  affected_count INTEGER NOT NULL DEFAULT 1,
  confirmation_token TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'EXPIRED', 'EXECUTED')),
  requested_by UUID,
  decided_by UUID,
  decision_note TEXT,
  decided_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_approvals_store_status
  ON public.agent_approvals (store_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_agent_approvals_run
  ON public.agent_approvals (run_id, status);

ALTER TABLE public.agent_approvals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Store members can view own agent approvals" ON public.agent_approvals;
CREATE POLICY "Store members can view own agent approvals"
  ON public.agent_approvals FOR SELECT
  TO authenticated
  USING (store_id IS NOT NULL AND public.user_has_store_access(store_id));

-- 6. Immutable Audit Logs with Before/After Snapshots & Rollback Status
CREATE TABLE IF NOT EXISTS public.agent_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID REFERENCES public.agent_runs(id) ON DELETE SET NULL,
  approval_id UUID REFERENCES public.agent_approvals(id) ON DELETE SET NULL,
  store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE,
  actor_user_id UUID,
  actor_email TEXT,
  role_mode TEXT NOT NULL CHECK (role_mode IN ('PUBLIC_SHOPPER', 'PUBLIC_MERCHANT', 'FOUNDER_OWNER')),
  tool_name TEXT NOT NULL,
  risk_tier SMALLINT NOT NULL CHECK (risk_tier IN (0, 1, 2, 3)),
  idempotency_key TEXT NOT NULL UNIQUE,
  action_summary TEXT NOT NULL,
  args_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  before_snapshot JSONB,
  after_snapshot JSONB,
  rollback_status TEXT NOT NULL DEFAULT 'NONE'
    CHECK (rollback_status IN ('NONE', 'AVAILABLE', 'ROLLED_BACK', 'FAILED')),
  rolled_back_at TIMESTAMPTZ,
  rolled_back_by UUID,
  approved_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_audit_store_created
  ON public.agent_audit_logs (store_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_agent_audit_role_created
  ON public.agent_audit_logs (role_mode, created_at DESC);

ALTER TABLE public.agent_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Store members can view own agent audit logs" ON public.agent_audit_logs;
CREATE POLICY "Store members can view own agent audit logs"
  ON public.agent_audit_logs FOR SELECT
  TO authenticated
  USING (store_id IS NOT NULL AND public.user_has_store_access(store_id));

-- 7. Upgrade public.agent_memories for Founder Playbooks & Cross-Session Memory
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'agent_memories'
  ) THEN
    ALTER TABLE public.agent_memories
      ALTER COLUMN store_id DROP NOT NULL;

    ALTER TABLE public.agent_memories
      ADD COLUMN IF NOT EXISTS owner_user_id UUID,
      ADD COLUMN IF NOT EXISTS title TEXT,
      ADD COLUMN IF NOT EXISTS trigger_slash TEXT,
      ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
      ADD COLUMN IF NOT EXISTS priority INTEGER NOT NULL DEFAULT 0;

    ALTER TABLE public.agent_memories
      DROP CONSTRAINT IF EXISTS agent_memories_scope_check;
    ALTER TABLE public.agent_memories
      ADD CONSTRAINT agent_memories_scope_check
      CHECK (scope IN ('store', 'catalog', 'operations', 'builder', 'research', 'coding', 'founder', 'playbook', 'preference'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_agent_memories_founder_key
  ON public.agent_memories (owner_user_id, scope, memory_key)
  WHERE store_id IS NULL;

-- 8. Durable Background & Scheduled Jobs Queue
CREATE TABLE IF NOT EXISTS public.agent_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE,
  thread_id UUID REFERENCES public.agent_threads(id) ON DELETE SET NULL,
  created_by UUID,
  role_mode TEXT NOT NULL DEFAULT 'PUBLIC_MERCHANT'
    CHECK (role_mode IN ('PUBLIC_SHOPPER', 'PUBLIC_MERCHANT', 'FOUNDER_OWNER')),
  job_type TEXT NOT NULL DEFAULT 'playbook',
  playbook_slug TEXT,
  title TEXT NOT NULL,
  prompt TEXT NOT NULL,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  schedule_cron TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'RUNNING', 'AWAITING_APPROVAL', 'COMPLETED', 'FAILED', 'CANCELLED')),
  result_json JSONB,
  last_error TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  next_run_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_run_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_jobs_due
  ON public.agent_jobs (status, next_run_at ASC);

CREATE INDEX IF NOT EXISTS idx_agent_jobs_store
  ON public.agent_jobs (store_id, created_at DESC);

ALTER TABLE public.agent_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Store members can view own agent jobs" ON public.agent_jobs;
CREATE POLICY "Store members can view own agent jobs"
  ON public.agent_jobs FOR SELECT
  TO authenticated
  USING (store_id IS NOT NULL AND public.user_has_store_access(store_id));
