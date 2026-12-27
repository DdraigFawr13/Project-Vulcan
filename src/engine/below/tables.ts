// What lives below: its tables and their plain reads (P8 Slice 7, V-434).
import type { CaveBeastDef, EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { cap } from '../annals/index.ts';
import { tableOf, type Schemas } from '../entity/index.ts';

export const BELOW_TABLES: Schemas = {
  /** An opened cave with something in it: its first tile, `size` cave-floor tiles joined edge to
   * edge (`tiles`, kept as opened), the `map.opened` line, the beast (content `below.beasts`), how
   * many are left, `state`: `quiet`, `walled` or `empty` (killed, or gone to the deep), the flood
   * that brought an afanc (its line, else 0), and the deep wounds a great beast carries. */
  den: {
    ...{ x: 'int', y: 'int', z: 'int', size: 'count', tiles: 'ints', line: 'event' },
    ...{ beast: 'text', left: 'count', state: 'text' },
    ...{ flood: 'event', hurt: 'count' },
  },
  /** A breach (the storyteller's `threat` taken): the den, the tick it began, the tick they next
   * come up from (`due`), `state` (`below`, `out`, `home` on the way back, `over`), the sign's
   * line and the last coming's (0 before), the mine's mouth, where they came out and go back to
   * (hx, hy, hz), the tile they make for, the ticks they came and reached it, whether anyone met
   * them (`met`), how many magic drove off there (`off`, who take nothing), whether they dug their own way, the fight's line, and how it `ended`
   * (`killed`, `walled`, `gone`). */
  breach: {
    ...{ den: 'entity', threat: 'entity', at: 'int', due: 'int', state: 'text' },
    ...{ sign: 'event', up: 'event', mx: 'int', my: 'int', hx: 'int', hy: 'int', hz: 'int' },
    ...{ x: 'int', y: 'int', goal: 'text', came: 'int', there: 'int', met: 'count', off: 'count' },
    ...{ dug: 'count', fought: 'event', ended: 'text' },
  },
  /** A beast out of its cave: where and its way (band `WALK_FIELDS`), `state` (`in`, `off` going
   * back, `down`, `dead`), the worst wound it took. */
  cavebeast: {
    ...{ breach: 'entity', name: 'text', x: 'int', y: 'int', z: 'int', state: 'text' },
    ...{ hurt: 'text', path: 'ints', stride: 'int' },
  },
  /** A gap in a cave to wall: the cave tile, the tile outside it is worked from (ox, oy), `state`
   * (`plan`, `up`, `take` to be taken down) and its line. */
  cavewall: {
    ...{ den: 'entity', x: 'int', y: 'int', z: 'int', ox: 'int', oy: 'int', state: 'text' },
    line: 'event',
  },
};

export const densOf = (world: WorldState): EntityRow[] => tableOf(world, 'den');
export const caveWalls = (world: WorldState): EntityRow[] => tableOf(world, 'cavewall');
export const cavebeastsOf = (world: WorldState, breach: EntityRow): EntityRow[] =>
  tableOf(world, 'cavebeast').filter((b) => b['breach'] === breach.id);

export const breachesOf = (world: WorldState): EntityRow[] => tableOf(world, 'breach');

/** The breach under way, if any: one at a time. */
export const breachNow = (world: WorldState): EntityRow | undefined =>
  breachesOf(world).find((b) => b['state'] !== 'over');

export const denOf = (world: WorldState, breach: EntityRow): EntityRow =>
  densOf(world).find((d) => d.id === breach['den'])!;

export const beastDef = (content: EngineContent, den: EntityRow): CaveBeastDef =>
  content.below.beasts.find((b) => b.id === den['beast'])!;

/** The lines that say why something lives in den `d`: its opening, and the flood that brought it. */
export const denCauses = (d: EntityRow): number[] =>
  [d['line'] as number, d['flood'] as number].filter((c) => c > 0);

/** Whether the Caves order stands at Wall up. */
export const wallsOrdered = (world: WorldState): boolean => !!world.systems['below']?.['wall'];

/** Whether beasts are out of the cave now (nothing is walled behind them). */
export const beastsOut = (world: WorldState): boolean =>
  ['out', 'home'].includes((breachNow(world)?.['state'] as string | undefined) ?? '');

/** The words for `n` of a beast: who ("3 giant spiders", "a great boar"), `kin`
 * (uncounted), `the`, verbs, pronouns. */
export function beastWords(def: CaveBeastDef, n: number): Record<string, string> {
  const some = n > 1;
  const the = some ? `the ${def.many}` : def.the;
  return {
    ...{ who: some ? `${n} ${def.many}` : def.one, the, The: cap(the) },
    ...{ come: some ? 'come' : 'comes', live: some ? 'live' : 'lives' },
    ...{ were: some ? 'were' : 'was', are: some ? 'are' : 'is', go: some ? 'go' : 'goes' },
    ...{ them: some ? 'them' : 'it', they: some ? 'they' : 'it' },
    kin: some ? def.many : def.one,
  };
}

/** The words for what lives in den `d` as far as the valley knows: named once a sign or a coming
 * told of it (since the flood, if a flood changed it), else `something`. */
export function knownWords(
  world: WorldState,
  content: EngineContent,
  d: EntityRow,
): Record<string, string> {
  const flood = d['flood'] as number;
  const told = breachesOf(world).some(
    (b) => b['den'] === d.id && Math.max(b['sign'] as number, b['up'] as number) > flood,
  );
  const def = beastDef(content, d);
  if (told) return beastWords(def, d['left'] as number);
  const some = content.below.words['unknown']!;
  return { ...beastWords({ ...def, one: some, the: some }, 1) };
}

/** The line by which the valley knows of the breach under way: the last coming, else the sign. */
export const breachLine = (world: WorldState): number => {
  const b = breachNow(world);
  return (b?.['up'] as number) || (b?.['sign'] as number) || 0;
};

/** The mouth of the mine something is known to live below, while the breach lasts. */
export function mouthOf(world: WorldState): { x: number; y: number; z: number } | undefined {
  const b = breachLine(world) ? breachNow(world) : undefined;
  return b && { x: b['mx'] as number, y: b['my'] as number, z: 0 };
}

/** The words `key` of content `below.words` about what lives below, while beasts are out or a
 * breach is known; none otherwise. */
export function upWords(
  world: WorldState,
  content: EngineContent,
  key: string,
): string | undefined {
  const b = breachLine(world) ? breachNow(world) : undefined;
  const den = b && denOf(world, b);
  if (!den) return undefined;
  const { who } = beastWords(beastDef(content, den), den['left'] as number);
  return content.below.words[key]!.replace('{who}', who!);
}
