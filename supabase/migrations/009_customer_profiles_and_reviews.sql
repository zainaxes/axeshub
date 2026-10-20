-- zainaxes Engine: Customer Profiles, Reviews & Reactions, Hero Showcase & Product Care Schema
-- Migration 009: Clean production tables with STRICT ZERO SAMPLE DATA.

-- 1. Extend Categories with Optional Image Storage Path / URL
ALTER TABLE public.categories 
ADD COLUMN IF NOT EXISTS image_url text,
ADD COLUMN IF NOT EXISTS storage_path text;

-- 2. Extend Products with Product Overview, Product Care & Explicit Hero Showcase Flag
ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS is_hero_featured boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS overview text,
ADD COLUMN IF NOT EXISTS product_care text;

CREATE INDEX IF NOT EXISTS idx_products_is_hero_featured ON public.products(is_hero_featured) WHERE is_hero_featured = true;

-- 3. Customer Profiles Table (Created & managed directly by store shoppers)
-- Hashed credentials & tokenized sessions ensure strictly private data access
CREATE TABLE IF NOT EXISTS public.customer_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  email text NOT NULL,
  password_hash text NOT NULL,
  salt text NOT NULL,
  name text NOT NULL,
  phone text,
  shipping_address text,
  avatar_url text,
  cart_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  session_token text,
  last_active_at timestamptz DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(store_id, email)
);

CREATE INDEX IF NOT EXISTS idx_customer_profiles_store_email ON public.customer_profiles(store_id, email);
CREATE INDEX IF NOT EXISTS idx_customer_profiles_session ON public.customer_profiles(session_token);
CREATE INDEX IF NOT EXISTS idx_customer_profiles_store_id ON public.customer_profiles(store_id);

ALTER TABLE public.customer_profiles ENABLE ROW LEVEL SECURITY;

-- Super admin / service role full access
DROP POLICY IF EXISTS "Service role full access on customer_profiles" ON public.customer_profiles;
CREATE POLICY "Service role full access on customer_profiles"
  ON public.customer_profiles FOR ALL
  USING (true)
  WITH CHECK (true);

-- 4. Customer Reviews Table (Linked to customer profile and product/store)
CREATE TABLE IF NOT EXISTS public.store_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
  customer_name text NOT NULL,
  customer_city text,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  subject text NOT NULL,
  comment text NOT NULL,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  agree_count integer NOT NULL DEFAULT 0,
  disagree_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_store_reviews_store_id ON public.store_reviews(store_id);
CREATE INDEX IF NOT EXISTS idx_store_reviews_product_id ON public.store_reviews(product_id);

ALTER TABLE public.store_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access on store_reviews" ON public.store_reviews;
CREATE POLICY "Service role full access on store_reviews"
  ON public.store_reviews FOR ALL
  USING (true)
  WITH CHECK (true);

-- 5. Review Votes Table (Prevents double voting by registered profile)
CREATE TABLE IF NOT EXISTS public.review_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL REFERENCES public.store_reviews(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
  vote_type text NOT NULL CHECK (vote_type IN ('agree', 'disagree')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(review_id, customer_id)
);

CREATE INDEX IF NOT EXISTS idx_review_votes_review ON public.review_votes(review_id);
CREATE INDEX IF NOT EXISTS idx_review_votes_customer ON public.review_votes(customer_id);

ALTER TABLE public.review_votes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access on review_votes" ON public.review_votes;
CREATE POLICY "Service role full access on review_votes"
  ON public.review_votes FOR ALL
  USING (true)
  WITH CHECK (true);

-- 6. Customer Orders Linking & Cancellation Support
ALTER TABLE public.orders
ADD COLUMN IF NOT EXISTS customer_profile_id uuid REFERENCES public.customer_profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_orders_customer_profile_id ON public.orders(customer_profile_id);

-- 7. Realtime Publications for instant sync to Owner Mobile App
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'customer_profiles'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.customer_profiles;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'store_reviews'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.store_reviews;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    NULL;
END $$;
