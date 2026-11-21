-- Migration 061: App Ping (Storefront Live Chat, Visitor Sessions & Support Inbox)
-- Store-isolated, anti-IDOR visitor tokens, append-only conversation messages

-- 1. Chat Config
CREATE TABLE IF NOT EXISTS public.chat_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  welcome_message TEXT NOT NULL DEFAULT 'Hi! How can we help you today?',
  is_online BOOLEAN NOT NULL DEFAULT true,
  auto_reply_offline TEXT NOT NULL DEFAULT 'Our team is currently offline. Leave your email and message and we will respond shortly.',
  operating_hours JSONB DEFAULT '{"monday_friday": "09:00-18:00"}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(store_id)
);

-- 2. Chat Conversations
CREATE TABLE IF NOT EXISTS public.chat_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  visitor_session_token TEXT NOT NULL,
  customer_id UUID REFERENCES public.customer_profiles(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'open', -- 'open', 'pending', 'closed'
  assigned_agent_id UUID,
  subject TEXT,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 3. Chat Messages (Append-only)
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL REFERENCES public.chat_conversations(id) ON DELETE CASCADE,
  sender_type TEXT NOT NULL, -- 'visitor', 'agent', 'system'
  sender_id TEXT,
  content TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 4. Canned Responses
CREATE TABLE IF NOT EXISTS public.chat_canned_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  shortcut TEXT NOT NULL, -- e.g. '/shipping', '/returns'
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(store_id, shortcut)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_chat_conversations_store_status ON public.chat_conversations(store_id, status);
CREATE INDEX IF NOT EXISTS idx_chat_conversations_token ON public.chat_conversations(store_id, visitor_session_token);
CREATE INDEX IF NOT EXISTS idx_chat_messages_conv ON public.chat_messages(conversation_id, created_at ASC);

-- Enable Row Level Security
ALTER TABLE public.chat_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_canned_responses ENABLE ROW LEVEL SECURITY;

-- Store access policies
CREATE POLICY "Store staff can manage chat_configs"
  ON public.chat_configs FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage chat_conversations"
  ON public.chat_conversations FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage chat_messages"
  ON public.chat_messages FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage chat_canned_responses"
  ON public.chat_canned_responses FOR ALL
  USING (public.user_has_store_access(store_id));
