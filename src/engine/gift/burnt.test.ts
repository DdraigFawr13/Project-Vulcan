// P7 Slice 3 done-when (PHASE_7.md, V-332): overcasting can end in the burnt-out path. Each
// overcast's toll opens it and steps it on (worn: sleep rests less; dimmed: power falls two and a
// cast may fizzle; spent: the gift is gone for life); a pupil makes peace, and the gift's going
// can turn to bitterness, which may lead to drink. No child walks it.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addMemory,
  allLines,
  createSim,
  createWorld,
  darkSystem,
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
} from '../index.ts';
import { pathDay } from '../dark/climb.ts';
import { openDay } from '../dark/open.ts';
import { darkActs } from '../entity/index.ts';
import { memoriesOf } from '../needs/index.ts';
import { contextFor } from '../sim/system.ts';
import { burntHour } from './burnt.ts';
import { castHour } from './cast.ts';
import { overcast } from './overcast.ts';
import { giftSystem } from './system.ts';
import { giftOf } from './tables.ts';

type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const days = (w: World, n: number) => (w.tick += n * TICKS_PER_DAY);

/** The bitter turn every day it can. */
const sure: EngineContent = {
  ...content,
  callings: {
    ...content.callings,
    callings: content.callings.callings.map((c) =>
      c.id !== 'burnt-out'
        ? c
        : {
            ...c,
            turns: c.turns!.map((t) => (t.end === 'bitter' ? { ...t, odds: 100 } : t)),
            stages: c.stages.map((st) =>
              st.acts?.fizzle ? { ...st, acts: { ...st.acts, fizzle: 100 } } : st,
            ),
          },
    ),
  },
};

/** smoke/1 with no traits or memories; its first founder a taught fire Gifted (power 5) who has
 * overcast once. */
function valley(c: EngineContent = sure) {
  const sim = createSim(c);
  const w = createWorld(sim, 'smoke/1');
  w.entities['trait'] = [];
  w.entities['memory'] = [];
  const gctx = contextFor(w, sim, giftSystem);
  giftSystem.run!(gctx);
  const dctx = contextFor(w, sim, darkSystem);
  const p = (w.entities['person'] ?? [])[0]!;
  const g = giftOf(w, p.id)!;
  Object.assign(g, { tier: 'gifted', school: 'fire', power: 5, taught: w.begunEvent, over: 1 });
  g['spells'] = 'kindle|warm_room';
  return { w, gctx, dctx, p, g };
}

/** An overcast's toll on `p` now. */
function toll(ctx: ReturnType<typeof valley>['gctx'], p: EntityRow): number {
  const line = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
  addMemory(ctx, p.id, content.gift.cast.toll, line);
  return line;
}

describe('the burnt-out', () => {
  it('opens on a toll, wears, dims and spends the gift, and the spent may turn bitter', () => {
    const { w, gctx, dctx, p, g } = valley();
    openDay(dctx);
    expect(lines(w, 'dark.opened')).toEqual([]);
    const first = toll(gctx, p);
    openDay(dctx);
    const [opened] = lines(w, 'dark.opened');
    expect(opened!.data['path']).toBe('burnt-out');
    expect(opened!.causes).toContain(first);
    expect(darkActs(w, content, p.id).worn).toBe(75);
    // No new toll since the stage began: no step on, however long.
    days(w, 10);
    pathDay(dctx);
    expect(lines(w, 'dark.stage')).toEqual([]);
    // A second toll: dimmed, two power gone, warm a room (power 3) out of reach.
    toll(gctx, p);
    days(w, 1);
    pathDay(dctx);
    burntHour(gctx);
    expect(g['power']).toBe(3);
    // At work now, every cast fizzles (odds 100 here): rest spent, a line, nothing done.
    Object.assign(p, { doing: 'work', job: 'build' });
    g['spells'] = 'mend|warm_room';
    castHour(gctx, overcast);
    const [fizzle] = lines(w, 'gift.fizzle');
    expect(fizzle!.data['spell']).toBe('mend');
    expect(g['hand']).toBe(0);
    p['doing'] = 'sleep';
    // A third: spent, the gift gone with a line and a memory for life.
    days(w, 7);
    toll(gctx, p);
    days(w, 1);
    pathDay(dctx);
    burntHour(gctx);
    expect([g['tier'], g['power']]).toEqual(['none', 0]);
    const [spent] = lines(w, 'gift.spent');
    expect(spent!.actors).toEqual([p.id]);
    expect(memoriesOf(w, p.id).some((m) => m['memory'] === content.gift.cast.gone)).toBe(true);
    // The next day, bitter: the path ends with the memory the drunkard's opening reads.
    days(w, 1);
    pathDay(dctx);
    const [ended] = lines(w, 'dark.ended');
    expect(ended!.data['path']).toBe('burnt-out');
    expect(memoriesOf(w, p.id).some((m) => m['memory'] === 'gift-lost')).toBe(true);
  });

  it('eases a dimmed gift back after a season, makes peace with a pupil, and spares a child', () => {
    const dim = () => {
      const v = valley(content);
      toll(v.gctx, v.p);
      openDay(v.dctx);
      days(v.w, 1);
      toll(v.gctx, v.p);
      days(v.w, 7);
      pathDay(v.dctx);
      burntHour(v.gctx);
      expect(v.g['power']).toBe(3);
      return v;
    };
    // A season with no toll: eased back to worn, the power given back.
    const eased = dim();
    days(eased.w, 90);
    pathDay(eased.dctx);
    burntHour(eased.gctx);
    expect(lines(eased.w, 'dark.eased')).toHaveLength(1);
    expect(eased.g['power']).toBe(5);
    // Dimmed, with a pupil held a stage's days: peace, and the power given back too.
    const { w, gctx, dctx, p, g } = dim();
    const pupil = (w.entities['person'] ?? [])[1]!;
    const bond = { teacher: p.id, pupil: pupil.id, school: 'fire', line: w.begunEvent };
    w.entities['giftbond'] = [{ id: 9_999, ...bond, since: w.tick, ended: 0 }];
    days(w, 7);
    pathDay(dctx);
    const [ended] = lines(w, 'dark.ended');
    expect(String(ended!.data['why'] ?? '')).toMatch(pupil['name'] as string);
    expect(memoriesOf(w, p.id).some((m) => m['memory'] === 'at-peace')).toBe(true);
    burntHour(gctx);
    expect(g['power']).toBe(5);
    // A child with a toll is never looked at.
    const kid = (w.entities['person'] ?? [])[2]!;
    kid['born'] = (kid['born'] as number) + 40;
    toll(gctx, kid);
    openDay(dctx);
    expect((w.entities['path'] ?? []).some((r) => r['person'] === kid.id)).toBe(false);
  });
});
