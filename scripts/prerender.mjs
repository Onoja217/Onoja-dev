import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { projects, profile } from '../src/data/portfolio.ts';

export const SITE_ORIGIN = 'https://onoja.is-a.dev';
const SITE_NAME = 'Onoja Monday Ojonugba';

function escapeHtml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function setMeta(html, attribute, key, content) {
  const marker = attribute + '="' + key + '"';
  let cursor = 0;
  while ((cursor = html.indexOf('<meta', cursor)) !== -1) {
    const end = html.indexOf('>', cursor);
    if (end === -1) break;
    const tag = html.slice(cursor, end + 1);
    if (tag.includes(marker)) {
      const escapedContent = escapeHtml(content);
      const contentPattern = new RegExp('content="[^"]*"');
      if (contentPattern.test(tag)) {
        return html.slice(0, cursor) + tag.replace(contentPattern, 'content="' + escapedContent + '"') + html.slice(end + 1);
      }
      return html.slice(0, end) + ' content="' + escapedContent + '"' + html.slice(end);
    }
    cursor = end + 1;
  }
  return html.replace('</head>', '  <meta ' + attribute + '="' + key + '" content="' + escapeHtml(content) + '" />' + String.fromCharCode(10) + '  </head>');
}

function setCanonical(html, url) {
  const escapedUrl = escapeHtml(url);
  const canonical = '<link rel="canonical" href="' + escapedUrl + '" />';
  if (/<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/.test(html)) {
    return html.replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/, canonical);
  }
  return html.replace('</head>', '  ' + canonical + String.fromCharCode(10) + '  </head>');
}

function setTitle(html, title) {
  const safeTitle = escapeHtml(title);
  const start = html.indexOf('<title>');
  if (start !== -1) {
    const end = html.indexOf('</title>', start);
    if (end !== -1) return html.slice(0, start) + '<title>' + safeTitle + '</title>' + html.slice(end + 8);
  }
  return html.replace('</head>', '  <title>' + safeTitle + '</title>' + String.fromCharCode(10) + '  </head>');
}

function addCrawlableSummary(html, title, description, linksHtml = '<p><a href="/">View all projects</a></p>') {
  const root = '<div id="root"></div>';
  const rootFallback = '<main data-prerendered-summary="true"><h1>' + escapeHtml(title) + '</h1><p>' + escapeHtml(description) + '</p>' + linksHtml + '</main>';
  if (!html.includes(root)) throw new Error('Expected an empty React root in the Vite HTML template');
  return html.replace(root, '<div id="root">' + rootFallback + '</div>');
}

export function renderHomeHtml(template) {
  const links = '<nav aria-label="Project links"><ul>' + projects.map((project) =>
    '<li><a href="/projects/' + escapeHtml(project.slug) + '">' + escapeHtml(project.title) + '</a></li>'
  ).join('') + '</ul></nav>';
  let html = setTitle(template, SITE_NAME + ' | Software Engineer');
  html = setCanonical(html, SITE_ORIGIN + '/');
  return addCrawlableSummary(html, profile.name, profile.headline + '. ' + profile.summary, links);
}

export function renderProjectHtml(template, project) {
  const title = project.title + ' | ' + SITE_NAME;
  const description = project.description;
  const url = SITE_ORIGIN + '/projects/' + project.slug;
  let html = setTitle(template, title);
  html = setCanonical(html, url);
  html = setMeta(html, 'name', 'description', description);
  html = setMeta(html, 'name', 'author', SITE_NAME);
  html = setMeta(html, 'property', 'og:type', 'website');
  html = setMeta(html, 'property', 'og:site_name', SITE_NAME);
  html = setMeta(html, 'property', 'og:locale', 'en_US');
  html = setMeta(html, 'property', 'og:title', title);
  html = setMeta(html, 'property', 'og:description', description);
  html = setMeta(html, 'property', 'og:url', url);
  html = setMeta(html, 'property', 'og:image', SITE_ORIGIN + '/og-cover.svg');
  html = setMeta(html, 'name', 'twitter:card', 'summary_large_image');
  html = setMeta(html, 'name', 'twitter:title', title);
  html = setMeta(html, 'name', 'twitter:description', description);
  html = setMeta(html, 'name', 'twitter:image', SITE_ORIGIN + '/og-cover.svg');
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    '@id': url + '#project',
    name: project.title,
    description,
    url,
    creator: {
      '@type': 'Person',
      name: SITE_NAME,
      url: SITE_ORIGIN + '/',
    },
    about: project.technologies,
  };
  const jsonLd = JSON.stringify(structuredData).replaceAll('<', '\\u003c');
  html = html.replace('</head>', '  <script type="application/ld+json">' + jsonLd + '</script>\\n  </head>');
  return addCrawlableSummary(html, project.title, description);
}

export function renderSitemap(projectList, lastModified = new Date()) {
  const date = lastModified.toISOString().slice(0, 10);
  const urls = [
    { path: '/', priority: '1.0' },
    ...projectList.map((project) => ({ path: '/projects/' + project.slug, priority: '0.8' })),
  ];
  const entries = urls.map(({ path, priority }) =>
    '  <url><loc>' + SITE_ORIGIN + path + '</loc><lastmod>' + date + '</lastmod><changefreq>monthly</changefreq><priority>' + priority + '</priority></url>'
  );
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + entries.join('\n') + '\n</urlset>\n';
}

export async function prerenderProjectPages(outputDirectory) {
  const root = resolve(outputDirectory);
  const template = await readFile(join(root, 'index.html'), 'utf8');
  const generated = [];
  await writeFile(join(root, 'index.html'), renderHomeHtml(template), 'utf8');
  for (const project of projects) {
    const outputPath = join(root, 'projects', project.slug, 'index.html');
    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, renderProjectHtml(template, project), 'utf8');
    generated.push(outputPath);
  }
  await writeFile(join(root, 'sitemap.xml'), renderSitemap(projects), 'utf8');
  return generated;
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : '';
if (invokedPath === fileURLToPath(import.meta.url)) {
  const outputDirectory = process.argv[2] || 'dist';
  const generated = await prerenderProjectPages(outputDirectory);
  console.log('Generated crawlable homepage, ' + generated.length + ' project routes, and sitemap.xml');
  for (const path of generated) console.log('- ' + path);
}
