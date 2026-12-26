// Who eats what in a famine (V-383 q5): children eat first, and by nature some eat the seed corn.
import type { EntityRow } from '../core/index.ts';
import { alive, ofKind } from '../entity/index.ts';
import { lineOf } from '../band/index.ts';
import { grown } from '../family/index.ts';
import { famineNow } from '../goods/index.ts';
import { traitsIn } from '../herding/index.ts';
import { needOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** Whether grown-up `p` leaves what food there is: a child is hungry, and there is some,
 * but no more than the hungry children will eat. */
export function yieldsFood(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  if (!famineNow(world) || !grown(world, content, p)) return false;
  const children = alive(world).filter(
    (q) =>
      !grown(world, content, q) &&
      ((needOf(world, q.id, 'food')?.['value'] as number) ?? 0) < lineOf(ctx, q, 'food'),
  ).length;
  if (!children) return false;
  let food = 0;
  for (const kind of Object.keys(content.life.eat))
    if (!content.life.lastResort.includes(kind))
      for (const i of ofKind(world, 'item', kind)) if (!i['holder']) food += i['count'] as number;
  return food > 0 && food <= children;
}

/** Whether starving `p` eats the seed set aside for the fields: never a grown-up of a
 * careful nature; any child may. */
export const eatsSeed = (ctx: SystemContext, p: EntityRow): boolean =>
  !!famineNow(ctx.world) &&
  (!grown(ctx.world, ctx.content, p) || !traitsIn(ctx, p, ctx.content.famine.careful).length);
