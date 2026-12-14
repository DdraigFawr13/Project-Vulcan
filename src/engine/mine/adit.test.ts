// 6F Slice 6 part 2 (V-295 q1): a found seam in a deep rock face gets an adit, not a shaft: its
// plan says why, and it is driven in at the face and down by stairs with no ladder of logs.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import {
  allLines,
  createSim,
  createWorld,
  step,
  submitCommand,
  withoutAccidents,
  type WorldState,
} from '../index.ts';
import type { Place } from '../core/index.ts';
import { addEntity, removeEntity } from '../entity/index.ts';
import { itemsOf } from '../goods/index.ts';
import { deepFace, layerOf, seamAt } from '../map/index.ts';
import { besideReachable, reachFrom } from '../paths/index.ts';
import { greenOf } from '../build/index.ts';
import { isAdit, shaftsOf } from './index.ts';

const content = withoutAccidents(game);
const DAY = 1440;
const lines = (world: WorldState, type: string) => allLines(world).filter((e) => e.type === type);
const send = (world: WorldState, kind: string, data: Record<string, string | number>) =>
  submitCommand(world, { tick: world.tick + 1, kind, data });

/** The nearest deep face the band can get beside from the green, and whether a seam shows in it. */
function nearestDeep(world: WorldState, seam: boolean): number {
  const map = world.map;
  const g = greenOf(world);
  const reach = reachFrom(content, map, g);
  let best = -1;
  let far = Infinity;
  for (let i = 0; i < map.tiles.length; i += 1) {
    if (seam && !seamAt(map, i)) continue;
    const d = Math.max(Math.abs((i % map.width) - g.x), Math.abs(Math.floor(i / map.width) - g.y));
    if (d >= far || !deepFace(content, map, i, content.work.mine.deep)) continue;
    if (besideReachable(world, content, reach, i, 0)) [best, far] = [i, d];
  }
  return best;
}

describe('adits', () => {
  it('plans an adit at a seam in a deep face, saying why', () => {
    const sim = createSim(content);
    const world = createWorld(sim, 'anvil');
    world.map.known.fill(1);
    const i = nearestDeep(world, true);
    const f = seamAt(world.map, i);
    const metal = content.features[f - 1]!.id;
    const [x, y] = [i % world.map.width, Math.floor(i / world.map.width)];
    const place: Place = {
      kind: 'seam',
      x,
      y,
      by: 0,
      line: world.begunEvent,
      tick: 0,
      what: metal,
    };
    world.map.places.push(place);
    send(world, 'setStock', { good: `${metal}-ingot`, level: 'some' });
    step(world, sim, 60);
    const planned = lines(world, 'mine.aditPlanned');
    expect(planned.length).toBe(1);
    expect(String(planned[0]!.data['why'])).toContain('an adit is driven in at the face');
    const row = shaftsOf(world).find((s) => s['metal'] === metal)!;
    expect([row['x'], row['y']]).toEqual([x, y]);
    expect(isAdit(world, row.id)).toBe(true);
    expect(lines(world, 'mine.shaftPlanned').length).toBe(0);
  });

  it('is driven down by stairs with no logs for a ladder', () => {
    const sim = createSim(content);
    // Anvil 1 has a deep face 8 tiles from its green (the mock-up's table).
    const world = createWorld(sim, 'anvil/1');
    world.map.known.fill(1);
    const i = nearestDeep(world, false);
    const [x, y] = [i % world.map.width, Math.floor(i / world.map.width)];
    const shaft = addEntity(world, 'shaft', {
      ...{ x, y, metal: 'iron', to: 2, state: 'planned', depth: 0 },
      ...{ sentBack: 0, line: world.begunEvent, why: '' },
    });
    addEntity(world, 'adit', { shaft });
    send(world, 'setStock', { good: 'iron-ingot', level: 'some' });
    for (
      let d = 0;
      d < 6 && shaftsOf(world).find((s) => s.id === shaft)!['state'] !== 'done';
      d += 1
    ) {
      for (const l of itemsOf(world).filter((r) => r['kind'] === 'logs'))
        removeEntity(world, 'item', l.id);
      step(world, sim, DAY);
    }
    // No ladder asked for this iron adit; a tin shaft the colony plans itself may want one.
    const asked = lines(world, 'mine.noLadder').filter((e) => e.data['metal'] === 'iron');
    expect(asked).toHaveLength(0);
    expect(lines(world, 'mine.drove').map((e) => e.data['level'])).toEqual([1, 2]);
    expect(String(lines(world, 'mine.drove')[0]!.data['gave'])).toContain('stone from the mouth');
    const kinds = content.terrain.kinds;
    expect(kinds[world.map.tiles[i]!]!.id).toBe('stairs-down');
    expect(kinds[layerOf(world.map, 2)!.tiles[i]!]!.id).toBe('stairs-up');
  });
});
