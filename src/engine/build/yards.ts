// Far work set up by its ground (6D Slice 2, GROWING_TOWN "Work by its ground", V-247): when the
// clay for the kiln (or limestone for lime) was got more than `town.yard.walk` tiles from the
// kiln in town on `town.yard.loads` digs in a season, the colony sets up a yard by that ground:
// a kiln of its own within `town.yard.near` tiles of the last such dig on free dry level ground,
// else the nearest within `town.yard.reach` (`build.yardSited`, citing the dig). Builders build
// its kiln; the potter (or lime burner) works there from what lies about the yard, packed for
// days as a far miner is (V-231, people `afield.ts`), and once its kiln is built haulers leave
// the clay at the yard (band `haul.ts`); only what is fired is carried to town. Daub and mortar clay is still dug and carried
// for the walls that want it. The town kiln stays. Sited once a kind: a dug-out bank leaves its
// yard standing, its heap empty, and the potter back at the town kiln. Nobody is sent (V-041).
import {
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import { dryAt, raiseStock } from '../goods/index.ts';
import { reachFrom, walkAt, type Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { kilnOf } from './brick.ts';
import { yardsOf } from './butcher.ts';
import { dirFrom } from './houses.ts';
import { freeBlock } from './metalsite.ts';
import { sizeOfStation, stationsOf } from './station.ts';

/** A yard kind's fields in the build system's state: `n` digs counted this season since `s`
 * (tick), at `a` (tile + 1) last, with line `l`, `w` tiles walked in all. */
const key = (kind: string, f: 'n' | 's' | 'a' | 'l' | 'w') => `yard_${kind}_${f}`;

/** The yard of a kind (`clay`, `lime`), if sited. */
export const yardOf = (world: WorldState, kind: string): EntityRow | undefined =>
  yardsOf(world).find((y) => y['kind'] === kind);

/** The yard of a kind's kiln, once built. */
export function yardKiln(world: WorldState, kind: string): EntityRow | undefined {
  const yard = yardOf(world, kind);
  const kiln = yard && stationsOf(world).find((s) => s.id === yard['station']);
  return kiln?.['state'] === 'built' ? kiln : undefined;
}

/** Whether surface tile (x, y) lies about a yard of a kind (within `town.yard.heap` of its kiln):
 * what lies there is the yard's heap. */
export function atYard(
  world: WorldState,
  content: EngineContent,
  kind: string,
  x: number,
  y: number,
): boolean {
  const yard = yardOf(world, kind);
  if (!yard) return false;
  const d = Math.max(Math.abs(x - (yard['x'] as number)), Math.abs(y - (yard['y'] as number)));
  return d <= content.town.yard.heap;
}

/** A dig for the kiln's work of a kind at surface tile (x, y), line `line`: counted when it lies
 * more than `town.yard.walk` tiles from the kiln in town. Called by the diggers (land, crafts). */
export function noteFarDig(ctx: SystemContext, kind: string, x: number, y: number, line: number) {
  const { world, content } = ctx;
  const kiln = kilnOf(world);
  if (!kiln || yardOf(world, kind)) return;
  const far = Math.max(Math.abs(x - (kiln['x'] as number)), Math.abs(y - (kiln['y'] as number)));
  if (far <= content.town.yard.walk) return;
  const s = (world.systems['build'] ??= {});
  const c = content.calendar;
  const season = ((c.daysPerMonth * c.monthsPerYear) / c.seasons.length) * TICKS_PER_DAY;
  if (!s[key(kind, 's')] || world.tick - s[key(kind, 's')]! >= season)
    Object.assign(s, { [key(kind, 's')]: world.tick, [key(kind, 'n')]: 0, [key(kind, 'w')]: 0 });
  s[key(kind, 'n')] = (s[key(kind, 'n')] ?? 0) + 1;
  s[key(kind, 'w')] = (s[key(kind, 'w')] ?? 0) + far;
  s[key(kind, 'a')] = y * world.map.width + x + 1;
  s[key(kind, 'l')] = line;
}

/** The kiln block's top-left by tile (x, y): nearest within `near`, else within `reach`. */
function siteBy(ctx: SystemContext, green: Spot, at: Spot): Spot | undefined {
  const { world, content } = ctx;
  const map = world.map;
  const size = sizeOfStation(content, 'kiln');
  const reach = reachFrom(content, map, green);
  const fits = (x: number, y: number) => {
    if (x < 1 || y < 1 || x + size >= map.width || y + size >= map.height) return false;
    for (let dy = 0; dy < size; dy += 1)
      for (let dx = 0; dx < size; dx += 1) {
        const i = (y + dy) * map.width + x + dx;
        if (walkAt(content, map, 0, i) !== 1 || !dryAt(content, map, i)) return false;
      }
    return freeBlock(world, content, x, y, size) && reach({ x, y, z: 0 });
  };
  for (let r = 1; r <= content.town.yard.reach; r += 1)
    for (let dy = -r; dy <= r; dy += 1)
      for (let dx = -r; dx <= r; dx += 1)
        if (Math.max(Math.abs(dx), Math.abs(dy)) === r && fits(at.x + dx, at.y + dy))
          return { x: at.x + dx, y: at.y + dy, z: 0 };
  return undefined;
}

/** Daily: a yard for each kind whose far digs this season reached `town.yard.loads`. */
export function planYards(ctx: SystemContext, green: Spot): void {
  const { world, content } = ctx;
  const s = (world.systems['build'] ??= {});
  const def = content.town.yard;
  for (const kind of def.kinds) {
    const n = s[key(kind.id, 'n')] ?? 0;
    if (yardOf(world, kind.id) || n < def.loads || !kilnOf(world)) continue;
    const a = s[key(kind.id, 'a')]! - 1;
    const dug = { x: a % world.map.width, y: Math.floor(a / world.map.width), z: 0 };
    const at = siteBy(ctx, green, dug);
    if (!at) continue;
    const line = ctx.emit('build.yardSited', {
      causes: [s[key(kind.id, 'l')] ?? 0].filter((c) => c > 0),
      data: {
        yard: kind.name,
        far: Math.max(Math.abs(at.x - green.x), Math.abs(at.y - green.y)),
        dir: dirFrom(green, { x: at.x, y: at.y, w: 1, h: 1 }),
        what: kind.what,
        loads: n,
        walk: Math.round((s[key(kind.id, 'w')] ?? 0) / n),
      },
    });
    const size = sizeOfStation(content, 'kiln');
    const station = addEntity(world, 'station', {
      ...{ kind: 'kiln', x: at.x, y: at.y, z: 0, w: size, h: size, state: 'plan', line },
      ...{ have: 0, work: -1, made: 0, lit: 0, litLine: 0, alert: 0, waitFor: '', sent: 0 },
    });
    addEntity(world, 'yard', { kind: kind.id, x: at.x, y: at.y, line, station });
    raiseStock(ctx, content.work.potter.kiln.material, 'kiln', line);
  }
}
