export type BoundedBodyResult =
  | { ok: true; value: Uint8Array }
  | { ok: false; status: 400 | 413; error: string };

export async function readBoundedBody(
  request: Request,
  maxBytes: number,
): Promise<BoundedBodyResult> {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new RangeError('maxBytes must be a positive safe integer');
  }
  const declaredLength = request.headers.get('content-length');
  if (declaredLength !== null) {
    if (!/^\d+$/.test(declaredLength)) return { ok: false, status: 400, error: 'Invalid Content-Length' };
    if (Number(declaredLength) > maxBytes) return { ok: false, status: 413, error: 'Request body too large' };
  }
  if (!request.body) return { ok: false, status: 400, error: 'Invalid JSON body' };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel('Request body too large').catch(() => undefined);
        return { ok: false, status: 413, error: 'Request body too large' };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400, error: 'Unable to read request body' };
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, value: bytes };
}

export function parseBoundedJsonObject(bytes: Uint8Array): BoundedJsonResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    return { ok: false, status: 400, error: 'Invalid JSON body' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, status: 400, error: 'Invalid request body' };
  }
  return { ok: true, value: parsed as Record<string, unknown> };
}

/** Verify the Cloudflare Worker HMAC over the timestamp, signed client IP, and exact raw body. */
export async function verifyPortfolioWorkerSignature(
  timestamp: string | null,
  signature: string | null,
  body: Uint8Array,
  clientIp: string | null,
  nonce: string | null,
  secret: string,
  nowMs = Date.now(),
): Promise<boolean> {
  if (!timestamp || !/^\d{10}$/.test(timestamp) || !signature || !/^[0-9a-f]{64}$/.test(signature) || !secret || !clientIp || !/^[0-9a-fA-F:.]{2,45}$/.test(clientIp) || !nonce || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(nonce)) {
    return false;
  }
  const timestampMs = Number(timestamp) * 1000;
  if (!Number.isSafeInteger(timestampMs) || Math.abs(nowMs - timestampMs) > 60_000) return false;
  const digest = await crypto.subtle.digest('SHA-256', body);
  const bodyHash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  const canonical = new TextEncoder().encode(timestamp + '.' + clientIp + '.' + nonce + '.' + bodyHash);
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'],
  );
  const signatureBytes = new Uint8Array(signature.match(/.{2}/g)!.map(byte => Number.parseInt(byte, 16)));
  return crypto.subtle.verify('HMAC', key, signatureBytes, canonical);
}

export type BoundedJsonResult =
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; status: 400 | 413; error: string };

/**
 * Read and parse a JSON object while enforcing a byte limit on the actual stream.
 * Content-Length is only an early-rejection hint; it is never trusted as the limit.
 */
export async function readBoundedJsonObject(
  request: Request,
  maxBytes: number,
): Promise<BoundedJsonResult> {
  const body = await readBoundedBody(request, maxBytes);
  return body.ok ? parseBoundedJsonObject(body.value) : body;
}

type TurnstileResponse = {
  success?: boolean;
  hostname?: string;
  action?: string;
};

/** Validate a Turnstile token with Cloudflare. Fail closed on every error. */
export async function verifyPortfolioTurnstile(
  token: string,
  secret: string,
  expectedHostname: string,
  expectedAction: string,
  fetcher: typeof fetch = fetch,
): Promise<boolean> {
  if (
    !token ||
    token.length > 2048 ||
    !secret ||
    !expectedHostname ||
    !expectedAction
  ) return false;

  try {
    const response = await fetcher(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ secret, response: token }),
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!response.ok) return false;
    const result = await response.json() as TurnstileResponse;
    return result.success === true &&
      result.hostname === expectedHostname &&
      result.action === expectedAction;
  } catch {
    return false;
  }
}

/** Hash a namespaced identifier so rate-limit storage does not retain an email. */
export async function portfolioRateLimitKey(
  salt: string,
  normalizedEmail: string,
): Promise<string> {
  if (!salt || salt.length < 32) throw new Error('Rate-limit salt is not configured');
  const email = normalizedEmail.trim().toLowerCase();
  if (!email) throw new Error('Email is required for rate limiting');
  const input = new TextEncoder().encode(
    salt + ':onoja_portfolio_contact:v1:email:' + email,
  );
  const digest = await crypto.subtle.digest('SHA-256', input);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('');
}


/** Hash a fixed global bucket to cap aggregate submissions without trusting client IP headers. */
export async function portfolioGlobalRateLimitKey(salt: string): Promise<string> {
  if (!salt || salt.length < 32) throw new Error('Rate-limit salt is not configured');
  const input = new TextEncoder().encode(
    salt + ':onoja_portfolio_contact:v1:global:all',
  );
  const digest = await crypto.subtle.digest('SHA-256', input);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('');
}

/** Hash the Cloudflare-asserted client IP; never persist the raw address. */
export async function portfolioClientRateLimitKey(
  salt: string,
  clientIp: string,
): Promise<string> {
  if (!salt || salt.length < 32) throw new Error('Rate-limit salt is not configured');
  if (!clientIp || !/^[0-9a-fA-F:.]{2,45}$/.test(clientIp)) throw new Error('Client IP is invalid');
  const input = new TextEncoder().encode(
    salt + ':onoja_portfolio_contact:v1:client_ip:' + clientIp.toLowerCase(),
  );
  const digest = await crypto.subtle.digest('SHA-256', input);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}


/** Distinct pre-verification buckets protect the Siteverify endpoint from floods. */
export async function portfolioVerificationGlobalRateLimitKey(salt: string): Promise<string> {
  if (!salt || salt.length < 32) throw new Error('Rate-limit salt is not configured');
  const input = new TextEncoder().encode(salt + ':onoja_portfolio_contact:v1:turnstile_global:all');
  const digest = await crypto.subtle.digest('SHA-256', input);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function portfolioVerificationClientRateLimitKey(salt: string, clientIp: string): Promise<string> {
  if (!salt || salt.length < 32) throw new Error('Rate-limit salt is not configured');
  if (!clientIp || !/^[0-9a-fA-F:.]{2,45}$/.test(clientIp)) throw new Error('Client IP is invalid');
  const input = new TextEncoder().encode(salt + ':onoja_portfolio_contact:v1:turnstile_client_ip:' + clientIp.toLowerCase());
  const digest = await crypto.subtle.digest('SHA-256', input);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

/** Hash a signed UUID nonce before persisting it for atomic replay detection. */
export async function portfolioReplayNonceKey(salt: string, nonce: string): Promise<string> {
  if (!salt || salt.length < 32) throw new Error('Replay-protection salt is not configured');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(nonce)) {
    throw new Error('Request nonce is invalid');
  }
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(
    salt + ':onoja_portfolio_contact:v1:nonce:' + nonce.toLowerCase(),
  ));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

/** Do not consume submission quotas unless Turnstile succeeds. */
export async function runAfterSuccessfulTurnstile<T>(
  verifyChallenge: () => Promise<boolean>,
  consumeSubmissionLimits: () => Promise<T>,
): Promise<{ verified: false } | { verified: true; result: T }> {
  if (!await verifyChallenge()) return { verified: false };
  return { verified: true, result: await consumeSubmissionLimits() };
}
