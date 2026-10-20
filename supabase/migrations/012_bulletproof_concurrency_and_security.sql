-- ==============================================================================
-- zainaxes Engine: Migration 012 - Bulletproof Concurrency & Security Hardening
-- 100% Free Forever: Native PostgreSQL Row-Level Locking, Atomic Stock Checks,
-- Multi-Tenant RLS Enforcement & Audit Trails.
-- ==============================================================================

-- 1. ATOMIC CHECKOUT & CONCURRENCY STOCK LOCKING FUNCTION
-- Solves the "Flash Sale / Influencer Rush" race condition.
-- Uses `FOR UPDATE` to lock rows in the products table during inventory validation.
-- If stock is insufficient, transaction aborts immediately; negative stock is impossible.

CREATE OR REPLACE FUNCTION public.atomic_deduct_product_stock(
  p_items jsonb -- Array of objects: [{"product_id": "uuid", "quantity": 1}]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_item jsonb;
  v_prod_id uuid;
  v_qty int;
  v_current_stock int;
  v_prod_name text;
  v_results jsonb := '[]'::jsonb;
BEGIN
  -- Loop through each requested line item
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_prod_id := (v_item->>'product_id')::uuid;
    v_qty     := (v_item->>'quantity')::int;

    IF v_qty <= 0 THEN
      RAISE EXCEPTION 'Invalid quantity requested: % for product %', v_qty, v_prod_id;
    END IF;

    -- Lock the product row FOR UPDATE so no concurrent checkout can read stale stock
    SELECT name, stock_quantity
      INTO v_prod_name, v_current_stock
      FROM public.products
     WHERE id = v_prod_id
       FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product % not found in catalog', v_prod_id;
    END IF;

    -- Verify stock sufficiency
    IF v_current_stock < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for "%". Only % units available (requested %)',
        v_prod_name, v_current_stock, v_qty;
    END IF;

    -- Atomically deduct stock
    UPDATE public.products
       SET stock_quantity = stock_quantity - v_qty,
           updated_at = now()
     WHERE id = v_prod_id;

    v_results := v_results || jsonb_build_object(
      'product_id', v_prod_id,
      'product_name', v_prod_name,
      'deducted', v_qty,
      'remaining_stock', v_current_stock - v_qty
    );
  END LOOP;

  RETURN jsonb_build_object('success', true, 'items', v_results);
END;
$$;

-- 2. ATOMIC RESTORE PRODUCT STOCK (For Order Cancellations / Returns)
CREATE OR REPLACE FUNCTION public.atomic_restore_product_stock(
  p_items jsonb -- Array of objects: [{"product_id": "uuid", "quantity": 1}]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_item jsonb;
  v_prod_id uuid;
  v_qty int;
BEGIN
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_prod_id := (v_item->>'product_id')::uuid;
    v_qty     := (v_item->>'quantity')::int;

    IF v_qty > 0 THEN
      UPDATE public.products
         SET stock_quantity = stock_quantity + v_qty,
             updated_at = now()
       WHERE id = v_prod_id;
    END IF;
  END LOOP;

  RETURN jsonb_build_object('success', true);
END;
$$;

-- 3. AUDIT TRAIL LOGGING TABLE ($0 Forever Security Logging)
CREATE TABLE IF NOT EXISTS public.security_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid REFERENCES public.stores(id) ON DELETE CASCADE,
  event_type text NOT NULL, -- e.g. "ORDER_PAID", "STOCK_ADJUSTED", "LOGIN", "PRICE_CHANGED"
  severity text NOT NULL DEFAULT 'info', -- "info", "warn", "critical"
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_store_created 
  ON public.security_audit_logs(store_id, created_at DESC);

ALTER TABLE public.security_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Merchants view own audit logs" ON public.security_audit_logs;
CREATE POLICY "Merchants view own audit logs"
  ON public.security_audit_logs FOR SELECT
  USING (store_id = (SELECT public.get_user_store_id()));

-- 4. HARDEN ROW-LEVEL SECURITY POLICIES FOR BUILDER PAGES & STOREFRONT
ALTER TABLE public.builder_pages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view published pages" ON public.builder_pages;
CREATE POLICY "Public can view published pages"
  ON public.builder_pages FOR SELECT
  USING (is_published = true);

DROP POLICY IF EXISTS "Merchants can manage own store builder pages" ON public.builder_pages;
CREATE POLICY "Merchants can manage own store builder pages"
  ON public.builder_pages FOR ALL
  USING (store_id = (SELECT public.get_user_store_id()))
  WITH CHECK (store_id = (SELECT public.get_user_store_id()));
