// Gifted teachers in the valley (P7 Slice 2, V-330 q3). Daily at `learn.bondHour`, each grown,
// taught Gifted with no pupil weighs the Apprentices law as a master does (teach `wayOf`): under
// None they take none; By choice only their own child, kin or a friend; under Every master any
// Gifted of their school with a spell left to learn that the teacher knows. Own child first, then kin, then a friend,
// then the nearest. A bond ends when the pupil has nothing left to learn from it, when either is
// gone, or under None. A hedge-witch staying the season teaches her school's pupils herself.
import type { EntityRow } from '../core/index.ts';
import { addEntity, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { friendOf, wayOf } from '../teach/index.ts';
import { bondFor, stayingWitches, witchStaying } from './learn.ts';
import { isGifted, nextSpell, spellsOf } from './tables.ts';

/** Whether teacher row `tg` knows the next spell pupil row `g` has to learn. */
const canTeach = (ctx: SystemContext, tg: EntityRow | undefined, g: EntityRow | undefined) => {
  const next = g && nextSpell(ctx.content, g);
  return !!tg && !!next && spellsOf(tg).includes(next.id);
};
const rowOf = (ctx: SystemContext, id: unknown) =>
  (ctx.world.entities['gift'] ?? []).find((x) => x['person'] === id);

const live = (ctx: SystemContext): EntityRow[] =>
  (ctx.world.entities['giftbond'] ?? []).filter((b) => !b['ended']);

/** 0 own child, 1 kin (parent or sibling), 2 a friend, 3 anyone else. */
function nearness(ctx: SystemContext, t: EntityRow, q: EntityRow): number {
  if (q['mother'] === t.id || q['father'] === t.id) return 0;
  const parents = (x: EntityRow) => [x['mother'], x['father']].filter((id) => id);
  if (parents(t).includes(q.id) || parents(t).some((id) => parents(q).includes(id))) return 1;
  return friendOf(ctx.world, ctx.content, t.id, q.id) ? 2 : 3;
}

/** Ends the bonds whose pupil is done, either is gone, or the teacher keeps None. */
function endBonds(ctx: SystemContext): void {
  const { world, content } = ctx;
  for (const b of live(ctx)) {
    const t = personOf(world, b['teacher'] as number);
    const q = personOf(world, b['pupil'] as number);
    const done = !canTeach(ctx, rowOf(ctx, b['teacher']), rowOf(ctx, b['pupil']));
    const gone = t?.['status'] !== 'alive' || q?.['status'] !== 'alive';
    if (done || gone || wayOf(world, content, t!.id) === 'none') b['ended'] = world.tick;
  }
}

/** The pupils `t` (gift row `tg`) could take, best first: their school, a spell left, free. */
function pupilsFor(ctx: SystemContext, t: EntityRow, tg: EntityRow, way: string) {
  const { world } = ctx;
  const witched = new Set(stayingWitches(ctx).map((w) => w.school));
  const out: { q: EntityRow; g: EntityRow; rank: number; far: number }[] = [];
  for (const g of world.entities['gift'] ?? []) {
    if (g['school'] !== tg['school'] || g['person'] === t.id || witched.has(g['school'] as string))
      continue;
    const q = personOf(world, g['person'] as number);
    if (q?.['status'] !== 'alive' || !canTeach(ctx, tg, g) || bondFor(ctx, q.id)) continue;
    const rank = nearness(ctx, t, q);
    if (way === 'choice' && rank > 2) continue;
    const far =
      Math.abs((q['x'] as number) - (t['x'] as number)) +
      Math.abs((q['y'] as number) - (t['y'] as number));
    out.push({ q, g, rank, far });
  }
  return out.sort((a, b) => a.rank - b.rank || a.far - b.far || a.q.id - b.q.id);
}

/** A taught Gifted takes a pupil, with a line citing their own teaching. */
function take(ctx: SystemContext, t: EntityRow, tg: EntityRow, q: EntityRow, rank: number): void {
  const { world, content } = ctx;
  const w = content.gift.words;
  const why = [w['child'], w['kin'], w['friend'], ''][rank] ?? '';
  const school = (content.schools.find((s) => s.id === tg['school'])?.name ?? '').toLowerCase();
  const line = ctx.emit('gift.bond', {
    causes: [tg['taught'] as number].filter((l) => l > 0),
    actors: [t.id, q.id],
    data: { teacher: t['name'] as string, name: q['name'] as string, school, why },
  });
  addEntity(world, 'giftbond', {
    ...{ teacher: t.id, pupil: q.id, school: tg['school'] as string, line },
    ...{ since: world.tick, ended: 0 },
  });
}

/** Daily at the bond hour: bonds end, and free teachers take a pupil. */
export function bondsDay(ctx: SystemContext): void {
  const { world, content } = ctx;
  endBonds(ctx);
  const teaching = new Set(live(ctx).map((b) => b['teacher']));
  for (const tg of world.entities['gift'] ?? []) {
    if (!tg['taught'] || !isGifted(content, tg['tier'] as string)) continue;
    const t = personOf(world, tg['person'] as number);
    if (t?.['status'] !== 'alive' || teaching.has(t.id) || witchStaying(ctx, t)) continue;
    if (!grown(world, content, t)) continue;
    const way = wayOf(world, content, t.id);
    if (way === 'none') continue;
    const [best] = pupilsFor(ctx, t, tg, way);
    if (best) take(ctx, t, tg, best.q, best.rank);
  }
}
