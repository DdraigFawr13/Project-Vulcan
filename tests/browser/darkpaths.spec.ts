import { expect, test } from '@playwright/test';
import { phoneRules, settle, tick } from './helpers';

// 6E Slice 5 (V-263), in its own spec so the smoke keeps its time, at 390 px and paused, on Day 1:
// the Strange ways law has its row after Killing and is set at once while paused; the
// Punishment and Killing laws show their hearings at the moot this year; nobody walks a dark path
// yet, so no face carries the mark and no sheet shows the Dark path line. The path block itself is
// checked on the worker's words (src/worker/darkview.test.ts): a path opens only after weeks.
test('the Strange ways row is set while paused, and the moot laws show their hearings', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'tallow', 1);
  const panel = page.getByTestId('panel');
  const at = await tick(page);
  await expect(page.locator('.pslot .darkmark:not([hidden])')).toHaveCount(0);
  await page.locator('.pslot').first().click();
  await expect(panel.getByTestId('doing-now')).toBeVisible();
  await expect(panel.getByTestId('dark-line')).toBeHidden();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: /^More/ }).click();
  await page.getByTestId('open-laws').click();
  const order = await panel
    .locator('.lawfold')
    .evaluateAll((f) => f.map((x) => (x as HTMLElement).dataset['law']));
  expect(order.indexOf('strange-ways')).toBe(order.indexOf('killing') + 1);
  await panel.getByRole('button', { name: 'Show the strange ways law' }).click();
  const row = panel.getByRole('group', { name: 'Strange ways law' });
  await expect(row.getByRole('button')).toHaveText(['Welcome', 'Watch', 'Drive out']);
  const watching = await row.getByRole('button', { name: 'Watch' }).getAttribute('aria-pressed');
  const next = watching === 'true' ? 'Drive out' : 'Watch';
  await row.getByRole('button', { name: next }).click();
  await expect(row.getByRole('button', { name: next })).toHaveAttribute('aria-pressed', 'true');
  await expect(panel.locator('.lawset')).toContainText(`Set to ${next}`);
  await expect(panel).toContainText('Strange ways in the valley');
  await expect(panel).toContainText('Nobody keeps strange ways in the valley now.');
  expect(await phoneRules(page)).toEqual([]);

  for (const law of ['punishment', 'killing']) {
    await panel.getByRole('button', { name: `Show the ${law} law` }).click();
    await expect(panel).toContainText('Heard at the moot');
    await expect(panel.getByTestId('heard-tally')).toHaveText(
      'Nobody has been heard at the moot under it this year.',
    );
  }
  expect(await phoneRules(page)).toEqual([]);
  // Still paused: setting a law never moved the clock.
  expect(await tick(page)).toBe(at);
  expect(errors).toEqual([]);
});
