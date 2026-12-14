// The colony tables and their reads (P6.6, V-158, V-159): the colony's standing and its causes,
// the elder, and the factions with their petitions.
import { today, type EngineContent, type EntityRow, type WorldState } from '../core/index.ts';
import type { Schemas } from '../entity/index.ts';

export const COLONY_TABLES: Schemas = {
  /** One row (kind `standing`; region owns `colony`): the colony's standing (0 to 100), the elder (0 for none), the line that named them
   * and their friends when last worked out. */
  standing: {
    ...{ standing: 'int', elder: 'entity', line: 'event', friends: 'ints' },
    ...{ took: 'int', why: 'text' },
  },
  /** A cause of standing: its kind (colony.json `standing`), points, words, the line it came
   * with, and the tick it stops counting. */
  cause: { cause: 'text', by: 'int', text: 'text', line: 'event', until: 'int' },
  /** A faction against a law's setting: its name, members, the line it formed with and when;
   * its petition: the setting it asks for, its line, the tick it is due and its state (`open`,
   * `stood`, `ignored`); a trouble's faction (6U Slice 6) its trouble id and the tick it holds
   * together to (0: `hold` days); its stock name (1-based in the setting's or trouble's names, 0
   * none), the `named` pattern and the member it is named after (V-318). */
  faction: {
    law: 'text',
    setting: 'text',
    name: 'text',
    members: 'ints',
    line: 'event',
    since: 'int',
    asks: 'text',
    petition: 'event',
    due: 'int',
    state: 'text',
    spoken: 'count',
    trouble: 'text',
    holds: 'int',
    stock: 'int',
    how: 'int',
    lead: 'int',
  },
  /** A moot or the elder's chair (6D Slice 3, V-248): `kind` (`moot`, `chair`), the day, its
   * state (`called`, `held`), who was called, who came into the hall (`there`) and who stood
   * outside the door, who held a grudge (home, unless a `protest`: the law refused, else empty),
   * the hall's room (tiles inside, 0 at the fire), the line; for a changed law talked over its
   * `talk` line and `lean` on those who came; at the chair, whose grudges were `heard`; the lines
   * it rose from (`said`: those who stayed home, or the protest's grudges) and the tick it was held. */
  moot: {
    ...{ kind: 'text', day: 'int', state: 'text', called: 'ints', there: 'ints' },
    ...{ outside: 'ints', grudged: 'ints', protest: 'text', room: 'count', line: 'event' },
    ...{ law: 'text', talk: 'event', lean: 'int', heard: 'ints', said: 'events', at: 'int' },
  },
};

export const colonyRow = (world: WorldState): EntityRow | undefined =>
  world.entities['standing']?.[0];

/** The colony's standing, 0 to 100. */
export const standingOf = (world: WorldState, content: EngineContent): number =>
  (colonyRow(world)?.['standing'] as number | undefined) ?? content.colony.standing.start;

/** Standing in a word ("Steady"). */
export function standingWord(content: EngineContent, standing: number): string {
  const words = content.colony.standing.words;
  return (words.find((w) => standing >= w.at) ?? words[words.length - 1]!).word;
}

/** The causes still counting, biggest first. */
export const causesOf = (world: WorldState): EntityRow[] =>
  [...(world.entities['cause'] ?? [])].sort(
    (a, b) => Math.abs(b['by'] as number) - Math.abs(a['by'] as number) || b.id - a.id,
  );

/** The elder's id, 0 for none. */
export const elderOf = (world: WorldState): number =>
  (colonyRow(world)?.['elder'] as number | undefined) ?? 0;

export const factionsOf = (world: WorldState): EntityRow[] => world.entities['faction'] ?? [];

/** The faction `person` stands with against `law`, if any. */
export const factionOf = (world: WorldState, person: number, law: string): EntityRow | undefined =>
  factionsOf(world).find(
    (f) => f['law'] === law && (f['members'] as readonly number[]).includes(person),
  );

export const mootsOf = (world: WorldState): EntityRow[] => world.entities['moot'] ?? [];

/** The latest moot or chair of `kind` (6D Slice 3), held or not. */
export const lastOf = (world: WorldState, kind: string): EntityRow | undefined =>
  mootsOf(world)
    .filter((m) => m['kind'] === kind)
    .at(-1);

/** Everyone at a moot: in the hall and outside its door. */
export const cameTo = (m: EntityRow): number[] => [
  ...(m['there'] as number[]),
  ...(m['outside'] as number[]),
];

/** The moot or chair called today and not yet held, if any (people walk to it). */
export const mootTonight = (world: WorldState): EntityRow | undefined =>
  mootsOf(world).find((m) => m['state'] === 'called' && m['day'] === today(world));
