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


/**
 * Apply cheap gateway-authenticated abuse controls before spending a Turnstile
 * Siteverify request. The caller supplies the database RPC and challenge
 * verifier so this ordering can be regression-tested without network access.
 */
export type PortfolioRateLimitCheck = (
  key: string,
  windowSeconds: number,
  maximum: number,
) => Promise<{ data: unknown; error: unknown }>;

export type PortfolioPreVerificationResult =
  | { ok: true }
  | { ok: false; reason: "rate-limited" | "unavailable" | "challenge-failed" };

export async function runPortfolioPreVerificationChecks(
  checkRateLimit: PortfolioRateLimitCheck,
  salt: string,
  clientIp: string,
  verifyChallenge: () => Promise<boolean>,
): Promise<PortfolioPreVerificationResult> {
  let ipKey: string;
  let globalKey: string;
  try {
    ipKey = await portfolioRateLimitKey(salt, "ip:" + clientIp);
    globalKey = await portfolioRateLimitKey(salt, "global");
  } catch {
    return { ok: false, reason: "unavailable" };
  }

  // Keep the pre-Siteverify aggregate guard to a one-second burst window.
  // Invalid challenges can consume this short window, but cannot lock out
  // legitimate submissions for the full 15-minute successful-submit window.
  const limits = [
    { key: ipKey, window: 60, maximum: 5 },
    { key: globalKey, window: 1, maximum: 20 },
  ];
  for (const limit of limits) {
    try {
      const result = await checkRateLimit(limit.key, limit.window, limit.maximum);
      if (result.error) return { ok: false, reason: "unavailable" };
      if (result.data !== true) return { ok: false, reason: "rate-limited" };
    } catch {
      return { ok: false, reason: "unavailable" };
    }
  }

  try {
    return await verifyChallenge()
      ? { ok: true }
      : { ok: false, reason: "challenge-failed" };
  } catch {
    return { ok: false, reason: "challenge-failed" };
  }
}

export type PortfolioProxyVerification =
  | { ok: true; clientIp: string; nonceHash: string }
  | { ok: false };

export function isTurnstileHostnameAllowed(hostname: string, configured?: string): boolean {
  const allowed = (configured ?? "onoja.is-a.dev,onoja-dev-portfolio.pages.dev,localhost")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(hostname.trim().toLowerCase());
}

/**
 * Verify the Cloudflare Worker signature over the exact request bytes.
 * Client identity is accepted only after this HMAC succeeds; forwarded headers
 * supplied by a browser are never treated as trusted identity.
 */
export async function verifyPortfolioProxyRequest(
  request: Request,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<PortfolioProxyVerification> {
  const timestamp = request.headers.get("x-portfolio-worker-timestamp") ?? "";
  const signature = request.headers.get("x-portfolio-worker-signature") ?? "";
  const nonce = request.headers.get("x-portfolio-worker-nonce") ?? "";
  const clientIp = request.headers.get("x-portfolio-client-ip") ?? "";

  if (
    !secret || secret.length < 32 ||
    !/^\d{10}$/.test(timestamp) ||
    Math.abs(nowSeconds - Number(timestamp)) > 300 ||
    !/^[0-9a-f]{64}$/i.test(signature) ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(nonce) ||
    !/^[0-9a-fA-F:.]{2,45}$/.test(clientIp)
  ) return { ok: false };

  try {
    const body = await request.arrayBuffer();
    if (body.byteLength > 8192) return { ok: false };
    const bodyHash = await crypto.subtle.digest("SHA-256", body);
    const bodyHashHex = Array.from(new Uint8Array(bodyHash), (byte) =>
      byte.toString(16).padStart(2, "0")
    ).join("");
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const signatureBytes = new Uint8Array(
      signature.match(/.{2}/g)!.map((byte) => Number.parseInt(byte, 16)),
    );
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      signatureBytes,
      new TextEncoder().encode(`${timestamp}.${clientIp}.${nonce}.${bodyHashHex}`),
    );
    if (!valid) return { ok: false };

    const nonceDigest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(nonce.toLowerCase()),
    );
    const nonceHash = Array.from(new Uint8Array(nonceDigest), (byte) =>
      byte.toString(16).padStart(2, "0")
    ).join("");
    return { ok: true, clientIp: clientIp.toLowerCase(), nonceHash };
  } catch {
    return { ok: false };
  }
}
