import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const endpoint = process.env.CONTACT_REPLAY_TEST_URL ?? '';
const publishableKey = process.env.CONTACT_REPLAY_TEST_PUBLISHABLE_KEY ?? '';
const secret = process.env.CONTACT_REPLAY_TEST_HMAC_SECRET ?? '';
const observabilitySecret = process.env.CONTACT_REPLAY_TEST_OBSERVABILITY_SECRET ?? '';
const disposableProjectRef = 'lftcsnanwsiwbzbwfouy';

if (!endpoint || !publishableKey || !secret || !observabilitySecret) {
  throw new Error('Set the disposable CONTACT_REPLAY_TEST_URL, CONTACT_REPLAY_TEST_PUBLISHABLE_KEY, and CONTACT_REPLAY_TEST_HMAC_SECRET, and CONTACT_REPLAY_TEST_OBSERVABILITY_SECRET.');
}
const target = new URL(endpoint);
assert.equal(target.protocol, 'https:', 'Local proxy integration must use HTTPS upstream.');
assert.equal(target.hostname, disposableProjectRef + '.supabase.co', 'Local proxy integration is restricted to the disposable Supabase project.');
assert.equal(target.pathname, '/functions/v1/portfolio-contact-notification');
assert.ok(secret.length >= 32);
assert.ok(observabilitySecret.length >= 32);
assert.notEqual(observabilitySecret, secret, 'Diagnostic authorization must use a dedicated secret, not the HMAC signing secret.');

const tempDir = await mkdtemp(join(tmpdir(), 'onoja-contact-proxy-'));
const configPath = join(tempDir, 'wrangler.jsonc');
const varsPath = join(tempDir, '.dev.vars');
const wranglerConfig = {
  name: 'onoja-contact-proxy-integration-test',
  main: resolve(root, 'src/worker.ts'),
  compatibility_date: '2026-10-28',
  ratelimits: [{
    name: 'CONTACT_RATE_LIMITER',
    namespace_id: '2026120501',
    simple: { limit: 5, period: 60 },
  }],
  assets: {
    directory: resolve(root, 'dist'),
    binding: 'ASSETS',
    not_found_handling: 'single-page-application',
  },
};
await writeFile(configPath, JSON.stringify(wranglerConfig, null, 2));
await writeFile(varsPath, [
  'CONTACT_LOCAL_DEV=true',
  'SUPABASE_FUNCTION_URL=' + target.origin,
  'SUPABASE_PUBLISHABLE_KEY=' + publishableKey,
  'CONTACT_PROXY_HMAC_SECRET=' + secret,
  'CONTACT_TEST_OBSERVABILITY_SECRET=' + observabilitySecret,
  '',
].join('\n'), { mode: 0o600 });

let workerProcess;
let vite;
let workerOutput = '';
try {
  workerProcess = spawn('npx', [
    '--yes', 'wrangler@4.154.0', 'dev', '--local',
    '--config', configPath, '--ip', '127.0.0.1', '--port', '8787',
    '--log-level', 'error',
  ], {
    cwd: root,
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
    // Keep Wrangler and its workerd descendants in one process group so CI cleanup
    // cannot leave orphaned runtime processes after the successful smoke test.
    detached: process.platform !== 'win32',
  });
  workerProcess.stdout.setEncoding('utf8');
  workerProcess.stderr.setEncoding('utf8');
  workerProcess.stdout.on('data', chunk => { workerOutput = (workerOutput + chunk).slice(-12000); });
  workerProcess.stderr.on('data', chunk => { workerOutput = (workerOutput + chunk).slice(-12000); });

  let workerReady = false;
  for (let attempt = 0; attempt < 90; attempt += 1) {
    if (workerProcess.exitCode !== null) {
      throw new Error('Wrangler exited before becoming ready.\n' + workerOutput);
    }
    try {
      const probe = await fetch('http://127.0.0.1:8787/api/contact', { method: 'GET' });
      if (probe.status === 405) {
        workerReady = true;
        break;
      }
    } catch {
      // The local Worker is still starting.
    }
    await delay(1000);
  }
  assert.equal(workerReady, true, 'Wrangler local Worker did not become ready.\n' + workerOutput);

  vite = await createViteServer({
    configFile: resolve(root, 'vite.config.ts'),
    root,
    logLevel: 'error',
    server: { host: 'localhost', port: 5173, strictPort: true },
  });
  await vite.listen();

  const origin = 'http://localhost:5173';
  const unauthorizedResponse = await fetch(origin + '/api/contact', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ website: 'unauthorized-diagnostic-probe' }),
    signal: AbortSignal.timeout(20000),
  });
  assert.equal(unauthorizedResponse.status, 200, 'Ordinary local honeypot request should still succeed.');
  for (const name of [
    'x-contact-test-correlation-matches',
    'x-contact-test-turnstile-attempts',
    'x-contact-test-persistence-attempts',
    'x-contact-test-email-attempts',
  ]) {
    assert.equal(unauthorizedResponse.headers.get(name), null, `Diagnostic header must not be exposed without the dedicated secret: ${name}`);
  }

  const diagnosticHeaders = [
    'x-contact-test-observability-forwarded',
    'x-contact-test-correlation-matches',
    'x-contact-test-turnstile-attempts',
    'x-contact-test-persistence-attempts',
    'x-contact-test-email-attempts',
  ];

  // A wrong diagnostic secret must not enable or expose observability, even
  // though the request itself remains a valid local honeypot submission.
  const wrongSecretResponse = await fetch(origin + '/api/contact', {
    method: 'POST',
    headers: {
      Origin: origin,
      'Content-Type': 'application/json',
      'x-contact-test-observability': observabilitySecret + '-incorrect',
    },
    body: JSON.stringify({ website: 'wrong-observability-secret-probe' }),
    signal: AbortSignal.timeout(20000),
  });
  assert.equal(wrongSecretResponse.status, 200, 'Wrong diagnostic authorization must not break an otherwise valid local honeypot request.');
  for (const name of diagnosticHeaders) {
    assert.equal(wrongSecretResponse.headers.get(name), null, `Wrong diagnostic secret must not expose diagnostic header: ${name}`);
  }

  // Even the correct diagnostic secret must not bypass the Worker's local
  // Origin restriction. The external-origin request must be rejected before
  // it reaches the disposable Edge Function.
  const externalOriginResponse = await fetch(origin + '/api/contact', {
    method: 'POST',
    headers: {
      Origin: 'https://attacker.example',
      'Content-Type': 'application/json',
      'x-contact-test-observability': observabilitySecret,
    },
    body: JSON.stringify({ website: 'external-origin-diagnostic-probe' }),
    signal: AbortSignal.timeout(20000),
  });
  assert.equal(externalOriginResponse.status, 403, 'External Origin must be rejected even when the correct diagnostic secret is supplied.');
  for (const name of diagnosticHeaders) {
    assert.equal(externalOriginResponse.headers.get(name), null, `External Origin must not expose diagnostic header: ${name}`);
  }

  const correlationId = randomUUID();
  const body = JSON.stringify({
    name: correlationId,
    email: correlationId + '@example.test',
    subject: correlationId,
    message: correlationId,
    website: correlationId,
    testCorrelationId: correlationId,
  });
  const response = await fetch(origin + '/api/contact', {
    method: 'POST',
    headers: {
      Origin: origin,
      'Content-Type': 'application/json',
      // Dedicated disposable-only observability secret; never the HMAC key.
      'x-contact-test-observability': observabilitySecret,
    },
    body,
    signal: AbortSignal.timeout(20000),
  });
  const responseBody = await response.json();
  assert.equal(response.status, 200, 'Vite -> Wrangler Worker -> disposable Edge Function should return HTTP 200. Response: ' + JSON.stringify(responseBody));
  assert.equal(
    response.headers.get('x-contact-test-observability-forwarded'),
    'true',
    'The local Worker did not authorize and forward the dedicated observability diagnostic; check CONTACT_LOCAL_DEV and temporary Wrangler vars.',
  );
  assert.equal(responseBody.success, true, 'The honeypot request should be accepted without contact side effects.');

  const readEvidence = name => {
    const raw = response.headers.get(name);
    assert.notEqual(raw, null, `Missing runtime side-effect evidence header: ${name}`);
    const value = Number(raw);
    assert.ok(Number.isSafeInteger(value) && value >= 0, `Invalid runtime side-effect evidence: ${name}`);
    return value;
  };
  const evidence = {
    requestCorrelationMatches: readEvidence('x-contact-test-correlation-matches'),
    turnstileAttempts: readEvidence('x-contact-test-turnstile-attempts'),
    persistenceAttempts: readEvidence('x-contact-test-persistence-attempts'),
    emailAttempts: readEvidence('x-contact-test-email-attempts'),
  };
  assert.equal(evidence.requestCorrelationMatches, 0, 'No contact_messages row may contain this request unique marker.');
  assert.equal(evidence.turnstileAttempts, 0, 'Honeypot request must not attempt Turnstile verification.');
  assert.equal(evidence.persistenceAttempts, 0, 'Honeypot request must not attempt contact persistence.');
  assert.equal(evidence.emailAttempts, 0, 'Honeypot request must not attempt email delivery.');

  console.log(JSON.stringify({
    route: 'Vite /api/contact proxy -> Wrangler local Worker -> disposable Supabase Edge Function',
    status: response.status,
    honeypot: true,
    sideEffectEvidence: evidence,
    assertions: 'no row matches this request UUID; Turnstile, persistence, and email attempt counters all zero; diagnostics absent without separate authorization',
    workerRuntime: 'Wrangler local runtime using the repository src/worker.ts',
    upstream: target.origin + target.pathname,
  }, null, 2));
} finally {
  if (vite) await vite.close();
  if (workerProcess && workerProcess.exitCode === null) {
    const signalWorkerTree = signal => {
      try {
        if (process.platform === 'win32') workerProcess.kill(signal);
        else process.kill(-workerProcess.pid, signal);
      } catch (error) {
        if (error.code !== 'ESRCH') throw error;
      }
    };
    const exited = once(workerProcess, 'exit').catch(() => {});
    signalWorkerTree('SIGTERM');
    await Promise.race([exited, delay(5000)]);
    if (workerProcess.exitCode === null) signalWorkerTree('SIGKILL');
  }
  await rm(tempDir, { recursive: true, force: true });
}
