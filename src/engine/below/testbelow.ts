// Test mode only (V-041: a direct order, refused outside test mode): beasts up from below at once
// for the screens' check, since a real breach waits a year or more. The nearest quiet cave stirs
// and what lives there comes up now, or `days` from now if given. With no cave open yet, a
// shaft is sunk into the nearest that would hold something.
import { cheb, TICKS_PER_DAY } from '../core/index.ts';
import { greenOf } from '../build/index.ts';
import { reachLevel, sinkShaftAt, tileKind } from '../map/index.ts';
import { reachFrom } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { begin, rise } from './breach.ts';
import { caveAbout, noteCaves } from './dens.ts';
import { breachNow, denOf, densOf } from './tables.ts';

/** Tiles about the green left alone. */
const NEAR = 6;
/** Tiles a cave needs over the least, as the shaft's foot takes some of it. */
const SPARE = 10;

/** A shaft from the surface into the nearest cave that something would live in, on the first level
 * that has one. */
function openCave(ctx: SystemContext, line: number): void {
  const { world, content } = ctx;
  const { width: W } = world.map;
  const { caves, depth } = content.terrain.generator.underground;
  const cave = tileKind(content, caves.kind);
  const green = greenOf(world);
  const reach = reachFrom(content, world.map, green);
  const spot = (i: number) => ({ x: i % W, y: Math.floor(i / W), z: 0 });
  const far = (i: number) => cheb(spot(i), green);
  for (let z = 1; z <= depth; z += 1) {
    reachLevel(ctx, z, line);
    const { tiles } = world.map.levels[z - 1]!;
    const at = [...tiles.keys()]
      .filter((i) => tiles[i] === cave && !world.map.features[i] && far(i) > NEAR)
      .filter((i) => reach(spot(i)))
      .sort((a, b) => far(a) - far(b) || a - b)
      .find((i) => caveAbout(world, z, i) >= content.below.least + SPARE);
    if (at === undefined) continue;
    sinkShaftAt(ctx, at % W, Math.floor(at / W), 0, z, line);
    return;
  }
}

export function showBreach(
  ctx: SystemContext,
  data: Readonly<Record<string, unknown>>,
  line: number,
): void {
  noteCaves(ctx);
  const quiet = () => densOf(ctx.world).filter((d) => d['state'] === 'quiet');
  if (!quiet().length) {
    openCave(ctx, line);
    noteCaves(ctx);
  }
  let b = breachNow(ctx.world);
  for (const d of quiet()) b ??= begin(ctx, d, 0);
  if (b?.['state'] !== 'below') return;
  if (data['days']) b['due'] = ctx.world.tick + Number(data['days']) * TICKS_PER_DAY;
  else rise(ctx, b, denOf(ctx.world, b));
}
