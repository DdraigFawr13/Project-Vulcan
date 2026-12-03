// 6F Slice 3 done-whens (V-287): a flood is remembered by everyone 6 or older; a home sited by
// flood memory cites the remembered flood, and once nobody grown remembers it, siting forgets it
// with no special case; a wooden bridge carried off names the flood.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { WATER, yearNow, type EngineContent, type WorldState } from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import { createSim, createWorld } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { corridorOf, weatherSystem } from '../weather/index.ts';
import { keptAbove, rememberedFlood, seeFlood } from './floodline.ts';
import { siteFor } from './site.ts';
import { buildSystem } from './system.ts';

const RIVER = WATER.indexOf('river');
const sim = createSim(game);
const bank = game.seasons.river.bank;
const people = (w: WorldState) =>
  (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
const lines = (w: WorldState, type: string) => w.log.filter((l) => l.type === type);

/** A flood topping `over` cm past the banks, as the weather leaves it; then build's hour. */
function flood(w: WorldState, over: number, s = sim) {
  const wx = contextFor(w, s, weatherSystem);
  const top = wx.emit('weather.floodTop', { data: { rise: '2.0', tiles: 1 } });
  Object.assign(wx.state, { top, peak: bank + over });
  const ctx = contextFor(w, s, buildSystem);
  seeFlood(ctx);
  return top;
}

describe('living with the river (6F Slice 3)', () => {
  it('everyone 6 or older remembers a flood; a higher one replaces it, a lower one does not', () => {
    const w = createWorld(sim, 'smoke');
    const [a, b] = people(w);
    b!['born'] = yearNow(w, game) - 3;
    const first = flood(w, 40);
    const held = (id: number) =>
      (w.entities['memory'] ?? []).find((m) => m['person'] === id && m['memory'] === 'flood');
    expect(held(a!.id)?.['line']).toBe(first);
    expect(held(b!.id)).toBeUndefined();
    flood(w, 20);
    expect(held(a!.id)?.['line']).toBe(first);
    const high = flood(w, 70);
    expect(held(a!.id)?.['line']).toBe(high);
    expect(rememberedFlood(w, game)?.over).toBe(70);
  });

  it('a home keeps above the remembered flood, citing it, and forgets it once nobody remembers', () => {
    const w = createWorld(sim, 'smoke');
    const corridor = corridorOf(game, w.map);
    const size = { w: 5, h: 4 };
    // A flood everyone saw; its height is set for each green tried by the river until one has
    // free ground above it within reach, though its best site but for the line is under it.
    const line = flood(w, 1);
    const mark = (w.entities['floodMark'] ?? [])[0]!;
    const lowest = (r: { x: number; y: number; w: number; h: number }) => {
      let low = Infinity;
      for (let y = r.y; y < r.y + r.h; y += 1)
        for (let x = r.x; x < r.x + r.w; x += 1) {
          const o = corridor.over[y * w.map.width + x]!;
          if (o >= 0) low = Math.min(low, o);
        }
      return low;
    };
    let found;
    for (const i of corridor.tiles.filter((t) => corridor.over[t]! <= 60).slice(0, 200)) {
      const green = { x: i % w.map.width, y: Math.floor(i / w.map.width), z: 0 };
      mark['over'] = 0;
      const plain = siteFor(w, game, green, size);
      if (!plain || lowest(plain) === Infinity) continue;
      mark['over'] = lowest(plain) + 1;
      const kept = siteFor(w, game, green, size);
      if (kept && !kept.flood?.below) {
        found = { green, plain, kept };
        break;
      }
    }
    const { green, plain, kept } = found!;
    expect(kept.flood).toMatchObject({ line, below: false });
    expect(keptAbove(w, game).below(kept)).toBe(false);
    expect([kept.x, kept.y]).not.toEqual([plain.x, plain.y]);
    // Only a child who saw it is left (counted once grown): nobody grown remembers, so it is forgotten.
    const [child, ...rest] = people(w);
    for (const p of rest) p['status'] = 'dead';
    child!['born'] = yearNow(w, game) - 7;
    expect(rememberedFlood(w, game)).toBeUndefined();
    const again = siteFor(w, game, green, size)!;
    expect(again.flood).toBeUndefined();
    expect([again.x, again.y]).toEqual([plain.x, plain.y]);
  });

  it('a flood half a metre over the banks carries off a wooden bridge, naming the flood', () => {
    const sure: EngineContent = {
      ...game,
      seasons: {
        ...game.seasons,
        living: { ...game.seasons.living, lose: [{ part: 'bridge-wood', over: 50, chance: 1 }] },
      },
    };
    const s = createSim(sure);
    const w = createWorld(s, 'smoke');
    const i = corridorOf(game, w.map).river.find((j) => !w.map.built[j])!;
    const part = game.buildings.parts.findIndex((p) => p.id === 'bridge-wood') + 1;
    const [x, y] = [i % w.map.width, Math.floor(i / w.map.width)];
    w.map.built[i] = part;
    addEntity(w, 'plan', {
      ...{ part: 'bridge-wood', x, y, z: 0, have: 3, also: 0, work: -1, state: 'built' },
      ...{ line: 0, done: 90, waited: 0, shut: 0, held: 0, house: 0 },
    });
    const laid = addEntity(w, 'ford', {
      tiles: [i],
      kind: 'bridge-wood',
      walks: 9,
      state: 'built',
    });
    expect(w.map.water[i]).toBe(RIVER);
    flood(w, 40, s);
    expect(w.map.built[i]).toBe(part);
    const top = flood(w, 55, s);
    expect(w.map.built[i]).toBe(0);
    expect((w.entities['ford'] ?? []).some((f) => f.id === laid)).toBe(false);
    const [lost] = lines(w, 'build.bridgeLost');
    expect(lost!.causes).toContain(top);
    expect(lost!.data['over']).toBe('0.5');
  });
});
