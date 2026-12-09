-- Bound portfolio contact retention work so a single cron run cannot
-- delete an unbounded backlog. The function is safe when replay protection
-- has not yet created the nonce table: nonce cleanup is conditional.
BEGIN;

-- Remove retention cleanup from the request path. Expired rows are now
-- removed only by the bounded scheduled maintenance function below.
CREATE OR REPLACE FUNCTION public.check_portfolio_contact_rate_limit(
  p_key_hash text,
  p_window_seconds integer,
  p_max_requests integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $rate_limit$
DECLARE
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_allowed boolean;
BEGIN
  IF p_key_hash IS NULL OR p_key_hash !~ '^[0-9a-f]{64}
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_deleted_rate_limits integer := 0;
  v_deleted_nonces integer := 0;
  v_job_id bigint;
BEGIN
  WITH expired AS (
    SELECT key_hash
    FROM public.portfolio_contact_rate_limits
    WHERE updated_at < pg_catalog.clock_timestamp() - interval '24 hours'
    ORDER BY updated_at, key_hash
    LIMIT 500
    FOR UPDATE SKIP LOCKED
  )
  DELETE FROM public.portfolio_contact_rate_limits AS limits
  USING expired
  WHERE limits.key_hash = expired.key_hash;

  GET DIAGNOSTICS v_deleted_rate_limits = ROW_COUNT;

  IF pg_catalog.to_regclass('public.portfolio_contact_request_nonces') IS NOT NULL THEN
    EXECUTE $sql$
      WITH expired AS (
        SELECT nonce_hash
        FROM public.portfolio_contact_request_nonces
        WHERE expires_at <= pg_catalog.clock_timestamp()
        ORDER BY expires_at, nonce_hash
        LIMIT 500
        FOR UPDATE SKIP LOCKED
      )
      DELETE FROM public.portfolio_contact_request_nonces AS nonces
      USING expired
      WHERE nonces.nonce_hash = expired.nonce_hash
    $sql$;
    GET DIAGNOSTICS v_deleted_nonces = ROW_COUNT;
  END IF;

  RETURN v_deleted_rate_limits + v_deleted_nonces;
END;
$function$;

REVOKE ALL ON FUNCTION public.cleanup_portfolio_contact_rate_limits()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_portfolio_contact_rate_limits()
  TO service_role;

-- Keep the existing five-minute operational cadence, using the supported
-- pg_cron scheduling API. The named schedule is idempotently replaced.
DO $schedule$
DECLARE
  v_job_id bigint;
BEGIN
  IF pg_catalog.to_regclass('cron.job') IS NOT NULL THEN
    EXECUTE
      'SELECT cron.schedule($1, $2, $3)'
      INTO v_job_id
      USING
        'onoja-portfolio-contact-cleanup',
        '*/5 * * * *',
        'SELECT public.cleanup_portfolio_contact_rate_limits();';
  END IF;
END;
$schedule$;

COMMIT;
 THEN
    RAISE EXCEPTION 'Invalid rate-limit key' USING ERRCODE = '22023';
  END IF;

  IF p_window_seconds IS NULL OR p_window_seconds < 1 OR p_window_seconds > 86400 THEN
    RAISE EXCEPTION 'Invalid rate-limit window' USING ERRCODE = '22023';
  END IF;

  IF p_max_requests IS NULL OR p_max_requests < 1 OR p_max_requests > 100 THEN
    RAISE EXCEPTION 'Invalid rate-limit maximum' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.portfolio_contact_rate_limits AS current_limit (
    key_hash,
    window_started_at,
    request_count,
    updated_at
  )
  VALUES (p_key_hash, v_now, 1, v_now)
  ON CONFLICT (key_hash) DO UPDATE
  SET
    window_started_at = CASE
      WHEN current_limit.window_started_at <=
        v_now - (p_window_seconds * interval '1 second')
      THEN v_now
      ELSE current_limit.window_started_at
    END,
    request_count = CASE
      WHEN current_limit.window_started_at <=
        v_now - (p_window_seconds * interval '1 second')
      THEN 1
      ELSE current_limit.request_count + 1
    END,
    updated_at = v_now
  RETURNING request_count <= p_max_requests INTO v_allowed;

  RETURN v_allowed;
END;
$rate_limit$;

CREATE OR REPLACE FUNCTION public.cleanup_portfolio_contact_rate_limits()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_deleted_rate_limits integer := 0;
  v_deleted_nonces integer := 0;
  v_job_id bigint;
BEGIN
  WITH expired AS (
    SELECT key_hash
    FROM public.portfolio_contact_rate_limits
    WHERE updated_at < pg_catalog.clock_timestamp() - interval '24 hours'
    ORDER BY updated_at, key_hash
    LIMIT 500
    FOR UPDATE SKIP LOCKED
  )
  DELETE FROM public.portfolio_contact_rate_limits AS limits
  USING expired
  WHERE limits.key_hash = expired.key_hash;

  GET DIAGNOSTICS v_deleted_rate_limits = ROW_COUNT;

  IF pg_catalog.to_regclass('public.portfolio_contact_request_nonces') IS NOT NULL THEN
    EXECUTE $sql$
      WITH expired AS (
        SELECT nonce_hash
        FROM public.portfolio_contact_request_nonces
        WHERE expires_at <= pg_catalog.clock_timestamp()
        ORDER BY expires_at, nonce_hash
        LIMIT 500
        FOR UPDATE SKIP LOCKED
      )
      DELETE FROM public.portfolio_contact_request_nonces AS nonces
      USING expired
      WHERE nonces.nonce_hash = expired.nonce_hash
    $sql$;
    GET DIAGNOSTICS v_deleted_nonces = ROW_COUNT;
  END IF;

  RETURN v_deleted_rate_limits + v_deleted_nonces;
END;
$function$;

REVOKE ALL ON FUNCTION public.cleanup_portfolio_contact_rate_limits()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_portfolio_contact_rate_limits()
  TO service_role;

-- Keep the existing five-minute operational cadence, using the supported
-- pg_cron scheduling API. The named schedule is idempotently replaced.
DO $schedule$
DECLARE
  v_job_id bigint;
BEGIN
  IF pg_catalog.to_regclass('cron.job') IS NOT NULL THEN
    EXECUTE
      'SELECT cron.schedule($1, $2, $3)'
      INTO v_job_id
      USING
        'onoja-portfolio-contact-cleanup',
        '*/5 * * * *',
        'SELECT public.cleanup_portfolio_contact_rate_limits();';
  END IF;
END;
$schedule$;

COMMIT;
