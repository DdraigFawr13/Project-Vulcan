import { defineConfig, devices } from '@playwright/test';

// PLAYWRIGHT_CHROMIUM_PATH (set by .claude/hooks/session-start.sh in cloud sessions) points at a
// preinstalled Chromium when the pinned build is missing; CI leaves it unset.
const chromium = {
  ...devices['Desktop Chrome'],
  ...(process.env.PLAYWRIGHT_CHROMIUM_PATH
    ? { launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } }
    : {}),
};

/** Specs whose jumps run weeks of play at once, or that time the page against the wall clock:
 * they run after the rest (in CI, in a job of their own). */
const ALONE = /(hunger|discover|loadhitch|asks|lord|felt|magic4|cards|purpose|why|fire)\.spec\.ts$/;

export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: false,
  // Two workers since the smoke stopped timing the clock (audit 2026-11-18): 1.9 to 1.5 min locally.
  workers: 2,
  // No retries: a test that passes only on retry is not green (VER-04).
  retries: 0,
  reporter: 'list',
  // A failure keeps a screenshot and the page's text. No trace: recording every test took a fifth of
  // the run (6.8 min against 5.4 locally, 2026-12-23). BROWSER_TRACE=1 keeps a failed test's trace;
  // in CI, re-run the failed job with "Enable debug logging" ticked.
  use: {
    baseURL: 'http://127.0.0.1:4173',
    screenshot: 'only-on-failure',
    trace: process.env.BROWSER_TRACE ? 'retain-on-failure' : 'off',
  },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    timeout: 180_000,
    reuseExistingServer: !process.env.CI,
  },
  // Chromium only (the smoke, the phone sheets and three bug checks). Add engines only for a
  // concrete compatibility need.
  // Two lanes. `chromium` holds every spec but the long jumps, two at a time. A jump runs as fast as
  // the device allows (src/worker/pace.ts), so a long one's time is the runner's free CPU: the
  // hunger spec's first Next event runs about 77 days in 13.7 s alone here and missed
  // `skipOnce`'s 30 s beside another worker in CI (PR #186). `alone` runs such specs after
  // `chromium` has finished, two files at a time (VER-11). A failure in `chromium` skips them, and
  // naming one of these specs runs all of `chromium` first unless `--no-deps` is passed.
  // CI runs each lane in a job of its own: a new project here needs its name in ci.yml's `lane`.
  projects: [
    { name: 'chromium', use: chromium, testIgnore: ALONE },
    { name: 'alone', use: chromium, testMatch: ALONE, dependencies: ['chromium'] },
  ],
});
