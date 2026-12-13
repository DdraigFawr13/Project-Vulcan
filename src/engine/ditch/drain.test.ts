// 6F Slice 5 (V-292 q1, q2, q5): under Bend it, a field sited farther from the green than marsh
// wants that marsh drained, citing the field; a season after its ditch is dug the marsh is dry
// ground, each tile citing the drained line, which cites the ditch; its reed goes with the marsh
// tile; choked a year, the ground turns back. Under Work it gently, a line names the law.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { addEntity, allLines, createSim, createWorld, step, type WorldState } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { ditchWork } from './dig.ts';
import { tendDrains, wantDrain } from './drain.ts';
import { ditchSystem } from './system.ts';
import { peopleSystem } from '../index.ts';

const DAY = 1440;
const sim = createSim(content);
const lines = (w: WorldState, type: string) => allLines(w).filter((e) => e.type === type);
const drains = (w: WorldState) => (w.entities['ditch'] ?? []).filter((d) => d['kind'] === 'drain');
const kind = (id: string) => content.terrain.kinds.findIndex((k) => k.id === id);
// Picker valleys with marsh near the green first (the mock-up's Tallow and Anvil), then seeds.
const SEEDS = ['tallow/1', 'anvil/1', 'tallow', 'anvil', 'ledger', 'smoke'];

/** A world a day old under `setting`, its fields not yet weighed for marsh. */
function under(seed: string, setting: string) {
  const w = createWorld(sim, seed);
  step(w, sim, DAY);
  (w.entities['law'] ?? []).find((r) => r['law'] === 'land')!['setting'] = setting;
  w.entities['ditch'] = (w.entities['ditch'] ?? []).filter((d) => d['kind'] !== 'drain');
  w.systems['ditch']!['fieldSeen'] = 0;
  w.systems['ditch']!['drainLeft'] = -1;
  return { w, ctx: contextFor(w, sim, ditchSystem) };
}

/** The first seed whose newest field wants marsh drained under Bend it. */
function withDrain() {
  for (const seed of SEEDS) {
    const s = under(seed, 'bend');
    wantDrain(s.ctx);
    if (drains(s.w).length) return s;
  }
  throw new Error('no seed with marsh nearer the green than its field');
}

describe('drained marsh', () => {
  it('is wanted when a field lies farther out than marsh, citing the field and the law', () => {
    const { w } = withDrain();
    const d = drains(w)[0]!;
    const f = (w.entities['field'] ?? []).find((x) => x.id === d['field'])!;
    const [want] = lines(w, 'build.drainWanted');
    expect(want!.causes).toContain(f['line']);
    const law = (w.entities['law'] ?? []).find((r) => r['law'] === 'land')!;
    if (law['line']) expect(want!.causes).toContain(law['line']);
    const land = d['land'] as number[];
    expect(land.length).toBeGreaterThanOrEqual(content.seasons.shape.drain.least);
    expect(want!.data['marsh']).toBe(land.length);
    expect(want!.data['tiles']).toBe((d['tiles'] as number[]).length);
    expect(land.every((i) => w.map.tiles[i] === kind('marsh'))).toBe(true);
    // Its ditch runs across the marsh from running water.
    expect((d['tiles'] as number[]).every((i) => land.includes(i))).toBe(true);
    expect(w.map.water[d['from'] as number]).toBeGreaterThan(0);
  });

  it('dries a season after its ditch is dug, each tile citing the line, and comes back choked', () => {
    const { w, ctx } = withDrain();
    const d = drains(w)[0]!;
    const dugAt = ctx.emit('build.ditchDug', {
      causes: [d['line'] as number],
      data: { water: 'river', what: d['what'] as string, tiles: 1, more: '' },
    });
    Object.assign(d, { state: 'dug', fed: 1, dug: (d['tiles'] as number[]).length, dugAt });
    tendDrains(ctx);
    expect(d['drained']).toBe(0);
    w.tick += content.seasons.shape.drain.days * DAY;
    tendDrains(ctx);
    const [drained] = lines(w, 'build.marshDrained');
    expect(drained!.causes).toContain(dugAt);
    const land = d['land'] as number[];
    const ground = kind(content.seasons.shape.drain.ground);
    for (const i of land) {
      expect(w.map.tiles[i]).toBe(ground);
      expect(w.map.tileCauses[i]).toBe(drained!.id);
    }
    // No marsh tile, so no reed (thatch cuts reed only on marsh).
    expect(land.some((i) => w.map.tiles[i] === kind('marsh'))).toBe(false);
    d['fed'] = 0;
    tendDrains(ctx);
    const [back] = lines(w, 'build.marshReturned');
    expect(back!.causes).toContain(drained!.id);
    const wet = land.filter((i) => w.map.tiles[i] === kind('marsh'));
    expect(wet.length).toBe(Math.min(content.seasons.shape.drain.back, land.length));
    for (const i of wet) expect(w.map.tileCauses[i]).toBe(back!.id);
  });

  it('is not dug by the Wells faithful', () => {
    const { w } = withDrain();
    const d = drains(w)[0]!;
    const p = w.entities['person']!.find((q) => q['status'] === 'alive' && !q['child'])!;
    const t = (d['tiles'] as number[])[0]!;
    // Standing on the drain's first tile, beside the next.
    Object.assign(p, { x: t % w.map.width, y: Math.floor(t / w.map.width), z: 0 });
    const ctx = contextFor(w, sim, peopleSystem);
    expect(ditchWork(ctx, p)?.id).toBe(d.id);
    const creed = addEntity(w, 'creed', { faith: 'wells', name: 'The Wells' });
    w.entities['faithful'] = (w.entities['faithful'] ?? []).filter((r) => r['person'] !== p.id);
    addEntity(w, 'faithful', { person: p.id, creed, devotion: 5 });
    expect(ditchWork(ctx, p)?.id).not.toBe(d.id);
  });

  it('is not wanted under Work it gently, with one line naming the law', () => {
    for (const seed of SEEDS) {
      const { w, ctx } = under(seed, 'gentle');
      wantDrain(ctx);
      const left = lines(w, 'build.drainLeft');
      if (!left.length) continue;
      expect(drains(w)).toEqual([]);
      expect(left[0]!.data['days']).toBe('to work the land gently');
      return;
    }
    throw new Error('no seed with marsh nearer the green than its field');
  });
});
