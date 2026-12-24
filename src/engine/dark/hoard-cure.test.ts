// 6E Slice 2 (V-256): the miser's hoard is robbed in a lean season by a hungry grown-up who heard
// the tale of it, and a miser dead on a full hoard is found on a full chest; the quack sells a sick
// neighbour a cure for food, takes the credit when it passes, is shown up when a real healer gave a
// draught, and is unmasked and charged for the moot when the sick one dies of it.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  addMemory,
  allLines,
  createSim,
  createWorld,
  darkSystem,
  step,
  submitCommand,
  type EntityRow,
} from '../index.ts';
import { kinOf, moveItem } from '../entity/index.ts';
import { itemsOf, layItem, loadOf } from '../goods/index.ts';
import { contextFor } from '../sim/system.ts';
import { pathDay } from './climb.ts';
import { cures, watchCure } from './cure.ts';
import { endPath } from './end.ts';
import { hoardOf } from './hoard.ts';

type World = ReturnType<typeof createWorld>;
type Ctx = ReturnType<typeof contextFor>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const living = (w: World) => (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
const path = (w: World, p: EntityRow) => w.entities['path']?.find((r) => r['person'] === p.id);
const food = Object.keys(content.life.eat).find(
  (k) => (content.life.eat[k] ?? 0) > 0 && !content.life.lastResort.includes(k),
)!;

/** anvil with no traits or memories, the Punishment law at `law` when given. */
function valley(law?: string) {
  const sim = createSim(content);
  const w = createWorld(sim, 'anvil');
  if (law) {
    submitCommand(w, {
      tick: w.tick + 1,
      kind: 'setLaw',
      data: { law: 'punishment', setting: law },
    });
    step(w, sim, 2);
  }
  w.entities['trait'] = [];
  w.entities['memory'] = [];
  const ctx = contextFor(w, sim, darkSystem);
  return { w, ctx };
}

/** `p` walks `id` at `stage`, opened on a line of its own. */
function walk(ctx: Ctx, p: EntityRow, id: string, stage: number) {
  const line = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
  addEntity(ctx.world, 'path', {
    ...{ person: p.id, path: id, stage, since: ctx.world.tick, line, opened: line, how: 'bar' },
    ...{ fed: ctx.world.tick, feedLine: line, known: 0, seen: 0, rich: 0, ended: 0, end: '' },
    about: 0,
  });
}

/** `count` food laid at `p`'s feet, theirs in `state`. */
function stash(w: World, p: EntityRow, count: number, state: string): EntityRow {
  const at = { x: p['x'] as number, y: p['y'] as number, z: p['z'] as number };
  const id = layItem(w, { kind: food, count, ...at, made: 0 }, { owner: p.id, state });
  const item = itemsOf(w).find((i) => i.id === id)!;
  moveItem(item, { holder: p.id });
  return item;
}

/** A lean season: every store stack of food gone. */
function lean(w: World) {
  w.entities['item'] = itemsOf(w).filter((i) => !(content.life.eat[i['kind'] as string] ?? 0));
}

describe('the miser', () => {
  it('is robbed in a lean season by a hungry grown-up who heard of the hoard', () => {
    const { w, ctx } = valley();
    const [a, b] = living(w) as [EntityRow, EntityRow];
    lean(w);
    walk(ctx, a, 'miser', 1);
    stash(w, a, 6, 'hoard');
    const sign = ctx.emit('calendar.day', { data: { day: 2, month: 'x' } });
    const story = addEntity(w, 'story', {
      ...{ tale: 'miser-seen', event: sign, words: '{}', about: a.id, told: 0 },
    });
    addEntity(w, 'tale', {
      person: b.id,
      story,
      level: 1,
      teller: 0,
      line: sign,
      heard: 0,
      day: 0,
    });
    // Heard of it, but not hungry: nothing.
    pathDay(ctx);
    expect(lines(w, 'dark.robbed')).toEqual([]);
    const hunger = ctx.emit('calendar.day', { data: { day: 3, month: 'x' } });
    addMemory(ctx, b.id, content.defy.starving.memory, hunger);
    pathDay(ctx);
    const [robbed] = lines(w, 'dark.robbed');
    expect(robbed?.actors).toEqual([b.id, a.id]);
    expect(robbed?.causes).toEqual(expect.arrayContaining([sign, hunger]));
    expect(String(robbed?.data['what'])).toMatch(/^6 /);
    expect(hoardOf(ctx, a.id)).toEqual([]);
    expect(itemsOf(w).filter((i) => i['owner'] === b.id && i['state'] === 'hid')).toHaveLength(1);
    const grudge = (w.entities['memory'] ?? []).find(
      (m) => m['person'] === a.id && m['memory'] === content.callings.dark.robbedBy,
    );
    expect(grudge?.['about']).toBe(b.id);
    expect(path(w, a)?.['end']).toBe('robbed');
  });

  it('never carries the hoard as a load, and it is theirs again or found when the path ends', () => {
    const { w, ctx } = valley();
    const [a, b] = living(w) as [EntityRow, EntityRow];
    walk(ctx, a, 'miser', 1);
    walk(ctx, b, 'miser', 1);
    const kept = stash(w, a, 3, 'hoard');
    const left = stash(w, b, 3, 'hoard');
    expect(loadOf(w, a.id)).toBeUndefined();
    // a stops putting by: a stash of their own; b dies with too little for a chest: found.
    endPath(ctx, path(w, a)!, 'dry', 0, 'x');
    b['status'] = 'dead';
    pathDay(ctx);
    expect(kept['state']).toBe('hid');
    expect(path(w, b)?.['end']).toBe('died');
    expect([left['state'], left['owner']]).toEqual(['', 0]);
  });

  it('is found dead on a full chest', () => {
    const { w, ctx } = valley();
    const [a] = living(w) as [EntityRow];
    walk(ctx, a, 'miser', 1);
    stash(w, a, content.callings.dark.rich.count, 'hoard');
    a['status'] = 'dead';
    pathDay(ctx);
    expect(path(w, a)?.['end']).toBe('chest');
    expect(lines(w, 'dark.ended')).toHaveLength(1);
  });
});

/** The quack `a`, a sick grown-up `b` not their kin with food of their own, and `c` besides. */
function quackValley(law?: string) {
  const { w, ctx } = valley(law);
  const [a, ...rest] = living(w) as EntityRow[];
  const others = rest.filter((x) => !kinOf(w, a!, x.id));
  const [b, c] = others as [EntityRow, EntityRow];
  walk(ctx, a!, 'quack', 0);
  const own = stash(w, b, 5, 'hid');
  const shows = ctx.emit('calendar.day', { data: { day: 4, month: 'x' } });
  addEntity(w, 'ill', {
    ...{ person: b.id, ill: content.health.ills[0]!.id, state: 'sick', caught: 0, shows: 0 },
    ...{ ends: 0, crisis: 0, grave: 0, how: '', water: 0, from: 0, cause: 0, line: shows },
    ...{ turned: 0, healer: 0, draught: 0, cut: 0, herbless: 0, sent: 0, kept: 0 },
  });
  cures(ctx);
  return { w, ctx, a: a!, b, c, own, shows };
}

const feed = (ctx: Ctx, id: number) =>
  watchCure(
    ctx,
    allLines(ctx.world).find((e) => e.id === id)!,
  );

describe('the quack', () => {
  it('sells a sick neighbour a cure for their food, and takes the credit when it passes', () => {
    const { w, ctx, a, b, own, shows } = quackValley();
    const [cure] = lines(w, 'dark.cure');
    expect(cure?.actors).toEqual([a.id, b.id]);
    expect(cure?.causes).toContain(shows);
    expect(own['count']).toBe(5 - 2);
    expect(itemsOf(w).find((i) => i['owner'] === a.id && i['state'] === 'hid')?.['count']).toBe(2);
    cures(ctx);
    expect(lines(w, 'dark.cure')).toHaveLength(1);
    const passed = ctx.emit('health.passed', {
      ...{ causes: [shows], actors: [b.id] },
      data: { name: 'b', Ill: 'It', ill: 'it', mark: '' },
    });
    feed(ctx, passed);
    const [credit] = lines(w, 'dark.credit');
    expect(credit?.causes).toEqual(expect.arrayContaining([passed, cure!.id]));
  });

  it('takes a fee only in food, and never from someone a healer already tends', () => {
    const { w, ctx } = valley();
    const [a, ...rest] = living(w) as EntityRow[];
    const [b] = rest.filter((x) => !kinOf(w, a!, x.id)) as [EntityRow];
    walk(ctx, a!, 'quack', 0);
    w.entities['item'] = [];
    const at = { x: b['x'] as number, y: b['y'] as number, z: b['z'] as number };
    const tool = content.items.find((d) => !(content.life.eat[d.id] ?? 0))!.id;
    layItem(w, { kind: tool, count: 1, ...at, made: 0 }, { owner: b.id, state: 'hid' });
    moveItem(itemsOf(w)[0]!, { holder: b.id });
    const shows = ctx.emit('calendar.day', { data: { day: 4, month: 'x' } });
    const bout = { person: b.id, ill: content.health.ills[0]!.id, state: 'sick', line: shows };
    addEntity(w, 'ill', { ...bout, draught: 0 });
    cures(ctx);
    expect(lines(w, 'dark.cure')).toEqual([]);
    stash(w, b, 4, 'hid');
    w.entities['ill']![0]!['draught'] = 1;
    cures(ctx);
    expect(lines(w, 'dark.cure')).toEqual([]);
  });

  it('is shown up when a real healer gave a draught before it passed', () => {
    const { w, ctx, a, b, c, shows } = quackValley();
    const draught = ctx.emit('health.draught', {
      ...{ causes: [shows], actors: [c.id, b.id] },
      data: { healer: 'c', name: 'b', ill: 'it', left: 3 },
    });
    feed(ctx, draught);
    const passed = ctx.emit('health.passed', {
      ...{ causes: [shows], actors: [b.id] },
      data: { name: 'b', Ill: 'It', ill: 'it', mark: '' },
    });
    feed(ctx, passed);
    expect(lines(w, 'dark.credit')).toEqual([]);
    const shown = (w.entities['memory'] ?? []).find(
      (m) => m['person'] === a.id && m['memory'] === content.callings.dark.cure.shownUp,
    );
    expect(shown?.['about']).toBe(c.id);
  });

  it('is unmasked and charged for the moot when the sick one dies of it', () => {
    const { w, ctx, a, b, shows } = quackValley('fine');
    const died = ctx.emit('health.died', {
      ...{ causes: [shows], actors: [b.id] },
      data: { name: 'b', where: 'at home', cause: 'It took them.' },
    });
    b['status'] = 'dead';
    feed(ctx, died);
    expect(path(w, a)?.['end']).toBe('unmasked');
    const crime = (w.entities['crime'] ?? []).find((r) => r['person'] === a.id);
    expect(crime?.['act']).toBe('cheated');
    expect(crime?.['count']).toBe(2);
  });
});
