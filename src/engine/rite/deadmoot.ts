// What the valley makes of the necromancer (P7 Slice 8 part 1, V-357 q4), hourly from new lines:
// a beast's death (callings.json `dark.dead.beasts`) is kept for a raising; a grave robbed whose
// dead was Gifted in life or mind gives the robber a book of the dead (`dark.dead.book`, hidden
// with the stash); at a moot, a raising seen since the last hearing is heard under every Strange
// ways setting: the first time a warning (the raised lie down, the grave is filled in again), the
// next time cast out (defy `castOut`); either way the raised one's grown kin hold `kin` against
// the necromancer for life.
import { pronouns, type EntityRow, type SimEvent } from '../core/index.ts';
import { castOut } from '../defy/index.ts';
import { alive, kinOf, personOf, tableOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { giftOf } from '../gift/index.ts';
import { layItem } from '../goods/index.ts';
import { linesAfter } from '../log/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { necromancers } from './dead.ts';

/** Each hour: the lines since the last look. */
export function deadLines(ctx: SystemContext): void {
  const { world, state, content } = ctx;
  const fresh = linesAfter(world.log, state['deadSeen'] ?? 0);
  if (!fresh.length) return;
  state['deadSeen'] = fresh.at(-1)!.id;
  const beasts = new Set(content.callings.dark.dead.beasts);
  for (const e of fresh) {
    if (beasts.has(e.type)) Object.assign(state, { 'deadBeast@': e.tick, 'deadBeast#': e.id });
    if (e.type === 'defy.robbed') book(ctx, e);
    if (e.type === 'colony.moot') for (const row of necromancers(ctx)) heard(ctx, row, e);
  }
}

/** A Gifted of life or mind's grave robbed: a book of the dead among the goods. */
function book(ctx: SystemContext, e: SimEvent): void {
  const { world, content } = ctx;
  const [by, dead] = [personOf(world, e.actors[0]), personOf(world, e.actors[1])];
  const g = dead && giftOf(world, dead.id);
  const tier = (g?.['tier'] as string) ?? '';
  const schools = content.callings.dark.dead.schools;
  if (!by || !g || !schools.includes(g['school'] as string) || ['', 'none'].includes(tier)) return;
  const line = ctx.emit('rite.deadBook', {
    causes: [e.id],
    actors: [by.id, dead.id],
    data: { name: by['name'] as string, dead: dead['name'] as string },
  });
  const spot = { x: by['x'] as number, y: by['y'] as number, z: by['z'] as number };
  layItem(
    world,
    { kind: content.callings.dark.dead.book, count: 1, ...spot, made: line },
    { owner: by.id, state: 'hid' },
  );
}

/** A moot: the newest raising by `row`'s necromancer seen since they were last heard. */
function heard(ctx: SystemContext, row: EntityRow, m: SimEvent): void {
  const { world, state } = ctx;
  const p = personOf(world, row['person']);
  if (p?.['status'] !== 'alive') return;
  const r = tableOf(world, 'raised')
    .filter((x) => x['by'] === p.id && (x['seen'] as number) > 0 && !x['heard'])
    .filter((x) => (x['line'] as number) < m.id)
    .sort((a, b) => (b['line'] as number) - (a['line'] as number))[0];
  if (!r) return;
  const warned = !!state[`deadWarn#${p.id}`];
  const dead = personOf(world, r['of']);
  const line = ctx.emit(warned ? 'rite.deadCast' : 'rite.deadWarned', {
    causes: [r['line'] as number, m.id],
    actors: [p.id, ...(dead ? [dead.id] : [])],
    data: { name: p['name'] as string, them: pronouns(p).them, laid: laidWords(ctx, r, dead) },
  });
  for (const x of tableOf(world, 'raised').filter((y) => y['by'] === p.id && !y['heard']))
    Object.assign(x, { heard: line, until: Math.min(x['until'] as number, world.tick) });
  if (dead) blame(ctx, p, dead, line);
  if (warned) castOut(ctx, p, [undefined, undefined], line, ctx.content.callings.dark.dead.act);
  else state[`deadWarn#${p.id}`] = line;
}

/** What the warning did, in words: the worker's grave filled in, the beast laid back. */
function laidWords(ctx: SystemContext, r: EntityRow, dead: EntityRow | undefined): string {
  const w = ctx.content.callings.dark.dead.words;
  return dead
    ? w.filled.replace('{dead}', dead['name'] as string)
    : w.laid.replace('{what}', r['what'] as string);
}

/** The raised one's grown kin hold it against `p` for life. */
function blame(ctx: SystemContext, p: EntityRow, dead: EntityRow, line: number): void {
  const { world, content } = ctx;
  for (const q of alive(world))
    if (q.id !== p.id && grown(world, content, q) && kinOf(world, q, dead.id))
      addMemory(ctx, q.id, content.callings.dark.dead.kin, line, p.id);
}
