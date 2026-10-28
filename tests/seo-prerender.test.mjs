import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { projects } from '../src/data/portfolio.ts';
import { prerenderProjectPages } from '../scripts/prerender.mjs';

test('build generates crawlable, project-specific metadata and direct-route HTML', async () => {
  const temporaryDirectory = await mkdtemp(join(tmpdir(), 'onoja-seo-'));
  try {
    await mkdir(temporaryDirectory, { recursive: true });
    await writeFile(join(temporaryDirectory, 'index.html'), `<!doctype html>
<html lang="en"><head><title>Homepage</title>
<meta name="description" content="Home description" />
<meta property="og:type" content="website" />
<meta property="og:title" content="Home title" />
<meta property="og:description" content="Home description" />
<meta property="og:image" content="/og-cover.svg" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="Home title" />
<meta name="twitter:description" content="Home description" />
<meta name="twitter:image" content="/og-cover.svg" />
</head><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>`);
    const generated = await prerenderProjectPages(temporaryDirectory);
    assert.equal(generated.length, projects.length);

    for (const project of projects) {
      const routeFile = join(temporaryDirectory, 'projects', project.slug, 'index.html');
      const html = await readFile(routeFile, 'utf8');
      assert.match(html, new RegExp(`<title>${project.title.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')} \\| Onoja Monday Ojonugba</title>`));
      assert.ok(html.includes(`name="description" content="${project.description.replaceAll('&', '&amp;')}"`));
      assert.ok(html.includes(`property="og:title" content="${project.title} | Onoja Monday Ojonugba"`));
      assert.ok(html.includes(`name="twitter:description" content="${project.description.replaceAll('&', '&amp;')}"`));
      assert.ok(html.includes(`<h1>${project.title}</h1>`), 'static summary should be crawlable without JavaScript');
      assert.ok(html.includes('id="root"><main data-prerendered-summary="true">'));
      assert.ok(html.includes(`/projects/${project.slug}`));
      assert.ok(html.includes('src="/src/main.tsx"'), 'the React app must still load on direct navigation');
    }
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
});
