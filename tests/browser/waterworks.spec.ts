import { expect, test } from '@playwright/test';
import { clickMap, phoneRules, settle } from './helpers';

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
  // The view opens at 1x: one tile is 32 px. Three bare tiles in a row, looked for row by row in the
  // clear map between the bar and the page (offsets from its middle).
  const step = 32;
  // A tap on another tile while a page is open opens that tile's page (two taps close together
  // in time would zoom in, so the page stays open between them).
  const title = panel.locator('.panel-head h2');
  const tap = async (at: { x: number; y: number }) => {
    // The name alone: the whole head's innerText has line breaks that toHaveText never sees, so
    // waiting for that to change passed at once and read the last tile's page (V-422).
    const was = (await title.count()) ? await title.innerText() : '';
    await clickMap(page, at.x, at.y);
    await expect(title).not.toHaveText(was);
  };
  const bare = async (x: number, y: number) => {
    await tap({ x, y });
    const text = await panel.innerText();
    return text.startsWith('Tile') && !/on it|lying here|water|planned/i.test(text);
  };
  let row = 0;
  for (const dy of [-224, -160, -256, -192, -128, -96]) {
    const x = 60;
    const y = dy;
    if ((await bare(x, y)) && (await bare(x + step, y)) && (await bare(x + 2 * step, y))) {
      row = y;
      break;
    }
  }
  expect(row).not.toBe(0);
  const at = (dx: number) => ({ x: 60 + dx * step, y: row });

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
