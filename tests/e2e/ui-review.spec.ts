import { expect, test } from '@playwright/test';
import { pauseMovementClock, walkThroughExit, walkToTile } from '../support/walkToTile';
import { startWorld } from './startWorld';

for (const touch of [false, true]) {
  test.describe(touch ? 'portrait UI review' : 'desktop UI review', () => {
    test.use(touch
      ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
      : { viewport: { width: 1280, height: 900 } });
    test('captures the HUD, Bag, Forge, Upgrade, Workbench, and Sleep', async ({ page, baseURL }, info) => {
      await page.clock.install();
      const { frame, errors } = await startWorld(page, baseURL, touch);
      const shot = (name: string) => page.screenshot({ path: info.outputPath(`ui-${name}.png`) });
      const show = async (name: string, key = 'e') => {
        await page.keyboard.press(key);
        const dialog = frame.getByRole('dialog', { name, exact: true });
        await expect(dialog).toBeVisible();
        return dialog;
      };
      await shot('hud');
      await show('Bag & Equipment', 'i');
      await shot('bag');
      await page.keyboard.press('Escape');
      await pauseMovementClock(page);
      await walkToTile(frame, 'map_starbrook_village', 26, 8, 50);
      await page.clock.resume();
      const forge = await show('Forge');
      await shot('forge');
      await forge.getByRole('tab', { name: 'Upgrade' }).click();
      await expect(forge.getByRole('heading', { name: 'Training Blade +0' })).toBeVisible();
      await shot('upgrade');
      await page.keyboard.press('Escape');
      await pauseMovementClock(page);
      await walkThroughExit(frame, 'ArrowRight', 'map_farm');
      await walkToTile(frame, 'map_farm', 5, 8, 50);
      await walkToTile(frame, 'map_farm', 5, 5, 50);
      await page.clock.resume();
      await show('Workbench');
      await shot('workbench');
      await page.keyboard.press('Escape');
      await pauseMovementClock(page);
      await walkToTile(frame, 'map_farm', 6, 5, 30);
      await page.clock.resume();
      await show('Sleep until tomorrow?');
      await shot('sleep');
      expect(errors).toEqual([]);
    });
  });
}
