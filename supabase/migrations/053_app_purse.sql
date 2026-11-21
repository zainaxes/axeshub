-- Migration 053: App Market - Purse (Gift Cards, Store Credit & Monetary Liabilities)
-- Secure hashed gift card storage, store credit accounts, and immutable financial ledger

CREATE TABLE IF NOT EXISTS public.gift_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    code_hash TEXT NOT NULL UNIQUE,
    last_four TEXT NOT NULL,
    initial_balance_cents INTEGER NOT NULL,
    current_balance_cents INTEGER NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USD',
    customer_id UUID REFERENCES public.customer_profiles(id) ON DELETE SET NULL,
    recipient_email TEXT,
    message TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'depleted', 'expired', 'disabled')),
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.store_credit_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
    current_balance_cents INTEGER NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'USD',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_credit_account UNIQUE (store_id, customer_id, currency)
);

CREATE TABLE IF NOT EXISTS public.credit_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    instrument_type TEXT NOT NULL CHECK (instrument_type IN ('gift_card', 'store_credit')),
    instrument_id UUID NOT NULL,
    customer_id UUID REFERENCES public.customer_profiles(id) ON DELETE SET NULL,
    entry_type TEXT NOT NULL CHECK (entry_type IN ('issuance', 'redemption', 'refund_to_credit', 'void', 'manual_adjustment')),
    amount_cents INTEGER NOT NULL, -- Positive for credit, negative for debit
    balance_after_cents INTEGER NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USD',
    order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
    actor_id TEXT,
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_gift_cards_store ON public.gift_cards(store_id, status);
CREATE INDEX IF NOT EXISTS idx_gift_cards_code_hash ON public.gift_cards(code_hash);
CREATE INDEX IF NOT EXISTS idx_store_credit_accounts_lookup ON public.store_credit_accounts(store_id, customer_id);
CREATE INDEX IF NOT EXISTS idx_credit_ledger_store ON public.credit_ledger(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_credit_ledger_instrument ON public.credit_ledger(instrument_id);

ALTER TABLE public.gift_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_credit_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_ledger ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage gift cards') THEN
        CREATE POLICY "Admins manage gift cards" ON public.gift_cards FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage store credit accounts') THEN
        CREATE POLICY "Admins manage store credit accounts" ON public.store_credit_accounts FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage credit ledger') THEN
        CREATE POLICY "Admins manage credit ledger" ON public.credit_ledger FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
END $$;
