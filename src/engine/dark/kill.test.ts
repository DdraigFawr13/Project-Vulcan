// 6E Slice 2 part C (V-256): the avenger kills the one they hate only alone in the dark, and the
// line walks back to the lifelong memory that opened the path; the kin remember it and the killer
// is heard under the killing law: a blood price, the rest a debt the kin hold for life; the
// gallows only if half the moot will see it done, else cast out and the valley's standing falls.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  addMemory,
  allLines,
  createSim,
  createWorld,
  darkSystem,
  defySystem,
  step,
  submitCommand,
  TICKS_PER_DAY,
  type EntityRow,
} from '../index.ts';
import { houseAt } from '../build/index.ts';
import { settleBlows } from '../defy/blows.ts';
import { charge, hearCrimes } from '../defy/hear.ts';
import { contextFor } from '../sim/system.ts';
import { pathDay } from './climb.ts';
import { killings } from './kill.ts';
import { openDay } from './open.ts';
import { watchLines } from './watch.ts';

type World = ReturnType<typeof createWorld>;
const sim = createSim(content);
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const living = (w: World) => (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
const held = (w: World, p: EntityRow, id: string) =>
  (w.entities['memory'] ?? []).filter((m) => m['person'] === p.id && m['memory'] === id);

/** anvil with the Killing law at `setting`; `a`, `b`, `c` up, the rest asleep far off. */
function valley(setting = 'price') {
  const w = createWorld(sim, 'anvil');
  submitCommand(w, { tick: w.tick + 1, kind: 'setLaw', data: { law: 'killing', setting } });
  step(w, sim, 2);
  w.entities['memory'] = [];
  const [a, b, c, ...rest] = living(w) as EntityRow[];
  for (const p of rest) Object.assign(p, { x: 1, y: 1, z: 0, doing: 'sleep' });
  for (const p of [a!, b!, c!]) p['doing'] = '';
  return { w, a: a!, b: b!, c: c!, rest };
}

/** An open tile out of doors, far from the sleepers. */
function outside(w: World): { x: number; y: number } {
  for (let x = 60; x < 200; x += 3)
    for (let y = 60; y < 200; y += 3) if (!houseAt(w, x, y)) return { x, y };
  throw new Error('no open tile');
}

/** A moot held now, everyone there. */
function mootNow(w: World, ctx: ReturnType<typeof contextFor>): number {
  const line = ctx.emit('colony.moot', { data: { where: 'in the hall', words: 'all came' } });
  const there = living(w).map((p) => p.id);
  addEntity(w, 'moot', {
    ...{ kind: 'moot', day: 0, state: 'held', called: there, there, outside: [], grudged: [] },
    ...{ protest: '', room: 4, line, law: '', talk: 0, lean: 0, heard: [], said: [], at: w.tick },
  });
  return line;
}

describe('the avenger', () => {
  it('kills the one they hate only alone in the dark, the line citing the old wrong', () => {
    const { w, a, b, c } = valley();
    const ctx = contextFor(w, sim, darkSystem);
    c['mother'] = b.id;
    const wrong = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    addMemory(ctx, a.id, content.defy.blows.deep, wrong, b.id);
    const opened = ctx.emit('calendar.day', { data: { day: 2, month: 'x' } });
    addEntity(w, 'path', {
      ...{ person: a.id, path: 'avenger', stage: 1, since: w.tick, line: opened, opened, how: '' },
      ...{ fed: w.tick, feedLine: opened, known: 0, seen: 0, rich: 0, ended: 0, end: '' },
      about: b.id,
    });
    w.tick = (Math.floor(w.tick / TICKS_PER_DAY) + 1) * TICKS_PER_DAY + 60;
    // Seen by c at b's side: never.
    const at = outside(w);
    Object.assign(b, { ...at, z: 0 });
    Object.assign(c, { ...at, z: 0 });
    for (let i = 0; i < 60; i += 1) killings(ctx);
    expect(lines(w, 'dark.killed')).toEqual([]);
    Object.assign(c, { x: 1, y: 1, doing: 'sleep' });
    for (let i = 0; i < 60 && b['status'] === 'alive'; i += 1) killings(ctx);
    const [killed] = lines(w, 'dark.killed');
    expect(killed?.actors).toEqual([a.id, b.id]);
    expect(killed?.causes).toEqual(expect.arrayContaining([wrong, opened]));
    expect(b['status']).toBe('dead');
    expect(held(w, c, content.defy.blows.killed)[0]?.['about']).toBe(a.id);
    const crime = (w.entities['crime'] ?? []).find((r) => r['person'] === a.id);
    expect([crime?.['act'], crime?.['victim']]).toEqual(['killed', b.id]);
    expect(w.entities['path']?.[0]?.['end']).toBe('killed');
  });
});

describe("the avenger's wrongs under the default laws", () => {
  it('opens on being beaten twice by the same one, held against them for life', () => {
    const { w, a, b } = valley();
    const ctx = contextFor(w, sim, darkSystem);
    w.entities['trait'] = [{ id: 9999, person: b.id, trait: 'melancholic' }];
    const brawl = () => ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    settleBlows(ctx, brawl(), [a, 'none'], [b, 'light']);
    expect(held(w, b, content.defy.blows.shamed)).toEqual([]);
    openDay(ctx);
    expect((w.entities['path'] ?? []).some((r) => r['path'] === 'avenger')).toBe(false);
    settleBlows(ctx, brawl(), [a, 'none'], [b, 'light']);
    expect(held(w, b, content.defy.blows.shamed)[0]?.['about']).toBe(a.id);
    openDay(ctx);
    const row = (w.entities['path'] ?? []).find((r) => r['person'] === b.id);
    expect([row?.['path'], row?.['about']]).toEqual(['avenger', a.id]);
  });
});

/** `a` broods on the avenger's path against `foe` (0: none), its hold served. */
function brooding(w: World, ctx: ReturnType<typeof contextFor>, a: EntityRow, foe: number) {
  const opened = ctx.emit('calendar.day', { data: { day: 2, month: 'x' } });
  const since = w.tick - 30 * TICKS_PER_DAY;
  addEntity(w, 'path', {
    ...{ person: a.id, path: 'avenger', stage: 0, since, line: opened, opened, how: '' },
    ...{ fed: since, feedLine: opened, known: 0, seen: 0, rich: 0, ended: 0, end: '' },
    about: foe,
  });
  return w.entities['path']!.at(-1)!;
}

describe("the avenger's waiting (V-370 q4)", () => {
  it('waits only on a raw wrong about its foe, and ends at once with no grown foe', () => {
    const { w, a, b, c } = valley();
    const ctx = contextFor(w, sim, darkSystem);
    const row = brooding(w, ctx, a, b.id);
    const wrong = () => ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    addMemory(ctx, a.id, 'lied-about', wrong(), c.id);
    pathDay(ctx);
    expect(row['stage']).toBe(0);
    addMemory(ctx, a.id, content.defy.blows.deep, wrong(), b.id);
    pathDay(ctx);
    expect(row['stage']).toBe(1);
    const none = brooding(w, ctx, c, 0);
    pathDay(ctx);
    expect(none['end']).toBe('victim');
    expect(lines(w, 'dark.ended').at(-1)?.data['why']).toBe('nobody grown to blame');
  });
});

describe('the bully', () => {
  it('opens on a hot temper, brawls won and others cowed', () => {
    const { w, a, b, c } = valley();
    const ctx = contextFor(w, sim, darkSystem);
    w.entities['trait'] = [{ id: 9999, person: a.id, trait: 'hot-tempered' }];
    const beat = (other: EntityRow) =>
      ctx.emit('defy.beat', {
        actors: [a.id, other.id],
        data: { name: 'a', other: 'x', cowed: '' },
      });
    const first = beat(b);
    watchLines(
      ctx,
      allLines(w).filter((e) => e.id === first),
    );
    addMemory(ctx, b.id, content.defy.blows.cowed, first, a.id);
    openDay(ctx);
    expect(w.entities['path'] ?? []).toEqual([]);
    const second = beat(c);
    watchLines(
      ctx,
      allLines(w).filter((e) => e.id === second),
    );
    openDay(ctx);
    const row = (w.entities['path'] ?? []).find((r) => r['person'] === a.id);
    expect(row?.['path']).toBe('bully');
    expect(lines(w, 'dark.opened')[0]?.causes).toContain(second);
  });
});

describe('the killing law', () => {
  it('takes a blood price for the kin, and what is left owing they hold for life', () => {
    const { w, a, b, c } = valley('price');
    const ctx = contextFor(w, sim, defySystem);
    c['mother'] = b.id;
    const deed = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    b['status'] = 'dead';
    addMemory(ctx, c.id, content.defy.blows.killed, deed, a.id);
    charge(ctx, a, 'killed', { caught: deed, deed }, [c], { victim: b.id });
    mootNow(w, ctx);
    hearCrimes(ctx);
    const [heard] = lines(w, 'defy.punished');
    expect(heard?.data['sentence']).toMatch(/^pays the blood price, nothing to /);
    expect(held(w, c, 'blood-debt')[0]?.['about']).toBe(a.id);
    // Not paid in full: the killing is not set aside (V-370 q3).
    expect(held(w, c, content.defy.blows.killed)).toHaveLength(1);
  });

  it('a sentence carried out lets the kin set the killing aside (V-370 q3)', () => {
    const { w, a, b, c } = valley('away');
    const ctx = contextFor(w, sim, defySystem);
    c['mother'] = b.id;
    const deed = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    b['status'] = 'dead';
    addMemory(ctx, c.id, content.defy.blows.killed, deed, a.id);
    charge(ctx, a, 'killed', { caught: deed, deed }, [c], { victim: b.id });
    mootNow(w, ctx);
    hearCrimes(ctx);
    const [heard] = lines(w, 'defy.punished');
    expect(heard?.data['sentence']).toBe('is cast out of the valley');
    expect(held(w, c, content.defy.blows.killed)).toEqual([]);
    expect(held(w, c, content.defy.hear.killing.aside)[0]?.['line']).toBe(heard!.id);
  });

  it('casts out instead when too few will see the gallows, and standing falls', () => {
    const { w, a, b, c } = valley('gallows');
    const ctx = contextFor(w, sim, defySystem);
    for (const r of w.entities['answer'] ?? [])
      if (r['law'] === 'killing') r['answer'] = r['person'] === c.id ? 'obeys' : 'refuses';
    const deed = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    charge(ctx, a, 'killed', { caught: deed, deed }, [c], { victim: b.id });
    mootNow(w, ctx);
    hearCrimes(ctx);
    expect(lines(w, 'defy.punished')).toEqual([]);
    const [refused] = lines(w, 'defy.ropeRefused');
    expect(refused?.actors[0]).toBe(a.id);
    expect(lines(w, 'colony.standing').at(-1)?.causes).toContain(refused!.id);
    expect(a['status']).not.toBe('dead');
  });

  it('hangs on the green when half the moot will see it done', () => {
    const { w, a, b, c } = valley('gallows');
    const ctx = contextFor(w, sim, defySystem);
    for (const r of w.entities['answer'] ?? []) if (r['law'] === 'killing') r['answer'] = 'obeys';
    const deed = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    charge(ctx, a, 'killed', { caught: deed, deed }, [c], { victim: b.id });
    mootNow(w, ctx);
    hearCrimes(ctx);
    expect(lines(w, 'defy.punished')[0]?.data['sentence']).toBe('is hanged on the green');
    expect(a['status']).toBe('dead');
  });
});
