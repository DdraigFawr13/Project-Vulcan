import { expect, test } from '@playwright/test';
import { clickMap, openSheet, phoneRules, settle } from './helpers';

// P8 Slice 11 (V-446), in its own spec at 390 px, paused. A stone and a board take a season at least,
// so test mode's Raise every mark makes one of each for one tale, of whoever has the longest name.
// The stone opens the tale's page; its "why?" opens a line; All the legends goes to the Ledger's
// Legends tab, whose card opens the page again; a person's Memory page links to it too. What each
// says, and the hall's wall, are the worker's tests (legends.test.ts).
test('a tale opens from its stone, the Legends tab and a memory, all while paused', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'anvil', 1);
  const panel = page.getByTestId('panel');
  await openSheet(page, 'ledger');
  await page.getByTestId('ledger-legends').click();
  await expect(panel).toContainText('Nobody has died here yet.');
  await page.keyboard.press('Escape');

  // Open grass north of the green; the row of marks goes east from it, the stone fourth.
  await clickMap(page, -60, -224);
  await panel.getByRole('button', { name: 'Raise every mark' }).click();
  await expect(page.locator('#game')).toHaveAttribute('data-land-marks', /mark\.carved/);
  await page.keyboard.press('Escape');
  await clickMap(page, -60 + 3 * 32, -224);
  await panel.getByTestId('stone-tale').click();

  const told = panel.getByTestId('tale-told');
  await expect(told).toContainText('“A whole pack set on ');
  await expect(panel.locator('[data-board=beast-wolf]')).toBeVisible();
  await expect(panel.getByTestId('tale-truth')).toBeVisible();
  await expect(panel.getByTestId('tale-stands')).toContainText(
    'On a stone by the green, as it was.',
  );
  const title = (await panel.locator('h2').textContent())!;
  expect(await phoneRules(page)).toEqual([]);
  await page.screenshot({ path: 'test-results/tale-page.png' });
  await panel.getByTestId('tale-grew').getByRole('button', { name: 'why?' }).first().click();
  await expect(panel.getByTestId('chain')).toBeVisible();

  await panel.getByTestId('tale-all').click();
  const card = panel.getByTestId('legend');
  await expect(card).toHaveCount(1);
  await expect(card).toContainText(title);
  expect(await phoneRules(page)).toEqual([]);
  await page.screenshot({ path: 'test-results/legends.png' });
  await card.click();
  await expect(panel.locator('h2')).toHaveText(title);
  await page.keyboard.press('Escape');

  await page.locator('.pslot').first().click();
  await panel.getByRole('button', { name: 'Memory', exact: true }).click();
  const link = panel.getByTestId('tale').filter({ hasText: 'whole pack' }).getByTestId('tale-link');
  await link.click();
  await expect(panel.locator('h2')).toHaveText(title);
  expect(errors).toEqual([]);
});
