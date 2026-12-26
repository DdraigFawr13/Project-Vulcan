// Things lying about as the page shows them (P2.4): items, the store's tiles and test-mode marks
// for the map, the stock lever for its sheet, and a tile's goods for the inspector. Pure reads
// of the world, like views.ts.
import { content } from '../content/index.ts';
import {
  floorsOf,
  freeTile,
  haveOf,
  inStore,
  isTree,
  itemsAt,
  itemsOf,
  loadOf,
  marksOf,
  middensOf,
  nextNeed,
  partOf,
  planAt,
  plansOf,
  barrelsAt,
  potsAt,
  rateOf,
  recordOf,
  stockOf,
  cupsHeld,
  storeOf,
  wantOf,
  type EntityRow,
  type SimEvent,
  type Stub,
  type WorldState,
  itemName,
  rectOf,
  roadsOf,
  rowsOf,
  ruinsOf,
} from '../engine/index.ts';
import { clothesPlate } from './clothesview.ts';
import { fieldFrames } from './fields.ts';
import { landWorks } from './landworks.ts';
import { pastureFrames } from './flock.ts';
import { burningHouses } from './burning.ts';
import { fireGoods, workBars } from './fires.ts';
import { jobBars } from './jobbars.ts';
import { deepStatus, metalStatus } from './metalstatus.ts';
import { shaftPlans, stockNote } from './mine.ts';
import { burialGoods } from './places.ts';
import { furnitureGoods, tilePiece } from './furniture.ts';
import { hallBoard, tavernSign } from './tavern.ts';
import type { GoodsView, LedgerLine, StockView, TileView } from './protocol.ts';
import type { PlanView } from './protocol-build.ts';
import { candleNote, litGoods } from './lampview.ts';
import { isRackGood, rackHave, rackNote } from './rackview.ts';
import { keptNote, storeTile } from './stores.ts';
import { stationGoods, tileWorks } from './works.ts';
import { millGoods, tileMill } from './mill.ts';

/** Art frame for an item kind: the cart has its own, a laid bedroll its laid frame; a kill lying
 * whole (6D Slice 2) is drawn as game until its own art comes with the screens slice. */
export const frameOf = (kind: string, state: string): string =>
  kind === content.life.cart.kind
    ? kind
    : kind === content.town.butcher.item
      ? 'item.game'
      : `item.${kind}${state === 'laid' ? '.laid' : ''}`;

/** What the map draws: items on the ground, the store's tiles and marked trees. */
export function goodsOf(world: WorldState): GoodsView {
  const at = (r: { [k: string]: unknown }) => ({
    x: r['x'] as number,
    y: r['y'] as number,
    z: r['z'] as number,
  });
  // Free tools and the band's candles are kept with the cart, on its tile (restOf): they ride in
  // it, so the map draws the cart alone there and the inspector lists them.
  const cart = itemsOf(world).find((i) => i['kind'] === content.life.cart.kind);
  const inCart = (i: { [k: string]: unknown }) =>
    !!cart &&
    i !== cart &&
    (!!content.items.find((x) => x.id === i['kind'])?.tool || i['state'] === 'kept') &&
    i['x'] === cart['x'] &&
    i['y'] === cart['y'] &&
    i['z'] === cart['z'];
  return {
    items: itemsOf(world)
      .filter((i) => !i['holder'] && i['state'] !== 'held' && !inCart(i))
      .map((i) => ({ ...at(i), frame: frameOf(i['kind'] as string, i['state'] as string) })),
    store: storeOf(world).map(at),
    marks: marksOf(world).map((m) => ({ x: m['x'] as number, y: m['y'] as number, z: 0 })),
    plans: plansOf(world)
      .filter((p) => p['state'] !== 'built')
      .map((p) => ({
        ...at(p),
        part: p['part'] as string,
        state: p['state'] as string,
        house: p['house'] as number,
      })),
    furniture: [
      ...furnitureGoods(world),
      ...stationGoods(world),
      ...millGoods(world),
      ...tavernSign(world),
      ...hallBoard(world),
    ],
    fires: fireGoods(world),
    lit: litGoods(world),
    burning: burningHouses(world),
    work: [...workBars(world), ...jobBars(world)],
    fields: [...fieldFrames(world), ...pastureFrames(world)],
    landworks: landWorks(world),
    shafts: shaftPlans(world),
    skeps: (world.entities['skep'] ?? []).map((s) => ({ ...at(s), state: s['state'] as string })),
    middens: middensOf(world).map(({ x, y, z }) => ({ x, y, z })),
    lanes: roadsOf(world).flatMap((r) => (r['kind'] === 'lane' ? (r['tiles'] as number[]) : [])),
    ruins: ruinTiles(world),
    ...burialGoods(world),
  };
}

/** The tiles of every ruin (6D review q9), its rooms too, as tile indices. */
function ruinTiles(world: WorldState): number[] {
  const width = world.map.width;
  const out: number[] = [];
  for (const main of ruinsOf(world))
    for (const h of rowsOf(world, main)) {
      const r = rectOf(h);
      for (let y = r.y; y < r.y + r.h; y += 1)
        for (let x = r.x; x < r.x + r.w; x += 1) out.push(y * width + x);
    }
  return out;
}

/** Which stores keep a plate's good, when any do. */
const keptOf = (world: WorldState, good: string): { kept?: string } => {
  const kept = keptNote(world, good);
  return kept ? { kept } : {};
};

const recipeOf = (good: string): string | undefined =>
  content.metal.recipes.find((r) => r.makes === good)?.id;

/** The stock lever, one row per good in work.json. */
export const stockView = (world: WorldState): StockView[] =>
  content.work.stock.map((def) => ({
    ...keptOf(world, def.good),
    good: def.good,
    name: def.name,
    // Ale is kept in the tavern's casks, not the store (6B Bundle 5).
    have:
      def.good === content.tavern.stock
        ? cupsHeld(world)
        : isRackGood(def.good)
          ? rackHave(world, def.good)
          : haveOf(world, content, def.good),
    want: wantOf(world, content, def.good),
    level: (stockOf(world, def.good)?.['level'] as string) ?? def.start,
    levels: def.levels.map((l) => ({ id: l.id, word: l.word, count: l.count })),
    ...(def.note && {
      note: stockNote(world, def.good, def.note)
        .replace('{candles}', candleNote(world))
        .replace('{racks}', isRackGood(def.good) ? rackNote(world) : ''),
    }),
    ...(def.good === content.clothes.good && { clothes: clothesPlate(world) }),
    ...(content.features.some((f) => f.vein?.plate === def.good) && {
      status: deepStatus(world, content, def.good),
    }),
    ...(recipeOf(def.good) && { status: metalStatus(world, content, recipeOf(def.good)!) }),
  }));

/** A meal's grade before its name (P5.3): "good stew". */
const graded = (i: EntityRow): string =>
  content.items.find((d) => d.id === i['kind'])?.cooked && i['quality'] !== 'plain'
    ? `${i['quality'] as string} `
    : '';

/** What food loses here (P5.12): ", loses 2% a month here", a meal "a tenth a day". */
function keeps(world: WorldState, i: EntityRow, floors: ReadonlySet<number>): string {
  const rate = rateOf(world, content, i, floors);
  if (!rate) return '';
  if (content.items.find((d) => d.id === i['kind'])?.cooked)
    return `, loses ${Math.round(rate * 100)}% a day`;
  const month = rate * 28 * 100;
  const barrels = barrelsAt(world, i['x'] as number, i['y'] as number, i['z'] as number);
  const pots = potsAt(world, i['x'] as number, i['y'] as number, i['z'] as number);
  const kept =
    (barrels ? `, in ${barrels} barrel${barrels === 1 ? '' : 's'}` : '') +
    (pots ? `, in ${pots} pot${pots === 1 ? '' : 's'}` : '');
  return `, loses ${month < 1 ? 'under 1' : Math.round(month)}% a month here${kept}`;
}

/** The inspector's goods rows for tile (x, y, z), each with the line that made or brought it. */
export function tileGoods(
  world: WorldState,
  x: number,
  y: number,
  z: number,
  lineOf: (e: SimEvent | Stub) => LedgerLine,
): Partial<TileView> {
  const line = (id: unknown) => {
    const e = recordOf(world, id as number);
    return e && lineOf(e);
  };
  const floors = floorsOf(world, content);
  const goods = itemsAt(world, x, y, z).map((i) => {
    const count = i['count'] as number;
    const kind = i['kind'] as string;
    const made = line(i['made']);
    const def = content.items.find((d) => d.id === kind);
    return {
      text: `${graded(i)}${itemName(content, kind)}${count > 1 ? ` × ${count}` : ''}${i['state'] === 'laid' ? ', laid out' : ''}${keeps(world, i, floors)}`,
      ...(made && { made }),
      // A tool or an ingot has a page of its own: where it came from (P4.6).
      ...((def?.tool || def?.good === 'metal') && { item: i.id }),
    };
  });
  const store = storeTile(world, x, y, z, line);
  const surface = z === 0;
  const i = y * world.map.width + x;
  return {
    ...(goods.length && { goods }),
    ...(store && { store }),
    ...(surface && marksOf(world).some((m) => m['x'] === x && m['y'] === y) && { marked: true }),
    ...(surface && isTree(world, content, i) && { tree: true }),
    ...(surface && !inStore(world, x, y, 0) && freeTile(world, content, x, y) && { open: true }),
    ...(surface && planOf(world, x, y, line)),
    ...(surface && tilePiece(world, x, y, lineOf)),
    ...(surface && (tileWorks(world, x, y, lineOf) ?? tileMill(world, x, y, lineOf))),
  };
}

/** The tile's plan for the inspector (P3.1): the part, its material and its builder. */
function planOf(
  world: WorldState,
  x: number,
  y: number,
  line: (id: unknown) => LedgerLine | undefined,
): { plan: PlanView } | undefined {
  const row = planAt(world, x, y);
  const part = row && partOf(content, row['part'] as string);
  if (!row || !part) return undefined;
  const builder = (world.entities['person'] ?? []).find(
    (p) => p['job'] === 'build' && p['plan'] === row.id,
  );
  const placed = line(row['line']);
  const built = row['done'] ? line(row['done']) : undefined;
  const waits = row['state'] === 'plan' && row['shut'] ? row['shut'] : row['waited'];
  const waiting = waits ? line(waits) : undefined;
  const carrying = builder && loadOf(world, builder.id);
  const state = row['state'] as string;
  const doing =
    state === 'down'
      ? 'taking it down'
      : carrying
        ? `bringing ${carrying['count'] as number} ${itemName(content, part.material)}`
        : nextNeed(content, row)
          ? `fetching ${itemName(content, nextNeed(content, row)!.material)}`
          : 'building';
  return {
    plan: {
      part: part.id,
      name: part.name,
      state,
      have: state === 'built' ? part.cost : (row['have'] as number),
      cost: part.cost,
      good: itemName(content, part.material),
      ...(builder && { builder: builder['name'] as string, doing }),
      ...(placed && { placed }),
      ...(built && { built }),
      ...(waiting && { waiting }),
    },
  };
}
