// The restless dead (P8 Slice 7 part 2, V-434 q5): their tables and plain reads.
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { personOf, tableOf, type Schemas } from '../entity/index.ts';

export const HOST_TABLES: Schemas = {
  /** The dead risen, or about to: the line that woke them, `why` in words, `state` (`due` till
   * dusk, `walk` by night, `day` between, `over`), the nights done, the first rising's line and
   * the last night's (0 before), the order to raise cairns over them (its line, else 0), who has
   * seen them (each dreads them once), and whether it was said that nobody would stand (`ran`) and
   * that the store is short for their graves (`short`), each once. */
  host: {
    ...{ woke: 'event', why: 'text', state: 'text', nights: 'count', rose: 'event' },
    ...{ night: 'event', cairn: 'event', seen: 'ints' },
    ...{ ran: 'count', short: 'count' },
  },
  /** One of them: whose grave they rose from, where they are and their way (band `WALK_FIELDS`),
   * `state` (`in` walking, `off` going back, `rest` in the grave by day, `laid` for good), the
   * worst wound taken, what they make for (`goal`: robber, killer, kin or green) and whom (`to`),
   * the tile (gx, gy), whether it was said they stood there tonight or on a night before, and whether someone met them tonight. */
  walker: {
    ...{ host: 'entity', grave: 'entity', person: 'entity', name: 'text' },
    ...{ x: 'int', y: 'int', z: 'int', state: 'text', hurt: 'text', path: 'ints', stride: 'int' },
    ...{ goal: 'text', to: 'entity', gx: 'int', gy: 'int', stood: 'count', met: 'count' },
  },
};

/** The host up now or due, if any: one at a time. */
export const hostNow = (world: WorldState): EntityRow | undefined =>
  tableOf(world, 'host').find((h) => h['state'] !== 'over');

export const walkersOfHost = (world: WorldState, host: EntityRow): EntityRow[] =>
  tableOf(world, 'walker').filter((w) => w['host'] === host.id);

/** Those of them not laid for good. */
export const restless = (world: WorldState, host: EntityRow): EntityRow[] =>
  walkersOfHost(world, host).filter((w) => w['state'] !== 'laid');

export const fillWords = (t: string, w: Readonly<Record<string, string>>): string =>
  t.replace(/\{(\w+)\}/g, (s, k: string) => w[k] ?? s);

/** Whether `w` has come to where it was going. */
export const arrived = (w: EntityRow): boolean => w['x'] === w['gx'] && w['y'] === w['gy'];

/** "1 of our dead walks", "3 of our dead walk". */
export const countWords = (content: EngineContent, n: number): string =>
  fillWords(content.host.words[n === 1 ? 'one' : 'many']!, { n: String(n) });

/** The name of the one `w` was in life. */
export const nameInLife = (world: WorldState, w: EntityRow): string =>
  (personOf(world, w['person'])?.['name'] as string | undefined) ?? 'someone';
