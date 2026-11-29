import { expect, test, type FrameLocator, type Page } from '@playwright/test';
import { startWorld } from './startWorld';

type Direction = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';
const prompt = (frame: FrameLocator) => frame.getByTestId('interaction-prompt');
const bag = (frame: FrameLocator) => frame.getByRole('dialog', { name: 'Bag & Equipment' });

function navigation(page: Page, frame: FrameLocator) {
  async function hold(key: Direction, action: () => Promise<void>) {
    await page.keyboard.down(key);
    try { await action(); } finally { await page.keyboard.up(key); }
  }
  return {
    step: (key: Direction, ms: number) => hold(key, () => page.clock.runFor(ms)),
    async until(key: Direction, target: ReturnType<FrameLocator['locator']>, name: string) {
      let elapsed = 0;
      await hold(key, async () => {
        while (elapsed < 10400 && await target.textContent() !== name) {
          await page.clock.runFor(80);
          elapsed += 80;
        }
      });
      await expect(target).toHaveText(name);
    },
    async enter(key: Direction, name: string) {
      await this.until(key, frame.getByTestId('map-name'), name);
    },
  };
}

test('M2 loop mines, sleeps, crafts two ingots, upgrades and re-equips in one Peaceful game', async ({ page, baseURL }, info) => {
  test.setTimeout(150_000);
  await page.clock.install();
  const { frame, errors } = await startWorld(page, baseURL);
  const nav = navigation(page, frame);
  const toast = frame.getByTestId('world-toast');
  const press = () => page.keyboard.press('e');
  const pause = async () => page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 100));

  async function mine(name: string) {
    await nav.until('ArrowLeft', prompt(frame), `E Mine ${name}`);
    await press();
    await expect(toast).toHaveText(`+2 ${name} · +6 XP`);
  }

  await pause();
  await nav.step('ArrowDown', 250);
  await nav.enter('ArrowLeft', 'Whisperwood');
  await nav.enter('ArrowLeft', 'Crystal Hollow');
  await mine('Copper Ore');
  await mine('Coal');
  await mine('Stone');
  await mine('Copper Ore');
  await nav.enter('ArrowRight', 'Whisperwood');
  await nav.enter('ArrowRight', 'Starbrook Village');
  await nav.step('ArrowRight', 400);
  await nav.step('ArrowUp', 250);
  await nav.enter('ArrowRight', 'Farm');
  await nav.step('ArrowRight', 700);
  await nav.until('ArrowUp', prompt(frame), 'E Sleep');
  await page.clock.resume();
  await press();
  await frame.getByRole('dialog', { name: 'Sleep until tomorrow?' }).getByRole('button', { name: 'Yes' }).click();
  await expect(frame.getByTestId('world-day')).toHaveText('Day 2');

  await pause();
  // The prompt disappears at row 7. Continue south to the middle of the row 8 exit lane.
  await nav.until('ArrowDown', prompt(frame), '');
  await nav.step('ArrowDown', 375);
  await nav.enter('ArrowLeft', 'Starbrook Village');
  await nav.step('ArrowDown', 250);
  await nav.enter('ArrowLeft', 'Whisperwood');
  await nav.enter('ArrowLeft', 'Crystal Hollow');
  await mine('Copper Ore');
  await nav.enter('ArrowRight', 'Whisperwood');
  await nav.enter('ArrowRight', 'Starbrook Village');
  await nav.until('ArrowRight', prompt(frame), 'E Forge');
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
      const nav = navigation(page, frame);
      await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 100));
      await nav.step('ArrowDown', 250);
      await nav.enter('ArrowLeft', 'Whisperwood');
      await nav.until('ArrowLeft', prompt(frame), 'E Gather Oak Log');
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
      if (touch) await page.screenshot({ path: info.outputPath('bag-panel-mobile.png') });
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      if (touch) await expect(hudBag).toBeFocused();
      expect(errors).toEqual([]);
    });
  });
}
