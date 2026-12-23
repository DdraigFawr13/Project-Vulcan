// Houses on fire, for the map's flames (8U Slice 7). The engine burns a struck roof in one minute
// and writes one line; the map shows that line's fire over the hour or so a thatch takes: it catches
// small, grows, holds and dies down. Which house it was is read back from the name in the line, the
// roofless one first. Words and pictures only: nothing here changes what burned. A pure read.
import { content } from '../content/index.ts';
import { houseCalled, housesOf, rectOf, type WorldState } from '../engine/index.ts';
import type { GoodsView } from './protocol-goods.ts';

/** Minutes after the strike a fire is full, starts to sink, and is out; and its heat at the start. */
const [FULL, SINKS, OUT] = [25, 50, 80];
const CATCH = 0.12;

/** How hot a thatch burns `age` minutes after it caught: 0 (out) to 1, in hundredths. */
export function heatAt(age: number): number {
  if (age < 0 || age >= OUT) return 0;
  const heat =
    age < FULL ? CATCH + ((1 - CATCH) * age) / FULL : age < SINKS ? 1 : (OUT - age) / (OUT - SINKS);
  return Math.round(heat * 100) / 100;
}

/** The houses whose thatch is burning now. */
export function burningHouses(world: WorldState): GoodsView['burning'] {
  const out: GoodsView['burning'] = [];
  const taken = new Set<number>();
  for (let k = world.log.length - 1; k >= 0; k -= 1) {
    const line = world.log[k]!;
    const heat = heatAt(world.tick - line.tick);
    if (world.tick - line.tick >= OUT) break;
    if (line.type !== 'build.roofBurned' || !heat) continue;
    const called = housesOf(world).filter(
      (h) => h['state'] === 'built' && houseCalled({ world, content }, h) === line.data['house'],
    );
    // Two struck houses can share a name: each line takes one no later line has taken.
    const left = called.filter((h) => !taken.has(h.id));
    const house = left.find((h) => h['roof'] === '') ?? left[0];
    if (!house) continue;
    taken.add(house.id);
    out.push({ ...rectOf(house), heat });
  }
  return out;
}
