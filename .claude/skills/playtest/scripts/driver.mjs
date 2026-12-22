// Playwright driver for the playtest harness. The harness calls only the methods listed in createDriver's
// return value; none of them returns page text. Playwright is loaded from the project, then from the
// global install; when neither starts a browser the driver reports `missing` and the harness refuses every action.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';

/** Loaders for each Playwright to try: the project's, then the global one. */
function playwrights(cwd) {
  return [
    () => createRequire(join(cwd, 'package.json'))('playwright'),
    () => {
      const root = execFileSync('npm', ['root', '-g'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
      return createRequire(join(root, 'noop.js'))('playwright');
    },
  ];
}

/**
 * Start Chromium with the first Playwright that can. A project's pinned Playwright often loads but wants a
 * browser build the container doesn't have, so loading alone proves nothing.
 * @returns {Promise<object|null>} the browser, or null when none starts.
 */
async function launch(loaders) {
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH;
  for (const load of loaders) {
    try {
      return await load().chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
    } catch {
      // try the next one
    }
  }
  return null;
}

/** Whether a browser starts here at all. */
export async function browserStarts({ cwd = process.cwd(), loaders = playwrights(cwd) } = {}) {
  const browser = await launch(loaders);
  await browser?.close();
  return browser !== null;
}

/**
 * @param {{url:string, view:'desktop'|'phone', width:number, height:number}} config
 * @returns {Promise<object>} the driver, or `{ missing: true }` when no Playwright can start a browser.
 */
export async function createDriver(config, { cwd = process.cwd(), loaders = playwrights(cwd) } = {}) {
  const browser = await launch(loaders);
  if (!browser) return { missing: true };
  const phone = config.view === 'phone';
  const context = await browser.newContext({
    viewport: { width: config.width, height: config.height },
    deviceScaleFactor: 1,
    hasTouch: phone,
    isMobile: phone,
    acceptDownloads: false,
  });
  const events = [];
  let dialog = null;
  let promptText = '';
  let page;
  let cdp = null;
  const watch = (p) => {
    p.on('dialog', (d) => {
      dialog = d;
      promptText = '';
    });
    p.on('download', () => events.push('download'));
  };
  const use = async (p) => {
    page = p;
    cdp = null;
    watch(p);
    p.on('close', () => {
      const open = context.pages();
      if (page === p && open.length) use(open[open.length - 1]);
    });
  };
  context.on('page', (p) => use(p));
  await use(await context.newPage());
  try {
    await page.goto(config.url, { waitUntil: 'load', timeout: 30_000 });
  } catch {
    // A page that fails to load is what a person would see; the screenshot shows it.
  }
  let lastShot = null;
  const touch = async () => (cdp ??= await context.newCDPSession(page));

  return {
    async screenshot() {
      // A screenshot can stall while a native dialog is open; fall back to the last frame.
      const shot = page.screenshot({ type: 'png', caret: 'hide', animations: 'allow', timeout: 5_000 }).catch(() => null);
      const buf = await shot;
      if (buf) lastShot = buf;
      return lastShot ?? Buffer.alloc(0);
    },
    move: (x, y) => page.mouse.move(x, y),
    down: (button = 'left') => page.mouse.down({ button }),
    up: (button = 'left') => page.mouse.up({ button }),
    async tap(x, y, holdMs) {
      const s = await touch();
      await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await new Promise((r) => setTimeout(r, holdMs));
      await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    },
    wheel: (dx, dy) => page.mouse.wheel(dx, dy),
    async press(key) {
      if (dialog && (key === 'Enter' || key === 'Escape')) {
        const d = dialog;
        dialog = null;
        return key === 'Enter' ? d.accept(promptText) : d.dismiss();
      }
      try {
        await page.keyboard.press(key);
      } catch (e) {
        if (/Unknown key/i.test(String(e?.message))) {
          const err = new Error('unknown key');
          err.code = 'UNKNOWN_KEY';
          throw err;
        }
        throw e;
      }
    },
    async typeChar(ch) {
      if (dialog) {
        promptText += ch;
        return;
      }
      await page.keyboard.type(ch);
    },
    async nav(action) {
      const opts = { waitUntil: 'commit', timeout: 15_000 };
      try {
        if (action === 'back') await page.goBack(opts);
        else if (action === 'forward') await page.goForward(opts);
        else await page.reload(opts);
      } catch {
        // Nothing to go back to, or a slow page: the screenshot shows the result.
      }
    },
    dialog: () => (dialog ? dialog.message() : null),
    drainEvents: () => events.splice(0),
    /** Tests only: evaluate in the page. The harness never calls this. */
    debugEval: (fn) => page.evaluate(fn),
    async close() {
      await browser.close().catch(() => {});
    },
  };
}
