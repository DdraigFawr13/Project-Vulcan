import { expect, test } from '@playwright/test';
import { phoneRules, settle } from './helpers';

// 6F Slice 8 part 2 (V-306), in its own spec at 390 px, paused: test mode plans two flood bank
// parts side by side and a terrace, which draw joined from the buildings sheet without an error,
// and each tile's page names its part. What a built, broken or dug work's rows say is the worker's
// test (landworks.test.ts); its frames are checked against the packed sheets there too.
test('works on the land draw joined and page while paused', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'smoke', 2);
  const panel = page.getByTestId('panel');
  const canvas = page.getByTestId('game').locator('canvas');
  const box = (await canvas.boundingBox())!;
  await page.getByTestId('speed-0').click();
  // The view opens at 1x: one tile is 32 px; the bell's row (P8 Slice 3) sets it a tile lower. Three bare tiles in a row, looked for row by row in
  // the map's strip between the bar (to 208 px) and the page (from 515 px).
  const step = 32;
  // A tap on another tile while a page is open opens that tile's page (two taps close together
  // in time would zoom in, so the page stays open between them).
  const head = panel.locator('h2');
  const tap = async (at: { x: number; y: number }) => {
    const was = (await head.count()) ? await head.innerText() : '';
    await canvas.click({ position: at });
    await expect(head).not.toHaveText(was);
  };
  const bare = async (x: number, y: number) => {
    await tap({ x, y });
    const text = await panel.innerText();
    return text.startsWith('Tile') && !/on it|lying here|water|planned/.test(text);
  };
  let row = 0;
  for (const dy of [-120, -184, -56, -152, -88, -24]) {
    const x = box.width / 2 + 60;
    const y = box.height / 2 + dy;
    if ((await bare(x, y)) && (await bare(x + step, y)) && (await bare(x + 2 * step, y))) {
      row = y;
      break;
    }
  }
  expect(row).not.toBe(0);
  const at = (dx: number) => ({ x: box.width / 2 + 60 + dx * step, y: row });

  for (const [dx, label, name] of [
    [0, 'Plan flood bank', 'flood bank, planned'],
    [1, 'Plan flood bank', 'flood bank, planned'],
    [2, 'Plan terrace', 'drystone terrace, planned'],
  ] as const) {
    await tap(at(dx));
    await panel.getByRole('button', { name: label }).click();
    await expect(panel).toContainText(name);
  }
  expect(await phoneRules(page)).toEqual([]);
  await page.screenshot({ path: 'test-results/waterworks.png' });
  expect(errors).toEqual([]);
});
