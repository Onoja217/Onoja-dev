import assert from 'node:assert/strict';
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
const disposableProjectRef = 'lftcsnanwsiwbzbwfouy';

if (!endpoint || !publishableKey || !secret) {
  throw new Error('Set the disposable CONTACT_REPLAY_TEST_URL, CONTACT_REPLAY_TEST_PUBLISHABLE_KEY, and CONTACT_REPLAY_TEST_HMAC_SECRET.');
}
const target = new URL(endpoint);
assert.equal(target.protocol, 'https:', 'Local proxy integration must use HTTPS upstream.');
assert.equal(target.hostname, disposableProjectRef + '.supabase.co', 'Local proxy integration is restricted to the disposable Supabase project.');
assert.equal(target.pathname, '/functions/v1/portfolio-contact-notification');
assert.ok(secret.length >= 32);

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
  const body = JSON.stringify({ website: 'local-vite-worker-integration-honeypot' });
  const response = await fetch(origin + '/api/contact', {
    method: 'POST',
    headers: {
      Origin: origin,
      'Content-Type': 'application/json',
      // The Worker forwards this only for explicitly enabled loopback development.
      'x-contact-test-observability': secret,
    },
    body,
    signal: AbortSignal.timeout(20000),
  });
  const responseBody = await response.json();
  assert.equal(response.status, 200, 'Vite -> Wrangler Worker -> disposable Edge Function should return HTTP 200. Response: ' + JSON.stringify(responseBody));
  assert.equal(responseBody.success, true, 'The honeypot request should be accepted without contact side effects.');

  const readEvidence = name => {
    const raw = response.headers.get(name);
    assert.notEqual(raw, null, `Missing runtime side-effect evidence header: ${name}`);
    const value = Number(raw);
    assert.ok(Number.isSafeInteger(value) && value >= 0, `Invalid runtime side-effect evidence: ${name}`);
    return value;
  };
  const evidence = {
    contactCountBefore: readEvidence('x-contact-test-contact-count-before'),
    contactCountAfter: readEvidence('x-contact-test-contact-count-after'),
    turnstileCalls: readEvidence('x-contact-test-turnstile-calls'),
    persistenceCalls: readEvidence('x-contact-test-persistence-calls'),
    emailCalls: readEvidence('x-contact-test-email-calls'),
  };
  assert.equal(evidence.contactCountAfter, evidence.contactCountBefore, 'Honeypot request must not create a contact_messages row.');
  assert.equal(evidence.turnstileCalls, 0, 'Honeypot request must not invoke Turnstile verification.');
  assert.equal(evidence.persistenceCalls, 0, 'Honeypot request must not invoke contact persistence.');
  assert.equal(evidence.emailCalls, 0, 'Honeypot request must not invoke email delivery.');

  console.log(JSON.stringify({
    route: 'Vite /api/contact proxy -> Wrangler local Worker -> disposable Supabase Edge Function',
    status: response.status,
    honeypot: true,
    sideEffectEvidence: evidence,
    assertions: 'contact_messages count unchanged; Turnstile, persistence, and email call counters all zero',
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
