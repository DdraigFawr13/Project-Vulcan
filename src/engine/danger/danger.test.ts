// P8 Slice 10 (V-440): the history of dangers, on staged raids and fires: one row from a danger's
// beginning to its end, the bell that rang for it, how the valley stood when its foes came in, and
// a ledger that is the same with and without it.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { addEntity } from '../entity/index.ts';
import { dangerSystem } from './index.ts';
import {
  createSim,
  createWorld,
  dangersNow,
  dangersOf,
  raidsOf,
  standOf,
  step,
  submitCommand,
  TICKS_PER_DAY,
  toldOf,
  type WorldState,
} from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { packOf } from '../wild/index.ts';

const sim = createSim(content);
const without = createSim(content);
without.systems = without.systems.filter((s) => s.id !== 'danger');

const order = (w: WorldState, kind: string, data: Record<string, string | number> = {}) =>
  submitCommand(w, { tick: w.tick + 1, kind, data });
const kinds = (w: WorldState) => dangersNow(w).map((d) => d['kind']);

/** Writes a line of `type` as the system that writes such lines would. */
function say(
  w: WorldState,
  type: string,
  causes: number[],
  data: Record<string, string | number>,
  actors: number[] = [],
): number {
  const by = sim.systems.find((s) => s.emits?.includes(type))!;
  return contextFor(w, sim, by).emit(type, { causes, data, actors });
}

/** Smoke with a raid's camp beside it, tribute refused. */
function camped(by = sim): WorldState {
  const w = createWorld(by, 'smoke/2');
  step(w, by, 1);
  order(w, 'setLaw', { law: 'tribute', setting: 'refuse' });
  order(w, 'showRaid');
  step(w, by, 4 * 60);
  return w;
}

describe('the history of dangers', () => {
  it('keeps one raid from its camp to its end, and changes nothing else', () => {
    const [w, bare] = [camped(), camped(without)];
    expect(kinds(w)).toEqual(['raid']);
    const id = dangersNow(w)[0]!.id;
    const raid = () => dangersOf(w).find((d) => d.id === id)!;
    expect(raid()).toMatchObject({ hot: 0, over: 0, bell: 0 });
    expect(standOf(raid()).laws['militia']).toBe('none');
    // The law taken up while they camped counts: they came in after it.
    for (const x of [w, bare]) order(x, 'setLaw', { law: 'militia', setting: 'able' });
    const due = raidsOf(w)[0]!['due'] as number;
    for (const [x, by] of [
      [w, sim],
      [bare, without],
    ] as const) {
      step(x, by, due - x.tick + 3);
      order(x, 'ringBell');
      step(x, by, 2);
    }
    expect(raid()['hot']).toBe(1);
    expect(standOf(raid()).laws['militia']).toBe('able');
    expect(w.log.find((e) => e.id === raid()['bell'])?.type).toBe('defence.rang');
    step(w, sim, 3 * TICKS_PER_DAY);
    step(bare, without, 3 * TICKS_PER_DAY);
    // One row, over, its last line one that ends a raid; told once each.
    expect(dangersOf(w).filter((d) => d['kind'] === 'raid')).toHaveLength(1);
    expect(raid()['over']).toBeGreaterThan(due);
    const told = toldOf(w, raid());
    const end = told.find((t) => t['line'] === raid()['end'])!;
    expect(end['type']).toMatch(/^raid\.(took|left|fought)$/);
    expect(new Set(told.map((t) => t['line'])).size).toBe(told.length);
    // The ledger is word for word what it is without it.
    expect(JSON.stringify(bare.log)).toBe(JSON.stringify(w.log));
    expect(bare.nextEventId).toBe(w.nextEventId);
  });

  it('forgets a pack that went for nobody, and keeps one that did', () => {
    for (const bitten of [false, true]) {
      const w = createWorld(sim, 'smoke/2');
      step(w, sim, 1);
      const pack = packOf(w)!;
      Object.assign(pack, { visiting: 1, shown: 1 });
      step(w, sim, 1);
      expect(kinds(w)).toEqual(['wolves']);
      const d = dangersNow(w)[0]!;
      if (bitten)
        addEntity(w, 'dangerTold', {
          ...{ danger: d.id, line: d['line']!, tick: w.tick },
          ...{ type: 'wild.attacked', text: 'x', data: '{}' },
        });
      pack['visiting'] = 0;
      step(w, sim, 1);
      expect(dangersOf(w)).toHaveLength(bitten ? 1 : 0);
      expect(toldOf(w, d)).toHaveLength(bitten ? 1 : 0);
    }
  });

  it('keeps a wolf that fell on someone far from town, and a death of it days after', () => {
    const w = createWorld(sim, 'smoke/2');
    step(w, sim, 1);
    const [p, q] = w.entities['person']!;
    const data = { name: 'x', species: 'wolf', why: 'alone', fight: '', bitten: ' Bitten.' };
    const attack = say(w, 'wild.attacked', [w.begunEvent], data);
    step(w, sim, 1);
    expect(dangersNow(w)).toEqual([]);
    const [d] = dangersOf(w);
    expect(d).toMatchObject({ kind: 'wolves', line: attack, end: attack });
    step(w, sim, 3 * TICKS_PER_DAY);
    const died = { name: p!['name'] as string, where: 'at home', cause: 'the wound' };
    const death = say(w, 'health.died', [attack], died, [p!.id]);
    const other = say(w, 'health.died', [w.begunEvent], died, [q!.id]);
    step(w, sim, 1);
    const told = toldOf(w, d!).map((t) => t['line']);
    expect(told).toContain(death);
    expect(told).not.toContain(other);
  });

  it('looks again at how the valley stands each time they come in, till one costs us', () => {
    const w = camped();
    const raid = raidsOf(w)[0]!;
    const comeIn = (setting: string) => {
      order(w, 'setLaw', { law: 'militia', setting });
      step(w, sim, 2);
      raid['state'] = 'in';
      const line = say(w, 'raid.stormed', [raid['line'] as number], {
        ...{ neighbour: raid['neighbour'] as string, count: 3, ask: 'food' },
      });
      dangerSystem.run!(contextFor(w, sim, dangerSystem));
      raid['state'] = 'camp';
      dangerSystem.run!(contextFor(w, sim, dangerSystem));
      return { line, militia: standOf(dangersNow(w)[0]!).laws['militia'] };
    };
    const first = comeIn('able');
    expect(first.militia).toBe('able');
    expect(comeIn('none').militia).toBe('none');
    const p = w.entities['person']![0]!;
    say(w, 'health.died', [first.line], { name: 'x', where: 'here', cause: 'x' }, [p.id]);
    step(w, sim, 1);
    expect(comeIn('able').militia).toBe('none');
  });

  it('goes on in a world from before it', () => {
    const w = camped(without);
    delete w.entities['danger'];
    delete w.entities['dangerTold'];
    delete w.systems['danger'];
    step(w, sim, 1);
    expect(kinds(w)).toEqual(['raid']);
  });
});
