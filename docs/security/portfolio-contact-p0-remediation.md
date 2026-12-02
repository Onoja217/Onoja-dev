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


## Isolated validation plan — approved next phase

This phase is limited to repository documentation and a reproducible test design. It does not provision a hosted database branch, create secrets, change production configuration, or deploy code. The existing draft PR remains draft.

### Environment boundary

Use a local disposable PostgreSQL 17 instance (or an explicitly approved Supabase development branch) with synthetic data only.

- Never connect acceptance tests to the production project `esueoyfmbaentkmlgnxx`.
- Do not use the shared Stonez Digital production project for destructive or row-mutating tests.
- Do not copy production contact messages, customer records, credentials, or secrets into the test environment.
- Use fake Resend and Turnstile endpoints in automated tests; no real email sends or challenge-provider calls.
- If hosted Supabase branching is later selected, first inspect the quoted cost and obtain explicit approval for any non-zero charge.

### Test topology

| Component | Test substitute | Required isolation |
|---|---|---|
| PostgreSQL | Disposable PostgreSQL 17 database | Recreated per test run; synthetic schema/data |
| Supabase client | Local test client / mocked PostgREST | No production URL or service-role key |
| Turnstile Siteverify | Deterministic HTTP stub | Simulates success, invalid, replay, timeout, and provider error |
| Resend | HTTP stub | Captures request; never delivers email |
| Clock | Injectable/fake clock | Deterministic rate-limit window tests |
| Concurrency | Parallel request harness | Reproducible barrier to force simultaneous requests |

The test harness must fail fast if its configured database hostname/project reference matches the production project or if production-like credentials are detected.

### Implementation design

#### Request pipeline

1. Enforce POST and the exact allowed Origin.
2. Enforce JSON content type.
3. Read the request body incrementally, stop at 8 KiB, and reject oversized input regardless of `Content-Length`.
4. Parse JSON and require a plain object with string-valued fields.
5. Validate and normalize fields; discard a populated honeypot without persistence or notification.
6. Require a non-empty Turnstile token and verify it server-side.
7. Validate Turnstile `success`, expected hostname `onoja.is-a.dev`, and any returned action/cdata values if those are configured. Never trust client-supplied hostname or verification status.
8. Apply atomic rate limiting using a dedicated portfolio namespace and normalized email key.
9. Insert the message using the server-only service-role client.
10. Attempt Resend with a bounded timeout. A notification failure must not undo a successful insert.
11. Return a minimal response; never echo submitted content, tokens, secrets, provider response bodies, or internal exception details.

#### Turnstile verification contract

- Server-side POST to Cloudflare Siteverify only.
- Secret read only from the Edge Function environment.
- Token and secret must never be logged.
- Reject missing token, unsuccessful verification, wrong hostname, expired/replayed token, malformed provider response, timeout, and provider outage.
- Fail closed for verification failures; return a generic retry/direct-email message to the visitor.
- Keep the public site key separate from the secret. The public key may be included in the browser build; the secret must not.

#### Rate-limit contract

- Confirm the existing RPC signature and implementation in the disposable database before reuse.
- Use a dedicated namespace such as `onoja_portfolio_contact`; do not share Stonez Digital counters.
- Normalize email consistently before key derivation.
- Make the check-and-record operation atomic in one database transaction/function.
- Keep execution restricted to the service role.
- Define the limit and window as named configuration/constants, then test exact boundary and reset semantics.
- Do not persist raw IP addresses or unnecessary personal data as rate-limit identifiers.

#### Database write-boundary decision

The current live table grants anonymous and authenticated INSERT under an RLS policy. The inspected Onoja.dev frontend calls the Edge Function, and the inspected Stonez Digital frontend uses a different table (`contact_submissions`) and a different workflow.

Before proposing a migration, complete a repository-wide and deployed-function search for all references to `contact_messages`, including SQL migrations, generated clients, admin tools, scheduled functions, and older deployed endpoints. If no supported direct writer is found, test a migration in the disposable database that revokes INSERT from `anon`, `authenticated`, and `public`, drops the public INSERT policy, and preserves the service-role path. Capture before/after grants and policies. Do not apply it to production.

### Detailed acceptance matrix

| Area | Test cases | Expected result |
|---|---|---|
| Origin/method | Missing origin, unapproved origin, GET, OPTIONS | Reject disallowed requests; preflight only for approved origin |
| Content type | Missing, text/plain, malformed JSON | 415 or 400; no database/provider calls |
| Body limit | 8 KiB boundary, over-limit stream, absent/false Content-Length | Accept only within limit; reject oversized body |
| Shape/fields | Array, null, wrong field types, empty/overlong values, invalid email | Reject before external calls |
| Honeypot | Non-empty hidden field | Quiet discard; zero writes and zero notification attempts |
| Turnstile | Missing, invalid, expired, replayed, wrong hostname, timeout, 5xx, malformed JSON | Fail closed; zero writes |
| Rate limit | At limit, one over limit, simultaneous requests, normalized email variants, window expiry | Exact configured limit; concurrency cannot overshoot |
| Persistence | Valid submission, database error | One valid row or generic failure; no duplicate insert |
| Notification | Resend success, non-2xx, timeout, malformed response | Persisted message remains; notification status accurately reported |
| Privacy | Logs, error payloads, browser bundle | No message body, email/token secrets, service-role key, or provider response leakage |
| Isolation | Production endpoint/credentials accidentally configured | Test suite aborts before any mutation |
| Regression | Stonez Digital contact workflow | Its separate table, proxy, Turnstile and rate limiting remain unchanged |

### Test execution order

1. Static review and unit tests for pure validation/body parsing helpers.
2. Disposable PostgreSQL migration and grants/RLS contract tests.
3. Edge Function tests with Turnstile and Resend stubs.
4. Parallel rate-limit stress test and deterministic window-reset test.
5. Frontend lint, typecheck, unit tests, and production build.
6. Build artifact and secret scan.
7. Synthetic-data staging smoke test only after all local checks pass.
8. Independent security review before changing PR readiness.

### Exit criteria for this phase

- [ ] A disposable PostgreSQL 17 test environment is available and its isolation is proven.
- [ ] Consumer inventory is complete across relevant repositories and deployed functions.
- [ ] Test cases above are implemented and run with captured output.
- [ ] No production project, real customer data, live secrets, or live email provider was used.
- [ ] All failures are fixed or explicitly documented; no failed check is waived silently.
- [ ] Independent reviewer has reviewed the implementation and evidence.

Until these exit criteria are met, PR #41 remains draft. Passing this phase does not authorize production changes, secret provisioning, merge, or deployment; those require separate explicit approval.
