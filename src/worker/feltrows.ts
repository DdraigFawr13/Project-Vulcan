// The Build sheet's strains and the works they bring (6D Slice 8, V-260, mock-up q1, q2 and q7):
// a Felt note under the row that builds the answer once a strain is half way to its mark (the
// number, the mark and how far along, for a thin ink bar), each strain's work planned or built
// under the same row with its line, the moot's pick for the season, and the Market row once the
// lord grants a market. Pure reads: every word is content (town.json `strains`, `market`) or the
// engine's answer (GAME-02). Nothing is a button that builds: a strain is answered with a row's
// 1 to 4 (V-041).
import { content } from '../content/index.ts';
import {
  buildWantOf,
  feltNow,
  fordsOf,
  furnitureOf,
  marketOf,
  plansOf,
  recordOf,
  roadsOf,
  sheetDef,
  type Felt,
  type WorldState,
} from '../engine/index.ts';
import { times } from './darkview.ts';
import type { FeltNote, MarketRow, SlackNote, WorkNote } from './protocol-build.ts';

/** The Build sheet rows a strain's `row` may name, as the sheet's kinds. */
const ROW: Readonly<Record<string, string>> = { roads: 'road' };

/** Fills "{n}"-style slots from `data`. */
const fill = (text: string, data: Readonly<Record<string, string | number>>): string =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => String(data[k] ?? ''));

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** The sheet row a strain or its work goes under; `shown` are the rows the sheet has now, and a
 * strain whose row is hidden (the Hall row before the village) goes under Houses. */
const rowOf = (row: string, shown: ReadonlySet<string>): string => {
  const kind = ROW[row] ?? row;
  return shown.has(kind) ? kind : 'house';
};

/** A Felt note, from half way to its mark (q2 A). */
function note(f: Felt, shown: ReadonlySet<string>): FeltNote | undefined {
  if (f.n <= 0 || f.n * 2 < f.line) return undefined;
  const def = content.town.strains.list.find((s) => s.id === f.id)!;
  return {
    row: rowOf(def.row, shown),
    what: fill(def.note, f.data),
    count: fill(def.count, { ...f.data, n: f.n, times: times(f.n) }),
    mark: fill(def.mark, { line: f.line }),
    // The bar runs to twice the mark, so the mark sits half way.
    fill: Math.min(100, Math.round((f.n * 50) / f.line)),
    cites: f.cites,
  };
}

/** The Felt notes now, in content order. */
export const feltNotes = (world: WorldState, shown: ReadonlySet<string>): FeltNote[] =>
  feltNow(world, content).flatMap((f) => note(f, shown) ?? []);

/** Each strain's work, and the market's pieces, by the sheet row its want names. */
const WORK_ROW: ReadonlyMap<string, string> = new Map([
  ...content.town.strains.list.map((s): [string, string] => [s.want, s.row]),
  ['stall', 'market'],
  ['market-cross', 'market'],
  // A lean's small work place (6U Slice 3) under the Houses row that ranks it.
  ...content.leans.kinds.map((k): [string, string] => [k.work.kind, 'house']),
]);

/** "planned, not begun", "being built", or built with what it does. */
function stateWords(kind: string, state: string, begun: boolean): string {
  if (state === 'built') {
    const done = content.town.strains.works.find((w) => w.id === kind)?.done;
    return done ? `built: ${done}` : 'built';
  }
  return begun ? 'being built' : 'planned, not begun';
}

/** The works the strains and market days brought, plans first, then the last two built of each
 * row. */
export function workNotes(world: WorldState, shown: ReadonlySet<string>): WorkNote[] {
  const out: (WorkNote & { built: boolean })[] = [];
  const kinds = content.buildings.furniture.kinds;
  for (const f of furnitureOf(world)) {
    const row = WORK_ROW.get(f['kind'] as string);
    const want = recordOf(world, f['line'] as number);
    if (!row || !want || !('data' in want) || want.type !== 'build.workWanted') continue;
    const name = kinds.find((k) => k.id === f['kind'])?.name ?? (f['kind'] as string);
    const where = String(want.data['where'] ?? '');
    const state = f['state'] as string;
    const words = `${where}: ${stateWords(f['kind'] as string, state, (f['have'] as number) > 0)}.`;
    out.push({
      row: rowOf(row, shown),
      name: cap(name),
      words,
      line: want.id,
      built: state === 'built',
    });
  }
  for (const f of fordsOf(world)) {
    const want = recordOf(world, f['line'] as number);
    if (!want || !('data' in want)) continue;
    const state = f['state'] as string;
    const tiles = (f['tiles'] as number[]).length;
    const parts = plansOf(world).filter((p) => p['line'] === f['line']);
    const begun = parts.length < tiles || parts.some((p) => (p['have'] as number) > 0);
    const words = `${String(want.data['where'] ?? '')}, ${tiles} tiles: ${stateWords(f['kind'] as string, state, begun)}.`;
    const name = cap(String(want.data['what'] ?? ''));
    out.push({ row: rowOf('roads', shown), name, words, line: want.id, built: state === 'built' });
  }
  const plans = out.filter((w) => !w.built);
  const built = [...new Set(out.map((w) => w.row))].flatMap((row) =>
    out.filter((w) => w.built && w.row === row).slice(-2),
  );
  return [...plans, ...built].map(({ built: _, ...w }) => w);
}

/** The moot's pick for the season (6D Slice 3), under its row while it holds. */
export function slackNotes(world: WorldState): SlackNote[] {
  return (world.entities['want'] ?? [])
    .filter((r) => r['slack'] && (r['until'] as number) > world.tick && r['line'])
    .map((r) => {
      const said = recordOf(world, r['line'] as number);
      const words =
        said && 'data' in said
          ? `The moot put this row first for the season: ${String(said.data['idle'])} of ${String(said.data['hours'])} working hours went idle that week.`
          : '';
      return { row: r['kind'] as string, words, line: r['line'] as number };
    })
    .filter((s) => s.words);
}

/** The Market row (6D Slice 6's lever): shown once the lord grants a market. */
export function marketRow(world: WorldState): MarketRow | undefined {
  if (!marketOf(world)) return undefined;
  const { level } = buildWantOf(world, content, 'market');
  const square = roadsOf(world).filter((r) => r['kind'] === 'square' || r['kind'] === 'yard');
  const paved = square.filter((r) => r['state'] === 'built').length;
  const need = square.length
    ? `the square and cart yard: ${paved} of ${square.length} paved`
    : 'the green is not paved yet; a market day with its carts in the mud asks for it';
  return {
    want: { level, word: content.work.priority.words[level - 1] ?? '' },
    name: sheetDef(content, 'market').name,
    need,
  };
}
