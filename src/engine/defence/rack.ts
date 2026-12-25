// Weapon racks (P8 Slice 3 part 3, V-378 defaults, V-386): the arms the Stock sheet asks for are
// kept on a rack in the hall, and in the named safe place when it is another house. The player only
// sets the levels (spears, bows, arrows, helms, shields, mail: work.json `stock`); the colony asks
// a rack (the Defences row) once a Militia law stands and any of them is above None, and the arms
// trades make what the racks lack (crafts `arms.ts`). At the bell each militia member first takes
// up, from the nearest rack holding any, what they lack (`defence.armed`), else keeps what they hold.
import { ofKind, entityOf } from '../entity/index.ts';
import { cheb, type EngineContent, type EntityRow, type WorldState } from '../core/index.ts';
import { greenOf, hallOf, houseAt, housesOf, mainOf, openNear, piecesOf } from '../build/index.ts';
import { roomsOf, siteFor } from '../build/index.ts';
import { planWork } from '../build/index.ts';
import { goBeside, spotOf } from '../band/index.ts';
import { armsHeld, arrowsHeld, giveArms, heldBy, rackedOf, toolOf } from '../goods/index.ts';
import { wantOf } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { safeNamed } from './refuge.ts';

/** The houses that keep a rack: the hall, then the named safe place when it is another, each with
 * the words for where it is. */
function rackHouses(world: WorldState, content: EngineContent): { id: number; where: string }[] {
  const d = content.fight.defence.rack;
  const out: { id: number; where: string }[] = [];
  const hall = hallOf(world);
  if (hall?.['state'] === 'built') out.push({ id: hall.id, where: d.where.hall });
  const safe = safeNamed(world, content, world.systems['defence']?.['safe'] ?? 0);
  if (safe && safe.id !== hall?.id)
    out.push({ id: safe.id, where: d.where.safe.replace('{place}', safe.name) });
  return out;
}

/** Whether some house keeps racks: the built hall, or a named safe place. */
export const keepsRacks = (world: WorldState, content: EngineContent): boolean =>
  rackHouses(world, content).length > 0;

/** The rack house a piece belongs to: the one it stands in, else the nearest rack house within
 * `post.near` tiles of its walls (a rack set outside a full hall). */
function houseOf(world: WorldState, content: EngineContent, piece: EntityRow): number | undefined {
  const [x, y] = [piece['x'] as number, piece['y'] as number];
  const h = houseAt(world, x, y);
  if (h) return mainOf(world, h).id;
  const near = (r: EntityRow) =>
    Math.max(
      Math.max(0, (r['x'] as number) - x, x - ((r['x'] as number) + (r['w'] as number) - 1)),
      Math.max(0, (r['y'] as number) - y, y - ((r['y'] as number) + (r['h'] as number) - 1)),
    );
  const best = housesOf(world)
    .filter((r) => r['state'] === 'built')
    .sort((a, b) => near(a) - near(b) || a.id - b.id)[0];
  return best && near(best) <= content.fight.defence.post.near ? mainOf(world, best).id : undefined;
}

/** Where a rack piece stands, in words ("in the hall"); "" when not in a rack house. */
export function rackWhere(world: WorldState, content: EngineContent, piece: EntityRow): string {
  const id = houseOf(world, content, piece);
  return rackHouses(world, content).find((h) => h.id === id)?.where ?? '';
}

/** Whether the Stock sheet asks any arms for the racks. */
export const racksAsked = (world: WorldState, content: EngineContent): boolean =>
  content.fight.defence.rack.goods.some((g) => wantOf(world, content, g.good) > 0);

/** The next rack the colony would put up: the first rack house with none, planned or built. */
export function rackWanted(
  world: WorldState,
  content: EngineContent,
): { id: number; where: string } | undefined {
  if (!racksAsked(world, content)) return undefined;
  const piece = content.fight.defence.rack.piece;
  const racks = ofKind(world, 'furniture', piece);
  return rackHouses(world, content).find(
    (h) => !racks.some((r) => houseOf(world, content, r) === h.id),
  );
}

/** Where a rack goes in house `id`: by a wall of any of its rooms, else, with every room full (a
 * hall of beds and tables), on open ground beside the house within `post.near`. */
function rackSite(ctx: SystemContext, id: number): { x: number; y: number } | undefined {
  const { world, content } = ctx;
  const piece = content.fight.defence.rack.piece;
  for (const rr of roomsOf(world, content).filter((r) => mainOf(world, r.h).id === id)) {
    const at = siteFor(world, content, rr, piece);
    if (at) return at;
  }
  const h = entityOf(world, 'house', id)!;
  const c = { x: (h['x'] as number) + 1, y: (h['y'] as number) + (h['h'] as number) };
  return openNear(ctx, c, content.fight.defence.post.near, greenOf(world));
}

/** Asks the next rack as a work (`build.workWanted`), citing the stock line that asked arms. */
export function planRack(ctx: SystemContext, why: string): void {
  const { world, content } = ctx;
  const want = rackWanted(world, content);
  const at = want && rackSite(ctx, want.id);
  if (!want || !at) return;
  const asked = content.fight.defence.rack.goods
    .map((g) => (world.entities['stock'] ?? []).find((s) => s['good'] === g.good))
    .filter((s) => s && s['level'] !== 'none')
    .map((s) => s!['line'] as number);
  const words = { where: want.where, why, strain: content.fight.defence.post.strain };
  planWork(ctx, content.fight.defence.rack.piece, at, words, asked.slice(0, 1));
}

/** Whether `p` lacks the racked item `item`: a spear with none held, a bow, arrows for a bow held
 * (fewer than `arms.arrows`), an armour piece of that kind. */
function lacks(ctx: SystemContext, p: EntityRow, item: EntityRow): boolean {
  const { world, content } = ctx;
  const kind = item['kind'] as string;
  const tool = toolOf(content, item);
  if (tool)
    return !heldBy(world, content, p.id).some((i) => toolOf(content, i)?.kind === tool.kind);
  const bow = content.fight.bows.find((b) => b.arrows.includes(kind));
  if (!bow) return !armsHeld(world, p.id, kind).length;
  return (
    armsHeld(world, p.id, bow.item).length > 0 &&
    arrowsHeld(world, content, p.id) < content.fight.arms.arrows
  );
}

/** What on rack `piece` `p` would take up, in rack-good order (a bow before its arrows). */
function wanted(ctx: SystemContext, p: EntityRow, piece: EntityRow): EntityRow[] {
  const at = { x: piece['x'] as number, y: piece['y'] as number };
  return ctx.content.fight.defence.rack.goods
    .flatMap((g) => rackedOf(ctx.world, ctx.content, g.good, at))
    .filter((i, n, all) => lacks(ctx, p, i) && all.findIndex((j) => j['kind'] === i['kind']) === n);
}

/** "a spear, a helm and 12 iron-headed arrows". */
function listOf(ctx: SystemContext, items: readonly EntityRow[]): string {
  const names = items.map((i) => {
    const name = ctx.content.items.find((d) => d.id === i['kind'])?.name ?? (i['kind'] as string);
    const n = i['count'] as number;
    return n > 1 ? `${n} ${name}` : `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`;
  });
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]!;
}

/** Takes up what `p` lacks from `piece`, a bow before its arrows (`defence.armed`). */
function takeUp(ctx: SystemContext, p: EntityRow, piece: EntityRow, ring: number): void {
  const took: EntityRow[] = [];
  for (const g of ctx.content.fight.defence.rack.goods) {
    const at = { x: piece['x'] as number, y: piece['y'] as number };
    const item = rackedOf(ctx.world, ctx.content, g.good, at).find((i) => lacks(ctx, p, i));
    if (!item) continue;
    took.push({ ...item });
    giveArms(ctx.world, item, p.id);
  }
  if (!took.length) return;
  const where = rackWhere(ctx.world, ctx.content, piece);
  const words = ctx.content.fight.defence.rack.took
    .replace('{name}', p['name'] as string)
    .replace('{what}', listOf(ctx, took))
    .replace('{where}', where);
  ctx.emit('defence.armed', { causes: [ring], actors: [p.id], data: { took: words } });
}

/** At the bell, before mustering (bell.ts): to the nearest standing rack holding anything `p`
 * lacks, then taking it up, once a ring (`bellRack<id>`). True while it takes the minute. */
export function armUp(ctx: SystemContext, p: EntityRow, ring: number): boolean {
  const { world, content, state } = ctx;
  if (state[`bellRack${p.id}`] === ring) return false;
  const here = spotOf(p);
  const far = (f: EntityRow) => cheb(here, { x: f['x'] as number, y: f['y'] as number, z: 0 });
  const rack = piecesOf(world, content.fight.defence.rack.piece)
    .filter((f) => wanted(ctx, p, f).length)
    .sort((a, b) => far(a) - far(b) || a.id - b.id)[0];
  const done = () => {
    state[`bellRack${p.id}`] = ring;
    p['path'] = [];
    return false;
  };
  if (!rack) return done();
  p['doing'] = 'muster';
  if ((p['path'] as number[]).length) return true;
  const [x, y] = [rack['x'] as number, rack['y'] as number];
  if (here.z === 0 && Math.abs(here.x - x) + Math.abs(here.y - y) <= 1) {
    takeUp(ctx, p, rack, ring);
    done();
    return true;
  }
  if (!goBeside(ctx, p, x, y)) return done();
  return true;
}
