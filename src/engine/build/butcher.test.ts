// 6D Slice 2, the butcher's yard (V-041, V-072, V-247): once the midden stands the colony sets a
// yard beside it with a line; a kill made then lies whole, one load, and a hauler drags it there
// slower than they walk and dresses it, the meat, leftovers and offal laid at the yard citing the
// kill. Nobody is sent: the haulers choose the load (V-041).
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { streamFor } from '../core/index.ts';
import { emit, templatesOf } from '../log/index.ts';
import { freeTile, itemsOf, layItem } from '../goods/index.ts';
import { reachFrom, walkAt, type Spot } from '../paths/index.ts';
import {
  createSim,
  createWorld,
  step,
  withoutAccidents,
  type SystemContext,
  type WorldState,
} from '../index.ts';
import { animalsOf, herdsOf, killAnimal } from '../wild/index.ts';
import { butcherYard, greenOf, middensOf } from './index.ts';

const content = withoutAccidents(game);
const sim = createSim(content);
const lines = (w: WorldState, type: string) => w.log.filter((e) => e.type === type);
const cheb = (a: Spot, b: Spot) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const contextOf = (w: WorldState): SystemContext => ({
  world: w,
  content,
  state: w.systems['people']!,
  rng: () => streamFor(w, 'people'),
  emit: (type, fields) => emit(w, templatesOf(content.events), type, fields),
  hooks: {},
});

/** Open, flat ground the green can reach, `d` tiles (the larger axis) from it. */
function groundAt(w: WorldState, d: number): Spot {
  const map = w.map;
  const green = greenOf(w);
  const reach = reachFrom(content, map, green);
  for (let y = green.y - d; y <= green.y + d; y += 1)
    for (let x = green.x - d; x <= green.x + d; x += 1) {
      const i = y * map.width + x;
      if (cheb({ x, y, z: 0 }, green) !== d || walkAt(content, map, 0, i) !== 1) continue;
      if (freeTile(w, content, x, y) && !map.features[i] && reach({ x, y, z: 0 }))
        return { x, y, z: 0 };
    }
  throw new Error('no ground');
}

describe("the butcher's yard", () => {
  it('is set beside the midden, and a kill is dragged there whole and dressed', () => {
    const w = createWorld(sim, 'anvil/1');
    const near = groundAt(w, 3);
    layItem(w, { kind: 'offal', count: 1, x: near.x, y: near.y, z: 0, made: w.begunEvent });
    step(w, sim, 2 * 60);
    const midden = middensOf(w)[0]!;
    const yard = butcherYard(w)!;
    expect(yard, 'a yard within the hour after the midden').toBeDefined();
    const sited = lines(w, 'build.butcherSited')[0]!;
    expect(sited.causes).toEqual([midden.line]);
    expect(yard.line).toBe(sited.id);
    expect(cheb(yard, midden)).toBeLessThanOrEqual(content.town.butcher.near);

    // A deer killed 30 tiles out lies whole: one carcass, no game where it fell.
    const at = groundAt(w, 30);
    const herd = herdsOf(w).find((h) => h['species'] === 'deer')!;
    const deer = animalsOf(w).find((a) => a['herd'] === herd.id)!;
    Object.assign(deer, { x: at.x, y: at.y, path: [] });
    const kill = killAnimal(contextOf(w), deer, 0, 0, 'wild.killed', 'game', true);
    const laid = itemsOf(w).filter((i) => i['made'] === kill);
    expect(laid.map((i) => [i['kind'], i['count']])).toEqual([[content.town.butcher.item, 1]]);

    // A hauler takes it up and drags it: slower than a walk.
    let dragged = false;
    for (let m = 0; m < 3 * 1440 && !lines(w, 'wild.dressed').length; m += 1) {
      step(w, sim, 1);
      const p = (w.entities['person'] ?? []).find(
        (q) => q['task'] === 'drag' && q['job'] === 'haul',
      );
      if (p && (p['path'] as number[]).length > 25 && !dragged) {
        dragged = true;
        const from = { x: p['x'] as number, y: p['y'] as number, z: 0 };
        step(w, sim, 40);
        // Dragging, 40 minutes go `town.butcher.drag` per cent of a walk's straight tiles.
        const { speed, straight } = content.terrain.walking;
        const most = (40 * speed * content.town.butcher.drag) / 100 / straight;
        expect(cheb(from, { x: p['x'] as number, y: p['y'] as number, z: 0 })).toBeLessThanOrEqual(
          most,
        );
      }
    }
    expect(dragged, 'someone dragged the kill').toBe(true);
    const dressed = lines(w, 'wild.dressed')[0]!;
    expect(dressed, 'dressed within three days').toBeDefined();
    expect(dressed.causes).toEqual([kill]);
    // Dressed at the yard: what it left lies there, citing the dressing; the carcass is gone.
    const left = itemsOf(w).filter((i) => i['made'] === dressed.id);
    expect(left.map((i) => i['kind'])).toEqual(expect.arrayContaining(['game', 'hide', 'offal']));
    for (const i of left.filter((i) => !i['holder']))
      expect(cheb(yard, { x: i['x'] as number, y: i['y'] as number, z: 0 })).toBeLessThanOrEqual(4);
    expect(itemsOf(w).some((i) => i['kind'] === content.town.butcher.item)).toBe(false);
    expect(w.entities['carcass'] ?? []).toHaveLength(0);
  });
});
