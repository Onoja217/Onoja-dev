# Portfolio contact endpoint — P0 remediation plan

## Status

Planning-only draft. This document does not change the contact endpoint, database grants, RLS policies, secrets, Cloudflare configuration, or production deployment.

Target: `onoja.is-a.dev` contact form and Supabase Edge Function `portfolio-contact-notification`.

## Verified baseline

- The portfolio frontend calls `portfolio-contact-notification`.
- The Edge Function currently checks the request Origin against an allowlist, validates fields, checks the previous 15 minutes of `contact_messages` by email, inserts the message with the service-role client, then sends a Resend notification.
- The current rate limit is a count-then-insert sequence and is not atomic under concurrent requests.
- The request-size check trusts `Content-Length`; it does not enforce a byte cap while reading the body.
- The endpoint has a honeypot but no server-verified challenge.
- The README currently says `contact_messages` accepts public inserts, while the form code routes submissions through the Edge Function. This discrepancy must be resolved against live RLS policies and all consumers before changing grants.
- The current public endpoint is not authenticated. Origin validation is a browser/CORS control, not proof of caller identity.

## P0 implementation tasks

### P0.1 — Establish the database write boundary

1. Inventory every client and server consumer of `contact_messages` in all relevant repositories and deployed functions.
2. Export and review the current table grants and RLS policies from a disposable database or schema-only clone.
3. Decide whether direct `anon`/`authenticated` INSERT is required by any supported consumer.
4. If the Edge Function is the sole supported write path, add a migration that removes public INSERT privileges and the corresponding public INSERT policy while preserving service-role writes.
5. Add automated tests proving anonymous and authenticated direct inserts are denied, while service-role insertion remains available.

Do not apply the migration to the connected production project as part of this PR.

### P0.2 — Add server-verified bot protection

1. Add a Cloudflare Turnstile widget to the portfolio form using a public site key supplied through a build-time variable.
2. Send the challenge token to the Edge Function.
3. Verify the token server-side with Turnstile using a secret stored only in Supabase Edge Function secrets.
4. Require the expected hostname `onoja.is-a.dev`; reject missing, invalid, expired, replayed, or wrong-host tokens.
5. Fail closed when verification is unavailable. Keep a documented direct-email fallback in the UI.
6. Do not add the secret to frontend variables, source files, logs, or CI output.

The site key and secret must be provisioned separately; no secret values belong in this repository.

### P0.3 — Make rate limiting atomic

1. Replace the count-then-insert check with the existing atomic `check_contact_rate_limit` RPC only after confirming its signature and policy on a disposable database.
2. Use a dedicated, privacy-preserving identifier for the portfolio endpoint; do not unintentionally share counters with Stonez Digital or other contact forms.
3. Normalize the email before deriving the rate-limit key.
4. Verify concurrency behavior with parallel requests and test window reset behavior.
5. Keep all RPC execution restricted to the server/service role.

### P0.4 — Bound request parsing and outbound calls

1. Read the request body as a bounded stream and reject bodies exceeding 8 KiB even when `Content-Length` is absent or inaccurate.
2. Reject unsupported content types and malformed JSON before database access.
3. Add an explicit timeout/abort signal to the Resend request.
4. Keep message persistence as the source of truth: notification failure must not delete or invalidate a saved message.
5. Keep HTML escaping and avoid logging submitted message contents, tokens, or secrets.

## Automated test requirements

- Valid challenge for `onoja.is-a.dev` is accepted.
- Missing, invalid, expired, replayed, and wrong-host challenge tokens are rejected.
- Challenge-provider errors fail closed.
- Malformed JSON, non-object JSON, unsupported content type, and oversized streamed bodies are rejected.
- Missing or forged `Content-Length` cannot bypass the body limit.
- Invalid field types, invalid email, and over-limit fields are rejected.
- Honeypot submissions are silently discarded without database writes or email sends.
- Concurrent requests cannot exceed the configured per-email limit.
- The rate-limit window resets correctly.
- Direct anonymous/authenticated table INSERT is denied only after consumer inventory confirms it is safe.
- Service-role message insertion still succeeds.
- Resend timeout/provider failure leaves the stored message intact and returns the notification-failure state.
- No service-role key, Turnstile secret, or proxy secret appears in the built frontend bundle.
- The Stonez Digital contact workflow and its rate limits remain unaffected.

## Evidence required before merge

- [ ] Consumer inventory and written decision on public table INSERT.
- [ ] Schema/grant/RLS snapshot from a disposable database.
- [ ] Migration tests against the supported PostgreSQL/Supabase schema.
- [ ] Edge Function unit/integration test output, including concurrency and streamed-body cases.
- [ ] Frontend lint, typecheck, tests, and production build results.
- [ ] Secret-scan/build-artifact inspection proving no server secrets are exposed.
- [ ] Independent security review of the endpoint and migration.
- [ ] Staging smoke test using synthetic data only.
- [ ] Rollback procedure rehearsed in disposable staging.

## Rollback plan

1. Stop rollout; do not merge or deploy while any required check is failing.
2. If the frontend challenge integration causes user-facing failures, revert the frontend change and retain the direct-email fallback.
3. If the Edge Function change fails, redeploy the last known-good function version after verifying the previous version still uses the expected database schema.
4. If the table-write migration is involved, restore only the exact prior grants/policy from the captured schema snapshot, after confirming that doing so does not re-open an abuse path. Never run a guessed rollback SQL statement against production.
5. Keep all rollback rehearsal in disposable staging; production rollback requires separate explicit approval.

## Scope and approvals

This PR is intentionally a planning artifact until the consumer inventory, disposable database, test harness, Turnstile site key, and staging evidence are available. It must remain draft and unmerged. No production database, secret, Cloudflare, or deployment changes are authorized by this plan.
