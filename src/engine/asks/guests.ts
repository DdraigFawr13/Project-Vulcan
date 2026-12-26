// Guests (6C Slice 3, V-225). A stranger the colony turned away may stop on the road home and ask
// to stay one season (at most one such ask a season): open `guests.answer` days. Taken up, they
// stay in the hall as one of the colony, eating and working, and those who spoke against them gain
// `guests.against`; at the season's end they tell of their village (a line a puzzler may take a
// seen hint from, discover reads.ts) and the colony talks them over again (band verdict.ts). Let
// pass or unanswered, they walk on home. One fleeing a feud asks it as their village's ask when a
// village may ask (calls.ts), and its regard moves as a village's does. A wandering master's ask (masters.ts) is settled here too.
import { clockAt, TICKS_PER_DAY, type EntityRow, type SimEvent } from '../core/index.ts';
import { admit, namesOf, sendBack } from '../band/index.ts';
import { alive, people, entityIf } from '../entity/index.ts';
import { famineNow, liveAsks } from '../goods/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { addAsk, settleAsk } from './asks.ts';
import { bedCall } from './calls.ts';
import { masterIn, masterTaught } from './masters.ts';
import { BED, moveRegard, owe } from './villages.ts';
import { isWitch, witchGoes, witchKept, witchTaught } from './witch.ts';

const FEUD = 'feud';
/** A wandering master's ask (masters.ts), settled as a guest's. */
const MASTER = 'wanderer';

/** The stranger and the partner who came with them. */
function groupOf(ctx: SystemContext, p: EntityRow): EntityRow[] {
  const mate = entityIf(
    ctx.world,
    'person',
    p['partner'] as number,
    (q) => q['home'] === p['home'],
  );
  return mate && mate['guest'] === p['guest'] ? [p, mate] : [p];
}

/** The line that turned `p` away, from the end of the log. */
function turnedAway(ctx: SystemContext, p: EntityRow): SimEvent | undefined {
  const log = ctx.world.log;
  for (let k = log.length - 1; k >= 0 && k >= log.length - 500; k -= 1) {
    const e = log[k]!;
    if (e.type === 'people.strangerTurnedAway' && e.actors.includes(p.id)) return e;
  }
  return undefined;
}

const seasonOf = (ctx: SystemContext): number => {
  const c = clockAt(ctx.world.tick, ctx.content.calendar);
  return c.year * 4 + c.season;
};

/** Each minute: one turned away just now (on the road home, not yet asked) stops and asks to stay
 * a season, if no one has asked this season; returns the season of the last such ask. */
export function guestsAsk(ctx: SystemContext, last: number): number {
  const { world, content } = ctx;
  const g = content.asks.guests;
  // Nobody is let stay in a famine, so nobody asks (P8 Slice 6).
  if (seasonOf(ctx) === last || famineNow(world)) return last;
  for (const p of people(world)) {
    if (p['status'] !== 'stranger' || p['waits'] !== -1 || p['guest']) continue;
    const away = turnedAway(ctx, p);
    if (!away) continue;
    const group = groupOf(ctx, p);
    const fled = p['reason'] === FEUD;
    const feud = fled && bedCall(ctx, p['home'] as string);
    const what = fled ? g.feud : g.what;
    for (const q of group) Object.assign(q, { guest: -1, waits: -2, path: [] });
    const line = ctx.emit('guest.asked', {
      causes: [away.id],
      actors: group.map((q) => q.id),
      data: { names: namesOf(group), s: group.length > 1 ? '' : 's', what },
    });
    const due = world.tick + g.answer * TICKS_PER_DAY;
    addAsk(ctx, {
      ...{ source: feud ? 'neighbour' : 'guest', asker: namesOf(group), what, count: 1 },
      ...{ cite: away.id, line, due, of: String(p.id), good: 'guest' },
      kind: feud ? BED : '',
    });
    return seasonOf(ctx);
  }
  return last;
}

/** The guests an ask is for, by its `of` (the one who asked). */
const guestsOf = (ctx: SystemContext, a: EntityRow): EntityRow[] => {
  const p = people(ctx.world).find((q) => String(q.id) === a['of']);
  return p ? groupOf(ctx, p) : [];
};

/** Taken up: the guests come into the hall for the season; those who spoke against are sour. */
function takeIn(ctx: SystemContext, a: EntityRow, group: EntityRow[]): void {
  const { world, content } = ctx;
  const cal = content.calendar;
  const season = (cal.monthsPerYear / cal.seasons.length) * cal.daysPerMonth * TICKS_PER_DAY;
  const line = ctx.emit('guest.stays', {
    causes: [a['answer'] as number, a['line'] as number],
    actors: group.map((q) => q.id),
    data: { names: namesOf(group), s: group.length > 1 ? '' : 's', what: a['what'] as string },
  });
  // Who spoke for them when they were turned away (the line's `spokeFor` ids).
  const away = world.log.find((l) => l.id === a['cite']);
  const fors = new Set(String(away?.data['spokeFor'] ?? '').split('|'));
  const band = alive(world).filter((q) => !fors.has(String(q.id)));
  for (const q of group) {
    admit(ctx, q, line);
    Object.assign(q, { guest: world.tick + season, wantsFrom: world.tick + season * 4 });
  }
  // A master was never talked over, so nobody spoke against them (masters.ts).
  const master = a['source'] === MASTER;
  if (!master)
    for (const q of band) addMemory(ctx, q.id, content.asks.guests.against, line, group[0]!.id);
  Object.assign(a, { got: 1, due: world.tick + season });
  if (master) masterIn(ctx, group[0]!, line);
}

/** A feud's guest ask moves its village's regard, as a village's ask does. */
function feudRegard(
  ctx: SystemContext,
  a: EntityRow,
  how: 'done' | 'late' | 'passed',
  line: number,
) {
  const place = guestsOf(ctx, a)[0]?.['home'] as string | undefined;
  if (a['source'] !== 'neighbour' || !place) return;
  const r = ctx.content.asks.regard;
  moveRegard(ctx, place, r[how], line, r.words[how].replace('{what}', a['what'] as string));
  owe(ctx, place, a, how, line);
}

/** Let pass or unanswered: the ask passes and they walk on home. */
function turnAway(ctx: SystemContext, a: EntityRow, group: EntityRow[]): void {
  const cause = (a['state'] === 'passed' ? a['answer'] : a['line']) as number;
  const { line } = settleAsk(ctx, a, [cause], { who: namesOf(group) });
  feudRegard(ctx, a, 'passed', line);
  if (group.length && group.every((q) => q['waits'] === -2)) sendBack(ctx, group);
}

/** A guest's season over: a tale of home settles the ask, and the colony talks them over again. */
function seasonOver(ctx: SystemContext, a: EntityRow, group: EntityRow[]): void {
  const here = group.filter((q) => q['status'] === 'alive');
  const witch = a['source'] === MASTER && isWitch(ctx, group[0]!);
  const taught = witch ? witchTaught : masterTaught;
  const tale = a['source'] === MASTER ? taught(ctx, a, group[0]!) : guestTale(ctx, a, group);
  Object.assign(a, { state: 'done', settled: tale || (a['line'] as number), going: [] });
  feudRegard(ctx, a, 'done', tale);
  for (const q of here)
    Object.assign(q, { status: 'stranger', waits: ctx.world.tick, path: [], job: '', guest: -1 });
  if (witch) witchGoes(ctx, group[0]!);
}

/** A guest's tale of home at the season's end. */
function guestTale(ctx: SystemContext, a: EntityRow, group: EntityRow[]): number {
  const here = group.filter((q) => q['status'] === 'alive');
  return ctx.emit('guest.tale', {
    causes: [a['line'] as number],
    actors: here.map((q) => q.id),
    data: {
      ...{ names: namesOf(group), s: group.length > 1 ? '' : 's' },
      place: group[0]?.['home'] as string,
    },
  });
}

/** A hedge-witch's ask left unanswered on its day that a Gifted's household answers (V-369). */
const unansweredWitch = (ctx: SystemContext, a: EntityRow, g: EntityRow[], waiting: boolean) =>
  a['source'] === MASTER &&
  a['state'] === 'open' &&
  waiting &&
  ctx.world.tick >= (a['due'] as number) &&
  witchKept(ctx, a, g[0]!);

/** Each minute: guest asks as the colony answers them, and guests whose season is over. */
export function guestsMinute(ctx: SystemContext): void {
  const { world } = ctx;
  for (const a of liveAsks(world)) {
    if (a['good'] !== 'guest') continue;
    const group = guestsOf(ctx, a);
    if (a['got']) {
      if (world.tick >= (a['due'] as number)) seasonOver(ctx, a, group);
      continue;
    }
    const waiting = group.length > 0 && group.every((q) => q['waits'] === -2);
    // In a famine nobody is taken in (P8 Slice 6): the ask runs out on its day.
    if (a['state'] === 'taken' && waiting && !famineNow(world)) takeIn(ctx, a, group);
    else if (unansweredWitch(ctx, a, group, waiting)) takeIn(ctx, a, group);
    else if (a['state'] === 'passed' || world.tick >= (a['due'] as number) || !waiting)
      turnAway(ctx, a, group);
  }
}
