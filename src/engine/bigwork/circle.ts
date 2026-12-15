// The stone circle (P7 Slice 7, V-354 q1): a twelfth great work, offered at the moot once a taught
// Gifted lives in the valley and the Strange ways law is not at Drive out. The Gifted speak for
// it, and so do those whose people's magic view is in works.json `circle.speak` (under Watch only
// a Gifted's own household). It is raised on dry ground beside the aura spot nearest the green
// that anyone can walk to: its footprint never lies more than `circle.near` tiles from the spot.
// What it does is read where it bends things (entity `circle.ts`: the gift's power, lessons, rest).
import { list, type EngineContent, type EntityRow, type WorkKindDef } from '../core/index.ts';
import { greenOf, householdOf, siteWork, type Rect } from '../build/index.ts';
import { grown } from '../family/index.ts';
import { alive } from '../entity/index.ts';
import { isKnown } from '../map/index.ts';
import { giftOf, waysNow } from '../gift/index.ts';
import { canReach, walkAt, type Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';

type AuraSpot = SystemContext['world']['map']['auraSpots'][number];

/** The grown, taught Gifted living in the valley (not a hedge-witch passing through as a guest;
 * no child is the reason for a circle). */
export function taughtGifted(ctx: SystemContext): EntityRow[] {
  const { world, content } = ctx;
  return alive(world).filter(
    (p) =>
      !((p['guest'] as number) > 0) &&
      !!giftOf(world, p.id)?.['taught'] &&
      grown(world, content, p),
  );
}

/** The ground a circle would stand on (never over `avoid`): by the first surface aura spot,
 * nearest the green, with known walkable ground within `circle.near` reachable from the green
 * and a footprint that fits there, its every tile at most `circle.near` from the spot. */
export function circleSite(ctx: SystemContext, avoid?: Rect) {
  const { world, content } = ctx;
  const map = world.map;
  const green = greenOf(world);
  const near = content.works.circle.near;
  const far = (s: { x: number; y: number }, t: { x: number; y: number }) =>
    Math.max(Math.abs(s.x - t.x), Math.abs(s.y - t.y));
  const spots = map.auraSpots
    .filter((s) => s.z === 0)
    .sort((a, b) => far(a, green) - far(b, green) || a.y - b.y || a.x - b.x);
  for (const spot of spots) {
    const at = approach(ctx, spot, green);
    const byIt = (r: Rect) => {
      const dx = Math.max(r.x - spot.x, 0, spot.x - (r.x + r.w - 1));
      const dy = Math.max(r.y - spot.y, 0, spot.y - (r.y + r.h - 1));
      return Math.max(dx, dy) <= near;
    };
    const site = at && siteWork(world, content, at, content.works.circle.size, avoid, byIt);
    if (site) return { spot, site };
  }
  return undefined;
}

/** The known, walkable tile within `circle.near` of `spot` nearest it that the green reaches. */
function approach(ctx: SystemContext, spot: AuraSpot, green: Spot): Spot | undefined {
  const { world, content } = ctx;
  const map = world.map;
  const near = content.works.circle.near;
  const far = (t: { x: number; y: number }) =>
    Math.max(Math.abs(spot.x - t.x), Math.abs(spot.y - t.y));
  const tiles: Spot[] = [];
  for (let dy = -near; dy <= near; dy++)
    for (let dx = -near; dx <= near; dx++) {
      const [x, y] = [spot.x + dx, spot.y + dy];
      if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
      const i = y * map.width + x;
      // Only ground the colony knows (V-205): an unscouted spot waits to be found.
      if (isKnown(map, i) && walkAt(content, map, 0, i) > 0) tiles.push({ x, y, z: 0 });
    }
  return tiles
    .sort((a, b) => far(a) - far(b) || a.y - b.y || a.x - b.x)
    .find((t) => canReach(content, map, green, t));
}

/** The circle's offer: its Gifted named, citing the first one's teaching; none under Drive out,
 * with no taught Gifted, or with no aura spot anyone can reach. */
export function circleOffer(ctx: SystemContext, def: WorkKindDef) {
  const { world, content } = ctx;
  if (waysNow(world, content) === content.gift.seen.drive) return undefined;
  const gifted = taughtGifted(ctx);
  if (!gifted.length || !circleSite(ctx)) return undefined;
  const line = (giftOf(world, gifted[0]!.id)?.['taught'] as number) ?? 0;
  const why = `Gifted ${list(gifted.map((p) => p['name'] as string))}`;
  return { def, why, line, open: false };
}

/** Whether `p` speaks for the circle: a taught Gifted, or (not under Watch) one whose people's
 * magic view is in `circle.speak`; under Watch only the Gifted's own households. */
export function speaksForCircle(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const gifted = taughtGifted(ctx);
  if (gifted.some((g) => g.id === p.id)) return true;
  if (waysNow(world, content) === content.gift.seen.watch)
    return gifted.some((g) => householdOf(world, g.id).includes(p.id));
  return content.works.circle.speak.includes(magicOf(content, p));
}

const magicOf = (content: EngineContent, p: EntityRow): string =>
  content.cultures.find((c) => c.id === p['culture'])?.magic ?? '';

/** The circle's footprint beside its aura spot, with the words for its sited line. */
export function siteCircle(ctx: SystemContext, avoid?: Rect) {
  const found = circleSite(ctx, avoid);
  if (!found) return undefined;
  const { spot, site } = found;
  const words = ctx.content.terrain.generator.aura.sites.find((d) => d.site === spot.site)?.words;
  return { site, by: `the ${spot.school} aura spot at ${words ?? spot.site}` };
}
