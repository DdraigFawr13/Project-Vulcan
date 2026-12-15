// Signs (P7 Slice 2, V-330 q4). An untaught Gifted's gift leaks out: each hour awake, one in
// `signs.perHours`, `upset.times` as likely in a low mood and `work` times at work of their
// school, a small sign of their school (milk sours, a candle flares). Whoever awake sees them sees
// it (needs `seenBy`); the line is a tale (tales.json `gift-sign`) they hold, and word of it can
// bring a hedge-witch (witch.ts). A child's sign is a tale like any other, never an accusation.
import type { EntityRow } from '../core/index.ts';
import { list } from '../core/index.ts';
import { personOf } from '../entity/index.ts';
import { moodOf, seenBy } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { isGifted } from './tables.ts';

/** How much likelier than usual a sign is this hour. */
function times(ctx: SystemContext, g: EntityRow, p: EntityRow): number {
  const s = ctx.content.gift.signs;
  const mood = (moodOf(ctx.world, p.id)?.['value'] as number | undefined) ?? 0;
  const jobs = ctx.content.gift.jobs[g['school'] as string] ?? [];
  const working = p['doing'] === 'work' && jobs.includes(p['job'] as string);
  return (mood < s.upset.below ? s.upset.times : 1) * (working ? s.work : 1);
}

/** A sign shows, seen by whoever is awake and sees them. */
function sign(
  ctx: SystemContext,
  g: EntityRow,
  p: EntityRow,
  rng: ReturnType<SystemContext['rng']>,
) {
  const { world, content } = ctx;
  const w = content.gift.words;
  const words = content.gift.signs.words[g['school'] as string] ?? [];
  if (!words.length) return;
  const seers = seenBy(world, content, p);
  const name = p['name'] as string;
  const seen = seers.length
    ? (w['saw'] ?? '').replace('{names}', list(seers.map((q) => q['name'] as string)))
    : (w['nobody'] ?? '');
  const line = ctx.emit('gift.sign', {
    causes: [g['line'] as number].filter((l) => l > 0),
    actors: [p.id, ...seers.map((q) => q.id)],
    data: { name, sign: rng.pick(words).replace('{name}', name), seen },
  });
  g['signs'] = (g['signs'] as number) + 1;
  if (seers.length) g['signLine'] = line;
}

/** Each hour: an untaught Gifted awake may show a sign. */
export function signsHour(ctx: SystemContext): void {
  const { world, content } = ctx;
  for (const g of world.entities['gift'] ?? []) {
    if (g['taught'] || !isGifted(content, g['tier'] as string)) continue;
    const p = personOf(world, g['person'] as number);
    if (p?.['status'] !== 'alive' || p['doing'] === 'sleep') continue;
    const rng = ctx.rng();
    if (rng.int(content.gift.signs.perHours) < times(ctx, g, p)) sign(ctx, g, p, rng);
  }
}
