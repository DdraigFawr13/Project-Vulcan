// P7 Slice 3 part 3 (V-332 q1, q3): the work of the gift takes a taught life Gifted, at their
// priority for it, to sit beside the hurt, and the hourly cast lays soothe or healing touch on the
// wound (the line cites the hurt); a tired Gifted goes only to a wound that could kill, and that
// pushes one overcast, at half strength; healing touch halves a sickness's days.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  createSim,
  createWorld,
  step,
  submitCommand,
  whyOf,
  withoutAccidents,
} from '../index.ts';
import { wound } from '../health/index.ts';
import { needOf } from '../needs/index.ts';
import { contextFor } from '../sim/system.ts';
import { healTarget } from './heal.ts';
import { giftSystem } from './system.ts';
import { giftOf } from './tables.ts';

const content = withoutAccidents(game);
const sim = createSim(content);
const DAY = 1440;
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string, who: number) =>
  allLines(w).filter((e) => e.type === type && e.actors[0] === who);

/** Ledger a day in: founder 0 a taught life Gifted who puts the work of the gift first, founder
 * 1 given a deep cut (mortal when asked). */
function valley(mortal: boolean) {
  const w = createWorld(sim, 'ledger');
  step(w, sim, DAY);
  const ctx = contextFor(w, sim, giftSystem);
  giftSystem.run!(ctx);
  const [p, q] = (w.entities['person'] ?? []).filter((x) => x['status'] === 'alive');
  const g = giftOf(w, p!.id)!;
  Object.assign(g, { tier: 'gifted', school: 'life', power: 5, taught: w.begunEvent });
  g['spells'] = 'soothe|healing_touch';
  const cut = { part: 'left-leg', kind: 'cut', severity: mortal ? 'grave' : 'deep' };
  const w0 = wound(ctx, q!, { ...cut, what: 'cut', where: 'field', place: 'in' }, [], mortal);
  submitCommand(w, {
    tick: w.tick + 1,
    kind: 'setPriority',
    data: { person: p!.id, job: 'gift', level: 1 },
  });
  return { w, p: p!, q: q!, g, cut: w0 };
}

/** Steps half an hour at a time until `done` or a day has passed. */
function until(w: World, done: () => boolean) {
  for (let t = 0; t < DAY && !done(); t += 30) step(w, sim, 30);
}

describe('the work of the gift', () => {
  it('takes a life Gifted to the hurt, and the spell on the wound cites it', () => {
    const { w, p, cut, g } = valley(false);
    let went = false;
    until(w, () => {
      went ||= p['job'] === 'gift' && p['what'] === 'heal';
      return lines(w, 'gift.cast', p.id).length > 0;
    });
    expect(went).toBe(true);
    const cast = lines(w, 'gift.cast', p.id)[0]!;
    expect(whyOf(w, cast.id).map((c) => c.event.id)).toContain(cut['line']);
    expect(String(cut['magic'])).toMatch(/soothe|healing_touch/);
    // Soothe mends a day at once; touch half of 42 days: either is past a day.
    expect(cut['progress'] as number).toBeGreaterThanOrEqual(2400);
    expect(g['casts'] as number).toBeGreaterThan(0);
  });

  it('a tired Gifted goes only to a wound that could kill: one overcast, at half strength', () => {
    const light = valley(false);
    // Kept Tired through a working morning (sleep would rest them).
    let went = false;
    for (let t = 0; t < 6 * 60; t += 30) {
      needOf(light.w, light.p.id, 'rest')!['value'] = 2500;
      step(light.w, sim, 30);
      went ||= light.p['job'] === 'gift';
    }
    expect(went).toBe(false);
    const { w, p, cut } = valley(true);
    const rest = () => needOf(w, p.id, 'rest')!['value'] as number;
    needOf(w, p.id, 'rest')!['value'] = 2500;
    until(w, () => lines(w, 'gift.overcast', p.id).length > 0);
    const over = lines(w, 'gift.overcast', p.id);
    expect(over).toHaveLength(1);
    expect(over[0]!.data['half']).not.toBe('');
    expect(whyOf(w, over[0]!.id).map((c) => c.event.id)).toContain(cut['line']);
    expect(rest()).toBeLessThan(2500);
    step(w, sim, 6 * 60);
    expect(lines(w, 'gift.overcast', p.id)).toHaveLength(1);
  });

  it('healing touch halves a sickness, and a grave one is half as deadly', () => {
    const { w, p, q } = valley(false);
    const ctx = contextFor(w, sim, giftSystem);
    for (const x of w.entities['wound'] ?? []) x['state'] = 'healed';
    const ends = w.tick + 4 * DAY;
    addEntity(w, 'ill', {
      ...{ person: q.id, ill: 'flux', state: 'sick', caught: w.tick, shows: w.tick, ends },
      ...{ crisis: 0, grave: 1, how: '', water: 0, from: 0, cause: 0, line: 0, turned: 0 },
      ...{ healer: 0, draught: 0, cut: 0, herbless: 0, sent: 0, kept: 0, magic: '' },
    });
    Object.assign(p, { job: 'gift', what: 'heal', target: q.id, doing: 'work', path: [] });
    Object.assign(p, { x: (q['x'] as number) + 1, y: q['y'], z: q['z'] });
    const t = healTarget(ctx, p, 'healing_touch')!;
    expect(t.hard?.key).toMatch(/^ill#/);
    t.run(false);
    const bout = (w.entities['ill'] ?? []).find((r) => r['person'] === q.id)!;
    expect(bout['ends']).toBe(w.tick + 2 * DAY);
    expect(bout['cut']).toBe(50);
    expect(healTarget(ctx, p, 'healing_touch')).toBeUndefined();
    expect(healTarget(ctx, p, 'soothe')).toBeDefined();
  });
});
