import { expect, test, type Page } from '@playwright/test';
import { clickMap, openLaw, openSheet, phoneRules, settle, tick } from './helpers';

// P8 Slice 5 (V-381 q5), in its own spec at 390 px. A real raid waits on the storyteller, so test
// mode brings one ("Bring raiders"): the camp is drawn and named, a tap on it opens the raiders'
// page (who, why, what they ask, what the Tribute law will do), their ask raises the tribute card
// two hours later, and the Region line keeps the raid. What raiders do is raid.test.ts; what the
// page says is raidview.test.ts. Set SHOTS=1 to save pictures to tmp/shots.
const shot = (page: Page, name: string) =>
  process.env['SHOTS'] ? page.screenshot({ path: `tmp/shots/${name}.png` }) : undefined;

/** Centres on the camp and taps it. */
async function tapCamp(page: Page) {
  const map = page.locator('#game');
  await map.evaluate((g) => g.dispatchEvent(new Event('vulcan:find-raid')));
  await expect(map).toHaveAttribute('data-raid-at', /^\d/);
  const [x, y] = (await map.getAttribute('data-raid-at'))!.split(',').map(Number);
  const box = (await map.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + x!, box.y + y!);
}

test('raiders camp on the map, their page says who and why, and their ask is a card', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'smoke', 2, true, 'note', { cards: 'pause' });
  const map = page.locator('#game');
  const panel = page.getByTestId('panel');
  await clickMap(page, -60, -224);
  await panel.getByRole('button', { name: 'Bring raiders' }).click();
  await page.keyboard.press('Escape');
  // The camp and at least three raiders, drawn while paused.
  await expect(map).toHaveAttribute('data-raid', /^([3-9]|1[0-2]),1$/);
  const at = await tick(page);
  await tapCamp(page);
  await expect(panel.locator('h2')).toContainText(/^Raiders of \w+/);
  const rows = panel.getByTestId('reeve-row');
  await expect(rows).toContainText(['Doing now', 'Why', 'They want', 'Tribute law']);
  await expect(rows.filter({ hasText: 'They want' })).toContainText('They have not named it yet');
  await expect(rows.filter({ hasText: 'Why' }).getByRole('button', { name: 'why?' })).toBeVisible();
  const close = (await panel.getByRole('button', { name: 'Close panel' }).boundingBox())!;
  expect(Math.min(close.width, close.height)).toBeGreaterThanOrEqual(44);
  expect(await phoneRules(page)).toEqual([]);
  expect(await tick(page)).toBe(at);
  await shot(page, 'raiders');
  await page.keyboard.press('Escape');

  // The law that answers them, on the Laws sheet.
  await openSheet(page, 'laws');
  await openLaw(page, 'tribute');
  const law = panel.getByRole('group', { name: 'Tribute law' });
  await expect(law.getByRole('button')).toHaveText(['Pay', 'Haggle', 'Refuse']);
  await expect(law.getByRole('button', { name: 'Haggle' })).toHaveAttribute('aria-pressed', 'true');
  expect(await phoneRules(page)).toEqual([]);
  await shot(page, 'tribute-law');
  await page.keyboard.press('Escape');

  // Next event runs past the founders' own card to the raiders' ask.
  await page.getByTestId('jump-open').click();
  await page.getByTestId('jump-next').click();
  await expect(page.getByTestId('card-title')).toContainText('asks for tribute', {
    timeout: 60_000,
  });
  const plates = page.getByTestId('decision').locator('button.cardplate');
  await expect(plates.locator('b')).toHaveText(['Pay them', 'Refuse them', 'Say nothing']);
  expect(await phoneRules(page)).toEqual([]);
  await shot(page, 'tribute-card');

  // The neighbour's place in the region keeps the raid.
  await page.getByTestId('decision').locator('.cardclose').click();
  await openSheet(page, 'region');
  await expect(panel.getByTestId('region-place').filter({ hasText: 'Raided us once' })).toHaveCount(
    1,
  );
  await shot(page, 'raided-region');
  expect(errors).toEqual([]);
});
