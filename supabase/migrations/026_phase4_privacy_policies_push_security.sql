-- ==============================================================================
-- MIGRATION 026: PHASE 4 - PRIVACY, POLICIES, PUSH NOTIFICATIONS & SECURITY
-- Implements Tasks 61 through 80 for ZedHub
-- ==============================================================================

-- 1. EXTEND STORES TABLE FOR COLLABORATOR ACCESS & SECURITY CODES (Tasks 76, 77)
ALTER TABLE public.stores 
ADD COLUMN IF NOT EXISTS collaborator_request_code TEXT DEFAULT LPAD(FLOOR(RANDOM() * 9000 + 1000)::TEXT, 4, '0'),
ADD COLUMN IF NOT EXISTS collaborator_code_required BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS collaborator_requests_enabled BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS network_intelligence_enabled BOOLEAN NOT NULL DEFAULT true;

-- 2. STORE PRIVACY SETTINGS (Tasks 61, 62, 63, 64, 65)
CREATE TABLE IF NOT EXISTS public.store_privacy_settings (
    store_id UUID PRIMARY KEY REFERENCES public.stores(id) ON DELETE CASCADE,
    privacy_policy_status TEXT NOT NULL DEFAULT 'automated' CHECK (privacy_policy_status IN ('automated', 'published', 'no_policy_set')),
    cookie_banner_enabled BOOLEAN NOT NULL DEFAULT true,
    cookie_banner_status TEXT NOT NULL DEFAULT 'automated' CHECK (cookie_banner_status IN ('automated', 'published', 'disabled')),
    cookie_banner_regions TEXT[] NOT NULL DEFAULT ARRAY['EU', 'EEA', 'UK', 'CA'],
    cookie_banner_position TEXT NOT NULL DEFAULT 'bottom' CHECK (cookie_banner_position IN ('bottom', 'top', 'modal')),
    data_sharing_opt_out_enabled BOOLEAN NOT NULL DEFAULT true,
    data_sharing_opt_out_status TEXT NOT NULL DEFAULT 'automated' CHECK (data_sharing_opt_out_status IN ('automated', 'published', 'disabled')),
    data_sharing_opt_out_regions TEXT[] NOT NULL DEFAULT ARRAY['US-CA', 'US-VA', 'US-CO', 'US-CT', 'US-UT'],
    network_intelligence_enabled BOOLEAN NOT NULL DEFAULT true,
    marketing_email_checkout_enabled BOOLEAN NOT NULL DEFAULT true,
    marketing_sms_checkout_enabled BOOLEAN NOT NULL DEFAULT true,
    marketing_double_opt_in_enabled BOOLEAN NOT NULL DEFAULT false,
    marketing_consent_tracking_enabled BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. STORE WRITTEN POLICIES (Tasks 61, 67, 68)
CREATE TABLE IF NOT EXISTS public.store_policies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    policy_type TEXT NOT NULL CHECK (policy_type IN (
        'return_refund',
        'privacy',
        'terms_of_service',
        'shipping',
        'contact_information',
        'legal_notice'
    )),
    title TEXT NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'no_policy_set' CHECK (status IN ('no_policy_set', 'automated', 'published')),
    is_automated BOOLEAN NOT NULL DEFAULT false,
    show_in_footer BOOLEAN NOT NULL DEFAULT true,
    show_at_checkout BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(store_id, policy_type)
);

CREATE INDEX IF NOT EXISTS idx_store_policies_store ON public.store_policies(store_id);
CREATE INDEX IF NOT EXISTS idx_store_policies_status ON public.store_policies(store_id, status);

-- 4. STORE DEFAULT POLICY RULES (Task 66)
CREATE TABLE IF NOT EXISTS public.store_policy_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    rule_name TEXT NOT NULL,
    rule_type TEXT NOT NULL CHECK (rule_type IN (
        'return_window',
        'restocking_fee',
        'return_shipping_fee',
        'final_sale',
        'condition_requirement'
    )),
    window_days INT DEFAULT 30,
    fee_type TEXT DEFAULT 'percentage' CHECK (fee_type IN ('flat', 'percentage', 'free')),
    fee_amount NUMERIC(10,2) DEFAULT 0,
    conditions JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_store_policy_rules_store ON public.store_policy_rules(store_id);

-- 5. MOBILE PUSH PREFERENCES & SOUNDS (Tasks 69, 70, 71, 72)
CREATE TABLE IF NOT EXISTS public.store_push_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    critical_alerts_enabled BOOLEAN NOT NULL DEFAULT true,
    fulfillments_enabled BOOLEAN NOT NULL DEFAULT true,
    new_orders_enabled BOOLEAN NOT NULL DEFAULT true,
    setup_tips_enabled BOOLEAN NOT NULL DEFAULT true,
    timeline_mentions_enabled BOOLEAN NOT NULL DEFAULT true,
    sounds_installed BOOLEAN NOT NULL DEFAULT true,
    sound_package_name TEXT NOT NULL DEFAULT 'zedhub_chime',
    security_updates_enabled BOOLEAN NOT NULL DEFAULT true,
    mfa_notifications_enabled BOOLEAN NOT NULL DEFAULT true,
    web_push_subscription JSONB DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(store_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_push_preferences_user ON public.store_push_preferences(store_id, user_id);

-- 6. STORE COLLABORATOR REQUESTS & REVOCATION (Tasks 76, 77, 78)
CREATE TABLE IF NOT EXISTS public.store_collaborator_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    applicant_name TEXT NOT NULL,
    applicant_email TEXT NOT NULL,
    organization TEXT DEFAULT '',
    requested_roles TEXT[] NOT NULL DEFAULT ARRAY['Online store editor'],
    message TEXT DEFAULT '',
    code_used TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'revoked')),
    reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_collaborator_requests_store ON public.store_collaborator_requests(store_id, status);

-- 7. CUSTOMER PRIVACY OPT-OUT TELEMETRY (Task 63)
CREATE TABLE IF NOT EXISTS public.customer_privacy_opt_outs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    customer_email TEXT NOT NULL,
    opt_out_type TEXT NOT NULL CHECK (opt_out_type IN ('do_not_sell', 'cookie_tracking', 'marketing_profiling')),
    ip_hash TEXT,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_privacy_opt_outs_store ON public.customer_privacy_opt_outs(store_id, customer_email);

-- 8. DEFAULT POLICY & PRIVACY SEED RPC
CREATE OR REPLACE FUNCTION public.seed_default_store_policies(p_store_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_store_name TEXT;
    v_store_email TEXT;
BEGIN
    -- Retrieve store details
    SELECT name, contact_email INTO v_store_name, v_store_email
    FROM public.stores
    WHERE id = p_store_id;

    IF v_store_name IS NULL THEN
        v_store_name := 'Our Store';
    END IF;
    IF v_store_email IS NULL OR v_store_email = '' THEN
        v_store_email := 'support@ourstore.com';
    END IF;

    -- Ensure store privacy settings exist
    INSERT INTO public.store_privacy_settings (store_id)
    VALUES (p_store_id)
    ON CONFLICT (store_id) DO NOTHING;

    -- Ensure Return & Refund Policy exists
    INSERT INTO public.store_policies (store_id, policy_type, title, content, status, is_automated, show_in_footer, show_at_checkout)
    VALUES (
        p_store_id,
        'return_refund',
        'Return and refund policy',
        '# Return and Refund Policy' || E'\n\n' ||
        'We have a 30-day return policy, which means you have 30 days after receiving your item to request a return.' || E'\n\n' ||
        '## Eligibility for Returns' || E'\n' ||
        'To be eligible for a return, your item must be in the same condition that you received it, unworn or unused, with tags, and in its original packaging. You will also need the receipt or proof of purchase.' || E'\n\n' ||
        '## Initiation Process' || E'\n' ||
        'To start a return, you can initiate a self-service return through your customer account portal or contact us at ' || v_store_email || '.' || E'\n\n' ||
        '## Refunds' || E'\n' ||
        'We will notify you once we have received and inspected your return. If approved, you will be automatically refunded on your original payment method or issued store credit within 10 business days.',
        'no_policy_set',
        false,
        true,
        true
    )
    ON CONFLICT (store_id, policy_type) DO NOTHING;

    -- Ensure Privacy Policy exists (defaults to automated & published as in screenshot)
    INSERT INTO public.store_policies (store_id, policy_type, title, content, status, is_automated, show_in_footer, show_at_checkout)
    VALUES (
        p_store_id,
        'privacy',
        'Privacy policy',
        '# Privacy Policy' || E'\n\n' ||
        'This Privacy Policy describes how ' || v_store_name || ' (the "Site", "we", "us", or "our") collects, uses, and discloses your personal information when you visit, use our services, or make a purchase from the Site.' || E'\n\n' ||
        '## Collecting Personal Information' || E'\n' ||
        'When you visit the Site, we collect certain information about your device, your interaction with the Site, and information necessary to process your purchases.' || E'\n\n' ||
        '## Order Information' || E'\n' ||
        'Examples of personal information collected: name, billing address, shipping address, payment information, email address, and phone number.' || E'\n' ||
        'Purpose of collection: to provide products or services to you to fulfill our contract, to process your payment information, arrange for shipping, and provide you with invoices and order confirmations.' || E'\n\n' ||
        '## Sharing Personal Information' || E'\n' ||
        'We share your Personal Information with service providers to help us provide our services and fulfill our contracts with you. We do not sell your personal data without your consent.' || E'\n\n' ||
        '## Contact' || E'\n' ||
        'For more information about our privacy practices, please contact us by e-mail at ' || v_store_email || '.',
        'published',
        true,
        true,
        true
    )
    ON CONFLICT (store_id, policy_type) DO NOTHING;

    -- Ensure Terms of Service exists
    INSERT INTO public.store_policies (store_id, policy_type, title, content, status, is_automated, show_in_footer, show_at_checkout)
    VALUES (
        p_store_id,
        'terms_of_service',
        'Terms of service',
        '# Terms of Service' || E'\n\n' ||
        '## Overview' || E'\n' ||
        'This website is operated by ' || v_store_name || '. Throughout the site, the terms "we", "us" and "our" refer to ' || v_store_name || '.' || E'\n\n' ||
        'By visiting our site and/or purchasing something from us, you engage in our "Service" and agree to be bound by the following terms and conditions ("Terms of Service", "Terms").' || E'\n\n' ||
        '## Online Store Terms' || E'\n' ||
        'By agreeing to these Terms of Service, you represent that you are at least the age of majority in your state or province of residence.' || E'\n\n' ||
        '## Accuracy of Billing and Account Information' || E'\n' ||
        'We reserve the right to refuse any order you place with us. In the event that we make a change to or cancel an order, we may attempt to notify you by contacting the e-mail and/or billing address/phone number provided at the time the order was made.',
        'no_policy_set',
        false,
        true,
        true
    )
    ON CONFLICT (store_id, policy_type) DO NOTHING;

    -- Ensure Shipping Policy exists
    INSERT INTO public.store_policies (store_id, policy_type, title, content, status, is_automated, show_in_footer, show_at_checkout)
    VALUES (
        p_store_id,
        'shipping',
        'Shipping policy',
        '# Shipping Policy' || E'\n\n' ||
        'All orders are processed within 1 to 3 business days (excluding weekends and holidays) after receiving your order confirmation email.' || E'\n\n' ||
        '## Domestic Shipping Rates and Estimates' || E'\n' ||
        'Shipping charges for your order will be calculated and displayed at checkout.' || E'\n\n' ||
        '## How do I check the status of my order?' || E'\n' ||
        'When your order has shipped, you will receive an email notification from us which will include a tracking number you can use to check its status.',
        'no_policy_set',
        false,
        true,
        true
    )
    ON CONFLICT (store_id, policy_type) DO NOTHING;

    -- Ensure Contact Information exists
    INSERT INTO public.store_policies (store_id, policy_type, title, content, status, is_automated, show_in_footer, show_at_checkout)
    VALUES (
        p_store_id,
        'contact_information',
        'Contact information',
        '# Contact Information' || E'\n\n' ||
        'Trade name: ' || v_store_name || E'\n' ||
        'Support Email: ' || v_store_email || E'\n' ||
        'Hours of Operation: Monday to Friday, 9:00 AM - 6:00 PM',
        'no_policy_set',
        false,
        true,
        true
    )
    ON CONFLICT (store_id, policy_type) DO NOTHING;

    -- Ensure Legal Notice exists
    INSERT INTO public.store_policies (store_id, policy_type, title, content, status, is_automated, show_in_footer, show_at_checkout)
    VALUES (
        p_store_id,
        'legal_notice',
        'Legal notice',
        '# Legal Notice' || E'\n\n' ||
        'All contents on this site, including texts, designs, logos, images, and audio clips, are the property of ' || v_store_name || ' and protected by applicable copyright and trademark laws.',
        'no_policy_set',
        false,
        true,
        true
    )
    ON CONFLICT (store_id, policy_type) DO NOTHING;

    -- Ensure default return policy rule exists
    INSERT INTO public.store_policy_rules (store_id, rule_name, rule_type, window_days, fee_type, fee_amount, conditions, is_active)
    VALUES (
        p_store_id,
        'Standard 30-Day Return Window',
        'return_window',
        30,
        'free',
        0,
        '{"require_receipt": true, "original_packaging": true}'::jsonb,
        true
    )
    ON CONFLICT DO NOTHING;

END;
$$;

-- 9. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE public.store_privacy_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_policy_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_push_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_collaborator_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_privacy_opt_outs ENABLE ROW LEVEL SECURITY;

-- Allow public read of published policies for storefront footer & checkout
CREATE POLICY "Public read published store policies"
ON public.store_policies FOR SELECT
TO anon, authenticated
USING (status = 'published');

-- Allow public read of privacy settings (cookie banner & opt out status)
CREATE POLICY "Public read privacy banner settings"
ON public.store_privacy_settings FOR SELECT
TO anon, authenticated
USING (true);

-- Allow public customer opt-out submissions
CREATE POLICY "Public customer opt out submissions"
ON public.customer_privacy_opt_outs FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Authenticated store staff management policies
CREATE POLICY "Staff manage store privacy settings"
ON public.store_privacy_settings FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.stores WHERE stores.id = store_privacy_settings.store_id));

CREATE POLICY "Staff manage store policies"
ON public.store_policies FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.stores WHERE stores.id = store_policies.store_id));

CREATE POLICY "Staff manage store policy rules"
ON public.store_policy_rules FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.stores WHERE stores.id = store_policy_rules.store_id));

CREATE POLICY "Staff manage push preferences"
ON public.store_push_preferences FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.stores WHERE stores.id = store_push_preferences.store_id));

CREATE POLICY "Staff manage collaborator requests"
ON public.store_collaborator_requests FOR ALL
TO authenticated
USING (EXISTS (SELECT 1 FROM public.stores WHERE stores.id = store_collaborator_requests.store_id));

CREATE POLICY "Staff view customer privacy opt outs"
ON public.customer_privacy_opt_outs FOR SELECT
TO authenticated
USING (EXISTS (SELECT 1 FROM public.stores WHERE stores.id = customer_privacy_opt_outs.store_id));
