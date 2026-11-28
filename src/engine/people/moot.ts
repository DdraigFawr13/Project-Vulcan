// To the moot and the elder's chair (6D Slice 3, V-248): once colony calls one for tonight, each
// person called walks to the hall after work and stays until it is held. The hall holds one
// grown-up a tile (build `hallTiles`); once it is full the rest stand on its doorstep, counted
// by colony as stood outside. Before there is a hall they gather round the fire on the green.
import { hallDoorstep, hallTiles } from '../build/index.ts';
import type { EntityRow } from '../core/index.ts';
import { mootTonight } from '../colony/index.ts';
import { reachFrom, type Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { spotOf, walkTo } from '../band/index.ts';
import { fireRing } from './feast.ts';

const at = (s: Spot, width: number): number => s.y * width + s.x;

/** Arrived on the hall's floor while there is room, or on its doorstep once it is full (where
 * they stand, if the hall has none): counted in or outside. True when they took their place. */
function takePlace(
  m: EntityRow,
  p: EntityRow,
  here: number,
  tiles: readonly number[],
  full: boolean,
  step: number,
): boolean {
  if (!full && tiles.includes(here)) m['there'] = [...(m['there'] as number[]), p.id];
  else if (full && (here === step || (step < 0 && here >= 0)))
    m['outside'] = [...(m['outside'] as number[]), p.id];
  else return false;
  p['path'] = [];
  return true;
}

/** Walks `p` to the doorstep when the hall is full, else to their own place on its floor. */
function walkThere(
  ctx: SystemContext,
  p: EntityRow,
  tiles: readonly number[],
  step: Spot | undefined,
): boolean {
  const reach = reachFrom(ctx.content, ctx.world.map, spotOf(p));
  if (step) return reach(step) && walkTo(ctx, p, step);
  const width = ctx.world.map.width;
  for (let k = 0; k < tiles.length; k += 1) {
    const to = tiles[(p.id + k) % tiles.length]!;
    const spot = { x: to % width, y: Math.floor(to / width), z: 0 };
    if (reach(spot)) return walkTo(ctx, p, spot);
  }
  return false;
}

/** One minute out of work hours: on the way to tonight's moot or chair, or there; false when
 * none is called for `p` or there is nowhere to hold it. */
export function mooting(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const m = mootTonight(world);
  if (!m || !(m['called'] as number[]).includes(p.id)) return false;
  if ([...(m['there'] as number[]), ...(m['outside'] as number[])].includes(p.id)) {
    p['path'] = [];
    return true;
  }
  const hall = hallTiles(world, content);
  const tiles = hall.length ? hall : fireRing(ctx);
  if (!tiles?.length) return false;
  const width = world.map.width;
  const here = spotOf(p);
  const step = hallDoorstep(world);
  const full = hall.length > 0 && (m['there'] as number[]).length >= hall.length;
  const spot = here.z === 0 ? at(here, width) : -1;
  if (takePlace(m, p, spot, tiles, full, step ? at(step, width) : -1)) return true;
  if (p['doing'] === 'moot' && (p['path'] as number[]).length) return true;
  return walkThere(ctx, p, tiles, full ? step : undefined);
}
