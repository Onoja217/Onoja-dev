import { chromium } from 'playwright';
import { mkdir, access } from 'node:fs/promises';
import path from 'node:path';

const outputDirectory = path.resolve('public/project-previews');
const frameCount = 6;
const targets = [
  { slug: 'aije', name: 'AIJE', url: 'https://aije-development-roadmap.pages.dev/' },
  { slug: 'school-management-platform', name: 'School Management Platform', url: 'https://stonez-school-management.onojamondayojonugba.workers.dev/' },
  { slug: 'career-care-center', name: 'Career Care Center', url: 'https://careercarecenter.com.ng/' },
  { slug: 'stonez-digital-platform', name: 'Stonez Digital Platform', url: 'https://stonez-digital-platform.pages.dev/' },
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
      await page.waitForTimeout(1_000);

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

      // Never publish values that may have been prefilled into public/demo forms.
      await page.evaluate(() => {
        for (const field of document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]), textarea')) {
          if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
            field.value = '';
            field.dispatchEvent(new Event('input', { bubbles: true }));
            field.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
      });

      // Use the page's actual scrollable content to capture a sequence of distinct viewport views.
      const maxScroll = await page.evaluate(() =>
        Math.max(0, document.documentElement.scrollHeight - window.innerHeight),
      );
      const positions = Array.from({ length: frameCount }, (_, index) =>
        Math.round(maxScroll * index / (frameCount - 1)),
      );

      for (let index = 0; index < positions.length; index += 1) {
        await page.evaluate((top) => window.scrollTo({ top, left: 0, behavior: 'instant' }), positions[index]);
        await page.waitForTimeout(index === 0 ? 350 : 500);

        const fileName = index === 0
          ? `${target.slug}.png`
          : `${target.slug}-${String(index + 1).padStart(2, '0')}.png`;
        const outputPath = path.join(outputDirectory, fileName);

        await page.screenshot({
          path: outputPath,
          type: 'png',
          animations: 'disabled',
          caret: 'hide',
          fullPage: false,
        });

        captured.push({ name: target.name, frame: index + 1, title: pageInfo.title, outputPath });
        console.log(`Captured ${target.name} screen ${index + 1}/${frameCount}: ${outputPath}`);
      }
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

const available = [];
for (const target of targets) {
  let frames = 0;
  for (let index = 1; index <= frameCount; index += 1) {
    const fileName = index === 1
      ? `${target.slug}.png`
      : `${target.slug}-${String(index).padStart(2, '0')}.png`;
    try {
      await access(path.join(outputDirectory, fileName));
      frames += 1;
    } catch {
      // A screenshot may not exist if the target site failed to render.
    }
  }
  available.push({ name: target.name, slug: target.slug, frames });
}

console.log(`Captured ${captured.length} screenshots across ${targets.length} projects.`);
for (const item of available) console.log(`- ${item.name}: ${item.frames}/${frameCount} screenshots available.`);
if (skipped.length) {
  console.log('Sites with capture errors:');
  for (const item of skipped) console.log(`- ${item.name} (${item.url}): ${item.message}`);
}

// Require all six frames for every project before publishing the gallery set.
const incomplete = available.filter((item) => item.frames < frameCount);
if (incomplete.length === targets.length) {
  throw new Error('No usable project screenshot galleries were captured.');
}
if (incomplete.length) {
  throw new Error(`Screenshot gallery incomplete for: ${incomplete.map((item) => item.name).join(', ')}. Refusing to publish a partial set.`);
}
