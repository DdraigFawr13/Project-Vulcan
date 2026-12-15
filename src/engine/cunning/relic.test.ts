// P7 Slice 7 part 2 (V-354 q3): artifacts are found only, rarely, from a curio, a flood's wrack,
// the deepest dark or a robbed grave; each has a cost (envy, theft, a curse); a holder's death
// sends it to the store; kept a year it may wake a gift.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { allLines, createSim, createWorld, step, withoutAccidents } from '../index.ts';
import { relicGift } from '../entity/index.ts';
import { giftSystem } from '../gift/index.ts';
import { liftOf } from '../gift/tables.ts';
import { contextFor } from '../sim/system.ts';
import { findRelics, storeRelics } from './relic.ts';
import { relicDay } from './relicost.ts';
import { cunningSystem } from './system.ts';

const base = withoutAccidents(game);
const DAY = 1440;
type World = ReturnType<typeof createWorld>;
type Content = typeof base;
let mark = 0;
/** Lines of `type` since the valley was set up. */
const lines = (w: World, type: string) =>
  allLines(w).filter((e) => e.type === type && e.id >= mark);

/** Content with every source a sure find and every cost sure to fire on its day. */
function sure(over: Partial<Content['cunning']['relic']> = {}): Content {
  const relic = { ...base.cunning.relic, days: 1, curse: 1, ...over };
  relic.odds = over.odds ?? { curio: 1, wrack: 1, deep: 1, grave: 1 };
  return { ...base, cunning: { ...base.cunning, relic } };
}

/** Ledger a day in, at the hour costs are reckoned. */
function valley(content: Content) {
  const sim = createSim(content);
  const w = createWorld(sim, 'ledger');
  step(w, sim, DAY);
  while (Math.floor((w.tick % DAY) / 60) !== content.cunning.relic.hour) step(w, sim, 60);
  const ctx = contextFor(w, sim, cunningSystem);
  // Ledger's first day may already turn up a curio: start with none found.
  w.entities['relic'] = [];
  ctx.state['relicAt'] = 0;
  mark = w.nextEventId;
  const people = (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
  return { sim, w, ctx, people };
}

/** An old thing of `kind` held by `holder` (0 the store), found at the start. */
function lay(w: World, kind: string, holder: number, since = w.tick) {
  const row = {
    ...{ id: w.nextEntityId++, kind, form: kind, holder, line: w.begunEvent, source: 'curio' },
    ...{ since, envied: -1, stolen: -1, costs: 0, costLine: 0, woke: 0 },
  };
  (w.entities['relic'] ??= []).push(row as never);
  return row;
}

describe('artifacts (P7 S7 part 2)', () => {
  it('every artifact kind has a form and at least one cost', () => {
    const kinds = base.items.filter((i) => i.kind === 'artifact');
    expect(kinds.length).toBe(8);
    for (const k of kinds) {
      expect(k.forms?.length, k.id).toBeGreaterThan(0);
      expect(k.downsides?.length, k.id).toBeGreaterThan(0);
    }
  });

  it('a curio may hold one, kept by its grown finder, and none again within the gap', () => {
    const { w, ctx, people } = valley(sure({ odds: { curio: 1, wrack: 1, deep: 1, grave: 1 } }));
    const finder = people[0]!;
    const data = { name: finder['name'] as string, what: 'an old cairn', far: 30, dir: 'north' };
    const curio = ctx.emit('land.curio', { actors: [finder.id], data });
    findRelics(ctx);
    const found = lines(w, 'relic.found');
    expect(found).toHaveLength(1);
    expect(found[0]!.causes).toEqual([curio]);
    const row = (w.entities['relic'] ?? [])[0]!;
    expect(row['holder']).toBe(finder.id);
    ctx.emit('land.curio', { actors: [finder.id], data });
    findRelics(ctx);
    expect(lines(w, 'relic.found')).toHaveLength(1);
  });

  it('a guest who finds one gives it to the store', () => {
    const { w, ctx, people } = valley(sure());
    const finder = people[0]!;
    finder['guest'] = 1;
    const data = { name: finder['name'] as string, dead: 'a stranger', goods: 'grave goods' };
    ctx.emit('defy.robbed', { actors: [finder.id], data });
    findRelics(ctx);
    expect((w.entities['relic'] ?? [])[0]!['holder']).toBe(0);
    expect(lines(w, 'relic.found')[0]!.data['keeps']).toBe(' It goes to the store.');
  });

  it('envy: one not of the holder kin comes to covet it, with a grudge memory', () => {
    const { w, ctx, people } = valley(sure());
    const holder = people[0]!;
    const row = lay(w, 'helm', holder.id);
    relicDay(ctx);
    const env = lines(w, 'relic.envied');
    expect(env).toHaveLength(1);
    const q = env[0]!.actors[0]!;
    expect(q).not.toBe(holder.id);
    const mem = (w.entities['memory'] ?? []).find(
      (m) => m['person'] === q && m['memory'] === base.cunning.relic.envy,
    );
    expect(mem?.['about']).toBe(holder.id);
    expect(row.costs).toBe(1);
    relicDay(ctx); // once a season
    expect(lines(w, 'relic.envied')).toHaveLength(1);
  });

  it('theft: one on the light-fingered path takes it, and the holder holds it against them', () => {
    const { w, ctx, people } = valley(sure());
    const [holder, thief] = people;
    const row = lay(w, 'harp', holder!.id);
    relicDay(ctx);
    expect(lines(w, 'relic.stolen')).toHaveLength(0);
    (w.entities['path'] ??= []).push({
      ...{ id: w.nextEntityId++, person: thief!.id, path: 'light-fingered', stage: 0 },
      ...{ ended: 0 },
    } as never);
    w.tick += DAY;
    relicDay(ctx);
    const stolen = lines(w, 'relic.stolen');
    expect(stolen).toHaveLength(1);
    expect(row.holder).toBe(thief!.id);
    const mem = (w.entities['memory'] ?? []).find(
      (m) => m['person'] === holder!.id && m['memory'] === 'robbed-by',
    );
    expect(mem?.['about']).toBe(thief!.id);
  });

  it('the curse: ill luck on its holder, cited to the find', () => {
    const { w, ctx, people } = valley(sure());
    const holder = people[0]!;
    const row = lay(w, 'ring', holder.id);
    relicDay(ctx);
    const cursed = lines(w, 'relic.cursed');
    expect(cursed).toHaveLength(1);
    expect(cursed[0]!.causes).toEqual([w.begunEvent]);
    expect(cursed[0]!.actors).toEqual([holder.id]);
    expect(row.costs).toBe(1);
  });

  it('its holder dead, it goes to the store', () => {
    const { w, ctx, people } = valley(sure());
    const holder = people[0]!;
    const row = lay(w, 'cup', holder.id);
    storeRelics(ctx);
    expect(row.holder).toBe(holder.id);
    holder['status'] = 'dead';
    storeRelics(ctx);
    expect(row.holder).toBe(0);
    expect(lines(w, 'relic.stored')).toHaveLength(1);
  });

  it('gives its holder a blow surer in a fight and a Gifted power, the greater of it and a circle', () => {
    const { w, ctx, people } = valley(sure());
    const holder = people[0]!;
    lay(w, 'blade', holder.id);
    lay(w, 'ring', holder.id);
    expect(relicGift(w, base, holder.id, 'combat')).toBe(2);
    expect(relicGift(w, base, holder.id, 'power')).toBe(3);
    expect(relicGift(w, base, people[1]!.id, 'power')).toBe(0);
    expect(liftOf(ctx, holder)).toBe(3);
  });

  it('kept a year, at a month turn, it may wake a gift once', () => {
    const awakenings = base.awakenings.map((a) =>
      a.id === base.cunning.relic.awaken ? { ...a, monthlyChance: 1 } : a,
    );
    const items = base.items.map((i) => (i.id === 'cup' ? { ...i, downsides: [] } : i));
    const content = { ...sure(), awakenings, items };
    const { sim, w, ctx, people } = valley(content);
    giftSystem.run!(contextFor(w, sim, giftSystem));
    const holder = people[0]!;
    const g = (w.entities['gift'] ?? []).find((r) => r['person'] === holder.id)!;
    Object.assign(g, { tier: 'none', school: '', power: 0 });
    const row = lay(w, 'cup', holder.id, w.tick - 336 * DAY);
    relicDay(ctx);
    expect(lines(w, 'relic.woke')).toHaveLength(1);
    expect(g['tier']).toBe('gifted');
    expect(row.woke).toBeGreaterThan(0);
    row.since = (row.since as number) - 28 * DAY;
    relicDay(ctx);
    expect(lines(w, 'relic.woke')).toHaveLength(1);
  });
});
