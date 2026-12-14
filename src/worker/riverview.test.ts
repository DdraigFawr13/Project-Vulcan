// The river on screen (6F Slice 8, V-306): no plate while the river is only high; Spate once too
// deep to wade, with the days it takes to fall and the last days' levels oldest first; Flood once
// over its banks, with the flooded tile's page and its chunk's flood byte; the flood line runs on
// the edge of the ground under it. Words from the weather's state and the engine (GAME-02).
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import {
  chunkTiles,
  CHUNK,
  corridorOf,
  createSim,
  createWorld,
  floodEdge,
  TICKS_PER_DAY,
  weatherSystem,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import { seeFlood } from '../engine/build/floodline.ts';
import { buildSystem } from '../engine/build/system.ts';
import { riverDay } from '../engine/weather/river.ts';
import { contextFor } from '../engine/sim/system.ts';
import { riverView } from './riverview.ts';
import { tileView } from './views.ts';

const sim = createSim(content);
const line = (e: SimEvent | Stub) => ({ id: e.id, text: e.type }) as never;
const dials = content.seasons.river;

/** One weather midnight of the river alone, with today's rain set. */
function day(w: WorldState, wet: 0 | 1): Record<string, number> {
  const ctx = contextFor(w, sim, weatherSystem);
  ctx.state['wet'] = wet;
  ctx.state['kind'] = content.weather.findIndex((k) => k.id === 'wet');
  riverDay(ctx, 0);
  return ctx.state;
}

describe('the river on screen (6F Slice 8)', () => {
  it('shows a plate only in spate or flood, with the days kept oldest first', () => {
    const w = Object.assign(createWorld(sim, 'smoke'), { tick: 5 * TICKS_PER_DAY });
    const calm = riverView(w, line);
    expect(calm.plate).toBeUndefined();
    expect(calm.days).toHaveLength(dials.shown);
    expect(calm.after[0]).toEqual(['highest flood', 'none yet in this valley']);
    let s = day(w, 1);
    const first = s['river']!;
    // High but wadeable: no plate, and the sheet says so.
    expect(first).toBeLessThan(dials.spate);
    expect(riverView(w, line).plate).toBeUndefined();
    while (!s['spate']) s = day(w, 1);
    const spate = riverView(w, line);
    expect(spate.plate?.word).toBe('Spate');
    expect(spate.rows.map(([k]) => k)).toEqual(['now', 'crossing', 'rain', 'falls']);
    expect(spate.days.at(-1)).toEqual({ cm: s['river'], deep: true });
    // Every day once, the oldest kept: no day repeated at the end.
    expect(spate.days.at(-2)!.cm).toBeLessThan(s['river']!);
    const rained = spate.days.filter((d) => d.cm > 0);
    expect(rained[0]!.cm).toBe(first);
    expect(rained.map((d) => d.cm)).toEqual([...rained.map((d) => d.cm)].sort((a, b) => a - b));
    while (!(s['flooding'] && s['wetTiles'])) s = day(w, 1);
    expect(riverView(w, line).plate?.word).toBe('Flood');
    // A tile under water says so on its page and in its chunk.
    const wet = corridorOf(content, w.map).tiles.find((i) => w.map.wet[i]! > 0)!;
    const [x, y] = [wet % w.map.width, Math.floor(wet / w.map.width)];
    w.map.known[wet] = 1; // seen ground (V-213)
    const page = tileView(w, x, y, 0, line)!;
    expect(page.flood?.[0]?.[0]).toBe('flooded');
    const c = chunkTiles(w.map, Math.floor(x / CHUNK), Math.floor(y / CHUNK));
    expect(c.flood[(y - c.y) * c.w + (x - c.x)]! & 1).toBe(1);
  });

  it('runs the flood line on the edge of the ground under it, facing ground above it', () => {
    const w = createWorld(sim, 'smoke');
    const over = corridorOf(content, w.map).over;
    const edge = floodEdge(w, content, 60);
    expect(edge.length).toBeGreaterThan(0);
    for (const { i, sides } of edge) {
      expect(over[i]).toBeGreaterThanOrEqual(0);
      expect(over[i]).toBeLessThan(60);
      expect(sides).toBeGreaterThan(0);
      if ((sides & 1) === 1)
        expect(over[i - w.map.width]! < 0 || over[i - w.map.width]! >= 60).toBe(true);
    }
  });

  it('sends the flood line again as more of its ground becomes known (V-318)', () => {
    const w = createWorld(sim, 'smoke');
    const wx = contextFor(w, sim, weatherSystem);
    const top = wx.emit('weather.floodTop', { data: { rise: '2.0', tiles: 1 } });
    Object.assign(wx.state, { top, peak: dials.bank + 60 });
    seeFlood(contextFor(w, sim, buildSystem));
    const edge = floodEdge(w, content, 60).map((e) => e.i);
    w.map.known.fill(0);
    expect(riverView(w, line).floodLine?.tiles).toEqual([]);
    expect(riverView(w, line).floodLine).toBeUndefined();
    w.map.known[edge[0]!] = 1;
    expect(riverView(w, line).floodLine?.tiles).toEqual([edge[0]]);
    expect(riverView(w, line).floodLine).toBeUndefined();
  });
});
