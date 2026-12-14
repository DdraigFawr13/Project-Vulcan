// Mine floods (6F Slice 6, V-295 q6): breaking into groundwater on level 1 floods the working
// there for `seep` days; `rain` wet days running run down every open shaft and flood its lowest
// workings until `dry` dry days. Nobody drowns: the miners climb out and work within `reach` tiles
// waits until it drains. Each line names the groundwater or the days of rain.
import { pronouns, type EntityRow, type WorldState, type EngineContent } from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import { layerOf } from '../map/index.ts';
import { shaftsOf } from '../mine/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { cheb, floodsOf } from './tables.ts';
import { dayOf, workingName } from './props.ts';
import { foulAt } from './air.ts';

const wet = (world: WorldState): EntityRow[] => floodsOf(world).filter((f) => f['state'] === 'wet');

/** Whether work at (x, y) on level `z` waits for a flood: a wet one on that level within
 * `reach` tiles, or the shaft `shaft` flooded; or for bad air there (air.ts). */
export function floodedAt(world: WorldState, content: EngineContent, at: Spot, shaft = 0): boolean {
  const reach = content.seasons.under.flood.reach;
  if (foulAt(world, content, at)) return true;
  return wet(world).some(
    (f) =>
      (shaft > 0 && f['shaft'] === shaft) ||
      (at.z > 0 &&
        f['z'] === at.z &&
        cheb({ x: f['x'] as number, y: f['y'] as number }, { x: at.x, y: at.y }) <= reach),
  );
}

/** `p` dug a tile on level 1 beside groundwater nobody had seen: the working floods. */
export function breach(ctx: SystemContext, p: EntityRow, at: Spot, line: number, shaft: number) {
  const { world, content } = ctx;
  if (at.z !== 1 || floodedAt(world, content, at)) return;
  const layer = layerOf(world.map, 1)!;
  const gw = content.terrain.kinds.findIndex(
    (k) => k.id === content.terrain.generator.underground.earth.groundwater,
  );
  const W = world.map.width;
  let found = false;
  for (let dy = -1; dy <= 1 && !found; dy += 1)
    for (let dx = -1; dx <= 1; dx += 1) {
      const i = (at.y + dy) * W + at.x + dx;
      if (layer.tiles[i] === gw && !layer.known[i]) found = true;
    }
  if (!found) return;
  const dial = content.seasons.under.flood;
  const what = p['task'] === 'clay' ? 'clay pit' : workingName(ctx, shaft);
  const they = pronouns(p).they;
  const flood = ctx.emit('mine.floodedGround', {
    causes: [line],
    actors: [p.id],
    data: {
      ...{ name: p['name'] as string, what, days: dial.seep },
      they: they.charAt(0).toUpperCase() + they.slice(1),
    },
  });
  addEntity(world, 'flood', {
    ...{ ...at, shaft, how: 'ground', until: dayOf(world) + dial.seep, state: 'wet', line: flood },
  });
}

/** Names in a list: "the iron shaft", "the iron and copper shafts". */
const shaftWords = (metals: readonly string[]): string =>
  metals.length < 2
    ? `the ${metals[0]} shaft`
    : `the ${metals.slice(0, -1).join(', ')} and ${metals.at(-1)} shafts`;

/** The `rain`th wet day running: every sinking or sunk metal shaft floods at its lowest level,
 * under one line. */
function rainIn(ctx: SystemContext, run: number): void {
  const { world, content } = ctx;
  const open = shaftsOf(world).filter(
    (s) =>
      (s['depth'] as number) > 0 &&
      ['sinking', 'done'].includes(s['state'] as string) &&
      content.features.some((f) => f.id === s['metal']) &&
      !wet(world).some((f) => f['shaft'] === s.id),
  );
  if (!open.length) return;
  const spell = (world.systems['weather']?.['spell'] as number | undefined) ?? 0;
  const line = ctx.emit('mine.flooded', {
    causes: [spell].filter((c) => c > 0),
    data: { why: `${run} days of rain`, what: shaftWords(open.map((s) => s['metal'] as string)) },
  });
  for (const s of open)
    addEntity(world, 'flood', {
      ...{ x: s['x'] as number, y: s['y'] as number, z: s['depth'] as number, shaft: s.id },
      ...{ how: 'rain', until: -1, state: 'wet', line },
    });
}

/** Daily: long rain floods the shafts; floods drain, one line for those that drain together. */
export function floodDay(ctx: SystemContext): void {
  const { world, content } = ctx;
  const dial = content.seasons.under.flood;
  const w = world.systems['weather'] ?? {};
  const run = (w['wetRun'] as number | undefined) ?? 0;
  if (run === dial.rain) rainIn(ctx, run);
  const dry = ((w['dryRun'] as number | undefined) ?? 0) >= dial.dry;
  // A shaft sent back or spent drains with the rest: nobody waits on it.
  const gone = (f: EntityRow) =>
    ['sent', 'spent'].includes(
      (shaftsOf(world).find((s) => s.id === f['shaft'])?.['state'] as string) ?? '',
    );
  const done = wet(world).filter(
    (f) => gone(f) || (f['how'] === 'rain' ? dry : dayOf(world) >= (f['until'] as number)),
  );
  if (!done.length) return;
  for (const f of done) f['state'] = 'drained';
  ctx.emit('mine.floodDrained', {
    causes: [...new Set(done.map((f) => f['line'] as number))],
    data: {
      what: done.some((f) => f['how'] === 'rain') ? 'flooded workings' : 'flooded working',
      level: [...new Set(done.map((f) => f['z'] as number))].join(' and '),
    },
  });
}
