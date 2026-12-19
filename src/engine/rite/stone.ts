// The hungry stone (P7 Slice 7 part 4, V-354 q5 and defaults). Its keeper walks a callings.json
// dark path; the acts of the stages reached (entity `darkActs`) are worked once a day at
// callings.json `dark.stone.hour`, by the ground entity `holyStone` finds: `offer` takes `count`
// of the `pay` kind the store holds most and blesses the row of the sown field nearest the stone
// (it yields `row` per cent that harvest, build `tileYield`); `beast` gives a grown kept animal
// from a flock (one more lamb owed at the next lambing, flock `drawLambs`); at the stage that
// acts `kill`, the stone asks a life: a grown-up the keeper holds a `grudges` memory about, else
// an outsider, never kin or a child; the path's `about` is set and dark `kill.ts` does the rest,
// under the Killing law. Each luck is a row of table `blessing`, read as data (entity
// `blessing.ts`). At a moot after the valley knows the path, the moot throws the stone down:
// `rite.thrown`, the work stands in ruin, and the path's turn ends it `broken`.
import {
  clockAt,
  TICKS_PER_DAY,
  type DarkActs,
  type EntityRow,
  type SimEvent,
} from '../core/index.ts';
import { inStoreOf, storeStacks } from '../cunning/index.ts';
import {
  addEntity,
  alive,
  darkActs,
  holyStone,
  kinOf,
  personOf,
  stoneName,
} from '../entity/index.ts';
import type { Schemas } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { animalWord, flocksOf, keptOf } from '../flock/index.ts';
import { fieldsOf } from '../build/index.ts';
import { itemDef, takeFrom } from '../goods/index.ts';
import { linesAfter } from '../log/index.ts';
import { heldMemoriesOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { killAnimal } from '../wild/index.ts';

export const STONE_TABLES: Schemas = {
  /** A luck the stone gave: `kind` row (field `of`, its `tiles`, for the sowing at tick `sown`)
   * or lamb (flock `of`, at year `year`'s lambing); `line` the gift's line. */
  blessing: {
    ...{ kind: 'text', of: 'entity', tiles: 'ints', sown: 'int', year: 'int' },
    line: 'event',
  },
};

const keepers = (ctx: SystemContext): EntityRow[] =>
  (ctx.world.entities['path'] ?? []).filter(
    (r) => r['path'] === ctx.content.callings.dark.stone.path && !r['ended'],
  );

interface Stone {
  row: EntityRow;
  name: string;
  /** The lines a gift cites: the stone's raising and the path's stage. */
  cite?: number[];
}

/** Due when `every` days passed since the act's last (state key `key`). */
const due = (ctx: SystemContext, key: string, every: number): boolean =>
  ctx.world.tick - (ctx.state[key] ?? -Infinity) >= every * TICKS_PER_DAY;

/** Daily at `dark.stone.hour`: each keeper's acts. */
export function stoneDay(ctx: SystemContext): void {
  const { world, content } = ctx;
  if (clockAt(world.tick, content.calendar).hour !== content.callings.dark.stone.hour) return;
  const ground = holyStone(world, content);
  if (!ground) return;
  const stone = { row: ground.row, name: stoneName(content, ground.row) };
  for (const row of keepers(ctx)) {
    const p = personOf(world, row['person']);
    if (p?.['status'] !== 'alive') continue;
    const acts = darkActs(world, content, p.id);
    keep(ctx, { row, p, acts }, stone);
  }
}

interface Keeper {
  row: EntityRow;
  p: EntityRow;
  acts: DarkActs;
}

function keep(ctx: SystemContext, k: Keeper, stone: Stone): void {
  const { p, acts, row } = k;
  const cite = [...new Set([stone.row['ended'], row['line']] as number[])].filter((l) => l > 0);
  if (acts.offer && due(ctx, `offer@${p.id}`, acts.offer.every))
    offer(ctx, p, acts.offer.count, { ...stone, cite });
  if (acts.beast && due(ctx, `beast@${p.id}`, acts.beast.every)) beast(ctx, p, { ...stone, cite });
  // Asked again when the one asked is dead or gone.
  if (acts.kill && personOf(ctx.world, row['about'])?.['status'] !== 'alive')
    ask(ctx, row, p, stone);
}

/** The middle tile of the stone's work. */
const middle = (w: EntityRow): [number, number] => [
  (w['x'] as number) + Math.floor((w['w'] as number) / 2),
  (w['y'] as number) + Math.floor((w['h'] as number) / 2),
];

/** The row (tiles on one line) of the sown field nearest the stone, if any. */
function nearestRow(
  ctx: SystemContext,
  stone: Stone,
): { f: EntityRow; tiles: number[] } | undefined {
  const width = ctx.world.map.width;
  const [sx, sy] = middle(stone.row);
  const far = (t: number) =>
    Math.max(Math.abs((t % width) - sx), Math.abs(Math.floor(t / width) - sy));
  let best: { f: EntityRow; t: number; d: number } | undefined;
  for (const f of fieldsOf(ctx.world).filter((x) => x['state'] === 'sown')) {
    for (const t of f['tiles'] as number[]) {
      const d = far(t);
      if (!best || d < best.d) best = { f, t, d };
    }
  }
  if (!best) return undefined;
  const y = Math.floor(best.t / width);
  const tiles = (best.f['tiles'] as number[]).filter((t) => Math.floor(t / width) === y);
  return { f: best.f, tiles };
}

/** An offering of goods: the kind the store holds most, and a row blessed. */
function offer(ctx: SystemContext, p: EntityRow, count: number, stone: Stone): void {
  const { world, content } = ctx;
  const s = content.callings.dark.stone;
  const kind = [...s.pay].sort((a, b) => inStoreOf(world, b) - inStoreOf(world, a))[0];
  const have = kind ? inStoreOf(world, kind) : 0;
  if (!kind || have <= 0) return;
  let left = Math.min(count, have);
  const n = left;
  for (const st of storeStacks(world, kind)) left -= takeFrom(world, st, left);
  const near = nearestRow(ctx, stone);
  const crop = near && content.buildings.field.crops.find((c) => c.id === near.f['crop'])?.name;
  const luck = near ? s.words.row.replace('{crop}', (crop ?? 'field').toLowerCase()) : s.words.none;
  const line = ctx.emit('rite.offered', {
    causes: stone.cite ?? [],
    actors: [p.id],
    data: {
      name: p['name'] as string,
      what: `${n} ${itemDef(content, kind)?.name ?? kind}`,
      stone: stone.name,
      luck,
    },
  });
  ctx.state[`offer@${p.id}`] = world.tick;
  if (near)
    addEntity(world, 'blessing', {
      ...{ kind: 'row', of: near.f.id, tiles: near.tiles, sown: near.f['sown'] as number },
      ...{ year: 0, line },
    });
}

/** The year whose lambing comes next. */
function nextLambing(ctx: SystemContext): number {
  const { content, world } = ctx;
  const c = clockAt(world.tick, content.calendar);
  const at = content.calendar.monthNames.indexOf(content.flock.lambing.month);
  return c.month < at ? c.year : c.year + 1;
}

/** The beast given: a grown one not marked for the cull, a female first; never the last male. */
function givenOf(kept: EntityRow[]): EntityRow | undefined {
  const grownUp = kept.filter((x) => !x['young']);
  const males = grownUp.filter((x) => x['sex'] === 'm').length;
  return grownUp
    .filter((x) => !x['cull'] && (x['sex'] !== 'm' || males > 1))
    .sort((a, b) => Number(a['sex'] === 'm') - Number(b['sex'] === 'm') || a.id - b.id)[0];
}

/** Near kin beyond `kinOf`'s spouse, parent and child: a sibling, grandparent or grandchild. */
function nearKin(ctx: SystemContext, p: EntityRow, q: EntityRow): boolean {
  const { world } = ctx;
  if (kinOf(world, p, q.id)) return true;
  const parents = (r: EntityRow | undefined): unknown[] =>
    r ? [r['mother'], r['father']].filter((x) => (x as number) > 0) : [];
  if (parents(p).some((x) => parents(q).includes(x))) return true;
  const grand = (a: EntityRow, b: EntityRow) =>
    parents(a).some((x) => parents(personOf(world, x)).includes(b.id));
  return grand(p, q) || grand(q, p);
}

/** A beast from a flock: a grown kept animal not marked for the cull; one more lamb owed. */
function beast(ctx: SystemContext, p: EntityRow, stone: Stone): void {
  const { world, content } = ctx;
  for (const flock of flocksOf(world)) {
    const a = givenOf(keptOf(world, flock));
    if (!a) continue;
    const kind = animalWord(content, a);
    const year = nextLambing(ctx);
    const line = ctx.emit('rite.beast', {
      causes: stone.cite ?? [],
      actors: [p.id],
      data: {
        ...{ name: p['name'] as string, a: 'aeiou'.includes(kind.charAt(0)) ? 'an' : 'a', kind },
        ...{ stone: stone.name, luck: content.callings.dark.stone.words.lamb },
      },
    });
    killAnimal(ctx, a, p.id, line, 'wild.killed', content.flock.cull.item);
    flock['line'] = line;
    addEntity(world, 'blessing', { kind: 'lamb', of: flock.id, tiles: [], sown: 0, year, line });
    ctx.state[`beast@${p.id}`] = world.tick;
    return;
  }
}

/** The life the stone asks: a grown-up the keeper bears a grudge, else an outsider; not kin. */
function ask(ctx: SystemContext, row: EntityRow, p: EntityRow, stone: Stone): void {
  const { world, content } = ctx;
  const ok = (q: EntityRow | undefined): q is EntityRow =>
    !!q &&
    q.id !== p.id &&
    q['status'] === 'alive' &&
    grown(world, content, q) &&
    !nearKin(ctx, p, q);
  const grudges = new Set(content.callings.dark.stone.grudges);
  const m = heldMemoriesOf(world, p.id)
    .filter((x) => grudges.has(x['memory'] as string) && ok(personOf(world, x['about'])))
    .sort((a, b) => (b['line'] as number) - (a['line'] as number))[0];
  const outsider = () =>
    alive(world)
      .filter((q) => ok(q) && ((q['guest'] as number) > 0 || (q['stranger'] as number) > 0))
      .sort((a, b) => a.id - b.id)[0];
  const v = m ? personOf(world, m['about'])! : outsider();
  if (!v) return;
  row['about'] = v.id;
  ctx.emit('rite.asked', {
    causes: [m?.['line'] as number, row['line'] as number].filter((l) => l > 0),
    actors: [p.id, v.id],
    data: { name: p['name'] as string, other: v['name'] as string, stone: stone.name },
  });
}

/** A moot met: each known keeper's stone is thrown down. */
function thrown(ctx: SystemContext, e: SimEvent): void {
  const { world, content } = ctx;
  for (const row of keepers(ctx).filter((r) => r['known'])) {
    const p = personOf(world, row['person']);
    const ground = holyStone(world, content);
    if (!p || !ground) continue;
    const name = stoneName(content, ground.row);
    const line = ctx.emit('rite.thrown', {
      causes: [e.id, row['known'] as number],
      actors: [p.id],
      data: {
        ...{ name: p['name'] as string, stone: name },
        did: content.callings.dark.stone.words.thrown.replace('{what}', name),
      },
    });
    Object.assign(ground.row, { state: 'ruin', ended: line, at: world.tick });
  }
}

/** Each hour: a moot since the last look, while a keeper walks the path. */
export function stoneLines(ctx: SystemContext): void {
  const { world, state } = ctx;
  const fresh = linesAfter(world.log, state['stoneSeen'] ?? 0);
  if (!fresh.length) return;
  state['stoneSeen'] = fresh.at(-1)!.id;
  if (!keepers(ctx).length) return;
  for (const e of fresh) if (e.type === 'colony.moot') thrown(ctx, e);
}
