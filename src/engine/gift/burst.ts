// What an outburst does (P7 Slice 2, V-330 q5): a real event of the Gifted's school that damages
// things within `outburst.near` tiles, never people. Fire: the house they are in (else the nearest)
// loses its thatch and `stores` stacks of what `burns`; air: a roof stripped; earth: a wall falls
// to be built again (build `fallPlan`); water: `rows` rows of the nearest crop lost (build
// `loseRows`); life: with a flock kept, the beasts break out and trample `rows` rows; mind: a
// day of dread on every grown-up near. Each finds its target first, so the line can say what
// happened; with nothing near to take harm, the outburst is a line only.
import type { EntityRow } from '../core/index.ts';
import {
  cropOf,
  fallPlan,
  houseAt,
  houseCalled,
  housesOf,
  liveFields,
  loseRows,
  planPart,
  plansOf,
  rectOf,
  standingRows,
} from '../build/index.ts';
import { alive, entityOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { itemDef, itemsOf, takeFrom } from '../goods/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** What the outburst did, in words, and what `doHarm` needs to do it once its line is known: plain
 * data, since a fight keeps it from round to round and through a save (P8 Slice 10). */
export interface Harm {
  did: string;
  /** The harm (`DOES`), '' for none. */
  does: string;
  /** The house or field it falls on, by id. */
  takes?: number;
  /** What there it takes: stacks or a wall by id, rows by tile, people by id. */
  what: number[];
  /** Nothing near could take harm: the line says only that it broke out. */
  idle?: boolean;
}

const far = (p: EntityRow, x: number, y: number): number =>
  Math.max(Math.abs((p['x'] as number) - x), Math.abs((p['y'] as number) - y));

type Found = Omit<Harm, 'does'>;
interface Does {
  /** What a gift let loose falls on here, passing over the houses and fields in `spare`. */
  find: (ctx: SystemContext, p: EntityRow, spare: readonly number[]) => Found | undefined;
  /** The deed, by `p`'s gift, citing `line`. */
  apply: (ctx: SystemContext, p: EntityRow, h: Harm, line: number) => void;
}

/** The built house `p` stands in, else the nearest within reach; never one in `spare`. */
function houseNear(
  ctx: SystemContext,
  p: EntityRow,
  spare: readonly number[],
  roofed: boolean,
): EntityRow | undefined {
  const { world, content } = ctx;
  const here = houseAt(world, p['x'] as number, p['y'] as number);
  const ok = (h: EntityRow | undefined) =>
    h?.['state'] === 'built' && !spare.includes(h.id) && (!roofed || !!h['roof']);
  if (here && ok(here)) return here;
  const d = (h: EntityRow) => {
    const r = rectOf(h);
    return far(p, r.x + (r.w >> 1), r.y + (r.h >> 1));
  };
  return housesOf(world)
    .filter((h) => ok(h) && d(h) <= content.gift.outburst.near)
    .sort((a, b) => d(a) - d(b) || a.id - b.id)[0];
}

/** Lying stacks inside house `h` of what burns, the first `stores` of them. */
function storesIn(ctx: SystemContext, h: EntityRow): EntityRow[] {
  const { content } = ctx;
  const r = rectOf(h);
  const burns = content.gift.outburst.burns;
  return itemsOf(ctx.world)
    .filter((it) => {
      const def = itemDef(content, it['kind']);
      const [x, y] = [it['x'] as number, it['y'] as number];
      return (
        !!def &&
        !it['holder'] &&
        it['z'] === 0 &&
        it['state'] !== 'laid' &&
        (burns.includes(def.id) || burns.includes(def.good)) &&
        x >= r.x &&
        y >= r.y &&
        x < r.x + r.w &&
        y < r.y + r.h
      );
    })
    .slice(0, content.gift.outburst.stores);
}

function fire(ctx: SystemContext, p: EntityRow, spare: readonly number[]): Found | undefined {
  const w = ctx.content.gift.words;
  const h = houseNear(ctx, p, spare, false);
  if (!h) return undefined;
  const house = houseCalled(ctx, h);
  const thatch = h['roof'] === 'thatch';
  const stores = storesIn(ctx, h);
  if (!thatch && !stores.length) return undefined;
  const what = stores
    .map((it) => `${it['count'] as number} ${itemDef(ctx.content, it['kind'])!.name}`)
    .join(', ');
  const parts = [
    thatch ? (w['thatch'] ?? '').replace('{house}', house) : '',
    what ? (w['stores'] ?? '').replace('{what}', what) : '',
  ];
  return {
    did: parts.filter((x) => x).join(' and '),
    takes: h.id,
    what: stores.map((it) => it.id),
  };
}

function burn({ world }: SystemContext, _p: EntityRow, harm: Harm, line: number): void {
  const h = entityOf(world, 'house', harm.takes!);
  if (h?.['roof'] === 'thatch') Object.assign(h, { roof: '', roofLine: line });
  for (const id of harm.what) {
    const it = entityOf(world, 'item', id);
    if (it) takeFrom(world, it, it['count'] as number);
  }
}

function roof(ctx: SystemContext, p: EntityRow, spare: readonly number[]): Found | undefined {
  const h = houseNear(ctx, p, spare, true);
  if (!h) return undefined;
  const did = (ctx.content.gift.words['roofOff'] ?? '').replace('{house}', houseCalled(ctx, h));
  return { did, takes: h.id, what: [] };
}

function strip({ world }: SystemContext, _p: EntityRow, harm: Harm, line: number): void {
  const h = entityOf(world, 'house', harm.takes!);
  if (h) Object.assign(h, { roof: '', roofLine: line });
}

function wall(ctx: SystemContext, p: EntityRow, spare: readonly number[]): Found | undefined {
  const { content } = ctx;
  const h = houseNear(ctx, p, spare, false);
  const walls = h
    ? plansOf(ctx.world).filter(
        (q) =>
          q['house'] === h.id &&
          q['state'] === 'built' &&
          q['z'] === 0 &&
          planPart(content, q).kind === 'wall',
      )
    : [];
  const near = walls.sort(
    (a, b) =>
      far(p, a['x'] as number, a['y'] as number) - far(p, b['x'] as number, b['y'] as number) ||
      a.id - b.id,
  )[0];
  if (!h || !near) return undefined;
  const did = (content.gift.words['wallOff'] ?? '').replace('{house}', houseCalled(ctx, h));
  return { did, takes: h.id, what: [near.id] };
}

function fall(ctx: SystemContext, _p: EntityRow, harm: Harm, line: number): void {
  const plan = entityOf(ctx.world, 'plan', harm.what[0]!);
  if (plan) fallPlan(ctx, plan, line);
}

/** The nearest field with standing rows within reach, and its nearest `rows` rows. */
function rowsNear(
  ctx: SystemContext,
  p: EntityRow,
  spare: readonly number[],
  keep: (f: EntityRow) => number[],
) {
  const { world, content } = ctx;
  const width = world.map.width;
  const d = (i: number) => far(p, i % width, Math.floor(i / width));
  const best = liveFields(world)
    .filter((f) => !spare.includes(f.id))
    .map((f) => ({ f, tiles: keep(f).sort((a, b) => d(a) - d(b) || a - b) }))
    .filter((x) => x.tiles.length && d(x.tiles[0]!) <= content.gift.outburst.near)
    .sort((a, b) => d(a.tiles[0]!) - d(b.tiles[0]!) || a.f.id - b.f.id)[0];
  return best && { f: best.f, tiles: best.tiles.slice(0, content.gift.outburst.rows) };
}

function field(ctx: SystemContext, p: EntityRow, spare: readonly number[]): Found | undefined {
  const near = rowsNear(ctx, p, spare, (f) => (f['crop'] ? standingRows(f) : []));
  if (!near) return undefined;
  const crop = cropOf(ctx.content, near.f['crop'] as string)?.name ?? '';
  const did = (ctx.content.gift.words['rows'] ?? '')
    .replace('{tiles}', `${near.tiles.length} rows`)
    .replace('{crop}', crop.toLowerCase());
  return {
    did,
    takes: near.f.id,
    what: near.tiles,
  };
}

function flood(ctx: SystemContext, _p: EntityRow, harm: Harm, line: number): void {
  const f = entityOf(ctx.world, 'field', harm.takes!);
  if (f?.['crop']) loseRows(ctx, f, harm.what, 'field.burst', line);
}

function flock(ctx: SystemContext, p: EntityRow, spare: readonly number[]): Found | undefined {
  if (!(ctx.world.entities['flock'] ?? []).length) return undefined;
  const near = rowsNear(ctx, p, spare, (f) =>
    f['state'] === 'sown'
      ? (f['tiles'] as number[]).filter((i) => !((f['eaten'] as number[]) ?? []).includes(i))
      : [],
  );
  if (!near) return undefined;
  const crop = cropOf(ctx.content, near.f['crop'] as string)?.name ?? '';
  const did = (ctx.content.gift.words['trampled'] ?? '')
    .replace('{tiles}', `${near.tiles.length} rows`)
    .replace('{crop}', crop.toLowerCase());
  return {
    did,
    takes: near.f.id,
    what: near.tiles,
  };
}

function trample({ world }: SystemContext, _p: EntityRow, harm: Harm): void {
  const f = entityOf(world, 'field', harm.takes!);
  if (f) f['eaten'] = [...((f['eaten'] as number[]) ?? []), ...harm.what];
}

function dread(ctx: SystemContext, p: EntityRow): Found | undefined {
  const { world, content } = ctx;
  const o = content.gift.outburst;
  const near = alive(world).filter(
    (q) =>
      q['z'] === p['z'] &&
      far(q, p['x'] as number, p['y'] as number) <= o.near &&
      grown(world, content, q),
  );
  const did = (content.gift.words['dreadOn'] ?? '').replace('{n}', String(near.length));
  return { did, what: near.map((q) => q.id) };
}

function dreadOn(ctx: SystemContext, p: EntityRow, harm: Harm, line: number): void {
  for (const id of harm.what) addMemory(ctx, id, ctx.content.gift.outburst.dread, line, p.id);
}

const DOES: Record<string, Does> = {
  fire: { find: fire, apply: burn },
  roof: { find: roof, apply: strip },
  wall: { find: wall, apply: fall },
  field: { find: field, apply: flood },
  flock: { find: flock, apply: trample },
  dread: { find: dread, apply: dreadOn },
};

/** What `p`'s outburst of `school` does here; a line only when nothing near can take harm. What an
 * earlier one of the same hour already falls on is in `spare`. */
export function harmOf(
  ctx: SystemContext,
  p: EntityRow,
  school: string,
  spare: readonly number[] = [],
): Harm {
  const does = ctx.content.gift.outburst.schools[school]?.does ?? '';
  const found = DOES[does]?.find(ctx, p, spare);
  if (found) return { ...found, does };
  return { did: ctx.content.gift.words['none'] ?? '', does: '', what: [], idle: true };
}

/** Does harm `h` of `p`'s gift, its line written; what has gone since it was found is passed over. */
export const doHarm = (ctx: SystemContext, p: EntityRow, h: Harm, line: number): void =>
  DOES[h.does]?.apply(ctx, p, h, line);
