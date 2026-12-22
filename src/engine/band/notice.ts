// Who hears of the valley (Phase 8P Slice 4, V-399). Each day at `draw.hour` every neighbour and
// reason throws its own die, always as many throws from a stream of their own, so the same dice
// fall whatever the laws; the laws only move each pair's chance. The day's chance is the month's
// (odds.ts) over its days, scaled by the Strangers law and shared out by weight: a reason on the
// neighbour's record, wandering, or a reason a law opens, by nearness, regard and what the other
// laws say (abroad.ts). The first pair to hit sends someone (come.ts). A pair that would have hit
// but for a law is put off: at most one line a season says so, citing the law.
import {
  clockAt,
  streamFor,
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { hallOf } from '../build/index.ts';
import { addEntity, people, tableOf, type Schemas } from '../entity/index.ts';
import { neighboursOf, type Neighbour } from '../region/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { bearing, HEARD_TABLES, hearLaws, heardLaws, lawKeep, type Heard } from './abroad.ts';
import { drawGroup } from './band.ts';
import { come, strangerAbout } from './come.ts';
import { oddsOf } from './odds.ts';
import { quietReason } from './road.ts';
import { namesOf } from './verdict.ts';

export const NOTICE_TABLES: Schemas = {
  ...HEARD_TABLES,
  /** When someone last came from a neighbour for a reason by the daily dice. */
  caller: { place: 'text', reason: 'text', at: 'int' },
};

const MILLION = 1_000_000;
const WANDER = 'wander';

/** A neighbour and a reason someone there may have. */
export interface Pair {
  n: Neighbour;
  kind: string;
  /** Its weight before the laws: by the record, nearness and regard. */
  w: number;
  /** A reason only a law opens. */
  opened: boolean;
}

/** Every reason that may throw: those a record can give, wandering, those a law can open. */
export function kindsThrown(content: EngineContent): { kind: string; opened: boolean }[] {
  const { reasons, kinds, notice } = content.strangers;
  const recorded = new Set(Object.values(reasons));
  const opens = new Set(notice.laws.flatMap((r) => r.opens ?? []));
  return kinds
    .filter((k) => recorded.has(k.id) || k.id === WANDER || opens.has(k.id))
    .map((k) => ({ kind: k.id, opened: opens.has(k.id) }));
}

/** Every neighbour by every reason, in content order, with its weight before the laws. */
export function pairsOf(world: WorldState, content: EngineContent): Pair[] {
  const d = content.strangers.notice;
  const kinds = kindsThrown(content);
  return neighboursOf(world.seed, content).flatMap((n) => {
    // How the village thinks of the colony (the asks' `regard` rows, read as data).
    const row = tableOf(world, 'regard').find((r) => r['place'] === n.name);
    const start = content.asks.regard.start;
    const cold = ((row?.['cold'] as number | undefined) ?? 0) > world.tick ? d.cold / 100 : 1;
    const regard = (((row?.['regard'] as number | undefined) ?? start) / start) * cold;
    return kinds.map(({ kind, opened }) => {
      const recorded = n.reasons.some((r) => r.kind === kind);
      const quiet = kind === WANDER ? (n.reasons.length ? d.wander : d.alone) : 0;
      const weight = recorded ? d.record : opened ? d.opened : quiet;
      return { n, kind, opened, w: (weight * d.near * regard) / n.days };
    });
  });
}

/** Each pair's chance in a million today under the laws heard (`now`), and under none (`plain`). */
export function chancesOf(
  pairs: readonly Pair[],
  laws: readonly Heard[],
  law: string,
  percent: number,
  rests: (p: Pair) => boolean,
): { now: number; plain: number }[] {
  const gate = laws.filter((h) => h.def.law === law);
  const others = laws.filter((h) => h.def.law !== law);
  const by = (some: readonly Heard[], kind: string) =>
    some.reduce((n, h) => (n * bearing(h.def, kind)) / 100, 1);
  const base = pairs.reduce((n, p) => n + (p.opened ? 0 : p.w), 0);
  const who = pairs.map((p) =>
    rests(p) || (p.opened && !others.some((h) => h.def.opens === p.kind))
      ? 0
      : p.w * by(others, p.kind),
  );
  const all = who.reduce((n, w) => n + w, 0);
  const day = percent * (MILLION / 100);
  return pairs.map((p, k) => ({
    now: all ? ((day * who[k]!) / all) * by(gate, p.kind) : 0,
    plain: p.opened || rests(p) || !base ? 0 : (day * p.w) / base,
  }));
}

/** Whether anyone may set out today: the pass open, the first not before the hall (V-331), one
 * group at a time, `gap` days apart. */
function open(ctx: SystemContext, shut: boolean): boolean {
  const { world, content, state } = ctx;
  const { draw, notice } = content.strangers;
  if (shut || strangerAbout(world)) return false;
  if (!state['first'] && draw.first.hall && !hallOf(world)) return false;
  return !state['came'] || world.tick - state['came'] >= notice.gap * TICKS_PER_DAY;
}

const callerOf = (world: WorldState, p: Pair): EntityRow | undefined =>
  tableOf(world, 'caller').find((c) => c['place'] === p.n.name && c['reason'] === p.kind);

/** Each day at the hour: the dice fall, and whoever hit first sets out. */
export function noticeDay(ctx: SystemContext, shut: boolean): void {
  const { world, content, state } = ctx;
  const d = content.strangers;
  const c = clockAt(world.tick, content.calendar);
  if (c.hour !== d.draw.hour || c.minute !== 0) return;
  const pairs = pairsOf(world, content);
  if (!pairs.length) return;
  hearLaws(world, content);
  const dice = streamFor(world, 'notice');
  const thrown = pairs.map(() => dice.int(MILLION));
  if (!open(ctx, shut)) return;
  const laws = heardLaws(world, content);
  const rests = (p: Pair) => {
    const last = callerOf(world, p)?.['at'] as number | undefined;
    return last !== undefined && world.tick - last < d.notice.rest * TICKS_PER_DAY;
  };
  const percent = oddsOf(ctx).percent / content.calendar.daysPerMonth;
  const chances = chancesOf(pairs, laws, d.law, percent, rests);
  const hit = pairs.findIndex((_, k) => thrown[k]! < chances[k]!.now);
  if (hit < 0) {
    const off = pairs.find((p, k) => thrown[k]! < chances[k]!.plain && lawKeep(laws, p.kind));
    if (off) keptAway(ctx, off, laws);
    return;
  }
  const p = pairs[hit]!;
  const reason = p.n.reasons.find((r) => r.kind === p.kind);
  const quiet = p.kind === WANDER ? quietReason(world) : { kind: p.kind, line: '' };
  if (!come(ctx, ctx.rng(), p.n, { reason: reason ?? quiet })) return;
  state['first'] = 1;
  const row = callerOf(world, p);
  if (row) row['at'] = world.tick;
  else addEntity(world, 'caller', { place: p.n.name, reason: p.kind, at: world.tick });
}

/** Those a law put off, once a season: a line at the pass, citing the law. */
function keptAway(ctx: SystemContext, p: Pair, laws: readonly Heard[]): void {
  const { world, content, state } = ctx;
  const law = lawKeep(laws, p.kind)!;
  const { year, season } = clockAt(world.tick, content.calendar);
  const now = year * content.calendar.seasons.length + season + 1;
  if (state['kept'] === now) return;
  state['kept'] = now;
  const taken = people(world).map((q) => q['name'] as string);
  const home = { name: p.n.name, culture: p.n.culture, days: p.n.days, dir: p.n.dir };
  const group = drawGroup(ctx.rng(), content, home, taken);
  ctx.emit('people.keptAway', {
    causes: [law.line],
    data: {
      word: law.keeps,
      count: group.length > 1 ? 'two' : 'one',
      names: namesOf(group.map((q) => ({ id: 0, name: q.name, home: p.n.name }))),
      words: content.strangers.kinds.find((k) => k.id === p.kind)!.words,
    },
  });
}
