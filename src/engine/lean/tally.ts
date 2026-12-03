// What other modules tell the leans (6U Slice 3, V-276), each through the lean system's own state
// and tables: what was made or carted away (`made:<item>`, `sold:<good>`, for the known bar), a
// lake's fish caught and the share it still holds (for the catch), and a cart or the reeve
// carrying the word that makes a lean known.
import {
  clockAt,
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { lakeIndex } from './land.ts';
import { oreMetal, springTale } from './finds.ts';
import { fill, heldLeans, knownLeans, lakesOf, leanDef, leanRow, leanWord } from './tables.ts';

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

/** A deer, boar or goat killed by someone (`leans.game`): counted for the game lean. */
export function gameKilled(world: WorldState, content: EngineContent, species: string): void {
  if (content.leans.game.includes(species)) leanTally(world, 'made:game', 1);
}

/** Vein `what` dug, `n` of it: salt counts for the salt lean, a metal its buyers take for ore. */
export function leanDug(world: WorldState, content: EngineContent, what: string, n: number): void {
  const ore = leanDef(content, 'ore');
  if (what === content.work.cure.salt.item) leanTally(world, 'made:salt', n);
  else if (ore && oreMetal(ore, what)) leanTally(world, 'made:ore', n);
}

/** Lean `r`'s count this year: its tally since the year's start, or for the holy spring the per
 * cent of the living who hold its tale (`of` the living). */
export function yearCount(
  world: WorldState,
  content: EngineContent,
  r: EntityRow,
): { got: number; of: number } {
  const def = leanDef(content, r['kind'] as string)!;
  if (def.known.count !== 'tale:spring')
    return { got: tallyOf(world, def.known.count) - (r['base'] as number), of: 0 };
  const { n, living } = springTale(world, content);
  return { got: living ? Math.floor((n * 100) / living) : 0, of: living };
}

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

/** The steps an angler goes further for a water tile (6U Slice 4): a held, unfailing fish lean
 * sends them `lake.prefer` steps further for a lake still over `lake.out` per cent full. */
export function lakePull(world: WorldState, content: EngineContent): (tile: number) => number {
  const r = leanRow(world, 'fish');
  if (!r || r['state'] === 'gone' || r['state'] === 'failing') return () => 0;
  const at = lakeIndex(world);
  const { out, prefer } = content.leans.lake;
  return (tile) => ((at[tile] ?? -1) >= 0 && fishShare(world, tile) > out ? prefer : 0);
}

/** A cart or the reeve (`by`) carries the word down the road (`line`): each lean whose bar was
 * passed since becomes known, citing it; past `keep` known, the weakest is forgotten. */
export function carryWord(ctx: SystemContext, line: number, by: string): void {
  const { world, content } = ctx;
  for (const r of heldLeans(world)) {
    if (!(r['due'] as number) || r['state'] !== 'open' || !line) continue;
    const def = leanDef(content, r['kind'] as string)!;
    const of = r['of'] as number;
    const n = of ? Math.round(((r['got'] as number) * of) / 100) : (r['got'] as number);
    // The next lean known after one was lost names the lean it takes the place of (V-279 q5).
    const old = lostLean(world, content);
    const known = ctx.emit('lean.known', {
      causes: [line, r['line'] as number, ...(old ? [old.gone] : [])],
      data: {
        by,
        word: leanWord(def, r),
        made: fill(def.known.words, { n, living: of }),
        turn: old ? fill(content.leans.turn, { old: old.word }) : '',
      },
    });
    if (old) old.row['once'] = 0;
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
    const now = yearCount(world, content, r).got;
    return (Math.max(r['last'] as number, now) * 100) / def.known.bar;
  };
  const weak = known
    .filter((r) => r !== just)
    .sort((a, b) => share(a) - share(b) || a.id - b.id)[0]!;
  const def = leanDef(content, weak['kind'] as string)!;
  ctx.emit('lean.forgotten', {
    causes: [cause, weak['known'] as number],
    data: { word: leanWord(def, weak) },
  });
  Object.assign(weak, { state: weak['state'] === 'failing' ? 'failing' : 'open', was: 'open' });
  weak['known'] = 0;
  weak['base'] = tallyOf(world, def.known.count);
  // Not known again this year: the spring's count is a standing share, not a tally that restarts.
  weak['quiet'] = clockAt(world.tick, content.calendar).year;
}

/** "fish and wool": the words the valley is known for, or ''. */
export function knownFor(world: WorldState, content: EngineContent): string {
  return listed(knownLeans(world).map((r) => leanWord(leanDef(content, r['kind'] as string)!, r)));
}

const listed = (words: readonly string[]): string =>
  words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : (words[0] ?? '');

/** The lean lost while known whose "once known for" still stands (`once` days, V-279 q5), the
 * latest first: its row, word and gone line. */
function lostLean(world: WorldState, content: EngineContent) {
  const since = world.tick - content.leans.once * TICKS_PER_DAY;
  const row = (world.entities['lean'] ?? [])
    .filter((r) => r['state'] === 'gone' && (r['once'] as number) > since)
    .sort((a, b) => (b['once'] as number) - (a['once'] as number))[0];
  if (!row) return undefined;
  const def = leanDef(content, row['kind'] as string)!;
  return { row, word: leanWord(def, row), gone: row['gone'] as number };
}

/** "wool": the words the valley was once known for, lost within `once` days and not yet replaced
 * by a lean newly known, or ''. */
export function onceKnown(world: WorldState, content: EngineContent): string {
  const since = world.tick - content.leans.once * TICKS_PER_DAY;
  return listed(
    (world.entities['lean'] ?? [])
      .filter((r) => r['state'] === 'gone' && (r['once'] as number) > since)
      .map((r) => leanWord(leanDef(content, r['kind'] as string)!, r)),
  );
}

/** The lord's ask this year for a lean the valley is known for, marking it asked; undefined if
 * none is known or one was asked for this year already. */
export function leanAsk(
  ctx: SystemContext,
): { what: string; good: string; count: number } | undefined {
  const { world, content } = ctx;
  const year = clockAt(world.tick, content.calendar).year;
  const asks = knownLeans(world).filter((k) => leanDef(content, k['kind'] as string)!.ask);
  const r = asks.find((k) => (k['asked'] as number) !== year);
  if (!r || asks.some((k) => (k['asked'] as number) === year)) return undefined;
  r['asked'] = year;
  const ask = leanDef(content, r['kind'] as string)!.ask!;
  const what = (r['what'] as string) || '';
  return { ...ask, what: fill(ask.what, { what }), good: fill(ask.good, { what }) };
}

/** The goods each lean the valley is known for draws buyers for, with its word and known line
 * (none for a lean that sells nothing, the holy spring). */
export const buyersOf = (world: WorldState, content: EngineContent) =>
  knownLeans(world)
    .map((r) => {
      const def = leanDef(content, r['kind'] as string)!;
      return { def, word: leanWord(def, r), line: r['known'] as number };
    })
    .filter((b) => b.def.buys.length > 0);

export { leanRow };
