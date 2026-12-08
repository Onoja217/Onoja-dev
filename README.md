# Onoja.dev — Personal Software Engineering Portfolio

A responsive personal portfolio for **Onoja Monday Ojonugba**, built with React, TypeScript, Vite, and Tailwind CSS.

The site presents selected engineering projects, technical skills, certifications, an engineering approach, and professional contact information. Project statuses are intentionally distinguished so that work in development or validation is not presented as completed production work.

## Features

- Responsive portfolio homepage and project case-study routes
- Light/dark theme toggle with saved preference
- Structured project, skill, and certification data
- Accessible navigation and reduced-motion support
- SEO and social-sharing metadata
- Contact form routed through a same-origin Cloudflare Worker with signed Supabase Edge Function requests
- GitHub Actions quality checks for linting, TypeScript, and production builds

## Requirements

- Node.js 22 or newer
- npm

## Local development

The contact API is handled by the same Cloudflare Worker code used in production. Vite proxies only `/api/contact` to a local Wrangler Worker; it does not call Supabase directly or bypass HMAC authentication.

1. Install dependencies and build the static assets once (Wrangler's configured assets directory is `dist`):

   ```bash
   npm ci
   npm run build
   ```

2. Copy the public frontend example and configure a public Turnstile test site key if you want to exercise the visible form:

   ```bash
   cp .env.example .env.local
   ```

3. Copy `.dev.vars.example` to `.dev.vars` and fill it only with values from the disposable contact-test Supabase project. Use its project URL, publishable key, test-only HMAC secret, and a separate test-only observability secret. Never reuse the HMAC secret for diagnostics or use production values:

   ```bash
   cp .dev.vars.example .dev.vars
   ```

4. Start the local Worker in one terminal:

   ```bash
   npm run dev:worker
   ```

5. Start Vite in a second terminal:

   ```bash
   npm run dev
   ```

   Open the Vite URL at `http://localhost:5173`. The port is pinned because the disposable Edge Function already allowlists this local Origin. Vite forwards `/api/contact` to the Worker at `http://127.0.0.1:8787`.

For a side-effect-free local route smoke test, send a honeypot request (the Edge Function consumes the signed nonce, then returns success without Turnstile verification, contact persistence, or email delivery):

```powershell
Invoke-RestMethod -Uri 'http://localhost:5173/api/contact' -Method Post -Headers @{ Origin = 'http://localhost:5173' } -ContentType 'application/json' -Body '{"website":"local-smoke-test"}'
```

To exercise a real local Turnstile challenge, use a Turnstile test site key in `.env.local` and configure the matching test secret plus `TURNSTILE_ALLOWED_HOSTNAMES=localhost` in the disposable Supabase project only. Never add localhost to production Turnstile hostnames.

The Worker accepts local HTTP only when `CONTACT_LOCAL_DEV=true` is loaded from the untracked `.dev.vars` file, the request hostname is loopback (`localhost`, `127.0.0.1`, or `::1`), and the Origin exactly matches the local request origin. In this mode only, a missing Cloudflare client-IP header is replaced with `127.0.0.1`. Hosted requests remain HTTPS-only, must use an approved production hostname, and must carry Cloudflare's `CF-Connecting-IP`; `X-Forwarded-For` is never trusted. Wrangler simulates the rate-limit binding locally. The local flag is not present in `wrangler.jsonc` or production Worker configuration.

Use only the disposable Supabase project and test-only HMAC secret in `.dev.vars`. The Worker still signs the timestamp, client IP, fresh UUID nonce, and SHA-256 digest of the exact raw body; the Edge Function still verifies HMAC and atomically consumes the nonce. Do not use real contact details or production credentials during local testing. The `.dev.vars` file is ignored by Git.

## Environment variables

Set the public Turnstile site key in the frontend build environment. Set Worker variables and secrets in Cloudflare, and Edge Function secrets in Supabase; do not put server-only values in `.env.local` or browser-prefixed variables:

- `SUPABASE_FUNCTION_URL`: Supabase project URL used by the Worker upstream (Worker variable).
- `SUPABASE_PUBLISHABLE_KEY`: Supabase publishable key sent by the Worker as the gateway `apikey` (Worker variable; public key, not a service-role key).
- `CONTACT_PROXY_HMAC_SECRET`: Server-only Cloudflare Worker secret; configure the same value in Supabase as `PORTFOLIO_CONTACT_WORKER_HMAC_SECRET`.
- `CONTACT_TEST_OBSERVABILITY_SECRET`: Separate local-test-only Cloudflare Worker secret; configure the same value in the disposable Supabase Edge Function as `PORTFOLIO_CONTACT_TEST_OBSERVABILITY_SECRET`. Never configure this diagnostic secret in production.
- `VITE_TURNSTILE_SITE_KEY`: Public Cloudflare Turnstile site key. The secure contact form remains unavailable until this is configured.

Never use a Supabase service-role key in the frontend or Cloudflare Worker. Configure `SUPABASE_FUNCTION_URL` (the Supabase project URL) and `SUPABASE_PUBLISHABLE_KEY` as Worker variables. Configure `CONTACT_PROXY_HMAC_SECRET` as a Cloudflare Worker secret and as the Supabase Edge Function secret `PORTFOLIO_CONTACT_WORKER_HMAC_SECRET`; use the same cryptographically random value of at least 32 bytes, generated independently for this environment. Configure the remaining Supabase Edge Function secrets separately: `TURNSTILE_SECRET_KEY`, `PORTFOLIO_CONTACT_RATE_LIMIT_SALT` (at least 32 random characters), `SUPABASE_SERVICE_ROLE_KEY`, and `RESEND_API_KEY`. Set `TURNSTILE_ALLOWED_HOSTNAMES` to exact approved hostnames and register them with the matching Turnstile widget. Do not add preview or localhost hostnames to production. The canonical signed message is `timestamp.clientIp.nonce.sha256(rawBody)`; the Worker never trusts `X-Forwarded-For`. The Edge Function accepts only signatures within a 60-second window and atomically consumes each signed nonce once. Before forwarding, the Worker applies an approximate edge-local limit of 5 requests per client IP per 60 seconds; Cloudflare's Workers Rate Limiting API is per location and eventually consistent, so this is an abuse/burst guard rather than a strict global quota. The Edge Function also applies a persistent signed client-IP pre-verification cap of 30 requests per 15 minutes. After successful Turnstile verification, the server applies a shared submission cap of 60 per 15 minutes, a signed client-IP submission cap of 30 per 15 minutes, and a per-email cap of 3 per 15 minutes. Client IPs are salted and hashed before storage. The Edge Function gateway has JWT verification disabled only because the application-level HMAC is mandatory and fail-closed; direct unsigned calls receive HTTP 401. Deploy the Worker and Edge Function only after configuring both matching secrets and the upstream variables. The migration removes direct public INSERT privileges and creates a server-role-only atomic limiter. Expired hashed keys are removed by the separate `cleanup_portfolio_contact_rate_limits()` function, not during user submissions. The migration `20261207230000_schedule_portfolio_contact_cleanup.sql` enables Supabase `pg_cron` when available and registers the `onoja-portfolio-contact-cleanup` job every five minutes; the job runs the cleanup SQL as its database job owner, while the cleanup RPC remains restricted to its owner and `service_role` grants. Verify registration with `SELECT jobname, schedule, command, active FROM cron.job WHERE jobname = 'onoja-portfolio-contact-cleanup';` and verify execution with `SELECT jobid, status, start_time, end_time, return_message FROM cron.job_run_details WHERE jobid = (SELECT jobid FROM cron.job WHERE jobname = 'onoja-portfolio-contact-cleanup') ORDER BY start_time DESC LIMIT 5;`. The nonce remains one-time-use until its expiry row is deleted; cleanup does not reset or reissue a nonce. Generic PostgreSQL CI may not include `pg_cron`, so the hosted disposable Supabase project must be used to verify the live schedule and a successful job run. No production project is changed by these tests.

## Quality checks

The hosted CI workflow also runs a disposable-only local-route integration when all four disposable-only `CONTACT_REPLAY_TEST_*` GitHub Actions secrets are configured. It starts Wrangler's local runtime and Vite, sends a honeypot POST through the real `/api/contact` Vite proxy, and verifies the response from the disposable Supabase Edge Function. The test creates its Wrangler config and `.dev.vars` in a temporary directory and uses no production credentials. The disposable Edge Function returns test evidence only when the local Worker forwards a diagnostic header authorized by the separate `CONTACT_TEST_OBSERVABILITY_SECRET`; this secret is not the HMAC signing secret. The test generates a unique UUID marker, sends it in the honeypot request, and asserts that no contact row matches that request marker. It also asserts that Turnstile, persistence, and email *attempt* counters are zero; each counter increments immediately before the corresponding operation is invoked. A negative-control request without the diagnostic secret must not receive any diagnostic response headers. The Worker forwards the diagnostic request header and response evidence only for explicitly enabled loopback development with the dedicated secret; production requests do not forward or expose diagnostic headers. It is intentionally run in the supported Ubuntu CI environment rather than requiring the local Windows Wrangler runtime.

```bash
npm run lint
npm run typecheck
npm run build
```

## Deployment

Deploy the repository as a static Vite site using a compatible host. Use `dist` as the build output directory and `npm run build` as the build command. Configure SPA fallback behavior so direct visits to `/projects/:slug` resolve to the application entry point.

Before sharing the public URL, verify the deployed homepage, project detail routes, theme toggle, mobile navigation, external links, and contact behavior.

## Content maintenance

Project descriptions and statuses are maintained in `src/data/portfolio.ts`. Update them only when implementation or deployment evidence supports the change. Add a CV file and set `profile.cvPath` only after a verified CV PDF is available.
