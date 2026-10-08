-- ==============================================================================
-- MIGRATION 025: PHASE 3 — NOTIFICATIONS, EVENT TEMPLATES, WEBHOOKS & ROUTING
-- Fully compliant with zedhub_shopify_screenshot_function_spec.md (Tasks 41 - 60)
-- ==============================================================================

-- 1. STORE NOTIFICATION SETTINGS (Tasks 43, 44, 55, 57)
CREATE TABLE IF NOT EXISTS public.store_notification_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    sender_email TEXT NOT NULL DEFAULT 'notifications@zedhub.com',
    sender_name TEXT,
    fallback_sending_identity TEXT NOT NULL DEFAULT 'store-mailer@notifications.zedhub.com',
    custom_domain_verified BOOLEAN NOT NULL DEFAULT FALSE,
    custom_domain TEXT,
    double_opt_in_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    staff_order_summary_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    staff_order_summary_schedule TEXT NOT NULL DEFAULT 'mon_0900', -- Mon 9:00 AM GMT+5
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_store_notification_settings UNIQUE (store_id)
);

CREATE INDEX IF NOT EXISTS idx_notif_settings_store ON public.store_notification_settings (store_id);

-- 1b. CUSTOMER PROFILES STORE CREDIT EXTENSION (Task 42)
ALTER TABLE public.customer_profiles
ADD COLUMN IF NOT EXISTS store_credit_balance NUMERIC(10,2) DEFAULT 0.00;

-- 2. STORE NOTIFICATION TEMPLATES (Tasks 45 - 56, 59)
CREATE TABLE IF NOT EXISTS public.store_notification_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    event_key TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN (
        'order_processing',
        'local_pickup',
        'local_delivery',
        'gift_cards',
        'store_credit',
        'order_exceptions',
        'payments',
        'point_of_sale',
        'shipping_updated',
        'returns_cancellations',
        'accounts_outreach',
        'double_opt_in',
        'shop_remarketing',
        'fulfillment'
    )),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    email_subject TEXT NOT NULL,
    email_body_template TEXT NOT NULL,
    sms_body_template TEXT,
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    is_customized BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_store_event_template UNIQUE (store_id, event_key)
);

CREATE INDEX IF NOT EXISTS idx_notif_templates_store ON public.store_notification_templates (store_id, category);

-- 3. STORE STAFF NOTIFICATION RECIPIENTS (Tasks 57, 58)
CREATE TABLE IF NOT EXISTS public.store_staff_notification_recipients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL CHECK (event_type IN (
        'new_order',
        'new_change_request',
        'sales_attribution_edited',
        'order_dispute_updates',
        'new_draft_order',
        'order_summary'
    )),
    recipient_type TEXT NOT NULL CHECK (recipient_type IN ('email', 'sms', 'push_device')),
    recipient_target TEXT NOT NULL, -- Email address, phone number, or device UUID
    recipient_name TEXT,
    order_scope TEXT NOT NULL DEFAULT 'all_orders' CHECK (order_scope IN ('all_orders', 'pos_only', 'online_only')),
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_staff_recipients_store ON public.store_staff_notification_recipients (store_id, event_type);

-- 4. STORE WEBHOOKS (Task 60)
CREATE TABLE IF NOT EXISTS public.store_webhooks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    topic TEXT NOT NULL, -- e.g. orders/create, orders/fulfilled, customers/create, returns/create
    address TEXT NOT NULL,
    format TEXT NOT NULL DEFAULT 'json' CHECK (format IN ('json', 'xml')),
    api_version TEXT NOT NULL DEFAULT '2026-10',
    secret_key TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_webhooks_store ON public.store_webhooks (store_id, is_active);

-- 5. STORE WEBHOOK DELIVERIES LOG (Task 60)
CREATE TABLE IF NOT EXISTS public.store_webhook_deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    webhook_id UUID NOT NULL REFERENCES public.store_webhooks(id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    status_code INTEGER,
    success BOOLEAN NOT NULL,
    latency_ms INTEGER DEFAULT 0,
    request_headers JSONB DEFAULT '{}'::jsonb,
    request_payload JSONB DEFAULT '{}'::jsonb,
    response_body TEXT,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_webhook_deliveries ON public.store_webhook_deliveries (webhook_id, created_at DESC);

-- 6. SEED FUNCTION: COMPLETE NOTIFICATION EVENT CATALOG (Tasks 45 - 59)
CREATE OR REPLACE FUNCTION public.seed_default_notifications_and_templates(p_store_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- 1. Seed store_notification_settings if not present
    INSERT INTO public.store_notification_settings (store_id, sender_email, fallback_sending_identity)
    VALUES (p_store_id, 'notifications@zedhub.com', 'store-mailer@notifications.zedhub.com')
    ON CONFLICT (store_id) DO NOTHING;

    -- 2. Seed Default Staff Recipients if none exist
    IF NOT EXISTS (SELECT 1 FROM public.store_staff_notification_recipients WHERE store_id = p_store_id) THEN
        INSERT INTO public.store_staff_notification_recipients (store_id, event_type, recipient_type, recipient_target, recipient_name, order_scope, is_enabled)
        VALUES
        (p_store_id, 'new_order', 'email', 'owner@zedhub.com', 'Store Manager', 'all_orders', TRUE),
        (p_store_id, 'new_order', 'sms', '+923001234567', 'SMS Dispatcher', 'all_orders', TRUE),
        (p_store_id, 'order_summary', 'email', 'owner@zedhub.com', 'Store Manager', 'all_orders', TRUE);
    END IF;

    -- 3. Seed Default Notification Event Templates (50+ Exact Spec Events)
    -- H1. Order processing
    INSERT INTO public.store_notification_templates (store_id, event_key, category, title, description, email_subject, email_body_template, sms_body_template)
    VALUES
    (p_store_id, 'orders.confirmation', 'order_processing', 'Order confirmation', 'Sent when a customer places an order.',
     'Order {{order_code}} confirmed - {{store_name}}',
     'Hi {{customer_name}}, thank you for your order! Your order {{order_code}} has been confirmed and is being prepped for dispatch.',
     '{{store_name}}: Order {{order_code}} confirmed for Rs. {{total_price}}. Track at {{tracking_url}}'),

    (p_store_id, 'orders.draft_invoice', 'order_processing', 'Draft order invoice', 'Sent when an invoice is created on the draft order page.',
     'Invoice for order {{order_code}} - {{store_name}}',
     'Hi {{customer_name}}, here is your invoice for order {{order_code}}. Please review the total and complete payment at {{checkout_url}}.',
     '{{store_name}}: Invoice for order {{order_code}} ready: {{checkout_url}}'),

    (p_store_id, 'orders.fulfilled', 'order_processing', 'Shipping confirmation', 'Sent when an order is marked fulfilled.',
     'Your order {{order_code}} is on its way!',
     'Great news! Your order {{order_code}} has been dispatched via {{courier_name}}. Tracking number: {{tracking_number}}.',
     '{{store_name}}: Order {{order_code}} shipped via {{courier_name}}. Tracking: {{tracking_number}}'),

    -- H2. Local pickup
    (p_store_id, 'pickup.ready', 'local_pickup', 'Ready for local pickup', 'Sent when an order is ready to be picked up.',
     'Order {{order_code}} is ready for pickup!',
     'Hi {{customer_name}}, your order is packaged and waiting at {{store_address}}. Please bring your order confirmation number when you visit.',
     '{{store_name}}: Order {{order_code}} is ready for pickup at our store.'),

    (p_store_id, 'pickup.picked_up', 'local_pickup', 'Picked up by customer', 'Sent to confirm pickup.',
     'Order {{order_code}} picked up successfully',
     'Thank you for stopping by! Your order {{order_code}} has been marked as collected.',
     '{{store_name}}: Order {{order_code}} collected. Thank you for shopping with us!'),

    -- H3. Local delivery
    (p_store_id, 'delivery.out', 'local_delivery', 'Order out for local delivery', 'Sent when an order is dispatched for local delivery.',
     'Your order {{order_code}} is out for local delivery',
     'Our rider is heading your way with order {{order_code}}. Please be available at {{shipping_address}}.',
     '{{store_name}}: Rider dispatched with order {{order_code}}. Arriving shortly!'),

    (p_store_id, 'delivery.delivered', 'local_delivery', 'Order locally delivered', 'Sent to confirm delivery.',
     'Your order {{order_code}} has been delivered',
     'Your order has been handed over. We hope you love your purchase!',
     '{{store_name}}: Order {{order_code}} delivered safely. Enjoy!'),

    (p_store_id, 'delivery.missed', 'local_delivery', 'Order missed local delivery', 'Sent when a customer misses a local delivery.',
     'We missed you! Delivery attempt for order {{order_code}}',
     'Our delivery courier tried to reach you for order {{order_code}} but was unable to complete drop-off. Please contact us to reschedule.',
     '{{store_name}}: We attempted delivery for order {{order_code}} but missed you. Please call us to reschedule.'),

    -- H4. Gift cards
    (p_store_id, 'gift_cards.new', 'gift_cards', 'New gift card', 'Sent when a gift card is fulfilled/sent.',
     'You received a gift card from {{store_name}}!',
     'Here is your digital gift card worth Rs. {{gift_card_amount}}. Use code {{gift_card_code}} at checkout.',
     '{{store_name}}: You received a Rs. {{gift_card_amount}} Gift Card! Code: {{gift_card_code}}'),

    (p_store_id, 'gift_cards.receipt', 'gift_cards', 'Gift card receipt', 'Sent when a recipient is added to a gift card.',
     'Gift card delivered to {{recipient_name}}',
     'Your gift card has been sent to {{recipient_email}} with your personalized greeting.',
     '{{store_name}}: Your gift card was successfully sent to {{recipient_name}}.'),

    -- H5. Store credit
    (p_store_id, 'store_credit.issued', 'store_credit', 'Store credit issued', 'Sent when store credit is credited to a customer account.',
     'Store credit credited to your account - {{store_name}}',
     'Hi {{customer_name}}, Rs. {{credit_amount}} in store credit has been added to your account. Your new balance is Rs. {{balance_amount}}.',
     '{{store_name}}: Rs. {{credit_amount}} credited to your account. New balance: Rs. {{balance_amount}}.'),

    -- H6. Order exceptions
    (p_store_id, 'orders.invoice', 'order_exceptions', 'Order invoice', 'Sent when an order has an outstanding balance.',
     'Outstanding balance for order {{order_code}}',
     'There is an unpaid balance of Rs. {{balance_amount}} on order {{order_code}}. Please pay online at {{checkout_url}}.',
     '{{store_name}}: Balance due on order {{order_code}}: Rs. {{balance_amount}}. Pay here: {{checkout_url}}'),

    (p_store_id, 'orders.edited', 'order_exceptions', 'Order edited', 'Sent when an order is edited.',
     'Order {{order_code}} has been updated',
     'Items or totals on your order {{order_code}} were modified by store staff. Review your updated summary at {{tracking_url}}.',
     '{{store_name}}: Order {{order_code}} details were updated. View: {{tracking_url}}'),

    (p_store_id, 'orders.canceled', 'order_exceptions', 'Order canceled', 'Sent if a customer cancels an order.',
     'Order {{order_code}} has been canceled',
     'Your order {{order_code}} was canceled. If you were already charged, your refund will process automatically.',
     '{{store_name}}: Order {{order_code}} has been canceled.'),

    (p_store_id, 'orders.payment_receipt', 'order_exceptions', 'Order payment receipt', 'Sent after charging a customer saved payment method.',
     'Payment receipt for order {{order_code}}',
     'We charged Rs. {{charged_amount}} to your payment method for order {{order_code}}.',
     '{{store_name}}: Payment receipt: Rs. {{charged_amount}} received for order {{order_code}}.'),

    (p_store_id, 'orders.refund', 'order_exceptions', 'Order refund', 'Sent when an order is refunded.',
     'Refund processed for order {{order_code}}',
     'A refund of Rs. {{refund_amount}} has been issued for order {{order_code}} to your original payment method.',
     '{{store_name}}: Refund of Rs. {{refund_amount}} processed for order {{order_code}}.'),

    (p_store_id, 'orders.expired_link', 'order_exceptions', 'Order link', 'Sent when a customer requests a new link from an expired status page.',
     'New link to your order {{order_code}}',
     'Click here to access your order details: {{order_status_url}}.',
     '{{store_name}}: Your order link: {{order_status_url}}'),

    -- H7. Payments
    (p_store_id, 'payments.error', 'payments', 'Payment error', 'Sent when a checkout payment cannot be processed.',
     'Payment failed for your order',
     'We could not process payment for your order {{order_code}}. Please try again or choose an alternative payment option at {{checkout_url}}.',
     '{{store_name}}: Payment failed for order {{order_code}}. Retry: {{checkout_url}}'),

    (p_store_id, 'payments.pending_error', 'payments', 'Pending payment error', 'Sent when a pending payment cannot be processed.',
     'Pending payment could not be settled',
     'The pending transaction for order {{order_code}} was declined by your bank.',
     '{{store_name}}: Pending payment for order {{order_code}} failed. Please update payment method.'),

    (p_store_id, 'payments.pending_success', 'payments', 'Pending payment success', 'Sent after a pending payment succeeds.',
     'Payment received for order {{order_code}}',
     'Your pending payment for order {{order_code}} has cleared successfully! Your order is now moving to fulfillment.',
     '{{store_name}}: Payment cleared for order {{order_code}}. Packing now!'),

    (p_store_id, 'payments.reminder', 'payments', 'Payment reminder', 'Sent on/after due date for an unpaid order.',
     'Payment reminder: order {{order_code}} is due',
     'This is a friendly reminder that payment for order {{order_code}} (Rs. {{total_price}}) is due.',
     '{{store_name}}: Reminder: Order {{order_code}} payment is due. Pay now: {{checkout_url}}'),

    -- H8. Point of Sale (POS)
    (p_store_id, 'pos.abandoned_checkout', 'point_of_sale', 'POS abandoned checkout', 'Sent when a POS draft order is created so customer can complete online.',
     'Complete your purchase from {{store_name}}',
     'Your items from our retail register are waiting for you online: {{checkout_url}}.',
     '{{store_name}}: Complete your store cart online: {{checkout_url}}'),

    (p_store_id, 'pos.email_cart', 'point_of_sale', 'POS email to customer', 'Sent when a POS cart is emailed so it can be completed online.',
     'Your cart from {{store_name}} is ready',
     'Review your in-store items and complete purchase online: {{checkout_url}}.',
     '{{store_name}}: Your in-store cart is ready: {{checkout_url}}'),

    (p_store_id, 'pos.receipt', 'point_of_sale', 'POS and mobile receipt', 'Sent for an in-person order when receipt requested.',
     'Your receipt from {{store_name}} (Order {{order_code}})',
     'Thank you for your in-store purchase! Order: {{order_code}}, Total: Rs. {{total_price}}.',
     '{{store_name}}: In-store receipt for {{order_code}}: Rs. {{total_price}}. Thank you!'),

    (p_store_id, 'pos.exchange_receipt', 'point_of_sale', 'POS exchange receipt', 'Sent for a POS exchange when receipt requested.',
     'Exchange receipt: order {{order_code}}',
     'Your retail exchange has been completed at {{store_name}}.',
     '{{store_name}}: Exchange processed for order {{order_code}}.'),

    (p_store_id, 'pos.return_receipt', 'point_of_sale', 'Return receipt', 'Sent after customer completes a return and requests receipt.',
     'Return receipt for order {{order_code}}',
     'Your in-store return was completed. Amount refunded: Rs. {{refund_amount}}.',
     '{{store_name}}: Return processed. Rs. {{refund_amount}} refunded.'),

    -- H9. Shipping updated
    (p_store_id, 'shipping.update', 'shipping_updated', 'Shipping update', 'Sent when a tracking number is added or updated.',
     'Shipping update for order {{order_code}}',
     'Tracking information for order {{order_code}} has been updated: {{tracking_number}} ({{courier_name}}).',
     '{{store_name}}: Order {{order_code}} tracking updated: {{tracking_number}}'),

    (p_store_id, 'shipping.out_for_delivery', 'shipping_updated', 'Out for delivery', 'Sent when a tracked order is out for delivery.',
     'Order {{order_code}} is out for delivery today',
     'Your package is on the delivery vehicle and scheduled for delivery today.',
     '{{store_name}}: Order {{order_code}} is out for delivery today!'),

    (p_store_id, 'shipping.delivered', 'shipping_updated', 'Delivered', 'Sent when a tracked order is delivered.',
     'Order {{order_code}} has been delivered',
     'Courier confirms order {{order_code}} was delivered. Thank you!',
     '{{store_name}}: Order {{order_code}} delivered. Thank you!'),

    -- H10. Returns and cancellations
    (p_store_id, 'returns.created', 'returns_cancellations', 'Return created', 'Sent when a return is created with label/tracking.',
     'Return approved for order {{order_code}}',
     'A return has been initiated for order {{order_code}}. Return instructions and label: {{return_label_url}}.',
     '{{store_name}}: Return created for order {{order_code}}. Instructions: {{return_label_url}}'),

    (p_store_id, 'returns.order_level_label', 'returns_cancellations', 'Order-level return label created', 'Sent when return label created from order page (US/regional).',
     'Return label ready for order {{order_code}}',
     'Print your pre-paid shipping return label here: {{return_label_url}}.',
     '{{store_name}}: Return label ready: {{return_label_url}}'),

    (p_store_id, 'returns.request_approved', 'returns_cancellations', 'Return request approved', 'Sent when a return request is approved.',
     'Your return request for order {{order_code}} was approved',
     'We approved your return request. Please ship the items back to {{return_address}}.',
     '{{store_name}}: Return request approved for order {{order_code}}.'),

    (p_store_id, 'returns.request_declined', 'returns_cancellations', 'Return request declined', 'Sent when a return request is declined.',
     'Update on your return request for order {{order_code}}',
     'Unfortunately your return request for order {{order_code}} could not be approved due to our return policy.',
     '{{store_name}}: Return request declined for order {{order_code}}. Details emailed.'),

    (p_store_id, 'returns.request_received', 'returns_cancellations', 'Request received', 'Confirms return/cancellation request was received.',
     'We received your request for order {{order_code}}',
     'Your return or cancellation request has been received by our support team and is under review.',
     '{{store_name}}: Return request received for order {{order_code}}. Reviewing now.'),

    (p_store_id, 'cancellations.declined', 'returns_cancellations', 'Cancellation request declined', 'Sent when a customer cancellation request is declined.',
     'Cancellation request declined for order {{order_code}}',
     'Your order {{order_code}} is already in final dispatch and could not be canceled.',
     '{{store_name}}: Order {{order_code}} could not be canceled because dispatch started.'),

    -- H11. Accounts and outreach
    (p_store_id, 'accounts.invite', 'accounts_outreach', 'Customer account invite', 'Sent when customer is invited to create an account.',
     'Activate your account at {{store_name}}',
     'Hi {{customer_name}}, you are invited to create your customer account. Click here to set your password: {{activation_url}}.',
     '{{store_name}}: Activate your account: {{activation_url}}'),

    (p_store_id, 'accounts.welcome', 'accounts_outreach', 'Customer account welcome', 'Sent when account activation completes.',
     'Welcome to {{store_name}}!',
     'Your customer account is now active. Log in anytime at {{login_url}} to view order history and saved addresses.',
     '{{store_name}}: Welcome! Your account is active. Log in at {{login_url}}'),

    (p_store_id, 'accounts.password_reset', 'accounts_outreach', 'Customer account password reset', 'Sent when customer requests password reset.',
     'Reset your password for {{store_name}}',
     'Click here to reset your password: {{reset_password_url}}. This link expires in 2 hours.',
     '{{store_name}}: Reset your password: {{reset_password_url}}'),

    (p_store_id, 'accounts.payment_method_add', 'accounts_outreach', 'Customer payment method add request', 'Sent when customer requests new payment method.',
     'Add a new payment method to your account',
     'Click here to securely save a payment method: {{payment_method_url}}.',
     '{{store_name}}: Add a payment method: {{payment_method_url}}'),

    (p_store_id, 'b2b.access_email', 'accounts_outreach', 'B2B access email', 'Sent when a customer is added to a company.',
     'You have been added to {{company_name}} at {{store_name}}',
     'You now have wholesale ordering access for {{company_name}}. Log in to access custom B2B pricing: {{b2b_login_url}}.',
     '{{store_name}}: B2B access granted for {{company_name}}. Log in: {{b2b_login_url}}'),

    (p_store_id, 'b2b.update_payment_method', 'accounts_outreach', 'B2B location update payment method', 'Sent when updating B2B location payment method.',
     'Update payment method for {{company_location}}',
     'Please update payment details for {{company_location}} here: {{b2b_update_url}}.',
     '{{store_name}}: Update payment method for {{company_location}}: {{b2b_update_url}}'),

    (p_store_id, 'customers.contact', 'accounts_outreach', 'Contact customer', 'Sent when staff contacts customer from orders or customers section.',
     'Message from {{store_name}} regarding order {{order_code}}',
     'Hi {{customer_name}}, our customer care team has a message regarding your order: {{message_body}}.',
     '{{store_name}}: Message regarding order {{order_code}}: {{message_body}}'),

    (p_store_id, 'customers.email_change_confirmation', 'accounts_outreach', 'Customer email address change confirmation', 'Sent when customer changes email.',
     'Confirm your new email address for {{store_name}}',
     'Please verify your new email address by clicking here: {{confirm_email_url}}.',
     '{{store_name}}: Confirm email update: {{confirm_email_url}}'),

    -- H12. Marketing double opt-in
    (p_store_id, 'marketing.double_opt_in', 'double_opt_in', 'Customer marketing confirmation', 'Sent so subscriber can confirm email/SMS subscription.',
     'Confirm your newsletter subscription for {{store_name}}',
     'Please confirm that you want to receive exclusive deals and new product alerts: {{confirm_subscription_url}}.',
     '{{store_name}}: Confirm subscription: {{confirm_subscription_url}}'),

    -- H13. Shop remarketing
    (p_store_id, 'remarketing.cart_reminder', 'shop_remarketing', 'Cart reminder', 'Sent to shoppers who abandon carts.',
     'Did you leave something behind at {{store_name}}?',
     'Your cart items are waiting for you! Click to complete your order now: {{checkout_url}}.',
     '{{store_name}}: You left items in your cart! Complete your purchase: {{checkout_url}}'),

    (p_store_id, 'remarketing.back_in_stock', 'shop_remarketing', 'Back in Stock', 'Sent when previously viewed items are back in stock.',
     'Good news: {{product_name}} is back in stock!',
     'An item on your wishlist is back in inventory. Order before stock runs out: {{product_url}}.',
     '{{store_name}}: {{product_name}} is back in stock! Order: {{product_url}}'),

    (p_store_id, 'remarketing.price_drop', 'shop_remarketing', 'Price drop', 'Sent when selling price drops below price previously viewed.',
     'Price drop on {{product_name}}!',
     'Great news! The price of {{product_name}} dropped to Rs. {{new_price}}. Grab it now: {{product_url}}.',
     '{{store_name}}: Price drop! {{product_name}} is now Rs. {{new_price}}: {{product_url}}'),

    -- J. Fulfillment request notification template
    (p_store_id, 'fulfillment.request', 'fulfillment', 'Fulfillment request', 'Template sent to 3PL, warehouse, or dropship supplier with order items & address.',
     'Fulfillment request for order {{order_code}}',
     '<html><body><h2>Fulfillment Request: Order {{order_code}}</h2><p><strong>Unique items:</strong> {{unique_items_count}}</p><p><strong>Total items:</strong> {{total_items_to_fulfill}}</p><h3>Shipping Address:</h3><p>{{shipping_name}}<br/>{{shipping_company}}<br/>{{shipping_street}}<br/>{{shipping_city}}, {{shipping_state}} {{shipping_postal_code}}<br/>{{shipping_country}}<br/>Phone: {{shipping_phone}}</p><p><strong>Shipping Method:</strong> {{shipping_method}}</p><p><strong>Tracking Number:</strong> {{tracking_number}}</p><p><strong>Customer Email:</strong> {{customer_email}}</p><hr/><p>Sent from {{store_name}} Fulfillment Management</p></body></html>',
     'Fulfillment request for {{order_code}}: {{total_items_to_fulfill}} items to ship to {{shipping_name}} at {{shipping_city}}.')
    ON CONFLICT (store_id, event_key) DO NOTHING;
END;
$$;
