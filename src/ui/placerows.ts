// A grave's or the burial ground's tile page (P5.8): a line about who lies there, then the rows and the lines behind them (each with "why?"). Nothing on it is a lever (V-041); the one
// Send back is on the Build sheet. Every value is words from the worker (GAME-02).
import type { LedgerLine, TileView } from '../worker/index.ts';

/** The rows, key and value. */
export const placeFacts = ({ place }: TileView): [string, string][] => [
  ...(place?.about ? ([['who', place.about]] as [string, string][]) : []),
  ...(place?.rows ?? []),
];

/** The lines behind the page, with their labels. */
export const placeLines = (tile: TileView): [LedgerLine, string][] =>
  (tile.place?.lines ?? []).map((l) => [l.line, l.label]);
