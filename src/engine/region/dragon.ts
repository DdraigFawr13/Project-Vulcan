// The dragon near a valley (P8 Slice 9, V-439 q1, docs/DRAGONS.md): one alive in the Story Generator
// world's record whose own hunting range (creatures.json `raidRange`, in world cells) reaches the
// valley, the nearest if there were ever two. With it goes what the record says of it: the lines
// that name it at the valley's neighbours, else its own deeds. Pure; draws no randomness.
import { list, type EngineContent } from '../core/index.ts';
import { compass, dayDistance } from './names.ts';
import { gridOf } from './places.ts';
import { windowOf } from './region.ts';
import { narrator, storyWorld, type SimEvent, type WorldState } from './story.ts';
import { siteOf, valleyOf } from './system.ts';

export interface NearDragon {
  name: string;
  /** dragons.json temper id: greedy, wrathful, slumbering. */
  temper: string;
  lair: string;
  days: number;
  dir: string;
  /** The lair on the region's grid, and whether that lies on its map. */
  x: number;
  y: number;
  onMap: boolean;
  /** World years: the one it dies of age in; the one it wakes in and the one it sleeps again, where
   * the record gives them, else 0. */
  dies: number;
  wakes: number;
  sleeps: number;
  /** What the record says of it, short ("Pendyn paid it in Years 48 and 49"), and those lines. */
  told: string;
  record: string[];
}

type Creature = WorldState['creatures'] extends Map<number, infer C> ? C : never;

const kept = new WeakMap<WorldState, Map<string, NearDragon | undefined>>();

/** The dragon whose range reaches the valley of `seed`, or none (as for a plain seed). */
export function dragonNear(seed: string, content: EngineContent): NearDragon | undefined {
  const found = valleyOf(seed, content);
  if (!found) return undefined;
  const region = siteOf(seed)!.region;
  const world = storyWorld(region, content);
  const cache = kept.get(world) ?? new Map<string, NearDragon | undefined>();
  kept.set(world, cache);
  if (!cache.has(seed)) cache.set(seed, nearest(world, content, region, found.valley));
  return cache.get(seed);
}

function nearest(
  world: WorldState,
  content: EngineContent,
  region: string,
  valley: { x: number; y: number; near: readonly { name: string }[] },
): NearDragon | undefined {
  const win = windowOf(region, content);
  const { grid, daysPerCell } = content.region;
  const kin = content.creatures.find((c) => c.id === content.dragons.creatureId)!;
  const { years } = content.region.world;
  const near = [...world.creatures.values()]
    .filter((c) => c.dragon && c.died === undefined && c.born + c.lifespan > years)
    .map((c) => {
      const [x, y] = gridOf(world, win, content, c.lair);
      // World cells between them: the range is the world's own.
      const dx = ((x - valley.x) * win.width) / grid.width;
      const dy = ((y - valley.y) * win.height) / grid.height;
      return { c, x, y, far: dx * dx + dy * dy };
    })
    .filter((d) => d.far <= kin.raidRange * kin.raidRange)
    .sort((a, b) => a.far - b.far || a.c.id - b.c.id)[0];
  if (!near) return undefined;
  const { c, x, y } = near;
  const [dx, dy] = [x - valley.x, y - valley.y];
  const { asleepUntil = 0, awakeUntil = 0, temper, lairName } = c.dragon!;
  const year = (e: SimEvent) => Math.round(e.day / (lastDay(world) / years));
  const { told, lines } = recordOf(world, content, c, { valley, year });
  return {
    ...{ name: c.name, temper, lair: lairName, dir: compass(dx, dy) },
    days: Math.max(1, Math.round(dayDistance(dx, dy) * daysPerCell)),
    ...{ x: Math.round(x), y: Math.round(y) },
    onMap: x >= 0 && y >= 0 && x < grid.width && y < grid.height,
    dies: c.born + c.lifespan,
    wakes: asleepUntil > years ? asleepUntil : 0,
    sleeps: awakeUntil > years ? awakeUntil : 0,
    told,
    record: lines.map((e) => narrator(world, content).renderEvent(e)),
  };
}

const lastDay = (world: WorldState): number => world.events.reduce((m, e) => Math.max(m, e.day), 0);

/** Its last two tributes from one near place, else its last raid that killed, else its last
 * deed of any kind. */
function recordOf(
  world: WorldState,
  content: EngineContent,
  c: Creature,
  {
    valley,
    year,
  }: { valley: { near: readonly { name: string }[] }; year: (e: SimEvent) => number },
): { told: string; lines: SimEvent[] } {
  const { told } = content.dragon;
  const near = valley.near.map((n) => n.name);
  const its = world.events.filter((e) => e.data['beast'] === c.name);
  const at = (e: SimEvent) => String(e.data['site'] ?? '');
  const paid = its.filter((e) => e.type === 'dragon_tribute' && near.includes(at(e))).at(-1);
  if (paid) {
    const lines = its.filter((e) => e.type === 'dragon_tribute' && at(e) === at(paid)).slice(-2);
    const years = [...new Set(lines.map((e) => String(year(e))))];
    const words = years.length > 1 ? told.paidTwice : told.paid;
    return { told: words.replace('{site}', at(paid)).replace('{years}', list(years)), lines };
  }
  const raid = its.filter((e) => e.type === 'beast_raid' && Number(e.data['dead']) > 0).at(-1);
  if (raid) {
    const words = told.raided
      .replace('{site}', at(raid))
      .replace('{dead}', String(raid.data['dead']))
      .replace('{year}', String(year(raid)));
    return { told: words, lines: [raid] };
  }
  const last = its.at(-1);
  return { told: last ? '' : told.nothing, lines: last ? [last] : [] };
}
