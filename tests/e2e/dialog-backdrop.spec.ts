import { expect, test, type FrameLocator, type Page } from '@playwright/test';
import { pauseMovementClock, readFeet, walkThroughExit, walkToTile } from '../support/walkToTile';
import { startWorld } from './startWorld';

const dialogs = [
  { name: 'Forge', close: 'Back', openKey: 'e', prompt: 'E Forge' },
  { name: 'Bag & Equipment', close: 'Back', openKey: 'i', prompt: null },
  { name: 'Sleep until tomorrow?', close: 'No', openKey: 'e', prompt: 'E Sleep' },
] as const;

async function positionForDialog(page: Page, frame: FrameLocator, name: string) {
  if (name === 'Bag & Equipment') return;
  await pauseMovementClock(page);
  if (name === 'Forge') {
    await walkToTile(frame, 'map_starbrook_village', 26, 8, 40);
  } else {
    await walkThroughExit(frame, 'ArrowRight', 'map_farm');
    await walkToTile(frame, 'map_farm', 6, 8, 40);
    await walkToTile(frame, 'map_farm', 6, 5, 40);
  }
  await page.clock.resume();
}

for (const touch of [false, true]) {
  test.describe(touch ? 'touch backdrop' : 'desktop backdrop', () => {
    if (touch) test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

    for (const spec of dialogs) {
      test(`${spec.name} dismisses from the backdrop and preserves world state`, async ({ page, baseURL, context }) => {
        await page.clock.install();
        const { frame, errors } = await startWorld(page, baseURL, touch);
        await positionForDialog(page, frame, spec.name);
        if (spec.prompt) await expect(frame.getByTestId('interaction-prompt')).toHaveText(spec.prompt);
        const opener = spec.openKey === 'i' ? frame.getByRole('button', { name: 'Bag', exact: true })
          : touch ? frame.getByRole('button', { name: 'Interact', exact: true }) : frame.locator('#game');
        const dialog = frame.getByRole('dialog', { name: spec.name });
        const close = dialog.getByRole('button', { name: spec.close, exact: true });
        const state = async () => ({
          feet: await readFeet(frame),
          day: await frame.getByTestId('world-day').textContent(),
          xp: await frame.getByTestId('world-xp').textContent(),
          toast: await frame.getByTestId('world-toast').textContent(),
        });

        async function open() {
          if (touch) await opener.tap();
          else {
            await opener.focus();
            await page.keyboard.press(spec.openKey);
          }
          await expect(dialog).toBeVisible();
          await expect(close).toBeFocused();
        }

        const before = await state();
        await open();
        if (touch && spec.name === 'Forge') {
          await dialog.getByRole('tab', { name: 'Upgrade' }).tap();
          await expect(dialog.getByRole('heading', { name: 'Training Blade +0' })).toBeVisible();
        }
        const bounds = await dialog.boundingBox();
        if (!bounds || bounds.x <= 6) throw new Error('Expected a backdrop to the left of the dialog');
        const inside = { x: bounds.x + bounds.width / 2, y: bounds.y + 8 };
        const outside = { x: 4, y: inside.y };

        if (touch) {
          const cdp = await context.newCDPSession(page);
          try {
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [inside] });
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [outside] });
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          } finally {
            await cdp.detach();
          }
        } else {
          await page.mouse.move(inside.x, inside.y);
          await page.mouse.down();
          await page.mouse.move(outside.x, outside.y);
          await page.mouse.up();
        }
        await expect(dialog).toBeVisible();
        // Observe only the closing gesture. Sleep is mounted inside the world,
        // so its ordinary dialog input can bubble there while it remains open.
        const world = frame.locator('#game');
        await world.evaluate((element) => {
          for (const type of ['pointerdown', 'pointerup', 'click']) {
            element.addEventListener(type, () => { element.dataset.backdropEvent = type; }, { once: true });
          }
        });
        if (touch) await page.touchscreen.tap(outside.x, outside.y);
        else await page.mouse.click(outside.x, outside.y);
        await expect(dialog).toBeHidden();
        await expect(opener).toBeFocused();
        await expect(world).not.toHaveAttribute('data-backdrop-event');
        expect(await state()).toEqual(before);

        await open();
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(opener).toBeFocused();
        await open();
        if (touch) await close.tap();
        else await close.click();
        await expect(dialog).toBeHidden();
        await expect(opener).toBeFocused();
        expect(await state()).toEqual(before);
        expect(errors).toEqual([]);
      });
    }
  });
}
