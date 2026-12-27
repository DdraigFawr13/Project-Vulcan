// P8 Slice 10 (V-440): the danger line and the pages it opens, on a staged raid: the line's words
// and order, levers that exist, one ending, kept through a jump and past the week the ledger holds,
// and facts that were true of that day.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import {
  createSim,
  createWorld,
  dangersNow,
  dangersOf,
  raidsOf,
  standOf,
  step,
  submitCommand,
  TICKS_PER_DAY,
  toldOf,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import { dangerPage } from './dangerpage.ts';
import { dangersView } from './dangerview.ts';
import type { DangerPage } from './protocol-danger.ts';
import type { LedgerLine } from './protocol.ts';

const line = (e: SimEvent | Stub) =>
  ({ id: e.id, text: 'causes' in e ? 'held' : 'stub' }) as unknown as LedgerLine;
const sim = createSim(content);
const order = (w: WorldState, kind: string, data: Record<string, string | number> = {}) =>
  submitCommand(w, { tick: w.tick + 1, kind, data });
const said = (p: DangerPage, name: string) => p.rows.find((r) => r.name === name)?.text;

/** A page's levers all lead somewhere that exists. */
function sound(page: DangerPage): void {
  for (const { tap } of page.can) {
    if (!tap) continue;
    if ('law' in tap) expect(content.laws.laws.map((l) => l.id)).toContain(tap.law);
    if ('command' in tap)
      expect(sim.systems.some((s) => s.commands && tap.command in s.commands)).toBe(true);
  }
}

describe('dangers on screen', () => {
  const w = createWorld(sim, 'smoke/2');
  step(w, sim, 1);

  it('says nothing while nothing threatens', () => {
    expect(dangersView(w)).toEqual({ now: [], over: [], count: 'None yet' });
    expect(dangerPage(w, 0, line).none).toBe('None yet.');
  });

  it('names the camp, where it lies and the days left, with the levers there are', () => {
    order(w, 'setLaw', { law: 'tribute', setting: 'refuse' });
    order(w, 'showRaid');
    step(w, sim, 4 * 60);
    const [raid] = raidsOf(w);
    const { now, over } = dangersView(w);
    expect(over).toEqual([]);
    expect(now).toEqual([
      expect.objectContaining({
        ...{ kind: 'raid', what: `Raiders of ${raid!['neighbour'] as string} camp` },
        ...{ where: raid!['dir'], when: '7 days left', at: { x: raid!['cx'], y: raid!['cy'] } },
      }),
    ]);
    const page = dangerPage(w, now[0]!.id, line);
    expect(page.can.map((r) => [r.name, r.now])).toEqual([
      ...[['Tribute', 'Refuse']],
      ...[['Militia', 'None']],
      ...[['Bell', 'Quiet']],
    ]);
    expect(said(page, 'Why')).toBe(raid!['record']);
    sound(page);
  });

  it('puts raiders coming in first, and leaves "Over" through a jump over the end', () => {
    const [raid] = raidsOf(w);
    const due = raid!['due'] as number;
    step(w, sim, due - w.tick + 3);
    expect(dangersView(w).now[0]!.what).toMatch(/^Raiders of .+ coming in$/);
    expect(standOf(dangersOf(w)[0]!).laws['militia']).toBe('none');
    // Kept arms after that day change nothing of what is said of it.
    order(w, 'setLaw', { law: 'militia', setting: 'able' });
    step(w, sim, 2 * TICKS_PER_DAY);
    expect(dangersNow(w).filter((d) => d['kind'] === 'raid')).toEqual([]);
    const { over } = dangersView(w);
    const past = over.filter((o) => o.words.startsWith('the raid'));
    expect(past).toHaveLength(1);
    const page = dangerPage(w, past[0]!.id, line);
    expect(page.title).toBe(`The raid from ${raid!['neighbour'] as string}`);
    expect(said(page, 'What was lost')).toMatch(/\d/);
    expect(page.can.length).toBeLessThanOrEqual(2);
    expect(page.can[0]!.text).toMatch(/^Nobody kept arms: the Militia law stood at None/);
    sound(page);
  });

  it('still tells what came of it once those days are sealed', () => {
    const d = dangersOf(w).find((r) => r['kind'] === 'raid')!;
    const before = dangerPage(w, d.id, line);
    step(w, sim, 10 * TICKS_PER_DAY);
    expect(w.log.some((e) => e.id === d['end'])).toBe(false);
    expect(toldOf(w, d).length).toBeGreaterThanOrEqual(3);
    const after = dangerPage(w, d.id, line);
    expect(after.rows.slice(0, 2)).toEqual(before.rows.slice(0, 2));
    for (const l of after.lines) expect(l.text).not.toBe('stub');
    // One whose day the ledger has sealed says the words kept of it.
    const kept = toldOf(w, d).map((t) => t['text']);
    expect(after.lines.some((l) => kept.includes(l.text))).toBe(true);
  });

  it('says what a raid paid off cost, and asks no bell of a day nobody came in', () => {
    const v = createWorld(sim, 'smoke/2');
    step(v, sim, 1);
    order(v, 'setLaw', { law: 'tribute', setting: 'pay' });
    order(v, 'showRaid');
    step(v, sim, 9 * TICKS_PER_DAY);
    const d = dangersOf(v).find((r) => r['kind'] === 'raid')!;
    const told = toldOf(v, d).map((t) => t['type']);
    expect(told).toContain('raid.paid');
    expect(told).not.toContain('raid.stormed');
    const page = dangerPage(v, d.id, line);
    expect(said(page, 'What we paid')).toMatch(/\d/);
    expect(page.none ?? '').not.toMatch(/came through/);
    expect(page.can.map((r) => r.name)).toContain('Militia');
    expect(page.can.map((r) => r.name)).not.toContain('Bell');
    // An offer they laughed at is no payment.
    for (const t of toldOf(v, d)) if (t['type'] === 'raid.paid') t['type'] = 'raid.offered';
    const laughed = dangerPage(v, d.id, line);
    expect(said(laughed, 'What we paid')).toBeUndefined();
    expect(laughed.none).toMatch(/came through/);
    // One whose lines the valley has let go of says nothing of that day.
    v.entities['dangerTold'] = [];
    expect(dangerPage(v, d.id, line)).toMatchObject({ can: [], none: 'Nobody remembers.' });
  });
});
