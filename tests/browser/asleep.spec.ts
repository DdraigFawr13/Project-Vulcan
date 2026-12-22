import { expect, test } from '@playwright/test';
import { chooseSpeed, settle } from './helpers';

// Blind playtest 2026-12-22, desktop F5: people asleep are drawn lying down. On the first night
// someone on screen lies asleep, and by morning nobody does. SHOTS=dir saves the 390 px pictures.

test('people lie down to sleep and stand up in the morning', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'anvil', 1, true, 'note');
  const game = page.getByTestId('game');
  const sleeper = async () => {
    await game.evaluate((g) =>
      g.dispatchEvent(new CustomEvent('vulcan:find-worker', { detail: 'asleep' })),
    );
    await page.waitForTimeout(100);
    return game.getAttribute('data-worker-at');
  };
  expect(await sleeper()).toBeNull();
  await chooseSpeed(page, 3);
  await expect.poll(sleeper, { timeout: 60_000 }).not.toBeNull();
  const dir = process.env['SHOTS'];
  if (dir) await page.screenshot({ path: `${dir}/asleep.png` });
  await expect.poll(sleeper, { timeout: 60_000 }).toBeNull();
  expect(errors).toEqual([]);
});
