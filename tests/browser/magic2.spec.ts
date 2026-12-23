import { expect, test } from '@playwright/test';
import { clickMap, phoneRules, settle } from './helpers';

// P7 Slice 9 (V-364), in its own spec at 390 px, paused. No Gifted was taught in any measured run,
// so test mode lays the magic at once ("Show the magic"): the second face greys with "taken" and
// opens the page of one taken by the Fair Folk; the first keeps an old torc under Tools ("Kept",
// found, cost and coveted by with why?) and its first tool is enchanted, its page's rows with why?. What each says is
// the worker's test (kept.test.ts).
test('the kept torc, the enchanted tool and one taken by the Fair Folk, all while paused', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'anvil', 1);
  const panel = page.getByTestId('panel');
  await clickMap(page, -60, -224);
  await panel.getByRole('button', { name: 'Show the magic' }).click();

  const taken = page.getByTestId('taken-face');
  await expect(taken).toHaveCount(1);
  // The tool's answer draws the tile's page again, on a slow machine after it was closed, so it is
  // closed until the band under it is reached.
  await expect(async () => {
    await page.keyboard.press('Escape');
    await taken.click({ timeout: 1000 });
  }).toPass({ timeout: 20_000 });
  await expect(panel).toContainText('Taken by the Fair Folk at the deep lake');
  await expect(panel).toContainText('Kin to keep watch');
  expect(await phoneRules(page)).toEqual([]);
  await page.screenshot({ path: 'test-results/magic-taken.png' });
  await page.keyboard.press('Escape');

  await page.locator('.pslot').first().click();
  await panel.locator('[data-tab="needs"]').click();
  const kept = panel.getByTestId('kept-thing');
  await expect(kept).toContainText('Found out on the land');
  await expect(kept).toContainText('Charisma 2 greater');
  await expect(kept.getByRole('button', { name: 'why?' })).toHaveCount(3);
  await kept.scrollIntoViewIfNeeded();
  expect(await phoneRules(page)).toEqual([]);
  await page.screenshot({ path: 'test-results/magic-kept.png' });

  await panel.getByTestId('tool').first().click();
  await expect(panel).toContainText('enchanted from');
  await expect(
    panel.locator('dd', { hasText: 'with' }).getByRole('button', { name: 'why?' }),
  ).toHaveCount(1);
  expect(await phoneRules(page)).toEqual([]);
  await page.screenshot({ path: 'test-results/magic-tool.png' });
  expect(errors).toEqual([]);
});
