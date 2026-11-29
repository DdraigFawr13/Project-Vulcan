// 6E Slice 1 (V-250 to V-253): a dark path opens on its history, climbs only when fed and after
// its days, with lines that say why; luck never opens a path whose history is missing; the valley
// learns a secret only from a sign seen and told; going without, the drunkard dries out for good;
// no child is ever on a path.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  addMemory,
  allLines,
  createSim,
  createWorld,
  darkSystem,
  grown,
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
} from '../index.ts';
import { tablesProblem } from '../entity/index.ts';
import { contextFor } from '../sim/system.ts';
import { pathDay } from './climb.ts';
import { openDay } from './open.ts';
import { knowing, watchLines } from './watch.ts';

type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const living = (w: World) => (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
const path = (w: World, p: EntityRow) => w.entities['path']?.find((r) => r['person'] === p.id);

/** anvil's band with no traits and no memories, the dark system's context, and a tavern pouring
 * ale when `tavern`. */
function valley(c: EngineContent = content, tavern = true) {
  const sim = createSim(c);
  const w = createWorld(sim, 'anvil');
  w.entities['trait'] = [];
  w.entities['memory'] = [];
  const ctx = contextFor(w, sim, darkSystem);
  if (tavern) {
    addEntity(w, 'tavern', { house: 0, name: 'The Bell', line: 0, keeper: 0, kept: 0, noGrain: 0 });
    addEntity(w, 'keg', { piece: 0, drink: 'ale', cups: 20, ready: 0, line: 0 });
  }
  const [a, b, c2] = living(w) as [EntityRow, EntityRow, EntityRow];
  return { sim, w, ctx, a, b, c: c2 };
}
const days = (w: World, n: number) => (w.tick += n * TICKS_PER_DAY);

describe('dark paths', () => {
  it('opens a drunkard on a death in the family and a tavern, and climbs only when fed', () => {
    const { sim, w, ctx, a } = valley();
    openDay(ctx);
    expect(lines(w, 'dark.opened')).toEqual([]);
    const died = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    addMemory(ctx, a.id, 'lost-spouse', died, living(w)[1]!.id);
    openDay(ctx);
    const [opened] = lines(w, 'dark.opened');
    expect(opened?.actors).toEqual([a.id]);
    expect(opened?.causes).toContain(died);
    expect(String(opened?.data['why'])).toMatch(/since .* died and with ale at The Bell/);
    expect(opened?.data['secret']).toMatch(/Secret/);
    // Fourteen days on with no cup since the stage began: no next stage.
    days(w, 14);
    pathDay(ctx);
    expect(lines(w, 'dark.stage')).toEqual([]);
    // A cup tonight feeds it: the next stage, naming the feed and the days.
    const cup = ctx.emit('calendar.day', { data: { day: 2, month: 'x' } });
    addMemory(ctx, a.id, 'drank-ale', cup);
    days(w, 1);
    pathDay(ctx);
    const [stage] = lines(w, 'dark.stage');
    expect(stage?.data['words']).toBe('drinking every evening');
    expect(stage?.data['days']).toBe(15);
    expect(stage?.causes).toContain(cup);
    expect(path(w, a)?.['stage']).toBe(1);
    expect(tablesProblem(w, sim.tables)).toBeUndefined();
  });

  it('steps a drunkard back when the cups stop, and one who dries out never starts again', () => {
    const { w, ctx, a } = valley();
    const died = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    addMemory(ctx, a.id, 'lost-spouse', died, living(w)[1]!.id);
    openDay(ctx);
    days(w, content.callings.dark.starve);
    pathDay(ctx);
    const [ended] = lines(w, 'dark.ended');
    expect(ended?.data['end']).toMatch(/dried out/);
    expect(ended?.data['why']).toBe(
      `has not touched a cup in ${content.callings.dark.starve} days`,
    );
    expect(path(w, a)?.['end']).toBe('dry');
    openDay(ctx);
    expect(lines(w, 'dark.opened')).toHaveLength(1);
  });

  it('never opens on luck when the history is missing, and may when only a trait is', () => {
    const c = {
      ...content,
      callings: { ...content.callings, dark: { ...content.callings.dark, luck: 100 } },
    };
    const { w, ctx, a, b } = valley(c, false);
    addEntity(w, 'trait', { person: a.id, trait: 'greedy' });
    for (let i = 0; i < 5; i += 1) openDay(ctx);
    expect(lines(w, 'dark.opened')).toEqual([]);
    // b took from the store once and nobody saw: the history is there, the greed is not.
    ctx.state[`unseen#${b.id}`] = 1;
    openDay(ctx);
    const [opened] = lines(w, 'dark.opened');
    expect(opened?.actors).toEqual([b.id]);
    expect(path(w, b)?.['how']).toBe('luck');
  });

  it('keeps a path secret until a third of the grown-ups believe a tale of its sign', () => {
    const { w, ctx, a } = valley();
    const died = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    addMemory(ctx, a.id, 'lost-spouse', died, living(w)[1]!.id);
    openDay(ctx);
    knowing(ctx);
    expect(lines(w, 'dark.known')).toEqual([]);
    const sign = ctx.emit('dark.sign', {
      causes: [path(w, a)!['line'] as number],
      actors: [a.id],
      data: { name: 'x', names: 'y', path: 'drunkard', seen: 'drinking' },
    });
    const story = addEntity(w, 'story', {
      tale: 'drunkard-seen',
      event: sign,
      words: '',
      about: a.id,
      told: 0,
    });
    const others = living(w).filter((q) => q.id !== a.id && grown(w, content, q));
    const need = Math.ceil((others.length * content.callings.dark.known) / 100);
    const hold = (q: EntityRow) =>
      addEntity(w, 'tale', {
        person: q.id,
        story,
        level: content.callings.dark.believe,
        teller: 0,
        line: sign,
        heard: 0,
        day: 0,
      });
    others.slice(0, need - 1).forEach(hold);
    knowing(ctx);
    expect(lines(w, 'dark.known')).toEqual([]);
    hold(others[need - 1]!);
    knowing(ctx);
    const [known] = lines(w, 'dark.known');
    expect(known?.causes).toContain(sign);
    expect(known?.data['n']).toBe(need);
  });

  it('ends a light-fingered path when a take is caught and sentenced', () => {
    const { w, ctx, b } = valley(content, false);
    addEntity(w, 'trait', { person: b.id, trait: 'greedy' });
    ctx.state[`unseen#${b.id}`] = 1;
    openDay(ctx);
    expect(path(w, b)?.['path']).toBe('light-fingered');
    const took = ctx.emit('defy.took', {
      ...{ actors: [b.id] },
      data: { name: 'b', count: 1, food: 'bread', why: 'x' },
    });
    const caught = ctx.emit('defy.caught', {
      ...{ causes: [took], actors: [b.id] },
      data: { names: 'a', name: 'b', did: 'x', act: 'took', heard: '' },
    });
    const sentence = ctx.emit('defy.punished', {
      ...{ causes: [caught], actors: [b.id] },
      data: { name: 'b', sentence: 'was put in the stocks', days: 'x', heard: '', by: '' },
    });
    watchLines(
      ctx,
      allLines(w).filter((e) => [took, caught, sentence].includes(e.id)),
    );
    const [ended] = lines(w, 'dark.ended');
    expect(ended?.causes).toContain(sentence);
    expect(path(w, b)?.['end']).toBe('caught');
  });

  it('waits for the moot when a caught take is to be heard there (6E Slice 2)', () => {
    const { w, ctx, b } = valley(content, false);
    addEntity(w, 'trait', { person: b.id, trait: 'greedy' });
    ctx.state[`unseen#${b.id}`] = 1;
    openDay(ctx);
    const took = ctx.emit('defy.took', {
      ...{ actors: [b.id] },
      data: { name: 'b', count: 1, food: 'bread', why: 'x' },
    });
    const caught = ctx.emit('defy.caught', {
      ...{ causes: [took], actors: [b.id] },
      data: { names: 'a', name: 'b', did: 'x', act: 'took', heard: ', to be heard' },
    });
    watchLines(
      ctx,
      allLines(w).filter((e) => [took, caught].includes(e.id)),
    );
    expect(lines(w, 'dark.ended')).toEqual([]);
    expect(lines(w, 'dark.eased')).toEqual([]);
    const sentence = ctx.emit('defy.punished', {
      ...{ causes: [caught], actors: [b.id] },
      data: { name: 'b', sentence: 'pays 2 bread', days: 'x', heard: 'Heard, ', by: '', took: 1 },
    });
    watchLines(
      ctx,
      allLines(w).filter((e) => e.id === sentence),
    );
    expect(lines(w, 'dark.ended')[0]?.causes).toContain(sentence);
    expect(path(w, b)?.['end']).toBe('caught');
  });

  it('never puts a child on a path', () => {
    const { w, ctx, a } = valley();
    a['born'] = w.tick; // a newborn
    const died = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
    addMemory(ctx, a.id, 'lost-parent', died, living(w)[1]!.id);
    expect(grown(w, content, a)).toBe(false);
    openDay(ctx);
    expect(path(w, a)).toBeUndefined();
  });
});
