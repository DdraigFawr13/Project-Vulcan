// Playtest 2026-12-22-1736-phone, note F5: the Show button on an alert is drawn over the line of text above it.
// Fails while the bug is there and passes once it is fixed. Run it from the project's root, with the app served:
//   PLAYTEST_URL=http://127.0.0.1:5301/ node --test .playtest/runs/2026-12-22-1736-phone/repro/F5.repro.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const PAGE = process.env.PLAYTEST_URL ?? 'http://127.0.0.1:5301/';
const VIEW = {
  desktop: { viewport: { width: 1280, height: 800 } },
  phone: { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true },
}['phone'];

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

test('the Show button does not cover the words of its alert', { timeout: 110_000 }, async (t) => {
  const browser = await launch();
  t.after(() => browser.close());
  const page = await (await browser.newContext(VIEW)).newPage();
  await page.goto(new URL('?seed=fox-cross', PAGE).href); // the seed the tester's die rolled
  // Settle valley 3, arrive, and set Work hours to Long days while paused at 06:00 on day 1.
  await page.getByTestId('valley-3').click({ timeout: 40_000 });
  await page.getByRole('button', { name: 'Settle here' }).click();
  await page.getByTestId('arrive').click({ timeout: 30_000 });
  await page.getByRole('button', { name: 'More' }).click();
  await page.getByTestId('open-laws').click();
  await page.locator('.lawfold[data-law="work-hours"] .fold').click();
  await page.getByRole('button', { name: 'Long days', exact: true }).click();
  await page.locator('.ans').first().waitFor();
  const jumpTo = async (alert) => {
    await page.getByTestId('jump-open').click();
    await page.getByTestId('jump-next').click();
    await page.getByTestId('alert').filter({ hasText: alert }).waitFor({ timeout: 40_000 });
  };
  await jumpTo('Refusing the long days');
  await page.getByTestId('alert').click();
  await page.getByTestId('alert-show').first().waitFor();
  // How far the button reaches into a line of the alert's words that it also overlaps sideways, in px.
  const covered = await page.getByTestId('alert-show').first().evaluate((button) => {
    const b = button.getBoundingClientRect();
    const range = document.createRange();
    let most = 0;
    for (const node of button.parentElement.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      range.selectNodeContents(node);
      for (const r of range.getClientRects())
        if (r.width > 1 && r.right > b.left && r.left < b.right)
          most = Math.max(most, Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top));
    }
    return Math.round(most);
  });
  assert.ok(covered <= 1, `the Show button covers ${covered} px of a line of the alert's words`);
});
