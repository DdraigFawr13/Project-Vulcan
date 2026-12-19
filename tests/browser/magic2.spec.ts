import { expect, test } from '@playwright/test';
import { phoneRules, settle } from './helpers';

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
  const canvas = page.getByTestId('game').locator('canvas');
  const box = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: box.width / 2 - 60, y: box.height / 2 - 120 } });
  await panel.getByRole('button', { name: 'Show the magic' }).click();
  await page.keyboard.press('Escape');

  const taken = page.getByTestId('taken-face');
  await expect(taken).toHaveCount(1);
  await taken.click();
  await expect(panel).toContainText('Taken by the Fair Folk at the deep lake');
  await expect(panel).toContainText('Kin to keep watch'.toLowerCase());
  expect(await phoneRules(page)).toEqual([]);
  await page.screenshot({ path: 'test-results/magic-taken.png' });
  await page.keyboard.press('Escape');

  await page.locator('.pslot').first().click();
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
