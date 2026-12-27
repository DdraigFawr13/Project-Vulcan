// The hall wall (P8 Slice 11, V-446, V-449; docs/LEGENDS.md): on each season's last day the
// weightiest big tale of the last year (tales.json `wall`) that over `share` per cent of the
// grown-ups hold is begun, one a season, never one naming a child and never the last board's kind
// if another will do. Whoever of them has most `skill` carves it over a few free evenings, in the
// version they tell by then, true or not, and the board keeps those words. Nobody orders it, and it
// costs nothing. A full wall loses its least-told board under the new one.
import {
  clockAt,
  TICKS_PER_DAY,
  today,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { hallOf, isBurnt } from '../build/index.ts';
import { addEntity, alive, entityOf, personOf, removeEntity, rowsBy } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { hoursOf } from '../law/index.ts';
import { recordOf } from '../log/index.ts';
import { skillOf } from '../band/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { storiesOf, taleDef, taleText } from '../tales/index.ts';
import { boardsOf, hangingIn } from './tables.ts';

/** The hall, standing and not burnt out: where boards hang and are told. */
export function hallNow(world: WorldState): EntityRow | undefined {
  const hall = hallOf(world);
  return hall?.['state'] === 'built' && !isBurnt(world, hall.id) ? hall : undefined;
}

/** The boards house `h` has wall for: one an inside wall tile, but for the door's. */
export const wallRoom = (h: EntityRow): number =>
  2 * ((h['w'] as number) - 2 + (h['h'] as number) - 2) - 1;

/** Whether it is the hour to begin this season's board. */
export function beginningHour(ctx: SystemContext): boolean {
  const { calendar, tales } = ctx.content;
  const { hour, day, month } = clockAt(ctx.world.tick, calendar);
  const months = calendar.monthsPerYear / calendar.seasons.length;
  const last = day === calendar.daysPerMonth && (month + 1) % months === 0;
  return last && hour === tales.marks.wall.hour;
}

/** The living grown-ups who hold `story`. */
function grownHolders(world: WorldState, content: EngineContent, story: number): EntityRow[] {
  return rowsBy(world, 'tale', 'story', story)
    .map((t) => personOf(world, t['person']))
    .filter((p): p is EntityRow => p?.['status'] === 'alive' && grown(world, content, p));
}

/** The best hand at the wall's skill among the grown-ups who tell `story`. */
function carverOf(ctx: SystemContext, story: number): EntityRow | undefined {
  const { world, content } = ctx;
  const hand = (p: EntityRow) => skillOf(world, p, content.tales.marks.wall.skill);
  return grownHolders(world, content, story).sort((a, b) => hand(b) - hand(a) || a.id - b.id)[0];
}

/** The tale that earns this season's board, if any. */
function seasonsTale(ctx: SystemContext): EntityRow | undefined {
  const { world, content } = ctx;
  const { share, within } = content.tales.marks.wall;
  const boards = boardsOf(world);
  // A burned board's tale may be carved again; one that hangs or was covered has had its turn.
  const had = new Set(boards.filter((b) => b['lost'] !== 'burned').map((b) => b['story']));
  const grownUps = alive(world).filter((p) => grown(world, content, p)).length;
  const weight = (s: EntityRow) => taleDef(content, s['tale'] as string)?.wall?.weight ?? 0;
  const since = world.tick - within * TICKS_PER_DAY;
  const fit = storiesOf(world)
    .filter((s) => weight(s) && !s['young'] && !had.has(s.id))
    .filter((s) => (recordOf(world, s['event'] as number)?.tick ?? 0) >= since)
    .filter((s) => grownHolders(world, content, s.id).length * 100 > grownUps * share)
    .sort(
      (a, b) =>
        weight(b) - weight(a) || (b['told'] as number) - (a['told'] as number) || a.id - b.id,
    );
  const last = entityOf(world, 'story', boards.at(-1)?.['story'] as number)?.['tale'];
  return fit.find((s) => s['tale'] !== last) ?? fit[0];
}

/** Begins this season's board, if a tale has earned one and none is being made. */
export function beginBoard(ctx: SystemContext): void {
  const { world } = ctx;
  if (!hallNow(world) || boardsOf(world).some((b) => !b['line'])) return;
  const story = seasonsTale(ctx);
  const by = story && carverOf(ctx, story.id);
  if (!by) return;
  addEntity(world, 'board', {
    ...{ story: story.id, by: by.id, home: 0, level: 0, text: '', evenings: 0, last: -1 },
    ...{ line: 0, lost: '', lostLine: 0 },
  });
}

/** Each hour: the board being made gets its carver's free evening, and is hung after the last. */
export function carveBoard(ctx: SystemContext): void {
  const { world, content } = ctx;
  const board = boardsOf(world).find((b) => !b['line']);
  const hall = hallNow(world);
  if (!board || !hall) return;
  const held = grownHolders(world, content, board['story'] as number);
  // The carver died, left or forgot it: the next best hand goes on with it.
  if (!held.some((p) => p.id === board['by'])) {
    const next = carverOf(ctx, board['story'] as number);
    if (!next) return removeEntity(world, 'board', board.id);
    board['by'] = next.id;
  }
  const by = personOf(world, board['by'])!;
  const day = today(world);
  if (board['last'] === day || by['doing'] !== 'relax') return;
  if (clockAt(world.tick, content.calendar).hour < hoursOf(world, content, by.id).workTo) return;
  Object.assign(board, { evenings: (board['evenings'] as number) + 1, last: day });
  if ((board['evenings'] as number) >= content.tales.marks.wall.evenings)
    hang(ctx, board, by, hall);
}

/** `board` goes up on the wall of `hall`, in the words `by` tells it in today. */
function hang(ctx: SystemContext, board: EntityRow, by: EntityRow, hall: EntityRow): void {
  const { world, content } = ctx;
  const story = entityOf(world, 'story', board['story'] as number)!;
  const mine = rowsBy(world, 'tale', 'story', story.id).find((t) => t['person'] === by.id)!;
  const level = mine['level'] as number;
  const text = taleText(content, story, level);
  const up = hangingIn(world, hall.id);
  const told = (b: EntityRow) =>
    (entityOf(world, 'story', b['story'] as number)?.['told'] as number) ?? 0;
  const under =
    up.length >= wallRoom(hall)
      ? [...up].sort((a, b) => told(a) - told(b) || a.id - b.id)[0]
      : undefined;
  const over = content.tales.marks.wall.words.over;
  const line = ctx.emit('mark.wallCarved', {
    causes: [...new Set([mine['line'] as number, story['event'] as number])].filter((l) => l > 0),
    actors: [by.id],
    data: {
      ...{ name: by['name'] as string, tale: text },
      over: under ? over.replace('{tale}', under['text'] as string) : '',
    },
  });
  Object.assign(board, { home: hall.id, level, text, line });
  if (under) Object.assign(under, { lost: 'covered', lostLine: line });
}
