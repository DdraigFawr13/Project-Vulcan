import { expect, test } from '@playwright/test';
import { clickMap, phoneRules, settle } from './helpers';

// P8 Slice 3 part 4 (V-378 q1), in its own spec at 390 px, paused. A real fight waits on a hungry
// pack by night, so test mode lays one ("Show a fight") at the tapped tile: two stand, the wolf
// three tiles off, a third runs for the green, and blood lies where a wolf fight was. The map then
// marks the fight (`data-fight`: foes, those who stand, those who run) and the blood
// (`data-blood`). Who is in the fight is the engine's test (fight.test.ts).
test('a fight and its blood are marked on the map while paused', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'anvil', 1);
  const map = page.locator('#game');
  await expect(map).toHaveAttribute('data-fight', '0,0,0');
  await expect(map).toHaveAttribute('data-blood', '0');
  const panel = page.getByTestId('panel');
  await clickMap(page, -60, -224);
  await panel.getByRole('button', { name: 'Show a fight' }).click();
  await page.keyboard.press('Escape');
  await expect(map).toHaveAttribute('data-blood', '1');
  await expect(map).toHaveAttribute('data-fight', /^1,2,[01]$/);
  expect(await phoneRules(page)).toEqual([]);
  await page.screenshot({ path: 'test-results/fight-marks.png' });
  expect(errors).toEqual([]);
});
