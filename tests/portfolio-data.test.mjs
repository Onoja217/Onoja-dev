// The personal Credly badge URL is unavailable; validate the official credential fallback instead.
import assert from 'node:assert/strict';
import test from 'node:test';
import { certifications, profile, projects } from '../src/data/portfolio.ts';

test('project slugs are unique and URL-safe', () => {
  const slugs = projects.map((project) => project.slug);
  assert.equal(new Set(slugs).size, slugs.length, 'project slugs must be unique');
  for (const slug of slugs) {
    assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, `invalid project slug: ${slug}`);
  }
});

test('projects have valid statuses and HTTPS source links', () => {
  const allowedStatuses = new Set(['live', 'in-development', 'pilot-validation']);
  for (const project of projects) {
    assert.ok(allowedStatuses.has(project.status), `unexpected status for ${project.title}`);
    assert.equal(new URL(project.repository).protocol, 'https:');
    if (project.website) assert.equal(new URL(project.website).protocol, 'https:');
  }
});

test('certification records have issuer details and secure verification links', () => {
  assert.ok(certifications.length > 0, 'at least one certification should be listed');
  for (const certification of certifications) {
    assert.ok(certification.title.trim());
    assert.ok(certification.issuer.trim());
    if (certification.link) assert.equal(new URL(certification.link).protocol, 'https:');
  }
});

test('professional profile links use HTTPS and the email is present', () => {
  assert.match(profile.email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/);
  assert.equal(new URL(profile.github).protocol, 'https:');
  assert.equal(new URL(profile.linkedin).protocol, 'https:');
});

test('AI Fundamentals certification uses an accurately labelled official fallback while personal Credly verification is unavailable', () => {
  const certification = certifications.find(
    (item) => item.title === 'Artificial Intelligence Fundamentals',
  );
  assert.ok(certification, 'AI Fundamentals certification should be listed');
  assert.equal(
    certification.link,
    'https://www.credly.com/org/ibm-skillsbuild/badge/artificial-intelligence-fundamentals',
  );
  assert.equal(certification.linkLabel, 'View official credential details');
  assert.ok(!certification.link.includes('/earner/earned/share/'));
});

test('Fresh Culture portfolio entry links to its deployed website and remains accurately marked in development', () => {
  const project = projects.find((item) => item.slug === 'fresh-culture-enterprises');
  assert.ok(project, 'Fresh Culture Enterprises should be listed');
  assert.equal(project.status, 'in-development');
  assert.equal(project.website, 'https://freshcultureenterprises.pages.dev/');
  assert.ok(project.technologies.includes('Supabase Auth'));
  assert.ok(project.technologies.includes('Supabase Storage'));
});
