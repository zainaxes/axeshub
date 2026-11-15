-- Migration 040: Store Connectors & Production-Ready Isolated Backup System
-- Scoped strictly to store_id for bulletproof multi-tenant isolation.

-- 1. Store Connectors (Backblaze B2, Koofr, etc.)
CREATE TABLE IF NOT EXISTS public.store_connectors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  provider VARCHAR(32) NOT NULL, -- 'backblaze_b2', 'koofr'
  account_identifier VARCHAR(255) NOT NULL, -- Masked account email or Key ID for UI identification
  encrypted_credentials TEXT NOT NULL, -- AES-256-GCM envelope encrypted JSON (app keys, passwords, bucket, endpoint)
  status VARCHAR(32) NOT NULL DEFAULT 'connected', -- 'connected', 'verifying', 'connection_failed', 'auth_expired'
  is_active_destination BOOLEAN NOT NULL DEFAULT FALSE,
  storage_usage_bytes BIGINT NOT NULL DEFAULT 0,
  last_verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_store_connector_provider UNIQUE (store_id, provider)
);

CREATE INDEX IF NOT EXISTS idx_store_connectors_store_id ON public.store_connectors(store_id);
CREATE INDEX IF NOT EXISTS idx_store_connectors_active ON public.store_connectors(store_id, is_active_destination);

-- 2. Store Backup Schedules & Retention Settings
CREATE TABLE IF NOT EXISTS public.store_backup_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  frequency VARCHAR(32) NOT NULL DEFAULT 'daily', -- 'daily', 'weekly', 'fortnightly', 'monthly'
  preferred_time_utc TIME NOT NULL DEFAULT '02:00:00',
  preferred_day_of_week INT DEFAULT 0, -- 0 = Sunday, 1 = Monday, etc.
  preferred_day_of_month INT DEFAULT 1,
  store_timezone VARCHAR(64) NOT NULL DEFAULT 'UTC',
  retention_count INT NOT NULL DEFAULT 10,
  encryption_mode VARCHAR(32) NOT NULL DEFAULT 'automatic_encrypted', -- 'automatic_encrypted', 'zero_knowledge'
  wrapped_dek TEXT, -- AES-256 wrapped Data Encryption Key (stored encrypted by Worker KEK)
  last_run_at TIMESTAMPTZ,
  next_run_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_store_backup_schedule UNIQUE (store_id)
);

CREATE INDEX IF NOT EXISTS idx_store_backup_schedules_next_run ON public.store_backup_schedules(next_run_at) WHERE is_enabled = TRUE;

-- 3. Store Backups Records & Manifest Index
CREATE TABLE IF NOT EXISTS public.store_backups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  provider VARCHAR(32) NOT NULL, -- 'backblaze_b2', 'koofr'
  backup_type VARCHAR(32) NOT NULL DEFAULT 'manual', -- 'manual', 'scheduled'
  status VARCHAR(32) NOT NULL DEFAULT 'pending', -- 'pending', 'preparing', 'exporting', 'encrypting', 'uploading', 'verifying', 'completed', 'failed'
  storage_object_path TEXT NOT NULL,
  total_size_bytes BIGINT NOT NULL DEFAULT 0,
  checksum_sha256 VARCHAR(64),
  manifest JSONB NOT NULL DEFAULT '{}'::jsonb,
  encryption_mode VARCHAR(32) NOT NULL DEFAULT 'automatic_encrypted',
  nonce_base64 VARCHAR(32),
  included_modules JSONB NOT NULL DEFAULT '["catalog", "inventory", "orders", "customers", "discounts", "themes", "storefront", "media", "settings"]'::jsonb,
  error_message TEXT,
  completed_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_store_backups_store_created ON public.store_backups(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_store_backups_status ON public.store_backups(status);

-- 4. Store Restoration Jobs
CREATE TABLE IF NOT EXISTS public.store_restorations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  backup_id UUID NOT NULL REFERENCES public.store_backups(id) ON DELETE CASCADE,
  status VARCHAR(32) NOT NULL DEFAULT 'pending', -- 'pending', 'downloading', 'verifying', 'decrypting', 'restoring', 'completed', 'failed'
  restored_modules JSONB NOT NULL DEFAULT '[]'::jsonb,
  error_message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_store_restorations_store ON public.store_restorations(store_id, created_at DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE public.store_connectors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_backup_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_backups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_restorations ENABLE ROW LEVEL SECURITY;

-- Scoped RLS Policies (Service Role has full bypass; authenticated users can only view/mutate their store)
CREATE POLICY store_connectors_store_isolation ON public.store_connectors
  FOR ALL
  USING (
    user_has_store_access(store_id)
  )
  WITH CHECK (
    user_has_store_access(store_id)
  );

CREATE POLICY store_backup_schedules_store_isolation ON public.store_backup_schedules
  FOR ALL
  USING (
    user_has_store_access(store_id)
  )
  WITH CHECK (
    user_has_store_access(store_id)
  );

CREATE POLICY store_backups_store_isolation ON public.store_backups
  FOR ALL
  USING (
    user_has_store_access(store_id)
  )
  WITH CHECK (
    user_has_store_access(store_id)
  );

CREATE POLICY store_restorations_store_isolation ON public.store_restorations
  FOR ALL
  USING (
    user_has_store_access(store_id)
  )
  WITH CHECK (
    user_has_store_access(store_id)
  );
