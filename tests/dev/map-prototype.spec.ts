import { expect, test } from '@playwright/test';
import { pauseMovementClock, positionCanvas, readFeet, walkToTile } from '../support/walkToTile';

test.use({ hasTouch: true });

test('captures both sprite cells with collision and feet overlays', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.clock.install();
  await page.goto('/?proto');
  const status = page.locator('.prototype-status');
  await expect(status).toHaveText('Cell 48 px · Feet 208, 216 · Grid on · Collision off · Box off');
  const stage = page.locator('.prototype-stage canvas');
  await expect(stage).toBeVisible();

  await page.keyboard.press('KeyG');
  await expect(status).toContainText('Grid off');
  await page.keyboard.press('KeyG');
  await page.keyboard.press('KeyC');
  await page.keyboard.press('KeyB');
  const overlays = 'Grid on · Collision on · Box on';
  await expect(status).toContainText(overlays);
  await page.screenshot({ path: testInfo.outputPath('map-prototype-cell-48.png') });
  await pauseMovementClock(page);
  const feetBeforeToggle = await readFeet(page);
  await page.keyboard.down('KeyS');
  try {
    // A movement step while S is held used to apply the WASD alias.
    await page.clock.runFor(64);
    expect(await readFeet(page)).toEqual(feetBeforeToggle);
  } finally {
    await page.keyboard.up('KeyS');
  }
  await page.clock.resume();
  await expect(status).toHaveText(`Cell 64 px · Feet 208, 216 · ${overlays}`);
  await page.screenshot({ path: testInfo.outputPath('map-prototype-cell-64.png') });

  await stage.click({ position: { x: 16, y: 16 } });
  await expect(status).toContainText('Feet 208, 216');
  await stage.click({ position: { x: 533, y: 180 } });
  await expect(status).toContainText('Feet 400, 216');
  await page.keyboard.press('KeyS');
  await expect(status).toContainText('Cell 48 px');
  await expect(page.getByTestId('virtual-joystick')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('map-prototype-touch-joystick.png') });
  expect(errors).toEqual([]);
});

test('keyboard movement walks four tiles and stops at a wall', async ({ page }) => {
  await page.clock.install();
  await page.goto('/?proto');
  const canvas = positionCanvas(page);
  await expect(canvas).toHaveAttribute('data-feet-tile', '6,6');
  await pauseMovementClock(page);
  await walkToTile(page, 'prototype', 10, 6, 60);
  await walkToTile(page, 'prototype', 13, 6, 40);
  await page.keyboard.down('ArrowRight');
  try {
    for (let step = 0; step < 20 && (await readFeet(page)).x < 438; step++) await page.clock.runFor(32);
    await expect(canvas).toHaveAttribute('data-feet-x', '438');
    await page.clock.runFor(100);
    await expect(canvas).toHaveAttribute('data-feet-x', '438');
  } finally {
    await page.keyboard.up('ArrowRight');
  }
});

test('touch drag on the joystick moves the hero', async ({ page }) => {
  await page.goto('/?proto');
  const joystick = page.getByTestId('virtual-joystick');
  const bounds = await joystick.boundingBox();
  if (!bounds) throw new Error('Joystick is not visible.');
  const centerX = bounds.x + bounds.width / 2;
  const centerY = bounds.y + bounds.height / 2;
  await joystick.dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch', clientX: centerX, clientY: centerY });
  await joystick.dispatchEvent('pointermove', { pointerId: 7, pointerType: 'touch', clientX: centerX + 48, clientY: centerY });
  try {
    await expect(positionCanvas(page)).toHaveAttribute('data-feet-tile', '7,6');
  } finally {
    await joystick.dispatchEvent('pointerup', { pointerId: 7, pointerType: 'touch', clientX: centerX + 48, clientY: centerY });
  }
});

test('hidden time does not move or catch up on resume', async ({ page }) => {
  await page.clock.install();
  await page.goto('/?proto');
  await expect(positionCanvas(page)).toHaveAttribute('data-feet-tile', '6,6');
  await pauseMovementClock(page);
  const before = await readFeet(page);
  const setHidden = (hidden: boolean) => page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', { configurable: true, value });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  await setHidden(true);
  await page.keyboard.down('ArrowRight');
  try {
    await page.clock.runFor(350);
    expect(await readFeet(page)).toEqual(before);
    await setHidden(false);
    await page.clock.fastForward(1000);
    expect(await readFeet(page)).toEqual(before);
  } finally {
    await page.keyboard.up('ArrowRight');
  }
  await walkToTile(page, 'prototype', 7, 6, 30);
});
