// What you decided (Phase 8P Slice 3, V-395): a season's recap opens with each choice made on a card
// that season, with its weightiest result so far ("Nothing has come of it yet" when none; for Say
// nothing, what followed from the event itself); then, under "Still coming of earlier choices",
// the last season's choices that something new came of. A year's recap opens with every choice of
// the year, each with its weightiest result. Each sentence cites the choice and that result.
import {
  clockAt,
  countWord,
  dayMonth,
  TICKS_PER_DAY,
  type EngineContent,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../core/index.ts';
import { judgedLine } from '../purpose/index.ts';
import { choicesOf, newestSince, type Choice } from '../card/index.ts';
import { recordOf, renderEvent, templatesOf, type Templates } from '../log/index.ts';
import type { SystemContext } from '../sim/index.ts';
import type { Sentence } from './season.ts';
import { fill } from './words.ts';

const templates = new WeakMap<EngineContent, Templates>();

const isLine = (e: SimEvent | Stub): e is SimEvent => 'data' in e;

/** A line's ledger words, or '' when only its stub is left. */
function wordsOfLine(world: WorldState, content: EngineContent, id: number): string {
  const e = id ? recordOf(world, id) : undefined;
  if (!e || !isLine(e)) return '';
  let t = templates.get(content);
  if (!t) templates.set(content, (t = templatesOf(content.events)));
  return renderEvent(e, t);
}

/** The words for what came of choice `c`; `again` in the season after it was made. */
function tailOf(
  w: EngineContent['annals']['decided'],
  c: Choice,
  again: boolean,
  much: boolean,
): string {
  if (!c.best) return w.none;
  if (again) return w.among;
  if (c.said) return w.followed;
  return c.came === 1 ? w.best : much ? w.much : w.many;
}

/** One choice as a sentence: what was chosen and when, then what came of it (`came` from `since`). */
function sentenceOf(
  world: WorldState,
  content: EngineContent,
  c: Choice,
  section: string,
  more?: number,
): Sentence {
  const w = content.annals.decided;
  const words = {
    date: dayMonth(content.calendar, c.at),
    title: c.title,
    plate: c.plate,
    best: wordsOfLine(world, content, c.best),
    count: countWord(content, more ?? c.came),
  };
  // Past the counts in words a number says little (8P review: "1948 things came of it").
  const much = (more ?? c.came) >= content.annals.counts.length;
  const head = more !== undefined ? (much ? w.muchMore : w.more) : c.said ? w.said : w.chose;
  const by = c.undoneYou ? w.until : w.changed;
  const until = c.undone ? ` ${fill(by, { date: dayMonth(content.calendar, c.undone) })}` : '';
  const text = `${fill(head, words)} ${fill(tailOf(w, c, more !== undefined, much), words)}${until}`;
  return {
    section,
    text,
    lines: [c.said ? c.event : c.line, c.best].filter((l) => l > 0),
    weight: 0,
  };
}

/** The season just ended: its choices, then the last season's that something new came of. The
 * count each was told at is kept in state (`came<card>`), dropped once it is no longer followed. */
export function decidedSeason(ctx: SystemContext): Sentence[] {
  const { world, content, state } = ctx;
  const { calendar } = content;
  const season =
    ((calendar.daysPerMonth * calendar.monthsPerYear) / calendar.seasons.length) * TICKS_PER_DAY;
  const from = world.tick - season;
  const out: Sentence[] = [];
  const earlier: Sentence[] = [];
  for (const c of choicesOf(world, content)) {
    const key = `came${c.card}`;
    if (c.at >= from) out.push(sentenceOf(world, content, c, 'decided'));
    else if (state[key] !== undefined && c.came > state[key]!) {
      // What is new: the newest first of its kind this season, else the weightiest.
      const best = newestSince(world, c.card, from) || c.best;
      earlier.push(sentenceOf(world, content, { ...c, best }, 'coming', c.came - state[key]!));
    }
    if (c.at >= from - season) state[key] = c.came;
    else delete state[key];
  }
  return [...out, ...earlier];
}

/** The year just ended: every choice made in it, one sentence each. */
export function decidedYear(world: WorldState, content: EngineContent, year: number): Sentence[] {
  return choicesOf(world, content)
    .filter((c) => clockAt(c.at, content.calendar).year === year)
    .map((c) => sentenceOf(world, content, c, 'decided'));
}

/** The promise's judgement, written as the year turned (purpose `judge.ts`, V-418). */
export function promisedYear(world: WorldState, content: EngineContent): Sentence[] {
  const e = judgedLine(world);
  if (!e || e.tick !== world.tick) return [];
  const text = wordsOfLine(world, content, e.id);
  return [{ section: 'promised', text, lines: [e.id], weight: 0 }];
}
