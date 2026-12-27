// The dragon near the valley (P8 Slice 9, V-439): its tables and plain reads.
import type { DragonWayDef, EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { tableOf, type Schemas } from '../entity/index.ts';

export const DRAGON_TABLES: Schemas = {
  /** The dragon in range, at most one: its name, temper and lair, how far and which way, the line
   * that named it, what the record says of it; the ticks it dies of age, wakes and sleeps again (0:
   * not known); `state` (`asleep`, `away`, `sky` flying in, `in` down by the green, `off` flying
   * home, `dead`) and the tick its next visit is booked for; where it is and where it came over the
   * edge (hx, hy); the worst wound it took; whether it was seen passing the first autumn; how many
   * visits it made. Of the visit under way: its line, the tick it landed, the tile (gx, gy), the
   * line its card comes from (`ask`, 0 while a hunter is to meet it), the tick it acts, and its
   * price: food, beasts and fine things (JSON `[kind, n]` pairs) with what was held of each, the
   * order to lay it out (its line) and the last line of the visit. */
  dragon: {
    ...{ name: 'text', temper: 'text', lair: 'text', days: 'int', dir: 'text', near: 'event' },
    ...{ told: 'text', dies: 'int', wakes: 'int', sleeps: 'int', state: 'text', next: 'int' },
    ...{ x: 'int', y: 'int', z: 'int', path: 'ints', hx: 'int', hy: 'int', hurt: 'text' },
    ...{ passed: 'count', visits: 'count', came: 'event', at: 'int', gx: 'int', gy: 'int' },
    ...{ ask: 'event', act: 'int', food: 'count', beasts: 'count', fine: 'text' },
    ...{ ofFood: 'count', ofBeasts: 'count', ofFine: 'count', order: 'event', last: 'event' },
  },
  /** A price set on its head: the goods set apart, their line, the place word went to, the tick
   * the hunter sets off, who came, and `state`: `sent`, `coming`, `here`, `won`, `lost`, `over`. */
  bounty: {
    ...{ dragon: 'entity', item: 'text', count: 'count', line: 'event', place: 'text' },
    ...{ due: 'int', hunter: 'entity', state: 'text' },
  },
};

/** The dragon near the valley, dead or alive. */
export const dragonOf = (world: WorldState): EntityRow | undefined => tableOf(world, 'dragon')[0];

/** It is down by the green and may still be answered. */
export const dragonAsks = (d: EntityRow | undefined): d is EntityRow =>
  d?.['state'] === 'in' && !!d['ask'] && !d['order'];

export const dragonWay = (content: EngineContent, d: EntityRow): DragonWayDef =>
  content.dragon.ways[d['temper'] as string]!;

/** The price on its head not yet settled, if any: one at a time. */
export const bountyNow = (world: WorldState): EntityRow | undefined =>
  tableOf(world, 'bounty').find((b) => b['state'] !== 'over');

/** The fine things of its price, as `[kind, n]` pairs. */
export const fineOf = (d: EntityRow): [string, number][] =>
  d['fine'] ? (JSON.parse(d['fine'] as string) as [string, number][]) : [];

export const fill = (t: string, w: Readonly<Record<string, string>>): string =>
  t.replace(/\{(\w+)\}/g, (s, k: string) => w[k] ?? s);
