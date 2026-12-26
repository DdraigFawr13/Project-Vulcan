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
import { alive } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { itemDef, itemsOf, takeFrom } from '../goods/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** What the outburst did, in words, and the deed done once its line is known. */
export interface Harm {
  did: string;
  apply: (line: number) => void;
  /** The house or field it falls on, by id. */
  takes?: number;
  /** Nothing near could take harm: the line says only that it broke out. */
  idle?: boolean;
}

const far = (p: EntityRow, x: number, y: number): number =>
  Math.max(Math.abs((p['x'] as number) - x), Math.abs((p['y'] as number) - y));

/** What a gift let loose falls on here, passing over the houses and fields in `spare`. */
type Does = (ctx: SystemContext, p: EntityRow, spare: readonly number[]) => Harm | undefined;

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

function fire(ctx: SystemContext, p: EntityRow, spare: readonly number[]): Harm | undefined {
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
    apply: (line) => {
      if (thatch) Object.assign(h, { roof: '', roofLine: line });
      for (const it of stores) takeFrom(ctx.world, it, it['count'] as number);
    },
  };
}

function roof(ctx: SystemContext, p: EntityRow, spare: readonly number[]): Harm | undefined {
  const h = houseNear(ctx, p, spare, true);
  if (!h) return undefined;
  const did = (ctx.content.gift.words['roofOff'] ?? '').replace('{house}', houseCalled(ctx, h));
  return { did, takes: h.id, apply: (line) => Object.assign(h, { roof: '', roofLine: line }) };
}

function wall(ctx: SystemContext, p: EntityRow, spare: readonly number[]): Harm | undefined {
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
  return { did, takes: h.id, apply: (line) => fallPlan(ctx, near, line) };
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

function field(ctx: SystemContext, p: EntityRow, spare: readonly number[]): Harm | undefined {
  const near = rowsNear(ctx, p, spare, (f) => (f['crop'] ? standingRows(f) : []));
  if (!near) return undefined;
  const crop = cropOf(ctx.content, near.f['crop'] as string)?.name ?? '';
  const did = (ctx.content.gift.words['rows'] ?? '')
    .replace('{tiles}', `${near.tiles.length} rows`)
    .replace('{crop}', crop.toLowerCase());
  return {
    did,
    takes: near.f.id,
    apply: (line) => loseRows(ctx, near.f, near.tiles, 'field.burst', line),
  };
}

function flock(ctx: SystemContext, p: EntityRow, spare: readonly number[]): Harm | undefined {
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
    apply: () => (near.f['eaten'] = [...((near.f['eaten'] as number[]) ?? []), ...near.tiles]),
  };
}

function dread(ctx: SystemContext, p: EntityRow): Harm | undefined {
  const { world, content } = ctx;
  const o = content.gift.outburst;
  const near = alive(world).filter(
    (q) =>
      q['z'] === p['z'] &&
      far(q, p['x'] as number, p['y'] as number) <= o.near &&
      grown(world, content, q),
  );
  const did = (content.gift.words['dreadOn'] ?? '').replace('{n}', String(near.length));
  return { did, apply: (line) => near.forEach((q) => addMemory(ctx, q.id, o.dread, line, p.id)) };
}

const DOES: Record<string, Does> = {
  fire,
  roof,
  wall,
  field,
  flock,
  dread,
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
  const none = { did: ctx.content.gift.words['none'] ?? '', apply: () => undefined, idle: true };
  return DOES[does]?.(ctx, p, spare) ?? none;
}
