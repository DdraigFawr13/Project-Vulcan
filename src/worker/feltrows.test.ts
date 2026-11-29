// The town on screen, part 2 (6D Slice 8, V-260): a strain shows on the Build sheet from half way
// to its mark, under the row that answers it (Houses when that row is hidden), with its words, mark
// and bar; its work shows under the same row with the line that wanted it; the market page says
// what the right waits on, when the next cart comes and where a waiting cart stands.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import {
  addEntity,
  buildSystem,
  createSim,
  createWorld,
  greenOf,
  housesOf,
  step,
  TICKS_PER_DAY,
  type SimEvent,
  type Stub,
} from '../engine/index.ts';
import { placeHouse } from '../engine/build/houses.ts';
import { chooseHouse } from '../engine/build/site.ts';
import { planWork } from '../engine/build/strains.ts';
import { contextFor } from '../engine/sim/system.ts';
import { buildView } from './build.ts';
import { marketView } from './marketview.ts';

const line = (e: SimEvent | Stub) => ({ id: e.id, text: e.type }) as never;

/** The smoke valley an hour in, the first of the band in a built home of their own. */
function housed() {
  const sim = createSim(content);
  const w = createWorld(sim, 'smoke');
  step(w, sim, 60);
  const ctx = contextFor(w, sim, buildSystem);
  const owner = (w.entities['person'] ?? [])[0]!;
  const pick = chooseHouse(w, content, greenOf(w), 1)!;
  const id = placeHouse(ctx, pick.site, pick.size, pick.wall, 1, { why: 't', owner: owner.id });
  const home = housesOf(w).find((r) => r.id === id)!;
  Object.assign(home, { state: 'built', built: w.begunEvent, moved: w.begunEvent });
  return { sim, w, ctx, home };
}

describe('strains on the Build sheet', () => {
  it('shows from half way to the mark under its row, with its work and why', () => {
    const { w, ctx, home } = housed();
    const day = Math.floor(w.tick / TICKS_PER_DAY);
    const walk = content.town.strains.list.find((s) => s.id === 'walk')!;
    const strain = (n: number) =>
      addEntity(w, 'strain', { strain: 'walk', day, n, x: 0, y: 0, of: home.id, line: 0 });
    // A quarter of the way (walks out counted, the way back as long): nothing yet.
    strain((walk.line * walk.days) / 8);
    expect(buildView(w).felt).toEqual([]);
    strain(walk.line * walk.days);
    const note = buildView(w).felt.find((f) => f.what.startsWith('The walk to water'))!;
    expect(note.row).toBe('house');
    expect(note.count).toMatch(/^\d+ minutes a day each$/);
    expect(note.mark).toBe(`Another well is wanted from ${walk.line}`);
    expect(note.fill).toBeGreaterThan(50);
    expect(note.cites).toEqual([w.begunEvent]);
    // The lamp post's strain answers under the Hall row: hidden before the village, so Houses.
    const at = { x: greenOf(w).x + 3, y: greenOf(w).y };
    const want = planWork(
      ctx,
      'lamp-post',
      at,
      { where: 'by the hall door', why: 'w', strain: 's' },
      [],
    );
    const work = buildView(w).works.find((x) => x.line === want)!;
    expect(work).toMatchObject({ row: 'house', name: 'Lamp post' });
    expect(work.words).toBe('by the hall door: planned, not begun.');
  });
});

describe('the market page', () => {
  it('says what the right waits on, when the next cart comes, and where a waiting one stands', () => {
    const { w } = housed();
    const m = marketView(w, line);
    expect(m.right).toMatch(
      /^Not granted yet\. It needs the lord's favour at \d+ \(now \d+\) and the town a village \(it is not yet\)\.$/,
    );
    expect(m.next).toMatch(/^After the (sowing|harvest home), on Day \d+ of \w+, /);
    expect(m.spots).toEqual([]);
    addEntity(w, 'cart', {
      place: 'Fjorvik',
      kind: 'town',
      line: w.begunEvent,
      until: w.tick + 60,
    });
    const now = marketView(w, line);
    expect(now.spots).toEqual([{ x: greenOf(w).x, y: greenOf(w).y }]);
    expect(now.carts.map((c) => (c as unknown as { id: number }).id)).toEqual([w.begunEvent]);
  });
});
