CREATE TABLE IF NOT EXISTS public.ai_daily_usage (
  user_id text NOT NULL,
  usage_date date NOT NULL,
  request_count integer NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, usage_date)
);

CREATE INDEX IF NOT EXISTS ai_daily_usage_date_idx
  ON public.ai_daily_usage (usage_date);
