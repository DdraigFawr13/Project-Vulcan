// Enchanting at the smithy (P7 Slice 6, V-343 q2 and defaults): a taught, grown Gifted and the
// valley's best smith together at the forge, as the work of the gift (the Work sheet's gift row,
// V-041). It takes the best tool of the kind the valley works most (free or held), one beast part (the one the
// store holds most of) and one rare thing (silver, gold, gems, obsidian, or a stone dug at an aura
// spot): at most one a season per Gifted. With no rare thing in the store and no aura stone lying
// anywhere, the Gifted walks to the nearest reachable surface aura spot and digs one (laid there
// for haulers). The tool gains its school's gift and cost (cunning.json `enchant.schools`; the
// systems they bend read the `charm` table through entity `charm.ts`); one line names all who made
// it and from what, and it costs the Gifted one cast of rest.
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { itemName } from '../core/index.ts';
import { furnitureOf, seasonKey } from '../build/index.ts';
import { addEntity, awake, personOf, type Schemas } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { giftOf, isGifted } from '../gift/index.ts';
import { itemsOf, speedOf, takeFrom } from '../goods/index.ts';
import { changeNeed, needOf } from '../needs/index.ts';
import { canReach, walkAt } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { goBeside, layAround, skillOf, spotOf, toolsOfKind, walkTo } from '../band/index.ts';
import { inStoreOf, storeStacks, tired } from './still.ts';
import { besideWork, stopWork } from './work.ts';

type AuraSpot = WorldState['map']['auraSpots'][number];

/** The `what` of the work at the forge, and of digging a stone at an aura spot. */
export const ENCHANT = 'enchant';
export const DIG = 'aura';

export const CHARM_TABLES: Schemas = {
  /** An enchanted thing: the `item`, its `caster` and `smith`, the caster's `school`, the `rare`
   * thing and beast `part` it took, the `line` that told it, the `season` key it was made in, and
   * its cost: fired `costs` times, last at `costLine`. */
  charm: {
    ...{ item: 'entity', caster: 'entity', smith: 'entity', school: 'text', rare: 'text' },
    ...{ part: 'text', line: 'event', season: 'int', costs: 'count', costLine: 'event' },
  },
};

/** Whether `p` may enchant now: a taught, grown Gifted of a school that has an enchantment, not
 * Tired (when taking it up), who has not enchanted this season. */
export function canEnchant(ctx: SystemContext, p: EntityRow, starting = true): boolean {
  const { world, content } = ctx;
  const g = giftOf(world, p.id);
  if (!g?.['taught'] || !isGifted(content, g['tier'] as string)) return false;
  if (p['status'] !== 'alive' || !grown(world, content, p)) return false;
  if (starting && tired(ctx, p)) return false;
  if (!content.cunning.enchant.schools[g['school'] as string]) return false;
  const season = seasonKey(world, content);
  return !(world.entities['charm'] ?? []).some(
    (c) => c['caster'] === p.id && c['season'] === season,
  );
}

/** The forge standing, if one does. */
const forgeOf = (world: WorldState): EntityRow | undefined =>
  furnitureOf(world).find((f) => f['kind'] === 'forge' && f['state'] === 'built');

/** The smith to work beside `p`: the awake, grown one (not `p`) with the most smithing. */
export function smithFor(ctx: SystemContext, p: EntityRow): EntityRow | undefined {
  const { world, content } = ctx;
  const skill = content.jobs.find((j) => j.id === content.tools.job)?.skill ?? '';
  return awake(world)
    .filter((q) => q.id !== p.id && grown(world, content, q) && skillOf(world, q, skill) > 0)
    .sort((a, b) => skillOf(world, b, skill) - skillOf(world, a, skill) || a.id - b.id)[0];
}

/** The tool to enchant: the best unenchanted one, free or held by a grown-up, of the kind the
 * valley works most (a held one stays with its holder). */
export function toolToCharm(world: WorldState, content: EngineContent): EntityRow | undefined {
  const minutes = new Map<string, number>();
  for (const r of world.entities['usage'] ?? []) {
    const kind = r['kind'] as string;
    minutes.set(kind, (minutes.get(kind) ?? 0) + (r['minutes'] as number));
  }
  const charmed = new Set((world.entities['charm'] ?? []).map((c) => c['item'] as number));
  const child = (i: EntityRow) => {
    const q = (i['owner'] as number) > 0 && personOf(world, i['owner'] as number);
    return !!q && !grown(world, content, q);
  };
  const best = (kind: string) =>
    toolsOfKind(world, content, kind)
      .filter((i) => !charmed.has(i.id) && !child(i))
      .sort((a, b) => speedOf(content, b) - speedOf(content, a) || a.id - b.id)[0];
  return [...minutes]
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .map(([kind]) => best(kind))
    .find((i) => i);
}

/** The first of `kinds` the store holds, or the one it holds most of (`most`). */
function fromStore(world: WorldState, kinds: readonly string[], most = false): string | undefined {
  const held = kinds.map((k) => ({ k, n: inStoreOf(world, k) })).filter((h) => h.n > 0);
  if (most) held.sort((a, b) => b.n - a.n);
  return held[0]?.k;
}

/** The nearest surface aura spot `p` can come within `enchant.near` tiles of, set on the way to
 * the nearest such tile; undefined if none (a spot may lie on a lake or a peak). */
function goToSpot(ctx: SystemContext, p: EntityRow): AuraSpot | undefined {
  const { world, content } = ctx;
  const map = world.map;
  const at = spotOf(p);
  const far = (s: { x: number; y: number }) => Math.abs(s.x - at.x) + Math.abs(s.y - at.y);
  const near = content.cunning.enchant.near;
  for (const s of map.auraSpots.filter((a) => a.z === 0).sort((a, b) => far(a) - far(b))) {
    const tiles: { x: number; y: number; z: number }[] = [];
    for (let dy = -near; dy <= near; dy++)
      for (let dx = -near; dx <= near; dx++) {
        const [x, y] = [s.x + dx, s.y + dy];
        if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
        if (walkAt(content, map, 0, y * map.width + x) > 0) tiles.push({ x, y, z: 0 });
      }
    const to = tiles
      .sort((a, b) => far(a) - far(b) || a.y - b.y || a.x - b.x)
      .find((t) => canReach(content, map, at, t));
    if (to && walkTo(ctx, p, to)) return s;
  }
  return undefined;
}

/** Takes up enchanting (or digging a stone for it), from the gift row; true when on the way. */
export function takeUpEnchant(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const ench = content.cunning.enchant;
  if (!canEnchant(ctx, p)) return false;
  const forge = forgeOf(world);
  if (!forge || !smithFor(ctx, p) || !toolToCharm(world, content)) return false;
  if (!fromStore(world, ench.parts)) return false;
  const job = content.gift.cast.job.id;
  if (fromStore(world, ench.rare)) {
    if (!goBeside(ctx, p, forge['x'] as number, forge['y'] as number, forge['z'] as number))
      return false;
    Object.assign(p, { job, what: ENCHANT, target: forge.id, work: -1, make: '' });
    return true;
  }
  if (itemsOf(world).some((i) => i['kind'] === ench.stone)) return false;
  const spot = goToSpot(ctx, p);
  if (!spot) return false;
  Object.assign(p, { job, what: DIG, target: -1, work: -1, make: `${spot.x},${spot.y}` });
  return true;
}

/** A minute of enchanting or of digging: false when it is over. */
export function enchantMinute(ctx: SystemContext, p: EntityRow): boolean {
  return p['what'] === DIG ? digMinute(ctx, p) : forgeMinute(ctx, p);
}

function digMinute(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const [x, y] = String(p['make']).split(',').map(Number) as [number, number];
  const spot = world.map.auraSpots.find((s) => s.x === x && s.y === y && s.z === 0);
  if ((p['path'] as number[]).length) return true;
  const here = spotOf(p);
  const near = content.cunning.enchant.near;
  if (!spot || here.z !== 0 || Math.max(Math.abs(here.x - x), Math.abs(here.y - y)) > near)
    return stopWork(p);
  if ((p['work'] as number) < 0) p['work'] = content.cunning.enchant.dig;
  p['work'] = (p['work'] as number) - 1;
  if ((p['work'] as number) > 0) return true;
  const line = ctx.emit('enchant.dug', {
    causes: [(giftOf(world, p.id)?.['taught'] as number) ?? 0].filter((c) => c > 0),
    actors: [p.id],
    data: { name: p['name'] as string, school: spot.school },
  });
  layAround(ctx, content.cunning.enchant.stone, 1, spotOf(p), line);
  return stopWork(p) || true;
}

function forgeMinute(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const ench = content.cunning.enchant;
  const forge = forgeOf(world);
  if (!forge || forge.id !== p['target'] || !canEnchant(ctx, p, false)) return stopWork(p);
  const at = { x: forge['x'] as number, y: forge['y'] as number, z: forge['z'] as number };
  const step = besideWork(ctx, p, at, () => ench.minutes);
  if (step === 'lost') return stopWork(p);
  if (step !== 'done') return true;
  const smith = smithFor(ctx, p);
  const tool = toolToCharm(world, content);
  const part = fromStore(world, ench.parts, true);
  const rare = fromStore(world, ench.rare);
  if (smith && tool && part && rare) charm(ctx, p, { smith, tool, part, rare, forge });
  return stopWork(p) || true;
}

type Makings = { smith: EntityRow; tool: EntityRow; part: string; rare: string; forge: EntityRow };

/** Takes the part and the rare thing, enchants the tool and spends the Gifted's rest. */
function charm(ctx: SystemContext, p: EntityRow, m: Makings): void {
  const { world, content } = ctx;
  const g = giftOf(world, p.id)!;
  const school = g['school'] as string;
  const def = content.cunning.enchant.schools[school]!;
  for (const kind of [m.part, m.rare]) takeFrom(world, storeStacks(world, kind)[0]!, 1);
  const rest = needOf(world, p.id, 'rest');
  if (rest) changeNeed(content, rest, -content.gift.cast.rest);
  const line = ctx.emit('enchant.made', {
    causes: [g['taught'] as number, m.tool['made'] as number].filter((c) => c > 0),
    actors: [p.id, m.smith.id],
    data: {
      ...{ name: p['name'] as string, smith: m.smith['name'] as string },
      tool: `the ${itemName(content, m.tool['kind'] as string)}`,
      rare: one(itemName(content, m.rare)),
      part: single(itemName(content, m.part)),
      ...{ gives: def.gives, costs: def.costs },
    },
  });
  addEntity(world, 'charm', {
    ...{ item: m.tool.id, caster: p.id, smith: m.smith.id, school, rare: m.rare, part: m.part },
    ...{ line, season: seasonKey(world, content), costs: 0, costLine: 0 },
  });
}

/** "hide", "rough gem", "aura stone" from a plural item name. */
const single = (name: string): string => name.replace(/s$/, '');

/** "a rough gem", "an aura stone", but "silver ore" (a thing counted is named plural). */
const one = (name: string): string =>
  name.endsWith('s') ? `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${single(name)}` : name;
