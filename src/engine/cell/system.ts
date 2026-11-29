// The hermit's cell (6E Slice 4, V-262 q1 A, carried from V-187): daily at callings.json `hour`,
// a grown-up who keeps apart or is gloomy (`dark.cell.traits`), with no living spouse, after
// `misery` days low in spirits, the fresh loss of a spouse, parent or child (`losses`) or a fresh
// wound (`wounds`: a friend or sibling lost, kin cast out, shame, a refusal), chooses
// a spot for a cell past the town (build `siteApart`): `past` tiles beyond the town ring, trees
// round it, water near, `apart` from another cell, reachable from the green. They build it in
// free time (people `cell.ts`, `buildCell`) and then sleep there. A cell is left, and stands
// empty, when they die or go, wed, or are brought home (a dark path ending `home`). Once a life;
// never while a child of theirs is young.
import { list, lower, type EntityRow } from '../core/index.ts';
import { greenOf, ringOf, siteApart } from '../build/index.ts';
import { addEntity, alive, cellOf, kinOf, personName, personOf, tableOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { memoriesOf } from '../needs/index.ts';
import { canReach } from '../paths/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { clockAt, TICKS_PER_DAY } from '../core/index.ts';
import { CELL_TABLES, cellsOf } from './tables.ts';

/** A wound's words for the cell line: "was turned down by Aud". */
function woundWords(ctx: SystemContext, m: EntityRow): string {
  const text = ctx.content.memories.find((d) => d.id === m['memory'])?.text ?? '';
  return lower(text.replace('{about}', personName(ctx.world, m['about'], 'someone')));
}

/** Why `p` would go apart now, and the line behind it; undefined if nothing drives them. */
function drivenApart(ctx: SystemContext, p: EntityRow): { why: string; line: number } | undefined {
  const { world, content } = ctx;
  const rule = content.callings.dark.cell;
  const loss = memoriesOf(world, p.id)
    .filter((m) => rule.losses.includes(m['memory'] as string))
    .filter((m) => kinOf(world, p, m['about'] as number))
    .sort((a, b) => (b['line'] as number) - (a['line'] as number))[0];
  if (loss) {
    const gone = personOf(world, loss['about'])?.['status'] === 'dead' ? 'died' : 'left';
    const who = personName(world, loss['about'], 'kin');
    return { why: `since ${who} ${gone}`, line: loss['line'] as number };
  }
  const wound = memoriesOf(world, p.id)
    .filter((m) => rule.wounds.includes(m['memory'] as string))
    .sort((a, b) => (b['line'] as number) - (a['line'] as number))[0];
  if (wound) return { why: woundWords(ctx, wound), line: wound['line'] as number };
  const low = tableOf(world, 'defy').find((r) => r['person'] === p.id);
  const days = (low?.['misery'] as number) ?? 0;
  if (days < rule.misery) return undefined;
  const line = (low?.['line'] as number) || ((p['arrived'] as number) ?? 0);
  return { why: `low in spirits ${days} days`, line };
}

/** Whether `p` might go apart: a trait that keeps them apart, grown, no living spouse, no cell
 * before. */
function apartKind(ctx: SystemContext, p: EntityRow): string | undefined {
  const { world, content } = ctx;
  if (!grown(world, content, p) || cellsOf(world).some((c) => c['person'] === p.id)) return;
  if (personOf(world, p['partner'])?.['status'] === 'alive') return;
  // Never while a child of theirs is still young: they are not left alone at night.
  if (
    alive(world).some(
      (q) => kinOf(world, p, q.id) && q['partner'] !== p.id && !grown(world, content, q),
    )
  )
    return;
  const traits = tableOf(world, 'trait')
    .filter(
      (t) =>
        t['person'] === p.id && content.callings.dark.cell.traits.includes(t['trait'] as string),
    )
    .map((t) => content.traits.find((d) => d.id === t['trait'])?.name.toLowerCase() ?? '');
  return traits.length ? list(traits) : undefined;
}

/** Chooses `p`'s spot: past the town ring with trees and water, apart from other cells. */
function choose(
  ctx: SystemContext,
  p: EntityRow,
  kind: string,
  drive: { why: string; line: number },
) {
  const { world, content } = ctx;
  const rule = content.callings.dark.cell;
  const open = cellsOf(world).filter((c) => !c['ended']);
  const g = greenOf(world);
  const ok = (x: number, y: number) =>
    open.every(
      (c) =>
        Math.max(Math.abs((c['x'] as number) - x), Math.abs((c['y'] as number) - y)) >= rule.apart,
    ) && canReach(content, world.map, g, { x, y, z: 0 });
  const tried = `nosite#${p.id}`; // no spot found: look again a month on, not every day
  if (world.tick - ((ctx.state[tried] as number) ?? -Infinity) < rule.misery * TICKS_PER_DAY)
    return;
  const reach = ringOf(world, content) + rule.past;
  const at = siteApart(
    world,
    content,
    { reach, trees: rule.trees, near: rule.near, water: rule.water },
    ok,
  );
  if (!at) {
    ctx.state[tried] = world.tick;
    return;
  }
  const why = `${kind}, ${drive.why}`;
  const line = ctx.emit('cell.chosen', {
    causes: [drive.line].filter((c) => c > 0),
    actors: [p.id],
    data: { name: p['name'] as string, where: at.where, why },
  });
  addEntity(world, 'cell', {
    ...{ person: p.id, x: at.x, y: at.y, where: at.where, line, why },
    ...{ work: 0, built: 0, since: world.tick, ended: 0 },
  });
}

/** Why `c`'s hermit leaves it now ("is dead"), or undefined while they stay. */
function leaving(ctx: SystemContext, c: EntityRow): { why: string; cause: number } | undefined {
  const { world } = ctx;
  const p = personOf(world, c['person']);
  if (!p || p['status'] !== 'alive') return { why: '', cause: 0 };
  const spouse = personOf(world, p['partner']);
  if (spouse?.['status'] === 'alive')
    return { why: `to live with ${spouse['name'] as string}`, cause: c['line'] as number };
  const home = tableOf(world, 'path').find(
    (r) =>
      r['person'] === p.id &&
      r['end'] === ctx.content.callings.dark.cell.home &&
      (r['ended'] as number) >= (c['since'] as number),
  );
  return home ? { why: 'brought home', cause: home['line'] as number } : undefined;
}

/** The day's look: cells left, then who goes apart. */
function cellDay(ctx: SystemContext): void {
  const { world } = ctx;
  for (const c of cellsOf(world).filter((x) => !x['ended'])) {
    const left = leaving(ctx, c);
    if (!left) continue;
    c['ended'] = world.tick;
    const p = personOf(world, c['person']);
    if (!left.why || !p) continue;
    ctx.emit('cell.left', {
      causes: [left.cause, (c['built'] as number) || (c['line'] as number)].filter((l) => l > 0),
      actors: [p.id],
      data: { name: p['name'] as string, where: c['where'] as string, why: left.why },
    });
  }
  for (const p of alive(world)) {
    if (cellOf(world, p.id)) continue;
    const kind = apartKind(ctx, p);
    const drive = kind && drivenApart(ctx, p);
    if (kind && drive) choose(ctx, p, kind, drive);
  }
}

export const cellSystem: System = {
  id: 'cell',
  every: 'hour',
  emits: ['cell.chosen', 'cell.built', 'cell.left'],
  tables: CELL_TABLES,
  run(ctx) {
    const { world, content } = ctx;
    if (clockAt(world.tick, content.calendar).hour !== content.callings.hour) return;
    cellDay(ctx);
  },
};
