-- ==============================================================================
-- Migration: 038_axes_agent_queue_and_controls.sql
-- Description: Creates the persistent agent task queue table and enhances conversations
--              and runs to support pause/resume/cancellation state tracking.
-- ==============================================================================

-- 1. Create table for conversation message/task queues
CREATE TABLE IF NOT EXISTS public.axes_agent_message_queue (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    conversation_id UUID NOT NULL,
    text TEXT NOT NULL,
    attachments JSONB DEFAULT '[]'::jsonb,
    position INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(32) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Index for ordering queue items by position and status
CREATE INDEX IF NOT EXISTS idx_axes_agent_queue_lookup 
ON public.axes_agent_message_queue(store_id, conversation_id, status, position);

-- Enable RLS
ALTER TABLE public.axes_agent_message_queue ENABLE ROW LEVEL SECURITY;

-- Permissive policy for authenticated store users
CREATE POLICY "Allow authenticated users to manage their store agent queue"
ON public.axes_agent_message_queue
FOR ALL
USING (auth.role() = 'authenticated')
WITH CHECK (auth.role() = 'authenticated');

-- 2. Add pause and checkpoint columns to agent_runs if the table exists
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'agent_runs'
    ) THEN
        IF NOT EXISTS (
            SELECT 1 
            FROM information_schema.columns 
            WHERE table_name = 'agent_runs' 
            AND column_name = 'pause_requested'
        ) THEN
            ALTER TABLE public.agent_runs ADD COLUMN pause_requested BOOLEAN DEFAULT FALSE;
        END IF;

        IF NOT EXISTS (
            SELECT 1 
            FROM information_schema.columns 
            WHERE table_name = 'agent_runs' 
            AND column_name = 'checkpoint_state'
        ) THEN
            ALTER TABLE public.agent_runs ADD COLUMN checkpoint_state JSONB DEFAULT NULL;
        END IF;
    END IF;
END $$;
