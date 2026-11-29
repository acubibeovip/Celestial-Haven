import { expect, test, type FrameLocator, type Page } from '@playwright/test';
import { startWorld } from './startWorld';

type Direction = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';
type Hold = (direction: Direction, action: () => Promise<void>) => Promise<void>;

const mapLabel = (frame: FrameLocator) => frame.getByTestId('map-name');
const prompt = (frame: FrameLocator) => frame.getByTestId('interaction-prompt');
const xp = (frame: FrameLocator) => frame.getByTestId('world-xp');
const toast = (frame: FrameLocator) => frame.getByTestId('world-toast');
const interact = (frame: FrameLocator) => frame.getByRole('button', { name: 'Interact' });
function keyboardHold(page: Page): Hold {
  return async (direction, action) => {
    await page.keyboard.down(direction);
    try { await action(); } finally { await page.keyboard.up(direction); }
  };
}

async function followWorkbenchRoute(page: Page, frame: FrameLocator): Promise<void> {
  const hold = keyboardHold(page);
  const step = (direction: Direction, ms: number) => hold(direction, () => page.clock.runFor(ms));
  const enter = async (direction: Direction, destination: string) => {
    await hold(direction, async () => {
      for (let i = 0; i < 110 && (await mapLabel(frame).textContent()) !== destination; i++) {
        await page.clock.runFor(100);
      }
    });
    await expect(mapLabel(frame)).toHaveText(destination);
  };
  const gather = async (amount: number) => {
    await expect(prompt(frame)).toHaveText('E Gather Oak Log');
    await page.keyboard.press('e');
    await expect(xp(frame)).toHaveText(`Lv 1 · ${amount}/100`);
  };

  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 100));
  await step('ArrowDown', 250);
  await enter('ArrowLeft', 'Whisperwood');
  await step('ArrowLeft', 450);
  await gather(4);
  await step('ArrowLeft', 750);
  await gather(8);

  await enter('ArrowRight', 'Starbrook Village');
  await step('ArrowRight', 300);
  await step('ArrowUp', 250);
  await enter('ArrowRight', 'Farm');
  await step('ArrowRight', 450);
  await step('ArrowUp', 500);
  await expect(prompt(frame)).toHaveText('E Workbench');
  await page.clock.resume();
}

async function assertWorkbenchRow(dialog: ReturnType<FrameLocator['getByRole']>, have: number, preview: string) {
  const row = dialog.locator('ol > li').filter({ hasText: 'Plank ×1' });
  await expect(row.getByText(`Oak Log ${have}/2`, { exact: true })).toBeVisible();
  await expect(row.getByText(preview, { exact: true })).toBeVisible();
  const button = row.getByRole('button', { name: 'Craft' });
  await expect(button).toBeEnabled();
  const box = await button.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
  return button;
}

test('Workbench crafts Plank with first-time XP, refreshes counts, and gives movement back after Esc', async ({
  page, baseURL,
}, info) => {
  await page.clock.install();
  const { frame, errors } = await startWorld(page, baseURL);
  await followWorkbenchRoute(page, frame);
  await page.keyboard.press('e');
  const dialog = frame.getByRole('dialog', { name: 'Workbench' });
  await expect(dialog).toBeVisible();
  const craft = await assertWorkbenchRow(dialog, 4, '+30 XP first craft');
  const back = dialog.getByRole('button', { name: 'Back' });
  await expect(back).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(craft).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(back).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(craft).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(toast(frame)).toHaveText('Crafted Plank ×1 · +30 XP');
  await expect(xp(frame)).toHaveText('Lv 1 · 38/100');
  await expect(await assertWorkbenchRow(dialog, 2, '+10 XP')).toBeFocused();
  await page.screenshot({ path: info.outputPath('crafting-panel-desktop.png') });
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(prompt(frame)).toHaveText('E Workbench');
  await keyboardHold(page)('ArrowDown', async () => { await expect(prompt(frame)).toBeHidden(); });
  expect(errors).toEqual([]);
});

test('Forge lists only its nine recipes, all disabled with a missing-items reason', async ({ page, baseURL }) => {
  const { frame, errors } = await startWorld(page, baseURL);
  await keyboardHold(page)('ArrowRight', async () => {
    await expect(prompt(frame)).toHaveText('E Forge');
  });
  await page.keyboard.press('e');
  const dialog = frame.getByRole('dialog', { name: 'Forge' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading', { level: 3 })).toHaveText([
    'Copper Ingot ×1', 'Iron Ingot ×1', 'Starlite Ingot ×1', 'Ironheart Blade ×1', 'Ironwood Longbow ×1',
    'Prism Focus ×1', 'Starlite Edge ×1', 'Starlite Bow ×1', 'Starlite Focus ×1',
  ]);
  await expect(dialog.getByText('Missing items', { exact: true })).toHaveCount(9);
  await expect(dialog.getByText('Copper Ore 0/3 (short)')).toBeVisible();
  const buttons = await dialog.getByRole('button', { name: 'Craft' }).all();
  expect(buttons).toHaveLength(9);
  for (const button of buttons) await expect(button).toBeDisabled();
  expect(errors).toEqual([]);
});

test.describe('portrait touch crafting', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('opens the scrollable Workbench with Interact and crafts by tapping', async ({
    page, baseURL, context,
  }, info) => {
    await page.clock.install();
    const { frame, errors } = await startWorld(page, baseURL, true);
    const touch = await context.newCDPSession(page);
    try {
      await followWorkbenchRoute(page, frame);
      await interact(frame).tap();
      const dialog = frame.getByRole('dialog', { name: 'Workbench' });
      await expect(dialog).toBeVisible();
      expect(await dialog.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
      const bounds = await dialog.boundingBox();
      if (!bounds) throw new Error('Dialog bounds are missing.');
      const sx = bounds.x + bounds.width - 24;
      const sy = bounds.y + bounds.height * 0.7;
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: sx, y: sy }] });
      for (let step = 1; step <= 6; step++) {
        await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: sx, y: sy - step * 40 }] });
      }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect.poll(() => dialog.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
      await dialog.evaluate((element) => { element.scrollTop = 0; });
      await (await assertWorkbenchRow(dialog, 4, '+30 XP first craft')).tap();
      await expect(toast(frame)).toHaveText('Crafted Plank ×1 · +30 XP');
      await expect(xp(frame)).toHaveText('Lv 1 · 38/100');
      await assertWorkbenchRow(dialog, 2, '+10 XP');
      await page.screenshot({ path: info.outputPath('crafting-panel-mobile-portrait.png') });
    } finally {
      await touch.detach();
    }
    expect(errors).toEqual([]);
  });
});
