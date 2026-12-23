import { expect, test } from '@playwright/test';
import { settle, skipOnce } from './helpers';

// The blind playtest's notes F4, F7 and F8 (docs/playtest/2026-12-22-1736-desktop/repro/, V-402),
// in the tester's own valley: Long days, set on the first morning while the clock is paused.
test("a new law's reactions are true, and why? ends in the player's order", async ({ page }) => {
  test.setTimeout(90_000);
  const panel = page.getByTestId('panel');
  await settle(page, 'wren-beck', 3, true, 'quiet', { quarrel: 'slow' });
  await page.getByRole('button', { name: 'More' }).click();
  await page.getByTestId('open-laws').click();
  await page.locator('.lawfold[data-law="work-hours"] .fold').click();
  await page.getByRole('button', { name: 'Long days', exact: true }).click();
  await expect(panel.getByText(/\d grumble/).first()).toBeVisible();

  // Nobody has worked a minute of them yet; those who grumble say what they make of it.
  const said: string[] = [];
  for (const face of await page.locator('.pslot').all()) {
    await page.keyboard.press('Escape'); // an open sheet covers the band
    await face.click();
    const name = (await face.getAttribute('data-name'))!;
    await expect(panel.getByRole('heading', { name })).toBeVisible();
    await expect(panel).not.toContainText('Worked the long days');
    said.push(await page.getByTestId('thinking').innerText());
  }
  expect(said.some((s) => /the long days/i.test(s))).toBe(true);

  await page.keyboard.press('Escape');

  // Two weeks on, Donnchad's mood has sunk and they refuse: only what weighed against is given.
  const refusing = page.locator('.alertplate', { hasText: 'Refusing the long days: Donnchad' });
  for (let i = 0; i < 6 && !(await refusing.isVisible()); i += 1) await skipOnce(page);
  await refusing.click();
  await panel
    .locator('.line', { hasText: 'Refusing the long days: Donnchad' })
    .locator('.why')
    .first()
    .click();
  const chain = page.getByTestId('chain');
  await expect(chain.locator('.line', { hasText: 'Donnchad now refuses' })).toBeVisible();
  await expect(chain).not.toContainText("follows Hrutrek's lead");
  await expect(chain).toContainText('You set the work-hours law to Long days.');
  await expect(chain).not.toContainText('setLaw');
});
