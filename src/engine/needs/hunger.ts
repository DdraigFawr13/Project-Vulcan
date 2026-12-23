// Why someone goes hungry (V-402): what keeps them from eating, in words for their hunger line and
// as the line it cites, so "why?" walks on to the cause and not to the meal before. Hunger comes
// some hours after they would first have gone to eat (`seek` above `low`), so something kept them.
// The law's, the health system's and the mind's rows are read here as data: those modules import
// this one.
import type { EntityRow, WorldState } from '../core/index.ts';
import { foodGoneLine, itemsOf } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { hurtLineOf } from './alerts.ts';

export interface Hunger {
  why: string;
  /** The line behind it, or 0 for none on record. */
  line: number;
}

/** Whether any food is left in the valley, but the seed kept for the fields. */
function foodLeft(ctx: SystemContext): boolean {
  const { eat, lastResort } = ctx.content.life;
  return itemsOf(ctx.world).some(
    (i) => eat[i['kind'] as string] !== undefined && !lastResort.includes(i['kind'] as string),
  );
}

/** Their answer to the Rations law when they keep it and have eaten today's share (the law's
 * `rationed`: only a setting with a share is answered). */
const shareEaten = (world: WorldState, person: number): EntityRow | undefined =>
  (world.entities['answer'] ?? []).find(
    (a) =>
      a['person'] === person &&
      a['law'] === 'rations' &&
      a['answer'] !== 'refuses' &&
      (a['left'] as number) <= 0,
  );

/** What keeps `p` hungry now, or none when nothing on record does. `since` is their food need's
 * last line: food that ran out before it is an older famine, not this one. */
export function hungerOf(ctx: SystemContext, p: EntityRow, since: number): Hunger | undefined {
  const { world } = ctx;
  if (!foodLeft(ctx)) {
    const gone = foodGoneLine(world);
    return { why: 'no food is left', line: gone > since ? gone : 0 };
  }
  if (p['doing'] === 'hurt')
    return { why: 'lying too ill or hurt to go and eat', line: hurtLineOf(world, p.id) };
  const share = shareEaten(world, p.id);
  if (share) return { why: "today's share is eaten", line: share['line'] as number };
  if (p['packed'])
    return { why: 'away at work, far from the store', line: (p['took'] as number) || 0 };
  if ((p['retry'] as number) > world.tick) return { why: 'no way to reach any food', line: 0 };
  return undefined;
}
