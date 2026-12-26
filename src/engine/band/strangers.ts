// Strangers (P5.9, V-117, V-118, V-028). Any day someone may come from one of the valley's
// neighbours, drawn by its store, beds and name and by what its laws say abroad (notice.ts,
// V-399); others come by a market day, a trade, kin, or the road when nobody lives near. They walk
// in from their side of the map to the green, where the band speaks for or against them
// (verdict.ts). Nobody is placed or admitted by the player (V-041): the Strangers law only settles
// a split. All numbers are content (strangers.json).
import { clockAt, heldTownPath, type EntityRow, type WorldState } from '../core/index.ts';
import { entityOf } from '../entity/index.ts';
import { famineNow } from '../goods/index.ts';
import { findEvent } from '../log/index.ts';
import { neighboursOf } from '../region/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { passShut } from '../weather/index.ts';
import { come, strangerAbout, strangersOf } from './come.ts';
import { roadHeld } from './edge.ts';
import { noticeDay, NOTICE_TABLES } from './notice.ts';
import { heardOf, oddsOf } from './odds.ts';
import { famePercent, quietReason, roadOf } from './road.ts';
import { NOTHING } from './row.ts';
import { decide, namesOf } from './verdict.ts';
import { stepAlong } from './walk.ts';

/** With no neighbours on record: at the hour, on the month's first day, by the road (road.ts),
 * once the valley has a name to be drawn by. */
function drawRoad(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const c = clockAt(world.tick, content.calendar);
  if (c.day !== 1 || c.hour !== content.strangers.draw.hour || c.minute !== 0) return;
  if (strangerAbout(world) || neighboursOf(world.seed, content).length) return;
  if (!famePercent(world, content)) return;
  const rng = ctx.rng();
  const [n] = roadOf(world, content, rng);
  if (!n || rng.int(100) >= oddsOf(ctx).percent) return;
  state['first'] = 1;
  come(ctx, rng, n, { reason: quietReason(world) });
}

/** A traveller from a market day who asks to stay (the market's state, read as data), once, when
 * no other stranger is on the way or waiting. State `market`: the market day last answered. */
function traveller(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const m = world.systems['market'];
  const line = m?.['traveller'] ?? 0;
  if (line <= (state['market'] ?? 0)) return;
  if (strangerAbout(world)) return;
  state['market'] = line;
  const n = neighboursOf(world.seed, content)[(m?.['from'] ?? 0) - 1];
  if (n)
    come(ctx, ctx.rng(), n, { reason: { kind: content.strangers.market, line: '' }, by: line });
}

/** A lean's tradesman (6U Slice 3, V-276 q6): once for each lean the valley becomes known for
 * (the lean rows, read as data), from the nearest neighbour, when no other stranger is on the way
 * or waiting; the Strangers law answers as for anyone. State `trade`: the known line answered. */
function tradesman(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const r = (world.entities['lean'] ?? [])
    .filter((l) => (l['known'] as number) > (state['trade'] ?? 0))
    .sort((a, b) => (a['known'] as number) - (b['known'] as number))[0];
  if (!r || strangerAbout(world)) return;
  const def = content.leans.kinds.find((k) => k.id === r['kind']);
  const n = [...neighboursOf(world.seed, content)].sort((a, b) => a.days - b.days)[0];
  // Raiders camped on their road: they wait until it is clear (P8 Slice 5).
  if (n && roadHeld(world, n.dir)) return;
  state['trade'] = r['known'] as number;
  const by = r['known'] as number;
  if (def?.trade && n)
    come(ctx, ctx.rng(), n, {
      ...{ reason: { kind: def.trade.kind, line: '' }, by, skill: def.trade.skill },
    });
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
  if (strangerAbout(world)) return;
  const n = neighboursOf(world.seed, content)[(t?.['kinFrom'] ?? 0) - 1];
  if (n && roadHeld(world, n.dir)) return;
  state['kin'] = line;
  if (n) come(ctx, ctx.rng(), n, { reason: { kind: content.strangers.kin, line: '' }, by: line });
}

/** What a village refused in need sends its people to say (the line they set out on names it). */
const letGo = (world: WorldState, lead: EntityRow): string =>
  `asked for ${findEvent(world.log, lead['sent'] as number)?.data['what'] ?? 'help'} and was let go without`;

/** A stranger at the green (the first of a couple speaks for both): one line, then they wait. */
function arrive(ctx: SystemContext, lead: EntityRow, group: EntityRow[]): void {
  const { world, content } = ctx;
  const kind = content.strangers.kinds.find((k) => k.id === lead['reason']);
  const refused = lead['brings'] === NOTHING;
  const heard = refused ? { words: '', line: 0 } : heardOf(ctx, lead['reason'] as string);
  const brings = lead['brings'] as string;
  const kd = content.flock.kinds.find((k) => k.species === brings);
  const line = ctx.emit('people.strangerCame', {
    causes: [lead['sent'] as number, lead['arrived'] as number, heard.line].filter(
      (l, k, a) => l > 0 && a.indexOf(l) === k,
    ),
    actors: group.map((p) => p.id),
    data: {
      names: namesOf(group),
      place: lead['home'] as string,
      dir: lead['homeDir'] as string,
      bundle: refused
        ? ' with nothing'
        : kd
          ? `, leading a ${kd.femaleName}`
          : ', carrying a bundle',
      words: refused ? letGo(world, lead) : (kind?.words ?? 'has nothing to keep them'),
      draw: heard.words,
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
    const mate = entityOf(world, 'person', p['partner'] as number);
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
      'people.keptAway',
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
  // point whose kin came (6U Slice 6); `came` the tick the last group set out and `kept` the season
  // (counted from the world's first, plus 1) of the last line on who was put off (notice.ts).
  initialState: { first: 0, stayed: 0, last: 0, market: 0, trade: 0, kin: 0, came: 0, kept: 0 },
  tables: NOTICE_TABLES,
  run(ctx) {
    // The pass snowed shut (6F Slice 2): nobody new sets out for the valley this month; those
    // already on the road were through the pass before it shut.
    // In a famine nobody comes to a valley with nothing to eat (P8 Slice 6, V-383).
    const shut = passShut(ctx.world) || !!famineNow(ctx.world);
    noticeDay(ctx, shut);
    if (!shut) {
      drawRoad(ctx);
      traveller(ctx);
      tradesman(ctx);
      kinFollow(ctx);
    }
    strangersMinute(ctx);
  },
};
