// The knockers (V-193, V-272 q8): the tale of a cave-in (tales.json `fell-in`) forms the belief
// that the knockers in the hill knock to warn of a fall. Someone under a fall who holds it at
// `strength` or more hears them and steps clear `escape` times in a hundred. Once `shrine` living
// people hold it, a working still in use gets a knockers' shrine within `near` of its shaft head,
// which the builders make like any piece. The belief rows are read as data (tales owns them).
import { TICKS_PER_DAY, type EntityRow, type WorldState } from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import { furnitureOf, greenOf, openGround } from '../build/index.ts';
import { raiseStock } from '../goods/index.ts';
import { shaftsOf } from '../mine/index.ts';
import { canReach, type Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import type { RngStream } from '../core/index.ts';
import { cheb } from './tables.ts';

/** The living who hold the knockers belief at `strength` or more, and their belief lines. */
function believers(ctx: SystemContext): { ids: number[]; lines: number[] } {
  const { world, content } = ctx;
  const k = content.seasons.under.knock;
  const alive = new Set(
    (world.entities['person'] ?? []).filter((p) => p['status'] === 'alive').map((p) => p.id),
  );
  const rows = (world.entities['belief'] ?? []).filter(
    (b) =>
      b['belief'] === k.belief &&
      (b['strength'] as number) >= k.strength &&
      alive.has(b['person'] as number),
  );
  return {
    ids: rows.map((b) => b['person'] as number),
    lines: rows.map((b) => b['line'] as number),
  };
}

/** Those under a fall split into the hurt and those who heard the knockers and stepped clear. */
export function stepClear(
  ctx: SystemContext,
  under: readonly EntityRow[],
  rng: RngStream,
): { hurt: EntityRow[]; clear: EntityRow[] } {
  const held = new Set(believers(ctx).ids);
  const escape = ctx.content.seasons.under.knock.escape;
  const clear = under.filter((q) => held.has(q.id) && rng.int(100) < escape);
  return { hurt: under.filter((q) => !clear.includes(q)), clear };
}

/** Whether a piece of `kind` stands or is planned within `near` of the shaft head. */
function hasShrine(world: WorldState, kind: string, near: number, s: EntityRow): boolean {
  return furnitureOf(world).some(
    (f) =>
      f['kind'] === kind &&
      f['z'] === 0 &&
      cheb(
        { x: f['x'] as number, y: f['y'] as number },
        { x: s['x'] as number, y: s['y'] as number },
      ) <= near,
  );
}

/** The open tile nearest the shaft head, within `near`, that the green can reach. */
function siteBy(ctx: SystemContext, s: EntityRow): Spot | undefined {
  const { world, content } = ctx;
  const near = content.seasons.under.knock.near;
  const g = greenOf(world);
  const green = { x: g.x, y: g.y, z: 0 };
  for (let r = 1; r <= near; r += 1)
    for (let dy = -r; dy <= r; dy += 1)
      for (let dx = -r; dx <= r; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const [x, y] = [(s['x'] as number) + dx, (s['y'] as number) + dy];
        if (openGround(world, content, x, y) && canReach(content, world.map, green, { x, y, z: 0 }))
          return { x, y, z: 0 };
      }
  return undefined;
}

/** Once a day (the first day of each week): a metal working in use with enough believers and no
 * shrine at its head gets one planned. */
export function knockShrines(ctx: SystemContext): void {
  const { world, content } = ctx;
  const k = content.seasons.under.knock;
  if (Math.floor(world.tick / TICKS_PER_DAY) % 7) return;
  const who = believers(ctx);
  if (who.ids.length < k.shrine) return;
  const kind = content.buildings.furniture.kinds.find((f) => f.id === k.kind);
  if (!kind) return;
  for (const s of shaftsOf(world)) {
    if (!['sinking', 'done'].includes(s['state'] as string)) continue;
    if (!content.features.some((f) => f.id === s['metal']) || hasShrine(world, k.kind, k.near, s))
      continue;
    const at = siteBy(ctx, s);
    if (!at) continue;
    const names = (world.entities['person'] ?? [])
      .filter((p) => who.ids.includes(p.id))
      .map((p) => p['name'] as string);
    const line = ctx.emit('mine.shrinePlanned', {
      causes: [...new Set(who.lines)].filter((l) => l > 0),
      actors: who.ids,
      data: {
        names: names.length < 3 ? names.join(' and ') : 'The miners',
        what: s['metal'] as string,
      },
    });
    addEntity(world, 'furniture', {
      ...{ kind: kind.id, ...at, facing: 's', quality: 0, maker: 0 },
      ...{ owner: 0, made: 0, line, state: 'plan', have: 0, work: -1, waited: 0 },
    });
    raiseStock(ctx, kind.material ?? content.buildings.furniture.material, kind.name, line);
  }
}
