// Hard weather (6F Slice 2, V-283): each midnight, after the day, the snow and the river are
// drawn, droughts, gales, thunder (hail and lightning), the pass snowed shut and rockfalls grow
// out of that day and the one before, by `seasons.storms`, from the `storms` stream (the spells
// themselves stay on `weather`'s). Each line cites the spell in force. The weather fells trees
// and drops rock itself; built things answer its lines (build `storms.ts`), as do the fields
// (build `blight.ts`), the people beside a falling tree or rock (people `storms.ts`) and the
// roads in (`passShut`).
import {
  clockAt,
  streamFor,
  TICKS_PER_DAY,
  type EngineContent,
  type MapState,
  type RngStream,
  type WorldState,
} from '../core/index.ts';
import { raiseChunk } from '../map/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { weatherWords } from './words.ts';

export const STORM_STATE = {
  ...{ dryRun: 0, wetRun: 0, lastTemp: 0, drought: 0, droughtDays: 0, galeSpell: 0, gale: 0 },
  ...{ hail: 0, bolt: 0, roof: 0, rock: 0, snowLand: 0, snowRun: 0, shut: 0, shutDay: 0 },
};
/** The keys of `STORM_STATE` that hold ledger lines. */
export const STORM_REFS = ['drought', 'galeSpell', 'gale', 'hail', 'bolt', 'rock', 'shut'];

/** The month named, or -1 (a test calendar may name others: then never in season). */
const monthOf = (content: EngineContent, name: string): number =>
  content.calendar.monthNames.indexOf(name);
const within = (content: EngineContent, month: number, from: string, to: string): boolean =>
  monthOf(content, from) >= 0 && month >= monthOf(content, from) && month <= monthOf(content, to);

/** Whether the pass into the valley is snowed shut: no reeve, cart or stranger comes. */
export const passShut = (world: WorldState): boolean => !!world.systems['weather']?.['shut'];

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
function kindsOf(content: EngineContent): Kinds {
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
function around(map: MapState, i: number): number[] {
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

/** Scree tiles, and those of them under a crag (beside rock), worked out once a map. */
const LOOSE = new WeakMap<object, { scree: number; under: number[] }>();
function looseOf(content: EngineContent, map: MapState) {
  let l = LOOSE.get(map);
  if (!l) {
    const kind = kindsOf(content).scree;
    l = { scree: 0, under: [] };
    for (let i = 0; i < map.tiles.length; i += 1) {
      if (map.tiles[i] !== kind) continue;
      l.scree += 1;
      if (around(map, i).some((j) => isRock(content, map, j))) l.under.push(i);
    }
    LOOSE.set(map, l);
  }
  return l;
}

const LAND = new WeakMap<object, number>();
/** Surface tiles that are not water: what "the land" the snow lies on counts. */
function landOf(content: EngineContent, map: MapState): number {
  let n = LAND.get(map);
  if (n === undefined) {
    n = 0;
    for (const t of map.tiles) if (!content.terrain.kinds[t]!.water) n += 1;
    LAND.set(map, n);
  }
  return n;
}

/** Tree tile `i` comes down as a fallen log, citing `line`. */
function fell(ctx: SystemContext, i: number, line: number): void {
  const map = ctx.world.map;
  map.features[i] = kindsOf(ctx.content).log;
  map.tileCauses[i] = line;
  raiseChunk(map, i % map.width, Math.floor(i / map.width));
}

const treeTiles = (ctx: SystemContext): number[] => {
  const { tree } = kindsOf(ctx.content);
  const out: number[] = [];
  ctx.world.map.features.forEach((f, i) => tree.has(f) && out.push(i));
  return out;
};

/** A drought begins after `days` without rain in the growing months, and ends on rain. */
function drought(ctx: SystemContext, month: number): void {
  const { content, state } = ctx;
  const d = content.seasons.storms.drought;
  if (state['drought']) {
    if (!state['wet']) {
      state['droughtDays'] = state['dryRun']!;
      return;
    }
    ctx.emit('weather.droughtEnded', {
      causes: [state['spell']!, state['drought']],
      data: { days: state['droughtDays']! },
    });
    state['drought'] = 0;
    return;
  }
  if (state['dryRun'] !== d.days || !within(content, month, d.from, d.to)) return;
  state['droughtDays'] = d.days;
  state['drought'] = ctx.emit('weather.drought', {
    causes: [state['spell']!],
    data: { days: d.days, words: weatherWords(content, state['kind']!, state['temp']!) },
  });
}

/** A gale on a harsh spell's first wet day warm enough for rain, once a spell: trees come down. */
function gale(ctx: SystemContext, rng: RngStream): void {
  const { content, state } = ctx;
  const g = content.seasons.storms.gale;
  if (content.weather[state['kind']!]!.id !== g.weather || !state['wet']) return;
  if (state['temp']! < g.warm || state['galeSpell'] === state['spell']) return;
  if (!rng.chance(g.chance)) return;
  state['galeSpell'] = state['spell']!;
  const down = treeTiles(ctx).filter(() => rng.chance(g.trees));
  state['gale'] = ctx.emit('weather.gale', {
    causes: [state['spell']!],
    data: { words: weatherWords(content, state['kind']!, state['temp']!), trees: down.length },
  });
  for (const i of down) fell(ctx, i, state['gale']);
}

/** The tallest thing for lightning: the highest tree with no tree beside it, else the highest tree. */
function tallest(ctx: SystemContext): number | undefined {
  const map = ctx.world.map;
  const { tree } = kindsOf(ctx.content);
  const trees = treeTiles(ctx);
  const lone = trees.filter((i) => !around(map, i).some((j) => tree.has(map.features[j]!)));
  const pool = lone.length ? lone : trees;
  let best: number | undefined;
  for (const i of pool)
    if (best === undefined || map.elevation[i]! > map.elevation[best]!) best = i;
  return best;
}

const thatched = (world: WorldState): boolean =>
  (world.entities['house'] ?? []).some((h) => h['state'] === 'built' && h['roof'] === 'thatch');

/** Thunder on a wet day after a hot one in high summer: hail on the fields, lightning on the
 * tallest thing (a lone tree, or now and then a thatched roof, which the builders answer). */
function thunder(ctx: SystemContext, rng: RngStream, month: number, hot: number): void {
  const { content, world, state } = ctx;
  const t = content.seasons.storms.thunder;
  if (!state['wet'] || hot < t.heat || !within(content, month, t.from, t.to)) return;
  const [hail, bolt] = [rng.chance(t.hail), rng.chance(t.bolt)];
  const roof = bolt && rng.chance(t.roof) && thatched(world);
  if (hail) state['hail'] = ctx.emit('weather.hail', { causes: [state['spell']!], data: { hot } });
  if (!bolt) return;
  const tree = roof ? undefined : tallest(ctx);
  if (!roof && tree === undefined) return;
  const name = tree === undefined ? '' : content.features[world.map.features[tree]! - 1]!.name;
  state['roof'] = roof ? 1 : 0;
  state['bolt'] = ctx.emit('weather.lightning', {
    causes: [state['spell']!],
    data: { hot, what: roof ? 'a thatched roof in the town' : `a lone ${name}` },
  });
  if (tree !== undefined) fell(ctx, tree, state['bolt']);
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
    causes: [state['snowLine'] || state['spell']!],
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
  const rest = path.at(-1) ?? from;
  const map = world.map;
  state['rock'] = ctx.emit('weather.rockfall', {
    causes: [state['spell']!],
    data: {
      why: thaw ? `a thaw after a frost of ${cold} °C` : `${r.rainDays} days of rain running`,
      ...{ x: rest % map.width, y: Math.floor(rest / map.width) },
    },
  });
  if (!map.features[rest] && !map.built[rest]) map.features[rest] = kindsOf(content).boulder;
  for (const i of [from, ...path]) {
    map.tileCauses[i] = state['rock'];
    raiseChunk(map, i % map.width, Math.floor(i / map.width));
  }
}

/** One midnight of hard weather, after the day, the snow and the river. */
export function stormDay(ctx: SystemContext): void {
  const { content, world, state } = ctx;
  const rng = streamFor(world, 'storms');
  const month = clockAt(world.tick, content.calendar).month;
  const hot = state['lastTemp']!;
  for (const k of ['gale', 'hail', 'bolt', 'roof', 'rock']) state[k] = 0;
  state['dryRun'] = state['wet'] ? 0 : state['dryRun']! + 1;
  state['wetRun'] = state['wet'] ? state['wetRun']! + 1 : 0;
  drought(ctx, month);
  gale(ctx, rng);
  thunder(ctx, rng, month, hot);
  snowedIn(ctx);
  rockfall(ctx, rng, hot);
  state['lastTemp'] = state['temp']!;
}
