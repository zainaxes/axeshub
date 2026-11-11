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
