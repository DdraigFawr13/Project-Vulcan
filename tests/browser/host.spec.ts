import { expect, test, type Page } from '@playwright/test';
import { clickMap, phoneRules, settle, stillAnimal } from './helpers';

// P8 Slice 7 part 2 (V-434 q5), in its own spec at 390 px. A real waking takes a necromancer or the
// deepest level, so test mode wakes the dead ("Wake the dead"): the card asks for a pyre, cairns or
// nothing with the price of each, they are drawn, and a tap on one opens its page. What they do is
// host.test.ts. Set SHOTS=1 to save pictures to tmp/shots.
const shot = (page: Page, name: string) =>
  process.env['SHOTS'] ? page.screenshot({ path: `tmp/shots/${name}.png` }) : undefined;

test('the restless dead ask a card, and are drawn and named', async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'smoke', 2, true, 'note', { cards: 'pause' });
  const map = page.locator('#game');
  const panel = page.getByTestId('panel');
  await clickMap(page, -60, -224);
  await panel.getByRole('button', { name: 'Wake the dead' }).click();
  await page.keyboard.press('Escape');

  await page.getByTestId('jump-open').click();
  await page.getByTestId('jump-next').click();
  await expect(page.getByTestId('card-title')).toHaveText(/of our dead walks?$/, {
    timeout: 40_000,
  });
  const card = page.getByTestId('decision');
  await expect(card.locator('button.cardplate b')).toHaveText([
    'Burn them',
    'Raise cairns over the graves',
    'Say nothing',
  ]);
  await expect(card).toContainText('strike only a grown-up who stands in their way');
  expect(await phoneRules(page)).toEqual([]);
  await shot(page, 'host-card');
  await card.locator('.cardclose').click();

  await stillAnimal(page, 2, 'dead');
  await shot(page, 'host-map');
  const [x, y] = (await map.getAttribute('data-animal-at'))!.split(',').map(Number);
  const box = (await map.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + x!, box.y + y!);
  await expect(panel.locator('h2')).toContainText('The dead ');
  // On the way or there already, as the pause fell.
  await expect(panel).toContainText(/Doing now(Making for|Standing (at|on)|Going back)/);
  expect(await phoneRules(page)).toEqual([]);
  await shot(page, 'host-page');
  expect(errors).toEqual([]);
});
