// Ambitions through life (P6.4, V-146; 6U Slice 5, V-282). One at a time, many in a life: at a
// turn of life (life.ts) a person with none takes one of that turn's that fits them at once;
// otherwise every `ambition.checkDays` days at `chance` per cent one of any turn they have passed;
// never within `waitDays` of the last one ending (q3). Each day an open one is reached (a kind the
// state shows, goals.ts `done`), steps closer (`step`, its `best` and when it `moved`), or, after
// `giveUpDays` with no step and not `patient`, is given up (q2). The elder's seat is lost on the
// `losses`-th time the same person is preferred, a season or more apart (q4). Those who practise
// give a minute in every `every` of their free time to the skill (people `evening.ts`).
import {
  pronouns,
  TICKS_PER_DAY,
  type AmbitionDef,
  type EntityRow,
  type LifeTurn,
} from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { defOf, giveUp, lose, meet } from './ends.ts';
import { GOALS } from './goals.ts';
import { passed } from './life.ts';
import { ambitionOf, ambitionsOf, ambitionText, openAmbition } from './tables.ts';

/** Whether `p` is free to take one: none open, and `waitDays` since the last ended. */
function free(ctx: SystemContext, p: EntityRow): boolean {
  const all = ambitionsOf(ctx.world, p.id);
  if (all.some(openAmbition)) return false;
  const last = Math.max(0, ...all.map((a) => a['ended'] as number));
  return !last || ctx.world.tick - last >= ctx.content.self.ambition.waitDays * TICKS_PER_DAY;
}

/** The entries `p` may take now: of `turn` at a turn of life, else of every turn passed. */
function choices(ctx: SystemContext, p: EntityRow, turn: LifeTurn | undefined) {
  const { world, content, state } = ctx;
  return content.self.ambitions.flatMap((def) => {
    if (turn ? def.when !== turn : !passed(state, p, def.when)) return [];
    const fit = GOALS[def.kind].fit(world, content, def, p);
    return fit ? [{ def, fit }] : [];
  });
}

/** Someone free takes one up: at a turn of life at once, else on a check day by chance. */
export function takeUp(
  ctx: SystemContext,
  p: EntityRow,
  turn: LifeTurn | undefined,
  check: boolean,
): void {
  const { world, content } = ctx;
  if ((!turn && !check) || !free(ctx, p)) return;
  const rng = ctx.rng();
  if (!turn && rng.int(100) >= content.self.ambition.chance) return;
  const open = choices(ctx, p, turn);
  if (!open.length) return;
  const { def, fit } = open[rng.int(open.length)]!;
  const row = {
    ...{ person: p.id, ambition: def.id, skill: fit.skill, about: fit.about },
    ...{ since: world.tick, done: 0, ended: 0, failed: '', moved: world.tick, losses: 0 },
  };
  const best = GOALS[def.kind].step?.(world, content, { id: 0, ...row }, p) ?? 0;
  const text = ambitionText(content, { id: 0, ...row }, pronouns(p).their, world);
  const line = ctx.emit('self.ambition', {
    causes: [p['arrived'] as number],
    actors: [p.id],
    data: { name: p['name'] as string, text, turn: turn ? content.self.turns[turn] : '' },
  });
  addEntity(world, 'ambition', { ...row, best, line });
}

/** The elder's seat: a `passed-over` memory refreshed since the last loss counts one, a season
 * or more after it; the `losses`-th to the same person loses it (V-282 q4). */
function elderLoss(ctx: SystemContext, a: EntityRow, p: EntityRow): void {
  const { world, content, state } = ctx;
  const m = (world.entities['memory'] ?? []).find(
    (r) => r['person'] === p.id && r['memory'] === content.colony.elder.vote.passed,
  );
  const key = `loss#${a.id}`;
  const line = (m?.['line'] as number | undefined) ?? 0;
  if (!m || line <= (state[key] ?? (a['line'] as number))) return;
  if (world.tick - (state[`${key}@`] ?? 0) < content.self.ambition.waitDays * TICKS_PER_DAY) return;
  state[key] = line;
  state[`${key}@`] = world.tick;
  countLoss(ctx, a, p, m['about'] as number, line);
}

/** One more time `winner` was preferred for the elder's seat. */
export function countLoss(
  ctx: SystemContext,
  a: EntityRow,
  p: EntityRow,
  winner: number,
  cause: number,
): void {
  a['losses'] = a['about'] === winner ? (a['losses'] as number) + 1 : 1;
  a['about'] = winner;
  if ((a['losses'] as number) >= ctx.content.self.ambition.losses)
    lose(ctx, a, p, winner, cause, defOf(ctx, a)?.lost ?? '');
}

/** The day's look at `p`'s open ambition: reached, a step closer, or given up. */
export function tend(ctx: SystemContext, p: EntityRow): void {
  const { world, content } = ctx;
  const a = ambitionOf(world, p.id);
  const def: AmbitionDef | undefined = a && defOf(ctx, a);
  if (!a || !def || !openAmbition(a)) return;
  const goal = GOALS[def.kind];
  const cite = goal.done?.(world, content, a, p, def) ?? 0;
  if (cite) return meet(ctx, a, p, cite);
  const step = goal.step?.(world, content, a, p) ?? 0;
  if (step > (a['best'] as number)) Object.assign(a, { best: step, moved: world.tick });
  if (def.kind === 'elder') elderLoss(ctx, a, p);
  if (!openAmbition(a) || def.patient) return;
  if (world.tick - (a['moved'] as number) >= content.self.ambition.giveUpDays * TICKS_PER_DAY)
    giveUp(ctx, a, p, 0);
}
