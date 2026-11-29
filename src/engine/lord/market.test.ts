// 6D Slice 6 part 2 done-when (V-257): the market right is a favour ladder step, reached at a visit
// only once the town is a village, and taken back with a line when favour falls under it.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { addEntity } from '../entity/index.ts';
import { allLines, createSim, createWorld, step } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { climb } from './favour.ts';
import { marketOf } from './market.ts';
import { lordSystem } from './system.ts';

type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const village = game.town.stages.findIndex((s) => s.id === 'village');

/** A plain valley with a lord copied in and favour moved by `by`, the town at `stage`. */
function valley(by: number, stage: number) {
  const sim = createSim(game);
  const w = createWorld(sim, 'smoke');
  step(w, sim, 60);
  addEntity(w, 'lord', { name: 'Gunnil', title: 'Jarl', sex: 'm', reeve: 'Ulf', steps: [] });
  addEntity(w, 'favour', { cause: 'test', by, text: 'test', line: 0, until: 1e9 });
  (w.systems['town'] ??= {})['stage'] = stage;
  return { w, ctx: contextFor(w, sim, lordSystem) };
}

describe('the market right', () => {
  it('is a ladder step at favour 75, for a village only', () => {
    const step75 = game.lord.favour.ladder.find((s) => s.id === 'market')!;
    expect(step75.above).toBe(75);
    const hamlet = valley(26, village - 1);
    climb(hamlet.ctx, hamlet.w.begunEvent, []);
    expect(marketOf(hamlet.w)).toBe(0);
    const { w, ctx } = valley(26, village);
    climb(ctx, w.begunEvent, []);
    const granted = lines(w, 'lord.step').find((e) => e.data['step'] === 'market')!;
    expect(marketOf(w)).toBe(granted.id);
  });

  it('is taken back with a line when favour falls under it at a later visit', () => {
    const { w, ctx } = valley(26, village);
    climb(ctx, w.begunEvent, []);
    const granted = marketOf(w);
    addEntity(w, 'favour', { cause: 'test', by: -10, text: 'test', line: 0, until: 1e9 });
    climb(ctx, w.begunEvent, []);
    const [taken] = lines(w, 'lord.marketTaken');
    expect(taken!.causes).toContain(granted);
    expect(marketOf(w)).toBe(0);
  });
});
