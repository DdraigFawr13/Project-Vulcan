// The neighbours' regard and their asks' day (6C Slice 3, V-225; Phase 8P Slice 4, V-399). A
// village asks by the home road (calls.ts). Within `calls.fetch` days of all it asked for being
// ready, or on its day, someone comes for it: done, its regard for the colony rises, by less for
// half (V-430); let pass or late, it falls, each move a line. Done or let pass, a second visit is
// owed (visits.ts); for half, nothing is, and it is no refusal. Regard
// is kept per village from `regard.start`; who comes to the valley reads it (band notice.ts).
import { TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { addEntity, type Schemas } from '../entity/index.ts';
import { liveAsks } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { settleAsk } from './asks.ts';

export const REGARD_TABLES: Schemas = {
  /** A village's regard for the colony, 0 to 100, and the line it last moved on; the second visit
   * it owes (0 none): the line of the ask settled, `how` (done, passed), `what` was asked, `why`
   * (the reason its people come for, when refused in need) and the tick it `comes`; how often it
   * was refused in need since it was last helped, and the last line; until when it is `cold`. */
  regard: {
    ...{ place: 'text', regard: 'int', line: 'event' },
    ...{ owes: 'event', how: 'text', what: 'text', why: 'text', comes: 'int' },
    ...{ refused: 'count', refusal: 'event', cold: 'int' },
  },
};

/** Village `place`'s regard row, made at `regard.start` the first time it is needed. */
export function regardOf(ctx: SystemContext, place: string): EntityRow {
  const rows = () => ctx.world.entities['regard'] ?? [];
  const found = rows().find((r) => r['place'] === place);
  if (found) return found;
  const start = ctx.content.asks.regard.start;
  const id = addEntity(ctx.world, 'regard', {
    ...{ place, regard: start, line: 0, owes: 0, how: '', what: '', why: '', comes: 0 },
    ...{ refused: 0, refusal: 0, cold: 0 },
  });
  return rows().find((r) => r.id === id)!;
}

/** Moves village `place`'s regard by `by` with a line citing `cause`. */
export function moveRegard(
  ctx: SystemContext,
  place: string,
  by: number,
  cause: number,
  text: string,
) {
  const row = regardOf(ctx, place);
  row['regard'] = Math.max(0, Math.min(100, (row['regard'] as number) + by));
  const line = ctx.emit('ask.regard', {
    causes: [cause],
    data: {
      ...{ place, way: by > 0 ? 'rises' : 'falls' },
      ...{ regard: String(row['regard'] as number), text },
    },
  });
  row['line'] = line;
  return line;
}

/** The kind of a feud's guest ask (guests.ts): a real need, as those of `asks.village` marked so. */
export const BED = 'bed';

/** Ask `a` of village `place` settled on `line`: done, or let pass, someone comes again in
 * `visit.days`; refused in need, it is counted; a small thing refused, the village is cold. Late, or
 * half given, neither. */
export function owe(ctx: SystemContext, place: string, a: EntityRow, how: string, line: number) {
  if (how === 'late' || how === 'half') return;
  const { world, content } = ctx;
  const v = content.asks.visit;
  const row = regardOf(ctx, place);
  const def = content.asks.village.find((d) => d.id === a['kind']);
  const need = a['kind'] === BED || !!def?.need;
  const why = how === 'done' || !need ? '' : (def?.record ?? 'feud');
  const days = ctx.rng().between(v.days[0]!, v.days[1]!);
  const comes = world.tick + days * TICKS_PER_DAY;
  const what = a['kind'] === BED ? 'a bed' : (def?.said ?? (a['what'] as string));
  // One visit at a time: help, a gift or trouble still on the way comes before a later one.
  if (!row['owes'] || (row['how'] !== 'done' && !row['why']))
    Object.assign(row, { owes: line, how, what, why, comes });
  if (how === 'done') Object.assign(row, { refused: 0, refusal: 0, cold: 0 });
  else if (need) Object.assign(row, { refused: (row['refused'] as number) + 1, refusal: line });
  else row['cold'] = world.tick + v.cold * TICKS_PER_DAY;
}

/** What village ask `a` wants is all set apart: someone comes for it within `calls.fetch` days. */
function fetchSoon(ctx: SystemContext, a: EntityRow): void {
  if (a['state'] !== 'taken' || (a['got'] as number) < (a['count'] as number)) return;
  const days = ctx.content.asks.calls.fetch;
  if ((a['due'] as number) - ctx.world.tick <= days * TICKS_PER_DAY) return;
  const n = ctx.rng().between(1, days);
  a['due'] = ctx.world.tick + n * TICKS_PER_DAY;
  ctx.emit('neighbour.word', {
    causes: [a['line'] as number],
    data: {
      place: a['of'] as string,
      what: a['what'] as string,
      days: n > 1 ? `${n} days` : 'a day',
    },
  });
}

/** Each hour: a village's ask whose day has come is fetched and settled, and its regard moves. */
export function villagesDue(ctx: SystemContext): void {
  const r = ctx.content.asks.regard;
  for (const a of liveAsks(ctx.world)) {
    if (a['source'] !== 'neighbour' || a['good'] === 'guest') continue;
    fetchSoon(ctx, a);
    if (ctx.world.tick < (a['due'] as number)) continue;
    const place = a['of'] as string;
    const comes = r.comes.replace('{place}', place);
    const who = comes.charAt(0).toUpperCase() + comes.slice(1);
    const { how, line } = settleAsk(ctx, a, [a['line'] as number], { who });
    const moves = how === 'done' && a['half'] ? 'half' : how;
    const text = r.words[moves].replace('{what}', a['what'] as string);
    moveRegard(ctx, place, r[moves], line, text);
    owe(ctx, place, a, moves, line);
  }
}
