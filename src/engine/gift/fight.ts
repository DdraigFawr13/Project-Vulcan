// Magic in a fight, the Gifted's side (P8 Slice 8, V-443, docs/MAGIC_IN_THE_FIGHT.md): who has a
// fighting spell ready, when they may use it, what it costs and what comes after. Engine herding
// `magic.ts` asks here as a fight runs and says what the spell does to the foe. Only a grown taught
// Gifted who chose to stand casts (never a child, V-250 q6). Where the Strange ways law welcomes
// the gift and their magic is no secret they cast from the first; else they hold back until
// someone beside them is hurt, a life at stake, which Watch allows. Reaching past their strength
// always leaves the burnt-out's toll. All is told in the fight's own line; `seenFighting` hands it
// to those who saw. The valley may split over it afterwards (`splitHour`).
import {
  countWord,
  pronouns,
  TICKS_PER_DAY,
  type EntityRow,
  type FightSpellDef,
  type RngStream,
} from '../core/index.ts';
import { alive, personOf, tableOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { doHarm, harmOf, type Harm } from './burst.ts';
import { castable, fizzles, left, spend, tire, tired, type Target } from './cast.ts';
import { fearsOf, mayCast, seeCast, viewsOf, waysNow } from './seen.ts';
import { isGifted, rowOf } from './tables.ts';

/** One who could cast in this fight: their gift, and the spell they have ready. */
export interface FightCaster {
  p: EntityRow;
  g: EntityRow;
  /** The spell's id and its name. */
  spell: string;
  name: string;
  def: FightSpellDef;
}

/** The gift of `p` if they are grown and Gifted, taught or not as asked. */
function giftIn(ctx: SystemContext, p: EntityRow, taught: boolean): EntityRow | undefined {
  const g = rowOf(ctx, p.id);
  if (!g || !!g['taught'] !== taught || !isGifted(ctx.content, g['tier'] as string)) return;
  return grown(ctx.world, ctx.content, p) ? g : undefined;
}

/** The fighting spell `p` could cast now: one they know, with a cast left and the rest for it. */
export function fightSpellOf(ctx: SystemContext, p: EntityRow): FightCaster | undefined {
  const { content } = ctx;
  const g = giftIn(ctx, p, true);
  if (!g) return undefined;
  const spells = content.fight.magic.spells;
  const spell = castable(ctx, g, p).find((id) => spells[id] && left(ctx, g, id) > 0);
  if (!spell || tired(ctx, p)) return undefined;
  return casterOf(ctx, p, spell);
}

/** What `p` casts as spell `id`, taken up again in a fight under way (P8 Slice 10). */
export function casterOf(ctx: SystemContext, p: EntityRow, id: string): FightCaster {
  const { abilities, fight } = ctx.content;
  const name = abilities.find((a) => a.id === id)?.name ?? id;
  return {
    p,
    g: rowOf(ctx, p.id)!,
    spell: id,
    name: name.toLowerCase(),
    def: fight.magic.spells[id]!,
  };
}

/** Whether `p`'s magic is no secret and the law welcomes it: they cast from the first blow. */
export function castsOpenly(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const s = content.gift.seen;
  const ways = waysNow(world, content);
  if (ways === s.watch || ways === s.drive) return false;
  return tableOf(world, 'story').some(
    (r) => r['about'] === p.id && content.gift.sheet.tales.includes(r['tale'] as string),
  );
}

/** Whether `p` fears the magic `q` would cast openly beside them (the price of Welcome). */
export const fearsBeside = (ctx: SystemContext, p: EntityRow, q: EntityRow): boolean =>
  !!fightSpellOf(ctx, q) &&
  castsOpenly(ctx, q) &&
  fearsOf(ctx.world, ctx.content, q.id).includes(p.id);

/** A cast in a fight as the Strange ways law and those who see it take it, citing `line`: a life
 * is at stake once someone beside the caster is hurt. */
const inFight = (line: number, life: boolean, more: Partial<Target> = {}): Target => ({
  ...{ run: () => '', cite: line, tell: false, ...more },
  ...(life && { hard: { key: 'fight', need: '', life } }),
});

/** Whether `c` casts now: openly, or with someone beside them hurt; always as the law allows. */
export const castsNow = (ctx: SystemContext, c: FightCaster, hurt: boolean): boolean =>
  (hurt || castsOpenly(ctx, c.p)) && mayCast(ctx, c.p, inFight(0, hurt));

/** `c` casts: the rest and a use spent. `came` false when a dimmed gift fizzled, `first` for the
 * first of this spell they ever cast. */
export function castInFight(ctx: SystemContext, rng: RngStream, c: FightCaster) {
  if (fizzles(ctx, c.p, rng)) {
    tire(ctx, c.g, c.p, c.spell, 1);
    return { came: false, first: false };
  }
  return { came: true, first: spend(ctx, c.g, c.p, c.spell, 1) };
}

/** A gift let loose past its holder's strength: whose, what broke out in words, and its harm. */
export interface Loosed {
  p: EntityRow;
  g: EntityRow;
  school: string;
  /** Reached for by a taught Gifted, else it broke out of an untaught one. */
  reached: boolean;
  what: string;
  harm: Harm;
}

/** `before` broke loose earlier in the fight: its harm waits for the fight's line, so this one
 * falls on something else. */
function loosed(
  ctx: SystemContext,
  p: EntityRow,
  g: EntityRow,
  reached: boolean,
  before: readonly Loosed[],
): Loosed {
  const { content } = ctx;
  const school = g['school'] as string;
  const harm = harmOf(
    ctx,
    p,
    school,
    before.flatMap((l) => l.harm.takes ?? []),
  );
  const what = harm.idle
    ? (content.gift.words['wild'] ?? '').replace('{them}', pronouns(p).them)
    : (content.gift.outburst.schools[school]?.words ?? '');
  return { p, g, school, reached, what, harm };
}

/** `p` reaches past their strength (q3), tired or not: an overcast's rest at once, and its harm
 * for the things near by; undefined for one with no taught gift. */
export function reachInFight(
  ctx: SystemContext,
  p: EntityRow,
  before: readonly Loosed[],
): Loosed | undefined {
  const g = giftIn(ctx, p, true);
  if (!g) return undefined;
  tire(ctx, g, p, 'reach', ctx.content.gift.cast.over);
  return loosed(ctx, p, g, true, before);
}

/** Someone struck down beside untaught `p` may set off their outburst (q4), whether or not they
 * ever broke out before. */
export function burstInFight(
  ctx: SystemContext,
  rng: RngStream,
  p: EntityRow,
  before: readonly Loosed[],
): Loosed | undefined {
  const g = giftIn(ctx, p, false);
  if (!g || rng.int(100) >= ctx.content.gift.outburst.chance) return undefined;
  return loosed(ctx, p, g, false, before);
}

/** The fight's `line` is written: what broke loose does its harm, and one who reached for it
 * takes the toll, always (V-332's one in ten is for overcasts at work). */
export function settleLoosed(ctx: SystemContext, l: Loosed, line: number): void {
  doHarm(ctx, l.p, l.harm, line);
  if (!l.reached) {
    l.g['burst'] = line;
    return;
  }
  addMemory(ctx, l.p.id, ctx.content.gift.cast.toll, line);
  Object.assign(l.g, { over: (l.g['over'] as number) + 1, overLine: line });
}

/** What one Gifted was seen to do in a fight. */
export interface SeenFighting {
  p: EntityRow;
  g: EntityRow;
  /** The spell's id, or the words for what broke loose. */
  spell: string;
  /** Whom it kept standing, 0 for nobody. */
  helps: number;
  meddles: boolean;
  /** Whether someone beside them was hurt when they cast. */
  life: boolean;
}

/** Those who saw it make of it what their people do; those who fought at the caster's side think
 * a little better of them. */
export function seenFighting(
  ctx: SystemContext,
  s: SeenFighting,
  beside: readonly EntityRow[],
  line: number,
): void {
  const { p, g, spell, helps, meddles, life } = s;
  Object.assign(g, { castLine: line, fought: line, foughtAt: ctx.world.tick });
  seeCast(ctx, g, p, spell, inFight(line, life, { helps, meddles }));
  for (const q of beside)
    if (q.id !== p.id) addMemory(ctx, q.id, ctx.content.fight.magic.beside, line, p.id);
}

/** Each hour: a valley where some grown-ups fear one who fought with magic and others think well
 * of them says so, once for each Gifted (q5, the card `magic`). */
export function splitHour(ctx: SystemContext): void {
  const { world, content } = ctx;
  const { days, least } = content.fight.magic.split;
  for (const g of tableOf(world, 'gift')) {
    if (!g['fought'] || g['split']) continue;
    if (world.tick - (g['foughtAt'] as number) > days * TICKS_PER_DAY) continue;
    const p = personOf(world, g['person'] as number);
    if (p?.['status'] !== 'alive') continue;
    const views = viewsOf(world, content, p.id);
    const afraid = fearsOf(world, content, p.id);
    const folk = alive(world).filter((q) => grown(world, content, q));
    const fear = folk.filter((q) => afraid.includes(q.id)).length;
    const well = folk.filter((q) =>
      ['well', 'revere'].includes(views.get(q.id)?.view ?? ''),
    ).length;
    if (fear < least || well < least) continue;
    g['split'] = ctx.emit('gift.split', {
      causes: [g['fought'] as number],
      actors: [p.id],
      data: {
        ...{ name: p['name'] as string },
        ...{ fear: countWord(content, fear), well: countWord(content, well) },
      },
    });
  }
}
