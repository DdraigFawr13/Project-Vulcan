// The asks' levers (6C Slice 3, V-225, V-041): `takeAsk {ask, level}` takes an ask up at a
// priority of 1 to 4 (or moves a taken one), with `half` for half of the goods (V-430), `passAsk {ask}` lets it pass. Both answer as the
// colony and name nobody; both work while paused, as every lever does.
import { TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { liveAsks } from '../goods/index.ts';
import { giveBack } from './asks.ts';

// A guest or master already taken in is the hall's for the season: no lever answers it again.
const live = (ctx: SystemContext, id: unknown) =>
  liveAsks(ctx.world).find((a) => a.id === id && !(a['good'] === 'guest' && a['got']));

const refuse = (ctx: SystemContext, kind: string, reason: string, cause: number) =>
  ctx.emit('command.refused', { causes: [cause], data: { kind, reason } });

/** Who may be given half: a village or a shrine, never the lord, a dream or a guest. */
const HALVED = ['neighbour', 'faith'];

/** Whether half of ask `a` may still be offered: open, and for more than one of some good. */
export const mayHalve = (a: EntityRow): boolean =>
  a['state'] === 'open' &&
  HALVED.includes(a['source'] as string) &&
  !!a['good'] &&
  (a['count'] as number) > 1;

/** Half of what ask `a` wants, rounded up. */
export const halfOf = (a: EntityRow): number => Math.ceil((a['count'] as number) / 2);

/** Ask `a` becomes an ask for half, in count and in words. */
function halve(ctx: SystemContext, a: EntityRow): void {
  const def = ctx.content.asks.village.find((d) => d.id === a['kind']);
  const what = def?.halved ?? `half of ${a['what'] as string}`;
  Object.assign(a, { count: halfOf(a), half: 1, what });
}

/** `takeAsk {ask, level, half}`: taken up at `level`, all of it or `half`; a taken ask moves to it. */
export function takeAsk(
  ctx: SystemContext,
  data: Readonly<Record<string, unknown>>,
  cause: number,
) {
  const words = ctx.content.work.priority.words;
  const level = data['level'] as number;
  const a = live(ctx, data['ask']);
  if (!a || !Number.isSafeInteger(level) || level < 1 || level > words.length)
    return refuse(ctx, 'takeAsk', 'no such ask open, or no such level', cause);
  if (data['half'] && !mayHalve(a)) return refuse(ctx, 'takeAsk', 'no half of that ask', cause);
  if (a['state'] === 'taken' && a['level'] === level) return;
  if (data['half']) halve(ctx, a);
  const line = ctx.emit('ask.taken', {
    causes: [cause, a['line'] as number],
    data: {
      ...{ what: a['what'] as string, asker: a['asker'] as string },
      now: a['state'] === 'taken' ? 'now ' : '',
      word: words[level - 1]!,
    },
  });
  // A dream backed on its last day still has as long as it was open to be made good (asks `dreams`).
  if (a['source'] === 'dream' && a['state'] === 'open')
    a['due'] = ctx.world.tick + ctx.content.asks.dreams.answer * TICKS_PER_DAY;
  Object.assign(a, { state: 'taken', level, answer: line });
}

/** `passAsk {ask}`: let pass; what it costs comes on its day. */
export function passAsk(
  ctx: SystemContext,
  data: Readonly<Record<string, unknown>>,
  cause: number,
) {
  const a = live(ctx, data['ask']);
  if (!a || a['state'] === 'passed') return refuse(ctx, 'passAsk', 'no such ask open', cause);
  const line = ctx.emit('ask.letPass', {
    causes: [cause, a['line'] as number],
    data: { what: a['what'] as string, asker: a['asker'] as string },
  });
  Object.assign(a, { state: 'passed', level: 0, answer: line, going: [] });
  // What was set apart goes back to the colony now, not on its day.
  giveBack(ctx, a, line);
}
