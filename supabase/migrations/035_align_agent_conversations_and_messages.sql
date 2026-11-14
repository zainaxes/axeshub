-- ==============================================================================
-- MIGRATION 035: ALIGN AXES AGENT CONVERSATIONS & MESSAGES SCHEMA
-- Fixes foreign key constraint violation on agent_runs(conversation_id)
-- and brings pre-existing legacy tables into full parity with Runtime V2.
-- ==============================================================================

-- 1. Upgrade axes_agent_conversations to full v2 schema
ALTER TABLE public.axes_agent_conversations
  ADD COLUMN IF NOT EXISTS mode TEXT NOT NULL DEFAULT 'auto',
  ADD COLUMN IF NOT EXISTS model_id TEXT DEFAULT 'gemini-3.8-flash',
  ADD COLUMN IF NOT EXISTS reasoning_level TEXT NOT NULL DEFAULT 'medium',
  ADD COLUMN IF NOT EXISTS context_scope TEXT NOT NULL DEFAULT 'store',
  ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT FALSE;

DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'axes_agent_conversations' AND column_name = 'model'
  ) THEN
    UPDATE public.axes_agent_conversations 
    SET model_id = model 
    WHERE (model_id IS NULL OR model_id = '') AND model IS NOT NULL;
  END IF;
END $$;

ALTER TABLE public.axes_agent_conversations 
  ALTER COLUMN model_id SET DEFAULT 'gemini-3.8-flash';

CREATE INDEX IF NOT EXISTS idx_axes_agent_conv_store_updated
  ON public.axes_agent_conversations (store_id, updated_at DESC);

-- 2. Upgrade axes_agent_messages to full v2 schema
ALTER TABLE public.axes_agent_messages
  ADD COLUMN IF NOT EXISTS store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'user',
  ADD COLUMN IF NOT EXISTS attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS tool_calls JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS pending_approval JSONB,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'done';

DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'axes_agent_messages' AND column_name = 'sender'
  ) THEN
    UPDATE public.axes_agent_messages 
    SET role = sender 
    WHERE role IS NULL AND sender IS NOT NULL;
  END IF;
END $$;

ALTER TABLE public.axes_agent_messages 
  ALTER COLUMN role SET DEFAULT 'user';

CREATE INDEX IF NOT EXISTS idx_axes_agent_msgs_conv_created
  ON public.axes_agent_messages (conversation_id, created_at ASC);

-- 3. Ensure axes_agent_customizations table exists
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

-- 4. Enable RLS and apply unified store access policies
ALTER TABLE public.axes_agent_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.axes_agent_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.axes_agent_customizations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Merchants can manage own store agent conversations" ON public.axes_agent_conversations;
DROP POLICY IF EXISTS "Users can view their store agent conversations" ON public.axes_agent_conversations;
DROP POLICY IF EXISTS "Store members can access own agent conversations" ON public.axes_agent_conversations;
CREATE POLICY "Store members can access own agent conversations"
  ON public.axes_agent_conversations FOR ALL
  TO authenticated
  USING (public.user_has_store_access(store_id))
  WITH CHECK (public.user_has_store_access(store_id));

DROP POLICY IF EXISTS "Merchants can manage own store agent messages" ON public.axes_agent_messages;
DROP POLICY IF EXISTS "Users can access own store agent messages" ON public.axes_agent_messages;
DROP POLICY IF EXISTS "Store members can access own agent messages" ON public.axes_agent_messages;
CREATE POLICY "Store members can access own agent messages"
  ON public.axes_agent_messages FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.axes_agent_conversations c
      WHERE c.id = axes_agent_messages.conversation_id
        AND public.user_has_store_access(c.store_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.axes_agent_conversations c
      WHERE c.id = axes_agent_messages.conversation_id
        AND public.user_has_store_access(c.store_id)
    )
  );

DROP POLICY IF EXISTS "Merchants can manage own store agent customizations" ON public.axes_agent_customizations;
DROP POLICY IF EXISTS "Store members can access own agent customizations" ON public.axes_agent_customizations;
CREATE POLICY "Store members can access own agent customizations"
  ON public.axes_agent_customizations FOR ALL
  TO authenticated
  USING (public.user_has_store_access(store_id))
  WITH CHECK (public.user_has_store_access(store_id));

-- 5. Backfill any fallback conversations from theme_config into axes_agent_conversations
DO $$
DECLARE
  rec RECORD;
  conv RECORD;
BEGIN
  FOR rec IN 
    SELECT id AS s_id, theme_config->'axes_agent_conversations_fallback' AS convs 
    FROM public.stores 
    WHERE theme_config ? 'axes_agent_conversations_fallback'
  LOOP
    IF jsonb_typeof(rec.convs) = 'array' THEN
      FOR conv IN SELECT * FROM jsonb_to_recordset(rec.convs) AS x(
        id UUID,
        title TEXT,
        mode TEXT,
        "modelId" TEXT,
        "reasoningLevel" TEXT,
        "contextScope" TEXT,
        "createdAt" TIMESTAMPTZ,
        "updatedAt" TIMESTAMPTZ
      )
      LOOP
        INSERT INTO public.axes_agent_conversations (
          id,
          store_id,
          user_id,
          title,
          mode,
          model_id,
          reasoning_level,
          context_scope,
          created_at,
          updated_at
        ) VALUES (
          conv.id,
          rec.s_id,
          '00000000-0000-0000-0000-000000000000'::uuid,
          COALESCE(conv.title, 'Conversation'),
          COALESCE(conv.mode, 'auto'),
          COALESCE(conv."modelId", 'gemini-3.8-flash'),
          COALESCE(conv."reasoningLevel", 'medium'),
          COALESCE(conv."contextScope", 'store'),
          COALESCE(conv."createdAt", NOW()),
          COALESCE(conv."updatedAt", NOW())
        )
        ON CONFLICT (id) DO NOTHING;
      END LOOP;
    END IF;
  END LOOP;
END $$;
