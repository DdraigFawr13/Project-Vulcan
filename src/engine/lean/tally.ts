// What other modules tell the leans (6U Slice 3, V-276), each through the lean system's own state
// and tables: what was made or carted away (`made:<item>`, `sold:<good>`, for the known bar), a
// lake's fish caught and the share it still holds (for the catch), and a cart or the reeve
// carrying the word that makes a lean known.
import { clockAt, type EngineContent, type EntityRow, type WorldState } from '../core/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { lakeIndex } from './land.ts';
import { heldLeans, knownLeans, lakesOf, leanDef, leanRow } from './tables.ts';

/** The lean system's state, as other systems reach it. */
const stateOf = (world: WorldState): Record<string, number> =>
  (world.systems['lean'] ??= {}) as Record<string, number>;

/** Adds `n` to tally `key` (`made:fish`, `sold:logs`). */
export function leanTally(world: WorldState, key: string, n: number): void {
  if (n <= 0) return;
  const s = stateOf(world);
  s[key] = (s[key] ?? 0) + n;
}

/** A tally now. */
export const tallyOf = (world: WorldState, key: string): number => stateOf(world)[key] ?? 0;

/** Fish caught at water tile `tile`: counted, and taken from its lake if it is one. */
export function fishCaught(world: WorldState, tile: number, n: number): void {
  leanTally(world, 'made:fish', n);
  const lake = lakesOf(world)[lakeIndex(world)[tile] ?? -1];
  if (lake) lake['fish'] = Math.max(0, (lake['fish'] as number) - n);
}

/** The per cent of a full catch chance water tile `tile` gives: its lake's share of the fish it
 * holds full, or 100 for other water. */
export function fishShare(world: WorldState, tile: number): number {
  const lake = lakesOf(world)[lakeIndex(world)[tile] ?? -1];
  if (!lake || !(lake['full'] as number)) return 100;
  return Math.floor(((lake['fish'] as number) * 100) / (lake['full'] as number));
}

/** A cart or the reeve (`by`) carries the word down the road (`line`): each lean whose bar was
 * passed since becomes known, citing it; past `keep` known, the weakest is forgotten. */
export function carryWord(ctx: SystemContext, line: number, by: string): void {
  const { world, content } = ctx;
  for (const r of heldLeans(world)) {
    if (!(r['due'] as number) || r['state'] !== 'open' || !line) continue;
    const def = leanDef(content, r['kind'] as string)!;
    const n = r['got'] as number;
    const known = ctx.emit('lean.known', {
      causes: [line, r['line'] as number],
      data: { by, word: def.word, made: def.known.words.replace('{n}', String(n)) },
    });
    Object.assign(r, { state: 'known', known, due: 0, since: world.tick });
    forgetWeakest(ctx, known, r);
  }
}

/** Past `keep` known leans, the one furthest under its bar (last year or this, whichever is
 * more) is forgotten, never the one just made known; its tally starts again from now, so it must
 * pass its bar anew before the word goes out again. */
function forgetWeakest(ctx: SystemContext, cause: number, just: EntityRow): void {
  const { world, content } = ctx;
  const known = knownLeans(world);
  if (known.length <= content.leans.keep) return;
  const share = (r: EntityRow) => {
    const def = leanDef(content, r['kind'] as string)!;
    const now = tallyOf(world, def.known.count) - (r['base'] as number);
    return (Math.max(r['last'] as number, now) * 100) / def.known.bar;
  };
  const weak = known
    .filter((r) => r !== just)
    .sort((a, b) => share(a) - share(b) || a.id - b.id)[0]!;
  const def = leanDef(content, weak['kind'] as string)!;
  ctx.emit('lean.forgotten', {
    causes: [cause, weak['known'] as number],
    data: { word: def.word },
  });
  Object.assign(weak, { state: weak['state'] === 'failing' ? 'failing' : 'open', was: 'open' });
  weak['known'] = 0;
  weak['base'] = tallyOf(world, def.known.count);
}

/** "fish and wool": the words the valley is known for, or ''. */
export function knownFor(world: WorldState, content: EngineContent): string {
  const words = knownLeans(world).map((r) => leanDef(content, r['kind'] as string)!.word);
  return words.length > 1
    ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`
    : (words[0] ?? '');
}

/** The lord's ask this year for a lean the valley is known for, marking it asked; undefined if
 * none is known or one was asked for this year already. */
export function leanAsk(
  ctx: SystemContext,
): { what: string; good: string; count: number } | undefined {
  const { world, content } = ctx;
  const year = clockAt(world.tick, content.calendar).year;
  const r = knownLeans(world).find((k) => (k['asked'] as number) !== year);
  if (!r || knownLeans(world).some((k) => (k['asked'] as number) === year)) return undefined;
  r['asked'] = year;
  return leanDef(content, r['kind'] as string)!.ask;
}

/** The goods each lean the valley is known for draws buyers for, with its known line. */
export const buyersOf = (world: WorldState, content: EngineContent) =>
  knownLeans(world).map((r) => ({
    def: leanDef(content, r['kind'] as string)!,
    line: r['known'] as number,
  }));

export { leanRow };
