import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4';
import {
  isTurnstileHostnameAllowed,
  portfolioRateLimitKey,
  readBoundedJsonObject,
  runPortfolioPreVerificationChecks,
  verifyPortfolioProxyRequest,
  verifyPortfolioTurnstile,
} from '../_shared/contact-security.ts';

const allowedOrigins = new Set([
  'https://onoja-dev-portfolio.pages.dev',
  'https://onoja.is-a.dev',
  'http://localhost:5173',
]);
const recipient = 'onojamondayojonugba@gmail.com';
const sender = 'Onoja.dev Portfolio <portfolio@careercarecenter.com.ng>';
const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};
const TURNSTILE_ACTION = 'portfolio_contact';

function isAllowedOrigin(origin: string | null): origin is string {
  if (!origin) return false;
  if (allowedOrigins.has(origin)) return true;
  const testOrigin = Deno.env.get('CONTACT_TEST_ORIGIN');
  if (!testOrigin || origin !== testOrigin) return false;
  try {
    const parsed = new URL(origin);
    return parsed.protocol === 'https:' &&
      parsed.hostname.endsWith('.workers.dev') &&
      parsed.origin === origin;
  } catch {
    return false;
  }
}
function cors(origin: string | null) {
  return isAllowedOrigin(origin)
    ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' }
    : {};
}
function respond(status: number, body: Record<string, unknown>, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, ...cors(origin) },
  });
}
function normalize(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const result = value.trim().replace(/\r\n?/g, '\n');
  return result.length > 0 && result.length <= max ? result : null;
}
function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[ch] ?? ch);
}
function validEmail(value: string) {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get('origin');

  if (request.method === 'OPTIONS') {
    if (!isAllowedOrigin(origin)) {
      return new Response(null, { status: 403 });
    }
    return new Response(null, {
      status: 204,
      headers: {
        ...cors(origin),
        'Access-Control-Allow-Headers': 'apikey, authorization, content-type, x-client-info',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Max-Age': '86400',
      },
    });
  }

  if (request.method !== 'POST') {
    return respond(405, { error: 'Method not allowed' }, origin);
  }
  if (!origin || !allowedOrigins.has(origin)) {
    return respond(403, { error: 'Origin not allowed' }, origin);
  }
  if (request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    return respond(415, { error: 'Content-Type must be application/json' }, origin);
  }

  const signedRequest = request.clone();
  const parsedBody = await readBoundedJsonObject(request, 8192);
  if (!parsedBody.ok) {
    return respond(parsedBody.status, { error: parsedBody.error }, origin);
  }
  const input = parsedBody.value;

  // Honeypot submissions receive the ordinary success response without persistence.
  if (typeof input.website === 'string' && input.website.trim()) {
    return respond(200, { success: true, notificationSent: true }, origin);
  }

  const name = normalize(input.name, 100);
  const email = normalize(input.email, 254)?.toLowerCase() ?? null;
  const subject = normalize(input.subject, 150);
  const message = normalize(input.message, 5000);
  const turnstileToken = normalize(input.turnstileToken, 2048);

  if (
    !name || name.length < 2 ||
    !email || !validEmail(email) ||
    !subject || subject.length < 3 ||
    !message || message.length < 10 ||
    !turnstileToken
  ) {
    return respond(400, {
      error: 'Please check the name, email, subject, message, and verification fields.',
    }, origin);
  }

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const resendKey = Deno.env.get('RESEND_API_KEY');
  const turnstileSecret = Deno.env.get('TURNSTILE_SECRET_KEY');
  const rateLimitSalt = Deno.env.get('PORTFOLIO_CONTACT_RATE_LIMIT_SALT');
  const proxySecret = Deno.env.get('CONTACT_PROXY_HMAC_SECRET');
  const configuredTurnstileHostnames = Deno.env.get('TURNSTILE_ALLOWED_HOSTNAMES');

  if (!url || !serviceKey || !resendKey || !turnstileSecret || !proxySecret ||
      proxySecret.length < 32 || !rateLimitSalt || rateLimitSalt.length < 32) {
    console.error('Contact notification is missing required server configuration');
    return respond(503, { error: 'Contact service is not fully configured yet.' }, origin);
  }

  const proxyVerification = await verifyPortfolioProxyRequest(signedRequest, proxySecret);
  if (!proxyVerification.ok) {
    return respond(403, { error: 'Trusted contact gateway verification failed.' }, origin);
  }

  let requestHostname = '';
  try {
    requestHostname = new URL(origin).hostname.toLowerCase();
  } catch {
    return respond(403, { error: 'Origin not allowed' }, origin);
  }
  if (!isTurnstileHostnameAllowed(requestHostname, configuredTurnstileHostnames)) {
    return respond(403, { error: 'Contact verification is not configured for this hostname.' }, origin);
  }

  const db = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Persist the signed nonce before the external challenge call so a replay
  // cannot repeatedly consume Siteverify capacity.
  const { error: nonceError } = await db
    .from('portfolio_contact_request_nonces')
    .insert({
      nonce_hash: proxyVerification.nonceHash,
      expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });
  if (nonceError) {
    if (nonceError.code === '23505') {
      return respond(409, { error: 'This contact request has already been used.' }, origin);
    }
    console.error('Contact replay protection could not persist nonce', { code: nonceError.code });
    return respond(503, { error: 'Contact service is temporarily unavailable.' }, origin);
  }

  const preVerification = await runPortfolioPreVerificationChecks(
    (key, windowSeconds, maximum) => db.rpc('check_portfolio_contact_rate_limit', {
      p_key_hash: key,
      p_window_seconds: windowSeconds,
      p_max_requests: maximum,
    }),
    rateLimitSalt,
    proxyVerification.clientIp,
    () => verifyPortfolioTurnstile(
      turnstileToken,
      turnstileSecret,
      requestHostname,
      TURNSTILE_ACTION,
    ),
  );
  if (!preVerification.ok) {
    if (preVerification.reason === 'rate-limited') {
      return respond(429, { error: 'Too many messages. Please try again later.' }, origin);
    }
    if (preVerification.reason === 'challenge-failed') {
      return respond(403, { error: 'Bot verification failed. Please complete the challenge again.' }, origin);
    }
    console.error('Contact pre-verification abuse control failed');
    return respond(503, { error: 'Contact service is temporarily unavailable.' }, origin);
  }

  // Email-specific throttling remains after successful Turnstile verification.
  let emailRateLimitKey: string;
  let globalRateLimitKey: string;
  try {
    emailRateLimitKey = await portfolioRateLimitKey(rateLimitSalt, email);
    globalRateLimitKey = await portfolioRateLimitKey(rateLimitSalt, 'global');
  } catch {
    console.error('Contact post-verification rate-limit keys could not be created');
    return respond(503, { error: 'Contact service is temporarily unavailable.' }, origin);
  }
  const postVerificationLimits = [
    { key: emailRateLimitKey, window: 900, maximum: 3, label: 'email' },
    { key: globalRateLimitKey, window: 900, maximum: 100, label: 'global' },
  ];
  for (const limit of postVerificationLimits) {
    const { data: allowed, error: rateLimitError } = await db.rpc(
      'check_portfolio_contact_rate_limit',
      {
        p_key_hash: limit.key,
        p_window_seconds: limit.window,
        p_max_requests: limit.maximum,
      },
    );
    if (rateLimitError) {
      console.error('Contact post-verification rate-limit check failed', {
        code: rateLimitError.code,
        dimension: limit.label,
      });
      return respond(503, { error: 'Contact service is temporarily unavailable.' }, origin);
    }
    if (allowed !== true) {
      return respond(429, { error: 'Too many messages. Please try again later.' }, origin);
    }
  }

  const { error: insertError } = await db
    .from('contact_messages')
    .insert({ name, email, subject, message });
  if (insertError) {
    console.error('Contact message insert failed', { code: insertError.code });
    return respond(503, { error: 'Your message could not be saved. Please try again.' }, origin);
  }

  const textBody = [
    'New message from your Onoja.dev portfolio',
    '',
    'Name: ' + name,
    'Email: ' + email,
    'Subject: ' + subject,
    '',
    message,
  ].join('\n');
  const html = '<h2>New message from your Onoja.dev portfolio</h2>' +
    '<p><strong>Name:</strong> ' + escapeHtml(name) + '</p>' +
    '<p><strong>Email:</strong> ' + escapeHtml(email) + '</p>' +
    '<p><strong>Subject:</strong> ' + escapeHtml(subject) + '</p>' +
    '<hr><p>' + escapeHtml(message).replace(/\n/g, '<br>') + '</p>';

  try {
    const mail = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + resendKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: sender,
        to: [recipient],
        reply_to: email,
        subject: 'Portfolio message: ' + subject,
        text: textBody,
        html,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!mail.ok) {
      console.error('Resend email failed', { status: mail.status });
      return respond(200, { success: true, notificationSent: false }, origin);
    }
  } catch {
    console.error('Resend request failed');
    return respond(200, { success: true, notificationSent: false }, origin);
  }

  return respond(200, { success: true, notificationSent: true }, origin);
});
