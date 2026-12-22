// The fey-touched (P7 Slice 8 part 2, V-357 q5 and defaults). Each hour after dark (callings.json
// `dark.fey.dusk` to `dawn`), a grown-up awake, alone (nobody within `alone` tiles) and within
// `near` tiles of an aura spot of the old schools (`schools`: the old wood, the deep lake) adds an
// hour to their `feynight` row for the season, which the path's `fey` test reads. The path's acts
// are worked daily at `hour`: `lost` (a night lost, back at dawn strange), `gifts` (something left
// at the door: `luck` in 100 a find of `finds`, else a rot on the biggest store pile of `rot`),
// `bargain` (`count` of the `pay` kind the store holds most left at the old place; the household
// holds `lucky`), `taken` (taken.ts). A ward over the door keeps gifts and bargains off. The Fair
// Folk are never drawn: only lines.
import { clockAt, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { householdOf } from '../build/index.ts';
import { inStoreOf, storeStacks } from '../cunning/index.ts';
import { addEntity, alive, darkActs, personOf, tableOf, wardOn } from '../entity/index.ts';
import type { Schemas } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { freeTile, itemDef, layItem, takeFrom } from '../goods/index.ts';
import { homeHouse } from '../health/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { back, take, TAKEN_TABLE } from './taken.ts';

export const FEY_TABLES: Schemas = {
  /** Hours `person` spent alone by an old place after dark in season `season`, by `school`'s. */
  feynight: { person: 'entity', season: 'int', hours: 'count', school: 'text' },
  ...TAKEN_TABLE,
};

const cheb = (a: EntityRow, x: number, y: number): number =>
  Math.max(Math.abs((a['x'] as number) - x), Math.abs((a['y'] as number) - y));

/** The old places: surface aura spots of the fey schools. */
export const oldPlaces = (ctx: SystemContext) =>
  (ctx.world.map.auraSpots ?? []).filter(
    (s) => s.z === 0 && ctx.content.callings.dark.fey.schools.includes(s.school),
  );

/** Each hour after dark: an hour by an old place for each grown-up there awake and alone. */
export function feyHour(ctx: SystemContext): void {
  const { world, content } = ctx;
  const f = content.callings.dark.fey;
  const hour = clockAt(world.tick, content.calendar).hour;
  if (hour < f.dusk && hour >= f.dawn) return;
  const spots = oldPlaces(ctx);
  if (!spots.length) return;
  const up = alive(world).filter((q) => q['z'] === 0);
  const season = Math.floor(world.tick / (f.season * TICKS_PER_DAY));
  for (const p of up) {
    if (p['doing'] === 'sleep' || !grown(world, content, p)) continue;
    const spot = spots.find((s) => cheb(p, s.x, s.y) <= f.near);
    if (!spot) continue;
    const x = p['x'] as number;
    const y = p['y'] as number;
    if (up.some((q) => q.id !== p.id && cheb(q, x, y) <= f.alone)) continue;
    const row = tableOf(world, 'feynight').find(
      (r) => r['person'] === p.id && r['season'] === season,
    );
    if (row) Object.assign(row, { hours: (row['hours'] as number) + 1, school: spot.school });
    else addEntity(world, 'feynight', { person: p.id, season, hours: 1, school: spot.school });
  }
}

/** The old place's name for `p`: the school of their latest hours there. */
export function placeOf(ctx: SystemContext, p: EntityRow): string {
  const f = ctx.content.callings.dark.fey;
  const row = tableOf(ctx.world, 'feynight')
    .filter((r) => r['person'] === p.id)
    .at(-1);
  return f.places[(row?.['school'] as string) ?? ''] ?? f.places[f.schools[0] ?? ''] ?? '';
}

const due = (ctx: SystemContext, key: string, every: number): boolean =>
  ctx.world.tick - (ctx.state[key] ?? -Infinity) >= every * TICKS_PER_DAY;

/** Daily at `dark.fey.hour`: each fey-touched's acts; the taken come home when due. */
export function feyDay(ctx: SystemContext): void {
  const { world, content } = ctx;
  const f = content.callings.dark.fey;
  if (clockAt(world.tick, content.calendar).hour !== f.hour) return;
  back(ctx);
  for (const row of tableOf(world, 'path').filter((r) => r['path'] === f.path && !r['ended'])) {
    const p = personOf(world, row['person']);
    if (p?.['status'] !== 'alive') continue;
    const acts = darkActs(world, content, p.id);
    if (acts.taken) {
      take(ctx, row, p, placeOf(ctx, p));
      continue;
    }
    const warded = !!wardOn(world, homeHouse(world, content, p));
    if (acts.lost && due(ctx, `lost@${p.id}`, acts.lost.every)) lost(ctx, row, p);
    if (warded) continue;
    if (acts.gifts && due(ctx, `gifts@${p.id}`, acts.gifts.every)) gift(ctx, row, p);
    if (acts.bargain && due(ctx, `bargain@${p.id}`, acts.bargain.every))
      bargain(ctx, row, p, acts.bargain.count);
  }
}

function lost(ctx: SystemContext, row: EntityRow, p: EntityRow): void {
  const line = ctx.emit('rite.feyLost', {
    causes: [row['line'] as number],
    actors: [p.id],
    data: { name: p['name'] as string, place: placeOf(ctx, p) },
  });
  addMemory(ctx, p.id, ctx.content.callings.dark.fey.strange, line);
  ctx.state[`lost@${p.id}`] = ctx.world.tick;
}

/** The door tile of `p`'s home, or -1. */
function doorOf(ctx: SystemContext, p: EntityRow): number {
  const home = homeHouse(ctx.world, ctx.content, p);
  const h = (ctx.world.entities['house'] ?? []).find((x) => x.id === home);
  return (h?.['door'] as number) ?? -1;
}

/** Something at the door: a find laid by it, or a rot on the biggest store pile. */
function gift(ctx: SystemContext, row: EntityRow, p: EntityRow): void {
  const { world, content } = ctx;
  const f = content.callings.dark.fey;
  const door = doorOf(ctx, p);
  if (door < 0) return;
  const rng = ctx.rng();
  let what = '';
  let laid = 0;
  if (rng.int(100) < f.luck) {
    const kind = rng.pick(f.finds);
    laid = lay(ctx, door, kind, f.count);
    if (!laid) return;
    const name = itemDef(content, kind)?.name ?? kind;
    what = f.words.find.replace('{n}', String(f.count)).replace('{what}', name);
  } else {
    const pile = f.rot
      .flatMap((k) => storeStacks(world, k))
      .sort((a, b) => (b['count'] as number) - (a['count'] as number) || a.id - b.id)[0];
    if (!pile) return;
    const name = itemDef(content, pile['kind'] as string)?.name ?? '';
    const n = takeFrom(world, pile, pile['count'] as number);
    what = f.words.rot.replace('{n}', String(n)).replace('{what}', name);
  }
  const line = ctx.emit('rite.feyGift', {
    causes: [row['line'] as number],
    actors: [p.id],
    data: { name: p['name'] as string, what },
  });
  const item = laid && (world.entities['item'] ?? []).find((i) => i.id === laid);
  if (item) item['made'] = line;
  ctx.state[`gifts@${p.id}`] = world.tick;
}

/** Lays `count` of `kind` on a free tile near the door: the item's id, 0 when none is free. */
function lay(ctx: SystemContext, door: number, kind: string, count: number): number {
  const { world, content } = ctx;
  const W = world.map.width;
  const [dx, dy] = [door % W, Math.floor(door / W)];
  for (let r = 1; r <= 3; r++)
    for (let y = dy - r; y <= dy + r; y++)
      for (let x = dx - r; x <= dx + r; x++)
        if (freeTile(world, content, x, y))
          return layItem(world, { kind, count, x, y, z: 0, made: 0 });
  return 0;
}

/** Goods left at the old place by night: the household's luck. */
function bargain(ctx: SystemContext, row: EntityRow, p: EntityRow, count: number): void {
  const { world, content } = ctx;
  const f = content.callings.dark.fey;
  const kind = [...f.pay].sort((a, b) => inStoreOf(world, b) - inStoreOf(world, a))[0];
  const have = kind ? inStoreOf(world, kind) : 0;
  if (!kind || have <= 0) return;
  let left = Math.min(count, have);
  const n = left;
  for (const st of storeStacks(world, kind)) left -= takeFrom(world, st, left);
  const line = ctx.emit('rite.feyBargain', {
    causes: [row['line'] as number],
    actors: [p.id],
    data: {
      ...{ name: p['name'] as string, place: placeOf(ctx, p) },
      what: `${n} ${itemDef(content, kind)?.name ?? kind}`,
    },
  });
  for (const id of householdOf(world, p.id)) addMemory(ctx, id, f.lucky, line, p.id);
  ctx.state[`bargain@${p.id}`] = world.tick;
}
