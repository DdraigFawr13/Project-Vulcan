import { expect, test, type Page } from '@playwright/test';
import { clickMap, openSheet, phoneRules, settle, stillAnimal } from './helpers';

// P8 Slice 9 (V-439), in its own spec at 390 px, on a valley the world's record puts a dragon near:
// the picker and the Region page name it from day one, its lair on the map. A real visit takes the
// second autumn, so test mode brings it ("Bring a dragon"): its card shows its face and what each
// answer costs, it is drawn, and a tap on it opens its page. What it does is dragon.test.ts. Set
// SHOTS=1 to save pictures to tmp/shots.
const shot = (page: Page, name: string) =>
  process.env['SHOTS'] ? page.screenshot({ path: `tmp/shots/${name}.png` }) : undefined;

test('a dragon is named on the region map, asks a card, and is drawn and named', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?seed=amber-hope&debug');
  const line = page.getByTestId('valley-dragon');
  await expect(line).toHaveText('Eurwen the Greedy. A dragon, 4 days north-west, awake.', {
    timeout: 40_000,
  });
  await expect(page.getByTestId('picker').getByTestId('lair')).toHaveText("Eurwen's Barrow");
  await shot(page, 'dragon-picker');

  await settle(page, 'amber-hope', 1, true, 'note', { cards: 'pause' });
  // The founders' promise asks first: put aside.
  await page.getByTestId('decision').locator('.cardclose').click();
  await openSheet(page, 'region');
  const panel = page.getByTestId('panel');
  const row = panel.getByTestId('region-dragon');
  await expect(row).toContainText('Awake. Takes a third of what a place has. Pendyn paid it');
  await expect(panel.getByTestId('lair')).toHaveText("Eurwen's Barrow");
  expect(await phoneRules(page)).toEqual([]);
  await shot(page, 'dragon-region');
  await page.keyboard.press('Escape');

  // A tile under the promise's folded line.
  await clickMap(page, -60, -100);
  await panel.getByRole('button', { name: 'Bring a dragon' }).click();
  await page.keyboard.press('Escape');
  await page.getByTestId('jump-open').click();
  await page.getByTestId('jump-next').click();
  await expect(page.getByTestId('card-title')).toHaveText('Eurwen the Greedy is here', {
    timeout: 40_000,
  });
  const card = page.getByTestId('decision');
  await expect(card.locator('button.cardplate b')).toContainText(['Lay out its price']);
  await expect(card.locator('.beastface')).toBeVisible();
  expect(await phoneRules(page)).toEqual([]);
  await shot(page, 'dragon-card');
  await card.locator('.cardclose').click();

  await stillAnimal(page, 1, 'dragon');
  await shot(page, 'dragon-map');
  const map = page.locator('#game');
  const [x, y] = (await map.getAttribute('data-animal-at'))!.split(',').map(Number);
  const box = (await map.locator('canvas').boundingBox())!;
  // On its shoulder, two tiles above its feet.
  await page.mouse.click(box.x + x!, box.y + y! - 40);
  await expect(panel.locator('h2')).toHaveText('Eurwen the Greedy');
  await expect(panel).toContainText('Doing nowDown by the green');
  expect(await phoneRules(page)).toEqual([]);
  await shot(page, 'dragon-page');
  expect(errors).toEqual([]);
});
