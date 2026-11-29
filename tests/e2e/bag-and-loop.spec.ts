import { expect, test, type FrameLocator } from '@playwright/test';
import { pauseMovementClock, walkThroughExit, walkToTile } from '../support/walkToTile';
import { startWorld } from './startWorld';

const prompt = (frame: FrameLocator) => frame.getByTestId('interaction-prompt');
const bag = (frame: FrameLocator) => frame.getByRole('dialog', { name: 'Bag & Equipment' });

test('M2 loop mines, sleeps, crafts two ingots, upgrades and re-equips in one Peaceful game', async ({ page, baseURL }, info) => {
  test.setTimeout(150_000);
  await page.clock.install();
  const { frame, errors } = await startWorld(page, baseURL);
  const toast = frame.getByTestId('world-toast');
  const press = () => page.keyboard.press('e');

  async function mine(x: number, name: string) {
    await walkToTile(frame, 'map_crystal_hollow', x, 12, 100);
    await expect(prompt(frame)).toHaveText(`E Mine ${name}`);
    await press();
    await expect(toast).toHaveText(`+2 ${name} · +6 XP`);
  }

  await pauseMovementClock(page);
  await walkToTile(frame, 'map_starbrook_village', 24, 9, 30);
  await walkThroughExit(frame, 'ArrowLeft', 'map_whisperwood');
  await walkThroughExit(frame, 'ArrowLeft', 'map_crystal_hollow');
  await mine(33, 'Copper Ore');
  await mine(30, 'Coal');
  await mine(27, 'Stone');
  await mine(24, 'Copper Ore');
  await walkThroughExit(frame, 'ArrowRight', 'map_whisperwood');
  await walkThroughExit(frame, 'ArrowRight', 'map_starbrook_village');
  await walkToTile(frame, 'map_starbrook_village', 5, 8, 70);
  await walkThroughExit(frame, 'ArrowRight', 'map_farm');
  await walkToTile(frame, 'map_farm', 6, 8, 50);
  await walkToTile(frame, 'map_farm', 6, 5, 50);
  await expect(prompt(frame)).toHaveText('E Sleep');
  await page.clock.resume();
  await press();
  await frame.getByRole('dialog', { name: 'Sleep until tomorrow?' }).getByRole('button', { name: 'Yes' }).click();
  await expect(frame.getByTestId('world-day')).toHaveText('Day 2');

  await pauseMovementClock(page);
  await walkToTile(frame, 'map_farm', 6, 8, 50);
  await walkThroughExit(frame, 'ArrowLeft', 'map_starbrook_village');
  await walkToTile(frame, 'map_starbrook_village', 36, 9, 30);
  await walkThroughExit(frame, 'ArrowLeft', 'map_whisperwood');
  await walkThroughExit(frame, 'ArrowLeft', 'map_crystal_hollow');
  await mine(33, 'Copper Ore');
  await walkThroughExit(frame, 'ArrowRight', 'map_whisperwood');
  await walkThroughExit(frame, 'ArrowRight', 'map_starbrook_village');
  await walkToTile(frame, 'map_starbrook_village', 26, 9, 230);
  await expect(prompt(frame)).toHaveText('E Forge');
  await page.clock.resume();
  await press();
  const forge = frame.getByRole('dialog', { name: 'Forge' });
  const ingot = forge.locator('ol > li').filter({ hasText: 'Copper Ingot ×1' }).getByRole('button', { name: 'Craft' });
  await expect(ingot).toBeEnabled();
  await ingot.click();
  await expect(toast).toHaveText('Crafted Copper Ingot ×1 · +30 XP');
  await ingot.click();
  await expect(toast).toHaveText('Crafted Copper Ingot ×1 · +10 XP');
  await forge.getByRole('tab', { name: 'Upgrade' }).click();
  const blade = forge.locator('ol > li').filter({ hasText: 'Training Blade +0' });
  await blade.getByRole('button', { name: 'Upgrade' }).click();
  await expect(toast).toHaveText('Training Blade +1 · +15 XP');
  await expect(frame.getByTestId('world-xp')).toHaveText('Lv 1 · 85/100');
  await page.keyboard.press('Escape');
  await expect(forge).toBeHidden();

  await page.keyboard.press('i');
  const dialog = bag(frame);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Coins 80', { exact: true })).toBeVisible();
  await expect(dialog.getByText('Power 16', { exact: true })).toBeVisible();
  await expect(dialog.locator('.bag-grid')).not.toContainText(/Copper Ore|Coal|Stone|Copper Ingot/);
  await expect(dialog.locator('.bag-grid button')).toHaveCount(24);
  await dialog.getByRole('button', { name: 'Main hand · Training Blade +1' }).click();
  await dialog.getByRole('button', { name: 'Unequip', exact: true }).click();
  await expect(dialog.getByText('Power 12', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: '1. Training Blade +1', exact: true }).click();
  await dialog.getByRole('button', { name: 'Equip', exact: true }).click();
  await expect(dialog.getByText('Power 16', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Main hand · Training Blade +1' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('bag-panel-desktop.png') });
  expect(errors).toEqual([]);
});

for (const touch of [false, true]) {
  test.describe(touch ? 'portrait touch Bag' : 'desktop Bag', () => {
    if (touch) test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    test('moves a stack and explains why a material cannot be assigned to the hotbar', async ({ page, baseURL }, info) => {
      await page.clock.install();
      const { frame, errors } = await startWorld(page, baseURL, touch);
      await pauseMovementClock(page);
      await walkToTile(frame, 'map_starbrook_village', 24, 9, 30);
      await walkThroughExit(frame, 'ArrowLeft', 'map_whisperwood');
      await walkToTile(frame, 'map_whisperwood', 33, 12, 50);
      await expect(prompt(frame)).toHaveText('E Gather Oak Log');
      await page.keyboard.press('e');
      await expect(frame.getByTestId('world-toast')).toHaveText('+2 Oak Log · +4 XP');
      await page.clock.resume();
      const hudBag = frame.getByRole('button', { name: 'Bag', exact: true });
      const target = await hudBag.boundingBox();
      expect(target?.width).toBeGreaterThanOrEqual(44);
      expect(target?.height).toBeGreaterThanOrEqual(44);
      if (touch) await hudBag.tap();
      else await page.keyboard.press('i');
      const dialog = bag(frame);
      await expect(dialog.getByRole('button', { name: 'Back', exact: true })).toBeFocused();
      if (!touch) {
        await page.keyboard.press('ArrowDown');
        await expect(dialog.getByRole('button', { name: 'Main hand · Training Blade +0' })).toBeFocused();
      }
      const select = (name: string) => {
        const control = dialog.getByRole('button', { name, exact: true });
        return touch ? control.tap() : control.click();
      };
      await select('1. Oak Log ×2');
      await expect(dialog.getByRole('button', { name: 'Assign to hotbar 1' })).toBeDisabled();
      await expect(dialog.getByText('This item cannot be assigned to a hotbar slot.', { exact: true })).toHaveCount(4);
      await select('Move');
      await select('2. Empty');
      await expect(dialog.locator('.bag-grid').getByRole('button', { name: '1. Empty', exact: true })).toBeVisible();
      await expect(dialog.getByRole('button', { name: '2. Oak Log ×2', exact: true })).toBeVisible();
      for (const button of await dialog.getByRole('button').all()) {
        const bounds = await button.boundingBox();
        expect(bounds?.width).toBeGreaterThanOrEqual(44);
        expect(bounds?.height).toBeGreaterThanOrEqual(44);
      }
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      if (touch) {
        await expect(hudBag).toBeFocused();
        await hudBag.tap();
        await expect(dialog.getByRole('button', { name: '2. Oak Log ×2', exact: true })).toBeVisible();
        await page.screenshot({ path: info.outputPath('bag-panel-mobile.png') });
      }
      expect(errors).toEqual([]);
    });
  });
}
