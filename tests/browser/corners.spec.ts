import { expect, test, type Page } from '@playwright/test';
import { chooseWork, openSheet, phoneRules, settle } from './helpers';

// The faults the Phase 8U review and the phone tester found (docs/PHASE_8U_REVIEW.md §4), on one
// paused page. What takes weeks of play to happen (work at mixed levels, a shared home, a recap over
// a decision) is put into the snapshot the page is handed: this checks what the page does with it.
test.describe.configure({ mode: 'serial', timeout: 90_000 });

type Row = Record<string, unknown> & { id: number };
type Snapshot = Record<string, unknown> & { walkers: Row[] };
interface Hooks {
  /** Changes each snapshot on its way to the page. */
  change?: (s: Snapshot) => void;
  sent: { type: string; kind?: string; data?: Record<string, unknown> }[];
}
declare global {
  interface Window {
    hooks: Hooks;
  }
}

let page: Page;
const errors: string[] = [];
const panel = () => page.getByTestId('panel');

test.beforeAll(async ({ browser }) => {
  page = await (await browser.newContext()).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.hooks = { sent: [] };
    const Real = window.Worker;
    window.Worker = class extends Real {
      override postMessage(m: Hooks['sent'][number]) {
        window.hooks.sent.push(m);
        super.postMessage(m);
      }
      override set onmessage(f: (e: MessageEvent) => void) {
        super.onmessage = (e: MessageEvent) => {
          const data = e.data as Snapshot;
          if (data['type'] === 'snapshot') window.hooks.change?.(data);
          f(new MessageEvent('message', { data }));
        };
      }
    };
  });
  await settle(page, 'smoke', 2, true, 'note', {}, true);
});
test.afterAll(() => page.context().close());
test.afterEach(async () => {
  await page.evaluate(() => delete window.hooks.change);
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
});

/** Whether the boxes of two things on the screen share any px. */
const overlap = async (a: string, b: string) => {
  const [p, q] = await Promise.all([a, b].map((s) => page.locator(s).first().boundingBox()));
  return (
    p!.x < q!.x + q!.width &&
    q!.x < p!.x + p!.width &&
    p!.y < q!.y + q!.height &&
    q!.y < p!.y + p!.height
  );
};

test('a tap anywhere on a place in the band is that person’s', async () => {
  const strays = await page.evaluate(() =>
    [...document.querySelectorAll('.pslot')].flatMap((slot) => {
      const r = slot.getBoundingClientRect();
      return [r.left + 2, r.left + r.width / 2, r.right - 2].filter(
        (x) => document.elementFromPoint(x, r.top + 40)?.closest('.pslot') !== slot,
      );
    }),
  );
  expect(strays).toEqual([]);
});

test('the marks on a figure leave its need word clear', async () => {
  await page.evaluate(() => {
    window.hooks.change = ({ walkers }) =>
      Object.assign(walkers[0]!, {
        needsYou: 'Exhausted',
        gift: { ...(walkers[0]!['gift'] as object), school: 'fire', known: false },
        health: { ...(walkers[0]!['health'] as object), badge: 'hurt' },
      });
  });
  await expect(page.locator('.pslot .ntag', { hasText: 'Exhausted' })).toBeVisible();
  const slot = '.pslot:has(.ntag:not([hidden]))';
  for (const height of [844, 664]) {
    await page.setViewportSize({ width: 390, height });
    for (const mark of ['.gface', '.hbadge'])
      expect(await overlap(`${slot} .ntag`, `${slot} ${mark}`), `${mark} at ${height}`).toBe(false);
  }
});

test('"All" sets every kind of work under a trade, from levels that differ', async () => {
  await page.evaluate(() => {
    window.hooks.change = ({ walkers }) => {
      for (const w of walkers)
        for (const j of w['work'] as { job: string; level: number }[])
          if (['fell', 'carpentry', 'fletch', 'thatch'].includes(j.job))
            j.level = j.job === 'carpentry' ? 1 : 3;
    };
  });
  await openSheet(page, 'work');
  await chooseWork(page, 'Wood');
  const first = panel().locator('.folkrow .bead').first();
  await expect(first).toHaveAttribute('aria-pressed', 'mixed');
  const sets = async (act: () => Promise<void>) => {
    await page.evaluate(() => (window.hooks.sent = []));
    await act();
    const set = await page.evaluate(() =>
      window.hooks.sent.filter((m) => m.kind === 'setPriority').map((m) => m.data),
    );
    expect(set.map((d) => [d!['job'], d!['level']]).sort()).toEqual(
      expect.arrayContaining([
        ['fell', 1],
        ['carpentry', 1],
      ]),
    );
  };
  // The next person's, slid along and back to where the knob stood.
  const { x, y, width } = (await panel().locator('.folkrow .bead').nth(4).boundingBox())!;
  await page.screenshot({ path: 'test-results/corners-mixed.png' });
  await sets(() => first.click());
  await sets(async () => {
    await page.mouse.move(x + width / 2, y + 20);
    await page.mouse.down();
    await page.mouse.move(x + width * 2, y + 20, { steps: 4 });
    await page.mouse.move(x + width / 2, y + 20, { steps: 4 });
    await page.mouse.up();
  });
});

test('the cord to a housemate is a cord, with no box about it', async () => {
  await page.evaluate(() => {
    window.hooks.change = (s) => {
      s['homes'] = [{ id: 1, name: 'The first house', people: s.walkers.map((w) => w.id) }];
    };
  });
  await page.locator('.pslot').first().click();
  await expect(panel().locator('[data-testid="tie"][data-kind="home"]').first()).toBeVisible();
  const drawn = await panel()
    .locator('.cords path')
    .evaluateAll((all) =>
      all.map((p) => getComputedStyle(p)).map((s) => [s.outlineStyle, s.stroke]),
    );
  expect(drawn.length).toBeGreaterThan(0);
  for (const [outline, stroke] of drawn) {
    expect(outline).toBe('none');
    expect(stroke).not.toBe('none');
  }
});

test('bleeding, healing and lasting marks differ by shape', async () => {
  await page.locator('.pslot').first().click();
  await panel().locator('[data-tab="health"]').click();
  const shapes = await panel()
    .locator('.legend .key')
    .evaluateAll((all) =>
      all.map((k) => getComputedStyle(k).backgroundImage.replace(/rgba?\([^)]*\)/g, 'dye')),
    );
  expect(shapes).toHaveLength(3);
  expect(new Set(shapes).size).toBe(3);
});

test('a page on a phone held sideways has room to read', async () => {
  for (const [width, height] of [
    [844, 390],
    [667, 375],
  ] as const) {
    await page.setViewportSize({ width, height });
    await openSheet(page, 'laws');
    // Most of the screen, down to the menu.
    await expect
      .poll(async () => (await panel().boundingBox())!.height, { message: `${width}` })
      .toBeGreaterThan(height * 0.7);
    expect(await overlap('.panel', '[data-testid="menu-laws"]')).toBe(false);
    expect(await phoneRules(page)).toEqual([]);
    await page.keyboard.press('Escape');
  }
});

test('Valley goes back to the map from another page, and opens its own from the map', async () => {
  await openSheet(page, 'laws');
  const valley = page.getByTestId('menu-valley');
  await valley.click();
  await expect(panel()).toBeHidden();
  await valley.click();
  await expect(panel()).toHaveAttribute('data-kind', 'town');
  await valley.click();
  await expect(panel()).toBeHidden();
});

test('Next event names what it stopped for when a page covers the news', async () => {
  const stopFor = (text: string) =>
    page.evaluate((said) => {
      let told = false;
      window.hooks.change = (s) => {
        const line = { id: 1, tick: 1, type: 'x', text: said, causes: [], why: false };
        if (!told) s['jumpEnd'] = { span: 'next', to: 'the next event', landed: true, line };
        told = true;
      };
    }, text);
  const told = page.getByTestId('jump-told');
  await openSheet(page, 'laws');
  await stopFor('Shagra was hurt when the rock fell in the deep end of the old copper mine.');
  await expect(told).toContainText('Shagra was hurt');
  // Clear of the page above it and of the menu below.
  expect(await overlap('[data-testid=jump-told]', '.panel')).toBe(false);
  expect(await overlap('[data-testid=jump-told]', '.menuwords')).toBe(false);
  expect(await phoneRules(page)).toEqual([]);
  await page.screenshot({ path: 'test-results/corners-told.png' });
  await page.getByTestId('told-alerts').click();
  await expect(panel()).toHaveAttribute('data-kind', 'alerts');
  await expect(told).toBeHidden();
  // Nor with an open card at the foot, whose last choice it would cover.
  await openSheet(page, 'laws');
  await page.evaluate(() => {
    let done = false;
    window.hooks.change = (s) => {
      const line = { id: 1, tick: 1, type: 'x', text: 'It turned grave.', causes: [], why: false };
      if (!done) s['jumpEnd'] = { span: 'next', to: 'the next event', landed: true, line };
      done = true;
      const plates = [{ id: 'none', name: 'Say nothing', cost: '' }];
      const card = { id: 97, kind: 'grave', kicker: 'Sickness', title: 'Grave', body: '' };
      s['card'] = { ...card, line: 1, plates };
    };
  });
  await expect(page.getByTestId('plate-none')).toBeVisible();
  await expect(told).toBeHidden();
  await page.locator('.cardclose').click();
  // Over the map the line of news says it.
  await page.keyboard.press('Escape');
  await stopFor('The harvest is in.');
  await page.waitForTimeout(300);
  await expect(told).toBeHidden();
});

test('who asks on a card stands whole, whoever is tallest', async () => {
  await page.evaluate(() => {
    window.hooks.change = (s) => {
      const plates = s.walkers.map((w) => ({ id: `p${w.id}`, name: 'So', cost: '', person: w.id }));
      const card = { id: 98, kind: 'promise', kicker: 'A promise', title: 'What?', body: '' };
      s['card'] = { ...card, line: 1, plates };
    };
  });
  await expect(page.locator('.cardplate .stands canvas')).toHaveCount(5);
  // The first drawn row of each figure is inside the frame that cuts it.
  const cut = await page.locator('.cardplate .stands').evaluateAll((all) =>
    all.map((frame) => {
      const canvas = frame.querySelector('canvas')!;
      const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
      const row = Math.floor(data.findIndex((v, i) => i % 4 === 3 && v > 40) / 4 / canvas.width);
      const box = canvas.getBoundingClientRect();
      return frame.getBoundingClientRect().top - (box.top + (row * box.height) / canvas.height);
    }),
  );
  expect(Math.max(...cut)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: 'test-results/corners-card.png' });
  await page.locator('.cardclose').click();
});

test('a recap leaves an open decision in sight, folded in the bar', async () => {
  await page.evaluate(() => {
    let told = false;
    window.hooks.change = (s) => {
      s['card'] = {
        id: 99,
        kind: 'grave',
        kicker: 'Sickness',
        title: 'The sickness turns grave',
        body: 'It may take them.',
        line: 1,
        plates: [{ id: 'none', name: 'Say nothing', cost: 'Nobody hears of it.' }],
      };
      const sections = [{ id: 'who', sentences: [{ text: 'Five came.', lines: [] }] }];
      const recap = { id: 1, kind: 'season', kicker: 'The chronicle · Spring', title: 'A spring' };
      if (!told) s['annals'] = [{ ...recap, sections }];
      told = true;
    };
  });
  await expect(panel()).toHaveAttribute('data-kind', 'recap');
  const line = page.getByTestId('card-open');
  await expect(line).toContainText('Still to decide: The sickness turns grave');
  // Nothing lies over it: a tap opens the card, over the recap.
  await line.click();
  await expect(page.getByTestId('card-title')).toHaveText('The sickness turns grave');
  await page.getByTestId('plate-none').click();
  await expect(page.getByTestId('decision')).toContainText('You decided');
  expect(await phoneRules(page)).toEqual([]);
  await page.locator('.cardclose').click();
  await page.getByTestId('recap-carry').click();
  await expect(panel()).toBeHidden();
  expect(errors).toEqual([]);
});
