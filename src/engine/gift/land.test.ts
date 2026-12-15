// P7 Slice 3 part 4 (V-332 defaults): read the rain at the flock on a day that will turn wet covers
// the cut hay (that night's rain spoils none of it); calm while the pack is hungry keeps the pack
// off the flock till dawn; sweeten the well, at the work of the gift, cleans a foul well at once.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  createSim,
  createWorld,
  step,
  whyOf,
  withoutAccidents,
} from '../index.ts';
import { flockSystem } from '../flock/index.ts';
import { hayDay } from '../flock/hay.ts';
import { foulWells, wellsOf } from '../build/index.ts';
import { contextFor } from '../sim/system.ts';
import { calmTarget, readTarget } from './land.ts';
import { castHour } from './cast.ts';
import { overcast } from './overcast.ts';
import { giftSystem } from './system.ts';
import { giftOf } from './tables.ts';

const content = withoutAccidents(game);
const sim = createSim(content);
const DAY = 1440;

/** Ledger a day in, founder 0 a taught Gifted of `school` knowing `spells`, at work at `job`. */
function valley(school: string, spells: string, job: string) {
  const w = createWorld(sim, 'ledger');
  step(w, sim, DAY);
  const ctx = contextFor(w, sim, giftSystem);
  giftSystem.run!(ctx);
  const p = (w.entities['person'] ?? []).find((x) => x['status'] === 'alive')!;
  Object.assign(giftOf(w, p.id)!, {
    tier: 'gifted',
    school,
    power: 5,
    taught: w.begunEvent,
    spells,
  });
  Object.assign(p, { job, doing: 'work', path: [], z: 0 });
  return { w, p, ctx };
}

/** A flock row with two swaths of 10 hay lying out. */
function flock(w: ReturnType<typeof createWorld>) {
  const id = addEntity(w, 'flock', {
    ...{ pasture: 0, hay: 0, swaths: [1, 2], swathHay: [10, 10], swathDry: [0, 0], mown: [] },
    ...{ mowDay: 0, mowLog: 0, spoiled: 0, folded: 0, outLine: 0, takenAt: 0, takenLine: 0 },
    ...{ onHay: 0, cullLine: 0, full: 0, line: 0, year: 0, births: [] },
    ...{ covered: 0, coverBy: 0, calmed: 0 },
  });
  return (w.entities['flock'] ?? []).find((f) => f.id === id)!;
}

describe('spells at the farm and the flock', () => {
  it('read the rain covers the swaths on a day that turns wet', () => {
    const { w, p, ctx } = valley('water', 'read_rain', 'herd');
    const f = flock(w);
    w.systems['flock']!['wetNow'] = 0;
    expect(readTarget(ctx, p)).toBeUndefined();
    w.systems['flock']!['wetNow'] = 1;
    castHour(ctx, overcast);
    const cast = allLines(w).filter((e) => e.type === 'gift.cast' && e.actors[0] === p.id);
    expect(cast).toHaveLength(1);
    expect(f['covered']).toBeGreaterThan(w.tick);
    // The midnight that ends the wet day spoils none of the covered hay; an uncovered flock loses.
    const bare = flock(w);
    w.tick = f['covered'] as number;
    const fctx = contextFor(w, sim, flockSystem);
    hayDay(fctx, f, true);
    hayDay(fctx, bare, true);
    expect(f['swathHay']).toEqual([10, 10]);
    expect((bare['swathHay'] as number[])[0]).toBeLessThan(10);
  });

  it('calm keeps the pack off the flock till dawn, only while the pack is hungry', () => {
    const { w, p, ctx } = valley('mind', 'calm', 'herd');
    const f = flock(w);
    expect(calmTarget(ctx, p)).toBeUndefined();
    const pack = (w.entities['pack'] ?? [])[0]!;
    pack['hunger'] = content.wild.pack.visit;
    calmTarget(ctx, p)!.run(false);
    expect(f['calmed']).toBeGreaterThan(w.tick);
    expect((f['calmed'] as number) % DAY).toBe(content.wild.pack.night.to * 60);
    expect(calmTarget(ctx, p)).toBeUndefined();
  });

  it('sweeten the well cleans a foul well at once, and the line cites the fouling', () => {
    const { w, p, ctx } = valley('water', 'sweeten_well', 'gift');
    const [x, y] = [(p['x'] as number) + 1, p['y'] as number];
    addEntity(w, 'furniture', {
      ...{ kind: 'well', x, y, z: 0, facing: '', quality: 0, maker: 0, owner: 0 },
      ...{ state: 'built', have: 0, line: 0, made: 0 },
    });
    const well = wellsOf(w)[0]!;
    const line = ctx.emit('build.wellFoul', { causes: [], data: { x, y } });
    addEntity(w, 'foulWell', { well: well.id, line });
    const row = foulWells(w)[0]!;
    Object.assign(p, { job: 'gift', what: 'well', target: row.id, doing: 'work', path: [] });
    castHour(ctx, overcast);
    expect(foulWells(w)).toHaveLength(0);
    const cast = allLines(w).find((e) => e.type === 'gift.cast' && e.actors[0] === p.id)!;
    expect(whyOf(w, cast.id).map((c) => c.event.id)).toContain(line);
  });
});
