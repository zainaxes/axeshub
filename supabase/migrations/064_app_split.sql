-- Migration 064: Split App (Storefront A/B Testing, Experiment Variants, Deterministic Assignment & Conversions)

CREATE TABLE IF NOT EXISTS public.split_experiments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  hypothesis TEXT,
  target_page_type TEXT NOT NULL DEFAULT 'home' CHECK (target_page_type IN ('home', 'product', 'cart', 'custom')),
  target_path TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'running', 'paused', 'completed')),
  primary_metric TEXT NOT NULL DEFAULT 'conversion_rate' CHECK (primary_metric IN ('conversion_rate', 'add_to_cart', 'aov')),
  traffic_allocation_percent INTEGER NOT NULL DEFAULT 100 CHECK (traffic_allocation_percent BETWEEN 1 AND 100),
  winner_variant_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.split_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  experiment_id UUID NOT NULL REFERENCES public.split_experiments(id) ON DELETE CASCADE,
  variant_key TEXT NOT NULL,
  name TEXT NOT NULL,
  traffic_weight INTEGER NOT NULL DEFAULT 50,
  payload JSONB DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_split_variants_exp_key UNIQUE (experiment_id, variant_key)
);

CREATE TABLE IF NOT EXISTS public.split_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  experiment_id UUID NOT NULL REFERENCES public.split_experiments(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES public.split_variants(id) ON DELETE CASCADE,
  visitor_id TEXT NOT NULL,
  customer_id UUID REFERENCES public.customer_profiles(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_split_assignments_exp_visitor UNIQUE (experiment_id, visitor_id)
);

CREATE TABLE IF NOT EXISTS public.split_conversions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  experiment_id UUID NOT NULL REFERENCES public.split_experiments(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES public.split_variants(id) ON DELETE CASCADE,
  visitor_id TEXT NOT NULL,
  goal_name TEXT NOT NULL,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  value_cents BIGINT DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_split_experiments_store ON public.split_experiments(store_id, status);
CREATE INDEX IF NOT EXISTS idx_split_variants_exp ON public.split_variants(experiment_id);
CREATE INDEX IF NOT EXISTS idx_split_assignments_visitor ON public.split_assignments(store_id, visitor_id);
CREATE INDEX IF NOT EXISTS idx_split_conversions_exp ON public.split_conversions(experiment_id, variant_id);

ALTER TABLE public.split_experiments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.split_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.split_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.split_conversions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Split experiments merchant access" ON public.split_experiments
  FOR ALL TO authenticated
  USING (public.user_has_store_access(store_id))
  WITH CHECK (public.user_has_store_access(store_id));

CREATE POLICY "Split variants merchant access" ON public.split_variants
  FOR ALL TO authenticated
  USING (public.user_has_store_access(store_id))
  WITH CHECK (public.user_has_store_access(store_id));

CREATE POLICY "Split assignments merchant access" ON public.split_assignments
  FOR ALL TO authenticated
  USING (public.user_has_store_access(store_id))
  WITH CHECK (public.user_has_store_access(store_id));

CREATE POLICY "Split conversions merchant access" ON public.split_conversions
  FOR ALL TO authenticated
  USING (public.user_has_store_access(store_id))
  WITH CHECK (public.user_has_store_access(store_id));
