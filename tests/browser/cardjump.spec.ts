import { expect, test, type Page } from '@playwright/test';
import { phoneRules, settle, tick } from './helpers';

// Harder choices at 390 px (8P, V-429, V-430): a card with the longest prices and names the game
// makes fits a phone, each choice in reach; opening Jump ahead folds it to its line, out of the
// tray's way, its choice kept, and the jump then sends that choice. The page's worker is wrapped to
// put that card in the founders' promise's place; what each choice costs is src/engine/card/.
type Snap = { data: { card?: Record<string, unknown>; type: string } };

const longCard = (page: Page) =>
  page.addInitScript(() => {
    const Real = window.Worker;
    let answered = false;
    const card = {
      id: 9999,
      kind: 'ask',
      title: 'Lord Gwrtheyrn of Porthcaer asks for a fine blade to hang in the hall',
      kicker: 'An ask',
      body: 'It is wanted by the next harvest home.',
      line: 1,
      plates: [
        {
          id: 'take',
          name: 'Take it up',
          cost: 'It costs 1327 of the 6633 food we hold, and days of eating go from 331 to 264. Lord Gwrtheyrn of Porthcaer will favour us for it.',
          command: { kind: 'takeAsk', data: { ask: 1, level: 2 } },
        },
        {
          id: 'defy',
          name: 'Defy Lord Gwrtheyrn of Porthcaer',
          cost: 'Lord law to Defiant. Only those who want Lord Gwrtheyrn of Porthcaer paid still carry their share, and favour with Lord Gwrtheyrn of Porthcaer falls every year. This ask stays open until its day. By our guess Ingild, Vigvald and Stenvald would go along; Ketvald, Thornar and Eirna would grumble; eleven would refuse.',
          command: { kind: 'setLaw', data: { law: 'lord', setting: 'defiant' } },
        },
        {
          id: 'none',
          name: 'Say nothing',
          cost: 'We keep all 6633. It passes on its day, and Lord Gwrtheyrn of Porthcaer will favour us less.',
        },
      ],
    };
    const sent: string[] = [];
    Object.assign(window, { sentCards: sent });
    window.Worker = class extends Real {
      private real: ((e: MessageEvent) => void) | null = null;
      constructor(...args: ConstructorParameters<typeof Worker>) {
        super(...args);
        super.addEventListener('message', (e: MessageEvent) => {
          const { data } = e as Snap;
          if (data.type === 'snapshot') {
            if (answered) delete data.card;
            else if (data.card) data.card = card;
          }
          this.real?.(e);
        });
      }
      override set onmessage(f: ((e: MessageEvent) => void) | null) {
        this.real = f;
      }
      override postMessage(m: { type: string; kind?: string; data?: { plate?: string } }) {
        if (m.type === 'command' && m.kind === 'chooseCard') {
          answered = true;
          sent.push(m.data!.plate!);
          return;
        }
        super.postMessage(m);
      }
    } as typeof Worker;
  });

test('a long card fits a phone, and Jump ahead folds it, its choice kept', async ({ page }) => {
  await longCard(page);
  await settle(page, 'smoke', 2, true, 'note', { cards: 'pause' });
  const card = page.getByTestId('decision');
  await expect(page.getByTestId('card-title')).toContainText('Gwrtheyrn');
  const plates = card.locator('button.cardplate');
  await expect(plates).toHaveCount(3);
  for (const p of await plates.all()) await expect(p).toBeInViewport({ ratio: 1 });
  // No words run out of their strip.
  const spill = await plates.evaluateAll((all) =>
    all.filter((p) => p.scrollWidth > p.clientWidth || p.scrollHeight > p.clientHeight),
  );
  expect(spill).toEqual([]);
  expect(await phoneRules(page)).toEqual([]);
  if (process.env['SHOT']) await page.screenshot({ path: `${process.env['SHOT']}/card.png` });

  const at = await tick(page);
  await page.getByTestId('plate-defy').click();
  await page.getByTestId('jump-open').click();
  const line = page.getByTestId('card-open');
  await expect(line).toContainText('You decided: Defy Lord Gwrtheyrn of Porthcaer');
  // The tray is all in sight, with nothing over its landings.
  const tray = page.getByTestId('jump-tray');
  await expect(tray).toBeInViewport({ ratio: 1 });
  for (const span of ['next', 'month', 'season', 'year'])
    await page.getByTestId(`jump-${span}`).click({ trial: true });
  expect(await phoneRules(page)).toEqual([]);
  if (process.env['SHOT']) await page.screenshot({ path: `${process.env['SHOT']}/tray.png` });
  // Closed without a jump, the line still waits, and opens the choice again.
  await page.getByTestId('jump-open').click();
  await expect(tray).toBeHidden();
  await line.click();
  await expect(card).toContainText('You decided');
  expect(await tick(page)).toBe(at);
  // A jump sends the choice kept.
  await page.getByTestId('jump-open').click();
  await page.getByTestId('jump-month').click();
  await expect.poll(() => tick(page)).toBeGreaterThan(at);
  expect(
    await page.evaluate(() => (window as unknown as { sentCards: string[] }).sentCards),
  ).toEqual(['defy']);
});
