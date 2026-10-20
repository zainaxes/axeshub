-- ==============================================================================
-- MIGRATION 024: PHASE 2 — CHECKOUT, PAYMENTS, CUSTOMER ACCOUNTS & MANUAL FLOWS
-- Fully compliant with zedot_shopify_screenshot_function_spec.md (Tasks 21 - 40)
-- ==============================================================================

-- 1. CHECKOUT CONFIGURATIONS TABLE (Task 21 - 31)
CREATE TABLE IF NOT EXISTS public.checkout_configurations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL DEFAULT 'Default Checkout',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    contact_method TEXT NOT NULL DEFAULT 'phone_or_email' CHECK (contact_method IN ('phone_or_email', 'email_only')),
    show_shop_tracking_link BOOLEAN NOT NULL DEFAULT TRUE,
    require_signin BOOLEAN NOT NULL DEFAULT FALSE,
    name_requirement TEXT NOT NULL DEFAULT 'first_and_last_name' CHECK (name_requirement IN ('first_and_last_name', 'only_last_name')),
    company_name_behavior TEXT NOT NULL DEFAULT 'optional' CHECK (company_name_behavior IN ('dont_include', 'optional', 'required')),
    address_line_2_behavior TEXT NOT NULL DEFAULT 'optional' CHECK (address_line_2_behavior IN ('dont_include', 'optional', 'required')),
    shipping_phone_behavior TEXT NOT NULL DEFAULT 'required' CHECK (shipping_phone_behavior IN ('dont_include', 'optional', 'required')),
    email_marketing_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    email_marketing_preselect BOOLEAN NOT NULL DEFAULT FALSE,
    email_marketing_copy TEXT DEFAULT 'Email me with news and offers',
    sms_marketing_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    sms_marketing_copy TEXT DEFAULT 'Send me news and offers via SMS',
    whatsapp_marketing_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    whatsapp_marketing_copy TEXT DEFAULT 'Send me order updates and exclusive deals via WhatsApp',
    tipping_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    tipping_percentages INTEGER[] DEFAULT '{5, 10, 15}'::INTEGER[],
    checkout_language TEXT NOT NULL DEFAULT 'en',
    use_shipping_as_billing BOOLEAN NOT NULL DEFAULT TRUE,
    add_to_cart_limit_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    max_cart_item_quantity INTEGER NOT NULL DEFAULT 10,
    checkout_rules JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_checkout_configs_store ON public.checkout_configurations (store_id, is_active);

-- 2. STORE PAYMENT GATEWAYS (Tasks 32, 33)
CREATE TABLE IF NOT EXISTS public.store_payment_gateways (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    provider_key TEXT NOT NULL,
    display_name TEXT NOT NULL,
    is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    credentials JSONB DEFAULT '{}'::jsonb,
    transaction_fee_rate NUMERIC(5,2) DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_store_gateway UNIQUE (store_id, provider_key)
);

CREATE INDEX IF NOT EXISTS idx_gateways_store ON public.store_payment_gateways (store_id);

-- 3. STORE MANUAL PAYMENT METHODS (Tasks 35, 36, 37)
CREATE TABLE IF NOT EXISTS public.store_manual_payment_methods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('cod', 'bank_deposit', 'money_order', 'custom')),
    name TEXT NOT NULL,
    additional_details TEXT DEFAULT '',
    payment_instructions TEXT DEFAULT '',
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    requires_approval_before_fulfillment BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_manual_payments_store ON public.store_manual_payment_methods (store_id, sort_order);

-- 4. STORES EXTENSIONS FOR PAYMENTS, GIFTCARDS, APPLE WALLET & CUSTOMER ACCOUNTS (Tasks 34, 38, 39, 40)
ALTER TABLE public.stores
ADD COLUMN IF NOT EXISTS payment_capture_method TEXT DEFAULT 'automatic',
ADD COLUMN IF NOT EXISTS gift_card_expiration_type TEXT DEFAULT 'no_expiry',
ADD COLUMN IF NOT EXISTS gift_card_expiration_months INTEGER DEFAULT 12,
ADD COLUMN IF NOT EXISTS apple_wallet_passes_enabled BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS apple_wallet_pass_type_id TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS customer_accounts_sign_in_links_enabled BOOLEAN DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS customer_accounts_version TEXT DEFAULT 'new',
ADD COLUMN IF NOT EXISTS customer_accounts_url TEXT DEFAULT '/account',
ADD COLUMN IF NOT EXISTS customer_accounts_self_serve_returns BOOLEAN DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS customer_accounts_store_credit_visible BOOLEAN DEFAULT TRUE;

-- 4b. ORDERS EXTENSIONS FOR CHECKOUT & MANUAL PAYMENTS (Tasks 27, 35, 36)
ALTER TABLE public.orders
ADD COLUMN IF NOT EXISTS tip_amount NUMERIC(10,2) DEFAULT 0.00,
ADD COLUMN IF NOT EXISTS requires_approval_before_fulfillment BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS manual_payment_approved BOOLEAN DEFAULT FALSE;

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_payment_method_check;

-- 5. FUNCTION: SEED DEFAULT CHECKOUT & MANUAL PAYMENTS FOR A STORE
CREATE OR REPLACE FUNCTION public.seed_default_checkout_and_payments(p_store_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Seed Checkout Configuration if none exists
    IF NOT EXISTS (SELECT 1 FROM public.checkout_configurations WHERE store_id = p_store_id) THEN
        INSERT INTO public.checkout_configurations (store_id, name, is_active)
        VALUES (p_store_id, 'Default Checkout', TRUE);
    END IF;

    -- Seed Built-in Manual Payment Methods if none exist
    IF NOT EXISTS (SELECT 1 FROM public.store_manual_payment_methods WHERE store_id = p_store_id) THEN
        -- Cash on Delivery (COD)
        INSERT INTO public.store_manual_payment_methods (store_id, type, name, additional_details, payment_instructions, is_enabled, requires_approval_before_fulfillment, sort_order)
        VALUES (
            p_store_id,
            'cod',
            'Cash on Delivery (COD)',
            'Pay in cash upon doorstep delivery anywhere across Pakistan.',
            'Please keep exact cash ready for the courier representative at the time of delivery.',
            TRUE,
            TRUE,
            1
        );

        -- Bank Deposit
        INSERT INTO public.store_manual_payment_methods (store_id, type, name, additional_details, payment_instructions, is_enabled, requires_approval_before_fulfillment, sort_order)
        VALUES (
            p_store_id,
            'bank_deposit',
            'Bank Deposit / Raast / IBFT',
            'Direct electronic transfer to our official bank account or Raast ID.',
            'Transfer funds to Account Title: zainaxes Commerce, IBAN: PK36MEZN0000000000000000. Send receipt screenshot via WhatsApp to confirm dispatch.',
            TRUE,
            TRUE,
            2
        );

        -- Money Order
        INSERT INTO public.store_manual_payment_methods (store_id, type, name, additional_details, payment_instructions, is_enabled, requires_approval_before_fulfillment, sort_order)
        VALUES (
            p_store_id,
            'money_order',
            'Money Order',
            'Postal money order or cashier cheque.',
            'Mail cashier cheque payable to store head office before order picking starts.',
            FALSE,
            TRUE,
            3
        );
    END IF;

    -- Seed Default Payment Gateways
    IF NOT EXISTS (SELECT 1 FROM public.store_payment_gateways WHERE store_id = p_store_id) THEN
        INSERT INTO public.store_payment_gateways (store_id, provider_key, display_name, is_enabled, transaction_fee_rate)
        VALUES
        (p_store_id, 'jazzcash', 'JazzCash Mobile Account & Card', FALSE, 2.50),
        (p_store_id, 'easypaisa', 'Easypaisa Mobile Wallet', FALSE, 2.50),
        (p_store_id, 'payfast', 'PayFast Online Debit/Credit Cards', FALSE, 2.90),
        (p_store_id, 'stripe', 'Stripe (International Cards & Apple Pay)', FALSE, 3.40);
    END IF;
END;
$$;
