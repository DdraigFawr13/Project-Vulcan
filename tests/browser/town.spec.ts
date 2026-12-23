import { expect, test } from '@playwright/test';
import { phoneRules, settle } from './helpers';

// 6D Slice 4 (V-244, V-254), in its own spec so the smoke keeps its time, at 390 px: the stage word
// by the clock opens the town page (each stage, its date or what it waits on); the Town ways law,
// right after Strangers, is set to From the square while paused, and shows pressed at once. The
// hall page and Show the hall are covered by the worker's view tests (no hall stands on Day 1).
test('the stage word opens the town page, and Town ways is set while paused', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'smoke', 2);
  const panel = page.getByTestId('panel');
  const word = page.getByTestId('stage');
  await expect(word).toHaveText('Camp');
  await word.click();
  const stages = panel.getByTestId('town-stage');
  await expect(stages).toHaveCount(4);
  await expect(stages.first()).toContainText('Camp');
  await expect(stages.nth(1)).toContainText(/waits on \d+ things?/);
  await expect(panel).toContainText('No hall yet');
  expect(await phoneRules(page)).toEqual([]);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: /^More/ }).click();
  await page.getByTestId('open-laws').click();
  const folds = await panel.locator('.lawfold').evaluateAll((l) => l.map((e) => e.dataset.law));
  expect(folds.indexOf('town-ways')).toBe(folds.indexOf('strangers') + 1);
  await panel.getByRole('button', { name: 'Show the town ways law' }).click();
  const square = panel
    .getByRole('group', { name: 'Town ways law' })
    .getByRole('button', { name: 'From the square' });
  await square.click();
  await expect(square).toHaveAttribute('aria-pressed', 'true');
  expect(await phoneRules(page)).toEqual([]);
  expect(errors).toEqual([]);
});
