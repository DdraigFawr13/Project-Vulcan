import { expect, test, type Page } from '@playwright/test';
import { phoneRules, settle, tick } from './helpers';

// Two decision cards open at once (8P review fixes, V-428): the jump asked for on the first waits
// for the second, and its Go on sets that jump out. Two cards on one morning are rare, so the
// page's worker is wrapped: a second card is put behind the founders' promise. Which card the real
// worker sends first is src/worker/cardview.test.ts.
type Snap = { data: { card?: Record<string, unknown>; type: string } };

const secondCard = (page: Page) =>
  page.addInitScript(() => {
    const Real = window.Worker;
    let answered = 0;
    window.Worker = class extends Real {
      private real: ((e: MessageEvent) => void) | null = null;
      constructor(...args: ConstructorParameters<typeof Worker>) {
        super(...args);
        super.addEventListener('message', (e: MessageEvent) => {
          const { data } = e as Snap;
          if (data.type === 'snapshot' && answered === 0 && data.card) data.card['more'] = true;
          if (data.type === 'snapshot' && answered === 1)
            data.card = {
              id: 9999,
              kind: 'test',
              title: 'And the second?',
              kicker: 'Test',
              body: '',
              plates: [{ id: 'none', name: 'Say nothing', cost: 'Nothing changes.' }],
            };
          this.real?.(e);
        });
      }
      override set onmessage(f: ((e: MessageEvent) => void) | null) {
        this.real = f;
      }
      override postMessage(m: { type: string; kind?: string }) {
        if (m.type === 'command' && /passPromise|setPromise|chooseCard/.test(m.kind ?? ''))
          answered += 1;
        super.postMessage(m);
      }
    } as typeof Worker;
  });

test('a jump asked for with two cards open waits for the second, then sets out', async ({
  page,
}) => {
  await secondCard(page);
  await settle(page, 'smoke', 2, true, 'note', { cards: 'pause' });
  const title = page.getByTestId('card-title');
  await expect(title).toHaveText('What do we promise each other?');
  const at = await tick(page);
  // Put aside first: the open card covers the jump tray.
  await page.getByRole('button', { name: 'Put aside: decide later' }).click();
  await page.getByTestId('jump-open').click();
  await page.getByTestId('jump-season').click();
  await expect(title).toHaveText('And the second?');
  expect(await tick(page)).toBe(at);
  expect(await phoneRules(page)).toEqual([]);
  await page.getByTestId('plate-none').click();
  await page.getByTestId('card-on').click();
  // The jump, not play at the last speed.
  await expect(page.getByTestId('jump-stop')).toBeVisible();
  await expect.poll(() => tick(page)).toBeGreaterThan(at);
});
