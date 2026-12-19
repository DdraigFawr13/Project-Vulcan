// The dark paths' marks on the map, for the player alone (6E Slice 5 part 2, V-263 q5 A): camp
// smoke over the outlaws' camp, night lights at a cult's stone while its prophet walks on, and a
// sack where taken food is hidden or a miser's hoard is put by. Each is secret (a dashed ring)
// until the valley knows: the camp once found, the stone and a stash once the path behind it is
// known. Words from callings.json `dark.marks`; a pure read; nothing here is a lever (V-041).
import { content } from '../content/index.ts';
import {
  creedsOf,
  itemName,
  itemsOf,
  openPaths,
  pathsOf,
  personName,
  recordOf,
  stoneKey,
  tableOf,
  type EntityRow,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import { magicMarks } from './magicmarks.ts';
import type { DarkMark } from './protocol-build.ts';
import type { LedgerLine, TileView } from './protocol.ts';

const fill = (text: string, vars: Record<string, string>): string =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '');

/** The mark's words with its secret or known tail. */
const words = (text: string, known: boolean): string =>
  `${text} ${known ? content.callings.dark.marks.known : content.callings.dark.marks.secret}`;

function campMark(world: WorldState): DarkMark[] {
  const c = tableOf(world, 'camp').find((x) => !x['ended']);
  if (!c) return [];
  const known = !!c['known'];
  const text = fill(content.callings.dark.marks.camp, { where: c['where'] as string });
  const why = (known ? c['known'] : c['line']) as number;
  return [{ kind: 'camp', x: c['x'] as number, y: c['y'] as number, known, text, why }];
}

/** A cult's stone, while the path that founded it is walked. */
function lightMarks(world: WorldState): DarkMark[] {
  const open = new Map(openPaths(world).map((r) => [r.id, r]));
  const at = world.systems['dark'] ?? {};
  return creedsOf(world).flatMap((c) => {
    const row = open.get(c['cult'] as number);
    const tile = (at[stoneKey(c.id)] ?? 0) - 1;
    if (!row || tile < 0) return [];
    const known = !!row['known'];
    const text = fill(content.callings.dark.marks.lights, { name: c['name'] as string });
    const [x, y] = [tile % world.map.width, Math.floor(tile / world.map.width)];
    return [{ kind: 'lights', x, y, known, text, why: c['line'] as number }];
  });
}

/** Taken food hidden, or a hoard, one mark a tile; known once its keeper's path is known. */
function stashMarks(world: WorldState): DarkMark[] {
  const known = new Set(
    pathsOf(world)
      .filter((r) => r['known'])
      .map((r) => r['person']),
  );
  const tiles = new Map<number, EntityRow[]>();
  for (const i of itemsOf(world)) {
    if ((i['state'] !== 'hid' && i['state'] !== 'hoard') || i['z'] !== 0) continue;
    const k = (i['y'] as number) * world.map.width + (i['x'] as number);
    tiles.set(k, [...(tiles.get(k) ?? []), i]);
  }
  return [...tiles.values()].map((items) => {
    const first = items[0]!;
    const what = items
      .map((i) => `${i['count'] as number} ${itemName(content, i['kind'] as string).toLowerCase()}`)
      .join(', ');
    const name = personName(world, first['owner'] as number, 'someone');
    const kind = first['state'] === 'hoard' ? 'hoard' : 'stash';
    const text = fill(content.callings.dark.marks[kind], { what, name });
    const why = Math.max(...items.map((i) => i['made'] as number));
    const seen = known.has(first['owner']);
    return {
      kind: 'stash',
      x: first['x'] as number,
      y: first['y'] as number,
      known: seen,
      text,
      why,
    };
  });
}

/** Every dark mark on the surface, for the map. */
export const darkMarks = (world: WorldState): DarkMark[] => [
  ...campMark(world),
  ...lightMarks(world),
  ...stashMarks(world),
  ...magicMarks(world),
];

/** The dark mark on surface tile (x, y), for its page: its words and the line behind it. */
export function tileDark(
  world: WorldState,
  x: number,
  y: number,
  lineOf: (e: SimEvent | Stub) => LedgerLine,
): Pick<TileView, 'dark'> {
  const m = darkMarks(world).find((d) => d.x === x && d.y === y);
  if (!m) return {};
  const e = recordOf(world, m.why);
  return { dark: { text: words(m.text, m.known), known: m.known, ...(e && { line: lineOf(e) }) } };
}
