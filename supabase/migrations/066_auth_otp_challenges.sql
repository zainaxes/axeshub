-- 066_auth_otp_challenges.sql
-- Durable single-use hashed email OTP challenges for Edge-compatible server actions & route handlers.

CREATE TABLE IF NOT EXISTS public.auth_otp_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('signup', 'signin', 'password_reset', 'account_deletion')),
  nonce TEXT NOT NULL UNIQUE,
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  provider TEXT NOT NULL DEFAULT 'brevo-api',
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_otp_challenges_lookup
  ON public.auth_otp_challenges (email, created_at DESC)
  WHERE consumed_at IS NULL;

ALTER TABLE public.auth_otp_challenges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access on auth_otp_challenges" ON public.auth_otp_challenges;
CREATE POLICY "Service role full access on auth_otp_challenges"
  ON public.auth_otp_challenges
  FOR ALL
  TO service_role
  USING (TRUE)
  WITH CHECK (TRUE);
