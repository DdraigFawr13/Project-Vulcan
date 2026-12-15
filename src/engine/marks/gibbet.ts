// The gibbet (6E Slice 7, V-327 q3): a hanged body hangs on a gibbet by the green a season
// (`marks.gibbet.hangs` days) as a warning, then is cut down and goes to the dead law (build
// `toBury` reads the table as data); the empty gibbet stands `stands` days more, then comes down.
// Never a child (the gallows never hang one).
import { TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { greenOf } from '../build/index.ts';
import { addEntity } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { besideGreen, gibbetsOf } from './tables.ts';

/** `p`, hanged at line `line`, is hung on a gibbet by the green. */
export function raiseGibbet(ctx: SystemContext, p: EntityRow, line: number): void {
  // On the green itself only when no tile near it is free.
  const at = besideGreen(ctx.world, ctx.content, 2, 8) ?? greenOf(ctx.world);
  addEntity(ctx.world, 'gibbet', {
    ...{ person: p.id, x: at.x, y: at.y, line, hung: ctx.world.tick },
    ...{ down: 0, fell: 0 },
  });
  Object.assign(p, { x: at.x, y: at.y, z: 0 });
  ctx.emit('mark.gibbet', {
    causes: [line],
    actors: [p.id],
    data: { name: p['name'] as string },
  });
}

/** Each day: a season on, the hanged are cut down; a year after, the gibbet comes down. */
export function gibbetDay(ctx: SystemContext): void {
  const { world, content } = ctx;
  const g = content.tales.marks.gibbet;
  for (const r of gibbetsOf(world)) {
    const name = (world.entities['person'] ?? []).find((p) => p.id === r['person'])?.['name'];
    const since = world.tick - (r['hung'] as number);
    if (!r['down'] && since >= g.hangs * TICKS_PER_DAY)
      r['down'] = ctx.emit('mark.cutDown', {
        causes: [r['line'] as number],
        actors: [r['person'] as number],
        data: { name: String(name ?? 'the hanged') },
      });
    else if (r['down'] && !r['fell'] && since >= (g.hangs + g.stands) * TICKS_PER_DAY)
      r['fell'] = ctx.emit('mark.gibbetDown', {
        causes: [r['down'] as number],
        data: { name: String(name ?? 'the hanged') },
      });
  }
}
