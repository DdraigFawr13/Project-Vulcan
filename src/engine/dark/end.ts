// A dark path stepping back or ending (6E Slice 1, V-253): its line, its memory, and the
// valley no longer quiet.
import { TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { personOf, removeEntity } from '../entity/index.ts';
import { itemsOf } from '../goods/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { bestow } from '../tales/index.ts';
import { defOf, secretOf } from './tables.ts';

export const daysSince = (ctx: SystemContext, tick: number): number =>
  Math.floor((ctx.world.tick - tick) / TICKS_PER_DAY);

/** The path ends with `end` (its words and memory), `why` in words. */
export function endPath(
  ctx: SystemContext,
  row: EntityRow,
  end: string,
  cause: number,
  why: string,
): void {
  const { world, content } = ctx;
  const def = defOf(content, row);
  const p = personOf(world, row['person']);
  Object.assign(row, { ended: world.tick, end });
  unhoard(ctx, row['person'] as number);
  clearKeys(ctx.state, row.id);
  const e = def.ends?.[end];
  if (!p || !e) return;
  const line = ctx.emit('dark.ended', {
    causes: [cause, row['line'] as number].filter((c) => c > 0),
    actors: [p.id],
    data: { name: p['name'] as string, path: def.id, end: e.text, why },
  });
  if (e.memory && p['status'] === 'alive') addMemory(ctx, p.id, e.memory, line);
  if (e.byname && p['status'] === 'alive')
    nameThem(ctx, p, e.byname, `${p['name'] as string} ${e.text}.`, line);
  if (e.breaks) forget(ctx, e.breaks, p.id);
  ctx.state['quiet'] = world.tick;
}

/** The path's own state keys (`prophecy#<id>…`, `blame#<id>…`, `gift#<id>`) go with it. */
function clearKeys(state: SystemContext['state'], id: number): void {
  for (const base of ['prophecy', 'blame', 'gift'].map((k) => `${k}#${id}`))
    for (const k of Object.keys(state))
      if (k.startsWith(base) && !/\d/.test(k.charAt(base.length))) delete state[k];
}

/** Everyone's memory `memory` about `person` goes (6E Slice 4: the schemer's gifts, found out). */
function forget(ctx: SystemContext, memory: string, person: number): void {
  const rows = (ctx.world.entities['memory'] ?? []).filter(
    (m) => m['memory'] === memory && m['about'] === person,
  );
  for (const m of rows) removeEntity(ctx.world, 'memory', m.id);
}

/** A path over, what `person` put by is a hoard no more: a stash of theirs while they live, else
 * food lying where it was put by, for whoever finds it. */
export function unhoard(ctx: SystemContext, person: number): void {
  const p = personOf(ctx.world, person);
  const living = p?.['status'] === 'alive';
  for (const i of itemsOf(ctx.world).filter((x) => x['owner'] === person && x['state'] === 'hoard'))
    Object.assign(i, living ? { state: 'hid' } : { state: '', owner: 0, holder: 0 });
}

/** The valley calls `p` `word` from now on, unless they already have a byname (one for life). */
export function nameThem(
  ctx: SystemContext,
  p: EntityRow,
  word: string,
  why: string,
  cause: number,
): void {
  if ((ctx.world.entities['byname'] ?? []).some((b) => b['person'] === p.id)) return;
  bestow(ctx, p, word, why, cause);
}

/** One stage back, `why` in words; back past the first, the path ends `dry`. */
export function stepBack(ctx: SystemContext, row: EntityRow, why: string, cause: number): void {
  const { world, content } = ctx;
  const p = personOf(world, row['person'])!;
  const stage = row['stage'] as number;
  if (stage === 0) {
    endPath(ctx, row, 'dry', cause, why);
    return;
  }
  const def = defOf(content, row);
  const line = ctx.emit('dark.eased', {
    causes: [cause, row['line'] as number].filter((c) => c > 0),
    actors: [p.id],
    data: {
      ...{ name: p['name'] as string, path: def.id, why },
      ...{ sign: def.stages[stage - 1]!.sign, secret: secretOf(row) },
    },
  });
  Object.assign(row, { stage: stage - 1, since: world.tick, line, fed: world.tick });
  ctx.state['quiet'] = world.tick;
}
