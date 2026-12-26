import { expect, test, type Page } from '@playwright/test';
import { clickMap, openSheet, phoneRules, settle, stillAnimal, unfold } from './helpers';

// P8 Slice 7 part 1 (V-434), in its own spec at 390 px. A real breach waits a year on the
// storyteller, so test mode opens a cave and brings what lives there up ("Bring beasts up"): its
// card asks at once, the beasts are drawn and a tap on one opens its page, and the Caves row on the
// Build sheet carries the miners' order both ways. What beasts do is below.test.ts; what the row
// says is cavesrow.test.ts. Set SHOTS=1 to save pictures to tmp/shots.
const shot = (page: Page, name: string) =>
  process.env['SHOTS'] ? page.screenshot({ path: `tmp/shots/${name}.png` }) : undefined;

test('beasts from below ask a card, are drawn and named, and Caves carries the order', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'smoke', 2, true, 'note', { cards: 'pause' });
  const map = page.locator('#game');
  const panel = page.getByTestId('panel');
  await clickMap(page, -60, -224);
  await panel.getByRole('button', { name: 'Bring beasts up' }).click();
  await page.keyboard.press('Escape');

  // The Caves row: what is known, what walling takes, and the order each way while paused.
  await openSheet(page, 'build');
  const row = panel.getByTestId('build-caves');
  await expect(row.locator('.tname small')).toHaveText(/giant spiders live below$/);
  await unfold(row);
  await expect(row.getByTestId('build-cave')).toContainText(/^Cave of \d+ tiles on level 2, /);
  await expect(row.getByTestId('build-cave-need')).toContainText(/takes \d+ stone for \d+ gap/);
  const wall = row.getByRole('button', { name: 'Caves: Wall up' });
  await wall.click();
  await expect(wall).toHaveAttribute('aria-pressed', 'true');
  expect(await phoneRules(page)).toEqual([]);
  await row.scrollIntoViewIfNeeded();
  await shot(page, 'caves-row');
  const leave = row.getByRole('button', { name: 'Caves: Leave open' });
  await leave.click();
  await expect(leave).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');

  // The card, once time runs: the wall and its price, arms, or nothing.
  await page.getByTestId('jump-open').click();
  await page.getByTestId('jump-next').click();
  await expect(page.getByTestId('card-title')).toContainText('up from the mine', {
    timeout: 60_000,
  });
  const plates = page.getByTestId('decision').locator('button.cardplate');
  await expect(plates.locator('b')).toHaveText([
    'Wall the cave up',
    'Let the willing keep arms',
    'Say nothing',
  ]);
  expect(await phoneRules(page)).toEqual([]);
  await shot(page, 'breach-card');
  await page.getByTestId('decision').locator('.cardclose').click();

  // The spiders on the map once they are out of the mine, and the page a tap opens. At 2x: they are
  // up for about two hours, which at 4x can be over before a slow page's pause lands.
  // The card, folded to its line, may not cover the speeds.
  await stillAnimal(page, 2, 'giant-spider');
  await shot(page, 'spiders');
  const [x, y] = (await map.getAttribute('data-animal-at'))!.split(',').map(Number);
  const box = (await map.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + x!, box.y + y!);
  await expect(panel.locator('h2')).toContainText('Giant spider');
  await expect(panel).toContainText(/making for|Going back down/);
  expect(await phoneRules(page)).toEqual([]);
  await shot(page, 'spider-page');
  expect(errors).toEqual([]);
});
