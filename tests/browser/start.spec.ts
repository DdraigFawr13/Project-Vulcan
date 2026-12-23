import { expect, test } from '@playwright/test';
import { phoneRules } from './helpers';

// The screens before play (8U Slice 6) in their own spec at 390 px: on the picker the valley looked at
// is spread out and the others are a strip each, which a tap swaps; on the arrival each of the five
// is a row under a strip of the valley, and a tap opens where they are from and their skill bars.
test('the picker and the arrival fold and open on a phone', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?seed=tallow');
  const card = (id: number) => page.locator(`[data-card="${id}"]`);
  await expect(card(1)).toContainText('Settle here', { timeout: 20_000 });
  expect(await phoneRules(page)).toEqual([]);
  await card(2).click();
  await expect(card(2)).toContainText('Settle here');
  await expect(card(1)).not.toContainText('Settle here');
  await card(1).click();
  await page.getByRole('button', { name: 'Settle here' }).click();
  const first = page.locator('.pcard').first();
  await expect(first.locator('.pname')).not.toBeEmpty({ timeout: 20_000 });
  const bars = first.locator('.sbar');
  await expect(bars.first()).toBeHidden();
  await first.locator('summary').click();
  await expect(bars).toHaveCount(3);
  await expect(bars.first()).toBeVisible();
  // However much is open, Arrive stays in reach.
  await expect(page.getByTestId('arrive')).toBeInViewport({ ratio: 1 });
  expect(await phoneRules(page)).toEqual([]);
  expect(errors).toEqual([]);
});
