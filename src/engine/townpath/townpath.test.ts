// 6E Slice 6 part 1 done-when (V-321): each town path its own test, looked at on a season's first
// day; only one holds at a time, its line citing the share behind it; a child raised in it holds
// its belief when grown; it ends by its own test; a town path never sets a law, only leans.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  clockAt,
  createSim,
  createWorld,
  emit,
  grown,
  householdOf,
  templatesOf,
  TICKS_PER_DAY,
  yearNow,
  type EntityRow,
} from '../index.ts';
import { decree } from '../law/system.ts';
import { weigh } from '../law/index.ts';
import { memoriesOf } from '../needs/index.ts';
import { contextFor } from '../sim/system.ts';
import { townPathSystem } from './system.ts';
import { townPathOf } from './tables.ts';

type World = ReturnType<typeof createWorld>;
const SEASON = 84 * TICKS_PER_DAY;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const adults = (w: World) =>
  (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive' && grown(w, content, p));

function setup() {
  const sim = createSim(content);
  const w = createWorld(sim, 'anvil');
  const ctx = contextFor(w, sim, townPathSystem);
  const say = (type: string, data: Record<string, string>, actors: number[] = []) =>
    emit(w, templatesOf(sim.content.events), type, { actors, data });
  return { sim, w, ctx, say };
}

/** On to the first day of the season `seasons` after this one, at midnight. */
function toSeason(w: World, seasons = 1): void {
  w.tick = (Math.floor(w.tick / SEASON) + seasons) * SEASON;
  expect(clockAt(w.tick, content.calendar).day).toBe(1);
}

const sign = (w: World, f: Record<string, string | number>) =>
  addEntity(w, 'townSign', { n: 1, a: 0, b: 0, what: '', name: '', at: w.tick, ...f });

/** The stocks set a year ago, and a faction that asked it softer this year. */
function hardTown(s: ReturnType<typeof setup>): number {
  const cause = s.say('turning.point', { what: 'a test' });
  decree(contextFor(s.w, s.sim, townPathSystem), 'punishment', 'stocks', cause);
  const set = (s.w.entities['law'] ?? []).find((r) => r['law'] === 'punishment')!;
  toSeason(s.w, 5);
  sign(s.w, { kind: 'faction', what: 'punishment', name: 'The Open Green', line: cause });
  return set['line'] as number;
}

/** A feud met too: a feud turning point and five blows between two houses. */
function feudToo(w: World, a: EntityRow, b: EntityRow, line: number): void {
  sign(w, { kind: 'feud', a: a.id, b: b.id, line });
  for (let i = 0; i < 5; i += 1) sign(w, { kind: 'brawl', a: a.id, b: b.id, line });
}

describe('town paths', () => {
  it('nothing met, nothing begins', () => {
    const { w, ctx } = setup();
    toSeason(w);
    townPathSystem.run!(ctx);
    expect(lines(w, 'town.path')).toEqual([]);
  });

  it('the hard town begins citing the law and its share; a feud met too waits', () => {
    const s = setup();
    const set = hardTown(s);
    const [a, ...rest] = adults(s.w);
    const b = rest.find((q) => !householdOf(s.w, a!.id).includes(q.id))!;
    feudToo(s.w, a!, b, set);
    townPathSystem.run!(s.ctx);
    const [line, ...more] = lines(s.w, 'town.path');
    expect(more).toEqual([]);
    expect(line!.data['path']).toBe('hard');
    expect(line!.causes).toContain(set);
    expect(String(line!.data['share'])).toMatch(/^\d+ of \d+ grown-ups keep the law$/);
    expect(townPathOf(s.w, content)?.def.id).toBe('hard');
    toSeason(s.w);
    townPathSystem.run!(s.ctx);
    expect(lines(s.w, 'town.path')).toHaveLength(1);
  });

  it('a child raised in the hard town holds its belief when grown', () => {
    const s = setup();
    hardTown(s);
    const child = adults(s.w).at(-1)!;
    child['born'] = yearNow(s.w, content) - 6;
    townPathSystem.run!(s.ctx);
    const line = lines(s.w, 'town.path')[0]!.id;
    const held = memoriesOf(s.w, child.id).find((m) => m['memory'] === 'grew-hard');
    expect(held?.['line']).toBe(line);
    expect(held!['until'] as number).toBeGreaterThan(s.w.tick + 9 * 336 * TICKS_PER_DAY);
    child['born'] = yearNow(s.w, content) - 30;
    const stocks = content.laws.laws.find((l) => l.id === 'punishment')!.settings[3]!;
    expect(weigh(s.w, content, child.id, stocks).cites).toContain(line);
  });

  it('ends when the law is eased, citing its start, and never sets a law itself', () => {
    const s = setup();
    hardTown(s);
    townPathSystem.run!(s.ctx);
    const start = lines(s.w, 'town.path')[0]!.id;
    toSeason(s.w);
    townPathSystem.run!(s.ctx);
    expect(lines(s.w, 'law.set')).toHaveLength(1);
    decree(s.ctx, 'punishment', 'work', start);
    toSeason(s.w);
    townPathSystem.run!(s.ctx);
    const end = lines(s.w, 'town.pathEnded')[0]!;
    expect(end.causes).toContain(start);
    expect(String(end.data['why'])).toContain('Extra work');
    expect(townPathOf(s.w, content)).toBeUndefined();
  });

  it('the lawless town from five takings a season after a trouble asked for a law', () => {
    const s = setup();
    toSeason(s.w, 3);
    const thief = adults(s.w)[0]!;
    const asked = s.say('turning.point', { what: 'a trouble' });
    sign(s.w, { kind: 'trouble', what: 'theft:punishment:work', line: asked });
    toSeason(s.w);
    s.w.tick -= TICKS_PER_DAY;
    townPathSystem.run!(s.ctx);
    const take = { name: 'x', count: '1', food: 'bread', why: 'hungry' };
    for (let i = 0; i < 5; i += 1) s.say('defy.took', take, [thief.id]);
    s.w.tick += TICKS_PER_DAY;
    townPathSystem.run!(s.ctx);
    const line = lines(s.w, 'town.path')[0]!;
    expect(line.data['path']).toBe('lawless');
    expect(String(line.data['why'])).toMatch(/^5 things were taken/);
    expect(line.causes).toContain(asked);
    const honest = adults(s.w).find((p) => p.id !== thief.id)!;
    expect(memoriesOf(s.w, honest.id).some((m) => m['memory'] === 'lawless-town')).toBe(true);
    expect(memoriesOf(s.w, thief.id).some((m) => m['memory'] === 'lawless-town')).toBe(false);
  });

  it('the feuding town counts only blows between the two houses', () => {
    const s = setup();
    toSeason(s.w, 2);
    const [a, ...rest] = adults(s.w);
    const b = rest.find((q) => !householdOf(s.w, a!.id).includes(q.id))!;
    const out = rest.find((q) => q.id !== b.id)!;
    const cause = s.say('turning.point', { what: 'a feud' });
    sign(s.w, { kind: 'feud', a: a!.id, b: b.id, line: cause });
    for (let i = 0; i < 4; i += 1) sign(s.w, { kind: 'brawl', a: a!.id, b: b.id, line: cause });
    for (let i = 0; i < 3; i += 1) sign(s.w, { kind: 'brawl', a: a!.id, b: out.id, line: cause });
    townPathSystem.run!(s.ctx);
    expect(lines(s.w, 'town.path')).toEqual([]);
    sign(s.w, { kind: 'brawl', a: b.id, b: a!.id, line: cause });
    toSeason(s.w);
    townPathSystem.run!(s.ctx);
    const line = lines(s.w, 'town.path')[0]!;
    expect(line.data['path']).toBe('feud');
    expect(line.causes).toContain(cause);
    const feuds = memoriesOf(s.w, a!.id).filter((m) => m['memory'] === 'feud');
    expect(feuds.some((m) => m['about'] === b.id)).toBe(true);
  });

  it('the emptying town begins from its peak, counting the dead, and one newcomer does not end it', () => {
    const s = setup();
    toSeason(s.w, 2);
    const cause = s.say('turning.point', { what: 'leaving' });
    s.ctx.state['peak'] = 2 * adults(s.w).length;
    sign(s.w, { kind: 'gone', n: 1, line: cause });
    sign(s.w, { kind: 'stayed', n: 1, line: cause });
    townPathSystem.run!(s.ctx);
    expect(lines(s.w, 'town.path')).toEqual([]);
    // V-370 q2: the dead count as gone.
    sign(s.w, { kind: 'dead', n: 2, line: cause });
    townPathSystem.run!(s.ctx);
    expect(lines(s.w, 'town.path')[0]!.data['path']).toBe('emptying');
    Object.assign(s.ctx.state, { stayedAll: 1, goneAll: 3 });
    s.ctx.state['low'] = adults(s.w).length - 1;
    toSeason(s.w);
    townPathSystem.run!(s.ctx);
    expect(lines(s.w, 'town.pathEnded')).toEqual([]);
  });
});
