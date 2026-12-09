import assert from 'node:assert/strict';
import test from 'node:test';
import {
  portfolioRateLimitKey,
  readBoundedJsonObject,
  verifyPortfolioTurnstile,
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


test('Turnstile hostname allowlist accepts only explicit production, preview, and local hosts', async () => {
  const { isTurnstileHostnameAllowed } = await import('../supabase/functions/_shared/contact-security.ts');
  const configured = 'onoja.is-a.dev,onoja-dev-portfolio.pages.dev,localhost';
  assert.equal(isTurnstileHostnameAllowed('onoja.is-a.dev', configured), true);
  assert.equal(isTurnstileHostnameAllowed('ONOJA-DEV-PORTFOLIO.PAGES.DEV', configured), true);
  assert.equal(isTurnstileHostnameAllowed('localhost', configured), true);
  assert.equal(isTurnstileHostnameAllowed('attacker.example', configured), false);
  assert.equal(isTurnstileHostnameAllowed('evilonoja.is-a.dev', configured), false);
});

test('proxy signature authenticates trusted client identity and exact request bytes', async () => {
  const { verifyPortfolioProxyRequest } = await import('../supabase/functions/_shared/contact-security.ts');
  const secret = 'proxy-secret-'.padEnd(40, 'x');
  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = '123e4567-e89b-42d3-a456-426614174000';
  const clientIp = '203.0.113.10';
  const body = new TextEncoder().encode(JSON.stringify({ name: 'Test visitor' }));
  const bodyHash = await crypto.subtle.digest('SHA-256', body);
  const bodyHashHex = Array.from(new Uint8Array(bodyHash), (byte) => byte.toString(16).padStart(2, '0')).join('');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${clientIp}.${nonce}.${bodyHashHex}`));
  const signatureHex = Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, '0')).join('');
  const headers = {
    'x-portfolio-worker-timestamp': timestamp,
    'x-portfolio-worker-signature': signatureHex,
    'x-portfolio-worker-nonce': nonce,
    'x-portfolio-client-ip': clientIp,
  };
  const request = () => new Request('https://project.supabase.co/functions/v1/portfolio-contact-notification', {
    method: 'POST', headers, body: body.slice(),
  });

  const valid = await verifyPortfolioProxyRequest(request(), secret);
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.clientIp, clientIp);
    assert.equal(valid.nonceHash.length, 64);
  }

  const tampered = new Request('https://project.supabase.co/functions/v1/portfolio-contact-notification', {
    method: 'POST', headers, body: JSON.stringify({ name: 'Tampered' }),
  });
  assert.equal((await verifyPortfolioProxyRequest(tampered, secret)).ok, false);
  assert.equal((await verifyPortfolioProxyRequest(request(), secret, Number(timestamp) + 301)).ok, false);
  assert.equal((await verifyPortfolioProxyRequest(request(), 'wrong-secret-value-'.padEnd(40, 'x'))).ok, false);
});
