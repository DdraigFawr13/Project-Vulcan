// The river kept holy (6F Slice 3, V-287 q5): a creed of a faith in `worship.river.faiths` (the
// Wells, the River Mothers) gives the river one food from the store on the first day of `month`
// at `hour`, before the wet months: its priest does (`faith.riverOffering`). With no living
// priest, or no food in the store, the offering is skipped with a line saying why. A flood that
// tops within the year after a skipped offering becomes `faith.riverAngry`, which the tales copy
// (tale `flood`). Weather never reads any of this.
import { clockAt, TICKS_PER_DAY, yearNow, type EntityRow } from '../core/index.ts';
import { addEntity, type Schemas, entityIf } from '../entity/index.ts';
import { itemDef, itemsOf, inStore, takeFrom } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { creedsOf, faithWords, fill, holdersOf } from './tables.ts';

export const RIVER_TABLES: Schemas = {
  /** A creed's offering to the river: its year, the line, 1 if skipped, 1 once a flood told it. */
  offering: {
    creed: 'entity',
    year: 'int',
    tick: 'int',
    line: 'event',
    skipped: 'count',
    told: 'count',
  },
};

const offeringsOf = (ctx: SystemContext): EntityRow[] => ctx.world.entities['offering'] ?? [];

/** One food item lying in the store (seed and last-resort food are not given), if any. */
function foodInStore(ctx: SystemContext): EntityRow | undefined {
  const { world, content } = ctx;
  const food = (k: string) =>
    content.life.eat[k] !== undefined && !content.life.lastResort.includes(k);
  return itemsOf(world).find(
    (i) =>
      !i['holder'] &&
      food(i['kind'] as string) &&
      inStore(world, i['x'] as number, i['y'] as number, i['z'] as number),
  );
}

/** A creed's offering this year, or the line saying why there is none. */
function offer(ctx: SystemContext, creed: EntityRow, month: string): void {
  const { world, content } = ctx;
  const why = content.worship.river.why;
  const priest = entityIf(
    world,
    'person',
    creed['priest'] as number,
    (p) => p['status'] === 'alive',
  );
  const item = priest && foodInStore(ctx);
  const faith = faithWords(creed);
  const year = yearNow(world, content);
  let line: number;
  if (priest && item) {
    const gift = `some ${itemDef(content, item['kind'] as string)?.name ?? item['kind']}`;
    takeFrom(world, item, 1);
    line = ctx.emit('faith.riverOffering', {
      actors: [priest.id],
      causes: [creed['named'] as number].filter((l) => l > 0),
      data: { name: priest['name'] as string, title: creed['title'] as string, faith, gift },
    });
  } else {
    const reason = priest ? why.food : fill(why.priest, { title: creed['title'] as string });
    line = ctx.emit('faith.offeringSkipped', {
      causes: [creed['line'] as number].filter((l) => l > 0),
      data: { faith, month, why: reason },
    });
  }
  const skipped = priest && item ? 0 : 1;
  addEntity(world, 'offering', { creed: creed.id, year, tick: world.tick, line, skipped, told: 0 });
}

/** Whether a creed keeps the river holy, has holders, and has made no offering this year. */
function keeps(ctx: SystemContext, creed: EntityRow): boolean {
  const { world, content } = ctx;
  if (!content.worship.river.faiths.includes(creed['faith'] as string)) return false;
  const year = yearNow(world, content);
  if (offeringsOf(ctx).some((o) => o['creed'] === creed.id && o['year'] === year)) return false;
  return holdersOf(world, creed.id).length > 0;
}

/** Each hour: the offerings on their day, and a flood after a skipped one told as the river's due. */
export function riverHour(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const r = content.worship.river;
  const at = clockAt(world.tick, content.calendar);
  const month = content.calendar.monthNames.indexOf(r.month);
  if (at.month === month && at.day === 1 && at.hour === r.hour && !at.minute)
    for (const creed of creedsOf(world)) if (keeps(ctx, creed)) offer(ctx, creed, r.month);
  const top = world.systems['weather']?.['top'] ?? 0;
  if (!top || top === state['floodSeen']) return;
  state['floodSeen'] = top;
  const year = content.calendar.daysPerMonth * content.calendar.monthsPerYear * TICKS_PER_DAY;
  for (const o of offeringsOf(ctx)) {
    if (!o['skipped'] || o['told'] || world.tick - (o['tick'] as number) > year) continue;
    const creed = creedsOf(world).find((c) => c.id === o['creed']);
    if (!creed) continue;
    o['told'] = 1;
    ctx.emit('faith.riverAngry', {
      causes: [top, o['line'] as number],
      data: { faith: creed['name'] as string, month: r.month },
    });
  }
}
