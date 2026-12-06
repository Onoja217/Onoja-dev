import assert from 'node:assert/strict';
import { randomUUID, webcrypto } from 'node:crypto';

const endpoint = process.env.CONTACT_REPLAY_TEST_URL ?? '';
const publishableKey = process.env.CONTACT_REPLAY_TEST_PUBLISHABLE_KEY ?? '';
const secret = process.env.CONTACT_REPLAY_TEST_HMAC_SECRET ?? '';
const disposableProjectRef = 'lftcsnanwsiwbzbwfouy';

if (!endpoint || !publishableKey || !secret) {
  throw new Error('Set CONTACT_REPLAY_TEST_URL, CONTACT_REPLAY_TEST_PUBLISHABLE_KEY, and CONTACT_REPLAY_TEST_HMAC_SECRET.');
}
const target = new URL(endpoint);
assert.equal(target.protocol, 'https:', 'Replay integration must use HTTPS.');
assert.equal(target.hostname, disposableProjectRef + '.supabase.co', 'This test is restricted to the disposable Supabase project.');
assert.equal(target.pathname, '/functions/v1/portfolio-contact-notification', 'Unexpected Edge Function endpoint.');
assert.ok(secret.length >= 32, 'HMAC secret must contain at least 32 characters.');

const origin = 'https://onoja.is-a.dev';
const clientIp = '203.0.113.77';

async function signedRequest(nonce) {
  const body = new TextEncoder().encode(JSON.stringify({
    website: 'contact-replay-integration-test',
  }));
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const digest = await webcrypto.subtle.digest('SHA-256', body);
  const bodyHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  const key = await webcrypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signatureBytes = await webcrypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(timestamp + '.' + clientIp + '.' + nonce + '.' + bodyHash),
  );
  const signature = Array.from(new Uint8Array(signatureBytes), byte => byte.toString(16).padStart(2, '0')).join('');
  const headers = {
    'Content-Type': 'application/json',
    Origin: origin,
    apikey: publishableKey,
    'x-portfolio-worker-timestamp': timestamp,
    'x-portfolio-worker-signature': signature,
    'x-portfolio-worker-nonce': nonce,
    'x-portfolio-client-ip': clientIp,
  };
  return () => fetch(target, {
    method: 'POST',
    headers,
    body: new Uint8Array(body),
    redirect: 'manual',
  });
}

async function status(response) {
  const text = await response.text();
  return { status: response.status, body: text };
}

// Sequential replay: the exact same timestamp, nonce, signature, headers and
// raw body are sent twice. The honeypot avoids persistence, Turnstile and email.
const sequential = await signedRequest(randomUUID());
const first = await status(await sequential());
const replay = await status(await sequential());
assert.equal(first.status, 200, 'The first valid signed request should be accepted.');
assert.equal(replay.status, 409, 'The exact captured signed request must be rejected as a replay.');

// Concurrent replay: all requests carry identical signed bytes and nonce.
// The atomic database RPC must produce one winner and reject every duplicate.
const concurrent = await signedRequest(randomUUID());
const concurrentResults = await Promise.all(
  Array.from({ length: 8 }, async () => status(await concurrent())),
);
const codes = concurrentResults.map(result => result.status).sort((a, b) => a - b);
assert.deepEqual(codes, [200, 409, 409, 409, 409, 409, 409, 409]);

console.log(JSON.stringify({
  sequential: { first: first.status, replay: replay.status },
  concurrent: { attempts: codes.length, accepted: codes.filter(code => code === 200).length, rejected: codes.filter(code => code === 409).length },
  sideEffects: 'Honeypot path; no contact persistence, Turnstile verification, or email delivery.',
  target: target.origin + target.pathname,
}, null, 2));
