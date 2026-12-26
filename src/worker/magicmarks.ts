// The magic dark paths' signs on the map, for the player alone (P7 Slice 9 part 3, V-364 q2),
// drawn as the other dark marks are (a dashed ring while the valley does not know, solid once it
// does): a pale light at the grave a necromancer sat by in the last day, small lights at the old
// place where one was lost to the Fair Folk in the last day, an offering at the hungry stone while
// its keeper walks the path, and a raised beast lying pale by the door of the home it guards.
// Words from callings.json `dark.marks`; a pure read of engine tables and lines (GAME-02).
import { content } from '../content/index.ts';
import {
  giftOf,
  gravesOf,
  holyStone,
  housesOf,
  openPaths,
  personName,
  tableOf,
  TICKS_PER_DAY,
  type EntityRow,
  type WorldState,
} from '../engine/index.ts';
import type { DarkMark, WardMark } from './protocol-build.ts';
import type { WalkerView } from './protocol-people.ts';
import { fillWords as fill } from './when.ts';

/** Lines since tick `since`, oldest first: read back from the log's end (it is kept in tick
 * order), so a snapshot never walks the whole log. */
function since(world: WorldState, tick: number) {
  const log = world.log;
  let i = log.length;
  while (i > 0 && log[i - 1]!.tick > tick) i--;
  return log.slice(i);
}

/** Lines of `types` in the last day, newest last. */
const lastDay = (world: WorldState, types: readonly string[]) =>
  since(world, world.tick - TICKS_PER_DAY).filter((e) => types.includes(e.type));

const pathsOn = (world: WorldState, path: string): EntityRow[] =>
  openPaths(world).filter((r) => r['path'] === path);

/** A necromancer's night at the grave of the one they mourn. */
function graveMarks(world: WorldState): DarkMark[] {
  const lines = lastDay(world, ['rite.sat', 'rite.spoke', 'rite.raised']);
  return pathsOn(world, content.callings.dark.dead.path).flatMap((row) => {
    const e = lines.findLast((l) => l.actors?.[0] === row['person']);
    const g = gravesOf(world).find((x) => x['person'] === row['about'] && (x['x'] as number) >= 0);
    if (!e || !g) return [];
    const name = personName(world, row['person'] as number, 'someone');
    const dead = personName(world, row['about'] as number, 'the dead');
    const text = fill(content.callings.dark.marks.grave, { name, dead });
    const [x, y] = [g['x'] as number, g['y'] as number];
    return [{ kind: 'grave', x, y, known: !!row['known'], text, why: e.id }];
  });
}

/** A night lost to the Fair Folk at the old place (the school of their latest hours there). */
function feyMarks(world: WorldState): DarkMark[] {
  const f = content.callings.dark.fey;
  const lines = lastDay(world, ['rite.feyLost', 'rite.feyGift', 'rite.feyBargain']);
  return pathsOn(world, f.path).flatMap((row) => {
    const e = lines.findLast((l) => l.actors?.[0] === row['person']);
    const night = tableOf(world, 'feynight').findLast((r) => r['person'] === row['person']);
    const school = night?.['school'] as string | undefined;
    const spot = world.map.auraSpots.find((s) => s.z === 0 && s.school === school);
    if (!e || !spot) return [];
    const name = personName(world, row['person'] as number, 'someone');
    const text = fill(content.callings.dark.marks.fey, { name, place: f.places[school!] ?? '' });
    return [{ kind: 'fey', x: spot.x, y: spot.y, known: !!row['known'], text, why: e.id }];
  });
}

/** An offering at the hungry stone while a keeper walks the path. */
function offeringMarks(world: WorldState): DarkMark[] {
  const stone = holyStone(world, content);
  const keepers = pathsOn(world, content.callings.dark.stone.path);
  if (!stone || !keepers.length) return [];
  const e = world.log.findLast((l) => l.type === 'rite.offered' || l.type === 'rite.beast');
  if (!e) return [];
  const w = stone.row;
  const x = (w['x'] as number) + Math.floor((w['w'] as number) / 2);
  const y = (w['y'] as number) + Math.floor((w['h'] as number) / 2);
  const name = personName(world, keepers[0]!['person'] as number, 'someone');
  const text = fill(content.callings.dark.marks.offering, { name });
  return [{ kind: 'offering', x, y, known: keepers.some((r) => r['known']), text, why: e.id }];
}

/** A dead beast raised to guard a home, lying pale by its door. */
function raisedMarks(world: WorldState): DarkMark[] {
  const width = world.map.width;
  return tableOf(world, 'raised').flatMap((r) => {
    if (r['kind'] !== 'beast' || (r['until'] as number) <= world.tick) return [];
    const door = (housesOf(world).find((h) => h.id === r['home'])?.['door'] as number) ?? -1;
    if (door < 0) return [];
    const name = personName(world, r['by'] as number, 'someone');
    const text = fill(content.callings.dark.marks.raised, { what: r['what'] as string, name });
    const [x, y] = [door % width, Math.floor(door / width)];
    return [{ kind: 'raised', x, y, known: !!r['heard'], text, why: r['line'] as number }];
  });
}

/** Every magic sign on the surface, for the map and the tile's page. */
export const magicMarks = (world: WorldState): DarkMark[] => [
  ...graveMarks(world),
  ...feyMarks(world),
  ...offeringMarks(world),
  ...raisedMarks(world),
];

/** A gilt glint over one who cast in the last hour (V-364 defaults), their school's colour. */
export function castGlint(world: WorldState, p: EntityRow): Pick<WalkerView, 'cast'> {
  const last = giftOf(world, p.id)?.['castLine'];
  // A spell cast in a fight is told in the fight's own line (P8 Slice 8).
  const e = since(world, world.tick - 60).findLast(
    (l) =>
      (l.type === 'gift.cast' && l.actors?.[0] === p.id) ||
      (l.id === last && !l.type.startsWith('gift.')),
  );
  if (!e) return {};
  return { cast: (giftOf(world, p.id)?.['school'] as string) ?? 'gift' };
}

/** The carver's gilt school mark over each warded door (V-364 q5): every carved ward standing. */
export function wardMarks(world: WorldState): WardMark[] {
  const width = world.map.width;
  return tableOf(world, 'ward').flatMap((w) => {
    if (w['state'] !== 'carved' || w['ended']) return [];
    const door = (housesOf(world).find((h) => h.id === w['house'])?.['door'] as number) ?? -1;
    if (door < 0) return [];
    const school = (giftOf(world, w['carver'] as number)?.['school'] as string) ?? 'gift';
    return [{ x: door % width, y: Math.floor(door / width), school }];
  });
}
