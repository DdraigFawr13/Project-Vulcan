// Laying the dead for good (V-434 q5): under the dead law's Burn the graves of those who walk are
// opened and burned at the day's end, and an order raises cairns over them instead; each as far as
// the logs or stones in the store go. A grave with a child in it never opens and never needs it.
import { list, type EngineContent, type EntityRow, type WorldState } from '../core/index.ts';
import { entityOf, tableOf } from '../entity/index.ts';
import { fromStore, storeCounts } from '../goods/index.ts';
import { burning } from '../rite/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { fillWords, hostNow, nameInLife, restless } from './tables.ts';

type How = 'burn' | 'cairn';

const needOf = (content: EngineContent, how: How) =>
  content.health.burial[how === 'burn' ? 'pyre' : 'cairn'];

/** The graves to settle, and what settling all of them takes of what is in the store. */
export function settleNeed(world: WorldState, content: EngineContent, how: How) {
  const host = hostNow(world);
  const graves = host ? restless(world, host).length : 0;
  const { item, count } = needOf(content, how);
  return { graves, item, need: graves * count, have: storeCounts(world, [item]).get(item) ?? 0 };
}

/** Whether cairns are ordered over the graves of those who walk now. */
export const cairnsOrdered = (world: WorldState): boolean => !!hostNow(world)?.['cairn'];

/** The command `cairnGraves`: from the day's end, stones over the graves the dead rose from. */
export function cairnGraves(ctx: SystemContext, cause: number): void {
  const host = hostNow(ctx.world);
  const why = !host?.['rose'] ? 'none of the dead walk' : host['cairn'] ? 'it is ordered' : '';
  if (why) {
    ctx.emit('command.refused', { causes: [cause], data: { kind: 'cairnGraves', reason: why } });
    return;
  }
  host!['cairn'] = ctx.emit('host.cairns', { causes: [cause, host!['rose'] as number] });
}

/** How the graves are to be settled now, and the line that says so: the law, else the order. */
function wayNow(ctx: SystemContext, host: EntityRow): { how: How; by: number } | undefined {
  const { world, content } = ctx;
  if (!host['rose']) return undefined;
  if (burning(ctx)) {
    const law = tableOf(world, 'law').find((l) => l['law'] === content.health.burial.law);
    return { how: 'burn', by: (law?.['line'] as number | undefined) ?? 0 };
  }
  return host['cairn'] ? { how: 'cairn', by: host['cairn'] as number } : undefined;
}

/** At the day's end: the graves are burned, or cairns raised over them, as far as the stuff goes;
 * with too little for any, that is said once. */
export function settleGraves(ctx: SystemContext, host: EntityRow): void {
  const { world, content } = ctx;
  const way = wayNow(ctx, host);
  const waiting = restless(world, host).filter((w) => w['state'] === 'rest');
  if (!way || !waiting.length) return;
  const { item, count } = needOf(content, way.how);
  const have = storeCounts(world, [item]).get(item) ?? 0;
  const done = waiting.slice(0, Math.floor(have / count));
  const causes = [way.by, host['night'] as number].filter((c) => c > 0);
  const what = content.items.find((i) => i.id === item)?.name ?? item;
  if (!done.length) {
    if (!host['short']) ctx.emit('host.short', { causes, data: { what, need: count } });
    host['short'] = 1;
    return;
  }
  fromStore(world, item, count * done.length);
  const { words } = content.host;
  const line = ctx.emit('host.settled', {
    causes,
    actors: done.map((w) => w['person'] as number),
    data: {
      ...{ names: list(done.map((w) => nameInLife(world, w))), how: words[way.how]! },
      ...{ were: done.length > 1 ? 'were' : 'was', what, count: count * done.length },
      short: done.length < waiting.length ? fillWords(words['short']!, { what }) : '',
    },
  });
  for (const w of done) {
    const g = entityOf(world, 'grave', w['grave'] as number)!;
    Object.assign(w, { state: 'laid', path: [] });
    // A pyre leaves no grave, as at a burial (health `buryAtDayEnd`).
    Object.assign(g, { rite: way.how, buried: line, ...(way.how === 'burn' && { x: -1, y: -1 }) });
  }
}
