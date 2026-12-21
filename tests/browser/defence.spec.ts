import { expect, test } from '@playwright/test';
import { alertText, phoneRules, settle, tick } from './helpers';

// P8 Slice 3 (V-378), in its own spec: at 390 px and paused, the bell plate at the alert line's
// right end rings with one tap (ember, a "Bell rung" alert) and stands down with a second; the
// Militia law leads the Laws sheet, its settings and the safe place levers apply while paused.
// Where people go at the bell is checked in the engine (defence.test.ts).
test('the bell and the Militia law work while paused at 390 px', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'smoke', 2);
  const at = await tick(page);
  const bell = page.getByTestId('bell');
  const box = (await bell.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(48);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await bell.click();
  await expect(bell).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => alertText(page)).toContain('Bell rung: no foe in sight');
  await bell.click();
  await expect(bell).toHaveAttribute('aria-pressed', 'false');
  // Still paused: the levers moved no clock beyond the tick each applies on.
  expect((await tick(page)) - at).toBeLessThanOrEqual(2);

  await page.getByRole('button', { name: 'More' }).click();
  await page.getByTestId('open-laws').click();
  const panel = page.getByTestId('panel');
  const order = await panel
    .locator('.lawfold')
    .evaluateAll((f) => f.map((x) => (x as HTMLElement).dataset['law']));
  expect(order.indexOf('militia')).toBe(order.indexOf('town-ways') + 1);
  await panel.getByRole('button', { name: 'Show the militia law' }).click();
  const row = panel.getByRole('group', { name: 'Militia law' });
  await expect(row.getByRole('button')).toHaveText(['None', 'The willing', 'Every able']);
  await row.getByRole('button', { name: 'The willing' }).click();
  await expect(row.getByRole('button', { name: 'The willing' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(panel.locator('.lawset')).toContainText('Set to The willing');
  await expect(panel.getByTestId('bell-head')).toHaveText('When the bell rings');
  const goes = panel.getByRole('group', { name: 'Where everyone goes' });
  await expect(goes.getByRole('button').first()).toHaveText('Each to their home');
  await expect(goes.getByRole('button').first()).toHaveAttribute('aria-pressed', 'true');
  expect(await phoneRules(page)).toEqual([]);
  expect(errors).toEqual([]);
});

// Part 2 (V-378 q5, V-385): the Build sheet's one Defences row, 1 to 4 like the others, says what
// the colony would put up next and why, and its level moves while paused. The works, the guard
// and the drill are checked in the engine (works.test.ts).
test('the Defences row on the Build sheet works while paused at 390 px', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'smoke', 2);
  const at = await tick(page);
  await page.getByRole('button', { name: 'More' }).click();
  await page.getByTestId('open-build').click();
  const panel = page.getByTestId('panel');
  const row = panel.getByTestId('build-defences');
  await row.scrollIntoViewIfNeeded();
  await expect(row).toContainText('Defences');
  await expect(panel.getByTestId('build-defence-next')).toContainText('No militia');
  const raise = row.getByRole('button', { name: 'Defences: raise' });
  const box = (await raise.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(42);
  await expect(row.locator('.val')).toContainText(String(3));
  await raise.click();
  await expect(row.locator('.val')).toContainText(String(2));
  expect((await tick(page)) - at).toBeLessThanOrEqual(2);
  expect(await phoneRules(page)).toEqual([]);
  expect(errors).toEqual([]);
});
