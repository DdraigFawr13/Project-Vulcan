// A faction's name (V-318, Phase 6 review): a stock name from content ("The Lean Mouths") made
// the valley's own by a `colony.faction.named` pattern: after one of its members ("Kolbur's Lean
// Mouths") or the valley ("The Lean Mouths of Cwm Teglfawr"). A faction formed again against the
// same setting within `keepName` days takes its old name: the stock, the pattern and the member are
// kept in state, so the name comes back even once that member has died.
import { TICKS_PER_DAY, type EngineContent, type WorldState } from '../core/index.ts';
import { valleyOf } from '../region/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { factionsOf } from './tables.ts';

/** A faction's name and what it was made from: `stock` 1-based in its stock names (0 for none),
 * `how` the pattern, `lead` the member it is named after. */
export interface FactionName {
  name: string;
  stock: number;
  how: number;
  lead: number;
}

const fill = (text: string, words: Record<string, string | undefined>): string =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => words[k] ?? '');

/** Stock name `stock` made the valley's own by pattern `how` after member `lead`; patterns whose
 * words this valley lacks (a plain seed has no valley name) are skipped; none fits: the stock. */
export function localName(
  world: WorldState,
  content: EngineContent,
  stock: string,
  how: number,
  lead: number,
): string {
  const who = world.entities['person']?.find((p) => p.id === lead)?.['name'] as string | undefined;
  const words = { who, place: valleyOf(world.seed, content)?.valley.name, stock };
  words.stock = stock.replace(/^The /, '');
  const fits = content.colony.faction.named.filter((n) =>
    [...n.matchAll(/\{(\w+)\}/g)].every((m) => words[m[1] as keyof typeof words]),
  );
  return fits.length ? fill(fits[how % fits.length]!, words) : stock;
}

/** State key for the name a faction against `law`'s `setting` last went by. */
const nameKey = (law: string, setting: string): string => `faction:${law}.${setting}`;

/** A new faction's name from `stocks`, after one of `members`: its old one if it broke up within
 * `keepName` days and the name is free, else the first free one, turning with the day; else
 * `fallback`. */
export function nameFaction(
  ctx: SystemContext,
  law: string,
  setting: string,
  stocks: readonly string[],
  members: readonly number[],
  fallback: string,
): FactionName {
  const { world, content, state } = ctx;
  const taken = new Set(factionsOf(world).map((f) => f['name'] as string));
  const key = nameKey(law, setting);
  const at = state[`${key}:at`];
  const old = state[key] ?? 0;
  if (
    at !== undefined &&
    old &&
    world.tick - at <= content.colony.faction.keepName * TICKS_PER_DAY
  ) {
    const [how, lead] = [state[`${key}:how`] ?? 0, state[`${key}:lead`] ?? 0];
    const name = stocks[old - 1] && localName(world, content, stocks[old - 1]!, how, lead);
    if (name && !taken.has(name)) return { name, stock: old, how, lead };
  }
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  const lead = members[day % Math.max(1, members.length)] ?? 0;
  for (let k = 0; k < stocks.length; k += 1) {
    const stock = ((day + k) % stocks.length) + 1;
    const name = localName(world, content, stocks[stock - 1]!, day, lead);
    if (!taken.has(name)) return { name, stock, how: day, lead };
  }
  return { name: fallback, stock: 0, how: 0, lead: 0 };
}

/** Kept as a faction breaks up, for one formed again within `keepName` days. */
export function keepName(
  ctx: SystemContext,
  law: string,
  setting: string,
  f: { stock: number; how: number; lead: number },
): void {
  const key = nameKey(law, setting);
  Object.assign(ctx.state, {
    [key]: f.stock,
    [`${key}:at`]: ctx.world.tick,
    [`${key}:how`]: f.how,
    [`${key}:lead`]: f.lead,
  });
}
