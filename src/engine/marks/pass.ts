// Passing a mark (6E Slice 7, V-327 q5): once a season, an awake grown-up or child within
// `marks.near` tiles of a mark recalls its tale (tales `recall`), and feels by its kind: comfort at
// a kin's grave or cairn, dread at the gibbet (and grief again for the hanged one's kin), sorrow at
// a ruin. One line each, citing the mark's line.
import { list, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { gravesOf } from '../build/index.ts';
import { alive, kinOf, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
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

/** Each hour: a robbed grave not yet found is found by the first awake kin of the dead to pass
 * it, who holds it for life (`marks.robbed` memory) against the robber, if anyone saw who. */
export function findsRobbed(ctx: SystemContext): void {
  const { world, content } = ctx;
  const graves = gravesOf(world).filter((g) => g['robbed'] && !g['found']);
  for (const g of graves) {
    const at: Mark = {
      ...{ key: '', kind: 'grave', x: g['x'] as number, y: g['y'] as number },
      ...{ about: 0, name: '', story: undefined, line: 0 },
    };
    const p = alive(world).find(
      (q) =>
        q['doing'] !== 'sleep' &&
        kinOf(world, q, g['person'] as number) &&
        near(q, at, content.tales.marks.near),
    );
    if (!p) continue;
    const robber = personOf(world, g['robber']);
    g['found'] = ctx.emit('mark.foundRobbed', {
      causes: [g['robbed'] as number],
      actors: [p.id, g['person'] as number, ...(robber ? [robber.id] : [])],
      data: {
        ...{
          name: p['name'] as string,
          dead: String(personOf(world, g['person'])?.['name'] ?? 'someone'),
        },
        goods:
          list(
            String(g['goods'] ?? '')
              .split('|')
              .filter(Boolean),
          ) || 'what lay there',
        who: robber ? `: ${robber['name'] as string} was seen at it` : '',
      },
    });
    addMemory(ctx, p.id, content.tales.marks.robbed, g['found'] as number, robber?.id ?? 0);
    // Held for life against the robber by a grown kin, never the robber themselves.
    if (robber && robber.id !== p.id && grown(world, content, p))
      addMemory(ctx, p.id, content.tales.marks.robbedBy, g['found'] as number, robber.id);
  }
}
