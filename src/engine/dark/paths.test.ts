// 6E Slice 1 part B (V-253): the slanderer opens on a grudge with the valley's ear and lies once
// a stage on, a lie told to the one it is about catches them out; the coward opens on running
// away (from a wolf, or standing by in a brawl), keeps from the watch and is redeemed by standing.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  addMemory,
  allLines,
  createSim,
  createWorld,
  darkActs,
  darkSystem,
  TICKS_PER_DAY,
  type EntityRow,
} from '../index.ts';
import { tablesProblem } from '../entity/index.ts';
import { contextFor } from '../sim/system.ts';
import { pathDay } from './climb.ts';
import { openDay } from './open.ts';
import { watchLines } from './watch.ts';

type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const living = (w: World) => (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
const path = (w: World, p: EntityRow) => w.entities['path']?.find((r) => r['person'] === p.id);
const holds = (w: World, p: EntityRow, memory: string) =>
  (w.entities['memory'] ?? []).some((m) => m['person'] === p.id && m['memory'] === memory);

const talk = { teller: 't', listener: 'l', where: 'w', tale: 'x', bent: '' };

function valley() {
  const sim = createSim(content);
  const w = createWorld(sim, 'anvil');
  w.entities['trait'] = [];
  w.entities['memory'] = [];
  const ctx = contextFor(w, sim, darkSystem);
  const [a, b, c] = living(w) as [EntityRow, EntityRow, EntityRow];
  const day = () => ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
  const pass = (n: number) => (w.tick += n * TICKS_PER_DAY);
  return { sim, w, ctx, a, b, c, day, pass };
}

describe('dark paths, part B', () => {
  it('opens a slanderer on a grudge, who lies a stage on and is caught out', () => {
    const { sim, w, ctx, a, b, c, day, pass } = valley();
    addMemory(ctx, a.id, 'wronged', day(), b.id);
    openDay(ctx);
    expect(path(w, a)).toBeUndefined(); // not yet one the valley listens to
    ctx.state[`tale.told@0#${a.id}`] = 5;
    openDay(ctx);
    const row = path(w, a)!;
    expect(row['path']).toBe('slanderer');
    expect(row['about']).toBe(b.id);
    expect(darkActs(w, content, a.id).bend).toBeGreaterThan(0);
    // A tale told feeds it; after the stage's days, the next stage and its lie.
    pass(content.callings.dark.hold);
    const told = ctx.emit('tale.told', { actors: [a.id, c.id], data: talk });
    watchLines(
      ctx,
      allLines(w).filter((e) => e.id === told),
    );
    pathDay(ctx);
    expect(row['stage']).toBe(1);
    const [lie] = lines(w, 'dark.lie');
    expect(lie?.actors).toEqual([b.id, a.id]);
    expect(lie?.causes).toContain(row['line']);
    // The lie told to the one it is about: caught out, and a stage back.
    const story = addEntity(w, 'story', {
      ...{ tale: 'slander', event: lie!.id, words: '', about: b.id, told: 0 },
      ...{ first: [], young: 0 },
    });
    const toB = ctx.emit('tale.told', { actors: [c.id, b.id], data: talk });
    addEntity(w, 'tale', {
      ...{ person: b.id, story, level: 1, teller: c.id, line: toB, heard: 0, day: 0 },
    });
    watchLines(
      ctx,
      allLines(w).filter((e) => e.id === toB),
    );
    expect(holds(w, a, 'lies-caught')).toBe(true);
    expect(holds(w, b, 'lied-about')).toBe(true);
    pass(1);
    pathDay(ctx);
    const [eased] = lines(w, 'dark.eased');
    expect(eased?.data['why']).toMatch(/caught in a lie about/);
    expect(row['stage']).toBe(0);
    expect(tablesProblem(w, sim.tables)).toBeUndefined();
  });

  it('opens a coward on running away, keeps them from the watch, and a stand ends it for good', () => {
    const { w, ctx, a, b, day, pass } = valley();
    addMemory(ctx, a.id, 'ran-away', day(), b.id);
    openDay(ctx);
    const row = path(w, a)!;
    expect(row['path']).toBe('coward');
    expect(darkActs(w, content, a.id).shy).toBe(true);
    const fought = day();
    addMemory(ctx, a.id, 'fought-off', fought);
    pass(1);
    pathDay(ctx);
    const [ended] = lines(w, 'dark.ended');
    expect(ended?.data['end']).toMatch(/stood their ground/);
    expect(row['end']).toBe('stood');
    expect(holds(w, a, 'stood-firm')).toBe(true);
    expect((w.entities['byname'] ?? []).some((n) => n['person'] === a.id)).toBe(true);
    openDay(ctx);
    expect(lines(w, 'dark.opened')).toHaveLength(1);
  });

  it('opens a path for one at a time: the next waits `dark.apart` days (6E balance)', () => {
    const { w, ctx, a, b, c, day, pass } = valley();
    addMemory(ctx, a.id, 'ran-away', day(), c.id);
    addMemory(ctx, b.id, 'ran-away', day(), c.id);
    openDay(ctx);
    expect([path(w, a)?.['path'], path(w, b)]).toEqual(['coward', undefined]);
    pass(content.callings.dark.apart - 1);
    openDay(ctx);
    expect(path(w, b)).toBeUndefined();
    pass(1);
    openDay(ctx);
    expect(path(w, b)?.['path']).toBe('coward');
  });

  it('remembers standing by when a friend is set upon in a brawl', () => {
    const { w, ctx, a, b, c } = valley();
    Object.assign(a, { x: b['x'], y: b['y'], z: b['z'], doing: 'idle' });
    addEntity(w, 'tale', {
      ...{ person: a.id, story: 0, level: 0, teller: b.id, line: 0, heard: 0 },
      day: Math.floor(w.tick / TICKS_PER_DAY),
    });
    const blows = ctx.emit('tavern.brawled', {
      ...{ actors: [c.id, b.id] },
      data: { name: 'c', other: 'b', tavern: 'x' },
    });
    watchLines(
      ctx,
      allLines(w).filter((e) => e.id === blows),
    );
    expect(holds(w, a, 'ran-away')).toBe(true);
  });
});
