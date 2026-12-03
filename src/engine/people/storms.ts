// Hurt by the weather (6F Slice 2, V-283 q5): the minute after a gale fells trees or a rockfall
// comes down (weather `events.ts`, which marks each tile it changed with its line), someone
// outdoors beside a fallen tree, or on or beside the stone's path, is struck at `storms.hurt.chance`:
// a bruise, or `hurt.deep` of the time a break; never worse, and never lightning on a person.
import { streamFor, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { houseAt } from '../build/index.ts';
import { wound } from '../health/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** The line that changed a tile at or beside `p` (surface), if it is one of `lines`. */
function struckBy(ctx: SystemContext, p: EntityRow, lines: readonly number[]): number {
  const map = ctx.world.map;
  const [x, y] = [p['x'] as number, p['y'] as number];
  for (let dy = -1; dy <= 1; dy += 1)
    for (let dx = -1; dx <= 1; dx += 1) {
      const [a, b] = [x + dx, y + dy];
      if (a < 0 || b < 0 || a >= map.width || b >= map.height) continue;
      const cause = map.tileCauses[b * map.width + a]!;
      if (lines.includes(cause)) return cause;
    }
  return 0;
}

/** Once a day, the minute after midnight: the people a falling tree or rock struck. */
export function stormHurt(ctx: SystemContext): void {
  const { world, content } = ctx;
  if (world.tick % TICKS_PER_DAY !== 1) return;
  const w = world.systems['weather'];
  const lines = [w?.['gale'] ?? 0, w?.['rock'] ?? 0].filter((l) => l > 0);
  if (!lines.length) return;
  const rng = streamFor(world, 'storms');
  const { chance, deep } = content.seasons.storms.hurt;
  for (const p of world.entities['person'] ?? []) {
    if (p['status'] !== 'alive' || p['z'] !== 0) continue;
    if (houseAt(world, p['x'] as number, p['y'] as number)) continue;
    const cause = struckBy(ctx, p, lines);
    if (!cause || !rng.chance(chance)) continue;
    const what = cause === w?.['gale'] ? 'a tree falling in the gale' : 'a falling rock';
    const part = rng.pick(content.health.parts.map((q) => q.id));
    const severity = rng.chance(deep) ? 'deep' : 'light';
    const hurt = { part, kind: 'crush', severity, what: `was struck by ${what}` };
    wound(ctx, p, { ...hurt, where: 'open', place: 'in the' }, [cause], false);
  }
}
