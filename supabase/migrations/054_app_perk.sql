-- Migration 054: App Perk (Loyalty, VIP Tiers, Points Ledger & Referrals)
-- Store-isolated, append-only points ledger, tamper-resistant loyalty mechanics

-- 1. VIP Tiers
CREATE TABLE IF NOT EXISTS public.vip_tiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  tier_level INTEGER NOT NULL DEFAULT 1,
  entry_points_threshold INTEGER NOT NULL DEFAULT 0,
  perks_summary TEXT,
  points_multiplier NUMERIC(4, 2) NOT NULL DEFAULT 1.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(store_id, tier_level),
  UNIQUE(store_id, name)
);

-- 2. Loyalty Accounts
CREATE TABLE IF NOT EXISTS public.loyalty_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
  points_balance INTEGER NOT NULL DEFAULT 0 CHECK (points_balance >= 0),
  lifetime_points INTEGER NOT NULL DEFAULT 0 CHECK (lifetime_points >= 0),
  tier_id UUID REFERENCES public.vip_tiers(id) ON DELETE SET NULL,
  referral_code TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(store_id, customer_id),
  UNIQUE(store_id, referral_code)
);

-- 3. Points Ledger (Strictly Append-Only)
CREATE TABLE IF NOT EXISTS public.points_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES public.loyalty_accounts(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
  points_change INTEGER NOT NULL,
  balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
  reason TEXT NOT NULL, -- 'signup_bonus', 'order_purchase', 'review_submitted', 'referral_earned', 'redemption', 'refund_reversal', 'manual_adjustment'
  source_event TEXT,
  order_id UUID,
  idempotency_key TEXT,
  actor_id UUID,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(store_id, idempotency_key)
);

-- 4. Earning Rules
CREATE TABLE IF NOT EXISTS public.earning_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  rule_type TEXT NOT NULL, -- 'order_spend', 'account_signup', 'product_review', 'referral_reward'
  points_amount INTEGER NOT NULL DEFAULT 0, -- Points per unit or flat points
  min_spend_cents INTEGER DEFAULT 0,
  max_points_per_order INTEGER,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 5. Reward Definitions
CREATE TABLE IF NOT EXISTS public.reward_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  points_cost INTEGER NOT NULL CHECK (points_cost > 0),
  reward_type TEXT NOT NULL, -- 'fixed_discount', 'percentage_discount', 'free_shipping'
  discount_value_cents INTEGER NOT NULL DEFAULT 0,
  discount_percent INTEGER NOT NULL DEFAULT 0,
  min_order_cents INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 6. Reward Redemptions
CREATE TABLE IF NOT EXISTS public.reward_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES public.loyalty_accounts(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
  reward_id UUID NOT NULL REFERENCES public.reward_definitions(id) ON DELETE CASCADE,
  points_spent INTEGER NOT NULL CHECK (points_spent > 0),
  discount_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'issued', -- 'issued', 'used', 'expired', 'cancelled'
  order_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  used_at TIMESTAMPTZ
);

-- 7. Referrals
CREATE TABLE IF NOT EXISTS public.referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  referrer_customer_id UUID NOT NULL REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
  referee_customer_id UUID NOT NULL REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
  referral_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'qualified', 'rewarded', 'fraud_blocked'
  qualifying_order_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  qualified_at TIMESTAMPTZ,
  rewarded_at TIMESTAMPTZ,
  fraud_reason TEXT,
  UNIQUE(store_id, referee_customer_id) -- A referee can only be referred once per store
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_loyalty_accounts_store_cust ON public.loyalty_accounts(store_id, customer_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_accounts_ref_code ON public.loyalty_accounts(store_id, referral_code);
CREATE INDEX IF NOT EXISTS idx_points_ledger_account ON public.points_ledger(store_id, account_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_points_ledger_customer ON public.points_ledger(store_id, customer_id);
CREATE INDEX IF NOT EXISTS idx_earning_rules_store ON public.earning_rules(store_id, is_active);
CREATE INDEX IF NOT EXISTS idx_reward_defs_store ON public.reward_definitions(store_id, is_active);
CREATE INDEX IF NOT EXISTS idx_reward_redemptions_store ON public.reward_redemptions(store_id, customer_id);
CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON public.referrals(store_id, referrer_customer_id);

-- Enable Row Level Security
ALTER TABLE public.vip_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.points_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.earning_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

-- Store access policies
CREATE POLICY "Store staff can manage vip_tiers"
  ON public.vip_tiers FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage loyalty_accounts"
  ON public.loyalty_accounts FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can view points_ledger"
  ON public.points_ledger FOR SELECT
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can insert points_ledger"
  ON public.points_ledger FOR INSERT
  WITH CHECK (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage earning_rules"
  ON public.earning_rules FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage reward_definitions"
  ON public.reward_definitions FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage reward_redemptions"
  ON public.reward_redemptions FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage referrals"
  ON public.referrals FOR ALL
  USING (public.user_has_store_access(store_id));
