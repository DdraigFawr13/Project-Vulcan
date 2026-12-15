// Learning (P7 Slice 2, V-330 q2, q3). A Gifted person learns only from a teacher (Story
// Generator R-28): a hedge-witch staying the season teaches every untaught or still-learning
// Gifted of her school, children too; else a taught Gifted of the valley who took them as a pupil
// (bonds.ts). Each hour both are awake within `learn.reach` tiles of each other is an hour of
// lessons; `learn.hours` of them make a season, and the next spell within the pupil's power,
// with a line naming the teacher. Nobody casts until Slice 3.
import { pronouns, type EntityRow } from '../core/index.ts';
import { byCircle, personOf } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { canTeach, nextSpell, rowOf, spellsOf } from './tables.ts';

/** A teacher for this hour (a person, or a book in its master's name), and the line that made
 * them one. */
export interface Teacher {
  id: number;
  name: string;
  cite: number;
}

/** Whether `p` is a hedge-witch (person `master` is her noun). */
export const isWitch = (ctx: { content: SystemContext['content'] }, p: EntityRow): boolean =>
  p['master'] === ctx.content.gift.witch.noun;

/** Whether `p` is the hedge-witch, staying the season as a guest. */
export const witchStaying = (ctx: SystemContext, p: EntityRow): boolean =>
  isWitch(ctx, p) && p['status'] === 'alive' && (p['guest'] as number) > 0;

/** The gift rows of the hedge-witches staying now. */
export function stayingWitches(ctx: SystemContext): { p: EntityRow; school: string }[] {
  const out: { p: EntityRow; school: string }[] = [];
  for (const g of ctx.world.entities['gift'] ?? []) {
    const p = personOf(ctx.world, g['person'] as number);
    if (p && witchStaying(ctx, p)) out.push({ p, school: g['school'] as string });
  }
  return out;
}

/** The live bond whose pupil is `id`. */
export const bondFor = (ctx: SystemContext, id: number): EntityRow | undefined =>
  (ctx.world.entities['giftbond'] ?? []).find((b) => b['pupil'] === id && !b['ended']);

/** Who teaches gift row `g`'s person this hour: a staying hedge-witch of their school first. */
function teacherOf(
  ctx: SystemContext,
  g: EntityRow,
  witches: { p: EntityRow; school: string }[],
): (Teacher & { p: EntityRow }) | undefined {
  const w = witches.find(
    (x) =>
      x.school === g['school'] && x.p.id !== g['person'] && canTeach(ctx, rowOf(ctx, x.p.id), g),
  );
  const named = (p: EntityRow, cite: number) => ({ p, id: p.id, name: p['name'] as string, cite });
  if (w) return named(w.p, (w.p['stranger'] as number) || (w.p['arrived'] as number));
  const b = bondFor(ctx, g['person'] as number);
  const p = b && personOf(ctx.world, b['teacher'] as number);
  return p?.['status'] === 'alive' ? named(p, b!['line'] as number) : undefined;
}

/** Both awake, on one level, within `reach` tiles. */
function together(ctx: SystemContext, a: EntityRow, b: EntityRow): boolean {
  const reach = ctx.content.gift.learn.reach;
  if (a['doing'] === 'sleep' || b['doing'] === 'sleep' || a['z'] !== b['z']) return false;
  const dx = Math.abs((a['x'] as number) - (b['x'] as number));
  return dx <= reach && Math.abs((a['y'] as number) - (b['y'] as number)) <= reach;
}

/** A season of lessons (or a year of reading) done: the next spell, with a line naming the
 * teacher or the book. */
export function learnt(
  ctx: SystemContext,
  g: EntityRow,
  p: EntityRow,
  t: Teacher,
  spell: string,
): void {
  const { content } = ctx;
  const first = !g['taught'];
  const name = content.abilities.find((a) => a.id === spell)?.name ?? spell;
  const causes = [t.cite, g['last'] as number, g['line'] as number].filter((l) => l > 0);
  const line = ctx.emit(first ? 'gift.taught' : 'gift.spell', {
    causes: [...new Set(causes)].sort((a, b) => b - a),
    actors: [p.id, t.id],
    data: {
      ...{ name: p['name'] as string, teacher: t.name },
      ...{ spell: name.toLowerCase(), their: pronouns(p).their },
    },
  });
  Object.assign(g, { spells: [...spellsOf(g), spell].join('|'), lesson: 0, last: line });
  if (first) g['taught'] = line;
}

/** Each hour: an hour of lessons for each Gifted pupil beside their teacher. */
export function learnHour(ctx: SystemContext): void {
  const { world, content } = ctx;
  const witches = stayingWitches(ctx);
  const bonds = (world.entities['giftbond'] ?? []).some((b) => !b['ended']);
  if (!witches.length && !bonds) return;
  for (const g of world.entities['gift'] ?? []) {
    const next = nextSpell(content, g);
    const p = next && personOf(world, g['person'] as number);
    if (!p || p['status'] !== 'alive') continue;
    const t = teacherOf(ctx, g, witches);
    if (!t || !together(ctx, p, t.p)) continue;
    // By a stone circle an hour of lessons counts `circle.lessons` times (V-354 q2).
    const hours = byCircle(world, content, p) ? content.works.circle.lessons : 1;
    Object.assign(g, { lesson: (g['lesson'] as number) + hours, by: t.p.id });
    if ((g['lesson'] as number) >= content.gift.learn.hours) learnt(ctx, g, p, t, next!.id);
  }
}
