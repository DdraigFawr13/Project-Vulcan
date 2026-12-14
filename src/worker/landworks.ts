// What colonists made of the land and water, for the map and the tile page (6F Slice 8 part 2,
// V-306): ditches by state (dug, silted, choked) joined to each other and to water, broken flood
// banks, adit mouths opening to the low side; and a work's rows on its tile's page: what it is and
// its state, who made it and when, and the line that wanted it. Pure reads of the world, in words
// from the engine's answers (GAME-02); nothing here picks a tile or a person (V-041).
import { content } from '../content/index.ts';
import {
  banksOf,
  ditchesOf,
  entityOf,
  isAdit,
  planAt,
  recordOf,
  shaftsOf,
  type EntityRow,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import type { LedgerLine } from './protocol.ts';
import type { GoodsView } from './protocol-goods.ts';
import { dayOf } from './when.ts';

type Rows = [key: string, value: string][];
type LineOf = (e: SimEvent | Stub) => LedgerLine;

/** The built parts that are works on the land and water, and the word for each on its page. */
const WORKS: Readonly<Record<string, string>> = {
  'bank-earth': 'flood bank',
  'terrace-drystone': 'drystone terrace',
  'level-ground': 'levelling',
  'bridge-stone': 'stone bridge',
  'river-bed': 'new river bed',
  'river-dam': 'river dam',
  'river-sluice': 'sluice',
};
const DITCH_WORDS: Readonly<Record<string, string>> = {
  dug: 'running',
  silted: 'silted: it wants clearing before the next silt, or it chokes',
  choked: 'choked with reeds: no water runs until it is cleared',
};
const SIDES = [
  ['n', 0, -1, 1],
  ['e', 1, 0, 2],
  ['s', 0, 1, 4],
  ['w', -1, 0, 8],
] as const;
// A shaft whose mouth is open: being driven, or done.
const OPEN = new Set(['sinking', 'done', 'spent']);

/** Each tile of ditch `d` that has been dug, with its state: the silted run is its last `silt`
 * tiles, as they are cleared from the water's side on (ditch dig.ts `nextTile`). */
function ditchTiles(d: EntityRow): [tile: number, state: string][] {
  const tiles = d['tiles'] as number[];
  if (d['state'] === 'plan') return tiles.slice(0, d['dug'] as number).map((i) => [i, 'dug']);
  const silted = tiles.length - (d['silt'] as number);
  const bad = d['fed'] ? 'silted' : 'choked';
  return tiles.map((i, k) => [i, k >= silted ? bad : 'dug']);
}

/** Every dug ditch tile and its state; a tile two ditches share shows the worse. */
function ditchMap(world: WorldState): Map<number, string> {
  const out = new Map<number, string>();
  const rank = ['dug', 'silted', 'choked'];
  for (const d of ditchesOf(world))
    for (const [i, state] of ditchTiles(d))
      if (rank.indexOf(state) > rank.indexOf(out.get(i) ?? 'dug') || !out.has(i)) out.set(i, state);
  return out;
}

/** The side an adit at tile `i` opens to: its lowest neighbour, n, e, s, w first on a tie. */
function mouthSide(world: WorldState, i: number): string {
  const { width, height, elevation } = world.map;
  const [x, y] = [i % width, Math.floor(i / width)];
  let best: [string, number] = ['s', Infinity];
  for (const [side, dx, dy] of SIDES) {
    const [nx, ny] = [x + dx, y + dy];
    if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
    const e = elevation[ny * width + nx]!;
    if (e < best[1]) best = [side, e];
  }
  return best[0];
}

/** The works on the map: ditches, broken banks' fallen stretches and adit mouths, by frame. */
export function landWorks(world: WorldState): GoodsView['landworks'] {
  const map = world.map;
  const frames = new Map<string, number[]>();
  const add = (frame: string, i: number) => frames.set(frame, [...(frames.get(frame) ?? []), i]);
  const ditches = ditchMap(world);
  for (const [i, state] of ditches) {
    const [x, y] = [i % map.width, Math.floor(i / map.width)];
    let mask = 0;
    for (const [, dx, dy, bit] of SIDES) {
      const [nx, ny] = [x + dx, y + dy];
      if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) continue;
      const j = ny * map.width + nx;
      if (ditches.has(j) || map.water[j]) mask |= bit;
    }
    add(`ditch.${state}.${mask}`, i);
  }
  const bank = content.buildings.parts.findIndex((p) => p.id === 'bank-earth') + 1;
  for (const b of banksOf(world).filter((r) => r['state'] === 'broken'))
    for (const i of b['tiles'] as number[]) if (map.built[i] !== bank) add('bank.broken', i);
  for (const s of shaftsOf(world))
    if (OPEN.has(s['state'] as string) && isAdit(world, s.id)) {
      const i = (s['y'] as number) * map.width + (s['x'] as number);
      add(`adit.mouth.${mouthSide(world, i)}`, i);
    }
  return [...frames].map(([frame, tiles]) => ({ frame, tiles }));
}

/** "Day 3 of Thawmonth, Year 2, by Aldith and Bran", from line `id`; '' for none. */
function madeBy(world: WorldState, id: number): string {
  const e = id ? recordOf(world, id) : undefined;
  if (!e) return '';
  const names = (('actors' in e ? e.actors : []) as number[])
    .map((a) => entityOf(world, 'person', a)?.['name'] as string | undefined)
    .filter((n): n is string => !!n);
  return `${dayOf(e.tick)}${names.length ? `, by ${names.join(' and ')}` : ''}`;
}

/** The text of line `id` for a "wanted" row; undefined when the world no longer has it. */
function wanted(world: WorldState, id: number, lineOf: LineOf): string | undefined {
  const e = id ? recordOf(world, id) : undefined;
  return e && lineOf(e).text;
}

function ditchRows(world: WorldState, i: number, lineOf: LineOf): Rows {
  for (const d of ditchesOf(world)) {
    const at = ditchTiles(d).find(([t]) => t === i);
    if (!at) continue;
    const kind = d['kind'] as string;
    const rows: Rows = [[kind, `to ${d['what'] as string}, from the ${d['water'] as string}`]];
    if (d['state'] === 'plan')
      rows.push([
        'dug',
        `being dug: ${d['dug'] as number} of ${(d['tiles'] as number[]).length} tiles`,
      ]);
    else rows.push(['dug', madeBy(world, d['dugAt'] as number)]);
    rows.push(['state', DITCH_WORDS[at[1]]!]);
    const why = wanted(world, d['line'] as number, lineOf);
    if (why) rows.push(['wanted', why]);
    return rows;
  }
  return [];
}

function partRows(world: WorldState, i: number, lineOf: LineOf): Rows {
  const map = world.map;
  const plan = planAt(world, i % map.width, Math.floor(i / map.width));
  const word = plan && WORKS[plan['part'] as string];
  if (!plan || !word) return [];
  const broken =
    plan['part'] === 'bank-earth' &&
    banksOf(world).some((b) => b['state'] === 'broken' && (b['tiles'] as number[]).includes(i));
  // A plan's own page says it is planned (worksDoing); a work's rows begin once it stands or broke.
  if (plan['state'] !== 'built' && !broken) return [];
  const state =
    plan['state'] === 'built'
      ? 'standing'
      : 'broken by a flood that topped it; to be built again higher';
  const rows: Rows = [[word, state]];
  if (plan['state'] === 'built') rows.push(['built', madeBy(world, plan['done'] as number)]);
  const why = wanted(world, plan['line'] as number, lineOf);
  if (why) rows.push(['wanted', why]);
  return rows;
}

function aditRows(world: WorldState, i: number): Rows {
  const w = world.map.width;
  const s = shaftsOf(world).find(
    (r) => (r['y'] as number) * w + (r['x'] as number) === i && OPEN.has(r['state'] as string),
  );
  if (!s || !isAdit(world, s.id)) return [];
  const rows: Rows = [
    ['adit', `driven in at the face, down by stairs to level ${s['to'] as number}`],
  ];
  const why = s['why'] as string;
  if (why) rows.push(['wanted', why]);
  return rows;
}

/** The rows of the works on surface tile `i`, none where nobody worked the land. */
export function tileLandWorks(world: WorldState, i: number, lineOf: LineOf): { landwork?: Rows } {
  const rows = [
    ...ditchRows(world, i, lineOf),
    ...partRows(world, i, lineOf),
    ...aditRows(world, i),
  ];
  return rows.length ? { landwork: rows } : {};
}
