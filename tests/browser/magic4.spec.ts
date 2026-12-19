import { expect, test } from '@playwright/test';
import { phoneRules, settle } from './helpers';

// P7 Slice 9 part 3 (V-364 q2, q5), in the alone lane (it jumps a month so a house stands), at
// 390 px, paused. Test mode's "Show the magic" wards the first house and lays a raised ox by its
// door: the map draws the carver's gilt mark over the door and the ox's sign in a dashed ring
// (secret), and the door tile's page names the sign. What each mark says is magicmarks.test.ts.
test('a ward mark and a raised beast by a door, on the map, while paused', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'anvil', 1);
  const game = page.getByTestId('game');
  await expect(game).toHaveAttribute('data-ward-marks', '0');
  await page.getByTestId('jump-open').click();
  await page.getByTestId('jump-month').click();
  await expect(page.getByTestId('jump-line')).toContainText('Jumping to');
  await expect(page.getByTestId('speed-0')).toHaveAttribute('aria-pressed', 'true', {
    timeout: 120_000,
  });
  await page.keyboard.press('Escape');
  const panel = page.getByTestId('panel');
  const canvas = game.locator('canvas');
  const box = (await canvas.boundingBox())!;
  const show = panel.getByRole('button', { name: 'Show the magic' });
  // Free ground for the order: the first tap whose page offers the test tools.
  for (const [dx, dy] of [
    [-150, -160],
    [150, -160],
    [-150, 100],
    [150, 100],
  ] as const) {
    await canvas.click({ position: { x: box.width / 2 + dx, y: box.height / 2 + dy } });
    if (await show.isVisible({ timeout: 1000 }).catch(() => false)) break;
    await page.keyboard.press('Escape');
  }
  const dark = Number((await game.getAttribute('data-dark-secret')) ?? 0);
  await show.click();
  await page.keyboard.press('Escape');
  await expect(game).toHaveAttribute('data-ward-marks', '1');
  await expect(game).toHaveAttribute('data-dark-secret', String(dark + 1));
  expect(await phoneRules(page)).toEqual([]);
  await page.screenshot({ path: 'test-results/magic-door.png' });
  expect(errors).toEqual([]);
});
