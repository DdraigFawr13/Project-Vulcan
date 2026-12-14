// The river's level (6F Slice 1, V-275): each midnight, after the snow, the level (cm over the
// river's usual height) keeps a share of yesterday's, rises with the day's rain scaled by the
// valley's rainfall, and with snow melting off the valley. In spate nobody wades it (paths read
// `map.wet` on the river's tiles); over its banks the corridor's low tiles go under by height,
// joined by water (corridor.ts), drain a day for each `drain` cm they stood under, and leave silt.
// What the water does to fields, goods and homes is theirs to read from `map.wet` (build, goods).
import { TICKS_PER_DAY } from '../core/index.ts';
import { CHUNK, chunksAcross, raiseChunk } from '../map/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { corridorOf, underWater, type Corridor } from './corridor.ts';
import { bitsSet, keepLevel } from './riverlog.ts';
import { greatFlood } from './creep.ts';

/** Metres with one decimal, from cm. */
const metres = (cm: number): string => `${Math.floor(cm / 100)}.${Math.floor((cm % 100) / 10)}`;

/** Raises the version of every chunk holding one of `tiles`, once each. */
function raiseAll(ctx: SystemContext, tiles: Iterable<number>): void {
  const map = ctx.world.map;
  const across = chunksAcross(map);
  const done = new Set<number>();
  for (const i of tiles) {
    const x = i % map.width;
    const y = (i - x) / map.width;
    const c = Math.floor(y / CHUNK) * across + Math.floor(x / CHUNK);
    if (done.has(c)) continue;
    done.add(c);
    raiseChunk(map, x, y);
  }
}

/** The day's rise in cm: rain on a wet day, scaled halfway to the valley's rainfall, plus snow
 * melt by the tenths of the valley that lost their snow today. */
function riseToday(ctx: SystemContext, melted: number): { rain: number; melt: number } {
  const { content, world, state } = ctx;
  const dials = content.seasons.river;
  const spell = content.weather[state['kind']!]?.id === 'wet' ? dials.rain : dials.shower;
  const scale = content.seasons.rainfall;
  const rain = state['wet'] ? Math.round((spell * (scale + world.map.rainfall)) / (2 * scale)) : 0;
  const melt = Math.floor((melted * 10 * dials.melt) / (world.map.width * world.map.height));
  return { rain, melt };
}

/** What the rain behind a rise says: wet days in the window, the window, any thaw, the rise. */
function behind(ctx: SystemContext): Record<string, string | number> {
  const { state, content } = ctx;
  const days = content.seasons.river.days;
  return {
    rain: bitsSet(state['rainDays']!, days),
    days,
    thaw: bitsSet(state['meltDays']!, days) ? ' and a thaw' : '',
    rise: metres(state['river']!),
  };
}

/** The river goes into spate, or falls out of it: its tiles' `map.wet` and a line. */
function spate(ctx: SystemContext, corridor: Corridor): void {
  const { state, content, world } = ctx;
  const dials = content.seasons.river;
  const level = state['river']!;
  const was = state['spate'] === 1;
  const now = was ? level >= dials.spate - dials.ease : level >= dials.spate;
  if (now === was) return;
  state['spate'] = now ? 1 : 0;
  for (const i of corridor.river) world.map.wet[i] = now ? 1 : 0;
  raiseAll(ctx, corridor.river);
  if (now)
    state['spateLine'] = ctx.emit('weather.spate', {
      causes: [state['spell']!],
      data: behind(ctx),
    });
  else ctx.emit('weather.spateOver', { causes: [state['spateLine'] || state['spell']!] });
}

/** One day of the river's level, spate and flood; `melted` is how many tiles lost their snow. */
export function riverDay(ctx: SystemContext, melted: number): void {
  const { state, content, world } = ctx;
  const dials = content.seasons.river;
  const { rain, melt } = riseToday(ctx, melted);
  const mask = (1 << dials.days) - 1;
  state['rainDays'] = ((state['rainDays']! << 1) | (state['wet'] ? 1 : 0)) & mask;
  state['meltDays'] = ((state['meltDays']! << 1) | (melt > 0 ? 1 : 0)) & mask;
  state['river'] = Math.floor((state['river']! * dials.keep) / 10) + rain + melt;
  keepLevel(content, state, state['river']);
  const corridor = corridorOf(content, world.map);
  spate(ctx, corridor);
  if (state['river']! > dials.bank || state['wetTiles']! > 0) flood(ctx, corridor);
  fadeSilt(ctx);
}

/** Test mode only (V-041, `TEST_TOOLS`): the river rises `cm` now, as if a day's rain fell at
 * once, going into spate or over its banks by the same rules as a midnight. */
export function surge(ctx: SystemContext, cm: number): void {
  const { state, content, world } = ctx;
  state['river'] = Math.max(0, state['river']! + Math.floor(cm));
  const corridor = corridorOf(content, world.map);
  spate(ctx, corridor);
  if (state['river']! > content.seasons.river.bank) flood(ctx, corridor);
}

/** Tiles of standing flood banks (build's `bank` rows, read as data) and the cm each holds to. */
function heldBy(world: SystemContext['world']): Map<number, number> {
  const held = new Map<number, number>();
  for (const b of world.entities['bank'] ?? [])
    if (b['state'] === 'built')
      for (const i of b['tiles'] as number[]) held.set(i, b['height'] as number);
  return held;
}

/** The corridor under water today: newly wet tiles cite the flood's line, tiles the water left
 * count down and leave silt; the flood's lines as it comes, tops and goes. */
function flood(ctx: SystemContext, corridor: Corridor): void {
  const { state, content, world } = ctx;
  const map = world.map;
  const dials = content.seasons.river;
  const above = state['river']! - dials.bank;
  const banks = heldBy(world);
  const under = above > 0 ? underWater(map, corridor, above, banks) : [];
  const today = new Set(under);
  if (under.length && !state['flooding']) startFlood(ctx);
  const changed: number[] = [];
  for (const i of under) {
    const days = Math.min(255, Math.ceil((above - corridor.over[i]!) / dials.drain));
    if (!map.wet[i]) {
      changed.push(i);
      map.tileCauses[i] = state['floodLine']!;
    }
    map.wet[i] = Math.max(map.wet[i]!, days);
  }
  let wet = under.length;
  for (const i of corridor.tiles) {
    if (today.has(i) || !map.wet[i]) continue;
    map.wet[i] -= 1;
    if (map.wet[i]) wet += 1;
    else {
      changed.push(i);
      map.silt[i] = dials.silt.years;
      state['silted']! += 1;
    }
  }
  raiseAll(ctx, changed);
  state['wetTiles'] = wet;
  floodLines(ctx, under.length, wet, () => greatAt(ctx, corridor, banks));
}

/** At a flood's top: a great flood (`great.over` cm past the banks, higher than any the valley
 * has seen) moves the river (creep.ts), citing the top line. */
function greatAt(ctx: SystemContext, corridor: Corridor, banks: Map<number, number>): void {
  const { state, content } = ctx;
  const { bank, great } = content.seasons.river;
  const above = state['peak']! - bank;
  if (above < great.over || state['peak']! <= state['line']!) return;
  greatFlood(ctx, corridor, above, state['top']!, banks);
}

/** The flood begins: its line, citing the spell and the spate. */
function startFlood(ctx: SystemContext): void {
  const { state } = ctx;
  Object.assign(state, { flooding: 1, peak: 0, peakTiles: 0, topped: 0, silted: 0 });
  state['floodLine'] = ctx.emit('weather.flood', {
    causes: [state['spell']!, state['spate'] ? state['spateLine']! : 0].filter((l) => l > 0),
    data: behind(ctx),
  });
}

/** The flood's top (the first day it falls) and its end (the last tile drained). */
function floodLines(ctx: SystemContext, under: number, wet: number, great: () => void): void {
  const { state } = ctx;
  if (!state['flooding']) return;
  const level = state['river']!;
  // A new crest gets its own top line.
  if (level > state['peak']!) {
    Object.assign(state, { peak: level, peakTiles: under, topped: 0 });
  } else if (!state['topped']) {
    state['topped'] = 1;
    const line = ctx.emit('weather.floodTop', {
      causes: [state['floodLine']!],
      data: { rise: metres(state['peak']!), tiles: state['peakTiles']! },
    });
    // The last top (who saw it, Slice 3); the highest line reached, and the line that says so.
    state['top'] = line;
    great();
    if (state['peak']! > state['line']!)
      Object.assign(state, { line: state['peak'], lineAt: line });
  }
  if (wet > 0) return;
  state['flooding'] = 0;
  ctx.emit('weather.floodFell', {
    causes: [state['floodLine']!],
    data: { tiles: state['silted']! },
  });
}

/** On the year's first day a flood's silt fades by a year (so a flood after the sowing counts
 * that year as one of its `silt.years`). */
function fadeSilt(ctx: SystemContext): void {
  const { world, content } = ctx;
  const daysPerYear = content.calendar.daysPerMonth * content.calendar.monthsPerYear;
  if (Math.floor(world.tick / TICKS_PER_DAY) % daysPerYear !== 0 || !ctx.state['line']) return;
  const silt = world.map.silt;
  const gone: number[] = [];
  for (let i = 0; i < silt.length; i += 1)
    if (silt[i]) {
      silt[i]! -= 1;
      if (!silt[i]) gone.push(i);
    }
  // The map draws silt darker (6F Slice 8): resend the chunks it left.
  raiseAll(ctx, gone);
}
