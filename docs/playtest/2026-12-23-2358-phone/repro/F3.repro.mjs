// Playtest 2026-12-23-2358-phone, note F3: a thought in the first person ends in "their will".
// Fails while the bug is there and passes once it is fixed. Run it from the project's root, with the app served:
//   PLAYTEST_URL=<url> node --test <this file>
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const PAGE = process.env.PLAYTEST_URL ?? 'http://localhost:5199/';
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

test('someone thinking of their own long days says "my will", not "their will"', { timeout: 110_000 }, async (t) => {
  const browser = await launch();
  t.after(() => browser.close());
  const page = await (await browser.newContext(VIEW)).newPage();
  // The tester's valley: New game rolls a random seed, and theirs showed "Seed marl-llyn".
  await page.goto(new URL('/?seed=marl-llyn', PAGE).href);
  await page.getByTestId('valley-1').waitFor({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Settle here' }).click();
  await page.getByTestId('arrive').click();
  await page.locator('.pslot').first().waitFor();
  // Laws, Work hours, Long days; then back to the map.
  await page.getByTestId('menu-laws').click();
  await page.getByRole('button', { name: 'Show the work hours law' }).click();
  await page.getByRole('button', { name: 'Long days' }).click();
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    window.said = new Set();
    const read = () => document.querySelectorAll('.bubble').forEach((b) => window.said.add(b.textContent));
    new MutationObserver(read).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  const paused = () => page.waitForFunction(() => document.querySelector('[data-testid="speed-0"]')?.getAttribute('aria-pressed') === 'true' && document.querySelector('[data-testid="jump-stop"]')?.checkVisibility() === false);
  const nextEvent = async () => {
    await page.getByTestId('jump-open').click();
    await page.getByTestId('jump-next').click();
    await page.getByTestId('jump-stop').waitFor();
    await paused();
  };
  await nextEvent();
  const said = await page.evaluate(() => [...window.said]);
  assert.deepEqual(said.filter((t) => /\bI\b.*\btheir will\b/.test(t)), []);
});
