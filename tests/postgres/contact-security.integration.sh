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
  IF has_function_privilege('anon', 'public.cleanup_portfolio_contact_rate_limits()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.cleanup_portfolio_contact_rate_limits()', 'EXECUTE') THEN
    RAISE EXCEPTION 'public roles unexpectedly can execute rate-limit cleanup';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.cleanup_portfolio_contact_rate_limits()', 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role cannot execute rate-limit cleanup';
  END IF;
  IF has_function_privilege('anon', 'public.consume_portfolio_contact_request_nonce(text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.consume_portfolio_contact_request_nonce(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'public roles unexpectedly can consume contact request nonces';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.consume_portfolio_contact_request_nonce(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role cannot consume contact request nonces';
  END IF;
  IF NOT (SELECT prosecdef FROM pg_proc WHERE oid = 'public.consume_portfolio_contact_request_nonce(text)'::regprocedure) THEN
    RAISE EXCEPTION 'nonce consumption RPC must execute with restricted definer privileges';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.portfolio_contact_request_nonces'::regclass) THEN
    RAISE EXCEPTION 'portfolio_contact_request_nonces must have RLS enabled';
  END IF;
  IF has_table_privilege('anon', 'public.portfolio_contact_request_nonces', 'SELECT')
     OR has_table_privilege('anon', 'public.portfolio_contact_request_nonces', 'INSERT')
     OR has_table_privilege('anon', 'public.portfolio_contact_request_nonces', 'DELETE')
     OR has_table_privilege('authenticated', 'public.portfolio_contact_request_nonces', 'SELECT')
     OR has_table_privilege('authenticated', 'public.portfolio_contact_request_nonces', 'INSERT')
     OR has_table_privilege('authenticated', 'public.portfolio_contact_request_nonces', 'DELETE') THEN
    RAISE EXCEPTION 'anon unexpectedly has access to portfolio_contact_request_nonces';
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

# Verified-submission global bucket semantics: one fixed bucket caps aggregate accepted submissions independent of email.
global_first=$("${psql_base[@]}" -qAt -c "SET ROLE service_role; SELECT public.check_portfolio_contact_rate_limit(repeat('d',64), 900, 2);")
global_second=$("${psql_base[@]}" -qAt -c "SET ROLE service_role; SELECT public.check_portfolio_contact_rate_limit(repeat('d',64), 900, 2);")
global_third=$("${psql_base[@]}" -qAt -c "SET ROLE service_role; SELECT public.check_portfolio_contact_rate_limit(repeat('d',64), 900, 2);")
[[ "$global_first" == "t" && "$global_second" == "t" && "$global_third" == "f" ]] || {
  echo "ERROR: global bucket did not enforce its aggregate cap" >&2
  exit 1
}

# Signed client-IP identities use the same atomic RPC with a dedicated 30/15m cap.
client_allowed=0
for _ in $(seq 1 30); do
  result=$("${psql_base[@]}" -qAt -c "SET ROLE service_role; SELECT public.check_portfolio_contact_rate_limit(repeat('f',64), 900, 30);")
  [[ "$result" == "t" ]] && client_allowed=$((client_allowed + 1))
done
client_denied=$("${psql_base[@]}" -qAt -c "SET ROLE service_role; SELECT public.check_portfolio_contact_rate_limit(repeat('f',64), 900, 30);")
[[ "$client_allowed" == "30" && "$client_denied" == "f" ]] || {
  echo "ERROR: client-IP cap expected 30 allowed and then denied; got allowed=$client_allowed denied=$client_denied" >&2
  exit 1
}

# Atomic replay protection: first use succeeds and duplicate use is rejected.
nonce_first=$("${psql_base[@]}" -qAt -c "SET ROLE service_role; SELECT public.consume_portfolio_contact_request_nonce(repeat('a',64));")
nonce_second=$("${psql_base[@]}" -qAt -c "SET ROLE service_role; SELECT public.consume_portfolio_contact_request_nonce(repeat('a',64));")
[[ "$nonce_first" == "t" && "$nonce_second" == "f" ]] || {
  echo "ERROR: replay nonce was not accepted exactly once (first=$nonce_first second=$nonce_second)" >&2
  exit 1
}

# Concurrent duplicate requests must have exactly one winner.
nonce_results="$(mktemp)"
for _ in $(seq 1 12); do
  ("${psql_base[@]}" -qAt -c "SET ROLE service_role; SELECT public.consume_portfolio_contact_request_nonce(repeat('9',64));" >> "$nonce_results") &
done
wait
nonce_lines=$(wc -l < "$nonce_results" | tr -d ' ')
nonce_allowed=$(grep -cx 't' "$nonce_results" || true)
nonce_denied=$(grep -cx 'f' "$nonce_results" || true)
rm -f "$nonce_results"
[[ "$nonce_lines" == "12" && "$nonce_allowed" == "1" && "$nonce_denied" == "11" ]] || {
  echo "ERROR: replay race expected one winner and eleven rejects; got lines=$nonce_lines allowed=$nonce_allowed denied=$nonce_denied" >&2
  exit 1
}

# Expired rate-limit and replay rows are removed only by the separate maintenance function.
"${psql_base[@]}" -c "SET ROLE service_role; INSERT INTO public.portfolio_contact_rate_limits(key_hash,window_started_at,request_count,updated_at) VALUES (repeat('e',64), now()-interval '25 hours', 1, now()-interval '25 hours'); INSERT INTO public.portfolio_contact_request_nonces(nonce_hash,expires_at) VALUES (repeat('b',64), now()-interval '1 minute');"
deleted=$("${psql_base[@]}" -qAt -c "SET ROLE service_role; SELECT public.cleanup_portfolio_contact_rate_limits();")
[[ "$deleted" -ge 2 ]] || {
  echo "ERROR: scheduled cleanup function did not remove expired rows (deleted=$deleted)" >&2
  exit 1
}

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

# Verify the deployable scheduler when pg_cron is available (Supabase hosted DB).
cron_available=$("${psql_base[@]}" -qAt -c "SELECT EXISTS (SELECT 1 FROM pg_catalog.pg_available_extensions WHERE name = 'pg_cron');")
if [[ "$cron_available" == "t" ]]; then
  scheduled_jobs=$("${psql_base[@]}" -qAt -c "SELECT count(*) FROM cron.job WHERE jobname = 'onoja-portfolio-contact-cleanup' AND schedule = '*/5 * * * *' AND command = 'SELECT public.cleanup_portfolio_contact_rate_limits();' AND active;")
  [[ "$scheduled_jobs" == "1" ]] || {
    echo "ERROR: expected exactly one active five-minute portfolio cleanup cron job (found=$scheduled_jobs)" >&2
    exit 1
  }
  echo "PASS: pg_cron has one active five-minute portfolio contact cleanup job"
else
  echo "NOTICE: pg_cron is unavailable in generic PostgreSQL CI; verify the hosted Supabase cron job separately"
fi

echo "PASS: contact write boundary, server-only RPCs, replay nonce one-time use and concurrency, scheduled cleanup, rate-limit reset"
