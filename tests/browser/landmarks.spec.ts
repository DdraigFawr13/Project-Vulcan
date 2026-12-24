import { expect, test } from '@playwright/test';
import { clickMap, mapDrawn, openLaw, openSheet, phoneRules, settle } from './helpers';

// 6E Slice 8 (V-329), in its own spec at 390 px, paused. Real marks and town paths are rare, so
// test mode makes one of each (the build's screen check, a V-329 default): Make it the hard town
// puts "Hard town" in the stage word's place under the clock with "surface" gone, and the town page
// opens with the town's way; Raise every mark draws the gibbet with its shroud, the stocks, a
// cairn, a carved stone, a camp and a cell, and a tap on the gibbet opens its page. The dead law has
// its row after Killing on the Laws sheet. What each says is the worker's test (landmarks.test.ts,
// townway.test.ts).
test('the town way, the marks on the land and the dead law row, all while paused', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'anvil', 1);
  const panel = page.getByTestId('panel');
  const map = page.locator('#game');
  // Open grass north of the green; the row of marks goes east from it.
  const tapMid = () => clickMap(page, -60, -224);
  await tapMid();
  // Closed while the tile is asked for again, the page stays closed (V-422).
  await panel.getByRole('button', { name: 'Make it the hard town' }).evaluate((b) => {
    (b as HTMLElement).click();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  });
  await expect(page.locator('#hud')).toContainText('becomes the hard town');
  await mapDrawn(page);
  await expect(panel).toBeHidden();
  await tapMid();
  await panel.getByRole('button', { name: 'Raise every mark' }).click();
  await expect(map).toHaveAttribute(
    'data-land-marks',
    'mark.cairn mark.camp mark.carved mark.cell mark.gibbet.hung mark.stocks',
  );
  await page.keyboard.press('Escape');
  await page.screenshot({ path: 'test-results/land-marks.png' });
  // The tapped tile now holds the gibbet: its page.
  await tapMid();
  await expect(panel.locator('h2')).toHaveText('The gibbet');
  await expect(panel).toContainText('a warning to all');
  await page.keyboard.press('Escape');

  await openSheet(page, 'town');
  await expect(panel.getByTestId('town-way')).toContainText('The hard town, since Day');
  expect(await phoneRules(page)).toEqual([]);
  await page.screenshot({ path: 'test-results/town-way.png' });
  await page.keyboard.press('Escape');

  await openSheet(page, 'laws');
  const dead = panel.locator('[data-law=dead]');
  await expect(dead).toBeVisible();
  await dead.scrollIntoViewIfNeeded();
  await openLaw(page, 'dead');
  await expect(panel.getByTestId('dead-tally')).toContainText('Under a cairn');
  expect(await phoneRules(page)).toEqual([]);
  await page.screenshot({ path: 'test-results/dead-law.png' });
  expect(errors).toEqual([]);
});
