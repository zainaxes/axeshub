-- zainaxes Engine: Storage bucket for product images
-- Run this in the Supabase SQL editor or as a migration.

-- Create the product-images bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS: authenticated users can upload to their store's folder
CREATE POLICY "Authenticated users can upload to own store folder"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] = (SELECT public.get_user_store_id())::text
  );

-- Storage RLS: authenticated users can update their own store's files
CREATE POLICY "Authenticated users can update own store files"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] = (SELECT public.get_user_store_id())::text
  );

-- Storage RLS: authenticated users can delete their own store's files
CREATE POLICY "Authenticated users can delete own store files"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] = (SELECT public.get_user_store_id())::text
  );

-- Storage RLS: anyone can view product images (public bucket)
CREATE POLICY "Public read access for product images"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'product-images');
