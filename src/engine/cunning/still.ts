// The still (P7 Slice 6, V-343 q1): only a taught, grown Gifted of one of the still's schools (life,
// water, mind) or a hedge-witch who stayed works it, as part of the work of the gift (the Work
// sheet's gift row, V-041; people `jobtable.ts`). While the draughts held and brewing are under
// the Draughts plate and a still stands, such a one goes beside it, works `minutes` (shorter with
// the Healing skill, which they practise) and makes the draught the store holds least of whose
// inputs it has: the inputs come out of the store as it is made (as the chandler's do), the
// draught is laid beside the still for haulers, and it costs the maker one cast of rest
// (gift.json `cast.rest`). One line a draught, naming maker and what is left.
import { pronouns, type EngineContent, type EntityRow, type WorldState } from '../core/index.ts';
import { furnitureOf } from '../build/index.ts';
import { grown } from '../family/index.ts';
import { giftOf, isGifted, isWitch } from '../gift/index.ts';
import { haveOf, inStore, itemsOf, takeFrom, wantOf } from '../goods/index.ts';
import { changeNeed, needOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { goBeside, layAround, people, practise, skillOf } from '../band/index.ts';
import { besideWork, stopWork } from './work.ts';
import type { DraughtDef } from '../core/index.ts';

/** Whether a beast stands lame now (harm.ts's `lame` table): the salve is wanted only then. */
const anyLame = (world: WorldState): boolean => (world.entities['lame'] ?? []).length > 0;

/** The `what` a still maker's gift job carries. */
export const STILL = 'still';

/** Whether `p` can work a still: taught, grown, Gifted of its schools or a witch who stayed. */
export function canStill(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const g = giftOf(world, p.id);
  if (!g?.['taught'] || !isGifted(content, g['tier'] as string)) return false;
  if (p['status'] !== 'alive' || !grown(world, content, p)) return false;
  if (content.cunning.still.schools.includes(g['school'] as string)) return true;
  return isWitch(ctx, p) && !((p['guest'] as number) > 0);
}

/** The still standing, if one does. */
export const stillOf = (world: WorldState, content: EngineContent): EntityRow | undefined =>
  furnitureOf(world).find(
    (f) => f['kind'] === content.cunning.still.piece && f['state'] === 'built',
  );

/** Stacks of `kind` lying in the store (not carried). */
export const storeStacks = (world: WorldState, kind: string): EntityRow[] =>
  itemsOf(world).filter(
    (i) =>
      i['kind'] === kind &&
      !i['holder'] &&
      inStore(world, i['x'] as number, i['y'] as number, i['z'] as number),
  );

export const inStoreOf = (world: WorldState, kind: string): number =>
  storeStacks(world, kind).reduce((n, i) => n + (i['count'] as number), 0);

const hasInputs = (world: WorldState, r: DraughtDef): boolean =>
  Object.entries(r.from).every(([kind, n]) => inStoreOf(world, kind) >= n);

/** The draught wanted now, if any: under the plate (others' brewing counted), the one held least
 * of whose inputs the store has (the first on a tie). */
export function draughtWanted(ctx: SystemContext, p: EntityRow): DraughtDef | undefined {
  const { world, content } = ctx;
  const brewing = people(world).filter((q) => q.id !== p.id && q['what'] === STILL).length;
  const full = haveOf(world, content, 'draughts') + brewing >= wantOf(world, content, 'draughts');
  // The salve (`only: lame`) is wanted whenever a beast is lame and none is held, plate or not.
  return content.cunning.still.recipes
    .filter((r) => hasInputs(world, r))
    .filter((r) => (r.only ? anyLame(world) && !haveOf(world, content, r.makes) : !full))
    .map((r) => ({ r, held: haveOf(world, content, r.makes) }))
    .sort((a, b) => a.held - b.held)[0]?.r;
}

export const tired = (ctx: SystemContext, p: EntityRow): boolean => {
  const rest = needOf(ctx.world, p.id, 'rest');
  const low = ctx.content.life.needs.find((n) => n.id === 'rest')?.low ?? 0;
  return !!rest && (rest['value'] as number) < low;
};

/** Takes up a draught at the still, from the gift row; true when on the way. */
export function takeUpStill(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  if (!canStill(ctx, p) || tired(ctx, p)) return false;
  const still = stillOf(world, content);
  const r = still && draughtWanted(ctx, p);
  if (!still || !r) return false;
  if (!goBeside(ctx, p, still['x'] as number, still['y'] as number, still['z'] as number))
    return false;
  const job = content.gift.cast.job.id;
  Object.assign(p, { job, what: STILL, target: still.id, work: -1, make: r.id });
  return true;
}

/** A minute at the still: walk there, work, then make the draught. False when it is over. */
export function stillMinute(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const still = stillOf(world, content);
  const r = content.cunning.still.recipes.find((x) => x.id === p['make']);
  if (!still || still.id !== p['target'] || !r || !hasInputs(world, r)) return stopWork(p);
  const care = content.health.care;
  const skill = content.jobs.find((j) => j.id === care.job)?.skill ?? '';
  const at = { x: still['x'] as number, y: still['y'] as number, z: still['z'] as number };
  const step = besideWork(ctx, p, at, () => {
    const level = skillOf(world, p, skill);
    return Math.ceil((content.cunning.still.minutes * care.skilled) / (care.skilled + level));
  });
  if (step === 'lost') return stopWork(p);
  if (step === 'go') return true;
  practise(ctx, p, skill, 0);
  if (step === 'work') return true;
  brew(ctx, p, still, r);
  return stopWork(p) || true;
}

/** Takes the inputs, lays the draught beside the still and spends the maker's rest. */
function brew(ctx: SystemContext, p: EntityRow, still: EntityRow, r: DraughtDef): void {
  const { world, content } = ctx;
  for (const [kind, n] of Object.entries(r.from)) {
    let left = n;
    for (const s of storeStacks(world, kind)) left -= takeFrom(world, s, left);
  }
  const rest = needOf(world, p.id, 'rest');
  if (rest) changeNeed(content, rest, -content.gift.cast.rest);
  const g = giftOf(world, p.id)!;
  const w = content.cunning.still.words;
  const line = ctx.emit('still.brewed', {
    causes: [still['made'] as number, g['taught'] as number].filter((c) => c > 0),
    actors: [p.id],
    data: {
      name: p['name'] as string,
      what: r.name,
      cost: (w['cost'] ?? '').replace('{them}', pronouns(p).them),
      left: haveOf(world, content, 'draughts') + 1,
    },
  });
  layAround(ctx, r.makes, 1, { x: still['x'] as number, y: still['y'] as number, z: 0 }, line);
}
