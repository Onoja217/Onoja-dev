import { chromium } from 'playwright';
import { mkdir, access } from 'node:fs/promises';
import path from 'node:path';

const outputDirectory = path.resolve('public/project-previews');
const targets = [
  {
    slug: 'aije',
    name: 'AIJE',
    url: 'https://aije-development-roadmap.pages.dev/',
  },
  {
    slug: 'school-management-platform',
    name: 'School Management Platform',
    url: 'https://stonez-school-management.onojamondayojonugba.workers.dev/',
  },
  {
    slug: 'career-care-center',
    name: 'Career Care Center',
    url: 'https://careercarecenter.com.ng/',
  },
  {
    slug: 'stonez-digital-platform',
    name: 'Stonez Digital Platform',
    url: 'https://stonez-digital-platform.pages.dev/',
  },
];

await mkdir(outputDirectory, { recursive: true });
const browser = await chromium.launch({ headless: true });
const captured = [];
const skipped = [];

try {
  for (const target of targets) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
      deviceScaleFactor: 1,
      colorScheme: 'light',
      reducedMotion: 'reduce',
    });

    try {
      const response = await page.goto(target.url, {
        waitUntil: 'domcontentloaded',
        timeout: 45_000,
      });

      if (!response || response.status() >= 400) {
        throw new Error(`HTTP response ${response?.status() ?? 'unavailable'}`);
      }

      await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => {});
      await page.waitForTimeout(1_200);

      const pageInfo = await page.evaluate(() => ({
        title: document.title,
        text: (document.body?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      }));

      if (pageInfo.text.length < 35) {
        throw new Error('The page did not render enough visible text to verify a useful preview.');
      }

      if (/just a moment|attention required|checking your browser|access denied/i.test(pageInfo.title + ' ' + pageInfo.text.slice(0, 300))) {
        throw new Error('The site returned an access challenge instead of its normal page.');
      }

      // Public landing pages can prefill demo or personal credentials. Never publish form values in a preview.
      await page.evaluate(() => {
        for (const field of document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]), textarea')) {
          if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
            field.value = '';
            field.dispatchEvent(new Event('input', { bubbles: true }));
            field.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
      });
      await page.waitForTimeout(250);

      const outputPath = path.join(outputDirectory, `${target.slug}.png`);
      await page.screenshot({
        path: outputPath,
        type: 'png',
        animations: 'disabled',
        caret: 'hide',
        fullPage: false,
      });

      captured.push({ name: target.name, title: pageInfo.title, outputPath });
      console.log(`Captured ${target.name}: ${pageInfo.title} -> ${outputPath}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      skipped.push({ name: target.name, url: target.url, message });
      console.warn(`Skipped ${target.name}: ${message}`);
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}

const existing = [];
for (const target of targets) {
  try {
    await access(path.join(outputDirectory, `${target.slug}.png`));
    existing.push(target.slug);
  } catch {
    // No screenshot exists yet for this project.
  }
}

console.log(`Project previews captured: ${captured.length}/${targets.length}; available files: ${existing.length}/${targets.length}.`);
if (skipped.length) {
  console.log('Sites not captured this run:');
  for (const item of skipped) console.log(`- ${item.name} (${item.url}): ${item.message}`);
}

if (existing.length === 0) {
  throw new Error('No project previews are available. Fix the site/network issues before publishing screenshots.');
}
