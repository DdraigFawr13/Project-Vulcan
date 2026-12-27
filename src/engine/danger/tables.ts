// Dangers as a history (P8 Slice 10, V-440, docs/THREATS_ON_SCREEN.md): one row for each danger the
// valley knew of, from its beginning to its end, with the ledger's words about it, so its page can
// still tell what came of it once those days are sealed.
import type { EntityRow, WorldState } from '../core/index.ts';
import { tableOf, type Schemas } from '../entity/index.ts';

export const DANGER_TABLES: Schemas = {
  /** One danger: its `kind` (kinds.ts), the row it follows (`of`), its name in a sentence ("the
   * cottage", "Azgahold"), the tick and line it began; `hot` while its foes are among us (raiders
   * in, beasts out, the dead walking); where it is (-1, -1: nowhere on the map); the tick it was
   * over and the line that ended it (0 while it lasts); how the valley stood that day (`stood`,
   * JSON of `Stand`), and the line that rang the bell for it (0: never). */
  danger: {
    ...{ kind: 'text', of: 'entity', name: 'text', at: 'int', line: 'event', hot: 'count' },
    ...{ x: 'int', y: 'int', over: 'int', end: 'event', stood: 'text', bell: 'event' },
  },
  /** A ledger line that tells of a danger: its text and the values that filled it (JSON), kept
   * whole after its day is sealed. */
  dangerTold: {
    ...{ danger: 'entity', line: 'event', tick: 'int', type: 'text', text: 'text', data: 'text' },
  },
};

/** How the valley stood the day a danger struck: each law's setting, the Caves order, how many
 * grown-ups were on their feet and how many of them kept arms, and what defences stood. */
export interface Stand {
  laws: Record<string, string>;
  caves: 'open' | 'wall';
  able: number;
  arms: number;
  posts: number;
  fence: number;
  price: boolean;
}

export const dangersOf = (world: WorldState): EntityRow[] => tableOf(world, 'danger');

/** The dangers that last now. */
export const dangersNow = (world: WorldState): EntityRow[] =>
  dangersOf(world).filter((d) => !d['over']);

/** The lines that told of `d`, oldest first. */
export const toldOf = (world: WorldState, d: EntityRow): EntityRow[] =>
  tableOf(world, 'dangerTold').filter((t) => t['danger'] === d.id);

export const standOf = (d: EntityRow): Stand => JSON.parse(d['stood'] as string) as Stand;
