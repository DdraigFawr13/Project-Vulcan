// Passing a mark (6E Slice 7, V-327 q5): once a season, an awake grown-up or child within
// `marks.near` tiles of a mark recalls its tale (tales `recall`), and feels by its kind: comfort at
// a kin's grave or cairn, dread at the gibbet (and grief again for the hanged one's kin), sorrow at
// a ruin. One line each, citing the mark's line.
import { TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { alive, kinOf } from '../entity/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { recall, taleText } from '../tales/index.ts';
import { marksOf, type Mark } from './marks.ts';

const near = (p: EntityRow, m: Mark, n: number): boolean =>
  p['z'] === 0 &&
  Math.max(Math.abs((p['x'] as number) - m.x), Math.abs((p['y'] as number) - m.y)) <= n;

/** What `p` feels at mark `m`, if anything: its memory id. */
function feeling(ctx: SystemContext, p: EntityRow, m: Mark): string | undefined {
  const kind = ctx.content.tales.marks.kinds[m.kind];
  if (!kind?.feel) return undefined;
  if (kind.kin && !kinOf(ctx.world, p, m.about)) return undefined;
  return kind.feel;
}

/** `p` at mark `m`: the tale back, the feeling, the line. */
function passes(ctx: SystemContext, p: EntityRow, m: Mark): void {
  const { world, content } = ctx;
  const kind = content.tales.marks.kinds[m.kind]!;
  const feel = feeling(ctx, p, m);
  if (!m.story && !feel) return;
  const level = m.story ? recall(ctx, p.id, m.story, m.line) : -1;
  const tale = m.story && level >= 0 ? taleText(content, m.story, level) : '';
  const line = ctx.emit('mark.passed', {
    causes: [m.line, (m.story?.['event'] as number) ?? 0].filter((l) => l > 0),
    actors: [p.id, ...(m.about ? [m.about] : [])],
    data: {
      name: p['name'] as string,
      mark: kind.name.replace('{name}', m.name),
      tale: tale ? `: ${/[.!?]$/.test(tale) ? tale : `${tale}.`}` : '.',
    },
  });
  if (feel) addMemory(ctx, p.id, feel, line, m.about);
  if (kind.grief && kinOf(world, p, m.about)) addMemory(ctx, p.id, kind.grief, line, m.about);
}

/** Each hour: the awake who pass a mark not felt this season. */
export function passHour(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const marks = marksOf(world);
  if (!marks.length) return;
  const { near: n, season } = content.tales.marks;
  for (const p of alive(world)) {
    if (p['doing'] === 'sleep') continue;
    for (const m of marks) {
      if (m.about === p.id || !near(p, m, n)) continue;
      const key = `felt#${m.key}#${p.id}`;
      if (world.tick - (state[key] ?? -Infinity) < season * TICKS_PER_DAY) continue;
      state[key] = world.tick;
      passes(ctx, p, m);
    }
  }
}

/** Each day: forget the season keys that have run out, so the state holds only this season's. */
export function forgetFelt(ctx: SystemContext): void {
  const { world, state, content } = ctx;
  const season = content.tales.marks.season * TICKS_PER_DAY;
  for (const key of Object.keys(state))
    if (key.startsWith('felt#') && world.tick - (state[key] as number) >= season) delete state[key];
}
