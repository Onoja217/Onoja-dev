-- Schedule bounded cleanup of expired contact replay nonces and stale rate-limit rows.
-- Supabase provides pg_cron; generic local PostgreSQL CI may not.
DO $schedule$
DECLARE
  v_job_id bigint;
  v_schedule text;
  v_command text;
  v_active boolean;
  v_expected_command constant text := 'SELECT public.cleanup_portfolio_contact_rate_limits();';
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_available_extensions WHERE name = 'pg_cron'
  ) THEN
    EXECUTE 'CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog';

    SELECT jobid, schedule, command, active
      INTO v_job_id, v_schedule, v_command, v_active
      FROM cron.job
      WHERE jobname = 'onoja-portfolio-contact-cleanup';

    IF FOUND THEN
      IF v_schedule <> '*/5 * * * *'
         OR v_command <> v_expected_command
         OR NOT v_active THEN
        RAISE EXCEPTION
          'Existing onoja-portfolio-contact-cleanup job has unexpected configuration; inspect cron.job before changing it';
      END IF;
    ELSE
      PERFORM cron.schedule(
        'onoja-portfolio-contact-cleanup',
        '*/5 * * * *',
        v_expected_command
      );
    END IF;
  ELSE
    RAISE NOTICE
      'pg_cron is unavailable in this PostgreSQL environment; hosted Supabase deployment must enable pg_cron and register the documented cleanup job';
  END IF;
END
$schedule$;
