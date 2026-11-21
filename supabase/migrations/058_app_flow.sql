-- Migration 058: App Flow (Event-Driven Customer Workflow Engine & Automation Graph)
-- Store-isolated, loop-detected, idempotent step execution, immutable step runs

-- 1. Workflows
CREATE TABLE IF NOT EXISTS public.workflows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  trigger_event TEXT NOT NULL, -- 'order.paid', 'customer.created', 'review.approved', 'cart.abandoned', 'segment.entered'
  status TEXT NOT NULL DEFAULT 'active', -- 'draft', 'active', 'paused', 'archived'
  version INTEGER NOT NULL DEFAULT 1,
  is_globally_paused BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(store_id, name)
);

-- 2. Workflow Graph Nodes
CREATE TABLE IF NOT EXISTS public.workflow_nodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  workflow_id UUID NOT NULL REFERENCES public.workflows(id) ON DELETE CASCADE,
  node_key TEXT NOT NULL, -- e.g. 'node_trigger', 'node_check_vip', 'node_add_tag'
  node_type TEXT NOT NULL, -- 'trigger', 'condition', 'delay', 'action', 'exit'
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  position_x INTEGER NOT NULL DEFAULT 0,
  position_y INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(workflow_id, node_key)
);

-- 3. Workflow Graph Edges
CREATE TABLE IF NOT EXISTS public.workflow_edges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  workflow_id UUID NOT NULL REFERENCES public.workflows(id) ON DELETE CASCADE,
  source_node_key TEXT NOT NULL,
  target_node_key TEXT NOT NULL,
  condition_branch TEXT, -- 'true', 'false', or NULL for unconditional flow
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(workflow_id, source_node_key, target_node_key, condition_branch)
);

-- 4. Workflow Enrollments
CREATE TABLE IF NOT EXISTS public.workflow_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  workflow_id UUID NOT NULL REFERENCES public.workflows(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES public.customer_profiles(id) ON DELETE SET NULL,
  current_node_key TEXT NOT NULL,
  context_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'active', -- 'active', 'completed', 'failed', 'cancelled'
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  completed_at TIMESTAMPTZ,
  error_message TEXT,
  idempotency_key TEXT NOT NULL,
  UNIQUE(store_id, workflow_id, idempotency_key)
);

-- 5. Workflow Step Runs (Immutable execution audit ledger)
CREATE TABLE IF NOT EXISTS public.workflow_step_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  enrollment_id UUID NOT NULL REFERENCES public.workflow_enrollments(id) ON DELETE CASCADE,
  workflow_id UUID NOT NULL REFERENCES public.workflows(id) ON DELETE CASCADE,
  node_key TEXT NOT NULL,
  node_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'completed', -- 'completed', 'failed', 'skipped'
  output_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  finished_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_workflows_store ON public.workflows(store_id, status);
CREATE INDEX IF NOT EXISTS idx_workflow_nodes_wf ON public.workflow_nodes(workflow_id);
CREATE INDEX IF NOT EXISTS idx_workflow_edges_wf ON public.workflow_edges(workflow_id, source_node_key);
CREATE INDEX IF NOT EXISTS idx_workflow_enrollments_store ON public.workflow_enrollments(store_id, workflow_id, status);
CREATE INDEX IF NOT EXISTS idx_workflow_step_runs_enrollment ON public.workflow_step_runs(enrollment_id, started_at);

-- Enable Row Level Security
ALTER TABLE public.workflows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_nodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_edges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_step_runs ENABLE ROW LEVEL SECURITY;

-- Store access policies
CREATE POLICY "Store staff can manage workflows"
  ON public.workflows FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage workflow_nodes"
  ON public.workflow_nodes FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage workflow_edges"
  ON public.workflow_edges FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage workflow_enrollments"
  ON public.workflow_enrollments FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage workflow_step_runs"
  ON public.workflow_step_runs FOR ALL
  USING (public.user_has_store_access(store_id));
