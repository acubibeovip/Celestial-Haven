import { expect, type FrameLocator, type Page } from '@playwright/test';
import { spawnPosition } from '../../src/domain/world/movement';

type Surface = FrameLocator | Page;

export function positionCanvas(frame: Surface) {
  return frame.locator('canvas[data-map-id]');
}

export async function readFeet(frame: Surface) {
  return positionCanvas(frame).evaluate((element) => ({
    mapId: element.dataset.mapId,
    x: Number(element.dataset.feetX),
    y: Number(element.dataset.feetY),
    tile: element.dataset.feetTile,
  }));
}

type Direction = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

type Feet = Awaited<ReturnType<typeof readFeet>>;

async function moveUntil(
  frame: Surface, budget: number, next: (position: Feet) => Direction | undefined, goal: string, stepMs = 48,
) {
  const page = positionCanvas(frame).page();
  let held: Direction | undefined;
  let last: Feet | undefined;
  try {
    for (let step = 0; step < budget; step++) {
      last = await readFeet(frame);
      const direction = next(last);
      if (!direction) return;
      if (direction !== held) {
        if (held) await page.keyboard.up(held);
        held = direction;
        await page.keyboard.down(held);
      }
      await page.clock.runFor(stepMs);
    }
    last = await readFeet(frame);
    if (!next(last)) return;
  } finally {
    if (held) await page.keyboard.up(held);
  }
  throw new Error(`Movement budget exhausted reaching ${goal}. Last position ${JSON.stringify(last)}`);
}

export async function pauseMovementClock(page: Page) {
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 100));
}

/** Walk an unobstructed segment using the paused Playwright clock. Use waypoints around obstacles. */
export async function walkToTile(frame: Surface, mapId: string, x: number, y: number, budget: number) {
  const target = spawnPosition(x, y);
  await moveUntil(frame, budget, (position) => {
    if (position.mapId !== mapId) throw new Error(`Expected ${mapId}. Last position ${JSON.stringify(position)}`);
    const dx = target.x - position.x;
    const dy = target.y - position.y;
    // Leave space for the feet box before turning into a one-tile lane.
    if (Math.abs(dx) > 4) return dx > 0 ? 'ArrowRight' : 'ArrowLeft';
    if (Math.abs(dy) > 4) return dy > 0 ? 'ArrowDown' : 'ArrowUp';
    return undefined;
  }, `${mapId} (${x},${y})`);
  await expect(positionCanvas(frame)).toHaveAttribute('data-feet-tile', `${x},${y}`);
}

export async function walkThroughExit(frame: FrameLocator, direction: Direction, mapId: string) {
  await moveUntil(frame, 80, (position) => position.mapId === mapId ? undefined : direction, mapId, 160);
}
