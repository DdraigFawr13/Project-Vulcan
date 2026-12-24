// 6E Slice 2 part A (V-256): a crime waits for the moot and is heard there under the law then
// in force; the sentence is carried out only by those at the moot who keep the Punishment law,
// with a line naming them; nobody willing, it is not done; the hard sentences leave a grudge for
// life naming who caught them and who carried it out; a fine goes to the one struck; casting out
// leaves the kin a grudge against the catcher; no child is ever charged.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  clockAt,
  createSim,
  createWorld,
  defySystem,
  step,
  submitCommand,
  TICKS_PER_DAY,
  type EntityRow,
} from '../index.ts';
import { layItem } from '../goods/index.ts';
import { contextFor } from '../sim/system.ts';
import { charge, hearCrimes } from './hear.ts';
import { heardOf } from './heard.ts';
import { moveItem } from '../entity/index.ts';

const sim = createSim(content);
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const living = (w: World) => (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
const memOf = (w: World, p: EntityRow, id: string) =>
  (w.entities['memory'] ?? []).filter((m) => m['person'] === p.id && m['memory'] === id);

/** anvil with the Punishment law at `setting`, every grown-up keeping it unless `refuse`. */
function valley(setting: string, refuse = false) {
  const w = createWorld(sim, 'anvil');
  submitCommand(w, { tick: w.tick + 1, kind: 'setLaw', data: { law: 'punishment', setting } });
  step(w, sim, 2);
  for (const a of w.entities['answer'] ?? [])
    if (a['law'] === 'punishment') a['answer'] = refuse ? 'refuses' : 'obeys';
  const ctx = contextFor(w, sim, defySystem);
  const [a, b, ...rest] = living(w) as [EntityRow, EntityRow, ...EntityRow[]];
  return { w, ctx, a, b, rest };
}

/** A moot held now, everyone but `away` there. */
function mootNow(w: World, ctx: ReturnType<typeof contextFor>, away: number[] = []): number {
  const line = ctx.emit('colony.moot', { data: { where: 'in the hall', words: 'all came' } });
  const there = living(w)
    .map((p) => p.id)
    .filter((id) => !away.includes(id));
  addEntity(w, 'moot', {
    ...{ kind: 'moot', day: 0, state: 'held', called: there, there, outside: [], grudged: [] },
    ...{ protest: '', room: 4, line, law: '', talk: 0, lean: 0, heard: [], said: [], at: w.tick },
  });
  return line;
}

describe('crimes heard at the moot', () => {
  it('flogs at the moot, carried out by its keepers, with grudges for life', () => {
    const { w, ctx, a, b } = valley('flog');
    const deed = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    charge(ctx, a, 'took', { caught: deed, deed }, [b], { count: 2 });
    expect(w.entities['crime']).toHaveLength(1);
    hearCrimes(ctx);
    expect(lines(w, 'defy.punished')).toEqual([]);
    const moot = mootNow(w, ctx, [a.id]);
    hearCrimes(ctx);
    const [heard] = lines(w, 'defy.punished');
    expect(heard?.causes).toEqual(expect.arrayContaining([deed, moot]));
    expect(heard?.data['heard']).toMatch(/Heard at the moot for taking from the store/);
    expect(heard?.actors[0]).toBe(a.id);
    expect(heard?.actors.length).toBeGreaterThan(1);
    expect((w.entities['wound'] ?? []).some((x) => x['person'] === a.id)).toBe(true);
    const [grudge] = memOf(w, a, 'flogged-by');
    expect(grudge?.['about']).toBe(b.id);
    expect(grudge?.['weight']).toBeGreaterThanOrEqual(content.life.memory.lasting);
    expect(memOf(w, a, 'carried-hard').map((m) => m['about'])).toContain(heard?.actors[1]);
    expect(w.entities['crime']).toEqual([]);
  });

  it('is not done when nobody at the moot will carry it out', () => {
    const { w, ctx, a, b } = valley('brand', true);
    const deed = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    charge(ctx, a, 'brawled', { caught: deed, deed }, [b], { victim: b.id });
    mootNow(w, ctx);
    hearCrimes(ctx);
    expect(lines(w, 'defy.punished')).toEqual([]);
    const [undone] = lines(w, 'defy.unpunished');
    expect(undone?.data['did']).toBe('brawling');
    expect(w.entities['branded'] ?? []).toEqual([]);
    // The Laws sheet's year tally and last lines (6E Slice 5).
    const heard = heardOf(w, content.calendar, 'punishment');
    expect(heard.counts).toMatchObject({ done: 0, undone: 1 });
    expect(heard.lines).toEqual([undone!.id]);
  });

  it('fines a brawler to the one struck, and brands with a mark', () => {
    const { w, ctx, a, b } = valley('fine');
    const deed = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    const stash = layItem(
      w,
      { kind: 'bread', count: 3, x: 0, y: 0, z: 0, made: deed },
      { owner: a.id, state: 'hid' },
    );
    moveItem(
      w.entities['item']!.find((i) => i.id === stash)!,
      { holder: a.id },
    );
    charge(ctx, a, 'brawled', { caught: deed, deed }, [b], { victim: b.id });
    mootNow(w, ctx);
    hearCrimes(ctx);
    const [heard] = lines(w, 'defy.punished');
    expect(heard?.data['sentence']).toMatch(new RegExp(`^pays 2 .* to ${b['name'] as string}$`));
    const got = (w.entities['item'] ?? []).filter(
      (i) => i['owner'] === b.id && i['kind'] === 'bread',
    );
    expect(got.reduce((n, i) => n + (i['count'] as number), 0)).toBe(2);
  });

  it('casts out, and the grown kin hold it against the one who caught them for life', () => {
    const { w, ctx, a, b, rest } = valley('away');
    const kin = rest[0]!;
    kin['partner'] = a.id;
    const deed = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    charge(ctx, a, 'took', { caught: deed, deed }, [b], { count: 1 });
    mootNow(w, ctx);
    hearCrimes(ctx);
    expect((w.entities['leaving'] ?? []).map((r) => r['person'])).toContain(a.id);
    expect(memOf(w, kin, 'kin-cast-out')[0]?.['about']).toBe(b.id);
  });

  it('never charges a child', () => {
    const { w, ctx, a, b } = valley('stocks');
    a['born'] = w.tick;
    const deed = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    charge(ctx, a, 'took', { caught: deed, deed }, [b], { count: 1 });
    expect(w.entities['crime'] ?? []).toEqual([]);
  });

  it('hears a charge at the next real moot, citing its line', () => {
    const { w, ctx, a, b } = valley('work');
    const deed = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    charge(ctx, a, 'took', { caught: deed, deed }, [b], { count: 1 });
    const { moot } = content.colony;
    const end = w.tick + moot.every * TICKS_PER_DAY + TICKS_PER_DAY;
    while (
      w.tick < end &&
      !lines(w, 'defy.punished').length &&
      !lines(w, 'defy.unpunished').length
    ) {
      const c = clockAt(w.tick, content.calendar);
      step(w, sim, c.hour < moot.hour - 1 ? 60 : 10);
      for (const x of w.entities['answer'] ?? [])
        if (x['law'] === 'punishment') x['answer'] = 'obeys';
    }
    const held = lines(w, 'colony.moot').at(-1) ?? lines(w, 'colony.mootQuiet').at(-1);
    const heard = lines(w, 'defy.punished')[0];
    expect(heard?.causes).toEqual(expect.arrayContaining([deed, held?.id]));
  });
});
