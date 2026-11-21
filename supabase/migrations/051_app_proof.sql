-- Migration 051: App Market - Proof (Verified Reviews & Testimonials)
-- Upgrade store_reviews with moderation workflow, verified purchase status, merchant replies, and audit logs

ALTER TABLE public.store_reviews
ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'spam', 'hidden')),
ADD COLUMN IF NOT EXISTS is_verified_purchase BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS merchant_reply TEXT,
ADD COLUMN IF NOT EXISTS merchant_replied_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS photos JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS public.review_moderation_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    review_id UUID NOT NULL REFERENCES public.store_reviews(id) ON DELETE CASCADE,
    actor_id TEXT,
    action TEXT NOT NULL CHECK (action IN ('approved', 'rejected', 'hidden', 'marked_spam', 'featured', 'replied')),
    internal_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.review_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    customer_id UUID REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    recipient_email TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'opened', 'submitted', 'opted_out')),
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_review_request_order_product UNIQUE (order_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_store_reviews_status ON public.store_reviews(store_id, status);
CREATE INDEX IF NOT EXISTS idx_store_reviews_product ON public.store_reviews(store_id, product_id, status);
CREATE INDEX IF NOT EXISTS idx_review_moderation_events_review ON public.review_moderation_events(review_id);
CREATE INDEX IF NOT EXISTS idx_review_requests_order ON public.review_requests(store_id, order_id);

ALTER TABLE public.review_moderation_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.review_requests ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage review moderation events') THEN
        CREATE POLICY "Admins manage review moderation events" ON public.review_moderation_events FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins manage review requests') THEN
        CREATE POLICY "Admins manage review requests" ON public.review_requests FOR ALL TO authenticated USING (public.user_has_store_access(store_id));
    END IF;
END $$;
