// The people as the page shows them (P2.1): each person's row with its skill and trait rows,
// put into words from content. A pure read of the world, like views.ts.
import { content } from '../content/index.ts';
import {
  bynameOf,
  clockAt,
  declinedLine,
  giftOf,
  levelOf,
  moodOf,
  needOf,
  progressOf,
  TICKS_PER_DAY,
  toolWaits,
  type EntityRow,
  type WorldState,
  underAge,
} from '../engine/index.ts';
import { lowestNeed, needsYou } from './bandview.ts';
import { coatOf, wearingRows } from './clothesview.ts';
import { feedsOf } from './comfort.ts';
import { healthOf } from './healthview.ts';
import { doingOf, nowOf } from './doing.ts';
import { dressesOf } from './dress.ts';
import { marksOf } from './faces.ts';
import { lawOfWalker } from './law.ts';
import { memoriesView, thoughtView } from './memoryview.ts';
import { selfView } from './selfview.ts';
import { darkView } from './darkview.ts';
import { talesView } from './taleview.ts';
import { personTools } from './items.ts';
import { keptView } from './keptview.ts';
import { castGlint } from './magicmarks.ts';
import { seenOf } from './seen.ts';
import type { NeedView, PersonView, WalkerView } from './protocol.ts';
import { jobShown } from './jobrows.ts';
import { homeOf, strangerOf } from './strangers.ts';
import { tiesView } from './tiesview.ts';
import { personWays } from './waysview.ts';
import { giftView } from './giftview.ts';
import { takenRow, takenView } from './takenview.ts';
import { scoutingWords } from './trips.ts';

const nameOf = (list: readonly { id: string; name: string }[], id: string): string =>
  list.find((x) => x.id === id)?.name ?? id;

/** Every person in the world, in id order; `place` names the valley for the arrival screen. */
export function peopleOf(world: WorldState): PersonView[] {
  const year = clockAt(world.tick, content.calendar).year;
  const skills = world.entities['skill'] ?? [];
  const traits = world.entities['trait'] ?? [];
  const { band } = content;
  const dresses = dressesOf(world.entities['person'] ?? []);
  const marks = marksOf(world, world.entities['person'] ?? []);
  return faces(world).map((p) => {
    const own = band.skills.flatMap((id) => {
      const row = skills.find((s) => s['person'] === p.id && s['skill'] === id);
      if (!row) return [];
      const [level, potential] = [row['level'] as number, row['potential'] as number];
      return [{ id, name: nameOf(content.abilities, id), level, potential }];
    });
    const byname = bynameOf(world, p.id)?.['word'] as string | undefined;
    return {
      id: p.id,
      name: p['name'] as string,
      ...(byname && { byname }),
      race: p['race'] as string,
      raceName: nameOf(content.races, p['race'] as string),
      cultureName: nameOf(content.cultures, p['culture'] as string),
      age: year - (p['born'] as number),
      sex: p['sex'] as string,
      home: p['home'] as string,
      homeDays: p['homeDays'] as number,
      homeDir: p['homeDir'] as string,
      trade: nameOf(content.abilities, p['trade'] as string),
      skills: own,
      known: p['known'] ? nameOf(content.abilities, p['known'] as string) : '',
      // Best first: by level, then potential; the list order breaks ties (the trade's rule).
      best: [...own].sort((a, b) => b.level - a.level || b.potential - a.potential).slice(0, 3),
      able: band.must.filter((m) => own.some((s) => s.id === m && s.level >= band.able)),
      traits: [
        ...traits
          .filter((t) => t['person'] === p.id)
          .map((t) => {
            const def = content.traits.find((d) => d.id === t['trait']);
            return { name: def?.name ?? String(t['trait']), description: def?.description ?? '' };
          }),
        ...orientationOf(world, p),
      ],
      look: {
        hair: p['hair'] as string,
        hairColour: p['hairColour'] as string,
        dress: dresses.get(p.id)!,
        ...(marks.has(p.id) && { mark: marks.get(p.id)! }),
      },
      x: p['x'] as number,
      y: p['y'] as number,
      z: p['z'] as number,
      arrived: p['arrived'] as number,
      status: p['status'] as string,
      ...withTaken(takenView(world, p)),
    };
  });
}

/** Whom they are drawn to (P6.1), shown as a trait once the family system has drawn it and they
 * are old enough to court (V-401). */
function orientationOf(world: WorldState, p: EntityRow): { name: string; description: string }[] {
  const def = content.family.orientations.find((o) => o.id === p['orientation']);
  if (!def || underAge(world, content, p)) return [];
  return [{ name: (p['sex'] === 'f' && def.woman) || def.name, description: def.description }];
}

/** Everyone, again, when anyone came, stayed or left (or was first drawn, P6.1) or the year turned
 * since the last call; else none. */
export function peopleFeed() {
  let sent = '';
  return {
    next(world: WorldState): PersonView[] | undefined {
      const who = JSON.stringify([
        // Everyone is a year older, and a child a little taller (8U Slice 3).
        clockAt(world.tick, content.calendar).year,
        (world.entities['person'] ?? []).map((p) => [
          ...[p.id, p['status'], p['orientation'], underAge(world, content, p)],
          takenRow(world, p)?.id ?? 0,
        ]),
      ]);
      if (who === sent) return undefined;
      sent = who;
      return peopleOf(world);
    },
  };
}

/** Everyone the page shows: the colony and strangers coming or waiting, not those who left. */
const shown = (world: WorldState): EntityRow[] =>
  (world.entities['person'] ?? []).filter((p) => p['status'] !== 'gone');

/** The strip's faces: those shown, and one taken by the Fair Folk until home or mourned. */
const faces = (world: WorldState): EntityRow[] =>
  (world.entities['person'] ?? []).filter(
    (p) => p['status'] !== 'gone' || takenRow(world, p) !== undefined,
  );

const withTaken = (taken: PersonView['taken']) => (taken ? { taken } : {});

/** On a day someone cast, their Rest row names spells among what moved it (P7 Slice 5, V-338). */
function restWords(world: WorldState, p: EntityRow): string | undefined {
  const g = giftOf(world, p.id);
  const today = Math.floor(world.tick / TICKS_PER_DAY);
  return g && g['castDay'] === today && g['uses'] ? content.gift.sheet.restSpells : undefined;
}

/** The figure's tag (V-391), the lowest lasting need under its line, one
 * that has alerted before any other, and why they need the player,
 * if they do (8U Slice 3). */
function askingOf(
  world: WorldState,
  p: EntityRow,
  health: WalkerView['health'],
): Pick<WalkerView, 'tag' | 'needsYou'> {
  const tag = lowestNeed(world, p, true) ?? lowestNeed(world, p);
  const word = needsYou(world, p, health?.badge);
  return { ...(tag && { tag }), ...(word && { needsYou: word }) };
}

/** `v` of the needs' and moods' scale, as a per cent. */
const share = (v: number) => Math.round((v * 100) / content.life.scale);

function moodBar(world: WorldState, p: EntityRow): NeedView {
  const { life } = content;
  const row = moodOf(world, p.id);
  // Under the second word (Steady) the mood reads as a warning.
  const lowAt = life.mood[1]?.at ?? 0;
  return {
    name: 'Mood',
    share: share((row?.['value'] as number) ?? 0),
    line: share(lowAt),
    word: (row?.['word'] as string) ?? '',
    low: ((row?.['value'] as number) ?? 0) < lowAt,
    ...(row?.['word'] === life.alerts.miserable && { worst: true as const }),
    why: (row?.['line'] as number) ?? 0,
  };
}

/** A person's mood and needs as bars. */
function barsOf(world: WorldState, p: EntityRow): { mood: NeedView; needs: NeedView[] } {
  const { life } = content;
  const needs = life.needs.map((def) => {
    const row = needOf(world, p.id, def.id);
    const value = (row?.['value'] as number) ?? 0;
    const low = row?.['low'] === 1;
    const feeds = def.id === 'rest' ? restWords(world, p) : feedsOf(world, p, def.id);
    return {
      name: def.name,
      share: share(value),
      line: share(def.low),
      word: low ? def.lowWord : def.okWord,
      low,
      why: (row?.['line'] as number) ?? 0,
      ...(feeds && { feeds }),
    };
  });
  return { mood: moodBar(world, p), needs };
}

/** Where everyone stands this tick (P2.3), with their needs (P2.2), for every snapshot. */
export const walkersOf = (world: WorldState): WalkerView[] =>
  shown(world).map((p) => walkerOf(world, p, healthOf(world, p)));

const walkerOf = (world: WorldState, p: EntityRow, health: WalkerView['health']): WalkerView => ({
  id: p.id,
  x: p['x'] as number,
  y: p['y'] as number,
  z: p['z'] as number,
  ...barsOf(world, p),
  ...askingOf(world, p, health),
  doing: doingOf(p),
  now: nowOf(world, p),
  ...wearingOf(world, p),
  ...(health && { health }),
  memories: memoriesView(world, p),
  ...talesView(world, p),
  ...selfView(world, p),
  thought: thoughtView(world, p),
  ...lawOfWalker(world, p),
  tools: personTools(world, p.id),
  ...keptView(world, p),
  ...castGlint(world, p),
  ...seenOf(world, p),
  skills: skillsOf(world, p),
  ...withHome(homeOf(world, p), strangerOf(world, p)),
  ...tiesView(world, p),
  ...personWays(world, p),
  ...giftView(world, p),
  ...darkView(world, p),
  // Rows appear once their station exists (V-071).
  work: content.work.priority.jobs
    .filter((job) => jobShown(world, job))
    .map((job) => {
      const level = levelOf(world, content, p.id, job);
      const declined = declinedLine(world, p.id, job);
      const waits = toolWaits(world, content, job);
      // The Scouting row says who is out, or when the last trip came home (6W Slice 6).
      const about = job === content.work.scout.job ? scoutingWords(world) : undefined;
      const skill = content.jobs.find((j) => j.id === job)?.skill;
      return {
        job,
        name: nameOf(content.jobs, job),
        ...(skill && { skill }),
        level,
        word: content.work.priority.words[level - 1] ?? '',
        ...(declined !== undefined && { declined }),
        ...(waits && { waits }),
        ...(about && { about }),
      };
    }),
});

const withHome = (home: WalkerView['home'], stranger: WalkerView['stranger']) => ({
  ...(home && { home }),
  ...(stranger && { stranger }),
});

/** What a person wears, a row per garment (V-092, V-134); see clothesview.ts. */
const wearingOf = (world: WorldState, p: EntityRow): Pick<WalkerView, 'wearing' | 'coat'> => {
  const wearing = wearingRows(world, p);
  const coat = coatOf(world, p);
  return { ...(wearing.length && { wearing }), ...(coat && { coat }) };
};

/** A person's skills with practice towards the next level (P2.5). */
function skillsOf(world: WorldState, p: EntityRow): WalkerView['skills'] {
  return (world.entities['skill'] ?? [])
    .filter((s) => s['person'] === p.id)
    .map((s) => {
      const [done, needed] = progressOf(content, s);
      const id = s['skill'] as string;
      return {
        id,
        name: nameOf(content.abilities, id),
        level: s['level'] as number,
        potential: s['potential'] as number,
        practice: Math.min(99, Math.floor((done * 100) / needed)),
      };
    });
}
