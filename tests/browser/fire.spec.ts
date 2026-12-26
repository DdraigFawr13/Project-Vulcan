import { expect, test, type Page } from '@playwright/test';
import { clickMap, phoneRules, settle } from './helpers';

// P8 Slice 6 (V-435), in its own spec at 390 px. A real fire waits a year or more, so test mode
// sets the first thatched house alight ("Set a fire"): its flames are on the map, and its card
// offers the bell, the Hearths law and nothing, with what each costs. How fire spreads and is
// fought is blaze.test.ts. Set SHOTS=1 to save pictures to tmp/shots.
const shot = (page: Page, name: string) =>
  process.env['SHOTS'] ? page.screenshot({ path: `tmp/shots/${name}.png` }) : undefined;

test('a house on fire burns on the map and its card offers the bell', async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'smoke', 2, true, 'note', { cards: 'pause' });
  const map = page.locator('#game');
  const panel = page.getByTestId('panel');
  // Smoke 2's first thatched home stands within the month; what stops the jump is passed over.
  await page.getByTestId('jump-open').click();
  await page.getByTestId('jump-month').click();
  const on = page.getByTestId('jump-on');
  await expect(async () => {
    if (await on.isVisible()) await on.click();
    await expect(page.getByTestId('jump-line')).toBeHidden({ timeout: 500 });
    await expect(on).toBeHidden({ timeout: 500 });
  }).toPass({ timeout: 40_000 });
  const close = page.getByTestId('decision').locator('.cardclose');
  if (await close.isVisible()) await close.click();
  await clickMap(page, -60, -224);
  await panel.getByRole('button', { name: 'Set a fire' }).click();
  await page.keyboard.press('Escape');
  await expect(map).toHaveAttribute('data-burning', '1');
  await shot(page, 'fire-map');
  await page.getByTestId('jump-open').click();
  await page.getByTestId('jump-next').click();
  await expect(page.getByTestId('card-title')).toContainText(/^Fire: /, { timeout: 30_000 });
  const plates = page.getByTestId('decision').locator('button.cardplate');
  await expect(plates.locator('b')).toHaveText([
    'Ring the bell',
    'Keep fewer fires',
    'Say nothing',
  ]);
  expect(await phoneRules(page)).toEqual([]);
  await shot(page, 'fire-card');
  await plates.first().click();
  // What was chosen stands by the title on its own dye, also after newer snapshots of the card.
  await expect(page.getByTestId('card-on')).toBeVisible();
  const picture = page.getByTestId('decision').locator('.cardhead .choicepic');
  expect(await picture.evaluate((p) => getComputedStyle(p).backgroundImage)).toContain('bell.png');
  await shot(page, 'fire-card-bell');
  expect(errors).toEqual([]);
});
