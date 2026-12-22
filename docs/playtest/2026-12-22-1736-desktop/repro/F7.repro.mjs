// Playtest 2026-12-22-1736-desktop, note F7: a refusal lists a reason that weighed for keeping the law.
// Fails while the bug is there and passes once it is fixed. Run it from the project's root, with the app served:
//   PLAYTEST_URL=http://127.0.0.1:5301/ node --test .playtest/runs/2026-12-22-1736-desktop/repro/F7.repro.mjs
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

test("a refusal does not give following someone who keeps the law as its reason", { timeout: 110_000 }, async (t) => {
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
  await nextEvent(); // Donnchad refuses, day 15
  await page.locator('.alertplate', { hasText: 'Refusing the long days: Donnchad' }).click();
  await page.getByTestId('panel').locator('.line', { hasText: 'Refusing the long days: Donnchad' }).locator('.why').first().click();
  await page.getByTestId('chain').waitFor();
  const reason = await page.getByTestId('chain').locator('.line', { hasText: 'Donnchad now refuses' }).innerText();
  assert.doesNotMatch(reason, /follows Hrutrek's lead/, 'Hrutrek keeps the long days, so his lead is no reason to refuse');
});
