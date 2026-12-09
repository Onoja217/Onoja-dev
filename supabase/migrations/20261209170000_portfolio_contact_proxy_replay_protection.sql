-- Persist short-lived proxy nonces to prevent replay of signed contact requests.
BEGIN;

CREATE TABLE IF NOT EXISTS public.portfolio_contact_request_nonces (
  nonce_hash text PRIMARY KEY
    CHECK (nonce_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp()
);

ALTER TABLE public.portfolio_contact_request_nonces ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.portfolio_contact_request_nonces
  FROM PUBLIC, anon, authenticated;
GRANT INSERT ON TABLE public.portfolio_contact_request_nonces TO service_role;

CREATE INDEX IF NOT EXISTS portfolio_contact_request_nonces_expires_at_idx
  ON public.portfolio_contact_request_nonces (expires_at);

COMMIT;
