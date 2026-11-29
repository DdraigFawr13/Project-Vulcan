// A fine (6E Slice 2, V-251 q3, V-256): a thief pays `hear.fine.times` what they took, a
// brawler `hear.fine.brawl` to the one they struck. It comes from their stash first, then a tool
// they hold (counting `tool`), and goes to the one wronged (a grown-up still here), else to the
// store. They pay what they have; with nothing, the line says so.
import { list, type EntityRow } from '../core/index.ts';
import { personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { itemDef, itemsOf, layItem, slotFor, takeFrom, toolsChanged } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** What `rows` cost in all, and who is owed it (0: the store). */
function owedOf(ctx: SystemContext, rows: readonly EntityRow[]): { n: number; to: number } {
  const f = ctx.content.defy.hear.fine;
  let n = 0;
  let to = 0;
  for (const r of rows) {
    if (r['act'] === 'brawled') {
      n += f.brawl;
      const q = personOf(ctx.world, r['victim']);
      if (!to && q && q['status'] === 'alive' && grown(ctx.world, ctx.content, q)) to = q.id;
    } else n += f.times * (r['count'] as number);
  }
  return { n, to };
}

const nameOf = (ctx: SystemContext, kind: string): string =>
  (itemDef(ctx.content, kind)?.name ?? kind).toLowerCase();

/** `n` of stack `item` go to person `to` (held, as a stash) or into the store. */
function give(ctx: SystemContext, item: EntityRow, n: number, to: EntityRow | undefined): boolean {
  const { world, content } = ctx;
  const kind = item['kind'] as string;
  const tool = item['state'] === 'held';
  if (to) {
    if (tool) {
      // A held tool lies on no tile: it is theirs now.
      Object.assign(item, { holder: to.id, owner: to.id });
      toolsChanged(world);
      return true;
    }
    if (n >= (item['count'] as number)) {
      Object.assign(item, { holder: to.id, owner: to.id, x: to['x'], y: to['y'], z: to['z'] });
      return true;
    }
    takeFrom(world, item, n);
    const id = layItem(
      world,
      {
        kind,
        count: n,
        x: to['x'] as number,
        y: to['y'] as number,
        z: to['z'] as number,
        made: item['made'] as number,
      },
      { owner: to.id, state: 'hid' },
    );
    const laid = itemsOf(world).find((i) => i.id === id);
    if (laid) laid['holder'] = to.id;
    return true;
  }
  const from = { x: item['x'] as number, y: item['y'] as number, z: item['z'] as number };
  const spot = slotFor(world, content, kind, tool ? 1 : n, from);
  if (!spot) return false;
  if (tool) {
    Object.assign(item, { holder: 0, owner: 0, state: '', ...spot });
    toolsChanged(world);
    return true;
  }
  takeFrom(world, item, n);
  layItem(world, { kind, count: n, ...spot, made: item['made'] as number });
  return true;
}

/** `p` pays the fine for `rows`; returns it in words ("4 turnips and a hammer to Thora"). */
export function payFine(ctx: SystemContext, p: EntityRow, rows: readonly EntityRow[]): string {
  const { world, content } = ctx;
  const { n, to } = owedOf(ctx, rows);
  const toward = personOf(world, to);
  const mine = itemsOf(world)
    .filter((i) => i['holder'] === p.id && i['owner'] === p.id)
    .filter((i) => i['state'] === 'hid' || i['state'] === 'held')
    .sort((a, b) => (a['state'] === b['state'] ? a.id - b.id : a['state'] === 'hid' ? -1 : 1));
  let left = n;
  const paid: string[] = [];
  for (const item of mine) {
    if (left <= 0) break;
    const tool = item['state'] === 'held';
    const take = tool ? 1 : Math.min(left, item['count'] as number);
    const name = nameOf(ctx, item['kind'] as string);
    if (!give(ctx, item, take, toward)) continue;
    left -= tool ? content.defy.hear.fine.tool : take;
    paid.push(tool ? `a ${name}` : `${take} ${name}`);
  }
  const whom = toward ? ` to ${toward['name'] as string}` : ' to the store';
  if (!paid.length) return `nothing${whom}, having nothing to give`;
  return `${list(paid)}${whom}${left > 0 ? ', all they had' : ''}`;
}
