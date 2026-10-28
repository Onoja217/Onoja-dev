import { expect, test } from '@playwright/test';

test('homepage renders the portfolio identity', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Onoja Monday Ojonugba' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Explore projects/i })).toBeVisible();
});

test('direct project URL renders the AIJE case study', async ({ page }) => {
  await page.goto('/projects/aije');
  await expect(page.getByRole('heading', { name: 'AIJE', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Current status' })).toBeVisible();
  await expect(page.getByText('In development.', { exact: false })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Source Code' })).toHaveAttribute(
    'href',
    'https://github.com/Onoja217/AIJE-Development-Roadmap',
  );
});

test('unknown project slug shows the not-found page', async ({ page }) => {
  await page.goto('/projects/this-project-does-not-exist');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});
