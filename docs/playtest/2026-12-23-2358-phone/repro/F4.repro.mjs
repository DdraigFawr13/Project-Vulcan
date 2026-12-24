// Playtest 2026-12-23-2358-phone, note F4: a planned room's map label shows through the top line, over the date, weather and mood.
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

test('no map label is drawn behind the date, weather and mood words', { timeout: 110_000 }, async (t) => {
  const browser = await launch();
  t.after(() => browser.close());
  const page = await (await browser.newContext(VIEW)).newPage();
  // Next event stops at each building plan, as "Change what stops play" allows.
  await page.addInitScript(() => {
    const kinds = ['death', 'attack', 'food', 'family', 'comings', 'sickness', 'quarrel', 'asks', 'danger', 'mood', 'ways', 'world', 'turns', 'cards'];
    localStorage.setItem('vulcan.stops', JSON.stringify({ ...Object.fromEntries(kinds.map((k) => [k, 'quiet'])), works: 'pause' }));
  });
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
  const paused = () => page.waitForFunction(() => document.querySelector('[data-testid="speed-0"]')?.getAttribute('aria-pressed') === 'true' && document.querySelector('[data-testid="jump-stop"]')?.checkVisibility() === false);
  const nextEvent = async () => {
    await page.getByTestId('jump-open').click();
    await page.getByTestId('jump-next').click();
    await page.getByTestId('jump-stop').waitFor();
    await paused();
  };
  // Run from plan to plan until the cottage's second room is planned.
  for (let i = 0; i < 10; i += 1) {
    await nextEvent();
    if (/second room/.test((await page.getByTestId('alert').getAttribute('aria-label')) ?? '')) break;
  }
  // The strip the date, weather and mood words stand on, without the words: what the map shows behind them.
  const clip = await page.locator('.topline').evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { x: r.x, y: Math.round(r.bottom - 44), width: r.width, height: 44 };
  });
  await page.addStyleTag({ content: '.bar > * { visibility: hidden !important; }' });
  const png = (await page.screenshot({ clip })).toString('base64');
  const bright = await page.evaluate(async (data) => {
    const img = new Image();
    img.src = `data:image/png;base64,${data}`;
    await img.decode();
    const g = new OffscreenCanvas(img.width, img.height).getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, img.width, img.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) n += d[i] > 66 && d[i] > d[i + 1] + 4 && d[i + 1] > d[i + 2] && d[i + 2] > 0.7 * d[i];
    return n;
  }, png);
  // A label's letters are hundreds of pale pixels; the dimmed ground alone has next to none.
  assert.ok(bright < 40, `${bright} pale pixels of a map label lie behind the date, weather and mood words`);
});
