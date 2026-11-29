import { expect, type FrameLocator, type Page } from '@playwright/test';
import { openMenu } from './openMenu';

export async function startWorld(page: Page, baseURL: string | undefined, touch = false) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { frame, errors } = await openMenu(page, baseURL);
  await startWorldFromTitle(frame, touch);
  return { frame, errors };
}

async function startWorldFromTitle(frame: FrameLocator, touch: boolean): Promise<void> {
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
}

export async function walkOfflineToFarm(page: Page, frame: FrameLocator): Promise<void> {
  const context = page.context();
  await context.route('**/*', (route) => route.abort());
  await context.setOffline(true);
  await startWorldFromTitle(frame, false);
  await page.keyboard.down('ArrowRight');
  try {
    await expect(frame.getByTestId('map-name')).toHaveText('Farm', { timeout: 10_000 });
  } finally {
    await page.keyboard.up('ArrowRight');
  }
}
