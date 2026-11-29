// The miser's hoard (6E Slice 2, V-252, V-256). A stage whose `take` has `keep` puts food by in
// a hoard (item state `hoard`, defy `pilfer`), never eaten. In a lean season, a hungry grown-up
// who has heard the tale of the hoard robs it: the line names them, the hoard is theirs, and the
// miser holds it against them for life (a grudge revenge can open on). A miser who dies with
// `dark.rich.count` or more put by is found dead on a full chest.
import { type EntityRow } from '../core/index.ts';
import { hardTimes } from '../colony/index.ts';
import { alive, personOf, tableOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { itemsOf, itemDef } from '../goods/index.ts';
import { addMemory, memoriesOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { endPath } from './end.ts';
import { defOf } from './tables.ts';

/** What `person` has put by. */
export const hoardOf = (ctx: SystemContext, person: number): EntityRow[] =>
  itemsOf(ctx.world).filter((i) => i['owner'] === person && i['state'] === 'hoard');

const countOf = (items: readonly EntityRow[]): number =>
  items.reduce((n, i) => n + (i['count'] as number), 0);

/** A hungry grown-up who holds a tale of `p`'s hoard, and the lines behind it. */
function robberOf(ctx: SystemContext, p: EntityRow, tale: string) {
  const { world, content } = ctx;
  const stories = tableOf(world, 'story').filter((s) => s['tale'] === tale && s['about'] === p.id);
  for (const q of alive(world).sort((a, b) => a.id - b.id)) {
    if (q.id === p.id || !grown(world, content, q)) continue;
    const hungry = memoriesOf(world, q.id).find(
      (m) => m['memory'] === content.defy.starving.memory,
    );
    const heard = tableOf(world, 'tale').find(
      (t) => t['person'] === q.id && stories.some((s) => s.id === t['story']),
    );
    if (hungry && heard) return { q, cites: [heard['line'] as number, hungry['line'] as number] };
  }
  return undefined;
}

/** Daily: a hoard robbed in a lean season; the path ends `robbed`. */
export function robbed(ctx: SystemContext, row: EntityRow, p: EntityRow): boolean {
  const { world, content } = ctx;
  const def = defOf(content, row);
  if (!def.ends?.['robbed'] || !hardTimes(world, content)) return false;
  const hoard = hoardOf(ctx, p.id);
  const robber = hoard.length ? robberOf(ctx, p, `${def.id}-seen`) : undefined;
  if (!robber) return false;
  const { q } = robber;
  const what = hoard
    .map(
      (i) => `${i['count'] as number} ${(itemDef(content, i['kind'])?.name ?? '').toLowerCase()}`,
    )
    .join(', ');
  const line = ctx.emit('dark.robbed', {
    causes: [...robber.cites, row['line'] as number].filter((l) => l > 0),
    actors: [q.id, p.id],
    data: { name: q['name'] as string, other: p['name'] as string, what },
  });
  for (const i of hoard) {
    const at = { x: q['x'], y: q['y'], z: q['z'] };
    Object.assign(i, { owner: q.id, holder: q.id, state: 'hid', ...at });
  }
  addMemory(ctx, p.id, content.callings.dark.robbedBy, line, q.id);
  endPath(ctx, row, 'robbed', line, `${q['name'] as string} took it all`);
  return true;
}

/** A miser dead with a full hoard: found on a full chest. */
export function chest(ctx: SystemContext, row: EntityRow): boolean {
  const def = defOf(ctx.content, row);
  const p = personOf(ctx.world, row['person']);
  if (!def.ends?.['chest'] || !p || p['status'] !== 'dead') return false;
  const n = countOf(hoardOf(ctx, p.id));
  if (n < ctx.content.callings.dark.rich.count) return false;
  endPath(ctx, row, 'chest', row['feedLine'] as number, `${n} put by`);
  return true;
}
