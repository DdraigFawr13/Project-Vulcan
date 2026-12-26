// What a card's choice costs today (V-429, V-430): the words that fill `{price}`, `{keep}` and
// `{who}` in its plates, from the valley's own numbers. A price says how much of what is held an
// ask takes (food in days of eating); who would go along with a law is each grown-up's answer by
// `weigh` now, up to three by name and then a count, and is a guess, since minds change. For the
// Militia law only those fit to keep arms are counted. Templates are content (`cards.words`).
import {
  countWord,
  list,
  type CardWordsDef,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { gapWords, wallNeed } from '../below/index.ts';
import { halfOf, heldGoods } from '../asks/index.ts';
import { fitForArms, inMilitia, MILITIA } from '../defence/index.ts';
import { alive } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { foodDays, haveOf } from '../goods/index.ts';
import { settleNeed } from '../host/index.ts';
import { cupsHeld } from '../inn/index.ts';
import { answered, lawDef, settingOf, weigh, type Answer } from '../law/index.ts';
import { readingOf, speakerOf, TRIBUTE } from '../raid/index.ts';
import { keptBooks } from '../teach/index.ts';
import { fillCard } from './words.ts';

/** More than this many are counted, not named. */
const NAMED = 3;

/** How much of `good` the valley holds: ale as cups in its casks. */
export const heldOf = (world: WorldState, content: EngineContent, good: string): number =>
  good === content.tavern.stock ? cupsHeld(world) : haveOf(world, content, good);

/** What the valley holds of what ask `a` wants. */
const heldFor = (world: WorldState, content: EngineContent, a: EntityRow): number =>
  a['good'] === 'book' ? keptBooks(world).length : heldGoods(world, content, a['good'] as string);

/** What a bed for `n` guests costs: the food they eat, and the days the store has left with them. */
export function bedPrice(world: WorldState, content: EngineContent, n: number): string {
  const mouths = alive(world).length;
  return fillCard(content.cards.words.bed, {
    eats: String(content.strangers.draw.eat * n),
    days: String(foodDays(world, content, mouths).days),
    left: String(foodDays(world, content, mouths + n).days),
  });
}

/** What walling up every open cave costs: its gaps, and the stone of what is held. */
export function wallPrice(world: WorldState, content: EngineContent) {
  const { gaps, caves, stone } = wallNeed(world, content);
  const have = haveOf(world, content, content.below.wall.item);
  const { held, short, lack } = content.cards.words;
  const words = have >= stone ? held : have ? short : lack;
  return {
    gaps: gapWords(gaps, caves),
    price: fillCard(words, { count: String(stone), have: String(have) }),
  };
}

/** What settling every grave the dead rose from takes, of what is held (P8 Slice 7). */
export function gravePrice(world: WorldState, content: EngineContent, how: 'burn' | 'cairn') {
  const { need, have } = settleNeed(world, content, how);
  const { held, short, lack } = content.cards.words;
  const words = have >= need ? held : have ? short : lack;
  return fillCard(words, { count: String(need), have: String(have) });
}

/** What giving ask `a`, or `half` of it, costs. */
export function priceOf(
  world: WorldState,
  content: EngineContent,
  a: EntityRow,
  half = false,
): string {
  const { words } = content.cards;
  if (a['tool']) return words.make;
  const count = half ? halfOf(a) : (a['count'] as number);
  const have = heldFor(world, content, a);
  const fields = { count: String(count), have: String(have) };
  if (have < count) return fillCard(have ? words.short : words.lack, fields);
  if (a['good'] !== 'food') return fillCard(words.held, fields);
  const { days } = foodDays(world, content, alive(world).length);
  const left = Math.floor((days * (have - count)) / have);
  return fillCard(words.food, { ...fields, days: String(days), left: String(left) });
}

/** What is kept when ask `a` is let go ("We keep all 22."); '' with none to keep. */
export function keepOf(world: WorldState, content: EngineContent, a: EntityRow): string {
  const have = a['tool'] || a['good'] === 'guest' ? 0 : heldFor(world, content, a);
  const { keep, keepOne } = content.cards.words;
  return have ? fillCard(have === 1 ? keepOne : keep, { have: String(have) }) : '';
}

/** Up to three by name, else how many. */
const namesOr = (content: EngineContent, names: readonly string[]): string =>
  names.length > NAMED ? countWord(content, names.length) : list(names);

/** Who keeps arms for the valley now, or that nobody does. */
export function armedNow(world: WorldState, content: EngineContent): string {
  const names = alive(world)
    .filter((p) => inMilitia(world, content, p))
    .map((p) => p['name'] as string);
  const { armed, unarmed } = content.cards.words;
  return names.length ? fillCard(armed, { names: namesOr(content, names) }) : unarmed;
}

/** Who would go along with law `id` at `setting` today, as a guess: '' where nobody would weigh it. */
export function whoWould(
  world: WorldState,
  content: EngineContent,
  id: string,
  setting: string,
): string {
  const s = lawDef(content, id)?.settings.find((x) => x.id === setting);
  if (!s || !answered(content, id, s)) return '';
  const arms = id === MILITIA;
  const who = arms ? content.cards.words.arms : content.cards.words.who;
  const by: Record<Answer, string[]> = { obeys: [], grumbles: [], refuses: [] };
  const asked = alive(world).filter((p) =>
    arms ? fitForArms(world, content, p) : grown(world, content, p),
  );
  for (const p of asked) {
    const { answer } = weigh(world, content, p.id, s);
    // Under The willing, nobody who grumbles keeps arms.
    const as = answer === 'grumbles' && s.militia === 'willing' ? 'refuses' : answer;
    by[as].push(p['name'] as string);
  }
  const parts = sidesOf(who, by, (names) =>
    names.length === asked.length && names.length > 1 ? who.all : namesOr(content, names),
  );
  return parts.length ? `${who.start} ${parts.join('; ')}.` : '';
}

/** What whoever speaks for the valley would answer raiders with the Tribute law at `setting`, else
 * as it stands (P8 Slice 5): the law's answer, or their own mind where they would refuse it. */
export function voiceOf(world: WorldState, content: EngineContent, setting?: string): string {
  const p = speakerOf(world, content);
  const s = setting
    ? lawDef(content, TRIBUTE)!.settings.find((x) => x.id === setting)!
    : settingOf(world, content, TRIBUTE);
  if (!p) return '';
  const answer = content.raids.words[`would.${readingOf(world, content, p, s)}`]!;
  return fillCard(content.cards.words.voice, { elder: p['name'] as string, answer });
}

/** Each side with anyone on it, in the words of its answer. */
const sidesOf = (
  who: CardWordsDef['who'],
  by: Readonly<Record<Answer, string[]>>,
  named: (names: readonly string[]) => string,
): string[] =>
  (['obeys', 'grumbles', 'refuses'] as const)
    .filter((k) => by[k].length)
    .map((k) => fillCard(who[k], { names: named(by[k]) }));
