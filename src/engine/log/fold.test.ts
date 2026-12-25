// Thefts, brawls and punishments share one alert a day (8P review q4), whichever system writes them,
// and the recaps still tell every one.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { isKept } from '../annals/collect.ts';
import { alive, blows, createSim, createWorld, defySystem, innSystem, step } from '../index.ts';
import { TICKS_PER_DAY, type EntityRow } from '../index.ts';
import { caught } from '../defy/acts.ts';
import { contextFor } from '../sim/system.ts';
import { LAWLESS } from './fold.ts';

describe('lawless lines', () => {
  it('alert once a day between them, and again the next day', () => {
    const sim = createSim(content);
    const w = createWorld(sim, 'anvil');
    step(w, sim, 60);
    const [a, b, c] = alive(w) as [EntityRow, EntityRow, EntityRow];
    const deed = () => {
      blows(contextFor(w, sim, innSystem), a, b, []);
      caught(contextFor(w, sim, defySystem), a, 'took', [c], w.begunEvent);
    };
    deed();
    deed();
    w.tick += TICKS_PER_DAY;
    deed();
    const told = w.log.filter((e) => LAWLESS.has(e.type));
    expect(told.map((e) => sim.notable(e))).toEqual([true, false, false, false, true, false]);
    expect(told.every((e) => isKept(content, e))).toBe(true);
  });

  it('are every notable quarrel between people, each with a fold', () => {
    const folded = content.events.filter((e) => LAWLESS.has(e.id));
    expect(folded).toHaveLength(LAWLESS.size);
    for (const e of folded) expect([e.notable, e.recap], e.id).toEqual([{ fold: 'first' }, {}]);
    const loud = content.events.filter((e) => e.id.startsWith('defy.') && e.notable);
    expect(loud.filter((e) => !LAWLESS.has(e.id)).map((e) => e.id)).toEqual(['defy.left']);
  });
});
