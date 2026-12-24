import { expect, test, type Page } from '@playwright/test';
import { chooseSpeed, phoneRules, settle } from './helpers';

// Someone to follow (Phase 8P Slice 6, docs/SOMEONE_TO_FOLLOW.md) at 390 px: the first recap
// suggests whom; the one picked stands first with an eye and has a life page; when they die their
// life opens by itself with who comes next; and the choice is kept on the device. Which news stands
// first is src/ui/follow.test.ts; what a life tells is src/engine/lives and
// src/worker/followview.test.ts.
test.describe.configure({ mode: 'serial', timeout: 90_000 });

let page: Page;
const errors: string[] = [];
const panel = () => page.getByTestId('panel');
const shut = () => page.getByRole('button', { name: 'Close panel' }).click();
const slot = () => page.locator('.pslot');
const kept = () =>
  page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith('vulcan.follow.'))!;
    return JSON.parse(localStorage.getItem(key)!);
  });
/** Picks the first person offered, and says who. */
const pickFirst = async () => {
  const first = page.getByTestId('comes').locator('[data-follow]').first();
  const name = await first.locator('b').innerText();
  await first.click();
  await expect(page.getByTestId('follows')).toContainText(`You follow ${name} now`);
  return name;
};

/** Six grave wounds on the person whose page is open, by test mode's tool: one at least is mortal. A
 * redraw sets the tool back. */
const wound = async (on: Page) => {
  const sheet = on.getByTestId('panel');
  await sheet.locator('[data-tab="health"]').click();
  for (let i = 1; i <= 6; i += 1) {
    await sheet.getByLabel('Severity').selectOption('grave');
    await sheet.getByTestId('hurt-go').click();
    await expect(sheet.getByTestId('wound')).toHaveCount(i);
  }
  await on.getByRole('button', { name: 'Close panel' }).click();
};

test.beforeAll(async ({ browser }) => {
  page = await (await browser.newContext()).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'smoke', 2, true, 'note', { death: 'pause' }, true);
});
test.afterAll(() => page.context().close());

let name = '';

test('the first recap suggests whom to follow, who then stands first with an eye', async () => {
  await page.getByTestId('jump-open').click();
  await page.getByTestId('jump-season').click();
  await expect(panel()).toHaveAttribute('data-kind', 'recap', { timeout: 60_000 });
  await expect(page.getByTestId('comes').locator('[data-follow]')).toHaveCount(3);
  expect(await phoneRules(page)).toEqual([]);
  name = await pickFirst();
  await shut();
  await expect(slot().first().locator('.eyemark')).toBeVisible();
  await expect(slot().first()).toHaveAttribute('aria-label', new RegExp(`^${name}, .*followed`));
  // Their news stands in a group of its own.
  await page.getByTestId('alert').click();
  await expect(panel().locator('h3').first()).toHaveText(`News of ${name}`);
  await shut();
});

test('their page has Follow lit, and their life so far with each "why?"', async () => {
  await slot().first().click();
  await expect(page.getByTestId('follow')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('life-open').click();
  await expect(panel()).toHaveAttribute('data-kind', 'life');
  const life = page.getByTestId('life');
  await expect(life.locator('h4').first()).toHaveText('Spring, year 1');
  await life.locator('.sewnline .why').first().click();
  await expect(panel().getByTestId('chain')).toBeVisible();
  expect(await phoneRules(page)).toEqual([]);
  await page.getByTestId('life-back').click();
  await expect(panel()).toHaveAttribute('data-kind', 'person');
});

test('when they die their life opens by itself, with who comes next', async () => {
  await wound(page);
  await page.getByTestId('jump-open').click();
  await page.getByTestId('jump-next').click();
  await expect(page.getByTestId('comes')).toBeVisible({ timeout: 30_000 });
  await expect(panel().locator('h2')).toContainText(name);
  await expect(page.getByTestId('life').locator('.sewnline').last()).toContainText('died');
  expect(await phoneRules(page)).toEqual([]);
  expect((await kept()).id).toBeUndefined();
  const next = await pickFirst();
  expect(next).not.toBe(name);
  // It opens once: shut, it stays shut, and the next one stands first.
  await shut();
  await expect(slot().first()).toHaveAttribute('aria-label', new RegExp(`^${next}, .*followed`));
  const id = Number(await slot().first().getAttribute('data-person'));
  expect(await kept()).toMatchObject({ id });
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(slot().first().locator('.eyemark')).toBeInViewport({ ratio: 1 });
  expect(await phoneRules(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('where deaths do not stop time, their life waits behind the news', async ({ browser }) => {
  const other = await (await browser.newContext()).newPage();
  await settle(other, 'smoke', 2, true, 'note');
  await other.locator('.pslot').first().click();
  await other.getByTestId('follow').click();
  await wound(other);
  await chooseSpeed(other, 6);
  const news = other.getByTestId('alert');
  await expect(news).toContainText('read their life', { timeout: 30_000 });
  await expect(other.getByTestId('panel')).toBeHidden();
  expect(await phoneRules(other)).toEqual([]);
  await news.click();
  await expect(other.getByTestId('comes')).toBeVisible();
  await other.getByTestId('follow-nobody').click();
  await expect(other.getByTestId('panel')).toBeHidden();
  await expect(news).not.toContainText('read their life');
  await other.context().close();
});
