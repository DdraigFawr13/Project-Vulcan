// The river on screen (6F Slice 8, V-306): the top bar's plate (Spate, Flood or Storm; none when
// the river is only high), the read-only River sheet, and the highest remembered flood's line for
// the map, sent only when it or the known land under it changes. A pure read of the weather's state and the engine's answers
// (GAME-02); nothing here is a lever (V-041).
import { content } from '../content/index.ts';
import {
  banksOf,
  bitsSet,
  ditchesOf,
  dryDaysToWade,
  floodEdge,
  floodWitnesses,
  fordsOf,
  fordWords,
  recordOf,
  riverDays,
  skyCallsOn,
  today,
  stormDue,
  warningToday,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import type { LedgerLine } from './protocol.ts';
import type { FloodLineView, RiverView } from './protocol-land.ts';
import { dayOf } from './when.ts';
import { plural } from './words.ts';

type Line = (e: SimEvent | Stub) => LedgerLine;
type Seen = ReturnType<typeof floodWitnesses>;

/** "1.6", metres with one decimal from cm. */
const m = (cm: number): string => `${Math.floor(cm / 100)}.${Math.floor((cm % 100) / 10)}`;

/** Built crossings by their words ("stepping stones" x 3), and whether any still cross in spate. */
function crossings(w: WorldState): { words: string[]; dry: boolean } {
  const by = new Map<string, number>();
  let dry = false;
  for (const f of fordsOf(w)) {
    if (f['state'] !== 'built') continue;
    const kind = f['kind'] as string;
    by.set(kind, (by.get(kind) ?? 0) + 1);
    if (content.seasons.river.crosses.includes(kind)) dry = true;
  }
  const words = [...by].map(([k, n]) => `${fordWords(content, k)} at ${plural(n, 'ford')}`);
  return { words, dry };
}

/** The crossing row: how the river can be crossed today. */
function crossingRow(w: WorldState, spate: boolean): string {
  const { words, dry } = crossings(w);
  if (!spate) return words.length ? `wading, or by the ${words.join(', ')}` : 'wading anywhere';
  if (dry) return 'only by a bridge';
  return words.length ? 'nowhere: the stepping stones are under water' : 'nowhere';
}

/** "in spate, 1.6 m up: too deep to wade", and the rows after it. */
function nowRows(w: WorldState, s: Record<string, number>): [string, string][] {
  const dials = content.seasons.river;
  const cm = s['river'] ?? 0;
  const spate = s['spate'] === 1;
  const now =
    (s['wetTiles'] ?? 0) > 0 && s['flooding']
      ? `over its banks, ${m(cm)} m up: ${plural(s['wetTiles']!, 'tile')} under water`
      : spate
        ? `in spate, ${m(cm)} m up: too deep to wade`
        : cm >= dials.spate / 2
          ? `high, ${m(cm)} m up: still wadeable`
          : `at its usual height${cm ? `, ${m(cm)} m up` : ''}`;
  const rain = bitsSet(s['rainDays'] ?? 0, dials.days);
  const thaw = bitsSet(s['meltDays'] ?? 0, dials.days) ? ', and the thaw' : '';
  const rows: [string, string][] = [
    ['now', now],
    ['crossing', crossingRow(w, spate)],
    ['rain', `${plural(rain, 'wet day')} in the last ${dials.days}${thaw}`],
  ];
  if (spate) {
    const days = dryDaysToWade(content, cm, true);
    rows.push([
      'falls',
      `wadeable again in about ${plural(days, 'day')} if it stays dry (under ${m(dials.spate - dials.ease)} m)`,
    ]);
  }
  return rows;
}

/** The highest flood, its line on the map, the works on the river. */
function afterRows(w: WorldState, s: Record<string, number>, seen: Seen): [string, string][] {
  const rows: [string, string][] = [];
  const top = s['lineAt'] ? recordOf(w, s['lineAt']) : undefined;
  if (top) {
    const tiles = 'data' in top ? Number((top as SimEvent).data['tiles'] ?? 0) : 0;
    const under = tiles ? `: ${plural(tiles, 'tile')} under water` : '';
    rows.push(['highest flood', `${m(s['line'] ?? 0)} m up, ${dayOf(top.tick)}${under}`]);
  } else rows.push(['highest flood', 'none yet in this valley']);
  if (seen)
    rows.push([
      'its line',
      `marked on the map while anyone who saw the flood of Year ${seen.note.year} lives here (${seen.count} ${seen.count === 1 ? 'does' : 'do'})`,
    ]);
  else if (top)
    rows.push(['its line', 'nobody who saw a flood lives here now, so no line is kept']);
  rows.push(['on the river', worksWords(w)]);
  return rows;
}

/** "stepping stones at 3 fords, 4 flood banks, 2 ditches", or "nothing built yet". */
function worksWords(w: WorldState): string {
  const { words } = crossings(w);
  const banks = banksOf(w).filter((b) => b['state'] === 'built').length;
  const ditches = ditchesOf(w).filter((d) => d['state'] === 'dug').length;
  const all = [
    ...words,
    ...(banks ? [plural(banks, 'flood bank')] : []),
    ...(ditches ? [plural(ditches, 'ditch', 'ditches')] : []),
  ];
  return all.length ? all.join(', ') : 'nothing built yet';
}

/** The plate: a flood first, then a spate, then the sky's warning. */
function plateOf(w: WorldState, s: Record<string, number>): RiverView['plate'] {
  if (s['flooding'] && (s['wetTiles'] ?? 0) > 0)
    return { word: 'Flood', label: 'The river: over its banks' };
  if (s['spate'] === 1) return { word: 'Spate', label: 'The river: in spate' };
  if (warningToday(w) && stormDue(w)) return { word: 'Storm', label: 'A storm is warned of today' };
  return undefined;
}

/** The newest of the river's lines the weather keeps. */
function newestLine(w: WorldState, s: Record<string, number>, line: Line): LedgerLine | undefined {
  const id = Math.max(s['spateLine'] ?? 0, s['floodLine'] ?? 0, s['top'] ?? 0);
  const e = id ? recordOf(w, id) : undefined;
  return e ? line(e) : undefined;
}

/** The line of a weather-caller's call the sky answers today (P7 S9, V-364), if any. */
export function calledToday(w: WorldState): SimEvent | Stub | undefined {
  const c = skyCallsOn(w, today(w)).at(-1);
  return c ? recordOf(w, c['line'] as number) : undefined;
}

export function riverView(w: WorldState, line: Line): RiverView {
  const s = w.systems['weather'] ?? {};
  const dials = content.seasons.river;
  const plate = plateOf(w, s);
  const warn = warningToday(w);
  const sky = warn ? recordOf(w, warn) : undefined;
  const newest = newestLine(w, s, line);
  const call = calledToday(w);
  const seen = floodWitnesses(w, content);
  return {
    ...(plate && { plate }),
    rows: nowRows(w, s),
    // Midnights, the last (today's) as the level stands now.
    days: [...riverDays(content, s).slice(0, -1), s['river'] ?? 0].map((cm) => ({
      cm,
      deep: cm >= dials.spate,
    })),
    spate: dials.spate,
    bank: dials.bank,
    after: afterRows(w, s, seen),
    ...(sky && { sky: line(sky) }),
    ...(call && { called: line(call) }),
    ...(newest && { newest }),
    ...floodLineOf(w, seen),
  };
}

/** The flood line for the map, only when it changed since the last snapshot of this world (a
 * world adopted afresh sends it again), or when more of its tiles become known (V-318). The whole
 * edge is worked out once a line; each snapshot counts its known tiles. */
const sent: { world?: WorldState; key: string; edge: ReturnType<typeof floodEdge>; known: number } =
  { key: '', edge: [], known: -1 };

function floodLineOf(w: WorldState, seen: Seen): { floodLine?: FloodLineView } {
  const key = seen ? `${seen.note.line}:${seen.note.over}` : 'none';
  if (sent.world !== w || key !== sent.key)
    Object.assign(sent, {
      world: w,
      key,
      known: -1,
      edge: seen ? floodEdge(w, content, seen.note.over) : [],
    });
  // Unseen ground shows no line (V-213).
  const edge = sent.edge.filter((e) => w.map.known[e.i]);
  if (edge.length === sent.known) return {};
  sent.known = edge.length;
  return { floodLine: { tiles: edge.map((e) => e.i), sides: edge.map((e) => e.sides) } };
}
