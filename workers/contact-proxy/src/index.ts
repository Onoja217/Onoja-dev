export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  CONTACT_RATE_LIMITER: { limit(input: { key: string }): Promise<{ success: boolean }> };
  CONTACT_PROXY_HMAC_SECRET: string;
  SUPABASE_FUNCTION_URL: string;
  SUPABASE_PUBLISHABLE_KEY: string;
  CONTACT_LOCAL_DEV?: string;
  // Configure only on the disposable security-test Worker.
  CONTACT_TEST_HOSTNAME?: string;
  CONTACT_TEST_REPLAY_ENABLED?: string;
}

const ALLOWED_HOSTNAMES = new Set([
  "onoja.is-a.dev",
  "onoja-dev-portfolio.pages.dev",
]);
const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "::1"]);
const MAX_BODY_BYTES = 8192;

async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function signBody(
  timestamp: string,
  clientIp: string,
  nonce: string,
  body: ArrayBuffer,
  secret: string,
): Promise<string> {
  const bodyHash = await sha256Hex(body);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${timestamp}.${clientIp}.${nonce}.${bodyHash}`),
  );
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function readBodyBounded(request: Request): Promise<ArrayBuffer | null> {
  const declaredLength = request.headers.get("content-length");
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
        await reader.cancel("Request body too large").catch(() => undefined);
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
  return body.buffer;
}

function json(status: number, message: string): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const incomingUrl = new URL(request.url);
    if (incomingUrl.pathname === "/__test/replay") {
      const origin = request.headers.get("origin");
      const enabled = env.CONTACT_TEST_REPLAY_ENABLED === "true" && Boolean(env.CONTACT_TEST_HOSTNAME) && incomingUrl.protocol === "https:" && incomingUrl.hostname === env.CONTACT_TEST_HOSTNAME && origin === incomingUrl.origin;
      if (!enabled) return json(404, "Not found");
      if (request.method !== "POST") return json(405, "Method not allowed");
      if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return json(415, "Content-Type must be application/json");
      const secret = env.CONTACT_PROXY_HMAC_SECRET, baseUrl = env.SUPABASE_FUNCTION_URL, publishableKey = env.SUPABASE_PUBLISHABLE_KEY;
      if (!secret || secret.length < 32 || !baseUrl || !publishableKey) return json(503, "Contact gateway is not configured");
      let target: URL; try { target = new URL(baseUrl); } catch { return json(503, "Contact gateway is not configured"); }
      if (target.protocol !== "https:" || target.hostname !== "lftcsnanwsiwbzbwfouy.supabase.co" || target.port !== "" || target.username !== "" || target.password !== "") return json(503, "Contact gateway is not configured");
      const clientIp = request.headers.get("cf-connecting-ip");
      if (!clientIp || !/^[0-9a-fA-F:.]{2,45}$/.test(clientIp)) return json(503, "Trusted client identity is unavailable");
      try { const limit = await env.CONTACT_RATE_LIMITER.limit({ key: "portfolio-contact-replay-probe:" + clientIp.toLowerCase() }); if (!limit.success) return json(429, "Replay probe rate limit exceeded"); } catch { return json(503, "Contact abuse protection is temporarily unavailable"); }
      const body = await readBodyBounded(request); if (!body) return json(413, "Request body too large or unreadable");
      const timestamp = Math.floor(Date.now() / 1000).toString(), nonce = crypto.randomUUID(), signature = await signBody(timestamp, clientIp, nonce, body, secret);
      target.pathname = "/functions/v1/portfolio-contact-notification"; target.search = "";
      const send = async (): Promise<{ status: number; body: string }> => {
        try { const response = await fetch(target, { method: "POST", headers: { "Content-Type": "application/json", "Origin": origin!, "apikey": publishableKey, "x-portfolio-worker-timestamp": timestamp, "x-portfolio-worker-signature": signature, "x-portfolio-worker-nonce": nonce, "x-portfolio-client-ip": clientIp }, body, redirect: "manual", signal: AbortSignal.timeout(10000) }); return { status: response.status, body: await response.text() }; }
        catch { return { status: 0, body: "Upstream request failed" }; }
      };
      const first = await send(), second = await send();
      return new Response(JSON.stringify({ probe: "disposable-replay-protection", sameSignedRequest: true, first, second }), { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
    }
    if (incomingUrl.pathname !== "/api/contact") return env.ASSETS.fetch(request);
    if (request.method !== "POST") return json(405, "Method not allowed");

    const origin = request.headers.get("origin");
    const localDevRequest =
      env.CONTACT_LOCAL_DEV === "true" &&
      incomingUrl.protocol === "http:" &&
      LOCAL_HOSTNAMES.has(incomingUrl.hostname) &&
      origin === "http://localhost:5173";
    const productionRequest =
      incomingUrl.protocol === "https:" &&
      ALLOWED_HOSTNAMES.has(incomingUrl.hostname) &&
      origin === incomingUrl.origin;
    const isolatedTestRequest =
      env.CONTACT_TEST_HOSTNAME === incomingUrl.hostname &&
      incomingUrl.protocol === "https:" &&
      incomingUrl.hostname.endsWith(".workers.dev") &&
      origin === incomingUrl.origin;
    if (!localDevRequest && !productionRequest && !isolatedTestRequest) return json(403, "Origin not allowed");
    if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
      return json(415, "Content-Type must be application/json");
    }

    const secret = env.CONTACT_PROXY_HMAC_SECRET;
    const baseUrl = env.SUPABASE_FUNCTION_URL;
    const publishableKey = env.SUPABASE_PUBLISHABLE_KEY;
    if (!secret || secret.length < 32 || !baseUrl || !publishableKey) {
      return json(503, "Contact gateway is not configured");
    }

    let target: URL;
    try {
      target = new URL(baseUrl);
    } catch {
      return json(503, "Contact gateway is not configured");
    }
    if (target.protocol !== "https:" || !target.hostname.endsWith(".supabase.co")) {
      return json(503, "Contact gateway is not configured");
    }

    const clientIp = request.headers.get("cf-connecting-ip") ?? (localDevRequest ? "127.0.0.1" : null);
    if (!clientIp || !/^[0-9a-fA-F:.]{2,45}$/.test(clientIp)) {
      return json(503, "Trusted client identity is unavailable");
    }

    let edgeLimit: { success: boolean };
    try {
      edgeLimit = await env.CONTACT_RATE_LIMITER.limit({
        key: "portfolio-contact:" + clientIp.toLowerCase(),
      });
    } catch {
      return json(503, "Contact abuse protection is temporarily unavailable");
    }
    if (!edgeLimit.success) return json(429, "Too many contact requests. Please try again shortly");

    const body = await readBodyBounded(request);
    if (!body) return json(413, "Request body too large or unreadable");

    const timestamp = Math.floor(Date.now() / 1000).toString();
    const nonce = crypto.randomUUID();
    const signature = await signBody(timestamp, clientIp, nonce, body, secret);
    target.pathname = "/functions/v1/portfolio-contact-notification";
    target.search = "";

    let upstream: Response;
    try {
      upstream = await fetch(target, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Origin": origin!,
          "apikey": publishableKey,
          "x-portfolio-worker-timestamp": timestamp,
          "x-portfolio-worker-signature": signature,
          "x-portfolio-worker-nonce": nonce,
          "x-portfolio-client-ip": clientIp,
        },
        body,
        redirect: "manual",
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      return json(502, "Contact service is temporarily unavailable");
    }

    const responseHeaders = new Headers({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    const contentType = upstream.headers.get("content-type");
    if (contentType) responseHeaders.set("Content-Type", contentType);
    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
  },
};
