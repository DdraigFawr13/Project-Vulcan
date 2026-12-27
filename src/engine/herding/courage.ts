// Courage (P8 Slice 2, V-376 q1): whether a grown-up stands is their own weighing, never an
// order (V-041). Each reason that holds adds its content weight (fight.json `courage.weights`):
// a bold nature, a weapon in hand, others standing beside them, kin or a friend in danger and good
// spirits for; a timid nature, low spirits, a wound, being outnumbered and an ally whose magic they
// fear (P8 Slice 8) against. At `stand` or
// more they stand, else they run or hide; the line names the `most` biggest reasons for the way
// they chose. No child weighs anything: a child never stands (V-250 q6, q5).
import type { CourageReason, EntityRow } from '../core/index.ts';
import { kinOf, ofPerson } from '../entity/index.ts';
import { inMilitia } from '../defence/index.ts';
import { talkersOf } from '../colony/index.ts';
import { grown } from '../family/index.ts';
import { arrowFor, heldBy, toolOf } from '../goods/index.ts';
import { weaponName } from './blows.ts';
import { openWounds, pronouns } from '../health/index.ts';
import { moodOf } from '../needs/index.ts';
import { fearsBeside, fightSpellOf } from '../gift/index.ts';
import type { SystemContext } from '../sim/index.ts';

interface Reason {
  weight: number;
  word: string;
}

/** What `p` weighed and chose: `why` holds the biggest reasons for the way they chose. */
export interface Weighed {
  stand: boolean;
  why: string[];
}

/** What `p` would fight with: the arrow kind their bow shoots if they hold a bow and arrows
 * (it reaches furthest), else the kind of the first tool of an `armed` kind they hold. */
export function armedWith(ctx: SystemContext, p: EntityRow): string | undefined {
  const { world, content } = ctx;
  const arrow = arrowFor(world, content, p.id);
  if (arrow) return arrow;
  for (const item of heldBy(world, content, p.id)) {
    const kind = toolOf(content, item)?.kind;
    if (kind && content.wild.folk.armed.includes(kind)) return kind;
  }
  return undefined;
}

/** The traits of `p` that are in `list`. */
export const traitsIn = (ctx: SystemContext, p: EntityRow, list: readonly string[]): string[] =>
  ofPerson(ctx.world, 'trait', p.id)
    .filter((t) => list.includes(t['trait'] as string))
    .map((t) => t['trait'] as string);

const toolName = (ctx: SystemContext, kind: string): string => {
  const name = weaponName(ctx.content, kind);
  return `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`;
};

/** The reasons from `p` alone: nature, what they hold, spirits and wounds. */
function ownReasons(ctx: SystemContext, p: EntityRow): Reason[] {
  const { world, content } = ctx;
  const { weights: w, words, high, low } = content.fight.courage;
  const folk = content.wild.folk;
  const out: Reason[] = [];
  const add = (r: CourageReason, word: string) => out.push({ weight: w[r], word });
  const bold = traitsIn(ctx, p, folk.bold)[0];
  if (bold) add('bold', bold);
  const timid = traitsIn(ctx, p, folk.timid)[0];
  if (timid) add('timid', timid);
  const arm = armedWith(ctx, p);
  // A fighting spell they could cast counts as one in hand (P8 Slice 8, V-443).
  const spell = arm ? undefined : fightSpellOf(ctx, p)?.name;
  if (arm) add('armed', words.armed.replace('{weapon}', toolName(ctx, arm)));
  if (spell) add('armed', words.spell.replace('{spell}', spell));
  const mood = moodOf(world, p.id)?.['value'] as number | undefined;
  if (mood !== undefined && mood >= high) add('spirits', words.spirits);
  if (mood !== undefined && mood < low) add('low', words.low);
  if (openWounds(world, p.id).length) add('wounded', words.wounded);
  // P8 Slice 3 (V-378): keeping arms under the Militia law counts strongly for standing.
  if (inMilitia(world, content, p)) add('militia', words.militia);
  return out;
}

const total = (rs: readonly Reason[]): number => rs.reduce((n, r) => n + r.weight, 0);

/** Ready to stand on their own reasons (an ally to others, one who answers the cry): grown, and
 * their nature, weapon, spirits and wounds reach `ready`. */
export const readyToStand = (ctx: SystemContext, p: EntityRow): boolean =>
  grown(ctx.world, ctx.content, p) && total(ownReasons(ctx, p)) >= ctx.content.fight.courage.ready;

/** The biggest reasons `p` has to go to the help of `danger` (one a wolf fell on): what the cry
 * line names beside them. */
export function whyHelp(ctx: SystemContext, p: EntityRow, danger: EntityRow): string[] {
  const c = ctx.content.fight.courage;
  const reasons = ownReasons(ctx, p);
  if (grown(ctx.world, ctx.content, danger) && close(ctx, p, danger))
    reasons.push({
      weight: c.weights.kin,
      word: c.words.kin.replace('{name}', danger['name'] as string),
    });
  return reasons
    .filter((r) => r.weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, c.most)
    .map((r) => r.word);
}

/** Whether `q` is kin to `p` or one they talk with (a friend). */
const close = (ctx: SystemContext, p: EntityRow, q: EntityRow): boolean =>
  kinOf(ctx.world, p, q.id) || talkersOf(ctx.world, ctx.content, p).includes(q.id);

/** What a runner with nothing against them lacked: a weapon, anyone beside them, or enough. */
function shortOf(ctx: SystemContext, p: EntityRow, beside: number): string {
  const words = ctx.content.fight.courage.words;
  if (!armedWith(ctx, p) && !fightSpellOf(ctx, p)) return words.unarmed;
  return (beside ? words.short : words.alone).replace('{them}', pronouns(p).them);
}

/**
 * `p` weighs standing: `allies` are those beside them standing or ready, `danger` the grown-ups
 * the foe threatens, `foes` how many foes they face. A child never stands and names no reason.
 */
export function weigh(
  ctx: SystemContext,
  p: EntityRow,
  allies: readonly EntityRow[],
  danger: readonly EntityRow[],
  foes: number,
): Weighed {
  const { world, content } = ctx;
  const c = content.fight.courage;
  if (!grown(world, content, p)) return { stand: false, why: [c.words.child] };
  const them = pronouns(p).them;
  const reasons = ownReasons(ctx, p);
  const beside = allies.filter((q) => q.id !== p.id).slice(0, c.besideMost);
  for (const q of beside)
    reasons.push({
      weight: c.weights.beside,
      word: c.words.beside.replace('{name}', q['name'] as string).replace('{them}', them),
    });
  const kin = danger.find((q) => q.id !== p.id && grown(world, content, q) && close(ctx, p, q));
  if (kin)
    reasons.push({
      weight: c.weights.kin,
      word: c.words.kin.replace('{name}', kin['name'] as string),
    });
  const feared = allies.find((q) => q.id !== p.id && fearsBeside(ctx, p, q));
  if (feared)
    reasons.push({
      weight: c.weights.feared,
      word: c.words.feared.replace('{name}', feared['name'] as string),
    });
  if (foes > beside.length + 1)
    reasons.push({ weight: c.weights.outnumbered, word: c.words.outnumbered });
  const stand = total(reasons) >= c.stand;
  const why = reasons
    .filter((r) => (stand ? r.weight > 0 : r.weight < 0))
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))
    .slice(0, c.most)
    .map((r) => r.word);
  // Running with nothing against them: name what they lacked.
  if (!stand && !why.length) why.push(shortOf(ctx, p, beside.length));
  return { stand, why };
}

/** Why `p`, standing, breaks now (V-376 q2): an open wound of `break.deep` or worse, or `foes`
 * close on them at `break.outnumbered` to each of their `side`; undefined while they hold. */
export function breaking(
  ctx: SystemContext,
  p: EntityRow,
  foes: number,
  side: number,
): string | undefined {
  const { world, content } = ctx;
  const b = content.fight.break;
  const sevs = content.health.severities.map((s) => s.id);
  const deep = sevs.indexOf(b.deep);
  const fresh = (w: EntityRow) => world.tick - (w['at'] as number) <= b.fresh;
  if (
    openWounds(world, p.id).some((w) => fresh(w) && sevs.indexOf(w['severity'] as string) >= deep)
  )
    return b.words.hurt;
  return foes >= b.outnumbered * Math.max(1, side) ? b.words.outnumbered : undefined;
}
