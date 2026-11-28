// The elder's chair (6D Slice 3, V-248 q4): `moot.chair.after` days after the moot, at
// `moot.hour`, the elder sits `chair.hours` in the hall and whoever holds a grudge (a defy row on
// any step, read as data) brings it. Heard, an act's grudge cools `chair.heard` times as fast for
// a week (engine defy); brought when nobody sits the chair, it goes unheard and does not cool
// that week. Nobody with a grudge, nobody goes.
import { today, type EngineContent, type EntityRow, type WorldState } from '../core/index.ts';
import { alive } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { addMoot, grownUps, namesOf, walking } from './moot.ts';
import { cameTo, elderOf, lastOf } from './tables.ts';

/** Those with a grudge on the ladder (defy rows at a step), grown and living. */
function aggrieved(ctx: SystemContext): EntityRow[] {
  const { world, content } = ctx;
  const sore = new Set(
    (world.entities['defy'] ?? [])
      .filter((d) => (d['step'] as number) > 0)
      .map((d) => d['person'] as number),
  );
  return grownUps(world, content).filter((p) => sore.has(p.id) && p.id !== elderOf(world));
}

/** The defy lines behind the grudges `ids` brought. */
const griefLines = (world: WorldState, ids: readonly number[]): number[] =>
  (world.entities['defy'] ?? [])
    .filter((d) => ids.includes(d['person'] as number) && (d['line'] as number) > 0)
    .map((d) => d['line'] as number);

/** At `moot.hour` on the chair's day: the elder and those with a grudge are called. */
export function callChair(ctx: SystemContext): void {
  const sore = aggrieved(ctx).map((p) => p.id);
  if (!sore.length) return;
  const elder = elderOf(ctx.world);
  addMoot(ctx, 'chair', elder ? [elder, ...sore] : sore);
}

/** `chair.hours` after the call, or up to `moot.wait` hours later while someone is on the way:
 * the grudges brought are heard, or go unheard. */
export function holdChair(ctx: SystemContext, hour: number): void {
  const { world, content } = ctx;
  const m = lastOf(world, 'chair');
  if (!m || m['state'] !== 'called' || m['day'] !== today(world)) return;
  const { moot } = content.colony;
  if (hour < moot.hour + moot.chair.hours + moot.wait && walking(world, m)) return;
  m['state'] = 'held';
  const came = cameTo(m);
  const elder = elderOf(world);
  const brought = came.filter((id) => id !== elder && alive(world).some((p) => p.id === id));
  const sat = !!elder && came.includes(elder);
  if (!brought.length && !sat) return;
  if (!sat) {
    m['grudged'] = brought;
    m['line'] = ctx.emit('colony.chairEmpty', {
      causes: griefLines(world, brought),
      actors: brought,
      data: { names: namesOf(world, brought) },
    });
    return;
  }
  m['heard'] = brought;
  const name = alive(world).find((p) => p.id === elder)?.['name'] as string;
  const heard = brought.length ? `; ${namesOf(world, brought)} brought grudges to be heard` : '';
  const where = (m['room'] as number) > 0 ? 'in the hall' : 'by the fire on the green';
  m['line'] = ctx.emit('colony.chair', {
    causes: griefLines(world, brought),
    actors: [elder, ...brought],
    data: { name, where, heard },
  });
}

/** How many days' cooling `p`'s grudge gains today (engine defy): `chair.heard` for a week after
 * it was heard at the chair, none for a week after it went unheard, else one. */
export function chairCool(world: WorldState, content: EngineContent, p: number): number {
  const m = lastOf(world, 'chair');
  if (
    !m ||
    m['state'] !== 'held' ||
    today(world) - (m['day'] as number) >= content.colony.moot.every
  )
    return 1;
  if ((m['heard'] as number[]).includes(p)) return content.colony.moot.chair.heard;
  return (m['grudged'] as number[]).includes(p) ? 0 : 1;
}
