// 6C Slice 3 (V-225): the lord's asks. He brings one at his first tithe visit, citing it; the colony
// takes it up or lets it pass, naming nobody; letting it pass costs favour with a line; a taken-up
// fine blade is made by the colony's best smith unordered, citing the ask; under the Lord law one
// who would refuse him never works his ask.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  createSim,
  createWorld,
  emit,
  itemsOf,
  layItem,
  restOf,
  step,
  storeOf,
  submitCommand,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  today,
  whyOf,
  withoutAccidents,
  yearNow,
} from '../index.ts';
import { reeveRow } from '../lord/index.ts';
import { askItem } from '../band/index.ts';
import { heldOf, layTool } from '../goods/index.ts';
import { contextFor } from '../sim/system.ts';
import { addAsk, settleAsk } from './index.ts';
import { asksSystem } from './system.ts';
import { willWork } from '../crafts/askmade.ts';
import { addMemory } from '../needs/index.ts';

const content = withoutAccidents(game);
type World = ReturnType<typeof createWorld>;
type Sim = ReturnType<typeof createSim>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const people = (w: World) => (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
const asks = (w: World) => w.entities['ask'] ?? [];

/** A harvest home brought in today and its supper eaten (as lord.test.ts). */
function harvestHome(w: World, sim: Sim): number {
  const home = emit(w, sim.templates, 'farm.harvestHome', {
    causes: [w.begunEvent],
    data: { names: 'the band', crop: 'turnips', count: 2000, what: 'turnips' },
  });
  addEntity(w, 'feast', {
    ...{ line: home, year: yearNow(w, content), state: 'eaten', start: 0, there: [] },
    ...{ eaten: home, couple: [], on: today(w), holy: 0, lean: 0 },
  });
  return home;
}

/** To the next midnight, then on until the reeve has come and gone. */
function visit(w: World, sim: Sim): void {
  harvestHome(w, sim);
  step(w, sim, TICKS_PER_DAY - (w.tick % TICKS_PER_DAY));
  for (let h = 0; h < 24 && !(reeveRow(w) === undefined && h > 8); h += 1)
    step(w, sim, TICKS_PER_HOUR);
}

describe("the lord's asks", () => {
  it('come at his first tithe visit citing it, and letting one pass costs favour with a line', () => {
    const sim = createSim(content);
    const w = createWorld(sim, 'smoke/1');
    step(w, sim, TICKS_PER_HOUR);
    visit(w, sim);
    expect(lines(w, 'lord.asked')).toEqual([]);
    visit(w, sim);
    const [asked] = lines(w, 'lord.asked');
    const tithed = lines(w, 'lord.tithed').at(-1)!;
    expect(asked!.causes).toContain(tithed.id);
    const ask = asks(w).find((a) => a['source'] === 'lord')!;
    expect(ask['state']).toBe('open');
    expect(ask['line']).toBe(asked!.id);
    // The colony lets it pass: a lever naming no one.
    submitCommand(w, { tick: w.tick + 1, kind: 'passAsk', data: { ask: ask.id } });
    step(w, sim, 2);
    const [letPass] = lines(w, 'ask.letPass');
    expect(letPass).toBeDefined();
    visit(w, sim);
    const [passed] = lines(w, 'ask.passed');
    expect(passed!.causes).toContain(letPass!.id);
    const cost = lines(w, 'lord.favour').find((e) => e.data['cause'] === 'askPassed')!;
    expect(cost.causes).toContain(passed!.id);
    expect(cost.data['way']).toBe('falls');
    expect(String(cost.data['text'])).toContain(String(ask['what']));
    // smoke/1's lord is a queen: her ask, for her hall (6C review).
    expect(String(cost.data['text'])).toMatch(/^Her ask for /);
    // His next ask came at the same visit.
    expect(lines(w, 'lord.asked')).toHaveLength(2);
    // A settled ask is never settled again at a later visit.
    visit(w, sim);
    expect(lines(w, 'ask.passed').filter((e) => e.causes.includes(letPass!.id))).toHaveLength(1);
  });

  it('counts an ask given at a visit before the ladder is climbed (6C review)', () => {
    const sim = createSim(content);
    const w = createWorld(sim, 'smoke/1');
    step(w, sim, TICKS_PER_HOUR);
    visit(w, sim);
    visit(w, sim);
    const ask = asks(w).find((a) => a['source'] === 'lord')!;
    Object.assign(ask, { state: 'taken', level: 1, got: ask['count'], held: '' });
    addEntity(w, 'favour', { cause: 'test', by: 30, text: 'test', line: 0, until: 1e9 });
    visit(w, sim);
    const given = lines(w, 'lord.favour').find((e) => e.data['cause'] === 'askDone')!;
    const stepped = lines(w, 'lord.step');
    expect(stepped.length).toBeGreaterThan(0);
    expect(stepped.every((e) => e.id > given.id)).toBe(true);
  });
});

describe('trying counts (6C review q2)', () => {
  it("costs the lord's favour less for an ask taken up and not ready than one let pass", () => {
    const sim = createSim(content);
    const w = createWorld(sim, 'smoke/1');
    step(w, sim, TICKS_PER_HOUR);
    visit(w, sim);
    visit(w, sim);
    const ask = asks(w).find((a) => a['source'] === 'lord')!;
    // More than the valley has: what is taken up is carried to the cart before a barn stands (V-418).
    Object.assign(ask, { state: 'taken', level: 1, got: 0, held: '', count: 9999 });
    visit(w, sim);
    const [late] = lines(w, 'ask.late');
    const cost = lines(w, 'lord.favour').find((e) => e.data['cause'] === 'askLate')!;
    expect(cost.causes).toContain(late!.id);
    const row = (w.entities['favour'] ?? []).find((c) => c['line'] === cost.id)!;
    const passed = content.lord.favour.causes['askPassed']!.by;
    expect(row['by']).toBeLessThan(0);
    expect(row['by']).toBeGreaterThan(passed);
  });
});

describe("the learned lord's book (6C review q4)", () => {
  const sim = createSim(content);
  const book = (w: World, level: number) =>
    addEntity(w, 'book', {
      ...{ master: 0, skill: 'smithing', level, scribe: 0, state: 'kept', minutes: 0 },
      ...{ begun: w.begunEvent, line: w.begunEvent, lost: 0 },
    });
  const bookAsk = (w: World, state: string) => {
    const ctx = contextFor(w, sim, asksSystem);
    const line = emit(w, sim.templates, 'lord.asked', {
      causes: [w.begunEvent],
      data: {
        reeve: 'Osric',
        lord: 'Lord Ban',
        what: 'a book',
        due: 'by his next visit',
        count: '1',
      },
    });
    const a = addAsk(ctx, {
      ...{ source: 'lord', asker: 'Lord Ban', what: 'a book', good: 'book', count: 1 },
      ...{ cite: w.begunEvent, line, due: 0 },
    });
    a['state'] = state;
    return { ctx, a };
  };

  it('is met at the visit by the reeve taking the best book from the shelf, with a line', () => {
    const w = createWorld(sim, 'smoke/1');
    const plain = book(w, 3);
    const best = book(w, 5);
    const { ctx, a } = bookAsk(w, 'taken');
    const { how, line } = settleAsk(ctx, a, [w.begunEvent], { who: 'Osric' });
    expect(how).toBe('done');
    const [taken] = lines(w, 'ask.bookTaken');
    expect(taken!.causes).toContain(a['line']);
    expect(lines(w, 'ask.done')[0]!.id).toBe(line);
    expect(allLines(w).find((e) => e.id === line)!.causes).toContain(taken!.id);
    const books = w.entities['book']!;
    expect(books.find((b) => b.id === best)).toMatchObject({ state: 'lost', lost: taken!.id });
    expect(books.find((b) => b.id === plain)!['state']).toBe('kept');
    expect(String(taken!.data['book'])).toContain('the book of smithing');
  });

  it('leaves the shelf alone when the ask was let pass', () => {
    const w = createWorld(sim, 'smoke/1');
    book(w, 3);
    const { ctx, a } = bookAsk(w, 'passed');
    expect(settleAsk(ctx, a, [w.begunEvent], { who: 'Osric' }).how).toBe('passed');
    expect(lines(w, 'ask.bookTaken')).toEqual([]);
    expect(w.entities['book']![0]!['state']).toBe('kept');
  });
});

/** A plain-seed world with a standing forge beside the cart, bronze and charcoal in the store, an
 * ask for a fine blade taken up at priority 1, and two able smiths: `best` and `next`. */
function blade(seed: string) {
  const sim = createSim(content);
  const w = createWorld(sim, seed);
  w.map.known.fill(1);
  w.map.places = [];
  const begun = w.begunEvent;
  const spot = restOf(w, content);
  addEntity(w, 'furniture', {
    ...{ kind: 'forge', x: spot.x + 1, y: spot.y, z: 0, facing: 's', quality: 0, maker: 0 },
    ...{ owner: 0, made: begun, line: begun, state: 'built', have: 0, work: 0, waited: 0 },
  });
  for (const [kind, count] of [
    ['bronze-ingot', 6],
    [content.tools.charcoal, 3],
  ] as const) {
    const at = storeOf(w).find(
      (s) => !itemsOf(w).some((i) => i['x'] === s['x'] && i['y'] === s['y']),
    )!;
    layItem(w, { kind, count, x: at['x'] as number, y: at['y'] as number, z: 0, made: begun });
  }
  const skill = content.jobs.find((j) => j.id === content.tools.job)!.skill!;
  w.entities['skill'] = (w.entities['skill'] ?? []).filter((s) => s['skill'] !== skill);
  // The lesser smith comes first in the people's order, so the best must be waited for.
  const [next, best] = people(w);
  for (const p of [best!, next!]) p['strength'] = 12;
  addEntity(w, 'skill', { person: best!.id, skill, level: 12, xp: 0 });
  addEntity(w, 'skill', { person: next!.id, skill, level: 4, xp: 0 });
  const line = emit(w, sim.templates, 'lord.asked', {
    causes: [begun],
    data: { reeve: 'Osric', lord: 'Lord Aldred', what: 'a fine blade for his hall', due: '' },
  });
  const ctx = contextFor(w, sim, asksSystem);
  const ask = addAsk(ctx, {
    ...{ source: 'lord', asker: 'Lord Aldred', what: 'a fine blade for his hall' },
    ...{ tool: 'blade', quality: 'fine', count: 1, cite: begun, line, due: 0 },
  });
  submitCommand(w, { tick: w.tick + 1, kind: 'takeAsk', data: { ask: ask.id, level: 1 } });
  return { sim, w, best: best!, next: next!, ask, line, ctx };
}

describe('working an ask', () => {
  it("is the colony's best smith's, unordered, and the blade's line cites the ask", () => {
    const { sim, w, best, ask, line } = blade('ledger');
    const commands = w.commandLog.length;
    step(w, sim, 3 * TICKS_PER_DAY);
    expect(w.commandLog).toHaveLength(commands);
    const made = lines(w, 'ask.made')[0]!;
    expect(made.actors).toEqual([best.id]);
    expect(String(made.data['what'])).toMatch(/blade/);
    expect(made.data['fit']).toBe('');
    expect(made.causes).toContain(line);
    const why = whyOf(w, made.id).map((c) => c.event.type);
    expect(why).toContain('ask.tookUp');
    expect(why).toContain('ask.taken');
    // The blade is set apart by the cart for him, no barn standing yet (V-418).
    expect([...heldOf(ask).keys()]).toEqual(['bronze-blade']);
    expect(lines(w, 'ask.ready')[0]!.data['where']).toBe('beside the cart');
  });

  it('is never worked, under the Lord law, by one who would refuse him', () => {
    const { sim, w, best, next, ask, ctx } = blade('ledger');
    // The best smith has turned against the lord: greedy and hot-tempered, and bitter.
    for (const trait of ['greedy', 'hot-tempered'])
      addEntity(w, 'trait', { person: best.id, trait });
    for (const memory of ['lean-tithe', 'lord-bitter'])
      addMemory(ctx, best.id, memory, w.begunEvent);
    expect(willWork(ctx, best, ask)).toBe(false);
    expect(willWork(ctx, next, ask)).toBe(true);
    step(w, sim, 3 * TICKS_PER_DAY);
    const made = lines(w, 'ask.made')[0]!;
    expect(made.actors).toEqual([next.id]);
    expect(lines(w, 'ask.tookUp').every((e) => !e.actors.includes(best.id))).toBe(true);
  });
});

// 8P Slice 5 (V-418): before a lord is named there is no tithe barn, and no ask could be handed over.
describe('goods asked for before a lord is named', () => {
  it('are carried to the cart and set apart there, the ask ready', () => {
    const sim = createSim(content);
    const w = createWorld(sim, 'smoke/2');
    const at = storeOf(w)[0]!;
    layItem(w, {
      kind: 'herbs',
      count: 5,
      x: at['x'] as number,
      y: at['y'] as number,
      z: 0,
      made: 1,
    });
    const ask = addAsk(contextFor(w, sim, asksSystem), {
      ...{ source: 'neighbour', asker: 'Dunholt', what: 'five bundles of herbs', good: 'herbs' },
      ...{ count: 5, cite: w.begunEvent, line: w.begunEvent, due: 40 * TICKS_PER_DAY },
    });
    submitCommand(w, { tick: w.tick + 1, kind: 'takeAsk', data: { ask: ask.id, level: 1 } });
    step(w, sim, 2 * TICKS_PER_DAY);
    const [ready] = lines(w, 'ask.ready');
    expect(ready!.data['where']).toBe('beside the cart');
    expect(ask['got']).toBe(5);
  });
});

// 6C Slice 4 build notes (V-238): on anvil a fine blade made for the lord's ask was set apart for
// the shrine's; on smoke two plain blades fell short and nobody tried again that year.
describe('a piece made for an ask', () => {
  it("stays that ask's: another ask wanting the same makes its own", () => {
    const { sim, w, best, ask, ctx } = blade('ledger');
    const line = emit(w, sim.templates, 'neighbour.asked', {
      causes: [w.begunEvent],
      data: { name: 'Elsa', place: 'Hollin', words: 'is at war', what: 'a fine blade', days: '84' },
    });
    const other = addAsk(ctx, {
      ...{ source: 'neighbour', asker: 'Hollin', what: 'a fine blade', of: 'Hollin' },
      ...{ tool: 'blade', quality: 'fine', count: 1, cite: w.begunEvent, line, due: 0 },
    });
    // The other ask comes first in the work; the lord's fine blade already lies with the cart.
    submitCommand(w, { tick: w.tick + 1, kind: 'takeAsk', data: { ask: other.id, level: 1 } });
    submitCommand(w, { tick: w.tick + 1, kind: 'takeAsk', data: { ask: ask.id, level: 2 } });
    step(w, sim, 2);
    const piece = layTool(w, content, restOf(w, content), {
      ...{ kind: 'blade', material: 'bronze', quality: 'fine', made: line },
    });
    Object.assign(ask, { made: 1, pieces: [piece.id], tried: w.tick });
    expect(askItem(ctx, best, other)).toBeUndefined();
    expect(askItem(ctx, best, ask)?.id).toBe(piece.id);
    step(w, sim, 2 * TICKS_PER_DAY);
    const took = lines(w, 'ask.tookUp');
    expect(took.some((e) => e.causes.includes(line))).toBe(true);
  });

  it('is tried for again once the tries fell short and `retry` days have passed', () => {
    const { sim, w, ask } = blade('ledger');
    // Two tries fell short of fine (count + 1): nobody tries again at once...
    Object.assign(ask, { made: 2, tried: w.tick });
    step(w, sim, TICKS_PER_DAY);
    expect(lines(w, 'ask.tookUp')).toEqual([]);
    // ...but once `retry` days have passed since the last, the best free smith tries again.
    ask['tried'] = w.tick - content.asks.retry * TICKS_PER_DAY;
    step(w, sim, 2 * TICKS_PER_DAY);
    expect(lines(w, 'ask.tookUp').length).toBeGreaterThan(0);
  });
});
