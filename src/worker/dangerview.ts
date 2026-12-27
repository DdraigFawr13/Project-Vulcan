// The danger line (P8 Slice 10, V-440 q1, q3): what lasts now, gravest first, in words short enough
// for a phone, and the dangers past for "Over: ...". Pure reads of the engine's history of dangers
// and the row each follows; every word is made here (GAME-02).
import { content } from '../content/index.ts';
import {
  boutsOf,
  clockAt,
  dangersNow,
  dangersOf,
  entityOf,
  KINDS,
  TICKS_PER_DAY,
  toldOf,
  type EntityRow,
  type WorldState,
} from '../engine/index.ts';
import type { DangerLine, DangerOver, DangersView } from './protocol-danger.ts';
import { isDire } from './stops.ts';
import { plural } from './words.ts';

/** A danger older than this, with nothing pressing, shrinks to a round "!" (a guess to tune). */
const LONG = 14 * TICKS_PER_DAY;
/** The dangers past sent with each snapshot; the page lists them all. */
const LAST = 12;

export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Days left till `tick`, the last day counted. */
const left = (world: WorldState, tick: number): string => {
  const days = Math.ceil((tick - world.tick) / TICKS_PER_DAY);
  return days > 0 ? `${plural(days, 'day')} left` : 'today';
};

/** Whether blows fall in a fight of `kind` now (herding `bout`). */
const fighting = (world: WorldState, kind: string): boolean =>
  boutsOf(world).some((b) => b['kind'] === kind);

/** What a danger is now: its words, its place, when it ends if that is known, and how grave it is
 * (0 the gravest: a fight, or foes coming in). */
interface Now {
  what: string;
  where?: string;
  when?: string;
  grave: number;
}

function raidNow(world: WorldState, d: EntityRow): Now {
  const raid = entityOf(world, 'raid', d['of'] as number)!;
  const them = `aiders of ${d['name'] as string}`;
  if (fighting(world, 'raid')) return { what: `Fighting r${them}`, grave: 0 };
  if (d['hot']) return { what: `R${them} coming in`, grave: 0 };
  if (raid['state'] === 'paid') return { what: `R${them} going home, paid`, grave: 3 };
  const due = raid['asked'] ? left(world, raid['due'] as number) : undefined;
  return {
    ...{ what: `R${them} camp`, where: raid['dir'] as string, grave: 3 },
    ...(due && { when: due }),
  };
}

function deadNow(world: WorldState, d: EntityRow): Now {
  const host = entityOf(world, 'host', d['of'] as number)!;
  const nights = content.host.nights - (host['nights'] as number);
  const when = nights > 0 ? `${plural(nights, 'night')} left` : '';
  if (fighting(world, 'host')) return { what: 'Fighting our own dead', grave: 0 };
  return d['hot']
    ? { what: 'Our dead walk', when, grave: 2 }
    : { what: 'Our dead rise at dusk', when, grave: 4 };
}

function dragonNow(world: WorldState, d: EntityRow): Now {
  const dragon = entityOf(world, 'dragon', d['of'] as number)!;
  const name = d['name'] as string;
  if (fighting(world, 'dragon')) return { what: `Fighting ${name}`, grave: 0 };
  if (!d['hot']) return { what: `${name} flies in`, grave: 4 };
  const act = dragon['act'] as number;
  const hour = String(clockAt(act, content.calendar).hour).padStart(2, '0');
  return { what: `${name} by the green`, grave: 4, ...(act && { when: `until ${hour}:00` }) };
}

const NOW: Readonly<Record<string, (world: WorldState, d: EntityRow) => Now>> = {
  raid: raidNow,
  dead: deadNow,
  dragon: dragonNow,
  wolves: () => ({ what: 'Wolves come down to the town', grave: 0 }),
  fire: (_w, d) => ({ what: `Fire at ${d['name'] as string}`, grave: 1 }),
  below: (world, d) => {
    const kin = cap((d['name'] as string).replace(/^an? /, ''));
    if (fighting(world, 'below')) return { what: `Fighting ${kin.toLowerCase()}`, grave: 0 };
    return d['hot']
      ? { what: `${kin} up from below`, grave: 2 }
      : { what: `${kin} under the mine`, grave: 7 };
  },
  outbreak: (_w, d) => ({ what: `Outbreak of ${d['name'] as string}`, grave: 5 }),
  famine: () => ({ what: 'Famine', grave: 6 }),
};

/** What `d`, which lasts, is now. */
export const nowOf = (world: WorldState, d: EntityRow): Now => NOW[d['kind'] as string]!(world, d);

const placed = (d: EntityRow) =>
  (d['x'] as number) >= 0 && { at: { x: d['x'] as number, y: d['y'] as number } };

function lineOf(world: WorldState, d: EntityRow, now: Now): DangerLine {
  const age = world.tick - (d['at'] as number);
  const day = Math.floor(age / TICKS_PER_DAY) + 1;
  return {
    ...{ id: d.id, kind: d['kind'] as string, what: now.what, where: now.where ?? '' },
    when: now.when ?? (day > 1 && now.grave > 0 ? `day ${day}` : ''),
    ...(age > LONG && now.grave >= 3 && { small: true as const }),
    ...placed(d),
  };
}

const PAST: Readonly<Record<string, (name: string) => string>> = {
  raid: (n) => `the raid from ${n}`,
  fire: (n) => `the fire at ${n}`,
  wolves: (n) => n,
  dead: () => 'our dead walking',
  below: (n) => `the ${n.replace(/^an? /, '')} below`,
  dragon: (n) => `the coming of ${n}`,
  outbreak: (n) => `the outbreak of ${n}`,
  famine: () => 'the famine',
};

/** The attack lines and the bell of the danger that line `id` ends: old news once it is told. A
 * death is never old news. */
export function endedBy(world: WorldState, id: number, type: string): number[] | undefined {
  if (!KINDS.some((k) => k.ends.includes(type))) return undefined;
  const d = dangersOf(world).findLast((r) => toldOf(world, r).some((t) => t['line'] === id));
  if (!d) return undefined;
  const attacks = toldOf(world, d).filter(
    (t) => t['type'] !== 'health.died' && isDire(t['type'] as string),
  );
  return [...attacks.map((t) => t['line'] as number), ...(d['bell'] ? [d['bell'] as number] : [])];
}

/** What `d` is called once past: "the raid from Azgahold". */
export const pastOf = (d: EntityRow): string => PAST[d['kind'] as string]!(d['name'] as string);

const overOf = (d: EntityRow): DangerOver => ({
  ...{ id: d.id, words: pastOf(d), at: d['over'] as number },
});

/** The dangers past, newest first. */
export const pastDangers = (world: WorldState): EntityRow[] =>
  dangersOf(world)
    .filter((d) => d['over'])
    .sort((a, b) => (b['over'] as number) - (a['over'] as number) || b.id - a.id);

/** The dangers now, gravest first, and the last to end. */
export function dangersView(world: WorldState): DangersView {
  const now = dangersNow(world)
    .map((d) => ({ d, now: nowOf(world, d) }))
    .sort((a, b) => a.now.grave - b.now.grave || a.d.id - b.d.id);
  const past = pastDangers(world);
  const count = [
    ...(now.length ? [`${now.length} now`] : []),
    past.length ? `${past.length} past` : now.length ? '' : 'None yet',
  ];
  return {
    now: now.map(({ d, now: n }) => lineOf(world, d, n)),
    over: past.slice(0, LAST).map(overOf),
    count: count.filter((c) => c).join(', '),
  };
}
