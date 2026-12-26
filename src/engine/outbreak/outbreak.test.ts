// P8 Slice 6 (V-383, docs/FIRE_AND_FAMINE.md): an outbreak needs a real cause and one named first
// case, passes faster in a crowded room, never kills a child and ends once nobody new falls ill.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  alive,
  allLines,
  createSim,
  createWorld,
  step,
  submitCommand,
  TICKS_PER_DAY,
  whyOf,
  type EntityRow,
} from '../index.ts';
import { house } from '../build/testhouse.ts';
import { cardOf, cardSystem, openCards } from '../card/index.ts';
import { apartHour } from '../care/apart.ts';
import { drankAt } from '../care/foul.ts';
import { expose, sickHour } from '../health/sick.ts';
import { contextFor } from '../sim/system.ts';
import { causeOf } from '../story/causes.ts';
import { outbreakSystem } from './system.ts';
import { outbreakNow } from './tables.ts';

type World = ReturnType<typeof createWorld>;
const sim = createSim(content);
const DAY = TICKS_PER_DAY;
const told = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const run = (w: World) => outbreakSystem.run!(contextFor(w, sim, outbreakSystem));
const boutOf = (w: World, p: EntityRow) => w.entities['ill']!.find((r) => r['person'] === p.id);

/** A mild night past the first year, with an outbreak due. */
function valley() {
  const w = createWorld(sim, 'anvil/1');
  w.tick = 400 * DAY + content.health.sick.night * 60;
  w.systems['weather']!['temp'] = 18;
  addEntity(w, 'threat', {
    ...{ kind: 'outbreak', neighbour: '', reason: 'foul', record: '' },
    ...{ line: w.begunEvent, at: w.tick, state: 'due' },
  });
  return { w, ctx: contextFor(w, sim, outbreakSystem) };
}

/** A house where `folk` all have a bedroll and sleep. */
function asleepIn(w: World, folk: readonly EntityRow[]): EntityRow {
  const h = house(w, content, 3, 3);
  folk.forEach((p, i) => {
    const at = { x: (h['x'] as number) + 1 + (i % 3), y: (h['y'] as number) + 1, z: 0 };
    Object.assign(p, at, { doing: 'sleep' });
    const kind = content.life.cart.bedroll;
    const own = w.entities['item']!.find((r) => r['kind'] === kind && r['owner'] === p.id)!;
    Object.assign(own, at, { state: 'laid', holder: 0 });
  });
  return h;
}

/** Drinks by the slops of a home no cesspit serves. */
function drinkFoul(w: World, ctx: ReturnType<typeof contextFor>, p: EntityRow): void {
  const width = w.map.width;
  const stream = w.map.water.findIndex((k, i) => k === 1 && i > width * 20 && i % width > 20);
  addEntity(w, 'midden', { x: (stream % width) + 1, y: Math.floor(stream / width), line: 1 });
  drankAt(ctx, p, stream);
}

describe('an outbreak', () => {
  it('waits for a real first case: whoever next drinks fouled water, named with the cause', () => {
    const { w, ctx } = valley();
    run(w);
    expect(outbreakNow(w)).toBeUndefined();
    const p = alive(w)[0]!;
    drinkFoul(w, ctx, p);
    const [line] = told(w, 'outbreak.began');
    expect(line!.actors).toEqual([p.id]);
    expect(line!.data['how']).toMatch(/^drank from the \w+ by the midden$/);
    expect(whyOf(w, line!.id).map((c) => c.event.type)).toContain('health.sick');
    expect(w.entities['threat']![0]!['state']).toBe('taken');
    // And the player is asked, with two real acts and Say nothing.
    cardSystem.run!(contextFor(w, sim, cardSystem));
    const card = openCards(w).find((c) => c['kind'] === 'outbreak')!;
    expect(cardOf(w, content, card)!.plates.length).toBeGreaterThan(2);
  });

  it('starts in a house with more sleepers than places, and only then is it a cause', () => {
    const { w } = valley();
    const folk = alive(w);
    expect(causeOf(w, content, 'crowd')).toEqual([]);
    asleepIn(w, folk);
    expect(causeOf(w, content, 'crowd').map((c) => c.kind)).toEqual(['crowd']);
    run(w);
    const o = outbreakNow(w)!;
    expect(o['ill']).toBe('flux');
    expect(told(w, 'outbreak.began')[0]!.data['how']).toMatch(/^slept in .*, where \d+ share \d+/);
  });

  it('never turns grave in a child, and ends after its quiet days with who fell and who died', () => {
    const { w } = valley();
    const folk = alive(w);
    folk[4]!['born'] = (folk[4]!['born'] as number) + 500;
    asleepIn(w, folk);
    run(w);
    const o = outbreakNow(w)!;
    const child = folk[4]!;
    addEntity(w, 'ill', {
      ...boutOf(
        w,
        folk.find((p) => p.id === o['first'])!,
      )!,
      ...{ person: child.id, crisis: w.tick + 60, grave: 0 },
    });
    run(w);
    expect(boutOf(w, child)!['crisis']).toBe(0);
    expect(o['cases']).toContain(child.id);
    for (const r of w.entities['ill']!) r['state'] = 'closed';
    w.tick += content.outbreak.ends * DAY - 60;
    run(w);
    expect(o['over']).toBe(0);
    w.tick += 60;
    run(w);
    const [over] = told(w, 'outbreak.over');
    expect(over!.data['fell']).toMatch(/^2 fell ill, /);
    expect(over!.data['died']).toBe('nobody died of it');
    expect(outbreakNow(w)).toBeUndefined();
  });

  it('passes on faster while it runs in a room with more in it than beds', () => {
    // Over many nights with the same dice, more catch it than without an outbreak open.
    const caught = (open: number, over: number): number => {
      const { w } = valley();
      const crowd = createSim({ ...content, outbreak: { ...content.outbreak, over } });
      const ctx = contextFor(w, crowd, outbreakSystem);
      asleepIn(w, alive(w));
      run(w);
      w.entities['outbreak']![0]!['over'] = open ? 0 : 1;
      let n = 0;
      for (let night = 0; night < 300; night += 1) {
        const first = w.entities['ill']![0]!;
        first['ends'] = w.tick + DAY;
        first['crisis'] = 0;
        sickHour(ctx);
        n += w.entities['ill']!.length - 1;
        w.entities['ill']!.length = 1;
      }
      return n;
    };
    const { over } = content.outbreak;
    const [plain, open, crowded] = [caught(0, over), caught(1, 1), caught(1, over)];
    expect(plain).toBeGreaterThan(0);
    expect(open).toBeGreaterThan(plain * 2);
    expect(crowded).toBeGreaterThan(open * 1.4);
  });

  it('passes over one still safe from it after a bout, to the next in the house', () => {
    const { w } = valley();
    const folk = alive(w);
    asleepIn(w, folk);
    run(w);
    const o = w.entities['outbreak']!.pop()!;
    const bout = boutOf(
      w,
      folk.find((p) => p.id === o['first'])!,
    )!;
    Object.assign(bout, { state: 'over', ends: w.tick - 60 });
    for (const p of folk) p['doing'] = 'sleep';
    w.entities['threat']![0]!['state'] = 'due';
    run(w);
    expect(outbreakNow(w)!['first']).not.toBe(o['first']);
  });

  it('never sends a sick child away, whatever the law', () => {
    const { w, ctx } = valley();
    const folk = alive(w);
    const child = folk[4]!;
    child['born'] = (child['born'] as number) + 500;
    asleepIn(w, folk);
    submitCommand(w, { tick: w.tick, kind: 'setLaw', data: { law: 'sickness', setting: 'away' } });
    step(w, sim, 1);
    for (const p of [child, folk[0]!]) expose(ctx, p, 'flux', 'test', [], { sure: true, shows: 0 });
    for (const r of w.entities['answer']!) r['answer'] = 'obeys';
    apartHour(ctx);
    expect(child['status']).toBe('alive');
    expect(folk[0]!['status']).toBe('away');
    expect(boutOf(w, child)!['kept']).toBeGreaterThan(0);
  });
});
