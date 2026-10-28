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
    // Remove the API entirely so the feature-detection fallback is exercised.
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
  await page.addInitScript(() => {
    document.documentElement.classList.add('dark');
  });
  await page.goto('/');
  const portrait = page.getByTestId('scroll-portrait-backdrop').locator('img');
  await expect(portrait).toBeVisible();
  await expect(portrait).toHaveCSS('opacity', '0.3');
  await expect(portrait).toHaveCSS('filter', /brightness\(1\.22\)/);
});
