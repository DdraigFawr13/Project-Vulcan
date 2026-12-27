// The growing town on screen (6D Slice 4, V-244): the stage word by the clock, the town page it
// opens (when each stage was reached, what the next waits on, the hall in brief) and the hall's
// page with its last moot. A pure read of the world: every word is content (town.json) or the
// engine's own answer (GAME-02); nothing here picks a tile or a person (V-041).
import { content } from '../content/index.ts';
import {
  cameTo,
  dirFrom,
  elderOf,
  greenOf,
  hallOf,
  hallTiles,
  housesOf,
  mootsOf,
  newHallOf,
  nextMoot,
  personOf,
  reachedBy,
  recordOf,
  rectOf,
  sizeOf,
  stageOf,
  TICKS_PER_DAY,
  waitsOn,
  list,
  type EntityRow,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import type { LedgerLine } from './protocol.ts';
import type { HallView, MootView, StageView, TownView } from './protocol-town.ts';
import { clockView } from './views.ts';
import { marketView } from './marketview.ts';
import { tickOf } from './when.ts';
import { wallView } from './legendsview.ts';
import { knownView } from './knownview.ts';
import { townWayView } from './townway.ts';

type Line = (e: SimEvent | Stub) => LedgerLine;

const cap = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const two = (n: number): string => String(n).padStart(2, '0');
const nameOf = (world: WorldState, id: number): string =>
  (personOf(world, id)?.['name'] as string | undefined) ?? '';

/** "Day 7 of Mistmonth" (`year` adds ", Year 3"). */
function dayWords(tick: number, year = false): string {
  const c = clockView(tick);
  return `Day ${c.day} of ${c.monthName}${year ? `, Year ${c.year}` : ''}`;
}

/** The way up: each stage, reached or not, with when and what it meant or waits on. */
function stagesOf(world: WorldState): StageView[] {
  const now = stageOf(world, content);
  const stages = content.town.stages;
  return stages.map((s, i): StageView => {
    const name = cap(s.name);
    if (i <= now.index) {
      const by =
        i === 0 ? world.begunEvent : reachedBy(world, i) || (i === now.index ? now.line : 0);
      const at = tickOf(world, by);
      return {
        name,
        state: i === now.index ? 'now' : 'done',
        when: at === undefined ? '' : `from ${dayWords(at, true)}`,
        note: s.about,
      };
    }
    if (i > now.index + 1)
      return { name, state: 'later', when: '', note: `After the ${stages[i - 1]!.name}.` };
    const waits = waitsOn(world, content);
    return {
      name,
      state: 'next',
      when: `waits on ${plural(waits.length, 'thing')}`,
      note: `${cap(waits.join('; '))}.`,
    };
  });
}

/** Who came, who stood outside and who stayed home at moot `m`, and what it heard. */
function mootView(world: WorldState, m: EntityRow, line: Line): MootView {
  const came = cameTo(m);
  const out = m['outside'] as number[];
  const elder = elderOf(world);
  const stayed = (m['grudged'] as number[])
    .filter((id) => !came.includes(id))
    .map((id) => {
      const said = (m['said'] as number[])
        .map((l) => recordOf(world, l))
        .find((e) => e && 'actors' in e && e.actors.includes(id));
      const why = said && 'data' in said ? String(said.data['why'] ?? '') : '';
      return { name: nameOf(world, id), why: cap(why) + (why ? '.' : ''), line: said?.id ?? 0 };
    });
  const at = m['at'] as number;
  // What the moot heard: its own line and every line it caused as it was held.
  const held = m['line'] as number;
  const heard = world.log.filter(
    (e) => e.tick === at && (e.id === held || e.causes.includes(held)),
  );
  const words = [
    came.length ? `${came.length} came` : 'Nobody came',
    stayed.length ? `${stayed.length} stayed home` : '',
    out.length ? `${out.length} stood outside the door` : '',
  ];
  return {
    day: dayWords(at),
    sum: words.filter(Boolean).join(', '),
    came: list(
      came
        .filter((id) => !out.includes(id))
        .map((id) => `${nameOf(world, id)}${id === elder ? ' (the elder)' : ''}`),
    ),
    outside: list(out.map((id) => nameOf(world, id))),
    stayed,
    heard: heard.map(line),
  };
}

/** The hall, for its page and the town page; none before the first house becomes it. */
function hallView(world: WorldState, line: Line): HallView | undefined {
  const hall = hallOf(world);
  if (!hall) return undefined;
  const def = content.town.hall;
  const green = greenOf(world);
  const what = `${sizeOf(content, hall).name} ${dirFrom(green, rectOf(hall))} of the green`;
  const places = hallTiles(world, content).length;
  const since = tickOf(world, hall['hall'] as number);
  const { every, hour } = content.colony.moot;
  const page = def.page.replace('{every}', String(every)).replace('{hour}', two(hour));
  const sub = `The ${what}, the colony's hall${since === undefined ? '' : ` since ${dayWords(since, true)}`}`;
  const next = nextMoot(world, content);
  const fresh = newHallOf(world);
  const plan =
    fresh && fresh['state'] !== 'built'
      ? `A new hall, a ${sizeOf(content, fresh).name}, is planned ${dirFrom(green, rectOf(fresh))} of the green (Stores, Building).`
      : undefined;
  const last = mootsOf(world)
    .filter((m) => m['kind'] === 'moot' && m['state'] === 'held')
    .at(-1);
  const door = hall['door'] as number;
  const width = world.map.width;
  return {
    houses: housesOf(world)
      .filter((h) => h.id === hall.id || h['of'] === hall.id)
      .map((h) => h.id),
    at: { x: door % width, y: Math.floor(door / width) },
    box: rectOf(hall),
    summary: `The ${what} is the hall: ${plural(places, 'place')}.`,
    sub,
    page,
    holds: def.holds,
    room: `${plural(places, 'tile')} inside, a place on each`,
    next: `${dayWords(next * TICKS_PER_DAY)}, at ${two(hour)}:00`,
    ...(plan && { plan }),
    wall: wallView(world, hall),
    ...(last && { last: mootView(world, last, line) }),
  };
}

/** The town's stage, its page and the hall's. */
export function townView(world: WorldState, line: Line): TownView {
  const now = stageOf(world, content);
  const stageLine = now.index > 0 ? recordOf(world, now.line) : undefined;
  const hall = hallView(world, line);
  const way = townWayView(world, line);
  return {
    word: cap(now.name),
    ...(way && { way }),
    ...(stageLine && { line: line(stageLine) }),
    stages: stagesOf(world),
    homes: world.log
      .filter((e) => e.type === 'build.homeSited')
      .slice(-2)
      .reverse()
      .map(line),
    market: marketView(world, line),
    known: knownView(world),
    ...(hall
      ? { hall }
      : { noHall: 'No hall yet: the first house becomes the hall once every founder has a home.' }),
  };
}
