// P7 Slice 4 done-whens (PHASE_7.md, V-334): a Skarn-born colonist's belief about a caster moves
// after seeing a spell; the Strange ways law hears a Gifted seen casting (Watch: a warning, then
// cast out; Drive out: once half fear them), never a child; at the moot those who fear the named
// one agree (dark shadow.test.ts).
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  createSim,
  createWorld,
  step,
  withoutAccidents,
  type EntityRow,
} from '../index.ts';
import { yearNow } from '../core/index.ts';
import { giftedMoot } from '../dark/gifted.ts';
import { darkSystem } from '../dark/index.ts';
import { contextFor } from '../sim/system.ts';
import { learn } from '../tales/learn.ts';
import { talesSystem } from '../tales/index.ts';
import { castHour } from './cast.ts';
import { overcast } from './overcast.ts';
import { fearsOf, viewsOf } from './seen.ts';
import { giftSystem } from './system.ts';
import { giftOf } from './tables.ts';

const content = withoutAccidents(game);
const sim = createSim(content);
const DAY = 1440;
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);

/** Anvil an hour in: the first founder a taught earth Gifted mending at the wall, the others
 * standing beside them, awake. */
function valley() {
  const w = createWorld(sim, 'anvil');
  step(w, sim, 61);
  const ctx = contextFor(w, sim, giftSystem);
  giftSystem.run!(ctx);
  const people = (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
  const [p, ...rest] = people as [EntityRow, ...EntityRow[]];
  const g = giftOf(w, p.id)!;
  Object.assign(g, { tier: 'gifted', school: 'earth', power: 4, taught: w.begunEvent });
  Object.assign(g, { spells: 'mend' });
  Object.assign(p, { doing: 'work', job: 'build', path: [], z: 0 });
  for (const q of rest) Object.assign(q, { x: p['x'], y: p['y'], z: 0, doing: 'idle' });
  const tales = contextFor(w, sim, talesSystem);
  const law = (setting: string) =>
    addEntity(w, 'law', { law: 'strange-ways', setting, line: w.begunEvent, changed: w.tick });
  const moot = () => {
    const line = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    return { id: 0, at: w.tick, line, there: rest.map((q) => q.id), outside: [] } as EntityRow;
  };
  return { w, ctx, p, g, rest, tales, law, moot, dark: contextFor(w, sim, darkSystem) };
}

describe('magic seen', () => {
  it("moves a Skarn-born colonist's belief about the caster, and a sacred people's the other way", () => {
    const { w, ctx, p, g, rest, tales } = valley();
    const [skarn, fey, devout] = rest as [EntityRow, EntityRow, EntityRow];
    Object.assign(skarn, { culture: 'skarn' });
    Object.assign(fey, { culture: 'tylwyth' });
    Object.assign(devout, { culture: 'skarn' });
    addEntity(w, 'trait', { person: devout.id, trait: 'devout' });
    expect(viewsOf(w, content, p.id).size).toBe(0);
    castHour(ctx, overcast);
    const [seen] = lines(w, 'gift.seen');
    expect(seen!.actors).toContain(skarn.id);
    learn(tales);
    const views = viewsOf(w, content, p.id);
    expect(views.get(skarn.id)).toEqual({ view: 'fear', strength: 2 });
    expect(views.get(fey.id)).toEqual({ view: 'revere', strength: 2 });
    expect(views.get(devout.id)).toEqual({ view: 'fear', strength: 4 });
    expect(fearsOf(w, content, p.id)).toEqual(expect.arrayContaining([skarn.id, devout.id]));
    const mem = (id: number) =>
      (w.entities['memory'] ?? []).find((m) => m['person'] === id)?.['memory'];
    expect([mem(skarn.id), mem(fey.id)]).toEqual(['saw-witchcraft', 'saw-gift-good']);
    // One tale a season of this Gifted's magic for each who saw it.
    Object.assign(g, { castDay: -1, hand: 0 });
    w.tick += 60;
    castHour(ctx, overcast);
    expect(g['casts']).toBe(2);
    expect(lines(w, 'gift.seen')).toHaveLength(1);
  });

  it('under Watch casts nothing at work outside the home; a spell seen outside is warned, then cast out', () => {
    const { w, ctx, p, g, law, moot, dark } = valley();
    law('watch');
    castHour(ctx, overcast);
    expect(g['casts']).toBe(0);
    // Seen outside the household before the law tightened: heard at the next moot.
    g['outsideLine'] = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    giftedMoot(dark, moot());
    expect(lines(w, 'dark.gifted').at(-1)!.data['kind']).toBe('warn');
    giftedMoot(dark, moot());
    expect(lines(w, 'dark.gifted')).toHaveLength(1); // heard once for one spell
    w.tick += 100 * DAY;
    g['outsideLine'] = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    giftedMoot(dark, moot());
    expect(lines(w, 'dark.gifted').at(-1)!.data['kind']).toBe('again');
    expect(lines(w, 'defy.left').at(-1)!.actors[0]).toBe(p.id);
  });

  it('under Drive out casts out a Gifted half the valley fears, never a child or one in grace', () => {
    const { w, ctx, p, g, rest, tales, law, moot, dark } = valley();
    for (const q of rest) q['culture'] = 'skarn';
    castHour(ctx, overcast);
    learn(tales);
    law('drive');
    const born = p['born'] as number;
    const race = content.races.find((r) => r.id === p['race'])!;
    // Grown this year (`born` is a year): still in the year's grace.
    p['born'] = yearNow(w, content) - race.maturityYears;
    giftedMoot(dark, moot());
    expect(lines(w, 'dark.gifted')).toHaveLength(0);
    p['born'] = born;
    giftedMoot(dark, moot());
    const [heard] = lines(w, 'dark.gifted');
    expect(heard!.data['kind']).toBe('drive');
    expect(heard!.causes).toContain(g['castLine']);
    expect(lines(w, 'defy.left').at(-1)!.actors[0]).toBe(p.id);
    // Still walking off at the next moot: not heard again.
    giftedMoot(dark, moot());
    expect(lines(w, 'dark.gifted')).toHaveLength(1);
  });
});
