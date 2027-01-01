-- Additive membership schema for Salon AI.
-- Neon Auth owns identity; this table stores only app-specific access rights.
CREATE TABLE IF NOT EXISTS public.app_memberships (
  user_id text PRIMARY KEY,
  tier text NOT NULL DEFAULT 'free' CHECK (tier IN ('free', 'vip')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending', 'suspended', 'expired')),
  starts_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  approved_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at IS NULL OR expires_at > starts_at)
);

CREATE INDEX IF NOT EXISTS app_memberships_access_lookup
  ON public.app_memberships (user_id, tier, status, expires_at);
