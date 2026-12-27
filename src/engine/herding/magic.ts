// Magic in a fight, what it does (P8 Slice 8, V-443, docs/MAGIC_IN_THE_FIGHT.md). At the start of a
// round each Gifted who stands and has a fighting spell ready casts it beside their own blow
// (`castRound`; engine gift `fight.ts` says who may and when). Once a fight, losing it, a taught
// Gifted reaches past their strength (`lastResort`: half their side broken, or kin or a friend
// down), and one struck down beside an untaught Gifted may set off their outburst: about half the
// foes still up are driven off, and the things near by take the harm, never people. Nothing here
// writes a line: it is said in the fight's, and once that is written `settleMagic` does the harm,
// takes the toll and tells those who saw. Dials and words: fight.json `magic`.
import { countWord, list, pronouns, type EntityRow } from '../core/index.ts';
import { strayFlame } from '../blaze/index.ts';
import { talkersOf } from '../colony/index.ts';
import { kinOf } from '../entity/index.ts';
import {
  burstInFight,
  castInFight,
  castsNow,
  fightSpellOf,
  reachInFight,
  seenFighting,
  settleLoosed,
  type FightCaster,
  type Loosed,
} from '../gift/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { blowOn } from './blows.ts';
import { oneUp, strikeFoe, woundOf, type Bout } from './bout.ts';
import { fill } from './raid.ts';

/** One Gifted's casts in a fight: whom it kept standing, whether someone was hurt by then. */
interface Cast {
  c: FightCaster;
  helps: number;
  life: boolean;
  /** It turned a mind (falter), which leaves those who saw it uneasy. */
  meddled: boolean;
  /** The round it was last cast in, and the foe it was cast at (none: 0), for the map. */
  round: number;
  on: number;
}

/** What magic has done in a fight so far. `slipped`, `gust` and `staunch` last a round. */
export interface BoutMagic {
  /** Foes that keep their feet but fight no more: driven off, or held fast. */
  ran: Set<number>;
  held: Set<number>;
  slipped: Set<number>;
  /** Of the blows that would land, how many in 100 do. */
  gust: number;
  staunch: Cast[];
  casts: Cast[];
  loosed: Loosed[];
  /** Standers who had broken by the end of the last round. */
  broken: number;
}

export const noMagic = (): BoutMagic => ({
  ...{ ran: new Set(), held: new Set(), slipped: new Set(), gust: 100, staunch: [] },
  ...{ casts: [], loosed: [], broken: 0 },
});

type Say = (key: string, more?: Record<string, string>) => string;

/** The words of fight.json `magic` about `p`. */
const sayer =
  (ctx: SystemContext, p: EntityRow): Say =>
  (key, more = {}) =>
    fill(ctx.content.fight.magic.words[key] ?? '', {
      ...{ name: p['name'] as string, ...pronouns(p), ...more },
    });

const nameOf = (x: EntityRow): string => x['name'] as string;

/** Takes a foe out of the fight on its feet. */
function out(bout: Bout, foe: EntityRow, how: 'ran' | 'held'): void {
  bout.up.delete(foe.id);
  bout.magic[how].add(foe.id);
}

/** A flame lash: a burn from a few steps off, and what fire does to this kind of foe. */
function burn(ctx: SystemContext, bout: Bout, cast: Cast, say: Say): [string, boolean] {
  const { c } = cast;
  const foe = oneUp(bout)!;
  cast.on = foe.id;
  const words = { foe: nameOf(foe) };
  const b =
    bout.rng.int(100) < (c.def.chance ?? 100)
      ? blowOn(ctx, bout.rng, c.def.weapon ?? '', [])
      : undefined;
  if (!b) return [say('burn.miss'), false];
  const fire = ctx.content.fight.magic.foes[bout.foe.kind]?.fire;
  // A great beast is only wounded by it, like any blow.
  if (fire && bout.foe.tough === 1) {
    if (fire === 'runs') out(bout, foe, 'ran');
    else {
      foe['state'] = 'down';
      bout.up.delete(foe.id);
    }
    return [say(`burn.${fire}`, words), true];
  }
  strikeFoe(ctx, bout, foe, b);
  return [say('burn', { ...words, wound: woundOf(ctx, b) }), true];
}

/** One try to take a foe out of the fight: a great beast is that much harder to hold or turn. */
function turn(bout: Bout, cast: Cast, say: Say, how: 'ran' | 'held'): [string, boolean] {
  const { c } = cast;
  const foe = oneUp(bout)!;
  cast.on = foe.id;
  const does = c.def.does;
  if (bout.rng.int(100 * bout.foe.tough) >= (c.def.chance ?? 100))
    return [say(`${does}.miss`, { foe: nameOf(foe) }), false];
  out(bout, foe, how);
  return [say(does, { foe: nameOf(foe) }), true];
}

/** Up to `foes` of them lose their feet and cannot strike this round. */
function slip(bout: Bout, cast: Cast, say: Say): [string, boolean] {
  const { c } = cast;
  const { slipped } = bout.magic;
  const left = [...bout.up].filter((id) => !slipped.has(id));
  for (let n = c.def.foes ?? 1; n > 0 && left.length; n -= 1)
    slipped.add(left.splice(bout.rng.int(left.length), 1)[0]!);
  const fell = bout.side.raiders.filter((x) => slipped.has(x.id));
  cast.on = fell[0]?.id ?? 0;
  const names = fell.map(nameOf);
  return [say('slip', { foe: list(names) }), false];
}

/** What `cast` does now: its words, and whether they are worth telling every time. */
function effect(ctx: SystemContext, bout: Bout, cast: Cast, say: Say): [string, boolean] {
  const { c } = cast;
  switch (c.def.does) {
    case 'burn':
      return burn(ctx, bout, cast, say);
    case 'slip':
      return slip(bout, cast, say);
    case 'hold':
      return turn(bout, cast, say, 'held');
    case 'falter':
      return turn(bout, cast, say, 'ran');
    case 'gust':
      bout.magic.gust = c.def.chance ?? 100;
      return [say('gust'), false];
    case 'staunch':
      bout.magic.staunch.push(cast);
      return [say('staunch'), false];
  }
}

/** The spell `p` casts this round, if they still hold, have one that works on this foe and the leave
 * for it; `life` when someone beside them is hurt. */
function readyIn(ctx: SystemContext, bout: Bout, p: EntityRow) {
  if (!bout.holding.has(p.id)) return undefined;
  const c = fightSpellOf(ctx, p);
  const not = ctx.content.fight.magic.foes[bout.foe.kind]?.not ?? [];
  if (!c || not.includes(c.spell)) return undefined;
  const life = bout.hits.some((h) => h.who.id !== p.id);
  return castsNow(ctx, c, life) ? { c, life } : undefined;
}

/** The start of a round: each Gifted still holding casts, if they have the spell, the rest and the
 * leave for it. A spell is told the first time each casts it here, then only when it did something. */
export function castRound(ctx: SystemContext, bout: Bout): void {
  const m = bout.magic;
  Object.assign(m, { gust: 100, staunch: [], slipped: new Set() });
  for (const p of bout.standers) {
    const ready = bout.up.size ? readyIn(ctx, bout, p) : undefined;
    if (!ready) continue;
    const { c, life } = ready;
    const say = sayer(ctx, p);
    const { came, first } = castInFight(ctx, bout.rng, c);
    if (!came) {
      bout.said.push(say('fizzle', { spell: c.name }));
      continue;
    }
    const before = m.casts.find((x) => x.c.p.id === p.id);
    const cast = before ?? { c, helps: 0, life, meddled: false, round: 0, on: 0 };
    Object.assign(cast, { round: bout.round, on: 0 });
    if (!before) m.casts.push(cast);
    const [words, tell] = effect(ctx, bout, cast, say);
    if (tell && c.def.meddles) cast.meddled = true;
    if (!before || tell) bout.said.push(words + (first ? say('first') : ''));
  }
}

/** Whether blows of foe `id` come to nothing this round (slipped); else the share that lands. */
export const foeStrike = (bout: Bout, id: number): number =>
  bout.magic.slipped.has(id) ? 0 : Math.floor((bout.side.strike * bout.magic.gust) / 100);

/** A deep cut that would break `q` is staunched by one beside them who cast it this round: they
 * hold, and true is returned. */
export function staunched(ctx: SystemContext, bout: Bout, q: EntityRow): boolean {
  const i = bout.magic.staunch.findIndex((x) => x.c.p.id !== q.id && bout.holding.has(x.c.p.id));
  if (i < 0) return false;
  const [cast] = bout.magic.staunch.splice(i, 1);
  cast!.helps = q.id;
  bout.said.push(sayer(ctx, cast!.c.p)('staunch.saved', { foe: nameOf(q) }));
  return true;
}

/** What broke loose drives off half the foes still up; an odd one by a coin. */
function letLoose(ctx: SystemContext, bout: Bout, l: Loosed): void {
  const { up, rng, magic } = bout;
  const [last] = bout.side.raiders;
  let n = up.size >> 1;
  if (up.size % 2) n += rng.int(2);
  for (let i = 0; i < n; i += 1) out(bout, oneUp(bout)!, 'ran');
  magic.loosed.push(l);
  const say = sayer(ctx, l.p);
  const lone = bout.side.raiders.length === 1 ? 'gone.lone' : 'gone.one';
  const gone = n === 0 ? 'gone.none' : n === 1 ? lone : 'gone.many';
  bout.said.push(
    say(l.reached ? 'reach' : 'burst', {
      ...{ what: l.what, did: l.harm.did },
      gone: say(gone, { n: countWord(ctx.content, n), foe: nameOf(last!) }),
    }),
  );
}

/** Whether `p` holds one of `q` dear: kin, or one they talk with. */
const dear = (ctx: SystemContext, p: EntityRow, q: EntityRow): boolean =>
  kinOf(ctx.world, p, q.id) || talkersOf(ctx.world, ctx.content, p).includes(q.id);

/** The end of a round of a fight not yet decided: someone struck down may set off an untaught
 * Gifted beside them; then one taught may reach past their strength. Each once a fight. */
export function lastResort(ctx: SystemContext, bout: Bout): void {
  const m = bout.magic;
  const holding = bout.standers.filter((q) => bout.holding.has(q.id));
  const broken = bout.standers.filter((q) => !bout.holding.has(q.id));
  const struck = broken.length > m.broken;
  m.broken = broken.length;
  if (struck && !m.loosed.some((l) => !l.reached))
    for (const p of holding) {
      const l = burstInFight(ctx, bout.rng, p, m.loosed);
      if (!l) continue;
      letLoose(ctx, bout, l);
      break;
    }
  if (!broken.length || !bout.up.size || m.loosed.some((l) => l.reached)) return;
  const half = holding.length * 2 <= bout.standers.length;
  for (const p of holding) {
    if (!half && !broken.some((q) => dear(ctx, p, q))) continue;
    const l = reachInFight(ctx, p, m.loosed);
    if (l) return letLoose(ctx, bout, l);
  }
}

/** The fight's `line` is written: the harm done, the toll taken, a flame perhaps gone astray, and
 * those who saw told; one who both cast and reached is told of once, for the reach. */
export function settleMagic(ctx: SystemContext, bout: Bout, line: number): void {
  const m = bout.magic;
  for (const l of m.loosed) {
    settleLoosed(ctx, l, line);
    const did = m.casts.find((x) => x.c.p.id === l.p.id);
    const spell = ctx.content.fight.magic.reach[l.school] ?? l.school;
    const seen = { helps: did?.helps ?? 0, meddles: !!did?.meddled, life: true };
    seenFighting(ctx, { p: l.p, g: l.g, spell, ...seen }, bout.standers, line);
  }
  for (const { c, ...how } of m.casts) {
    if (m.loosed.some((l) => l.p.id === c.p.id)) stray(ctx, c, bout.side.at, line);
    else told(ctx, c, how, bout.standers, bout.side.at, line);
  }
}

/** A flame lash cast at `at` may light dry thatch near by. */
function stray(ctx: SystemContext, c: FightCaster, at: { x: number; y: number }, line: number) {
  if (c.def.does === 'burn') strayFlame(ctx, at, ctx.content.fight.magic.spark, c.p.id, line);
}

/** One Gifted's casts once their fight's `line` is written: a flame may light dry thatch near by,
 * and those who saw make of it what they will. */
export function told(
  ctx: SystemContext,
  c: FightCaster,
  how: Omit<Cast, 'c'>,
  beside: readonly EntityRow[],
  at: { x: number; y: number },
  line: number,
): void {
  stray(ctx, c, at, line);
  const { p, g, spell } = c;
  const { helps, life, meddled: meddles } = how;
  seenFighting(ctx, { p, g, spell, helps, life, meddles }, beside, line);
}

/** A lone try told as `told` tells a cast; one that would not come was seen by nobody. */
export function toldLone(
  ctx: SystemContext,
  t: LoneTry,
  beside: readonly EntityRow[],
  at: { x: number; y: number },
  line: number,
): void {
  if (t.fizzled) return;
  const how = { helps: 0, life: t.life, meddled: t.off && !!t.c.def.meddles, round: 0, on: 0 };
  told(ctx, t.c, how, beside, at, line);
}

/** The one extra try of a small spell to drive off a wolf or a lone outlaw. */
export interface LoneTry {
  c: FightCaster;
  /** Whether it did; a flame lash leaves its burn. */
  off: boolean;
  first: boolean;
  life: boolean;
  /** Said when it came to nothing for want of the gift. */
  fizzled: boolean;
}

/** The first of `standers` who may cast now tries once; `hurt` when someone beside them is. */
export function loneTry(
  ctx: SystemContext,
  rng: Bout['rng'],
  standers: readonly EntityRow[],
  hurt: boolean,
): LoneTry | undefined {
  for (const p of standers) {
    const c = fightSpellOf(ctx, p);
    if (!c || !castsNow(ctx, c, hurt)) continue;
    const { came, first } = castInFight(ctx, rng, c);
    const { lone } = ctx.content.fight.magic;
    const chance = c.def.does === 'burn' ? (c.def.chance ?? lone) : lone;
    return { c, off: came && rng.int(100) < chance, first, life: hurt, fizzled: !came };
  }
  return undefined;
}

/** The words of a lone try, `key` its place in fight.json `magic.words`. */
export function loneWords(
  ctx: SystemContext,
  t: LoneTry,
  key: string,
  more: Record<string, string> = {},
): string {
  const say = sayer(ctx, t.c.p);
  const spell = t.c.name;
  return say(t.fizzled ? 'fizzle' : key, { spell, ...more }) + (t.first ? say('first') : '');
}
