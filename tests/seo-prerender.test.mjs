import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { projects } from '../src/data/portfolio.ts';
import { prerenderProjectPages, renderHomeHtml, renderSitemap, SITE_ORIGIN } from '../scripts/prerender.mjs';

test('build generates crawlable project HTML with canonical-domain metadata', async () => {
  const temporaryDirectory = await mkdtemp(join(tmpdir(), 'onoja-seo-'));
  try {
    const template = [
      '<!doctype html>',
      '<html lang="en"><head><title>Homepage</title>',
      '<link rel="canonical" href="https://onoja-dev-portfolio.pages.dev/" />',
      '<meta name="description" content="Home description" />',
      '<meta property="og:type" content="website" />',
      '<meta property="og:title" content="Home title" />',
      '<meta property="og:description" content="Home description" />',
      '<meta property="og:url" content="https://onoja-dev-portfolio.pages.dev/" />',
      '<meta property="og:image" content="/og-cover.svg" />',
      '<meta name="twitter:card" content="summary_large_image" />',
      '<meta name="twitter:title" content="Home title" />',
      '<meta name="twitter:description" content="Home description" />',
      '<meta name="twitter:image" content="/og-cover.svg" />',
      '</head><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>'
    ].join(String.fromCharCode(10));
    await writeFile(join(temporaryDirectory, 'index.html'), template);
    const generated = await prerenderProjectPages(temporaryDirectory);
    assert.equal(generated.length, projects.length);
    const homepage = await readFile(join(temporaryDirectory, 'index.html'), 'utf8');
    assert.ok(homepage.includes('<h1>Onoja Monday Ojonugba</h1>'));
    assert.ok(homepage.includes('Software Engineer'));
    assert.ok(homepage.includes('practical software solutions'));
    assert.ok(homepage.includes('<link rel="canonical" href="' + SITE_ORIGIN + '/" />'));
    for (const project of projects) assert.ok(homepage.includes('/projects/' + project.slug));
    for (const project of projects) {
      const html = await readFile(join(temporaryDirectory, 'projects', project.slug, 'index.html'), 'utf8');
      const canonicalUrl = SITE_ORIGIN + '/projects/' + project.slug;
      assert.ok(html.includes('<title>' + project.title + ' | Onoja Monday Ojonugba</title>'));
      assert.ok(html.includes('<link rel="canonical" href="' + canonicalUrl + '" />'));
      assert.ok(html.includes('name="description" content="' + project.description.replaceAll('&', '&amp;') + '"'));
      assert.ok(html.includes('name="author" content="Onoja Monday Ojonugba"'));
      assert.ok(html.includes('property="og:type" content="website"'));
      assert.ok(html.includes('property="og:site_name" content="Onoja Monday Ojonugba"'));
      assert.ok(html.includes('property="og:locale" content="en_US"'));
      assert.ok(html.includes('property="og:title" content="' + project.title + ' | Onoja Monday Ojonugba"'));
      assert.ok(html.includes('property="og:url" content="' + canonicalUrl + '"'));
      assert.ok(html.includes('"@type":"CreativeWork"'));
      assert.ok(html.includes('"name":"' + project.title + '"'));
      for (const technology of project.technologies) assert.ok(html.includes(technology));
      assert.ok(html.includes('property="og:image" content="' + SITE_ORIGIN + '/og-cover.svg"'));
      assert.ok(html.includes('name="twitter:description" content="' + project.description.replaceAll('&', '&amp;') + '"'));
      assert.ok(html.includes('<h1>' + project.title + '</h1>'), 'static summary should be crawlable without JavaScript');
      assert.ok(html.includes('id="root"><main data-prerendered-summary="true">'));
      assert.ok(html.includes('/projects/' + project.slug));
      assert.ok(html.includes('src="/src/main.tsx"'), 'React app must still load on direct navigation');
    }
    const sitemap = await readFile(join(temporaryDirectory, 'sitemap.xml'), 'utf8');
    assert.ok(sitemap.includes('<loc>' + SITE_ORIGIN + '/</loc>'));
    for (const project of projects) assert.ok(sitemap.includes('<loc>' + SITE_ORIGIN + '/projects/' + project.slug + '</loc>'));
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
});

test('homepage prerender keeps crawlable identity and canonical URL', () => {
  const template = '<html><head><title>Original</title><link rel="canonical" href="https://old.example/" /></head><body><div id="root"></div></body></html>';
  const homepage = renderHomeHtml(template);
  assert.ok(homepage.includes('<h1>Onoja Monday Ojonugba</h1>'));
  assert.ok(homepage.includes('href="' + SITE_ORIGIN + '/"'));
  for (const project of projects) assert.ok(homepage.includes('/projects/' + project.slug));
});

test('sitemap uses canonical origin and includes homepage plus every project route', () => {
  const sitemap = renderSitemap(projects, new Date('2026-10-30T00:00:00.000Z'));
  assert.ok(sitemap.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(sitemap.includes('<lastmod>2026-10-30</lastmod>'));
  assert.equal((sitemap.match(/<url>/g) ?? []).length, projects.length + 1);
  assert.ok(!sitemap.includes('pages.dev'));
});
