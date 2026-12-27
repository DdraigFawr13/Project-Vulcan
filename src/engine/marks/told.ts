// What the hall wall does once boards hang on it (P8 Slice 11, V-446, V-449): once a season an
// awake person inside the house recalls its tales, and one who never heard a tale learns it as it is
// carved, true or not (a stone teaches the truth); once a season a moot or feast in the hall goes
// over them, and whoever a board shows feels proud or stung; a new hall takes the most told, the
// rest stay on the old house; a fire that brings the walls down takes the boards with them.
import { clockAt, TICKS_PER_DAY, TICKS_PER_HOUR, type EntityRow } from '../core/index.ts';
import { hallOf, hallTiles, inRect, partOf, plansFor, rectOf } from '../build/index.ts';
import { alive, entityOf, ofPerson, personOf, tableOf } from '../entity/index.ts';
import { recordOf } from '../log/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { recall, taleDef } from '../tales/index.ts';
import { boardsOf, hangingIn } from './tables.ts';
import { hallNow } from './wall.ts';

const storyOf = (ctx: SystemContext, b: EntityRow): EntityRow | undefined =>
  entityOf(ctx.world, 'story', b['story'] as number);

const toldOf = (ctx: SystemContext, b: EntityRow): number =>
  (storyOf(ctx, b)?.['told'] as number) ?? 0;

/** The words for `boards` in a line: the first one's, and how many more. */
const sayBoards = (ctx: SystemContext, boards: readonly EntityRow[]) => ({
  tale: boards[0]!['text'] as string,
  more:
    boards.length > 1
      ? ctx.content.tales.marks.wall.words.more.replace('{n}', String(boards.length - 1))
      : '',
});

/** `p` goes over `boards`: the tales they hold come back; those they lack they learn as carved. */
function goOver(ctx: SystemContext, p: EntityRow, boards: readonly EntityRow[], line: number) {
  for (const b of boards) {
    const story = storyOf(ctx, b);
    if (story) recall(ctx, p.id, story, line, b['level'] as number);
  }
}

/** Each hour: the awake inside a house with boards read them, once a season. */
export function readBoards(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const homes = new Set(
    boardsOf(world).flatMap((b) => (b['line'] && !b['lost'] ? [b['home']] : [])),
  );
  for (const home of homes) {
    const house = entityOf(world, 'house', home as number);
    if (!house) continue;
    const boards = hangingIn(world, house.id);
    const rect = rectOf(house);
    for (const p of alive(world)) {
      if (p['doing'] === 'sleep' || p['z'] !== 0) continue;
      if (!inRect(rect, p['x'] as number, p['y'] as number)) continue;
      const key = `felt#w${house.id}#${p.id}`;
      if (world.tick - (state[key] ?? -Infinity) < content.tales.marks.season * TICKS_PER_DAY)
        continue;
      state[key] = world.tick;
      const held = new Set(ofPerson(world, 'tale', p.id).map((t) => t['story']));
      const fresh = boards.filter((b) => !held.has(b['story']) && storyOf(ctx, b));
      const line = fresh.length
        ? ctx.emit('mark.wallRead', {
            causes: fresh.map((b) => b['line'] as number),
            actors: [p.id],
            data: { name: p['name'] as string, ...sayBoards(ctx, fresh) },
          })
        : 0;
      goOver(ctx, p, boards, line);
    }
  }
}

/** Who came to a moot or feast held in the hall within the last hour, and its line. */
function gathered(ctx: SystemContext) {
  const { world } = ctx;
  const fresh = (tick: number) => tick > world.tick - TICKS_PER_HOUR;
  const moot = tableOf(world, 'moot')
    .filter((m) => m['kind'] === 'moot' && m['state'] === 'held' && m['room'])
    .at(-1);
  if (moot && fresh(moot['at'] as number))
    return {
      kind: 'moot',
      there: moot['there'] as number[],
      line: moot['line'] as number,
    } as const;
  // The harvest home and a town's feast are eaten in the hall while it is a room (else round the
  // fire); a wedding's and a feast day's never are.
  const feast = tableOf(world, 'feast')
    .filter((f) => f['eaten'] && !(f['couple'] as number[]).length && (f['holy'] as number) <= 0)
    .at(-1);
  const line = (feast?.['eaten'] as number) ?? 0;
  if (feast && hallTiles(world, ctx.content).length && fresh(recordOf(world, line)?.tick ?? 0))
    return { kind: 'feast', there: feast['there'] as number[], line } as const;
  return undefined;
}

/** The memory board `b` gives person `p`, of those its event happened to, when it is told before
 * them, if it names them: by the byname its version gives the one it is about, else as its tale
 * says. */
function feelingOf(ctx: SystemContext, b: EntityRow, p: EntityRow): string | undefined {
  const { wall } = ctx.content.tales.marks;
  const story = storyOf(ctx, b);
  const event = story && recordOf(ctx.world, story['event'] as number);
  const to = event && 'actors' in event ? event.actors : [story?.['about']];
  if (!story || !to.includes(p.id) || !(b['text'] as string).includes(p['name'] as string))
    return undefined;
  const def = taleDef(ctx.content, story['tale'] as string);
  const word = story['about'] === p.id && def?.bynames?.[b['level'] as number];
  const proud = word ? ctx.content.tales.byname.proud.includes(word) : def?.wall?.feel === 'proud';
  if (!word && !def?.wall?.feel) return undefined;
  return proud ? wall.proud : wall.stung;
}

/** Each hour: the season's first moot or feast in the hall goes over its boards. */
export function tellBoards(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const hall = hallNow(world);
  const boards = hall ? hangingIn(world, hall.id) : [];
  if (!boards.length) return;
  const c = clockAt(world.tick, content.calendar);
  const season = c.year * content.calendar.seasons.length + c.season;
  if (state['wallTold'] === season) return;
  const met = gathered(ctx);
  if (!met?.there.length) return;
  state['wallTold'] = season;
  const there = met.there
    .map((id) => personOf(world, id))
    .filter((p): p is EntityRow => p?.['status'] === 'alive');
  const line = ctx.emit('mark.wallTold', {
    causes: [met.line, ...boards.map((b) => b['line'] as number)],
    actors: there.map((p) => p.id),
    data: {
      gathering: content.tales.marks.wall.words[met.kind],
      ...sayBoards(
        ctx,
        [...boards].sort((a, b) => toldOf(ctx, b) - toldOf(ctx, a) || a.id - b.id),
      ),
    },
  });
  for (const p of there) {
    goOver(ctx, p, boards, line);
    for (const b of boards) {
      const feel = feelingOf(ctx, b, p);
      if (feel) addMemory(ctx, p.id, feel, line);
    }
  }
}

/** Each hour: a new hall takes the most told of the old one's boards; the rest stay where they
 * hang, for whoever lives there. */
export function moveBoards(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const hall = hallOf(world);
  if (!hall || state['wallHall'] === hall.id) return;
  const old = hangingIn(world, state['wallHall'] ?? 0);
  state['wallHall'] = hall.id;
  const { carry, words } = content.tales.marks.wall;
  const go = [...old]
    .sort((a, b) => toldOf(ctx, b) - toldOf(ctx, a) || a.id - b.id)
    .slice(0, carry);
  if (!go.length) return;
  const stay = old.length - go.length;
  ctx.emit('mark.wallMoved', {
    causes: [hall['hall'] as number, ...go.map((b) => b['line'] as number)],
    data: {
      ...sayBoards(ctx, go),
      left: stay ? words.left.replace('{n}', String(stay)) : '',
    },
  });
  for (const b of go) b['home'] = hall.id;
}

/** Each hour: a house burnt until its walls came down has lost its boards. Stone walls stand. */
export function burnBoards(ctx: SystemContext): void {
  const { world, content } = ctx;
  for (const r of tableOf(world, 'burnt')) {
    const boards = hangingIn(world, r['house'] as number);
    if (!boards.length) continue;
    const walls = plansFor(world, r['house'] as number).filter(
      (p) => partOf(content, p['part'] as string)?.kind === 'wall',
    );
    // A wall patched in timber may lose a tile: the boards go when most of it is down.
    if (walls.filter((p) => p['state'] !== 'built').length * 2 <= walls.length) continue;
    const line = ctx.emit('mark.wallBurned', {
      causes: [r['line'] as number, ...boards.map((b) => b['line'] as number)],
      data: sayBoards(ctx, boards),
    });
    for (const b of boards) Object.assign(b, { lost: 'burned', lostLine: line });
  }
}
