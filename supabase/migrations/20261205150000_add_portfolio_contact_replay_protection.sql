-- Add atomic replay protection for signed contact gateway requests.
BEGIN;
CREATE TABLE IF NOT EXISTS public.portfolio_contact_request_nonces (
  nonce_hash text PRIMARY KEY CHECK (nonce_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp()
);
ALTER TABLE public.portfolio_contact_request_nonces ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.portfolio_contact_request_nonces FROM PUBLIC, anon, authenticated;
GRANT INSERT, DELETE ON TABLE public.portfolio_contact_request_nonces TO service_role;
CREATE INDEX IF NOT EXISTS portfolio_contact_request_nonces_expires_at_idx
  ON public.portfolio_contact_request_nonces (expires_at);
CREATE OR REPLACE FUNCTION public.consume_portfolio_contact_request_nonce(p_nonce_hash text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE v_inserted integer;
BEGIN
  IF p_nonce_hash IS NULL OR p_nonce_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid contact request nonce hash' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.portfolio_contact_request_nonces(nonce_hash, expires_at)
  VALUES (p_nonce_hash, pg_catalog.clock_timestamp() + interval '2 minutes')
  ON CONFLICT (nonce_hash) DO NOTHING;
  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  RETURN v_inserted = 1;
END;
$function$;
REVOKE ALL ON FUNCTION public.consume_portfolio_contact_request_nonce(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_portfolio_contact_request_nonce(text) TO service_role;
-- This maintenance RPC is callable only by service_role. SECURITY DEFINER lets
-- it delete from both protected tables without granting broad table privileges
-- to the caller; the fixed search_path and schema-qualified relations prevent
-- object-shadowing attacks.
CREATE OR REPLACE FUNCTION public.cleanup_portfolio_contact_rate_limits()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public
AS $cleanup$
DECLARE v_deleted_limits integer; v_deleted_nonces integer;
BEGIN
  DELETE FROM public.portfolio_contact_rate_limits
  WHERE updated_at < pg_catalog.clock_timestamp() - interval '24 hours';
  GET DIAGNOSTICS v_deleted_limits = ROW_COUNT;
  DELETE FROM public.portfolio_contact_request_nonces
  WHERE expires_at < pg_catalog.clock_timestamp();
  GET DIAGNOSTICS v_deleted_nonces = ROW_COUNT;
  RETURN v_deleted_limits + v_deleted_nonces;
END;
$cleanup$;
COMMIT;
