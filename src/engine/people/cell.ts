// The hermit's side of the cell (6E Slice 4, V-262 q1 A; engine cell decides who and where): in
// free time they walk out to the spot and build it, a minute at a time; once it stands they sleep
// there, out past the town, and walk in to work as before.
import type { EntityRow } from '../core/index.ts';
import { buildCell } from '../cell/index.ts';
import { cellOf } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { same, spotOf, walkTo } from '../band/index.ts';

const spotOfCell = (c: EntityRow) => ({ x: c['x'] as number, y: c['y'] as number, z: 0 });

/** One minute of free time: true while `p` walks out to their unbuilt cell or builds it. */
export function cellWork(ctx: SystemContext, p: EntityRow): boolean {
  const c = cellOf(ctx.world, p.id);
  if (!c || c['built']) return false;
  if ((p['path'] as number[]).length && p['doing'] === 'cell') return true;
  if (!same(spotOf(p), spotOfCell(c))) {
    if (!walkTo(ctx, p, spotOfCell(c))) return false;
    p['doing'] = 'cell';
    return true;
  }
  // Building is their leisure: it rests them as relaxing does.
  p['doing'] = 'relax';
  buildCell(ctx, c, p);
  return true;
}

/** At bedtime: someone whose cell stands goes there to sleep; false for everyone else. */
export function sleepsAtCell(ctx: SystemContext, p: EntityRow): boolean {
  const c = cellOf(ctx.world, p.id);
  if (!c?.['built']) return false;
  if (same(spotOf(p), spotOfCell(c))) p['path'] = [];
  else if (!walkTo(ctx, p, spotOfCell(c))) return false; // cut off: a bed in town instead
  p['doing'] = 'sleep';
  return true;
}
