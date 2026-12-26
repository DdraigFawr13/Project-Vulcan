// How an outbreak begins (V-383 q4): a due threat waits for a real first case, always one named
// grown-up: a newcomer from a neighbour with sickness on its record, whoever dealt with such a
// neighbour's cart, whoever drinks a fouled water, or one who sleeps in a house with more sleepers
// than places (the flux in warm weather, the chill in cold).
import { cheb, TICKS_PER_DAY, type EntityRow, type IllDef } from '../core/index.ts';
import { addEntity, alive, people, tableOf } from '../entity/index.ts';
import { bedsOf, greenOf, houseCalled, housesOf, sleepsIn } from '../build/index.ts';
import { spotOf } from '../band/index.ts';
import { grown } from '../family/index.ts';
import { expose, guarded, illDef } from '../health/index.ts';
import { findEvent } from '../log/index.ts';
import { neighboursOf } from '../region/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { threatsDue } from '../story/index.ts';
import { outbreakNow } from './tables.ts';

export interface First {
  p: EntityRow;
  ill: string;
  /** How they came by it, in the words of their own sickness line. */
  how: string;
  cause: number;
  /** The surface tile drunk from, + 1. */
  water?: number;
}

/** `f` is the first ill: their own line, then the outbreak's, naming them and the cause. */
export function begin(ctx: SystemContext, f: First): boolean {
  const { world, content } = ctx;
  const def = illDef(content, f.ill);
  const opts = { sure: true, shows: 0, ...(f.water && { water: f.water }) };
  const bout = expose(ctx, f.p, f.ill, f.how, [f.cause], opts);
  if (!bout || !def) return false;
  const line = ctx.emit('outbreak.began', {
    causes: [bout['line'] as number],
    actors: [f.p.id],
    data: { name: f.p['name'] as string, a: def.a, ill: def.name, how: f.how },
  });
  addEntity(world, 'outbreak', {
    ...{ ill: f.ill, first: f.p.id, line, at: world.tick, last: world.tick },
    ...{ cases: [f.p.id], dead: [], over: 0 },
  });
  return true;
}

/** The storyteller's outbreak waiting for its first case, if none runs. */
const dueNow = (ctx: SystemContext): EntityRow | undefined =>
  outbreakNow(ctx.world) ? undefined : threatsDue(ctx.world, 'outbreak')[0];

/** Whether `p` could be the first: grown, and not ill or still safe from it after a bout. */
const could = (ctx: SystemContext, p: EntityRow, def: IllDef): boolean =>
  grown(ctx.world, ctx.content, p) && !guarded(ctx, p.id, def);

/** Whether `p` came to the valley within `days`, by the line of their coming. */
const cameLately = (ctx: SystemContext, p: EntityRow, days: number): boolean => {
  const line = (p['stranger'] as number) || (p['arrived'] as number);
  const came = line && findEvent(ctx.world.log, line);
  return !!came && ctx.world.tick - came.tick < days * TICKS_PER_DAY;
};

/** A newcomer from a sick neighbour, or whoever stands by its cart. */
function fromAway(ctx: SystemContext): First | undefined {
  const { world, content } = ctx;
  const { fresh, cart: near, words } = content.outbreak;
  for (const n of neighboursOf(world.seed, content)) {
    const def = n.sick && illDef(content, n.sick.ill);
    if (!def) continue;
    const say = (t: string) => t.replace('{place}', n.name).replace('{ill}', def.name);
    const came = people(world).find(
      (p) =>
        ['alive', 'stranger'].includes(p['status'] as string) &&
        p['home'] === n.name &&
        (p['stranger'] as number) > 0 &&
        cameLately(ctx, p, fresh) &&
        could(ctx, p, def),
    );
    if (came)
      return {
        p: came,
        ill: def.id,
        how: say(words['stranger']!),
        cause: came['stranger'] as number,
      };
    const cart = tableOf(world, 'cart').find(
      (c) => c['place'] === n.name && (c['until'] as number) > world.tick,
    );
    if (!cart) continue;
    const far = (p: EntityRow) => cheb(spotOf(p), greenOf(world));
    const by = alive(world)
      .filter((p) => far(p) <= near && could(ctx, p, def))
      .sort((a, b) => far(a) - far(b) || a.id - b.id)[0];
    if (by) return { p: by, ill: def.id, how: say(words['cart']!), cause: cart['line'] as number };
  }
  return undefined;
}

/** One asleep in a house with more sleepers than places. */
function crowded(ctx: SystemContext): First | undefined {
  const { world, content } = ctx;
  const { words, warm, ills } = content.outbreak;
  const ill = (world.systems['weather']?.['temp'] ?? 0) >= warm ? ills.warm : ills.cold;
  const def = illDef(content, ill)!;
  for (const h of housesOf(world).filter((r) => !r['of'] && r['state'] === 'built')) {
    const { sleepers, room } = bedsOf(world, content, h);
    if (sleepers <= room) continue;
    const p = alive(world).find(
      (q) =>
        q['doing'] === 'sleep' && sleepsIn(world, content, q.id)?.id === h.id && could(ctx, q, def),
    );
    if (!p) continue;
    const how = words['crowd']!.replace('{house}', houseCalled(ctx, h))
      .replace('{count}', String(sleepers))
      .replace('{room}', String(room));
    return { p, ill, how, cause: h['line'] as number };
  }
  return undefined;
}

/** Hourly: a due outbreak takes the first who comes from a sick place, else the crowded. */
export function takeOutbreak(ctx: SystemContext): void {
  const due = dueNow(ctx);
  if (!due) return;
  const first = fromAway(ctx) ?? crowded(ctx);
  if (first && begin(ctx, first)) due['state'] = 'taken';
}

/** `p` drank fouled water (care `foul.ts`): remembered as a cause for the storyteller, and with an
 * outbreak due they are the first. True when it took them. */
export function foulDrink(
  ctx: SystemContext,
  p: EntityRow,
  how: string,
  cause: number,
  tile: number,
) {
  const state = (ctx.world.systems['outbreak'] ??= {});
  Object.assign(state, { foul: ctx.world.tick + 1, foulLine: cause });
  const due = dueNow(ctx);
  const ill = ctx.content.health.sick.foulIll;
  if (!due || !could(ctx, p, illDef(ctx.content, ill)!)) return false;
  if (!begin(ctx, { p, ill, how, cause, water: tile + 1 })) return false;
  due['state'] = 'taken';
  return true;
}
