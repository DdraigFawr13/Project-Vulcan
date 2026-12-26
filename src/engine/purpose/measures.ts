// What each aim reads (Phase 8P Slice 5, V-418): the count now, the count it is for, whether the
// valley's state calls for it (`open`), whether it is met, and the lines that state came from. An
// aim is offered only when its lever could still do something: herbs in the months they grow, an ask
// for what lies in store, masters free to take a pupil, a tavern once one may be planned.
import { builtHome, harvestHome, housesOf } from '../build/index.ts';
import { TICKS_PER_DAY } from '../core/index.ts';
import type {
  AimKindDef,
  AimMeasure,
  EngineContent,
  EntityRow,
  WorldState,
} from '../core/index.ts';
import { canRack } from '../crafts/index.ts';
import { alive, tableOf, ofPerson } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import {
  asksOf,
  daysToHarvest,
  fitsAsk,
  foodDays,
  foodGoneLine,
  haveOf,
  itemsOf,
  madeForOther,
  rackedCount,
  stockOf,
} from '../goods/index.ts';
import { tavernOf } from '../inn/index.ts';
import { stageOf } from '../town/index.ts';
import { freeBeds } from '../band/index.ts';
import { apprenticesOf } from '../teach/index.ts';

export interface Reading {
  n: number;
  of: number;
  /** The valley's state calls for it, and its lever can still work. */
  open: boolean;
  met: boolean;
  cites: number[];
  /** The ask it is for. */
  ask?: EntityRow;
  /** What it asks for was broken since it was taken, so it can no longer be met. */
  broke?: boolean;
  /** Beasts that came for someone: last season when offered, since when taken. */
  bites?: number;
}

/** What a taken aim is read against: its own row. */
export interface Taken {
  line: number;
  of: number;
  ask: number;
}

interface Args {
  world: WorldState;
  content: EngineContent;
  def: AimKindDef;
  taken?: Taken | undefined;
}

export const seasonDays = (content: EngineContent): number =>
  (content.calendar.daysPerMonth * content.calendar.monthsPerYear) /
  content.calendar.seasons.length;

/** The lines of kind `type` after line `since`: those the annals kept, then the ledger's own. */
function linesAfter(world: WorldState, type: string, since: number): number[] {
  const ids = new Set<number>();
  for (const r of tableOf(world, 'annalLine'))
    if (r['type'] === type && (r['event'] as number) > since) ids.add(r['event'] as number);
  for (const e of world.log) if (e.type === type && e.id > since) ids.add(e.id);
  return [...ids];
}

/** The line a stock's level was last set on, if it was. */
const stockLine = (world: WorldState, good: string): number[] =>
  [(stockOf(world, good)?.['line'] as number | undefined) ?? 0].filter((l) => l > 0);

/** What lies in store of its good, for the count it asks. */
function stock({ world, content, def, taken }: Args): Reading {
  const good = def.good!;
  const of = taken?.of ?? def.target;
  const n = haveOf(world, content, good);
  const open = def.under === undefined ? n < of : n <= def.under;
  return { n, of, open, met: n >= of, cites: stockLine(world, good) };
}

/** Days of food left: open under `food` days, but not with less than a day's, which would run out
 * at once; met while there is food and it has never run out
 * since the aim was taken. */
function store({ world, content, def, taken }: Args): Reading {
  const { food, days } = foodDays(world, content, alive(world).length);
  const gone = foodGoneLine(world);
  const broke = !!taken && gone > taken.line;
  return {
    ...{
      n: days,
      of: def.target,
      open: days > 0 && days < def.food!,
      met: !!taken && !broke && food > 0,
    },
    ...{ broke, cites: [gone].filter((l) => l > (taken?.line ?? 0)) },
  };
}

/** People with no home of their own standing; open while none is being built. */
function homes({ world }: Args): Reading {
  const without = alive(world).filter((p) => !builtHome(world, p.id));
  const building = housesOf(world).some(
    (h) => !h['of'] && !h['inn'] && h['state'] !== 'built' && h['state'] !== 'sent',
  );
  return {
    n: without.length,
    of: 0,
    open: without.length > 0 && !building,
    met: !without.length,
    cites: without.slice(0, 1).map((p) => p['arrived'] as number),
  };
}

/** How many free things in the valley fit ask `a`, but those made for another. */
function fits(world: WorldState, content: EngineContent, a: EntityRow): number {
  return itemsOf(world)
    .filter((i) => !i['holder'] && !i['state'] && fitsAsk(content, a, i))
    .filter((i) => !madeForOther(world, a, i))
    .reduce((n, i) => n + ((i['count'] as number) || 1), 0);
}

/** Whether its day falls before the season ends (the shrine's: at the next harvest home). */
function inTime(world: WorldState, content: EngineContent, a: EntityRow): boolean {
  const season = seasonDays(content);
  const due = a['due'] as number;
  if (due) return due - world.tick <= season * TICKS_PER_DAY;
  return daysToHarvest(world, content) + content.calendar.daysPerMonth <= season;
}

/** A village's or the shrine's open ask for what the valley has, with its day this season. */
function ask({ world, content, taken }: Args): Reading {
  const a = taken
    ? asksOf(world).find((x) => x.id === taken.ask)
    : asksOf(world).find(
        (x) =>
          x['state'] === 'open' &&
          ['neighbour', 'faith'].includes(x['source'] as string) &&
          inTime(world, content, x) &&
          fits(world, content, x) >= (x['count'] as number),
      );
  if (!a) return { n: 0, of: 1, open: false, met: false, cites: [] };
  return {
    // Given, what was set apart has gone.
    n: (a['state'] === 'done' ? a['count'] : a['got']) as number,
    of: a['count'] as number,
    open: a['state'] === 'open',
    met: a['state'] === 'done',
    cites: [a['line'] as number],
    ask: a,
  };
}

/** Beds free with food in store; taken, the newcomers who came since and live here now. */
function beds({ world, content, def, taken }: Args): Reading {
  if (taken) {
    const came = alive(world).filter(
      (p) => (p['arrived'] as number) > taken.line && !p['bornLine'],
    );
    const cites = came.map((p) => p['arrived'] as number);
    return { n: came.length, of: def.target, open: true, met: came.length >= def.target, cites };
  }
  const n = freeBeds(world, content).beds;
  const { days } = foodDays(world, content, alive(world).length);
  const open = n >= (def.under ?? 1) && days >= (def.food ?? 0);
  return { n, of: def.target, open, met: false, cites: [] };
}

/** Open once the first harvest home is eaten, for no tavern is planned before it. */
function tavern({ world, content, def }: Args): Reading {
  const stage = stageOf(world, content);
  const stands = !!tavernOf(world);
  const n = stands ? 1 : 0;
  const cites = stage.line ? [stage.line] : [];
  return {
    n,
    of: def.target,
    open: stage.index > 0 && !stands && !!harvestHome(world),
    met: stands,
    cites,
  };
}

/** Learners now, for half the grown-ups; open while masters with no pupil could make it up. */
function pupil({ world, content, taken }: Args): Reading {
  const bonds = apprenticesOf(world).filter((a) => !a['ended']);
  const adults = alive(world).filter((p) => grown(world, content, p));
  const of = taken?.of ?? Math.max(1, Math.floor(adults.length / 2));
  const free = adults.filter(
    (p) =>
      !bonds.some((b) => b['master'] === p.id || b['learner'] === p.id) &&
      ofPerson(world, 'skill', p.id).some((s) => (s['level'] as number) >= content.teach.master),
  );
  const n = bonds.length;
  const open = n < of && n + free.length >= of;
  return { n, of, open, met: n >= of, cites: bonds.slice(-1).map((b) => b['line'] as number) };
}

/** Ore of its `seam` found and none smelted yet. */
function iron(args: Args): Reading {
  const seam = args.world.map.places.find(
    (p) => p.kind === 'seam' && p.line > 0 && p.what === args.def.seam,
  );
  const read = stock(args);
  return { ...read, open: !!seam && !read.n, cites: seam ? [seam.line] : [] };
}

/** Beasts that came for someone last season, or since the aim was taken; open only while the spears
 * it asks are racked or can be made. */
function arms({ world, content, def, taken }: Args): Reading {
  const seasons = tableOf(world, 'annal').filter((a) => a['kind'] === 'season');
  const since = taken?.line ?? ((seasons.at(-1)?.['line'] as number | undefined) || 0);
  const cites = linesAfter(world, 'wild.attacked', since);
  const n = rackedCount(world, content, def.good!);
  const met = n >= def.target && !cites.length;
  const open = cites.length > 0 && canRack(world, content, def.good!, def.target);
  return { n, of: def.target, open, met, cites, bites: cites.length };
}

const MEASURES: Record<AimMeasure, (a: Args) => Reading> = {
  ...{ stock, store, homes, ask, beds, tavern, pupil, iron, arms },
};

/** What aim `def` reads now: against its own row once `taken`. */
export const readingOf = (
  world: WorldState,
  content: EngineContent,
  def: AimKindDef,
  taken?: Taken,
): Reading => MEASURES[def.measure]({ world, content, def, taken });
