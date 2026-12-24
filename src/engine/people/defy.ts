// The people's side of defiance (P6.7, V-160; engine defy decides, this acts): working slowly
// idles one work minute in `slow.every`; someone held back by nothing eats their stash first;
// a sentence sat on the green (the stocks) keeps them there through the working day, and one of
// extra work keeps them working to bedtime; someone leaving walks out by their home's road and, once
// off the map, is gone with their clothes, bedroll and stash; tools and loads are left behind.
import type { EntityRow } from '../core/index.ts';
import {
  hideFromBarn,
  leavingOf,
  raidsBarn,
  sentenceOf,
  slacks,
  stashOf,
  takesWith,
} from '../defy/index.ts';
import { barnSpot, bedOwnedBy, crossOf, greenOf } from '../build/index.ts';
import { dropTithe, itemsOf } from '../goods/index.ts';
import { stopFor } from '../health/index.ts';
import { removeEntity, moveItem } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { edgeSpot, toGreen, eat, walkTo } from '../band/index.ts';
import { campOf, intoWoods } from '../outlaw/index.ts';

/** A minute idled at work by someone working slowly. */
export const slacking = (ctx: SystemContext, p: EntityRow): boolean =>
  slacks(ctx.world, ctx.content, p.id);

/** Hungry and free to eat: their pocketed stash first, where they stand (food only: a
 * grave-robber's grave goods are kept for the pedlar). */
export function eatStash(ctx: SystemContext, p: EntityRow): boolean {
  const stash = stashOf(ctx.world, p.id);
  if (!stash || !((ctx.content.life.eat[stash['kind'] as string] ?? 0) > 0)) return false;
  eat(ctx, p, stash);
  p['doing'] = '';
  return true;
}

/** Whether `p` works on to bedtime today (a sentence of extra work). */
export const extraWork = (ctx: SystemContext, p: EntityRow): boolean =>
  !!sentenceOf(ctx.world, ctx.content, p.id, 'work');

/** In working hours on a day in the stocks: to the green and stay there. */
export function inStocks(ctx: SystemContext, p: EntityRow, hours: boolean): boolean {
  if (!hours || !sentenceOf(ctx.world, ctx.content, p.id, 'green')) return false;
  if (p['doing'] !== 'stocks') stopFor(ctx, p, false);
  p['doing'] = 'stocks';
  // At the stocks once they stand (6E Slice 8: engine marks' table, read as data), else by the
  // market cross once one stands (6D Slice 6), where a sentence is seen at market.
  const stocks = (ctx.world.entities['stocks'] ?? []).find((r) => !r['fell']);
  const cross = crossOf(ctx.world);
  const g = stocks
    ? { x: stocks['x'] as number, y: stocks['y'] as number, z: 0 }
    : cross
      ? { x: cross['x'] as number, y: (cross['y'] as number) + 1, z: 0 }
      : greenOf(ctx.world);
  const near = Math.max(Math.abs((p['x'] as number) - g.x), Math.abs((p['y'] as number) - g.y));
  if ((p['path'] as number[]).length === 0 && (near > 1 || p['z'] !== 0))
    if ((!cross && !stocks) || !walkTo(ctx, p, g)) toGreen(ctx, p);
  return true;
}

/** Someone going to the outlaws' camp (6E Slice 3) walks there; there (or with no way) they are
 * out in the woods. True while they are going. */
function toCamp(ctx: SystemContext, p: EntityRow): boolean {
  const camp = campOf(ctx.world, p.id);
  if (!camp) return false;
  if (p['doing'] !== 'leave') stopFor(ctx, p, false);
  p['doing'] = 'leave';
  if ((p['path'] as number[]).length) return true;
  const there = p['x'] === camp.x && p['y'] === camp.y && p['z'] === camp.z;
  if (!there && walkTo(ctx, p, camp)) return true;
  intoWoods(ctx, p);
  return true;
}

/** Someone leaving walks to the edge on their home's side; there (or with no way) they are gone
 * with what they own and carry. True while they are leaving. */
export function departing(ctx: SystemContext, p: EntityRow): boolean {
  if (toCamp(ctx, p)) return true;
  if (!leavingOf(ctx.world, p.id)) return false;
  if (p['doing'] !== 'leave') stopFor(ctx, p, false);
  p['doing'] = 'leave';
  if ((p['path'] as number[]).length) return true;
  const edge = edgeSpot(ctx.world, ctx.content, (p['homeDir'] as string) || 'south');
  const there = edge && p['x'] === edge.x && p['y'] === edge.y && p['z'] === edge.z;
  if (edge && !there && walkTo(ctx, p, edge)) return true;
  gone(ctx, p);
  return true;
}

/** Off the map: what they take goes with them, the rest is left where they stand, their bed is
 * free. */
function gone(ctx: SystemContext, p: EntityRow): void {
  for (const i of [...itemsOf(ctx.world)]) {
    if (i['holder'] === p.id) dropTithe(ctx.world, i);
    if (takesWith(ctx.content, i, p.id)) removeEntity(ctx.world, 'item', i.id);
    else if (i['holder'] === p.id || i['owner'] === p.id)
      moveItem(i, { holder: 0, owner: 0, x: p['x'], y: p['y'], z: p['z'] });
  }
  const bed = bedOwnedBy(ctx.world, p.id);
  if (bed) bed['owner'] = 0;
  p['status'] = 'gone';
}

/** At leisure (6C Slice 2): someone with a reason to take from the tithe barn walks there, takes
 * and hides it at home (engine defy decides). True while they are about it. */
export function raiding(ctx: SystemContext, p: EntityRow): boolean {
  const at = barnSpot(ctx.world);
  if (p['doing'] === 'raid') {
    if ((p['path'] as number[]).length) return true;
    p['doing'] = '';
    if (at && p['x'] === at.x && p['y'] === at.y && p['z'] === at.z) hideFromBarn(ctx, p);
    return false;
  }
  if (!at || !raidsBarn(ctx, p) || !walkTo(ctx, p, at)) return false;
  p['doing'] = 'raid';
  return true;
}
