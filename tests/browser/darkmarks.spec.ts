import { expect, test } from '@playwright/test';
import { settle } from './helpers';

// 6E Slice 5 part 2 (V-263 q5 A), in its own spec so the smoke keeps its time, at 390 px: the dark
// marks layer is on the map from Day 1 and draws nothing in a valley with no camp, cult or stash
// yet; what each mark says, and when it turns from secret to known, is
// checked on the worker's words (src/worker/darkmarks.test.ts): a stash or camp comes only after
// weeks.
test('the dark marks layer draws nothing on Day 1', async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'tallow', 1);
  const map = page.locator('#game');
  await expect(map).toHaveAttribute('data-dark-marks', '0');
  await expect(map).toHaveAttribute('data-dark-secret', '0');
  // With nothing drawn, the finder has nowhere to look.
  await map.evaluate((el) => el.dispatchEvent(new CustomEvent('vulcan:find-dark')));
  await expect(map).not.toHaveAttribute('data-dark-at', /./);
  expect(errors).toEqual([]);
});
