-- Migration 044: Find App Data Model
-- Store-isolated search synonyms, merchandising rules, and search event analytics.

CREATE TABLE IF NOT EXISTS public.search_synonyms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  terms TEXT[] NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_search_synonyms_store ON public.search_synonyms(store_id);

CREATE TABLE IF NOT EXISTS public.search_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  query_term VARCHAR(128) NOT NULL,
  rule_type VARCHAR(32) NOT NULL DEFAULT 'pin', -- 'pin', 'hide', 'redirect'
  target_id VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_search_rule UNIQUE (store_id, query_term, rule_type, target_id)
);

CREATE INDEX IF NOT EXISTS idx_search_rules_query ON public.search_rules(store_id, query_term);

CREATE TABLE IF NOT EXISTS public.search_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  query VARCHAR(255) NOT NULL,
  results_count INT NOT NULL DEFAULT 0,
  clicked_product_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_search_events_store ON public.search_events(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_search_events_zero ON public.search_events(store_id, results_count) WHERE results_count = 0;

ALTER TABLE public.search_synonyms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.search_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.search_events ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'search_synonyms_isolation' AND tablename = 'search_synonyms') THEN
    CREATE POLICY search_synonyms_isolation ON public.search_synonyms
      FOR ALL
      USING (user_has_store_access(store_id))
      WITH CHECK (user_has_store_access(store_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'search_rules_isolation' AND tablename = 'search_rules') THEN
    CREATE POLICY search_rules_isolation ON public.search_rules
      FOR ALL
      USING (user_has_store_access(store_id))
      WITH CHECK (user_has_store_access(store_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'search_events_isolation' AND tablename = 'search_events') THEN
    CREATE POLICY search_events_isolation ON public.search_events
      FOR ALL
      USING (user_has_store_access(store_id))
      WITH CHECK (user_has_store_access(store_id));
  END IF;
END $$;
