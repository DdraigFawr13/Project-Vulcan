// What each law caused this year (Phase 8P Slice 3, V-395 q4): for the Laws sheet, inside the
// opened law under who set it and when, the count and up to `came.shown` results, each a ledger
// line with its "why?". Laws at their custom or set by the lord count too. A pure read.
import { content } from '../content/index.ts';
import {
  lawResults,
  recordOf,
  tableOf,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import type { CameView } from './protocol-law.ts';
import type { LedgerLine } from './protocol.ts';

type Line = (e: SimEvent | Stub) => LedgerLine;

/** Each law with a setting line, by id. */
export function cameView(world: WorldState, line?: Line): Record<string, CameView> {
  const { came } = content.cards;
  const out: Record<string, CameView> = {};
  for (const row of tableOf(world, 'law')) {
    const id = row['law'] as string;
    const { count, lines } = lawResults(world, content, id);
    const tally = count ? came.caused.replace('{count}', String(count)) : came.nothing;
    const records = lines.flatMap((l) => recordOf(world, l) ?? []);
    out[id] = { tally, lines: line ? records.map(line) : [] };
  }
  return out;
}
