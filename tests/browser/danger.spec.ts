import { expect, test, type Page } from '@playwright/test';
import {
  chooseSpeed,
  clickMap,
  openLaw,
  openSheet,
  pause,
  phoneRules,
  settle,
  tick,
} from './helpers';

// P8 Slice 10 (V-440): the danger line at 390 px on a raid that test mode brings. It names the camp
// under the weather, its patch at the map's edge moves the view there, a tap opens the page with
// levers that lead to their laws; a jump past the raid leaves "Over: ..." until it is opened, and the
// Valley page lists it. Which words, order and facts: dangerview.test.ts and dangerline.test.ts.
// Set SHOTS=1 to save pictures to tmp/shots.
test.describe.configure({ mode: 'serial', timeout: 90_000 });

let page: Page;
const errors: string[] = [];
const shot = (name: string) =>
  process.env['SHOTS']
    ? page.screenshot({ path: `tmp/shots/${name}.png` }).then(() => undefined)
    : undefined;
const line = () => page.getByTestId('danger');
const edge = () => page.getByTestId('danger-edge');
const over = () => page.getByTestId('danger-over');
/** How many ends wait to be opened: the one named, and its "+1". */
const waiting = async () => {
  if (!(await over().isVisible())) return 0;
  return 1 + Number(/ \+(\d+)$/.exec((await over().textContent()) ?? '')?.[1] ?? 0);
};
const panel = () => page.getByTestId('panel');
const levers = () => panel().getByTestId('danger-can');

test.beforeAll(async ({ browser }) => {
  page = await (await browser.newContext()).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'smoke', 2, true, 'note');
});
test.afterAll(() => page.context().close());

test('a camp stands on the line, and the patch at the edge leads the view to it', async () => {
  await expect(line()).toBeHidden();
  await clickMap(page, -60, -224);
  await panel().getByRole('button', { name: 'Bring raiders' }).click();
  await page.keyboard.press('Escape');
  // The history of dangers is kept as minutes pass.
  await chooseSpeed(page, 1);
  await expect(line()).toBeVisible();
  await pause(page);
  await expect(line()).toHaveText(/^!Raiders of \w+ camp /);
  const box = (await line().boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  await expect(edge()).toBeVisible();
  await expect(edge()).toHaveAttribute('data-kind', 'raid');
  await shot('danger-camp');
  expect(await phoneRules(page)).toEqual([]);
  // The mood word above the line keeps its 44 px: nothing lies over any of it.
  const free = await page.locator('#hud .skyline button:not(.skyword)').evaluate((b) => {
    const r = b.getBoundingClientRect();
    const hit = [1, r.height / 2, r.height - 1].map((dy) => {
      const e = document.elementFromPoint(r.left + r.width / 2, r.top + dy);
      return !!e && b.contains(e);
    });
    return { height: r.height, hit };
  });
  expect(free.height).toBeGreaterThanOrEqual(44);
  expect(free.hit).toEqual([true, true, true]);
  const at = await tick(page);
  await edge().click();
  await expect(edge()).toBeHidden();
  await shot('danger-seen');
  expect(await tick(page)).toBe(at);
});

test('its page says what we can do, and each row leads to its lever', async () => {
  await line().click();
  await expect(panel().locator('h2')).toHaveText(/^Raiders of \w+ camp$/);
  await expect(panel()).toHaveAttribute('data-kind', 'danger');
  await expect(levers().locator('b')).toHaveText(['Tribute', 'Militia', 'Bell']);
  for (const row of await levers().all())
    expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  expect(await phoneRules(page)).toEqual([]);
  await shot('danger-page');
  await levers().first().click();
  const law = panel().getByRole('group', { name: 'Tribute law' });
  await law.getByRole('button', { name: 'Refuse' }).click();
  await openLaw(page, 'militia');
  await panel().getByRole('button', { name: 'Every able' }).click();
  // The page of the danger says the setting as it stands.
  await page.keyboard.press('Escape');
  await line().click();
  await expect(levers().first()).toContainText('Refuse.');
  await page.keyboard.press('Escape');
});

test('a jump past the raid leaves "Over" until it is opened', async () => {
  await page.getByTestId('jump-open').click();
  await page.getByTestId('jump-month').click();
  await expect(page.getByTestId('jump-open')).toHaveAttribute('aria-pressed', 'false', {
    timeout: 60_000,
  });
  await expect(over()).toHaveText(/^Over: the /);
  await shot('danger-over');
  expect(await phoneRules(page)).toEqual([]);
  // The raid, and the fire if a torch was thrown: each stays until it is opened itself.
  const read: string[] = [];
  for (let left = await waiting(); left > 0; left -= 1) {
    const words = (await over().textContent())!.replace(/^Over: (.*?)( · \+\d+)?$/, '$1');
    await over().click();
    await expect(panel().locator('h2')).toHaveText(new RegExp(`^${words}$`, 'i'));
    await expect(panel()).toContainText('What might have helped');
    await shot(`danger-after${read.length}`);
    read.push(words);
    await page.keyboard.press('Escape');
    await expect.poll(waiting).toBe(left - 1);
  }
  expect(read.filter((w) => w.startsWith('the raid from'))).toHaveLength(1);
});

test('the Valley page has a door to them all', async () => {
  await openSheet(page, 'town');
  const door = page.getByTestId('show-dangers');
  await expect(door).toContainText(/[12] past/);
  await door.scrollIntoViewIfNeeded();
  await shot('danger-door');
  await door.click();
  await expect(panel().locator('h2')).toHaveText('Dangers');
  await shot('danger-list');
  await levers().filter({ hasText: 'The raid from' }).click();
  await expect(panel().locator('h2')).toHaveText(/^The raid from \w+$/);
  expect(await phoneRules(page)).toEqual([]);
  expect(errors).toEqual([]);
});
