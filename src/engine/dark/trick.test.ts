// P7 Slice 4 part 3 (V-334 q4): the false Gifted shows a trick to a grown-up not their kin, paid in
// food: a claimed gift to one whose people think magic no harm, a charm against witches to one
// who fears it; the tale of it is magic seen of them, so the wary come to fear them; a trick that
// fails exposes them and charges them as a cheat; enough tricks on the last stage make them the
// valley's wise one; and the path ends three ways and more in content.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { addEntity, allLines, createSim, createWorld, darkSystem, step } from '../index.ts';
import { submitCommand, type EntityRow } from '../index.ts';
import { byTrust, measure, tally } from '../calling/index.ts';
import type { CallingTest } from '../core/index.ts';
import { kinOf, moveItem } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { fearsOf } from '../gift/index.ts';
import { itemsOf, layItem } from '../goods/index.ts';
import { contextFor } from '../sim/system.ts';
import { pathDay } from './climb.ts';
import { tricks } from './trick.ts';

type World = ReturnType<typeof createWorld>;
const DAY = 1440;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const food = Object.keys(content.life.eat).find(
  (k) => (content.life.eat[k] ?? 0) > 0 && !content.life.lastResort.includes(k),
)!;

/** Anvil with no food in store: `a` walks the false Gifted at `stage`; `b`, grown and not kin, has
 * `count` food of their own and is of `culture`; `c` a grown Skarn besides. */
function valley(stage: number, culture: string, fail: number, count = 5) {
  const dark = { ...content.callings.dark, trick: { ...content.callings.dark.trick, fail } };
  const sim = createSim({ ...content, callings: { ...content.callings, dark } });
  const w = createWorld(sim, 'anvil');
  submitCommand(w, {
    tick: w.tick + 1,
    kind: 'setLaw',
    data: { law: 'punishment', setting: 'fine' },
  });
  step(w, sim, 2);
  w.entities['item'] = itemsOf(w).filter((i) => !(content.life.eat[i['kind'] as string] ?? 0));
  const ctx = contextFor(w, sim, darkSystem);
  const living = (w.entities['person'] ?? []).filter(
    (p) => p['status'] === 'alive' && grown(w, content, p),
  );
  const a = living[0]!;
  const [b, c] = living.filter((x) => x !== a && !kinOf(w, a, x.id)) as [EntityRow, EntityRow];
  Object.assign(b, { culture });
  c['culture'] = 'skarn';
  const at = { x: b['x'] as number, y: b['y'] as number, z: b['z'] as number };
  const id = layItem(w, { kind: food, count, ...at, made: 0 }, { owner: b.id, state: 'hid' });
  moveItem(
    itemsOf(w).find((i) => i.id === id)!,
    { holder: b.id },
  );
  const line = ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
  const row = addEntity(w, 'path', {
    ...{ person: a.id, path: 'false-gifted', stage, since: w.tick, line, opened: line },
    ...{ how: 'bar', fed: w.tick, feedLine: line, known: 0, seen: 0, rich: 0, ended: 0 },
    ...{ end: '', about: 0 },
  });
  return { w, ctx, a, b, c, row: w.entities['path']!.find((r) => r.id === row)! };
}

describe('the false Gifted', () => {
  it('sells a wary neighbour a charm and a believer a claimed gift, paid in food', () => {
    const { w, ctx, a, b } = valley(0, 'skarn', 0);
    tricks(ctx);
    const [first] = lines(w, 'dark.trick');
    expect(first?.actors).toEqual([a.id, b.id]);
    expect(content.callings.dark.trick.charms).toContain(first!.data['what']);
    expect(itemsOf(w).find((i) => i['owner'] === a.id && i['state'] === 'hid')?.['count']).toBe(1);
    tricks(ctx);
    expect(lines(w, 'dark.trick')).toHaveLength(1);
    b['culture'] = 'tylwyth';
    w.tick += 14 * DAY;
    tricks(ctx);
    expect(content.callings.dark.trick.claims).toContain(lines(w, 'dark.trick')[1]!.data['what']);
  });

  it('is feared by the wary who hold the tale, so the hunt may fall on them', () => {
    const { w, ctx, a, c } = valley(0, 'skarn', 0);
    tricks(ctx);
    const event = lines(w, 'dark.trick')[0]!.id;
    const story = addEntity(w, 'story', { tale: 'false-gift', event, words: '', about: a.id });
    addEntity(w, 'tale', { person: c.id, story, level: 1, teller: 0, line: event, heard: 0 });
    expect(fearsOf(w, content, a.id)).toContain(c.id);
  });

  it('is exposed and charged as a cheat when a trick fails in front of the one who paid', () => {
    const { w, ctx, a, b, row } = valley(0, 'skarn', 100);
    tricks(ctx);
    expect(row['end']).toBe('exposed');
    const crime = (w.entities['crime'] ?? []).find((r) => r['person'] === a.id);
    expect(crime?.['act']).toBe('cheated');
    expect(crime?.['saw']).toEqual([b.id]);
  });

  it('is taken for a wise one for life after enough tricks on the last stage', () => {
    const { w, ctx, row } = valley(2, 'tylwyth', 0, 60);
    const wise = content.callings.dark.trick.wise;
    for (let k = 0; k <= wise && !row['end']; k++) {
      const before = lines(w, 'dark.trick').length;
      tricks(ctx);
      tally(content, ctx.state, lines(w, 'dark.trick').slice(before));
      w.tick += 10 * DAY;
    }
    expect(lines(w, 'dark.trick')).toHaveLength(wise);
    expect(row['end']).toBe('wise');
  });

  it('opens only on one with no gift, in a valley where nobody casts', () => {
    const { w, ctx, a, b } = valley(0, 'skarn', 0);
    const seen = { world: w, content, state: ctx.state, trust: byTrust(w, content) };
    w.entities['gift'] = [];
    const id = addEntity(w, 'gift', { person: b.id, tier: 'none', castLine: 0 });
    const gift = w.entities['gift']!.find((g) => g.id === id)!;
    const test = (t: string) => measure(seen, a, { test: t, word: '{n}' } as CallingTest).pass;
    gift['tier'] = 'none';
    expect([test('gifted'), test('casters')]).toEqual([false, false]);
    Object.assign(gift, { tier: 'gifted', castLine: 9 });
    expect(test('casters')).toBe(true);
    expect(measure(seen, b, { test: 'gifted', word: '' } as CallingTest).pass).toBe(true);
  });

  it('is shown up when word of a real Gifted at work comes after the path began', () => {
    const { w, ctx, a, c, row } = valley(0, 'skarn', 0);
    const event = ctx.emit('calendar.day', { data: { day: 2, month: 'x' } });
    const story = addEntity(w, 'story', { tale: 'gift-seen', event, words: '', about: c.id });
    const heard = Math.floor(w.tick / DAY);
    addEntity(w, 'tale', { person: a.id, story, level: 1, teller: 0, line: event, heard });
    w.tick += DAY;
    pathDay(ctx);
    expect(row['end']).toBe('shown');
  });

  it('ends three ways and more in content, one a byname', () => {
    const def = content.callings.callings.find((c) => c.id === 'false-gifted')!;
    expect(Object.keys(def.ends ?? {}).length).toBeGreaterThanOrEqual(3);
    expect(def.ends?.['wise']?.byname).toBe('the Wise');
  });
});
