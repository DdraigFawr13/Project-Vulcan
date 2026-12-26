// What hard weather does to built things (6F Slice 2, V-283): on the hour after the weather's
// gale, hail or lightning line (weather `events.ts`), a gale strips `gale.thatch` of thatched
// roofs whole (slate and stone hold) and throws down `gale.hurdles` of the hurdles; hail flattens
// a strip of `thunder.flatten` per cent of one ripening or ripe field; lightning on a roof burns
// one thatched house's roof, and `thunder.burn` of what lies inside that would burn. The thatcher
// and the builders put them back as they would anything wanted (roofs.ts, plans). Build state
// `galeSeen`, `hailSeen` and `boltSeen` (`STORM_SEEN`) keep the lines answered; `topSeen` a
// flood's top (floodline.ts, 6F Slice 3).
import {
  streamFor,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  type EntityRow,
  type RngStream,
} from '../core/index.ts';
import { itemDef, itemsOf, takeFrom } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { fieldsOf } from './fields.ts';
import { drownFields, loseRows, standing } from './flooded.ts';
import { floodHomes, named } from './floodhomes.ts';
import { wellsDry } from './welldry.ts';
import { seeFlood } from './floodline.ts';
import { riverTook } from './rivertook.ts';
import { tendBanks, wantBanks } from './banks.ts';
import { tendLevels } from './level.ts';
import { shapeFields } from './terrace.ts';
import { foulWellsDaily } from './foulwell.ts';
import { fallPlan, planPart, plansOf } from './plans.ts';
import { housesOf, rectOf, type Rect } from './site.ts';

export const STORM_SEEN = {
  galeSeen: 0,
  hailSeen: 0,
  boltSeen: 0,
  topSeen: 0,
  movedSeen: 0,
  turnedSeen: 0,
};

const thatchedOf = (ctx: SystemContext): EntityRow[] =>
  housesOf(ctx.world).filter((h) => h['state'] === 'built' && h['roof'] === 'thatch');

/** A gale: thatch torn off whole, hurdles thrown down. */
function galeDamage(ctx: SystemContext, rng: RngStream, line: number): void {
  const { world, content } = ctx;
  const g = content.seasons.storms.gale;
  for (const h of thatchedOf(ctx)) {
    if (!rng.chance(g.thatch)) continue;
    h['roof'] = '';
    ctx.emit('build.roofStripped', { causes: [line], data: { house: named(ctx, h) } });
  }
  const down = plansOf(world).filter(
    (p) =>
      p['state'] === 'built' && g.parts.includes(planPart(content, p).id) && rng.chance(g.hurdles),
  );
  if (!down.length) return;
  const fell = ctx.emit('build.hurdlesDown', { causes: [line], data: { count: down.length } });
  for (const p of down) fallPlan(ctx, p, fell);
}

/** Hail: a strip of one ripening or ripe field is flattened. */
function hailField(ctx: SystemContext, rng: RngStream, line: number): void {
  const { world, content } = ctx;
  const fields = fieldsOf(world).filter((f) => f['crop'] && standing(f).length);
  if (!fields.length) return;
  const f = rng.pick(fields);
  const width = world.map.width;
  const rows = standing(f).sort(
    (a, b) => Math.floor(a / width) - Math.floor(b / width) || (a % width) - (b % width),
  );
  const n = Math.max(1, Math.round((rows.length * content.seasons.storms.thunder.flatten) / 100));
  const from = rng.int(rows.length - n + 1);
  loseRows(ctx, f, rows.slice(from, from + n), 'field.hailed', line);
}

/** Lightning on a thatched roof: the roof burns, and some of what would burn inside. */
function burnRoof(ctx: SystemContext, rng: RngStream, line: number): void {
  // After the quiet first year a struck roof is a fire that can spread (engine blaze, V-383).
  if (Math.floor(ctx.world.tick / TICKS_PER_DAY) >= ctx.content.storyteller.quietYear) return;
  const houses = thatchedOf(ctx);
  if (!houses.length) return;
  const h = rng.pick(houses);
  h['roof'] = '';
  const lost = burnGoods(ctx, rectOf(h), rng);
  ctx.emit('build.roofBurned', {
    causes: [line],
    data: { house: named(ctx, h), goods: lost ? ` and ${lost} goods burned with it` : '' },
  });
}

/** What lies in `r` on the surface that would burn is lost, a stack at a time at `thunder.burn`;
 * returns how many goods. `burns` are the item kinds and goods that burn. */
export function burnGoods(
  { world, content }: Pick<SystemContext, 'world' | 'content'>,
  r: Rect,
  rng: RngStream,
  burns: readonly string[] = content.seasons.river.spoil,
  chance = content.seasons.storms.thunder.burn,
): number {
  let lost = 0;
  for (const it of [...itemsOf(world)]) {
    const [x, y] = [it['x'] as number, it['y'] as number];
    if (it['holder'] || it['z'] !== 0 || x < r.x || y < r.y || x >= r.x + r.w || y >= r.y + r.h)
      continue;
    const def = itemDef(content, it['kind']);
    if (!def || !(burns.includes(def.id) || burns.includes(def.good))) continue;
    if (rng.chance(chance)) lost += takeFrom(world, it, it['count'] as number);
  }
  return lost;
}

/** What the weather did to built things and fields: floods daily (6F Slice 1), wells in a drought,
 * storms hourly; washed fields and terraces daily, levelled plots hourly (6F Slice 5); fields the
 * river moved onto (6F Slice 7). */
export function weatherDamage(ctx: SystemContext): void {
  if (ctx.world.tick % TICKS_PER_DAY === 0) {
    drownFields(ctx);
    floodHomes(ctx);
    wantBanks(ctx);
    tendBanks(ctx);
    shapeFields(ctx);
  }
  tendLevels(ctx);
  foulWellsDaily(ctx);
  wellsDry(ctx);
  stormDamage(ctx);
  seeFlood(ctx);
  riverTook(ctx);
}

/** Each hour: answers a gale, hail or lightning line the weather has not had answered yet. */
export function stormDamage(ctx: SystemContext): void {
  const { world, state } = ctx;
  const w = world.systems['weather'];
  if (!w || world.tick % TICKS_PER_HOUR) return;
  const rng = streamFor(world, 'storms');
  if (w['gale'] && w['gale'] !== state['galeSeen']) {
    state['galeSeen'] = w['gale'];
    galeDamage(ctx, rng, w['gale']);
  }
  if (w['hail'] && w['hail'] !== state['hailSeen']) {
    state['hailSeen'] = w['hail'];
    hailField(ctx, rng, w['hail']);
  }
  if (w['bolt'] && w['roof'] && w['bolt'] !== state['boltSeen']) {
    state['boltSeen'] = w['bolt'];
    burnRoof(ctx, rng, w['bolt']);
  }
}
