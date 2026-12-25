// The promise and the aims as the pages read them (Phase 8P Slice 5, V-418): the card that asks,
// what a law would break, how the promise stands and the aim taken or on offer.
import {
  dayMonth,
  TICKS_PER_DAY,
  type EngineContent,
  type SimEvent,
  type WorldState,
} from '../core/index.ts';
import { alive, personName } from '../entity/index.ts';
import { settingOf } from '../law/index.ts';
import { valleyOf } from '../region/index.ts';
import { grown } from '../family/index.ts';
import { aimName, aimWords, nowWords, offersOf } from './aims.ts';
import { askedPromises } from './draw.ts';
import { stillBroken, tallyWords } from './judge.ts';
import { brokenHow, mayPromise, yearStart } from './promise.ts';
import { aimDef, aimRow, fill, promiseDef, promiseRow } from './tables.ts';

const yearTicks = (content: EngineContent): number =>
  content.calendar.daysPerMonth * content.calendar.monthsPerYear * TICKS_PER_DAY;

export interface PromiseCard {
  kicker: string;
  title: string;
  body: string;
  /** The lines it came from: each asker's coming. */
  lines: number[];
  plates: { id: string; name: string; cost: string; person: number }[];
  none: { name: string; cost: string };
}

/** The founders' card, while the promise can still be made. */
export function promiseCard(world: WorldState, content: EngineContent): PromiseCard | undefined {
  if (!mayPromise(world, content)) return undefined;
  const asked = askedPromises(world, content);
  if (!asked.length) return undefined;
  const { card } = content.purpose.promise;
  const counts = content.annals.counts;
  const of = alive(world).filter((p) => grown(world, content, p)).length;
  const words = {
    place: valleyOf(world.seed, content)?.valley.name ?? 'the valley',
    count: counts[asked.length] ?? asked.length,
    of: counts[of] ?? of,
  };
  return {
    kicker: fill(card.kicker, words),
    title: card.title,
    body: fill(card.body, words),
    lines: [...new Set(asked.map((a) => a.by['arrived'] as number))].filter((l) => l > 0),
    plates: asked.map((a) => ({
      id: a.def.id,
      name: `“${a.def.name}.”`,
      cost: `${a.by['name'] as string}, ${a.why}. ${a.def.says}`,
      person: a.by.id,
    })),
    none: card.none,
  };
}

/** Who was promised what, if setting `law` to `setting` now would break it: it does not stand so
 * already, and the promise is not yet broken this year, for a second breach costs nothing. */
export function wouldBreak(
  world: WorldState,
  content: EngineContent,
  law: string,
  setting: string,
): { asker: string; promise: string } | undefined {
  const row = promiseRow(world);
  if (!row) return undefined;
  const def = promiseDef(content, row);
  if (!def.breaks[law]?.includes(setting)) return undefined;
  if (settingOf(world, content, law).id === setting) return undefined;
  if (brokenHow(world, content, row)) return undefined;
  return { asker: personName(world, row['by']), promise: def.name };
}

export interface PromiseNow {
  promise: string;
  asker: string;
  /** Who holds the valley to it now, when not the asker: a name, or '' for the chronicle. */
  holder?: string;
  /** "eight fell sick, and none was sent away", or how it was broken. */
  so: string;
  broken: boolean;
  /** Law still to be set the day a lord claims the valley. */
  waits: boolean;
  if: string;
  judged: string;
  kept: number;
  lines: number[];
}

/** The promise as it stands this year. */
export function promiseNow(world: WorldState, content: EngineContent): PromiseNow | undefined {
  const row = promiseRow(world);
  if (!row) return undefined;
  const def = promiseDef(content, row);
  const began = yearStart(content, world.tick);
  const how = brokenHow(world, content, row) || stillBroken(world, content, row);
  const lines = [row['line'], row[how ? 'broken' : 'last'], row['judged']] as number[];
  return {
    promise: def.name,
    asker: personName(world, row['by']),
    ...(row['holder'] !== row['by'] && { holder: personName(world, row['holder']) }),
    so: how || tallyWords(content, row),
    broken: !!how,
    waits: !!row['waits'],
    if: def.if,
    judged: dayMonth(content.calendar, began + yearTicks(content)),
    kept: row['kept'] as number,
    lines: [...new Set(lines)].filter((l) => l > 0),
  };
}

export interface AimOffer {
  id: string;
  name: string;
  why: string;
  says: string;
  art: string;
  lines: number[];
}

export interface AimNow extends AimOffer {
  now: string;
  /** Its last day, and the day it was taken. */
  until: string;
  since: string;
  back: string;
}

/** The aims on offer now, with the season and the last day they wait. */
export function aimOffers(world: WorldState, content: EngineContent): AimOffer[] {
  const season = world.systems['purpose']?.['season'] ?? 0;
  return offersOf(world, content).map((o) => ({
    id: o.def.id,
    name: aimWords(world, content, o.def.name, o),
    why: aimWords(world, content, o.def.why, o),
    says: aimWords(world, content, o.def.says, o),
    art: o.def.art,
    lines: [...new Set([o.cite, season])].filter((l) => l > 0),
  }));
}

/** The aim taken, as it stands now. */
export function aimNow(world: WorldState, content: EngineContent): AimNow | undefined {
  const row = aimRow(world);
  if (!row) return undefined;
  const def = aimDef(content, row['kind']);
  return {
    id: def.id,
    name: aimName(world, content, row),
    why: '',
    now: nowWords(world, content, row),
    until: dayMonth(content.calendar, (row['until'] as number) - TICKS_PER_DAY),
    since: dayMonth(content.calendar, row['at'] as number),
    says: fill(def.says, { of: row['of'] as number }),
    back: def.back,
    art: def.art,
    lines: [row['line'] as number],
  };
}

/** The last judgement's line, for the year's recap, while the ledger holds its words. */
export const judgedLine = (world: WorldState): SimEvent | undefined => {
  const id = promiseRow(world)?.['judged'] as number | undefined;
  return id ? world.log.find((e) => e.id === id) : undefined;
};
