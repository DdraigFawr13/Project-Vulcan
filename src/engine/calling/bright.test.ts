// 6U Slice 5 (V-282 q6, q7): the new callings come at their bars and no sooner: the hunter at 30
// head of game (15 in a valley known for game), the healer at herb-lore 6 and 5 tendings, the
// wanderer at twice the next walker's hours, the troublemaker at two brawls inside a year, given
// up once a dark path opens; a troublemaker's friend's grievance cools in 10 days.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  callingOf,
  callingSystem,
  coolOf,
  createSim,
  createWorld,
  TICKS_PER_DAY,
  type EntityRow,
} from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { tallyWalks } from './bright.ts';
import { callingDay } from './take.ts';

const sim = createSim(content);
type World = ReturnType<typeof createWorld>;
const living = (w: World) => (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
const taken = (w: World) => allLines(w).filter((e) => e.type === 'calling.taken');

/** anvil's band a while on, with no traits and nobody near any bar, and the callings' context. */
function valley() {
  const w = createWorld(sim, 'anvil');
  w.tick = 500 * TICKS_PER_DAY;
  w.entities['trait'] = [];
  for (const s of w.entities['skill']!) s['level'] = Math.min(s['level'] as number, 4);
  for (const p of living(w)) p['intellect'] = 8;
  const [a, b] = living(w) as [EntityRow, EntityRow];
  return { w, a, b, ctx: contextFor(w, sim, callingSystem) };
}

describe('the 6U callings', () => {
  it('makes a hunter at 30 head of game, or 15 in a valley known for game', () => {
    const { w, a, ctx } = valley();
    ctx.state[`wild.killed@0#${a.id}`] = 20;
    callingDay(ctx);
    expect(taken(w)).toEqual([]);
    addEntity(w, 'lean', { kind: 'game', state: 'held', known: w.begunEvent });
    callingDay(ctx);
    expect(callingOf(w, a.id)?.['calling']).toBe('hunter');
    expect(taken(w)[0]!.data['why']).toBe('killed 20 head of game');
  });

  it('makes a healer of one with herb-lore 6 who has tended the hurt 5 times', () => {
    const { w, a, ctx } = valley();
    const herbs = w.entities['skill']!.find(
      (s) => s['person'] === a.id && s['skill'] === 'herbalism',
    )!;
    herbs['level'] = 6;
    ctx.state[`health.bound@0#${a.id}`] = 3;
    callingDay(ctx);
    expect(taken(w)).toEqual([]);
    ctx.state[`health.herbed@0#${a.id}`] = 2;
    callingDay(ctx);
    expect(callingOf(w, a.id)?.['calling']).toBe('healer');
  });

  it('makes a wanderer of one who walked twice the next walker', () => {
    const { w, a, b, ctx } = valley();
    const season = Math.floor(w.tick / (TICKS_PER_DAY * content.calendar.daysPerMonth * 3));
    ctx.state[`walk#${a.id}@${season}`] = 120;
    ctx.state[`walk#${b.id}@${season - 1}`] = 70;
    callingDay(ctx);
    expect(taken(w)).toEqual([]);
    ctx.state[`walk#${b.id}@${season - 1}`] = 60;
    callingDay(ctx);
    expect(callingOf(w, a.id)?.['calling']).toBe('wanderer');
  });

  it("counts a walk's hours only up in the hills, 30 m or more above the green", () => {
    const { w, a, b, ctx } = valley();
    const m = w.map;
    const green = m.elevation![m.startY * m.width + m.startX]!;
    const tile = (high: boolean) => {
      for (let i = 0; i < m.width * m.height; i += 1)
        if (m.elevation![i]! >= green + 30 === high)
          return { x: i % m.width, y: Math.floor(i / m.width) };
      throw new Error('no such tile');
    };
    Object.assign(a, { doing: 'pastime', pastime: 'walk', ...tile(true) });
    Object.assign(b, { doing: 'pastime', pastime: 'walk', ...tile(false) });
    tallyWalks(w, content, ctx.state);
    const hours = (p: EntityRow) =>
      Object.entries(ctx.state)
        .filter(([k]) => k.startsWith(`walk#${p.id}@`))
        .map(([, n]) => n);
    expect([hours(a), hours(b)]).toEqual([[1], []]);
  });

  it('makes a troublemaker at two brawls in a year, stirs a friend, and gives it up on a dark path', () => {
    const { w, a, b, ctx } = valley();
    const brawl = (i: number, daysAgo: number) =>
      (ctx.state[`defy.brawled@0#${a.id}~${i}`] = w.tick - daysAgo * TICKS_PER_DAY);
    brawl(0, 10);
    brawl(1, 400);
    callingDay(ctx);
    expect(taken(w)).toEqual([]);
    brawl(1, 300);
    callingDay(ctx);
    expect(callingOf(w, a.id)?.['calling']).toBe('troublemaker');
    // b heard a tale from them today: a friend, whose grievance cools in 10 days, not 7.
    const day = Math.floor(w.tick / TICKS_PER_DAY);
    addEntity(w, 'tale', {
      ...{ person: b.id, story: 0, level: 1, teller: a.id, line: w.begunEvent },
      ...{ heard: day, day },
    });
    expect([coolOf(w, content, b.id), content.defy.cool]).toEqual([10, 7]);
    addEntity(w, 'path', { person: a.id, path: 'bully', stage: 0, ended: 0 });
    callingDay(ctx);
    expect(callingOf(w, a.id)).toBeUndefined();
  });
});
