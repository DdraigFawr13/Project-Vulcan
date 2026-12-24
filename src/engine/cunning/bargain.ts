// The bargain-witch's trade (P7 Slice 6 part 4, V-343 q4, q5 and defaults). Her path is a
// callings.json dark entry; what its stages do is read here through entity `darkActs`, so the
// dark module need not know the still or the ward. Daily at callings.json `hour`:
// - `cunning` (every `every` days): a sick grown-up who is not her kin and not under a warded
//   roof pays `count` goods from the store into her stash, and she eases the sickness a day
//   sooner with the gift (`cunning.eased`), at one cast of rest; with nobody to ease, she finds a
//   thief's stash or sees a weak young beast through (services.ts), the same line;
// - `curse` (every `every` days): a buyer, a grown-up of cunning.json `curse.buyers`' tempers
//   holding a fresh grudge (`curse.grudges`: bad blood and the avenger's wrongs) about another
//   living grown-up, pays `count` goods; the one named takes one harm (harm.ts: a wasting fever
//   that never kills by itself, a field row soured, a beast lamed; `cunning.cursed`, Secret
//   until traced), unless a ward against witchcraft stands over their
//   door: then it is turned aside and the carver names witch and buyer (`cunning.stopped`).
// Never on a child: buyer and cursed are both grown, checked here. Tracing is trace.ts.
import type { EntityRow } from '../core/index.ts';
import { itemName, TICKS_PER_DAY } from '../core/index.ts';
import { homeName } from '../build/index.ts';
import {
  addEntity,
  alive,
  darkActs,
  entityOf,
  kinOf,
  pathOf,
  personOf,
  moveItem,
} from '../entity/index.ts';
import { wardOn, type Schemas } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { boutOf, homeHouse } from '../health/index.ts';
import { layItem, takeFrom } from '../goods/index.ts';
import { changeNeed, needOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { traitsOf } from '../band/index.ts';
import { inStoreOf, storeStacks, tired } from './still.ts';
import { traced } from './trace.ts';
import { doHarm, pickHarm } from './harm.ts';
import { serviceFor, type Service } from './services.ts';

export const CURSE_TABLES: Schemas = {
  /** A curse sold: by `witch` to `buyer` against `target` (`line` its line, `fee` and `reason` in
   * words); `traced` the line it was traced back by (0 while secret) and `how` (boast, moot,
   * ward). */
  curse: {
    ...{ witch: 'entity', buyer: 'entity', target: 'entity', line: 'event', fee: 'text' },
    ...{ reason: 'text', traced: 'event', how: 'text', harm: 'text' },
  },
};

export const cursesOf = (ctx: SystemContext): EntityRow[] => ctx.world.entities['curse'] ?? [];

/** `n` goods of the pay kind the store holds most, moved into `w`'s stash: the words, or ''. */
function paid(ctx: SystemContext, w: EntityRow, n: number): string {
  const { world, content } = ctx;
  const kind = content.cunning.curse.pay
    .map((k) => ({ k, have: inStoreOf(world, k) }))
    .filter((x) => x.have >= n)
    .sort((a, b) => b.have - a.have)[0]?.k;
  if (!kind) return '';
  let left = n;
  for (const s of storeStacks(world, kind))
    left -= takeFrom(world, s, Math.min(left, s['count'] as number));
  const spot = { x: w['x'] as number, y: w['y'] as number, z: w['z'] as number };
  const id = layItem(world, { kind, count: n, ...spot, made: 0 }, { owner: w.id, state: 'hid' });
  const laid = entityOf(world, 'item', id);
  if (laid) moveItem(laid, { holder: w.id });
  return `${n} ${itemName(content, kind).toLowerCase()}`;
}

/** One cast of rest spent. */
function spend(ctx: SystemContext, w: EntityRow): void {
  const rest = needOf(ctx.world, w.id, 'rest');
  if (rest) changeNeed(ctx.content, rest, -ctx.content.gift.cast.rest);
}

/** Whether `w`'s act `kind` is due today. */
function due(ctx: SystemContext, w: EntityRow, kind: 'cunning' | 'curse'): number {
  const act = darkActs(ctx.world, ctx.content, w.id)[kind];
  if (!act || w['status'] !== 'alive' || tired(ctx, w)) return 0;
  const last = ctx.state[`${kind}@${w.id}`] ?? -Infinity;
  return ctx.world.tick - last >= act.every * TICKS_PER_DAY ? act.count : 0;
}

/** Whether `q`'s home has a ward over its door. */
const underWard = (ctx: SystemContext, q: EntityRow, against?: string): EntityRow | undefined =>
  wardOn(ctx.world, homeHouse(ctx.world, ctx.content, q), against);

/** A sick grown-up to ease: not kin, not under a ward, not with a curse's fever or eased. */
function sickService(ctx: SystemContext, w: EntityRow): Service | undefined {
  const { world, content } = ctx;
  const sick = alive(world)
    .filter((x) => x.id !== w.id && grown(world, content, x) && !kinOf(world, w, x.id))
    .filter((x) => boutOf(world, x.id)?.['state'] === 'sick' && !underWard(ctx, x))
    .filter((x) => boutOf(world, x.id)!['ill'] !== content.cunning.curse.ill)
    .find((x) => !String(boutOf(world, x.id)!['magic']).includes('cunning'));
  if (!sick) return undefined;
  const bout = boutOf(world, sick.id)!;
  const ill = content.health.ills.find((d) => d.id === bout['ill'])?.name ?? 'sickness';
  const deed = content.cunning.curse.deeds.ease
    .replace('{other}', sick['name'] as string)
    .replace('{ill}', ill.replace(/^(the|a) /, ''));
  const apply = () => {
    bout['ends'] = Math.max(world.tick + 60, (bout['ends'] as number) - TICKS_PER_DAY);
    bout['magic'] = [String(bout['magic'] ?? ''), 'cunning'].filter((x) => x).join('|');
  };
  return { deed, causes: [bout['line'] as number], actors: [w.id, sick.id], apply };
}

/** She eases a sick grown-up for goods; with none to ease, does her other cunning work. */
function ease(ctx: SystemContext, w: EntityRow, n: number): void {
  const { world } = ctx;
  const s = sickService(ctx, w) ?? serviceFor(ctx, w);
  if (!s) return;
  const fee = paid(ctx, w, n);
  if (!fee) return;
  s.apply();
  ctx.emit('cunning.eased', {
    causes: [pathOf(world, w.id)?.['line'] as number, ...s.causes].filter((l) => l > 0),
    actors: s.actors,
    data: { name: w['name'] as string, deed: s.deed, fee },
  });
  spend(ctx, w);
  ctx.state[`cunning@${w.id}`] = world.tick;
}

/** A buyer and the one they want cursed, if any: the bad-blood memory behind it. */
function buyerOf(ctx: SystemContext, w: EntityRow) {
  const { world, content } = ctx;
  const c = content.cunning.curse;
  const fit = (x: EntityRow | undefined): x is EntityRow =>
    !!x && x['status'] === 'alive' && x.id !== w.id && grown(world, content, x);
  for (const m of world.entities['memory'] ?? []) {
    if ((m['until'] as number) <= world.tick) continue;
    if (!c.grudges.includes(m['memory'] as string)) continue;
    const buyer = personOf(world, m['person']);
    const target = personOf(world, m['about']);
    if (!fit(buyer) || !fit(target) || buyer.id === target.id || boutOf(world, target.id)) continue;
    const traits = traitsOf(world, buyer);
    if (!c.buyers.some((t) => traits.includes(t))) continue;
    if (
      cursesOf(ctx).some(
        // One curse a grudge: none bought on it before, stopped, traced or not.
        (r) =>
          r['target'] === target.id &&
          r['buyer'] === buyer.id &&
          (r['line'] as number) > (m['line'] as number),
      )
    )
      continue;
    return { buyer, target, m };
  }
  return undefined;
}

const wardHome = (ctx: SystemContext, ward: EntityRow): string => {
  const h = entityOf(ctx.world, 'house', ward['house'] as number);
  return h ? homeName(ctx.world, ctx.content, h) : 'their home';
};

/** She sells a curse. */
function curse(ctx: SystemContext, w: EntityRow, n: number): void {
  const { world, content } = ctx;
  const found = buyerOf(ctx, w);
  if (!found) return;
  const { buyer, target, m } = found;
  const harm = pickHarm(ctx, target);
  if (!harm) return;
  const fee = paid(ctx, w, n);
  if (!fee) return;
  const def = content.memories.find((d) => d.id === m['memory']);
  const said = (def?.text ?? '').replace('{about}', target['name'] as string);
  const reason = said;
  const row = pathOf(world, w.id);
  const ward = underWard(ctx, target, 'witchcraft');
  const names = {
    name: w['name'] as string,
    other: target['name'] as string,
    buyer: buyer['name'] as string,
  };
  const causes = [row?.['line'] as number, m['line'] as number].filter((l) => l > 0);
  ctx.state[`curse@${w.id}`] = world.tick;
  spend(ctx, w);
  if (ward) {
    const carver = personOf(world, ward['carver']);
    const line = ctx.emit('cunning.stopped', {
      causes: [ward['line'] as number, ...causes].filter((l) => l > 0),
      actors: [w.id, target.id, buyer.id, ...(carver ? [carver.id] : [])],
      data: {
        ...names,
        home: wardHome(ctx, ward),
        carver: (carver?.['name'] as string) ?? 'the carver',
      },
    });
    const r = addRow(ctx, w, buyer, target, line, fee, reason);
    traced(ctx, r, 'ward', line, carver ? [carver] : []);
    return;
  }
  const line = ctx.emit('cunning.cursed', {
    causes,
    actors: [w.id, target.id, buyer.id],
    data: {
      ...{ ...names, fee, reason, harm: harm.words },
      secret: row?.['known'] ? '' : ' Secret: nobody knows yet.',
    },
  });
  addRow(ctx, w, buyer, target, line, fee, reason)['harm'] = harm.kind;
  doHarm(ctx, target, harm, line);
}

function addRow(
  ctx: SystemContext,
  w: EntityRow,
  buyer: EntityRow,
  target: EntityRow,
  line: number,
  fee: string,
  reason: string,
): EntityRow {
  const id = addEntity(ctx.world, 'curse', {
    ...{ witch: w.id, buyer: buyer.id, target: target.id, line, fee, reason },
    ...{ traced: 0, how: '', harm: '' },
  });
  return cursesOf(ctx).find((r) => r.id === id)!;
}

/** Daily: each bargain-witch due an easing or a curse does it. */
export function bargainDay(ctx: SystemContext): void {
  const { world, content } = ctx;
  if (Math.floor((world.tick % TICKS_PER_DAY) / 60) !== content.callings.hour) return;
  for (const row of world.entities['path'] ?? []) {
    const w = !row['ended'] ? personOf(world, row['person']) : undefined;
    if (!w) continue;
    const easeN = due(ctx, w, 'cunning');
    if (easeN) ease(ctx, w, easeN);
    const curseN = due(ctx, w, 'curse');
    if (curseN) curse(ctx, w, curseN);
  }
}
