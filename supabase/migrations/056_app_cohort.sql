-- Migration 056: App Cohort (Dynamic Customer Segments, RFM Analytics & Audience Rules)
-- Store-isolated, parameterized rule evaluation, snapshot versioning

-- 1. Customer Segments
CREATE TABLE IF NOT EXISTS public.customer_segments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  segment_type TEXT NOT NULL DEFAULT 'dynamic_realtime', -- 'dynamic_realtime', 'scheduled_snapshot'
  rfm_category TEXT, -- 'champions', 'loyal_customers', 'potential_loyalists', 'new_customers', 'at_risk', 'hibernating'
  rules JSONB NOT NULL DEFAULT '{"conjunction": "AND", "conditions": []}'::jsonb,
  member_count INTEGER NOT NULL DEFAULT 0,
  last_computed_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'active', -- 'active', 'paused', 'draft'
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(store_id, name)
);

-- 2. Segment Snapshots (Versioned historical member snapshots)
CREATE TABLE IF NOT EXISTS public.segment_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  segment_id UUID NOT NULL REFERENCES public.customer_segments(id) ON DELETE CASCADE,
  version INTEGER NOT NULL DEFAULT 1,
  member_count INTEGER NOT NULL DEFAULT 0,
  snapshot_data JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(segment_id, version)
);

-- 3. Segment Memberships
CREATE TABLE IF NOT EXISTS public.segment_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  segment_id UUID NOT NULL REFERENCES public.customer_segments(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
  added_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  match_explanation JSONB DEFAULT '{}'::jsonb,
  UNIQUE(store_id, segment_id, customer_id)
);

-- 4. Segment Computation Runs (Audit & observability)
CREATE TABLE IF NOT EXISTS public.segment_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  segment_id UUID NOT NULL REFERENCES public.customer_segments(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'completed', -- 'completed', 'running', 'failed'
  members_computed INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_customer_segments_store ON public.customer_segments(store_id, status);
CREATE INDEX IF NOT EXISTS idx_segment_snapshots_segment ON public.segment_snapshots(segment_id, version DESC);
CREATE INDEX IF NOT EXISTS idx_segment_memberships_store ON public.segment_memberships(store_id, segment_id);
CREATE INDEX IF NOT EXISTS idx_segment_memberships_cust ON public.segment_memberships(store_id, customer_id);
CREATE INDEX IF NOT EXISTS idx_segment_runs_store ON public.segment_runs(store_id, segment_id, created_at DESC);

-- Enable Row Level Security
ALTER TABLE public.customer_segments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.segment_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.segment_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.segment_runs ENABLE ROW LEVEL SECURITY;

-- Store access policies
CREATE POLICY "Store staff can manage customer_segments"
  ON public.customer_segments FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage segment_snapshots"
  ON public.segment_snapshots FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage segment_memberships"
  ON public.segment_memberships FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage segment_runs"
  ON public.segment_runs FOR ALL
  USING (public.user_has_store_access(store_id));
