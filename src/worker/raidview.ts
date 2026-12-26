// Raids as the page shows them (P8 Slice 5, V-381 q5): the raiders and their camp on the map, the
// page a tap on either opens (who, why from the record, what they ask and by when, what the
// Tribute law will do, kin here, the lines so far), and each neighbour's raids for the Region
// sheet. Pure reads of the world and content; every word is made here (GAME-02). No lever moves a
// raider (V-041).
import { content } from '../content/index.ts';
import {
  alive,
  dayMonth,
  goodsWords,
  list,
  lordName,
  neighboursOf,
  raidAsk,
  raidersOf,
  raidsOf,
  settingOf,
  TICKS_PER_DAY,
  TRIBUTE,
  voiceOf,
  type EntityRow,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import { ownPick } from './dress.ts';
import { namedLord } from './lordview.ts';
import type { LedgerLine } from './protocol.ts';
import type { ReevePage, ReeveView } from './protocol-lord.ts';
import { reeveView } from './reeveview.ts';
import type { CampView, RaidedView, RaiderView, RaidView } from './protocol-raid.ts';

type LineOf = (e: SimEvent | Stub) => LedgerLine;
type Row = ReevePage['rows'][number];

/** Raiders in these states are drawn; the rest have gone, or wait out of sight for the night. */
const SHOWN = ['camp', 'in', 'off', 'down'];

const placeOf = (world: WorldState, raid: EntityRow) =>
  neighboursOf(world.seed, content).find((n) => n.name === raid['neighbour']);

const raceOf = (world: WorldState, raid: EntityRow): string =>
  content.cultures.find((c) => c.id === placeOf(world, raid)?.culture)?.raceId ?? 'human';

const camping = (raid: EntityRow): boolean => raid['state'] === 'camp' || raid['state'] === 'paid';

const warlike = (raid: EntityRow): boolean => raid['temper'] === 'warlike';

/** The raiders and camps to draw; none when nobody is about. */
export function raidView(world: WorldState): RaidView | undefined {
  const camps: CampView[] = [];
  const folk: RaiderView[] = [];
  for (const raid of raidsOf(world)) {
    const there = raidersOf(world, raid).filter((r) => SHOWN.includes(r['state'] as string));
    if (!there.length) continue;
    const race = raceOf(world, raid);
    for (const r of there)
      folk.push({
        ...{ id: r.id, raid: raid.id, race, armed: warlike(raid), down: r['state'] === 'down' },
        ...{ x: r['x'] as number, y: r['y'] as number, z: r['z'] as number },
        sex: ownPick(r.id, 1, ['m', 'f'] as const),
      });
    if (camping(raid))
      camps.push({
        ...{ raid: raid.id, x: raid['cx'] as number, y: raid['cy'] as number },
        name: `Raiders of ${raid['neighbour'] as string}`,
      });
  }
  return folk.length ? { folk, camps } : undefined;
}

/** Those on the map who are not the valley's own: the lord's reeve, and raiders. */
export function comersView(world: WorldState): { reeve?: ReeveView; raid?: RaidView } {
  const [reeve, raid] = [reeveView(world), raidView(world)];
  return { ...(reeve && { reeve }), ...(raid && { raid }) };
}

const date = (tick: number): string => dayMonth(content.calendar, tick);

/** What a raid came to, as they go and once they are home; `ENDED` finishes "Gone home". */
const ENDED: Readonly<Record<string, string>> = {
  paid: ', paid',
  broke: ', broken, with nothing',
  took: ' with what they took',
  unseen: ' with what they took',
  nothing: ': there was nothing here they wanted',
};

const over = (raid: EntityRow): boolean => raid['state'] === 'gone';

const raidersIn = (world: WorldState, raid: EntityRow, state: string): EntityRow[] =>
  raidersOf(world, raid).filter((r) => r['state'] === state);

/** "Going home, paid", then "Gone home, paid". One that found the store bare took nothing. */
function homeward(world: WorldState, raid: EntityRow): string {
  const took = world.log.find(
    (e) =>
      e.type === 'raid.took' &&
      e.tick >= (raid['at'] as number) &&
      e.data['neighbour'] === raid['neighbour'],
  );
  const bare = took?.data['goods'] === content.raids.words['nothing'];
  const how = ENDED[bare ? 'nothing' : (raid['ended'] as string)] ?? '';
  return `${raidersIn(world, raid, 'off').length ? 'Going' : 'Gone'} home${how}`;
}

function doingNow(world: WorldState, raid: EntityRow): string {
  const state = raid['state'];
  if (state === 'coming') return 'On their way';
  if (state === 'paid') return 'Striking camp to go home, paid';
  if (state === 'in') return 'In the valley, making for the store';
  if (state === 'camp') {
    if (raid['answer'] === 'refuse')
      return `Waiting in camp; they come in on ${date(raid['due'] as number)}`;
    return raid['asked'] ? 'Waiting in camp for our answer' : 'Making camp';
  }
  const down = raidersIn(world, raid, 'down').map((r) => r['name'] as string);
  const hurt = `. They left ${list(down)} behind, hurt; the valley tends them until they can walk home`;
  return homeward(world, raid) + (down.length ? hurt : '');
}

/** What they want, or wanted: the ask and its day, or what the hungry come for. */
function askRow(raid: EntityRow): Row {
  const gone = over(raid);
  const name = gone ? 'They wanted' : 'They want';
  if (!warlike(raid)) {
    const how = gone ? 'They asked nothing' : 'They ask nothing; they take it by night';
    return { name, text: `Food and beasts. ${how}` };
  }
  if (!raid['asked'])
    return {
      name,
      text: `Tribute. ${gone ? 'They never named it' : 'They have not named it yet'}`,
    };
  const goods = goodsWords(content, raidAsk(raid), raid['beasts'] as number);
  return {
    ...{ name, why: raid['asked'] as number },
    text: `${goods}, by ${date(raid['due'] as number)}`,
  };
}

/** What the Tribute law has done, or will by our guess. */
function lawRow(world: WorldState, raid: EntityRow): Row | undefined {
  if (!warlike(raid)) return { name: 'Tribute law', text: 'It answers no one who comes by night' };
  const said = world.log.find((e) => e.id === raid['answered']);
  const { name } = settingOf(world, content, TRIBUTE);
  if (raid['answered'])
    return {
      ...{ name: 'Our answer', why: raid['answered'] as number },
      text:
        raid['answer'] === 'refuse'
          ? 'Refused'
          : raid['paid']
            ? 'Paid'
            : ((said?.data['answer'] as string | undefined) ?? 'Given'),
    };
  if (!camping(raid)) return undefined;
  return { name: 'Tribute law', text: `${name}. ${voiceOf(world, content)}` };
}

/** Folk of the valley from the raiders' place. */
function kinRow(world: WorldState, raid: EntityRow): Row {
  const kin = alive(world).filter((p) => p['home'] === raid['neighbour']);
  const names = list(kin.map((p) => p['name'] as string));
  const own =
    kin.length > 1 ? '. None of them would strike their own' : ', who would not strike their own';
  return { name: 'Their kin here', text: kin.length ? names + own : 'Nobody' };
}

/** Whose people they are, when they are the valley's own lord's and he is known. */
function lordRowOf(world: WorldState, raid: EntityRow): Row | undefined {
  const lord = namedLord(world);
  if (!raid['own'] || !lord) return undefined;
  const plea = raid['plea'] as number;
  return {
    name: 'Their lord',
    text: plea
      ? `${lordName(lord)}, who is ours too. The elder has pleaded with the reeve`
      : `${lordName(lord)}, who is ours too. The elder will plead when the reeve next counts the store`,
    ...(plea && { why: plea }),
  };
}

/** This raid's lines so far, newest first: all the raids' lines of that neighbour from its start. */
const linesOf = (world: WorldState, raid: EntityRow, lineOf: LineOf): LedgerLine[] =>
  world.log
    .filter(
      (e) =>
        e.type.startsWith('raid.') &&
        e.tick >= (raid['at'] as number) &&
        e.data['neighbour'] === raid['neighbour'],
    )
    .reverse()
    .slice(0, 6)
    .map(lineOf);

/** The raiders' page; none for a raid the world does not know. */
export function raidPage(world: WorldState, id: number, lineOf: LineOf): ReevePage | undefined {
  const raid = raidsOf(world).find((r) => r.id === id);
  if (!raid) return undefined;
  const place = placeOf(world, raid);
  const race = content.races.find((r) => r.id === raceOf(world, raid))?.name.toLowerCase();
  const home = raid['neighbour'] as string;
  const what = place
    ? `, ${/^[aeiou]/.test(race ?? '') ? 'an' : 'a'} ${race} ${place.kind} ${place.days} ${place.days === 1 ? 'day' : 'days'} ${place.dir}`
    : '';
  const why = raid['line'] as number;
  const rows = [
    { name: 'Doing now', text: doingNow(world, raid) },
    { name: 'Why', text: raid['record'] as string, ...(why && { why }) },
    askRow(raid),
    lawRow(world, raid),
    kinRow(world, raid),
    lordRowOf(world, raid),
  ].filter((r): r is Row => !!r);
  return {
    raid: id,
    title: `Raiders of ${home}`,
    who: `${raid['count'] as number} ${warlike(raid) ? 'armed' : 'hungry'} folk of ${home}${what}.`,
    rows,
    lines: linesOf(world, raid, lineOf),
  };
}

/** "Raided us twice, last on ...": each neighbour that has, for its line on the Region sheet. */
export function raidedView(world: WorldState): RaidedView[] {
  const told = raidsOf(world).filter((r) => r['line']);
  const places = [...new Set(told.map((r) => r['neighbour'] as string))];
  return places.map((place) => {
    const raids = told.filter((r) => r['neighbour'] === place);
    const last = raids.at(-1)!;
    const n = raids.length;
    const times = n === 1 ? 'once, on' : `${n === 2 ? 'twice' : `${n} times`}, last on`;
    const now = raidersOf(world, last).some((r) =>
      ['camp', 'in', 'off'].includes(r['state'] as string),
    );
    const year = Math.floor(
      (last['at'] as number) /
        (TICKS_PER_DAY * content.calendar.daysPerMonth * content.calendar.monthsPerYear),
    );
    return {
      place,
      text:
        `Raided us ${times} ${date(last['at'] as number)}, Year ${year + 1}.` +
        ` ${over(last) && !now ? homeward(world, last) : 'They are here now'}.`,
      why: last['line'] as number,
    };
  });
}
