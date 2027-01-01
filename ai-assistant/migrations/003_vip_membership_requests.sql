CREATE TABLE IF NOT EXISTS public.vip_membership_requests (
  id bigserial PRIMARY KEY,
  user_id text NOT NULL,
  status text NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  approved_by text,
  approved_at timestamptz,
  duration_days integer CHECK (duration_days IN (30, 90, 365))
);
CREATE UNIQUE INDEX IF NOT EXISTS vip_membership_requests_one_pending_per_user_idx
  ON public.vip_membership_requests (user_id)
  WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS vip_membership_requests_pending_created_idx
  ON public.vip_membership_requests (created_at ASC)
  WHERE status = 'pending';
