// The world's answer at the pedlar's cart (6E Slice 6 part 2, V-333): a town path that the
// pedlar shuns (townpaths.json `shun`, the cult town) sees his cart keep away one visit in `shun`
// (state `shunned` counts the visits since it began), read from the town path system's state as
// data (the count starts with the first visit, so that one keeps away); and a light-fingered holder or a grave-robber
// with a stash sells it to a cart that comes, a line; the stash leaves with the cart and nothing is laid in its place (so nothing is sold twice).
// Only the pedlar's own carts: once the lord grants a market, market days bring the carts.
import { heldTownPath } from '../core/index.ts';
import { stashOf } from '../defy/index.ts';
import { alive, pathOf, removeEntity } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import type { Source } from './cart.ts';

/** Whether the pedlar's cart from `src` keeps away from this town path today (a line if so). */
export function shuns(ctx: SystemContext, src: Source): boolean {
  const { world, content, state } = ctx;
  const town = heldTownPath(world, content);
  if (!town?.def.shun) {
    state['shunned'] = 0;
    return false;
  }
  const n = state['shunned'] ?? 0;
  state['shunned'] = n + 1;
  if (n % town.def.shun !== 0) return false;
  ctx.emit('market.cartShunned', {
    causes: [town.line],
    data: { from: src.from, epithet: town.def.epithet },
  });
  return true;
}

/** Each light-fingered holder or grave-robber (town.json `fence.paths`) with a stash sells it to
 * the cart on line `line`. */
export function fence(ctx: SystemContext, src: Source, line: number): void {
  const { world, content } = ctx;
  for (const p of alive(world)) {
    if (!content.town.market.fence.paths.includes(pathOf(world, p.id)?.['path'] as string))
      continue;
    const stash = stashOf(world, p.id);
    // Food hidden from the tithe barn stays for the reeve to find (lord `tithe.ts`).
    const barn = (world.entities['hidden'] ?? []).some((h) => h['item'] === stash?.id);
    if (!stash || barn) continue;
    const name = (id: string) => (content.items.find((d) => d.id === id)?.name ?? id).toLowerCase();
    ctx.emit('market.fenced', {
      causes: [line, stash['made'] as number].filter((c) => c > 0),
      actors: [p.id],
      data: {
        ...{
          name: p['name'] as string,
          count: stash['count'] as number,
          what: name(stash['kind'] as string),
        },
        from: src.from,
      },
    });
    removeEntity(world, 'item', stash.id);
  }
}
