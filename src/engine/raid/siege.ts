// The siege (P8 Slice 5, V-381 q2): `askAfter` hours after they camp, one of them comes to the
// green and asks about a fifth of what they want, by the deadline. A day later (`answerAfter`; the
// tribute card is open meanwhile, V-429) the elder, else the most
// trusted grown-up, speaks for the valley and carries out the Tribute law as they read it: Pay
// (each house its share; those who refuse the law keep theirs back), Haggle (half; taken if as
// many of the valley keep arms as they number, else the elder weighs paying or refusing by
// nature), Refuse (they wait to the deadline, then come in). Paid, they go home.
import {
  cheb,
  dayMonth,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  type EngineContent,
  type EntityRow,
  type LawSettingDef,
  type WorldState,
} from '../core/index.ts';
import { spotOf } from '../band/index.ts';
import { elderOf, trustOf } from '../colony/index.ts';
import { alive, removeEntity, tableOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { inMilitia } from '../defence/index.ts';
import { flocksOf, keptOf } from '../flock/index.ts';
import { fromStore } from '../goods/index.ts';
import { lawDef, settingOf, weigh } from '../law/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { askFor, grownNow } from './take.ts';
import { raidAsk, fill, goodsWords, raidersOf } from './tables.ts';
import { walkOff } from './walk.ts';

/** The law raiders' ask is answered under. */
export const TRIBUTE = 'tribute';

/** Who speaks for the valley: the elder, else the most trusted grown-up. */
export function speakerOf(world: WorldState, content: EngineContent): EntityRow | undefined {
  const all = alive(world).filter((p) => grown(world, content, p));
  const elder = all.find((p) => p.id === elderOf(world));
  if (elder) return elder;
  const trust = (p: EntityRow) => trustOf(world, content, p).trust;
  return [...all].sort((a, b) => trust(b) - trust(a) || a.id - b.id)[0];
}

/** How `p` reads the Tribute law at `s`: as set, or by their own nature when they refuse it. */
export function readingOf(
  world: WorldState,
  content: EngineContent,
  p: EntityRow,
  s: LawSettingDef,
): 'pay' | 'haggle' | 'refuse' {
  if (weigh(world, content, p.id, s).answer === 'refuses') return natureOf(world, content, p);
  return s.tribute ?? 'haggle';
}

/** By nature (the Pay setting weighed by themself): pay, or refuse. */
function natureOf(world: WorldState, content: EngineContent, p: EntityRow): 'pay' | 'refuse' {
  const pay = lawDef(content, TRIBUTE)!.settings.find((s) => s.tribute === 'pay')!;
  const { answer } = weigh(world, content, p.id, pay, { alone: true });
  return answer === 'refuses' ? 'refuse' : 'pay';
}

/** The ask, `askAfter` hours after they camp: one of them names it and the deadline. With nothing
 * here they want, they go home. */
export function askTribute(ctx: SystemContext, raid: EntityRow): void {
  const { world, content } = ctx;
  const { ask, beasts } = askFor(world, content, raid['count'] as number);
  if (!ask.length && !beasts) {
    const why = content.raids.words['left.nothing']!;
    const data = { neighbour: raid['neighbour'] as string, why };
    ctx.emit('raid.left', { causes: [raid['line'] as number], data });
    Object.assign(raid, { state: 'gone', ended: 'nothing' });
    return walkOff(ctx, raid);
  }
  Object.assign(raid, { ask: JSON.stringify(ask), beasts });
  const by = raidersOf(world, raid)[0];
  raid['asked'] = ctx.emit('raid.asked', {
    causes: [raid['line'] as number],
    data: {
      ...{ name: (by?.['name'] as string) ?? '', neighbour: raid['neighbour'] as string },
      ...{ goods: goodsWords(content, ask, beasts), count: raid['count'] as number },
      date: dayMonth(content.calendar, raid['due'] as number),
    },
  });
}

/** One minute at the camp: the ask, then a day for the valley to think (its decision card), then
 * the answer; given again if the Tribute law is set otherwise while they wait. */
export function campMinute(ctx: SystemContext, raid: EntityRow): void {
  const { world, content } = ctx;
  const s = content.raids.siege;
  const camped = Math.floor((world.tick - (raid['at'] as number)) / TICKS_PER_HOUR);
  if (!raid['asked']) {
    if (camped >= s.askAfter) askTribute(ctx, raid);
    return;
  }
  if (world.tick % TICKS_PER_DAY === s.graze.hour * TICKS_PER_HOUR) driveGrazing(ctx, raid);
  if (camped < s.askAfter + s.answerAfter) return;
  if (raid['setting'] !== settingOf(world, content, TRIBUTE).id) answer(ctx, raid);
}

/** A beast at pasture on the camp's side of the green is driven off, some days. */
function driveGrazing(ctx: SystemContext, raid: EntityRow): void {
  const { world, content } = ctx;
  const g = content.raids.siege.graze;
  if (!ctx.rng().chance(g.chance)) return;
  const camp = { x: raid['cx'] as number, y: raid['cy'] as number, z: 0 };
  const out = flocksOf(world)
    .flatMap((f) => keptOf(world, f))
    .find((a) => cheb(spotOf(a), camp) <= g.reach);
  if (!out) return;
  removeEntity(world, 'animal', out.id);
  ctx.emit('raid.drove', {
    causes: [raid['line'] as number],
    data: { neighbour: raid['neighbour'] as string },
  });
}

/** The speaker answers under the Tribute law (q2). */
function answer(ctx: SystemContext, raid: EntityRow): void {
  const { world, content } = ctx;
  const w = content.raids.words;
  const p = speakerOf(world, content);
  const s = settingOf(world, content, TRIBUTE);
  const how = p ? readingOf(world, content, p, s) : 'pay';
  Object.assign(raid, { answer: how, setting: s.id });
  raid['answered'] = ctx.emit('raid.answered', {
    causes: [raid['asked'] as number],
    actors: p ? [p.id] : [],
    data: {
      ...{ elder: (p?.['name'] as string) ?? w['nobody']!, setting: s.name },
      ...{ neighbour: raid['neighbour'] as string, answer: w[`answer.${how}`]! },
    },
  });
  if (how === 'pay') pay(ctx, raid, 1);
  else if (how === 'haggle' && p) haggle(ctx, raid, p);
}

/** Half offered: taken if as many keep arms as they number, else the speaker weighs by nature. */
function haggle(ctx: SystemContext, raid: EntityRow, p: EntityRow): void {
  const { world, content } = ctx;
  const w = content.raids.words;
  const arms = grownNow(ctx).filter((q) => inMilitia(world, content, q)).length;
  const taken = arms >= (raid['count'] as number);
  const then = taken ? 'pay' : natureOf(world, content, p);
  const half = raidAsk(raid).map(([k, n]) => [k, Math.ceil(n / 2)] as [string, number]);
  const outcome = taken
    ? w['haggle.taken']!
    : fill(w['haggle.whole']!, { name: p['name'] as string, then: w[`nature.${then}`]! });
  const line = ctx.emit('raid.offered', {
    causes: [raid['answered'] as number],
    actors: [p.id],
    data: {
      ...{ elder: p['name'] as string, neighbour: raid['neighbour'] as string },
      ...{ goods: goodsWords(content, half, Math.ceil((raid['beasts'] as number) / 2)), outcome },
    },
  });
  raid['answered'] = line;
  if (then === 'refuse') raid['answer'] = 'refuse';
  else pay(ctx, raid, taken ? 2 : 1);
}

/** Pays the ask (halved by `part` 2): each house its share, those refusing the law keep theirs
 * back (V-381 q2); then they strike camp within `siege.leave` hours. */
function pay(ctx: SystemContext, raid: EntityRow, part: number): void {
  const { world, content } = ctx;
  const all = grownNow(ctx);
  // Only a law that says Pay has anyone holding back from it.
  const asked = settingOf(world, content, TRIBUTE).tribute === 'pay';
  const hid = tableOf(world, 'answer').filter(
    (a) =>
      asked &&
      a['law'] === TRIBUTE &&
      a['answer'] === 'refuses' &&
      all.some((p) => p.id === a['person']),
  );
  const hiders = all.filter((p) => hid.some((a) => a['person'] === p.id));
  const keep = (n: number) =>
    Math.ceil(n / part) -
    Math.floor((Math.ceil(n / part) * hiders.length) / Math.max(1, all.length));
  const paid = raidAsk(raid).map(([k, n]) => [k, fromStore(world, k, keep(n))] as [string, number]);
  const beasts = driveOff(ctx, keep(raid['beasts'] as number));
  const names = hiders.map((p) => p['name'] as string);
  const w = content.raids.words;
  raid['paid'] = ctx.emit('raid.paid', {
    causes: [raid['answered'] as number],
    data: {
      ...{ neighbour: raid['neighbour'] as string, goods: goodsWords(content, paid, beasts) },
      hid: names.length ? fill(w['hid']!, { names: names.join(', '), their: 'their' }) : '',
    },
  });
  Object.assign(raid, { state: 'paid', ended: 'paid' });
}

/** Takes up to `n` kept beasts, the newest first; how many. */
export function driveOff(ctx: SystemContext, n: number): number {
  const { world } = ctx;
  let got = 0;
  for (const f of flocksOf(world))
    for (const a of [...keptOf(world, f)].reverse()) {
      if (got >= n) return got;
      removeEntity(world, 'animal', a.id);
      got += 1;
    }
  return got;
}
