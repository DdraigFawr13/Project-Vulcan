// Hard weather (6F Slice 2, V-283): each midnight, after the day, the snow and the river are
// drawn, droughts, the pass snowed shut and rockfalls grow out of that day and the one before, by
// `seasons.storms`, from the `storms` stream (the spells stay on `weather`'s); gales and thunder
// are decided then and break at the storm hour (sky.ts). Each line cites the spell in force. The
// weather fells trees and drops rock itself; built things answer its lines (build `storms.ts`),
// as do the fields (build `blight.ts`), the people beside a falling tree or rock (people
// `storms.ts`) and the roads in (`passShut`).
import {
  clockAt,
  streamFor,
  TICKS_PER_DAY,
  WATER,
  type EngineContent,
  type MapState,
  type RngStream,
  type WorldState,
} from '../core/index.ts';
import { raiseChunk } from '../map/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { weatherWords } from './words.ts';
import { showerCalled } from './called.ts';

export const STORM_STATE = {
  ...{ dryRun: 0, wetRun: 0, lastTemp: 0, drought: 0, droughtDays: 0, galeSpell: 0, gale: 0 },
  // The line that shrank the streams to pools in a long drought; a called rain's today (P7).
  low: 0,
  called: 0,
  ...{ hail: 0, bolt: 0, roof: 0, rock: 0, snowLand: 0, snowRun: 0, shut: 0, shutDay: 0 },
  // Due today, breaking at the storm hour (sky.ts): 1, or for lightning 2 on a roof; `hot` yesterday;
  // `dark` 1 on a storm sky (a gale's or thunder's day, whether or not one comes).
  ...{ galeDue: 0, hailDue: 0, boltDue: 0, hot: 0, dark: 0 },
};
/** The keys of `STORM_STATE` that hold ledger lines. */
export const STORM_REFS = [
  ...['drought', 'galeSpell', 'gale', 'hail', 'bolt', 'rock', 'shut'],
  ...['low', 'called'],
];

/** The month named, or -1 (a test calendar may name others: then never in season). */
const monthOf = (content: EngineContent, name: string): number =>
  content.calendar.monthNames.indexOf(name);
const within = (content: EngineContent, month: number, from: string, to: string): boolean =>
  monthOf(content, from) >= 0 && month >= monthOf(content, from) && month <= monthOf(content, to);

/** Whether the pass into the valley is snowed shut: no reeve, cart or stranger comes. */
export const passShut = (world: WorldState): boolean => !!world.systems['weather']?.['shut'];

/** In a long drought: the line that shrank the streams to pools, else 0. */
export const streamsLow = (world: WorldState): number => world.systems['weather']?.['low'] ?? 0;

/** The water body code that no longer counts as water: the streams while they are low, else -1
 * (build `well.ts` drinking and `blight.ts` rows). */
export const shrunkWater = (world: WorldState): number =>
  streamsLow(world) ? WATER.indexOf('stream') : -1;

/** Days a drought has run past its start (0 its first day), else -1 (build `welldry.ts`). */
export function droughtInto(world: WorldState, content: EngineContent): number {
  const w = world.systems['weather'];
  return w?.['drought'] ? w['droughtDays']! - content.seasons.storms.drought.days : -1;
}

/** Whether a drought has gone on long enough, in a month early enough, for rows nobody waters
 * to wither (V-283 q2); the drought's line, else 0. */
export function witherLine(world: WorldState, content: EngineContent): number {
  const w = world.systems['weather'];
  const d = content.seasons.storms.drought;
  if (!w?.['drought'] || w['droughtDays']! < d.days + d.wither) return 0;
  const month = clockAt(world.tick, content.calendar).month;
  return month <= monthOf(content, d.witherTo) ? w['drought'] : 0;
}

interface Kinds {
  tree: Set<number>;
  log: number;
  boulder: number;
  scree: number;
}
const KINDS = new WeakMap<object, Kinds>();
export function kindsOf(content: EngineContent): Kinds {
  let k = KINDS.get(content);
  if (!k) {
    const at = (kind: string) => content.features.findIndex((f) => f.kind === kind) + 1;
    const tree = new Set<number>();
    content.features.forEach((f, n) => f.kind === 'tree' && tree.add(n + 1));
    const scree = content.terrain.kinds.findIndex(
      (t) => t.id === content.terrain.generator.rock.screeKind,
    );
    k = { tree, log: at('log'), boulder: at('boulder'), scree };
    KINDS.set(content, k);
  }
  return k;
}

const isRock = (content: EngineContent, map: MapState, i: number): boolean =>
  !!content.terrain.kinds[map.tiles[i]!]!.stone;

/** The 8 neighbours of surface tile `i` on the map. */
export function around(map: MapState, i: number): number[] {
  const [x, y] = [i % map.width, Math.floor(i / map.width)];
  const out: number[] = [];
  for (let dy = -1; dy <= 1; dy += 1)
    for (let dx = -1; dx <= 1; dx += 1) {
      const [a, b] = [x + dx, y + dy];
      if ((dx || dy) && a >= 0 && b >= 0 && a < map.width && b < map.height)
        out.push(b * map.width + a);
    }
  return out;
}

/** Scree tiles, and those of them under a crag (beside rock), counted afresh each time it is
 * asked (only on a thaw or a third wet day), so a loaded world counts the same tiles. */
function looseOf(content: EngineContent, map: MapState) {
  const kind = kindsOf(content).scree;
  const l = { scree: 0, under: [] as number[] };
  for (let i = 0; i < map.tiles.length; i += 1) {
    if (map.tiles[i] !== kind) continue;
    l.scree += 1;
    if (around(map, i).some((j) => isRock(content, map, j))) l.under.push(i);
  }
  return l;
}

/** Surface tiles that are not water: what "the land" the snow lies on counts. */
function landOf(content: EngineContent, map: MapState): number {
  let n = 0;
  for (const t of map.tiles) if (!content.terrain.kinds[t]!.water) n += 1;
  return n;
}

/** Tree tile `i` comes down as a fallen log, citing `line`. */
export function fell(ctx: SystemContext, i: number, line: number): void {
  const map = ctx.world.map;
  map.features[i] = kindsOf(ctx.content).log;
  map.tileCauses[i] = line;
  raiseChunk(map, i % map.width, Math.floor(i / map.width));
}

export const treeTiles = (ctx: SystemContext): number[] => {
  const { tree } = kindsOf(ctx.content);
  const out: number[] = [];
  ctx.world.map.features.forEach((f, i) => tree.has(f) && out.push(i));
  return out;
};

/** Another dry day of a drought: `streams` days in the streams shrink to pools, citing it (the
 * wells run dry later, build `welldry.ts`). */
function runsDry(ctx: SystemContext): void {
  const { content, state } = ctx;
  const d = content.seasons.storms.drought;
  state['droughtDays'] = state['dryRun']!;
  if (!state['low'] && state['droughtDays']! - d.days >= d.streams)
    state['low'] = ctx.emit('weather.streamsLow', {
      causes: [state['drought']!],
      data: { days: state['droughtDays']! },
    });
}

/** A drought begins once a dry run of `days` or more reaches the growing months, counting the
 * dry days before them too (V-318 q4), and ends on rain. */
function drought(ctx: SystemContext, month: number): void {
  const { content, state } = ctx;
  const d = content.seasons.storms.drought;
  if (state['drought']) {
    if (!state['wet']) {
      showerCalled(ctx);
      return runsDry(ctx);
    }
    ctx.emit('weather.droughtEnded', {
      causes: [state['called']!, state['spell']!, state['drought']].filter((l) => l > 0),
      data: { days: state['droughtDays']! },
    });
    Object.assign(state, { drought: 0, low: 0 });
    return;
  }
  if (state['dryRun']! < d.days || !within(content, month, d.from, d.to)) return;
  state['droughtDays'] = state['dryRun']!;
  state['drought'] = ctx.emit('weather.drought', {
    causes: [state['spell']!],
    data: { days: state['dryRun']!, words: weatherWords(content, state['kind']!, state['temp']!) },
  });
}

/** A gale on a harsh spell's first wet day warm enough for rain, once a spell: due today, it
 * breaks at the storm hour (sky.ts). */
function gale(ctx: SystemContext, rng: RngStream): void {
  const { content, state } = ctx;
  const g = content.seasons.storms.gale;
  if (content.weather[state['kind']!]!.id !== g.weather || !state['wet']) return;
  if (state['temp']! < g.warm || state['galeSpell'] === state['spell']) return;
  state['dark'] = 1;
  if (!rng.chance(g.chance)) return;
  state['galeSpell'] = state['spell']!;
  state['galeDue'] = 1;
}

/** Thunder on a wet day after a hot one in high summer: hail on the fields and lightning on the
 * tallest thing are due today, and break at the storm hour (sky.ts). */
function thunder(ctx: SystemContext, rng: RngStream, month: number, hot: number): void {
  const { content, state } = ctx;
  const t = content.seasons.storms.thunder;
  if (!state['wet'] || hot < t.heat || !within(content, month, t.from, t.to)) return;
  state['dark'] = 1;
  const [hail, bolt] = [rng.chance(t.hail), rng.chance(t.bolt)];
  const roof = bolt && rng.chance(t.roof);
  Object.assign(state, { hailDue: hail ? 1 : 0, boltDue: bolt ? (roof ? 2 : 1) : 0, hot });
}

/** The pass shuts after `days` with snow over `share` of the land, and opens when it falls below. */
function snowedIn(ctx: SystemContext): void {
  const { content, world, state } = ctx;
  const s = content.seasons.storms.snowedIn;
  const lying = state['snowLand']! >= s.share * landOf(content, world.map);
  state['snowRun'] = lying ? state['snowRun']! + 1 : 0;
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  if (state['shut']) {
    if (lying) return;
    ctx.emit('weather.passOpen', {
      causes: [state['spell']!, state['shut']],
      data: { days: day - state['shutDay']! },
    });
    state['shut'] = 0;
    return;
  }
  if (state['snowRun'] !== s.days) return;
  state['shutDay'] = day;
  state['shut'] = ctx.emit('weather.snowedIn', {
    causes: [(state['snowing'] && state['snowLine']) || state['spell']!],
    data: { days: s.days },
  });
}

/** Where a stone from scree tile `from` rolls: down the steepest way, at most `roll` tiles,
 * stopping short of rock, water, a built part, a feature or a person. */
function rollFrom(ctx: SystemContext, from: number, roll: number): number[] {
  const { content, world } = ctx;
  const map = world.map;
  const someone = new Set(
    (world.entities['person'] ?? [])
      .filter((p) => p['status'] === 'alive' && p['z'] === 0)
      .map((p) => (p['y'] as number) * map.width + (p['x'] as number)),
  );
  const path: number[] = [];
  let at = from;
  for (let k = 0; k < roll; k += 1) {
    let next: number | undefined;
    for (const j of around(map, at)) {
      if (map.elevation[j]! >= map.elevation[next ?? at]!) continue;
      if (map.water[j] || isRock(content, map, j) || map.built[j] || map.features[j]) continue;
      next = j;
    }
    if (next === undefined) break;
    path.push(next);
    at = next;
  }
  // Someone standing where it would stop is struck, and the stone rests a tile short.
  while (path.length && someone.has(path.at(-1)!)) path.pop();
  return path;
}

/** After a thaw from hard frost, or on the `rainDays`th wet day running, loose stone under a crag
 * may fall: a boulder where it stops. */
function rockfall(ctx: SystemContext, rng: RngStream, cold: number): void {
  const { content, world, state } = ctx;
  const r = content.seasons.storms.rockfall;
  const thaw = cold <= r.cold && state['temp']! >= r.warm;
  if (!thaw && state['wetRun'] !== r.rainDays) return;
  const loose = looseOf(content, world.map);
  if (!loose.under.length) return;
  if (!rng.chance(Math.min(r.most, (r.perThousand * loose.scree) / 1000))) return;
  const from = rng.pick(loose.under);
  const path = rollFrom(ctx, from, r.roll);
  // A stone with nowhere to roll stays in the scree.
  const rest = path.at(-1);
  if (rest === undefined) return;
  const map = world.map;
  state['rock'] = ctx.emit('weather.rockfall', {
    causes: [state['spell']!],
    data: {
      why: thaw ? `a thaw after a frost of ${cold} °C` : `${r.rainDays} days of rain running`,
      ...{ x: rest % map.width, y: Math.floor(rest / map.width) },
    },
  });
  map.features[rest] = kindsOf(content).boulder;
  map.tileCauses[rest] = state['rock'];
  raiseChunk(map, rest % map.width, Math.floor(rest / map.width));
}

/** One midnight of hard weather, after the day, the snow and the river. */
export function stormDay(ctx: SystemContext): void {
  const { content, world, state } = ctx;
  const rng = streamFor(world, 'storms');
  const month = clockAt(world.tick, content.calendar).month;
  const hot = state['lastTemp']!;
  for (const k of ['gale', 'hail', 'bolt', 'roof', 'rock', 'galeDue', 'hailDue', 'boltDue', 'dark'])
    state[k] = 0;
  state['dryRun'] = state['wet'] ? 0 : state['dryRun']! + 1;
  state['wetRun'] = state['wet'] ? state['wetRun']! + 1 : 0;
  drought(ctx, month);
  gale(ctx, rng);
  thunder(ctx, rng, month, hot);
  snowedIn(ctx);
  rockfall(ctx, rng, hot);
  state['lastTemp'] = state['temp']!;
}
