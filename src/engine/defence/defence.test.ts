// P8 Slice 3 done-when (V-378, P8.2): ringing the bell sends those not keeping arms to the safe
// place, or a nearer home, with no order to anyone; those who keep arms under the Militia law go
// to the green; a child with nobody near goes into the nearest house; the bell stands down an hour
// after with a line, and every lever works while paused (a command is applied on the next tick).
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { greenOf, houseAt, housesOf, mainOf } from '../build/index.ts';
import { clockAt, yearNow, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { addEntity, removeEntity } from '../entity/index.ts';
import { createSim, createWorld, step, submitCommand, withoutAccidents } from '../index.ts';
import { needOf } from '../needs/index.ts';
import { animalsOf } from '../wild/index.ts';
import { inMilitia, safePlaces } from './index.ts';

const content = withoutAccidents(game);
const sim = createSim(content);
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => w.log.filter((e) => e.type === type);
const people = (w: World) => (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');

/** Gwerin's first week (a cottage and its room stand, V-248's search), at 10:00, run once; each
 * test works on a copy whose built house is the hall, everyone out on the green and no beast near. */
let base: World | undefined;
function morning(): { w: World; hall: EntityRow } {
  if (!base) {
    base = createWorld(sim, 'gwerin');
    step(base, sim, 7 * TICKS_PER_DAY);
    while (clockAt(base.tick, content.calendar).hour !== 10) step(base, sim, 60);
  }
  const w = structuredClone(base);
  const hall = housesOf(w).find((h) => !h['of'] && h['state'] === 'built')!;
  expect(hall).toBeDefined();
  Object.assign(hall, { hall: 1, owner: 0 });
  const green = greenOf(w);
  for (const p of people(w))
    Object.assign(p, { ...green, z: 0, path: [], job: '', target: -1, doing: '', stride: 0 });
  for (const a of animalsOf(w)) if (a['pack']) removeEntity(w, 'animal', a.id);
  return { w, hall };
}

const lever = (w: World, kind: string, data: Record<string, number | string>) =>
  submitCommand(w, { tick: w.tick + 1, kind, data });

/** The main house row `p` stands in, if any. */
const inHouse = (w: World, p: EntityRow): number | undefined => {
  const h = houseAt(w, p['x'] as number, p['y'] as number);
  return h ? mainOf(w, h).id : undefined;
};

describe('the bell', () => {
  it('sends everyone not keeping arms into the safe place, with no order to anyone', () => {
    const { w, hall } = morning();
    expect(safePlaces(w, content).map((s) => s.id)).toContain(hall.id);
    lever(w, 'setSafe', { house: hall.id });
    lever(w, 'ringBell', { on: 1 });
    step(w, sim, 2);
    expect(lines(w, 'defence.safe')).toHaveLength(1);
    const rang = lines(w, 'defence.rang');
    expect(rang).toHaveLength(1);
    expect(rang[0]!.data['why']).toBe(content.fight.defence.words.none);
    const up = people(w).filter((p) => p['doing'] !== 'sleep');
    expect(up.length).toBeGreaterThan(0);
    for (const p of up) expect(p['doing']).toBe('shelter');
    step(w, sim, 30);
    for (const p of people(w).filter((q) => q['doing'] === 'shelter'))
      expect(inHouse(w, p)).toBe(hall.id);
    // Only the two levers: nobody was ordered anywhere.
    expect(w.commandLog.map((c) => c.kind)).toEqual(['setSafe', 'ringBell']);
  });

  it('sends those who keep arms to the green, and stands down an hour after with a line', () => {
    const { w } = morning();
    const [armed] = people(w);
    for (const t of (w.entities['trait'] ?? []).filter((r) => r['person'] === armed!.id))
      removeEntity(w, 'trait', t.id);
    for (const trait of ['steady', 'hardy']) addEntity(w, 'trait', { person: armed!.id, trait });
    lever(w, 'setLaw', { law: 'militia', setting: 'able' });
    step(w, sim, 2);
    expect(inMilitia(w, content, armed!)).toBe(true);
    for (const p of people(w)) Object.assign(p, { ...greenOf(w), x: greenOf(w).x + 10 });
    lever(w, 'ringBell', { on: 1 });
    step(w, sim, 30);
    expect(armed!['doing']).toBe('muster');
    expect(Math.abs((armed!['x'] as number) - greenOf(w).x)).toBeLessThanOrEqual(
      content.fight.defence.muster,
    );
    step(w, sim, content.fight.defence.quiet);
    const down = lines(w, 'defence.down');
    expect(down).toHaveLength(1);
    expect(down[0]!.data['why']).toBe(content.fight.defence.words.calm);
    step(w, sim, 1);
    expect(people(w).filter((p) => p['doing'] === 'shelter' || p['doing'] === 'muster')).toEqual(
      [],
    );
  });

  it('calls in a newcomer like the band, and lets the hungry go to eat first', () => {
    const { w } = morning();
    const [newcomer, hungry] = people(w);
    newcomer!['stranger'] = w.begunEvent;
    needOf(w, hungry!.id, 'food')!['value'] = 0;
    lever(w, 'ringBell', { on: 1 });
    step(w, sim, 2);
    expect(newcomer!['doing']).toBe('shelter');
    // They ate (from the store or what they carry) before going in.
    expect(needOf(w, hungry!.id, 'food')!['value']).toBeGreaterThan(0);
  });

  it('takes a child with nobody near into the nearest house', () => {
    const { w } = morning();
    const [child, ...rest] = people(w);
    child!['born'] = yearNow(w, content);
    for (const q of rest) Object.assign(q, { x: (q['x'] as number) + 30, path: [] });
    lever(w, 'ringBell', { on: 1 });
    step(w, sim, 40);
    expect(child!['doing']).toBe('shelter');
    expect(inHouse(w, child!)).toBeDefined();
    expect(lines(w, 'defence.led')).toHaveLength(0);
  });

  it('stands down at once when the player lets it fall quiet', () => {
    const { w } = morning();
    lever(w, 'ringBell', { on: 1 });
    step(w, sim, 5);
    lever(w, 'ringBell', { on: 0 });
    step(w, sim, 1);
    const down = lines(w, 'defence.down');
    expect(down).toHaveLength(1);
    expect(down[0]!.data['why']).toBe(content.fight.defence.words.player);
    expect(down[0]!.causes).toContain(lines(w, 'defence.rang')[0]!.id);
  });
});
