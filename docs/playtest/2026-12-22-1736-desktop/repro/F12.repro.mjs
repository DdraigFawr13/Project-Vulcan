// Playtest 2026-12-22-1736-desktop, note F12: closing the decision card with the clock paused leaves no way back to the choice.
// Fails while the bug is there and passes once it is fixed. Run it from the project's root, with the app served:
//   PLAYTEST_URL=http://127.0.0.1:5301/ node --test .playtest/runs/2026-12-22-1736-desktop/repro/F12.repro.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const PAGE = process.env.PLAYTEST_URL ?? 'http://localhost:43677/';
const VIEW = {
  desktop: { viewport: { width: 1280, height: 800 } },
  phone: { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true },
}['desktop'];

/** Chromium from the project's Playwright, or the global one when the project's has no browser here. */
async function launch() {
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined;
  const start = (dir) => createRequire(join(dir, 'noop.js'))('playwright').chromium.launch({ headless: true, executablePath });
  try {
    return await start(process.cwd());
  } catch {
    return start(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim());
  }
}

test("a closed turning point card can be opened again while the game is paused", { timeout: 110_000 }, async (t) => {
  const browser = await launch();
  t.after(() => browser.close());
  const page = await (await browser.newContext(VIEW)).newPage();
  await page.goto(new URL('?seed=wren-beck', PAGE).href); // the world the tester's New game rolled
  await page.getByRole('button', { name: 'Look', exact: true }).last().click(); // valley 3, Dinfach Vale
  await page.getByRole('button', { name: 'Settle here' }).click();
  await page.getByTestId('arrive').click();
  await page.getByRole('button', { name: 'Laws', exact: true }).click();
  await page.getByRole('button', { name: 'Show the work hours law' }).click();
  await page.getByRole('button', { name: 'Long days', exact: true }).click();
  await page.getByTestId('panel').getByText(/\d grumble/).first().waitFor();
  const nextEvent = async () => {
    const before = await page.getByTestId('clock').innerText();
    await page.getByTestId('jump-open').click();
    await page.getByTestId('jump-next').click();
    await page.waitForFunction(
      (was) => document.querySelector('[data-testid=clock]').innerText !== was && document.querySelector('[data-testid=jump-line]').hidden,
      before,
    );
  };
  const card = page.getByTestId('decision');
  for (let i = 0; i < 8 && !(await card.isVisible()); i++) await nextEvent();
  await card.getByText('Conall turns down a dark road').waitFor();
  await card.locator('.cardclose').click();
  // The four places the tester tried; the card, or its Think again, may come back at any of them.
  const back = async () => card.waitFor({ timeout: 1500 }).then(() => true, () => false);
  let found = await back();
  const conall = page.locator('.pslot[data-name="Conall"]');
  const tries = [
    () => conall.click(),
    () => conall.locator('.darkmark').click(),
    () => page.getByRole('button', { name: 'Asks', exact: true }).click(),
    async () => {
      await page.locator('.alertplate').click();
      await page.getByTestId('alert-show').first().click();
    },
  ];
  for (const go of tries) {
    if (found) break;
    await go();
    found = await back();
  }
  assert.ok(found, 'time has not run, so the choice can still be made');
});
