// An animal killed by a person (or, later, by a fight): it is removed and lies where it fell as
// game, its species' leftovers and a piece of offal, owned by nobody, each citing the kill's line;
// or, once a butcher's yard is sited (6D Slice 2), whole, as one carcass dressed at the yard.
import type { EntityRow } from '../core/index.ts';
import type { Spot } from '../paths/index.ts';
import { addEntity, pushOf, removeEntity } from '../entity/index.ts';
import { freeTile, itemsOf, layItem, stackSize } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { checkLow } from './daily.ts';
import { whereWords } from './ground.ts';
import { herdOf, speciesOf } from './wild.ts';

/** Lays `count` of `kind` at (x, y) in stacks of at most the stack size; the first on the tile,
 * the rest on free ground beside it. */
function layStacks(
  ctx: SystemContext,
  kind: string,
  count: number,
  at: [number, number],
  made: number,
): void {
  const { world, content } = ctx;
  const size = stackSize(content, kind);
  for (let left = count, k = 0; left > 0; left -= size, k += 1) {
    let [x, y] = at;
    for (let r = 1; k > 0 && r <= 4; r += 1) {
      const free = ringTiles(at, r).find(([tx, ty]) => freeTile(world, content, tx, ty));
      if (free) {
        [x, y] = free;
        break;
      }
    }
    layItem(world, { kind, count: Math.min(size, left), x, y, z: 0, made });
  }
}

/** The hunter (6U Slice 5): per cent more meat and hide from game `by` kills, 0 for none. */
const huntMore = (ctx: SystemContext, by: number): number =>
  pushOf(ctx.world, ctx.content, by)?.hunt?.more ?? 0;

/** A finished hunting lodge (6U Slice 7, V-288 q5; bigwork state read as data): per cent more
 * meat and hide from every game kill. */
const lodgeMore = (ctx: SystemContext): number => ctx.world.systems['bigwork']?.['more:meat'] ?? 0;

/** The words a kill `more` per cent richer by the hunter's hand adds to its lines (GAME-04); the
 * lodge's share is said where the lodge is finished. */
const richerWord = (ctx: SystemContext, more: number): string =>
  more > lodgeMore(ctx)
    ? (ctx.content.callings.callings.find((c) => c.push?.hunt)?.push?.hunt?.word ?? '')
    : '';

/** What an animal leaves, `more` per cent richer. */
function richer<D extends { meat: number; leftovers: readonly { item: string; count: number }[] }>(
  def: D,
  more: number,
): D {
  const up = (n: number) => Math.floor((n * (100 + more)) / 100);
  if (!more) return def;
  return {
    ...def,
    meat: up(def.meat),
    leftovers: def.leftovers.map((l) => ({ ...l, count: up(l.count) })),
  };
}

/** What a dead animal leaves (its herd's species, else the predator), and the hunter's `more`. */
function leavingsOf(
  ctx: SystemContext,
  herd: EntityRow | undefined,
  animal: EntityRow,
  byPerson: number,
) {
  const { content } = ctx;
  if (!herd)
    return { def: content.wild.predators.find((p) => p.kind === animal['kind'])!, more: 0 };
  const more = !herd['kept'] && byPerson ? huntMore(ctx, byPerson) + lodgeMore(ctx) : 0;
  return { def: richer(speciesOf(content, herd['species'] as string), more), more };
}

const ringTiles = ([x, y]: [number, number], r: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let dy = -r; dy <= r; dy += 1)
    for (let dx = -r; dx <= r; dx += 1)
      if (Math.max(Math.abs(dx), Math.abs(dy)) === r) out.push([x + dx, y + dy]);
  return out;
};

/** What a dead animal leaves, laid around (x, y): its meat as `item`, its leftovers and an offal. */
function layLeftovers(
  ctx: SystemContext,
  def: { meat: number; leftovers: readonly { item: string; count: number }[] },
  at: [number, number],
  line: number,
  item: string,
): void {
  if (def.meat) layStacks(ctx, item, def.meat, at, line);
  for (const l of def.leftovers) layStacks(ctx, l.item, l.count, at, line);
  layStacks(ctx, 'offal', 1, at, line);
}

/**
 * `byPerson` (a person's id, 0 for none) kills `animal`, because of the line `cause` (0 for none).
 * Writes `wild.killed`, removes the animal, lays its game, leftovers and offal where it fell, adds
 * to its herd's `taken` and returns the line's id. `type` is the line's event (a predator killed
 * in a fight is `wild.predatorKilled`). `item` is laid instead of `game` (a butchered flock animal
 * lays meat). `whole` (game killed with a butcher's yard sited, 6D Slice 2) lays it as one carcass
 * instead, dressed at the yard (`dressCarcass`). A kept animal (a flock's) writes no line: the flock's own line, `cause`, is the one
 * the goods cite, and is what is returned.
 */
export function killAnimal(
  ctx: SystemContext,
  animal: EntityRow,
  byPerson: number,
  cause: number,
  type = 'wild.killed',
  item = 'game',
  whole = false,
): number {
  const { world, content } = ctx;
  const herd = herdOf(world, animal['herd'] as number);
  const { def, more } = leavingsOf(ctx, herd, animal, byPerson);
  const [x, y] = [animal['x'] as number, animal['y'] as number];
  const person = byPerson ? world.entities['person']?.find((p) => p.id === byPerson) : undefined;
  const causes = [cause, herd?.['line'] as number | undefined].filter((c): c is number => !!c);
  const line = herd?.['kept']
    ? cause
    : ctx.emit(type, {
        actors: byPerson ? [byPerson] : [],
        causes,
        data: {
          who: (person?.['name'] as string | undefined) ?? 'Someone',
          a: 'a',
          species: def.name,
          where: whereWords(world, content, x, y),
          richer: richerWord(ctx, more),
        },
      });
  removeEntity(world, 'animal', animal.id);
  // 6D Slice 2: with a butcher's yard to drag it to, game lies whole, one load.
  if (whole && herd && !herd['kept'] && def.meat) {
    const kind = content.town.butcher.item;
    const id = layItem(world, { kind, count: 1, x, y, z: 0, made: line });
    addEntity(world, 'carcass', { item: id, species: herd['species'] as string, line, more });
  } else layLeftovers(ctx, def, [x, y], line, item);
  if (herd) {
    if (byPerson && !herd['kept']) herd['taken'] = (herd['taken'] as number) + 1;
    herd['line'] = line;
    checkLow(ctx, herd);
  }
  return line;
}

/**
 * A wild animal joins a kept herd (the flock's): it leaves its wild herd, which counts it as taken
 * and, with `line` (the flock's line about it), takes that as its latest; `fields` (kind, sex, young,
 * born, tamedBy) are applied and its way and fright are cleared. Returns the wild herd it left.
 */
export function tameAnimal(
  ctx: SystemContext,
  animal: EntityRow,
  keptHerd: number,
  fields: Readonly<Record<string, number | string>>,
  line = 0,
): EntityRow | undefined {
  const wild = herdOf(ctx.world, animal['herd'] as number);
  Object.assign(animal, { herd: keptHerd, path: [], state: '', until: 0 }, fields);
  if (!wild) return undefined;
  wild['taken'] = (wild['taken'] as number) + 1;
  if (line) wild['line'] = line;
  checkLow(ctx, wild);
  return wild;
}

/**
 * Someone (`by`) dressed the carcass `item` at the butcher's yard (x, y) (6D Slice 2): writes
 * `wild.dressed` citing the kill, takes the carcass away and lays the meat, leftovers and offal
 * around the yard, each citing the new line. Returns the line (0 when it was no carcass).
 */
export function dressCarcass(ctx: SystemContext, item: EntityRow, by: number, at: Spot): number {
  const { world, content } = ctx;
  const row = (world.entities['carcass'] ?? []).find((c) => c['item'] === item.id);
  removeEntity(world, 'item', item.id);
  if (!row) return 0;
  // Rows whose carcass has gone some other way go too.
  const left = new Set(itemsOf(world).map((i) => i.id));
  for (const c of [...(world.entities['carcass'] ?? [])])
    if (c.id !== row.id && !left.has(c['item'] as number)) removeEntity(world, 'carcass', c.id);
  removeEntity(world, 'carcass', row.id);
  const def = richer(speciesOf(content, row['species'] as string), (row['more'] as number) || 0);
  const person = world.entities['person']?.find((p) => p.id === by);
  const line = ctx.emit('wild.dressed', {
    actors: by ? [by] : [],
    causes: [row['line'] as number].filter((c) => c > 0),
    data: {
      who: (person?.['name'] as string | undefined) ?? 'Someone',
      species: def.name,
      richer: richerWord(ctx, (row['more'] as number) || 0),
    },
  });
  layLeftovers(ctx, def, [at.x, at.y], line, 'game');
  return line;
}
