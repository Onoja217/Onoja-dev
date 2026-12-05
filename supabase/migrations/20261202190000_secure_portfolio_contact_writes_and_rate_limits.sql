-- Move portfolio contact writes behind the Edge Function and add a
-- server-role-only, atomic rate limiter.
BEGIN;

GRANT USAGE ON SCHEMA public TO service_role;

-- Add constraints explicitly: earlier migrations may already have created this
-- table, making their later CREATE TABLE IF NOT EXISTS a no-op. NOT VALID avoids
-- rejecting legacy rows while enforcing the checks for new and changed rows.
DO $constraints$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contact_messages_name_length' AND conrelid = 'public.contact_messages'::regclass) THEN
    ALTER TABLE public.contact_messages ADD CONSTRAINT contact_messages_name_length
      CHECK (char_length(btrim(name)) BETWEEN 2 AND 100) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contact_messages_email_length' AND conrelid = 'public.contact_messages'::regclass) THEN
    ALTER TABLE public.contact_messages ADD CONSTRAINT contact_messages_email_length
      CHECK (char_length(btrim(email)) BETWEEN 3 AND 254) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contact_messages_email_format' AND conrelid = 'public.contact_messages'::regclass) THEN
    ALTER TABLE public.contact_messages ADD CONSTRAINT contact_messages_email_format
      CHECK (btrim(email) ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contact_messages_subject_length' AND conrelid = 'public.contact_messages'::regclass) THEN
    ALTER TABLE public.contact_messages ADD CONSTRAINT contact_messages_subject_length
      CHECK (char_length(btrim(subject)) BETWEEN 3 AND 150) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contact_messages_message_length' AND conrelid = 'public.contact_messages'::regclass) THEN
    ALTER TABLE public.contact_messages ADD CONSTRAINT contact_messages_message_length
      CHECK (char_length(btrim(message)) BETWEEN 10 AND 5000) NOT VALID;
  END IF;
END;
$constraints$;

-- The public form must call portfolio-contact-notification; browser clients
-- must not be able to bypass Turnstile, validation, or rate limiting.
REVOKE INSERT ON TABLE public.contact_messages FROM PUBLIC, anon, authenticated;
GRANT INSERT ON TABLE public.contact_messages TO service_role;

DROP POLICY IF EXISTS "anon_can_submit_messages" ON public.contact_messages;
DROP POLICY IF EXISTS "public_can_submit_contact_messages" ON public.contact_messages;

-- Use a portfolio-specific table so this implementation cannot collide with
-- any legacy/shared contact_rate_limits table or its unknown consumers.
CREATE TABLE IF NOT EXISTS public.portfolio_contact_rate_limits (
  key_hash text PRIMARY KEY
    CHECK (key_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz NOT NULL,
  request_count integer NOT NULL CHECK (request_count > 0),
  updated_at timestamptz NOT NULL
);

ALTER TABLE public.portfolio_contact_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.portfolio_contact_rate_limits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.portfolio_contact_rate_limits TO service_role;

CREATE INDEX IF NOT EXISTS portfolio_contact_rate_limits_updated_at_idx
  ON public.portfolio_contact_rate_limits (updated_at);

-- SECURITY INVOKER is intentional: only service_role receives EXECUTE, and
-- service_role has the required table privileges plus BYPASSRLS in Supabase.
-- The single INSERT .. ON CONFLICT statement serializes concurrent updates
-- for the same key and avoids count-then-insert races.
CREATE OR REPLACE FUNCTION public.check_portfolio_contact_rate_limit(
  p_key_hash text,
  p_window_seconds integer,
  p_max_requests integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_allowed boolean;
BEGIN
  IF p_key_hash IS NULL OR p_key_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid rate-limit key' USING ERRCODE = '22023';
  END IF;

  IF p_window_seconds IS NULL OR p_window_seconds < 1 OR p_window_seconds > 86400 THEN
    RAISE EXCEPTION 'Invalid rate-limit window' USING ERRCODE = '22023';
  END IF;

  IF p_max_requests IS NULL OR p_max_requests < 1 OR p_max_requests > 100 THEN
    RAISE EXCEPTION 'Invalid rate-limit maximum' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.portfolio_contact_rate_limits AS current_limit (
    key_hash, window_started_at, request_count, updated_at
  )
  VALUES (p_key_hash, v_now, 1, v_now)
  ON CONFLICT (key_hash) DO UPDATE
  SET
    window_started_at = CASE
      WHEN current_limit.window_started_at <= v_now - (p_window_seconds * interval '1 second')
      THEN v_now ELSE current_limit.window_started_at END,
    request_count = CASE
      WHEN current_limit.window_started_at <= v_now - (p_window_seconds * interval '1 second')
      THEN 1 ELSE current_limit.request_count + 1 END,
    updated_at = v_now
  RETURNING request_count <= p_max_requests INTO v_allowed;

  RETURN v_allowed;
END;
$function$;

-- Cleanup is deliberately separate from the hot submission path. Schedule this
-- service-role-only function at a bounded cadence (recommended hourly).
CREATE OR REPLACE FUNCTION public.cleanup_portfolio_contact_rate_limits()
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $cleanup$
DECLARE
  v_deleted integer;
BEGIN
  DELETE FROM public.portfolio_contact_rate_limits
  WHERE updated_at < pg_catalog.clock_timestamp() - interval '24 hours';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$cleanup$;

REVOKE ALL ON FUNCTION public.cleanup_portfolio_contact_rate_limits()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_portfolio_contact_rate_limits()
  TO service_role;

REVOKE ALL ON FUNCTION public.check_portfolio_contact_rate_limit(text, integer, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_portfolio_contact_rate_limit(text, integer, integer)
  TO service_role;

COMMIT;
