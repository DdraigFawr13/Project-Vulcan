// Waking a gift by long study (P7 Slice 1, THE_GIFT.md defaults, awakenings.json): each day
// someone reads at the schoolroom counts on their gift row; once they have read on the
// awakening's `afterDays` days, on each month's first day their gift may wake (`monthlyChance`)
// up to `maxFromTier`, with a line citing the book. A kept old thing wakes one too (cunning relicost.ts).
import { clockAt, today, type EntityRow } from '../core/index.ts';
import { personOf } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { bookName, READ } from '../teach/index.ts';
import { schoolFor } from './roll.ts';
import { rankOf } from './tables.ts';

/** Each hour: a day of study for each reader whose gift could still wake. */
export function studyHour(ctx: SystemContext): void {
  const { world, content } = ctx;
  const a = content.awakenings.find((x) => x.id === content.gift.study.awakening);
  if (!a) return;
  const most = rankOf(content, a.maxFromTier);
  const day = today(world) + 1;
  for (const g of world.entities['gift'] ?? []) {
    if (rankOf(content, g['tier'] as string) >= most || g['studyDay'] === day) continue;
    const p = personOf(world, g['person'] as number);
    if (!p || p['status'] !== 'alive' || p['job'] !== READ) continue;
    Object.assign(g, { study: (g['study'] as number) + 1, studyDay: day, book: p['target'] });
  }
}

function wake(ctx: SystemContext, g: EntityRow, p: EntityRow, tier: string): void {
  const { world, content } = ctx;
  const book = (world.entities['book'] ?? []).find((b) => b.id === g['book']);
  wakeGift(ctx, g, p, tier, 'study', (school) =>
    ctx.emit('gift.awoke', {
      causes: [(book?.['line'] as number) ?? 0].filter((l) => l > 0),
      actors: [p.id],
      data: {
        name: p['name'] as string,
        book: book ? bookName(world, content, book) : 'a book',
        school,
      },
    }),
  );
}

/** A gift woken in `p` up to `tier` (long study, a kept old thing): a school by their race,
 * the line `say` emits for the school's name, power within the tier. */
export function wakeGift(
  ctx: SystemContext,
  g: EntityRow,
  p: EntityRow,
  tier: string,
  why: string,
  say: (school: string) => number,
): void {
  const { content } = ctx;
  const race = content.races.find((r) => r.id === p['race']);
  const def = content.tiers.find((t) => t.id === tier);
  if (!race || !def) return;
  const rng = ctx.rng();
  const school = schoolFor(rng, content, race, [], undefined);
  const line = say((content.schools.find((s) => s.id === school)?.name ?? school).toLowerCase());
  const power = rng.between(def.minPower, def.maxPower);
  Object.assign(g, { tier, school, power, line, why });
}

/** On a month's first day: long readers whose gift wakes. */
export function wakeMonth(ctx: SystemContext): void {
  const { world, content } = ctx;
  const a = content.awakenings.find((x) => x.id === content.gift.study.awakening);
  if (!a || clockAt(world.tick, content.calendar).day !== 1) return;
  const most = rankOf(content, a.maxFromTier);
  for (const g of world.entities['gift'] ?? []) {
    if ((g['study'] as number) < a.afterDays || rankOf(content, g['tier'] as string) >= most)
      continue;
    const p = personOf(world, g['person'] as number);
    if (p?.['status'] === 'alive' && ctx.rng().chance(a.monthlyChance))
      wake(ctx, g, p, a.maxFromTier);
  }
}
