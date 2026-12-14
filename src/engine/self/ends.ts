// How an ambition ends (6U Slice 5, V-282 q2, q4, q5): met (a line and `memory`), given up after
// two years with no step closer (a line naming what was missing and `gaveUp`), lost to another
// after one prize (a line naming the winner, `lost` about them, and `rival` both ways), or with
// its holder in the ground (a line at the burial). Each sets `ended`; `failed` says how it failed
// (`gone` for one ended by what it needed going, or by a blow, `blows.ts`: both read "given up").
import { pronouns, type AmbitionDef, type EntityRow } from '../core/index.ts';
import { personName } from '../entity/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { ambitionText, skillName } from './tables.ts';

export const defOf = (ctx: SystemContext, a: EntityRow): AmbitionDef | undefined =>
  ctx.content.self.ambitions.find((d) => d.id === a['ambition']);

const close = (ctx: SystemContext, a: EntityRow, failed: string, line = 0): void => {
  a['ended'] = ctx.world.tick;
  a['failed'] = failed;
  a['end'] = line;
  for (const key of [`died#${a.id}`, `loss#${a.id}`, `loss#${a.id}@`]) delete ctx.state[key];
};

const textOf = (ctx: SystemContext, a: EntityRow, p: EntityRow): string =>
  ambitionText(ctx.content, a, pronouns(p).their, ctx.world);

/** Fills `{skill}`, `{their}`, `{them}` and `{about}` in a content phrase. */
export function phrase(ctx: SystemContext, words: string, a: EntityRow, p: EntityRow): string {
  const { their, them } = pronouns(p);
  return words
    .replace('{skill}', skillName(ctx.content, a['skill'] as string))
    .replace('{their}', their)
    .replace('{them}', them)
    .replace('{about}', personName(ctx.world, a['about']));
}

/** Met: `cause` is what reached it. */
export function meet(ctx: SystemContext, a: EntityRow, p: EntityRow, cause: number): void {
  const line = ctx.emit('self.fulfilled', {
    causes: [...new Set([cause, a['line'] as number])].filter((c) => c > 0),
    actors: [p.id],
    data: { name: p['name'] as string, text: textOf(ctx, a, p) },
  });
  a['done'] = 1;
  close(ctx, a, '', line);
  addMemory(ctx, p.id, ctx.content.self.ambition.memory, line);
}

/** Given up (V-282 q2), or ended by the one it needed going (`missing` overrides the entry's). */
export function giveUp(
  ctx: SystemContext,
  a: EntityRow,
  p: EntityRow,
  cause: number,
  missing?: string,
): void {
  const def = defOf(ctx, a);
  const why = phrase(ctx, missing ?? def?.missing ?? '', a, p);
  const line = ctx.emit('self.gaveUp', {
    causes: [...new Set([cause, a['line'] as number])].filter((c) => c > 0),
    actors: [p.id],
    data: { name: p['name'] as string, text: textOf(ctx, a, p), missing: why },
  });
  close(ctx, a, missing === undefined ? 'gave-up' : 'gone', line);
  addMemory(ctx, p.id, ctx.content.self.ambition.gaveUp, line, a['about'] as number);
}

/** Lost to `winner` (V-282 q4): `why` says how, from the entry's view ("{winner} wed Aldith"). */
export function lose(
  ctx: SystemContext,
  a: EntityRow,
  p: EntityRow,
  winner: number,
  cause: number,
  why: string,
): void {
  const { lost, rival } = ctx.content.self.ambition;
  const name = personName(ctx.world, winner);
  const line = ctx.emit('self.lost', {
    causes: [...new Set([cause, a['line'] as number])].filter((c) => c > 0),
    actors: [p.id, winner],
    data: {
      ...{ name: p['name'] as string, text: textOf(ctx, a, p), winner: name },
      why: phrase(ctx, why, a, p).replace('{winner}', name),
    },
  });
  close(ctx, a, 'lost', line);
  addMemory(ctx, p.id, lost, line, winner);
  addMemory(ctx, p.id, rival, line, winner);
  addMemory(ctx, winner, rival, line, p.id);
}

/** Its holder died wanting it (V-282 q5): a line at the burial, `buried`. */
export function diedWanting(ctx: SystemContext, a: EntityRow, p: EntityRow, buried: number): void {
  const line = ctx.emit('self.diedWanting', {
    causes: [buried, a['line'] as number],
    actors: [p.id],
    data: { name: p['name'] as string, text: textOf(ctx, a, p) },
  });
  close(ctx, a, 'died', line);
}

/** Ended with no line: its holder left the valley, or died and was never buried. */
export const endQuietly = (ctx: SystemContext, a: EntityRow, failed: string): void =>
  close(ctx, a, failed);
