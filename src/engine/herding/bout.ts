// A fight with raiders, beasts from below or the dead as it goes (split from raiders.ts, P8 Slice
// 8): the two sides, who is still up or holding, and what one blow does to a foe.
import type { EntityRow, RngStream } from '../core/index.ts';
import type { SystemContext } from '../sim/index.ts';
import type { Blow } from './blows.ts';
import type { BoutMagic } from './magic.ts';
import { fill } from './raid.ts';

/** The raid as the fight needs it: who, their weapon, their strike per cent, where. */
export interface RaidSide {
  neighbour: string;
  raiders: readonly EntityRow[];
  weapon: string;
  strike: number;
  at: { x: number; y: number };
  cause: number;
  /** Who stands whatever they weigh: a hunter who came to. */
  sworn?: number;
  /** What they are when not a neighbour's raiders: beasts from below (P8 Slice 7). */
  foe?: FoeKind;
}

/** A foe that is not a raider: its fight's line, words (keys as `raids.words`) and fight row's
 * kind; each `counts` as so many and falls to `tough` deep wounds; `harm`, a wound's words. */
export interface FoeKind {
  event: string;
  kind: string;
  words: Readonly<Record<string, string>>;
  counts: number;
  tough: number;
  harm: string;
  /** Deep wounds it carries from fights before, for a great beast. */
  hurt?: number;
  /** A dragon (P8 Slice 9): of the blows that land, how many in 100 its scales turn, and of the
   * mortal ones how many in 100 are its death; it loses heart to wounds, never to numbers. */
  scales?: { hide: number; kills: number };
}

/** The fight as it goes: raiders still up, those still holding, what was said, blows taken. */
export interface Bout {
  side: RaidSide;
  rng: RngStream;
  standers: EntityRow[];
  up: Set<number>;
  holding: Set<number>;
  said: string[];
  hits: { who: EntityRow; b: Blow }[];
  deep: number;
  foe: FoeKind;
  /** Deep wounds taken, by foe still up. */
  hurt: Map<number, number>;
  /** Those who saw it, and what each who chose said of it. */
  seers: EntityRow[];
  told: string[];
  /** The minute it began and the rounds fought. */
  from: number;
  round: number;
  /** What magic has done in it (P8 Slice 8). */
  magic: BoutMagic;
}

export const sevIndex = (ctx: SystemContext, b: Blow): number =>
  ctx.content.health.severities.findIndex((s) => s.id === b.severity);

/** "a deep wound to the arm"; in `words` of its own for a foe without our parts. */
export function woundOf(ctx: SystemContext, b: Blow, words?: string): string {
  const h = ctx.content.health;
  const part = h.parts.find((x) => x.id === b.part)?.name ?? b.part;
  const severity = h.severities.find((s) => s.id === b.severity)?.name ?? b.severity;
  return fill(words ?? ctx.content.raids.words['wound']!, { severity, part });
}

/** One of the foes still up, by the fight's stream; undefined when none is. */
export function oneUp(bout: Bout): EntityRow | undefined {
  if (!bout.up.size) return undefined;
  const id = [...bout.up][bout.rng.int(bout.up.size)];
  return bout.side.raiders.find((x) => x.id === id);
}

/** Blow `b` on foe `target`: a deep or mortal one puts it down once it has had enough of them. */
export function strikeFoe(ctx: SystemContext, bout: Bout, target: EntityRow, b: Blow): void {
  if (sevIndex(ctx, b) < bout.deep && !b.mortal) return;
  target['hurt'] = b.severity;
  const taken = (bout.hurt.get(target.id) ?? 0) + 1;
  bout.hurt.set(target.id, taken);
  const mortal = b.mortal && (!bout.foe.scales || bout.rng.int(100) < bout.foe.scales.kills);
  if (!mortal && taken < bout.foe.tough) return;
  target['state'] = mortal ? 'dead' : 'down';
  bout.up.delete(target.id);
}
