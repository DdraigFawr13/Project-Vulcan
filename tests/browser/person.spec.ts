import { expect, test } from '@playwright/test';
import { phoneRules, settle, tick } from './helpers';

// One person's page (8U Slice 5, docs/FIRELIT_CLOTH.md) at 390 px, paused throughout: six tabs along
// the foot over the menu, every "why?" on each opens its chain, a hurt part is marked on the figure
// with a cord to its words, and "Came with the band" closes the Memory tab.

test('every tab of a person’s page holds its rows, its foot and a working "why?"', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'smoke', 2);
  const from = await tick(page);
  const panel = page.getByTestId('panel');
  await page.locator('.pslot').last().click();

  // A wound by test mode's tool, so the Health tab has something to say; the page stays paused.
  await panel.locator('[data-tab="health"]').click();
  await panel.getByLabel('Part').selectOption('head');
  await panel.getByLabel('Severity').selectOption('deep');
  await panel.getByTestId('hurt-go').click();
  await expect(panel.getByTestId('wound')).toContainText('head · deep');
  await expect(panel.locator('.figure .part')).toHaveAttribute('data-part', 'head');
  await expect(panel.locator('.hurts .cord')).toHaveAttribute('d', /^M[\d.]+ [\d.]+Q/);
  await expect(panel.getByTestId('big-face').locator('.hbadge')).toHaveText('+');

  const holds: Record<string, RegExp> = {
    ties: /has no ties here yet|why\?/,
    needs: /Mood[^]*Food[^]*Wearing/,
    memories: /What s?he remembers[^]*own ledger[^]*Came with the band/,
    health: /Blood[^]*Lasting marks/,
    skills: /Trade: [^]*Hollow stitches/,
    work: /Hauling[^]*Wood/,
  };
  const tabs = panel.locator('.foot [data-tab]');
  await expect(tabs).toHaveText(['Ties', 'Needs', 'Memory', 'Health', 'Skills', 'Work']);
  let opened = 0;
  for (const [tab, words] of Object.entries(holds)) {
    await panel.locator(`[data-tab="${tab}"]`).click();
    await expect(panel, tab).toContainText(words);
    expect(await phoneRules(page), tab).toEqual([]);
    // Scrolled to its end or not, the tabs stand on the menu.
    for (const top of [0, 9999]) {
      await panel.evaluate((e, y) => (e.scrollTop = y), top);
      for (const b of await tabs.all()) await expect(b).toBeInViewport({ ratio: 1 });
    }
    const why = panel.locator('button.why:not(.chain button)');
    const chain = panel.getByTestId('chain');
    for (let i = 0; i < (await why.count()); i += 1, opened += 1) {
      await why.nth(i).click();
      await expect(chain, `${tab} why? ${i}`).toContainText(/\d\d:\d\d/);
      // It opens across the page, not in a narrow column beside its row.
      expect((await chain.boundingBox())!.width, `${tab} why? ${i}`).toBeGreaterThan(190);
      await why.nth(i).click();
      await expect(chain).toHaveCount(0);
    }
  }
  // An open chain outlasts the page being drawn again: a second wound redraws the Health tab.
  await panel.locator('[data-tab="health"]').click();
  await panel.locator('.wounds button.why').click();
  await expect(panel.getByTestId('chain')).toHaveCount(1);
  await panel.getByLabel('Part').selectOption('left-leg');
  await panel.getByTestId('hurt-go').click();
  await expect(panel.getByTestId('wound')).toHaveCount(2);
  await expect(panel.getByTestId('chain')).toHaveCount(1);
  const wide = async (sel: string) => (await panel.locator(sel).boundingBox())!.width;
  expect(await wide('.chain')).toBeGreaterThan(300);

  // At the least the wound, the hurt memory or need, and "Came with the band".
  expect(opened).toBeGreaterThan(2);
  expect(await tick(page)).toBe(from);
  expect(errors).toEqual([]);
});
