// P7 Slice 7 part 3 (V-354 q2, q4 and defaults): the weather-caller and the teacher's day at the
// stone circle. Done when: a called rain's line cites the caller and the drought. Also: the path
// opens only in a drought, from its first day (water) or a hard frost (air); a weak call is a shower that
// eases the drought a week, a strong one at the circle rain tomorrow that ends it, citing the call,
// for half the rest; the warm wind lifts the next day; a flood after a call is laid at the caller's
// door by one not their kin, and a flood bank eases it; a taught pair walks to the circle on
// their day, one line a day.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { allLines, createSim, createWorld, grown, withoutAccidents } from '../index.ts';
import { byTrust, measure } from '../calling/index.ts';
import { giftSystem } from '../gift/index.ts';
import { needOf } from '../needs/index.ts';
import { buildSystem } from '../build/system.ts';
import { contextFor } from '../sim/system.ts';
import { weatherSystem } from '../weather/weather.ts';
import { stormDay } from '../weather/events.ts';
import { rainCalled, showerCalled, windCalled } from '../weather/called.ts';
import { riteSystem } from './system.ts';
import { RITE } from './common.ts';
import { riteMinute, takeUpRite } from './job.ts';

const content = withoutAccidents(game);
const sim = createSim(content);
const DAY = 1440;
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const add = (w: World, kind: string, row: Record<string, unknown>) =>
  (w.entities[kind] ??= []).push({ id: w.nextEntityId++, ...row } as never);
const sky = content.callings.dark.sky;
const FLOOD = { rain: 3, days: 5, thaw: '', rise: 1 };
const def = content.callings.callings.find((c) => c.id === 'weather-caller')!;

/** Anvil at noon: its first grown-up a taught Gifted of `school` at `power`, at the path's first
 * stage, with a drought `past` days past its start. */
function valley(school = 'water', power = 4, past = 7) {
  const w = createWorld(sim, 'anvil');
  giftSystem.run!(contextFor(w, sim, giftSystem));
  const p = (w.entities['person'] ?? []).find((q) => grown(w, content, q))!;
  const g = (w.entities['gift'] ?? []).find((r) => r['person'] === p.id)!;
  Object.assign(g, { tier: 'gifted', school, power, taught: w.begunEvent });
  Object.assign(p, { doing: 'idle', z: 0, job: '', path: [] });
  add(w, 'path', {
    ...{ person: p.id, path: 'weather-caller', stage: 0, since: 0, line: w.begunEvent },
    ...{ opened: w.begunEvent, how: 'history', fed: 0, feedLine: 0, known: 0, seen: 0 },
    ...{ rich: 0, ended: 0, end: '', about: 0 },
  });
  w.tick = Math.floor(w.tick / DAY + 1) * DAY + 12 * 60;
  const d = content.seasons.storms.drought;
  const days = d.days + past;
  Object.assign(w.systems['weather']!, { drought: w.begunEvent, droughtDays: days, dryRun: days });
  return { w, p, g, ctx: contextFor(w, sim, riteSystem) };
}

/** Takes up the rite and works it to its end; the minutes it took. */
function work(w: World, ctx: ReturnType<typeof contextFor>, p: Record<string, unknown>): number {
  expect(takeUpRite(ctx, p as never)).toBe(true);
  let n = 0;
  while (p['job'] === RITE && n < 600) {
    riteMinute(ctx, p as never);
    w.tick += 1;
    n += 1;
  }
  return n;
}

/** A finished stone circle round `p`. */
function circleAt(w: World, p: Record<string, unknown>) {
  add(w, 'bigwork', {
    ...{ kind: 'circle', state: 'done', x: (p['x'] as number) - 2, y: (p['y'] as number) - 2 },
    ...{ w: 5, h: 5, ended: w.begunEvent },
  });
}

/** The next midnight's weather context. */
function midnight(w: World) {
  w.tick = Math.floor(w.tick / DAY + 1) * DAY;
  return contextFor(w, sim, weatherSystem);
}

describe('the weather-caller', () => {
  it('opens only in a drought (from its first day, V-373) for water, a hard frost for air', () => {
    const { w, p, g } = valley('water', 4, 0);
    const s = { world: w, content, state: {}, trust: byTrust(w, content) };
    const t = def.stages[0]!.bar[1]!;
    w.systems['weather']!['drought'] = 0;
    expect(measure(s, p, t).pass).toBe(false); // no drought
    w.systems['weather']!['drought'] = w.begunEvent;
    expect(measure(s, p, t)).toMatchObject({ pass: true, cite: w.begunEvent });
    expect(measure(s, p, t).word).toContain('days old');
    g['school'] = 'air';
    expect(measure(s, p, t).pass).toBe(false);
    w.systems['weather']!['temp'] = content.gift.cast.hard;
    expect(measure(s, p, t).pass).toBe(true);
  });

  it('a weak call is a shower that eases the drought a week, citing caller and drought', () => {
    const { w, p, g, ctx } = valley('water', 4);
    work(w, ctx, p);
    const [line] = lines(w, 'rite.strained');
    expect(line!.actors).toEqual([p.id]);
    expect(line!.causes).toEqual([w.begunEvent]); // the drought (and the teaching, the same line)
    expect(line!.data['did']).toContain('shower');
    expect(g['taught']).toBe(w.begunEvent);
    const call = (w.entities['skycall'] ?? [])[0]!;
    expect(call).toMatchObject({ kind: 'shower', by: sky.ease, caller: p.id });
    const wx = midnight(w);
    expect(call['day']).toBe(w.tick / DAY);
    const before = wx.state['dryRun']!;
    showerCalled(wx);
    expect(wx.state['dryRun']).toBe(before - sky.ease);
    // Called once: not again until `every` days have passed.
    w.tick += 12 * 60;
    expect(takeUpRite(ctx, p)).toBe(false);
  });

  it('a strong call at the circle brings rain that ends the drought, citing the call', () => {
    const { w, p, ctx } = valley('water', sky.strong - content.works.circle.power);
    circleAt(w, p);
    const rest = needOf(w, p.id, 'rest')!;
    const was = rest['value'] as number;
    work(w, ctx, p);
    const [line] = lines(w, 'rite.called');
    expect(line!.causes).toContain(w.begunEvent);
    expect(line!.data['where']).toBe(sky.words.circle);
    expect(lines(w, 'rite.strained')).toHaveLength(0);
    const spent = was - (rest['value'] as number);
    expect(spent).toBeGreaterThan(0);
    expect(spent).toBeLessThan(content.gift.cast.rest);
    const wx = midnight(w);
    wx.state['wet'] = 0;
    rainCalled(wx);
    expect(wx.state['wet']).toBe(1);
    stormDay(wx);
    const [ended] = lines(w, 'weather.droughtEnded');
    expect(ended!.causes).toContain(line!.id);
    expect(ended!.causes).toContain(w.begunEvent);
    riteSystem.run!(contextFor(w, sim, riteSystem));
    const thanks = (w.entities['memory'] ?? []).filter((m) => m['person'] === p.id);
    expect(thanks.some((m) => m['memory'] === sky.thanks && m['line'] === ended!.id)).toBe(true);
  });

  it('an air Gifted calls the warm wind in a hard frost, lifting the next day', () => {
    const { w, p, ctx } = valley('air', sky.strong);
    w.systems['weather']!['temp'] = content.gift.cast.hard - 3;
    work(w, ctx, p);
    expect(lines(w, 'rite.called')[0]!.data['kind']).toBe('warm');
    const wx = midnight(w);
    wx.state['temp'] = -10;
    windCalled(wx);
    expect(wx.state['temp']).toBe(-10 + sky.warm);
  });

  it('a flood after a call is laid at the caller’s door by one not their kin; a bank eases it', () => {
    const { w, p, ctx } = valley('water', 4);
    work(w, ctx, p);
    const wx = midnight(w);
    w.tick += 10 * DAY;
    riteSystem.run!(contextFor(w, sim, riteSystem));
    const flood = wx.emit('weather.flood', { causes: [], data: FLOOD });
    riteSystem.run!(contextFor(w, sim, riteSystem));
    const [blame] = lines(w, 'rite.blamed');
    expect(blame!.actors[0]).toBe(p.id);
    expect(blame!.actors[1]).not.toBe(p.id);
    expect(blame!.causes[0]).toBe(flood);
    expect(blame!.data['days']).toBe(11);
    // One blame a call.
    wx.emit('weather.flood', { causes: [], data: FLOOD });
    riteSystem.run!(contextFor(w, sim, riteSystem));
    expect(lines(w, 'rite.blamed')).toHaveLength(1);
    const bank = contextFor(w, sim, buildSystem).emit('build.bankLaid', {
      causes: [],
      data: { water: 'river', tiles: 4, height: 1 },
    });
    riteSystem.run!(contextFor(w, sim, riteSystem));
    const eased = (w.entities['memory'] ?? []).find(
      (m) => m['person'] === p.id && m['memory'] === sky.bank,
    );
    expect(eased?.['line']).toBe(bank);
  });

  it('every ending is reachable from a turn, and nobody under grown opens it', () => {
    const ends = new Set(def.turns!.map((t) => t.end).filter((e) => e));
    expect([...ends].sort()).toEqual(['burnt', 'hunted', 'rainmaker']);
    const { w } = valley();
    const child = (w.entities['person'] ?? []).find((q) => !grown(w, content, q));
    if (!child) return;
    add(w, 'gift', { person: child.id, tier: 'gifted', school: 'water', power: 9, taught: 1 });
    const s = { world: w, content, state: {}, trust: byTrust(w, content) };
    expect(measure(s, child, def.stages[0]!.bar[0]!).pass).toBe(false);
  });
});

describe('the teacher’s day at the stone circle', () => {
  it('on the pair’s day both walk out to the circle, with one line', () => {
    const { w, p } = valley();
    const q = (w.entities['person'] ?? []).find((x) => x.id !== p.id && x['status'] === 'alive')!;
    Object.assign(q, { job: '', path: [], z: 0 });
    add(w, 'giftbond', { teacher: p.id, pupil: q.id, school: 'water', line: w.begunEvent });
    const b = (w.entities['giftbond'] ?? []).at(-1)!;
    Object.assign(b, { since: 0, ended: 0 });
    // The circle 12 tiles off, on the ground they stand on.
    add(w, 'bigwork', {
      ...{ kind: 'circle', state: 'done', x: (p['x'] as number) + 10, y: p['y'] as number },
      ...{ w: 5, h: 5, ended: w.begunEvent },
    });
    delete w.systems['weather']!['drought']; // no call due
    w.systems['weather']!['drought'] = 0;
    const ctx = contextFor(w, sim, riteSystem);
    const day = Math.floor(w.tick / DAY);
    const trip = content.works.circle.trip;
    const off = (trip - ((day + b.id) % trip)) % trip;
    w.tick += off * DAY;
    if (off) w.tick += DAY - (w.tick % DAY) + 9 * 60 - DAY; // keep a working hour
    w.tick = Math.floor(w.tick / DAY) * DAY + 10 * 60;
    expect(takeUpRite(ctx, p)).toBe(true);
    expect(takeUpRite(ctx, q)).toBe(true);
    expect([p['job'], q['job']]).toEqual([RITE, RITE]);
    expect(lines(w, 'circle.trip')).toHaveLength(1);
    expect(lines(w, 'circle.trip')[0]!.actors).toEqual([p.id, q.id]);
    // Not the next day.
    Object.assign(p, { job: '', path: [] });
    w.tick += DAY;
    expect(takeUpRite(ctx, p)).toBe(false);
  });
});
