-- ============================================================
-- 039_fix_profiles_nullable_store_and_role.sql
-- Fix: "Database error creating new user"
-- Makes public.profiles.store_id nullable and ensures role column exists
-- ============================================================

ALTER TABLE public.profiles 
  ALTER COLUMN store_id DROP NOT NULL;

ALTER TABLE public.profiles 
  ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'client' CHECK (role IN ('superadmin', 'client', 'staff'));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (user_id, store_id, role)
  VALUES (NEW.id, NULL, 'client')
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'handle_new_user error for user %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
