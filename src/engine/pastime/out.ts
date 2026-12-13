// Pastimes out of doors (6U Slice 2, V-273 q2, q7): a long walk to the edge of the known land
// and home (what they see becomes known, walk.ts), snares by a hare herd and fishing at the
// water at half a worker's rate, to the store, while food is under its Food row's level. A walk
// may meet an animal at its far end (a line and a memory).
import { cheb, WATER, type EntityRow, type WorldState } from '../core/index.ts';
import { butcherYard, greenOf } from '../build/index.ts';
import { haveOf, wantOf } from '../goods/index.ts';
import { isKnown } from '../map/index.ts';
import { pushOf } from '../entity/index.ts';
import { addMemory } from '../needs/index.ts';
import { besideReachable, reachFrom } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { isFrozen } from '../weather/index.ts';
import { fishCaught, fishShare, springWalk } from '../lean/index.ts';
import { animalsOf, herdOf, huntable, killAnimal, membersOf, packOf } from '../wild/index.ts';
import { speciesOf } from '../wild/index.ts';
import { goBeside, layAround, practise, skillOf, spotOf, walkTo } from '../band/index.ts';
import { firstOf, skillFor } from './pick.ts';
import { spareTally } from './spare.ts';

/** Food under its Food row's level: catches stop there (V-273 defaults). */
export const foodShort = (world: WorldState, ctx: SystemContext): boolean =>
  haveOf(world, ctx.content, 'food') < wantOf(world, ctx.content, 'food');

/** Sets off for a walkable surface tile between `near` and `far` tiles from the green (twice as
 * far for the wanderer), or for the holy spring. */
export function startWalk(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  // The wanderer's walks go `walk` per cent as far (6U Slice 5); what they see becomes known.
  const by = pushOf(world, content, p.id)?.walk ?? 100;
  const far = Math.floor((content.pastimes.walk.far * by) / 100);
  const near = Math.floor((content.pastimes.walk.near * by) / 100);
  const green = greenOf(world);
  const rng = ctx.rng();
  // Half the walks of a valley with a holy spring near go to it (6U Slice 4, V-279).
  const spring = springWalk(world, content);
  if (spring && rng.int(2) === 0 && goBeside(ctx, p, spring.x, spring.y)) return true;
  for (let tries = 0; tries < 4; tries += 1) {
    const d = rng.between(near, far);
    const side = rng.int(4);
    const along = rng.between(-d, d);
    const [dx, dy] = [
      [d, along],
      [-d, along],
      [along, d],
      [along, -d],
    ][side]!;
    const to = { x: green.x + dx!, y: green.y + dy!, z: 0 };
    if (to.x < 0 || to.y < 0 || to.x >= world.map.width || to.y >= world.map.height) continue;
    if (walkTo(ctx, p, to)) return true;
  }
  return false;
}

/** A minute of the walk: out, a look about at the far end, then home; false once home. */
export function walking(ctx: SystemContext, p: EntityRow, line: number): boolean {
  if ((p['path'] as number[]).length) return true;
  if (p['pastAt']) return false;
  p['pastAt'] = 1;
  meetAnimal(ctx, p, line);
  return walkTo(ctx, p, greenOf(ctx.world));
}

/** Now and then (`mishap.animal` per cent) a walker at the far end meets an animal in sight. */
function meetAnimal(ctx: SystemContext, p: EntityRow, line: number): void {
  const { world, content } = ctx;
  const m = content.pastimes.mishap;
  const here = spotOf(p);
  const seen = animalsOf(world).find((a) => cheb(spotOf(a), here) <= m.sight && a['z'] === here.z);
  if (!seen || ctx.rng().int(100) >= m.animal) return;
  const animal = `a ${animalName(ctx, seen)}`;
  const met = ctx.emit('pastime.metAnimal', {
    causes: [line],
    actors: [p.id],
    data: { name: p['name'] as string, animal },
  });
  addMemory(ctx, p.id, m.memory, met);
}

/** An animal's kind in words: its herd's species, else the pack's predator. */
function animalName(ctx: SystemContext, a: EntityRow): string {
  const { world, content } = ctx;
  const herd = herdOf(world, a['herd'] as number);
  if (herd) return speciesOf(content, herd['species'] as string)?.name ?? 'beast';
  const pack = packOf(world);
  return content.wild.predators.find((d) => d.kind === pack?.['species'])?.name ?? 'beast';
}

/** The nearest hare herd within `reach` of the green, on known ground, with hares to spare. */
export function startSnare(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  if (!foodShort(world, ctx)) return false;
  const green = greenOf(world);
  const snared = content.work.hunt.snare.species;
  const here = spotOf(p);
  let best: [number, EntityRow] | undefined;
  for (const h of huntable(world, content)) {
    if (!snared.includes(h['species'] as string)) continue;
    const at = { x: h['x'] as number, y: h['y'] as number, z: 0 };
    if (cheb(at, green) > content.pastimes.reach) continue;
    if (!isKnown(world.map, at.y * world.map.width + at.x)) continue;
    const d = cheb(at, here);
    if (!best || d < best[0]) best = [d, h];
  }
  if (!best || !walkTo(ctx, p, spotOf(best[1]))) return false;
  p['pastAt'] = best[1].id;
  p['pastWork'] = content.work.hunt.snare.every * content.pastimes.slower;
  return true;
}

/** A minute at the snares: near the herd, the minutes to a catch; a hare to the store. */
export function snaring(ctx: SystemContext, p: EntityRow, line: number): boolean {
  const { world, content } = ctx;
  if ((p['path'] as number[]).length) return true;
  const hares = membersOf(world, p['pastAt'] as number);
  if (hares.length <= content.wild.spare) return false;
  const near = hares.find((a) => cheb(spotOf(a), spotOf(p)) <= content.work.hunt.near);
  if (!near) return walkTo(ctx, p, spotOf(hares[0]!));
  practise(ctx, p, skillFor(ctx, 'snare'), line);
  p['pastWork'] = (p['pastWork'] as number) - 1;
  if ((p['pastWork'] as number) > 0) return true;
  p['pastWork'] = content.work.hunt.snare.every * content.pastimes.slower;
  if (!foodShort(world, ctx)) return false;
  killAnimal(ctx, near, p.id, line, 'wild.killed', 'game', !!butcherYard(world));
  spareTally(ctx, p, 'snare', 'got');
  caught(ctx, p, 'hare', line);
  return true;
}

/** The first catch of a kind is a line (q5). */
function caught(ctx: SystemContext, p: EntityRow, what: string, line: number): void {
  if (!firstOf(p, what)) return;
  ctx.emit('pastime.firstCatch', {
    causes: [line],
    actors: [p.id],
    data: { name: p['name'] as string, what },
  });
}

/** The nearest unfrozen, known fishing water within `reach` of the green they can stand beside. */
export function startFish(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  if (!foodShort(world, ctx)) return false;
  const map = world.map;
  const green = greenOf(world);
  const codes = content.work.fish.water.map((w) => (WATER as readonly string[]).indexOf(w));
  const here = spotOf(p);
  const r = content.pastimes.reach;
  const near: [number, number][] = [];
  for (let y = Math.max(0, green.y - r); y <= Math.min(map.height - 1, green.y + r); y += 1)
    for (let x = Math.max(0, green.x - r); x <= Math.min(map.width - 1, green.x + r); x += 1) {
      const i = y * map.width + x;
      if (!codes.includes(map.water[i]!) || isFrozen(map, i) || !isKnown(map, i)) continue;
      near.push([cheb({ x, y, z: 0 }, here), i]);
    }
  near.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const from = reachFrom(content, map, here);
  const water = near.slice(0, 20).find(([, i]) => besideReachable(world, content, from, i))?.[1];
  if (water === undefined || !goBeside(ctx, p, water % map.width, Math.floor(water / map.width)))
    return false;
  p['pastAt'] = water + 1;
  p['pastWork'] = content.work.fish.every * content.pastimes.slower;
  return true;
}

/** A minute fishing from the bank: every `every` × `slower` minutes a worker's catch chance. */
export function fishing(ctx: SystemContext, p: EntityRow, line: number): boolean {
  const { world, content } = ctx;
  if ((p['path'] as number[]).length) return true;
  const water = (p['pastAt'] as number) - 1;
  const def = content.work.fish;
  if (water < 0 || isFrozen(world.map, water)) return false;
  practise(ctx, p, skillFor(ctx, 'fish'), line);
  p['pastWork'] = (p['pastWork'] as number) - 1;
  if ((p['pastWork'] as number) > 0) return true;
  p['pastWork'] = def.every * content.pastimes.slower;
  if (!foodShort(world, ctx)) return false;
  const best = Math.min(
    def.most,
    def.chance + def.perLevel * skillOf(world, p, skillFor(ctx, 'fish')),
  );
  // A lake gives what fish it still holds (6U Slice 3).
  if (ctx.rng().int(100) >= Math.floor((best * fishShare(world, water)) / 100)) return true;
  const n = layAround(ctx, 'fish', def.count, spotOf(p), line);
  fishCaught(world, water, n);
  spareTally(ctx, p, 'fish', 'got', n);
  caught(ctx, p, 'fish', line);
  return true;
}
