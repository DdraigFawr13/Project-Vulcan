// The season's aims (Phase 8P Slice 5, V-418). At each season's turn two or three aims the valley's
// state calls for wait `days` (`setOffers`), kept as plain numbers in the system's state, so a
// valley that takes none keeps its history. `backAim` takes one: its levers move at once. It ends
// when met, at the season's end or when let go (`dropAim`); then each lever goes back, unless moved
// since (an aim that `keep`s its lever: at that season).
import {
  clockAt,
  TICKS_PER_DAY,
  type AimKindDef,
  type Command,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { addEntity, alive, tableOf } from '../entity/index.ts';
import { asksOf } from '../goods/index.ts';
import { addMemory } from '../needs/index.ts';
import { refuse, type SystemContext } from '../sim/index.ts';
import { pull, putBack, standsAt, wouldMove, type Moved } from './levers.ts';
import { readingOf, seasonDays, type Reading, type Taken } from './measures.ts';
import { aimDef, aimRow, fill, promiseDef, promiseRow } from './tables.ts';

/** An aim the valley may take now, as it stood when offered. */
export interface Offer {
  def: AimKindDef;
  n: number;
  of: number;
  ask: number;
  bites: number;
  /** The line its state came from, else the season's. */
  cite: number;
}

const SLOTS = [0, 1, 2] as const;
/** The state keys that hold lines, so the seal keeps them. */
export const OFFER_REFS = ['season', ...SLOTS.map((k) => `cite${k}`)];

export const takenOf = (row: EntityRow): Taken => ({
  line: row['line'] as number,
  of: row['of'] as number,
  ask: row['ask'] as number,
});

/** Whether an aim would move a law the promise set or rests on. */
function crossesPromise(world: WorldState, content: EngineContent, def: AimKindDef): boolean {
  const row = promiseRow(world);
  if (!row) return false;
  const p = promiseDef(content, row);
  const laws = new Set([...p.sets.map((s) => s.law), ...Object.keys(p.breaks)]);
  return def.levers.some(
    (l) => l.lever === 'law' && laws.has(l.id) && standsAt(world, content, l.lever, l.id) !== l.to,
  );
}

/** Whether backing it would change anything: one whose levers all stand there already is not asked. */
const helps = (world: WorldState, content: EngineContent, def: AimKindDef, of: number) =>
  wouldMove(world, content, def.levers, def.each ? of : 0);

/** Taken at a season's turn (`until` less a season), it is offered again a year on. */
const resting = (world: WorldState, content: EngineContent, def: AimKindDef): boolean =>
  tableOf(world, 'aim').some(
    (a) =>
      a['kind'] === def.id &&
      world.tick - (a['until'] as number) <
        (content.purpose.aim.rest - seasonDays(content)) * TICKS_PER_DAY,
  );

/** The aims the valley's state calls for now, heaviest first, one a group. */
export function aimsFor(
  world: WorldState,
  content: EngineContent,
): { def: AimKindDef; reading: Reading }[] {
  const { kinds, most } = content.purpose.aim;
  const season = content.calendar.seasons[clockAt(world.tick, content.calendar).season]!;
  const fit = kinds
    .filter((d) => !d.seasons || d.seasons.includes(season))
    .filter((d) => !resting(world, content, d) && !crossesPromise(world, content, d))
    .map((def) => ({ def, reading: readingOf(world, content, def) }))
    .filter(
      ({ def, reading }) => reading.open && !reading.met && helps(world, content, def, reading.of),
    )
    .sort((a, b) => b.def.weight - a.def.weight);
  const out: typeof fit = [];
  for (const f of fit)
    if (out.length < most && !out.some((o) => o.def.group === f.def.group)) out.push(f);
  return out;
}

/** At a season's turn: the aims offered, each with the line it came from. */
export function setOffers(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const offers = aimsFor(world, content);
  const kinds = content.purpose.aim.kinds;
  state['turned'] = world.tick;
  state['season'] = world.log.findLast((e) => e.type === 'calendar.season')?.id ?? 0;
  for (const k of SLOTS) {
    const o = offers[k];
    state[`aim${k}`] = o ? kinds.indexOf(o.def) + 1 : 0;
    state[`n${k}`] = o?.reading.n ?? 0;
    state[`of${k}`] = o?.reading.of ?? 0;
    state[`ask${k}`] = o?.reading.ask?.id ?? 0;
    state[`bites${k}`] = o?.reading.bites ?? 0;
    state[`cite${k}`] = o?.reading.cites.at(-1) ?? 0;
  }
}

/** The aims on offer now: for `days` from the turn, while none is taken since and each still
 * stands to be met. */
export function offersOf(world: WorldState, content: EngineContent): Offer[] {
  const state = world.systems['purpose'];
  const { days, kinds } = content.purpose.aim;
  const turned = state?.['turned'] ?? 0;
  if (!state || !turned || world.tick >= turned + days * TICKS_PER_DAY) return [];
  if (tableOf(world, 'aim').some((a) => (a['at'] as number) >= turned)) return [];
  return SLOTS.flatMap((k) => {
    const def = kinds[(state[`aim${k}`] ?? 0) - 1];
    const of = state[`of${k}`] ?? 0;
    if (!def || crossesPromise(world, content, def) || !helps(world, content, def, of)) return [];
    // One met by itself while it waited is no longer asked; one judged at the season's end stays.
    if (!def.last && readingOf(world, content, def).met) return [];
    const ask = state[`ask${k}`] ?? 0;
    if (ask && asksOf(world).find((a) => a.id === ask)?.['state'] !== 'open') return [];
    return [
      {
        ...{ def, ask, n: state[`n${k}`] ?? 0, of },
        ...{ bites: state[`bites${k}`] ?? 0, cite: state[`cite${k}`] || state['season'] || 0 },
      },
    ];
  });
}

const times = (content: EngineContent, n: number): string =>
  (content.annals.times[n] ?? content.annals.times.at(-1)!).replace('{n}', String(n));

/** An aim's words (`name`, `why`, `now`) filled from its counts and its ask. */
export function aimWords(
  world: WorldState,
  content: EngineContent,
  template: string,
  at: { n: number; of: number; ask?: number; bites?: number },
): string {
  const ask = at.ask ? asksOf(world).find((a) => a.id === at.ask) : undefined;
  return fill(template, {
    ...{ n: at.n, of: at.of, bites: times(content, at.bites ?? 0) },
    ...(ask && { asker: ask['asker'] as string, what: ask['what'] as string }),
  });
}

/** Aim `row` as it stands now, in words. */
export function nowWords(world: WorldState, content: EngineContent, row: EntityRow): string {
  const def = aimDef(content, row['kind']);
  const r = readingOf(world, content, def, takenOf(row));
  return aimWords(world, content, def.now, {
    ...{ n: r.n, of: row['of'] as number, ask: row['ask'] as number, bites: r.bites ?? 0 },
  });
}

/** Aim `row`'s name ("Sixty firewood before the snow"). */
export const aimName = (world: WorldState, content: EngineContent, row: EntityRow): string =>
  aimWords(world, content, aimDef(content, row['kind']).name, {
    ...{ n: row['from'] as number, of: row['of'] as number, ask: row['ask'] as number },
  });

/** The tick season `name` next begins. */
function nextSeason(world: WorldState, content: EngineContent, name: string): number {
  const span = seasonDays(content) * TICKS_PER_DAY;
  let at = (Math.floor(world.tick / span) + 1) * span;
  while (content.calendar.seasons[clockAt(at, content.calendar).season] !== name) at += span;
  return at;
}

/** `backAim {aim}`: takes one on offer, moving its levers now. */
export function backAim(ctx: SystemContext, command: Command, cause: number): void {
  const { world, content, state } = ctx;
  const o = offersOf(world, content).find((x) => x.def.id === command.data['aim']);
  if (!o) return refuse(ctx, 'backAim', 'no such aim on offer', cause);
  const { def } = o;
  const clock = clockAt(world.tick, content.calendar);
  const line = ctx.emit('aim.backed', {
    causes: [...new Set([cause, o.cite, state['season'] ?? 0])].filter((l) => l > 0),
    data: {
      ...{ season: content.calendar.seasons[clock.season]!, kind: def.id },
      aim: aimWords(world, content, def.name, o),
      why: aimWords(world, content, def.why, o),
    },
  });
  const back = pull(ctx, def.levers, line, o.ask);
  const until = (state['turned'] ?? 0) + seasonDays(content) * TICKS_PER_DAY;
  addEntity(world, 'aim', {
    ...{ kind: def.id, line, at: world.tick, until, from: o.n, of: o.of, ask: o.ask },
    ...{ state: 'taken', back: JSON.stringify(back), ended: 0 },
    returns: def.keep ? nextSeason(world, content, def.keep) : 0,
  });
}

/** Puts aim `row`'s levers back, citing `cause`. */
function letLeversGo(ctx: SystemContext, row: EntityRow, cause: number): void {
  putBack(ctx, JSON.parse(row['back'] as string) as Moved[], cause);
  Object.assign(row, { back: '[]', returns: 0 });
}

/** Ends aim `row`, its line saying where it stood; met, the grown and the young remember it. */
function endAim(ctx: SystemContext, row: EntityRow, how: 'met' | 'missed' | 'dropped', cause = 0) {
  const { world, content } = ctx;
  const def = aimDef(content, row['kind']);
  const { cites } = readingOf(world, content, def, takenOf(row));
  const line = ctx.emit(`aim.${how}`, {
    causes: [...new Set([cause, row['line'] as number, ...cites.slice(-3)])].filter((l) => l > 0),
    data: { aim: aimName(world, content, row), now: nowWords(world, content, row) },
  });
  Object.assign(row, { state: how, ended: line });
  if (how === 'met')
    for (const p of alive(world)) addMemory(ctx, p.id, content.purpose.aim.memory, line);
  if (!row['returns'] || how === 'dropped') letLeversGo(ctx, row, line);
}

/** `dropAim {}`: the aim taken is let go. */
export function dropAim(ctx: SystemContext, _command: Command, cause: number): void {
  const row = aimRow(ctx.world);
  if (!row) return refuse(ctx, 'dropAim', 'no aim taken', cause);
  endAim(ctx, row, 'dropped', cause);
}

/** The last minute of each day: the aim taken ends once met or over, and kept levers go back in their season. */
export function aimDay(ctx: SystemContext): void {
  const { world, content } = ctx;
  const row = aimRow(world);
  if (row) {
    const def = aimDef(content, row['kind']);
    const over = world.tick + 1 >= (row['until'] as number);
    const { met } = readingOf(world, content, def, takenOf(row));
    if (met && (over || !def.last)) endAim(ctx, row, 'met');
    else if (over) endAim(ctx, row, 'missed');
  }
  for (const a of tableOf(world, 'aim'))
    if (a['returns'] && a['state'] !== 'taken' && world.tick + 1 >= (a['returns'] as number))
      letLeversGo(ctx, a, a['ended'] as number);
}
