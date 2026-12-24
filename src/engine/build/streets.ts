// Streets (6D Slice 1, V-244, V-245, V-246): from the street stage (town.json `law.from`) a new
// home looks for its door on a road or lane and a neighbour's wall close beside it, as the Town
// ways law asks. The household who will live in it answers the law (V-246): if one of its heads
// refuses, the home goes where the ground suits them best, with a line naming why. Read as data
// from the town system's state and the law tables, so build imports nothing of town or law.
import { entityOf } from '../entity/index.ts';
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import type { Spot } from '../paths/index.ts';
import { greenOf } from './ring.ts';
import { roadsOf } from './roads.ts';
import { far, housesOf, outsideOf, rectOf, type Rect, type Site } from './site.ts';

/** A street fit for siting: the door chosen for a footprint and what the gap to its neighbour
 * costs, or undefined when no side of it opens on a road with a neighbour far enough off. */
export type Fit = (r: Rect, door: Spot) => { door: Spot; score: number } | undefined;

/** How the Town ways law shapes one household's home: `setting` the law's setting id when the
 * home follows it, else `refused` with the head who would not and the reason. */
export interface Ways {
  setting?: string;
  name?: string;
  /** The setting's words for what it asks ("along the lanes"). */
  days: string;
  fit?: Fit;
  refused?: { name: string; why: string; line: number };
  /** The household heads' answer lines and the line that set the law, cited by the home's line. */
  cites: number[];
  /** The line that set the law, cited by a lane planned under it. */
  law: number;
}

const person = (world: WorldState, id: number): EntityRow | undefined =>
  entityOf(world, 'person', id);

/** The town's stage now, as an index into town.json `stages` (0, the camp, before the first). */
export const stageNow = (world: WorldState): number => world.systems['town']?.['stage'] ?? 0;

/** Tiles between two footprints, the larger of the two axes (0 when they touch). */
export function gapOf(a: Rect, b: Rect): number {
  const gx = Math.max(0, b.x - (a.x + a.w), a.x - (b.x + b.w));
  const gy = Math.max(0, b.y - (a.y + a.h), a.y - (b.y + b.h));
  return Math.max(gx, gy);
}

/** Every surface tile within `by` tiles of a road or lane, laid or planned. */
function nearRoads(world: WorldState, by: number): Set<number> {
  const width = world.map.width;
  const out = new Set<number>();
  for (const r of roadsOf(world)) {
    if (r['state'] === 'next') continue;
    for (const i of r['tiles'] as number[])
      for (let dy = -by; dy <= by; dy += 1)
        for (let dx = -by; dx <= by; dx += 1) out.add(i + dy * width + dx);
  }
  return out;
}

/** The doors a footprint could have: the one facing the green first, then the middle of each side. */
const doorsOf = (r: Rect, first: Spot): Spot[] => [
  first,
  { x: r.x + (r.w >> 1), y: r.y, z: 0 },
  { x: r.x + (r.w >> 1), y: r.y + r.h - 1, z: 0 },
  { x: r.x, y: r.y + (r.h >> 1), z: 0 },
  { x: r.x + r.w - 1, y: r.y + (r.h >> 1), z: 0 },
];

/** The street fit: a door whose way in is within `door` tiles of a road (the tile outside it one
 * step nearer), and a neighbour `beside` tiles off or more, each tile more costing `weigh`; each
 * tile from the green costs `green`, so the free road-side plot nearest it goes first. Given
 * `near`, the way in must be on one of those tiles instead (the ground a lane can reach, lanes.ts). */
export function streetFit(
  world: WorldState,
  content: EngineContent,
  near?: ReadonlySet<number>,
): Fit {
  const dial = content.town.street;
  const open = near ?? nearRoads(world, dial.door - 1);
  const width = world.map.width;
  const others = housesOf(world)
    .filter((h) => h['state'] !== 'sent')
    .map(rectOf);
  const green = greenOf(world);
  return (r, first) => {
    const opens = doorsOf(r, first).find((d) => {
      const out = outsideOf(r, d);
      return open.has(out.y * width + out.x);
    });
    if (!opens) return undefined;
    const gap = Math.min(...others.map((o) => gapOf(r, o)), dial.beside + dial.most);
    if (gap < dial.beside) return undefined;
    const score = (gap - dial.beside) * dial.weigh + far(green, r) * dial.green;
    return { door: opens, score };
  };
}

/** The Town ways law's setting now and the line that set it, read from the law table. */
function lawNow(world: WorldState, content: EngineContent): EntityRow | undefined {
  const id = content.town.law.id;
  return (world.entities['law'] ?? []).find((l) => l['law'] === id);
}

/** How the Town ways law shapes the home of household `ids`, if the town is at the street stage
 * and the law asks anything; undefined otherwise (the home is sited as before). */
export function waysFor(
  world: WorldState,
  content: EngineContent,
  ids: readonly number[],
): Ways | undefined {
  const from = content.town.stages.findIndex((s) => s.id === content.town.law.from);
  const row = lawNow(world, content);
  const setting = row?.['setting'] as string | undefined;
  const law = content.laws.laws.find((l) => l.id === content.town.law.id);
  if (stageNow(world) < from || !setting || !law || setting === law.start) return undefined;
  const def = law.settings.find((s) => s.id === setting);
  const [name, days] = [def?.name ?? setting, def?.days ?? setting];
  // The heads of the household answer for it: its grown-ups, not the children in their care.
  const heads = ids.filter((id) => !person(world, id)?.['household']);
  const answers = (world.entities['answer'] ?? [])
    .filter((a) => a['law'] === law.id && heads.includes(a['person'] as number))
    .sort((a, b) => (a['will'] as number) - (b['will'] as number) || a.id - b.id);
  const set = (row?.['line'] as number | undefined) ?? 0;
  const cites = [...answers.map((a) => a['line'] as number), set].filter((l) => l > 0);
  const no = answers.find((a) => a['answer'] === 'refuses');
  if (no) {
    const why = ((no['con'] as string) || '').split('|')[0] || 'set against it';
    const who = person(world, no['person'] as number)?.['name'] as string;
    return { cites, law: set, days, refused: { name: who, why, line: no['line'] as number } };
  }
  return { setting, name, days, fit: streetFit(world, content), cites, law: set };
}

/** The road or lane a door opens on, in words: "the lane toward ...", "the High Street". */
export function roadWords(world: WorldState, site: Site): string {
  const width = world.map.width;
  const out = outsideOf(site, site.door);
  const near = (i: number) =>
    Math.max(Math.abs((i % width) - out.x), Math.abs(Math.floor(i / width) - out.y)) <= 1;
  const r = roadsOf(world).find(
    (row) => row['state'] !== 'next' && (row['tiles'] as number[]).some(near),
  );
  return r ? wordsFor(r) : 'the road';
}

/** A road row in words: "the High Street", "the lane toward ...", "the road from ... to ...". */
export function wordsFor(r: EntityRow): string {
  if (r['kind'] === 'high') return 'the High Street';
  if (r['kind'] === 'lane') return `the lane toward ${r['to'] as string}`;
  return `the road from ${r['from'] as string} to ${r['to'] as string}`;
}

/** The nearest neighbour's gap to a sited footprint, in tiles. */
export const gapTo = (world: WorldState, site: Rect): number =>
  Math.min(
    ...housesOf(world)
      .filter((h) => h['state'] !== 'sent')
      .map((h) => gapOf(site, rectOf(h))),
  );
