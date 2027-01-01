-- Auditable manual VIP approvals.
CREATE TABLE IF NOT EXISTS public.membership_admin_audit (
  id bigserial PRIMARY KEY,
  admin_user_id text NOT NULL,
  target_user_id text NOT NULL,
  action text NOT NULL CHECK (action IN ('vip_approved')),
  duration_days integer NOT NULL CHECK (duration_days IN (30, 90, 365)),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS membership_admin_audit_target_created_idx
  ON public.membership_admin_audit (target_user_id, created_at DESC);
