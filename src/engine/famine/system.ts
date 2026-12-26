// The famine system (P8 Slice 6, V-383, docs/FIRE_AND_FAMINE.md): once a day, at `famine.hour`, it
// looks for anything to eat in the valley. Bare for some days running, not long after a hunger
// trouble, a famine begins; days with food again end it. While it lasts toll.ts counts what it
// takes, share.ts says who eats, and no stranger comes to stay (band strangers.ts). A valley with
// food in store never has one. Never a storyteller threat.
import { clockAt, list, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { troubled } from '../colony/index.ts';
import { addEntity, alive, personOf, removeEntity, tableOf } from '../entity/index.ts';
import { famineNow, foodDays, foodGoneLine } from '../goods/index.ts';
import { findEvent, linesAfter } from '../log/index.ts';
import { addMemory, foodLeft } from '../needs/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { FAMINE_TABLES } from './tables.ts';
import { countDays, countHours, goToKin, starve } from './toll.ts';

/** The colony's trouble a famine grows from (colony.json `troubles`). */
const HUNGER = 'hunger';

/** Reads the new lines for the hunger trouble (state `trouble`, `troubleAt` its tick + 1). */
function readLines(ctx: SystemContext): void {
  const fresh = linesAfter(ctx.world.log, ctx.state['seen'] ?? 0);
  for (const e of fresh)
    if (e.type === 'colony.trouble' && e.data['kind'] === HUNGER)
      Object.assign(ctx.state, { trouble: e.id, troubleAt: e.tick + 1 });
  if (fresh.length) ctx.state['seen'] = fresh.at(-1)!.id;
}

/** The valley bare for `bare` days running, with hunger a trouble now or lately: a famine. It cites
 * the trouble's line and the last food eaten, if that began these bare days. */
function begin(ctx: SystemContext, days: number): void {
  const { world, content, state } = ctx;
  const { after, bare } = content.famine;
  const lately = !!state['troubleAt'] && world.tick - state['troubleAt'] < after * TICKS_PER_DAY;
  if (days < bare || !(lately || troubled(world, content, HUNGER))) return;
  const gone = foodGoneLine(world);
  const fresh = (findEvent(world.log, gone)?.tick ?? 0) > world.tick - (days + 1) * TICKS_PER_DAY;
  const line = ctx.emit('famine.began', {
    causes: [fresh ? gone : 0, state['trouble'] ?? 0].filter((c) => c > 0),
    data: { days },
  });
  addEntity(world, 'famine', { line, at: world.tick, dead: [], left: [], over: 0 });
}

/** Food held for `ends` days: its last line, and what all keep of it. */
function finish(ctx: SystemContext, f: EntityRow): void {
  const { world, content } = ctx;
  const { words, memory } = content.famine;
  const names = (ids: number[]) => list(ids.map((id) => personOf(world, id)!['name'] as string));
  const [dead, left] = [f['dead'] as number[], f['left'] as number[]];
  const line = ctx.emit('famine.over', {
    causes: [f['line'] as number],
    actors: dead,
    data: {
      days: Math.max(
        1,
        Math.floor((world.tick - (f['at'] as number)) / TICKS_PER_DAY) - content.famine.ends,
      ),
      died: dead.length ? words['died']!.replace('{names}', names(dead)) : words['none']!,
      went: left.length ? words['went']!.replace('{names}', names(left)) : '',
    },
  });
  f['over'] = line;
  for (const r of [...tableOf(world, 'hungry')]) removeEntity(world, 'hungry', r.id);
  for (const p of alive(world)) addMemory(ctx, p.id, memory, line);
}

export const famineSystem: System = {
  id: 'famine',
  every: 'hour',
  tables: FAMINE_TABLES,
  stream: 'famine',
  emits: ['famine.began', 'famine.over', 'health.died', 'defy.left'],
  // The last line read; the last hunger trouble's line and tick + 1; days running the valley held
  // nothing to eat (`bare`) or its store enough (`fed`).
  initialState: { seen: 0, trouble: 0, troubleAt: 0, bare: 0, fed: 0 },
  refs: ['trouble'],
  run(ctx) {
    const { world, content, state } = ctx;
    const now = famineNow(world);
    if (now) countHours(ctx);
    if (clockAt(world.tick, content.calendar).hour !== content.famine.hour) return;
    readLines(ctx);
    const food = foodLeft(ctx);
    state['bare'] = food ? 0 : (state['bare'] ?? 0) + 1;
    // Scraps do not end a famine: the store must feed everyone for some days.
    const fed = foodDays(world, content, alive(world).length).days >= content.famine.enough;
    state['fed'] = fed ? (state['fed'] ?? 0) + 1 : 0;
    if (!now) return begin(ctx, state['bare']);
    countDays(ctx);
    starve(ctx, now);
    goToKin(ctx, now);
    if (state['fed'] >= content.famine.ends) finish(ctx, now);
  },
};
