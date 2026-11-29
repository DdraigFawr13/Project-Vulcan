// 6E Slice 2 part C (V-256 q3, q2, q5): the lighter wound wins a brawl and the beaten are cowed by
// the winner, as is a watcher who saw the same winner win before; one cut deep remembers who did
// it for life; a death from a brawl wound is heard as a brawl, the kin remembering the striker.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  allLines,
  createSim,
  createWorld,
  darkSystem,
  defySystem,
  step,
  submitCommand,
  type EntityRow,
} from '../index.ts';
import { watchBlood } from '../dark/blood.ts';
import { contextFor } from '../sim/system.ts';
import { settleBlows } from './blows.ts';

type World = ReturnType<typeof createWorld>;
const sim = createSim(content);
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const living = (w: World) => (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
const held = (w: World, p: EntityRow, id: string) =>
  (w.entities['memory'] ?? []).filter((m) => m['person'] === p.id && m['memory'] === id);
const b = content.defy.blows;

/** anvil with no memories; `a`, `b` and `c` awake on one tile, the rest far off. */
function valley(law?: string) {
  const w = createWorld(sim, 'anvil');
  if (law) {
    submitCommand(w, {
      tick: w.tick + 1,
      kind: 'setLaw',
      data: { law: 'punishment', setting: law },
    });
    step(w, sim, 2);
  }
  w.entities['memory'] = [];
  const [a, b2, c, ...rest] = living(w) as EntityRow[];
  for (const p of [a!, b2!, c!]) Object.assign(p, { x: 10, y: 10, z: 0, doing: '' });
  for (const p of rest) Object.assign(p, { x: 200, y: 200, z: 0, doing: 'sleep' });
  return { w, a: a!, b: b2!, c: c! };
}

describe('brawl winners', () => {
  it('gives the lighter wound the win, cows the beaten, and a watcher who saw it twice', () => {
    const { w, a, b: o, c } = valley();
    const ctx = contextFor(w, sim, defySystem);
    const first = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    expect(settleBlows(ctx, first, [a, 'light'], [o, 'light'])).toBeUndefined();
    expect(lines(w, 'defy.beat')).toEqual([]);
    expect(settleBlows(ctx, first, [a, 'none'], [o, 'light'])?.id).toBe(a.id);
    const [beat] = lines(w, 'defy.beat');
    expect(beat?.causes).toEqual([first]);
    expect(held(w, o, b.cowed)[0]?.['about']).toBe(a.id);
    expect(held(w, c, b.saw)[0]?.['about']).toBe(a.id);
    expect(held(w, c, b.cowed)).toEqual([]);
    settleBlows(ctx, first, [o, 'deep'], [a, 'light']);
    expect(held(w, c, b.cowed)[0]?.['about']).toBe(a.id);
    expect(lines(w, 'defy.beat')[1]?.actors).toEqual([a.id, o.id, c.id]);
    const deep = held(w, o, b.deep)[0];
    expect(deep?.['about']).toBe(a.id);
    expect(deep?.['weight']).toBeGreaterThanOrEqual(content.life.memory.lasting);
  });

  it('hears a death from a brawl wound as a brawl, the kin remembering the striker', () => {
    const { w, a, b: o, c } = valley('fine');
    const ctx = contextFor(w, sim, darkSystem);
    c['mother'] = o.id;
    const brawl = ctx.emit('tavern.brawled', {
      actors: [a.id, o.id],
      data: { name: 'a', other: 'b', tavern: 'The Bell' },
    });
    const hurt = ctx.emit('health.hurt', {
      ...{ causes: [brawl], actors: [o.id] },
      data: { name: 'b', what: 'was hurt', wound: 'a cut' },
    });
    const died = ctx.emit('health.died', {
      ...{ causes: [hurt], actors: [o.id] },
      data: { name: 'b', where: 'at home', cause: 'The fever took them.' },
    });
    o['status'] = 'dead';
    watchBlood(
      ctx,
      allLines(w).find((e) => e.id === died)!,
    );
    const [blood] = lines(w, 'dark.blood');
    expect(blood?.causes).toEqual([died, brawl]);
    expect(held(w, c, b.killed)[0]?.['about']).toBe(a.id);
    const crime = (w.entities['crime'] ?? []).find((r) => r['person'] === a.id);
    expect([crime?.['act'], crime?.['victim']]).toEqual(['brawled', o.id]);
    // Already charged for that brawl: heard once.
    watchBlood(
      ctx,
      allLines(w).find((e) => e.id === died)!,
    );
    expect((w.entities['crime'] ?? []).filter((r) => r['person'] === a.id)).toHaveLength(1);
  });
});
