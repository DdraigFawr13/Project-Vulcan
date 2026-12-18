import { expect, test } from '@playwright/test';
import { phoneRules, settle } from './helpers';

// P7 Slice 9 part 2 (V-364 defaults), in its own spec at 390 px, paused. Test mode lays a finished
// stone circle at the tapped tile and a called rain ("Show the magic"): the tile's page names the
// circle and what it does near it, the weather words name the caller, and the River sheet they
// open has the call's line with why?. What each row says is the worker's test (magictile.test.ts).
test('a stone circle on its tile page and a called rain, while paused', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'anvil', 1);
  const panel = page.getByTestId('panel');
  const canvas = page.getByTestId('game').locator('canvas');
  const box = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: box.width / 2 - 60, y: box.height / 2 - 120 } });
  await panel.getByRole('button', { name: 'Show the magic' }).click();

  await expect(panel.getByTestId('magic-head')).toHaveText('the Stone Circle');
  await expect(panel.getByTestId('magic-rows')).toContainText('an hour of lessons counts twice');
  // Raised and Calls (the rain called) each have why?.
  await expect(panel.getByTestId('magic-rows').getByRole('button', { name: 'why?' })).toHaveCount(
    2,
  );
  await panel.getByTestId('magic-rows').scrollIntoViewIfNeeded();
  expect(await phoneRules(page)).toEqual([]);
  await page.screenshot({ path: 'test-results/magic-circle.png' });
  await page.keyboard.press('Escape');

  const sky = page.getByText(/called by /);
  await expect(sky).toHaveCount(1);
  await sky.click();
  await expect(panel).toContainText('Called today');
  await panel.getByText('Called today').scrollIntoViewIfNeeded();
  expect(await phoneRules(page)).toEqual([]);
  await page.screenshot({ path: 'test-results/magic-rain.png' });
  expect(errors).toEqual([]);
});
