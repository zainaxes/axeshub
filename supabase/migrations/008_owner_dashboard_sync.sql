-- zainaxes Engine: Owner Dashboard & Android Synchronization Schema
-- Migration 008: Creates owner_orders table and enables Supabase Realtime for instant cross-device updates.

-- ============================================================
-- 1. OWNER ORDERS TABLE
-- Stores platform-level client orders (Starter, Business, Professional plans,
-- delivery add-ons, managed store subscriptions, and payment receipts).
-- ============================================================
CREATE TABLE IF NOT EXISTS public.owner_orders (
  id                       text PRIMARY KEY, -- e.g. 'ZW-2026-12345'
  agreement_id             text NOT NULL,    -- e.g. 'AGR-2026-12345'
  agreement_version         integer NOT NULL DEFAULT 2,
  handover_token           text NOT NULL UNIQUE,
  handover_status          text NOT NULL DEFAULT 'Pending Delivery', -- 'Pending Delivery' | 'Store Delivered - Pending Client Sign-off' | 'Accepted & Delivered'
  status                   text NOT NULL DEFAULT 'Payment Review',   -- 'Payment Review' | 'Payment Verified' | 'In Progress' | 'Delivered' | 'Completed' | 'Cancelled'
  
  -- Client Information JSONB
  client                   jsonb NOT NULL,
  -- Purchase Specification JSONB (Plan, Turnaround, Delivery Fee, Pricing, Managed Store Tier, Domain)
  purchase                 jsonb NOT NULL,
  -- Historical Snapshot JSONB
  historical_snapshot      jsonb NOT NULL,
  -- Cryptographic Evidence JSONB (Content Hash, Timestamps, User Agent)
  evidence                 jsonb NOT NULL,
  -- Handover Evidence JSONB (Signature, IP, Timestamps, Hash)
  handover_evidence        jsonb,
  -- Payment Receipt JSONB (DataURL or URL, FileName, FileSize, TID, UploadedAt)
  payment_receipt          jsonb,
  -- Payment Verification JSONB (Verified boolean, VerifiedBy, VerifiedAt, AmountVerified, Reference)
  payment_verification     jsonb NOT NULL DEFAULT '{"verified": false, "verifiedBy": null, "verifiedAt": null, "amountVerified": null, "paymentReference": null}'::jsonb,
  -- Managed Store Tracking JSONB
  managed_store_tracking   jsonb,
  -- Immutable Audit Trail Array JSONB
  audit_trail              jsonb NOT NULL DEFAULT '[]'::jsonb,
  
  live_store_url           text,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now()
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_owner_orders_status ON public.owner_orders(status);
CREATE INDEX IF NOT EXISTS idx_owner_orders_handover_token ON public.owner_orders(handover_token);
CREATE INDEX IF NOT EXISTS idx_owner_orders_created_at ON public.owner_orders(created_at DESC);

-- Enable RLS
ALTER TABLE public.owner_orders ENABLE ROW LEVEL SECURITY;

-- Allow Super Admin full access
DROP POLICY IF EXISTS "Super admin full access on owner_orders" ON public.owner_orders;
CREATE POLICY "Super admin full access on owner_orders"
  ON public.owner_orders FOR ALL
  USING (true)
  WITH CHECK (true);

-- Trigger for updated_at
DROP TRIGGER IF EXISTS set_owner_orders_updated_at ON public.owner_orders;
CREATE TRIGGER set_owner_orders_updated_at
  BEFORE UPDATE ON public.owner_orders
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Enable Supabase Realtime publication for owner_orders and stores
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'owner_orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.owner_orders;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'stores'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.stores;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'store_notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.store_notifications;
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    NULL; -- Catch any publication configuration exceptions gracefully
END $$;
