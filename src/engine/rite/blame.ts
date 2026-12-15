// What the valley makes of the calls (P7 Slice 7 part 3, V-354 q4 and defaults), from the ledger
// lines since the last look: a drought ended by a called rain leaves the caller the thanks memory
// (callings.json `dark.sky.thanks`, a turning point of their path); a river flood within
// `sky.blame` days of a call of rain is laid at the caller's door by another grown-up, not their
// kin, in a tale only the blamer holds at first (`rite.blamed`, tale `sky-blamed`), once a call;
// a flood bank laid after that leaves the caller the `bank` memory, another turning point.
import type { EntityRow, SimEvent } from '../core/index.ts';
import { alive, kinOf, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { linesAfter } from '../log/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { pronouns } from '../core/index.ts';
import { dayOf } from './common.ts';

const callsOf = (ctx: SystemContext): EntityRow[] => ctx.world.entities['skycall'] ?? [];

const living = (ctx: SystemContext, id: unknown): EntityRow | undefined => {
  const p = personOf(ctx.world, id);
  return p?.['status'] === 'alive' ? p : undefined;
};

/** A drought ended citing a called rain: the caller is thanked. */
function thanked(ctx: SystemContext, e: SimEvent): void {
  for (const c of callsOf(ctx).filter(
    (x) => x['kind'] === 'rain' && e.causes.includes(x['line'] as number),
  )) {
    const p = living(ctx, c['caller']);
    if (p) addMemory(ctx, p.id, ctx.content.callings.dark.sky.thanks, e.id);
  }
}

/** A flood: the last unblamed call of rain within `blame` days, laid at its caller's door. */
function blamed(ctx: SystemContext, e: SimEvent): void {
  const { world, content } = ctx;
  const day = dayOf(e.tick);
  const c = callsOf(ctx)
    .filter((x) => (x['kind'] === 'rain' || x['kind'] === 'shower') && !x['blamed'])
    .filter(
      (x) =>
        day >= (x['day'] as number) &&
        day - (x['day'] as number) <= content.callings.dark.sky.blame,
    )
    .filter((x) => living(ctx, x['caller']))
    .at(-1);
  const p = c && living(ctx, c['caller']);
  if (!c || !p) return;
  const others = alive(world).filter(
    (q) => q.id !== p.id && grown(world, content, q) && !kinOf(world, p, q.id),
  );
  if (!others.length) return;
  const q = ctx.rng().pick(others);
  c['blamed'] = ctx.emit('rite.blamed', {
    causes: [e.id, c['line'] as number],
    actors: [p.id, q.id],
    data: {
      ...{ name: p['name'] as string, blamer: q['name'] as string, they: pronouns(p).they },
      days: day - (c['day'] as number) + 1,
    },
  });
}

/** A flood bank laid: each caller blamed and not yet eased is eased. */
function banked(ctx: SystemContext, e: SimEvent): void {
  for (const c of callsOf(ctx).filter((x) => x['blamed'] && !x['eased'])) {
    c['eased'] = e.id;
    const p = living(ctx, c['caller']);
    if (p) addMemory(ctx, p.id, ctx.content.callings.dark.sky.bank, e.id);
  }
}

const READERS: Readonly<Record<string, (ctx: SystemContext, e: SimEvent) => void>> = {
  'weather.droughtEnded': thanked,
  'weather.flood': blamed,
  'build.bankLaid': banked,
};

/** Each hour: the lines since the last look, while any call was made. */
export function skyLines(ctx: SystemContext): void {
  const { world, state } = ctx;
  const fresh = linesAfter(world.log, state['skySeen'] ?? 0);
  if (!fresh.length) return;
  state['skySeen'] = fresh.at(-1)!.id;
  if (!callsOf(ctx).length) return;
  for (const e of fresh) READERS[e.type]?.(ctx, e);
}
