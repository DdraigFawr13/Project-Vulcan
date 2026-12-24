import { expect, test, type Page } from '@playwright/test';
import { openSheet, pause, phoneRules, settle, tick } from './helpers';

// The decision card at 390 px (8P Slice 2, V-390, V-392), in its own spec and the alone lane (its
// first card is weeks into the year): Next event stops on the card, which sits in the stop card's
// place with its plates, Say nothing last; a plate is chosen while paused (the clock does not move),
// Think again takes it back, and Go on sends it, so the Ledger tells what was chosen. Which cards
// rise and what each plate does is src/engine/card/card.test.ts.
test.describe.configure({ mode: 'serial', timeout: 120_000 });

let page: Page;
const errors: string[] = [];
const card = () => page.getByTestId('decision');

test.beforeAll(async ({ browser }) => {
  page = await (await browser.newContext()).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  // Only Decisions pause: Next event runs to the first card.
  await settle(page, 'tallow', 1, true, 'note', { cards: 'pause' });
});
test.afterAll(() => page.context().close());

test('Next event stops on a decision card that fits a phone', async () => {
  // The founders' own card is up first (purpose.spec.ts); running on past it promises nothing.
  const promise = 'What do we promise each other?';
  await expect(page.getByTestId('card-title')).toHaveText(promise);
  await page.getByTestId('jump-open').click();
  await page.getByTestId('jump-next').click();
  await expect(page.getByTestId('card-title')).not.toHaveText(promise, { timeout: 90_000 });
  await expect(card()).toBeVisible({ timeout: 90_000 });
  await expect(page.getByTestId('speed-0')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('jump-stopped')).toBeHidden();
  await expect(page.getByTestId('card-title')).not.toBeEmpty();
  const plates = card().locator('button.cardplate');
  expect(await plates.count()).toBeGreaterThanOrEqual(2);
  await expect(plates.last().locator('b')).toHaveText('Say nothing');
  // Every choice shows its sewn picture, and the card the face of whoever it is about, or a patch.
  await expect(plates.locator('.choicepic')).toHaveCount(await plates.count());
  await expect(card().locator('.cardhead > :is(.bigface, .choicepic)')).toBeVisible();
  const box = (await card().boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(await phoneRules(page)).toEqual([]);
});

// The blind playtest's three (V-406, docs/playtest/2026-12-22-1736-desktop F9, F11, F12).
test('why? answers on the card; ✕ or a page folds it to a line that keeps the choice', async () => {
  const at = await tick(page);
  await card().locator('.why').click();
  await expect(card().getByTestId('chain').locator('.line').first()).toBeVisible();
  // However long the chain, a choice stays in reach.
  await expect(card().locator('button.cardplate').first()).toBeInViewport({ ratio: 1 });
  expect(await phoneRules(page)).toEqual([]);
  await card().locator('.why').click();
  await expect(card().getByTestId('chain')).toHaveCount(0);
  const title = (await page.getByTestId('card-title').textContent())!;
  await card().locator('.cardclose').click();
  const line = page.getByTestId('card-open');
  await expect(line).toContainText(`Still to decide: ${title}`);
  expect(await phoneRules(page)).toEqual([]);
  // Space on the line opens it, and does not run time.
  await line.press(' ');
  await expect(page.getByTestId('card-title')).toHaveText(title);
  // A page of the menu folds the card, and the choice made is kept; folded, the news under it
  // opens the Alerts (the card lies over the band, V-398).
  await card().locator('button.cardplate').first().click();
  await page.getByTestId('menu-laws').click();
  await expect(line).toContainText('You decided');
  await page.keyboard.press('Escape');
  await page.getByTestId('alert').click();
  await expect(line).toContainText('You decided');
  const panel = (await page.getByTestId('panel').boundingBox())!;
  const fold = (await line.boundingBox())!;
  expect(fold.y + fold.height).toBeLessThanOrEqual(panel.y);
  await line.click();
  await page.getByTestId('card-back').click();
  await expect(page.getByTestId('card-title')).toHaveText(title);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('panel')).toBeHidden();
  expect(await tick(page)).toBe(at);
});

test('a choice is made while paused, taken back, and sent when time runs', async () => {
  const at = await tick(page);
  const first = card().locator('button.cardplate').first();
  const name = (await first.locator('b').textContent())!;
  await first.click();
  await expect(card()).toContainText('You decided');
  await page.getByTestId('card-back').click();
  await expect(card().locator('button.cardplate').first()).toBeVisible();
  await card().locator('button.cardplate').first().click();
  // Still paused: choosing never moved the clock.
  expect(await tick(page)).toBe(at);
  await page.getByTestId('card-on').click();
  await expect(card()).toBeHidden();
  await expect.poll(() => tick(page)).toBeGreaterThan(at);
  await pause(page);
  await openSheet(page, 'ledger');
  await expect(page.getByTestId('panel')).toContainText(`you chose "${name}"`, {
    timeout: 15_000,
  });
  expect(errors).toEqual([]);
});
