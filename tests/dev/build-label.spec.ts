import { expect, test } from '@playwright/test';

test('development title shows dev', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Celestial Haven' })).toBeVisible();
  await expect(page.getByText('dev', { exact: true })).toBeVisible();
});
