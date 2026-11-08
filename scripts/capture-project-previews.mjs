import { chromium } from 'playwright';
import { mkdir, open, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const outputDirectory = path.resolve('public/project-previews');
const frameCount = 6;
const viewportProfiles = [
  { width: 1440, height: 1000, label: 'desktop-wide', scrollProgress: 0 },
  { width: 1280, height: 900, label: 'desktop', scrollProgress: 0.22 },
  { width: 1024, height: 768, label: 'tablet-landscape', scrollProgress: 0.42 },
  { width: 768, height: 1024, label: 'tablet-portrait', scrollProgress: 0.58 },
  { width: 430, height: 932, label: 'mobile', scrollProgress: 0.72 },
  { width: 390, height: 844, label: 'mobile-compact', scrollProgress: 1 },
];
const targets = [
  { slug: 'aije', name: 'AIJE', url: 'https://aije-development-roadmap.pages.dev/' },
  { slug: 'school-management-platform', name: 'School Management Platform', url: 'https://app.stonezdigital.com.ng/' },
  { slug: 'career-care-center', name: 'Career Care Center', url: 'https://careercarecenter.com.ng/' },
  { slug: 'stonez-digital-platform', name: 'Stonez Digital Platform', url: 'https://stonez-digital-platform.pages.dev/' },
  { slug: 'fresh-culture-enterprises', name: 'Fresh Culture Enterprises', url: 'https://freshcultureenterprises.pages.dev/' },
];

const rendererMaxAttempts = 6;
const rendererMinimumSpacingMs = 3_000;
const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
let lastRendererRequestAt = 0;

function retryDelayMs(response, attempt) {
  const retryAfter = response?.headers.get('retry-after');
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1_000, 60_000);
    const retryDate = Date.parse(retryAfter);
    if (Number.isFinite(retryDate)) return Math.min(Math.max(0, retryDate - Date.now()), 60_000);
  }
  return Math.min(2_000 * (2 ** (attempt - 1)), 30_000);
}

async function renderSchoolPreview(token, rendererUrl, profileIndex) {
  for (let attempt = 1; attempt <= rendererMaxAttempts; attempt += 1) {
    const spacing = rendererMinimumSpacingMs - (Date.now() - lastRendererRequestAt);
    if (spacing > 0) await sleep(spacing);

    let response;
    try {
      lastRendererRequestAt = Date.now();
      response = await fetch(`${rendererUrl}/render`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ profile: profileIndex }),
        signal: AbortSignal.timeout(120_000),
      });
    } catch (error) {
      if (attempt === rendererMaxAttempts) throw error;
      const delay = retryDelayMs(null, attempt);
      console.warn(`School preview renderer request failed (attempt ${attempt}/${rendererMaxAttempts}); retrying in ${delay}ms: ${error instanceof Error ? error.message : String(error)}`);
      await sleep(delay);
      continue;
    }

    if (response.ok) return response;

    const detail = (await response.text()).slice(0, 500);
    const retryable = response.status === 408 || response.status === 425 || response.status === 429 || response.status >= 500;
    if (!retryable || attempt === rendererMaxAttempts) {
      throw new Error(`Cloudflare Browser Run returned HTTP ${response.status}: ${detail}`);
    }

    const delay = retryDelayMs(response, attempt);
    console.warn(`School preview renderer returned HTTP ${response.status} (attempt ${attempt}/${rendererMaxAttempts}); retrying in ${delay}ms. ${detail}`);
    await sleep(delay);
  }

  throw new Error('Cloudflare Browser Run exhausted its retry attempts.');
}

await mkdir(outputDirectory, { recursive: true });

// Remove old frames first so a failed capture cannot leave stale or empty files in the gallery.
const expectedPreviewPaths = targets.flatMap(({ slug }) =>
  Array.from({ length: frameCount }, (_, index) =>
    path.join(
      outputDirectory,
      index === 0 ? `${slug}.png` : `${slug}-${String(index + 1).padStart(2, '0')}.png`,
    ),
  ),
);
for (const previewPath of expectedPreviewPaths) await rm(previewPath, { force: true });

const browser = await chromium.launch({ headless: true });
const captured = [];
const skipped = [];

try {
  for (const target of targets) {
    if (target.slug === 'school-management-platform') {
      try {
        const token = process.env.PREVIEW_RENDERER_OIDC_TOKEN;
        const rendererUrl = process.env.PREVIEW_RENDERER_URL;
        if (!token || !rendererUrl) {
          throw new Error('The authenticated Cloudflare Browser Run renderer is not configured.');
        }

        for (let index = 0; index < viewportProfiles.length; index += 1) {
          const profile = viewportProfiles[index];
          const response = await renderSchoolPreview(token, rendererUrl, index);

          const contentType = response.headers.get('content-type') ?? '';
          const image = Buffer.from(await response.arrayBuffer());
          const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
          if (!contentType.includes('image/png') || image.length < 1024 || !image.subarray(0, 8).equals(pngSignature)) {
            throw new Error('The authenticated renderer did not return a valid PNG screenshot.');
          }

          const fileName = index === 0
            ? `${target.slug}.png`
            : `${target.slug}-${String(index + 1).padStart(2, '0')}.png`;
          const outputPath = path.join(outputDirectory, fileName);
          await writeFile(outputPath, image);

          captured.push({
            name: target.name,
            frame: index + 1,
            viewport: profile.label,
            title: 'Cloudflare Browser Run',
            outputPath,
          });
          console.log(`Captured ${target.name} screen ${index + 1}/${frameCount} (${profile.label}) via authenticated Cloudflare Browser Run.`);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        skipped.push({ name: target.name, url: target.url, message });
        console.warn(`Skipped ${target.name}: ${message}`);
      }
      continue;
    }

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
        const status = response?.status() ?? 'unavailable';
        const headers = response ? await response.allHeaders() : {};
        const body = response ? (await response.text().catch(() => '')).replace(/\\s+/g, ' ').slice(0, 500) : '';
        console.error(`HTTP diagnostic for ${target.name}: ${JSON.stringify({
          status,
          server: headers.server ?? null,
          cfRay: headers['cf-ray'] ?? null,
          cfMitigated: headers['cf-mitigated'] ?? null,
          contentType: headers['content-type'] ?? null,
          body,
        })}`);
        throw new Error(`HTTP response ${status}`);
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

      // Clear controlled form fields through Playwright so framework state is updated too.
      // Refuse to publish a screenshot if any editable text field still contains a value.
      const editableTextFields = page.locator(
        'input[type="text"]:not([disabled]):not([readonly]), input[type="email"]:not([disabled]):not([readonly]), input[type="password"]:not([disabled]):not([readonly]), input[type="search"]:not([disabled]):not([readonly]), input[type="tel"]:not([disabled]):not([readonly]), input[type="url"]:not([disabled]):not([readonly]), input:not([type]):not([disabled]):not([readonly]), textarea:not([disabled]):not([readonly])',
      );
      const fieldCount = await editableTextFields.count();
      for (let index = 0; index < fieldCount; index += 1) {
        await editableTextFields.nth(index).fill('');
      }

      const remainingValues = [];
      for (let index = 0; index < fieldCount; index += 1) {
        const field = editableTextFields.nth(index);
        if ((await field.inputValue()).trim()) {
          remainingValues.push((await field.getAttribute('type')) ?? 'text');
        }
      }
      if (remainingValues.length) {
        throw new Error(
          `Refusing to capture public previews while editable fields contain values: ${remainingValues.join(', ')}`,
        );
      }

      // Avoid making example placeholders look like default credentials in public screenshots.
      for (let index = 0; index < fieldCount; index += 1) {
        await editableTextFields
          .nth(index)
          .evaluate((field) => field.setAttribute('placeholder', ''));
      }

      // Capture the actual site at several responsive breakpoints and scroll positions.
      // This also keeps the gallery varied when a product's landing page fits in one viewport.
      for (let index = 0; index < viewportProfiles.length; index += 1) {
        const profile = viewportProfiles[index];
        await page.setViewportSize({ width: profile.width, height: profile.height });
        await page.waitForTimeout(250);

        const maxScroll = await page.evaluate(() =>
          Math.max(0, document.documentElement.scrollHeight - window.innerHeight),
        );
        const scrollTop = Math.round(maxScroll * profile.scrollProgress);
        await page.evaluate((top) => window.scrollTo({ top, left: 0, behavior: 'instant' }), scrollTop);
        await page.waitForTimeout(350);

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

        captured.push({
          name: target.name,
          frame: index + 1,
          viewport: profile.label,
          title: pageInfo.title,
          outputPath,
        });
        console.log(`Captured ${target.name} screen ${index + 1}/${frameCount} (${profile.label}): ${outputPath}`);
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
      const filePath = path.join(outputDirectory, fileName);
      const fileInfo = await stat(filePath);
      if (fileInfo.size < 1024) continue;

      const handle = await open(filePath, 'r');
      const signature = Buffer.alloc(8);
      try {
        await handle.read(signature, 0, signature.length, 0);
      } finally {
        await handle.close();
      }

      const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      if (!signature.equals(pngSignature)) continue;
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
