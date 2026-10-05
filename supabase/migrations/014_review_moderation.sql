-- Migration 014: Review Moderation Schema
-- Adding approval state, verified purchase tracking, and merchant reply to store_reviews

ALTER TABLE public.store_reviews
ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'pending', 'rejected')),
ADD COLUMN IF NOT EXISTS is_verified_buyer boolean NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS is_pinned boolean NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS merchant_reply text,
ADD COLUMN IF NOT EXISTS replied_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_store_reviews_status ON public.store_reviews(store_id, status);
CREATE INDEX IF NOT EXISTS idx_store_reviews_pinned ON public.store_reviews(store_id, is_pinned) WHERE is_pinned = true;
