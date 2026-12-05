import assert from 'node:assert/strict';
import test from 'node:test';
import {
  portfolioClientRateLimitKey,
  portfolioGlobalRateLimitKey,
  portfolioVerificationClientRateLimitKey,
  portfolioReplayNonceKey,
  runAfterSuccessfulTurnstile,
  portfolioRateLimitKey,
  readBoundedJsonObject,
  verifyPortfolioTurnstile,
  verifyPortfolioWorkerSignature,
} from '../supabase/functions/_shared/contact-security.ts';

test('bounded JSON reader accepts a valid object', async () => {
  const request = new Request('https://example.test/contact', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Test visitor' }),
  });
  const result = await readBoundedJsonObject(request, 1024);
  assert.deepEqual(result, { ok: true, value: { name: 'Test visitor' } });
});

test('bounded JSON reader rejects an oversized body even without Content-Length', async () => {
  const bytes = new TextEncoder().encode(JSON.stringify({ message: 'x'.repeat(128) }));
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes.slice(0, 60));
      controller.enqueue(bytes.slice(60));
      controller.close();
    },
  });
  const request = new Request('https://example.test/contact', {
    method: 'POST',
    body: stream,
    // Node requires duplex for streamed request bodies.
    duplex: 'half',
  });
  const result = await readBoundedJsonObject(request, 80);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.status, 413);
});

test('bounded JSON reader does not trust a forged small Content-Length', async () => {
  const bytes = new TextEncoder().encode(JSON.stringify({ message: 'x'.repeat(200) }));
  const request = new Request('https://example.test/contact', {
    method: 'POST',
    headers: { 'content-length': '1' },
    body: bytes,
  });
  const result = await readBoundedJsonObject(request, 64);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.status, 413);
});

test('bounded JSON reader rejects malformed JSON and non-object JSON', async () => {
  const malformed = new Request('https://example.test/contact', {
    method: 'POST', body: '{',
  });
  const array = new Request('https://example.test/contact', {
    method: 'POST', body: '[]',
  });
  assert.equal((await readBoundedJsonObject(malformed, 64)).ok, false);
  assert.equal((await readBoundedJsonObject(array, 64)).ok, false);
});

test('Turnstile verification requires success, expected hostname, and expected action', async () => {
  const validFetcher = async () => new Response(JSON.stringify({
    success: true, hostname: 'onoja.is-a.dev', action: 'portfolio_contact',
  }), { status: 200 });
  const wrongHostFetcher = async () => new Response(JSON.stringify({
    success: true, hostname: 'attacker.example', action: 'portfolio_contact',
  }), { status: 200 });
  const wrongActionFetcher = async () => new Response(JSON.stringify({
    success: true, hostname: 'onoja.is-a.dev', action: 'login',
  }), { status: 200 });
  const providerErrorFetcher = async () => new Response('unavailable', { status: 503 });

  assert.equal(await verifyPortfolioTurnstile('token', 'secret', 'onoja.is-a.dev', 'portfolio_contact', validFetcher), true);
  assert.equal(await verifyPortfolioTurnstile('token', 'secret', 'onoja.is-a.dev', 'portfolio_contact', wrongHostFetcher), false);
  assert.equal(await verifyPortfolioTurnstile('token', 'secret', 'onoja.is-a.dev', 'portfolio_contact', wrongActionFetcher), false);
  assert.equal(await verifyPortfolioTurnstile('token', 'secret', 'onoja.is-a.dev', 'portfolio_contact', providerErrorFetcher), false);
  assert.equal(await verifyPortfolioTurnstile('', 'secret', 'onoja.is-a.dev', 'portfolio_contact', validFetcher), false);
});

test('rate-limit keys are namespaced, salted, normalized, and do not expose the email', async () => {
  const first = await portfolioRateLimitKey('a'.repeat(32), 'Visitor@Example.com');
  const normalized = await portfolioRateLimitKey('a'.repeat(32), ' visitor@example.COM ');
  const otherNamespace = await portfolioRateLimitKey('b'.repeat(32), 'visitor@example.com');
  assert.equal(first, normalized);
  assert.notEqual(first, otherNamespace);
  assert.equal(first.includes('visitor@example.com'), false);
  assert.equal(first.length, 64);
});


test('global rate-limit key is stable, salted, and distinct from email keys', async () => {
  const salt = 'test-only-rate-limit-salt-with-at-least-32-characters';
  const first = await portfolioGlobalRateLimitKey(salt);
  const second = await portfolioGlobalRateLimitKey(salt);
  const email = await portfolioRateLimitKey(salt, 'global@example.com');
  assert.equal(first, second);
  assert.notEqual(first, email);
  assert.match(first, /^[0-9a-f]{64}$/);
});

test('rate-limit key helpers reject weak salts', async () => {
  await assert.rejects(() => portfolioGlobalRateLimitKey('short'));
  await assert.rejects(() => portfolioRateLimitKey('short', 'person@example.com'));
});

test('Worker HMAC authentication rejects missing, forged, expired, and body-tampered requests', async () => {
  const secret = 'test-only-contact-proxy-secret-0123456789abcdef';
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const clientIp = '203.0.113.7';
  const body = new TextEncoder().encode('{"name":"Synthetic visitor"}');
  const nonce = '123e4567-e89b-42d3-a456-426614174000';
  const bodyHash = Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', body)),
    byte => byte.toString(16).padStart(2, '0'),
  ).join('');
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signatureBytes = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(timestamp + '.' + clientIp + '.' + nonce + '.' + bodyHash),
  );
  const signature = Array.from(new Uint8Array(signatureBytes), byte => byte.toString(16).padStart(2, '0')).join('');

  assert.equal(await verifyPortfolioWorkerSignature(timestamp, signature, body, clientIp, nonce, secret), true);
  assert.equal(await verifyPortfolioWorkerSignature(timestamp, signature, body, '203.0.113.8', nonce, secret), false);
  assert.equal(await verifyPortfolioWorkerSignature(null, signature, body, clientIp, nonce, secret), false);
  assert.equal(await verifyPortfolioWorkerSignature(timestamp, '0'.repeat(64), body, clientIp, nonce, secret), false);
  assert.equal(await verifyPortfolioWorkerSignature(timestamp, signature, new TextEncoder().encode('{}'), clientIp, nonce, secret), false);
  assert.equal(await verifyPortfolioWorkerSignature(
    String(Math.floor(Date.now() / 1000) - 120),
    signature,
    body,
    clientIp,
    nonce,
    secret,
  ), false);
  assert.equal(await verifyPortfolioWorkerSignature(timestamp, signature, body, clientIp, nonce, 'wrong-secret-012345678901234567890'), false);
});

test('client IP rate-limit keys are salted and never expose the raw address', async () => {
  const salt = 'test-only-rate-limit-salt-with-at-least-32-characters';
  const key = await portfolioClientRateLimitKey(salt, '203.0.113.7');
  assert.match(key, /^[0-9a-f]{64}$/);
  assert.equal(key.includes('203.0.113.7'), false);
  assert.notEqual(key, await portfolioClientRateLimitKey('different-test-salt-with-at-least-32-characters', '203.0.113.7'));
  await assert.rejects(() => portfolioClientRateLimitKey(salt, 'not-an-ip'));
});


test('Worker HMAC requires a valid nonce and binds it to the signature', async () => {
  const secret = 'test-only-contact-proxy-secret-0123456789abcdef';
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const clientIp = '203.0.113.7';
  const nonce = '123e4567-e89b-42d3-a456-426614174000';
  const body = new TextEncoder().encode('{"name":"Synthetic visitor"}');
  const digest = await crypto.subtle.digest('SHA-256', body);
  const bodyHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signed = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(timestamp + '.' + clientIp + '.' + nonce + '.' + bodyHash));
  const signature = Array.from(new Uint8Array(signed), byte => byte.toString(16).padStart(2, '0')).join('');
  assert.equal(await verifyPortfolioWorkerSignature(timestamp, signature, body, clientIp, nonce, secret), true);
  assert.equal(await verifyPortfolioWorkerSignature(timestamp, signature, body, clientIp, '123e4567-e89b-42d3-a456-426614174001', secret), false);
  assert.equal(await verifyPortfolioWorkerSignature(timestamp, signature, body, clientIp, null, secret), false);
  assert.equal(await verifyPortfolioWorkerSignature(timestamp, signature, body, clientIp, 'not-a-uuid', secret), false);
});

test('pre-verification client-IP buckets are isolated and distinct from submission buckets', async () => {
  const salt = 'test-only-rate-limit-salt-with-at-least-32-characters';
  const verifyIp = await portfolioVerificationClientRateLimitKey(salt, '203.0.113.7');
  const sameVerifyIp = await portfolioVerificationClientRateLimitKey(salt, '203.0.113.7');
  const otherVerifyIp = await portfolioVerificationClientRateLimitKey(salt, '203.0.113.8');
  const submitIp = await portfolioClientRateLimitKey(salt, '203.0.113.7');
  assert.equal(verifyIp, sameVerifyIp);
  assert.notEqual(verifyIp, otherVerifyIp);
  assert.notEqual(verifyIp, submitIp);
  assert.match(verifyIp, /^[0-9a-f]{64}$/);
});

test('invalid Turnstile challenge does not consume submission quota', async () => {
  let quotaCalls = 0;
  const result = await runAfterSuccessfulTurnstile(
    async () => false,
    async () => { quotaCalls += 1; return true; },
  );
  assert.deepEqual(result, { verified: false });
  assert.equal(quotaCalls, 0);
});

test('valid Turnstile challenge consumes submission quota exactly once', async () => {
  let quotaCalls = 0;
  const result = await runAfterSuccessfulTurnstile(
    async () => true,
    async () => { quotaCalls += 1; return 'allowed'; },
  );
  assert.deepEqual(result, { verified: true, result: 'allowed' });
  assert.equal(quotaCalls, 1);
});

test('replay nonce hashing is salted, deterministic, and validates UUID input', async () => {
  const salt = 'test-only-rate-limit-salt-with-at-least-32-characters';
  const nonce = '123e4567-e89b-42d3-a456-426614174000';
  const hash = await portfolioReplayNonceKey(salt, nonce);
  assert.equal(hash, await portfolioReplayNonceKey(salt, nonce));
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.notEqual(hash, await portfolioReplayNonceKey('different-test-salt-with-at-least-32-characters', nonce));
  await assert.rejects(() => portfolioReplayNonceKey(salt, 'not-a-uuid'));
  await assert.rejects(() => portfolioReplayNonceKey('short', nonce));
});
