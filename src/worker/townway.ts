// The town's way on screen (6E Slice 8, V-329): while a town path holds, its two words take the
// stage word's place under the clock (q1); the town page opens with it (since when, why with its
// line, what it leans, what would end it, the ways walked before), and each season and year recap
// written while it held carries its epithet in the heading. A pure read of the world: the words
// are townpaths.json and the path's own row (engine townpath, `why` and `share` kept for this).
import { content } from '../content/index.ts';
import {
  heldTownPath,
  recordOf,
  tableOf,
  townName,
  type EntityRow,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import type { LedgerLine } from './protocol.ts';
import type { TownWayView } from './protocol-town.ts';
import { dayOf, fillWords, tickOf } from './when.ts';

type Line = (e: SimEvent | Stub) => LedgerLine;

const { townpaths } = content;
const cap = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const defOf = (row: EntityRow) => townpaths.paths.find((d) => d.id === row['path']);

/** The two words under the clock while a town path holds ("Hard town"). */
export const wayWord = (world: WorldState): string | undefined =>
  heldTownPath(world, content)?.def.word;

/** The epithet of the town path that held at `tick` ("the hard town"), if one did. */
export function wayAt(world: WorldState, tick: number): string | undefined {
  const row = tableOf(world, 'townPath').find((r) => {
    if ((r['at'] as number) > tick) return false;
    const ended = r['ended'] as number;
    return !ended || (tickOf(world, ended) ?? Infinity) > tick;
  });
  return row && defOf(row)?.epithet;
}

/** "Hard town, from Day 1 of Mistmonth, Year 2 to Day 1 of Frostmonth, Year 3." */
function walked(world: WorldState, row: EntityRow): string {
  const d = defOf(row);
  const to = tickOf(world, row['ended'] as number);
  return fillWords(townpaths.page.was, {
    Epithet: cap(d?.epithet ?? String(row['path'])),
    from: dayOf(row['at'] as number),
    to: to === undefined ? 'an older day' : dayOf(to),
  });
}

/** The town page's first block: the way that holds and the ways walked before; none when the
 * town has walked no way. */
export function townWayView(world: WorldState, line: Line): TownWayView | undefined {
  const rows = tableOf(world, 'townPath');
  if (!rows.length) return undefined;
  const held = heldTownPath(world, content);
  const row = held && rows.find((r) => r['line'] === held.line);
  const before = rows.filter((r) => r !== row && r['ended']).map((r) => walked(world, r));
  const page = townpaths.page;
  const base = {
    head: page.head,
    beforeHead: page.before,
    before,
    ...(!before.length && { none: page.none }),
  };
  if (!held || !row) return { ...base, now: page.now };
  const begun = recordOf(world, held.line);
  const why = row['why'] ? `${row['why'] as string} (${row['share'] as string})` : '';
  return {
    ...base,
    word: held.def.word,
    title: `${cap(townName(world, content))}, ${held.def.epithet}`,
    epithet: cap(held.def.epithet),
    since: fillWords(page.since, { date: dayOf(row['at'] as number) }),
    why,
    ...(begun && { line: line(begun) }),
    lean: `${held.def.lean}. ${page.child}`,
    ends: fillWords(page.endsIf, { ends: held.def.endsIf }),
  };
}
