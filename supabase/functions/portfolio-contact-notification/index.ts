import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4';
import {
  portfolioClientRateLimitKey,
  portfolioGlobalRateLimitKey,
  portfolioVerificationClientRateLimitKey,
  portfolioVerificationGlobalRateLimitKey,
  portfolioReplayNonceKey,
  runAfterSuccessfulTurnstile,
  portfolioRateLimitKey,
  parseBoundedJsonObject,
  readBoundedBody,
  verifyPortfolioTurnstile,
  verifyPortfolioWorkerSignature,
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

function cors(origin: string | null) {
  return origin && allowedOrigins.has(origin)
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
    if (!origin || !allowedOrigins.has(origin)) {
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
  if (request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    return respond(415, { error: 'Content-Type must be application/json' }, origin);
  }

  const proxySecret = Deno.env.get('PORTFOLIO_CONTACT_WORKER_HMAC_SECRET');
  if (!proxySecret || proxySecret.length < 32) {
    console.error('Contact Worker authentication is not configured');
    return respond(503, { error: 'Contact service is not fully configured yet.' }, origin);
  }

  const rawBody = await readBoundedBody(request, 8192);
  if (!rawBody.ok) {
    return respond(rawBody.status, { error: rawBody.error }, origin);
  }
  const trustedClientIp = request.headers.get('x-portfolio-client-ip');
  const requestNonce = request.headers.get('x-portfolio-worker-nonce');
  const signatureValid = await verifyPortfolioWorkerSignature(
    request.headers.get('x-portfolio-worker-timestamp'),
    request.headers.get('x-portfolio-worker-signature'),
    rawBody.value,
    trustedClientIp,
    requestNonce,
    proxySecret,
  );
  if (!signatureValid) {
    return respond(401, { error: 'Request must come through the trusted contact gateway.' }, origin);
  }

  if (!origin || !allowedOrigins.has(origin)) {
    return respond(403, { error: 'Origin not allowed' }, origin);
  }
  const parsedBody = parseBoundedJsonObject(rawBody.value);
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
  const allowedTurnstileHostnames = new Set(
    (Deno.env.get('TURNSTILE_ALLOWED_HOSTNAMES') ?? 'onoja.is-a.dev')
      .split(',')
      .map((hostname) => hostname.trim().toLowerCase())
      .filter(Boolean),
  );

  if (!url || !serviceKey || !resendKey || !turnstileSecret ||
      !rateLimitSalt || rateLimitSalt.length < 32) {
    console.error('Contact notification is missing required server configuration');
    return respond(503, { error: 'Contact service is not fully configured yet.' }, origin);
  }

  let requestHostname: string;
  try {
    requestHostname = new URL(origin).hostname.toLowerCase();
  } catch {
    return respond(403, { error: 'Origin not allowed' }, origin);
  }
  if (!allowedTurnstileHostnames.has(requestHostname)) {
    return respond(403, { error: 'Contact verification is not configured for this hostname.' }, origin);
  }

  const db = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Dedicated pre-verification buckets bound Siteverify traffic. They are separate
  // from the legitimate-submission quotas consumed only after successful verification.
  let verificationGlobalRateLimitKey: string;
  try {
    verificationGlobalRateLimitKey = await portfolioVerificationGlobalRateLimitKey(rateLimitSalt);
  } catch {
    console.error('Contact global rate-limit key could not be created');
    return respond(503, { error: 'Contact service is temporarily unavailable.' }, origin);
  }
  const { data: globallyAllowed, error: globalRateLimitError } = await db.rpc(
    'check_portfolio_contact_rate_limit',
    {
      p_key_hash: verificationGlobalRateLimitKey,
      p_window_seconds: 900,
      p_max_requests: 60,
    },
  );
  if (globalRateLimitError) {
    console.error('Contact global rate-limit check failed', { code: globalRateLimitError.code });
    return respond(503, { error: 'Contact service is temporarily unavailable.' }, origin);
  }
  if (globallyAllowed !== true) {
    return respond(429, { error: 'The contact service is temporarily busy. Please try again later.' }, origin);
  }

  // The IP claim is accepted only because it is included in the Worker HMAC.
  // Hash it before persistence; never store the raw client address.
  let verificationClientRateLimitKey: string;
  try {
    if (!trustedClientIp) throw new Error('Missing signed client IP');
    verificationClientRateLimitKey = await portfolioVerificationClientRateLimitKey(rateLimitSalt, trustedClientIp);
  } catch {
    console.error('Contact client rate-limit key could not be created');
    return respond(503, { error: 'Contact service is temporarily unavailable.' }, origin);
  }
  const { data: clientAllowed, error: clientRateLimitError } = await db.rpc(
    'check_portfolio_contact_rate_limit',
    {
      p_key_hash: verificationClientRateLimitKey,
      p_window_seconds: 900,
      p_max_requests: 30,
    },
  );
  if (clientRateLimitError) {
    console.error('Contact client rate-limit check failed', { code: clientRateLimitError.code });
    return respond(503, { error: 'Contact service is temporarily unavailable.' }, origin);
  }
  if (clientAllowed !== true) {
    return respond(429, { error: 'Too many requests from this network. Please try again later.' }, origin);
  }

  const gated = await runAfterSuccessfulTurnstile(
    () => verifyPortfolioTurnstile(turnstileToken, turnstileSecret, requestHostname, TURNSTILE_ACTION),
    async (): Promise<Response | null> => {
        // Atomically consume the signed nonce after Turnstile succeeds. A duplicate
        // nonce is a replay and is rejected before database insertion or email delivery.
        let replayNonceHash: string;
        try {
          replayNonceHash = await portfolioReplayNonceKey(rateLimitSalt, requestNonce ?? '');
        } catch {
          console.error('Contact replay nonce could not be hashed');
          return respond(503, { error: 'Contact service is temporarily unavailable.' }, origin);
        }
        const { data: nonceAccepted, error: nonceError } = await db.rpc(
          'consume_portfolio_contact_request_nonce',
          { p_nonce_hash: replayNonceHash },
        );
        if (nonceError) {
          console.error('Contact replay protection failed', { code: nonceError.code });
          return respond(503, { error: 'Contact service is temporarily unavailable.' }, origin);
        }
        if (nonceAccepted !== true) {
          return respond(409, { error: 'This contact request has already been processed.' }, origin);
        }
      
        // These submission quotas are separate from pre-verification traffic controls.
        let globalRateLimitKey: string;
        try {
          globalRateLimitKey = await portfolioGlobalRateLimitKey(rateLimitSalt);
        } catch {
          console.error('Contact global submission rate-limit key could not be created');
          return respond(503, { error: 'Contact service is temporarily unavailable.' }, origin);
        }
        const { data: globallyAllowed, error: globalRateLimitError } = await db.rpc(
          'check_portfolio_contact_rate_limit',
          { p_key_hash: globalRateLimitKey, p_window_seconds: 900, p_max_requests: 60 },
        );
        if (globalRateLimitError) {
          console.error('Contact global submission rate-limit check failed', { code: globalRateLimitError.code });
          return respond(503, { error: 'Contact service is temporarily unavailable.' }, origin);
        }
        if (globallyAllowed !== true) {
          return respond(429, { error: 'The contact service is temporarily busy. Please try again later.' }, origin);
        }
      
        let clientRateLimitKey: string;
        try {
          if (!trustedClientIp) throw new Error('Missing signed client IP');
          clientRateLimitKey = await portfolioClientRateLimitKey(rateLimitSalt, trustedClientIp);
        } catch {
          console.error('Contact client submission rate-limit key could not be created');
          return respond(503, { error: 'Contact service is temporarily unavailable.' }, origin);
        }
        const { data: clientAllowed, error: clientRateLimitError } = await db.rpc(
          'check_portfolio_contact_rate_limit',
          { p_key_hash: clientRateLimitKey, p_window_seconds: 900, p_max_requests: 30 },
        );
        if (clientRateLimitError) {
          console.error('Contact client submission rate-limit check failed', { code: clientRateLimitError.code });
          return respond(503, { error: 'Contact service is temporarily unavailable.' }, origin);
        }
        if (clientAllowed !== true) {
          return respond(429, { error: 'Too many submissions from this network. Please try again later.' }, origin);
        }
      
        let rateLimitKey: string;
        try {
          rateLimitKey = await portfolioRateLimitKey(rateLimitSalt, email);
        } catch {
          console.error('Contact rate-limit key could not be created');
          return respond(503, { error: 'Contact service is temporarily unavailable.' }, origin);
        }
      
        const { data: allowed, error: rateLimitError } = await db.rpc('check_portfolio_contact_rate_limit', {
          p_key_hash: rateLimitKey,
          p_window_seconds: 900,
          p_max_requests: 3,
        });
        if (rateLimitError) {
          console.error('Contact rate-limit check failed', { code: rateLimitError.code });
          return respond(503, { error: 'Contact service is temporarily unavailable.' }, origin);
        }
        if (allowed !== true) {
          return respond(429, { error: 'Too many messages. Please try again later.' }, origin);
        }
      return null;
    },
  );
  if (!gated.verified) {
    return respond(403, { error: 'Bot verification failed. Please complete the challenge again.' }, origin);
  }
  if (gated.result) return gated.result;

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
