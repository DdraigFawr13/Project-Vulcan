// Playtest <runId>, note <F#>: <the bug in one line>.
// Fails while the bug is there and passes once it is fixed. Run it from the project's root, with the app served:
//   PLAYTEST_URL=<url> node --test <this file>
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const PAGE = process.env.PLAYTEST_URL ?? '<the run url>';
const VIEW = {
  desktop: { viewport: { width: 1280, height: 800 } },
  phone: { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true },
}['<desktop or phone>'];

/** Playwright from the project, then from the global install. */
function playwright() {
  try {
    return createRequire(join(process.cwd(), 'package.json'))('playwright');
  } catch {
    const root = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim();
    return createRequire(join(root, 'noop.js'))('playwright');
  }
}

test('<what a person expects, from the note>', { timeout: 60_000 }, async (t) => {
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined;
  const browser = await playwright().chromium.launch({ headless: true, executablePath });
  t.after(() => browser.close());
  const page = await (await browser.newContext(VIEW)).newPage();
  await page.goto(PAGE);
  // <The note's steps.>
  // <Exactly one assert: what a person expects.>
});
