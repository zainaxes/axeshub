-- zainaxes Engine: Development Seed Data
-- DO NOT run in production. This creates fake test data.
--
-- Prerequisites:
--   1. Run migrations first.
--   2. Create a test user via Supabase Auth (email: test@zainaxes.studio).
--   3. Replace the user_id below with that auth user's ID.
--   4. Replace the store_id if needed.
--
-- This file uses fixed UUIDs for convenience.

-- Test store
INSERT INTO public.stores (id, name, slug, whatsapp_number, instagram_url, contact_number)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Shandar Perfumes',
  'shandar-perfumes',
  '+923001234567',
  'https://instagram.com/shandarperfumes',
  '+923001234567'
) ON CONFLICT DO NOTHING;

-- Test profile (link to your auth user)
-- IMPORTANT: Replace the user_id with your actual Supabase Auth user ID.
-- INSERT INTO public.profiles (id, user_id, store_id)
-- VALUES (
--   '00000000-0000-0000-0000-000000000010',
--   'REPLACE_WITH_AUTH_USER_ID',
--   '00000000-0000-0000-0000-000000000001'
-- ) ON CONFLICT DO NOTHING;

-- Categories
INSERT INTO public.categories (id, store_id, name, slug, sort_order) VALUES
  ('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000001', 'T-Shirts', 't-shirts', 0),
  ('00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-000000000001', 'Hoodies', 'hoodies', 1),
  ('00000000-0000-0000-0000-000000000103', '00000000-0000-0000-0000-000000000001', 'Accessories', 'accessories', 2)
ON CONFLICT DO NOTHING;

-- Products
INSERT INTO public.products (id, store_id, category_id, name, slug, description, price, sale_price, stock_tracking_enabled, stock_quantity, status) VALUES
  ('00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000101', 'Black Baggy T-Shirt', 'black-baggy-t-shirt', 'Premium cotton oversized tee in jet black.', 2499, 1999, true, 15, 'published'),
  ('00000000-0000-0000-0000-000000000202', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000101', 'White Classic T-Shirt', 'white-classic-t-shirt', 'Clean white cotton t-shirt for everyday wear.', 1999, NULL, true, 25, 'published'),
  ('00000000-0000-0000-0000-000000000203', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000102', 'Grey Oversized Hoodie', 'grey-oversized-hoodie', 'Warm fleece hoodie in heather grey.', 4999, 3999, true, 8, 'published'),
  ('00000000-0000-0000-0000-000000000204', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000103', 'Canvas Tote Bag', 'canvas-tote-bag', 'Durable canvas tote with screen-printed logo.', 999, NULL, true, 3, 'published'),
  ('00000000-0000-0000-0000-000000000205', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000101', 'Navy Striped T-Shirt', 'navy-striped-t-shirt', 'Classic navy with horizontal white stripes.', 2299, NULL, true, 0, 'published'),
  ('00000000-0000-0000-0000-000000000206', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000102', 'Black Zip Hoodie', 'black-zip-hoodie', 'Full-zip hoodie in solid black.', 5499, NULL, true, 12, 'draft')
ON CONFLICT DO NOTHING;

-- Product variants
INSERT INTO public.product_variants (id, product_id, store_id, name, stock_quantity) VALUES
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000001', 'S', 4),
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000001', 'M', 5),
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000001', 'L', 3),
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000001', 'XL', 3),
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000203', '00000000-0000-0000-0000-000000000001', 'M', 3),
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000203', '00000000-0000-0000-0000-000000000001', 'L', 3),
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000203', '00000000-0000-0000-0000-000000000001', 'XL', 2)
ON CONFLICT DO NOTHING;
