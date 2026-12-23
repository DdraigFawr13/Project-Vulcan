import { expect, test, type Page } from '@playwright/test';
import { clearMap, clickMap, openSheet, pause, phoneRules, settle, tick } from './helpers';

// The main screen (8U Slice 3 part 2, docs/FIRELIT_CLOTH.md "Where everything goes"), paused on
// Day 1: every control of the old bar, ⋯, strip and time plates is reached in the taps the table
// lists; the bell is one tap; a lit pause plays on; the menu pads for a phone's own strip; a short
// phone keeps 40% of its height for the map; and a wide screen docks the page beside the rest.
test.describe.configure({ mode: 'serial', timeout: 90_000 });

let page: Page;
const errors: string[] = [];
const panel = () => page.getByTestId('panel');
const title = () => panel().locator('h2');
const shot = (name: string) => page.screenshot({ path: `test-results/main-${name}.png` });

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'smoke', 2);
});
test.afterAll(() => page.close());

test('the top line, the menu, the book and the map reach every page in the taps listed', async () => {
  await expect(page.getByTestId('valley-name')).not.toBeEmpty();
  await expect(page.getByTestId('clock')).toContainText('1 Thawmonth, Year 1 · 06:00');
  expect(await phoneRules(page)).toEqual([]);
  await shot('map');
  /** Taps these in turn from the clear map, and reads the page's title there. */
  const reach = async (taps: readonly string[], says: string | RegExp) => {
    for (const id of taps) await page.getByTestId(id).click();
    await expect(title()).toHaveText(says);
    expect(await phoneRules(page), taps.join(', ')).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(panel()).toBeHidden();
  };
  const valley = await page.getByTestId('valley-name').innerText();
  for (const one of ['top-line', 'menu-valley', 'mood']) await reach([one], valley);
  await reach(['sky'], 'The river');
  await reach(['menu-valley', 'show-river'], 'The river');
  await reach(['menu-valley', 'show-hall'], 'The hall');
  await reach(['menu-valley', 'show-market'], 'The market');
  await reach(['menu-people'], 'People');
  await reach(['menu-people', 'open-people'], 'People');
  await reach(['menu-laws'], 'Laws');
  await reach(['menu-stores'], 'Stores');
  await reach(['menu-stores', 'open-build'], 'Stores');
  await reach(['menu-moot'], 'The moot');
  await reach(['book', 'open-dawn'], 'Yesterday');
  await reach(['book', 'open-ledger'], 'The ledger');
  await reach(['book', 'open-region'], 'The region');
  await reach(['book', 'open-stops'], 'What stops play');
  await reach(['book', 'open-saves'], 'Saves');
  await reach(['jump-open', 'tray-stops'], 'What stops play');
  // The build's version moved from the bar to the foot of Saves.
  await openSheet(page, 'saves');
  await expect(page.getByTestId('version-line')).toContainText(/v\d+\.(\d+|dev)/);
  await page.keyboard.press('Escape');
});

test('a menu word is lit while its page is up, and a second tap goes back to the map', async () => {
  const laws = page.getByTestId('menu-laws');
  await laws.click();
  await expect(laws).toHaveAttribute('aria-pressed', 'true');
  await laws.click();
  await expect(panel()).toBeHidden();
  await expect(laws).toHaveAttribute('aria-pressed', 'false');
  // From one word's page straight to another's.
  await laws.click();
  await page.getByTestId('menu-stores').click();
  await expect(title()).toHaveText('Stores');
  await expect(laws).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Escape');
});

test('Names, the green and Below ground are two taps, and ✕ comes back to the surface', async () => {
  const map = page.getByTestId('map-tools');
  await map.click();
  await shot('maplist');
  await page.getByTestId('to-green').click();
  await expect(page.getByTestId('to-green')).toBeHidden();
  await map.click();
  await page.getByTestId('below-ground').click();
  await expect(page.getByTestId('level')).toHaveText('−1');
  await expect(page.getByTestId('unreached')).toBeVisible();
  expect(await phoneRules(page)).toEqual([]);
  await page.getByRole('button', { name: 'Level down' }).click();
  await expect(page.getByTestId('level')).toHaveText('−2');
  await page.getByRole('button', { name: 'Back to the surface' }).click();
  await expect(page.getByTestId('levels')).toBeHidden();
  await expect(page.getByTestId('unreached')).toBeHidden();
});

test('a tapped tile is a low sheet with the map above it; a word is a tall page', async () => {
  await clickMap(page, 60, -120);
  await expect(title()).toContainText(/Tile|\w/);
  expect((await panel().boundingBox())!.height).toBeLessThanOrEqual(844 * 0.4 + 1);
  await page.keyboard.press('Escape');
  await openSheet(page, 'laws');
  const box = (await panel().boundingBox())!;
  const menu = (await page.locator('.menuwords').boundingBox())!;
  expect(box.height).toBeGreaterThan(844 * 0.7);
  expect(box.y + box.height).toBeLessThanOrEqual(menu.y + 1);
  await page.keyboard.press('Escape');
});

test('the longest date ends short of the pause, on a narrow phone too', async () => {
  for (const width of [390, 360]) {
    await page.setViewportSize({ width, height: 844 });
    const gap = await page.evaluate(() => {
      const clock = document.querySelector('.clock')!;
      const long = clock.cloneNode(true) as HTMLElement;
      long.firstChild!.textContent = '28 Harvestmonth, Year 12 · ';
      clock.after(long);
      const words = document.createRange();
      words.selectNodeContents(long);
      const pause = document.querySelector('[data-testid="speed-0"]')!;
      const room = pause.getBoundingClientRect().left - words.getBoundingClientRect().right;
      long.remove();
      return room;
    });
    expect(gap, `${width} px`).toBeGreaterThan(0);
  }
  await page.setViewportSize({ width: 390, height: 844 });
});

test('the lit pause plays on at the speed it had, and pauses again', async () => {
  const at = await tick(page);
  const button = page.getByTestId('speed-0');
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await button.click();
  await expect.poll(() => tick(page)).toBeGreaterThan(at);
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await pause(page);
});

test('the menu clears a phone’s own strip, and a short phone keeps 40% for the map', async () => {
  const word = async () => (await page.getByTestId('menu-laws').boundingBox())!;
  const before = await word();
  // A made-up inset, as a phone with a home bar reports.
  await page.evaluate(() => document.documentElement.style.setProperty('--safe-bottom', '34px'));
  const after = await word();
  expect(after.height).toBeGreaterThanOrEqual(44);
  expect(before.y - after.y).toBeCloseTo(34, 0);
  expect(844 - (after.y + after.height)).toBeGreaterThanOrEqual(34);
  await openSheet(page, 'laws');
  const sheet = (await panel().boundingBox())!;
  expect(sheet.y + sheet.height).toBeLessThanOrEqual(after.y + 1);
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.documentElement.style.removeProperty('--safe-bottom'));
  await page.setViewportSize({ width: 390, height: 664 });
  await expect.poll(() => clearMap(page).then((m) => m.height)).toBeGreaterThanOrEqual(664 * 0.4);
  expect(await phoneRules(page)).toEqual([]);
  await shot('short');
});

test('a tablet keeps the news and the band clear of the page', async () => {
  await page.setViewportSize({ width: 800, height: 844 });
  await openSheet(page, 'laws');
  const sheet = (await panel().boundingBox())!;
  const news = (await page.locator('.lower').boundingBox())!;
  expect(sheet.y + sheet.height).toBeLessThanOrEqual(news.y + 1);
  await page.keyboard.press('Escape');
});

test('a wide screen docks the page on the right, and nothing lies under it', async () => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible();
  await openSheet(page, 'town');
  const left = (await panel().boundingBox())!.x;
  for (const id of ['speed-0', 'jump-open', 'bell', 'map-tools', 'menu-moot', 'alert']) {
    const spot = page.getByTestId(id);
    if (!(await spot.isVisible())) continue;
    const box = (await spot.boundingBox())!;
    expect(box.x + box.width, id).toBeLessThanOrEqual(left + 1);
  }
  await shot('wide');
  await page.keyboard.press('Escape');
});

test('no page error on the way', () => {
  expect(errors).toEqual([]);
});
