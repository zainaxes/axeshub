-- Migration 016: Marketing Automation & Loyalty Programs
-- Replaces Klaviyo, SMSBump, and Smile.io with native zero-tax infrastructure

-- 1. Automation Workflows Table (Event-driven recovery & dispatches)
CREATE TABLE IF NOT EXISTS public.automation_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  trigger_event text NOT NULL CHECK (trigger_event IN ('abandoned_checkout', 'order_created', 'order_shipped', 'order_delivered', 'customer_registered')),
  channel text NOT NULL CHECK (channel IN ('whatsapp_link', 'email', 'webhook')),
  delay_minutes integer NOT NULL DEFAULT 15,
  is_active boolean NOT NULL DEFAULT true,
  template_subject text,
  template_body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_automation_rules_store ON public.automation_rules(store_id);
CREATE INDEX IF NOT EXISTS idx_automation_rules_trigger ON public.automation_rules(store_id, trigger_event) WHERE is_active = true;

ALTER TABLE public.automation_rules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role full access on automation_rules" ON public.automation_rules;
CREATE POLICY "Service role full access on automation_rules"
  ON public.automation_rules FOR ALL
  USING (true)
  WITH CHECK (true);

-- 2. Customer Loyalty Program & VIP Tiers
-- Points accrual, tier status, and discount redemptions
ALTER TABLE public.customer_profiles
ADD COLUMN IF NOT EXISTS loyalty_points integer NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS vip_tier text NOT NULL DEFAULT 'Bronze' CHECK (vip_tier IN ('Bronze', 'Silver', 'Gold', 'VIP')),
ADD COLUMN IF NOT EXISTS total_spent numeric(10,2) NOT NULL DEFAULT 0;

-- 3. Loyalty Transactions Log
CREATE TABLE IF NOT EXISTS public.loyalty_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
  points integer NOT NULL,
  reason text NOT NULL,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_loyalty_transactions_customer ON public.loyalty_transactions(customer_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_transactions_store ON public.loyalty_transactions(store_id);

ALTER TABLE public.loyalty_transactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role full access on loyalty_transactions" ON public.loyalty_transactions;
CREATE POLICY "Service role full access on loyalty_transactions"
  ON public.loyalty_transactions FOR ALL
  USING (true)
  WITH CHECK (true);
