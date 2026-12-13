import { expect, test } from '@playwright/test';
import { phoneRules, settle } from './helpers';

// 6F Slice 8 (V-306), in its own spec at 390 px, paused: the weather words open the River sheet
// with its 30 days of bars and no plate on the bar while the river is low; test mode's Raise the
// river puts it over its banks, and the bar's plate reads Flood, opens the same sheet (pressed
// while open) and the flooded ground shows on the map. What the rows say in each state is the
// worker's test (riverview.test.ts).
test('the river plate and the River sheet, all while paused', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'smoke', 2);
  const panel = page.getByTestId('panel');
  const plate = page.getByTestId('river-plate');

  await expect(plate).toBeHidden();
  await page.getByTestId('sky').click();
  await expect(panel.locator('h2')).toHaveText('The river');
  await expect(panel.getByTestId('river-days').locator('i')).toHaveCount(30);
  await expect(panel).toContainText('none yet in this valley');
  expect(await phoneRules(page)).toEqual([]);
  await page.keyboard.press('Escape');

  // Test mode's tool, from any tile: the river rises 2.5 m at once.
  const canvas = page.getByTestId('game').locator('canvas');
  const box = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: box.width / 2 + 60, y: box.height / 2 + 60 } });
  await panel.getByRole('button', { name: 'Raise the river' }).click();
  await expect(plate).toHaveText('Flood');
  await plate.click();
  await expect(plate).toHaveAttribute('aria-pressed', 'true');
  await expect(panel).toContainText('over its banks');
  await expect(panel).toContainText('The newest river line');
  expect(await phoneRules(page)).toEqual([]);
  await page.screenshot({ path: 'test-results/river-sheet.png' });
  await page.keyboard.press('Escape');
  await expect(plate).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
});
