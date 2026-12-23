import { expect, test } from '@playwright/test';
import { chooseSpeed, phoneRules, settle, tick } from './helpers';

// P7 Slice 5 (V-338), in its own spec so the smoke keeps its time, at 390 px, paused in the first
// hours in Tallow, whose founders bring a Gifted: her face carries the gilt school mark, hollow while
// secret; her Skills tab opens on the gift section tagged Secret; the Strange ways law lists no
// Gifted, since nobody has seen a sign yet. Known, the list's rows and spell lines' marks are
// checked on the worker's words (src/worker/giftview.test.ts): a sign takes days to be seen.
test('a secret Gifted shows to the player alone, and the Laws page does not name her', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await settle(page, 'tallow', 1);
  const panel = page.getByTestId('panel');
  // The gift is rolled on the hour: run into the first one, then pause.
  const marked = page.locator('.pslot:has(svg.gface)');
  await chooseSpeed(page, 6);
  await expect(marked).toHaveCount(1, { timeout: 30_000 });
  await page.getByTestId('speed-0').click();
  await expect(marked.locator('svg.gface')).not.toHaveClass(/known/);
  await expect(marked).toHaveAttribute('aria-label', /Gifted \(secret\)/);
  await marked.click();
  await panel.getByRole('button', { name: 'Skills' }).click();
  const head = panel.getByTestId('gift-head');
  await expect(head).toContainText('The gift');
  // Read once the worker has answered the page: a snapshot sent before the pause has landed by then.
  const at = await tick(page);
  await expect(head.locator('.darktag')).toHaveText('Secret');
  await expect(head.locator('svg.gm')).toHaveCount(1);
  const bands = await panel.getByTestId('gift-row').locator('.band').allTextContents();
  expect(bands.slice(0, 3)).toEqual(['Gift', 'Came', 'Taught']);
  expect(bands).toContain('Secret');
  expect(await phoneRules(page)).toEqual([]);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: /^More/ }).click();
  await page.getByTestId('open-laws').click();
  await panel.getByRole('button', { name: 'Show the strange ways law' }).click();
  await expect(panel).toContainText('The Gifted the valley knows of');
  await expect(panel.getByTestId('gifted-row')).toHaveCount(0);
  await expect(panel).toContainText('The valley knows of nobody with the gift.');
  expect(await phoneRules(page)).toEqual([]);
  expect(await tick(page)).toBe(at);
  expect(errors).toEqual([]);
});
