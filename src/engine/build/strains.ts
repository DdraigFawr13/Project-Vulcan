// Growing pains (6D Slice 5, V-255): the strains a bigger place puts on its people, counted from
// what they do, each with a content entry in town.json `strains` (what is counted, over how many
// days, its line, the work it wants and its Build row). A strain row is one day's count at one
// place: minutes walked to water from a home (`walk`), minutes waited to draw at a well
// (`queue`), a stumble in the dark (`dark`), a flux taken from water by a home (`slops`). Rows
// older than the longest strain's days are dropped daily. The works they bring: wellmore.ts,
// lampposts.ts, cesspits.ts.
import {
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import type { StrainDef } from '../core/index.ts';
import { addEntity, removeEntity, type Schemas } from '../entity/index.ts';
import { canReach, type Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { openGround } from './hearths.ts';

export const STRAIN_TABLES: Schemas = {
  /** One day's count of one strain at one place: `x`, `y` the tile; `of` what it belongs to (a
   * house, or a bout of the flux); `line` the line behind it, if any. */
  strain: {
    strain: 'text',
    day: 'int',
    n: 'count',
    x: 'int',
    y: 'int',
    of: 'entity',
    line: 'event',
  },
};

export type StrainId = StrainDef['id'];

const dayOf = (world: WorldState): number => Math.floor(world.tick / TICKS_PER_DAY);

export const strainDef = (content: EngineContent, id: StrainId): StrainDef =>
  content.town.strains.list.find((s) => s.id === id)!;

/** Adds `n` to today's count of strain `id` at (x, y) for `of` (a row of its own with a `line`). */
export function noteStrain(
  world: WorldState,
  id: StrainId,
  n: number,
  at: { x: number; y: number; of?: number; line?: number },
): void {
  const day = dayOf(world);
  const of = at.of ?? 0;
  // A count with a line of its own (a stumble) keeps its own row.
  const row = at.line
    ? undefined
    : (world.entities['strain'] ?? []).find(
        (r) =>
          r['strain'] === id &&
          r['day'] === day &&
          r['x'] === at.x &&
          r['y'] === at.y &&
          r['of'] === of,
      );
  if (row) row['n'] = (row['n'] as number) + n;
  else addEntity(world, 'strain', { strain: id, day, n, x: at.x, y: at.y, of, line: at.line ?? 0 });
}

/** The rows of strain `id` within its `days`, oldest first. */
export function strainRows(world: WorldState, content: EngineContent, id: StrainId): EntityRow[] {
  const from = dayOf(world) - strainDef(content, id).days;
  return (world.entities['strain'] ?? []).filter(
    (r) => r['strain'] === id && (r['day'] as number) > from,
  );
}

/** Daily: drops rows older than the longest strain's days. */
export function dropStrains(world: WorldState, content: EngineContent): void {
  const keep = Math.max(...content.town.strains.list.map((s) => s.days));
  const from = dayOf(world) - keep;
  for (const r of (world.entities['strain'] ?? []).filter((x) => (x['day'] as number) <= from))
    removeEntity(world, 'strain', r.id);
}

/** A strain's felt words, filled in, for the line of the want it brings. */
export const feltOf = (
  content: EngineContent,
  id: StrainId,
  data: Readonly<Record<string, string | number>>,
): string =>
  strainDef(content, id).felt.replace(/\{(\w+)\}/g, (_, k: string) => String(data[k] ?? ''));

/** The words of a work (town.json `strains.works`). */
export const workWords = (content: EngineContent, kind: string) =>
  content.town.strains.works.find((w) => w.id === kind) ?? { id: kind, done: '' };

/** Plans a strain's work: a furniture piece of kind `kind` at `at`, its want line citing `causes`
 * and naming the strain (`build.workWanted`). Returns the line. */
export function planWork(
  ctx: SystemContext,
  kind: string,
  at: { x: number; y: number; owner?: number },
  words: { where: string; why: string; strain: string },
  causes: readonly number[],
): number {
  const { world, content } = ctx;
  const def = content.buildings.furniture.kinds.find((k) => k.id === kind)!;
  const line = ctx.emit('build.workWanted', {
    causes: causes.filter((c) => c > 0),
    data: { what: def.name, where: words.where, why: words.why, strain: words.strain },
  });
  addEntity(world, 'furniture', {
    ...{ kind, x: at.x, y: at.y, z: 0, facing: 's', quality: 0, maker: 0 },
    ...{ owner: at.owner ?? 0, made: 0, line, state: 'plan', have: 0, work: -1, waited: 0 },
  });
  return line;
}

/** The last stroke on a strain's work (builders, crafts/carpentry.ts): `build.workBuilt`, citing
 * their taking it up and the want. */
export function buildWork(ctx: SystemContext, p: EntityRow, piece: EntityRow): void {
  const { content } = ctx;
  const def = content.buildings.furniture.kinds.find((k) => k.id === piece['kind'])!;
  const made = ctx.emit('build.workBuilt', {
    causes: [p['took'] as number, piece['line'] as number].filter((l) => l > 0),
    actors: [p.id],
    data: { name: p['name'] as string, what: def.name, done: workWords(content, def.id).done },
  });
  Object.assign(piece, { state: 'built', maker: p.id, made, work: 0, waited: 0 });
}

/** The kinds of piece the colony asks as works: a strain's `want`s and the Defences row's works
 * (P8 Slice 3 part 2), each finished with `build.workBuilt`. */
export const strainWorks = (content: EngineContent): Set<string> =>
  new Set([...content.town.strains.list.map((s) => s.want), ...content.fight.defence.works]);

/** The open tile nearest `c` within `within` tiles, `c` itself first (rings outwards, row then column within one)
 * that the green can reach and `ok` allows. */
export function openNear(
  ctx: SystemContext,
  c: { x: number; y: number },
  within: number,
  green: Spot,
  ok: (x: number, y: number) => boolean = () => true,
): Spot | undefined {
  const { world, content } = ctx;
  for (let r = 0; r <= within; r += 1)
    for (let dy = -r; dy <= r; dy += 1)
      for (let dx = -r; dx <= r; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const [x, y] = [c.x + dx, c.y + dy];
        if (!openGround(world, content, x, y) || !ok(x, y)) continue;
        if (canReach(content, world.map, green, { x, y, z: 0 })) return { x, y, z: 0 };
      }
  return undefined;
}

/** Tiles from (x, y) to the nearest of `pieces` (corners count one), or Infinity. */
export const farFrom = (pieces: readonly EntityRow[], x: number, y: number): number =>
  Math.min(
    Infinity,
    ...pieces.map((f) =>
      Math.max(Math.abs((f['x'] as number) - x), Math.abs((f['y'] as number) - y)),
    ),
  );
