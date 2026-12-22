// What came of choices and laws, as the page, the chronicle and headless checks read it (Phase 8P
// Slice 3, V-395). Rows are written by `came.ts`; nothing here changes the world.
import {
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { tableOf } from '../entity/index.ts';

/** A choice made on a card and what has come of it so far. */
export interface Choice {
  /** The card row. */
  card: number;
  /** The plate's words as offered, and whether it was Say nothing. */
  plate: string;
  said: boolean;
  /** The kind's name ("a feud") and the card's title. */
  kind: string;
  title: string;
  /** The tick chosen, the `card.chosen` line, the line the card answered. */
  at: number;
  line: number;
  event: number;
  /** Counted results so far, and the weightiest (0 when none). */
  came: number;
  best: number;
  /** The tick the choice's law was set again by something else, if it was, and whether by you. */
  undone?: number;
  undoneYou?: boolean;
}

/** Every choice made on a card, oldest first. */
export function choicesOf(world: WorldState, content: EngineContent): Choice[] {
  const out: Choice[] = [];
  for (const r of tableOf(world, 'card')) {
    if (r['state'] !== 'answered' || !r['answer']) continue;
    const def = content.cards.kinds.find((k) => k.id === r['kind']);
    const plate = def?.plates.find((p) => p.id === r['plate']);
    if (!def || !plate) continue;
    const offered = JSON.parse((r['offered'] as string | undefined) || '{}') as Record<
      string,
      string
    >;
    out.push({
      ...{ card: r.id, plate: offered[plate.id] ?? plate.name, said: !plate.lever },
      ...{ kind: def.name, title: r['title'] as string, at: chosenAt(r) },
      ...{ line: r['answer'] as number, event: r['line'] as number },
      ...{ came: (r['came'] as number) || 0, best: (r['best'] as number) || 0 },
      ...(r['undone'] ? { undone: r['undone'] as number, undoneYou: !!r['undoneYou'] } : {}),
    });
  }
  return out;
}

/** The tick a card was answered. */
const chosenAt = (r: EntityRow): number => (r['chosen'] as number) || (r['at'] as number);

/** "Because you chose …": for each line that is the first of its kind from a choice, the choice. */
export function firstsOf(world: WorldState, content: EngineContent): Map<number, Choice> {
  const byCard = new Map(choicesOf(world, content).map((c) => [`c${c.card}`, c]));
  const out = new Map<number, Choice>();
  for (const r of tableOf(world, 'cameFirst')) {
    const c = byCard.get(r['owner'] as string);
    if (c && !c.said) out.set(r['line'] as number, c);
  }
  return out;
}

/** A law's results this year (from the year's start or its setting, if later): the count, and the
 * first of up to `came.shown` kinds, oldest first. */
export function lawResults(
  world: WorldState,
  content: EngineContent,
  law: string,
): { count: number; lines: number[] } {
  const owner = `l${law}`;
  const year = content.calendar.daysPerMonth * content.calendar.monthsPerYear * TICKS_PER_DAY;
  const since = Math.floor(world.tick / year) * year;
  const echo = content.cards.came.echo;
  const count = tableOf(world, 'came').filter(
    (r) =>
      r['owner'] === owner &&
      (r['depth'] as number) > 0 &&
      !echo.includes(r['type'] as string) &&
      (r['at'] as number) >= since,
  ).length;
  const lines = tableOf(world, 'cameFirst')
    .filter((r) => r['owner'] === owner && (r['at'] as number) >= since)
    .slice(0, content.cards.came.shown)
    .map((r) => r['line'] as number);
  return { count, lines };
}

/** The newest first-of-its-kind result of card `card` since `since`, or 0: what is new of it. */
export function newestSince(world: WorldState, card: number, since: number): number {
  const rows = tableOf(world, 'cameFirst').filter(
    (r) => r['owner'] === `c${card}` && (r['at'] as number) >= since,
  );
  return (rows.at(-1)?.['line'] as number | undefined) ?? 0;
}
