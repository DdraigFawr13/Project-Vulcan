// Draws the band that arrives (P2.1): five people from the valley's neighbouring settlements, each
// with a culture's given name, an age, attributes from their race, traits, and skills with a fixed
// potential. Pure: every draw comes from the stream it is given.
import { COURTING_AGE, type BandDef, type EngineContent, type RngStream } from '../core/index.ts';
import { clamp, dice } from '../core/index.ts';

export interface Home {
  /** The settlement, '' when the world has no region (a plain seed). */
  name: string;
  /** The culture's id. */
  culture: string;
  days: number;
  dir: string;
}

export interface Person {
  name: string;
  sex: string;
  race: string;
  culture: string;
  home: Home;
  age: number;
  attributes: Record<string, number>;
  /** Level and potential by skill, in `band.skills` order. */
  skills: Record<string, { level: number; potential: number }>;
  traits: string[];
  trade: string;
  hair: string;
  hairColour: string;
  clothes: string;
}

const VOWELS = /[aeiouy]/i;

/** Joins name parts so a doubled letter at the seam stays doubled, not tripled ("Gunn" + "nar"). */
function join(start: string, end: string): string {
  return start && end && start.at(-1)!.toLowerCase() === end[0]!.toLowerCase()
    ? start + end.slice(1)
    : start + end;
}

/** Three consonants in a row read badly ("Strl"); a name with them is drawn again. */
function awkward(name: string): boolean {
  let run = 0;
  for (const ch of name) {
    run = VOWELS.test(ch) ? 0 : run + 1;
    if (run >= 3) return true;
  }
  return false;
}

export function givenName(
  rng: RngStream,
  content: EngineContent,
  culture: string,
  sex: string,
): string {
  return nameFrom(rng, content.cultures.find((c) => c.id === culture)!.names, sex);
}

/** A given name from a people's name lists (`CultureDef['names']`): a whole one of the sex where
 * the lists hold them, else a start and an end joined. */
export function nameFrom(
  rng: RngStream,
  names: EngineContent['cultures'][number]['names'],
  sex: string,
): string {
  const whole = names.givenNames?.[sex];
  if (whole?.length) return rng.pick(whole);
  let name = '';
  for (let k = 0; k < 6; k += 1) {
    const start = rng.pick(names.givenStarts);
    const end = rng.pick(names.givenEnds);
    name = join(start, end);
    // A lone consonant after a consonant ("Modk") reads as badly as three in a row.
    const stray = end.length === 1 && !VOWELS.test(end) && !VOWELS.test(start.at(-1) ?? 'a');
    if (!awkward(name) && !stray) break;
  }
  return name;
}

/** The best skill now; a tie goes to the higher potential, then to the skill listed first. */
export function tradeOf(band: BandDef, skills: Person['skills']): string {
  let best = band.skills[0]!;
  for (const id of band.skills) {
    const a = skills[id]!;
    const b = skills[best]!;
    if (a.level > b.level || (a.level === b.level && a.potential > b.potential)) best = id;
  }
  return best;
}

/** A skill's potential from the attributes it is learned by, plus two dice. */
export function potentialOf(
  rng: RngStream,
  content: EngineContent,
  attributes: Record<string, number>,
  id: string,
): number {
  const { band } = content;
  const learn = content.abilities.find((a) => a.id === id)!.learnAttributes;
  const aptitude = Math.round(learn.reduce((t, k) => t + attributes[k]!, 0) / learn.length);
  return clamp(
    aptitude + band.potentialOffset + dice(rng, 2),
    band.potential[0]!,
    band.potential[1]!,
  );
}

/** `band.traits` traits by weight, none excluding another. */
export function drawTraits(rng: RngStream, content: EngineContent): string[] {
  const traits: string[] = [];
  for (let k = 0; k < content.band.traits; k += 1) {
    const free = content.traits.filter(
      (t) =>
        !traits.includes(t.id) &&
        !traits.some((o) => t.excludes.includes(o)) &&
        !content.traits.find((o) => traits.includes(o.id) && o.excludes.includes(t.id)),
    );
    if (free.length === 0) break;
    traits.push(rng.weighted(free.map((t) => [t.id, t.weight] as const)));
  }
  return traits;
}

function drawPerson(
  rng: RngStream,
  content: EngineContent,
  homes: readonly Home[],
  least = 0,
): Person {
  const { band } = content;
  const home = rng.weighted(
    homes.map((h) => [h, Math.max(1, Math.floor(60 / Math.max(1, h.days)))] as const),
  );
  const culture = content.cultures.find((c) => c.id === home.culture)!;
  const race = content.races.find((r) => r.id === culture.raceId)!;
  const sex = rng.chance(0.5) ? 'f' : 'm';
  const name = givenName(rng, content, culture.id, sex);
  const span = Math.max(
    1,
    Math.floor((race.lifespanYears * band.ageShare) / 100) - race.maturityYears,
  );
  const from = Math.max(band.minAdult, least - race.maturityYears);
  const lived = from + rng.int(Math.max(1, span - from));
  const adult = Math.min(100, Math.floor((lived * 100) / span)); // percent of adult life lived
  const [lo, hi] = race.attributeRange as [number, number];
  const attributes: Record<string, number> = {};
  for (const [id, mean] of Object.entries(race.attributeMeans))
    attributes[id] = clamp(mean + dice(rng, band.attributeDice), lo, hi);
  const skills: Person['skills'] = {};
  for (const id of band.skills) {
    const potential = potentialOf(rng, content, attributes, id);
    const share = band.levelBase + Math.floor((band.levelAdult * adult) / 100);
    const jitter = rng.between(band.levelJitter[0]!, band.levelJitter[1]!);
    skills[id] = { level: Math.round((potential * share * jitter) / 10_000), potential };
  }
  // One skill they made a living by: drawn towards their strongest potentials.
  const picked = rng.weighted(
    band.skills.map((id) => [id, skills[id]!.potential * skills[id]!.potential] as const),
  );
  const floor = band.tradeBase + Math.floor((band.tradeAdult * adult) / 100);
  const s = skills[picked]!;
  s.level = Math.max(s.level, Math.round((s.potential * floor) / 100));
  const traits = drawTraits(rng, content);
  const hair = rng.weighted(Object.entries(band.hairStyles));
  const hairColour = rng.pick(band.hair[race.id]!);
  const clothes = rng.pick(band.clothes[culture.id] ?? band.defaultClothes);
  return {
    ...{ name, sex, race: race.id, culture: culture.id, home, age: race.maturityYears + lived },
    ...{ attributes, skills, traits, trade: tradeOf(band, skills) },
    ...{ hair: hair === 'bald' ? '' : hair, hairColour, clothes },
  };
}

const able = (band: BandDef, people: readonly Person[], skill: string): boolean =>
  people.some((p) => p.skills[skill]!.level >= band.able);

const bothSexes = (people: readonly Person[]): boolean =>
  people.some((p) => p.sex === 'f') && people.some((p) => p.sex === 'm');

/**
 * Draws the band from `homes` (nearer ones more often), with no two given names alike. Whole bands
 * are drawn up to `band.tries` times until it holds a woman and a man and someone is able in every
 * `band.must` skill; if none is,
 * the person with the most potential in a missing skill is trained up to `band.able` instead.
 */
export function drawBand(rng: RngStream, content: EngineContent, homes: readonly Home[]): Person[] {
  const { band } = content;
  let people: Person[] = [];
  for (let attempt = 0; attempt < band.tries; attempt += 1) {
    people = [];
    for (let guard = 0; people.length < band.size && guard < band.size * 20; guard += 1) {
      const p = drawPerson(rng, content, homes);
      if (!people.some((o) => o.name === p.name)) people.push(p);
    }
    if (bothSexes(people) && band.must.every((m) => able(band, people, m))) return people;
  }
  // P6.1: a band always holds a woman and a man; one drawn wholly of one sex swaps its last.
  for (let guard = 0; !bothSexes(people) && guard < 50; guard += 1) {
    const p = drawPerson(rng, content, homes);
    if (p.sex !== people[0]!.sex && !people.some((o) => o.name === p.name))
      people[people.length - 1] = p;
  }
  for (const m of band.must) {
    if (able(band, people, m)) continue;
    const best = people.reduce((a, b) => (b.skills[m]!.potential > a.skills[m]!.potential ? b : a));
    const s = best.skills[m]!;
    s.potential = Math.max(s.potential, band.able);
    s.level = band.able;
    best.trade = tradeOf(band, best.skills);
  }
  return people;
}

/** A stranger from `home` (P5.9), drawn as one of the band is; `sex` when it must be that one
 * (a couple's second), `least` years old at least, and a given name none of `taken` has. */
export function drawStranger(
  rng: RngStream,
  content: EngineContent,
  home: Home,
  taken: readonly string[],
  sex?: string,
  least = 0,
): Person {
  let p = drawPerson(rng, content, [home], least);
  for (let k = 0; k < 20 && (taken.includes(p.name) || (sex && p.sex !== sex)); k += 1)
    p = drawPerson(rng, content, [home], least);
  return p;
}

/** One stranger, or a couple (`strangers.couple` in 100). Both of a couple are old enough to be
 * wed (`COURTING_AGE`, V-401): a first one drawn too young is drawn again.
 * Someone alone is `alone` years old at least. */
export function drawGroup(
  rng: RngStream,
  content: EngineContent,
  home: Home,
  taken: readonly string[],
  alone = 0,
): Person[] {
  const first = drawStranger(rng, content, home, taken, undefined, alone);
  if (rng.int(100) >= content.strangers.couple) return [first];
  const least = COURTING_AGE;
  const a = first.age < least ? drawStranger(rng, content, home, taken, undefined, least) : first;
  const other = a.sex === 'f' ? 'm' : 'f';
  return [a, drawStranger(rng, content, home, [...taken, a.name], other, least)];
}

/** The skill a place is known for and the key that says why: its site kind's, else its culture's
 * first site preference's (strangers.json `known`); none for a place with neither. */
export function knownOf(content: EngineContent, kind: string, culture: string) {
  const k = content.strangers.known;
  const pref = content.cultures.find((c) => c.id === culture)?.sitePreferences[0] ?? '';
  const key = k.kinds[kind] ? kind : k.prefs[pref] ? pref : '';
  return key ? { skill: (k.kinds[kind] ?? k.prefs[pref])!, key } : undefined;
}

/** Raises a newcomer to the skill their home is known for: a level drawn in `known.level`, a
 * potential at least `known.reach` above it, and the trade it makes them (if nothing is higher). */
export function bringKnown(rng: RngStream, content: EngineContent, p: Person, skill: string): void {
  const s = p.skills[skill];
  if (!s) return;
  const { level, reach } = content.strangers.known;
  s.level = rng.between(level[0]!, level[1]!);
  s.potential = Math.max(s.potential, s.level + reach);
  p.trade = tradeOf(content.band, p.skills);
}
