import { expect, test } from '@playwright/test';
import { openSheet, phoneRules, settle } from './helpers';

// The book (8U Slice 5, docs/FIRELIT_CLOTH.md) at 390 px, paused throughout: five pages as tabs
// along the foot, the ledger down its cord, the region's places, a thread per stop, and a save.

test('the book’s five pages turn by the tabs at the foot, and each works while paused', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'smoke', 2);
  const panel = page.getByTestId('panel');
  await openSheet(page, 'dawn');
  await expect(panel.locator('.foot button')).toHaveText([
    'Yesterday',
    'Ledger',
    'Region',
    'Stops',
    'Saves',
  ]);
  const turn = async (to: string, title: string) => {
    await page.getByTestId(`book-${to}`).click();
    await expect(panel.locator('h2')).toHaveText(title);
    await expect(page.getByTestId(`book-${to}`)).toHaveAttribute('aria-pressed', 'true');
    expect(await phoneRules(page), to).toEqual([]);
  };

  // Lines stand under their day, newest first, and "why?" opens under its own line.
  await turn('ledger', 'The ledger');
  await expect(panel.locator('.dayhead')).toHaveText('1 Thawmonth, Year 1');
  const rain = panel.locator('.sewnline', { has: page.locator('.why') }).first();
  await rain.locator('.why').click();
  await expect(rain.getByTestId('chain').locator('.line').first()).toBeVisible();

  // A place opens to who lives there, from its row or from the map.
  await turn('region', 'The region');
  const place = page.getByTestId('region-place').first();
  await place.getByRole('button').first().click();
  await expect(place.locator('.placesaid')).toContainText(/ of \d+ · .*rule: /);
  await panel.locator('.rmap .site').last().click();
  await expect(panel.locator('.panel-body > .placesaid')).toContainText(/ of \d+ · .*rule: /);

  // A bead sets what a kind does; the knob goes to it and the page keeps its place.
  await turn('stops', 'What stops play');
  await page.getByTestId('stop-world-pause').click();
  await expect(page.getByTestId('stop-world-pause')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('stop-world').locator('.knob')).toHaveCSS('--bead', '0');
  await expect(page.getByTestId('stop-world')).toBeInViewport();

  await turn('saves', 'Saves');
  await panel.getByRole('button', { name: 'Save now' }).click();
  const card = page.getByTestId('save').filter({ hasNotText: 'saved by itself' });
  await expect(card).toContainText(/Day 1 of Thawmonth, Year 1.*, 5 people/);
  expect(await phoneRules(page)).toEqual([]);
  await turn('dawn', 'Yesterday');
  await panel.getByRole('button', { name: 'Carry on' }).click();
  await expect(panel).toBeHidden();
  expect(errors).toEqual([]);
});
