// 6F Slice 3 (V-287 q3): a flood that reaches a field wants a bank along the riverside water that
// reached it, citing the flood; built, it holds the water off below its height; topped, it breaks
// with a line and is wanted higher.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { WATER, type WorldState } from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import { createSim, createWorld } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { corridorOf, weatherSystem } from '../weather/index.ts';
import { underWater } from '../weather/corridor.ts';
import { banksOf, tendBanks, wantBanks } from './banks.ts';
import { plansOf } from './plans.ts';
import { buildSystem } from './system.ts';

const sim = createSim(game);
const bank = game.seasons.river.bank;
const lines = (w: WorldState, type: string) => w.log.filter((l) => l.type === type);
const RUNNING = [WATER.indexOf('river'), WATER.indexOf('lake')];

/** Today's flood `over` cm past the banks, as the weather leaves the map and its state. */
function flooding(w: WorldState, over: number) {
  const wx = contextFor(w, sim, weatherSystem);
  const corridor = corridorOf(game, w.map);
  const held = new Map<number, number>();
  for (const b of banksOf(w).filter((r) => r['state'] === 'built'))
    for (const i of b['tiles'] as number[]) held.set(i, b['height'] as number);
  const wet = underWater(w.map, corridor, over, held);
  for (const i of wet) w.map.wet[i] = 2;
  const line = wx.emit('weather.flood', { data: { rain: 9, days: 14, thaw: '', rise: '2.6' } });
  Object.assign(wx.state, { flooding: 1, floodLine: line, peak: bank + over, river: bank + over });
  return { line, wet: new Set(wet) };
}

describe('flood banks (6F Slice 3)', () => {
  it('a flooded field wants a bank; built it holds the water off, topped it breaks', () => {
    const w = createWorld(sim, 'smoke');
    const ctx = contextFor(w, sim, buildSystem);
    const first = flooding(w, 50);
    const near = (i: number) => [i - 1, i + 1, i - w.map.width, i + w.map.width];
    const inland = [...first.wet].find((i) =>
      near(i).every((j) => !RUNNING.includes(w.map.water[j]!)),
    )!;
    addEntity(w, 'field', { tiles: [inland], state: 'built' });
    wantBanks(ctx);
    const [b] = banksOf(w);
    const [wanted] = lines(w, 'build.bankWanted');
    expect(wanted!.causes).toContain(first.line);
    expect(b!['height']).toBe(50 + game.seasons.living.bank.over);
    const tiles = b!['tiles'] as number[];
    for (const i of tiles)
      expect(near(i).some((j) => RUNNING.includes(w.map.water[j]!))).toBe(true);
    // A second flood day wants no second bank for the same water.
    wantBanks(ctx);
    expect(banksOf(w)).toHaveLength(1);
    // Built: the bank's tiles stay dry under its height, and go under past it.
    const part = game.buildings.parts.findIndex((p) => p.id === 'bank-earth') + 1;
    for (const i of tiles) w.map.built[i] = part;
    w.map.wet.fill(0);
    tendBanks(ctx);
    expect(b!['state']).toBe('built');
    expect(lines(w, 'build.bankLaid')[0]!.causes).toEqual([wanted!.id]);
    const held = flooding(w, 70);
    for (const i of tiles) expect(held.wet.has(i)).toBe(false);
    tendBanks(ctx);
    expect(b!['state']).toBe('built');
    const over = flooding(w, 100);
    expect(tiles.some((i) => over.wet.has(i))).toBe(true);
    tendBanks(ctx);
    expect(b!['state']).toBe('broken');
    expect(lines(w, 'build.bankBroke')[0]!.causes).toContain(over.line);
    expect(b!['height']).toBe(100 + game.seasons.living.bank.over);
    const set = new Set(tiles);
    const parts = plansOf(w).filter(
      (p) =>
        p['part'] === 'bank-earth' &&
        set.has((p['y'] as number) * w.map.width + (p['x'] as number)),
    );
    expect(parts.length).toBeGreaterThan(0);
    for (const p of parts) expect(p['state']).toBe('plan');
  });
});
