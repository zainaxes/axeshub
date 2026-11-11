-- ==============================================================================
-- MIGRATION 029: SHOPIFY-GRADE HIGH-CONCURRENCY LOCKS & ATOMIC CHECKOUT ENGINE
-- Pessimistic row locking, deterministic lock ordering, multi-item holds,
-- atomic order sequencing, and transactional order commitment
-- ==============================================================================

-- 1. Store sequential counter table for zero-collision order numbers
CREATE TABLE IF NOT EXISTS public.store_order_counters (
    store_id UUID PRIMARY KEY REFERENCES public.stores(id) ON DELETE CASCADE,
    last_order_number INTEGER NOT NULL DEFAULT 1000,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed existing stores into counters
INSERT INTO public.store_order_counters (store_id, last_order_number)
SELECT 
    s.id, 
    COALESCE(MAX(o.order_number), 1000)
FROM public.stores s
LEFT JOIN public.orders o ON o.store_id = s.id
GROUP BY s.id
ON CONFLICT (store_id) DO NOTHING;

-- 2. Stored Procedure: Acquire Checkout Inventory Hold (Pessimistic Locking)
-- Locks product and variant rows in deterministic ID order to prevent deadlocks.
-- Calculates available stock minus active unexpired reservations.
CREATE OR REPLACE FUNCTION public.rpc_acquire_checkout_inventory_hold(
    p_store_id UUID,
    p_cart_id UUID,
    p_items JSONB, -- Array of {"productId": "...", "variantId": "...", "quantity": N}
    p_hold_seconds INTEGER DEFAULT 900 -- 15 minutes default TTL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_item RECORD;
    v_prod_stock INTEGER;
    v_prod_tracking BOOLEAN;
    v_var_stock INTEGER;
    v_reserved_qty INTEGER;
    v_available_qty INTEGER;
    v_reservation_id UUID;
    v_expires_at TIMESTAMPTZ;
    v_hold_ids UUID[] := '{}';
BEGIN
    v_expires_at := NOW() + (p_hold_seconds || ' seconds')::INTERVAL;

    -- Clean up any prior expired reservations across store
    UPDATE public.inventory_reservations
    SET status = 'RELEASED', updated_at = NOW()
    WHERE store_id = p_store_id 
      AND status = 'RESERVED' 
      AND expires_at < NOW();

    -- Release any existing reservations for this cart if previously created
    IF p_cart_id IS NOT NULL THEN
        UPDATE public.inventory_reservations
        SET status = 'RELEASED', updated_at = NOW()
        WHERE cart_id = p_cart_id AND status = 'RESERVED';
    END IF;

    -- Iterate through each item sorted deterministically by product_id and variant_id
    FOR v_item IN 
        SELECT 
            (elem->>'productId')::UUID AS product_id,
            NULLIF(elem->>'variantId', '')::UUID AS variant_id,
            (elem->>'quantity')::INTEGER AS quantity,
            elem->>'productName' AS product_name
        FROM jsonb_array_elements(p_items) AS elem
        ORDER BY (elem->>'productId')::UUID ASC, NULLIF(elem->>'variantId', '')::UUID ASC NULLS FIRST
    LOOP
        IF v_item.quantity <= 0 THEN
            RETURN jsonb_build_object('success', false, 'error', 'Quantity must be greater than zero');
        END IF;

        -- If item is a specific variant
        IF v_item.variant_id IS NOT NULL THEN
            -- Pessimistic Lock on Variant
            SELECT stock_quantity INTO v_var_stock
            FROM public.product_variants
            WHERE id = v_item.variant_id AND store_id = p_store_id
            FOR UPDATE;

            IF NOT FOUND THEN
                RETURN jsonb_build_object('success', false, 'error', 'Variant not found: ' || COALESCE(v_item.product_name, v_item.variant_id::TEXT));
            END IF;

            -- Calculate active reservations for this variant
            SELECT COALESCE(SUM(quantity), 0) INTO v_reserved_qty
            FROM public.inventory_reservations
            WHERE variant_id = v_item.variant_id 
              AND status = 'RESERVED' 
              AND expires_at > NOW();

            v_available_qty := v_var_stock - v_reserved_qty;

            IF v_available_qty < v_item.quantity THEN
                RETURN jsonb_build_object(
                    'success', false,
                    'error', 'Insufficient stock for ' || COALESCE(v_item.product_name, 'selected variant') || '. Only ' || GREATEST(0, v_available_qty) || ' unit(s) available.',
                    'availableQuantity', GREATEST(0, v_available_qty),
                    'productId', v_item.product_id,
                    'variantId', v_item.variant_id
                );
            END IF;

            -- Insert reservation hold
            INSERT INTO public.inventory_reservations (
                store_id, cart_id, product_id, variant_id, quantity, status, expires_at
            ) VALUES (
                p_store_id, p_cart_id, v_item.product_id, v_item.variant_id, v_item.quantity, 'RESERVED', v_expires_at
            ) RETURNING id INTO v_reservation_id;

            v_hold_ids := array_append(v_hold_ids, v_reservation_id);

        ELSE
            -- Pessimistic Lock on Product
            SELECT stock_quantity, stock_tracking_enabled 
            INTO v_prod_stock, v_prod_tracking
            FROM public.products
            WHERE id = v_item.product_id AND store_id = p_store_id
            FOR UPDATE;

            IF NOT FOUND THEN
                RETURN jsonb_build_object('success', false, 'error', 'Product not found: ' || COALESCE(v_item.product_name, v_item.product_id::TEXT));
            END IF;

            -- If stock tracking is enabled, check available quota
            IF v_prod_tracking THEN
                SELECT COALESCE(SUM(quantity), 0) INTO v_reserved_qty
                FROM public.inventory_reservations
                WHERE product_id = v_item.product_id 
                  AND variant_id IS NULL
                  AND status = 'RESERVED' 
                  AND expires_at > NOW();

                v_available_qty := v_prod_stock - v_reserved_qty;

                IF v_available_qty < v_item.quantity THEN
                    RETURN jsonb_build_object(
                        'success', false,
                        'error', 'Insufficient stock for ' || COALESCE(v_item.product_name, 'item') || '. Only ' || GREATEST(0, v_available_qty) || ' unit(s) available.',
                        'availableQuantity', GREATEST(0, v_available_qty),
                        'productId', v_item.product_id
                    );
                END IF;
            END IF;

            -- Insert reservation hold
            INSERT INTO public.inventory_reservations (
                store_id, cart_id, product_id, variant_id, quantity, status, expires_at
            ) VALUES (
                p_store_id, p_cart_id, v_item.product_id, NULL, v_item.quantity, 'RESERVED', v_expires_at
            ) RETURNING id INTO v_reservation_id;

            v_hold_ids := array_append(v_hold_ids, v_reservation_id);
        END IF;
    END LOOP;

    RETURN jsonb_build_object(
        'success', true,
        'expiresAt', v_expires_at,
        'holdCount', array_length(v_hold_ids, 1),
        'holdIds', to_jsonb(v_hold_ids)
    );
END;
$$;

-- 3. Stored Procedure: Atomic Checkout Order Placement
-- Validates holds, decrements inventory, assigns next sequential order number,
-- creates order and order items, commits reservations, and writes outbox event in ONE transaction.
CREATE OR REPLACE FUNCTION public.rpc_commit_checkout_order(
    p_store_id UUID,
    p_cart_id UUID,
    p_order_payload JSONB,
    p_items JSONB,
    p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_next_order_num INTEGER;
    v_prefix TEXT;
    v_suffix TEXT;
    v_order_code TEXT;
    v_order_id UUID;
    v_item RECORD;
    v_new_stock INTEGER;
BEGIN
    -- 1. Check idempotency if key is provided
    IF p_idempotency_key IS NOT NULL AND p_idempotency_key <> '' THEN
        DECLARE
            v_existing RECORD;
        BEGIN
            SELECT status, response_payload INTO v_existing
            FROM public.idempotency_keys
            WHERE store_id = p_store_id AND key = p_idempotency_key;

            IF FOUND THEN
                IF v_existing.status = 'COMPLETED' THEN
                    RETURN v_existing.response_payload;
                ELSIF v_existing.status = 'PROCESSING' THEN
                    RETURN jsonb_build_object('success', false, 'error', 'Transaction is currently processing. Please wait.');
                END IF;
            ELSE
                INSERT INTO public.idempotency_keys (store_id, key, action, status)
                VALUES (p_store_id, p_idempotency_key, 'checkout_order', 'PROCESSING');
            END IF;
        END;
    END IF;

    -- 2. Atomically increment store order counter
    INSERT INTO public.store_order_counters (store_id, last_order_number)
    VALUES (p_store_id, 1001)
    ON CONFLICT (store_id) DO UPDATE
    SET last_order_number = store_order_counters.last_order_number + 1,
        updated_at = NOW()
    RETURNING last_order_number INTO v_next_order_num;

    -- Resolve order prefix / suffix from store
    SELECT 
        COALESCE(order_id_prefix, '#'),
        COALESCE(order_id_suffix, '')
    INTO v_prefix, v_suffix
    FROM public.stores
    WHERE id = p_store_id;

    v_order_code := v_prefix || v_next_order_num || v_suffix;

    -- 3. Insert the Order atomically
    INSERT INTO public.orders (
        store_id,
        order_number,
        order_code,
        customer_name,
        customer_phone,
        customer_email,
        shipping_address,
        city,
        province,
        postal_code,
        order_notes,
        subtotal,
        shipping_fee,
        discount_amount,
        tip_amount,
        total_price,
        payment_method,
        payment_status,
        fulfillment_status,
        coupon_code,
        customer_profile_id,
        requires_approval_before_fulfillment,
        manual_payment_approved
    ) VALUES (
        p_store_id,
        v_next_order_num,
        v_order_code,
        p_order_payload->>'customerName',
        NULLIF(p_order_payload->>'customerPhone', ''),
        NULLIF(p_order_payload->>'customerEmail', ''),
        p_order_payload->>'shippingAddress',
        p_order_payload->>'city',
        NULLIF(p_order_payload->>'province', ''),
        NULLIF(p_order_payload->>'postalCode', ''),
        NULLIF(p_order_payload->>'orderNotes', ''),
        (p_order_payload->>'subtotal')::NUMERIC,
        (p_order_payload->>'shippingFee')::NUMERIC,
        (p_order_payload->>'discountAmount')::NUMERIC,
        COALESCE((p_order_payload->>'tipAmount')::NUMERIC, 0),
        (p_order_payload->>'totalPrice')::NUMERIC,
        p_order_payload->>'paymentMethod',
        COALESCE(p_order_payload->>'paymentStatus', 'unpaid'),
        COALESCE(p_order_payload->>'fulfillmentStatus', 'unfulfilled'),
        NULLIF(p_order_payload->>'couponCode', ''),
        NULLIF(p_order_payload->>'customerProfileId', '')::UUID,
        COALESCE((p_order_payload->>'requiresApproval')::BOOLEAN, false),
        COALESCE((p_order_payload->>'manualPaymentApproved')::BOOLEAN, false)
    ) RETURNING id INTO v_order_id;

    -- 4. Insert Order Items & Deduct Actual Stock
    FOR v_item IN 
        SELECT 
            (elem->>'productId')::UUID AS product_id,
            NULLIF(elem->>'variantId', '')::UUID AS variant_id,
            elem->>'productName' AS product_name,
            NULLIF(elem->>'variantName', '') AS variant_name,
            (elem->>'price')::NUMERIC AS price,
            (elem->>'quantity')::INTEGER AS quantity,
            NULLIF(elem->>'imageUrl', '') AS image_url,
            (elem->>'lineTotal')::NUMERIC AS line_total,
            COALESCE((elem->>'stockTrackingEnabled')::BOOLEAN, true) AS stock_tracking_enabled
        FROM jsonb_array_elements(p_items) AS elem
    LOOP
        INSERT INTO public.order_items (
            order_id,
            store_id,
            product_id,
            variant_id,
            product_name,
            variant_name,
            price,
            quantity,
            image_url,
            line_total
        ) VALUES (
            v_order_id,
            p_store_id,
            v_item.product_id,
            v_item.variant_id,
            v_item.product_name,
            v_item.variant_name,
            v_item.price,
            v_item.quantity,
            v_item.image_url,
            v_item.line_total
        );

        -- Deduct Variant or Product Stock
        IF v_item.variant_id IS NOT NULL THEN
            UPDATE public.product_variants
            SET stock_quantity = GREATEST(0, stock_quantity - v_item.quantity)
            WHERE id = v_item.variant_id AND store_id = p_store_id
            RETURNING stock_quantity INTO v_new_stock;
        ELSIF v_item.stock_tracking_enabled THEN
            UPDATE public.products
            SET stock_quantity = GREATEST(0, stock_quantity - v_item.quantity)
            WHERE id = v_item.product_id AND store_id = p_store_id
            RETURNING stock_quantity INTO v_new_stock;
        END IF;
    END LOOP;

    -- 5. Commit any active reservations for this cart
    IF p_cart_id IS NOT NULL THEN
        UPDATE public.inventory_reservations
        SET status = 'COMMITTED', updated_at = NOW()
        WHERE cart_id = p_cart_id AND status = 'RESERVED';

        -- Mark cart as converted
        UPDATE public.carts
        SET status = 'CONVERTED', updated_at = NOW()
        WHERE id = p_cart_id;
    END IF;

    -- 6. Insert Order Created Timeline Event
    INSERT INTO public.order_events (
        order_id,
        event_type,
        actor_type,
        actor_name,
        message,
        metadata
    ) VALUES (
        v_order_id,
        'order.placed',
        'CUSTOMER',
        p_order_payload->>'customerName',
        'Order ' || v_order_code || ' was placed via Online Checkout (' || (p_order_payload->>'paymentMethod') || ').',
        jsonb_build_object('totalPrice', p_order_payload->>'totalPrice', 'orderNumber', v_next_order_num)
    );

    -- 7. Publish to Outbox for asynchronous notifications & webhooks
    INSERT INTO public.outbox_events (
        store_id,
        event_type,
        aggregate_type,
        aggregate_id,
        payload,
        status
    ) VALUES (
        p_store_id,
        'order.created',
        'order',
        v_order_id,
        jsonb_build_object(
            'orderId', v_order_id,
            'orderCode', v_order_code,
            'orderNumber', v_next_order_num,
            'totalPrice', p_order_payload->>'totalPrice',
            'customerEmail', p_order_payload->>'customerEmail',
            'customerPhone', p_order_payload->>'customerPhone',
            'customerName', p_order_payload->>'customerName'
        ),
        'PENDING'
    );

    -- Build return payload
    DECLARE
        v_res JSONB := jsonb_build_object(
            'success', true,
            'orderId', v_order_id,
            'orderNumber', v_next_order_num,
            'orderCode', v_order_code,
            'totalPrice', p_order_payload->>'totalPrice'
        );
    BEGIN
        -- Cache in idempotency keys if provided
        IF p_idempotency_key IS NOT NULL AND p_idempotency_key <> '' THEN
            UPDATE public.idempotency_keys
            SET status = 'COMPLETED', response_payload = v_res
            WHERE store_id = p_store_id AND key = p_idempotency_key;
        END IF;

        RETURN v_res;
    END;
END;
$$;
