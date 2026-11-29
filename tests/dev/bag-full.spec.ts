import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test('full bag shows Bag full and disables Unequip', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/tests/dev/fixtures/full-bag.html');
  await page.getByRole('button', { name: 'Bag', exact: true }).tap();
  const dialog = page.getByRole('dialog', { name: 'Bag & Equipment' });
  await expect(dialog.locator('.bag-grid button')).toHaveCount(24);
  await expect(dialog.locator('.bag-grid button').filter({ hasText: 'Oak Log ×1' })).toHaveCount(24);
  await dialog.getByRole('button', { name: 'Main hand · Training Blade +0' }).tap();
  await expect(dialog.getByRole('button', { name: 'Unequip' })).toBeDisabled();
  await expect(dialog.getByText('Bag full', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
