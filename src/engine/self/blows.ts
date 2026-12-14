// What ends an ambition in life besides two still years (V-318 q3, the divergence pass): a hard
// year or the lord's demands (self.json `blows`: the lines that strike, the kinds they strike and
// how long with no step closer an ambition must have stood; each such one is given up, naming the
// blow and citing its line), and a rival who gets there first (`rivals`: one who holds a rival's
// memory about the one just fulfilled and wants the same, in the same skill, loses it to them;
// skill ambitions only, as a wedding or the title is already settled in `lines.ts`). Both close
// with `failed` `gone` (given up) or `lost`, as other endings do.
import { TICKS_PER_DAY, type BlowDef, type EntityRow, type SimEvent } from '../core/index.ts';
import { personOf } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { defOf, giveUp, lose } from './ends.ts';
import { openAmbition } from './tables.ts';

const STAYING = new Set(['alive', 'outlaw', 'away']);

/** Each open ambition whose holder is still of the valley. */
function* openRows(ctx: SystemContext): Generator<[EntityRow, EntityRow]> {
  for (const a of ctx.world.entities['ambition'] ?? []) {
    if (!openAmbition(a)) continue;
    const p = personOf(ctx.world, a['person']);
    if (STAYING.has(p?.['status'] as string)) yield [a, p!];
  }
}

/** Whether line `e` is blow `b`: one of its `events`, or a turning point of its `turning` kinds. */
const strikes = (b: BlowDef, e: SimEvent): boolean =>
  b.events.includes(e.type) ||
  (e.type === 'turning.point' && !!b.turning?.includes(e.data?.['kind'] as string));

/** Blow `b` (line `e`): every open ambition of its kinds with no step for `stale` days ends. */
function strike(ctx: SystemContext, b: BlowDef, e: SimEvent): void {
  const since = ctx.world.tick - b.stale * TICKS_PER_DAY;
  for (const [a, p] of [...openRows(ctx)]) {
    const def = defOf(ctx, a);
    if (!def || def.patient || !b.kinds.includes(def.kind)) continue;
    if ((a['moved'] as number) > since) continue;
    giveUp(ctx, a, p, e.id, b.missing);
  }
}

/** `e` fulfilled someone's ambition: a rival wanting the same (same skill) loses it to them. */
function rivalsOf(ctx: SystemContext, e: SimEvent): void {
  const { rivals } = ctx.content.self;
  const winner = e.actors[0] ?? 0;
  const won = (ctx.world.entities['ambition'] ?? []).find(
    (a) => a['person'] === winner && a['end'] === e.id,
  );
  if (!won || !rivals.kinds.includes(defOf(ctx, won)?.kind ?? 'house')) return;
  const mems = new Set(rivals.memories);
  const grudges = new Set(
    (ctx.world.entities['memory'] ?? [])
      .filter((m) => m['about'] === winner && mems.has(m['memory'] as string))
      .map((m) => m['person'] as number),
  );
  for (const [a, p] of [...openRows(ctx)]) {
    if (!grudges.has(p.id) || a['ambition'] !== won['ambition']) continue;
    if (a['skill'] !== won['skill']) continue;
    lose(ctx, a, p, winner, e.id, rivals.why);
  }
}

/** Settles what `fresh` lines strike. */
export function settleBlows(ctx: SystemContext, fresh: readonly SimEvent[]): void {
  for (const e of fresh) {
    if (e.type === 'self.fulfilled') rivalsOf(ctx, e);
    for (const b of ctx.content.self.blows) if (strikes(b, e)) strike(ctx, b, e);
  }
}
