import { expect, test } from '@playwright/test';

test('homepage renders the portfolio identity and homepage metadata', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Onoja Monday Ojonugba' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Explore projects/i })).toBeVisible();
  await expect(page).toHaveTitle('Onoja Monday Ojonugba | Software Engineer');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    /software engineering projects, Go, TypeScript, Python/i,
  );
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', /\/$/);
});

test('direct project URL renders the AIJE case study and project metadata', async ({ page }) => {
  await page.goto('/projects/aije');
  await expect(page.getByRole('heading', { name: 'AIJE', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Current status' })).toBeVisible();
  await expect(page.getByText('In development.', { exact: false })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Source Code' })).toHaveAttribute(
    'href',
    'https://github.com/Onoja217/AIJE-Development-Roadmap',
  );
  await expect(page).toHaveTitle('AIJE | Onoja Monday Ojonugba');
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
    'content',
    /community-focused technology project/i,
  );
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
  const opacity = await portrait.evaluate((image) => Number(getComputedStyle(image).opacity));
  expect(opacity).toBeGreaterThan(0.2);
  await expect(portrait).toHaveCSS('filter', /brightness\(1\.22\)/);
});

test('Android-sized viewport has no horizontal overflow and keeps navigation usable', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 873 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Toggle menu' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Onoja Monday Ojonugba' })).toBeVisible();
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
  const opacity = await portrait.evaluate((image) => Number(getComputedStyle(image).opacity));
  expect(opacity).toBeGreaterThan(0.2);
  await expect(portrait).toHaveCSS('filter', /brightness\(1\.22\)/);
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
    const preview = page.getByTestId(`project-preview-${slug}`);
    await expect(preview).toHaveAttribute('src', `/project-previews/${slug}.png`);
    await expect(preview).toHaveAttribute('alt', `Screenshot preview of the ${title} website`);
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
