// Raids' tables and their reads (P8 Slice 5, V-381). A raid is one neighbour's party, from the
// storyteller's threat (`threat` row) to their going home; each raider is a row the map, the bell
// and the fight read (herding `foesIn`).
import {
  itemName,
  list,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { tableOf, type Schemas } from '../entity/index.ts';

export const RAID_TABLES: Schemas = {
  /** A raid: the neighbour, `hungry` (by night) or `warlike` (camp and ask), the record's reason
   * kind and line, the threat row taken and its cause line, the raid's first line, how many, the
   * way home (`dir`), the camp (cx, cy, its words), the tile they come in to (x, y), `state`
   * (`coming` by night, `camp`, `in`, `paid`, `gone`), what they
   * ask (`ask`, JSON `[kind, n]` pairs; `beasts`), the deadline tick, the tick taken, the elder's
   * answer and the Tribute law's setting then, the lines it was asked, answered, paid and fought with, whether they are the lord's
   * own (`own`), the plea's line, how it `ended` (`paid`, `broke`, `took`, `unseen`, `nothing`); the
   * ticks they came in and reached the store. */
  raid: {
    ...{ neighbour: 'text', temper: 'text', reason: 'text', record: 'text', threat: 'entity' },
    ...{ cause: 'event', line: 'event', count: 'count', x: 'int', y: 'int', where: 'text' },
    ...{ dir: 'text', cx: 'int', cy: 'int', setting: 'text' },
    ...{ state: 'text', ask: 'text', beasts: 'count', due: 'int', at: 'int', answer: 'text' },
    ...{ asked: 'event', answered: 'event', paid: 'event', fought: 'event', own: 'count' },
    ...{ plea: 'event', ended: 'text', came: 'int', there: 'int' },
  },
  /** A raider: their raid, name, where and their way (band `WALK_FIELDS`), `state` (`camp`, `in`,
   * `off` on the road home, `gone`, `down`, `dead`, `buried`, `home`),
   * the worst wound they took and the tick a raider left down walks home. */
  raider: {
    ...{ raid: 'entity', name: 'text', home: 'text', x: 'int', y: 'int', z: 'int', state: 'text' },
    ...{ hurt: 'text', until: 'int', path: 'ints', stride: 'int' },
  },
  /** A neighbour that raids no more until `until` (broken, or forbidden by the lord), and why. */
  raidBar: { neighbour: 'text', until: 'int', why: 'text', line: 'event' },
};

export const raidsOf = (world: WorldState): EntityRow[] => tableOf(world, 'raid');

/** The raids under way now (not gone). */
export const raidsNow = (world: WorldState): EntityRow[] =>
  raidsOf(world).filter((r) => r['state'] !== 'gone');

/** The raiders of `raid`. */
export const raidersOf = (world: WorldState, raid: EntityRow): EntityRow[] =>
  tableOf(world, 'raider').filter((r) => r['raid'] === raid.id);

/** Whether `neighbour` is barred from raiding now. */
export const barred = (world: WorldState, neighbour: string): boolean =>
  tableOf(world, 'raidBar').some(
    (b) => b['neighbour'] === neighbour && (b['until'] as number) > world.tick,
  );

/** What a raid asks, as `[kind, n]` pairs. */
export const raidAsk = (raid: EntityRow): [string, number][] =>
  raid['ask'] ? (JSON.parse(raid['ask'] as string) as [string, number][]) : [];

/** "120 cabbages, 4 iron axes and 2 beasts", or the words for nothing. */
export function goodsWords(content: EngineContent, goods: [string, number][], beasts = 0): string {
  const w = content.raids.words;
  const parts = goods
    .filter(([, n]) => n > 0)
    .map(([k, n]) => {
      // An artifact's name is one of it; every other good's is many.
      const one = content.items.find((i) => i.id === k)?.kind === 'artifact';
      return `${n} ${itemName(content, k).toLowerCase()}${one && n > 1 ? 's' : ''}`;
    });
  if (beasts > 0) parts.push(`${beasts} ${w[beasts === 1 ? 'beastOne' : 'beast']!}`);
  if (!parts.length) return w['nothing']!;
  return list(parts);
}

/** Fills `{slot}`s from `w`. */
export const fill = (t: string, w: Readonly<Record<string, string>>): string =>
  t.replace(/\{(\w+)\}/g, (_, k: string) => w[k] ?? '');
