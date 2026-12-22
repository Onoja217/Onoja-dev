import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const config = readFileSync(new URL('../supabase/config.toml', import.meta.url), 'utf8');

test('only the portfolio contact function bypasses Supabase gateway JWT verification', () => {
  const sections = config.split(/(?=^\[)/m).filter((section) => /^\[functions\./m.test(section));
  const contactSection = sections.find((section) => section.startsWith('[functions.portfolio-contact-notification]'));
  assert.ok(contactSection, 'portfolio-contact-notification must have an explicit function config');
  assert.match(contactSection, /^verify_jwt\s*=\s*false\s*$/m);
  assert.equal(sections.length, 1, 'do not disable gateway JWT verification for unrelated functions');
});
