// Into the woods and out again (6E Slice 3, V-261): someone who reaches the camp is out of the
// valley's days (status `outlaw`) with what they took, their stash eaten at the camp; their bed
// is anyone's. Coming home they walk in from the camp; taken by the lord's men or gone down the
// road they are `gone`. When nobody is left at the camp whom the followers came for, the
// followers come home too, and an empty camp ends.
import { list, type EntityRow } from '../core/index.ts';
import { bedOwnedBy } from '../build/index.ts';
import { takesWith } from '../defy/index.ts';
import { personOf, removeEntity, tableOf } from '../entity/index.ts';
import { dropTithe, itemsOf } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { outlawOf, outlawsOf } from './tables.ts';

const campRow = (ctx: SystemContext, o: EntityRow): EntityRow | undefined =>
  tableOf(ctx.world, 'camp').find((c) => c.id === o['camp']);

/** `p` reaches the camp (people `defy.ts`, or with no way there): out of the valley's days. */
export function intoWoods(ctx: SystemContext, p: EntityRow): void {
  const { world, content } = ctx;
  const o = outlawOf(world, p.id);
  const camp = o && campRow(ctx, o);
  if (!o || !camp) return;
  for (const i of [...itemsOf(world)]) {
    if (i['holder'] === p.id) dropTithe(world, i);
    if (takesWith(content, i, p.id)) {
      // A stash is food for the camp.
      if (i['state'] === 'hid' && content.life.eat[i['kind'] as string])
        camp['food'] = (camp['food'] as number) + (i['count'] as number);
      removeEntity(world, 'item', i.id);
    } else if (i['holder'] === p.id || i['owner'] === p.id)
      Object.assign(i, { holder: 0, owner: 0, x: p['x'], y: p['y'], z: p['z'] });
  }
  const bed = bedOwnedBy(world, p.id);
  if (bed) bed['owner'] = 0;
  Object.assign(p, { status: 'outlaw', doing: '', path: [], stride: 0 });
  Object.assign(p, { x: camp['x'], y: camp['y'], z: 0 });
  o['state'] = 'camp';
}

/** Outlaw row `o` leaves the camp: home (alive, walking in from the camp) or `gone`. */
export function leaveCamp(ctx: SystemContext, o: EntityRow, to: 'home' | 'gone'): void {
  const { world } = ctx;
  const p = personOf(world, o['person']);
  removeEntity(world, 'outlaw', o.id);
  if (!p) return;
  if (to === 'gone') Object.assign(p, { status: 'gone', doing: '', path: [] });
  else Object.assign(p, { status: 'alive', doing: '', path: [], stride: 0 });
}

/** Whether a camp still holds anyone the followers came for (the cast out, the lord's foes). */
const led = (rows: readonly EntityRow[]): boolean => rows.some((r) => r['why'] !== 'follow');

/** After someone leaves the camp: followers left with nobody to follow come home, with a line
 * citing `cause`; an empty camp ends. */
export function afterLeaving(ctx: SystemContext, camp: EntityRow, cause: number): void {
  const { world } = ctx;
  const rows = outlawsOf(world).filter((r) => r['camp'] === camp.id);
  if (rows.length && !led(rows)) {
    const names = rows.map((r) => personOf(world, r['person'])?.['name'] as string);
    ctx.emit('outlaw.home', {
      causes: [cause],
      actors: rows.map((r) => r['person'] as number),
      data: { name: list(names), why: 'nobody is left at the camp to follow' },
    });
    for (const r of rows) leaveCamp(ctx, r, 'home');
  }
  if (!outlawsOf(world).some((r) => r['camp'] === camp.id)) camp['ended'] = world.tick;
}

/** Each hour: an outlaw cast out a second time (defy's hearing) takes the road for good; the
 * rows of any who died on the way go. */
export function roads(ctx: SystemContext): void {
  const { world } = ctx;
  for (const o of [...outlawsOf(world)]) {
    // Died or gone on the way (hanged, hurt, starved): the row goes, and the camp may end.
    const who = personOf(world, o['person']);
    if (who?.['status'] !== 'alive' && who?.['status'] !== 'outlaw') {
      removeEntity(world, 'outlaw', o.id);
      const c = campRow(ctx, o);
      if (c && !outlawsOf(world).some((r) => r['camp'] === c.id)) c['ended'] = world.tick;
      continue;
    }
    const r = tableOf(world, 'leaving').find((x) => x['person'] === o['person']);
    const p = personOf(world, o['person']);
    if (!r || !p) continue;
    r['looked'] = 1;
    const camp = campRow(ctx, o);
    const line = ctx.emit('outlaw.road', {
      causes: [r['line'] as number],
      actors: [p.id],
      data: { name: p['name'] as string },
    });
    leaveCamp(ctx, o, 'gone');
    if (camp) afterLeaving(ctx, camp, line);
  }
}
