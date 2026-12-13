// Fords (6D Slice 5 part B, V-255, mock-up q5): shallow water waded past `ford`'s line (walks a
// day, the tile's footfall wear, map wear.ts, which already fades over about two months) wants
// stepping stones: the ford is that tile and the shallow tiles beside it waded at least half as
// often, at most `strains.ford.most`, each a `stepping-stones` part (a road part that costs a
// plain step, paths grid.ts). Stones still crossed past `bridge`'s line want a wooden bridge on the
// same tiles (`bridge-wood`, a road). Deep water is never bridged (q5 A). Each want is
// `build.workWanted`, naming the strain and the walks; builders lay the parts under the Roads row
// (lanes.ts `planRank`), and when every part stands, `build.fordLaid`. One ford at a time.
import { TICKS_PER_DAY, WATER, type EntityRow, type WorldState } from '../core/index.ts';
import { addEntity, removeEntity, type Schemas } from '../entity/index.ts';
import { isKnown, walksADay } from '../map/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { plansOf } from './plans.ts';
import { feltOf, strainDef, workWords } from './strains.ts';

export const FORD_TABLES: Schemas = {
  /** A ford's crossing: `tiles` in the order found; `kind` the part laid (`stepping-stones` or
   * `bridge-wood`); `walks` a day when wanted; `state` `plan` until every part stands, then
   * `built`; `line` the want, `laid` the line saying it was done. */
  ford: {
    tiles: 'ints',
    kind: 'text',
    walks: 'count',
    state: 'text',
    line: 'event',
    laid: 'event',
  },
};

export const STONES = 'stepping-stones';
export const BRIDGE = 'bridge-wood';
/** The stone bridge that may follow a wooden one (stonebridge.ts, 6F Slice 3). */
export const STONE_BRIDGE = 'bridge-stone';
export const FORD_PARTS: ReadonlySet<string> = new Set([STONES, BRIDGE, STONE_BRIDGE]);

/** The words for a ford's work of part `kind` ("wooden bridge"). */
export function fordWords(content: SystemContext['content'], kind: string): string {
  const dial = content.town.strains.ford;
  return kind === STONES ? dial.what : kind === BRIDGE ? dial.bridge : dial.stone;
}

export const fordsOf = (world: WorldState): EntityRow[] => world.entities['ford'] ?? [];

const sides = (w: number, i: number): number[] =>
  [i % w > 0 ? i - 1 : -1, i % w < w - 1 ? i + 1 : -1, i - w, i + w].filter((j) => j >= 0);

/** The world and its content: all a measure of the fords reads. */
type Ground = Pick<SystemContext, 'world' | 'content'>;

/** Walks a day at surface tile `i` when it is known open shallow water with nothing laid on it,
 * else 0. */
function wadeAt(ctx: Ground, i: number): number {
  const { world, content } = ctx;
  const map = world.map;
  if (i >= map.width * map.height || map.built[i] || !isKnown(map, i)) return 0;
  if (content.terrain.kinds[map.tiles[i]!]?.water !== 'shallow') return 0;
  return walksADay(content, map.wear[i]!);
}

/** The ford round tile `top`: it and the shallow tiles joined to it side to side that are waded
 * at least `least` times a day, nearest first, at most `most`. */
function fordAround(ctx: Ground, top: number, least: number, most: number): number[] {
  const w = ctx.world.map.width;
  const out = [top];
  const seen = new Set(out);
  for (let k = 0; k < out.length && out.length < most; k += 1)
    for (const j of sides(w, out[k]!)) {
      if (seen.has(j) || out.length >= most) continue;
      seen.add(j);
      if (wadeAt(ctx, j) >= least) out.push(j);
    }
  return out;
}

/** The water's word at tile `i` ("river"), or "water". */
const waterAt = (world: WorldState, i: number): string => WATER[world.map.water[i] ?? 0] || 'water';

/** Plans `kind` parts on `tiles` under the want `line`. */
export function layParts(
  ctx: SystemContext,
  kind: string,
  tiles: readonly number[],
  line: number,
): void {
  const w = ctx.world.map.width;
  for (const i of tiles)
    addEntity(ctx.world, 'plan', {
      ...{ part: kind, x: i % w, y: Math.floor(i / w), z: 0 },
      ...{ have: 0, also: 0, work: -1, state: 'plan' },
      ...{ line, done: 0, waited: 0, shut: 0, held: 0, house: 0 },
    });
}

/** Emits the want for a ford's work and adds its row. */
function wantFord(
  ctx: SystemContext,
  id: 'ford' | 'bridge',
  tiles: readonly number[],
  walks: number,
  causes: readonly number[],
): number {
  const { world, content } = ctx;
  const def = strainDef(content, id);
  const dial = content.town.strains.ford;
  const water = waterAt(world, tiles[0]!);
  const line = ctx.emit('build.workWanted', {
    causes: causes.filter((c) => c > 0),
    data: {
      what: id === 'ford' ? dial.what : dial.bridge,
      where: `across the ${water}`,
      why: feltOf(content, id, { n: walks, water }),
      strain: def.name,
    },
  });
  const kind = def.want;
  addEntity(world, 'ford', { tiles: [...tiles], kind, walks, state: 'plan', line, laid: 0 });
  layParts(ctx, kind, tiles, line);
  return line;
}

/** The busiest open shallow tile waded at least `line` times a day, if any (the first on a tie). */
function busiestFord(ctx: Ground, line: number): { i: number; walks: number } | undefined {
  const map = ctx.world.map;
  let best: { i: number; walks: number } | undefined;
  for (let i = 0; i < map.width * map.height; i += 1) {
    if (!map.wear[i]) continue;
    const walks = wadeAt(ctx, i);
    if (walks >= line && (!best || walks > best.walks)) best = { i, walks };
  }
  return best;
}

/** Walks a day over a built ford's tiles, averaged. */
const fordWalks = (ctx: Ground, f: EntityRow): number => {
  const tiles = f['tiles'] as number[];
  const wear = tiles.reduce((t, i) => t + ctx.world.map.wear[i]!, 0) / tiles.length;
  return walksADay(ctx.content, wear);
};

/** Hourly, once a day: stepping stones on the busiest ford, else a bridge on crowded stones. */
export function planFords(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  if (state['fordDay'] === day + 1) return;
  state['fordDay'] = day + 1;
  const fords = fordsOf(world);
  if (fords.some((f) => f['state'] === 'plan')) return;
  const most = content.town.strains.ford.most;
  const top = busiestFord(ctx, strainDef(content, 'ford').line);
  if (top) {
    const tiles = fordAround(ctx, top.i, Math.ceil(top.walks / 2), most);
    wantFord(ctx, 'ford', tiles, top.walks, []);
    return;
  }
  const line = strainDef(content, 'bridge').line;
  const stones = fords
    .filter((f) => f['state'] === 'built' && f['kind'] === STONES)
    .map((f) => ({ f, walks: fordWalks(ctx, f) }))
    .filter((s) => s.walks >= line)
    .sort((a, b) => b.walks - a.walks || a.f.id - b.f.id)[0];
  if (!stones) return;
  // The stones stay underfoot until each span is laid over them.
  const tiles = stones.f['tiles'] as number[];
  const w = world.map.width;
  for (const p of plansOf(world).filter(
    (p) => p['part'] === STONES && tiles.includes((p['y'] as number) * w + (p['x'] as number)),
  ))
    removeEntity(world, 'plan', p.id);
  removeEntity(world, 'ford', stones.f.id);
  wantFord(ctx, 'bridge', tiles, stones.walks, [stones.f['laid'] as number]);
}

/** The Build sheet's Felt notes (felt.ts): the busiest open ford and the busiest built stones,
 * with walks a day and the water's word. */
export function fordsNow(ctx: Ground): {
  ford?: { walks: number; water: string };
  stones?: { walks: number; water: string; line: number };
} {
  const top = busiestFord(ctx, 1);
  const stones = fordsOf(ctx.world)
    .filter((f) => f['state'] === 'built' && f['kind'] === STONES)
    .map((f) => ({ f, walks: fordWalks(ctx, f) }))
    .sort((a, b) => b.walks - a.walks || a.f.id - b.f.id)[0];
  return {
    ...(top && { ford: { walks: top.walks, water: waterAt(ctx.world, top.i) } }),
    ...(stones && {
      stones: {
        walks: stones.walks,
        water: waterAt(ctx.world, (stones.f['tiles'] as number[])[0]!),
        line: stones.f['laid'] as number,
      },
    }),
  };
}

/** Hourly: a planned ford whose every part stands is laid. */
export function finishFords(ctx: SystemContext): void {
  const { world, content } = ctx;
  for (const f of fordsOf(world)) {
    if (f['state'] !== 'plan') continue;
    const kind = f['kind'] as string;
    const part = content.buildings.parts.findIndex((p) => p.id === kind) + 1;
    const tiles = f['tiles'] as number[];
    if (!tiles.every((i) => world.map.built[i] === part)) continue;
    f['state'] = 'built';
    f['laid'] = ctx.emit('build.fordLaid', {
      causes: [f['line'] as number],
      data: {
        what: fordWords(content, kind),
        water: waterAt(world, tiles[0]!),
        tiles: tiles.length === 1 ? '1 tile' : `${tiles.length} tiles`,
        done: workWords(content, kind).done,
      },
    });
  }
}
