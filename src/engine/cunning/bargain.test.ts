// P7 Slice 6 part 4 (V-343 q4, q5 and defaults): the bargain-witch's curses. A greedy buyer with
// bad blood pays goods from the store into her stash and the one they hate falls to a wasting
// fever that never turns grave; never a child; a ward against witchcraft over the door turns it
// aside and traces it (the buyer and the witch both held against by the cursed one); the moot
// naming her traces a curse. Part 4b: a soured row yields half; a lamed beast is salved, or put
// down past its days; with nobody sick she finds a thief's stash or sees a weak lamb through; a
// kindness from one she cursed is a turn; known at her last stage, a pedlar's cart carries her
// name off.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { allLines, createSim, createWorld, step, withoutAccidents } from '../index.ts';
import { itemsAt, itemsOf, layItem, storeOf } from '../goods/index.ts';
import { boutOf } from '../health/index.ts';
import { giftSystem } from '../gift/index.ts';
import { contextFor } from '../sim/system.ts';
import { bargainDay } from './bargain.ts';
import { cunningSystem } from './system.ts';
import { mootTrace } from './trace.ts';
import { doHarm, lameHour, pickHarm } from './harm.ts';
import { tileYield } from '../build/index.ts';
import { byTrust, measure } from '../calling/index.ts';
import { moveItem } from '../entity/index.ts';

const content = withoutAccidents(game);
const sim = createSim(content);
const DAY = 1440;
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const add = (w: World, kind: string, row: Record<string, unknown>) =>
  (w.entities[kind] ??= []).push({ id: w.nextEntityId++, ...row } as never);

/** Ledger a day in: founder 0 a taught mind Gifted at the curses stage of the bargain-witch;
 * founder 1 greedy, wronged by founder 2, who sleeps in a built cottage; 6 smoked in the store. */
function valley() {
  const w = createWorld(sim, 'ledger');
  step(w, sim, DAY);
  giftSystem.run!(contextFor(w, sim, giftSystem));
  const [p, b, t] = (w.entities['person'] ?? []).filter((x) => x['status'] === 'alive');
  const g = (w.entities['gift'] ?? []).find((r) => r['person'] === p!.id)!;
  Object.assign(g, { tier: 'gifted', school: 'mind', power: 5, taught: w.begunEvent });
  add(w, 'path', {
    ...{ person: p!.id, path: 'bargain-witch', stage: 1, since: 0, line: w.begunEvent },
    ...{ opened: w.begunEvent, how: 'history', fed: 0, feedLine: 0, known: 0, seen: 0 },
    ...{ rich: 0, ended: 0, end: '', about: 0 },
  });
  add(w, 'trait', { person: b!.id, trait: 'greedy' });
  add(w, 'memory', {
    ...{ person: b!.id, memory: 'wronged', until: w.tick + 14 * DAY, line: w.begunEvent },
    ...{ about: t!.id, weight: 2, since: w.tick, first: w.tick, last: w.tick, days: 1 },
    ...{ mask: 0, fresh: 1 },
  });
  while (Math.floor((w.tick % DAY) / 60) !== content.callings.hour) step(w, sim, 60);
  const h = (w.entities['house'] ?? [])[0]!;
  Object.assign(h, { state: 'built', owner: t!.id, built: w.begunEvent });
  const roll = itemsOf(w).find((i) => i['owner'] === t!.id && i['kind'] === 'bedroll')!;
  Object.assign(roll, {
    x: (h['x'] as number) + 1,
    y: (h['y'] as number) + 1,
    z: 0,
    state: 'laid',
  });
  const tile = storeOf(w).find((s) => !itemsAt(w, s['x'] as number, s['y'] as number, 0).length)!;
  layItem(w, {
    ...{ kind: 'smoked', count: 6, x: tile['x'] as number, y: tile['y'] as number, z: 0 },
    made: w.begunEvent,
  });
  return { w, p: p!, b: b!, t: t!, h };
}

const run = (w: World) => bargainDay(contextFor(w, sim, cunningSystem));
const memory = (w: World, person: number, id: string) =>
  (w.entities['memory'] ?? []).filter((m) => m['person'] === person && m['memory'] === id);

describe('the bargain-witch', () => {
  it('sells a curse: the buyer pays into her stash, a wasting fever that never turns grave', () => {
    const { w, p, b, t } = valley();
    run(w);
    const line = lines(w, 'cunning.cursed')[0]!;
    expect(line.actors).toEqual([p.id, t.id, b.id]);
    expect(line.data).toMatchObject({ buyer: b['name'], fee: '3 smoked meat' });
    expect(String(line.data['secret'])).toContain('Secret');
    const bout = boutOf(w, t.id)!;
    expect(bout).toMatchObject({ ill: 'witch-fever', crisis: 0, cause: line.id });
    const stash = itemsOf(w).find((i) => i['owner'] === p.id && i['state'] === 'hid');
    expect(stash).toMatchObject({ kind: 'smoked', count: 3 });
    expect((w.entities['curse'] ?? [])[0]).toMatchObject({ buyer: b.id, target: t.id, traced: 0 });
  });

  it('never curses a child', () => {
    const { w, t } = valley();
    t['born'] = 1e6;
    run(w);
    expect(lines(w, 'cunning.cursed')).toHaveLength(0);
    expect(boutOf(w, t.id)).toBeUndefined();
  });

  it('is turned aside by a ward against witchcraft, and traced', () => {
    const { w, p, b, t, h } = valley();
    add(w, 'ward', {
      ...{ house: h.id, against: 'witchcraft', asker: t.id, carver: b.id, cause: 0, asked: 0 },
      ...{ state: 'carved', line: w.begunEvent, season: 0, paid: '', ended: 0 },
    });
    run(w);
    expect(lines(w, 'cunning.cursed')).toHaveLength(0);
    const stopped = lines(w, 'cunning.stopped')[0]!;
    expect(stopped.actors.slice(0, 3)).toEqual([p.id, t.id, b.id]);
    expect(boutOf(w, t.id)).toBeUndefined();
    expect((w.entities['curse'] ?? [])[0]).toMatchObject({ traced: stopped.id, how: 'ward' });
    expect(memory(w, p.id, 'curse-traced')).toHaveLength(1);
    expect(memory(w, t.id, 'kin-cursed').map((m) => m['about'])).toEqual([b.id, p.id]);
    // One curse a grudge: due again, the same grudge buys nothing more.
    delete w.systems['cunning']![`curse@${p.id}`];
    run(w);
    expect(lines(w, 'cunning.stopped')).toHaveLength(1);
  });

  it('is traced when the moot hears the witch', () => {
    const { w, p } = valley();
    run(w);
    const ctx = contextFor(w, sim, cunningSystem);
    const data = { name: p['name'] as string, then: '', why: '', kind: 'warn', n: 0, of: 0 };
    const heard = ctx.emit('dark.gifted', { actors: [p.id], data });
    while (w.tick % DAY) w.tick += 1;
    mootTrace(contextFor(w, sim, cunningSystem));
    const traced = lines(w, 'cunning.traced')[0]!;
    expect(traced.causes).toContain(heard);
    expect((w.entities['curse'] ?? [])[0]).toMatchObject({ traced: traced.id, how: 'moot' });
    const g = (w.entities['gift'] ?? []).find((r) => r['person'] === p.id)!;
    expect(g['outsideLine']).toBe(traced.id);
  });

  it('sours a row of a sown field to half, and lames a beast that a salve mends', () => {
    const { w, t } = valley();
    const ctx = contextFor(w, sim, cunningSystem);
    const tiles = [w.map.width * 40 + 40, w.map.width * 40 + 41];
    add(w, 'field', {
      ...{ crop: 'barley', state: 'sown', tiles, done: [], sown: 0, cut: 0, tended: 0 },
      ...{ blight: [], dry: [], watered: [], eaten: [], drowned: [], soured: [] },
    });
    const f = (w.entities['field'] ?? []).at(-1)!;
    const before = tileYield(w, content, f, 100, tiles[0]!);
    doHarm(ctx, t, { kind: 'row', words: '', field: f, tiles: [tiles[0]!] }, 1);
    expect(tileYield(w, content, f, 100, tiles[0]!)).toBe(Math.round(before / 2));
    expect(tileYield(w, content, f, 100, tiles[1]!)).toBe(tileYield(w, content, f, 100, tiles[1]!));
    add(w, 'animal', { kind: 'ewe', sex: 'f', young: 0, tamedBy: t.id, cull: 0, dies: 0 });
    const ewe = (w.entities['animal'] ?? []).at(-1)!;
    doHarm(ctx, t, { kind: 'beast', words: '', animal: ewe }, 1);
    expect(w.entities['lame']).toHaveLength(1);
    // Put down once its days pass with no salve.
    w.tick = (w.entities['lame']![0]!['until'] as number) + 60 * 3;
    lameHour(contextFor(w, sim, cunningSystem));
    expect(ewe['cull']).toBe(w.tick);
    expect(lines(w, 'cunning.lameCulled')).toHaveLength(1);
    // Lamed again, and a salve in the store at the salve hour mends it.
    ewe['cull'] = 0;
    doHarm(contextFor(w, sim, cunningSystem), t, { kind: 'beast', words: '', animal: ewe }, 1);
    const tile = storeOf(w).find((s) => !itemsAt(w, s['x'] as number, s['y'] as number, 0).length)!;
    layItem(w, {
      kind: 'draught-salve',
      count: 1,
      x: tile['x'] as number,
      y: tile['y'] as number,
      z: 0,
      made: 0,
    });
    while (Math.floor((w.tick % DAY) / 60) !== content.cunning.curse.lame.salve) w.tick += 60;
    lameHour(contextFor(w, sim, cunningSystem));
    expect(lines(w, 'still.salved')).toHaveLength(1);
    expect(w.entities['lame']).toHaveLength(0);
    expect(ewe['cull']).toBe(0);
  });

  it("with nobody sick, finds a thief's stash or sees a weak lamb through, for goods", () => {
    const { w, p, b } = valley();
    const path = (w.entities['path'] ?? [])[0]!;
    path['stage'] = 0;
    add(w, 'path', { person: b.id, path: 'light-fingered', stage: 0, line: 1, ended: 0 });
    layItem(
      w,
      { kind: 'bread', count: 4, x: 5, y: 5, z: 0, made: 0 },
      { owner: b.id, state: 'hid' },
    );
    const stash = itemsOf(w).find((i) => i['kind'] === 'bread' && i['owner'] === b.id)!;
    moveItem(stash, { holder: b.id });
    run(w);
    const found = lines(w, 'cunning.eased')[0]!;
    expect(String(found.data['deed'])).toContain('4 loaves of bread');
    expect(stash).toMatchObject({ state: '', holder: 0 });
    add(w, 'animal', { kind: 'lamb', young: 1, tamedBy: 0, cull: 0, dies: w.tick + DAY });
    const lamb = (w.entities['animal'] ?? []).at(-1)!;
    delete w.systems['cunning']![`cunning@${p.id}`];
    run(w);
    expect(lines(w, 'cunning.eased')).toHaveLength(2);
    expect(lamb['dies']).toBe(0);
  });

  it('turns on a kindness from one she cursed; known at the last stage, the pedlar ends it', () => {
    const { w, p, t } = valley();
    run(w);
    const def = content.callings.callings.find((c) => c.id === 'bargain-witch')!;
    const s = { world: w, content, state: {}, trust: byTrust(w, content) };
    const [kind, pedlar] = [def.turns![1]!, def.turns![2]!];
    expect(measure(s, p, kind).pass).toBe(false);
    add(w, 'memory', {
      ...{ person: p.id, memory: 'gift-from', until: w.tick + DAY, line: 99999, about: t.id },
      ...{ weight: 1, since: w.tick, first: w.tick, last: w.tick, days: 1, mask: 0, fresh: 1 },
    });
    expect(measure(s, p, kind)).toMatchObject({ pass: true, cite: 99999 });
    expect(measure(s, p, kind).word).toContain(t['name'] as string);
    const path = (w.entities['path'] ?? [])[0]!;
    add(w, 'cart', { place: 1, kind: 'x', line: 99998, until: 0 });
    expect(measure(s, p, pedlar).pass).toBe(false); // not at the last stage
    path['stage'] = def.stages.length - 1;
    expect(measure(s, p, pedlar).pass).toBe(false); // the valley does not know
    path['known'] = 1;
    expect(measure(s, p, pedlar)).toMatchObject({ pass: true, cite: 99998 });
  });

  it('never lames a beast a child tamed, and lays no fever on one already sick', () => {
    const { w, b, t } = valley();
    const ctx = contextFor(w, sim, cunningSystem);
    add(w, 'animal', { kind: 'ewe', sex: 'f', young: 0, tamedBy: b.id, cull: 0, dies: 0 });
    Object.assign(b, { born: w.tick, mother: t.id }); // t's child tamed it
    for (let i = 0; i < 20; i++) expect(pickHarm(ctx, t)?.kind).not.toBe('beast');
    add(w, 'ill', { person: t.id, ill: 'chill', state: 'sick', ends: w.tick + DAY });
    expect(pickHarm(ctx, t)).toBeUndefined();
  });
});
