// 6F Slice 6 part 2 (V-295 q2): with stone wanted and a deep rock face nearer than any boulder,
// the quarriers cut into the face (its rock's stone, the tile left as a floor), one face at a time.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import {
  allLines,
  createSim,
  createWorld,
  step,
  submitCommand,
  withoutAccidents,
} from '../index.ts';
import { isFace } from '../map/index.ts';

const content = withoutAccidents(game);

describe('stone from a face', () => {
  it('is cut when a deep face is nearer than any boulder', () => {
    const sim = createSim(content);
    // Anvil 1 has a deep face 8 tiles from its green (the mock-up's table).
    const world = createWorld(sim, 'anvil/1');
    world.map.known.fill(1);
    const boulder = content.features.findIndex((f) => f.kind === 'boulder') + 1;
    // No boulder anywhere: the face is the nearest stone.
    world.map.features.forEach((f, i) => {
      if (f === boulder) world.map.features[i] = 0;
    });
    // Every deep face shows a seam: none is cut, they are left for the miners.
    const seamed = Uint8Array.from(world.map.faces, (v) => (v === 1 ? 2 : v));
    const kept = world.map.faces;
    world.map.faces = seamed;
    submitCommand(world, { tick: 1, kind: 'setStock', data: { good: 'stone', level: 'plenty' } });
    const cut = () =>
      allLines(world).filter((e) => e.type === 'work.felled' && e.data['verb'] === 'cut into');
    step(world, sim, 2 * 1440);
    expect(cut()).toHaveLength(0);
    world.map.faces = kept;
    for (let h = 0; h < 4 * 24 && cut().length < 2; h += 1) step(world, sim, 60);
    expect(cut().length).toBeGreaterThanOrEqual(2);
    const line = cut()[0]!;
    expect(line.data['what']).toBe('a rock face');
    // The cut tile is a floor now, citing the line.
    const at = world.map.tileCauses.indexOf(line.id);
    expect(content.terrain.kinds[world.map.tiles[at]!]!.id).toBe(content.work.mine.floors.stone);
    // And no longer a face: no seam can be found or planted on it.
    expect(isFace(world.map, at)).toBe(false);
  });
});
