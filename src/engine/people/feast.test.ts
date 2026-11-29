// The supper's hard stop (5B Bundle 4, V-093): one still walking to it is waited for past bed, but
// at the hard stop those there eat with whoever came. The mind keeps a guest at the supper only
// while the minute is under bed + HARD_STOP, so the hard stop must fall inside that window
// (it fell one minute after it, and a supper waiting on a far walker was never eaten).
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { today } from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import { greenOf, HEARTH } from '../build/index.ts';
import { createSim, createWorld, step } from '../index.ts';
import { hoursOf } from '../law/index.ts';
import { contextFor } from '../sim/system.ts';
import { feasting, fireRing, HARD_STOP } from './feast.ts';
import { peopleSystem } from './system.ts';

describe('the supper waits for a walker until its hard stop', () => {
  it('is eaten in the last minute a guest stays for it, with whoever is there', () => {
    const sim = createSim(content);
    const w = createWorld(sim, 'anvil');
    step(w, sim, 60);
    const ctx = contextFor(w, sim, peopleSystem);
    const g = greenOf(w);
    addEntity(w, 'furniture', {
      ...{ kind: HEARTH, x: g.x, y: g.y, z: 0, facing: '', quality: 0, maker: 0, owner: 0 },
      ...{ made: 0, line: w.begunEvent, state: 'built', have: 0, work: -1, waited: 0 },
    });
    const ring = fireRing(ctx)!;
    expect(ring.length).toBeGreaterThan(0);
    const [p, q] = (w.entities['person'] ?? []).filter((r) => r['status'] === 'alive');
    const bed = hoursOf(w, content, p!.id).sleepFrom * 60;
    const at = (minute: number) => (w.tick = today(w) * 1440 + minute);
    at(bed + HARD_STOP - 2);
    const id = addEntity(w, 'feast', {
      ...{ line: w.begunEvent, year: 1, state: 'called', start: 0, there: [], eaten: 0 },
      ...{ couple: [], on: today(w), holy: 0, lean: 0 },
    });
    const feast = w.entities['feast']!.find((f) => f.id === id)!;
    const width = w.map.width;
    Object.assign(p!, { x: ring[0]! % width, y: Math.floor(ring[0]! / width), z: 0 });
    // Everyone else is still on the way.
    for (const r of w.entities['person']!)
      if (r !== p && r['status'] === 'alive') Object.assign(r, { doing: 'feast', path: [1, 2, 3] });
    expect(q).toBeDefined();
    expect(feasting(ctx, p!)).toBe(true);
    expect(feast['state']).toBe('called'); // still waiting for the walkers
    at(bed + HARD_STOP - 1);
    feasting(ctx, p!);
    expect(feast['state']).toBe('eaten');
    expect(feast['there']).toEqual([p!.id]);
  });
});
