// The lean tables (6U Slice 3, V-276): each lean the valley's land opened, and its lakes' fish.
import type { EntityRow, LeanKindDef, EngineContent, WorldState } from '../core/index.ts';
import type { Schemas } from '../entity/index.ts';

export const LEAN_TABLES: Schemas = {
  /** A lean: its kind; state `open`, `known`, `failing` or `gone` (`was` the state before it
   * failed); the opening line and the land counted then (`at`); the tally at the year's start
   * (`base`) and last year's (`last`); the tick its bar was passed (`due`, 0 none); the known,
   * failing and gone lines; `since` the tick of its last change; `low` a flock's first day under
   * its line or a lake's fished-out springs; `piece` its work place (furniture id); `asked` the
   * year the lord last asked for it; `got` the tally when its bar was passed (`of` the living
   * then, for the spring's tale); `tried` 1 once its work place was first looked for. Part 2
   * (V-279): `what` the ore lean's metal; `seen` the tick someone last stood at the holy spring;
   * `once` the tick a known lean was lost ("once known for", q5); `cause` the way it is failing
   * (its kind's `fails`, or `under`); `quiet` the year it was forgotten (not known again that
   * year). */
  lean: {
    ...{ kind: 'text', state: 'text', was: 'text', line: 'event', at: 'int', base: 'int' },
    ...{ last: 'int', due: 'int', known: 'event', fail: 'event', gone: 'event', since: 'int' },
    ...{ low: 'int', piece: 'entity', asked: 'int', got: 'int', tried: 'count', of: 'int' },
    ...{ what: 'text', seen: 'int', once: 'int', cause: 'text', quiet: 'int' },
  },
  /** A lake (joined lake tiles): its tiles, the fish it holds full and now. */
  lake: { tiles: 'count', full: 'count', fish: 'count' },
};

export const leansOf = (world: WorldState): EntityRow[] => world.entities['lean'] ?? [];

export const leanRow = (world: WorldState, kind: string): EntityRow | undefined =>
  leansOf(world).find((r) => r['kind'] === kind);

export const lakesOf = (world: WorldState): EntityRow[] => world.entities['lake'] ?? [];

export const leanDef = (content: EngineContent, kind: string): LeanKindDef | undefined =>
  content.leans.kinds.find((k) => k.id === kind);

/** A lean's "known for" word: the ore lean's names its metal ("iron"). */
export const leanWord = (def: LeanKindDef, r: EntityRow): string =>
  def.word.replace('{what}', (r['what'] as string) || def.name);

/** The leans held now (open, known or failing), in the order they opened. */
export const heldLeans = (world: WorldState): EntityRow[] =>
  leansOf(world).filter((r) => r['state'] !== 'gone');

/** The leans the valley is known for. */
export const knownLeans = (world: WorldState): EntityRow[] =>
  leansOf(world).filter((r) => r['known'] && r['state'] !== 'gone' && r['state'] !== 'open');

/** A content sentence with its `{slot}`s filled from `data` (a missing slot is left empty). */
export const fill = (text: string, data: Readonly<Record<string, string | number>>): string =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => String(data[k] ?? ''));
