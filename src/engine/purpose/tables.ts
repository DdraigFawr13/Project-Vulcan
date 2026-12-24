// The purpose tables and their reads (Phase 8P Slice 5, V-418): the founding promise and the aims
// taken. Both are written only when the player makes the choice, so a valley with no choice made
// keeps the ids, and the history, it always had.
import type {
  AimKindDef,
  EngineContent,
  EntityRow,
  PromiseKindDef,
  WorldState,
} from '../core/index.ts';
import type { Schemas } from '../entity/index.ts';
import { tableOf } from '../entity/index.ts';

export const PURPOSE_TABLES: Schemas = {
  /** The promise (one row): its kind (purpose.json), the founder who asked, the line that made it
   * and when; who holds the valley to it now (the asker, then their closest kin or friend, 0 for
   * the chronicle alone); `waits` 1 while its law waits for a lord; the lines of its last breach
   * and of the standing that cost, when, its words, and whether a kept year has healed it; the
   * lines counted this year for its judgement (`n`, the last of them) and the last judgement. */
  promise: {
    ...{ kind: 'text', by: 'entity', line: 'event', at: 'int', holder: 'entity', waits: 'int' },
    ...{ broken: 'event', cost: 'event', brokeAt: 'int', how: 'text', healed: 'int' },
    ...{ n: 'count', last: 'event', judged: 'event', kept: 'count' },
  },
  /** An aim taken: its kind, line, when and its last tick; the count it began at (`from`) and the
   * one it is for (`of`), the ask it is for; its state (`taken`, `met`, `missed`, `dropped`); the
   * levers to put back (`back`, JSON) and when; the line it ended with. */
  aim: {
    ...{ kind: 'text', line: 'event', at: 'int', until: 'int', from: 'int', of: 'int' },
    ...{ ask: 'entity', state: 'text', back: 'text', returns: 'int', ended: 'event' },
  },
};

export const promiseRow = (world: WorldState): EntityRow | undefined =>
  tableOf(world, 'promise')[0];

export const promiseDef = (content: EngineContent, row: EntityRow): PromiseKindDef =>
  content.purpose.promise.kinds.find((k) => k.id === row['kind'])!;

/** The aim the valley is working for now, if any. */
export const aimRow = (world: WorldState): EntityRow | undefined =>
  tableOf(world, 'aim').find((a) => a['state'] === 'taken');

export const aimDef = (content: EngineContent, id: unknown): AimKindDef =>
  content.purpose.aim.kinds.find((k) => k.id === id)!;

/** `template` with its `{words}` filled; `{Word}` starts with a capital. */
export const fill = (template: string, words: Readonly<Record<string, string | number>>): string =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => {
    if (words[key] !== undefined) return String(words[key]);
    const low = words[key.charAt(0).toLowerCase() + key.slice(1)];
    if (low === undefined) return whole;
    const text = String(low);
    return text.charAt(0).toUpperCase() + text.slice(1);
  });
