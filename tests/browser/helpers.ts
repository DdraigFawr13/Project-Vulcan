import { expect, type Locator, type Page } from '@playwright/test';

// Shared by the browser specs, so a browser lesson is applied once (audit 2026-11-18 F12).

/** The last snapshot's tick, as the test-mode readout shows it. */
export const tick = async (page: Page) =>
  Number(await page.getByTestId('debug').getAttribute('data-tick'));

/** The alert line's text. */
export const alertText = async (page: Page) =>
  (await page.getByTestId('alert').getAttribute('aria-label')) ?? '';

type StopAct = 'pause' | 'slow' | 'note' | 'quiet';

/** Sets every stop kind on this page's device (V-191) before it loads, but for the kinds named in
 * `except`: `slow` makes Next event stop at every notable line, as these specs were written for;
 * `note` lets play run unpaused. Decision cards (8P Slice 2) are `quiet` unless named, so a spec
 * written before them still stops on its own lines. Season and year recaps are off unless `recaps` (recaps.spec.ts),
 * so a run past a season's turn is not paused by its recap. */
export const stopsAll = (
  page: Page,
  act: StopAct,
  except: Record<string, StopAct> = {},
  recaps = false,
) =>
  page.addInitScript(
    ([a, but, on]) => {
      const kinds = ['death', 'attack', 'food', 'family', 'comings', 'sickness', 'quarrel'];
      const all = [...kinds, 'asks', 'danger', 'mood', 'works', 'ways', 'world', 'turns'];
      localStorage.setItem(
        'vulcan.stops',
        JSON.stringify({ ...Object.fromEntries(all.map((k) => [k, a])), cards: 'quiet', ...but }),
      );
      // Only before the first load: a reload keeps what the spec switched since.
      if (localStorage.getItem('vulcan.recaps') === null)
        localStorage.setItem('vulcan.recaps', JSON.stringify({ season: on, year: on }));
    },
    [act, except, recaps] as const,
  );

/** Sets one stop kind from the jump tray's "Change what stops play", as a player would. */
export async function setStop(page: Page, kind: string, act: StopAct) {
  await page.getByTestId('jump-open').click();
  await page.getByTestId('tray-stops').click();
  await page.getByTestId(`stop-${kind}-${act}`).click();
  await expect(page.getByTestId(`stop-${kind}-${act}`)).toHaveAttribute('aria-pressed', 'true');
}

/** Chooses a running speed from the speed plate's list. */
export async function chooseSpeed(page: Page, speed: number, how: 'click' | 'tap' = 'click') {
  await page.getByTestId('speed-plate')[how]();
  await page.getByTestId(`speed-${speed}`)[how]();
}

/** The menu word each page sits under; the others are in the book. */
const WORD: Record<string, string> = {
  town: 'valley',
  work: 'people',
  people: 'people',
  laws: 'laws',
  stock: 'stores',
  build: 'stores',
  asks: 'moot',
};

/** Opens a page as a player would (8U Slice 3): a menu word and, where the word holds two, its tab;
 * or the book on the map and a line of its list, closing a phone's page first, as it covers the
 * book. */
export async function openSheet(page: Page, sheet: string) {
  const word = WORD[sheet];
  const tab = page.getByTestId(`open-${sheet}`);
  if (!word) {
    if (!(await page.getByTestId('book').isVisible())) await page.keyboard.press('Escape');
    await page.getByTestId('book').click();
    return tab.click();
  }
  if (!(await tab.isVisible())) await page.getByTestId(`menu-${word}`).click();
  if (sheet === 'build' || sheet === 'work') await tab.click();
}

/** Opens a law's own page from the Laws word (8U Slice 4), by its name in lower case, from the list
 * or from another law. */
export async function openLaw(page: Page, law: string) {
  const list = page.getByTestId('all-laws');
  if (await list.isVisible()) await list.click();
  else if (!(await page.locator('.lawfold').first().isVisible())) await openSheet(page, 'laws');
  await page.getByRole('button', { name: `Show the ${law} law` }).click();
  await expect(list).toBeVisible();
}

/** Pauses, if the game runs: a tap on the lit pause plays on. */
export async function pause(page: Page) {
  const button = page.getByTestId('speed-0');
  if ((await button.getAttribute('aria-pressed')) !== 'true') await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
}

/** Plays at `speed` until an animal (of `kind`, if named) is drawn, then pauses with it still and in
 * view: its canvas spot is `data-animal-at`. Only one on seen land is drawn (V-213), and until the
 * pause lands it may walk on, even onto unseen land (CI on PRs #192 and #193 tapped bare marsh), so
 * it looks until two looks find it on the same spot; if it is gone, it plays on and tries again. */
export async function stillAnimal(page: Page, speed: number, kind?: string) {
  const game = page.locator('#game');
  // A look waits two frames, so the renderer has written its answer (null with none drawn).
  const look = async () => {
    await game.evaluate(async (g, detail) => {
      g.dispatchEvent(new CustomEvent('vulcan:find-animal', { detail }));
      for (let i = 0; i < 2; i += 1) await new Promise((done) => requestAnimationFrame(done));
    }, kind);
    return game.getAttribute('data-animal-map');
  };
  let still = false;
  for (let tries = 0; tries < 5 && !still; tries += 1) {
    await chooseSpeed(page, speed);
    await expect.poll(look, { timeout: 40_000 }).not.toBeNull();
    await pause(page);
    let last: string | null = null;
    let state = 'moving';
    await expect
      .poll(async () => {
        const at = await look();
        state = at === null ? 'gone' : at === last ? 'still' : 'moving';
        last = at;
        return state;
      })
      .not.toBe('moving');
    still = state === 'still';
  }
  expect(still, 'an animal stays drawn once play is paused').toBe(true);
}

/** Opens `/?seed=<seed>` at 390 x 844, settles valley `site` and arrives, paused on Day 1. Every
 * stop kind but those in `except` is set to `stops` (Slow unless named: Next event stops at every
 * notable line). */
export async function settle(
  page: Page,
  seed: string,
  site: number,
  debug = true,
  stops: StopAct = 'slow',
  except: Record<string, StopAct> = {},
  recaps = false,
) {
  await stopsAll(page, stops, except, recaps);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/?seed=${seed}${debug ? '&debug' : ''}`);
  // The picker waits on the seed's Story Generator world and its history (P1.6): about 5 s here.
  await expect(page.locator('[data-card]')).toHaveCount(3, { timeout: 20_000 });
  await page.getByTestId(`valley-${site}`).click();
  await page.getByRole('button', { name: 'Settle here' }).click();
  await page.getByTestId('arrive').click();
  await expect(page.locator('.pslot').first()).toBeVisible();
}

/** The part of the map the page leaves clear, between the bar and the band under it, in page px;
 * `middle` is where the camera centres. */
export const clearMap = (page: Page) =>
  page.evaluate(() => {
    const edge = (name: string) =>
      parseFloat(document.getElementById('hud')!.style.getPropertyValue(name));
    const [top, bottom] = [edge('--bar-h'), innerHeight - edge('--foot-h')];
    const middle = { x: innerWidth / 2, y: (top + bottom) / 2 };
    return { top, bottom, height: bottom - top, middle };
  });

/** Waits until the map has drawn its view. It reads a touch by the view it last drew, so one sent
 * in the same frame as a Show or a drag lands on the tile that was there before (sheets.spec.ts
 * did, once the tests ran untraced and so faster). */
export const mapDrawn = (page: Page) =>
  page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );

/** A click on the map, `dx` and `dy` px from the middle of its clear part. */
export async function clickMap(page: Page, dx: number, dy: number) {
  await mapDrawn(page);
  const { middle } = await clearMap(page);
  await page.mouse.click(middle.x + dx, middle.y + dy);
}

/** Next event once: runs to the next notable line set to Pause or Slow (with `settle`'s Slow, any
 * notable line) and waits until it has stopped there, paused. */
export async function skipOnce(page: Page) {
  const from = await tick(page);
  // The buttons are in place (the bar never moves, the tray opens at once), so the clicks skip
  // Playwright's wait for two still frames, and the tick is polled every 50 ms: on a slow runner
  // mid-skip frames are slow, and those waits cost about a second a skip, which took the smoke past
  // its CI limit (PR #69).
  await page.getByTestId('jump-open').click({ force: true });
  await page.getByTestId('jump-next').click({ force: true });
  await expect.poll(() => tick(page), { intervals: [50] }).toBeGreaterThan(from);
  await expect(page.getByTestId('jump-open')).toHaveAttribute('aria-pressed', 'false', {
    timeout: 30_000,
  });
}

/** Unfolds a row of the Stores pages by its name, which shows its notes and plans. */
export async function unfold(row: Locator) {
  const name = row.locator('.tname').first();
  if ((await name.getAttribute('aria-expanded')) !== 'true') await name.click();
  await expect(name).toHaveAttribute('aria-expanded', 'true');
}

/** Chooses a kind of work on People by work: its word, then the one under it. */
export async function chooseWork(page: Page, word: string, job?: string) {
  const panel = page.getByTestId('panel');
  await panel.locator(`.jobwords [data-heading="${word}"]`).click();
  if (job) await panel.locator(`.jobunder [data-job="${job}"]`).click();
}

/** Each bead's smallest side (px) on the page shown, found and measured in one page call (VR-73):
 * the game runs while the page is open, and a snapshot that redraws it between finding a button and
 * measuring it leaves a detached button with no box (0,0 in CI on PR #101). */
export const beadSides = (page: Page) =>
  page.evaluate(
    (selector) =>
      [...document.querySelectorAll(selector)].map((b) =>
        Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height),
      ),
    '[data-testid="panel"] .thread .bead',
  );

/** What breaks the phone rules on the screen as shown: tap targets under 44 px, text under 11 px,
 * or a page wider than the screen (UI_STYLE.md). Empty when the screen keeps them. */
export const phoneRules = (page: Page) =>
  page.evaluate(() => {
    const shown = (e: Element) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
    };
    const bad: string[] = [];
    for (const b of document.querySelectorAll('#hud button')) {
      const r = b.getBoundingClientRect();
      if (shown(b) && !b.closest('svg') && Math.min(r.width, r.height) < 44)
        bad.push(`tap ${Math.round(Math.min(r.width, r.height))} px: ${b.textContent}`);
    }
    const text = document.createTreeWalker(document.getElementById('hud')!, NodeFilter.SHOW_TEXT);
    while (text.nextNode()) {
      const parent = text.currentNode.parentElement;
      if (!parent || !text.currentNode.textContent!.trim() || parent.closest('svg')) continue;
      const size = parseFloat(getComputedStyle(parent).fontSize);
      if (shown(parent) && size < 11) bad.push(`text ${size} px: ${text.currentNode.textContent}`);
    }
    if (document.documentElement.scrollWidth > innerWidth) bad.push('wider than the screen');
    return bad;
  });
