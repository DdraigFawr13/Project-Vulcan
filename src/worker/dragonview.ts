// The dragon near the valley, as the page shows it (P8 Slice 9, V-439 q1): drawn with the wild
// animals while it is here and the page a tap on it opens; its row on the Region page; and, for the
// picker, what the world's record says of the one a valley lies in range of. Pure reads.
import { content } from '../content/index.ts';
import {
  bountyNow,
  clockAt,
  countWord,
  dragonNear,
  dragonOf,
  entityOf,
  fineOf,
  itemName,
  recordOf,
  type EntityRow,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import type { LedgerLine } from './protocol.ts';
import type { DragonMark, RegionDragonView } from './protocol-region.ts';
import type { AnimalPage, AnimalView } from './protocol-wild.ts';
import { plural } from './words.ts';

/** What each temper is after, by its id. */
const AFTER: Readonly<Record<string, string>> = {
  greedy: 'Takes a third of what a place has.',
  wrathful: 'Asks for nothing. It takes beasts, or food where there are none, and burns.',
  slumbering: 'Takes beasts when it is awake, or food where there are none.',
};

/** It is over the valley or down in it. */
const here = (d: EntityRow | undefined): d is EntityRow =>
  !!d && ['sky', 'in', 'off'].includes(d['state'] as string);

/** The dragon while it is here, facing the way it flies; the green, once it is down. */
export function dragonView(world: WorldState): AnimalView[] {
  const d = dragonOf(world);
  if (!here(d)) return [];
  const x = d['x'] as number;
  // It came from (hx, hy) and goes back there: in, it faces away from it.
  const home = (d['hx'] as number) - x || (d['hx'] as number) - (d['gx'] as number);
  const west = d['state'] === 'off' ? home < 0 : home > 0;
  return [
    {
      ...{ id: d.id, kind: 'dragon', x, y: d['y'] as number },
      facing: west ? 'w' : 'e',
      moving: d['state'] !== 'in',
    },
  ];
}

const away = (d: { days: number; dir: string }): string =>
  `A dragon, ${plural(d.days, 'day', 'days')} ${d.dir}`;
const rowAway = (d: EntityRow): string =>
  away({ days: d['days'] as number, dir: d['dir'] as string });

function doingNow(world: WorldState, d: EntityRow): string {
  if (d['state'] === 'sky') return 'Flying in';
  if (d['state'] === 'off') return `Flying home to ${d['lair'] as string}`;
  if (d['order']) return 'Waiting while its price is laid out';
  if (d['ask']) {
    const { hour } = clockAt(d['act'] as number, content.calendar);
    return `Down by the green, waiting until about ${String(hour).padStart(2, '0')}:00`;
  }
  const hunter = entityOf(world, 'person', (bountyNow(world)?.['hunter'] as number) ?? 0);
  return hunter ? `Watching ${hunter['name'] as string} come out to meet it` : 'Looking about it';
}

/** What it asks today, against what is held. */
function priceRow(d: EntityRow): [string, string][] {
  if (!d['ask']) return [];
  const fine = fineOf(d).reduce((sum, [, n]) => sum + n, 0);
  const parts = [
    [d['food'], d['ofFood'], 'food'],
    [d['beasts'], d['ofBeasts'], 'beasts'],
    [fine, d['ofFine'], 'fine things'],
  ] as [number, number, string][];
  const asked = parts.filter(([n]) => n > 0).map(([n, of, what]) => `${n} of our ${of} ${what}`);
  const label = d['temper'] === 'greedy' ? 'Its price' : 'A gift for it';
  return [[label, asked.join(', ') || 'We have nothing it wants']];
}

/** The page of dragon `id`; undefined once it has gone. */
export function dragonPage(
  world: WorldState,
  id: number,
  lineOf: (e: SimEvent | Stub) => LedgerLine,
): AnimalPage | undefined {
  const d = dragonOf(world);
  if (!here(d) || d.id !== id) return undefined;
  const bounty = bountyNow(world);
  const set =
    bounty && `${bounty['count'] as number} ${itemName(content, bounty['item'] as string)}`;
  const lines = [d['last'], d['near']]
    .filter((n, i, all) => n && all.indexOf(n) === i)
    .map((n) => recordOf(world, n as number))
    .filter((e) => !!e);
  return {
    id,
    title: d['name'] as string,
    who: `${rowAway(d)}, out of ${d['lair'] as string}`,
    rows: [
      ['Doing now', doingNow(world, d)],
      ['Its way', AFTER[d['temper'] as string]!],
      ...priceRow(d),
      ...(set ? ([['On its head', `${set}, set apart`]] as [string, string][]) : []),
      ['Strikes', 'Only a grown-up who chooses to stand against it, never a child'],
    ],
    lines: lines.map(lineOf),
  };
}

/** The valley's year for a year of the world's record. */
const yearHere = (year: number): number => year - content.region.world.years;

/** Where it lairs, and what the picker says of it, from the world's record. */
export function dragonMark(seed: string): DragonMark | undefined {
  const n = dragonNear(seed, content);
  if (!n) return undefined;
  const now = n.wakes ? `asleep until Year ${yearHere(n.wakes)}` : 'awake';
  return {
    ...{ name: n.name, lair: n.lair, x: n.x, y: n.y, onMap: n.onMap },
    words: `${away(n)}, ${now}`,
  };
}

function stateWords(world: WorldState, d: EntityRow): string {
  if (d['state'] === 'dead') return 'Dead: it will not come again.';
  if (here(d)) return 'It is here now.';
  if (d['state'] === 'asleep') {
    const { year } = clockAt(d['wakes'] as number, content.calendar);
    return `Asleep until about Year ${year}.`;
  }
  return recordOf(world, d['last'] as number)?.type === 'dragon.hurt'
    ? 'In its lair, mending from its wounds.'
    : 'Awake.';
}

/** Its row on the Region page, and its lair on the map while it lives. */
export function regionDragon(world: WorldState): { dragon?: RegionDragonView } {
  const d = dragonOf(world);
  if (!d) return {};
  const dead = d['state'] === 'dead';
  const mark = dead ? undefined : dragonMark(world.seed);
  const n = d['visits'] as number;
  const times = n === 1 ? 'once' : n === 2 ? 'twice' : `${countWord(content, n)} times`;
  const text = [
    stateWords(world, d),
    ...(dead ? [] : [AFTER[d['temper'] as string]!]),
    ...(d['told'] ? [`${d['told'] as string}.`] : []),
    ...(n ? [`It has come down here ${times}.`] : []),
  ].join(' ');
  const why = (n || dead ? d['last'] : d['near']) as number;
  return {
    dragon: { name: d['name'] as string, far: rowAway(d), text, why, ...(mark && { mark }) },
  };
}
