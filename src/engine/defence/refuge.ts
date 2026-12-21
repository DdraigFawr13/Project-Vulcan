// Where people go at the bell (P8 Slice 3, V-378 q4): to whichever is nearer, the named safe place
// or their own home; the overflow of a full safe place goes to the next biggest shelter. A shelter
// is a built house nobody calls home (the hall, the tavern, the schoolroom, the tithe barn), each
// holding about one person a `defence.room` floor tiles. None named: each goes home; the homeless
// go to the nearest shelter, else the nearest built house.
import { cheb, type EngineContent, type EntityRow, type WorldState } from '../core/index.ts';
import { builtHome, housesOf, houseName, rowsOf, roomAt } from '../build/index.ts';
import { spotOf } from '../band/index.ts';
import type { Spot } from '../paths/index.ts';

/** A place to go in: a built house's main row, its name, about how many it holds, and a floor
 * tile inside to walk to. */
export interface Shelter {
  id: number;
  name: string;
  holds: number;
  spot: Spot;
}

/** A floor tile inside a house row: its middle, if that lies in a room. */
function insideOf(world: WorldState, content: EngineContent, h: EntityRow): Spot | undefined {
  const x = (h['x'] as number) + Math.floor((h['w'] as number) / 2);
  const y = (h['y'] as number) + Math.floor((h['h'] as number) / 2);
  return roomAt(world, content, x, y) ? { x, y, z: 0 } : undefined;
}

/** `main` as a shelter: its floor tiles (inside its walls, every room) over `room`. */
function shelterOf(
  world: WorldState,
  content: EngineContent,
  main: EntityRow,
): Shelter | undefined {
  if (main['state'] !== 'built') return undefined;
  const spot = insideOf(world, content, main);
  if (!spot) return undefined;
  const floor = rowsOf(world, main)
    .filter((r) => r['state'] === 'built')
    .reduce(
      (n, r) => n + Math.max(0, (r['w'] as number) - 2) * Math.max(0, (r['h'] as number) - 2),
      0,
    );
  const holds = Math.floor(floor / content.fight.defence.room);
  return { id: main.id, name: houseName(world, content, main.id), holds, spot };
}

/** The places the player can name as the safe place: built houses nobody calls home, and the
 * hall, biggest first. */
export function safePlaces(world: WorldState, content: EngineContent): Shelter[] {
  return housesOf(world)
    .filter((h) => !h['of'] && !h['sick'] && (h['hall'] || !h['owner']))
    .map((h) => shelterOf(world, content, h))
    .filter((s): s is Shelter => !!s)
    .sort((a, b) => b.holds - a.holds || a.id - b.id);
}

/** The safe place named, while it still stands as one. */
export function safeNamed(
  world: WorldState,
  content: EngineContent,
  id: number,
): Shelter | undefined {
  return id ? safePlaces(world, content).find((s) => s.id === id) : undefined;
}

/** `p`'s own home as a shelter, once it stands. */
export function homeShelter(
  world: WorldState,
  content: EngineContent,
  p: EntityRow,
): Shelter | undefined {
  const home = builtHome(world, p.id);
  return home ? shelterOf(world, content, home) : undefined;
}

/** The nearest built house with a room to `at`, anyone's: where a child with nobody near goes. */
export function nearestHouse(
  world: WorldState,
  content: EngineContent,
  at: Spot,
): Shelter | undefined {
  return housesOf(world)
    .filter((h) => !h['of'] && !h['sick'])
    .map((h) => shelterOf(world, content, h))
    .filter((s): s is Shelter => !!s)
    .sort((a, b) => cheb(a.spot, at) - cheb(b.spot, at) || a.id - b.id)[0];
}

/** Where `p` goes in at the bell: the nearer of the safe place (`safe`, a house id, 0 for none)
 * and their home; when the safe place already holds `going` as many as it can, the next biggest
 * shelter with room, else home. */
export function refugeFor(
  world: WorldState,
  content: EngineContent,
  p: EntityRow,
  safe: number,
  going: ReadonlyMap<number, number>,
): Shelter | undefined {
  const here = spotOf(p);
  const home = homeShelter(world, content, p);
  const named = safeNamed(world, content, safe);
  const far = (s: Shelter) => cheb(s.spot, here);
  if (named && (!home || far(named) < far(home))) {
    if ((going.get(named.id) ?? 0) < named.holds) return named;
    const next = safePlaces(world, content).find(
      (s) => s.id !== named.id && (going.get(s.id) ?? 0) < s.holds,
    );
    return next ?? home ?? named;
  }
  if (home) return home;
  const open = safePlaces(world, content)
    .filter((s) => (going.get(s.id) ?? 0) < s.holds)
    .sort((a, b) => far(a) - far(b) || a.id - b.id)[0];
  return open ?? nearestHouse(world, content, here);
}
