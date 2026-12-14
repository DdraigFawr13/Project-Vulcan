// 6U Slice 2 (V-273): spare hours go to pastimes chosen from a person's traits, a pastime gives
// way to work at the person's next look for it, and a child plays within sight of a grown-up.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  cheb,
  clockAt,
  createSim,
  createWorld,
  grown,
  hoursOf,
  step,
  submitCommand,
  yearNow,
  type EntityRow,
  type SimEvent,
  type WorldState,
} from '../index.ts';
import { traitsOf } from '../band/index.ts';

const sim = createSim(content);
const people = (w: WorldState): EntityRow[] =>
  (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
const at = (p: EntityRow) => ({ x: p['x'] as number, y: p['y'] as number, z: p['z'] as number });

/** Steps `w` until `ok` holds (checked every 10 minutes), at most `days`; the lines written. */
function until(w: WorldState, days: number, ok: () => boolean): SimEvent[] {
  const lines: SimEvent[] = [];
  for (let m = 0; m < days * 1440 && !ok(); m += 10) lines.push(...step(w, sim, 10));
  return lines;
}

/** Grown-ups at a pastime in their own work hours. */
function atPastime(w: WorldState): EntityRow[] {
  const hour = clockAt(w.tick, content.calendar).hour;
  return people(w).filter((p) => {
    const h = hoursOf(w, content, p.id);
    return p['doing'] === 'pastime' && hour >= h.workFrom && hour < h.workTo;
  });
}

describe('pastimes', () => {
  it('names the trait that chose a pastime, and gives way to work at the next look', () => {
    const w = createWorld(sim, 'anvil');
    const lines = until(w, 20, () => atPastime(w).length > 1);
    const took = lines.find((l) => l.type === 'pastime.tookUp')!;
    expect(took).toBeDefined();
    const who = people(w).find((p) => p.id === took.actors?.[0])!;
    const trait = traitsOf(w, who).find((t) => took.data?.['why'] === `being ${t}`);
    expect(trait, String(took.data?.['why'])).toBeDefined();
    // Wood wanted: the pastimes stop for felling by the next look for work (`work.look.again`).
    const idle = atPastime(w).map((p) => p.id);
    submitCommand(w, {
      tick: w.tick + 1,
      kind: 'setStock',
      data: { good: 'logs', level: 'plenty' },
    });
    step(w, sim, content.work.look.again + 1);
    const now = people(w).filter((p) => idle.includes(p.id));
    expect(now.some((p) => p['doing'] === 'work')).toBe(true);
  });

  it('keeps a child at play within sight of a grown-up', () => {
    const w = createWorld(sim, 'tallow');
    const [mother, kid] = people(w);
    // A founder made a child of eight, the first founder's.
    Object.assign(kid!, { born: yearNow(w, content) - 8, mother: mother!.id });
    expect(grown(w, content, kid!)).toBe(false);
    const near = content.pastimes.child.near;
    let free = 0;
    let far = 0;
    for (let m = 0; m < 3 * 1440; m += 10) {
      step(w, sim, 10);
      if (!['relax', ''].includes(kid!['doing'] as string) || kid!['z'] !== 0) continue;
      free += 1;
      const d = Math.min(
        ...people(w)
          .filter((q) => q.id !== kid!.id && grown(w, content, q))
          .map((q) => cheb(at(q), at(kid!))),
      );
      if (d > near) far += 1;
    }
    expect(free).toBeGreaterThan(20);
    // Walking back to a grown-up who moved off takes a few minutes (measured 2 of 265 samples; strolling as before, 18 of 266).
    expect(far / free).toBeLessThan(0.03);
  });
});
