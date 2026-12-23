import { expect, test } from '@playwright/test';
import { settle } from './helpers';

// 6U Slice 8 part 2 (V-290 q6, q7), in its own spec at 390 px: on Day 1 no great work is chosen,
// so the Build sheet has no Big work row and the map names no work; the sheet the centrepieces
// are drawn from holds one frame per kind. The row's words and the map's labels for a chosen,
// sited work are checked on the worker's words (src/worker/workview.test.ts): a work comes only
// after a fed winter's moot.
test('no great work on Day 1, and every kind has its centrepiece', async ({ page, request }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'anvil', 1);
  await page.getByRole('button', { name: /^More/ }).click();
  await page.getByTestId('open-build').click();
  const panel = page.getByTestId('panel');
  await expect(panel.getByTestId('build-houses')).toBeVisible();
  await expect(panel.getByTestId('build-works')).toHaveCount(0);
  await expect(panel.getByTestId('build-work-great')).toHaveCount(0);
  await expect(page.locator('#game')).toHaveAttribute('data-works', '');
  const sheet = await (await request.get('/art/buildings.json')).json();
  const names = Object.keys(sheet.frames ?? {});
  const kinds = ['weir', 'fulling', 'barn', 'bridge', 'stone', 'forge'];
  kinds.push('salting', 'lodge', 'wellhouse', 'granary', 'wall', 'barrow');
  expect(kinds.filter((k) => !names.includes(`work.${k}`))).toEqual([]);
  expect(errors).toEqual([]);
});
