// A fever draught from the still (P7 Slice 6, V-343 q1): the healer bringing a draught gives one
// from the store before herbs. It does all a draught of herbs does (draught.ts) and eases the
// sickness as soothe would: it ends a day sooner. One in `still.wrong` goes wrong: the sickness
// lasts a day longer. One line either way, citing the sickness and the draught's making. Draughts
// are not spells: a ward never stops one (V-343 defaults).
import { ofKind } from '../entity/index.ts';
import { TICKS_PER_DAY, TICKS_PER_HOUR, type EntityRow } from '../core/index.ts';
import { inStore, takeFrom } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** The fever draughts lying in the store. */
export function feverDraughts(ctx: SystemContext): EntityRow[] {
  const { world, content } = ctx;
  const kind = content.cunning.still.recipes.find((r) => r.id === 'fever')?.makes;
  return ofKind(world, 'item', kind).filter(
    (i) => !i['holder'] && inStore(world, i['x'] as number, i['y'] as number, i['z'] as number),
  );
}

/** Gives `p` the fever draught `stack`: a day off the sickness, or on it if it goes wrong. */
export function giveBrewed(
  ctx: SystemContext,
  h: EntityRow,
  p: EntityRow,
  bout: EntityRow,
  ill: string,
  stack: EntityRow,
): void {
  const { world, content } = ctx;
  const def = content.cunning.still;
  const made = stack['made'] as number;
  takeFrom(world, stack, 1);
  const ends = bout['ends'] as number;
  const wrong = ctx.rng().int(100) < def.wrong;
  bout['ends'] = wrong
    ? ends + TICKS_PER_DAY
    : Math.max(world.tick + TICKS_PER_HOUR, ends - TICKS_PER_DAY);
  const how = (def.words[wrong ? 'worse' : 'eased'] ?? '').replace('{ill}', ill);
  ctx.emit('still.given', {
    causes: [bout['line'] as number, made].filter((c) => c > 0),
    actors: [h.id, p.id],
    data: { healer: h['name'] as string, name: p['name'] as string, ill, how },
  });
}
