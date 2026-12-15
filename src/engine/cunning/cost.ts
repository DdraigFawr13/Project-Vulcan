// What an enchantment costs its holder (P7 Slice 6, V-343 defaults), rolled each hour for every
// enchanted tool a grown-up holds: 1 in its school's `odds` (cunning.json `enchant.schools`). Fire
// scorches and life cuts (a light wound, health's own line), water chills them (the chill caught,
// after a line), air and mind cost an hour's sleep (a line). Earth's cost, the slower walk, rolls
// nothing (band walk.ts reads it). A child never holds one (band tools.ts), so no cost falls on a
// child. Each firing is counted on the charm, its last line kept, for the item page.
import { pronouns, type EntityRow } from '../core/index.ts';
import { entityOf, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { expose, wound } from '../health/index.ts';
import { changeNeed, needOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { toolOf } from '../goods/index.ts';

const WOUNDS: Readonly<Record<string, { kind: string; parts: readonly string[] }>> = {
  burn: { kind: 'burn', parts: ['left-arm', 'right-arm'] },
  cut: { kind: 'cut', parts: ['left-arm', 'right-arm', 'left-leg', 'right-leg'] },
};

/** The holder of a charm's tool now, if it is held by a living grown-up. */
function holderOf(ctx: SystemContext, c: EntityRow): EntityRow | undefined {
  const item = entityOf(ctx.world, 'item', c['item'] as number);
  if (!item || item['state'] !== 'held') return undefined;
  const p = personOf(ctx.world, item['owner'] as number);
  return p && p['status'] === 'alive' && grown(ctx.world, ctx.content, p) ? p : undefined;
}

/** The hourly roll of every held enchantment's cost. */
export function charmCosts(ctx: SystemContext): void {
  const { world, content } = ctx;
  for (const c of world.entities['charm'] ?? []) {
    const def = content.cunning.enchant.schools[c['school'] as string];
    const p = def?.odds ? holderOf(ctx, c) : undefined;
    if (!def || !p) continue;
    const sleepy = def.cost === 'wake' || def.cost === 'dreams';
    if (sleepy !== (p['doing'] === 'sleep') || ctx.rng().int(def.odds) !== 0) continue;
    const line = fire(ctx, p, c, def.cost, def.what);
    if (!line) continue;
    c['costs'] = (c['costs'] as number) + 1;
    c['costLine'] = line;
  }
}

/** Fires one cost on `p`; the line it wrote (0 if none). */
function fire(ctx: SystemContext, p: EntityRow, c: EntityRow, cost: string, what: string): number {
  const { world, content } = ctx;
  const item = entityOf(world, 'item', c['item'] as number)!;
  const kind = content.tools.kinds.find((k) => k.id === toolOf(content, item)?.kind);
  const tool = kind?.name ?? 'tool';
  const said = what.replace('{their}', pronouns(p).their).replace('{tool}', tool);
  const hurt = WOUNDS[cost];
  if (hurt) {
    const part = hurt.parts[ctx.rng().int(hurt.parts.length)]!;
    const w = { part, kind: hurt.kind, severity: 'light', what: said, where: '', place: '' };
    return wound(ctx, p, w, [c['line'] as number], false)['line'] as number;
  }
  const line = ctx.emit('enchant.cost', {
    causes: [c['line'] as number].filter((l) => l > 0),
    actors: [p.id],
    data: { name: p['name'] as string, what: said },
  });
  if (cost === 'chill') expose(ctx, p, 'chill', said, [line], { sure: true });
  else {
    const rest = needOf(world, p.id, 'rest');
    if (rest) changeNeed(content, rest, -content.life.sleep.bed);
  }
  return line;
}
