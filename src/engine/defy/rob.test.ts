// 6E Slice 7 done-when (V-327, the grave-robber): someone on the path opens a grave with goods by
// night (never a child's, never under a cairn) and keeps them as a stash for the pedlar; seen at it,
// they are caught as a thief; a mourner who finds the grave robbed holds it for life against the
// robber, if anyone saw who; Burn or a cairn ends the path.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  createSim,
  createWorld,
  defySystem,
  TICKS_PER_DAY,
  type EntityRow,
} from '../index.ts';
import { robbable } from '../build/index.ts';
import { marksSystem } from '../marks/index.ts';
import { memoriesOf } from '../needs/index.ts';
import { contextFor } from '../sim/system.ts';

type World = ReturnType<typeof createWorld>;
const sim = createSim(content);
const DAY = TICKS_PER_DAY;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const living = (w: World) => w.entities['person']!.filter((p) => p['status'] === 'alive');

/** System `sys` at hour `h` of the day `w.tick` falls on. */
function runAt(w: World, sys: typeof defySystem, h: number): void {
  w.tick = Math.floor(w.tick / DAY) * DAY + h * 60;
  sys.run!(contextFor(w, sim, sys));
}

/** A world with `dead` lying in a grave laid with goods and `robber` on the path. */
function setUp(over: Record<string, number | string> = {}) {
  const w = createWorld(sim, 'anvil');
  const ctx = contextFor(w, sim, defySystem);
  const [robber, dead, kin, other] = living(w) as [EntityRow, EntityRow, EntityRow, EntityRow];
  Object.assign(dead, { status: 'dead' });
  Object.assign(kin, { partner: dead.id });
  Object.assign(dead, { partner: kin.id });
  const buried = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
  const opened = ctx.emit('calendar.day', { data: { day: 2, month: 'x' } });
  addEntity(w, 'path', {
    ...{ person: robber.id, path: 'grave-robber', stage: 0, since: w.tick, line: opened },
    ...{ opened, how: 'history', fed: 0, feedLine: 0, known: 0, seen: 0, rich: 0, ended: 0 },
    ...{ end: '', about: 0 },
  });
  const g = addEntity(w, 'grave', {
    ...{ person: dead.id, x: 5, y: 5, by: kin.id, line: buried, marker: 0, state: 'filled' },
    ...{ buried, rite: 'bury', goods: 'an axe|a wool cloak', worth: 2, young: 0 },
    ...{ robbed: 0, robber: 0, found: 0, ...over },
  });
  // Everyone else asleep and far off, unless a test wakes them.
  for (const p of living(w)) Object.assign(p, { doing: 'sleep', x: 100, y: 100, z: 0 });
  Object.assign(robber, { doing: 'idle', x: 100, y: 100 });
  return {
    w,
    robber,
    dead,
    kin,
    other,
    grave: w.entities['grave']!.find((r) => r.id === g)!,
    buried,
  };
}

describe('the grave-robber', () => {
  it('robs only a grave with goods, never a child’s or a cairn', () => {
    expect(robbable(setUp().w)).toHaveLength(1);
    expect(robbable(setUp({ young: 1 }).w)).toHaveLength(0);
    expect(robbable(setUp({ rite: 'cairn' }).w)).toHaveLength(0);
    expect(robbable(setUp({ worth: 0, goods: '' }).w)).toHaveLength(0);
  });

  it('opens a grave by night and keeps the goods; due again only after its days', () => {
    const { w, robber, grave, buried } = setUp();
    // Asleep at the hour, they stay in bed.
    robber['doing'] = 'sleep';
    runAt(w, defySystem, content.defy.rob.hour);
    expect(lines(w, 'defy.robbed')).toHaveLength(0);
    robber['doing'] = 'idle';
    runAt(w, defySystem, content.defy.rob.hour);
    const robbed = lines(w, 'defy.robbed');
    expect(robbed).toHaveLength(1);
    expect(robbed[0]!.causes).toContain(buried);
    expect(grave['robbed']).toBe(robbed[0]!.id);
    const stash = w.entities['item']!.find(
      (i) => i['holder'] === robber.id && i['state'] === 'hid',
    );
    expect(stash?.['kind']).toBe(content.defy.rob.item);
    expect(stash?.['count']).toBe(2);
    // Unseen: nobody caught them.
    expect(lines(w, 'defy.caught')).toHaveLength(0);
    expect(grave['robber']).toBe(0);
  });

  it('is caught as a thief by one awake at the graves, and the mourner holds it for life', () => {
    const { w, robber, kin, other, grave } = setUp();
    Object.assign(other, { doing: 'idle', x: 6, y: 5 });
    runAt(w, defySystem, content.defy.rob.hour);
    const caught = lines(w, 'defy.caught');
    expect(caught[0]?.data['act']).toBe('robbed');
    expect(caught[0]?.actors).toEqual([robber.id, other.id]);
    expect(grave['robber']).toBe(robber.id);
    // The dead one's partner passes the grave by day and finds it opened.
    Object.assign(kin, { doing: 'idle', x: 5, y: 6 });
    runAt(w, marksSystem, 10);
    const found = lines(w, 'mark.foundRobbed');
    expect(found).toHaveLength(1);
    expect(found[0]!.causes).toContain(grave['robbed']);
    expect(String(found[0]!.data['who'])).toContain(robber['name'] as string);
    const grudge = memoriesOf(w, kin.id).find((m) => m['memory'] === content.tales.marks.robbed);
    expect(grudge?.['about']).toBe(robber.id);
    runAt(w, marksSystem, 11);
    expect(lines(w, 'mark.foundRobbed')).toHaveLength(1);
  });
});
