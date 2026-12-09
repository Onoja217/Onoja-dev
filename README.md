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

The public portfolio uses the Stonez Digital Supabase project for its contact form by default. The public URL and publishable key are safe for browser use; environment variables can override them for local or alternate deployments. Contact submissions go through the same-origin `/api/contact` Cloudflare Worker proxy, which applies a trusted Cloudflare client-IP rate limit and signs the exact request body before forwarding to the `portfolio-contact-notification` Edge Function. The intended security boundary is server-only insertion into `contact_messages`; direct public table inserts are being removed in a separate, tested database migration.

## Environment variables

Set these in your local `.env.local` file and in the deployment provider's environment settings when enabling the contact form:

- `VITE_SUPABASE_URL`: Optional override for the Supabase project URL (defaults to the configured Stonez Digital project).
- `VITE_SUPABASE_ANON_KEY`: Optional override for the public publishable/anon key.
- `VITE_TURNSTILE_SITE_KEY`: Public Cloudflare Turnstile site key. The secure contact form remains unavailable until this is configured.

Never use a Supabase service-role key in this frontend project. Configure these secrets separately in Cloudflare and Supabase; never commit their values. The Cloudflare Worker requires `CONTACT_PROXY_HMAC_SECRET` (32+ random characters), `SUPABASE_FUNCTION_URL`, and `SUPABASE_PUBLISHABLE_KEY`, plus the configured `CONTACT_RATE_LIMITER` binding. The Supabase Edge Function requires the same `CONTACT_PROXY_HMAC_SECRET`, `TURNSTILE_SECRET_KEY`, `PORTFOLIO_CONTACT_RATE_LIMIT_SALT` (at least 32 random characters), and the existing `SUPABASE_SERVICE_ROLE_KEY` and `RESEND_API_KEY`. Set `TURNSTILE_ALLOWED_HOSTNAMES` to the exact comma-separated hostnames enabled on the Turnstile widget; the documented defaults are `onoja.is-a.dev,onoja-dev-portfolio.pages.dev,localhost`. The Edge Function verifies the Worker HMAC over the exact body bytes, rejects stale or replayed nonces, verifies Turnstile server-side, and applies independent trusted-IP (5/minute), email (3/15 minutes), and global (100/15 minutes) database limits. The migrations in `supabase/migrations` remove direct public INSERT privileges, create server-role-only atomic rate limits and replay-nonce storage, and schedule bounded cleanup. The GitHub quality workflow tests the migration and concurrency behavior against a disposable PostgreSQL 17 service; this does not apply the migration to the live Supabase project.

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
