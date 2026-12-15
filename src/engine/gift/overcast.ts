// Overcasting (P7 Slice 3, V-332 q3): a life, a house or a harvest at stake pushes a grown Gifted
// past the day's casts or their tiredness, once for each such trouble, never one a day. The spell
// works at half strength and costs gift.json `cast.over` times the rest. Never a child (cast.ts).
// Each takes a toll `cast.burn` in 100 (burnt.ts).
import { pronouns, type EntityRow } from '../core/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { spend, type Target } from './cast.ts';
import { seeCast } from './seen.ts';

/** The troubles kept (keys of the last few overcasts), so one trouble is overcast once. */
const KEEP = 8;

/** One overcast for trouble `t.hard`, if not already overcast for it. */
export function overcast(
  ctx: SystemContext,
  g: EntityRow,
  p: EntityRow,
  spell: string,
  t: Target,
  why: string,
): void {
  const hard = t.hard!;
  const kept = String(g['troubles'] ?? '')
    .split('|')
    .filter((x) => x);
  if (kept.includes(hard.key)) return;
  const c = ctx.content.gift.cast;
  spend(ctx, g, p, spell, c.over);
  const what = t.run(true);
  const pr = pronouns(p);
  const say = (k: string) =>
    (c.words[k] ?? '').replace('{they}', pr.they).replace('{their}', pr.their);
  const name = ctx.content.abilities.find((a) => a.id === spell)?.name ?? spell;
  const line = ctx.emit('gift.overcast', {
    causes: [...new Set([t.cite, g['taught'] as number].filter((l) => l > 0))],
    actors: [p.id],
    data: {
      ...{ name: p['name'] as string, their: pr.their, spell: name.toLowerCase() },
      ...{ half: say('half'), need: hard.need, why: say(why), what },
    },
  });
  // The toll (part 2): `burn` in 100 a step on the burnt-out path (engine dark reads the memory).
  if (ctx.rng().int(100) < c.burn) addMemory(ctx, p.id, c.toll, line);
  Object.assign(g, {
    over: (g['over'] as number) + 1,
    overLine: line,
    castLine: line,
    troubles: [...kept, hard.key].slice(-KEEP).join('|'),
  });
  seeCast(ctx, g, p, spell, t);
}
