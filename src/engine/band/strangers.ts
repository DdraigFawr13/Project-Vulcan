// Strangers (P5.9, V-117, V-118, V-028). Each month there is a chance someone comes from one of
// the valley's neighbours, drawn by food in the store, a free bed and the colony's name, a third
// as often in winter; the first comes by the same odds once the valley has a hall (V-331), so
// each valley's own building and stores set its day, not the calendar. They come with a reason from
// that place's record (region/record.ts) and walk in from its side of the map to the green, where
// the band speaks for or against them (verdict.ts). Nobody is placed or admitted by the player
// (V-041): the Strangers law only settles a split. All numbers are content (strangers.json).
import { expose, illDef } from '../health/index.ts';
import {
  heldTownPath,
  clockAt,
  list,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { bedSpot, hallOf, houseAt, mainOf, piecesOf } from '../build/index.ts';
import { isWinter } from '../law/index.ts';
import { foodDays, putOn } from '../goods/index.ts';
import { neighboursOf, type Neighbour } from '../region/index.ts';
import type { RngStream } from '../core/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { bringKnown, drawStranger, knownOf } from './band.ts';
import { comeOnPath } from './onpath.ts';
import { addPerson } from './row.ts';
import { drawSmithing } from './smithing.ts';
import { stepAlong } from './walk.ts';
import { decide, namesOf } from './verdict.ts';
import { famePercent, fameWords, quietReason, roadOf } from './road.ts';
import { edgeSpot, toGreen } from './edge.ts';
import { people, alive } from '../entity/index.ts';
import { passShut } from '../weather/index.ts';

const strangersOf = (world: WorldState) => people(world).filter((p) => p['status'] === 'stranger');

/** Free beds where a newcomer would sleep (the band's houses, not anyone's home), and whether a
 * bedroll would find floor there. */
export function freeBeds(world: WorldState, content: EngineContent) {
  const beds = piecesOf(world, 'bed').filter((b) => {
    const h = houseAt(world, b['x'] as number, b['y'] as number);
    return (
      !b['owner'] &&
      h?.['state'] === 'built' &&
      !h['sick'] &&
      !h['inn'] &&
      !mainOf(world, h)['owner']
    );
  }).length;
  // As someone with no home (-1): floor anywhere but in another's home.
  return { beds, floor: !!bedSpot(world, content, undefined, [], -1) };
}

/** This month's chance of a stranger, in percent, with what goes into it. */
export function oddsOf(ctx: SystemContext) {
  const { world, content, state } = ctx;
  const d = content.strangers.draw;
  const mouths = alive(world).length;
  const { food, days } = foodDays(world, content, mouths);
  const step = d.food.find((f) => days >= f.days) ?? d.food.at(-1)!;
  const { beds, floor } = freeBeds(world, content);
  // Neighbours on record draw `base` by the food to spare; the valley's songs and bynames carry
  // further, whatever the store holds (road.ts).
  const fame = famePercent(world, content);
  const near = neighboursOf(world.seed, content).length ? d.base : 0;
  let pct = (near * step.rate) / 100 + fame;
  if (!beds && !floor) pct = (pct * d.noBed) / 100;
  pct += d.name * (state['stayed'] ?? 0);
  // A town path that draws pilgrims (6E Slice 6 part 2): its `draw` more a month.
  pct += heldTownPath(world, content)?.def.draw ?? 0;
  if (isWinter(world, content)) pct = (pct * d.winter) / 100;
  return { percent: Math.floor(pct), food, days, mouths, beds, floor, fame };
}

const COUNT = ['nobody', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

/** The line that a stranger was drawn by the store, the beds and the colony's name. */
function drawnBy(ctx: SystemContext, from: number[]): number {
  const { world, content } = ctx;
  const s = content.strangers;
  const odds = oddsOf(ctx);
  const spare = odds.days >= (s.draw.food[1]?.days ?? 0);
  const where = world.entities['house']?.some((h) => h['hall']) ? 'The hall' : 'The first house';
  return ctx.emit('people.drawn', {
    causes: from,
    data: {
      spare: spare ? 'food to spare' : 'little food to spare',
      food: odds.food,
      days: odds.days,
      mouths: COUNT[odds.mouths] ?? String(odds.mouths),
      beds: odds.beds
        ? ` ${where} has ${COUNT[odds.beds] ?? odds.beds} free bed${odds.beds > 1 ? 's' : ''}.`
        : odds.floor
          ? ` ${where} has floor for a bedroll.`
          : '',
    },
  });
}

/** One stranger, or a couple (`strangers.couple` in 100). */
function drawGroup(
  rng: RngStream,
  content: EngineContent,
  home: Parameters<typeof drawStranger>[2],
  taken: string[],
) {
  const a = drawStranger(rng, content, home, taken);
  if (rng.int(100) >= content.strangers.couple) return [a];
  return [a, drawStranger(rng, content, home, [...taken, a.name], a.sex === 'f' ? 'm' : 'f')];
}

/** Why someone comes: a lean's trade (6U Slice 3), the market (6D Slice 6), else one of the
 * place's reasons or a quiet one. */
function reasonOf(ctx: SystemContext, rng: RngStream, n: Neighbour, market: number, trade?: Trade) {
  if (trade) return { kind: trade.kind, line: '' };
  if (market) return { kind: ctx.content.strangers.market, line: '' };
  return n.reasons.length ? rng.pick(n.reasons) : quietReason(ctx.world);
}

/** A lean's tradesman: the strangers kind they come as and the skill they bring. */
interface Trade {
  kind: string;
  skill: string;
}

/** Someone comes from a neighbour: one or a couple, drawn as the band was, walking in. A traveller
 * from a market day (`market`, its line, 6D Slice 6) comes for the market, drawn by it; a lean's
 * tradesman (`trade`, 6U Slice 3) for its trade, drawn by its known line (`market`). */
function come(
  ctx: SystemContext,
  rng: RngStream,
  near: readonly Neighbour[],
  market = 0,
  trade?: Trade,
): void {
  const { world, content } = ctx;
  const s = content.strangers;
  const n = rng.weighted(near.map((h) => [h, Math.max(1, Math.floor(60 / h.days))] as const));
  const reason = reasonOf(ctx, rng, n, market, trade);
  const settled = (world.entities['colony'] ?? [])[0]?.['settled'] as number | undefined;
  const from = [settled || world.begunEvent];
  const record =
    reason.line && ctx.emit('region.record', { causes: from, data: { text: `“${reason.line}”` } });
  const drawn = market || drawnBy(ctx, from);
  const spot = edgeSpot(world, content, n.dir);
  if (!spot) return;
  const home = { name: n.name, culture: n.culture, days: n.days, dir: n.dir };
  const taken = people(world).map((p) => p['name'] as string);
  const group = drawGroup(rng, content, home, taken);
  const known = trade?.skill
    ? { skill: trade.skill, key: trade.kind }
    : knownOf(content, n.kind, n.culture);
  if (known) for (const p of group) bringKnown(rng, content, p, known.skill);
  const brings = rng.int(100) < s.animal ? rng.pick(s.animals) : '';
  const smith = drawSmithing(rng, content, group);
  const year = clockAt(world.tick, content.calendar).year;
  const ids = group.map((p, k) =>
    addPerson(
      world,
      content,
      p,
      { ...spot, status: 'stranger', arrived: drawn, born: year - p.age, rest: 0 },
      smith[k]!,
      {
        ...{ reason: reason.kind, sent: record || drawn, brings: k === 0 ? brings : '' },
        ...{ known: known?.skill ?? '', knownWhy: known?.key ?? '' },
      },
    ),
  );
  const rows = ids.map((id) => people(world).find((p) => p.id === id)!);
  // They come dressed for the road (P5.5).
  for (const p of rows)
    for (const kind of content.clothes.newcomer) putOn(world, content, p, kind, drawn);
  if (rows.length > 1) [rows[0]!['partner'], rows[1]!['partner']] = [ids[1]!, ids[0]!];
  if (!market && !trade) comeOnPath(ctx, rows[0]!, reason.kind, drawn, n.name);
  for (const p of rows) toGreen(ctx, p);
  // A neighbour struck lately (P5.7): each of its people may carry the disease, showing later.
  const def = n.sick && illDef(content, n.sick.ill);
  if (def)
    for (const p of rows)
      expose(ctx, p, def.id, `came from ${n.name}, where ${def.name} was lately`, [drawn]);
}

/** At the hour, on the month's first day; the first not before the hall stands (V-331). */
function drawMonth(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const d = content.strangers.draw;
  const c = clockAt(world.tick, content.calendar);
  if (c.hour !== d.hour || c.minute !== 0) return;
  // One at a time: nobody comes while a stranger is on their way or waiting.
  if (strangersOf(world).some((p) => (p['waits'] as number) >= 0)) return;
  const known = neighboursOf(world.seed, content);
  if (c.day !== 1) return;
  // Neighbours hear once a hall stands; the road (no neighbours) waits for songs instead.
  if (!state['first'] && known.length && d.first.hall && !hallOf(world)) return;
  if (!known.length && !famePercent(world, content)) return;
  const rng = ctx.rng();
  const near = known.length ? known : roadOf(world, content, rng);
  if (!near.length) return;
  if (rng.int(100) >= oddsOf(ctx).percent) return;
  state['first'] = 1;
  come(ctx, rng, near);
}

/** A traveller from a market day who asks to stay (the market's state, read as data), once, when
 * no other stranger is on the way or waiting. State `market`: the market day last answered. */
function traveller(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const m = world.systems['market'];
  const line = m?.['traveller'] ?? 0;
  if (line <= (state['market'] ?? 0)) return;
  if (strangersOf(world).some((p) => (p['waits'] as number) >= 0)) return;
  state['market'] = line;
  const n = neighboursOf(world.seed, content)[(m?.['from'] ?? 0) - 1];
  if (n) come(ctx, ctx.rng(), [n], line);
}

/** A lean's tradesman (6U Slice 3, V-276 q6): once for each lean the valley becomes known for
 * (the lean rows, read as data), from the nearest neighbour, when no other stranger is on the way
 * or waiting; the Strangers law answers as for anyone. State `trade`: the known line answered. */
function tradesman(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const r = (world.entities['lean'] ?? [])
    .filter((l) => (l['known'] as number) > (state['trade'] ?? 0))
    .sort((a, b) => (a['known'] as number) - (b['known'] as number))[0];
  if (!r || strangersOf(world).some((p) => (p['waits'] as number) >= 0)) return;
  state['trade'] = r['known'] as number;
  const def = content.leans.kinds.find((k) => k.id === r['kind']);
  const n = [...neighboursOf(world.seed, content)].sort((a, b) => a.days - b.days)[0];
  if (def?.trade && n) come(ctx, ctx.rng(), [n], r['known'] as number, def.trade);
}

/** Kin following a newcomer family (6U Slice 6, a turning point: the turning system's state
 * `kin`, `kinAt`, `kinFrom`, read as data), from the family's old home, once its day has come and
 * no other stranger is on the way or waiting, and no town path stops them; the Strangers law
 * answers. State `kin`: the turning point answered. */
function kinFollow(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const t = world.systems['turning'];
  const line = t?.['kin'] ?? 0;
  if (line <= (state['kin'] ?? 0) || world.tick < (t?.['kinAt'] ?? 0)) return;
  // A tight-fisted town (6E Slice 6, V-321 q5): kin wait until it ends (town path state as data).
  if (heldTownPath(world, content)?.def.stops?.includes('kin')) return;
  if (strangersOf(world).some((p) => (p['waits'] as number) >= 0)) return;
  state['kin'] = line;
  const n = neighboursOf(world.seed, content)[(t?.['kinFrom'] ?? 0) - 1];
  if (n) come(ctx, ctx.rng(), [n], line, { kind: content.strangers.kin, skill: '' });
}

/** A stranger at the green (the first of a couple speaks for both): one line, then they wait. */
function arrive(ctx: SystemContext, lead: EntityRow, group: EntityRow[]): void {
  const { world, content, state } = ctx;
  const kind = content.strangers.kinds.find((k) => k.id === lead['reason']);
  const odds = oddsOf(ctx);
  const drew = [
    odds.days >= (content.strangers.draw.food[1]?.days ?? 0) ? 'food' : '',
    odds.beds || odds.floor ? 'a bed' : '',
    state['stayed'] ? 'others who stayed' : '',
    odds.fame ? fameWords(world, content) : '',
  ].filter(Boolean);
  const brings = lead['brings'] as string;
  const kd = content.flock.kinds.find((k) => k.species === brings);
  const line = ctx.emit('people.strangerCame', {
    causes: [lead['sent'] as number, lead['arrived'] as number].filter(
      (l, k, a) => l > 0 && a.indexOf(l) === k,
    ),
    actors: group.map((p) => p.id),
    data: {
      names: namesOf(group),
      place: lead['home'] as string,
      dir: lead['homeDir'] as string,
      bundle: kd ? `, leading a ${kd.femaleName}` : ', carrying a bundle',
      words: kind?.words ?? 'has nothing to keep them',
      draw: drew.length ? list(drew) : 'land to be had',
    },
  });
  for (const p of group)
    Object.assign(p, { stranger: line, arrived: line, waits: world.tick + content.strangers.wait });
}

/** One minute for each stranger: walking, arriving, the band's word, walking away. */
function strangersMinute(ctx: SystemContext): void {
  const { world } = ctx;
  for (const p of strangersOf(world)) {
    // A partner settled with the first of a couple this minute.
    if (p['status'] !== 'stranger') continue;
    stepAlong(ctx, p);
    if ((p['path'] as number[]).length) continue;
    const waits = p['waits'] as number;
    // Stopped on the way back, asking to stay a season as a guest (asks guests.ts).
    if (waits === -2) continue;
    // Gone back the way they came, off the map.
    if (waits < 0) {
      p['status'] = 'gone';
      continue;
    }
    const mate = people(world).find((q) => q.id === p['partner']);
    // A couple stands together: the first of the two speaks for both, once both are there.
    if (mate && mate.id < p.id && mate['status'] === 'stranger') continue;
    const group = mate?.['status'] === 'stranger' ? [p, mate] : [p];
    if (group.some((q) => (q['path'] as number[]).length)) continue;
    if (!p['stranger']) arrive(ctx, p, group);
    else if (world.tick >= waits) decide(ctx, p, group);
  }
}

export const strangersSystem: System = {
  id: 'strangers',
  every: 'minute',
  stream: 'strangers',
  emits: [
    ...['region.record', 'people.drawn', 'people.strangerCame', 'people.strangerStays'],
    ...[
      'people.strangerTurnedAway',
      'people.strangerFed',
      'people.broughtAnimal',
      'people.broughtGoods',
      'law.answered',
      'law.refused',
    ],
  ],
  // `first` 1 once the first stranger came; `stayed` how many stayed, the colony's name; `last`
  // the line of the band's last word on a stranger; `market` the market day's traveller answered;
  // `trade` the last lean's known line whose tradesman came (6U Slice 3); `kin` the turning
  // point whose kin came (6U Slice 6).
  initialState: { first: 0, stayed: 0, last: 0, market: 0, trade: 0, kin: 0 },
  run(ctx) {
    // The pass snowed shut (6F Slice 2): nobody new sets out for the valley this month; those
    // already on the road were through the pass before it shut.
    if (!passShut(ctx.world)) {
      drawMonth(ctx);
      traveller(ctx);
      tradesman(ctx);
      kinFollow(ctx);
    }
    strangersMinute(ctx);
  },
};
