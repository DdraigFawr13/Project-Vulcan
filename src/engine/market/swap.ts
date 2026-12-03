// The swap (6D Slice 6, V-257): what a cart may take (a stock good's count above its level, food
// only beyond a year's eating for everyone living) and what it may leave (its wares the valley is
// short of), at the fixed values in `town.json` `market.values`. The cart gives no more worth than
// it takes; nobody is sent to trade and nobody picks a swap (V-041): the stock levels decide.
import { list, type EngineContent, type WorldState } from '../core/index.ts';
import { alive } from '../entity/index.ts';
import {
  fromStore,
  haveOf,
  liveAsks,
  stackSize,
  stockOf,
  storeCounts,
  wantOf,
} from '../goods/index.ts';

/** One side of a swap: a stock good (taken) or an item kind (left), how many, each one's worth. */
export interface Side {
  good: string;
  n: number;
  value: number;
  /** Words for what the store held and keeps (taken goods only). */
  held?: string;
  /** The stock level's line (taken goods only). */
  line?: number;
}

export const nameOf = (content: EngineContent, kind: string): string =>
  content.items.find((d) => d.id === kind)?.name ??
  content.work.stock.find((s) => s.good === kind)?.name ??
  kind;

/** "13 logs and 2 salt". */
export const sideWords = (content: EngineContent, sides: readonly Side[]): string =>
  list(sides.map((s) => `${s.n} ${nameOf(content, s.good)}`));

/** The item kinds a stock good counts, food without its last-resort seed. */
function kindsOf(content: EngineContent, good: string): string[] {
  return content.items
    .filter((d) => (d.id === good || d.good === good) && !content.life.lastResort.includes(d.id))
    .map((d) => d.id);
}

/** What every plan waiting for material still needs of the item kinds `kinds` (build's `plan`
 * table, read as data): roads, lanes and fords wait for stone with no stock level raised, and a
 * house's walls for theirs. */
function owedOf(world: WorldState, content: EngineContent, kinds: readonly string[]): number {
  let n = 0;
  for (const p of world.entities['plan'] ?? []) {
    if (p['state'] !== 'plan') continue;
    const part = content.buildings.parts.find((d) => d.id === p['part']);
    if (!part) continue;
    if (kinds.includes(part.material)) n += Math.max(0, part.cost - (p['have'] as number));
    if (part.also && kinds.includes(part.also.material))
      n += Math.max(0, part.also.cost - (p['also'] as number));
  }
  return n;
}

/** What the store keeps of `good`: its stock level and what waiting plans still need of it (6D
 * review q1), for food a year's eating for all living. */
function keepOf(world: WorldState, content: EngineContent, good: string): number {
  if (good !== 'food')
    return wantOf(world, content, good) + owedOf(world, content, kindsOf(content, good));
  const eat = content.strangers.draw.eat * Math.max(1, alive(world).length);
  return eat * content.town.market.pedlar.year;
}

/** What lies above the stock levels in the store, the most worth first. */
export function sparesOf(world: WorldState, content: EngineContent): Side[] {
  const { values } = content.town.market;
  const out: Side[] = [];
  for (const def of content.work.stock) {
    const value = values[def.good];
    if (!value) continue;
    const keep = keepOf(world, content, def.good);
    const have = haveOf(world, content, def.good);
    const stored = [...storeCounts(world, kindsOf(content, def.good)).values()];
    const n = Math.min(
      have - keep,
      stored.reduce((a, b) => a + b, 0),
    );
    if (n <= 0) continue;
    const kept = def.good === 'food' ? `a year's eating, ${keep}` : String(keep);
    const held = `${have} ${nameOf(content, def.good)} and keeps ${kept}`;
    const line = (stockOf(world, def.good)?.['line'] as number) || undefined;
    out.push({ good: def.good, n, value, held, ...(line ? { line } : {}) });
  }
  // Goods with no stock level (6U Slice 2 carvings): every one in the store.
  for (const good of content.town.market.loose) {
    const n = [...storeCounts(world, [good]).values()].reduce((a, b) => a + b, 0);
    if (n > 0 && values[good])
      out.push({
        good,
        n,
        value: values[good],
        held: `${n} ${nameOf(content, good)} and keeps none`,
      });
  }
  return out.sort((a, b) => b.n * b.value - a.n * a.value || (a.good < b.good ? -1 : 1));
}

/** How many of ware `kind` the valley is short of: under its stock level; with none, none held;
 * or wanted by a live ask (its good, or ingots for a tool to be made). */
function shortOf(world: WorldState, content: EngineContent, kind: string): number {
  const p = content.town.market.pedlar;
  const def = content.items.find((d) => d.id === kind);
  const stock = content.work.stock.find((s) => s.good === kind || s.good === def?.good);
  const have = haveOf(world, content, stock?.good ?? kind);
  let need = stock ? wantOf(world, content, stock.good) - have : have > 0 ? 0 : p.bring;
  for (const a of liveAsks(world)) {
    if (a['good'] === kind) need = Math.max(need, (a['count'] as number) - have);
    if (a['tool'] && kind === p.tool.item) need = Math.max(need, p.tool.count - have);
  }
  return Math.min(need, stackSize(content, kind));
}

/** The cart's wares the valley is short of, in the cart's order. */
export function wantsOf(world: WorldState, content: EngineContent, wares: readonly string[]) {
  const { values } = content.town.market;
  const out: Side[] = [];
  for (const kind of wares) {
    const n = shortOf(world, content, kind);
    if (n > 0 && values[kind]) out.push({ good: kind, n, value: values[kind] });
  }
  return out;
}

const worth = (sides: readonly Side[]): number => sides.reduce((a, s) => a + s.n * s.value, 0);

/** The swap: what the cart leaves (no more worth than the spares and its `load` hold) and what it
 * takes for it (the most worth first, rounded up to whole goods). Empty sides when there is none. */
export function strike(content: EngineContent, spares: readonly Side[], wants: readonly Side[]) {
  let room = Math.min(worth(spares), worth(wants), content.town.market.pedlar.load);
  const left: Side[] = [];
  for (const w of wants) {
    const n = Math.min(w.n, Math.floor(room / w.value));
    if (n > 0) left.push({ ...w, n });
    room -= n * w.value;
  }
  let owed = worth(left);
  const took: Side[] = [];
  for (const s of spares) {
    if (owed <= 0) break;
    const n = Math.min(s.n, Math.ceil(owed / s.value));
    took.push({ ...s, n });
    owed -= n * s.value;
  }
  return { took, left };
}

/** Takes swap side `s` out of the store, the most held kind first. */
export function takeSide(world: WorldState, content: EngineContent, s: Side): void {
  const counts = [...storeCounts(world, kindsOf(content, s.good))];
  counts.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  let left = s.n;
  for (const [kind] of counts) if (left > 0) left -= fromStore(world, kind, left);
}

/** What a buyer (6U Slice 3) may take of the goods it `buys`: an item of a stock good only above
 * that good's stock level (the Stock sheet's row, plans' needs counted for logs and stone), any
 * other above the lean's `keep`. */
export function buyerSpares(
  world: WorldState,
  content: EngineContent,
  buyer: { buys: readonly string[]; keep?: number },
) {
  const { values } = content.town.market;
  const room = new Map<string, number>();
  const out: Side[] = [];
  for (const kind of buyer.buys) {
    const def = content.items.find((d) => d.id === kind);
    const stock = content.work.stock.find((s) => s.good === kind || s.good === def?.good);
    const stored = [...storeCounts(world, [kind]).values()].reduce((a, b) => a + b, 0);
    if (stock && !room.has(stock.good)) {
      const keep =
        stock.good === 'food' ? wantOf(world, content, 'food') : keepOf(world, content, stock.good);
      room.set(stock.good, haveOf(world, content, stock.good) - keep);
    }
    const above = stock ? Math.min(stored, room.get(stock.good)!) : stored - (buyer.keep ?? 0);
    if (above <= 0 || !values[kind]) continue;
    if (stock) room.set(stock.good, room.get(stock.good)! - above);
    out.push({
      good: kind,
      n: above,
      value: values[kind],
      held: `${stored} ${nameOf(content, kind)}`,
    });
  }
  return out;
}

/** What a buyer leaves: its wares the valley is short of, else its first ware, a stack of it. */
export function buyerWants(world: WorldState, content: EngineContent, wares: readonly string[]) {
  const short = wantsOf(world, content, wares);
  if (short.length) return short;
  const kind = wares.find((k) => content.town.market.values[k]);
  return kind
    ? [{ good: kind, n: stackSize(content, kind), value: content.town.market.values[kind]! }]
    : [];
}
