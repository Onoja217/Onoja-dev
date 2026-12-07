import { expect, test } from '@playwright/test';

async function installTurnstileStub(page) {
  await page.addInitScript(() => {
    window.turnstile = {
      render() { return 'playwright-test-widget'; },
      remove() {},
      reset() {},
    };
  });
}

test('homepage renders the portfolio identity and homepage metadata', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Onoja Monday Ojonugba', { exact: false }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: /I build software that solves real-world problems/i })).toBeVisible();
  await expect(page.getByRole('link', { name: /View projects/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Practical work. Thoughtful engineering.' })).toBeVisible();
  await expect(page.getByText('Backend systems & APIs', { exact: true })).toBeVisible();
  await expect(page).toHaveTitle('Onoja Monday Ojonugba | Software Engineer');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    /software engineering projects, Go, TypeScript, Python/i,
  );
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', /\/$/);
});

test('resume presents verified professional experience and education without invented dates', async ({ page }) => {
  await page.goto('/');
  const resume = page.locator('#resume');
  await expect(resume.getByRole('heading', { name: 'Experience & education' })).toBeVisible();
  await expect(resume.getByRole('heading', { name: 'Founder & Software Developer' })).toBeVisible();
  await expect(resume.getByText('Stonez Digital', { exact: true })).toBeVisible();
  await expect(resume.getByRole('heading', { name: 'National Certificate in Education (NCE)' })).toBeVisible();
  await expect(resume.getByText('Institution and completion date: to be confirmed.')).toBeVisible();
});

test('AI credential fallback label is consistent in certifications and resume sections', async ({ page }) => {
  await page.goto('/');
  const officialDetails = 'View official credential details';
  const credentialUrl = 'https://www.credly.com/org/ibm-skillsbuild/badge/artificial-intelligence-fundamentals';

  await expect(page.locator('#certifications').getByRole('link', { name: officialDetails })).toHaveAttribute('href', credentialUrl);
  await expect(page.locator('#resume').getByRole('link', { name: officialDetails })).toHaveAttribute('href', credentialUrl);
});

test('direct project URL renders the AIJE case study and project metadata', async ({ page }) => {
  await page.goto('/projects/aije');
  await expect(page.getByRole('heading', { name: 'AIJE', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Current status' })).toBeVisible();
  await expect(page.getByText('In development.', { exact: false })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Project Roadmap', exact: true })).toHaveAttribute(
    'href',
    'https://github.com/Onoja217/AIJE-Development-Roadmap',
  );
  await expect(page).toHaveTitle('AIJE | Onoja Monday Ojonugba');
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
    'content',
    /community-focused technology project/i,
  );
});

test('school management and Fresh Culture case studies show architecture and evidence', async ({ page }) => {
  await page.goto('/projects/school-management-platform');
  await expect(page.getByRole('heading', { name: 'System architecture flow' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Technical decisions' })).toBeVisible();
  await expect(page.getByText('Next.js 16 / React 19 web frontend on Cloudflare Workers', { exact: true })).toBeVisible();
  await expect(page.getByText('HTTPS requests to the Gin API hosted on Render (built with the Go 1.26 toolchain)', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'School content tenant-isolation test' })).toHaveAttribute('href', 'https://github.com/Stonez-Digital/user-management-app/blob/main/internal/service/school_content_service_test.go');
  await expect(page.getByRole('link', { name: /Go CI workflow/ })).toHaveAttribute('href', 'https://github.com/Stonez-Digital/user-management-app/blob/main/.github/workflows/go-test.yml');
  await expect(page.getByText(/Derive school context from the authenticated user/)).toBeVisible();
  await expect(page.getByText(/A focused school-content service test checks school-scoped reads/)).toBeVisible();

  await page.goto('/projects/fresh-culture-enterprises');
  await expect(page.getByRole('heading', { name: 'System architecture flows' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Public enquiry flow' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Proposal delivery flow' })).toBeVisible();
  await expect(page.getByText('Same-origin Cloudflare Pages Function receives the public submission', { exact: true })).toBeVisible();
  await expect(page.getByText('Supabase Edge Function verifies the user session and admin_users membership', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Technical decisions' })).toBeVisible();
  await expect(page.getByText(/Verify Turnstile server-side/)).toBeVisible();
  await expect(page.getByText(/oversized streamed bodies/)).toBeVisible();
});

test('unknown project slug shows the not-found page and metadata', async ({ page }) => {
  await page.goto('/projects/this-project-does-not-exist');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await expect(page).toHaveTitle('Page not found | Onoja Monday Ojonugba');
});

test('content remains visible when IntersectionObserver is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    delete (window).IntersectionObserver;
  });
  await page.goto('/');
  const revealSection = page.locator('.reveal').first();
  await expect(revealSection).toBeVisible();
  await expect(revealSection).toHaveCSS('opacity', '1');
});

test('homepage includes a decorative portrait backdrop that responds to scrolling', async ({ page }) => {
  await page.goto('/');
  const backdrop = page.getByTestId('scroll-portrait-backdrop');
  await expect(backdrop).toBeAttached();
  await expect(backdrop).toHaveAttribute('aria-hidden', 'true');
  await expect(backdrop.locator('img')).toHaveAttribute('src', '/profile-photo.jpg');
});

test('portrait backdrop remains visible in dark mode', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => {
    window.localStorage.setItem('portfolio-theme', 'dark');
  });
  await page.goto('/');
  const portrait = page.getByTestId('scroll-portrait-backdrop').locator('img');
  await expect(portrait).toBeVisible();
  await expect(portrait).toHaveCSS('filter', /brightness\(1\.22\)/);
  await expect.poll(async () => Number(await portrait.evaluate((image) => getComputedStyle(image).opacity))).toBeGreaterThan(0.2);
});

test('Android-sized viewport has no horizontal overflow and keeps navigation usable', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 873 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Toggle menu' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /I build software that solves real-world problems/i })).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    page: document.documentElement.scrollWidth,
  }));
  expect(dimensions.page).toBeLessThanOrEqual(dimensions.viewport);
  await page.getByRole('button', { name: 'Toggle menu' }).click();
  await expect(page.getByRole('banner').getByRole('link', { name: 'Projects', exact: true })).toBeVisible();
});

test('portrait remains visible in dark mode on a phone-sized viewport', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 873 });
  await page.addInitScript(() => {
    window.localStorage.setItem('portfolio-theme', 'dark');
  });
  await page.goto('/');
  const portrait = page.getByTestId('scroll-portrait-backdrop').locator('img');
  await expect(portrait).toHaveCSS('filter', /brightness\(1\.22\)/);
  const opacity = await portrait.evaluate((image) => Number(getComputedStyle(image).opacity));
  expect(opacity).toBeGreaterThan(0.2);
});


test('footer remains visible above the portrait backdrop at the end of the page', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 873 });
  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  await footer.scrollIntoViewIfNeeded();
  await expect(footer).toBeVisible();
  await expect(footer.getByText('Onoja Monday Ojonugba — Software Engineer')).toBeVisible();
  await expect(footer.getByText(/All rights reserved/)).toBeVisible();
  await expect(footer).toHaveCSS('z-index', '10');
});

test('project cards reference screenshot previews for all four selected projects', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const projectsSection = page.locator('#projects');
  await projectsSection.scrollIntoViewIfNeeded();

  const expected = [
    ['aije', 'AIJE'],
    ['school-management-platform', 'School Management Platform'],
    ['career-care-center', 'Career Care Center'],
    ['stonez-digital-platform', 'Stonez Digital Platform'],
  ];

  for (const [slug, title] of expected) {
    const gallery = page.getByTestId(`project-gallery-${slug}`);
    await expect(gallery).toBeVisible();
    const preview = page.getByTestId(`project-preview-${slug}`);
    await expect(preview).toHaveAttribute('src', `/project-previews/${slug}.png`);
    await expect(preview).toHaveAttribute('alt', `${title} website screenshot 01 of 06`);
    await expect(gallery.locator('img')).toHaveCount(12);
    for (const frame of ['02', '03', '04', '05', '06']) {
      await expect(gallery.locator(`img[src="/project-previews/${slug}-${frame}.png"]`).first()).toHaveCount(1);
    }
    await expect(projectsSection.getByRole('heading', { name: title, exact: true })).toBeVisible();
  }

  await expect(projectsSection.getByRole('link', { name: 'Open Career Care Center website' })).toHaveAttribute(
    'href',
    'https://careercarecenter.com.ng/',
  );
  await expect(projectsSection.getByRole('link', { name: 'Open Stonez Digital Platform website' })).toHaveAttribute(
    'href',
    'https://stonez-digital-platform.pages.dev/',
  );
});


test('project screenshot galleries animate continuously and respect reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const gallery = page.getByTestId('project-gallery-aije');
  await expect(gallery).toBeVisible();
  await expect(gallery.locator('.project-gallery__track')).toHaveCSS('animation-name', 'project-gallery-drift');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(gallery.locator('.project-gallery__track')).toHaveCSS('animation-name', 'none');
});

test('private project repositories are not presented as public source links', async ({ page }) => {
  await page.goto('/');
  const projectsSection = page.locator('#projects');
  await projectsSection.scrollIntoViewIfNeeded();

  for (const title of ['Career Care Center', 'Stonez Digital Platform']) {
    await expect(
      projectsSection.getByRole('link', { name: `Open ${title} source repository` }),
    ).toHaveCount(0);
  }
  await expect(projectsSection.getByText('Source not public').first()).toBeVisible();

  for (const slug of ['career-care-center', 'stonez-digital-platform']) {
    await page.goto(`/projects/${slug}`);
    await expect(page.getByText('Source code is not publicly accessible for this project.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Source Code' })).toHaveCount(0);
  }
});

test('dark-mode footer is visible on desktop and Android-sized mobile', async ({ page }, testInfo) => {
  for (const viewport of [
    { label: 'desktop', width: 1440, height: 1000 },
    { label: 'mobile', width: 393, height: 873 },
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.addInitScript(() => window.localStorage.setItem('portfolio-theme', 'dark'));
    await page.goto('/');
    // Reveal every scroll-animated section before taking a full-page screenshot.
    // Scrolling straight to the footer leaves off-screen .reveal elements at opacity: 0.
    const viewportHeight = page.viewportSize()?.height ?? 800;
    const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let top = 0; top < pageHeight; top += Math.floor(viewportHeight * 0.65)) {
      await page.evaluate((scrollTop) => window.scrollTo({ top: scrollTop, left: 0, behavior: 'instant' }), top);
      await page.waitForTimeout(80);
    }

    for (const sectionId of ['about', 'skills', 'projects', 'resume', 'github', 'contact']) {
      await expect(page.locator(`#${sectionId}`)).toBeVisible();
    }

    const footer = page.getByRole('contentinfo');
    await footer.scrollIntoViewIfNeeded();
    await expect(footer).toBeVisible();
    await expect(footer.getByText('Onoja Monday Ojonugba — Software Engineer')).toBeVisible();
    await expect(footer.getByText(/All rights reserved/)).toBeVisible();
    await expect(footer).toHaveCSS('z-index', '10');
    await page.screenshot({
      path: testInfo.outputPath(`visual-audit-footer-dark-${viewport.label}.png`),
      fullPage: true,
      animations: 'disabled',
    });
  }
});

test('browser pages load without JavaScript exceptions or console errors', async ({ page }) => {
  // Avoid calling Cloudflare's real challenge API with the CI-only dummy site key.
  await installTurnstileStub(page);
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));

  for (const path of [
    '/',
    '/projects/aije',
    '/projects/school-management-platform',
    '/projects/fresh-culture-enterprises',
    '/projects/career-care-center',
    '/projects/stonez-digital-platform',
  ]) {
    await page.goto(path);
    await expect(page.locator('body')).toBeVisible();
  }

  expect(pageErrors, 'uncaught browser exceptions').toEqual([]);
  expect(consoleErrors, 'browser console errors').toEqual([]);
});

test('contact form shows field validation errors without submitting a message', async ({ page }) => {
  // Keep this validation test independent of Cloudflare's external challenge service.
  await installTurnstileStub(page);
  await page.goto('/');
  const contact = page.locator('#contact');
  const form = contact.locator('form');
  // The secure submit button stays disabled until Turnstile is configured and a token is issued.
  // requestSubmit exercises the form's client-side validation handler without bypassing that UI gate.
  await form.evaluate((element) => element.requestSubmit());

  await expect(contact.getByText('Please enter your name.')).toBeVisible();
  await expect(contact.getByText('Please enter a valid email address.')).toBeVisible();
  await expect(contact.getByText('Please add a subject.')).toBeVisible();
  await expect(contact.getByText('Message must be at least 10 characters.')).toBeVisible();
  await expect(form.getByRole('alert').filter({ hasText: 'Secure verification could not load.' })).toHaveCount(0);
});

test('contact form explains Turnstile load failure and recovers when retried', async ({ page }) => {
  let scriptRequests = 0;
  await page.route('https://challenges.cloudflare.com/turnstile/**', async (route) => {
    scriptRequests += 1;
    if (scriptRequests === 1) {
      await route.abort();
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/javascript',
      body: `window.turnstile = {
        render(container, options) {
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = 'Complete test verification';
          button.addEventListener('click', () => options.callback('test-turnstile-token'));
          container.append(button);
          return 'test-widget';
        },
        remove() {},
        reset() {},
      };`,
    });
  });

  await page.goto('/');
  const contact = page.locator('#contact');
  await expect(contact.getByRole('alert').filter({ hasText: 'Secure verification could not load.' })).toBeVisible();
  await expect(contact.getByRole('button', { name: 'Retry verification' })).toBeVisible();

  await contact.getByRole('button', { name: 'Retry verification' }).click();
  await expect(contact.getByRole('button', { name: 'Complete test verification' })).toBeVisible();
  await contact.getByRole('button', { name: 'Complete test verification' }).click();
  await expect(contact.getByRole('button', { name: 'Send Message' })).toBeEnabled();
  expect(scriptRequests).toBe(2);
});

test('CV download is available from the hero and resume sections and serves a real PDF', async ({ page, request, baseURL }) => {
  await page.goto('/');
  const cvLinks = page.getByRole('link', { name: 'Download CV' });
  await expect(cvLinks).toHaveCount(2);
  for (const cvLink of await cvLinks.all()) {
    await expect(cvLink).toHaveAttribute('href', '/Onoja_Monday_Ojonugba_CV.pdf');
    await expect(cvLink).toHaveAttribute('download');
  }

  const resume = page.locator('#resume');
  await expect(resume.getByRole('heading', { name: 'Download the full CV' })).toBeVisible();
  await expect(resume.getByText(/Download the current PDF copy directly/)).toBeVisible();
  await expect(resume.getByRole('link', { name: 'Request my CV' })).toHaveCount(0);
  await expect(resume.locator('a[href^="mailto:"]')).toHaveCount(0);

  const response = await request.get(new URL('/Onoja_Monday_Ojonugba_CV.pdf', baseURL).toString());
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/pdf');
  const bytes = await response.body();
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
});

test('capture desktop and mobile visual-audit screenshots for the homepage and every project page', async ({ page }, testInfo) => {
  const projects = [
    ['aije', 'AIJE'],
    ['school-management-platform', 'School Management Platform'],
    ['fresh-culture-enterprises', 'Fresh Culture Enterprises'],
    ['career-care-center', 'Career Care Center'],
    ['stonez-digital-platform', 'Stonez Digital Platform'],
  ];
  const revealFullPage = async () => {
    const viewportHeight = page.viewportSize()?.height ?? 800;
    const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let top = 0; top < pageHeight; top += Math.floor(viewportHeight * 0.65)) {
      await page.evaluate((scrollTop) => window.scrollTo({ top: scrollTop, left: 0, behavior: 'instant' }), top);
      await page.waitForTimeout(80);
    }
    await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
    await page.waitForTimeout(200);
  };

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /I build software that solves real-world problems/i })).toBeVisible();
  await revealFullPage();
  await page.screenshot({
    path: testInfo.outputPath('visual-audit-homepage-desktop.png'),
    fullPage: true,
    animations: 'disabled',
  });

  await page.setViewportSize({ width: 393, height: 873 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /I build software that solves real-world problems/i })).toBeVisible();
  await revealFullPage();
  await page.screenshot({
    path: testInfo.outputPath('visual-audit-homepage-mobile.png'),
    fullPage: true,
    animations: 'disabled',
  });

  for (const [slug, title] of projects) {
    for (const viewport of [
      { label: 'desktop', width: 1440, height: 1000 },
      { label: 'mobile', width: 393, height: 873 },
    ]) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto(`/projects/${slug}`);
      await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
      await revealFullPage();
      await page.screenshot({
        path: testInfo.outputPath(`visual-audit-${slug}-${viewport.label}.png`),
        fullPage: true,
        animations: 'disabled',
      });
    }
  }
});
