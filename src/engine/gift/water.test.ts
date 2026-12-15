// P7 Slice 7 done-when (V-354): a well a Gifted sited never runs dry. Also: find water is cast once
// for a planned well, citing its plan, and a well run dry gives water again once it is found.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { allLines, createSim, createWorld, grown } from '../index.ts';
import { foundOf, WELL, waterSpots } from '../build/index.ts';
import { wellsDry } from '../build/welldry.ts';
import { buildSystem } from '../build/system.ts';
import { addEntity } from '../entity/index.ts';
import { contextFor } from '../sim/system.ts';
import { castHour } from './cast.ts';
import { overcast } from './overcast.ts';
import { giftSystem } from './system.ts';
import { giftOf } from './tables.ts';

const sim = createSim(content);
const DAY = 1440;
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);

/** Anvil with its first grown-up a taught water Gifted who knows find water, awake at noon. */
function valley() {
  const w = createWorld(sim, 'anvil');
  const ctx = contextFor(w, sim, giftSystem);
  giftSystem.run!(ctx);
  const p = (w.entities['person'] ?? []).find((q) => grown(w, content, q))!;
  const g = giftOf(w, p.id)!;
  Object.assign(g, { tier: 'gifted', school: 'water', power: 4 });
  Object.assign(g, { taught: w.begunEvent, spells: 'read_rain|find_water' });
  Object.assign(p, { doing: 'idle', z: 0 });
  w.tick = Math.floor(w.tick / DAY + 1) * DAY + 12 * 60;
  return { w, ctx, p };
}

/** Two dry tiles away from water: the highest and the lowest. */
function highLow(w: World) {
  const land = [...w.map.tiles.keys()].filter((i) => !w.map.water[i]);
  const top = land.reduce((a, i) => (w.map.elevation[i]! > w.map.elevation[a]! ? i : a));
  const low = land.reduce((a, i) => (w.map.elevation[i]! < w.map.elevation[a]! ? i : a));
  const at = (i: number) => ({ x: i % w.map.width, y: Math.floor(i / w.map.width), z: 0 });
  return { top: at(top), low: at(low) };
}

describe('find water', () => {
  it('a water Gifted finds water for a planned well once, citing its plan', () => {
    const { w, ctx, p } = valley();
    const { low } = highLow(w);
    const line = w.begunEvent;
    const well = addEntity(w, 'furniture', { kind: WELL, state: 'plan', ...low, line });
    castHour(ctx, overcast);
    expect(foundOf(w, well)?.['by']).toBe(p.id);
    const cast = lines(w, 'gift.cast').filter((e) => e.actors.includes(p.id));
    expect(cast).toHaveLength(1);
    expect(cast[0]!.causes).toContain(line);
    expect(cast[0]!.data['what']).toContain('will not fail');
    w.tick += 60;
    castHour(ctx, overcast);
    expect(lines(w, 'gift.cast')).toHaveLength(1);
  });

  it('a found well never runs dry in a drought; the other runs dry, and gives water once found', () => {
    const { w, ctx } = valley();
    const { top, low } = highLow(w);
    const d = content.seasons.storms.drought;
    const high = addEntity(w, 'furniture', { kind: WELL, state: 'built', ...top });
    const deep = addEntity(w, 'furniture', { kind: WELL, state: 'built', ...low });
    addEntity(w, 'foundWell', { well: high, by: 0, line: w.begunEvent });
    // A drought `well` days past its start, at midnight: the highest wet well is due to dry.
    Object.assign(w.systems['weather']!, { drought: w.begunEvent, droughtDays: d.days + d.well });
    w.tick = Math.floor(w.tick / DAY + 1) * DAY;
    wellsDry(contextFor(w, sim, buildSystem));
    const dry = lines(w, 'build.wellDry');
    expect(dry).toHaveLength(1);
    expect(dry[0]!.data).toMatchObject({ x: low.x, y: low.y, left: '; one still gives water' });
    const spots = () => waterSpots(w, content).filter((s) => !w.map.water[s.y * w.map.width + s.x]);
    expect(spots()).toEqual([top]);
    // Found, the dry one gives water again (the cast in the day's hours).
    w.tick += 12 * 60;
    castHour(ctx, overcast);
    expect(foundOf(w, deep)).toBeDefined();
    expect(spots()).toHaveLength(2);
  });
});
