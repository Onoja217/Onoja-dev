interface AssetFetcher {
  fetch(request: Request): Promise<Response>;
}

interface RateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

interface Env {
  ASSETS: AssetFetcher;
  CONTACT_RATE_LIMITER: RateLimitBinding;
  SUPABASE_FUNCTION_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  CONTACT_PROXY_HMAC_SECRET?: string;
  CONTACT_LOCAL_DEV?: string;
  CONTACT_TEST_OBSERVABILITY_SECRET?: string;
}

const ALLOWED_HOSTNAMES = new Set([
  'onoja.is-a.dev',
  'onoja-dev-portfolio.pages.dev',
]);
const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1']);
const MAX_BODY_BYTES = 8192;

async function hex(bytes: ArrayBuffer): Promise<string> {
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function readBodyBounded(request: Request): Promise<Uint8Array | null> {
  const declaredLength = request.headers.get('content-length');
  if (declaredLength !== null) {
    if (!/^\d+$/.test(declaredLength) || Number(declaredLength) > MAX_BODY_BYTES) return null;
  }
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel('Request body too large').catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

async function signBody(timestamp: string, clientIp: string, nonce: string, body: ArrayBuffer, secret: string): Promise<string> {
  const bodyHash = await hex(await crypto.subtle.digest('SHA-256', body));
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(timestamp + '.' + clientIp + '.' + nonce + '.' + bodyHash),
  );
  return hex(signature);
}

function json(status: number, message: string): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const incomingUrl = new URL(request.url);
    if (incomingUrl.pathname !== '/api/contact') {
      return env.ASSETS.fetch(request);
    }
    if (request.method !== 'POST') return json(405, 'Method not allowed');

    const origin = request.headers.get('origin');
    // Local HTTP is permitted only when explicitly enabled in an untracked
    // .dev.vars file and only for loopback hostnames. Production remains HTTPS-only.
    // Vite proxies /api/contact to this loopback Worker while preserving
    // the browser's original Origin. Trust only the exact local Vite origin;
    // do not compare it with the Worker's own 127.0.0.1:8787 URL.
    const localDevRequest =
      env.CONTACT_LOCAL_DEV === 'true' &&
      incomingUrl.protocol === 'http:' &&
      LOCAL_HOSTNAMES.has(incomingUrl.hostname) &&
      origin === 'http://localhost:5173';
    const productionRequest =
      incomingUrl.protocol === 'https:' &&
      ALLOWED_HOSTNAMES.has(incomingUrl.hostname) &&
      origin === incomingUrl.origin;
    if (!localDevRequest && !productionRequest) {
      return json(403, 'Origin not allowed');
    }
    if (request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
      return json(415, 'Content-Type must be application/json');
    }

    const secret = env.CONTACT_PROXY_HMAC_SECRET;
    const baseUrl = env.SUPABASE_FUNCTION_URL;
    const publishableKey = env.SUPABASE_PUBLISHABLE_KEY;
    if (!secret || secret.length < 32 || !baseUrl || !publishableKey) {
      return json(503, 'Contact gateway is not configured');
    }

    let target: URL;
    try {
      target = new URL(baseUrl);
    } catch {
      return json(503, 'Contact gateway is not configured');
    }
    if (target.protocol !== 'https:' || !target.hostname.endsWith('.supabase.co')) {
      return json(503, 'Contact gateway is not configured');
    }

    // Cloudflare overwrites CF-Connecting-IP at its edge. Never use X-Forwarded-For.
    // A loopback identity is permitted only for the explicitly enabled local
    // development origin above; hosted requests must carry Cloudflare's header.
    const clientIp =
      request.headers.get('cf-connecting-ip') ?? (localDevRequest ? '127.0.0.1' : null);
    if (!clientIp || !/^[0-9a-fA-F:.]{2,45}$/.test(clientIp)) {
      return json(503, 'Trusted client identity is unavailable');
    }

    // Apply an edge-local per-client burst limit before reading or forwarding the
    // request. This is an approximate Cloudflare guard, not a strict global quota.
    let edgeLimit: { success: boolean };
    try {
      edgeLimit = await env.CONTACT_RATE_LIMITER.limit({
        key: 'portfolio-contact:' + clientIp.toLowerCase(),
      });
    } catch {
      return json(503, 'Contact abuse protection is temporarily unavailable');
    }
    if (!edgeLimit.success) {
      return json(429, 'Too many contact requests. Please try again shortly');
    }

    const body = await readBodyBounded(request);
    if (!body) return json(413, 'Request body too large or unreadable');
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const nonce = crypto.randomUUID();
    const bodyBuffer = new ArrayBuffer(body.byteLength);
    new Uint8Array(bodyBuffer).set(body);
    const signature = await signBody(timestamp, clientIp, nonce, bodyBuffer, secret);
    target.pathname = '/functions/v1/portfolio-contact-notification';
    target.search = '';

    const testObservabilityRequest =
      localDevRequest &&
      !!env.CONTACT_TEST_OBSERVABILITY_SECRET &&
      request.headers.get('x-contact-test-observability') === env.CONTACT_TEST_OBSERVABILITY_SECRET;

    let upstream: Response;
    try {
      upstream = await fetch(target, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Origin': origin,
          'apikey': publishableKey,
          'x-portfolio-worker-timestamp': timestamp,
          'x-portfolio-worker-signature': signature,
          'x-portfolio-worker-nonce': nonce,
          'x-portfolio-client-ip': clientIp,
          ...(testObservabilityRequest
            ? { 'x-contact-test-observability': env.CONTACT_TEST_OBSERVABILITY_SECRET! }
            : {}),
        },
        body: bodyBuffer,
        redirect: 'manual',
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      return json(502, 'Contact service is temporarily unavailable');
    }

    const responseHeaders = new Headers({
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    const contentType = upstream.headers.get('content-type');
    if (contentType) responseHeaders.set('Content-Type', contentType);
    // Expose diagnostic evidence only when the dedicated test-only secret was
    // presented by an explicitly enabled loopback development request.
    if (testObservabilityRequest) {
      // Safe, non-secret signal to distinguish Worker authorization from
      // missing/mismatched diagnostic configuration in the disposable function.
      responseHeaders.set('x-contact-test-observability-forwarded', 'true');
      for (const name of [
        'x-contact-test-correlation-matches',
        'x-contact-test-turnstile-attempts',
        'x-contact-test-persistence-attempts',
        'x-contact-test-email-attempts',
      ]) {
        const value = upstream.headers.get(name);
        if (value !== null) responseHeaders.set(name, value);
      }
    }
    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
  },
};
