// Playtest 2026-12-22-1736-desktop, note F6: the open Alerts list misses a new alert, and Show covers the alert text.
// Fails while the bug is there and passes once it is fixed. Run it from the project's root, with the app served:
//   PLAYTEST_URL=http://127.0.0.1:5301/ node --test .playtest/runs/2026-12-22-1736-desktop/repro/F6.repro.mjs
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

test("a new alert shows in the open Alerts list with its text uncovered", { timeout: 110_000 }, async (t) => {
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
  await nextEvent(); // the flood, day 14
  await page.locator('.alertplate').click();
  await page.getByRole('heading', { name: 'Alerts' }).waitFor();
  await nextEvent(); // Donnchad refuses, day 15
  await page.locator('.alertplate', { hasText: 'Refusing the long days: Donnchad' }).waitFor();
  const row = page.getByTestId('panel').locator('.line', { hasText: 'Refusing the long days: Donnchad' });
  const listed = (await row.count()) > 0;
  if (!listed) await page.locator('.alertplate').click();
  await row.waitFor();
  // Whether the Show button's box cuts into a line of the sentence above it by more than 2 px.
  const covered = await row.evaluate((el) => {
    const show = el.querySelector('.show').getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(el.lastElementChild.firstChild);
    return [...range.getClientRects()].some(
      (r) => r.left < show.right && show.left < r.right && r.top < show.top && r.bottom > show.top + 2,
    );
  });
  assert.deepEqual({ listed, covered }, { listed: true, covered: false });
});
