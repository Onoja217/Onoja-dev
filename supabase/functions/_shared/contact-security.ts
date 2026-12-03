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
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new RangeError('maxBytes must be a positive safe integer');
  }

  const declaredLength = request.headers.get('content-length');
  if (declaredLength !== null) {
    if (!/^\d+$/.test(declaredLength)) {
      return { ok: false, status: 400, error: 'Invalid Content-Length' };
    }
    if (Number(declaredLength) > maxBytes) {
      return { ok: false, status: 413, error: 'Request body too large' };
    }
  }

  if (!request.body) {
    return { ok: false, status: 400, error: 'Invalid JSON body' };
  }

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
