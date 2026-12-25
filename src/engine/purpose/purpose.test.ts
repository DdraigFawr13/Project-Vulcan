// Phase 8P Slice 5 (V-417, V-418): the founders ask for three promises, each a different founder and
// group of laws; one made sets its law, citing it; only the player's own order breaks it, once a
// year at most, and its holder, standing and a tale carry that; a kept year heals half; it passes
// to the closest when the asker goes; and a valley where no choice is made runs as it always did.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  applyDue,
  addEntity,
  alive,
  allLines,
  causesOf,
  createSim,
  createWorld,
  decree,
  promiseCard,
  promiseNow,
  purposeSystem,
  settingOf,
  standingOf,
  step,
  submitCommand,
  SYSTEMS,
  TICKS_PER_DAY,
  wouldBreak,
} from '../index.ts';
import { tablesProblem } from '../entity/index.ts';
import { contextFor } from '../sim/system.ts';

type World = ReturnType<typeof createWorld>;
const YEAR = 336 * TICKS_PER_DAY;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const settings = (w: World, law: string) => settingOf(w, content, law).id;

function valley(seed = 'smoke/2') {
  const sim = createSim(content);
  const w = createWorld(sim, seed);
  step(w, sim, 1);
  const ctx = contextFor(w, sim, purposeSystem);
  const order = (kind: string, data: Record<string, string | number> = {}) => {
    submitCommand(w, { tick: w.tick + 1, kind, data });
    step(w, sim, 1);
  };
  /** Jumps to the first tick of year `n` and runs the purpose alone. */
  const toYear = (n: number) => {
    w.tick = (n - 1) * YEAR;
    purposeSystem.run!(ctx);
  };
  return { sim, w, ctx, order, toYear };
}

/** A valley that promised one of those asked: every wrong answered, on this seed. */
function promised() {
  const v = valley();
  v.order('makePromise', { promise: 'wrongs' });
  return { ...v, row: v.w.entities['promise']![0]! };
}

describe('the founding promise', () => {
  it('is asked by three founders on three groups of laws, each with a cause of their own', () => {
    for (const seed of ['smoke/2', 'anvil/1']) {
      const { w } = valley(seed);
      const card = promiseCard(w, content)!;
      expect(card.plates).toHaveLength(3);
      expect(new Set(card.plates.map((p) => p.person)).size).toBe(3);
      const groups = card.plates.map(
        (p) => content.purpose.promise.kinds.find((k) => k.id === p.id)!.group,
      );
      expect(new Set(groups).size).toBe(3);
      for (const p of card.plates) expect(p.cost).not.toMatch(/[{}]|undefined/);
    }
  });

  it('passed over, is not asked again, and sets nothing', () => {
    const { w, order } = valley();
    const laws = content.laws.laws.map((l) => settings(w, l.id));
    order('passPromise');
    expect(promiseCard(structuredClone(w), content)).toBeUndefined();
    order('makePromise', { promise: 'wrongs' });
    expect(lines(w, 'promise.made')).toEqual([]);
    expect(content.laws.laws.map((l) => settings(w, l.id))).toEqual(laws);
  });

  it('made, sets its law citing the promise; one not asked for, a second or a late one is refused', () => {
    const { w, order } = valley();
    order('makePromise', { promise: 'land' });
    expect(lines(w, 'promise.made')).toEqual([]);
    order('makePromise', { promise: 'wrongs' });
    const [made] = lines(w, 'promise.made');
    expect(settings(w, 'punishment')).toBe('fine');
    const set = lines(w, 'law.set').at(-1)!;
    expect(set.causes).toEqual([made!.id]);
    order('makePromise', { promise: 'sick' });
    expect(w.entities['promise']).toHaveLength(1);
    expect(lines(w, 'command.refused')).toHaveLength(2);
    const late = valley();
    late.w.tick = TICKS_PER_DAY;
    expect(promiseCard(late.w, content)).toBeUndefined();
    expect(tablesProblem(w, createSim(content).tables)).toBeUndefined();
  });

  it("is broken by the player's own order alone, once a year: memory, standing and a tale", () => {
    const { sim, w, ctx, order, row } = promised();
    expect(wouldBreak(w, content, 'punishment', 'none')).toEqual({
      asker: promiseNow(w, content)!.asker,
      promise: 'Every wrong is answered',
    });
    expect(wouldBreak(w, content, 'punishment', 'flog')).toBeUndefined();
    // A decree is not the player's word.
    decree(ctx, 'punishment', 'none', row['line'] as number);
    step(w, sim, 1);
    expect(lines(w, 'promise.broken')).toEqual([]);
    order('setLaw', { law: 'punishment', setting: 'fine' });
    expect(wouldBreak(w, content, 'punishment', 'fine')).toBeUndefined();
    const before = standingOf(w, content);
    // Set while paused, before the next minute runs, the pages already say so.
    submitCommand(w, {
      tick: w.tick + 1,
      kind: 'setLaw',
      data: { law: 'punishment', setting: 'none' },
    });
    applyDue(w, sim);
    expect(promiseNow(w, content)).toMatchObject({
      broken: true,
      so: expect.stringContaining('None'),
    });
    step(w, sim, 1);
    const [broken] = lines(w, 'promise.broken');
    expect(allLines(w).find((e) => e.id === broken!.causes[0])!.type).toBe('law.set');
    expect(standingOf(w, content)).toBe(before - 10);
    const held = w.entities['memory']!.find((m) => m['memory'] === 'promise-broken')!;
    expect(held['person']).toBe(row['by']);
    expect(promiseNow(w, content)!.broken).toBe(true);
    order('setLaw', { law: 'punishment', setting: 'fine' });
    // Broken once this year, a second breach costs nothing, so nothing warns of it.
    expect(wouldBreak(w, content, 'punishment', 'none')).toBeUndefined();
    order('setLaw', { law: 'punishment', setting: 'none' });
    expect(lines(w, 'promise.broken')).toHaveLength(1);
    step(w, sim, 60);
    expect((w.entities['story'] ?? []).some((s) => s['tale'] === 'promise-broken')).toBe(true);
  });

  it('is judged each year: not kept while its law stands broken, then a kept year heals half', () => {
    const { w, order, toYear, row } = promised();
    order('setLaw', { law: 'punishment', setting: 'none' });
    const cost = () => causesOf(w).find((c) => c['cause'] === 'promiseBroken')!['by'];
    toYear(2);
    toYear(3);
    expect(lines(w, 'promise.unkept')).toHaveLength(2);
    expect(lines(w, 'promise.unkept')[1]!.data['how']).toContain('still stands at None');
    expect(cost()).toBe(-10);
    order('setLaw', { law: 'punishment', setting: 'fine' });
    toYear(4);
    const [kept] = lines(w, 'promise.kept');
    expect(kept!.data['mended']).not.toBe('');
    expect(kept!.causes).toContain(lines(w, 'promise.broken')[0]!.id);
    expect(cost()).toBe(-5);
    expect(causesOf(w).find((c) => c['cause'] === 'promiseKept')!['by']).toBe(8);
    toYear(5);
    expect(cost()).toBe(-5);
    expect(row['kept']).toBe(2);
  });

  it('waits for a lord to set the Lord law, and his own naming never breaks it', () => {
    const { sim, w, ctx, order } = valley();
    order('makePromise', { promise: 'lord' });
    expect(promiseNow(w, content)!.waits).toBe(true);
    const named = ctx.emit('lord.named', {
      data: { name: 'x', reeve: 'r', realm: 'z', voice: 'v', words: '' },
    });
    decree(ctx, 'lord', 'loyal', named);
    step(w, sim, 1);
    expect(settings(w, 'lord')).toBe('defiant');
    expect(promiseNow(w, content)!.waits).toBe(false);
    expect(lines(w, 'promise.broken')).toEqual([]);
    order('setLaw', { law: 'lord', setting: 'grudging' });
    expect(lines(w, 'promise.broken')).toHaveLength(1);
  });

  it('passes to the closest when the asker is gone, else to the chronicle alone', () => {
    const { w, ctx, row } = promised();
    const asker = alive(w).find((p) => p.id === row['by'])!;
    const friend = alive(w).find((p) => p.id !== asker.id)!;
    const [a, b] = [asker.id, friend.id].sort((x, y) => x - y);
    w.entities['bond'] = [];
    addEntity(w, 'bond', {
      ...{ a: a!, b: b!, close: 90, state: '', since: 0, line: 0, due: 0, expect: 0, last: 0 },
    });
    asker['status'] = 'dead';
    w.tick = 2 * TICKS_PER_DAY;
    purposeSystem.run!(ctx);
    expect(row['holder']).toBe(friend.id);
    expect(lines(w, 'promise.carried')[0]!.data['name']).toBe(friend['name']);
    w.entities['bond'] = [];
    friend['status'] = 'gone';
    w.tick = 3 * TICKS_PER_DAY;
    purposeSystem.run!(ctx);
    expect(row['holder']).toBe(0);
    expect(lines(w, 'promise.alone')).toHaveLength(1);
  });

  it('writes nothing, not even at a season, while no choice is made', () => {
    const run = (systems: typeof SYSTEMS) => {
      const sim = createSim(content, systems);
      const w = createWorld(sim, 'anvil');
      step(w, sim, 6 * 60);
      return { sim, w };
    };
    const [a, b] = [run(SYSTEMS), run(SYSTEMS.filter((s) => s !== purposeSystem))];
    const none = { promise: [], aim: [] };
    expect({ ...a.w.entities, ...none }).toEqual({ ...b.w.entities, ...none });
    expect([a.w.rng, a.w.nextEventId]).toEqual([b.w.rng, b.w.nextEventId]);
    const { nextEntityId, nextEventId } = a.w;
    a.w.tick = YEAR;
    purposeSystem.run!(contextFor(a.w, a.sim, purposeSystem));
    expect([a.w.nextEntityId, a.w.nextEventId]).toEqual([nextEntityId, nextEventId]);
  });
});
