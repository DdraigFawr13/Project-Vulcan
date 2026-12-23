// A person's rows (P2.1, P5.9): the `person` row with every field, a row per skill and per trait.
// The band's five are added when the world begins; a stranger when they come to the valley.
import type { WorldState } from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import type { Person } from './band.ts';
import { SMITHING } from './smithing.ts';

export const ATTRIBUTES = [
  'strength',
  'agility',
  'endurance',
  'intellect',
  'willpower',
  'perception',
  'charisma',
];

/** `brings` of one who comes with nothing (a village refused in need, V-399). */
export const NOTHING = 'nothing';

export const NEWCOMER_FIELDS = {
  /** Who they came with as a couple (P5.9), sharing a home; 0 for none. */
  partner: 'entity',
  /** The line they came to the green under, for a newcomer; 0 for the band. */
  stranger: 'event',
  /** A stranger's reason kind (strangers.json `kinds`), the line that sent them (the record's,
   * else the draw's) and the flock species they lead in, if any (or
   * `NOTHING`). */
  reason: 'text',
  sent: 'event',
  brings: 'text',
  /** The skill their home is known for and the key that says why (strangers.json `known`). */
  known: 'text',
  knownWhy: 'text',
  /** A stranger come already on a path (strangers.json `onPath`, 6E Slice 6 part 2): its kind
   * and why, until the dark system opens it once they stay; '' else. */
  onPath: 'text',
  onPathWhy: 'text',
  /** While a stranger: the tick the band will have spoken by, -1 once turned away; else 0. */
  waits: 'int',
  /** The tick from which they want a home of their own (P5.14), and the line that said so. */
  wantsFrom: 'int',
  wants: 'event',
  /** Whom they are drawn to (family.json `orientations`), drawn by the family system; '' until. */
  orientation: 'text',
  /** Born in the valley (P6.1): mother and father, the parent whose home they share until they
   * come of age (0 once grown, and for everyone not born here), and the line they were born on. */
  mother: 'entity',
  father: 'entity',
  household: 'entity',
  bornLine: 'event',
  /** The line an orphan was taken in on (P6.1), else 0. */
  fostered: 'event',
  /** A child a stranger left in the valley (P6.1): the line they were left on; and on a stranger,
   * 1 once the family system has weighed whether they leave one. */
  left: 'event',
  weighed: 'int',
  /** A wandering master (6C Slice 7, V-236): the noun of their kind ("mason"), '' for anyone
   * else; and the way (methods.json id) they bring. */
  master: 'text',
  way: 'text',
} as const;

/** A newcomer's pastime fields (6U Slice 2, engine pastime `PASTIME_FIELDS`), all unset. */
const PASTIME_ROW = {
  ...{ favs: '', favWhy: '', pastime: '', pastUntil: 0, pastAt: 0, pastWork: 0, carved: 0 },
  ...{ pastDone: '', pastLine: 0 },
};

/** Adds `p` standing at (x, y) with `status`, their skills (smithing drawn apart) and traits. */
export function addPerson(
  world: WorldState,
  content: { band: { skills: readonly string[] } },
  p: Person,
  at: { x: number; y: number; status: string; arrived: number; born: number; rest: number },
  smithing: { level: number; potential: number },
  extra: Partial<Record<keyof typeof NEWCOMER_FIELDS, number | string>> = {},
): number {
  const id = addEntity(world, 'person', {
    ...{ name: p.name, sex: p.sex, race: p.race, culture: p.culture },
    ...{ home: p.home.name, homeDays: p.home.days, homeDir: p.home.dir, born: at.born },
    ...Object.fromEntries(ATTRIBUTES.map((a) => [a, p.attributes[a] ?? 0])),
    ...{ trade: p.trade, hair: p.hair, hairColour: p.hairColour, clothes: p.clothes },
    ...{ x: at.x, y: at.y, z: 0, status: at.status, arrived: at.arrived },
    ...{
      path: [],
      stride: 0,
      rest: at.rest,
      doing: '',
      retry: 0,
      bedTo: 0,
      chill: 0,
      seeded: 0,
      drinkAt: 0,
      drinkMin: 0,
      thirst: 0,
      stroll: 0,
      draw: 0,
      drinkFrom: 0,
    },
    ...{ eatWalk: 0, farEat: 0, packDay: 0, packing: 0, ...PASTIME_ROW },
    ...{ job: '', target: -1, work: 0, took: 0, next: 0, plan: 0, make: '' },
    ...{
      making: '',
      ask: 0,
      guest: 0,
      fine: 0,
      fineMeal: 0,
      lit: 0,
      task: '',
      what: '',
      hay: 0,
      herdId: 0,
      sat: 0,
      pail: 0,
      bundles: 0,
      ...{ packed: 0, rollAt: 0, fire: 0, astray: 0 },
    },
    ...{
      ...{ partner: 0, stranger: 0, reason: '', sent: 0, brings: '', waits: 0 },
      ...{ known: '', knownWhy: '', onPath: '', onPathWhy: '' },
    },
    ...{
      wantsFrom: 0,
      wants: 0,
      orientation: '',
      mother: 0,
      father: 0,
      household: 0,
      bornLine: 0,
      fostered: 0,
      left: 0,
      weighed: 0,
      master: '',
      way: '',
      ...extra,
    },
  });
  for (const skill of content.band.skills)
    addEntity(world, 'skill', { person: id, skill, ...p.skills[skill]!, xp: 0, used: 0 });
  addEntity(world, 'skill', { person: id, skill: SMITHING, ...smithing, xp: 0, used: 0 });
  for (const trait of p.traits) addEntity(world, 'trait', { person: id, trait });
  return id;
}
