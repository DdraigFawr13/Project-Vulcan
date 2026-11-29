// More wells (6D Slice 5, V-255, mock-up q1): once the first well stands (well.ts), another is
// wanted when a strain passes its line, counted only since the last well was built and only once a
// full span of days has gone by: those living in one home walk past `walk`'s line to water and
// back (minutes a person a day, walks that set out from home, people drink.ts), with no well
// within `strains.well.apart` tiles of its door; or `queue`'s line of minutes was waited to draw
// at the wells (one draws at a time, so a frost that freezes the other water brings a queue).
// The new well goes on open ground within `strains.well.near` of the home that walks most (for
// a queue, the home farthest from a well), at most `strains.well.most` wells. Its line
// (`build.workWanted`) names the strain and the minutes, citing the home or the weather.
import { TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { raiseStock } from '../goods/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { builtHome, householdOf } from './beds.ts';
import { furnitureOf } from './furniture.ts';
import { whoseOf } from './homes.ts';
import { housesOf, outsideOf, rectOf } from './site.ts';
import { farFrom, feltOf, openNear, planWork, strainDef, strainRows } from './strains.ts';
import { WELL, wellsOf } from './well.ts';

/** The doorstep of a house. */
function doorOf(ctx: SystemContext, h: EntityRow): Spot {
  const w = ctx.world.map.width;
  const door = h['door'] as number;
  return outsideOf(rectOf(h), { x: door % w, y: Math.floor(door / w), z: 0 });
}

/** The built homes: houses with an owner whose household lives there. */
const homesOf = (ctx: SystemContext): EntityRow[] =>
  housesOf(ctx.world).filter((h) => !h['of'] && h['state'] === 'built' && h['owner'] && !h['inn']);

interface Want {
  home: EntityRow;
  why: string;
  strain: string;
  causes: number[];
}

/** The homes whose people walk over the line to water, far from a well, the furthest first. */
function walkWants(ctx: SystemContext, since: number): Want[] {
  const { world, content } = ctx;
  const def = strainDef(content, 'walk');
  const apart = content.town.strains.well.apart;
  const wells = furnitureOf(world).filter((f) => f['kind'] === WELL);
  const walked = new Map<number, number>();
  for (const r of strainRows(world, content, 'walk'))
    if ((r['day'] as number) >= since)
      walked.set(r['of'] as number, (walked.get(r['of'] as number) ?? 0) + (r['n'] as number));
  const living = (world.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
  const over: { home: EntityRow; n: number }[] = [];
  for (const home of homesOf(ctx)) {
    const at = doorOf(ctx, home);
    if (farFrom(wells, at.x, at.y) <= apart) continue;
    const people = living.filter((p) => builtHome(world, p.id)?.id === home.id).length;
    // The rows count the walk there; the walk back is as long.
    const n = people ? Math.round((2 * (walked.get(home.id) ?? 0)) / def.days / people) : 0;
    if (n > def.line) over.push({ home, n });
  }
  return over
    .sort((a, b) => b.n - a.n || a.home.id - b.home.id)
    .map(({ home, n }) => ({
      home,
      why: feltOf(content, 'walk', {
        whose: whoseOf(world, householdOf(world, home['owner'] as number)),
        n,
        apart,
      }),
      strain: def.name,
      causes: [(home['built'] as number) || (home['line'] as number)],
    }));
}

/** When the wait to draw passed its line, the homes far from a well, the farthest first. */
function queueWants(ctx: SystemContext, since: number): Want[] {
  const { world, content } = ctx;
  const def = strainDef(content, 'queue');
  const n = strainRows(world, content, 'queue')
    .filter((r) => (r['day'] as number) >= since)
    .reduce((t, r) => t + (r['n'] as number), 0);
  if (n <= def.line) return [];
  const wells = furnitureOf(world).filter((f) => f['kind'] === WELL);
  const apart = content.town.strains.well.apart;
  const spell = (world.systems['weather']?.['spell'] as number | undefined) ?? 0;
  return homesOf(ctx)
    .map((home) => ({ home, far: farFrom(wells, doorOf(ctx, home).x, doorOf(ctx, home).y) }))
    .filter((h) => h.far > apart)
    .sort((a, b) => b.far - a.far || a.home.id - b.home.id)
    .map(({ home }) => ({
      home,
      why: feltOf(content, 'queue', { n }),
      strain: def.name,
      causes: [spell, (home['built'] as number) || (home['line'] as number)],
    }));
}

/** Hourly, once a day: another well when a strain on the water passes its line. */
export function planMoreWells(ctx: SystemContext, green: Spot): void {
  const { world, content, state } = ctx;
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  if (state['moreWellDay'] === day + 1) return;
  state['moreWellDay'] = day + 1;
  const dial = content.town.strains.well;
  const built = wellsOf(world).length;
  const all = furnitureOf(world).filter((f) => f['kind'] === WELL);
  if (!built || all.length > built || all.length >= dial.most) return;
  // Counted afresh from the day the last well was built.
  if (state['wellsSeen'] !== built) Object.assign(state, { wellsSeen: built, wellSince: day });
  const since = state['wellSince'] as number;
  const span = Math.max(strainDef(content, 'walk').days, strainDef(content, 'queue').days);
  if (day - since < span) return;
  // The neediest home with open ground by it.
  const wants = [...walkWants(ctx, since), ...queueWants(ctx, since)];
  const ok = (x: number, y: number) => farFrom(all, x, y) > dial.apart;
  let found: { want: Want; at: Spot } | undefined;
  for (const want of wants) {
    const at = openNear(ctx, doorOf(ctx, want.home), dial.near, green, ok);
    if (at) {
      found = { want, at };
      break;
    }
  }
  if (!found) return;
  const { want, at } = found;
  const whose = whoseOf(world, householdOf(world, want.home['owner'] as number));
  const kind = content.buildings.furniture.kinds.find((k) => k.id === WELL)!;
  const line = planWork(
    ctx,
    WELL,
    at,
    { where: `by ${whose} home`, why: want.why, strain: want.strain },
    want.causes,
  );
  raiseStock(ctx, kind.material ?? content.buildings.furniture.material, kind.name, line);
  if (kind.also) raiseStock(ctx, kind.also.material, kind.name, line);
}
