// What an old thing costs, and the gift it may wake (P7 Slice 7 part 2, V-354 q3 and defaults).
// Each day at cunning.json `relic.hour`, for every artifact held, each of its items.json
// `downsides` may fire: `envy`, 1 in `days` and once a season, a grown-up not of the holder's kin
// (the greedy first) comes to covet it (memory `relic.envy`, a grudge a curse can be bought on);
// `theftDraw`, 1 in `days` and once a season, one on the light-fingered's path takes it from its
// holder or the store; `curse`, 1 in `curse`, ill luck on its holder: a fall, or a fever or a
// soured row as a bought curse lays them. Kept a year (awakenings.json `bound-item`), at the turn
// of each month it may wake a gift in its holder, at most to that entry's tier, once a thing.
import { pronouns, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { seasonKey } from '../build/index.ts';
import { traitsOf } from '../band/index.ts';
import { alive, kinOf, pathOf, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { giftOf } from '../gift/index.ts';
import { wound } from '../health/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { doHarm, pickHarm } from './harm.ts';
import { keeps, relicsOf } from './relic.ts';

const LEGS = ['left-leg', 'right-leg'] as const;

/** Each hour: at `relic.hour`, every held thing's costs and its waking roll. */
export function relicDay(ctx: SystemContext): void {
  const { world, content } = ctx;
  const r = content.cunning.relic;
  if (Math.floor((world.tick % TICKS_PER_DAY) / 60) !== r.hour || world.tick % 60) return;
  for (const relic of relicsOf(ctx)) {
    const def = content.items.find((i) => i.id === relic['kind']);
    const holder = personOf(world, relic['holder'] as number);
    const kept = keeps(ctx, holder) ? holder : undefined;
    for (const cost of def?.downsides ?? []) {
      if (cost === 'envy' && kept) envy(ctx, relic, kept);
      if (cost === 'theftDraw') theft(ctx, relic, kept);
      if (cost === 'curse' && kept) curse(ctx, relic, kept);
    }
    if (kept) wake(ctx, relic, kept);
  }
}

/** A cost fired: counted on the thing, its line kept. */
const fired = (relic: EntityRow, line: number): void => {
  relic['costs'] = (relic['costs'] as number) + 1;
  relic['costLine'] = line;
};

/** Envy: a grown-up not of the holder's kin, the greedy first, comes to covet it. */
function envy(ctx: SystemContext, relic: EntityRow, holder: EntityRow): void {
  const { world, content } = ctx;
  const season = seasonKey(world, content);
  if (relic['envied'] === season || ctx.rng().int(content.cunning.relic.days) !== 0) return;
  const can = alive(world).filter(
    (q) => q.id !== holder.id && keeps(ctx, q) && !kinOf(world, holder, q.id),
  );
  const greedy = can.filter((q) => traitsOf(world, q).includes('greedy'));
  const pool = greedy.length ? greedy : can;
  if (!pool.length) return;
  const q = ctx.rng().pick(pool);
  const line = ctx.emit('relic.envied', {
    causes: [relic['line'] as number],
    actors: [q.id, holder.id],
    data: {
      name: q['name'] as string,
      holder: holder['name'] as string,
      thing: relic['form'] as string,
    },
  });
  addMemory(ctx, q.id, content.cunning.relic.envy, line, holder.id);
  relic['envied'] = season;
  fired(relic, line);
}

/** Theft: one on the light-fingered's path takes it, from its holder or the store. */
function theft(ctx: SystemContext, relic: EntityRow, holder: EntityRow | undefined): void {
  const { world, content } = ctx;
  const season = seasonKey(world, content);
  if (relic['stolen'] === season || ctx.rng().int(content.cunning.relic.days) !== 0) return;
  const thieves = alive(world).filter(
    (q) =>
      q.id !== holder?.id &&
      keeps(ctx, q) &&
      content.cunning.curse.find.includes((pathOf(world, q.id)?.['path'] as string) ?? ''),
  );
  if (!thieves.length) return;
  const q = ctx.rng().pick(thieves);
  const line = ctx.emit('relic.stolen', {
    causes: [(relic['costLine'] as number) || (relic['line'] as number)].filter((l) => l > 0),
    actors: [q.id, ...(holder ? [holder.id] : [])],
    data: {
      name: q['name'] as string,
      thing: relic['form'] as string,
      from: (holder?.['name'] as string) ?? 'the store',
    },
  });
  if (holder) addMemory(ctx, holder.id, 'robbed-by', line, q.id);
  Object.assign(relic, { holder: q.id, since: world.tick, stolen: season });
  fired(relic, line);
}

/** The curse: a fall, or a fever or a soured row as a bought curse lays them, on its holder. */
function curse(ctx: SystemContext, relic: EntityRow, holder: EntityRow): void {
  const { content } = ctx;
  const r = content.cunning.relic;
  if (ctx.rng().int(r.curse) !== 0) return;
  const harm = pickHarm(ctx, holder);
  const fall = !harm || harm.kind === 'beast' || ctx.rng().int(3) === 0;
  const pro = pronouns(holder);
  const what = fall
    ? `${holder['name'] as string} ${r.fall.replace('{thing}', relic['form'] as string).replace('{them}', pro.them)}`
    : `${holder['name'] as string}: ${harm!.words.replace('{they}', pro.they)}`;
  const line = ctx.emit('relic.cursed', {
    causes: [relic['line'] as number],
    actors: [holder.id],
    data: { thing: relic['form'] as string, what },
  });
  if (fall) {
    const part = LEGS[ctx.rng().int(LEGS.length)]!;
    const w = { part, kind: 'cut', severity: 'light', what, where: '', place: '' };
    wound(ctx, holder, w, [line], false);
  } else doHarm(ctx, holder, harm!, line);
  fired(relic, line);
}

/** Kept a year, at the turn of a month: 1 in its odds, a gift wakes in its holder, once a thing. */
function wake(ctx: SystemContext, relic: EntityRow, holder: EntityRow): void {
  const { world, content } = ctx;
  const a = content.awakenings.find((x) => x.id === content.cunning.relic.awaken);
  const g = giftOf(world, holder.id);
  if (!a || !g || relic['woke'] || !grown(world, content, holder)) return;
  const days = Math.floor((world.tick - (relic['since'] as number)) / TICKS_PER_DAY);
  if (days < a.afterDays || days % 28 !== 0) return;
  const rank = (t: string) => content.tiers.findIndex((x) => x.id === t);
  if (rank(g['tier'] as string) >= rank(a.maxFromTier)) return;
  if (ctx.rng().int(Math.round(1 / a.monthlyChance)) !== 0) return;
  const tier = content.tiers.find((t) => t.id === a.maxFromTier)!;
  const school = (g['school'] as string) || ctx.rng().pick(content.schools.map((s) => s.id));
  const power = ctx.rng().between(tier.minPower, tier.maxPower);
  const line = ctx.emit('relic.woke', {
    causes: [relic['line'] as number],
    actors: [holder.id],
    data: { thing: relic['form'] as string, school, name: holder['name'] as string },
  });
  Object.assign(g, { tier: tier.id, school, power, why: 'study', line });
  relic['woke'] = line;
}
