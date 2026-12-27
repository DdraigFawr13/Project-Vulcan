// The gift system (P7 Slice 1, V-320, V-325), hourly, stream `magic`. Each hour it rolls a gift
// for every living member of the valley who has none yet (the founders in the first hour, a child
// the hour they are born, a newcomer the hour they are let stay), then the knacks and the days of
// study. A line only for Gifted or stronger: the player's, the valley does not know (V-320).
import { pronouns, TICKS_PER_DAY, TICKS_PER_HOUR, type EntityRow } from '../core/index.ts';
import { addEntity, personOf, ownItems } from '../entity/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { bondsDay } from './bonds.ts';
import { bookHour } from './books.ts';
import { burntHour } from './burnt.ts';
import { castHour } from './cast.ts';
import { splitHour } from './fight.ts';
import { knackHour } from './knack.ts';
import { learnHour } from './learn.ts';
import { outburstHour } from './outburst.ts';
import { overcast } from './overcast.ts';
import { signsHour } from './signs.ts';
import { rollGift, spotNear, type Rolled } from './roll.ts';
import { studyHour, wakeMonth } from './study.ts';
import { FRESH, GIFT_TABLES, giftOf, isGifted } from './tables.ts';

/** Where a child was born: their laid bedroll (put down at their mother's side), else where they
 * stand. */
function birthplace(ctx: SystemContext, p: EntityRow): { x: number; y: number } {
  const bed = ownItems(ctx.world, p.id).find(
    (i) => i['kind'] === ctx.content.life.cart.bedroll && i['state'] === 'laid',
  );
  const at = bed ?? p;
  return { x: at['x'] as number, y: at['y'] as number };
}

/** A child's Gifted parents' rows (none for one not born in the valley). */
function giftedParents(ctx: SystemContext, p: EntityRow): EntityRow[] {
  if (!p['bornLine']) return [];
  return [p['mother'], p['father']]
    .map((id) => giftOf(ctx.world, id as number))
    .filter((g): g is EntityRow => !!g && isGifted(ctx.content, g['tier'] as string));
}

/** " like her mother before her": the Gifted parent whose school the child took, else the first. */
function likeWords(ctx: SystemContext, p: EntityRow, parent: EntityRow | undefined): string {
  const w = ctx.content.gift.words;
  if (!parent) return '';
  const { their, them } = pronouns(p);
  return (w['parent'] ?? '')
    .replace('{their}', their)
    .replace('{them}', them)
    .replace('{parent}', (parent['sex'] === 'f' ? w['mother'] : w['father']) ?? '');
}

/** The line for a Gifted birth or newcomer, naming why the odds were raised. */
function tell(
  ctx: SystemContext,
  p: EntityRow,
  r: Rolled,
  parents: readonly EntityRow[],
  site: string,
): number {
  const { content, world } = ctx;
  const w = content.gift.words;
  const school = (content.schools.find((s) => s.id === r.school)?.name ?? r.school).toLowerCase();
  const data = { name: p['name'] as string, tier: w[`tier.${r.tier}`] ?? r.tier, school };
  if (!p['bornLine']) {
    const came = Math.max((p['stranger'] as number) || 0, (p['arrived'] as number) || 0);
    const causes = [came > 0 ? came : world.begunEvent];
    const unknown = w['unknown'] ?? '';
    return ctx.emit('gift.came', { causes, actors: [p.id], data: { ...data, unknown } });
  }
  const g = parents.find((x) => x['school'] === r.school) ?? parents[0];
  const pp = g && personOf(world, g['person'] as number);
  const near = site ? (w['spot'] ?? '').replace('{site}', site) : '';
  const causes = [p['bornLine'] as number, ...parents.map((x) => x['line'] as number)];
  return ctx.emit('gift.born', {
    causes: [...new Set(causes.filter((l) => l > 0))].sort((a, b) => b - a),
    actors: [p.id, ...(pp ? [pp.id] : [])],
    data: { ...data, why: `${likeWords(ctx, p, pp)}${near}` },
  });
}

/** Rolls `p`'s gift and keeps it. */
function roll(ctx: SystemContext, p: EntityRow): void {
  const { world, content } = ctx;
  const race = content.races.find((r) => r.id === p['race']) ?? content.races[0]!;
  const parents = giftedParents(ctx, p);
  const at = birthplace(ctx, p);
  const spot = p['bornLine'] ? spotNear(content, world.map.auraSpots, at.x, at.y) : undefined;
  const r = rollGift(
    ctx.rng(),
    content,
    race,
    parents.map((g) => g['school'] as string),
    spot?.school,
  );
  const why = parents.length ? (spot ? 'both' : 'parent') : spot ? 'spot' : '';
  const site = spot ? (content.gift.sites[spot.site] ?? spot.site) : '';
  const line = isGifted(content, r.tier) ? tell(ctx, p, r, parents, site) : 0;
  addEntity(world, 'gift', {
    ...{ person: p.id, tier: r.tier, school: r.school, power: r.power, why, line },
    ...FRESH,
  });
}

export const giftSystem: System = {
  id: 'gift',
  every: 'hour',
  stream: 'magic',
  emits: [
    ...['gift.born', 'gift.came', 'gift.knack', 'gift.awoke', 'gift.sign', 'gift.taught'],
    ...['gift.spell', 'gift.bond', 'gift.outburst', 'field.burst', 'gift.cast', 'gift.overcast'],
    ...['gift.fizzle', 'gift.spent', 'gift.seen', 'gift.split'],
  ],
  tables: GIFT_TABLES,
  run(ctx) {
    const { world } = ctx;
    const have = new Set((world.entities['gift'] ?? []).map((g) => g['person']));
    for (const p of world.entities['person'] ?? [])
      if (p['status'] === 'alive' && !have.has(p.id)) roll(ctx, p);
    ctx.state['hands'] = knackHour(ctx);
    studyHour(ctx);
    if (world.tick % TICKS_PER_DAY === 0) wakeMonth(ctx);
    // Slice 2 (V-330): signs, outbursts, Gifted teachers and lessons.
    signsHour(ctx);
    outburstHour(ctx);
    if (world.tick % TICKS_PER_DAY === ctx.content.gift.learn.bondHour * TICKS_PER_HOUR)
      bondsDay(ctx);
    learnHour(ctx);
    bookHour(ctx);
    // Slice 3 (V-332): the burnt-out's stages, then spells at work.
    burntHour(ctx);
    castHour(ctx, overcast);
    // P8 Slice 8 (V-443): the valley splits over magic seen in a fight.
    splitHour(ctx);
  },
};
