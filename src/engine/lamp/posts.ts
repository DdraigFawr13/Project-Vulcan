// Lamp posts (6D Slice 5, V-255, mock-up q2): a built lamp post (build lampposts.ts) is lit at
// dusk by whoever first walks within its light, burning one candle from the store a night
// (`candles` order, the walk to the store not modelled), and lights the ground within
// `town.strains.dark.light` tiles of it until first light, where nobody stumbles (people
// stumble.ts). With no candle in store it stays dark, with one `lamp.postDark` line until it is
// lit again.
import {
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { addEntity, type Schemas } from '../entity/index.ts';
import { piecesOf } from '../build/index.ts';
import { takeFrom } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { nextDawn } from './daylight.ts';
import { storeCandle } from './light.ts';

export const POST_TABLES: Schemas = {
  /** A lamp post's night: `piece` the furniture row, `night` the day of the dawn its candle burns
   * till, `line` the `lamp.postDark` line while it went unlit for want of a candle, else 0. */
  post: { piece: 'entity', night: 'int', line: 'event' },
};

const POST = 'lamp-post';

/** Tonight, as the day of the next first light. */
const tonight = (content: EngineContent, tick: number): number =>
  Math.floor(nextDawn(content, tick) / TICKS_PER_DAY);

const rowOf = (world: WorldState, piece: number): EntityRow | undefined =>
  (world.entities['post'] ?? []).find((r) => r['piece'] === piece);

/** Whether (x, y) on the surface is lit tonight by a lamp post. */
export function litAt(world: WorldState, content: EngineContent, x: number, y: number): boolean {
  const posts = piecesOf(world, POST);
  if (!posts.length) return false;
  const n = content.town.strains.dark.light;
  const night = tonight(content, world.tick);
  return posts.some(
    (f) =>
      Math.max(Math.abs((f['x'] as number) - x), Math.abs((f['y'] as number) - y)) <= n &&
      rowOf(world, f.id)?.['night'] === night,
  );
}

/** After dusk, someone walking within its light of an unlit lamp post lights it with a candle
 * from the store. */
export function lightPosts(ctx: SystemContext, p: EntityRow): void {
  const { world, content } = ctx;
  const posts = piecesOf(world, POST);
  if (!posts.length) return;
  const reach = content.town.strains.dark.light;
  const night = tonight(content, world.tick);
  for (const f of posts) {
    if (
      Math.max(
        Math.abs((f['x'] as number) - (p['x'] as number)),
        Math.abs((f['y'] as number) - (p['y'] as number)),
      ) > reach
    )
      continue;
    let row = rowOf(world, f.id);
    if (row?.['night'] === night) continue;
    if (!row) {
      addEntity(world, 'post', { piece: f.id, night: 0, line: 0 });
      row = rowOf(world, f.id)!;
    }
    const candle = storeCandle(world, content);
    if (candle) {
      takeFrom(world, candle, 1);
      Object.assign(row, { night, line: 0 });
    } else if (!row['line'])
      row['line'] = ctx.emit('lamp.postDark', {
        causes: [f['made'] as number].filter((c) => c > 0),
        actors: [p.id],
        data: { name: p['name'] as string },
      });
  }
}
