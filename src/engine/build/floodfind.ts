// What the flood leaves (6F Slice 3 part 2, V-287's defaults): a flood that stood over
// `living.finds.tiles` tiles or more, at its top, leaves a find on the flats at
// `living.finds.chance` (stream `floodfinds`). Once the water has gone down it lies on a tile the
// flood silted: a find of kind `living.finds.kind` with words from `living.finds.list`, found like
// any other (land `places.ts`), its line citing the flood's top, and so a tale.
import { streamFor, type Place } from '../core/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { corridorOf } from '../weather/index.ts';

/** At a flood's top (`top`, its line): a find may be due once the water is down. */
export function rollFind(ctx: SystemContext, top: number): void {
  const { world, content, state } = ctx;
  const dial = content.seasons.living.finds;
  const tiles = (world.systems['weather']?.['peakTiles'] as number) ?? 0;
  if (tiles < dial.tiles || !streamFor(world, 'floodfinds').chance(dial.chance)) return;
  state['findDue'] = top;
}

/** Each hour: a find due is laid on the silt once the flood has gone down. */
export function layFind(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const top = state['findDue'];
  if (!top || world.systems['weather']?.['flooding']) return;
  state['findDue'] = 0;
  const map = world.map;
  const silt = [...corridorOf(content, map).tiles].filter(
    (i) => map.silt[i]! > 0 && !map.wet[i] && !map.water[i] && !map.built[i],
  );
  if (!silt.length) return;
  const rng = streamFor(world, 'floodfinds');
  const i = rng.pick(silt);
  const dial = content.seasons.living.finds;
  const place: Place = {
    ...{ kind: dial.kind, x: i % map.width, y: Math.floor(i / map.width) },
    ...{ by: 0, line: 0, tick: 0, what: rng.pick(dial.list), cause: top },
  };
  map.places.push(place);
}
