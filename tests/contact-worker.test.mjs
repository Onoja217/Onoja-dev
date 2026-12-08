import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/worker.ts';
import { verifyPortfolioWorkerSignature } from '../supabase/functions/_shared/contact-security.ts';

const secret = 'test-only-contact-proxy-secret-0123456789abcdef';

test('Worker signs the exact request body and forwards only to the configured Supabase function', async () => {
  const clientIp = '203.0.113.7';
  const body = JSON.stringify({
    name: 'Synthetic visitor',
    email: 'visitor@example.test',
    subject: 'Test message',
    message: 'This is a synthetic security test.',
    turnstileToken: 'test-token',
  });
  let forwardedUrl = '';
  let forwardedInit;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    forwardedUrl = String(input);
    forwardedInit = init;
    return new Response(JSON.stringify({ success: true, notificationSent: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  try {
    const request = new Request('https://onoja.is-a.dev/api/contact', {
      method: 'POST',
      headers: {
        Origin: 'https://onoja.is-a.dev',
        'Content-Type': 'application/json',
        'CF-Connecting-IP': clientIp,
      },
      body,
    });
    const response = await worker.fetch(request, {
      ASSETS: { fetch: async () => new Response('asset') },
      CONTACT_RATE_LIMITER: { limit: async () => ({ success: true }) },
      SUPABASE_FUNCTION_URL: 'https://project.supabase.co',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test_key',
      CONTACT_PROXY_HMAC_SECRET: secret,
    });
    assert.equal(response.status, 200);
    assert.equal(forwardedUrl, 'https://project.supabase.co/functions/v1/portfolio-contact-notification');
    const headers = new Headers(forwardedInit?.headers);
    assert.equal(headers.get('origin'), 'https://onoja.is-a.dev');
    assert.equal(headers.get('apikey'), 'sb_publishable_test_key');
    assert.equal(headers.get('x-portfolio-client-ip'), clientIp);
    const nonce = headers.get('x-portfolio-worker-nonce');
    assert.match(nonce ?? '', /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    const rawBody = new TextEncoder().encode(body);
    assert.equal(await verifyPortfolioWorkerSignature(
      headers.get('x-portfolio-worker-timestamp'),
      headers.get('x-portfolio-worker-signature'),
      rawBody,
      clientIp,
      nonce,
      secret,
    ), true);
    assert.deepEqual(await response.json(), { success: true, notificationSent: true });
  } finally {
    globalThis.fetch = originalFetch;
  }
});



test('Vite proxies the same-origin contact route to the local Worker without rewriting the Origin host', async () => {
  const config = await import('../vite.config.ts');
  assert.equal(config.default.server.port, 5173);
  assert.equal(config.default.server.strictPort, true);
  assert.deepEqual(config.default.server.proxy['/api/contact'], {
    target: 'http://127.0.0.1:8787',
    changeOrigin: false,
  });
});

test('local development mode remains restricted to loopback hosts and same-origin requests', async () => {
  const originalFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    return new Response('unexpected');
  };
  try {
    const response = await worker.fetch(new Request('http://attacker.example/api/contact', {
      method: 'POST',
      headers: {
        Origin: 'http://attacker.example',
        'Content-Type': 'application/json',
      },
      body: '{}',
    }), {
      ASSETS: { fetch: async () => new Response('asset') },
      CONTACT_RATE_LIMITER: { limit: async () => ({ success: true }) },
      CONTACT_LOCAL_DEV: 'true',
      SUPABASE_FUNCTION_URL: 'https://disposable-project.supabase.co',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_disposable_test_key',
      CONTACT_PROXY_HMAC_SECRET: secret,
    });
    assert.equal(response.status, 403);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Worker permits HTTP only for explicitly enabled loopback development requests', async () => {
  const originalFetch = globalThis.fetch;
  let forwardedUrl = '';
  globalThis.fetch = async (input) => {
    forwardedUrl = String(input);
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  try {
    const response = await worker.fetch(new Request('http://localhost:5173/api/contact', {
      method: 'POST',
      headers: {
        Origin: 'http://localhost:5173',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ website: 'local-honeypot-test' }),
    }), {
      ASSETS: { fetch: async () => new Response('asset') },
      CONTACT_RATE_LIMITER: { limit: async () => ({ success: true }) },
      CONTACT_LOCAL_DEV: 'true',
      SUPABASE_FUNCTION_URL: 'https://disposable-project.supabase.co',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_disposable_test_key',
      CONTACT_PROXY_HMAC_SECRET: secret,
    });
    assert.equal(response.status, 200);
    assert.equal(forwardedUrl, 'https://disposable-project.supabase.co/functions/v1/portfolio-contact-notification');
    assert.equal(await response.json().then(result => result.success), true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Worker does not permit localhost HTTP when local development mode is disabled', async () => {
  const originalFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    return new Response('unexpected');
  };
  try {
    const response = await worker.fetch(new Request('http://localhost:5173/api/contact', {
      method: 'POST',
      headers: {
        Origin: 'http://localhost:5173',
        'Content-Type': 'application/json',
      },
      body: '{}',
    }), {
      ASSETS: { fetch: async () => new Response('asset') },
      CONTACT_RATE_LIMITER: { limit: async () => ({ success: true }) },
      SUPABASE_FUNCTION_URL: 'https://disposable-project.supabase.co',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_disposable_test_key',
      CONTACT_PROXY_HMAC_SECRET: secret,
    });
    assert.equal(response.status, 403);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Worker rejects a forged cross-origin request before contacting Supabase', async () => {
  const originalFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    return new Response('unexpected');
  };
  try {
    const response = await worker.fetch(new Request('https://onoja.is-a.dev/api/contact', {
      method: 'POST',
      headers: {
        Origin: 'https://attacker.example',
        'Content-Type': 'application/json',
      },
      body: '{}',
    }), {
      ASSETS: { fetch: async () => new Response('asset') },
      CONTACT_RATE_LIMITER: { limit: async () => ({ success: true }) },
      SUPABASE_FUNCTION_URL: 'https://project.supabase.co',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test_key',
      CONTACT_PROXY_HMAC_SECRET: secret,
    });
    assert.equal(response.status, 403);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Worker fails closed when the signing secret is missing', async () => {
  const response = await worker.fetch(new Request('https://onoja.is-a.dev/api/contact', {
    method: 'POST',
    headers: { Origin: 'https://onoja.is-a.dev', 'Content-Type': 'application/json' },
    body: '{}',
  }), {
    ASSETS: { fetch: async () => new Response('asset') },
      CONTACT_RATE_LIMITER: { limit: async () => ({ success: true }) },
    SUPABASE_FUNCTION_URL: 'https://project.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test_key',
  });
  assert.equal(response.status, 503);
});

test('Worker rejects oversized streamed bodies without forwarding them', async () => {
  const originalFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    return new Response('unexpected');
  };
  try {
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(5000));
        controller.enqueue(new Uint8Array(5000));
        controller.close();
      },
    });
    const response = await worker.fetch(new Request('https://onoja.is-a.dev/api/contact', {
      method: 'POST',
      headers: { Origin: 'https://onoja.is-a.dev', 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.7' },
      body: stream,
      // Node requires duplex for streamed request bodies.
      duplex: 'half',
    }), {
      ASSETS: { fetch: async () => new Response('asset') },
      CONTACT_RATE_LIMITER: { limit: async () => ({ success: true }) },
      SUPABASE_FUNCTION_URL: 'https://project.supabase.co',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test_key',
      CONTACT_PROXY_HMAC_SECRET: secret,
    });
    assert.equal(response.status, 413);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test('Worker edge rate limit is isolated by trusted client IP and blocks before upstream', async () => {
  const counts = new Map();
  let upstreamCalls = 0;
  const limiter = {
    limit: async ({ key }) => {
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);
      return { success: count <= 5 };
    },
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    upstreamCalls += 1;
    return new Response(JSON.stringify({ success: true }), { status: 200 });
  };
  const send = (ip) => worker.fetch(new Request('https://onoja.is-a.dev/api/contact', {
    method: 'POST',
    headers: {
      Origin: 'https://onoja.is-a.dev',
      'Content-Type': 'application/json',
      'CF-Connecting-IP': ip,
    },
    body: JSON.stringify({ name: 'Synthetic visitor' }),
  }), {
    ASSETS: { fetch: async () => new Response('asset') },
    CONTACT_RATE_LIMITER: limiter,
    SUPABASE_FUNCTION_URL: 'https://project.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test_key',
    CONTACT_PROXY_HMAC_SECRET: secret,
  });
  try {
    for (let i = 0; i < 5; i += 1) assert.equal((await send('203.0.113.7')).status, 200);
    assert.equal((await send('203.0.113.7')).status, 429);
    assert.equal((await send('203.0.113.8')).status, 200);
    assert.equal(upstreamCalls, 6);
    assert.equal(counts.get('portfolio-contact:203.0.113.7'), 6);
    assert.equal(counts.get('portfolio-contact:203.0.113.8'), 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Worker fails closed when edge rate-limit binding is unavailable', async () => {
  const originalFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    return new Response('unexpected');
  };
  try {
    const response = await worker.fetch(new Request('https://onoja.is-a.dev/api/contact', {
      method: 'POST',
      headers: {
        Origin: 'https://onoja.is-a.dev',
        'Content-Type': 'application/json',
        'CF-Connecting-IP': '203.0.113.7',
      },
      body: '{}',
    }), {
      ASSETS: { fetch: async () => new Response('asset') },
      SUPABASE_FUNCTION_URL: 'https://project.supabase.co',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test_key',
      CONTACT_PROXY_HMAC_SECRET: secret,
    });
    assert.equal(response.status, 503);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
