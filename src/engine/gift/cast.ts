// Spells at work (P7 Slice 3, V-332). A taught Gifted casts a spell they know as part of the work
// they already chose (V-041): kindle at the hearth they cook or tend at, mend and shape stone at
// the wall and the quarry, and, lying down in a frost, warm a room for the house they sleep in.
// Each cast costs gift.json `cast.rest` of the 10,000 rest, at most the spell's `usesPerDay` and
// the tier's `maxUsesPerDay` in all, and none once Tired. A hard frost on a lived-in house pushes
// a grown caster past that once (an overcast, overcast.ts). A child casts only their first spell
// and never overcasts (V-250 q6).
import { pronouns, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { grown } from '../family/index.ts';
import { firesOf, pieceOfFire, placeOf } from '../fire/index.ts';
import { personOf } from '../entity/index.ts';
import { changeNeed, needOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { warmTarget } from './warm.ts';
import { isGifted, spellsOf } from './tables.ts';

/** What a cast would do now and the line it hangs on; `hard` when need pushes an overcast. */
export interface Target {
  /** Does it, at full strength or half, and returns the words of what it did. */
  run: (half: boolean) => string;
  /** The line the cast cites (their work, a fire, the weather). */
  cite: number;
  /** Always worth a line (a house warmed in a frost), not only the first time. */
  tell: boolean;
  /** A trouble that pushes an overcast: its key (one overcast each) and words. */
  hard?: { key: string; need: string };
}

/** Uses of each spell today, `spell=n|…`. */
function usesOf(g: EntityRow): Map<string, number> {
  const out = new Map<string, number>();
  for (const part of String(g['uses'] ?? '').split('|')) {
    const [k, n] = part.split('=');
    if (k) out.set(k, Number(n) || 0);
  }
  return out;
}

/** How many casts are left today of `spell` and in all. */
function left(ctx: SystemContext, g: EntityRow, spell: string): number {
  const { content } = ctx;
  const uses = usesOf(g);
  const per = content.abilities.find((a) => a.id === spell)?.effect?.usesPerDay ?? 0;
  const tier = content.tiers.find((t) => t.id === g['tier']);
  let all = 0;
  for (const n of uses.values()) all += n;
  return Math.min(per - (uses.get(spell) ?? 0), (tier?.caps?.maxUsesPerDay ?? 0) - all);
}

/** The nearest lit fire within the tender's reach of `p` on the surface. */
function fireNear(ctx: SystemContext, p: EntityRow): EntityRow | undefined {
  const near = ctx.content.work.fire.tend.near;
  let best: EntityRow | undefined;
  let bestD = near + 1;
  if (p['z'] !== 0) return undefined;
  for (const f of firesOf(ctx.world)) {
    if (!f['lit']) continue;
    const piece = pieceOfFire(ctx.world, f);
    if (!piece) continue;
    const d = Math.max(
      Math.abs((piece['x'] as number) - (p['x'] as number)),
      Math.abs((piece['y'] as number) - (p['y'] as number)),
    );
    if (d < bestD) [best, bestD] = [f, d];
  }
  return best;
}

/** Kindle: the fire they work at burns on `minutes` without wood. */
function kindleTarget(ctx: SystemContext, p: EntityRow, minutes: number): Target | undefined {
  const f = fireNear(ctx, p);
  // Nothing to save while the fire holds more than a tender would top it to.
  if (!f || (f['fuel'] as number) > ctx.content.work.fire.tend.top) return undefined;
  const where = placeOf(ctx.world, ctx.content, pieceOfFire(ctx.world, f)).where;
  return {
    run: (half) => {
      f['fuel'] = (f['fuel'] as number) + (half ? minutes >> 1 : minutes);
      return (ctx.content.gift.cast.words['kindle'] ?? '').replace('{where}', where);
    },
    cite: (p['took'] as number) || (f['line'] as number),
    tell: false,
  };
}

/** Mend, shape stone: `minutes` of the work in hand go at twice the pace (the knack's hand). */
function handTarget(
  ctx: SystemContext,
  g: EntityRow,
  p: EntityRow,
  mins: number,
): Target | undefined {
  if (g['hand']) return undefined;
  const job = p['job'] as string;
  const work = (ctx.content.jobs.find((j) => j.id === job)?.name ?? job).toLowerCase();
  return {
    run: (half) => {
      Object.assign(g, { hand: half ? mins >> 1 : mins, handJob: job, shown: 1 });
      const st = ctx.world.systems['gift'];
      if (st) st['hands'] = (st['hands'] ?? 0) + 1;
      return (ctx.content.gift.cast.words['hand'] ?? '').replace('{work}', work);
    },
    cite: (p['took'] as number) || (g['taught'] as number),
    tell: false,
  };
}

/** What casting `spell` would do for `p` this hour, if anything. */
function targetOf(ctx: SystemContext, g: EntityRow, p: EntityRow, spell: string) {
  const def = ctx.content.gift.cast.spells[spell];
  if (!def) return undefined;
  if (def.does === 'warm') return warmTarget(ctx, p);
  const atWork = p['doing'] === 'work' && !!def.jobs?.includes(p['job'] as string);
  if (!atWork) return undefined;
  if (def.does === 'kindle') return kindleTarget(ctx, p, def.minutes ?? 0);
  return handTarget(ctx, g, p, def.minutes ?? 0);
}

/** The spells `p` may cast: a child only their first (V-332). */
function castable(ctx: SystemContext, g: EntityRow, p: EntityRow): string[] {
  const known = spellsOf(g);
  return grown(ctx.world, ctx.content, p) ? known : known.slice(0, 1);
}

/** Spends the rest and counts the cast; returns whether it is the first of this spell (an
 * overcast ignores it: its own line always tells). */
export function spend(
  ctx: SystemContext,
  g: EntityRow,
  p: EntityRow,
  spell: string,
  times: number,
) {
  const rest = needOf(ctx.world, p.id, 'rest');
  if (rest) changeNeed(ctx.content, rest, -ctx.content.gift.cast.rest * times);
  const uses = usesOf(g);
  uses.set(spell, (uses.get(spell) ?? 0) + 1);
  g['uses'] = [...uses].map(([k, n]) => `${k}=${n}`).join('|');
  g['casts'] = (g['casts'] as number) + 1;
  const cast = String(g['cast'] ?? '')
    .split('|')
    .filter((x) => x);
  if (cast.includes(spell)) return false;
  g['cast'] = [...cast, spell].join('|');
  return true;
}

/** One cast: the rest, the effect and (the first time, or when it mattered) a line. */
function cast(ctx: SystemContext, g: EntityRow, p: EntityRow, spell: string, t: Target): void {
  const first = spend(ctx, g, p, spell, 1);
  const what = t.run(false);
  if (!first && !t.tell) return;
  const w = ctx.content.gift.cast.words;
  const name = ctx.content.abilities.find((a) => a.id === spell)?.name ?? spell;
  const line = ctx.emit('gift.cast', {
    causes: [...new Set([t.cite, g['taught'] as number].filter((l) => l > 0))],
    actors: [p.id],
    data: {
      ...{ name: p['name'] as string, spell: name.toLowerCase(), what },
      first: first ? (w['first'] ?? '').replace('{they}', pronouns(p).they) : '',
    },
  });
  g['castLine'] = line;
}

/** Whether `p` is too tired to cast (rest under its warning line). */
function tired(ctx: SystemContext, p: EntityRow): boolean {
  const rest = needOf(ctx.world, p.id, 'rest');
  const low = ctx.content.life.needs.find((n) => n.id === 'rest')?.low ?? 0;
  return !!rest && (rest['value'] as number) < low;
}

/** One Gifted's hour: each spell they may cast, if it would do something. */
function castFor(ctx: SystemContext, g: EntityRow, p: EntityRow, over: Overcast): void {
  const isGrown = grown(ctx.world, ctx.content, p);
  for (const spell of castable(ctx, g, p)) {
    const t = targetOf(ctx, g, p, spell);
    if (!t) continue;
    const spent = left(ctx, g, spell) <= 0;
    const worn = tired(ctx, p);
    if (!spent && !worn) cast(ctx, g, p, spell, t);
    else if (isGrown && t.hard) over(ctx, g, p, spell, t, spent ? 'spent' : 'tired');
  }
}

export type Overcast = (
  ctx: SystemContext,
  g: EntityRow,
  p: EntityRow,
  spell: string,
  t: Target,
  why: string,
) => void;

/** Each hour: every taught Gifted awake at work (or lying down in a frost) casts what helps. */
export function castHour(ctx: SystemContext, over: Overcast): void {
  const { world, content } = ctx;
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  for (const g of world.entities['gift'] ?? []) {
    if (!g['taught'] || !isGifted(content, g['tier'] as string)) continue;
    const p = personOf(world, g['person'] as number);
    if (p?.['status'] !== 'alive') continue;
    if (g['castDay'] !== day) Object.assign(g, { castDay: day, uses: '' });
    castFor(ctx, g, p, over);
  }
}
