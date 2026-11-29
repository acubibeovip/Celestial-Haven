import { expect, test } from '@playwright/test';
import { startWorld } from './startWorld';

for (const touch of [false, true]) {
  test.describe(touch ? 'mobile portrait Upgrade tab' : 'desktop Upgrade tab', () => {
    if (touch) test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

    test('Forge previews starter gear upgrade costs, stats and missing materials', async ({ page, baseURL }, info) => {
      const { frame, errors } = await startWorld(page, baseURL, touch);
      const prompt = frame.getByTestId('interaction-prompt');
      await page.keyboard.down('ArrowRight');
      try {
        await expect(prompt).toHaveText('E Forge');
      } finally {
        await page.keyboard.up('ArrowRight');
      }
      if (touch) await frame.getByRole('button', { name: 'Interact' }).tap();
      else await page.keyboard.press('e');
      const dialog = frame.getByRole('dialog', { name: 'Forge' });
      const craft = dialog.getByRole('tab', { name: 'Craft' });
      const upgrade = dialog.getByRole('tab', { name: 'Upgrade' });
      await expect(craft).toHaveAttribute('aria-selected', 'true');
      if (touch) await upgrade.tap();
      else {
        await page.keyboard.press('Tab');
        await expect(craft).toBeFocused();
        await page.keyboard.press('ArrowRight');
        await expect(upgrade).toBeFocused();
      }
      await expect(upgrade).toHaveAttribute('aria-selected', 'true');
      const panel = dialog.getByRole('tabpanel');
      await expect(panel.getByRole('heading', { level: 3 })).toHaveText(["Training Blade +0", "Traveler's Tunic +0"]);
      await expect(panel.getByText('Coins 100/20', { exact: true })).toHaveCount(2);
      await expect(panel.getByText('Copper Ingot 0/2 (short)')).toHaveCount(2);
      await expect(panel.getByText('Stone 0/2 (short)')).toHaveCount(2);
      await expect(panel.getByText('Power 15 → 16')).toBeVisible();
      await expect(panel.getByText('Missing items')).toHaveCount(2);
      for (const button of await panel.getByRole('button', { name: 'Upgrade' }).all()) {
        await expect(button).toBeDisabled();
        const size = await button.boundingBox();
        expect(size?.width).toBeGreaterThanOrEqual(44);
        expect(size?.height).toBeGreaterThanOrEqual(44);
      }

      await page.screenshot({ path: info.outputPath(touch ? 'upgrade-mobile.png' : 'upgrade-desktop.png') });
      expect(errors).toEqual([]);
    });
  });
}
