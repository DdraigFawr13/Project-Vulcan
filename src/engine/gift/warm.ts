// Warm a room (P7 Slice 3, V-332 q5): lying down in a frost, a fire Gifted who knows it warms the
// house they sleep in as a good fire would, all night, with no firewood (fire `warmRoom` holds the
// room's air towards firewood's heat till the people's waking hour). A lived-in house at the hard
// frost line or colder pushes an overcast once a cold spell (overcast.ts), at half strength. The
// frost is the weather's at the sleeper's tile (weather `tileTemperature`, no hearth heat in it).
import { entityOf } from '../entity/index.ts';
import { TICKS_PER_DAY, TICKS_PER_HOUR, type EntityRow } from '../core/index.ts';
import { roomAt } from '../build/index.ts';
import { firesOf, fullHeat, pieceOfFire, placeOf, warmRoom } from '../fire/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { tileTemperature } from '../weather/index.ts';
import type { Target } from './cast.ts';

/** The fire whose closed room `p` lies in, if any. */
function roomFire(ctx: SystemContext, p: EntityRow): EntityRow | undefined {
  const { world, content } = ctx;
  const room = roomAt(world, content, p['x'] as number, p['y'] as number);
  if (!room) return undefined;
  const tiles = new Set(room.tiles);
  const w = world.map.width;
  return firesOf(world).find((f) => {
    const piece = pieceOfFire(world, f);
    if (!piece) return false;
    return tiles.has((piece['y'] as number) * w + (piece['x'] as number));
  });
}

/** The tick of the next waking hour (life.json `sleep.to`), today's if still to come. */
function morning(ctx: SystemContext): number {
  const day = Math.floor(ctx.world.tick / TICKS_PER_DAY);
  const today = day * TICKS_PER_DAY + ctx.content.life.sleep.to * TICKS_PER_HOUR;
  return today > ctx.world.tick ? today : today + TICKS_PER_DAY;
}

/** What warm a room would do for `p` now: lying down in the `nights` hours in a frost, in a closed
 * room with a hearth not already warmed tonight; or at the work of the gift, at the hearth. */
export function warmTarget(ctx: SystemContext, p: EntityRow): Target | undefined {
  const { world, content } = ctx;
  const hour = Math.floor((world.tick % TICKS_PER_DAY) / TICKS_PER_HOUR);
  const i = (p['y'] as number) * world.map.width + (p['x'] as number);
  if (atHearth(ctx, p)) {
    const f = entityOf(world, 'fire', p['target'] as number);
    const piece = f && pieceOfFire(world, f);
    // The frost read at the hearth, as when the house was chosen (job.ts).
    return (
      piece && warmFire(ctx, f, (piece['y'] as number) * world.map.width + (piece['x'] as number))
    );
  }
  if (p['doing'] !== 'sleep' || p['z'] !== 0 || !content.gift.cast.nights.includes(hour))
    return undefined;
  const f = roomFire(ctx, p);
  return f && warmFire(ctx, f, i);
}

/** At the work of the gift, arrived at the hearth they went to warm (job.ts). */
const atHearth = (ctx: SystemContext, p: EntityRow): boolean =>
  p['job'] === ctx.content.gift.cast.job.id &&
  p['what'] === 'warm' &&
  p['doing'] === 'work' &&
  !(p['path'] as number[]).length;

/** Warming fire `f`'s room till morning, in a frost at tile `i` (the work of the gift warms
 * another's house by day, job.ts); none once warmed tonight. */
export function warmFire(ctx: SystemContext, f: EntityRow, i: number): Target | undefined {
  const { world, content } = ctx;
  const c = content.gift.cast;
  if (((f['warm'] as number) ?? 0) > world.tick) return undefined;
  const weather = world.systems['weather'];
  const temp = tileTemperature(content, world.map, weather?.['temp'] ?? 0, i);
  if (temp > c.frost) return undefined;
  const where = placeOf(world, content, pieceOfFire(world, f)).where;
  const spell = (weather?.['spell'] as number) || world.begunEvent;
  const words = (k: string) =>
    (c.words[k] ?? '').replace('{where}', where).replace('{temp}', String(temp));
  return {
    run: (half) => {
      const heat = fullHeat(content);
      warmRoom(f, morning(ctx), half ? heat >> 1 : heat);
      return words('warm');
    },
    cite: spell,
    tell: true,
    ...(temp <= c.hard ? { hard: { key: `warm#${f.id}#${spell}`, need: words('need') } } : {}),
  };
}
