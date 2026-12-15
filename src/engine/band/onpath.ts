// Strangers already on a path (6E Slice 6 part 2, V-333, the spec's default): at most one a year,
// a stranger whose reason from the world (their place's record: a war, a feud) is an `onPath`
// kind's `from` comes already on its dark path, at `odds` in 100 read from the line that drew them
// (no draw, so no other stranger changes); a town path that `seeks` a kind (the free valley:
// fugitives and deserters; the cult and pilgrim towns: heretics) draws it whatever the reason,
// the one whose `from` is the reason first.
// The lead's row keeps `onPath` and `onPathWhy`; the dark system opens the path once they stay.
// They come through the Strangers law like anyone. State `onPath`: the tick the last one came.
import { heldTownPath, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** The `onPath` kind a stranger come for `reason` on line `drawn` from `home` arrives on, if any;
 * it is written on `lead`'s row. */
export function comeOnPath(
  ctx: SystemContext,
  lead: EntityRow,
  reason: string,
  drawn: number,
  home: string,
): void {
  const { world, content, state } = ctx;
  const o = content.strangers.onPath;
  const { daysPerMonth, monthsPerYear } = content.calendar;
  const year = daysPerMonth * monthsPerYear * TICKS_PER_DAY;
  if (state['onPath'] !== undefined && world.tick - state['onPath'] < year) return;
  const seek = heldTownPath(world, content)?.def.seeks ?? [];
  const sought = o.kinds.filter((x) => seek.includes(x.id));
  const k =
    sought.find((x) => x.from === reason) ??
    sought[0] ??
    o.kinds.find((x) => x.from === reason && drawn % 100 < o.odds);
  if (!k) return;
  state['onPath'] = world.tick;
  Object.assign(lead, { onPath: k.id, onPathWhy: k.words.replace('{home}', home) });
}
