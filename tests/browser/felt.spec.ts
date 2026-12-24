import { expect, test, type Page } from '@playwright/test';
import { openSheet, phoneRules, settle, tick, unfold } from './helpers';

// 6D Slice 8 part 1 (V-260), in its own spec, at 390 px and paused: the town page's Show the
// market opens the market page; month jumps until a strain is half way to its mark (smoke's first
// valley: beasts out of the pasture by about day 60), and the Build sheet shows it as a Felt note
// with its bar under the row that answers it. Street names need a named way (years in); their
// words and places are checked in the worker and town tests, and the map shows none zoomed right
// out. The jumps run months of game, so this runs in the `alone` lane (playwright.config.ts).

/** One month jump, waited out: the tick moves and the jump ends (paused again). */
async function monthOnce(page: Page) {
  const from = await tick(page);
  await page.getByTestId('jump-open').click({ force: true });
  await page.getByTestId('jump-month').click({ force: true });
  await expect.poll(() => tick(page), { intervals: [50] }).toBeGreaterThan(from);
  await expect(page.getByTestId('jump-open')).toHaveAttribute('aria-pressed', 'false', {
    timeout: 90_000,
  });
}

test('the market page opens from the town page; a strain shows on the Build sheet', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'smoke', 1, true, 'note');
  const panel = page.getByTestId('panel');
  await page.getByTestId('menu-valley').click();
  await panel.getByTestId('show-market').click();
  await expect(panel.getByTestId('market-row').first()).toContainText('Not granted yet');
  await expect(panel).toContainText('Carts this year');
  expect(await phoneRules(page)).toEqual([]);
  await page.keyboard.press('Escape');

  const felt = panel.getByTestId('build-felt');
  for (let n = 0; n < 6; n += 1) {
    await monthOnce(page);
    await openSheet(page, 'build');
    if (await felt.count()) break;
    await page.keyboard.press('Escape');
  }
  // The row says it in ember; its name unfolds the count and the bar.
  await unfold(
    panel
      .locator('.trow')
      .filter({ has: page.getByTestId('build-felt') })
      .first(),
  );
  await felt.first().scrollIntoViewIfNeeded();
  // Any strain's note: its count and the mark its work comes from (every `town.json` mark ends
  // "from {line}"; smoke's first was beasts' "wanted from", and thatched roofs' "wider gap from"
  // once the idle looked for work hourly, V-323).
  await expect(felt.first()).toContainText(/Felt.*: (\d+|once|twice)[^.]*\. .+ from \d+\./);
  await expect(felt.first().locator('.feltbar .fill')).toBeVisible();
  expect(await phoneRules(page)).toEqual([]);
  await page.keyboard.press('Escape');

  // Zoomed right out, no street name shows.
  for (let k = 0; k < 6; k += 1) await page.keyboard.press('-');
  await expect(page.locator('#game')).toHaveAttribute('data-streets', '0');
  expect(errors).toEqual([]);
});
