import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../workers/contact-proxy/src/index.ts';

const env = (overrides = {}) => ({
  ASSETS: { fetch: async () => new Response('asset') },
  CONTACT_RATE_LIMITER: { limit: async () => ({ success: true }) },
  CONTACT_PROXY_HMAC_SECRET: 'proxy-secret-value-that-is-at-least-32-characters',
  SUPABASE_FUNCTION_URL: 'https://esueoyfmbaentkmlgnxx.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test_key',
  ...overrides,
});

test('proxy signs exact body and uses only Cloudflare trusted client IP', async () => {
  const originalFetch = globalThis.fetch;
  let upstreamRequest;
  let limitKey;
  globalThis.fetch = async (input, init) => {
    upstreamRequest = { url: String(input), init };
    return new Response(JSON.stringify({ success: true, notificationSent: true }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
  try {
    const body = JSON.stringify({ name: 'Test visitor', turnstileToken: 'test-token' });
    const request = new Request('https://onoja.is-a.dev/api/contact', {
      method: 'POST',
      headers: {
        origin: 'https://onoja.is-a.dev',
        'content-type': 'application/json',
        'cf-connecting-ip': '203.0.113.12',
        'x-forwarded-for': '198.51.100.99',
      },
      body,
    });
    const response = await worker.fetch(request, env({
      CONTACT_RATE_LIMITER: {
        limit: async ({ key }) => {
          limitKey = key;
          return { success: true };
        },
      },
    }));
    assert.equal(response.status, 200);
    assert.equal(limitKey, 'portfolio-contact:203.0.113.12');
    assert.equal(upstreamRequest.url, 'https://esueoyfmbaentkmlgnxx.supabase.co/functions/v1/portfolio-contact-notification');
    assert.equal(upstreamRequest.init.headers['x-portfolio-client-ip'], '203.0.113.12');
    assert.ok(upstreamRequest.init.headers['x-portfolio-worker-signature']);
    assert.ok(upstreamRequest.init.headers['x-portfolio-worker-nonce']);
    assert.equal(await new Response(upstreamRequest.init.body).text(), body);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('proxy fails closed when trusted client identity is missing despite forged forwarded headers', async () => {
  const request = new Request('https://onoja.is-a.dev/api/contact', {
    method: 'POST',
    headers: {
      origin: 'https://onoja.is-a.dev',
      'content-type': 'application/json',
      'x-forwarded-for': '203.0.113.12',
    },
    body: JSON.stringify({ name: 'Test visitor' }),
  });
  const response = await worker.fetch(request, env());
  assert.equal(response.status, 503);
});

test('proxy accepts only the explicitly configured isolated workers.dev hostname', async () => {
  const hostname = 'onoja-contact-security-test.onojamondayojonugba.workers.dev';
  const request = new Request(`https://${hostname}/api/contact`, {
    method: 'POST',
    headers: {
      origin: `https://${hostname}`,
      'content-type': 'application/json',
      'cf-connecting-ip': '203.0.113.12',
    },
    body: JSON.stringify({ name: 'Test visitor' }),
  });
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('{"success":true}', { status: 200 });
  try {
    const response = await worker.fetch(request, env({ CONTACT_TEST_HOSTNAME: hostname }));
    assert.equal(response.status, 200);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('proxy rejects unapproved hostnames before contacting the Edge Function', async () => {
  const request = new Request('https://attacker.example/api/contact', {
    method: 'POST',
    headers: {
      origin: 'https://attacker.example',
      'content-type': 'application/json',
      'cf-connecting-ip': '203.0.113.12',
    },
    body: JSON.stringify({ name: 'Test visitor' }),
  });
  const response = await worker.fetch(request, env());
  assert.equal(response.status, 403);
});

test('proxy stops when Cloudflare rate limiting denies the client', async () => {
  const request = new Request('https://onoja.is-a.dev/api/contact', {
    method: 'POST',
    headers: {
      origin: 'https://onoja.is-a.dev',
      'content-type': 'application/json',
      'cf-connecting-ip': '203.0.113.12',
    },
    body: JSON.stringify({ name: 'Test visitor' }),
  });
  const response = await worker.fetch(request, env({
    CONTACT_RATE_LIMITER: { limit: async () => ({ success: false }) },
  }));
  assert.equal(response.status, 429);
});
