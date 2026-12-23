import { expect, test } from '@playwright/test';
import { alertText, openLaw, openSheet, phoneRules, settle, skipOnce } from './helpers';

// P6.6 (V-158, V-159, V-146), in its own spec so the smoke keeps its time: Hunger rations set on
// Day 1 makes the band's grievance shared at once (anvil, smoke and tallow all form a faction by
// day 3 in the engine runs), so a faction forms and its petition reaches the Moot with
// its two answers, both 44 px. Letting it stand is a lever on the petition, never on a person. The
// mood word under the clock opens its causes.
test('a faction petitions at the Moot, and the mood word opens its causes', async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'smoke', 2);
  const panel = page.getByTestId('panel');
  const laws = async () => {
    await openSheet(page, 'laws');
  };
  await laws();
  await expect(panel.getByTestId('standing')).toContainText('50 · Steady');
  await openLaw(page, 'rations');
  await panel
    .getByRole('group', { name: 'Rations law' })
    .getByRole('button', { name: 'Hunger rations' })
    .click();
  await page.keyboard.press('Escape');
  // Skip stops on each notable line; the faction's forming is one, and its petition comes with it
  // as a ledger line (V-393; refusals come first).
  for (let i = 0; i < 20 && !/stand together against/.test(await alertText(page)); i++)
    await skipOnce(page);
  expect(await alertText(page)).toMatch(/stand together against/);
  await laws();
  await expect(panel.locator('.lawfold[data-law="rations"]')).toContainText(
    /\(\d\) ask for a change/,
  );
  await panel.getByTestId('standing').click(); // unfolds its causes, and stays so
  expect(await phoneRules(page)).toEqual([]);
  // The Moot has the petition and counts it, beside the asks from outside.
  await expect(page.getByTestId('asks-badge')).toHaveText(/^[1-9]$/);
  await openSheet(page, 'asks');
  await expect(panel.getByTestId('petitions')).toContainText('Petitions from your people');
  const petition = panel.locator('.petition');
  await expect(petition).toContainText('They ask that the Rations law be Short rations');
  expect(await phoneRules(page)).toEqual([]);
  await petition.getByRole('button', { name: 'Let it stand' }).click();
  await expect(petition).toContainText('You let the law stand');
  // From the petition to its law, which says who wants it changed; and back to the list.
  await petition.getByRole('button', { name: 'See the law' }).click();
  await expect(panel.locator('h2')).toHaveText('Rations');
  await expect(panel).toContainText('Who wants it changed');
  await panel.getByTestId('all-laws').click();
  await expect(panel.locator('.scause').first()).toContainText('The law stood against');
  await page.keyboard.press('Escape');
  await page.getByTestId('mood').click();
  await expect(panel).toContainText("Everyone's mood together");
  await expect(panel.locator('.memrow').first()).toContainText(/people|person/);
  expect(await phoneRules(page)).toEqual([]);
  expect(errors).toEqual([]);
});
