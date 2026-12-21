// P8 Slice 3 part 2 (V-378, V-385): the Defences row's works are asked by the colony, never placed
// by the player: a guard post once a foe came near under a Militia law, on the side it came from;
// the night's guard stands at the post and rings the bell at a foe; the militia drill weekly on
// the green and fighting skill grows from it. Every lever applies on the next tick (paused too).
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { furnitureOf, greenOf, ringOf } from '../build/index.ts';
import { cheb, clockAt, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { addEntity, removeEntity } from '../entity/index.ts';
import { createSim, createWorld, step, submitCommand, withoutAccidents } from '../index.ts';
import { animalsOf } from '../wild/index.ts';
import { GUARD_POST, inMilitia, nextDefence } from './index.ts';

const content = withoutAccidents(game);
const sim = createSim(content);
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => w.log.filter((e) => e.type === type);
const people = (w: World) => (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
const lever = (w: World, kind: string, data: Record<string, number | string>) =>
  submitCommand(w, { tick: w.tick + 1, kind, data });

/** Gwerin's first week at 10:00, run once; each test takes a copy with no beast near and one
 * bold grown-up who keeps arms under Every able. */
let base: World | undefined;
function morning(): { w: World; armed: EntityRow } {
  if (!base) {
    base = createWorld(sim, 'gwerin');
    step(base, sim, 7 * TICKS_PER_DAY);
    while (clockAt(base.tick, content.calendar).hour !== 10) step(base, sim, 60);
  }
  const w = structuredClone(base);
  for (const a of animalsOf(w)) if (a['pack']) removeEntity(w, 'animal', a.id);
  const armed = people(w)[0]!;
  for (const t of (w.entities['trait'] ?? []).filter((r) => r['person'] === armed.id))
    removeEntity(w, 'trait', t.id);
  for (const trait of ['steady', 'hardy']) addEntity(w, 'trait', { person: armed.id, trait });
  lever(w, 'setLaw', { law: 'militia', setting: 'able' });
  step(w, sim, 2);
  return { w, armed };
}

/** A guard post standing `d` tiles east of the green. */
function standPost(w: World, d: number): EntityRow {
  const g = greenOf(w);
  const id = addEntity(w, 'furniture', {
    ...{ kind: GUARD_POST, x: g.x + d, y: g.y, z: 0, facing: 's', quality: 0, maker: 0 },
    ...{ owner: 0, made: w.begunEvent, line: w.begunEvent, state: 'built', have: 4, work: 0 },
    waited: 0,
  });
  return furnitureOf(w).find((f) => f.id === id)!;
}

/** Steps until the clock reads `hour`:00. */
function until(w: World, hour: number): void {
  while (clockAt(w.tick, content.calendar).hour !== hour) step(w, sim, 60 - (w.tick % 60) || 60);
}

describe('the Defences row', () => {
  it('asks a guard post on the side the pack came from, once a foe came near', () => {
    const { w } = morning();
    expect(nextDefence(w, content).kind).toBe('calm');
    // A sighting of the pack (its line) to the east of the green.
    const g = greenOf(w);
    const sign = w.log.at(-1)!.id;
    Object.assign(w.systems['people']!, { sighted: sign });
    const wolf = animalsOf(base!).find((a) => a['pack'])!;
    addEntity(w, 'animal', { ...wolf, x: g.x + 30, y: g.y, z: 0 });
    step(w, sim, 61);
    const asked = lines(w, 'build.workWanted');
    expect(asked).toHaveLength(1);
    expect(asked[0]!.causes).toContain(sign);
    const post = furnitureOf(w).find((f) => f['kind'] === GUARD_POST)!;
    expect(post['state']).toBe('plan');
    // At the ring's edge, east of the green, not by the player's hand.
    expect(post['x'] as number).toBeGreaterThan(g.x);
    expect(cheb({ x: post['x'] as number, y: post['y'] as number, z: 0 }, g)).toBeGreaterThan(
      ringOf(w, content) - content.fight.defence.post.near - 1,
    );
    expect(w.commandLog.map((c) => c.kind)).toEqual(['setLaw']);
  });

  it('asks nothing with no militia, and takes its level as a lever', () => {
    const { w } = morning();
    lever(w, 'setLaw', { law: 'militia', setting: 'none' });
    lever(w, 'setBuild', { kind: 'defence', level: 4 });
    step(w, sim, 2);
    expect(nextDefence(w, content).kind).toBe('none');
    expect(lines(w, 'build.wantSet').at(-1)!.data['kind']).toBe(content.fight.defence.row.name);
  });
});

describe('the night guard', () => {
  it('stands guard at the post from dusk and rings the bell at a foe in sight', () => {
    const { w, armed: one } = morning();
    expect(inMilitia(w, content, one)).toBe(true);
    const post = standPost(w, 3);
    until(w, content.wild.pack.night.from);
    step(w, sim, 30);
    const stood = lines(w, 'defence.guard');
    expect(stood).toHaveLength(1);
    // One of those keeping arms, by turns: nobody named them.
    const armed = people(w).find((p) => p.id === stood[0]!.actors[0])!;
    expect(inMilitia(w, content, armed)).toBe(true);
    expect(armed['doing']).toBe('guard');
    expect(cheb({ x: armed['x'] as number, y: armed['y'] as number, z: 0 }, post as never)).toBe(1);
    // A wolf comes within the guard's sight of the post.
    const wolf = animalsOf(base!).find((a) => a['pack'])!;
    const x = (armed['x'] as number) + content.wild.folk.sight.night;
    addEntity(w, 'animal', { ...wolf, x, y: armed['y'] as number, z: 0, path: [] });
    step(w, sim, 2);
    const rang = lines(w, 'defence.rang');
    expect(rang).toHaveLength(1);
    expect(rang[0]!.causes).toContain(stood[0]!.id);
    expect(rang[0]!.data['by']).toContain(armed['name'] as string);
  });

  it('goes to bed at first light and sleeps late', () => {
    const { w } = morning();
    standPost(w, 3);
    until(w, content.wild.pack.night.from);
    step(w, sim, 5);
    const armed = people(w).find((p) => p['doing'] === 'guard')!;
    expect(armed).toBeDefined();
    until(w, content.wild.pack.night.to);
    step(w, sim, 2);
    expect(armed['doing']).not.toBe('guard');
    const late = w.systems['people']![`late_${armed.id}`]!;
    expect(late % TICKS_PER_DAY).toBe(content.fight.defence.guard.wake * 60);
  });
});

describe('the drill', () => {
  it('brings those keeping arms to the green weekly, and fighting grows from it', () => {
    const { w, armed } = morning();
    const d = content.fight.defence.drill;
    // The drill set for today at noon, on a copy of the content.
    const day = Math.floor(w.tick / TICKS_PER_DAY) % content.calendar.daysPerWeek;
    const drillAt = structuredClone(content);
    Object.assign(drillAt.fight.defence.drill, { weekday: day, hour: 12 });
    const drillSim = createSim(drillAt);
    const skill = () =>
      (w.entities['skill'] ?? []).find((r) => r['person'] === armed.id && r['skill'] === d.skill)!;
    const before = (skill()['xp'] as number) + (skill()['level'] as number) * 1e6;
    while (clockAt(w.tick, content.calendar).hour !== 12) step(w, drillSim, 60 - (w.tick % 60));
    step(w, drillSim, d.minutes - 1);
    expect(armed['doing']).toBe('drill');
    expect(cheb(greenOf(w), { x: armed['x'] as number, y: armed['y'] as number, z: 0 })).toBe(
      Math.min(
        cheb(greenOf(w), { x: armed['x'] as number, y: armed['y'] as number, z: 0 }),
        d.near,
      ),
    );
    const drilled = lines(w, 'defence.drill');
    expect(drilled).toHaveLength(1);
    expect(drilled[0]!.data['names']).toContain(armed['name'] as string);
    expect((skill()['xp'] as number) + (skill()['level'] as number) * 1e6).toBeGreaterThan(before);
    step(w, drillSim, 2);
    expect(armed['doing']).not.toBe('drill');
  });
});
