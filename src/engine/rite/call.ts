// The weather-caller's call (P7 Slice 7 part 3, V-354 q4 and defaults). Their path is a
// callings.json dark entry; its act `call` (read through entity `darkActs`) is due once in
// `every` days while the sky asks it of their school: a drought callings.json `dark.sky.after`
// days past its start for a Gifted of water, a hard frost for one of air (entity `skyNeed`). On
// their working day they walk out to the finished stone circle, if there is one, else call where
// they stand, and after `sky.minutes` call: their power (gift row, the circle's or a ring's lift,
// the act's `harder`) at `strong` or more brings rain tomorrow (the drought ends on it) or the
// warm wind (`warm` degrees tomorrow, river ice untouched); under it a shower that eases the
// drought `ease` days, or a breath of `breath` degrees. The call is a row of table `skycall` the
// weather reads at midnight (entity `skyCallsOn`), and a line citing the need and their teaching:
// `rite.called`, or `rite.strained` for a weak one. It costs a cast's rest (half by the circle);
// a weak or harder call costs the overcast's rest and its toll, gift.json `cast.burn` in 100.
import { pronouns, TICKS_PER_DAY, today, type DarkActs, type EntityRow } from '../core/index.ts';
import { addEntity, byCircle, darkActs, pathOf, skyCallsOn, skyNeed } from '../entity/index.ts';
import type { Schemas, SkyNeed } from '../entity/index.ts';
import { giftOf, liftOf } from '../gift/index.ts';
import { addMemory, changeNeed, needOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { CALL, finishedCircle, RITE, stopRite, toCircle } from './common.ts';

export const SKY_TABLES: Schemas = {
  /** A call: by `caller`, `kind` rain, shower, warm or breath, answered on `day`; `by` the days a
   * shower eases or the degrees a wind lifts; `line` its line; the flood it was blamed for
   * (`blamed`, the blame's line) and the bank that eased it (`eased`). */
  skycall: {
    ...{ caller: 'entity', kind: 'text', day: 'int', by: 'int', line: 'event' },
    ...{ blamed: 'event', eased: 'event' },
  },
};

interface Due {
  act: NonNullable<DarkActs['call']>;
  g: EntityRow;
  need: SkyNeed;
}

/** The call `p` should make now, if one is due. */
export function callDue(ctx: SystemContext, p: EntityRow): Due | undefined {
  const { world, content } = ctx;
  const act = darkActs(world, content, p.id).call;
  if (!act || p['status'] !== 'alive') return undefined;
  const last = ctx.state[`call@${p.id}`] ?? -Infinity;
  if (world.tick - last < act.every * TICKS_PER_DAY) return undefined;
  const g = giftOf(world, p.id);
  if (!g?.['taught']) return undefined;
  const need = skyNeed(world, content, g['school'] as string, content.callings.dark.sky.after);
  if (!need || skyCallsOn(world, today(world) + 1).length) return undefined;
  return { act, g, need };
}

/** A call due: out to the circle (or here and now); true while at it. */
export function takeUpCall(ctx: SystemContext, p: EntityRow): boolean {
  if (!callDue(ctx, p)) return false;
  const c = finishedCircle(ctx.world);
  Object.assign(p, { job: RITE, what: CALL, target: c?.id ?? -1, work: -1 });
  return callMinute(ctx, p);
}

/** A minute toward the call: walk to the circle, then call for `sky.minutes`. */
export function callMinute(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const due = callDue(ctx, p);
  if (!due) return stopRite(p);
  const c = finishedCircle(world);
  if (c && !byCircle(world, content, p) && (p['work'] as number) < 0) {
    if ((p['path'] as number[]).length || toCircle(ctx, p, c)) return true;
  }
  if ((p['work'] as number) < 0) p['work'] = content.callings.dark.sky.minutes;
  p['work'] = (p['work'] as number) - 1;
  if ((p['work'] as number) > 0) return true;
  call(ctx, p, due);
  return stopRite(p);
}

/** What the call brings, by need and strength: its kind and its `by`. */
function outcome(ctx: SystemContext, need: SkyNeed, strong: boolean) {
  const sky = ctx.content.callings.dark.sky;
  if (need.kind === 'drought')
    return strong ? { kind: 'rain', by: 0 } : { kind: 'shower', by: sky.ease };
  return strong ? { kind: 'warm', by: sky.warm } : { kind: 'breath', by: sky.breath };
}

/** The call itself: the row the weather answers, its line, and its cost. */
function call(ctx: SystemContext, p: EntityRow, { act, g, need }: Due): void {
  const { world, content } = ctx;
  const sky = content.callings.dark.sky;
  const at = byCircle(world, content, p);
  const power = (g['power'] as number) + liftOf(ctx, p) + (act.harder ?? 0);
  const strong = power >= sky.strong;
  const { kind, by } = outcome(ctx, need, strong);
  const did = sky.words[kind as 'rain']
    .replace('{days}', String(need.days))
    .replace('{temp}', String(need.temp))
    .replace('{lift}', String(by));
  const harder = act.harder ? sky.words.harder.replace('{they}', pronouns(p).they) : '';
  const line = ctx.emit(strong ? 'rite.called' : 'rite.strained', {
    causes: [...new Set([need.cite, g['taught'] as number])].filter((l) => l > 0),
    actors: [p.id],
    data: { name: p['name'] as string, did, where: at ? sky.words.circle : '', harder, kind },
  });
  const day = today(world) + 1;
  addEntity(world, 'skycall', { caller: p.id, kind, day, by, line, blamed: 0, eased: 0 });
  ctx.state[`call@${p.id}`] = world.tick;
  pay(ctx, p, { over: !strong || !!act.harder, weak: !strong, at }, line);
}

interface Cost {
  over: boolean;
  weak: boolean;
  at: boolean;
}

/** Rest spent (a cast's, or the overcast's; by the circle `circle.rest` per cent of it); a weak
 * call leaves its memory, and one past their strength may take its toll. */
function pay(ctx: SystemContext, p: EntityRow, how: Cost, line: number): void {
  const { over, weak, at } = how;
  const { content } = ctx;
  const c = content.gift.cast;
  const share = at ? content.works.circle.rest : 100;
  const rest = needOf(ctx.world, p.id, 'rest');
  if (rest) changeNeed(content, rest, -Math.round((c.rest * (over ? c.over : 1) * share) / 100));
  if (!over) return;
  if (weak && pathOf(ctx.world, p.id))
    addMemory(ctx, p.id, content.callings.dark.sky.strained, line);
  if (ctx.rng().int(100) < c.burn) addMemory(ctx, p.id, c.toll, line);
}
