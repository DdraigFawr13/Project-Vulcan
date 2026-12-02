// Goods under flood water (6F Slice 1, V-275): what lies on a tile the river is over (`map.wet`,
// the weather's) and is of a kind or good in `seasons.river.spoil` (grain, flour, cloth and the
// like; stone and metal never) is spoiled and gone, with one line a day naming it all, citing
// the flood. Carried, worn and held things go with their holder.
import type { EntityRow } from '../core/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { itemDef, itemsOf, takeFrom } from './stacks.ts';

/** Once a day while any ground is under water: what lies in it and spoils is lost, with a line. */
export function spoilFlooded(ctx: SystemContext): void {
  const { world, content } = ctx;
  const weather = world.systems['weather'];
  if (!weather?.['wetTiles']) return;
  const map = world.map;
  const spoil = content.seasons.river.spoil;
  const lost = new Map<string, number>();
  const under = (it: EntityRow): boolean => {
    const [x, y] = [it['x'] as number, it['y'] as number];
    const i = y * map.width + x;
    // The river's own tiles are wet in spate: a bridge's load is above the water.
    return !it['holder'] && it['z'] === 0 && x >= 0 && !!map.wet[i] && !map.water[i];
  };
  for (const it of [...itemsOf(world)]) {
    const def = itemDef(content, it['kind']);
    if (!def || !under(it) || it['state'] === 'laid') continue;
    if (!spoil.includes(def.id) && !spoil.includes(def.good)) continue;
    lost.set(def.name, (lost.get(def.name) ?? 0) + takeFrom(world, it, it['count'] as number));
  }
  if (!lost.size) return;
  ctx.emit('goods.floodSpoiled', {
    causes: [weather['floodLine'] ?? 0].filter((l) => l > 0),
    data: { what: [...lost].map(([name, n]) => `${n} ${name}`).join(', ') },
  });
}
