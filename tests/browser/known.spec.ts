import { expect, test } from '@playwright/test';
import { chooseWork, clearMap, clickMap, openSheet, phoneRules, settle } from './helpers';

// 6W Slice 6 (V-213) on a phone: land nobody has seen draws faded at both zooms and its page says
// only "not yet seen"; the Ledger has a Trips tab; the Scouting row says nobody is out, and its
// stepper works while paused. SHOTS=dir saves the 390 px screenshots for the PR.
async function shot(page: import('@playwright/test').Page, name: string) {
  const dir = process.env['SHOTS'];
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
}

test('unseen land is faded and not yet seen; Trips tab and the Scouting row', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'anvil', 1);
  const canvas = page.locator('#game canvas');
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  // Zoomed right out: the overview, the seen patch round the green in full colour.
  for (let k = 0; k < 4; k += 1)
    await page.mouse.wheel(0, 400).then(() => page.waitForTimeout(250));
  await page.waitForTimeout(600);
  await shot(page, 'known-far');
  // Back in to the tiles and south, past the land seen on arrival (20 tiles round the green).
  for (let k = 0; k < 4; k += 1)
    await page.mouse.wheel(0, -400).then(() => page.waitForTimeout(250));
  await page.waitForTimeout(600);
  await page.keyboard.down('s');
  await page.waitForTimeout(1500);
  await page.keyboard.up('s');
  await page.waitForTimeout(300);
  await shot(page, 'known-near');
  const { bottom, top } = await clearMap(page);
  await clickMap(page, 0, (bottom - top) / 2 - 40);
  const panel = page.getByTestId('panel');
  await expect(panel.locator('dl.kv')).toContainText('not yet seen');
  // Nothing more about it: no biome, height or what lies there.
  for (const key of ['biome', 'height', 'on it'])
    await expect(panel.locator('dl.kv')).not.toContainText(key);
  await expect(panel).not.toContainText('Last changed');
  await panel.getByRole('button', { name: 'Close panel' }).click();

  await openSheet(page, 'ledger');
  await panel.getByTestId('ledger-trips').click();
  await expect(panel.getByTestId('trips-head')).toContainText('Nobody is out.');
  await expect(panel.getByTestId('ledger-trips')).toHaveAttribute('aria-pressed', 'true');
  expect(await phoneRules(page)).toEqual([]);
  await shot(page, 'known-trips');

  // Paused since arrival: Scouting says nobody is out and its threads still work.
  await openSheet(page, 'work');
  await chooseWork(page, 'Wild', 'scout');
  await expect(panel.getByTestId('scouting-about')).toHaveText('nobody out; no trip yet');
  const bead = panel
    .locator('.folkrow')
    .first()
    .getByRole('button', { name: /: first$/ });
  await expect(bead).toHaveAttribute('aria-pressed', 'false');
  await bead.click();
  await expect(bead).toHaveAttribute('aria-pressed', 'true');
  await shot(page, 'known-scouting');
  expect(errors).toEqual([]);
});
