-- Migration 055: App Capture (Storefront Forms, Popups, Announcement Bars & Consent Records)
-- Store-isolated, compliant consent tracking, spam honeypot protected

-- 1. Capture Forms
CREATE TABLE IF NOT EXISTS public.capture_forms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  form_type TEXT NOT NULL DEFAULT 'newsletter', -- 'newsletter', 'contact', 'discount_request', 'survey', 'custom'
  status TEXT NOT NULL DEFAULT 'active', -- 'draft', 'active', 'paused', 'archived'
  headline TEXT NOT NULL,
  subheadline TEXT,
  button_text TEXT NOT NULL DEFAULT 'Subscribe',
  success_message TEXT NOT NULL DEFAULT 'Thank you for subscribing!',
  discount_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2. Capture Placements & Targeting Rules
CREATE TABLE IF NOT EXISTS public.capture_placements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  form_id UUID NOT NULL REFERENCES public.capture_forms(id) ON DELETE CASCADE,
  placement_type TEXT NOT NULL DEFAULT 'popup_modal', -- 'popup_modal', 'slide_in_drawer', 'announcement_bar', 'embedded_inline'
  trigger_type TEXT NOT NULL DEFAULT 'delay', -- 'immediate', 'delay', 'scroll_percentage', 'exit_intent'
  trigger_value INTEGER NOT NULL DEFAULT 5, -- Delay in seconds or scroll percentage (e.g. 50%)
  frequency_rule TEXT NOT NULL DEFAULT 'once_per_visitor', -- 'always', 'once_per_session', 'once_per_visitor', 'days_between'
  frequency_days INTEGER NOT NULL DEFAULT 7,
  target_urls TEXT[] DEFAULT ARRAY['*']::TEXT[],
  device_target TEXT NOT NULL DEFAULT 'all', -- 'all', 'desktop_only', 'mobile_only'
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(store_id, form_id)
);

-- 3. Capture Form Fields
CREATE TABLE IF NOT EXISTS public.capture_fields (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  form_id UUID NOT NULL REFERENCES public.capture_forms(id) ON DELETE CASCADE,
  field_key TEXT NOT NULL,
  label TEXT NOT NULL,
  field_type TEXT NOT NULL DEFAULT 'email', -- 'text', 'email', 'tel', 'textarea', 'select', 'checkbox', 'consent_checkbox'
  placeholder TEXT,
  is_required BOOLEAN NOT NULL DEFAULT false,
  options JSONB,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(form_id, field_key)
);

-- 4. Form Submissions
CREATE TABLE IF NOT EXISTS public.capture_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  form_id UUID NOT NULL REFERENCES public.capture_forms(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES public.customer_profiles(id) ON DELETE SET NULL,
  email TEXT NOT NULL,
  submitted_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  consent_granted BOOLEAN NOT NULL DEFAULT true,
  consent_text TEXT,
  consent_timestamp TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  ip_hash TEXT,
  status TEXT NOT NULL DEFAULT 'unread', -- 'unread', 'reviewed', 'archived', 'spam'
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 5. Consent Records (GDPR / Privacy Audit Ledger)
CREATE TABLE IF NOT EXISTS public.consent_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  submission_id UUID REFERENCES public.capture_submissions(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES public.customer_profiles(id) ON DELETE SET NULL,
  email TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT 'marketing_email',
  consent_text TEXT NOT NULL,
  consent_version TEXT NOT NULL DEFAULT 'v1.0',
  status TEXT NOT NULL DEFAULT 'granted', -- 'granted', 'withdrawn'
  granted_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  withdrawn_at TIMESTAMPTZ
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_capture_forms_store ON public.capture_forms(store_id, status);
CREATE INDEX IF NOT EXISTS idx_capture_placements_store ON public.capture_placements(store_id, is_active);
CREATE INDEX IF NOT EXISTS idx_capture_fields_form ON public.capture_fields(form_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_capture_submissions_store ON public.capture_submissions(store_id, form_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_capture_submissions_email ON public.capture_submissions(store_id, email);
CREATE INDEX IF NOT EXISTS idx_consent_records_store_email ON public.consent_records(store_id, email);

-- Enable Row Level Security
ALTER TABLE public.capture_forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capture_placements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capture_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capture_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consent_records ENABLE ROW LEVEL SECURITY;

-- Store access policies
CREATE POLICY "Store staff can manage capture_forms"
  ON public.capture_forms FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage capture_placements"
  ON public.capture_placements FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage capture_fields"
  ON public.capture_fields FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage capture_submissions"
  ON public.capture_submissions FOR ALL
  USING (public.user_has_store_access(store_id));

CREATE POLICY "Store staff can manage consent_records"
  ON public.consent_records FOR ALL
  USING (public.user_has_store_access(store_id));
