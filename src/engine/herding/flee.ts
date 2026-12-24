// Fight or flee (P5.4a, V-109, V-111): the first thing a person's round asks (care.ts `danger`).
// Awake on the surface, with a predator in sight (8 tiles by day, 4 at night) that is not at its
// den, they decide once a sighting: STAND if bold (a bold trait, no timid one), armed (holding a
// tool of a content `armed` kind) and not alone (another within `together` tiles standing or bold
// and armed); else FLEE to the nearest house with a shut room, or away from the predator. The
// decisions of everyone who sees it in one go are one line, `wild.sighted`, naming each, at most
// an hour (the later come to their own, silently). Stance is `doing`: `stand` or `flee`, which
// holds while a predator stays in sight. Nobody is ordered (V-041); it is their own nerve.
import {
  clockAt,
  type EngineContent,
  type EntityRow,
  cheb,
  TICKS_PER_DAY,
  type WorldState,
} from '../core/index.ts';
import { dirFrom, greenOf, housesOf, houseName, rectOf, roomTilesAt } from '../build/index.ts';
import { isDown, stopFor } from '../health/index.ts';
import { hoursOf } from '../law/index.ts';
import { addMemory, needOf } from '../needs/index.ts';
import { canReach, type Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { animalsOf, packOf, whenWord } from '../wild/index.ts';
import { inCry } from './cry.ts';
import { armedWith, breaking, readyToStand, weigh, type Weighed } from './courage.ts';
import { grown } from '../family/index.ts';
import { lineOf, people, spotOf, walkTo } from '../band/index.ts';

/** Whether `p` is awake on the surface and on their feet: someone a predator can be seen by. */
export const upAndAbout = (ctx: SystemContext, p: EntityRow): boolean =>
  p['status'] === 'alive' && p['z'] === 0 && p['doing'] !== 'sleep' && !isDown(ctx.world, p.id);

/** Whether it is night by the folk's clock (content `folk.night`). */
export function isNight(ctx: SystemContext): boolean {
  const { from, to } = ctx.content.wild.folk.night;
  const hour = clockAt(ctx.world.tick, ctx.content.calendar).hour;
  return hour >= from || hour < to;
}

/** Whether `p` stands in a shut room (a house with a door, built): out of the predator's way. */
export const sheltered = (ctx: SystemContext, p: EntityRow): boolean =>
  p['z'] === 0 && !!roomTilesAt(ctx.world, ctx.content, p['x'] as number, p['y'] as number);

export { armedWith, readyToStand };

/** The wolves and bears away from their den, kept for the tick: everyone's round asks, and on
 * most minutes the list is empty and the round moves on at once. */
const PREDATORS = new WeakMap<object, { tick: number; list: EntityRow[] }>();
export function predatorsOf(ctx: SystemContext): EntityRow[] {
  const kept = PREDATORS.get(ctx.world);
  if (kept && kept.tick === ctx.world.tick) return kept.list;
  const list = awayFromDen(ctx.world, ctx.content);
  PREDATORS.set(ctx.world, { tick: ctx.world.tick, list });
  return list;
}

/** The same, read afresh from the world alone, for the map's read of a fight (look.ts). */
export function awayFromDen(world: WorldState, content: EngineContent): EntityRow[] {
  const pack = packOf(world);
  const den = pack ? { x: pack['denX'] as number, y: pack['denY'] as number, z: 0 } : undefined;
  const far = content.wild.folk.den;
  return animalsOf(world).filter((a) => a['pack'] !== 0 && (!den || cheb(spotOf(a), den) > far));
}

/** The predators `p` sees now: within sight, not at the den. */
function seenBy(ctx: SystemContext, p: EntityRow): EntityRow[] {
  const folk = ctx.content.wild.folk;
  const sight = isNight(ctx) ? folk.sight.night : folk.sight.day;
  return predatorsOf(ctx).filter((a) => cheb(spotOf(a), spotOf(p)) <= sight);
}

/** The nearest house with a shut room that `p` can reach: where to run, and its name. */
export function shelterFor(
  ctx: SystemContext,
  p: EntityRow,
): { spot: Spot; house: string } | undefined {
  const { world, content } = ctx;
  const here = spotOf(p);
  const rooms = housesOf(world)
    .map((h) => ({
      h,
      spot: {
        x: (h['x'] as number) + Math.floor((h['w'] as number) / 2),
        y: (h['y'] as number) + Math.floor((h['h'] as number) / 2),
        z: 0,
      },
    }))
    .filter((r) => !!roomTilesAt(world, content, r.spot.x, r.spot.y))
    .sort((a, b) => cheb(a.spot, here) - cheb(b.spot, here) || a.h.id - b.h.id);
  for (const { h, spot } of rooms)
    if (canReach(content, world.map, here, spot))
      return { spot, house: houseName(world, content, (h['of'] as number) || h.id) };
  return undefined;
}

/** Sets `p` fleeing: to a shelter, else away from `from`. Returns the house name, if any. */
function runFrom(ctx: SystemContext, p: EntityRow, from: Spot): string | undefined {
  const here = spotOf(p);
  if (sheltered(ctx, p)) {
    p['path'] = [];
    return houseNear(ctx, p);
  }
  const shelter = shelterFor(ctx, p);
  if (shelter && walkTo(ctx, p, shelter.spot)) return shelter.house;
  const map = ctx.world.map;
  const [sx, sy] = [Math.sign(here.x - from.x) || 1, Math.sign(here.y - from.y) || 1];
  for (let far = 10; far > 0; far -= 3) {
    const to = {
      x: Math.max(0, Math.min(map.width - 1, here.x + sx * far)),
      y: Math.max(0, Math.min(map.height - 1, here.y + sy * far)),
      z: 0,
    };
    if (walkTo(ctx, p, to)) break;
  }
  return undefined;
}

/** The name of the house `p` stands in. */
function houseNear(ctx: SystemContext, p: EntityRow): string | undefined {
  const { world, content } = ctx;
  const h = housesOf(world).find((r) => {
    const rect = rectOf(r);
    const [x, y] = [p['x'] as number, p['y'] as number];
    return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
  });
  return h ? houseName(world, content, (h['of'] as number) || h.id) : undefined;
}

/** Children in danger (V-376 q5): for each child of `group` out of shelter, the grown-up awake
 * within `carry.near` tiles who chooses to take them in, a parent first, else the nearest. */
function takeIn(
  ctx: SystemContext,
  group: readonly EntityRow[],
  awake: readonly EntityRow[],
): Map<number, EntityRow> {
  const { world, content } = ctx;
  const out = new Map<number, EntityRow>();
  // One fallen on, running to a cry or already standing is in a fight: not free to carry.
  const free = (q: EntityRow) => !['held', 'answer', 'stand'].includes(q['doing'] as string);
  for (const child of group) {
    if (grown(world, content, child) || sheltered(ctx, child)) continue;
    const far = (q: EntityRow) => cheb(spotOf(q), spotOf(child));
    const parent = (q: EntityRow) => (q.id === child['mother'] || q.id === child['father'] ? 0 : 1);
    const by = awake
      .filter((q) => !out.has(q.id) && grown(world, content, q) && free(q))
      .filter((q) => far(q) <= content.fight.carry.near)
      .sort((a, b) => parent(a) - parent(b) || far(a) - far(b) || a.id - b.id)[0];
    if (by) out.set(by.id, child);
  }
  return out;
}

/** The carrier goes for the child's shelter (else away from `from`): out of the fight. */
function carryIn(ctx: SystemContext, by: EntityRow, child: EntityRow, from: Spot): void {
  stopFor(ctx, by, false);
  Object.assign(by, { path: [], doing: 'flee' });
  const shelter = shelterFor(ctx, child);
  if (!shelter || !walkTo(ctx, by, shelter.spot)) runFrom(ctx, by, from);
}

/** Each one's choice in words: "Kolbur stood (hardy, a spear in hand)", "Ivy ran for the hall
 * (low spirits)", "Arn chose to take Bera in". */
function choiceWords(
  ctx: SystemContext,
  q: EntityRow,
  choice: Weighed | undefined,
  house: string | undefined,
): string {
  const words = ctx.content.fight.courage.words;
  const name = q['name'] as string;
  const why = choice?.why.length ? choice.why.join(', ') : '';
  if (choice?.stand) return words.stood.replace('{name}', name).replace('{why}', why);
  const to = house ? ` for the ${house}` : '';
  const ran = words.ran.replace('{name}', name).replace('{to}', to);
  return why ? ran.replace('{why}', why) : ran.replace(' ({why})', '');
}

/** What a sighting line cites: the pack come to the midden, else its hunger, else the pack. */
function sightCause(world: SystemContext['world']): number {
  const pack = packOf(world)!;
  return (
    ((pack['visiting'] && pack['shown'] ? pack['line'] : 0) as number) ||
    (pack['hungryLine'] as number) ||
    (pack['line'] as number)
  );
}

/** `p`'s choice in words, or nothing when a line within `courage.retell` days told them making
 * the same choice, to stand or not (a pack laid up by the town had two standers told every hour
 * of every night for months, Anvil 2026-12-21). What is told goes in `told` till the line is out. */
function retold(
  ctx: SystemContext,
  p: EntityRow,
  stood: boolean,
  words: string,
  told: Map<number, number>,
): string[] {
  const { state, world } = ctx;
  const days = ctx.content.fight.courage.retell;
  for (const k of Object.keys(state))
    if (k.startsWith('toldAt') && world.tick - state[k]! >= days * TICKS_PER_DAY) {
      delete state[k];
      delete state[`told${k.slice(6)}`];
    }
  const said = stood ? 2 : 1;
  if (state[`told${p.id}`] === said) return [];
  told.set(p.id, said);
  return [words];
}

/** The decisions of everyone newly in sight of a predator, as one group: each weighs standing
 * (courage.ts), a grown-up near a child takes them in, and the `wild.sighted` line (when none was
 * written in the hour) names each choice and its reasons. */
function decide(ctx: SystemContext, group: readonly EntityRow[], seen: EntityRow): void {
  const { world, content, state } = ctx;
  const folk = content.wild.folk;
  const awake = people(world).filter((q) => upAndAbout(ctx, q));
  const carried = takeIn(ctx, group, awake);
  // 6B balance: a bold, armed neighbour who has not seen it yet still counts (else a lone watcher
  // with a friend beside them always ran: nobody stood in ten years on four seeds).
  const allies = (q: EntityRow): boolean =>
    !carried.has(q.id) && (q['doing'] === 'stand' || readyToStand(ctx, q));
  const near = (a: EntityRow, b: EntityRow) => cheb(spotOf(a), spotOf(b)) <= folk.together;
  const choices = new Map<number, Weighed>();
  for (const q of group) {
    if (carried.has(q.id)) continue;
    const beside = awake.filter((o) => o.id !== q.id && near(o, q) && allies(o));
    const danger = group.filter((o) => o.id !== q.id && near(o, q));
    choices.set(q.id, weigh(ctx, q, beside, danger, Math.max(1, seenBy(ctx, q).length)));
  }
  const told: string[] = [];
  const fresh = new Map<number, number>();
  const cause = sightCause(world);
  // A new reason the pack is here (hungry now, come to the midden): everyone is told again.
  if (state['sightedCause'] !== cause)
    for (const k of Object.keys(state)) if (k.startsWith('told')) delete state[k];
  const children = new Set([...carried.values()].map((c) => c.id));
  for (const q of group) {
    if (carried.has(q.id)) continue;
    stopFor(ctx, q, false);
    q['path'] = [];
    const choice = choices.get(q.id);
    if (choice?.stand) q['doing'] = 'stand';
    else q['doing'] = 'flee';
    const house = choice?.stand ? undefined : runFrom(ctx, q, spotOf(seen));
    if (!children.has(q.id))
      told.push(...retold(ctx, q, !!choice?.stand, choiceWords(ctx, q, choice, house), fresh));
  }
  for (const [id, child] of carried) {
    const by = awake.find((q) => q.id === id)!;
    carryIn(ctx, by, child, spotOf(seen));
    told.push(
      content.fight.carry.words
        .replace('{name}', by['name'] as string)
        .replace('{child}', child['name'] as string),
    );
  }
  // One line an hour, unless a child is taken in: who chose to is always told (V-376 q5).
  if (!told.length) return;
  if (!carried.size && state['sighted'] && world.tick - (state['sightedAt'] ?? 0) < 60) return;
  for (const [id, said] of fresh)
    Object.assign(state, { [`told${id}`]: said, [`toldAt${id}`]: world.tick });
  const pack = packOf(world)!;
  const green = greenOf(world);
  const when = whenWord(ctx);
  const where =
    content.wild.pack.where[(world.entities['midden'] ?? []).length ? 'midden' : 'edge'];
  const at = { x: seen['x'] as number, y: seen['y'] as number, w: 1, h: 1 };
  const came = (pack['visiting'] ? folk.words.came : folk.words.seen)
    .replace('{where}', where ?? '')
    .replace('{dir}', dirFrom(green, at))
    .replace('{when}', when);
  const stands = group.filter((q) => choices.get(q.id)?.stand);
  const line = ctx.emit('wild.sighted', {
    causes: [cause].filter((c) => c > 0),
    actors: [...new Set([...group.map((q) => q.id), ...carried.keys()])],
    data: { pack: pack['name'] as string, came, told: `${told.join('; ')}.` },
  });
  Object.assign(state, { sighted: line, sightedAt: world.tick, sightedCause: cause });
  for (const q of stands) addMemory(ctx, q.id, folk.memories.stood, line);
}

/** Whether it is `p`'s night by the hours they keep, or their rest is under `line` (mind.ts asks
 * the same: the rest need's `seek` to lie down, `life.sleep.wake` to stay down). */
function restTime(ctx: SystemContext, p: EntityRow, line: number): boolean {
  const { world, content } = ctx;
  const hour = clockAt(world.tick, content.calendar).hour;
  const day = hoursOf(world, content, p.id);
  const rest = (needOf(world, p.id, 'rest')?.['value'] as number | undefined) ?? content.life.scale;
  return hour >= day.sleepFrom || hour < day.workFrom || rest < line;
}

const restSeek = (ctx: SystemContext, p: EntityRow): number => lineOf(ctx, p, 'rest');

/** Someone lying down in a shut room with a predator in sight stays in: they do not get up to go
 * out for food, and once rested by day they wake to keep their flight. True when it took the
 * minute. */
function lyingLow(ctx: SystemContext, p: EntityRow): boolean {
  if (p['doing'] !== 'sleep' || (p['path'] as number[]).length || !sheltered(ctx, p)) return false;
  if (!seenBy(ctx, p).length) return false;
  if (!restTime(ctx, p, ctx.content.life.sleep.wake)) p['doing'] = 'flee';
  return true;
}

/** A stander deeply hurt, or with foes within striking reach at two to one (V-376 q2), breaks
 * and runs: one `wild.broke` line. True when they broke. */
function breaks(ctx: SystemContext, p: EntityRow, near: EntityRow): boolean {
  const close = ctx.content.wild.folk.beside;
  const foes = predatorsOf(ctx).filter(
    (a) => a['state'] !== 'flee' && cheb(spotOf(a), spotOf(p)) <= close,
  ).length;
  const side = people(ctx.world).filter(
    (q) =>
      (q['doing'] === 'stand' || q['doing'] === 'answer') && cheb(spotOf(q), spotOf(p)) <= close,
  ).length;
  const why = breaking(ctx, p, foes, side);
  if (!why) return false;
  p['doing'] = 'flee';
  runFrom(ctx, p, spotOf(near));
  const def = ctx.content.wild.predators.find((d) => d.kind === near['kind']);
  ctx.emit('wild.broke', {
    causes: [ctx.state['sighted'] as number].filter((c) => c > 0),
    actors: [p.id],
    data: { name: p['name'] as string, species: def?.name ?? 'wolf', why },
  });
  return true;
}

/** The predator rung for `p` this minute: true when it took the minute (standing or fleeing). */
export function predatorRung(ctx: SystemContext, p: EntityRow): boolean {
  // A fight under way (cry.ts) holds the one fallen on and those running to them.
  if (p['doing'] === 'held' || p['doing'] === 'answer') {
    if (inCry(ctx, p)) return true;
    p['doing'] = '';
  }
  const out = predatorsOf(ctx).length > 0;
  if (out && lyingLow(ctx, p)) return true;
  if (!out || !upAndAbout(ctx, p)) {
    if (!out && (p['doing'] === 'flee' || p['doing'] === 'stand')) p['doing'] = '';
    return false;
  }
  const seen = seenBy(ctx, p);
  const stance = p['doing'];
  if (!seen.length) {
    if (stance === 'flee' || stance === 'stand') p['doing'] = '';
    return false;
  }
  const near = [...seen].sort(
    (a, b) => cheb(spotOf(a), spotOf(p)) - cheb(spotOf(b), spotOf(p)) || a.id - b.id,
  )[0]!;
  if (stance === 'stand') {
    p['path'] = [];
    if (breaks(ctx, p, near)) return true;
    // Nobody stands guard through their night: at bedtime they make for a shut room like the rest.
    if (!restTime(ctx, p, restSeek(ctx, p))) return true;
    p['doing'] = 'flee';
    if (!sheltered(ctx, p)) runFrom(ctx, p, spotOf(near));
    return true;
  }
  if (stance === 'flee') {
    if (sheltered(ctx, p)) {
      // Safe behind a shut door they stay in, and at their bedtime or tired they lie down where
      // they are: a pack resting at the town's edge in sight of a house kept whoever had run
      // there standing awake all night, every minute, missing sleep and meals.
      p['path'] = [];
      if (restTime(ctx, p, restSeek(ctx, p))) p['doing'] = 'sleep';
      return true;
    }
    if (!(p['path'] as number[]).length) runFrom(ctx, p, spotOf(near));
    return true;
  }
  const group = people(ctx.world).filter(
    (q) =>
      upAndAbout(ctx, q) &&
      q['doing'] !== 'stand' &&
      q['doing'] !== 'flee' &&
      (q === p || seenBy(ctx, q).length > 0),
  );
  decide(ctx, group, near);
  return true;
}
