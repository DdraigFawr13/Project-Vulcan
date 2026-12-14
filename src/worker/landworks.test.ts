// Works on the land on screen (6F Slice 8 part 2, V-306): a ditch's dug tiles draw by state and
// join the water beside them, the silted run is its last tiles and chokes once unfed; a broken
// bank's fallen stretch shows its gap; an adit's mouth opens to its low side once driven; and each
// work's tile page says what it is, its state, who made it and the line that wanted it.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import {
  addEntity,
  createSim,
  createWorld,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import { landWorks, tileLandWorks } from './landworks.ts';

const sim = createSim(content);
const line = (e: SimEvent | Stub) => ({ id: e.id, text: `line ${e.type}` }) as never;

/** A river tile with three dry tiles in a row to its east, and those tiles. */
function besideRiver(w: WorldState): number[] {
  const { width, water, height } = w.map;
  for (let i = 0; i < width * height - 4; i += 1) {
    const run = [i + 1, i + 2, i + 3];
    if (
      water[i] &&
      (i % width) + 4 < width &&
      !water[i + 4] &&
      run.every((j) => !water[j] && !water[j - width] && !water[j + width])
    )
      return run;
  }
  throw new Error('no dry run beside water');
}

const frameOf = (w: WorldState, i: number) => landWorks(w).find((f) => f.tiles.includes(i))?.frame;

describe('works on the land on screen (6F Slice 8)', () => {
  it('draws a ditch by state, joined to water, and pages it', () => {
    const w = createWorld(sim, 'smoke');
    const tiles = besideRiver(w);
    const id = addEntity(w, 'ditch', {
      ...{ kind: 'ditch', field: 0, mill: 0, from: tiles[0]! - 1, tiles, dug: 2, silt: 0 },
      ...{ state: 'plan', fed: 0, line: 0, dugAt: 0, said: 0, what: 'the barley', water: 'river' },
      ...{ land: [], drained: 0, back: 0 },
    });
    // Half dug: the dug tiles show, the first joined west to the river and east to the next.
    expect(frameOf(w, tiles[0]!)).toBe('ditch.dug.10');
    expect(frameOf(w, tiles[1]!)).toBe('ditch.dug.8');
    expect(frameOf(w, tiles[2]!)).toBeUndefined();
    expect(tileLandWorks(w, tiles[0]!, line).landwork?.[1]).toEqual([
      'dug',
      'being dug: 2 of 3 tiles',
    ]);
    // Dug and silted at its far end, then choked once no water runs.
    const d = w.entities['ditch']!.find((r) => r.id === id)!;
    Object.assign(d, { state: 'dug', dug: 3, silt: 1, fed: 1 });
    expect(frameOf(w, tiles[1]!)).toBe('ditch.dug.10');
    expect(frameOf(w, tiles[2]!)).toBe('ditch.silted.8');
    d['fed'] = 0;
    expect(frameOf(w, tiles[2]!)).toBe('ditch.choked.8');
    const rows = tileLandWorks(w, tiles[2]!, line).landwork!;
    expect(rows[0]).toEqual(['ditch', 'to the barley, from the river']);
    expect(rows.find(([k]) => k === 'state')?.[1]).toMatch(/^choked/);
    expect(tileLandWorks(w, tiles[0]! - w.map.width * 3, line)).toEqual({});
  });

  it('shows a broken bank and an adit mouth, and pages a planned bank part', () => {
    const w = createWorld(sim, 'smoke');
    const tiles = besideRiver(w);
    const width = w.map.width;
    addEntity(w, 'bank', {
      tiles: tiles.slice(0, 2),
      height: 300,
      state: 'broken',
      line: 0,
      laid: 0,
    });
    expect(frameOf(w, tiles[1]!)).toBe('bank.broken');
    addEntity(w, 'plan', {
      ...{ part: 'bank-earth', x: tiles[1]! % width, y: Math.floor(tiles[1]! / width), z: 0 },
      ...{ have: 0, also: 0, work: 0, state: 'planned', line: 0, done: 0, waited: 0, shut: 0 },
    });
    expect(tileLandWorks(w, tiles[1]!, line).landwork?.[0]?.[1]).toMatch(/^broken by a flood/);

    const [x, y] = [tiles[2]! % width, Math.floor(tiles[2]! / width)];
    const shaft = addEntity(w, 'shaft', {
      ...{ x, y, metal: 'iron', to: 2, state: 'planned', depth: 0, sentBack: 0, line: 0 },
      why: 'iron in the hill',
    });
    addEntity(w, 'adit', { shaft });
    // A planned adit is still a plan (mine.ts); once driven its mouth shows.
    expect(frameOf(w, tiles[2]!)).toBeUndefined();
    w.entities['shaft']!.find((r) => r.id === shaft)!['state'] = 'sinking';
    expect(frameOf(w, tiles[2]!)).toMatch(/^adit\.mouth\.[nesw]$/);
    expect(tileLandWorks(w, tiles[2]!, line).landwork).toEqual([
      ['adit', 'driven in at the face, down by stairs to level 2'],
      ['wanted', 'iron in the hill'],
    ]);
  });

  it('names only frames the packed sheets have', async () => {
    const { readFileSync } = await import('node:fs');
    const sheet = (n: string) =>
      Object.keys(JSON.parse(readFileSync(`public/art/${n}.json`, 'utf8')).frames as object);
    const world = new Set(sheet('tiles-world'));
    for (const state of ['dug', 'silted', 'choked'])
      for (let m = 0; m < 16; m += 1) expect(world.has(`ditch.${state}.${m}`)).toBe(true);
    for (const f of ['bank.broken', 'adit.mouth.n', 'adit.mouth.e', 'adit.mouth.s', 'adit.mouth.w'])
      expect(world.has(f)).toBe(true);
    const buildings = new Set(sheet('buildings'));
    for (const id of ['bank-earth', 'terrace-drystone', 'river-dam']) {
      const art = content.buildings.parts.find((p) => p.id === id)!.art;
      for (let m = 0; m < 16; m += 1) expect(buildings.has(`${art}.${m}`)).toBe(true);
    }
  });
});
