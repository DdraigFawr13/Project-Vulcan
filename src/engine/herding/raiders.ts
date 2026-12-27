// Raiders from a neighbour come in (P8 Slice 5, V-381): those who see them, or muster where they
// were seen at the bell, weigh standing as in any fight (courage.ts); folk who came from the
// raiders' own place never strike them. By turns, up to the raid's `rounds`, each who stands
// strikes a raider still up, and each raider still up strikes one who stands: never a child,
// never anyone down (only those who chose to stand are struck). The raiders break with one in
// `half` of them down, or outnumbered two to one; the valley's side breaks when nobody is left
// standing. A round takes a minute (rounds.ts), and those who come up meanwhile weigh standing too.
// Magic in it is `magic.ts`. One `raid.fought` line cites the raid; wounds cite it.
import { list, type EntityRow, type RngStream } from '../core/index.ts';
import { inMilitia } from '../defence/index.ts';
import { grown } from '../family/index.ts';
import { isDown, wound } from '../health/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { armourOf, blowOn, recordFight } from './blows.ts';
import {
  oneUp,
  sevIndex,
  strikeFoe,
  woundOf,
  type Bout,
  type FoeKind,
  type RaidSide,
} from './bout.ts';
import { castRound, foeStrike, lastResort, noMagic, settleMagic, staunched } from './magic.ts';
import { fill } from './raid.ts';
import { readyToStand, weigh } from './courage.ts';
import { boutOf, deepOf, endBout, inBout, keepBout, takeUpBout } from './rounds.ts';
import { blowLands, loose } from './strike.ts';

/** How a raid fight ended: the raiders `broke` (why), or `won` the field; who of them fell. */
export interface RaidersFought {
  ended: 'broke' | 'won';
  why: string;
  line: number;
  /** Deep wounds each foe has now. */
  hurt: ReadonlyMap<number, number>;
  down: EntityRow[];
  dead: EntityRow[];
  /** How many magic drove off or held fast: out of it on their feet, they carry nothing home and
   * were not put down (P8 Slice 8). */
  off: number;
  /** All who came, fallen or not. */
  party: readonly EntityRow[];
}

/** The fight goes on: ask again next minute (P8 Slice 10, V-440 q2). */
export interface StillFighting {
  ended: 'on';
}

export type { FoeKind, RaidSide } from './bout.ts';

/** Nobody stood: those who keep arms and came, with why each would not (`ran`, '' for none). */
export interface NobodyStood {
  ended: 'none';
  ran: string;
}

const RAIDER = { event: 'raid.fought', kind: 'raid', counts: 1, tough: 1 };

const foeOf = (ctx: SystemContext, side: RaidSide): FoeKind =>
  side.foe ?? { ...RAIDER, words: ctx.content.raids.words, harm: 'was struck by a raider' };

/** Who stands of `seers`, beside those already standing (`beside`), with `up` foes on their feet; those from the raiders' place are named as sparing them, those who keep
 * arms and would not stand (`ran`) with their reasons. */
function standersOf(
  ctx: SystemContext,
  side: RaidSide,
  foe: FoeKind,
  seers: readonly EntityRow[],
  beside: readonly EntityRow[] = [],
  up = side.raiders.length,
) {
  const { world, content } = ctx;
  const w = foe.words;
  const said: string[] = [];
  const able = seers.filter((q) => {
    if (isDown(world, q.id) || !grown(world, content, q) || inBout(world, q.id)) return false;
    if (foe.kind !== RAIDER.kind || q['home'] !== side.neighbour) return true;
    said.push(fill(w['spare']!, { name: q['name'] as string, neighbour: side.neighbour }));
    return false;
  });
  const ready = [...beside, ...able.filter((q) => q.id === side.sworn || readyToStand(ctx, q))];
  const standers: EntityRow[] = [];
  const told: string[] = [];
  const ran: string[] = [];
  for (const q of able) {
    // The courage of a fight counts a few beside you; the rest who are ready face raiders of their own.
    const others = ready.filter((r) => r.id !== q.id).length;
    const spare = Math.max(0, others - content.fight.courage.besideMost);
    const sworn = q.id === side.sworn && { stand: true, why: [w['sworn']!] };
    const choice = sworn || weigh(ctx, q, ready, [], up * foe.counts - spare);
    if (!choice.stand) {
      if (inMilitia(world, content, q))
        ran.push(fill(w['ran']!, { name: q['name'] as string, why: choice.why.join(', ') }));
      continue;
    }
    standers.push(q);
    const words = content.fight.courage.words.stood.replace('{why}', choice.why.join(', '));
    told.push(words.replace('{name}', q['name'] as string));
  }
  return { standers, told: [...told, ...said], ran };
}

/**
 * The raiders of `side` come in where `seers` are: `none` when nobody stands (they take what
 * they came for unopposed). Raider rows' `state` becomes `down` or `dead` as they fall. The first
 * call sets them face to face and each after it fights a round: while it is `on`, call again each
 * minute with any of the foes and whoever sees them then; those not there before may join.
 */
export function fightRaiders(
  ctx: SystemContext,
  rng: RngStream,
  side: RaidSide,
  seers: readonly EntityRow[],
): RaidersFought | NobodyStood | StillFighting {
  const row = side.raiders.map((x) => boutOf(ctx.world, x.id)).find((b) => b);
  if (!row) {
    const foe = foeOf(ctx, side);
    const { standers, told, ran } = standersOf(ctx, side, foe, seers);
    if (!standers.length) return { ended: 'none', ran: list(ran) };
    const bout: Bout = {
      ...{ side, rng, standers, told, foe, said: [], hits: [], seers: [...seers] },
      hurt: new Map(side.raiders.map((x) => [x.id, foe.hurt ?? 0])),
      up: new Set(side.raiders.map((x) => x.id)),
      holding: new Set(standers.map((q) => q.id)),
      ...{ deep: deepOf(ctx), magic: noMagic(), from: ctx.world.tick, round: 0 },
    };
    // They face each other this minute; the first blows fall the next.
    keepBout(ctx, bout);
    return { ended: 'on' };
  }
  const bout = takeUpBout(ctx, rng, row);
  join(ctx, bout, seers);
  const end = fightRound(ctx, bout);
  if (!end) {
    keepBout(ctx, bout);
    return { ended: 'on' };
  }
  endBout(ctx.world, bout.side.raiders[0]!.id);
  return finish(ctx, bout, end);
}

/** Those of `seers` who were not there before weigh standing beside those who still hold. */
function join(ctx: SystemContext, bout: Bout, seers: readonly EntityRow[]): void {
  const come = seers.filter((q) => !bout.seers.some((s) => s.id === q.id));
  if (!come.length) return;
  const holding = bout.standers.filter((q) => bout.holding.has(q.id));
  const { side, foe, up } = bout;
  const { standers, told } = standersOf(ctx, side, foe, come, holding, up.size);
  bout.seers.push(...come);
  bout.standers.push(...standers);
  bout.told.push(...told);
  for (const q of standers) bout.holding.add(q.id);
}

/** One round, and how the fight ended if it did in it. */
function fightRound(ctx: SystemContext, bout: Bout): End | undefined {
  castRound(ctx, bout);
  for (const q of bout.standers) valleyStrikes(ctx, bout, q);
  for (const id of [...bout.up]) raiderStrikes(ctx, bout, id);
  let end = endOf(ctx, bout);
  if (!end) {
    lastResort(ctx, bout);
    end = endOf(ctx, bout);
  }
  bout.round += 1;
  if (end || bout.round < ctx.content.raids.fight.rounds) return end;
  return { ended: 'won', why: bout.foe.words['why.held']! };
}

/** One who stands strikes a raider still up; a deep or mortal blow puts the raider down. */
function valleyStrikes(ctx: SystemContext, bout: Bout, q: EntityRow): void {
  const { content } = ctx;
  const target = bout.holding.has(q.id) ? oneUp(bout) : undefined;
  if (!target) return;
  const mine = loose(ctx, q) ?? content.fight.unarmed;
  if (!blowLands(ctx, bout.rng, q, mine)) return;
  const b = blowOn(ctx, bout.rng, mine, []);
  if (!b) return;
  const words = { name: q['name'] as string, raider: target['name'] as string };
  const { scales } = bout.foe;
  if (scales && bout.rng.int(100) < scales.hide) {
    bout.said.push(fill(bout.foe.words['turned']!, words));
    return;
  }
  bout.said.push(
    fill(bout.foe.words['hit']!, { ...words, wound: woundOf(ctx, b, bout.foe.words['wound.foe']) }),
  );
  strikeFoe(ctx, bout, target, b);
}

/** A raider still up strikes one who still holds (never anyone else); a deep blow breaks them. */
function raiderStrikes(ctx: SystemContext, bout: Bout, id: number): void {
  const { content } = ctx;
  const live = bout.standers.filter((q) => bout.holding.has(q.id));
  if (!live.length) return;
  const q = live[bout.rng.int(live.length)]!;
  if (bout.rng.int(100) >= foeStrike(bout, id)) return;
  const b = blowOn(ctx, bout.rng, bout.side.weapon, armourOf(ctx, q.id, true));
  if (!b) return;
  bout.hits.push({ who: q, b });
  const raider = bout.side.raiders.find((x) => x.id === id)!['name'] as string;
  const name = q['name'] as string;
  bout.said.push(fill(bout.foe.words['struck']!, { raider, name, wound: woundOf(ctx, b) }));
  if (sevIndex(ctx, b) < bout.deep && !b.mortal) return;
  if (!b.mortal && staunched(ctx, bout, q)) return;
  bout.holding.delete(q.id);
  const why = content.fight.break.words.hurt;
  bout.said.push(fill(bout.foe.words['brokeOne']!, { name, why }));
}

interface End {
  ended: 'broke' | 'won';
  why: string;
}

/** How and why the fight ends now, undefined while it goes on. */
function endOf(ctx: SystemContext, bout: Bout): End | undefined {
  const { words: w, counts, tough } = bout.foe;
  const all = bout.side.raiders.length * counts;
  // One hurt but still up counts for less.
  const strength = (id: number) => (counts * (tough - (bout.hurt.get(id) ?? 0))) / tough;
  const up = [...bout.up].reduce((n, id) => n + strength(id), 0);
  const holding = bout.holding.size;
  if (up * ctx.content.raids.fight.half <= all) return { ended: 'broke', why: halfWhy(ctx, bout) };
  if (holding >= 2 * up && !bout.foe.scales) return { ended: 'broke', why: w['why.outnumbered']! };
  return holding ? undefined : { ended: 'won', why: w['why.none']! };
}

/** How many of them magic took out of it on their feet. */
const offOf = ({ magic }: Bout): number => magic.ran.size + magic.held.size;

/** Why half of them are out of it: down, or some of them by magic, on their feet. */
function halfWhy(ctx: SystemContext, bout: Bout): string {
  if (!offOf(bout)) return bout.foe.words['why.half']!;
  const lone = bout.side.raiders.length === 1;
  return ctx.content.fight.magic.words[lone ? 'why.lone' : 'why.gone']!;
}

const capital = (s: string): string => s.replace(/^./, (c) => c.toUpperCase());

/** Writes the fight's line, the wounds, the memories and the fight row. */
function finish(ctx: SystemContext, bout: Bout, end: End): RaidersFought {
  const { content } = ctx;
  const { side, foe, standers, hits, seers } = bout;
  const w = foe.words;
  const off = offOf(bout);
  const broke = (off > 0 && content.fight.magic.words[`broke.${foe.kind}`]) || w['broke']!;
  const tail = end.ended === 'broke' ? fill(broke, { why: end.why }) : w['won']!;
  const fight = capital([...bout.said, tail].join('; '));
  const line = ctx.emit(foe.event, {
    causes: [side.cause].filter((c) => c > 0),
    actors: [...new Set(seers.map((q) => q.id))],
    data: {
      ...{ told: capital(list(bout.told)), fight },
      ...{ neighbour: side.neighbour, ended: end.ended },
    },
  });
  for (const { who, b } of hits)
    wound(ctx, who, { ...b, what: foe.harm, where: 'town', place: 'near' }, [line], b.mortal);
  settleMagic(ctx, bout, line);
  for (const q of standers) addMemory(ctx, q.id, content.wild.folk.memories.fought, line, 0);
  for (const q of seers)
    if (!standers.includes(q)) addMemory(ctx, q.id, content.wild.folk.memories.attack, line, 0);
  const down = side.raiders.filter((x) => x['state'] === 'down');
  const dead = side.raiders.filter((x) => x['state'] === 'dead');
  recordFight(
    ctx,
    { kind: foe.kind, at: side.at, target: 0, foe: 0, sides: standers.map((q) => q.id) },
    { from: bout.from, ended: end.ended, blood: hits.length + down.length + dead.length },
    line,
  );
  return { ...end, line, down, dead, hurt: bout.hurt, off, party: side.raiders };
}
