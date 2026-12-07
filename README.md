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

```bash
npm ci
cp .env.example .env.local
npm run dev
```

The browser posts contact submissions to the same-origin `/api/contact` Worker route. The Worker signs a canonical HMAC-SHA-256 message containing the timestamp, Cloudflare-provided `CF-Connecting-IP`, a fresh UUID nonce, and the SHA-256 digest of the exact raw request body before forwarding to the Supabase `portfolio-contact-notification` Edge Function. The Edge Function rejects missing, forged, expired, or body-tampered signatures before parsing the submission. The signing secret exists only as a Cloudflare Worker secret and a Supabase Edge Function secret; never expose it to browser code. Direct public table inserts are revoked by the contact security migration.

## Environment variables

Set the public Turnstile site key in the frontend build environment. Set Worker variables and secrets in Cloudflare, and Edge Function secrets in Supabase; do not put server-only values in `.env.local` or browser-prefixed variables:

- `SUPABASE_FUNCTION_URL`: Supabase project URL used by the Worker upstream (Worker variable).
- `SUPABASE_PUBLISHABLE_KEY`: Supabase publishable key sent by the Worker as the gateway `apikey` (Worker variable; public key, not a service-role key).
- `CONTACT_PROXY_HMAC_SECRET`: Server-only Cloudflare Worker secret; configure the same value in Supabase as `PORTFOLIO_CONTACT_WORKER_HMAC_SECRET`.
- `VITE_TURNSTILE_SITE_KEY`: Public Cloudflare Turnstile site key. The secure contact form remains unavailable until this is configured.

Never use a Supabase service-role key in the frontend or Cloudflare Worker. Configure `SUPABASE_FUNCTION_URL` (the Supabase project URL) and `SUPABASE_PUBLISHABLE_KEY` as Worker variables. Configure `CONTACT_PROXY_HMAC_SECRET` as a Cloudflare Worker secret and as the Supabase Edge Function secret `PORTFOLIO_CONTACT_WORKER_HMAC_SECRET`; use the same cryptographically random value of at least 32 bytes, generated independently for this environment. Configure the remaining Supabase Edge Function secrets separately: `TURNSTILE_SECRET_KEY`, `PORTFOLIO_CONTACT_RATE_LIMIT_SALT` (at least 32 random characters), `SUPABASE_SERVICE_ROLE_KEY`, and `RESEND_API_KEY`. Set `TURNSTILE_ALLOWED_HOSTNAMES` to exact approved hostnames and register them with the matching Turnstile widget. Do not add preview or localhost hostnames to production. The canonical signed message is `timestamp.clientIp.nonce.sha256(rawBody)`; the Worker never trusts `X-Forwarded-For`. The Edge Function accepts only signatures within a 60-second window and atomically consumes each signed nonce once. Before forwarding, the Worker applies an approximate edge-local limit of 5 requests per client IP per 60 seconds; Cloudflare's Workers Rate Limiting API is per location and eventually consistent, so this is an abuse/burst guard rather than a strict global quota. The Edge Function also applies a persistent signed client-IP pre-verification cap of 30 requests per 15 minutes. After successful Turnstile verification, the server applies a shared submission cap of 60 per 15 minutes, a signed client-IP submission cap of 30 per 15 minutes, and a per-email cap of 3 per 15 minutes. Client IPs are salted and hashed before storage. The Edge Function gateway has JWT verification disabled only because the application-level HMAC is mandatory and fail-closed; direct unsigned calls receive HTTP 401. Deploy the Worker and Edge Function only after configuring both matching secrets and the upstream variables. The migration removes direct public INSERT privileges and creates a server-role-only atomic limiter. Expired hashed keys are removed by the separate `cleanup_portfolio_contact_rate_limits()` function, not during user submissions. The migration `20261207230000_schedule_portfolio_contact_cleanup.sql` enables Supabase `pg_cron` when available and registers the `onoja-portfolio-contact-cleanup` job every five minutes; the job runs the cleanup SQL as its database job owner, while the cleanup RPC remains restricted to its owner and `service_role` grants. Verify registration with `SELECT jobname, schedule, command, active FROM cron.job WHERE jobname = 'onoja-portfolio-contact-cleanup';` and verify execution with `SELECT jobid, status, start_time, end_time, return_message FROM cron.job_run_details WHERE jobid = (SELECT jobid FROM cron.job WHERE jobname = 'onoja-portfolio-contact-cleanup') ORDER BY start_time DESC LIMIT 5;`. The nonce remains one-time-use until its expiry row is deleted; cleanup does not reset or reissue a nonce. Generic PostgreSQL CI may not include `pg_cron`, so the hosted disposable Supabase project must be used to verify the live schedule and a successful job run. No production project is changed by these tests.

## Quality checks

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
