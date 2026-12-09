-- Bound portfolio contact retention work so a single cron run cannot
-- delete an unbounded backlog. The function is safe when replay protection
-- has not yet created the nonce table: nonce cleanup is conditional.
BEGIN;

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
