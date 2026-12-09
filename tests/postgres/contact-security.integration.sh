#!/usr/bin/env bash
set -Eeuo pipefail

: "${PGHOST:=127.0.0.1}"
: "${PGPORT:=5432}"
: "${PGDATABASE:=onoja_test}"
: "${PGUSER:=postgres}"
: "${PGPASSWORD:=postgres}"
export PGHOST PGPORT PGDATABASE PGUSER PGPASSWORD

psql_base=(psql -X -v ON_ERROR_STOP=1)

# Match the Supabase roles needed by the migrations in this disposable database.
"${psql_base[@]}" <<'SQL'
DO $roles$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN BYPASSRLS;
  END IF;
END
$roles$;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Replay-protection table fixture: cleanup supports this when the separate
-- nonce migration is present, without requiring it in this PR's base schema.
CREATE TABLE public.portfolio_contact_request_nonces (
  nonce_hash text PRIMARY KEY CHECK (nonce_hash ~ '^[0-9a-f]{64}SQL

# Apply the repository's migrations in lexical/version order on this disposable DB.
for migration in supabase/migrations/*.sql; do
  echo "Applying ${migration}"
  "${psql_base[@]}" -f "$migration"
done

# Verify effective privileges and RLS state.
"${psql_base[@]}" <<'SQL'
DO $assertions$
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.contact_messages'::regclass) THEN
    RAISE EXCEPTION 'contact_messages must have RLS enabled';
  END IF;
  IF has_table_privilege('anon', 'public.contact_messages', 'INSERT') THEN
    RAISE EXCEPTION 'anon unexpectedly has INSERT on contact_messages';
  END IF;
  IF has_table_privilege('authenticated', 'public.contact_messages', 'INSERT') THEN
    RAISE EXCEPTION 'authenticated unexpectedly has INSERT on contact_messages';
  END IF;
  IF NOT has_table_privilege('service_role', 'public.contact_messages', 'INSERT') THEN
    RAISE EXCEPTION 'service_role is missing INSERT on contact_messages';
  END IF;
  IF has_function_privilege('anon', 'public.check_portfolio_contact_rate_limit(text,integer,integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon unexpectedly can execute the rate-limit function';
  END IF;
  IF has_function_privilege('authenticated', 'public.check_portfolio_contact_rate_limit(text,integer,integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated unexpectedly can execute the rate-limit function';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.check_portfolio_contact_rate_limit(text,integer,integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role cannot execute the rate-limit function';
  END IF;
  IF has_function_privilege('anon', 'public.cleanup_portfolio_contact_rate_limits()', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon unexpectedly can execute contact cleanup';
  END IF;
  IF has_function_privilege('authenticated', 'public.cleanup_portfolio_contact_rate_limits()', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated unexpectedly can execute contact cleanup';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.cleanup_portfolio_contact_rate_limits()', 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role cannot execute contact cleanup';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.portfolio_contact_rate_limits'::regclass) THEN
    RAISE EXCEPTION 'portfolio_contact_rate_limits must have RLS enabled';
  END IF;
  IF has_table_privilege('anon', 'public.portfolio_contact_rate_limits', 'SELECT')
     OR has_table_privilege('anon', 'public.portfolio_contact_rate_limits', 'INSERT')
     OR has_table_privilege('anon', 'public.portfolio_contact_rate_limits', 'UPDATE')
     OR has_table_privilege('anon', 'public.portfolio_contact_rate_limits', 'DELETE') THEN
    RAISE EXCEPTION 'anon unexpectedly has access to portfolio_contact_rate_limits';
  END IF;
  IF has_table_privilege('authenticated', 'public.portfolio_contact_rate_limits', 'SELECT')
     OR has_table_privilege('authenticated', 'public.portfolio_contact_rate_limits', 'INSERT')
     OR has_table_privilege('authenticated', 'public.portfolio_contact_rate_limits', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.portfolio_contact_rate_limits', 'DELETE') THEN
    RAISE EXCEPTION 'authenticated unexpectedly has access to portfolio_contact_rate_limits';
  END IF;
END
$assertions$;
SQL

# Public direct writes must fail; the service role must still be able to persist.
if "${psql_base[@]}" -c "SET ROLE anon; INSERT INTO public.contact_messages(name,email,subject,message) VALUES ('Synthetic visitor','anon@example.test','Test','Synthetic message body');"; then
  echo "ERROR: anon direct INSERT unexpectedly succeeded" >&2
  exit 1
fi
if "${psql_base[@]}" -c "SET ROLE authenticated; INSERT INTO public.contact_messages(name,email,subject,message) VALUES ('Synthetic visitor','auth@example.test','Test','Synthetic message body');"; then
  echo "ERROR: authenticated direct INSERT unexpectedly succeeded" >&2
  exit 1
fi
"${psql_base[@]}" -c "SET ROLE service_role; INSERT INTO public.contact_messages(name,email,subject,message) VALUES ('Synthetic server visitor','server@example.test','Test','Synthetic message body');"

# Anonymous execution of the privileged RPC must fail.
if "${psql_base[@]}" -c "SET ROLE anon; SELECT public.check_portfolio_contact_rate_limit(repeat('a',64), 900, 3);"; then
  echo "ERROR: anon unexpectedly executed the rate-limit function" >&2
  exit 1
fi

# Window boundary and reset behavior.
first=$("${psql_base[@]}" -qAt -c "SET ROLE service_role; SELECT public.check_portfolio_contact_rate_limit(repeat('b',64), 1, 1);")
second=$("${psql_base[@]}" -qAt -c "SET ROLE service_role; SELECT public.check_portfolio_contact_rate_limit(repeat('b',64), 1, 1);")
[[ "$first" == "t" && "$second" == "f" ]] || {
  echo "ERROR: rate-limit boundary failed (first=$first second=$second)" >&2
  exit 1
}
sleep 1.2
reset=$("${psql_base[@]}" -qAt -c "SET ROLE service_role; SELECT public.check_portfolio_contact_rate_limit(repeat('b',64), 1, 1);")
[[ "$reset" == "t" ]] || {
  echo "ERROR: rate-limit window did not reset (result=$reset)" >&2
  exit 1
}

# Concurrent calls for one key must allow exactly three of twelve requests.
results="$(mktemp)"
trap 'rm -f "$results"' EXIT
for _ in $(seq 1 12); do
  ("${psql_base[@]}" -qAt -c "SET ROLE service_role; SELECT public.check_portfolio_contact_rate_limit(repeat('c',64), 900, 3);" >> "$results") &
done
wait
line_count=$(wc -l < "$results" | tr -d ' ')
allowed_count=$(grep -cx 't' "$results" || true)
denied_count=$(grep -cx 'f' "$results" || true)
if [[ "$line_count" != "12" || "$allowed_count" != "3" || "$denied_count" != "9" ]]; then
  echo "ERROR: concurrency test expected 3 allowed and 9 denied; got lines=$line_count allowed=$allowed_count denied=$denied_count" >&2
  cat "$results" >&2
  exit 1
fi


# Cleanup is bounded to 500 rows per table per invocation, and fresh rows survive.
"${psql_base[@]}" <<'SQL'
INSERT INTO public.portfolio_contact_rate_limits
  (key_hash, window_started_at, request_count, updated_at)
SELECT lpad(to_hex(i), 64, '0'),
       clock_timestamp() - interval '25 hours',
       1,
       clock_timestamp() - interval '25 hours'
FROM generate_series(1, 1005) AS i;

INSERT INTO public.portfolio_contact_rate_limits
  (key_hash, window_started_at, request_count, updated_at)
VALUES (repeat('f', 64), clock_timestamp(), 1, clock_timestamp());

INSERT INTO public.portfolio_contact_request_nonces (nonce_hash, expires_at)
SELECT lpad(to_hex(i), 64, '0'),
       clock_timestamp() - interval '1 minute'
FROM generate_series(1, 1005) AS i;

INSERT INTO public.portfolio_contact_request_nonces (nonce_hash, expires_at)
VALUES (repeat('f', 64), clock_timestamp() + interval '1 hour');
SQL

first_cleanup=$("${psql_base[@]}" -qAt -c "SET ROLE service_role; SELECT public.cleanup_portfolio_contact_rate_limits();")
remaining_first=$("${psql_base[@]}" -qAt -c "SELECT (SELECT count(*) FROM public.portfolio_contact_rate_limits WHERE updated_at < clock_timestamp() - interval '24 hours') + (SELECT count(*) FROM public.portfolio_contact_request_nonces WHERE expires_at <= clock_timestamp());")
fresh_after_first=$("${psql_base[@]}" -qAt -c "SELECT (SELECT count(*) FROM public.portfolio_contact_rate_limits WHERE key_hash = repeat('f',64)) + (SELECT count(*) FROM public.portfolio_contact_request_nonces WHERE nonce_hash = repeat('f',64));")
[[ "$first_cleanup" == "1000" && "$remaining_first" == "1010" && "$fresh_after_first" == "2" ]] || {
  echo "ERROR: first cleanup batch failed (deleted=$first_cleanup remaining=$remaining_first fresh=$fresh_after_first)" >&2
  exit 1
}

second_cleanup=$("${psql_base[@]}" -qAt -c "SET ROLE service_role; SELECT public.cleanup_portfolio_contact_rate_limits();")
remaining_second=$("${psql_base[@]}" -qAt -c "SELECT (SELECT count(*) FROM public.portfolio_contact_rate_limits WHERE updated_at < clock_timestamp() - interval '24 hours') + (SELECT count(*) FROM public.portfolio_contact_request_nonces WHERE expires_at <= clock_timestamp());")
[[ "$second_cleanup" == "1010" && "$remaining_second" == "0" ]] || {
  echo "ERROR: second cleanup batch failed (deleted=$second_cleanup remaining=$remaining_second)" >&2
  exit 1
}

echo "PASS: contact write boundary, server-only RPC, rate-limit reset, 12-way concurrency, and bounded cleanup batches"
),
  expires_at timestamptz NOT NULL
);
CREATE INDEX portfolio_contact_request_nonces_expires_at_idx
  ON public.portfolio_contact_request_nonces (expires_at);
SQL

# Apply the repository's migrations in lexical/version order on this disposable DB.
for migration in supabase/migrations/*.sql; do
  echo "Applying ${migration}"
  "${psql_base[@]}" -f "$migration"
done

# Verify effective privileges and RLS state.
"${psql_base[@]}" <<'SQL'
DO $assertions$
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.contact_messages'::regclass) THEN
    RAISE EXCEPTION 'contact_messages must have RLS enabled';
  END IF;
  IF has_table_privilege('anon', 'public.contact_messages', 'INSERT') THEN
    RAISE EXCEPTION 'anon unexpectedly has INSERT on contact_messages';
  END IF;
  IF has_table_privilege('authenticated', 'public.contact_messages', 'INSERT') THEN
    RAISE EXCEPTION 'authenticated unexpectedly has INSERT on contact_messages';
  END IF;
  IF NOT has_table_privilege('service_role', 'public.contact_messages', 'INSERT') THEN
    RAISE EXCEPTION 'service_role is missing INSERT on contact_messages';
  END IF;
  IF has_function_privilege('anon', 'public.check_portfolio_contact_rate_limit(text,integer,integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon unexpectedly can execute the rate-limit function';
  END IF;
  IF has_function_privilege('authenticated', 'public.check_portfolio_contact_rate_limit(text,integer,integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated unexpectedly can execute the rate-limit function';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.check_portfolio_contact_rate_limit(text,integer,integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role cannot execute the rate-limit function';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.portfolio_contact_rate_limits'::regclass) THEN
    RAISE EXCEPTION 'portfolio_contact_rate_limits must have RLS enabled';
  END IF;
  IF has_table_privilege('anon', 'public.portfolio_contact_rate_limits', 'SELECT')
     OR has_table_privilege('anon', 'public.portfolio_contact_rate_limits', 'INSERT')
     OR has_table_privilege('anon', 'public.portfolio_contact_rate_limits', 'UPDATE')
     OR has_table_privilege('anon', 'public.portfolio_contact_rate_limits', 'DELETE') THEN
    RAISE EXCEPTION 'anon unexpectedly has access to portfolio_contact_rate_limits';
  END IF;
  IF has_table_privilege('authenticated', 'public.portfolio_contact_rate_limits', 'SELECT')
     OR has_table_privilege('authenticated', 'public.portfolio_contact_rate_limits', 'INSERT')
     OR has_table_privilege('authenticated', 'public.portfolio_contact_rate_limits', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.portfolio_contact_rate_limits', 'DELETE') THEN
    RAISE EXCEPTION 'authenticated unexpectedly has access to portfolio_contact_rate_limits';
  END IF;
END
$assertions$;
SQL

# Public direct writes must fail; the service role must still be able to persist.
if "${psql_base[@]}" -c "SET ROLE anon; INSERT INTO public.contact_messages(name,email,subject,message) VALUES ('Synthetic visitor','anon@example.test','Test','Synthetic message body');"; then
  echo "ERROR: anon direct INSERT unexpectedly succeeded" >&2
  exit 1
fi
if "${psql_base[@]}" -c "SET ROLE authenticated; INSERT INTO public.contact_messages(name,email,subject,message) VALUES ('Synthetic visitor','auth@example.test','Test','Synthetic message body');"; then
  echo "ERROR: authenticated direct INSERT unexpectedly succeeded" >&2
  exit 1
fi
"${psql_base[@]}" -c "SET ROLE service_role; INSERT INTO public.contact_messages(name,email,subject,message) VALUES ('Synthetic server visitor','server@example.test','Test','Synthetic message body');"

# Anonymous execution of the privileged RPC must fail.
if "${psql_base[@]}" -c "SET ROLE anon; SELECT public.check_portfolio_contact_rate_limit(repeat('a',64), 900, 3);"; then
  echo "ERROR: anon unexpectedly executed the rate-limit function" >&2
  exit 1
fi

# Window boundary and reset behavior.
first=$("${psql_base[@]}" -qAt -c "SET ROLE service_role; SELECT public.check_portfolio_contact_rate_limit(repeat('b',64), 1, 1);")
second=$("${psql_base[@]}" -qAt -c "SET ROLE service_role; SELECT public.check_portfolio_contact_rate_limit(repeat('b',64), 1, 1);")
[[ "$first" == "t" && "$second" == "f" ]] || {
  echo "ERROR: rate-limit boundary failed (first=$first second=$second)" >&2
  exit 1
}
sleep 1.2
reset=$("${psql_base[@]}" -qAt -c "SET ROLE service_role; SELECT public.check_portfolio_contact_rate_limit(repeat('b',64), 1, 1);")
[[ "$reset" == "t" ]] || {
  echo "ERROR: rate-limit window did not reset (result=$reset)" >&2
  exit 1
}

# Concurrent calls for one key must allow exactly three of twelve requests.
results="$(mktemp)"
trap 'rm -f "$results"' EXIT
for _ in $(seq 1 12); do
  ("${psql_base[@]}" -qAt -c "SET ROLE service_role; SELECT public.check_portfolio_contact_rate_limit(repeat('c',64), 900, 3);" >> "$results") &
done
wait
line_count=$(wc -l < "$results" | tr -d ' ')
allowed_count=$(grep -cx 't' "$results" || true)
denied_count=$(grep -cx 'f' "$results" || true)
if [[ "$line_count" != "12" || "$allowed_count" != "3" || "$denied_count" != "9" ]]; then
  echo "ERROR: concurrency test expected 3 allowed and 9 denied; got lines=$line_count allowed=$allowed_count denied=$denied_count" >&2
  cat "$results" >&2
  exit 1
fi

echo "PASS: contact write boundary, server-only RPC, rate-limit reset, and 12-way concurrency"
