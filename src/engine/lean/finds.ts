// What the land offers part 2's leans (6U Slice 4, V-279 q1): ore where the land is rich in ore
// and a seam of a metal the lean buys is found; salt from a found salt seam; game from the deer,
// boar and goats the valley started with; the holy spring (the spring by the water aura) once found.
import type { EngineContent, EntityRow, LeanKindDef, Place, WorldState } from '../core/index.ts';
import { greenOf } from '../build/index.ts';
import { compass } from '../map/index.ts';

const cheb = (a: { x: number; y: number }, b: { x: number; y: number }): number =>
  Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** The found seams of `what` (a vein feature id), earliest found first. */
export const foundSeams = (world: WorldState, what: (w: string) => boolean): Place[] =>
  world.map.places
    .filter((p) => p.kind === 'seam' && p.line > 0 && !!p.what && what(p.what))
    .sort((a, b) => a.tick - b.tick || a.line - b.line);

/** Whether vein `what` is one the ore lean's buyers take the ore of. */
export const oreMetal = (def: LeanKindDef, what: string): boolean =>
  def.buys.includes(`${what}-ore`);

/** The wild herds game counts (`leans.game` species). */
const gameHerds = (world: WorldState, content: EngineContent): EntityRow[] =>
  (world.entities['herd'] ?? []).filter(
    (h) => !h['kept'] && content.leans.game.includes(h['species'] as string),
  );

/** The deer, boar and goats the valley started with. */
export const gameAtStart = (world: WorldState, content: EngineContent): number =>
  gameHerds(world, content).reduce((n, h) => n + (h['start'] as number), 0);

/** The deer, boar and goats in the valley now. */
export function gameNow(world: WorldState, content: EngineContent): number {
  const ids = new Set(gameHerds(world, content).map((h) => h.id));
  return (world.entities['animal'] ?? []).filter((a) => ids.has(a['herd'] as number)).length;
}

/** The holy spring: the spring find by the water aura's spring (within `places.magic`), if any. */
export function holySpring(world: WorldState, content: EngineContent): Place | undefined {
  const spot = world.map.auraSpots.find(
    (s) => s.z === 0 && s.site === 'spring' && s.school === 'water',
  );
  if (!spot) return undefined;
  const magic = content.work.scout.places.magic;
  return world.map.places
    .filter((p) => p.kind === 'spring' && cheb(p, spot) <= magic)
    .sort((a, b) => (a.line ? 0 : 1) - (b.line ? 0 : 1) || cheb(a, spot) - cheb(b, spot))[0];
}

/** What part 2's land offers `def` now: the land's ore riches (in hundredths) once a seam of its
 * metals is found, found salt seams, the game the valley started with, or 1 for the holy spring
 * found; undefined for part 1's kinds. */
export function findsOf(
  world: WorldState,
  content: EngineContent,
  def: LeanKindDef,
): number | undefined {
  const land = def.opens.land;
  if (land === 'ore') {
    const found = foundSeams(world, (w) => oreMetal(def, w)).length > 0;
    return found ? Math.round((world.map.riches['ore'] ?? 0) * 100) : 0;
  }
  const salt = content.work.cure.salt.item;
  if (land === 'salt') return foundSeams(world, (w) => w === salt).length;
  if (land === 'game') return gameAtStart(world, content);
  if (land === 'spring') return holySpring(world, content)?.line ? 1 : 0;
  return undefined;
}

/** The words a part 2 lean's opening line fills, the find it cites (0 none) and the ore lean's
 * metal (`what`). */
export function findWords(
  world: WorldState,
  content: EngineContent,
  def: LeanKindDef,
): { what: string; far: number; dir: string; line: number } {
  const g = greenOf(world);
  const at = (p: Place | undefined) =>
    p
      ? { far: cheb(p, g), dir: compass(p.x - g.x, p.y - g.y), line: p.line }
      : { far: 0, dir: '', line: 0 };
  const land = def.opens.land;
  if (land === 'spring') return { what: '', ...at(holySpring(world, content)) };
  if (land !== 'ore' && land !== 'salt') return { what: '', ...at(undefined) };
  const salt = content.work.cure.salt.item;
  const seam = foundSeams(world, (w) => (land === 'salt' ? w === salt : oreMetal(def, w)))[0];
  return { what: land === 'ore' ? (seam?.what ?? '') : '', ...at(seam) };
}

/** How many of the living hold the tale of the holy spring's finding (the tales' rows read as
 * data), and how many are living. */
export function springTale(
  world: WorldState,
  content: EngineContent,
): { n: number; living: number } {
  const living = new Set(
    (world.entities['person'] ?? []).filter((p) => p['status'] === 'alive').map((p) => p.id),
  );
  const line = holySpring(world, content)?.line ?? 0;
  const story = (world.entities['story'] ?? []).find((s) => line && s['event'] === line);
  const holders = new Set(
    (world.entities['tale'] ?? [])
      .filter((t) => story && t['story'] === story.id && living.has(t['person'] as number))
      .map((t) => t['person'] as number),
  );
  return { n: holders.size, living: living.size };
}

/** The holy spring a long walk may go to (V-279): while its lean is held and it lies within
 * `visit.walk` of the green, else undefined. */
export function springWalk(world: WorldState, content: EngineContent): Place | undefined {
  const held = (world.entities['lean'] ?? []).some(
    (r) => r['kind'] === 'spring' && r['state'] !== 'gone',
  );
  const at = held ? holySpring(world, content) : undefined;
  return at && cheb(at, greenOf(world)) <= content.leans.visit.walk ? at : undefined;
}
