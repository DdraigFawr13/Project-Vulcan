// The dark side of ale (6B Bundle 5, P6.12, V-188). A `brawl.trait` (hot-tempered) drinker who has
// just had a second cup throws the inn's dice once that evening: at `brawl.chance` per cent they
// come to blows with the nearest other drinker there, both lightly wounded and remembering it, a
// `tavern.brawled` line (a tale of its own). Someone who drank more than `hungOver.after` cups wakes
// hung over: the `hungOver.memory`, and until `hungOver.until` o'clock a minute in `idle` lost at
// work (people mind.ts asks `hungOver`).
import { clockAt, TICKS_PER_DAY, today, type EntityRow } from '../core/index.ts';
import { darkActs, far, ofPerson, entityOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { hurtOf, settleBlows } from '../defy/index.ts';
import { wound } from '../health/index.ts';
import { lawlessFold } from '../log/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { drinkersIn } from './evening.ts';
import { nightOf, tavernName } from './tables.ts';

const hot = (ctx: SystemContext, p: EntityRow): boolean =>
  ofPerson(ctx.world, 'trait', p.id).some((t) => t['trait'] === ctx.content.tavern.brawl.trait);

/** After this hour's cups: a hot-tempered drinker on their second may start a fight. */
export function brawls(ctx: SystemContext, drank: readonly EntityRow[]): void {
  const { world, content } = ctx;
  const b = content.tavern.brawl;
  for (const p of drank) {
    const row = nightOf(world, p.id)!;
    // A drunkard who fights in drink (6E) throws the dice whatever their temper, at their odds.
    const spoiling = darkActs(world, content, p.id).brawl ?? 0;
    if ((row['cups'] as number) < 2 || row['brawled'] || (!hot(ctx, p) && !spoiling)) continue;
    row['brawled'] = 1;
    if (ctx.rng().int(100) >= Math.max(b.chance, spoiling)) continue;
    const other = drinkersIn(ctx)
      .filter((q) => q.id !== p.id && grown(world, content, q))
      .sort((x, y) => far(p, x) - far(p, y) || x.id - y.id)[0];
    if (!other) continue;
    blows(ctx, p, other, [row['line'] as number]);
  }
}

/** `p` and `other` come to blows at the tavern, citing `causes`: both lightly hurt, both remember. */
export function blows(
  ctx: SystemContext,
  p: EntityRow,
  other: EntityRow,
  causes: readonly number[],
): number {
  const b = ctx.content.tavern.brawl;
  const tavern = tavernName(ctx.world);
  const line = ctx.emit('tavern.brawled', {
    causes: causes.filter((l) => l > 0),
    actors: [p.id, other.id],
    data: {
      name: p['name'] as string,
      other: other['name'] as string,
      tavern,
      fold: lawlessFold(ctx.world),
    },
  });
  // A tavern brawl is fists and cups: never a deep wound (6B), but one may come away unhurt.
  const hurts = [hurtOf(ctx, 0), hurtOf(ctx, 0)] as const;
  for (const [x, y, severity] of [
    [p, other, hurts[0]],
    [other, p, hurts[1]],
  ] as const) {
    const rng = ctx.rng();
    const kind = rng.pick(b.kinds);
    const part = rng.pick(b.parts);
    const what = b.what.replace('{other}', y['name'] as string);
    if (severity !== 'none')
      wound(ctx, x, { part, kind, severity, what, where: tavern, place: 'at' }, [line], false);
    addMemory(ctx, x.id, b.memory, line, y.id);
  }
  settleBlows(ctx, line, [p, hurts[0]], [other, hurts[1]]);
  return line;
}

/** Each hour: whoever drank too much last night and is up wakes hung over. */
export function hangovers(ctx: SystemContext): void {
  const { world, content } = ctx;
  const h = content.tavern.hungOver;
  const day = today(world);
  for (const row of world.entities['night'] ?? []) {
    if (row['day'] !== day - 1 || (row['cups'] as number) <= h.after || row['hung']) continue;
    const p = entityOf(world, 'person', row['person'] as number);
    if (!p || p['status'] !== 'alive' || p['doing'] === 'sleep') continue;
    row['hung'] = day * TICKS_PER_DAY + h.until * 60;
    addMemory(ctx, p.id, h.memory, row['line'] as number);
  }
}

/** Whether `p` loses this minute at work to a hangover. */
export function hungOver(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const row = nightOf(world, p.id);
  if (!row || world.tick >= (row['hung'] as number)) return false;
  if (clockAt(world.tick, content.calendar).hour >= content.tavern.hungOver.until) return false;
  return (world.tick + p.id) % content.tavern.hungOver.idle === 0;
}
