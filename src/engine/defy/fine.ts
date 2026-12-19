// A fine (6E Slice 2, V-251 q3, V-256): a thief pays `hear.fine.times` what they took, a
// brawler `hear.fine.brawl` to the one they struck. It comes from their stash first (a miser's
// hoard too), then a tool they hold (counting `tool`), and goes to the one wronged (a grown-up
// still here), else to the store. They pay what they have; with nothing, the line says so.
import { list, type EntityRow } from '../core/index.ts';
import { alive, kinOf, personOf, removeEntity, tableOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { itemDef, itemsOf, layItem, slotFor, takeFrom, toolsChanged } from '../goods/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** The eldest grown kin of `dead` still here, but the killer `p`, who takes the blood price. */
function heirOf(ctx: SystemContext, dead: number, p: EntityRow): EntityRow | undefined {
  const { world, content } = ctx;
  return alive(world)
    .filter((q) => q.id !== p.id && kinOf(world, q, dead) && grown(world, content, q))
    .sort((a, b) => (a['born'] as number) - (b['born'] as number) || a.id - b.id)[0];
}

/** What `rows` cost, owed to whom (0: the store): a brawl to the one struck while a grown-up
 * still here, a killing's blood price to the dead one's eldest kin, a theft to the store. */
function debtsOf(
  ctx: SystemContext,
  p: EntityRow,
  rows: readonly EntityRow[],
): Map<number, number> {
  const f = ctx.content.defy.hear.fine;
  const owed = new Map<number, number>();
  for (const r of rows) {
    let to = 0;
    let n = f.times * (r['count'] as number);
    if (ctx.content.defy.hear.killing.acts.includes(r['act'] as string)) {
      n = ctx.content.defy.hear.killing.price;
      to = heirOf(ctx, r['victim'] as number, p)?.id ?? 0;
    } else if (r['act'] === 'brawled') {
      n = f.brawl;
      const q = personOf(ctx.world, r['victim']);
      if (q && q['status'] === 'alive' && grown(ctx.world, ctx.content, q)) to = q.id;
    }
    owed.set(to, (owed.get(to) ?? 0) + n);
  }
  return owed;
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
      const at = { x: to['x'], y: to['y'], z: to['z'] };
      Object.assign(item, { holder: to.id, owner: to.id, state: 'hid', ...at });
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

/** `p`'s own stash first, then the tools they hold. */
const goodsOf = (ctx: SystemContext, p: EntityRow): EntityRow[] =>
  itemsOf(ctx.world)
    .filter((i) => i['holder'] === p.id && i['owner'] === p.id)
    .filter((i) => i['state'] === 'hid' || i['state'] === 'hoard' || i['state'] === 'held')
    .sort((a, b) => Number(a['state'] === 'held') - Number(b['state'] === 'held') || a.id - b.id);

/** `n` owed to `to` paid from `p`'s goods: what was paid, in words, and what is left owing. */
function payOne(ctx: SystemContext, p: EntityRow, n: number, to: EntityRow | undefined) {
  let left = n;
  const paid: string[] = [];
  for (const item of goodsOf(ctx, p)) {
    if (left <= 0) break;
    const tool = item['state'] === 'held';
    const take = tool ? 1 : Math.min(left, item['count'] as number);
    const name = nameOf(ctx, item['kind'] as string);
    if (!give(ctx, item, take, to)) continue;
    left -= tool ? ctx.content.defy.hear.fine.tool : take;
    paid.push(tool ? `a ${name}` : `${take} ${name}`);
  }
  const whom = to ? ` to ${to['name'] as string}` : ' to the store';
  if (!paid.length) return { words: `nothing${whom}`, left };
  return { words: `${list(paid)}${whom}`, left };
}

/** The dead one's grown kin hold what `p` could not pay against them for life (`debt`). */
function owe(
  ctx: SystemContext,
  p: EntityRow,
  rows: readonly EntityRow[],
  debt: string,
  line: number,
) {
  const { world, content } = ctx;
  for (const r of rows)
    for (const q of alive(world))
      if (q.id !== p.id && kinOf(world, q, r['victim'] as number) && grown(world, content, q))
        addMemory(ctx, q.id, debt, line || (r['line'] as number), p.id);
}

/** `p` pays the fine for `rows`; returns it in words ("4 turnips and a hammer to Thora") and
 * whether it fell short. With `debt` (a blood price), what is left unpaid becomes the kin's memory. */
export function payFine(
  ctx: SystemContext,
  p: EntityRow,
  rows: readonly EntityRow[],
  debt?: string,
): { words: string; short: boolean } {
  const parts: string[] = [];
  let short = false;
  for (const [to, n] of [...debtsOf(ctx, p, rows)].sort((a, b) => b[0] - a[0])) {
    const r = payOne(ctx, p, n, personOf(ctx.world, to));
    parts.push(r.words);
    short ||= r.left > 0;
  }
  if (short && debt) owe(ctx, p, rows, debt, 0);
  const all = list(parts);
  if (all.startsWith('nothing') && parts.length === 1)
    return { words: `${all}, having nothing to give`, short };
  return { words: `${all}${short ? ', all they had' : ''}`, short };
}

/** V-370 q3: a sentence carried out on `p` (on `line`) for the death of a row's victim: the dead
 * one's grown kin set the killing aside (`blows.killed` about `p` goes, `killing.aside` comes), so
 * it opens no avenger. The feud between the houses (colony) runs on. */
export function setAside(
  ctx: SystemContext,
  p: EntityRow,
  rows: readonly EntityRow[],
  line: number,
) {
  const { world, content } = ctx;
  const killed = content.defy.blows.killed;
  for (const r of rows) {
    if (personOf(world, r['victim'])?.['status'] !== 'dead') continue;
    for (const q of alive(world)) {
      if (q.id === p.id || !kinOf(world, q, r['victim'] as number) || !grown(world, content, q))
        continue;
      const held = tableOf(world, 'memory').filter(
        (m) => m['person'] === q.id && m['memory'] === killed && m['about'] === p.id,
      );
      if (!held.length) continue;
      for (const m of held) removeEntity(world, 'memory', m.id);
      addMemory(ctx, q.id, content.defy.hear.killing.aside, line, p.id);
    }
  }
}
