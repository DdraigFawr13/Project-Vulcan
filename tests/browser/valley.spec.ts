import { expect, test } from '@playwright/test';
import { phoneRules, settle } from './helpers';

// 6U Slice 8 (V-290, V-302), in its own spec at 390 px, paused on Day 1: the menu's Valley opens the
// town page with its Known for block; a grown-up's Memories tab shows Spare time (nothing last
// season yet); What stops play has Turning points and great works, Pause by default, set while
// paused. What the rows say once leans, ambitions and turning points exist is the worker's tests
// (lifeview.test.ts, selfview.test.ts, annals.test.ts).
test('Known for, Spare time and the turning points stop kind, all while paused', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'smoke', 2, true, 'slow', { turns: 'pause' });
  const panel = page.getByTestId('panel');

  await page.getByTestId('menu-valley').click();
  await expect(panel.locator('h4', { hasText: 'Known for' })).toBeVisible();
  await expect(panel).toContainText('down the road');
  expect(await phoneRules(page)).toEqual([]);
  await page.keyboard.press('Escape');

  await page.locator('.pslot').first().click();
  await panel.locator('[data-tab="memories"]').click();
  await expect(panel.getByTestId('spare')).toHaveText('Spare time');
  await expect(panel).toContainText('No pastime last season.');
  expect(await phoneRules(page)).toEqual([]);
  await page.keyboard.press('Escape');

  await page.getByTestId('jump-open').click();
  await page.getByTestId('tray-stops').click();
  await expect(panel).toContainText('Turning points and great works');
  await expect(page.getByTestId('stop-turns-pause')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('stop-turns-slow').click();
  await expect(page.getByTestId('stop-turns-slow')).toHaveAttribute('aria-pressed', 'true');
  expect(await phoneRules(page)).toEqual([]);
  expect(errors).toEqual([]);
});
