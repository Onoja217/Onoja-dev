import assert from 'node:assert/strict';
import worker from '../src/worker.ts';

const endpoint = process.env.CONTACT_REPLAY_TEST_URL ?? '';
const publishableKey = process.env.CONTACT_REPLAY_TEST_PUBLISHABLE_KEY ?? '';
const secret = process.env.CONTACT_REPLAY_TEST_HMAC_SECRET ?? '';
const disposableProjectRef = 'lftcsnanwsiwbzbwfouy';

if (!endpoint || !publishableKey || !secret) {
  throw new Error('Set CONTACT_REPLAY_TEST_URL, CONTACT_REPLAY_TEST_PUBLISHABLE_KEY, and CONTACT_REPLAY_TEST_HMAC_SECRET.');
}
const target = new URL(endpoint);
assert.equal(target.protocol, 'https:', 'Replay integration must use HTTPS.');
assert.equal(target.hostname, disposableProjectRef + '.supabase.co', 'Replay integration is restricted to the disposable Supabase project.');
assert.equal(target.pathname, '/functions/v1/portfolio-contact-notification', 'Unexpected Edge Function endpoint.');
assert.ok(secret.length >= 32, 'HMAC secret must contain at least 32 characters.');

const origin = 'https://onoja.is-a.dev';
const clientIp = '203.0.113.77';
const honeypotBody = JSON.stringify({ website: 'contact-replay-integration-test' });
const originalFetch = globalThis.fetch;

async function captureWorkerRequest() {
  let capturedRequest;
  globalThis.fetch = async (input, init) => {
    assert.equal(capturedRequest, undefined, 'Worker should make exactly one upstream request.');
    capturedRequest = new Request(input, init);
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  try {
    const response = await worker.fetch(new Request(origin + '/api/contact', {
      method: 'POST',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        'CF-Connecting-IP': clientIp,
      },
      body: honeypotBody,
    }), {
      ASSETS: { fetch: async () => new Response('asset') },
      CONTACT_RATE_LIMITER: { limit: async () => ({ success: true }) },
      SUPABASE_FUNCTION_URL: target.origin,
      SUPABASE_PUBLISHABLE_KEY: publishableKey,
      CONTACT_PROXY_HMAC_SECRET: secret,
    });
    assert.equal(response.status, 200, 'Worker should successfully construct and forward the contact request.');
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.ok(capturedRequest, 'Worker did not produce an upstream request.');
  assert.equal(capturedRequest.url, target.href, 'Worker forwarded to an unexpected Edge Function URL.');
  assert.equal(capturedRequest.method, 'POST');
  assert.equal(capturedRequest.headers.get('origin'), origin);
  assert.equal(capturedRequest.headers.get('apikey'), publishableKey);
  assert.equal(capturedRequest.headers.get('x-portfolio-client-ip'), clientIp);
  assert.match(capturedRequest.headers.get('x-portfolio-worker-timestamp') ?? '', /^\d+$/);
  assert.match(capturedRequest.headers.get('x-portfolio-worker-signature') ?? '', /^[0-9a-f]{64}$/i);
  assert.match(capturedRequest.headers.get('x-portfolio-worker-nonce') ?? '', /^[0-9a-f-]{36}$/i);
  assert.equal(await capturedRequest.clone().text(), honeypotBody, 'Worker must forward the exact raw JSON body.');

  return capturedRequest;
}

async function sendCaptured(request) {
  return originalFetch(request.clone(), { redirect: 'manual' });
}

async function status(response) {
  return { status: response.status, body: await response.text() };
}

// The Worker creates the signature and exact upstream HTTP request. The test
// intercepts only the Worker transport, preserving its signed headers and body.
// It then sends that unchanged request to the disposable
// Edge Function. The honeypot avoids persistence, Turnstile and email.
const sequentialRequest = await captureWorkerRequest();
const first = await status(await sendCaptured(sequentialRequest));
const replay = await status(await sendCaptured(sequentialRequest));
assert.equal(first.status, 200, 'The first Worker-signed request should be accepted.');
assert.equal(replay.status, 409, 'The exact same Worker-signed request must be rejected as a replay.');

// Capture a second Worker-generated request, then race eight identical copies.
// The atomic nonce RPC must allow exactly one request and reject seven replays.
const concurrentRequest = await captureWorkerRequest();
const concurrentResults = await Promise.all(
  Array.from({ length: 8 }, async () => status(await sendCaptured(concurrentRequest))),
);
const codes = concurrentResults.map(result => result.status).sort((a, b) => a - b);
assert.deepEqual(codes, [200, 409, 409, 409, 409, 409, 409, 409]);

console.log(JSON.stringify({
  signing: 'Actual src/worker.ts signing and forwarding logic',
  sequential: { first: first.status, replay: replay.status },
  concurrent: {
    attempts: codes.length,
    accepted: codes.filter(code => code === 200).length,
    rejected: codes.filter(code => code === 409).length,
  },
  sideEffects: 'Honeypot path; no contact persistence, Turnstile verification, or email delivery.',
  target: target.origin + target.pathname,
}, null, 2));
