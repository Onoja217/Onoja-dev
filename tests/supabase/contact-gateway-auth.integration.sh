#!/usr/bin/env bash
set -Eeuo pipefail

: "\${SUPABASE_FUNCTION_URL:?Set the disposable Supabase project URL}"
: "\${SUPABASE_PUBLISHABLE_KEY:?Set the disposable project's publishable key}"
: "\${CONTACT_PROXY_URL:?Set the disposable Cloudflare Worker preview URL}"

function_url="\${SUPABASE_FUNCTION_URL%/}/functions/v1/portfolio-contact-notification"
proxy_url="\${CONTACT_PROXY_URL%/}/api/contact"
origin="$(node -e 'process.stdout.write(new URL(process.argv[1]).origin)' "$CONTACT_PROXY_URL")"
payload='{"name":"Gateway integration test","email":"gateway-test@example.invalid","subject":"Gateway authentication test","message":"This synthetic message verifies the contact gateway authentication path.","turnstileToken":"invalid-gateway-integration-token","website":""}'
tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT

# No Authorization bearer token is sent. With verify_jwt=false, the Supabase
# gateway must pass this request to the function, where mandatory HMAC
# verification rejects it. A gateway-generated 401 means the config was not
# applied to the deployed function.
direct_status="$(curl --silent --show-error --output "$tmp" --write-out '%{http_code}' \
  --request POST "$function_url" \
  --header "apikey: $SUPABASE_PUBLISHABLE_KEY" \
  --header "Origin: $origin" \
  --header 'Content-Type: application/json' \
  --data "$payload")"
if [[ "$direct_status" != "403" ]] || ! grep -q 'Trusted contact gateway verification failed' "$tmp"; then
  echo "FAIL: unsigned direct request did not reach custom HMAC rejection (HTTP $direct_status)"
  cat "$tmp"
  exit 1
fi
echo "PASS: unsigned direct request passed the gateway and was rejected by HMAC verification"

# The Worker must sign this request. An invalid synthetic Turnstile token
# should then reach Siteverify and be rejected there, proving the gateway
# accepted the Worker's request and the function accepted its HMAC signature.
proxy_status="$(curl --silent --show-error --output "$tmp" --write-out '%{http_code}' \
  --request POST "$proxy_url" \
  --header "Origin: $origin" \
  --header 'Content-Type: application/json' \
  --data "$payload")"
if [[ "$proxy_status" != "403" ]] || ! grep -q 'Bot verification failed' "$tmp"; then
  echo "FAIL: signed Worker request did not reach Turnstile verification (HTTP $proxy_status)"
  cat "$tmp"
  exit 1
fi
echo "PASS: signed Worker request passed gateway and HMAC verification, then failed the synthetic Turnstile challenge"
