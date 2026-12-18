import assert from 'node:assert/strict';
import test from 'node:test';
import { runPortfolioPreVerificationChecks } from '../supabase/functions/_shared/contact-security.ts';

const salt = 'test-rate-limit-salt-that-is-at-least-32-characters';
const clientIp = '203.0.113.25';

test('IP limit rejection prevents a Turnstile Siteverify call', async () => {
  const calls = [];
  let challengeCalls = 0;
  const result = await runPortfolioPreVerificationChecks(
    async (...args) => {
      calls.push(args);
      return { data: false, error: null };
    },
    salt,
    clientIp,
    async () => { challengeCalls += 1; return true; },
  );

  assert.deepEqual(result, { ok: false, reason: 'rate-limited' });
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].slice(1), [60, 5]);
  assert.equal(challengeCalls, 0);
});

test('aggregate limit rejection prevents a Turnstile Siteverify call', async () => {
  const calls = [];
  let challengeCalls = 0;
  const result = await runPortfolioPreVerificationChecks(
    async (...args) => {
      calls.push(args);
      return { data: calls.length === 1, error: null };
    },
    salt,
    clientIp,
    async () => { challengeCalls += 1; return true; },
  );

  assert.deepEqual(result, { ok: false, reason: 'rate-limited' });
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0].slice(1), [60, 5]);
  assert.deepEqual(calls[1].slice(1), [1, 20]);
  assert.equal(challengeCalls, 0);
});

test('the pre-verification aggregate guard is a short burst limit, not a long lockout', async () => {
  const calls = [];
  const result = await runPortfolioPreVerificationChecks(
    async (...args) => {
      calls.push(args);
      return { data: true, error: null };
    },
    salt,
    clientIp,
    async () => true,
  );

  assert.deepEqual(result, { ok: true });
  assert.deepEqual(calls.map((call) => call.slice(1)), [[60, 5], [1, 20]]);
});

test('Turnstile is called only after both IP and aggregate limits allow the request', async () => {
  const calls = [];
  let challengeCalls = 0;
  const result = await runPortfolioPreVerificationChecks(
    async (...args) => {
      calls.push(args);
      return { data: true, error: null };
    },
    salt,
    clientIp,
    async () => { challengeCalls += 1; return true; },
  );

  assert.deepEqual(result, { ok: true });
  assert.equal(calls.length, 2);
  assert.equal(challengeCalls, 1);
});

test('database errors fail closed without calling Turnstile', async () => {
  let challengeCalls = 0;
  const result = await runPortfolioPreVerificationChecks(
    async () => ({ data: null, error: new Error('database unavailable') }),
    salt,
    clientIp,
    async () => { challengeCalls += 1; return true; },
  );

  assert.deepEqual(result, { ok: false, reason: 'unavailable' });
  assert.equal(challengeCalls, 0);
});

test('failed Turnstile verification is rejected after both limits pass', async () => {
  const result = await runPortfolioPreVerificationChecks(
    async () => ({ data: true, error: null }),
    salt,
    clientIp,
    async () => false,
  );

  assert.deepEqual(result, { ok: false, reason: 'challenge-failed' });
});
