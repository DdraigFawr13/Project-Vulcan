// The rows of famine (P8 Slice 6, V-383). Whether one lasts is goods `famineNow`.
import type { Schemas } from '../entity/index.ts';

export const FAMINE_TABLES: Schemas = {
  /** One famine: its first line, when it began, who died of hunger and who left for kin, and its
   * last line (0 while it lasts). */
  famine: { line: 'event', at: 'int', dead: 'ints', left: 'ints', over: 'event' },
  /** A grown-up's days without food (`days`; health and band `scaled` read them), and hours of
   * today with an empty belly. Gone once eaten back. */
  hungry: { person: 'entity', days: 'count', hours: 'count' },
};
