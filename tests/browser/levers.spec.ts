import { expect, test, type Page } from '@playwright/test';
import { openSheet, settle } from './helpers';

// Every lever the old Work, Build, Stock, Asks and Laws sheets had is on the new pages and sends the
// same command (8U Slice 4). The page's worker is overheard: what goes out while each control is
// pressed, against what the snapshot says there is to set. Paused throughout.

interface Heard {
  commands: { kind: string; data: Record<string, string | number> }[];
  last: Record<string, unknown>;
}

const overhear = (page: Page) =>
  page.addInitScript(() => {
    const heard = { commands: [], last: {} } as unknown as Heard;
    (window as unknown as { heard: Heard }).heard = heard;
    const Real = window.Worker;
    window.Worker = class extends Real {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener('message', (e) => {
          if (e.data.type !== 'snapshot') return;
          // A first day has nowhere to run to, so the safe place's lever is given a hall.
          for (const law of e.data.law?.ruled ?? [])
            if (law.bell) law.bell.places = [{ id: 77, name: 'hall', holds: 9 }];
          Object.assign(heard.last, e.data);
        });
      }
      override postMessage(message: { type: string } & Heard['commands'][number]) {
        if (message.type === 'command') heard.commands.push(message);
        super.postMessage(message);
      }
    };
  });

/** Presses every bead not in force on every thread shown, one at a time, as the page redraws. */
const pressAll = (page: Page) =>
  page.evaluate(() => {
    const beads = () =>
      [...document.querySelectorAll<HTMLElement>('[data-testid="panel"] .thread .bead')].filter(
        (b) => b.offsetParent,
      );
    const start = beads().map((b) => b.getAttribute('aria-pressed') === 'true');
    start.forEach((on, i) => on || beads()[i]!.click());
  });

/** What was sent since the last call, each as "kind a b", sorted; a repeat counts. */
const sent = (page: Page) =>
  page.evaluate(() => {
    const { heard } = window as unknown as { heard: Heard };
    const all = heard.commands.splice(0).map((c) => [c.kind, ...Object.values(c.data)].join(' '));
    return all.sort();
  });

const snapshot = <T>(page: Page, read: (s: Record<string, unknown>) => T) =>
  page.evaluate(`(${read.toString()})(window.heard.last)`) as Promise<T>;

test('every lever is on the new pages and sends its command', async ({ page }) => {
  test.setTimeout(90_000);
  await overhear(page);
  await settle(page, 'smoke', 2);
  const panel = page.getByTestId('panel');

  // Goods: every level of every good but the one in force.
  const goods = await snapshot(page, (s) =>
    (s['stock'] as { good: string; level: string; levels: { id: string }[] }[]).flatMap((g) =>
      g.levels.filter((l) => l.id !== g.level).map((l) => `setStock ${g.good} ${l.id}`),
    ),
  );
  expect(goods.length).toBeGreaterThanOrEqual(20 * 2);
  await openSheet(page, 'stock');
  await pressAll(page);
  expect(await sent(page)).toEqual(goods.sort());

  // Building: first to last for each kind the worker's view holds a level for.
  await openSheet(page, 'build');
  const levels = await snapshot(page, (s) => {
    const b = s['build'] as Record<string, { want?: { level: number } } & { level: number }>;
    const kinds = ['pasture', 'smithy', 'hall', 'tavern', 'school', 'market', 'work', 'defence'];
    const out: Record<string, number> = { house: b['want']!.level, field: b['fieldWant']!.level };
    out['road'] = b['roads']!.want!.level;
    if (b['lanes']) out['lane'] = b['lanes'].want!.level;
    for (const k of kinds) if (b[k]?.want) out[k] = b[k].want.level;
    return out;
  });
  const wanted = Object.entries(levels).flatMap(([kind, now]) =>
    [1, 2, 3, 4].filter((l) => l !== now).map((l) => `setBuild ${kind} ${l}`),
  );
  expect(wanted.length).toBeGreaterThanOrEqual(7 * 3);
  await pressAll(page);
  expect(await sent(page)).toEqual(wanted.sort());

  // By work: every person, every kind of work they have a row for, at every other level.
  await openSheet(page, 'work');
  const work = await snapshot(page, (s) =>
    (s['walkers'] as { id: number; work: { job: string; level: number }[] }[]).flatMap((w) =>
      w.work
        .filter((j) => j.job !== 'mine' || s['mining'])
        .flatMap((j) =>
          [1, 2, 3, 4].filter((l) => l !== j.level).map((l) => `setPriority ${w.id} ${j.job} ${l}`),
        ),
    ),
  );
  const words = panel.locator('.jobwords button');
  for (let i = 0; i < (await words.count()); i += 1) {
    await words.nth(i).click();
    const under = panel.locator('.jobunder button:not([data-job="all"])');
    const several = await under.count();
    if (!several) await pressAll(page);
    for (let j = 0; j < several; j += 1) {
      await under.nth(j).click();
      await pressAll(page);
    }
  }
  expect(await sent(page)).toEqual(work.sort());

  // "All" sets every kind of work under a trade, one command each.
  await panel.locator('[data-heading="Wood"]').click();
  const all = panel.locator('.folkrow').first();
  const id = await all.getAttribute('data-person');
  await all.locator('.bead[aria-pressed="false"]').first().click();
  const level =
    1 +
    (await all.locator('.bead').evaluateAll((b) => b.findIndex((x) => x.ariaPressed === 'true')));
  const under = panel.locator('.jobunder button:not([data-job="all"])');
  const jobs = await under.evaluateAll((b) => b.map((x) => x.dataset['job']));
  expect(jobs.length).toBeGreaterThan(1);
  expect(await sent(page)).toEqual(jobs.map((j) => `setPriority ${id} ${j} ${level}`).sort());

  // The knob slides under a finger, and sends where it is let go, once.
  const cord = panel.locator('.folkrow').last().locator('.thread');
  const box = (await cord.boundingBox())!;
  const x = (bead: number) => box.x + (box.width * (bead + 0.5)) / 4;
  await cord.locator('.bead').nth(0).click();
  await sent(page);
  await page.mouse.move(x(0), box.y + 22);
  await page.mouse.down();
  await page.mouse.move(x(1), box.y + 22, { steps: 4 });
  await page.mouse.move(x(2) + 6, box.y + 22, { steps: 4 });
  expect(await sent(page)).toEqual([]);
  await page.mouse.up();
  const last = await panel.locator('.folkrow').last().getAttribute('data-person');
  expect(await sent(page)).toEqual(jobs.map((j) => `setPriority ${last} ${j} 3`).sort());
  await expect(cord.locator('.bead').nth(2)).toHaveAttribute('aria-pressed', 'true');

  // The laws: every setting of every law but the one in force, and the safe place's own lever. The
  // Moot's levers need an ask or a petition waiting: asks.spec.ts and colony.spec.ts press those.
  await openSheet(page, 'laws');
  const laws = await snapshot(page, (s) => {
    type Law = { id: string; setting: string; settings: { id: string }[] };
    const v = s['law'] as Law & { strangers: Law; ruled: Law[] };
    return [v, v.strangers, ...v.ruled].map(({ id, setting, settings }) => ({
      id,
      set: settings.filter((x) => x.id !== setting).map((x) => `setLaw ${id} ${x.id}`),
    }));
  });
  for (const law of laws) {
    await panel.locator(`.lawfold[data-law="${law.id}"]`).click();
    await panel.evaluate((p) => {
      const all = () => [...p.querySelectorAll<HTMLElement>('.settings button')];
      const off = all().map((b) => b.getAttribute('aria-pressed') !== 'true');
      off.forEach((o, i) => o && all()[i]!.click());
    });
    expect(await sent(page)).toEqual(law.set.sort());
    if (law.id === 'militia') {
      await panel.getByRole('button', { name: 'The hall' }).click();
      expect(await sent(page)).toEqual(['setSafe 77']);
    }
    await page.getByTestId('all-laws').click();
  }
});
