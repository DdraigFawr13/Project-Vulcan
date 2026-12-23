import { expect, test } from '@playwright/test';
import { clickMap, openSheet, phoneRules, settle } from './helpers';

// 8U Slice 6 in its own spec at 390 px, paused: a tap opens a low sheet with the thing's picture as
// the map draws it, its name and a soft line, and the map stays in sight above; a page of the menu
// takes the picture away again. Its names are src/ui/tilepanel.test.ts; an animal's and the reeve's
// sheets are wild.spec.ts and lord.spec.ts.
test('a tapped thing opens its low sheet, with its picture and name', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'smoke', 2);
  const panel = page.getByTestId('panel');
  const picture = panel.locator('canvas.thing');
  await clickMap(page, 60, -96);
  await expect(panel.getByTestId('subline')).not.toBeEmpty();
  await expect(picture).toBeVisible();
  // Painted from the map's own art, not left blank: more than one opaque colour.
  const colours = () =>
    picture.evaluate((c: HTMLCanvasElement) => {
      const { data } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
      const seen = new Set<number>();
      for (let i = 0; i < data.length; i += 4)
        if (data[i + 3]) seen.add((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!);
      return seen.size;
    });
  await expect.poll(colours).toBeGreaterThan(3);
  const box = (await panel.boundingBox())!;
  expect(box.height).toBeLessThanOrEqual(844 * 0.4 + 1);
  expect(await phoneRules(page)).toEqual([]);
  await openSheet(page, 'laws');
  await expect(picture).toHaveCount(0);
  expect(errors).toEqual([]);
});
