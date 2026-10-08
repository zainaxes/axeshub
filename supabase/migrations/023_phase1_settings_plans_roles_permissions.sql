-- ==============================================================================
-- MIGRATION 023: PHASE 1 — CORE STORE SETTINGS, PLANS, USERS, ROLES & ACCESS
-- Fully compliant with zedhub_shopify_screenshot_function_spec.md
-- ==============================================================================

-- 1. STORES EXTENSIONS: GENERAL SETTINGS, DEFAULTS, ORDER PROCESSING, PLAN & ASSETS
ALTER TABLE public.stores
ADD COLUMN IF NOT EXISTS legal_business_name TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS business_country_region TEXT DEFAULT 'Pakistan',
ADD COLUMN IF NOT EXISTS business_tax_id TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS contact_email TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS phone_number TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS address_street TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS address_city TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS address_state TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS address_postal_code TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS address_country TEXT DEFAULT 'Pakistan',
ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'PKR',
ADD COLUMN IF NOT EXISTS backup_region TEXT DEFAULT 'Pakistan',
ADD COLUMN IF NOT EXISTS unit_system TEXT DEFAULT 'metric',
ADD COLUMN IF NOT EXISTS weight_unit TEXT DEFAULT 'kg',
ADD COLUMN IF NOT EXISTS store_timezone TEXT DEFAULT 'Asia/Karachi',
ADD COLUMN IF NOT EXISTS order_id_prefix TEXT DEFAULT '#',
ADD COLUMN IF NOT EXISTS order_id_suffix TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS auto_fulfill_mode TEXT DEFAULT 'none',
ADD COLUMN IF NOT EXISTS auto_archive_orders BOOLEAN DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS brand_assets JSONB DEFAULT '{"logo": null, "cover": null, "slogan": "", "short_description": "", "colors": {"primary": "#10b981", "contrast": "#000000"}}'::jsonb,
ADD COLUMN IF NOT EXISTS metafields_config JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS plan_tier TEXT DEFAULT 'basic',
ADD COLUMN IF NOT EXISTS trial_status TEXT DEFAULT 'active',
ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '14 days'),
ADD COLUMN IF NOT EXISTS collaborator_code TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS collaborator_access_enabled BOOLEAN DEFAULT TRUE;

-- 2. STORE ROLES TABLE
CREATE TABLE IF NOT EXISTS public.store_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    scope TEXT NOT NULL DEFAULT 'point_of_sale' CHECK (scope IN ('point_of_sale', 'store', 'organization')),
    grant_manager_approval BOOLEAN NOT NULL DEFAULT FALSE,
    is_system BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_store_role_name UNIQUE (store_id, name)
);

CREATE INDEX IF NOT EXISTS idx_store_roles_store ON public.store_roles (store_id);

-- 3. STORE ROLE PERMISSIONS TABLE
CREATE TABLE IF NOT EXISTS public.store_role_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role_id UUID NOT NULL REFERENCES public.store_roles(id) ON DELETE CASCADE,
    permission_key TEXT NOT NULL,
    requires_manager_approval BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_role_perm UNIQUE (role_id, permission_key)
);

CREATE INDEX IF NOT EXISTS idx_role_perms_role ON public.store_role_permissions (role_id);
CREATE INDEX IF NOT EXISTS idx_role_perms_key ON public.store_role_permissions (permission_key);

-- 4. STORE STAFF / USERS TABLE
CREATE TABLE IF NOT EXISTS public.store_staff (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    email TEXT NOT NULL,
    user_type TEXT NOT NULL DEFAULT 'admin' CHECK (user_type IN ('admin', 'pos')),
    role_id UUID REFERENCES public.store_roles(id) ON DELETE SET NULL,
    secure_signin_required BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'invited', 'suspended')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_store_staff_email UNIQUE (store_id, email)
);

CREATE INDEX IF NOT EXISTS idx_store_staff_store ON public.store_staff (store_id);
CREATE INDEX IF NOT EXISTS idx_store_staff_user ON public.store_staff (user_id);

-- 5. USER ACTIVITY LOGS (AUDIT TRAIL)
CREATE TABLE IF NOT EXISTS public.user_activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    actor_name TEXT NOT NULL DEFAULT 'Store Owner',
    actor_email TEXT NOT NULL DEFAULT '',
    event_type TEXT NOT NULL,
    description TEXT NOT NULL,
    scope TEXT DEFAULT 'Store',
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_store_time ON public.user_activity_logs (store_id, created_at DESC);

-- 6. SEED DEFAULT SYSTEM ROLES FUNCTION
CREATE OR REPLACE FUNCTION public.seed_default_store_roles(p_store_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    r_id UUID;
BEGIN
    -- Check if roles already exist for this store
    IF EXISTS (SELECT 1 FROM public.store_roles WHERE store_id = p_store_id) THEN
        RETURN;
    END IF;

    -- 1. Associate (Point of Sale)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'Associate', 'Standard floor staff for store orders and customer assistance.', 'point_of_sale', FALSE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'checkout.custom_sales'),
    (r_id, 'checkout.shipping_delivery_orders'),
    (r_id, 'customers.create'),
    (r_id, 'customers.view_details');

    -- 2. Cashier (Point of Sale)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'Cashier', 'Register operations, processing sales, returns, and cash handling.', 'point_of_sale', FALSE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'checkout.custom_sales'),
    (r_id, 'checkout.offline_payments'),
    (r_id, 'discounts.codes'),
    (r_id, 'orders.manage_all_locations'),
    (r_id, 'register.manage_payment_tracking'),
    (r_id, 'register.start_end_sessions'),
    (r_id, 'register.open_drawer');

    -- 3. Customer support (Store)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'Customer support', 'View orders, manage inquiries, customer records, and returns.', 'store', FALSE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'orders.manage_all_locations'),
    (r_id, 'orders.return_exchange'),
    (r_id, 'orders.complete_returns'),
    (r_id, 'customers.view_details'),
    (r_id, 'customers.edit_details'),
    (r_id, 'customers.view_metafields');

    -- 4. Limited permissions (Point of Sale)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'Limited permissions', 'Restricted access for temporary or seasonal floor staff.', 'point_of_sale', FALSE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'checkout.custom_sales'),
    (r_id, 'customers.view_details');

    -- 5. Marketer (Store)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'Marketer', 'Marketing campaigns, discounts, customer segmentation, and analytics.', 'store', FALSE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'discounts.custom'),
    (r_id, 'discounts.codes'),
    (r_id, 'customers.view_details'),
    (r_id, 'customers.view_abandoned_checkouts'),
    (r_id, 'analytics.view_device_location');

    -- 6. Merchandiser (Store)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'Merchandiser', 'Product catalog, inventory transfers, and collection curation.', 'store', FALSE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'inventory.manage_transfers'),
    (r_id, 'orders.manage_all_locations'),
    (r_id, 'orders.restock');

    -- 7. Online store editor (Store)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'Online store editor', 'Design storefront themes, pages, navigation, and brand assets.', 'store', FALSE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'settings.customize_smart_grid'),
    (r_id, 'customers.view_metafields');

    -- 8. Sales associate (Point of Sale)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'Sales associate', 'Assisted selling, cart management, and customer profile updates.', 'point_of_sale', FALSE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'checkout.custom_sales'),
    (r_id, 'checkout.saved_carts'),
    (r_id, 'customers.create'),
    (r_id, 'customers.view_details'),
    (r_id, 'customers.edit_details');

    -- 9. Store manager (Point of Sale)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'Store manager', 'Full location management with manager approval override capabilities.', 'point_of_sale', TRUE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key, requires_manager_approval) VALUES
    (r_id, 'checkout.custom_sales', FALSE),
    (r_id, 'checkout.taxes', FALSE),
    (r_id, 'checkout.offline_payments', FALSE),
    (r_id, 'discounts.custom', FALSE),
    (r_id, 'discounts.codes', FALSE),
    (r_id, 'orders.manage_all_locations', FALSE),
    (r_id, 'orders.return_exchange', FALSE),
    (r_id, 'orders.cancel', FALSE),
    (r_id, 'orders.return_ineligible', FALSE),
    (r_id, 'register.manage_payment_tracking', FALSE),
    (r_id, 'register.open_drawer', FALSE),
    (r_id, 'register.cash_out_gift_cards', FALSE),
    (r_id, 'settings.switch_device_location', FALSE);

    -- 10. App developer (Organization)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'App developer', 'API integration, POS UI extensions, and developer settings.', 'organization', FALSE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'apps.use_pos_apps'),
    (r_id, 'apps.manage_pos_extensions'),
    (r_id, 'settings.manage_other_payments');

    -- 11. Administrator (Organization)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'Administrator', 'Full administrative authority across all organization channels.', 'organization', TRUE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'checkout.custom_sales'),
    (r_id, 'checkout.shipping_delivery_orders'),
    (r_id, 'checkout.saved_carts'),
    (r_id, 'checkout.taxes'),
    (r_id, 'checkout.offline_payments'),
    (r_id, 'discounts.custom'),
    (r_id, 'discounts.codes'),
    (r_id, 'orders.manage_all_locations'),
    (r_id, 'orders.sales_attribution'),
    (r_id, 'orders.return_exchange'),
    (r_id, 'orders.return_ineligible'),
    (r_id, 'orders.unverified_returns'),
    (r_id, 'orders.complete_returns'),
    (r_id, 'orders.restock'),
    (r_id, 'orders.remove_unfulfilled'),
    (r_id, 'orders.cancel'),
    (r_id, 'orders.draft_orders'),
    (r_id, 'orders.fulfill_orders'),
    (r_id, 'orders.reassign_cancel_fulfillment'),
    (r_id, 'customers.create'),
    (r_id, 'customers.delete'),
    (r_id, 'customers.view_details'),
    (r_id, 'customers.edit_details'),
    (r_id, 'customers.view_metafields'),
    (r_id, 'customers.edit_metafields'),
    (r_id, 'customers.view_abandoned_checkouts'),
    (r_id, 'customers.manage_store_credit'),
    (r_id, 'customers.redeem_store_credit'),
    (r_id, 'inventory.manage_transfers'),
    (r_id, 'apps.use_pos_apps'),
    (r_id, 'apps.manage_pos_extensions'),
    (r_id, 'analytics.view_device_location'),
    (r_id, 'register.manage_payment_tracking'),
    (r_id, 'register.view_session_history'),
    (r_id, 'register.start_end_sessions'),
    (r_id, 'register.access_cash_tracking_pos'),
    (r_id, 'register.end_sessions_admin'),
    (r_id, 'register.open_drawer'),
    (r_id, 'register.cash_out_gift_cards'),
    (r_id, 'settings.customize_smart_grid'),
    (r_id, 'settings.manage_other_payments'),
    (r_id, 'settings.manage_offline_payments'),
    (r_id, 'settings.switch_offline_checkout'),
    (r_id, 'settings.manage_receipt_settings'),
    (r_id, 'settings.manage_required_checkout_info'),
    (r_id, 'settings.switch_device_location');

    -- 12. POS administrator (Organization)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'POS administrator', 'Organization-wide management of all POS hardware and locations.', 'organization', TRUE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'checkout.custom_sales'),
    (r_id, 'checkout.taxes'),
    (r_id, 'checkout.offline_payments'),
    (r_id, 'register.manage_payment_tracking'),
    (r_id, 'register.view_session_history'),
    (r_id, 'register.start_end_sessions'),
    (r_id, 'register.access_cash_tracking_pos'),
    (r_id, 'register.end_sessions_admin'),
    (r_id, 'register.open_drawer'),
    (r_id, 'register.cash_out_gift_cards'),
    (r_id, 'settings.customize_smart_grid'),
    (r_id, 'settings.manage_other_payments'),
    (r_id, 'settings.manage_offline_payments'),
    (r_id, 'settings.switch_offline_checkout'),
    (r_id, 'settings.manage_receipt_settings'),
    (r_id, 'settings.manage_required_checkout_info'),
    (r_id, 'settings.switch_device_location');

    -- 13. POS full permissions (Point of Sale)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'POS full permissions', 'Unrestricted POS register, checkout, inventory, and order control.', 'point_of_sale', TRUE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'checkout.custom_sales'),
    (r_id, 'checkout.shipping_delivery_orders'),
    (r_id, 'checkout.saved_carts'),
    (r_id, 'checkout.taxes'),
    (r_id, 'checkout.offline_payments'),
    (r_id, 'discounts.custom'),
    (r_id, 'discounts.codes'),
    (r_id, 'orders.manage_all_locations'),
    (r_id, 'orders.return_exchange'),
    (r_id, 'orders.return_ineligible'),
    (r_id, 'orders.unverified_returns'),
    (r_id, 'orders.complete_returns'),
    (r_id, 'orders.restock'),
    (r_id, 'orders.remove_unfulfilled'),
    (r_id, 'orders.cancel'),
    (r_id, 'orders.draft_orders'),
    (r_id, 'orders.fulfill_orders'),
    (r_id, 'register.manage_payment_tracking'),
    (r_id, 'register.view_session_history'),
    (r_id, 'register.start_end_sessions'),
    (r_id, 'register.open_drawer'),
    (r_id, 'register.cash_out_gift_cards');

    -- 14. POS device setup (Point of Sale)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'POS device setup', 'Permission to link and configure physical register terminals and printers.', 'point_of_sale', FALSE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'settings.switch_device_location'),
    (r_id, 'settings.manage_receipt_settings'),
    (r_id, 'settings.customize_smart_grid');

    -- 15. POS user administrator (Point of Sale)
    INSERT INTO public.store_roles (store_id, name, description, scope, grant_manager_approval, is_system)
    VALUES (p_store_id, 'POS user administrator', 'Manage POS staff accounts, PINs, and register assignments.', 'point_of_sale', TRUE, TRUE)
    RETURNING id INTO r_id;
    INSERT INTO public.store_role_permissions (role_id, permission_key) VALUES
    (r_id, 'settings.manage_required_checkout_info'),
    (r_id, 'settings.switch_device_location');

END;
$$;
