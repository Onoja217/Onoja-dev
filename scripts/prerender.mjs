import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { projects } from '../src/data/portfolio.ts';

const SITE_ORIGIN = 'https://onoja-dev-portfolio.pages.dev';
const SITE_NAME = 'Onoja Monday Ojonugba';

function escapeHtml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function setMeta(html, attribute, key, content) {
  const tagPattern = new RegExp('<meta\\\\b(?=[^>]*\\\\b' + attribute + '=["\\']' + key + '["\\'])[^>]*>', 'i');
  const existing = html.match(tagPattern);
  const escapedContent = escapeHtml(content);
  if (existing) {
    const updated = existing[0].replace(/\\bcontent=(["'])[^"']*\\1/i, 'content="' + escapedContent + '"');
    if (updated === existing[0] && !/\\bcontent=/i.test(existing[0])) {
      return html.replace(existing[0], existing[0].replace(/\\s*\\/?>$/, '') + ' content="' + escapedContent + '" />');
    }
    return html.replace(existing[0], updated);
  }
  return html.replace('</head>', '  <meta ' + attribute + '="' + key + '" content="' + escapedContent + '" />\\n  </head>');
}

function setTitle(html, title) {
  const safeTitle = escapeHtml(title);
  if (html.includes('<title>')) return html.replace(/<title>[\\s\\S]*?<\\/title>/i, '<title>' + safeTitle + '</title>');
  return html.replace('</head>', '  <title>' + safeTitle + '</title>\\n  </head>');
}

function addCrawlableSummary(html, title, description) {
  const rootFallback = '<main data-prerendered-summary="true"><h1>' + escapeHtml(title) + '</h1><p>' + escapeHtml(description) + '</p><p><a href="/">View all projects</a></p></main>';
  if (!html.includes('<div id="root"></div>')) throw new Error('Expected an empty React root in the Vite HTML template');
  return html.replace('<div id="root"></div>', '<div id="root">' + rootFallback + '</div>');
}

export function renderProjectHtml(template, project) {
  const title = project.title + ' | ' + SITE_NAME;
  const description = project.description;
  const url = SITE_ORIGIN + '/projects/' + project.slug;
  let html = setTitle(template, title);
  html = setMeta(html, 'name', 'description', description);
  html = setMeta(html, 'property', 'og:type', 'article');
  html = setMeta(html, 'property', 'og:title', title);
  html = setMeta(html, 'property', 'og:description', description);
  html = setMeta(html, 'property', 'og:url', url);
  html = setMeta(html, 'property', 'og:image', SITE_ORIGIN + '/og-cover.svg');
  html = setMeta(html, 'name', 'twitter:card', 'summary_large_image');
  html = setMeta(html, 'name', 'twitter:title', title);
  html = setMeta(html, 'name', 'twitter:description', description);
  html = setMeta(html, 'name', 'twitter:image', SITE_ORIGIN + '/og-cover.svg');
  return addCrawlableSummary(html, project.title, description);
}

export async function prerenderProjectPages(outputDirectory) {
  const root = resolve(outputDirectory);
  const template = await readFile(join(root, 'index.html'), 'utf8');
  const generated = [];
  for (const project of projects) {
    const outputPath = join(root, 'projects', project.slug, 'index.html');
    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, renderProjectHtml(template, project), 'utf8');
    generated.push(outputPath);
  }
  return generated;
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : '';
if (invokedPath === fileURLToPath(import.meta.url)) {
  const outputDirectory = process.argv[2] || 'dist';
  const generated = await prerenderProjectPages(outputDirectory);
  console.log('Generated crawlable HTML for ' + generated.length + ' project routes:');
  for (const path of generated) console.log('- ' + path);
}
