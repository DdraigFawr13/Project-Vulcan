// The storm hour (6F Slice 2 part 2, V-283 q4): a gale or thunder decided at midnight (events.ts)
// breaks at `seasons.storms.hour`, so a sky-reader's dawn warning (band `sky.ts`) has the morning
// to answer it. Each line cites the spell, and the warning when one was given today.
import {
  streamFor,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  type RngStream,
  type WorldState,
} from '../core/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { around, fell, kindsOf, treeTiles } from './events.ts';
import { weatherWords } from './words.ts';

/** Today's sky warning (people state `skyWarn`, written by band `sky.ts` at dawn), else 0. */
export function warningToday(world: WorldState): number {
  const p = world.systems['people'];
  const today = Math.floor(world.tick / TICKS_PER_DAY);
  return p?.['skyDay'] === today + 1 ? (p['skyWarn'] ?? 0) : 0;
}

/** Whether a gale, hail or lightning is due today and has not broken yet. */
export function stormDue(world: WorldState): boolean {
  const w = world.systems['weather'];
  return !!(w?.['galeDue'] || w?.['hailDue'] || w?.['boltDue']);
}

/** The tallest thing for lightning: one of the `among` highest trees with no tree beside it, else
 * of the highest trees (V-318: not always the one highest). */
function tallest(ctx: SystemContext, rng: RngStream): number | undefined {
  const map = ctx.world.map;
  const { tree } = kindsOf(ctx.content);
  const trees = treeTiles(ctx);
  const lone = trees.filter((i) => !around(map, i).some((j) => tree.has(map.features[j]!)));
  const pool = (lone.length ? lone : trees).sort(
    (a, b) => map.elevation[b]! - map.elevation[a]! || a - b,
  );
  if (!pool.length) return undefined;
  return rng.pick(pool.slice(0, ctx.content.seasons.storms.thunder.among));
}

const thatched = (world: WorldState): boolean =>
  (world.entities['house'] ?? []).some((h) => h['state'] === 'built' && h['roof'] === 'thatch');

/** Lightning on one of the tallest things: a lone tree, or (`boltDue` 2) a thatched roof if one stands. */
function lightning(ctx: SystemContext, causes: number[], rng: RngStream): void {
  const { content, world, state } = ctx;
  const roof = state['boltDue'] === 2 && thatched(world);
  const tree = roof ? undefined : tallest(ctx, rng);
  if (!roof && tree === undefined) return;
  const name = tree === undefined ? '' : content.features[world.map.features[tree]! - 1]!.name;
  state['roof'] = roof ? 1 : 0;
  state['bolt'] = ctx.emit('weather.lightning', {
    causes,
    data: { hot: state['hot']!, what: roof ? 'a thatched roof in the town' : `a lone ${name}` },
  });
  if (tree !== undefined) fell(ctx, tree, state['bolt']);
}

/** Each hour but midnight: at the storm hour, what is due breaks. */
export function stormHour(ctx: SystemContext): void {
  const { content, world, state } = ctx;
  if (world.tick % TICKS_PER_DAY !== content.seasons.storms.hour * TICKS_PER_HOUR) return;
  if (!stormDue(world)) return;
  const rng = streamFor(world, 'storms');
  const causes = [state['spell']!, warningToday(world)].filter((l) => l > 0);
  if (state['galeDue']) {
    const down = treeTiles(ctx).filter(() => rng.chance(content.seasons.storms.gale.trees));
    state['gale'] = ctx.emit('weather.gale', {
      causes,
      data: { words: weatherWords(content, state['kind']!, state['temp']!), trees: down.length },
    });
    for (const i of down) fell(ctx, i, state['gale']);
  }
  if (state['hailDue'])
    state['hail'] = ctx.emit('weather.hail', { causes, data: { hot: state['hot']! } });
  if (state['boltDue']) lightning(ctx, causes, rng);
  Object.assign(state, { galeDue: 0, hailDue: 0, boltDue: 0 });
}
