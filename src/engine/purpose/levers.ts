// The levers a promise or an aim moves (Phase 8P Slice 5, V-418): the ones the player has, set in the
// same words and lines, each citing the promise or the aim. An aim keeps what each stood at and
// puts it back at its end, unless it was moved since.
import { buildWantOf, setBuildWant } from '../build/index.ts';
import { takeAsk } from '../asks/index.ts';
import type { AimLever, EngineContent, WorldState } from '../core/index.ts';
import { setStock, stockOf, wantOf } from '../goods/index.ts';
import { decree, settingOf } from '../law/index.ts';
import type { SystemContext } from '../sim/index.ts';

type Kept = Exclude<AimLever['lever'], 'ask'>;

/** A lever moved: what it stood at and what it was set to. */
export interface Moved {
  lever: Kept;
  id: string;
  was: string;
  to: string;
}

/** Every line a moved lever may write. */
export const LEVER_LINES = [
  ...['law.set', 'law.answered', 'goods.stockSet', 'build.wantSet', 'ask.taken'],
  'command.refused',
] as const;

/** Where a lever stands now, as its order names it. */
export function standsAt(
  world: WorldState,
  content: EngineContent,
  lever: Kept,
  id: string,
): string {
  if (lever === 'law') return settingOf(world, content, id).id;
  if (lever === 'build') return String(buildWantOf(world, content, id).level);
  return (stockOf(world, id)?.['level'] as string | undefined) ?? '';
}

function move(ctx: SystemContext, lever: Kept, id: string, to: string, cause: number): void {
  if (lever === 'law') decree(ctx, id, to, cause);
  else if (lever === 'build') setBuildWant(ctx, { kind: id, level: Number(to) }, cause);
  else setStock(ctx, { good: id, level: to }, cause);
}

/** Whether pulling `levers` would change anything: an ask always, a stock already where it is asked
 * only while the aim asks `of`, more than its plate keeps. */
export const wouldMove = (
  world: WorldState,
  content: EngineContent,
  levers: readonly AimLever[],
  of = 0,
): boolean =>
  levers.some(({ lever, id, to, unless }) => {
    if (lever === 'ask') return true;
    const at = standsAt(world, content, lever, id);
    if (at !== to && !unless?.includes(at)) return true;
    return lever === 'stock' && of > wantOf(world, content, id);
  });

/** Moves each lever not there already (nor at one of its `unless`, which ask for more), citing `cause`; an ask is taken up and stays so. Returns
 * those to put back. */
export function pull(
  ctx: SystemContext,
  levers: readonly AimLever[],
  cause: number,
  ask = 0,
): Moved[] {
  const out: Moved[] = [];
  for (const { lever, id, to, unless } of levers) {
    if (lever === 'ask') {
      takeAsk(ctx, { ask, level: Number(to) }, cause);
      continue;
    }
    const was = standsAt(ctx.world, ctx.content, lever, id);
    if (was === to || unless?.includes(was)) continue;
    move(ctx, lever, id, to, cause);
    out.push({ lever, id, was, to });
  }
  return out;
}

/** Puts each lever back where it stood, unless it was moved since. */
export function putBack(ctx: SystemContext, moved: readonly Moved[], cause: number): void {
  for (const m of moved)
    if (standsAt(ctx.world, ctx.content, m.lever, m.id) === m.to)
      move(ctx, m.lever, m.id, m.was, cause);
}
