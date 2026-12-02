// Choosing a pastime (6U Slice 2, V-273 q1, q5): each grown-up draws two favourites from their
// traits once (`none` without one), a heavy memory of pastimes.json `memories` puts its kind first
// for life, and an unfinished ambition adds practice. The first spell of each kind is a line
// naming the trait or memory that chose it.
import type { EngineContent, EntityRow, PastimeKindDef } from '../core/index.ts';
import { heldMemoriesOf } from '../needs/index.ts';
import { practiceOf } from '../self/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { traitsOf } from '../band/index.ts';

/** A comma list field as its parts. */
export const partsOf = (p: EntityRow, field: string): string[] =>
  ((p[field] as string) || '').split(',').filter(Boolean);

export const kindOf = (content: EngineContent, id: string): PastimeKindDef | undefined =>
  content.pastimes.kinds.find((k) => k.id === id);

/** Whether `q` is away at an outdoor pastime (a walk, snares, fishing): no visitor follows them
 * out (a visit is time together at home). */
export const afield = (ctx: SystemContext, q: EntityRow): boolean =>
  q['doing'] === 'pastime' && kindOf(ctx.content, q['pastime'] as string)?.indoor === false;

/** The skill a kind practises ('' none). */
export const skillFor = (ctx: SystemContext, id: string): string =>
  kindOf(ctx.content, id)?.skill ?? '';

/** Draws `p`'s two favourites from their traits, each with the trait that named it. */
function draw(ctx: SystemContext, p: EntityRow): void {
  const def = ctx.content.pastimes;
  const offered: [string, string][] = [];
  for (const t of traitsOf(ctx.world, p))
    for (const k of def.traits[t] ?? []) if (!offered.some(([o]) => o === k)) offered.push([k, t]);
  if (!offered.length) for (const k of def.none) offered.push([k, '']);
  const rng = ctx.rng();
  const first = offered.splice(rng.int(offered.length), 1)[0]!;
  const second = offered.length ? offered[rng.int(offered.length)]! : first;
  p['favs'] = `${first[0]},${second[0]}`;
  p['favWhy'] = `${first[1]},${second[1]}`;
}

/** A heavy memory of `memories` not yet heeded puts its kind first, for life. */
function heed(ctx: SystemContext, p: EntityRow): void {
  const marks = ctx.content.pastimes.memories;
  const why = partsOf(p, 'favWhy');
  for (const m of heldMemoriesOf(ctx.world, p.id)) {
    const id = m['memory'] as string;
    const mark = marks[id];
    if (!mark || why.includes(id)) continue;
    const favs = partsOf(p, 'favs');
    // Grief and a lost spouse both ask for walks: the first heeded stands (no line each spell).
    if (favs[0] === mark.kind && why[0]! in marks) continue;
    const keep = favs[0] === mark.kind ? 1 : 0;
    p['favs'] = `${mark.kind},${favs[keep] ?? favs[0]}`;
    p['favWhy'] = `${id},${why[keep] ?? why[0]}`;
    // Taken up anew: the next spell of it says why.
    p['pastDone'] = partsOf(p, 'pastDone')
      .filter((d) => !d.startsWith(`${mark.kind}@`))
      .join(',');
    return;
  }
}

/** The kinds to try this spell, in order: the favourites (from a turn of the dice), practice for
 * an ambition, then the fallbacks. */
export function choicesOf(ctx: SystemContext, p: EntityRow): string[] {
  const def = ctx.content.pastimes;
  if (!p['favs']) draw(ctx, p);
  heed(ctx, p);
  const favs = partsOf(p, 'favs');
  if (favs.length > 1 && ctx.rng().int(2) === 1) favs.reverse();
  if (practiceOf(ctx.world, ctx.content, p.id)) favs.push(def.practice);
  return [...new Set([...favs, ...def.fallback])];
}

/** Why `kind` is theirs, in a line's words: the trait or memory, practice's own, else none. */
function whyOf(ctx: SystemContext, p: EntityRow, kind: string): { why: string; cause?: number } {
  const def = ctx.content.pastimes;
  if (kind === def.practice) {
    const goal = practiceOf(ctx.world, ctx.content, p.id);
    return { why: def.practiceWhy, ...(goal ? { cause: goal.line } : {}) };
  }
  const at = partsOf(p, 'favs').indexOf(kind);
  const by = at < 0 ? '' : (partsOf(p, 'favWhy')[at] ?? '');
  const mark = def.memories[by];
  if (mark) {
    const m = heldMemoriesOf(ctx.world, p.id).find((r) => r['memory'] === by);
    return { why: mark.why, ...(m ? { cause: m['line'] as number } : {}) };
  }
  return { why: by ? `being ${by}` : '' };
}

/** The spell of `kind` begins: the first of each favourite is a line naming why (q5); a
 * fallback's first is not. Returns the line its leavings cite: that line, else their arrival. */
export function beginLine(ctx: SystemContext, p: EntityRow, kind: string): number {
  const done = partsOf(p, 'pastDone');
  const had = done.find((d) => d.startsWith(`${kind}@`));
  if (had) return Number(had.slice(kind.length + 1));
  const { why, cause } = whyOf(ctx, p, kind);
  if (!why) return p['arrived'] as number;
  const line = ctx.emit('pastime.tookUp', {
    causes: [cause ?? (p['arrived'] as number)],
    actors: [p.id],
    data: { name: p['name'] as string, pastime: kindOf(ctx.content, kind)?.name ?? kind, why },
  });
  p['pastDone'] = [...done, `${kind}@${line}`].join(',');
  return line;
}

/** The first catch of a kind each person makes is a line (q5); later ones are not. */
export function firstOf(p: EntityRow, what: string): boolean {
  const done = partsOf(p, 'pastDone');
  if (done.includes(`first:${what}`)) return false;
  p['pastDone'] = [...done, `first:${what}`].join(',');
  return true;
}
