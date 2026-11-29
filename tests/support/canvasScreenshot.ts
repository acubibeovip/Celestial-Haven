import { createRequire } from 'node:module';
import { expect, type Locator } from '@playwright/test';

// Use the PNG decoder bundled with the pinned Playwright version.
const { PNG } = createRequire(import.meta.url)('playwright-core/lib/utilsBundle') as {
  PNG: { sync: { read(image: Buffer): { data: Buffer } } };
};

export async function expectCanvasContent(canvas: Locator, style?: string) {
  await expect(canvas).toBeVisible();
  await expect.poll(async () => {
    const image = await canvas.screenshot({ ...(style ? { style } : {}), type: 'png' });
    const { data } = PNG.sync.read(image);
    const colors = new Set<number>();
    for (let offset = 0; offset < data.length && colors.size < 4; offset += 4) {
      colors.add(data.readUInt32BE(offset));
    }
    return colors.size;
  }).toBeGreaterThanOrEqual(4);
}
