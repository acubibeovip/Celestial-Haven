import { expect, test, type FrameLocator } from '@playwright/test';
import { pauseMovementClock, readFeet, walkThroughExit, walkToTile } from '../support/walkToTile';
import { startWorld } from './startWorld';

const map = (frame: FrameLocator) => frame.getByTestId('map-name');
const prompt = (frame: FrameLocator) => frame.getByTestId('interaction-prompt');
const day = (frame: FrameLocator) => frame.getByTestId('world-day');
const xp = (frame: FrameLocator) => frame.getByTestId('world-xp');
const toast = (frame: FrameLocator) => frame.getByTestId('world-toast');

test('T03/T04 gathers once by E, cancels sleep with Esc, then sleeps and gathers after respawn', async ({ page, baseURL }, info) => {
  test.setTimeout(50_000);
  await page.clock.install();
  const { frame, errors } = await startWorld(page, baseURL);
  await pauseMovementClock(page);
  await walkToTile(frame, 'map_starbrook_village', 24, 9, 30);
  await walkThroughExit(frame, 'ArrowLeft', 'map_whisperwood');
  await walkToTile(frame, 'map_whisperwood', 33, 12, 50);

  await page.keyboard.press('e');
  await expect(toast(frame)).toHaveText('+2 Oak Log · +4 XP');
  await expect(xp(frame)).toHaveText('Lv 1 · 4/100');
  await expect(prompt(frame)).toHaveText('Regrows in 1 day');
  await page.screenshot({ path: info.outputPath('world-interaction-desktop.png') });
  for (let i = 0; i < 10; i++) await page.keyboard.press('e');
  await expect(toast(frame)).toHaveText('Already gathered');
  await expect(xp(frame)).toHaveText('Lv 1 · 4/100');
  await expect(prompt(frame)).toHaveText('Regrows in 1 day');

  await walkThroughExit(frame, 'ArrowRight', 'map_starbrook_village');
  await walkToTile(frame, 'map_starbrook_village', 5, 8, 70);
  await walkThroughExit(frame, 'ArrowRight', 'map_farm');
  await walkToTile(frame, 'map_farm', 6, 8, 50);
  await walkToTile(frame, 'map_farm', 6, 5, 50);
  await expect(prompt(frame)).toHaveText('E Sleep');
  await page.clock.resume();
  await page.keyboard.press('e');
  const dialog = frame.getByRole('dialog', { name: 'Sleep until tomorrow?' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'No' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Yes' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.getByRole('button', { name: 'No' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(day(frame)).toHaveText('Day 1');
  await page.keyboard.press('e');
  await dialog.getByRole('button', { name: 'Yes' }).click();
  await expect(day(frame)).toHaveText('Day 2');
  await expect(toast(frame)).toHaveText('Day 2');

  await pauseMovementClock(page);
  await walkToTile(frame, 'map_farm', 6, 8, 50);
  await walkThroughExit(frame, 'ArrowLeft', 'map_starbrook_village');
  await walkToTile(frame, 'map_starbrook_village', 36, 9, 30);
  await walkThroughExit(frame, 'ArrowLeft', 'map_whisperwood');
  await walkToTile(frame, 'map_whisperwood', 33, 12, 50);
  await page.clock.resume();
  await page.keyboard.press('e');
  await expect(toast(frame)).toHaveText('+2 Oak Log · +4 XP');
  await expect(xp(frame)).toHaveText('Lv 1 · 8/100');
  expect(errors).toEqual([]);
});

test.describe('touch world interaction', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } });

  test('reveals the 56px Interact button only in range and gathers by touch', async ({ page, baseURL, context }, info) => {
    await page.clock.install();
    const { frame, errors } = await startWorld(page, baseURL, true);
    const action = frame.getByRole('button', { name: 'Interact' });
    await expect(action).toBeHidden();
    const joystick = frame.getByTestId('virtual-joystick');
    const bounds = await joystick.boundingBox();
    if (!bounds) throw new Error('Missing joystick.');
    const touch = await context.newCDPSession(page);
    const x = bounds.x + bounds.width / 2;
    const y = bounds.y + bounds.height / 2;
    async function drag(dx: number, dy: number, until: () => Promise<unknown>) {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      try {
        await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx, y: y + dy }] });
        await until();
      } finally {
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      }
    }
    try {
      await pauseMovementClock(page);
      await drag(0, 50, async () => {
        // Match the feet-box alignment used for the village's one-tile exit lane.
        for (let step = 0; step < 30 && (await readFeet(frame)).y < 9 * 32 + 21; step++) {
          await page.clock.runFor(32);
        }
        expect((await readFeet(frame)).tile).toBe('24,9');
      });
      await drag(-50, 0, async () => {
        for (let step = 0; step < 60 && (await readFeet(frame)).mapId === 'map_starbrook_village'; step++) {
          await page.clock.runFor(128);
        }
      });
      await page.clock.resume();
      await expect(map(frame)).toHaveText('Whisperwood');
      await expect(action).toBeHidden();
      await drag(-50, 0, () => expect(prompt(frame)).toHaveText('E Gather Oak Log'));
      const target = await action.boundingBox();
      expect(target?.width).toBeGreaterThanOrEqual(56);
      expect(target?.height).toBeGreaterThanOrEqual(56);
      await action.tap();
      await expect(toast(frame)).toHaveText('+2 Oak Log · +4 XP');
      await expect(xp(frame)).toHaveText('Lv 1 · 4/100');
      await expect(prompt(frame)).toHaveText('Regrows in 1 day');
      await page.screenshot({ path: info.outputPath('world-interaction-mobile.png') });
      await drag(50, 0, () => expect(action).toBeHidden());
    } finally {
      await touch.detach();
    }
    expect(errors).toEqual([]);
  });
});
