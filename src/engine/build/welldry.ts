// A drought's wells (6F Slice 2 part 3, V-289): `storms.drought.well` days into a drought the well
// standing highest runs dry (its water lies deepest), then every `streams` days the next highest,
// down to the last; each `build.wellDry` cites the streams' line (weather `events.ts`). The rain
// that ends the drought brings them all back. Table `dryWell` (well.ts) holds the dry ones.
import { TICKS_PER_DAY } from '../core/index.ts';
import { addEntity, removeEntity } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { droughtInto, streamsLow } from '../weather/index.ts';
import { foundOf, wellsOf } from './well.ts';

/** Each hour: wells back once the drought is over; at midnight, the next well dry if it is due. */
export function wellsDry(ctx: SystemContext): void {
  const { world, content } = ctx;
  const d = content.seasons.storms.drought;
  const into = droughtInto(world, content);
  const rows = world.entities['dryWell'] ?? [];
  if (into < 0) {
    for (const r of [...rows]) removeEntity(world, 'dryWell', r.id);
    return;
  }
  if (world.tick % TICKS_PER_DAY || into < d.well || (into - d.well) % d.streams) return;
  const dry = new Set(rows.map((r) => r['well']));
  // A well whose water a Gifted found never runs dry (P7 Slice 7, V-354).
  const wet = wellsOf(world).filter((w) => !dry.has(w.id) && !foundOf(world, w.id));
  const map = world.map;
  const height = (w: (typeof wet)[number]) =>
    map.elevation[(w['y'] as number) * map.width + (w['x'] as number)]!;
  const top = wet.reduce<(typeof wet)[number] | undefined>(
    (a, w) => (a && height(a) >= height(w) ? a : w),
    undefined,
  );
  if (!top) return;
  const left = wet.length - 1 + wellsOf(world).filter((w) => foundOf(world, w.id)).length;
  const line = ctx.emit('build.wellDry', {
    causes: [streamsLow(world) || world.systems['weather']!['drought']!],
    data: {
      x: top['x'] as number,
      y: top['y'] as number,
      days: d.days + into,
      left: !left
        ? ': there is no well left to draw from'
        : `; ${left === 1 ? 'one still gives' : `${left} still give`} water`,
    },
  });
  addEntity(world, 'dryWell', { well: top.id, line });
}
