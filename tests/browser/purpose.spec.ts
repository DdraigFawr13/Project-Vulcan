import { expect, test, type Page } from '@playwright/test';
import { openLaw, openSheet, pause, phoneRules, settle, tick } from './helpers';

// A valley with a purpose at 390 px (8P Slice 5, V-418), in its own spec and the alone lane (it jumps
// a season): the founders ask for a promise on the first morning, each on a plate with their figure;
// the promise stands at the head of the Moot; a law that would break it warns first and is set by a
// second tap; the season's recap opens with the aims, and one tapped is backed, shown on the Moot
// and let go there, all while paused. What each does is src/engine/purpose's tests.
test.describe.configure({ mode: 'serial', timeout: 120_000 });

let page: Page;
const errors: string[] = [];
const card = () => page.getByTestId('decision');
const panel = () => page.getByTestId('panel');

test.beforeAll(async ({ browser }) => {
  page = await (await browser.newContext()).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  // A valley whose first summer still calls for several aims (V-430: no herb aim now).
  await settle(page, 'tallow', 1, true, 'note', { cards: 'pause' }, true);
});
test.afterAll(() => page.context().close());

test('the founders ask for a promise on the first morning, each on a plate', async () => {
  await expect(card()).toBeVisible();
  await expect(page.getByTestId('card-title')).toHaveText('What do we promise each other?');
  const plates = card().locator('button.cardplate');
  await expect(plates).toHaveCount(4);
  await expect(plates.locator('.stands canvas')).toHaveCount(3);
  await expect(plates.last().locator('b')).toHaveText('Promise nothing');
  const box = (await card().boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(await phoneRules(page)).toEqual([]);
  await plates.filter({ hasText: 'Every wrong is answered' }).click();
  await expect(card().locator('.stands canvas')).toHaveCount(1);
  expect(await phoneRules(page)).toEqual([]);
  await page.getByTestId('card-on').click();
  await expect(card()).toBeHidden();
  await pause(page);
  await openSheet(page, 'asks');
  const promise = panel().getByTestId('promise');
  await expect(promise).toContainText('“Every wrong is answered.”');
  await expect(promise).toContainText('Kept so far');
  await promise.locator('.why').click();
  await expect(promise.getByTestId('chain').locator('.line').first()).toBeVisible();
  expect(await phoneRules(page)).toEqual([]);
});

test('a law that would break the promise says so first, and a second tap sets it', async () => {
  await openLaw(page, 'punishment');
  const none = panel().locator('[data-setting="none"]');
  await none.click();
  const warn = panel().getByRole('alert');
  await expect(warn).toContainText('You promised');
  await expect(none).toHaveAttribute('aria-pressed', 'false');
  expect(await phoneRules(page)).toEqual([]);
  // Another page and back: the warning is asked for again.
  await page.getByTestId('all-laws').click();
  await openLaw(page, 'punishment');
  await expect(warn).toHaveCount(0);
  await none.click();
  await none.click();
  await expect(none).toHaveAttribute('aria-pressed', 'true');
  await expect(warn).toHaveCount(0);
  await openSheet(page, 'asks');
  await expect(panel().getByTestId('promise')).toContainText('Broken:');
  // Broken once this year, it has nothing more to warn of.
  await openLaw(page, 'punishment');
  const fine = panel().locator('[data-setting="fine"]');
  await fine.click();
  await expect(fine).toHaveAttribute('aria-pressed', 'true');
  await none.click();
  await expect(none).toHaveAttribute('aria-pressed', 'true');
});

test("a season's recap opens with the aims; one is backed, stands on the Moot and is let go", async () => {
  await page.keyboard.press('Escape');
  await page.getByTestId('jump-open').click();
  await page.getByTestId('jump-season').click();
  // Cards on the way are passed over: say nothing and jump on.
  await expect(async () => {
    if (await card().locator('button.cardplate').last().isVisible()) {
      await card().locator('button.cardplate').last().click();
      await page.getByTestId('card-on').click();
      await page.getByTestId('jump-open').click();
      await page.getByTestId('jump-season').click();
    }
    await expect(panel()).toHaveAttribute('data-kind', 'recap', { timeout: 1000 });
  }).toPass({ timeout: 90_000 });
  const aims = page.getByTestId('aims');
  await expect(aims.locator('button.cardplate').first()).toBeInViewport({ ratio: 1 });
  expect(await aims.locator('button.cardplate').count()).toBeGreaterThanOrEqual(2);
  expect(await phoneRules(page)).toEqual([]);
  await aims.locator('.why').first().click();
  await expect(aims.getByTestId('chain').locator('.line').first()).toBeVisible();
  const at = await tick(page);
  const name = (await aims.locator('button.cardplate b').first().textContent())!;
  await aims.locator('button.cardplate').first().click();
  await expect(page.getByTestId('aim-backed')).toContainText(`Backed: ${name}`);
  await openSheet(page, 'asks');
  const aim = panel().getByTestId('aim');
  await expect(aim).toContainText(name, { ignoreCase: true });
  expect(await phoneRules(page)).toEqual([]);
  await aim.getByTestId('aim-drop').click();
  await expect(aim).toHaveCount(0);
  expect(await tick(page)).toBe(at);
  expect(errors).toEqual([]);
});
