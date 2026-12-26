// What a famine takes (V-383 q5): days without food weaken the grown-ups; after weeks the weakest
// may die, and some with kin elsewhere go back to them. HARD LIMIT: no child is counted here, so
// none is weakened by hunger or dies of it.
import { pronouns, TICKS_PER_DAY, yearNow, type EntityRow } from '../core/index.ts';
import {
  addEntity,
  alive,
  kinOf,
  ofPerson,
  personOf,
  removeEntity,
  tableOf,
} from '../entity/index.ts';
import { leave, leavingOf } from '../defy/index.ts';
import { grown } from '../family/index.ts';
import { die, isDown } from '../health/index.ts';
import { needOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** Hourly in a famine: each grown-up's hours with an empty belly. */
export function countHours(ctx: SystemContext): void {
  const { world, content } = ctx;
  for (const p of alive(world)) {
    if (!grown(world, content, p)) continue;
    if (((needOf(world, p.id, 'food')?.['value'] as number) ?? 1) > 0) continue;
    const row = ofPerson(world, 'hungry', p.id)[0];
    if (row) row['hours'] = (row['hours'] as number) + 1;
    else addEntity(world, 'hungry', { person: p.id, days: 0, hours: 1 });
  }
}

/** Daily: a day without food is added, a better one takes some off. */
export function countDays(ctx: SystemContext): void {
  const { hours, eases } = ctx.content.famine;
  for (const r of [...tableOf(ctx.world, 'hungry')]) {
    const days = r['days'] as number;
    const without = (r['hours'] as number) >= hours;
    Object.assign(r, { days: without ? days + 1 : Math.max(0, days - eases), hours: 0 });
    const gone = personOf(ctx.world, r['person'] as number)?.['status'] !== 'alive';
    if (gone || !r['days']) removeEntity(ctx.world, 'hungry', r.id);
  }
}

const daysOf = (ctx: SystemContext, p: EntityRow): number =>
  (ofPerson(ctx.world, 'hungry', p.id)[0]?.['days'] as number | undefined) ?? 0;

/** The weakest grown-up long without food: the sick and hurt first, then the oldest. */
function weakest(ctx: SystemContext): EntityRow | undefined {
  const { world, content } = ctx;
  const year = yearNow(world, content);
  const down = (p: EntityRow) => (isDown(world, p.id) ? 1 : 0);
  const age = (p: EntityRow) => year - (p['born'] as number);
  return alive(world)
    .filter((p) => grown(world, content, p) && daysOf(ctx, p) >= content.famine.dies.from)
    .sort((a, b) => down(b) - down(a) || age(b) - age(a) || a.id - b.id)[0];
}

/** Daily: the weakest may die; at most one a day. */
export function starve(ctx: SystemContext, famine: EntityRow): void {
  const p = weakest(ctx);
  const { dies, words } = ctx.content.famine;
  if (!p || !ctx.rng().chance(dies.percent / 100)) return;
  const cause = words['cause']!.replace('{them}', pronouns(p).them).replace(
    '{days}',
    String(daysOf(ctx, p)),
  );
  const low = needOf(ctx.world, p.id, 'food')?.['line'] as number;
  die(ctx, p, cause, [famine['line'] as number, low]);
  famine['dead'] = [...(famine['dead'] as number[]), p.id];
}

/** Every `leaves.every` days one grown-up from elsewhere, with no family here, may go back. */
export function goToKin(ctx: SystemContext, famine: EntityRow): void {
  const { world, content } = ctx;
  const { leaves, words } = content.famine;
  const day = Math.floor((world.tick - (famine['at'] as number)) / TICKS_PER_DAY);
  const left = famine['left'] as number[];
  if (!day || day % leaves.every || left.length >= leaves.most) return;
  const folk = alive(world);
  const p = folk
    .filter(
      (q) =>
        grown(world, content, q) && q['home'] && !isDown(world, q.id) && !leavingOf(world, q.id),
    )
    .filter((q) => daysOf(ctx, q) >= leaves.from && !folk.some((r) => kinOf(world, q, r.id)))
    .sort((a, b) => daysOf(ctx, b) - daysOf(ctx, a) || a.id - b.id)[0];
  if (!p || !ctx.rng().chance(leaves.percent / 100)) return;
  const why = words['left']!.replace('{home}', p['home'] as string);
  leave(ctx, p, undefined, {}, 0, '', {
    ...{ why, line: famine['line'] as number },
  });
  famine['left'] = [...left, p.id];
}
