import { expect, type Page } from '@playwright/test';
import { openMenu } from './openMenu';

export async function startWorld(page: Page, baseURL: string | undefined, touch = false) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { frame, errors } = await openMenu(page, baseURL);
  const press = async (name: string) => {
    const button = frame.getByRole('button', { name, exact: true });
    if (touch) await button.tap();
    else await button.click();
  };
  await press('New Game');
  await press('Storm Monk');
  const peaceful = frame.getByRole('radio', { name: 'Peaceful' });
  if (touch) await peaceful.tap();
  else await peaceful.check();
  await press('Confirm');
  await expect(frame.getByTestId('map-name')).toHaveText('Starbrook Village');
  await expect(frame.getByTestId('world-day')).toHaveText('Day 1');
  await expect(frame.getByTestId('world-xp')).toHaveText('Lv 1 · 0/100');
  return { frame, errors };
}
