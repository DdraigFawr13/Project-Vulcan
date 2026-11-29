// 6D Slice 5 part B2 done-whens (V-255): a flock left out a night may stray by dawn into the
// nearest sown field, eating some of it (eaten tiles yield nothing), its line citing the night
// left out; strays past the line bring a pound by the pasture gate, citing them, and with it a
// stray is caught and eats less. No lever and no order is used.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { grazingTiles } from '../build/index.ts';
import { planPound } from '../build/pound.ts';
import { buildSystem, greenOf } from '../build/index.ts';
import { addEntity, allLines, createSim, createWorld, step, type WorldState } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { flockSystem } from './index.ts';
import { strayAtDawn } from './strays.ts';

const sure = {
  ...game,
  town: {
    ...game.town,
    strains: { ...game.town.strains, strays: { ...game.town.strains.strays, chance: 100 } },
  },
};

/** anvil/1 with a built pasture near the start, one ewe in it, and a sown field beside it. */
function leftOut() {
  const sim = createSim(sure);
  const w = createWorld(sim, 'anvil/1');
  step(w, sim, 60);
  const map = w.map;
  const open = (x: number, y: number) =>
    x >= 0 && y >= 0 && !sure.terrain.kinds[map.tiles[y * map.width + x]!]!.water;
  const free = (x: number, y: number, ww: number, hh: number) => {
    for (let ty = y; ty < y + hh; ty += 1)
      for (let tx = x; tx < x + ww; tx += 1) if (!open(tx, ty)) return false;
    return true;
  };
  let spot: [number, number] | undefined;
  for (let r = 12; r < 40 && !spot; r += 1)
    for (let dx = -r; dx <= r && !spot; dx += 1)
      if (free(map.startX + dx, map.startY - r, 24, 16)) spot = [map.startX + dx, map.startY - r];
  const [x, y] = spot!;
  const gate = y * map.width + x + 5;
  const pasture = addEntity(w, 'pasture', {
    ...{ x, y, w: 11, h: 10, corner: 'nw', fold: 4, gate, foldGate: 0 },
    ...{ mx: x + 12, my: y, mw: 12, mh: 7, rick: (y + 8) * map.width + x + 12 },
    ...{ state: 'built', line: w.begunEvent, last: w.begunEvent, why: '', sent: 0, at: 0 },
  });
  w.tick = Math.ceil(w.tick / 60) * 60;
  flockSystem.run!(contextFor(w, sim, flockSystem));
  const flock = w.entities['flock']![0]!;
  const kd = sure.flock.kinds[0]!;
  const herd = addEntity(w, 'herd', {
    ...{ species: kd.species, x: 0, y: 0, radius: 0, start: 0, line: w.begunEvent },
    ...{ taken: 0, lost: 0, byPack: 0, bySnow: 0, low: 0, kept: pasture },
  });
  const p = w.entities['pasture']!.find((q) => q.id === pasture)!;
  const tile = grazingTiles(map.width, p)[0]!;
  addEntity(w, 'animal', {
    ...{ herd, pack: 0, kind: 'ewe', x: tile % map.width, y: Math.floor(tile / map.width) },
    ...{ z: 0, path: [], stride: 0, facing: 'e', state: '', until: 0 },
    ...{ hurt: 0, sex: 'f', born: 0, young: 0, tamedBy: 0, cull: 0, shorn: 0, dies: 0 },
  });
  // A sown field of barley a row below the pasture.
  const tiles = Array.from({ length: 10 }, (_, k) => (y + 12) * map.width + x + k);
  addEntity(w, 'field', {
    ...{ crop: 'barley', state: 'sown', tiles, done: [], sown: w.tick, line: 1, last: 1, took: 0 },
    ...{ why: '', sent: 0, leave: 0, got: 0, kept: 0, reapers: [], noSeed: 0, at: tiles[0]! },
    ...{ course: 0, prev: '', rested: 0, straw: 0, blight: [], dry: [], watered: [], cut: 0 },
    ...{ eaten: [], wline: 0, farmer: 0 },
  });
  flock['outLine'] = allLines(w).at(-1)!.id;
  return { sim, w, flock, pasture, field: w.entities['field']!.at(-1)! };
}

const strayed = (w: WorldState) => allLines(w).filter((e) => e.type === 'flock.strayed');

describe('growing pains: strays and the pound', () => {
  it('a flock left out strays into the crops; strays bring a pound, and a pound cuts the loss', () => {
    const { sim, w, flock, pasture, field } = leftOut();
    const night = flock['outLine'] as number;
    strayAtDawn(contextFor(w, sim, flockSystem), flock);
    const first = strayed(w)[0]!;
    expect(first.causes).toEqual([night]);
    expect(first.data['n']).toBe(sim.content.town.strains.strays.eats);
    expect(field['eaten']).toHaveLength(sim.content.town.strains.strays.eats);
    // One stray is under the line; a second brings the pound, citing them.
    const ctx = contextFor(w, sim, buildSystem);
    ctx.state['poundDay'] = 0;
    planPound(ctx, greenOf(w));
    expect(allLines(w).filter((e) => e.type === 'build.workWanted')).toHaveLength(0);
    strayAtDawn(contextFor(w, sim, flockSystem), flock);
    ctx.state['poundDay'] = 0;
    planPound(ctx, greenOf(w));
    const want = allLines(w).find((e) => e.type === 'build.workWanted')!;
    expect(want.data['strain']).toBe('beasts in the crops');
    expect(want.causes).toEqual(strayed(w).map((e) => e.id));
    const pound = w.entities['furniture']!.find((f) => f['kind'] === 'pound')!;
    expect(pound['owner']).toBe(pasture);
    pound['state'] = 'built';
    strayAtDawn(contextFor(w, sim, flockSystem), flock);
    expect(strayed(w)).toHaveLength(3);
    const third = strayed(w).at(-1)!;
    expect(third.data['n']).toBe(sim.content.town.strains.strays.penned);
    expect(String(third.data['penned'])).toContain('pound');
  });
});
