import { expect, test, type Page } from '@playwright/test';
import { clearMap, phoneRules, settle } from './helpers';

// The band of people under the map (8U Slice 3): four and "N more", five when the colony is five,
// nine and "N more" on a wide screen; who needs you, and the rest of them counted; pins kept on this
// device; and the map's share of a short phone. A village of 60 takes decades to grow, so the page
// is handed the band's own people several times over: this checks the layout alone. The order and
// who needs you are the worker's (src/worker/bandview.test.ts).

/** The page's worker hands it `count` people, the first `needy` of them needing the player. */
const crowd = (page: Page, count: number, needy: number) =>
  page.addInitScript(
    ([n, k]) => {
      type Row = { id: number; needsYou?: string };
      const grow = <T extends Row>(rows: T[]): T[] =>
        Array.from({ length: n }, (_, i) => ({
          ...rows[i % rows.length]!,
          id: i < rows.length ? rows[i]!.id : 5000 + i,
        }));
      const Real = window.Worker;
      window.Worker = class extends Real {
        override set onmessage(f: (e: MessageEvent) => void) {
          super.onmessage = (e: MessageEvent) => {
            const data = { ...e.data } as Record<string, unknown>;
            if ((data['people'] as Row[] | undefined)?.length)
              data['people'] = grow(data['people'] as Row[]);
            if (data['type'] === 'snapshot' && (data['walkers'] as Row[]).length) {
              const walkers = grow(data['walkers'] as Row[]);
              walkers.slice(0, k).forEach((w) => (w.needsYou = 'Hungry'));
              data['walkers'] = walkers;
              data['band'] = walkers.map((w) => w.id);
            }
            f(new MessageEvent('message', { data }));
          };
        }
      };
    },
    [count, needy] as const,
  );

const slots = (page: Page) => page.locator('.pslot');
const more = (page: Page) => page.getByTestId('band-more');

test('five people all stand in the band, and a pin outlasts a reload', async ({ page }) => {
  test.setTimeout(90_000);
  await settle(page, 'smoke', 2);
  await expect(slots(page)).toHaveCount(5);
  await expect(more(page)).toHaveCount(0);
  expect(await phoneRules(page)).toEqual([]);
  const last = slots(page).last();
  const name = (await last.getAttribute('data-name'))!;
  await last.click();
  const panel = page.getByTestId('panel');
  await expect(panel.locator('h2')).toContainText(name);
  await panel.getByTestId('pin').click();
  await expect(panel.getByTestId('pin')).toHaveAttribute('aria-label', 'Pinned');
  await page.keyboard.press('Escape');
  const pinned = page.locator('.pslot[aria-label*="pinned"]');
  await expect(pinned).toHaveCount(1);
  await expect(pinned).toHaveAttribute('data-name', name);
  // Paused, the band takes the pin to the front at once.
  await expect(slots(page).first()).toHaveAttribute('data-name', name);
  await page.reload();
  await expect(slots(page).first()).toHaveAttribute('data-name', name, { timeout: 30_000 });
  await expect(pinned).toHaveCount(1);
});

for (const [count, needy] of [
  [18, 2],
  [60, 7],
] as const)
  test(`a village of ${count} keeps its places, its count and the map's share`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await crowd(page, count, needy);
    await settle(page, 'smoke', 2);
    await expect(slots(page)).toHaveCount(4);
    await expect(more(page).locator('.pname')).toHaveText(`${count - 4} more`);
    await expect(page.locator('.pslot.needs')).toHaveCount(Math.min(4, needy));
    if (needy > 4) await expect(more(page).locator('.bang')).toHaveText(String(needy - 4));
    else await expect(more(page).locator('.bang')).toHaveCount(0);
    expect(await phoneRules(page)).toEqual([]);
    await page.screenshot({ path: `test-results/band-${count}.png` });
    // A short phone keeps at least 40% of its height for the map.
    await page.setViewportSize({ width: 390, height: 664 });
    await expect.poll(() => clearMap(page).then((m) => m.height)).toBeGreaterThanOrEqual(664 * 0.4);
    expect(await phoneRules(page)).toEqual([]);
    await page.screenshot({ path: `test-results/band-${count}-short.png` });
    // A wide screen shows nine.
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(slots(page)).toHaveCount(9);
    await expect(more(page).locator('.pname')).toHaveText(`${count - 9} more`);
    await page.screenshot({ path: `test-results/band-${count}-wide.png` });
    await more(page).click();
    await expect(page.getByTestId('panel').locator('h2')).toHaveText('People');
    await expect(page.getByTestId('homes-count')).toContainText(`${count} people`);
    await expect(page.getByTestId('homes-count')).toContainText(`${needy} need`);
    // Up to 24 every face shows; above it a line a home (here "No home yet") opens in place.
    const line = page.locator('.homeline > button');
    if (count > 24) {
      await line.first().click();
      await expect(line.first()).toBeFocused(); // no redraw under the tap
    } else await expect(line).toHaveCount(0);
    await expect(page.locator('.hface:visible')).toHaveCount(count);
    await expect(page.locator('.hface.needs')).toHaveCount(needy);
    await page.locator('.hface').last().click();
    await expect(page.getByTestId('panel').getByTestId('pin')).toBeVisible();
  });
