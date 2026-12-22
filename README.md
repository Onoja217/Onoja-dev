# Onoja.dev — Personal Software Engineering Portfolio

A responsive personal portfolio for **Onoja Monday Ojonugba**, built with React, TypeScript, Vite, and Tailwind CSS.

The site presents selected engineering projects, technical skills, certifications, an engineering approach, and professional contact information. Project statuses are intentionally distinguished so that work in development or validation is not presented as completed production work.

## Features

- Responsive portfolio homepage and project case-study routes
- Light/dark theme toggle with saved preference
- Structured project, skill, and certification data
- Accessible navigation and reduced-motion support
- SEO and social-sharing metadata
- Optional Supabase-backed contact form with direct-email fallback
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

The portfolio contact form uses the Stonez Digital Supabase project. The browser submits only to the same-origin `/api/contact` Cloudflare Worker proxy; it does not call Supabase directly. The Worker applies trusted Cloudflare client-IP rate limiting and signs the exact request body before forwarding to the `portfolio-contact-notification` Edge Function. Database migrations revoke public direct INSERT privileges and restrict message persistence, rate-limit storage, and replay nonce storage to the server role.

## Environment variables

Set these in your local `.env.local` file and in the deployment provider's environment settings when enabling the contact form:

- `VITE_SUPABASE_URL`: Optional override for the Supabase project URL (defaults to the configured Stonez Digital project).
- `VITE_SUPABASE_ANON_KEY`: Optional override for the public publishable/anon key.
- `VITE_TURNSTILE_SITE_KEY`: Public Cloudflare Turnstile site key. The secure contact form remains unavailable until this is configured.

The repository-level `supabase/config.toml` explicitly sets `verify_jwt = false` for `portfolio-contact-notification` only. This is intentional: the Cloudflare Worker authenticates with the request-body HMAC, and the Edge Function verifies that HMAC before processing a submission. The function must therefore receive requests without a Supabase user JWT; do not disable JWT verification globally or for other functions. Deploy the function with the repository config (for example, `supabase functions deploy portfolio-contact-notification --project-ref <DISPOSABLE_PROJECT_REF>`), and verify the deployed gateway before rollout. A disposable-project acceptance probe is provided at `tests/supabase/contact-gateway-auth.integration.sh`; it checks that an unsigned direct request reaches the function and is rejected by HMAC, while a Worker-signed request reaches Turnstile verification. Run it only against a disposable Supabase project and a Worker preview configured to use that project. Do not point it at production.\n\nNever use a Supabase service-role key in this frontend project. Configure these secrets separately in Cloudflare and Supabase; never commit their values. The Cloudflare Worker requires `CONTACT_PROXY_HMAC_SECRET` (32+ random characters), `SUPABASE_FUNCTION_URL`, and `SUPABASE_PUBLISHABLE_KEY`, plus the configured `CONTACT_RATE_LIMITER` binding. The Supabase Edge Function requires the same `CONTACT_PROXY_HMAC_SECRET`, `TURNSTILE_SECRET_KEY`, `PORTFOLIO_CONTACT_RATE_LIMIT_SALT` (at least 32 random characters), and the existing `SUPABASE_SERVICE_ROLE_KEY` and `RESEND_API_KEY`. Set `TURNSTILE_ALLOWED_HOSTNAMES` to the exact comma-separated hostnames enabled on the Turnstile widget; the documented defaults are `onoja.is-a.dev,onoja-dev-portfolio.pages.dev,localhost`. The Edge Function verifies the Worker HMAC over the exact body bytes, rejects stale or replayed nonces, verifies Turnstile server-side, and applies independent trusted-IP (5/minute), email (3/15 minutes), and global (100/15 minutes) database limits. The migrations in `supabase/migrations` remove direct public INSERT privileges, create server-role-only atomic rate limits and replay-nonce storage, and schedule bounded cleanup. The GitHub quality workflow tests the migration and concurrency behavior against a disposable PostgreSQL 17 service; this does not apply the migration to the live Supabase project.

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
